import type { SupabaseClient } from '@supabase/supabase-js'
import { sanitizeText, normalizeSearch, validateImageUrl, validateRemoteUrl, slugify } from './validation'
import { parseXmltv, timezoneOffsetMinutes } from './xmltv'
import { safeFetch, readTextLimited } from './ssrf'
import { getTvSettings } from './settings'
import { logTvAudit } from './audit'
import { chunkArray } from './iptvorg'

type Body = Record<string, unknown>

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1 || value === '1') return true
  if (value === 'false' || value === 0 || value === '0') return false
  return fallback
}

function has(body: Body, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined
}

function parseIsoDate(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

function emptyToNull(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return null
  return value
}

export type ProgramResult = { ok: true; program: Record<string, unknown> } | { ok: false; status: number; error: string }

type ProgramRow = {
  id: string
  stream_id: string | null
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
  is_published: boolean
  is_direct: boolean
  source: string
}

async function streamExists(supabase: SupabaseClient, streamId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(streamId)) return false
  const { data, error } = await supabase.from('tv_streams').select('id').eq('id', streamId).maybeSingle()
  return !error && Boolean(data)
}

export async function createProgram(supabase: SupabaseClient, body: Body, userId: string | null, req?: Request): Promise<ProgramResult> {
  const streamId = typeof body.stream_id === 'string' ? body.stream_id.trim() : ''
  if (!streamId || !(await streamExists(supabase, streamId))) {
    return { ok: false, status: 400, error: 'Chaîne (stream_id) introuvable.' }
  }
  const title = sanitizeText(body.title, 200)
  if (!title || title.length < 2) return { ok: false, status: 400, error: 'Le titre du programme est obligatoire.' }
  const start_at = parseIsoDate(body.start_at)
  if (!start_at) return { ok: false, status: 400, error: 'Date/heure de début invalide.' }
  const end_at = parseIsoDate(body.end_at)
  if (!end_at) return { ok: false, status: 400, error: 'Date/heure de fin invalide.' }
  if (new Date(end_at).getTime() <= new Date(start_at).getTime()) {
    return { ok: false, status: 400, error: 'La fin du programme doit être postérieure au début.' }
  }
  let cover_image_url: string | null = null
  const rawCover = emptyToNull(body.cover_image_url)
  if (rawCover !== null) {
    const v = validateImageUrl(rawCover)
    if (!v.ok) return { ok: false, status: 400, error: `Image de couverture : ${v.error}` }
    cover_image_url = v.url.toString()
  }
  const is_live = asBool(body.is_live, false)
  const is_replay = asBool(body.is_replay, false)
  const is_published = asBool(body.is_published, true)
  const is_direct = asBool(body.is_direct, false) || is_live
  const nowIso = new Date().toISOString()
  const { data, error } = await supabase
    .from('tv_programs')
    .insert({
      stream_id: streamId,
      title,
      description: sanitizeText(body.description, 2000),
      cover_image_url,
      start_at,
      end_at,
      is_live,
      is_replay,
      is_published,
      is_direct,
      source: 'manual',
      external_id: null,
      epg_source_id: null,
      updated_at: nowIso,
    })
    .select('*')
    .single()
  if (error) return { ok: false, status: 500, error: `Création du programme impossible : ${error.message}` }
  await logTvAudit(supabase, userId, 'tv.program.create', 'tv_programs', String((data as { id: string }).id), { stream_id: streamId, title, start_at, end_at, is_live, is_direct, is_published }, null, req)
  return { ok: true, program: data as Record<string, unknown> }
}

export async function updateProgram(
  supabase: SupabaseClient,
  id: string,
  body: Body,
  userId: string | null,
  req?: Request
): Promise<ProgramResult> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, status: 400, error: 'Identifiant invalide.' }
  const { data: existingRaw, error: loadErr } = await supabase.from('tv_programs').select('*').eq('id', id).maybeSingle()
  if (loadErr || !existingRaw) return { ok: false, status: 404, error: 'Programme introuvable.' }
  const existing = existingRaw as ProgramRow
  if (existing.source === 'epg') {
    return { ok: false, status: 400, error: 'Programme importé par EPG : non modifiable manuellement (relancez l’import ou créez un programme manuel).' }
  }

  let streamId = existing.stream_id
  if (has(body, 'stream_id')) {
    streamId = typeof body.stream_id === 'string' ? body.stream_id.trim() : ''
    if (!streamId || !(await streamExists(supabase, streamId))) return { ok: false, status: 400, error: 'Chaîne (stream_id) introuvable.' }
  }
  const title = has(body, 'title') ? sanitizeText(body.title, 200) : existing.title
  if (!title || title.length < 2) return { ok: false, status: 400, error: 'Le titre du programme est obligatoire.' }
  const start_at = has(body, 'start_at') ? parseIsoDate(body.start_at) : existing.start_at
  if (!start_at) return { ok: false, status: 400, error: 'Date/heure de début invalide.' }
  const end_at = has(body, 'end_at') ? parseIsoDate(body.end_at) : existing.end_at
  if (!end_at) return { ok: false, status: 400, error: 'Date/heure de fin invalide.' }
  if (new Date(end_at).getTime() <= new Date(start_at).getTime()) {
    return { ok: false, status: 400, error: 'La fin du programme doit être postérieure au début.' }
  }
  let cover_image_url = existing.cover_image_url
  if (has(body, 'cover_image_url')) {
    const raw = emptyToNull(body.cover_image_url)
    if (raw === null) cover_image_url = null
    else {
      const v = validateImageUrl(raw)
      if (!v.ok) return { ok: false, status: 400, error: `Image de couverture : ${v.error}` }
      cover_image_url = v.url.toString()
    }
  }
  const is_live = has(body, 'is_live') ? asBool(body.is_live, existing.is_live) : existing.is_live
  const is_replay = has(body, 'is_replay') ? asBool(body.is_replay, existing.is_replay) : existing.is_replay
  const is_published = has(body, 'is_published') ? asBool(body.is_published, existing.is_published) : existing.is_published
  const is_direct = has(body, 'is_direct') ? asBool(body.is_direct, existing.is_direct) : existing.is_direct
  const description = has(body, 'description') ? sanitizeText(body.description, 2000) : existing.description
  const nowIso = new Date().toISOString()
  const { data, error } = await supabase
    .from('tv_programs')
    .update({
      stream_id: streamId,
      title,
      description,
      cover_image_url,
      start_at,
      end_at,
      is_live,
      is_replay,
      is_published,
      is_direct,
      updated_at: nowIso,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) return { ok: false, status: 500, error: `Mise à jour impossible : ${error.message}` }
  await logTvAudit(supabase, userId, 'tv.program.update', 'tv_programs', id, { title, start_at, end_at, is_live, is_direct, is_published }, { title: existing.title, start_at: existing.start_at, is_published: existing.is_published }, req)
  return { ok: true, program: data as Record<string, unknown> }
}

export async function deleteProgram(
  supabase: SupabaseClient,
  id: string,
  userId: string | null,
  req?: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, status: 400, error: 'Identifiant invalide.' }
  const { data: existingRaw, error: loadErr } = await supabase.from('tv_programs').select('id, title, stream_id, source, start_at').eq('id', id).maybeSingle()
  if (loadErr || !existingRaw) return { ok: false, status: 404, error: 'Programme introuvable.' }
  const existing = existingRaw as { id: string; title: string; stream_id: string | null; source: string; start_at: string }
  if (existing.source === 'epg') {
    return { ok: false, status: 400, error: 'Programme EPG : suppression manuelle désactivée (relancez l’import de la source).' }
  }
  const { error } = await supabase.from('tv_programs').delete().eq('id', id)
  if (error) return { ok: false, status: 500, error: `Suppression impossible : ${error.message}` }
  await logTvAudit(supabase, userId, 'tv.program.delete', 'tv_programs', id, null, { title: existing.title, stream_id: existing.stream_id, start_at: existing.start_at }, req)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// EPG (XMLTV)
// ---------------------------------------------------------------------------

export type EpgImportSummary = {
  sourceId: string
  sourceName: string
  fetchedBytes: number
  xmlChannels: number
  xmlProgrammes: number
  matchedChannels: number
  matchedStreams: number
  inserted: number
  skippedUnmatched: number
  skippedOutOfWindow: number
  truncated: boolean
  error: string | null
}

type EpgSourceRow = { id: string; name: string; url: string; is_enabled: boolean }

const EPG_MAX_BYTES = 15 * 1024 * 1024

function normalizeName(value: string): string {
  return normalizeSearch(value).toLowerCase()
}

export async function importEpg(
  supabase: SupabaseClient,
  body: Body,
  userId: string | null,
  req?: Request
): Promise<{ ok: true; summary: EpgImportSummary } | { ok: false; status: number; error: string }> {
  let sourceId: string | null = typeof body.source_id === 'string' && body.source_id ? body.source_id.trim() : null
  let source: EpgSourceRow | null = null

  if (sourceId) {
    if (!/^[0-9a-f-]{36}$/i.test(sourceId)) return { ok: false, status: 400, error: 'Source EPG invalide.' }
    const { data, error } = await supabase.from('tv_epg_sources').select('id, name, url, is_enabled').eq('id', sourceId).maybeSingle()
    if (error || !data) return { ok: false, status: 404, error: 'Source EPG introuvable.' }
    source = data as EpgSourceRow
    if (!source.is_enabled) return { ok: false, status: 400, error: 'Cette source EPG est désactivée.' }
  } else {
    // Création d'une nouvelle source
    const name = sanitizeText(body.name, 120)
    if (!name || name.length < 2) return { ok: false, status: 400, error: 'Nom de la source EPG obligatoire.' }
    const urlCheck = validateRemoteUrl(body.url)
    if (!urlCheck.ok) return { ok: false, status: 400, error: `URL du guide XMLTV : ${urlCheck.error}` }
    let countryCode: string | null = null
    if (typeof body.country_code === 'string' && body.country_code.trim()) {
      countryCode = body.country_code.trim().toUpperCase()
      if (!/^[A-Z]{2}$/.test(countryCode)) return { ok: false, status: 400, error: 'Code pays invalide.' }
      const { data: c } = await supabase.from('tv_countries').select('code').eq('code', countryCode).maybeSingle()
      if (!c) return { ok: false, status: 400, error: `Pays inconnu : ${countryCode}` }
    }
    const { data, error } = await supabase
      .from('tv_epg_sources')
      .insert({ name, url: urlCheck.url.toString(), format: 'xmltv', country_code: countryCode, is_enabled: true, created_by: userId })
      .select('id, name, url, is_enabled')
      .single()
    if (error || !data) return { ok: false, status: 500, error: `Création de la source EPG impossible : ${error?.message || 'erreur inconnue'}` }
    source = data as EpgSourceRow
    sourceId = source.id
    await logTvAudit(supabase, userId, 'tv.epg.source.create', 'tv_epg_sources', source.id, { name, url: source.url }, null, req)
  }

  const summary: EpgImportSummary = {
    sourceId: source.id,
    sourceName: source.name,
    fetchedBytes: 0,
    xmlChannels: 0,
    xmlProgrammes: 0,
    matchedChannels: 0,
    matchedStreams: 0,
    inserted: 0,
    skippedUnmatched: 0,
    skippedOutOfWindow: 0,
    truncated: false,
    error: null,
  }

  const markSource = async (status: 'success' | 'partial' | 'failed', error: string | null, count: number) => {
    await supabase
      .from('tv_epg_sources')
      .update({ last_import_at: new Date().toISOString(), last_status: status, last_error: error, last_program_count: count, updated_at: new Date().toISOString() })
      .eq('id', source!.id)
  }

  try {
    // 1) Téléchargement sécurisé (SSRF) + taille limitée
    const fetched = await safeFetch(source.url, { timeoutMs: 20000, maxRedirects: 3, headers: { accept: 'application/xml,text/xml,*/*' } })
    if (!fetched.ok) {
      await markSource('failed', fetched.error, 0)
      return { ok: false, status: 502, error: `Téléchargement du guide impossible : ${fetched.error}` }
    }
    if (fetched.response.status !== 200) {
      try {
        await fetched.response.body?.cancel()
      } catch {
        /* ignore */
      }
      const msg = `Le serveur du guide a répondu HTTP ${fetched.response.status}.`
      await markSource('failed', msg, 0)
      return { ok: false, status: 502, error: msg }
    }
    const contentLength = Number(fetched.response.headers.get('content-length') || '0')
    if (contentLength > EPG_MAX_BYTES) {
      try {
        await fetched.response.body?.cancel()
      } catch {
        /* ignore */
      }
      const msg = 'Guide XMLTV trop volumineux (15 Mo maximum).'
      await markSource('failed', msg, 0)
      return { ok: false, status: 400, error: msg }
    }
    const bodyText = await readTextLimited(fetched.response, EPG_MAX_BYTES)
    summary.fetchedBytes = bodyText.bytes
    if (bodyText.truncated) {
      await markSource('failed', 'Guide XMLTV trop volumineux (15 Mo maximum).', 0)
      return { ok: false, status: 400, error: 'Guide XMLTV trop volumineux (15 Mo maximum).' }
    }

    // 2) Analyse XMLTV
    const settings = await getTvSettings(supabase)
    const offset = timezoneOffsetMinutes(settings.epg_timezone, new Date())
    const parsed = parseXmltv(bodyText.text, { maxProgrammes: 25000, defaultOffsetMinutes: offset })
    if (!parsed.valid) {
      const msg = parsed.error || 'Guide XMLTV invalide.'
      await markSource('failed', msg, 0)
      return { ok: false, status: 422, error: msg }
    }
    summary.xmlChannels = parsed.channels.length
    summary.xmlProgrammes = parsed.programmes.length
    summary.truncated = parsed.truncated

    // 3) Correspondance avec les chaînes (epg_channel_id, slug, nom)
    const streams: { id: string; slug: string; name: string; epg_channel_id: string | null }[] = []
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await supabase
        .from('tv_streams')
        .select('id, slug, name, epg_channel_id')
        .order('id', { ascending: true })
        .range(from, from + 999)
      if (error) break
      const batch = (data ?? []) as typeof streams
      streams.push(...batch)
      if (batch.length < 1000) break
    }
    const byEpg = new Map<string, string[]>()
    const bySlug = new Map<string, string[]>()
    const byName = new Map<string, string[]>()
    const pushMap = (map: Map<string, string[]>, key: string, id: string) => {
      if (!key) return
      const list = map.get(key) ?? []
      if (list.length < 4 && !list.includes(id)) list.push(id)
      map.set(key, list)
    }
    for (const s of streams) {
      if (s.epg_channel_id) pushMap(byEpg, s.epg_channel_id.trim().toLowerCase(), s.id)
      pushMap(bySlug, s.slug.trim().toLowerCase(), s.id)
      pushMap(byName, normalizeName(s.name), s.id)
    }

    const matchesByXmlChannel = new Map<string, string[]>()
    const allXmlChannelIds = new Set<string>(parsed.channels.map((c) => c.id))
    for (const p of parsed.programmes) allXmlChannelIds.add(p.channelId)
    for (const xmlCh of parsed.channels) {
      const ids = new Set<string>()
      const keys = [xmlCh.id, ...xmlCh.names]
      for (const key of keys) {
        for (const id of byEpg.get(key.trim().toLowerCase()) ?? []) ids.add(id)
        if (keys.indexOf(key) === 0) {
          for (const id of bySlug.get(key.trim().toLowerCase()) ?? []) ids.add(id)
        }
        for (const id of byName.get(normalizeName(key)) ?? []) ids.add(id)
        if (ids.size >= 4) break
      }
      if (ids.size > 0) matchesByXmlChannel.set(xmlCh.id, Array.from(ids).slice(0, 4))
    }
    // Programmes dont la chaîne XMLTV n'a pas de bloc <channel>
    for (const xmlId of Array.from(allXmlChannelIds)) {
      if (matchesByXmlChannel.has(xmlId)) continue
      const ids = new Set<string>()
      for (const id of byEpg.get(xmlId.toLowerCase()) ?? []) ids.add(id)
      for (const id of bySlug.get(xmlId.toLowerCase()) ?? []) ids.add(id)
      if (ids.size > 0) matchesByXmlChannel.set(xmlId, Array.from(ids).slice(0, 4))
    }
    summary.matchedChannels = matchesByXmlChannel.size
    summary.matchedStreams = Array.from(new Set(Array.from(matchesByXmlChannel.values()).flat())).length

    // 4) Fenêtre temporelle : maintenant - 6 h → maintenant + 9 jours
    const fromIso = new Date(Date.now() - 6 * 3600_000).toISOString()
    const toIso = new Date(Date.now() + 9 * 24 * 3600_000).toISOString()
    const rows: Record<string, unknown>[] = []
    for (const p of parsed.programmes) {
      const targets = matchesByXmlChannel.get(p.channelId)
      if (!targets || targets.length === 0) {
        summary.skippedUnmatched += 1
        continue
      }
      if (p.start < fromIso || p.start >= toIso) {
        summary.skippedOutOfWindow += 1
        continue
      }
      const externalId = `${p.channelId}|${p.start}`.slice(0, 300)
      for (const streamId of targets) {
        rows.push({
          stream_id: streamId,
          title: p.title,
          description: p.description,
          cover_image_url: null,
          start_at: p.start,
          end_at: p.stop,
          is_live: false,
          is_replay: false,
          source: 'epg',
          external_id: externalId,
          epg_source_id: source.id,
          is_published: true,
          is_direct: false,
        })
      }
      if (rows.length >= 30000) {
        summary.truncated = true
        break
      }
    }

    // 5) Remplace les programmes EPG de cette source sur la fenêtre
    const { error: delErr } = await supabase
      .from('tv_programs')
      .delete()
      .eq('epg_source_id', source.id)
      .eq('source', 'epg')
      .gte('start_at', fromIso)
    if (delErr) {
      const msg = `Nettoyage des anciens programmes impossible : ${delErr.message}`
      await markSource('failed', msg, 0)
      return { ok: false, status: 500, error: msg }
    }

    let errors = 0
    for (const batch of chunkArray(rows, 200)) {
      const { error } = await supabase.from('tv_programs').insert(batch)
      if (error) {
        errors += 1
        console.error('[epg] insertion lot:', error.message)
      } else {
        summary.inserted += batch.length
      }
    }
    if (errors > 0) summary.error = `${errors} lot(s) en erreur pendant l’insertion.`

    const status = errors > 0 ? 'partial' : 'success'
    await markSource(status, summary.error, summary.inserted)
    await logTvAudit(
      supabase,
      userId,
      'tv.epg.import',
      'tv_epg_sources',
      source.id,
      { inserted: summary.inserted, xmlProgrammes: summary.xmlProgrammes, matchedChannels: summary.matchedChannels, errors },
      null,
      req
    )
    return { ok: true, summary }
  } catch (err) {
    const msg = (err as Error)?.message || 'Erreur inconnue pendant l’import EPG.'
    await markSource('failed', msg.slice(0, 500), 0).catch(() => {})
    return { ok: false, status: 500, error: msg }
  }
}

export async function deleteEpgSource(
  supabase: SupabaseClient,
  id: string,
  userId: string | null,
  req?: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, status: 400, error: 'Identifiant invalide.' }
  const { data: existing, error: loadErr } = await supabase.from('tv_epg_sources').select('id, name').eq('id', id).maybeSingle()
  if (loadErr || !existing) return { ok: false, status: 404, error: 'Source EPG introuvable.' }
  // Supprime les programmes associés puis la source
  const { error: progErr } = await supabase.from('tv_programs').delete().eq('epg_source_id', id).eq('source', 'epg')
  if (progErr) return { ok: false, status: 500, error: `Suppression des programmes EPG impossible : ${progErr.message}` }
  const { error } = await supabase.from('tv_epg_sources').delete().eq('id', id)
  if (error) return { ok: false, status: 500, error: `Suppression impossible : ${error.message}` }
  await logTvAudit(supabase, userId, 'tv.epg.source.delete', 'tv_epg_sources', id, null, { name: (existing as { name: string }).name }, req)
  return { ok: true }
}
