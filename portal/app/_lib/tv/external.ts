/**
 * Sources TV externes gratuites (métadonnées uniquement, aucun flux vidéo) :
 *
 * - TheSportsDB : prochains matchs et derniers résultats de football.
 *   Clé de test publique « 123 » par défaut, surchargeable via SPORTSDB_API_KEY.
 * - TMDB (The Movie Database) : tendances Films & Séries.
 *   Nécessite une clé gratuite TMDB_API_KEY (clé v3 ou jeton lecture v4).
 *
 * Toutes les données sont mises en cache côté serveur (mémoire de l'instance +
 * cache fetch Next.js) pour respecter les limites des API gratuites.
 */

// ---------------------------------------------------------------------------
// Cache mémoire (TTL) — complète le cache fetch de Next.js
// ---------------------------------------------------------------------------

type CacheEntry = { expires: number; value: unknown }

const globalCache = globalThis as unknown as { __hpTvExternalCache?: Map<string, CacheEntry> }

function getCache(): Map<string, CacheEntry> {
  if (!globalCache.__hpTvExternalCache) globalCache.__hpTvExternalCache = new Map()
  return globalCache.__hpTvExternalCache
}

async function withCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>,
  isFresh: (value: T) => boolean
): Promise<T> {
  const cache = getCache()
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.value as T
  const value = await compute()
  // Résultat vide (erreur réseau, quota) : on réessaie rapidement
  const ttl = isFresh(value) ? ttlMs : 2 * 60 * 1000
  cache.set(key, { expires: Date.now() + ttl, value })
  return value
}

// ---------------------------------------------------------------------------
// Football — TheSportsDB
// ---------------------------------------------------------------------------

export type FootballFixture = {
  id: string
  league: string
  leagueId: string
  home: string
  away: string
  homeBadge: string | null
  awayBadge: string | null
  /** Date/heure ISO 8601 (UTC) */
  date: string
  venue: string | null
  status: 'upcoming' | 'finished'
  homeScore: number | null
  awayScore: number | null
}

export type FootballData = {
  upcoming: FootballFixture[]
  results: FootballFixture[]
}

/** Principales compétitions suivies (identifiants TheSportsDB). */
export const FOOTBALL_LEAGUES = [
  { id: '4334', name: 'Ligue 1' },
  { id: '4328', name: 'Premier League' },
  { id: '4335', name: 'La Liga' },
  { id: '4332', name: 'Serie A' },
  { id: '4331', name: 'Bundesliga' },
] as const

const SPORTSDB_BASE = 'https://www.thesportsdb.com/api/v1/json'
const SPORTSDB_TEST_KEY = '123'

export function isSportsDbUsingTestKey() {
  const key = process.env.SPORTSDB_API_KEY?.trim()
  return !key || key === SPORTSDB_TEST_KEY
}

type SportsDbEvent = Record<string, unknown>

async function fetchSportsDb(endpoint: string, revalidate: number): Promise<{ events: SportsDbEvent[] } | null> {
  const key = encodeURIComponent(process.env.SPORTSDB_API_KEY?.trim() || SPORTSDB_TEST_KEY)
  try {
    const res = await fetch(`${SPORTSDB_BASE}/${key}/${endpoint}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      if (res.status !== 403 && res.status !== 429) {
        console.warn('[tv/external] TheSportsDB HTTP', res.status, 'pour', endpoint)
      }
      return null
    }
    const text = await res.text()
    if (!text.trim().startsWith('{')) return null
    const json = JSON.parse(text) as { events?: SportsDbEvent[] | null }
    return { events: Array.isArray(json.events) ? json.events : [] }
  } catch {
    return null
  }
}

function toStr(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function toScore(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }
  return null
}

/** Convertit dateEvent / strTime / strTimestamp (UTC) en ISO 8601. */
function eventDateIso(ev: SportsDbEvent): string | null {
  const timestamp = toStr(ev.strTimestamp)
  if (timestamp) {
    let iso = timestamp.includes('T') ? timestamp : timestamp.replace(' ', 'T')
    if (!/[zZ]|[+-]\d\d:?\d\d$/.test(iso)) iso += 'Z'
    const d = new Date(iso)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  const dateEvent = toStr(ev.dateEvent)
  if (dateEvent) {
    const time = toStr(ev.strTime)
    const d = new Date(`${dateEvent}T${time || '00:00:00'}Z`)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  return null
}

function normalizeEvent(ev: SportsDbEvent, leagueId: string, status: 'upcoming' | 'finished'): FootballFixture | null {
  const id = toStr(ev.idEvent)
  const home = toStr(ev.strHomeTeam)
  const away = toStr(ev.strAwayTeam)
  const date = eventDateIso(ev)
  if (!id || !home || !away || !date) return null
  const homeScore = toScore(ev.intHomeScore)
  const awayScore = toScore(ev.intAwayScore)
  const finished = status === 'finished' && homeScore !== null && awayScore !== null
  return {
    id,
    league: toStr(ev.strLeague) || leagueId,
    leagueId,
    home,
    away,
    homeBadge: toStr(ev.strHomeTeamBadge),
    awayBadge: toStr(ev.strAwayTeamBadge),
    date,
    venue: toStr(ev.strVenue),
    status: finished ? 'finished' : 'upcoming',
    homeScore: finished ? homeScore : null,
    awayScore: finished ? awayScore : null,
  }
}

async function computeFootball(): Promise<FootballData> {
  const requests = FOOTBALL_LEAGUES.flatMap((league) => [
    fetchSportsDb(`eventsnextleague.php?id=${league.id}`, 900).then((r) => ({
      leagueId: league.id,
      kind: 'upcoming' as const,
      events: r?.events ?? null,
    })),
    fetchSportsDb(`eventspastleague.php?id=${league.id}`, 900).then((r) => ({
      leagueId: league.id,
      kind: 'finished' as const,
      events: r?.events ?? null,
    })),
  ])

  const settled = await Promise.allSettled(requests)
  const upcoming: FootballFixture[] = []
  const results: FootballFixture[] = []

  for (const item of settled) {
    if (item.status !== 'fulfilled') continue
    const { leagueId, kind, events } = item.value
    if (!events) continue
    for (const ev of events) {
      const fixture = normalizeEvent(ev, leagueId, kind)
      if (!fixture) continue
      if (fixture.status === 'finished') results.push(fixture)
      else upcoming.push(fixture)
    }
  }

  // Dédoublonnage par idEvent
  const dedupe = (list: FootballFixture[]) => {
    const map = new Map<string, FootballFixture>()
    for (const f of list) if (!map.has(f.id)) map.set(f.id, f)
    return Array.from(map.values())
  }

  const now = Date.now()
  const upcomingSorted = dedupe(upcoming)
    .filter((f) => new Date(f.date).getTime() >= now - 3 * 60 * 60 * 1000)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 8)

  const resultsSorted = dedupe(results)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8)

  return { upcoming: upcomingSorted, results: resultsSorted }
}

export async function getFootballFixtures(): Promise<FootballData> {
  return withCache(
    'football',
    15 * 60 * 1000,
    computeFootball,
    (data) => data.upcoming.length > 0 || data.results.length > 0
  )
}

// ---------------------------------------------------------------------------
// Films & Séries — TMDB
// ---------------------------------------------------------------------------

export type TmdbItem = {
  id: number
  mediaType: 'movie' | 'tv'
  title: string
  overview: string
  posterUrl: string | null
  backdropUrl: string | null
  date: string | null
  voteAverage: number | null
}

export function isTmdbConfigured() {
  return Boolean(process.env.TMDB_API_KEY?.trim())
}

type TmdbRawItem = {
  id?: number
  media_type?: string
  title?: string
  name?: string
  overview?: string
  poster_path?: string | null
  backdrop_path?: string | null
  release_date?: string
  first_air_date?: string
  vote_average?: number
}

const TMDB_IMG = 'https://image.tmdb.org/t/p'

async function computeTmdb(): Promise<{ configured: boolean; items: TmdbItem[] }> {
  const key = process.env.TMDB_API_KEY?.trim()
  if (!key) return { configured: false, items: [] }

  // Jeton lecture API v4 (JWT) ou clé API v3
  const isBearer = key.startsWith('eyJ')
  const url = isBearer
    ? 'https://api.themoviedb.org/3/trending/all/week?language=fr-FR'
    : `https://api.themoviedb.org/3/trending/all/week?language=fr-FR&api_key=${encodeURIComponent(key)}`

  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(isBearer ? { Authorization: `Bearer ${key}` } : {}),
      },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      console.warn('[tv/external] TMDB HTTP', res.status)
      return { configured: true, items: [] }
    }
    const json = (await res.json()) as { results?: TmdbRawItem[] }
    const items: TmdbItem[] = []
    for (const raw of json.results ?? []) {
      if (raw.media_type !== 'movie' && raw.media_type !== 'tv') continue
      const id = raw.id
      const title = (raw.media_type === 'movie' ? raw.title : raw.name) || raw.title || raw.name
      if (typeof id !== 'number' || !title) continue
      items.push({
        id,
        mediaType: raw.media_type,
        title,
        overview: raw.overview || '',
        posterUrl: raw.poster_path ? `${TMDB_IMG}/w500${raw.poster_path}` : null,
        backdropUrl: raw.backdrop_path ? `${TMDB_IMG}/w780${raw.backdrop_path}` : null,
        date: raw.release_date || raw.first_air_date || null,
        voteAverage:
          typeof raw.vote_average === 'number' && raw.vote_average > 0
            ? Math.round(raw.vote_average * 10) / 10
            : null,
      })
      if (items.length >= 12) break
    }
    return { configured: true, items }
  } catch (err) {
    console.warn('[tv/external] TMDB erreur:', (err as Error)?.message || 'inconnue')
    return { configured: true, items: [] }
  }
}

export async function getTmdbTrending(): Promise<{ configured: boolean; items: TmdbItem[] }> {
  return withCache(
    'tmdb-trending',
    60 * 60 * 1000,
    computeTmdb,
    (data) => data.items.length > 0
  )
}
