import { NextResponse } from 'next/server'

/**
 * GET /api/tv/catalog?country=HT&category=sports
 * ------------------------------------------------------------
 * Catalogue public de chaînes de télévision librement accessibles, issu du
 * projet communautaire iptv-org (https://github.com/iptv-org/iptv).
 *
 * - Aucune clé API n'est nécessaire.
 * - Ne renvoie que des flux HLS (.m3u8) car le lecteur du site (hls.js) lit le HLS.
 * - Ce catalogue n'est qu'une aide à la saisie pour l'administration : chaque
 *   flux doit être vérifié (disponibilité, droits de diffusion) avant d'être
 *   ajouté puis passé en direct.
 */
export const revalidate = 3600

const COUNTRIES = /^[A-Z]{2}$/
const BLOCKED_CATEGORIES = ['xxx', 'adult']

type CatalogChannel = {
  id: string
  name: string
  logo: string | null
  categories: string[]
  url: string
  secure: boolean
  quality: string | null
  tags: string[]
}

function parseM3u(content: string): CatalogChannel[] {
  const lines = content.split(/\r?\n/)
  const out: CatalogChannel[] = []
  const seen = new Set<string>()
  let current: Omit<CatalogChannel, 'url' | 'secure'> | null = null

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue

    if (line.startsWith('#EXTINF')) {
      const comma = line.indexOf(',')
      if (comma === -1) {
        current = null
        continue
      }
      const attrsPart = line.slice(0, comma)
      const display = line.slice(comma + 1).trim()
      const attrs: Record<string, string> = {}
      const attrRe = /([a-zA-Z0-9-]+)="([^"]*)"/g
      let attrMatch: RegExpExecArray | null
      while ((attrMatch = attrRe.exec(attrsPart)) !== null) {
        attrs[attrMatch[1]] = attrMatch[2]
      }

      // Sépare le nom des annotations entre crochets : "Chaine (720p) [Not 24/7]"
      const tags: string[] = []
      let name = display
      const tagRe = /\[([^\]]+)\]/g
      let tagMatch: RegExpExecArray | null
      while ((tagMatch = tagRe.exec(display)) !== null) {
        tags.push(
          ...tagMatch[1]
            .split(';')
            .map((t: string) => t.trim())
            .filter(Boolean)
        )
      }
      name = display.replace(/\[[^\]]+\]/g, '').trim()
      const qualityMatch = name.match(/\((\d{3,4}p)\)\s*$/i)
      const quality = qualityMatch ? qualityMatch[1].toLowerCase() : null
      name = name.replace(/\s*\(\d{3,4}p\)\s*$/i, '').trim()

      const categories = (attrs['group-title'] || '')
        .split(';')
        .map((c) => c.trim())
        .filter(Boolean)

      current = {
        id: attrs['tvg-id'] || name,
        name: name || display,
        logo: attrs['tvg-logo'] || null,
        categories,
        quality,
        tags,
      }
      continue
    }

    if (line.startsWith('#')) continue
    if (!current) continue

    const url = line
    if (!/^https?:\/\//i.test(url)) {
      current = null
      continue
    }

    // Uniquement les flux HLS lisibles par le lecteur du site
    if (!/\.m3u8(\?|$)/i.test(url)) {
      current = null
      continue
    }

    const key = `${current.id}|${current.name}`.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      out.push({ ...current, url, secure: url.startsWith('https://') })
    }
    current = null
  }

  return out
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const country = (searchParams.get('country') || 'HT').toUpperCase()
  const category = (searchParams.get('category') || 'all').trim().toLowerCase()

  if (!COUNTRIES.test(country)) {
    return NextResponse.json({ error: 'Code pays invalide (2 lettres, ex. HT).' }, { status: 400 })
  }

  const upstream = `https://iptv-org.github.io/iptv/countries/${country.toLowerCase()}.m3u`
  try {
    const res = await fetch(upstream, {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': 'HaitiPremiere/1.0 (+catalogue TV admin)' },
    })
    if (res.status === 404) {
      return NextResponse.json({ country, total: 0, channels: [] })
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: `Catalogue iptv-org indisponible (HTTP ${res.status}).` },
        { status: 502 }
      )
    }
    const text = await res.text()
    let channels = parseM3u(text).filter((ch) =>
      ch.categories.every((c) => !BLOCKED_CATEGORIES.includes(c.toLowerCase()))
    )

    if (category && category !== 'all') {
      channels = channels.filter((ch) =>
        ch.categories.some((c) => c.toLowerCase() === category)
      )
    }

    // Tri : chaînes nommées en premier, puis alphabétique
    channels.sort((a, b) => a.name.localeCompare(b.name, 'fr'))

    return NextResponse.json(
      { country, total: channels.length, channels: channels.slice(0, 200) },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
    )
  } catch (err) {
    return NextResponse.json(
      {
        error:
          'Impossible de contacter le catalogue iptv-org : ' +
          ((err as Error)?.message || 'erreur réseau'),
      },
      { status: 502 }
    )
  }
}
