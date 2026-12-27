import type { SupabaseClient } from '@supabase/supabase-js'
import { checkHlsStream } from './hls'
import { getTvSettings } from './settings'

/**
 * Surveillance automatique des flux TV.
 *
 * Chaque vérification va au-delà du code HTTP 200 : manifeste HLS valide,
 * présence de segments et sonde des premiers octets du premier segment.
 * Les échecs répétés ouvrent un incident et basculent la chaîne en
 * "offline" (ou "invalid" si le manifeste est invalide) sans jamais la
 * supprimer. Le rétablissement ferme l'incident et remet la chaîne en ligne.
 */

export type MonitorResultRow = {
  streamId: string
  name: string
  slug: string
  available: boolean
  httpStatus: number | null
  responseMs: number
  segmentsFound: number
  manifestValid: boolean
  error: string | null
  statusBefore: string
  statusAfter: string
  consecutiveFailures: number
  incident: 'none' | 'opened' | 'escalated' | 'resolved'
}

export type MonitorRunSummary = {
  checked: number
  ok: number
  failed: number
  recovered: number
  markedOffline: number
  markedInvalid: number
  incidentsOpened: number
  incidentsEscalated: number
  incidentsResolved: number
  results: MonitorResultRow[]
  startedAt: string
  finishedAt: string
}

type Candidate = {
  id: string
  name: string
  slug: string
  hls_url: string | null
  stream_type: string | null
  status: string
  is_active: boolean
  consecutive_failures: number | null
  last_checked_at: string | null
}

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(Math.max(concurrency, 1), Math.max(items.length, 1)) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await fn(items[index])
    }
  })
  await Promise.all(workers)
  return results
}

/** Sélectionne les flux à vérifier : jamais contrôlés d'abord, puis les plus anciens. */
async function pickCandidates(supabase: SupabaseClient, limit: number, streamIds?: string[]): Promise<Candidate[]> {
  const columns = 'id, name, slug, hls_url, stream_type, status, is_active, consecutive_failures, last_checked_at'
  if (streamIds && streamIds.length > 0) {
    const { data, error } = await supabase.from('tv_streams').select(columns).in('id', streamIds.slice(0, limit))
    if (error) throw new Error(`Sélection des flux impossible : ${error.message}`)
    return (data ?? []) as Candidate[]
  }

  const picked: Candidate[] = []
  const { data: never, error: e1 } = await supabase
    .from('tv_streams')
    .select(columns)
    .eq('is_active', true)
    .not('hls_url', 'is', null)
    .is('last_checked_at', null)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (e1) throw new Error(`Sélection des flux impossible : ${e1.message}`)
  picked.push(...((never ?? []) as Candidate[]))

  if (picked.length < limit) {
    const { data: oldest, error: e2 } = await supabase
      .from('tv_streams')
      .select(columns)
      .eq('is_active', true)
      .not('hls_url', 'is', null)
      .not('last_checked_at', 'is', null)
      .order('last_checked_at', { ascending: true })
      .limit(limit - picked.length)
    if (e2) throw new Error(`Sélection des flux impossible : ${e2.message}`)
    picked.push(...((oldest ?? []) as Candidate[]))
  }
  return picked
}

type OpenIncident = { id: string; stream_id: string; severity: string }

export async function runMonitorBatch(
  supabase: SupabaseClient,
  opts: { limit?: number; streamIds?: string[]; checkType?: 'manual' | 'scheduled'; allowPrivateForTest?: boolean } = {}
): Promise<MonitorRunSummary> {
  const startedAt = new Date().toISOString()
  const settings = await getTvSettings(supabase)
  const batchSize = Math.min(Math.max(opts.limit ?? settings.monitor_batch_size, 1), 50)
  const checkType = opts.checkType ?? 'manual'

  const candidates = await pickCandidates(supabase, batchSize, opts.streamIds)
  const summary: MonitorRunSummary = {
    checked: 0,
    ok: 0,
    failed: 0,
    recovered: 0,
    markedOffline: 0,
    markedInvalid: 0,
    incidentsOpened: 0,
    incidentsEscalated: 0,
    incidentsResolved: 0,
    results: [],
    startedAt,
    finishedAt: startedAt,
  }
  if (candidates.length === 0) {
    summary.finishedAt = new Date().toISOString()
    return summary
  }

  // 1) Vérifications réseau (concurrence limitée)
  const checks = await mapWithConcurrency(candidates, 4, async (stream) => {
    if ((stream.stream_type ?? 'hls') !== 'hls' || !stream.hls_url) {
      return {
        stream,
        available: false,
        httpStatus: null as number | null,
        responseMs: 0,
        segmentsFound: 0,
        manifestValid: false,
        error: 'Type de flux non pris en charge par le vérificateur (HLS uniquement).',
        checkedAt: new Date().toISOString(),
      }
    }
    try {
      const res = await checkHlsStream(stream.hls_url, {
        timeoutMs: 8000,
        allowPrivateForTest: opts.allowPrivateForTest === true,
      })
      return {
        stream,
        available: res.available,
        httpStatus: res.httpStatus,
        responseMs: res.responseMs,
        segmentsFound: res.segmentsFound,
        manifestValid: res.manifestValid,
        error: res.error,
        checkedAt: res.checkedAt,
      }
    } catch {
      return {
        stream,
        available: false,
        httpStatus: null as number | null,
        responseMs: 0,
        segmentsFound: 0,
        manifestValid: false,
        error: 'Erreur inattendue pendant la vérification.',
        checkedAt: new Date().toISOString(),
      }
    }
  })

  // 2) Historique des vérifications (insertion groupée)
  try {
    await supabase.from('tv_stream_checks').insert(
      checks.map((c) => ({
        stream_id: c.stream.id,
        checked_at: c.checkedAt,
        check_type: checkType,
        is_available: c.available,
        http_status: c.httpStatus,
        response_ms: c.responseMs,
        manifest_valid: c.manifestValid,
        segments_found: c.segmentsFound,
        error: c.error ? c.error.slice(0, 500) : null,
      }))
    )
  } catch (err) {
    console.error('[monitor] insertion tv_stream_checks:', (err as Error)?.message || err)
  }

  // 3) Incidents ouverts
  const ids = candidates.map((c) => c.id)
  const openByStream = new Map<string, OpenIncident>()
  try {
    const { data: openIncidents } = await supabase
      .from('tv_incidents')
      .select('id, stream_id, severity')
      .in('stream_id', ids)
      .eq('resolved', false)
    for (const inc of (openIncidents ?? []) as OpenIncident[]) openByStream.set(inc.stream_id, inc)
  } catch {
    /* continue sans incidents */
  }

  // 4) Mises à jour chaînes + incidents
  const nowIso = new Date().toISOString()
  for (const c of checks) {
    const stream = c.stream
    const previousFailures = Number(stream.consecutive_failures ?? 0)
    const statusBefore = stream.status
    let statusAfter = statusBefore
    let failures = 0
    let incident: MonitorResultRow['incident'] = 'none'
    const open = openByStream.get(stream.id)

    if (c.available) {
      failures = 0
      if (statusBefore === 'offline' || statusBefore === 'invalid') {
        statusAfter = 'online'
        summary.recovered += 1
      }
      if (open) {
        const { error } = await supabase
          .from('tv_incidents')
          .update({ resolved: true, ended_at: nowIso })
          .eq('id', open.id)
        if (!error) {
          incident = 'resolved'
          summary.incidentsResolved += 1
        }
      }
      summary.ok += 1
    } else {
      failures = previousFailures + 1
      summary.failed += 1
      const manifestInvalid = c.httpStatus === 200 && !c.manifestValid
      if (statusBefore === 'online' && failures >= 2) {
        statusAfter = manifestInvalid ? 'invalid' : 'offline'
        if (manifestInvalid) summary.markedInvalid += 1
        else summary.markedOffline += 1
      }
      const severity = failures >= 3 ? 'critical' : 'warning'
      if (!open) {
        const { error } = await supabase.from('tv_incidents').insert({
          stream_id: stream.id,
          started_at: nowIso,
          severity,
          reason: (c.error || 'Flux indisponible').slice(0, 400),
          resolved: false,
        })
        if (!error) {
          incident = 'opened'
          summary.incidentsOpened += 1
        }
      } else if (severity === 'critical' && open.severity !== 'critical') {
        const { error } = await supabase
          .from('tv_incidents')
          .update({ severity: 'critical', reason: (c.error || 'Flux durablement indisponible').slice(0, 400) })
          .eq('id', open.id)
        if (!error) {
          incident = 'escalated'
          summary.incidentsEscalated += 1
        }
      }
    }

    const { error: updErr } = await supabase
      .from('tv_streams')
      .update({
        last_checked_at: c.checkedAt,
        last_check_ok: c.available,
        consecutive_failures: failures,
        status: statusAfter,
        updated_at: nowIso,
      })
      .eq('id', stream.id)
    if (updErr) console.error('[monitor] mise à jour chaîne:', updErr.message)

    summary.results.push({
      streamId: stream.id,
      name: stream.name,
      slug: stream.slug,
      available: c.available,
      httpStatus: c.httpStatus,
      responseMs: c.responseMs,
      segmentsFound: c.segmentsFound,
      manifestValid: c.manifestValid,
      error: c.error,
      statusBefore,
      statusAfter,
      consecutiveFailures: failures,
      incident,
    })
  }

  // 5) Job de traçabilité (mode preview du provider "monitor" n'existe pas : on n'écrit pas dans tv_import_jobs)
  summary.checked = checks.length
  summary.finishedAt = new Date().toISOString()
  return summary
}

/** Exécute une passe de surveillance si elle est due (cron). */
export async function runDueMonitor(
  supabase: SupabaseClient,
  opts: { force?: boolean; now?: Date } = {}
): Promise<MonitorRunSummary | null> {
  const settings = await getTvSettings(supabase)
  const now = opts.now ?? new Date()
  if (!opts.force) {
    if (!settings.monitor_enabled) return null
    const { data } = await supabase
      .from('tv_stream_checks')
      .select('checked_at')
      .eq('check_type', 'scheduled')
      .order('checked_at', { ascending: false })
      .limit(1)
    const last = data && data.length > 0 ? (data[0] as { checked_at: string }).checked_at : null
    if (last) {
      const elapsedMin = (now.getTime() - new Date(last).getTime()) / 60_000
      if (elapsedMin < settings.monitor_interval_minutes) return null
    }
  }
  return runMonitorBatch(supabase, { checkType: 'scheduled', limit: settings.monitor_batch_size })
}
