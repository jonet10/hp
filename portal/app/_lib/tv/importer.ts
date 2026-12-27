import type { SupabaseClient } from '@supabase/supabase-js'
import {
  buildIptvOrgCatalog,
  chunkArray,
  shortHash,
  type CatalogBuildResult,
  type CatalogFilters,
  type CatalogItem,
  type RawIptvCategory,
  type RawIptvChannel,
  type RawIptvCountry,
  type RawIptvLanguage,
  type RawIptvLogo,
  type RawIptvStream,
} from './iptvorg'
import { normalizeSearch } from './validation'
import { getTvSettings } from './settings'

/**
 * Importation et synchronisation du catalogue iptv-org vers Supabase.
 *
 * Règles de sécurité éditoriale :
 * - toute nouvelle chaîne est créée en statut "pending", non publiée, droits "pending" ;
 * - la synchronisation ne supprime jamais une chaîne (marquage source_removed_at) ;
 * - une chaîne manuelle (provider != iptv-org) n'est jamais touchée ;
 * - une chaîne importée verrouillée (editorial_locked) n'est jamais modifiée par la synchro ;
 * - les lots sont bornés (import_batch_size) pour limiter la charge.
 */

const IPTV_BASE = 'https://iptv-org.github.io/api'
const CATALOG_TTL_MS = 10 * 60 * 1000
const FULL_IMPORT_SAFETY_CAP = 12000

type CatalogGlobal = { __hpIptvCatalog?: { expires: number; result: CatalogBuildResult } }

async function fetchIptvJson<T>(name: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${IPTV_BASE}/${name}.json`, {
      signal: AbortSignal.timeout(30000),
      headers: { accept: 'application/json' },
      cache: 'no-store',
    })
  } catch {
    throw new Error(`Source iptv-org injoignable (${name}.json).`)
  }
  if (!res.ok) throw new Error(`Source iptv-org ${name}.json : HTTP ${res.status}.`)
  try {
    return (await res.json()) as T
  } catch {
    throw new Error(`Réponse JSON invalide pour ${name}.json.`)
  }
}

/** Charge le catalogue iptv-org (données compactées) avec cache mémoire 10 minutes. */
export async function loadIptvOrgCatalog(force = false): Promise<CatalogBuildResult> {
  const g = globalThis as unknown as CatalogGlobal
  if (!force && g.__hpIptvCatalog && g.__hpIptvCatalog.expires > Date.now()) {
    return g.__hpIptvCatalog.result
  }

  const channelsRaw = await fetchIptvJson<RawIptvChannel[]>('channels')
  const channels: RawIptvChannel[] = []
  for (const c of channelsRaw) {
    if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') continue
    channels.push({
      id: c.id,
      name: c.name,
      alt_names: Array.isArray(c.alt_names) ? c.alt_names.filter((n): n is string => typeof n === 'string').slice(0, 10) : [],
      country: c.country,
      categories: Array.isArray(c.categories) ? c.categories.filter((n): n is string => typeof n === 'string') : [],
      is_nsfw: c.is_nsfw === true,
      closed: typeof c.closed === 'string' ? c.closed : null,
      website: typeof c.website === 'string' ? c.website : null,
    })
  }

  const streamsRaw = await fetchIptvJson<RawIptvStream[]>('streams')
  const streams: RawIptvStream[] = []
  const streamChannels = new Set<string>()
  for (const s of streamsRaw) {
    if (!s || typeof s.channel !== 'string' || typeof s.url !== 'string') continue
    streams.push({ channel: s.channel, url: s.url, quality: s.quality, labels: s.labels })
    streamChannels.add(s.channel)
  }

  const logosRaw = await fetchIptvJson<RawIptvLogo[]>('logos')
  const logos: RawIptvLogo[] = []
  for (const l of logosRaw) {
    if (!l || typeof l.channel !== 'string' || typeof l.url !== 'string') continue
    if (!streamChannels.has(l.channel)) continue
    logos.push({ channel: l.channel, url: l.url, format: l.format, in_use: l.in_use, width: l.width, height: l.height })
  }

  const countriesRaw = await fetchIptvJson<RawIptvCountry[]>('countries')
  const countries: RawIptvCountry[] = []
  const langCodes = new Set<string>()
  for (const c of countriesRaw) {
    if (!c || typeof c.code !== 'string') continue
    const langs = Array.isArray(c.languages) ? c.languages.filter((x): x is string => typeof x === 'string') : []
    for (const code of langs) langCodes.add(code)
    countries.push({ code: c.code, name: c.name, languages: langs, flag: c.flag })
  }

  const languagesRaw = await fetchIptvJson<RawIptvLanguage[]>('languages')
  const languages: RawIptvLanguage[] = []
  for (const l of languagesRaw) {
    if (!l || typeof l.code !== 'string' || typeof l.name !== 'string') continue
    if (!langCodes.has(l.code)) continue
    languages.push({ code: l.code, name: l.name })
  }

  const categoriesRaw = await fetchIptvJson<RawIptvCategory[]>('categories')
  const categories: RawIptvCategory[] = []
  for (const c of categoriesRaw) {
    if (!c || typeof c.id !== 'string') continue
    categories.push({ id: c.id, name: c.name })
  }

  const result = buildIptvOrgCatalog({ channels, streams, logos, countries, languages, categories }, {})
  g.__hpIptvCatalog = { expires: Date.now() + CATALOG_TTL_MS, result }
  return result
}

/** Applique les filtres d'import à une liste d'items du catalogue. */
export function filterCatalogItems(items: CatalogItem[], filters: CatalogFilters = {}): CatalogItem[] {
  const country = filters.country ? filters.country.toUpperCase() : ''
  const language = filters.language ? filters.language.toLowerCase() : ''
  const category = filters.category ? filters.category.toLowerCase() : ''
  const tokens = normalizeSearch(filters.q).toLowerCase().split(' ').filter(Boolean)
  if (!country && !language && !category && tokens.length === 0) return items
  return items.filter((item) => {
    if (country && item.countryCode !== country) return false
    if (language && !item.languageCodes.includes(language)) return false
    if (category && !item.categories.includes(category)) return false
    if (tokens.length > 0) {
      const hay = normalizeSearch([item.name, ...item.altNames, item.channelId].join(' ')).toLowerCase()
      if (!tokens.every((t) => hay.includes(t))) return false
    }
    return true
  })
}

export type ImportMode = 'preview' | 'selection' | 'full' | 'sync'

export type DiffSample = {
  externalId: string
  channelId: string
  name: string
  countryCode: string | null
  logoUrl: string | null
  categories: string[]
  streamUrl: string
  quality: string | null
  secure: boolean
  labels: string[]
}

export type ModifiedField = { field: string; from: string | null; to: string | null }

export type ModifiedSample = {
  existingId: string
  externalId: string
  name: string
  locked: boolean
  changes: ModifiedField[]
}

export type RemovedSample = { id: string; externalId: string; name: string; locked: boolean }

export type ImportFacets = {
  countries: { code: string; name: string; count: number }[]
  categories: { slug: string; name_fr: string; count: number }[]
}

export type ImportReport = {
  mode: ImportMode
  jobId: string | null
  status: 'success' | 'partial' | 'failed'
  filters: CatalogFilters
  totals: {
    catalogChannels: number
    existingImported: number
    selectedForImport: number
    newTargets: number
    modifiedTargets: number
    removedTargets: number
    lockedModified: number
    unchanged: number
  }
  applied: {
    inserted: number
    updated: number
    removedDisabled: number
    removedFlaggedLocked: number
    skippedLocked: number
    errors: number
  }
  newItems: DiffSample[]
  modified: ModifiedSample[]
  removed: RemovedSample[]
  truncated: { newItems: boolean; modified: boolean; removed: boolean }
  facets: ImportFacets
  sourceStats: CatalogBuildResult['stats']
  generatedAt: string
  error: string | null
}

type ExistingRow = {
  id: string
  external_id: string | null
  name: string
  slug: string
  logo_url: string | null
  country_code: string | null
  language_codes: string[] | null
  categories: string[] | null
  hls_url: string | null
  quality: string | null
  editorial_locked: boolean | null
  source_removed_at: string | null
}

function toSample(item: CatalogItem): DiffSample {
  return {
    externalId: item.externalId,
    channelId: item.channelId,
    name: item.name,
    countryCode: item.countryCode,
    logoUrl: item.logoUrl,
    categories: item.categories,
    streamUrl: item.streamUrl,
    quality: item.quality,
    secure: item.secure,
    labels: item.labels,
  }
}

function sortedJoin(list: string[] | null | undefined): string {
  return [...(list ?? [])].map((x) => x.toLowerCase()).sort().join(',')
}

function computeChanges(item: CatalogItem, row: ExistingRow): ModifiedField[] {
  const changes: ModifiedField[] = []
  const add = (field: string, from: string | null, to: string | null) => {
    if ((from ?? '') !== (to ?? '')) changes.push({ field, from: from === null ? null : from.slice(0, 300), to: to === null ? null : to.slice(0, 300) })
  }
  add('name', row.name, item.name)
  add('logo_url', row.logo_url, item.logoUrl)
  add('country_code', row.country_code, item.countryCode)
  add('language_codes', sortedJoin(row.language_codes), sortedJoin(item.languageCodes))
  add('categories', sortedJoin(row.categories), sortedJoin(item.categories))
  add('hls_url', row.hls_url, item.streamUrl)
  add('quality', row.quality, item.quality)
  if (row.source_removed_at) changes.push({ field: 'source_removed_at', from: row.source_removed_at, to: null })
  return changes
}

async function loadExistingImported(supabase: SupabaseClient): Promise<ExistingRow[]> {
  const out: ExistingRow[] = []
  const pageSize = 1000
  for (let from = 0; from < 60000; from += pageSize) {
    const { data, error } = await supabase
      .from('tv_streams')
      .select(
        'id, external_id, name, slug, logo_url, country_code, language_codes, categories, hls_url, quality, editorial_locked, source_removed_at'
      )
      .eq('provider', 'iptv-org')
      .not('external_id', 'is', null)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) throw new Error(`Lecture des chaînes existantes impossible : ${error.message}`)
    const rows = (data ?? []) as ExistingRow[]
    out.push(...rows)
    if (rows.length < pageSize) break
  }
  return out
}

async function loadAllSlugs(supabase: SupabaseClient): Promise<Set<string>> {
  const slugs = new Set<string>()
  const pageSize = 1000
  for (let from = 0; from < 60000; from += pageSize) {
    const { data, error } = await supabase
      .from('tv_streams')
      .select('slug')
      .order('slug', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) break
    const rows = (data ?? []) as { slug: string }[]
    for (const r of rows) if (r.slug) slugs.add(r.slug)
    if (rows.length < pageSize) break
  }
  return slugs
}

function buildFacets(catalog: CatalogResultWithRef): ImportFacets {
  const countryCounts = new Map<string, number>()
  const categoryCounts = new Map<string, number>()
  for (const item of catalog.items) {
    if (item.countryCode) countryCounts.set(item.countryCode, (countryCounts.get(item.countryCode) ?? 0) + 1)
    for (const c of item.categories) categoryCounts.set(c, (categoryCounts.get(c) ?? 0) + 1)
  }
  const countryNames = new Map<string, string>()
  for (const c of catalog.reference.countries) countryNames.set(c.code, c.name)
  const categories = catalog.reference.categories.map((c) => ({
    slug: c.slug,
    name_fr: c.name_fr,
    count: categoryCounts.get(c.slug) ?? 0,
  }))
  return {
    countries: Array.from(countryCounts.entries())
      .map(([code, count]) => ({ code, name: countryNames.get(code) ?? code, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    categories: categories.sort((a, b) => a.name_fr.localeCompare(b.name_fr, 'fr')),
  }
}

type CatalogResultWithRef = CatalogBuildResult

function emptyReport(mode: ImportMode, filters: CatalogFilters, catalog: CatalogBuildResult): ImportReport {
  return {
    mode,
    jobId: null,
    status: 'success',
    filters,
    totals: {
      catalogChannels: catalog.items.length,
      existingImported: 0,
      selectedForImport: 0,
      newTargets: 0,
      modifiedTargets: 0,
      removedTargets: 0,
      lockedModified: 0,
      unchanged: 0,
    },
    applied: { inserted: 0, updated: 0, removedDisabled: 0, removedFlaggedLocked: 0, skippedLocked: 0, errors: 0 },
    newItems: [],
    modified: [],
    removed: [],
    truncated: { newItems: false, modified: false, removed: false },
    facets: buildFacets(catalog),
    sourceStats: catalog.stats,
    generatedAt: new Date().toISOString(),
    error: null,
  }
}

export type RunImportInput = {
  mode: ImportMode
  filters?: CatalogFilters
  externalIds?: string[]
  userId?: string | null
  forceRefresh?: boolean
}

const SAMPLE_LIMIT = 100

/**
 * Exécute une importation / synchronisation iptv-org.
 * modes :
 *  - preview   : calcule les différences sans rien écrire (sauf le rapport de job) ;
 *  - selection : importe les chaînes sélectionnées (externalIds) ;
 *  - full      : importe tout le résultat filtré (plafonné par sécurité) ;
 *  - sync      : synchronisation automatique/quotidienne (met à jour, marque les retirées,
 *                ajoute les nouvelles uniquement si sync_auto_add est activé).
 */
export async function runImport(supabase: SupabaseClient, input: RunImportInput): Promise<ImportReport> {
  const mode = input.mode
  const filters: CatalogFilters = {
    country: input.filters?.country ? String(input.filters.country).trim().toUpperCase().slice(0, 2) : undefined,
    language: input.filters?.language ? String(input.filters.language).trim().toLowerCase().slice(0, 3) : undefined,
    category: input.filters?.category ? String(input.filters.category).trim().toLowerCase().slice(0, 40) : undefined,
    q: input.filters?.q ? String(input.filters.q).slice(0, 60) : undefined,
  }
  if (filters.country && !/^[A-Z]{2}$/.test(filters.country)) delete filters.country
  if (filters.language && !/^[a-z]{2,3}$/.test(filters.language)) delete filters.language
  if (filters.category && !/^[a-z0-9_-]{1,40}$/.test(filters.category)) delete filters.category

  const settings = await getTvSettings(supabase)
  const { data: providerRow } = await supabase.from('tv_providers').select('is_enabled').eq('slug', 'iptv-org').maybeSingle()
  if (providerRow && (providerRow as { is_enabled?: boolean }).is_enabled === false) {
    throw new Error('Le fournisseur iptv-org est désactivé dans Paramètres → Fournisseurs.')
  }
  const catalog = await loadIptvOrgCatalog(input.forceRefresh === true)
  const report = emptyReport(mode, filters, catalog)
  const catalogById = new Map(catalog.items.map((i) => [i.externalId, i]))

  const hasFilters = Boolean(filters.country || filters.language || filters.category || filters.q)
  const filteredItems = filterCatalogItems(catalog.items, filters)

  let selectedSet: Set<string> | null = null
  if (mode === 'selection') {
    const ids = Array.from(new Set((input.externalIds ?? []).filter((x): x is string => typeof x === 'string' && x.length > 0)))
    if (ids.length === 0) throw new Error('Aucune chaîne sélectionnée.')
    if (ids.length > settings.import_max_selection) {
      throw new Error(`Sélection trop grande : ${ids.length} chaînes (maximum ${settings.import_max_selection}).`)
    }
    selectedSet = new Set(ids)
  }

  // Job d'import (traçabilité)
  const { data: jobRow, error: jobError } = await supabase
    .from('tv_import_jobs')
    .insert({ provider: 'iptv-org', mode, status: 'running', filters, created_by: input.userId ?? null })
    .select('id')
    .single()
  if (jobError) throw new Error(`Création du job d’import impossible : ${jobError.message}`)
  const jobId = String((jobRow as { id: string }).id)
  report.jobId = jobId

  const finishJob = async (status: 'success' | 'partial' | 'failed', reportError: string | null) => {
    report.status = status
    report.error = reportError
    const jobReport = {
      totals: report.totals,
      applied: report.applied,
      newItems: report.newItems.slice(0, 30),
      modified: report.modified.slice(0, 30),
      removed: report.removed.slice(0, 30),
      truncated: report.truncated,
      sourceStats: report.sourceStats,
      generatedAt: report.generatedAt,
      error: reportError,
    }
    await supabase
      .from('tv_import_jobs')
      .update({ status, stats: report.applied, report: jobReport, error: reportError, finished_at: new Date().toISOString() })
      .eq('id', jobId)
  }

  try {
    const existing = await loadExistingImported(supabase)
    const byExternal = new Map<string, ExistingRow>()
    for (const row of existing) if (row.external_id) byExternal.set(row.external_id, row)
    const catalogIds = new Set(catalog.items.map((i) => i.externalId))

    // Diff global (catalogue complet) pour ne jamais marquer à tort une chaîne "retirée"
    const newAll: CatalogItem[] = []
    const modifiedAll: ModifiedSample[] = []
    const modifiedItems = new Map<string, CatalogItem>()
    let lockedModified = 0
    let unchanged = 0

    for (const item of catalog.items) {
      const row = byExternal.get(item.externalId)
      if (!row) {
        newAll.push(item)
        continue
      }
      const changes = computeChanges(item, row)
      if (changes.length === 0) {
        unchanged += 1
        continue
      }
      const locked = row.editorial_locked === true
      if (locked) lockedModified += 1
      modifiedAll.push({ existingId: row.id, externalId: item.externalId, name: item.name, locked, changes })
      if (!locked) modifiedItems.set(item.externalId, item)
    }

    const removedAll: RemovedSample[] = existing
      .filter((row) => row.external_id && !catalogIds.has(row.external_id) && !row.source_removed_at)
      .map((row) => ({ id: row.id, externalId: row.external_id as string, name: row.name, locked: row.editorial_locked === true }))

    // Cibles selon le mode
    const filterMatch = (item: CatalogItem) => {
      if (!hasFilters) return true
      return filterCatalogItems([item], filters).length > 0
    }

    let newTargets: CatalogItem[] = []
    let modifiedTargets: ModifiedSample[] = []
    let removedTargets: RemovedSample[] = []
    let selectedForImport = 0

    if (mode === 'preview') {
      newTargets = newAll.filter(filterMatch)
      modifiedTargets = modifiedAll.filter((m) => {
        const item = catalogById.get(m.externalId)
        return item ? filterMatch(item) : false
      })
      removedTargets = removedAll
    } else if (mode === 'selection') {
      newTargets = newAll.filter((i) => selectedSet?.has(i.externalId))
      modifiedTargets = modifiedAll.filter((m) => selectedSet?.has(m.externalId))
      selectedForImport = selectedSet ? selectedSet.size : 0
      removedTargets = []
    } else if (mode === 'full') {
      newTargets = newAll.filter(filterMatch).slice(0, FULL_IMPORT_SAFETY_CAP)
      modifiedTargets = modifiedAll.filter((m) => {
        const item = catalogById.get(m.externalId)
        return item ? filterMatch(item) : false
      })
      selectedForImport = newTargets.length + modifiedTargets.length
      removedTargets = hasFilters ? [] : removedAll
    } else {
      // sync
      newTargets = settings.sync_auto_add ? newAll.slice(0, FULL_IMPORT_SAFETY_CAP) : []
      modifiedTargets = modifiedAll
      selectedForImport = newTargets.length + modifiedTargets.length
      removedTargets = removedAll
    }

    report.totals = {
      catalogChannels: catalog.items.length,
      existingImported: existing.length,
      selectedForImport,
      newTargets: newTargets.length,
      modifiedTargets: modifiedTargets.length,
      removedTargets: removedTargets.length,
      lockedModified,
      unchanged,
    }
    report.newItems = newTargets.slice(0, SAMPLE_LIMIT).map(toSample)
    report.truncated.newItems = newTargets.length > SAMPLE_LIMIT
    report.modified = modifiedTargets.slice(0, SAMPLE_LIMIT)
    report.truncated.modified = modifiedTargets.length > SAMPLE_LIMIT
    report.removed = removedTargets.slice(0, SAMPLE_LIMIT)
    report.truncated.removed = removedTargets.length > SAMPLE_LIMIT

    // ---- Application ----
    if (mode !== 'preview') {
      let errors = 0
      const nowIso = new Date().toISOString()
      if (newTargets.length > 0) {
        // Référentiels (pays / langues / catégories) nécessaires aux clés étrangères
        const isoCountries = new Set(newTargets.map((i) => i.countryCode).filter((c): c is string => Boolean(c)))
        const countriesToUpsert = catalog.reference.countries.filter((c) => isoCountries.has(c.code))
        if (countriesToUpsert.length > 0) {
          const { error } = await supabase.from('tv_countries').upsert(
            countriesToUpsert.map((c) => ({ code: c.code, name: c.name, flag: c.flag, default_languages: c.languages, is_active: true })),
            { onConflict: 'code', ignoreDuplicates: true }
          )
          if (error) {
            errors += 1
            console.error('[importer] upsert tv_countries:', error.message)
          }
        }
        const langsNeeded = new Set(newTargets.flatMap((i) => i.languageCodes))
        const langsToUpsert = catalog.reference.languages.filter((l) => langsNeeded.has(l.code))
        if (langsToUpsert.length > 0) {
          const { error } = await supabase.from('tv_languages').upsert(
            langsToUpsert.map((l) => ({ code: l.code, name: l.name, is_active: true })),
            { onConflict: 'code', ignoreDuplicates: true }
          )
          if (error) {
            errors += 1
            console.error('[importer] upsert tv_languages:', error.message)
          }
        }
        const catsNeeded = new Set(newTargets.flatMap((i) => i.categories))
        const catsToUpsert = catalog.reference.categories.filter((c) => catsNeeded.has(c.slug))
        if (catsToUpsert.length > 0) {
          const { error } = await supabase.from('tv_categories').upsert(
            catsToUpsert.map((c) => ({ slug: c.slug, name_fr: c.name_fr, name_en: c.name_en, is_active: true })),
            { onConflict: 'slug', ignoreDuplicates: true }
          )
          if (error) {
            errors += 1
            console.error('[importer] upsert tv_categories:', error.message)
          }
        }

        const slugs = await loadAllSlugs(supabase)
        const rows = newTargets.map((item) => {
          let slug = `${item.slugBase || 'chaine'}-${shortHash(item.channelId)}`.slice(0, 80)
          let n = 2
          while (slugs.has(slug)) {
            slug = `${`${item.slugBase || 'chaine'}-${shortHash(item.channelId)}`.slice(0, 74)}-${n}`
            n += 1
          }
          slugs.add(slug)
          return {
            external_id: item.externalId,
            name: item.name,
            slug,
            hls_url: item.streamUrl,
            stream_source_url: item.streamUrl,
            provider: 'iptv-org',
            stream_type: 'hls',
            quality: item.quality,
            logo_url: item.logoUrl,
            country_code: item.countryCode,
            language_codes: item.languageCodes,
            categories: item.categories,
            description: `Chaîne importée du catalogue public iptv-org${item.website ? ` — site : ${item.website}` : ''}. Droits à vérifier avant publication.`,
            status: 'pending',
            is_active: false,
            is_live: false,
            is_official: false,
            is_featured: false,
            editorial_locked: false,
            epg_channel_id: item.channelId,
            updated_at: nowIso,
          }
        })
        const batchSize = mode === 'selection' ? Math.min(settings.import_batch_size, 200) : settings.import_batch_size
        for (const batch of chunkArray(rows, batchSize)) {
          const { data, error } = await supabase
            .from('tv_streams')
            .upsert(batch, { onConflict: 'external_id', ignoreDuplicates: true })
            .select('id')
          if (error) {
            errors += 1
            console.error('[importer] insertion lot:', error.message)
            continue
          }
          report.applied.inserted += Array.isArray(data) ? data.length : 1
        }
      }

      // Mises à jour des chaînes non verrouillées
      const updates = modifiedTargets.filter((m) => !m.locked)
      report.applied.skippedLocked = modifiedTargets.length - updates.length
      let cursor = 0
      const worker = async () => {
        while (cursor < updates.length) {
          const m = updates[cursor]
          cursor += 1
          const item = modifiedItems.get(m.externalId)
          if (!item) continue
          const { error } = await supabase
            .from('tv_streams')
            .update({
              name: item.name,
              logo_url: item.logoUrl,
              country_code: item.countryCode,
              language_codes: item.languageCodes,
              categories: item.categories,
              hls_url: item.streamUrl,
              stream_source_url: item.streamUrl,
              quality: item.quality,
              source_removed_at: null,
              updated_at: nowIso,
            })
            .eq('id', m.existingId)
            .eq('editorial_locked', false)
          if (error) {
            errors += 1
            console.error('[importer] mise à jour:', error.message)
          } else {
            report.applied.updated += 1
          }
        }
      }
      await Promise.all([worker(), worker(), worker(), worker()])

      // Chaînes retirées de la source : marquage + désactivation (jamais de suppression)
      const removable = removedTargets.filter((r) => !r.locked).map((r) => r.id)
      const lockedRemoved = removedTargets.filter((r) => r.locked).map((r) => r.id)
      for (const batch of chunkArray(removable, 100)) {
        const { error } = await supabase
          .from('tv_streams')
          .update({ source_removed_at: nowIso, is_active: false, status: 'disabled', is_live: false, updated_at: nowIso })
          .in('id', batch)
          .eq('provider', 'iptv-org')
          .eq('editorial_locked', false)
        if (error) {
          errors += 1
          console.error('[importer] retrait chaîne:', error.message)
        } else {
          report.applied.removedDisabled += batch.length
        }
      }
      for (const batch of chunkArray(lockedRemoved, 100)) {
        const { error } = await supabase
          .from('tv_streams')
          .update({ source_removed_at: nowIso, updated_at: nowIso })
          .in('id', batch)
          .eq('provider', 'iptv-org')
        if (error) {
          errors += 1
        } else {
          report.applied.removedFlaggedLocked += batch.length
        }
      }

      report.applied.errors = errors
      report.generatedAt = new Date().toISOString()
      await finishJob(errors > 0 ? 'partial' : 'success', errors > 0 ? `${errors} erreur(s) pendant l’import.` : null)
    } else {
      report.generatedAt = new Date().toISOString()
      await finishJob('success', null)
    }

    return report
  } catch (err) {
    const message = (err as Error)?.message || 'Erreur inconnue pendant l’import.'
    await finishJob('failed', message).catch(() => {})
    throw err
  }
}

/**
 * Synchronisation automatique (cron) : applique la synchro si due et activée.
 * Retourne null si rien à faire.
 */
export async function runDueSync(supabase: SupabaseClient, opts: { force?: boolean; now?: Date } = {}): Promise<ImportReport | null> {
  const settings = await getTvSettings(supabase)
  const now = opts.now ?? new Date()
  if (!opts.force) {
    if (!settings.sync_enabled) return null
    const last = await getLastSyncAt(supabase)
    if (last) {
      const elapsedHours = (now.getTime() - new Date(last).getTime()) / 3_600_000
      if (elapsedHours < settings.sync_interval_hours) return null
    }
    // Évite deux synchronisations concurrentes
    if (await hasRunningJob(supabase, 'sync')) return null
  }
  return runImport(supabase, { mode: 'sync', userId: null })
}

async function getLastSyncAt(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase
    .from('tv_import_jobs')
    .select('started_at')
    .eq('mode', 'sync')
    .in('status', ['success', 'partial'])
    .order('started_at', { ascending: false })
    .limit(1)
  return data && data.length > 0 ? (data[0] as { started_at: string }).started_at : null
}

async function hasRunningJob(supabase: SupabaseClient, mode: ImportMode): Promise<boolean> {
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('tv_import_jobs')
    .select('id')
    .eq('mode', mode)
    .eq('status', 'running')
    .gte('started_at', since)
    .limit(1)
  return Boolean(data && data.length > 0)
}
