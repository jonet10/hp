import { slugify, validateRemoteUrl, validateStreamUrl, normalizeSearch } from './validation'

/**
 * Connecteur iptv-org (données publiques JSON, sans clé).
 * Transforme channels/streams/logos/pays/langues/catégories en catalogue normalisé.
 * Aucune donnée n'est publiée automatiquement : l'import crée des chaînes "pending"
 * dont les droits restent "pending" jusqu'à validation par l'équipe.
 */

export type RawIptvChannel = {
  id?: string | null
  name?: string | null
  alt_names?: string[] | null
  country?: string | null
  categories?: string[] | null
  is_nsfw?: boolean | null
  closed?: string | null
  website?: string | null
}

export type RawIptvStream = {
  channel?: string | null
  url?: string | null
  quality?: string | null
  labels?: string[] | null
  title?: string | null
}

export type RawIptvLogo = {
  channel?: string | null
  url?: string | null
  format?: string | null
  in_use?: boolean | null
  width?: number | null
  height?: number | null
}

export type RawIptvCountry = {
  code?: string | null
  name?: string | null
  languages?: string[] | null
  flag?: string | null
}

export type RawIptvLanguage = { code?: string | null; name?: string | null }
export type RawIptvCategory = { id?: string | null; name?: string | null }

export type RawIptvData = {
  channels: RawIptvChannel[]
  streams: RawIptvStream[]
  logos: RawIptvLogo[]
  countries: RawIptvCountry[]
  languages: RawIptvLanguage[]
  categories: RawIptvCategory[]
}

export type CatalogItem = {
  externalId: string
  channelId: string
  name: string
  altNames: string[]
  logoUrl: string | null
  countryCode: string | null
  languageCodes: string[]
  categories: string[]
  streamUrl: string
  quality: string | null
  website: string | null
  labels: string[]
  secure: boolean
  slugBase: string
}

export type CatalogFilters = {
  country?: string
  language?: string
  category?: string
  q?: string
}

export type CatalogStats = {
  sourceChannels: number
  sourceStreams: number
  hlsStreams: number
  retainedChannels: number
  skippedNsfw: number
  skippedClosed: number
  skippedNoStream: number
  skippedInvalidUrl: number
}

export type CatalogReference = {
  countries: { code: string; name: string; flag: string | null; languages: string[] }[]
  languages: { code: string; name: string }[]
  categories: { slug: string; name_fr: string; name_en: string }[]
}

export type CatalogBuildResult = {
  items: CatalogItem[]
  stats: CatalogStats
  reference: CatalogReference
}

const CATEGORY_NAMES_EN: Record<string, string> = {
  auto: 'Auto', animation: 'Animation', business: 'Business', classic: 'Classic', comedy: 'Comedy',
  cooking: 'Cooking', culture: 'Culture', documentary: 'Documentary', education: 'Education',
  entertainment: 'Entertainment', family: 'Family', general: 'General', interactive: 'Interactive',
  kids: 'Kids', legislative: 'Legislative', lifestyle: 'Lifestyle', movies: 'Movies', music: 'Music',
  news: 'News', outdoor: 'Outdoor', public: 'Public', relax: 'Relax', religious: 'Religious',
  series: 'Series', science: 'Science', shop: 'Shop', sports: 'Sports', travel: 'Travel',
  weather: 'Weather', woman: 'Woman',
}

export function iptvOrgExternalId(channelId: string): string {
  return `iptv-org:${channelId}`
}

export function iptvOrgChannelId(externalId: string): string | null {
  return externalId.startsWith('iptv-org:') ? externalId.slice('iptv-org:'.length) : null
}

function qualityScore(quality: string | null | undefined): number {
  if (!quality) return 0
  const m = /^(\d{3,4})p$/i.exec(quality.trim())
  return m ? Number(m[1]) : 0
}

function scoreStream(stream: { url: string; quality: string | null; labels: string[] }): number {
  let score = 0
  if (stream.url.startsWith('https://')) score += 10000
  score += Math.min(qualityScore(stream.quality), 4320)
  if (!stream.labels.includes('Geo-blocked')) score += 200
  if (!stream.labels.includes('Not 24/7')) score += 60
  if (!stream.labels.includes('Scheduled')) score += 30
  score -= stream.labels.length * 2
  return score
}

/** Construit le catalogue iptv-org normalisé (une entrée par chaîne, meilleur flux HLS). */
export function buildIptvOrgCatalog(data: RawIptvData, filters: CatalogFilters = {}): CatalogBuildResult {
  const stats: CatalogStats = {
    sourceChannels: data.channels.length,
    sourceStreams: data.streams.length,
    hlsStreams: 0,
    retainedChannels: 0,
    skippedNsfw: 0,
    skippedClosed: 0,
    skippedNoStream: 0,
    skippedInvalidUrl: 0,
  }

  // Référentiels
  const countryByCode = new Map<string, RawIptvCountry>()
  for (const c of data.countries) {
    if (typeof c.code === 'string' && /^[A-Z]{2}$/.test(c.code)) countryByCode.set(c.code, c)
  }
  const langNameByCode = new Map<string, string>()
  for (const l of data.languages) {
    if (typeof l.code === 'string' && typeof l.name === 'string' && l.code && l.name) langNameByCode.set(l.code, l.name)
  }
  const sourceCategoryIds = new Set<string>()
  for (const c of data.categories) {
    if (typeof c.id === 'string') sourceCategoryIds.add(c.id)
  }

  // Chaînes candidates
  const channelById = new Map<string, RawIptvChannel>()
  for (const ch of data.channels) {
    if (typeof ch.id === 'string' && ch.id && typeof ch.name === 'string' && ch.name.trim()) {
      channelById.set(ch.id, ch)
    }
  }

  // Flux HLS valides, groupés par chaîne
  const streamsByChannel = new Map<string, { url: string; quality: string | null; labels: string[] }[]>()
  const seenUrls = new Set<string>()
  for (const st of data.streams) {
    if (typeof st.channel !== 'string' || typeof st.url !== 'string') continue
    if (!channelById.has(st.channel)) continue
    const rawUrl = st.url.trim()
    if (!rawUrl) continue
    const check = validateStreamUrl(rawUrl, 'hls')
    if (!check.ok) continue
    stats.hlsStreams += 1
    const normalizedUrl = check.url.toString()
    const dedupeKey = `${st.channel}|${normalizedUrl}`
    if (seenUrls.has(dedupeKey)) continue
    seenUrls.add(dedupeKey)
    const list = streamsByChannel.get(st.channel) ?? []
    list.push({
      url: normalizedUrl,
      quality: typeof st.quality === 'string' ? st.quality.trim().slice(0, 20) : null,
      labels: Array.isArray(st.labels) ? st.labels.filter((l): l is string => typeof l === 'string').slice(0, 10) : [],
    })
    streamsByChannel.set(st.channel, list)
  }

  // Logos : on privilégie in_use, PNG/JPEG/WEBP (SVG ignoré pour la sécurité)
  const logoByChannel = new Map<string, { url: string; inUse: boolean; area: number }>()
  for (const logo of data.logos) {
    if (typeof logo.channel !== 'string' || typeof logo.url !== 'string') continue
    const format = (logo.format ?? '').toUpperCase()
    if (format === 'SVG' || /\.svg(\?|$)/i.test(logo.url)) continue
    const check = validateRemoteUrl(logo.url)
    if (!check.ok) continue
    const candidate = { url: check.url.toString(), inUse: logo.in_use === true, area: Number(logo.width ?? 0) * Number(logo.height ?? 0) }
    const current = logoByChannel.get(logo.channel)
    if (
      !current ||
      (candidate.inUse && !current.inUse) ||
      (candidate.inUse === current.inUse && candidate.area > current.area)
    ) {
      logoByChannel.set(logo.channel, candidate)
    }
  }

  // Filtres
  const countryFilter = filters.country ? filters.country.toUpperCase() : ''
  const languageFilter = filters.language ? filters.language.toLowerCase() : ''
  const categoryFilter = filters.category ? filters.category.toLowerCase() : ''
  const searchTokens = normalizeSearch(filters.q).toLowerCase().split(' ').filter(Boolean)

  const items: CatalogItem[] = []
  const usedCountries = new Set<string>()
  const usedLanguages = new Set<string>()
  const usedCategories = new Set<string>()

  for (const ch of data.channels) {
    const id = ch.id
    const name = typeof ch.name === 'string' ? ch.name.trim() : ''
    if (typeof id !== 'string' || !id || !name) continue
    if (ch.is_nsfw === true) {
      stats.skippedNsfw += 1
      continue
    }
    if (ch.closed) {
      stats.skippedClosed += 1
      continue
    }
    const candidates = streamsByChannel.get(id)
    if (!candidates || candidates.length === 0) {
      stats.skippedNoStream += 1
      continue
    }
    const best = [...candidates].sort((a, b) => scoreStream(b) - scoreStream(a))[0]
    const urlCheck = validateStreamUrl(best.url, 'hls')
    if (!urlCheck.ok) {
      stats.skippedInvalidUrl += 1
      continue
    }

    const countryCode = typeof ch.country === 'string' && /^[A-Z]{2}$/.test(ch.country) ? ch.country : null
    const country = countryCode ? countryByCode.get(countryCode) : undefined
    const languageCodes: string[] = []
    if (country && Array.isArray(country.languages)) {
      for (const code of country.languages) {
        if (typeof code === 'string' && /^[a-z]{2,3}$/.test(code) && !languageCodes.includes(code)) languageCodes.push(code)
      }
    }
    const rawCategories = Array.isArray(ch.categories) ? ch.categories : []
    const categories: string[] = []
    for (const c of rawCategories) {
      if (typeof c !== 'string') continue
      const slug = c.toLowerCase().trim()
      if (slug === 'xxx') continue
      if (sourceCategoryIds.size > 0 && !sourceCategoryIds.has(slug)) continue
      if (/^[a-z0-9_-]{2,40}$/.test(slug) && !categories.includes(slug)) categories.push(slug)
      if (categories.length >= 8) break
    }
    if (categories.length === 0) categories.push('general')

    const altNames = Array.isArray(ch.alt_names)
      ? ch.alt_names.filter((n): n is string => typeof n === 'string' && n.trim().length > 0).map((n) => n.trim().slice(0, 120)).slice(0, 10)
      : []
    const website = typeof ch.website === 'string' && validateRemoteUrl(ch.website).ok ? ch.website : null
    const logo = logoByChannel.get(id)

    const item: CatalogItem = {
      externalId: iptvOrgExternalId(id),
      channelId: id,
      name: name.slice(0, 120),
      altNames,
      logoUrl: logo?.url ?? null,
      countryCode,
      languageCodes,
      categories,
      streamUrl: best.url,
      quality: best.quality,
      website,
      labels: best.labels,
      secure: best.url.startsWith('https://'),
      slugBase: slugify(name, 'chaine'),
    }

    // Application des filtres
    if (countryFilter && item.countryCode !== countryFilter) continue
    if (languageFilter && !item.languageCodes.includes(languageFilter)) continue
    if (categoryFilter && !item.categories.includes(categoryFilter)) continue
    if (searchTokens.length > 0) {
      const haystack = normalizeSearch([item.name, ...item.altNames, item.channelId].join(' ')).toLowerCase()
      if (!searchTokens.every((t) => haystack.includes(t))) continue
    }

    items.push(item)
    if (item.countryCode) usedCountries.add(item.countryCode)
    for (const l of item.languageCodes) usedLanguages.add(l)
    for (const c of item.categories) usedCategories.add(c)
  }

  items.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
  stats.retainedChannels = items.length

  const reference: CatalogReference = {
    countries: Array.from(usedCountries)
      .sort()
      .map((code) => {
        const c = countryByCode.get(code)
        return {
          code,
          name: (typeof c?.name === 'string' ? c.name : code).slice(0, 100),
          flag: typeof c?.flag === 'string' ? c.flag.slice(0, 8) : null,
          languages: Array.isArray(c?.languages) ? c.languages.filter((l): l is string => typeof l === 'string').slice(0, 8) : [],
        }
      }),
    languages: Array.from(usedLanguages)
      .sort()
      .map((code) => ({ code, name: (langNameByCode.get(code) ?? code).slice(0, 80) })),
    categories: Array.from(usedCategories)
      .sort()
      .map((slug) => ({
        slug,
        name_fr: (
          {
            news: 'Actualités', sports: 'Sports', entertainment: 'Divertissement', music: 'Musique',
            movies: 'Films', series: 'Séries', documentary: 'Documentaires', education: 'Éducation',
            religious: 'Religion', kids: 'Enfants', culture: 'Culture', business: 'Économie',
            politics: 'Politique', general: 'Généraliste', lifestyle: 'Style de vie', science: 'Science',
            cooking: 'Cuisine', family: 'Famille', comedy: 'Humour', animation: 'Animation',
            classic: 'Classiques', weather: 'Météo', travel: 'Voyage', outdoor: 'Plein air',
            auto: 'Automobile', public: 'Service public', legislative: 'Parlementaire', shop: 'Téléachat',
            relax: 'Détente', interactive: 'Interactif', woman: 'Femmes',
          } as Record<string, string>
        )[slug] ?? slug,
        name_en: CATEGORY_NAMES_EN[slug] ?? slug,
      })),
  }

  return { items, stats, reference }
}

/** Découpe un tableau en lots (insertions par lots). */
export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  const safeSize = Math.max(1, Math.min(size, 1000))
  for (let i = 0; i < items.length; i += safeSize) chunks.push(items.slice(i, i + safeSize))
  return chunks
}

/** Hash FNV-1a court et stable (suffixe de slug). */
export function shortHash(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36).padStart(6, '0').slice(0, 6)
}
