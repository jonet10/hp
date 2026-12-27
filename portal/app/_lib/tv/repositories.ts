import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeSearch } from './validation'

/**
 * Requêtes Supabase du module Web TV.
 * - Les fonctions publiques reçoivent un client sans session (RLS anon).
 * - Les fonctions d'administration reçoivent le client à session (RLS éditoriale).
 */

export const HAITI_UTC_OFFSET_MINUTES = -300 // America/Port-au-Prince : UTC-5 toute l'année

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(n)))
}

/** Clé de date locale haïtienne (AAAA-MM-JJ) pour un instant donné. */
export function haitiDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + HAITI_UTC_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10)
}

/** Bornes UTC [début, fin) d'une journée locale haïtienne (AAAA-MM-JJ). */
export function haitiDayRange(dateKey: string): { startIso: string; endIso: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null
  const start = Date.parse(`${dateKey}T00:00:00.000Z`)
  if (!Number.isFinite(start)) return null
  const offsetMs = -HAITI_UTC_OFFSET_MINUTES * 60_000 // minuit local = 05:00 UTC
  const startIso = new Date(start + offsetMs).toISOString()
  const endIso = new Date(start + offsetMs + 24 * 3600_000).toISOString()
  return { startIso, endIso }
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

const PUBLIC_COLUMNS =
  'id, name, slug, description, logo_url, cover_url, country_code, language_codes, categories, status, is_live, is_official, is_featured, hls_url, quality, provider, epg_channel_id, updated_at'

export type PublicChannel = {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  cover_url: string | null
  country_code: string | null
  language_codes: string[]
  categories: string[]
  status: string
  is_live: boolean
  is_official: boolean
  is_featured: boolean
  hls_url: string
  quality: string | null
  provider: string
  epg_channel_id?: string | null
  updated_at: string | null
}

export type PublicChannelListParams = {
  q?: string
  country?: string
  language?: string
  category?: string
  sort?: string
  page?: number
  pageSize?: number
}

export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  error?: string
}

export async function listPublicChannels(
  supabase: SupabaseClient,
  params: PublicChannelListParams = {}
): Promise<Paginated<PublicChannel>> {
  const page = clampInt(params.page, 1, 5000, 1)
  const pageSize = clampInt(params.pageSize, 1, 48, 12)
  let query = supabase
    .from('tv_streams')
    .select(PUBLIC_COLUMNS, { count: 'exact' })
    .eq('is_active', true)
    .eq('status', 'online')
    .not('hls_url', 'is', null)

  if (params.country && /^[A-Z]{2}$/.test(params.country)) query = query.eq('country_code', params.country)
  if (params.language && /^[a-z]{2,3}$/.test(params.language)) query = query.contains('language_codes', [params.language])
  if (params.category && /^[a-z0-9_-]{1,40}$/.test(params.category)) query = query.contains('categories', [params.category])
  const q = normalizeSearch(params.q)
  if (q) query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`)

  if (params.sort === 'recent') query = query.order('updated_at', { ascending: false }).order('name', { ascending: true })
  else if (params.sort === 'popular') query = query.order('is_featured', { ascending: false }).order('name', { ascending: true })
  else query = query.order('name', { ascending: true })

  const from = (page - 1) * pageSize
  const { data, count, error } = await query.range(from, from + pageSize - 1)
  if (error) {
    return { items: [], total: 0, page, pageSize, totalPages: 0, error: error.message }
  }
  const total = count ?? (data?.length ?? 0)
  return {
    items: (data ?? []) as PublicChannel[],
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export type PublicFacets = {
  total: number
  countries: { code: string; name: string; flag: string | null; count: number }[]
  languages: { code: string; name: string; count: number }[]
  categories: { slug: string; name_fr: string; count: number }[]
}

export async function getPublicFacets(supabase: SupabaseClient): Promise<PublicFacets> {
  const rows: { country_code: string | null; language_codes: string[] | null; categories: string[] | null }[] = []
  const pageSize = 1000
  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await supabase
      .from('tv_streams')
      .select('country_code, language_codes, categories')
      .eq('is_active', true)
      .eq('status', 'online')
      .not('hls_url', 'is', null)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) break
    const batch = (data ?? []) as typeof rows
    rows.push(...batch)
    if (batch.length < pageSize) break
  }

  const countryCounts = new Map<string, number>()
  const languageCounts = new Map<string, number>()
  const categoryCounts = new Map<string, number>()
  for (const row of rows) {
    if (row.country_code) countryCounts.set(row.country_code, (countryCounts.get(row.country_code) ?? 0) + 1)
    for (const l of row.language_codes ?? []) languageCounts.set(l, (languageCounts.get(l) ?? 0) + 1)
    for (const c of row.categories ?? []) categoryCounts.set(c, (categoryCounts.get(c) ?? 0) + 1)
  }

  const [countriesRes, languagesRes, categoriesRes] = await Promise.all([
    supabase.from('tv_countries').select('code, name, flag').eq('is_active', true).limit(400),
    supabase.from('tv_languages').select('code, name').eq('is_active', true).limit(2000),
    supabase.from('tv_categories').select('slug, name_fr').eq('is_active', true).limit(200),
  ])

  const countryInfo = new Map<string, { name: string; flag: string | null }>()
  for (const c of (countriesRes.data ?? []) as { code: string; name: string; flag: string | null }[]) {
    countryInfo.set(c.code, { name: c.name, flag: c.flag })
  }
  const languageInfo = new Map<string, string>()
  for (const l of (languagesRes.data ?? []) as { code: string; name: string }[]) languageInfo.set(l.code, l.name)
  const categoryInfo = new Map<string, string>()
  for (const c of (categoriesRes.data ?? []) as { slug: string; name_fr: string }[]) categoryInfo.set(c.slug, c.name_fr)

  const countries = Array.from(countryCounts.entries())
    .map(([code, count]) => ({
      code,
      name: countryInfo.get(code)?.name ?? code,
      flag: countryInfo.get(code)?.flag ?? null,
      count,
    }))
    .sort((a, b) => (a.code === 'HT' ? -1 : b.code === 'HT' ? 1 : a.name.localeCompare(b.name, 'fr')))

  const languages = Array.from(languageCounts.entries())
    .map(([code, count]) => ({ code, name: languageInfo.get(code) ?? code, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))

  const categories = Array.from(categoryCounts.entries())
    .map(([slug, count]) => ({ slug, name_fr: categoryInfo.get(slug) ?? slug, count }))
    .sort((a, b) => a.name_fr.localeCompare(b.name_fr, 'fr'))

  return { total: rows.length, countries, languages, categories }
}

export type PublicProgram = {
  id: string
  stream_id: string | null
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
  is_direct?: boolean
  is_published?: boolean
  stream?: { id: string; name: string; slug: string; logo_url: string | null; is_official?: boolean; country_code?: string | null } | null
}

export async function getPublicChannelBySlug(
  supabase: SupabaseClient,
  slug: string
): Promise<{ channel: PublicChannel | null; programs: PublicProgram[]; related: PublicChannel[] }> {
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) return { channel: null, programs: [], related: [] }
  const { data, error } = await supabase.from('tv_streams').select(PUBLIC_COLUMNS).eq('slug', slug).maybeSingle()
  if (error || !data) return { channel: null, programs: [], related: [] }
  const channel = data as PublicChannel

  const nowIso = new Date(Date.now() - 60 * 60_000).toISOString()
  const { data: programsData } = await supabase
    .from('tv_programs')
    .select('id, stream_id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, is_direct, is_published')
    .eq('stream_id', channel.id)
    .eq('is_published', true)
    .gte('end_at', nowIso)
    .order('start_at', { ascending: true })
    .limit(40)
  const programs = ((programsData ?? []) as PublicProgram[]).map((p) => ({ ...p, stream: null }))

  let related: PublicChannel[] = []
  if (channel.country_code) {
    const { data: rel } = await supabase
      .from('tv_streams')
      .select(PUBLIC_COLUMNS)
      .eq('is_active', true)
      .eq('status', 'online')
      .eq('country_code', channel.country_code)
      .neq('id', channel.id)
      .order('name', { ascending: true })
      .limit(4)
    related = (rel ?? []) as PublicChannel[]
  }
  return { channel, programs, related }
}

export async function getPublicPrograms(
  supabase: SupabaseClient,
  params: { startIso: string; endIso: string; streamId?: string; limit?: number }
): Promise<PublicProgram[]> {
  let query = supabase
    .from('tv_programs')
    .select(
      'id, stream_id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, is_direct, is_published, tv_streams!inner(id, name, slug, logo_url, is_official, country_code)'
    )
    .eq('is_published', true)
    .lt('start_at', params.endIso)
    .gte('start_at', params.startIso)
    .order('start_at', { ascending: true })
    .limit(Math.min(params.limit ?? 500, 1000))
  if (params.streamId) query = query.eq('stream_id', params.streamId)
  const { data, error } = await query
  if (error || !data) return []
  return (data as unknown as (PublicProgram & { tv_streams: PublicProgram['stream'] })[]).map((row) => {
    const { tv_streams, ...rest } = row
    return { ...rest, stream: tv_streams ?? null }
  })
}

export type OfficialBroadcast = PublicChannel & {
  programs: PublicProgram[]
  currentProgram: PublicProgram | null
  nextProgram: PublicProgram | null
}

/** Chaînes officielles Haïti Première (direct + programmes publiés). */
export async function getOfficialBroadcasts(supabase: SupabaseClient): Promise<OfficialBroadcast[]> {
  const { data, error } = await supabase
    .from('tv_streams')
    .select(
      `${PUBLIC_COLUMNS}, tv_programs(id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, is_direct, is_published)`
    )
    .eq('is_official', true)
    .eq('is_active', true)
    .eq('status', 'online')
    .order('is_live', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(8)
  if (error || !data) return []
  const now = Date.now()
  const broadcasts: OfficialBroadcast[] = []
  for (const row of data as unknown as (PublicChannel & { tv_programs?: PublicProgram[] })[]) {
    const { tv_programs: progs, ...channel } = row
    const programs = (progs ?? [])
      .filter((p) => p.is_published !== false)
      .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
    const currentProgram =
      programs.find((p) => {
        const s = new Date(p.start_at).getTime()
        const e = p.end_at ? new Date(p.end_at).getTime() : s + 60 * 60_000
        return s <= now && e > now
      }) ?? null
    const nextProgram = programs.find((p) => new Date(p.start_at).getTime() > now) ?? null
    broadcasts.push({ ...channel, programs, currentProgram, nextProgram })
  }
  return broadcasts
}

/** Tous les programmes publiés à venir / en cours des chaînes officielles (page Directs). */
export async function getOfficialSchedule(supabase: SupabaseClient): Promise<PublicProgram[]> {
  const nowIso = new Date(Date.now() - 3 * 3600_000).toISOString()
  const { data, error } = await supabase
    .from('tv_programs')
    .select(
      'id, stream_id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, is_direct, is_published, tv_streams!inner(id, name, slug, logo_url, is_official)'
    )
    .eq('is_published', true)
    .eq('tv_streams.is_official', true)
    .gte('end_at', nowIso)
    .order('start_at', { ascending: true })
    .limit(100)
  if (error || !data) return []
  return (data as unknown as (PublicProgram & { tv_streams: PublicProgram['stream'] })[]).map((row) => {
    const { tv_streams, ...rest } = row
    return { ...rest, stream: tv_streams ?? null }
  })
}

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

export type AdminRights = {
  rights_status: string
  source_origin: string | null
  owner: string | null
  authorization_type: string | null
  verified_at: string | null
  proof_url: string | null
  notes: string | null
}

export type AdminChannel = PublicChannel & {
  external_id: string | null
  stream_source_url: string | null
  stream_type: string
  is_active: boolean
  editorial_locked: boolean
  last_checked_at: string | null
  last_check_ok: boolean | null
  consecutive_failures: number
  source_removed_at: string | null
  created_at: string | null
  tv_rights?: AdminRights | AdminRights[] | null
}

export function pickRights(channel: Pick<AdminChannel, 'tv_rights'> | null | undefined): AdminRights | null {
  if (!channel?.tv_rights) return null
  if (Array.isArray(channel.tv_rights)) return channel.tv_rights[0] ?? null
  return channel.tv_rights
}

export type AdminChannelListParams = {
  q?: string
  status?: string
  provider?: string
  country?: string
  rights?: string
  official?: boolean
  sort?: string
  page?: number
  pageSize?: number
}

export async function listAdminChannels(
  supabase: SupabaseClient,
  params: AdminChannelListParams = {}
): Promise<Paginated<AdminChannel>> {
  const page = clampInt(params.page, 1, 100000, 1)
  const pageSize = clampInt(params.pageSize, 1, 100, 25)
  const rightsFilter = params.rights && /^[a-z_]+$/.test(params.rights) ? params.rights : null
  const rightsSelect = rightsFilter
    ? 'tv_rights!inner(rights_status, source_origin, owner, authorization_type, verified_at, proof_url, notes)'
    : 'tv_rights(rights_status, source_origin, owner, authorization_type, verified_at, proof_url, notes)'
  let query = supabase.from('tv_streams').select(`*, ${rightsSelect}`, { count: 'exact' })

  const q = normalizeSearch(params.q)
  if (q) query = query.or(`name.ilike.%${q}%,slug.ilike.%${q}%`)
  if (params.status && /^[a-z]+$/.test(params.status)) query = query.eq('status', params.status)
  if (params.provider && /^[a-z0-9_-]{2,40}$/.test(params.provider)) query = query.eq('provider', params.provider)
  if (params.country && /^[A-Z]{2}$/.test(params.country)) query = query.eq('country_code', params.country)
  if (params.official === true) query = query.eq('is_official', true)
  if (rightsFilter) query = query.eq('tv_rights.rights_status', rightsFilter)
  if (params.sort === 'name') query = query.order('name', { ascending: true })
  else if (params.sort === 'checked') query = query.order('last_checked_at', { ascending: false, nullsFirst: false })
  else query = query.order('created_at', { ascending: false })

  const from = (page - 1) * pageSize
  const { data, count, error } = await query.range(from, from + pageSize - 1)
  if (error) return { items: [], total: 0, page, pageSize, totalPages: 0, error: error.message }
  const items = (data ?? []) as AdminChannel[]
  const total = count ?? items.length
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
}

export async function getAdminChannel(supabase: SupabaseClient, id: string): Promise<AdminChannel | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase
    .from('tv_streams')
    .select('*, tv_rights(rights_status, source_origin, owner, authorization_type, verified_at, proof_url, notes)')
    .eq('id', id)
    .maybeSingle()
  if (error || !data) return null
  return data as AdminChannel
}

export type ChannelOption = { id: string; name: string; slug: string; is_official: boolean; provider: string; status: string }

export async function listChannelOptions(supabase: SupabaseClient): Promise<ChannelOption[]> {
  const out: ChannelOption[] = []
  const pageSize = 1000
  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await supabase
      .from('tv_streams')
      .select('id, name, slug, is_official, provider, status')
      .order('name', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) break
    const batch = (data ?? []) as ChannelOption[]
    out.push(...batch)
    if (batch.length < pageSize) break
  }
  return out
}

export type AdminProgram = {
  id: string
  stream_id: string | null
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
  source: string
  external_id: string | null
  epg_source_id: string | null
  is_published: boolean
  is_direct: boolean
  created_at: string
  stream?: { id: string; name: string; slug: string; is_official?: boolean } | null
}

export async function listAdminPrograms(
  supabase: SupabaseClient,
  params: { streamId?: string; q?: string; upcomingOnly?: boolean; limit?: number } = {}
): Promise<AdminProgram[]> {
  let query = supabase
    .from('tv_programs')
    .select(
      'id, stream_id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, source, external_id, epg_source_id, is_published, is_direct, created_at, tv_streams(id, name, slug, is_official)'
    )
    .order('start_at', { ascending: true })
    .limit(Math.min(params.limit ?? 100, 300))
  if (params.streamId && /^[0-9a-f-]{36}$/i.test(params.streamId)) query = query.eq('stream_id', params.streamId)
  if (params.upcomingOnly) query = query.gte('end_at', new Date(Date.now() - 6 * 3600_000).toISOString())
  const q = normalizeSearch(params.q)
  if (q) query = query.ilike('title', `%${q}%`)
  const { data, error } = await query
  if (error || !data) return []
  return (data as unknown as (AdminProgram & { tv_streams: AdminProgram['stream'] })[]).map((row) => {
    const { tv_streams, ...rest } = row
    return { ...rest, stream: tv_streams ?? null }
  })
}

export async function getAdminProgram(supabase: SupabaseClient, id: string): Promise<AdminProgram | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase
    .from('tv_programs')
    .select(
      'id, stream_id, title, description, cover_image_url, start_at, end_at, is_live, is_replay, source, external_id, epg_source_id, is_published, is_direct, created_at, tv_streams(id, name, slug, is_official)'
    )
    .eq('id', id)
    .maybeSingle()
  if (error || !data) return null
  const row = data as unknown as AdminProgram & { tv_streams: AdminProgram['stream'] }
  const { tv_streams, ...rest } = row
  return { ...rest, stream: tv_streams ?? null }
}

export type ImportJobRow = {
  id: string
  provider: string
  mode: string
  status: string
  filters: Record<string, unknown> | null
  stats: Record<string, unknown> | null
  report: Record<string, unknown> | null
  error: string | null
  started_at: string
  finished_at: string | null
}

export async function listImportJobs(supabase: SupabaseClient, limit = 25): Promise<ImportJobRow[]> {
  const { data, error } = await supabase
    .from('tv_import_jobs')
    .select('id, provider, mode, status, filters, stats, report, error, started_at, finished_at')
    .order('started_at', { ascending: false })
    .limit(Math.min(limit, 100))
  if (error || !data) return []
  return data as ImportJobRow[]
}

export type EpgSourceRow = {
  id: string
  name: string
  url: string
  format: string
  country_code: string | null
  is_enabled: boolean
  last_import_at: string | null
  last_status: string | null
  last_error: string | null
  last_program_count: number
  created_at: string
}

export async function listEpgSources(supabase: SupabaseClient): Promise<EpgSourceRow[]> {
  const { data, error } = await supabase
    .from('tv_epg_sources')
    .select('id, name, url, format, country_code, is_enabled, last_import_at, last_status, last_error, last_program_count, created_at')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error || !data) return []
  return data as EpgSourceRow[]
}

export type ProviderRow = {
  slug: string
  name: string
  base_url: string | null
  description: string | null
  license_note: string | null
  is_enabled: boolean
  last_import_at: string | null
}

export async function listProviders(supabase: SupabaseClient): Promise<ProviderRow[]> {
  const { data, error } = await supabase
    .from('tv_providers')
    .select('slug, name, base_url, description, license_note, is_enabled, last_import_at')
    .order('slug', { ascending: true })
  if (error || !data) return []
  return data as ProviderRow[]
}

export type ReferentialType = 'countries' | 'languages' | 'categories'

export async function listReferentials(supabase: SupabaseClient) {
  const [countriesRes, languagesRes, categoriesRes, channelsRes] = await Promise.all([
    supabase.from('tv_countries').select('code, name, flag, default_languages, is_active').order('name', { ascending: true }).limit(500),
    supabase.from('tv_languages').select('code, name, is_active').order('name', { ascending: true }).limit(2000),
    supabase.from('tv_categories').select('slug, name_fr, name_en, description, sort_order, is_active').order('sort_order', { ascending: true }).limit(200),
    supabase.from('tv_streams').select('country_code, categories, language_codes').limit(20000),
  ])
  const channels = (channelsRes.data ?? []) as { country_code: string | null; categories: string[] | null; language_codes: string[] | null }[]
  const countryCounts = new Map<string, number>()
  const langCounts = new Map<string, number>()
  const catCounts = new Map<string, number>()
  for (const c of channels) {
    if (c.country_code) countryCounts.set(c.country_code, (countryCounts.get(c.country_code) ?? 0) + 1)
    for (const l of c.language_codes ?? []) langCounts.set(l, (langCounts.get(l) ?? 0) + 1)
    for (const k of c.categories ?? []) catCounts.set(k, (catCounts.get(k) ?? 0) + 1)
  }
  return {
    countries: ((countriesRes.data ?? []) as { code: string; name: string; flag: string | null; default_languages: string[]; is_active: boolean }[]).map((c) => ({ ...c, count: countryCounts.get(c.code) ?? 0 })),
    languages: ((languagesRes.data ?? []) as { code: string; name: string; is_active: boolean }[]).map((l) => ({ ...l, count: langCounts.get(l.code) ?? 0 })),
    categories: ((categoriesRes.data ?? []) as { slug: string; name_fr: string; name_en: string; description: string | null; sort_order: number; is_active: boolean }[]).map((c) => ({ ...c, count: catCounts.get(c.slug) ?? 0 })),
  }
}

async function headCount(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  try {
    const res = await query
    return res.count ?? 0
  } catch {
    return 0
  }
}

export type TvDashboardStats = {
  total: number
  active: number
  online: number
  offline: number
  pending: number
  invalid: number
  maintenance: number
  disabled: number
  official: number
  imported: number
  manual: number
  rightsConfirmed: number
  rightsPending: number
  rightsNotAuthorized: number
  checks24h: number
  checksOk24h: number
  availabilityRate: number | null
  openIncidents: number
  criticalIncidents: number
  programsPublished: number
  programsTotal: number
}

export async function getTvDashboardStats(supabase: SupabaseClient): Promise<TvDashboardStats> {
  const base = () => supabase.from('tv_streams').select('id', { count: 'exact', head: true })
  const since = new Date(Date.now() - 24 * 3600_000).toISOString()
  const baseChecks = () => supabase.from('tv_stream_checks').select('id', { count: 'exact', head: true }).gte('checked_at', since)
  const baseRights = () => supabase.from('tv_rights').select('id', { count: 'exact', head: true })

  const [
    total,
    active,
    online,
    offline,
    pending,
    invalid,
    maintenance,
    disabled,
    official,
    imported,
    manual,
    rightsConfirmed,
    rightsPending,
    rightsNotAuthorized,
    checks24h,
    checksOk24h,
    openIncidents,
    criticalIncidents,
    programsPublished,
    programsTotal,
  ] = await Promise.all([
    headCount(base()),
    headCount(base().eq('is_active', true)),
    headCount(base().eq('status', 'online')),
    headCount(base().eq('status', 'offline')),
    headCount(base().eq('status', 'pending')),
    headCount(base().eq('status', 'invalid')),
    headCount(base().eq('status', 'maintenance')),
    headCount(base().eq('status', 'disabled')),
    headCount(base().eq('is_official', true)),
    headCount(base().eq('provider', 'iptv-org')),
    headCount(base().eq('provider', 'manual')),
    headCount(baseRights().in('rights_status', ['confirmed', 'public_domain'])),
    headCount(baseRights().eq('rights_status', 'pending')),
    headCount(baseRights().in('rights_status', ['not_authorized', 'internal_only'])),
    headCount(baseChecks()),
    headCount(baseChecks().eq('is_available', true)),
    headCount(supabase.from('tv_incidents').select('id', { count: 'exact', head: true }).eq('resolved', false)),
    headCount(
      supabase.from('tv_incidents').select('id', { count: 'exact', head: true }).eq('resolved', false).eq('severity', 'critical')
    ),
    headCount(supabase.from('tv_programs').select('id', { count: 'exact', head: true }).eq('is_published', true)),
    headCount(supabase.from('tv_programs').select('id', { count: 'exact', head: true })),
  ])

  return {
    total,
    active,
    online,
    offline,
    pending,
    invalid,
    maintenance,
    disabled,
    official,
    imported,
    manual,
    rightsConfirmed,
    rightsPending,
    rightsNotAuthorized,
    checks24h,
    checksOk24h,
    availabilityRate: checks24h > 0 ? Math.round((checksOk24h / checks24h) * 1000) / 10 : null,
    openIncidents,
    criticalIncidents,
    programsPublished,
    programsTotal,
  }
}

export type MonitorCheckRow = {
  id: number
  checked_at: string
  check_type: string
  is_available: boolean
  http_status: number | null
  response_ms: number | null
  manifest_valid: boolean
  segments_found: number
  error: string | null
  stream_id: string
  stream?: { id: string; name: string; slug: string } | null
}

export async function listMonitorChecks(supabase: SupabaseClient, limit = 25): Promise<MonitorCheckRow[]> {
  const { data, error } = await supabase
    .from('tv_stream_checks')
    .select('id, checked_at, check_type, is_available, http_status, response_ms, manifest_valid, segments_found, error, stream_id, tv_streams(id, name, slug)')
    .order('checked_at', { ascending: false })
    .limit(Math.min(limit, 100))
  if (error || !data) return []
  return (data as unknown as (MonitorCheckRow & { tv_streams: MonitorCheckRow['stream'] })[]).map((row) => {
    const { tv_streams, ...rest } = row
    return { ...rest, stream: tv_streams ?? null }
  })
}

export type IncidentRow = {
  id: string
  stream_id: string
  started_at: string
  ended_at: string | null
  severity: string
  reason: string | null
  resolved: boolean
  stream?: { id: string; name: string; slug: string } | null
}

export async function listIncidents(supabase: SupabaseClient, params: { openOnly?: boolean; limit?: number } = {}): Promise<IncidentRow[]> {
  let query = supabase
    .from('tv_incidents')
    .select('id, stream_id, started_at, ended_at, severity, reason, resolved, tv_streams(id, name, slug)')
    .order('started_at', { ascending: false })
    .limit(Math.min(params.limit ?? 30, 100))
  if (params.openOnly) query = query.eq('resolved', false)
  const { data, error } = await query
  if (error || !data) return []
  return (data as unknown as (IncidentRow & { tv_streams: IncidentRow['stream'] })[]).map((row) => {
    const { tv_streams, ...rest } = row
    return { ...rest, stream: tv_streams ?? null }
  })
}
