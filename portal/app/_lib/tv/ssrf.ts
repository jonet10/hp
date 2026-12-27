import { validateRemoteUrl } from './validation'

/**
 * Requête HTTP sortante protégée contre les attaques SSRF.
 *
 * - Chaque URL (initiale et chaque redirection) est validée : http/https
 *   uniquement, hôte public, port autorisé, sans identifiants.
 * - Les redirections sont suivies manuellement (max 3) pour revalider chaque saut.
 * - Timeout systématique, aucune redirection automatique, aucun cookie envoyé.
 *
 * Limite connue (Cloudflare Workers) : la résolution DNS n'est pas exposée,
 * un domaine public qui résoudrait vers une IP privée ne peut donc pas être
 * détecté côté code. Le réseau public Cloudflare refuse par ailleurs les
 * connexions vers les plages privées/RFC1918. Les domaines de rebinding
 * connus (nip.io, sslip.io…) sont bloqués par liste noire.
 */

export type SafeFetchOptions = {
  timeoutMs?: number
  maxRedirects?: number
  headers?: Record<string, string>
  method?: 'GET' | 'HEAD'
  /** Réservé aux tests locaux — jamais exposé par une route API. */
  allowPrivateForTest?: boolean
}

export type SafeFetchResult =
  | { ok: true; response: Response; finalUrl: string; redirects: number }
  | { ok: false; error: string; httpStatus?: number }

function validateForFetch(raw: string, allowPrivateForTest: boolean) {
  if (!allowPrivateForTest) return validateRemoteUrl(raw)
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { ok: false as const, error: 'URL invalide.' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false as const, error: 'Protocole refusé.' }
  }
  return { ok: true as const, url }
}

export async function safeFetch(rawUrl: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 8000
  const maxRedirects = opts.maxRedirects ?? 3
  const allowPrivate = opts.allowPrivateForTest === true
  let current = rawUrl.trim()
  let redirects = 0

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const v = validateForFetch(current, allowPrivate)
    if (!v.ok) return { ok: false, error: v.error }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let res: Response
    try {
      res = await fetch(v.url.toString(), {
        method: opts.method ?? 'GET',
        redirect: 'manual',
        headers: {
          'user-agent': 'HaitiPremiere-TV/1.0 (+verification de flux)',
          accept: '*/*',
          ...(opts.headers ?? {}),
        },
        signal: controller.signal,
      })
    } catch (err) {
      clearTimeout(timer)
      const aborted = (err as { name?: string })?.name === 'AbortError'
      return { ok: false, error: aborted ? 'Délai d’attente dépassé.' : 'Connexion impossible au serveur.' }
    }
    clearTimeout(timer)

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      // Libère le corps de la redirection
      try {
        await res.body?.cancel()
      } catch {
        /* ignore */
      }
      if (!location) return { ok: false, error: `Redirection HTTP ${res.status} sans destination.`, httpStatus: res.status }
      if (hop >= maxRedirects) return { ok: false, error: 'Trop de redirections.', httpStatus: res.status }
      let next: string
      try {
        next = new URL(location, v.url).toString()
      } catch {
        return { ok: false, error: 'Redirection vers une URL invalide.', httpStatus: res.status }
      }
      const nextCheck = validateForFetch(next, allowPrivate)
      if (!nextCheck.ok) {
        return { ok: false, error: `Redirection refusée : ${nextCheck.error}`, httpStatus: res.status }
      }
      current = next
      redirects += 1
      continue
    }

    return { ok: true, response: res, finalUrl: v.url.toString(), redirects }
  }

  return { ok: false, error: 'Trop de redirections.' }
}

/** Lit un corps texte en limitant la taille (octets) pour éviter les réponses géantes. */
export async function readTextLimited(res: Response, maxBytes: number): Promise<{ text: string; truncated: boolean; bytes: number }> {
  if (!res.body) {
    const text = await res.text()
    const bytes = new TextEncoder().encode(text).length
    return { text: text.slice(0, maxBytes), truncated: bytes > maxBytes, bytes }
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  let truncated = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total
        if (remaining > 0) chunks.push(value.subarray(0, remaining))
        total = maxBytes
        truncated = true
        try {
          await reader.cancel()
        } catch {
          /* ignore */
        }
        break
      }
      chunks.push(value)
      total += value.byteLength
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      /* ignore */
    }
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { text: new TextDecoder().decode(merged), truncated, bytes: total }
}

/** Lit seulement les premiers octets d'une réponse (sonde de segment). */
export async function readBytesLimited(res: Response, maxBytes: number): Promise<{ length: number; truncated: boolean }> {
  if (!res.body) {
    const buf = await res.arrayBuffer()
    return { length: Math.min(buf.byteLength, maxBytes), truncated: buf.byteLength > maxBytes }
  }
  const reader = res.body.getReader()
  let total = 0
  let truncated = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total >= maxBytes) {
        truncated = true
        try {
          await reader.cancel()
        } catch {
          /* ignore */
        }
        break
      }
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      /* ignore */
    }
  }
  return { length: Math.min(total, maxBytes), truncated }
}
