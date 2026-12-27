import { safeFetch, readTextLimited, readBytesLimited } from './ssrf'
import { validateRemoteUrl, validateStreamUrl, type StreamType } from './validation'

/**
 * Analyse de manifestes HLS (M3U8) et vérification réelle d'un flux.
 * Aucune dépendance externe : tout est analysé côté serveur.
 */

export type HlsVariant = {
  url: string
  bandwidth: number | null
  resolution: string | null
  name: string | null
  codecs: string | null
}

export type HlsSegment = {
  url: string
  duration: number | null
}

export type ParsedHls = {
  valid: boolean
  kind: 'master' | 'media' | 'invalid'
  variants: HlsVariant[]
  segments: HlsSegment[]
  targetDuration: number | null
  endList: boolean
  error: string | null
}

export function parseAttributeList(input: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(input)) !== null) {
    const key = m[1].toUpperCase()
    let value = m[2].trim()
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    attrs[key] = value
  }
  return attrs
}

function resolveUri(uri: string, baseUrl: string): string | null {
  const value = uri.trim()
  if (!value) return null
  try {
    const url = new URL(value, baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

/** Analyse un manifeste HLS maître ou média. */
export function parseHlsManifest(text: string, baseUrl: string): ParsedHls {
  const empty: ParsedHls = {
    valid: false,
    kind: 'invalid',
    variants: [],
    segments: [],
    targetDuration: null,
    endList: false,
    error: null,
  }
  if (typeof text !== 'string' || !text.trim()) return { ...empty, error: 'Manifeste vide.' }

  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim())
  const first = lines.find((l) => l.length > 0)
  if (!first || !first.startsWith('#EXTM3U')) {
    return { ...empty, error: 'En-tête #EXTM3U manquant : ce n’est pas un manifeste HLS.' }
  }

  const variants: HlsVariant[] = []
  const segments: HlsSegment[] = []
  let targetDuration: number | null = null
  let endList = false
  let hasStreamInf = false
  let hasMediaTag = false
  let pendingInfDuration: number | null = null

  const nextUriLine = (start: number): { uri: string; nextIndex: number } | null => {
    for (let j = start; j < lines.length; j++) {
      const l = lines[j]
      if (!l) continue
      if (l.startsWith('#')) return null
      return { uri: l, nextIndex: j + 1 }
    }
    return null
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line) continue

    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      hasStreamInf = true
      const attrs = parseAttributeList(line.slice('#EXT-X-STREAM-INF:'.length))
      const next = nextUriLine(i + 1)
      if (next) {
        const url = resolveUri(next.uri, baseUrl)
        if (url) {
          const bw = Number(attrs.BANDWIDTH)
          variants.push({
            url,
            bandwidth: Number.isFinite(bw) && bw > 0 ? bw : null,
            resolution: attrs.RESOLUTION || null,
            name: attrs.NAME || null,
            codecs: attrs.CODECS || null,
          })
          i = next.nextIndex - 1
        }
      }
      continue
    }

    if (line.startsWith('#EXTINF:')) {
      hasMediaTag = true
      const rawDuration = line.slice('#EXTINF:'.length).split(',')[0].trim()
      const d = parseFloat(rawDuration)
      pendingInfDuration = Number.isFinite(d) && d >= 0 ? d : null
      const next = nextUriLine(i + 1)
      if (next) {
        const url = resolveUri(next.uri, baseUrl)
        if (url) segments.push({ url, duration: pendingInfDuration })
        i = next.nextIndex - 1
      }
      pendingInfDuration = null
      continue
    }

    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      const d = parseFloat(line.slice('#EXT-X-TARGETDURATION:'.length).trim())
      if (Number.isFinite(d) && d >= 0) targetDuration = d
      hasMediaTag = true
      continue
    }

    if (line === '#EXT-X-ENDLIST') {
      endList = true
      continue
    }

    if (line.startsWith('#EXT-X-MEDIA:') || line.startsWith('#EXT-X-I-FRAME-STREAM-INF:')) {
      // Pistes alternatives : on note leur présence pour qualifier un manifeste maître
      if (line.startsWith('#EXT-X-MEDIA:')) hasMediaTag = true
    }
  }

  if (variants.length > 0 || hasStreamInf) {
    if (variants.length === 0) {
      return { ...empty, error: 'Manifeste maître sans variante lisible.' }
    }
    return { valid: true, kind: 'master', variants, segments: [], targetDuration, endList, error: null }
  }

  if (!hasMediaTag && segments.length === 0) {
    return { ...empty, error: 'Manifeste HLS sans segment ni variante.' }
  }

  return { valid: true, kind: 'media', variants: [], segments, targetDuration, endList, error: null }
}

/** Choisit la variante la plus légère (débit le plus faible) pour la vérification. */
export function pickVariant(variants: HlsVariant[]): HlsVariant | null {
  if (variants.length === 0) return null
  const sorted = [...variants].sort((a, b) => (a.bandwidth ?? Number.MAX_SAFE_INTEGER) - (b.bandwidth ?? Number.MAX_SAFE_INTEGER))
  return sorted[0]
}

/**
 * Validation d'URL pour la vérification de flux.
 * En mode test local (`allowPrivateForTest`), la vérification d'hôte public est
 * ignorée (les plages privées sont nécessaires pour les serveurs de test), mais
 * protocole, identifiants et extension .m3u8 restent obligatoires. Ce mode n'est
 * jamais activé par une route API (aucun appelant externe ne peut le demander).
 */
function validateForCheck(
  raw: string,
  opts: { requireHls?: boolean } & { allowPrivateForTest?: boolean }
): { ok: true; url: URL } | { ok: false; error: string } {
  const allowPrivate = opts.allowPrivateForTest === true
  if (!allowPrivate) {
    return opts.requireHls ? validateStreamUrl(raw, 'hls') : validateRemoteUrl(raw)
  }
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'Protocole refusé.' }
    if (url.username || url.password) return { ok: false, error: 'Les identifiants dans l’URL ne sont pas autorisés.' }
    if (opts.requireHls) {
      const path = url.pathname.toLowerCase()
      if (!path.endsWith('.m3u8') && !path.endsWith('.m3u')) {
        return { ok: false, error: 'Un flux HLS doit pointer vers un manifeste .m3u8.' }
      }
    }
    return { ok: true, url }
  } catch {
    return { ok: false, error: 'URL invalide.' }
  }
}

export type StreamCheckResult = {
  available: boolean
  streamType: StreamType
  httpStatus: number | null
  responseMs: number
  manifestValid: boolean
  segmentsFound: number
  error: string | null
  finalUrl: string | null
  variantUrl: string | null
  redirects: number
  checkedAt: string
}

/**
 * Vérifie réellement un flux HLS :
 * 1. validation de l'URL (SSRF) et récupération du manifeste ;
 * 2. si manifeste maître : récupération d'un manifeste média variante ;
 * 3. présence d'au moins un segment ;
 * 4. sonde des premiers octets du premier segment (le HTTP 200 seul ne suffit pas).
 */
export async function checkHlsStream(
  rawUrl: string,
  opts: { timeoutMs?: number; allowPrivateForTest?: boolean } = {}
): Promise<StreamCheckResult> {
  const perRequestMs = opts.timeoutMs ?? 8000
  const allowPrivateForTest = opts.allowPrivateForTest === true
  const base: StreamCheckResult = {
    available: false,
    streamType: 'hls',
    httpStatus: null,
    responseMs: 0,
    manifestValid: false,
    segmentsFound: 0,
    error: null,
    finalUrl: null,
    variantUrl: null,
    redirects: 0,
    checkedAt: new Date().toISOString(),
  }

  const urlCheck = validateForCheck(rawUrl, { requireHls: true, allowPrivateForTest })
  if (!urlCheck.ok) return { ...base, error: urlCheck.error }
  const fetchOpts = { timeoutMs: perRequestMs, allowPrivateForTest }

  // 1) Manifeste initial
  const started = Date.now()
  let first: Awaited<ReturnType<typeof safeFetch>>
  try {
    first = await safeFetch(urlCheck.url.toString(), fetchOpts)
  } catch {
    return { ...base, error: 'Erreur réseau inattendue.' }
  }
  const firstMs = Date.now() - started
  if (!first.ok) return { ...base, responseMs: firstMs, error: first.error, httpStatus: first.httpStatus ?? null }
  base.responseMs = firstMs
  base.httpStatus = first.response.status
  base.finalUrl = first.finalUrl
  base.redirects = first.redirects
  if (first.response.status !== 200) {
    try {
      await first.response.body?.cancel()
    } catch {
      /* ignore */
    }
    return { ...base, error: `Le serveur a répondu HTTP ${first.response.status}.` }
  }

  let body: Awaited<ReturnType<typeof readTextLimited>>
  try {
    body = await readTextLimited(first.response, 512 * 1024)
  } catch {
    return { ...base, error: 'Lecture du manifeste impossible.' }
  }
  const parsed = parseHlsManifest(body.text, first.finalUrl)
  if (!parsed.valid) return { ...base, error: parsed.error || 'Manifeste HLS invalide.' }
  base.manifestValid = true

  let media = parsed
  let variantUrl: string | null = null

  // 2) Variante média si manifeste maître
  if (parsed.kind === 'master') {
    const variant = pickVariant(parsed.variants)
    if (!variant) return { ...base, error: 'Aucune variante lisible dans le manifeste maître.' }
    const variantCheck = validateForCheck(variant.url, { allowPrivateForTest })
    if (!variantCheck.ok) return { ...base, error: `Variante refusée : ${variantCheck.error}` }
    variantUrl = variant.url.split('?')[0].slice(0, 200)
    const vres = await safeFetch(variant.url, fetchOpts)
    if (!vres.ok) return { ...base, variantUrl, error: `Variante inaccessible : ${vres.error}` }
    if (vres.response.status !== 200) {
      try {
        await vres.response.body?.cancel()
      } catch {
        /* ignore */
      }
      return { ...base, variantUrl, error: `Variante HTTP ${vres.response.status}.` }
    }
    let vbody: Awaited<ReturnType<typeof readTextLimited>>
    try {
      vbody = await readTextLimited(vres.response, 512 * 1024)
    } catch {
      return { ...base, variantUrl, error: 'Lecture du manifeste variante impossible.' }
    }
    const variantParsed = parseHlsManifest(vbody.text, vres.finalUrl)
    if (!variantParsed.valid || variantParsed.kind !== 'media') {
      return { ...base, variantUrl, error: 'La variante ne contient pas de playlist média valide.' }
    }
    media = variantParsed
  }

  base.variantUrl = variantUrl
  base.segmentsFound = media.segments.length
  if (media.segments.length === 0) {
    return { ...base, error: 'Aucun segment vidéo trouvé dans le manifeste.' }
  }

  // 3) Sonde du premier segment (quelques kilo-octets)
  const segment = media.segments[0]
  const segCheck = validateForCheck(segment.url, { allowPrivateForTest })
  if (!segCheck.ok) return { ...base, error: `Segment refusé : ${segCheck.error}` }
  let segRes: Awaited<ReturnType<typeof safeFetch>>
  try {
    segRes = await safeFetch(segment.url, {
      ...fetchOpts,
      timeoutMs: Math.min(perRequestMs, 6000),
      headers: { Range: 'bytes=0-2047' },
    })
  } catch {
    return { ...base, error: 'Erreur réseau lors de la vérification du segment.' }
  }
  if (!segRes.ok) return { ...base, error: `Segment inaccessible : ${segRes.error}` }
  if (segRes.response.status !== 200 && segRes.response.status !== 206) {
    try {
      await segRes.response.body?.cancel()
    } catch {
      /* ignore */
    }
    return { ...base, error: `Segment : HTTP ${segRes.response.status}.` }
  }
  let probe: Awaited<ReturnType<typeof readBytesLimited>>
  try {
    probe = await readBytesLimited(segRes.response, 2048)
  } catch {
    return { ...base, error: 'Lecture du segment impossible.' }
  }
  if (probe.length <= 0) {
    return { ...base, error: 'Le premier segment vidéo est vide.' }
  }

  return { ...base, available: true, error: null, segmentsFound: media.segments.length }
}
