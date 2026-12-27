import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { runDueMonitor } from './monitor'
import { runDueSync } from './importer'

/**
 * Client Supabase pour les tâches de maintenance (cron).
 *
 * - Si SUPABASE_SERVICE_ROLE_KEY est fourni (secret Worker), il est utilisé
 *   uniquement côté serveur (jamais exposé au navigateur).
 * - Sinon, un compte technique Supabase (TV_CRON_EMAIL / TV_CRON_PASSWORD,
 *   rôle ADMIN) ouvre une session éphémère : toutes les écritures restent
 *   soumises aux politiques RLS.
 */
export async function createMaintenanceClient(): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return null

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (serviceKey) {
    return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  }

  const email = process.env.TV_CRON_EMAIL
  const password = process.env.TV_CRON_PASSWORD
  if (!email || !password) return null

  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await authClient.auth.signInWithPassword({ email, password })
  if (error || !data.session?.access_token) {
    console.error('[tv/cron] connexion du compte technique impossible :', error?.message || 'session absente')
    return null
  }
  const token = data.session.access_token
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export type CronJobSummary = {
  job: 'auto' | 'monitor' | 'sync'
  startedAt: string
  finishedAt: string
  monitor: {
    ran: boolean
    checked?: number
    ok?: number
    failed?: number
    recovered?: number
    incidentsOpened?: number
    incidentsResolved?: number
  }
  sync: {
    ran: boolean
    jobId?: string | null
    status?: string
    inserted?: number
    updated?: number
    removedDisabled?: number
    newTargets?: number
    modifiedTargets?: number
    error?: string | null
  }
  errors: string[]
}

/** Exécute les tâches planifiées : surveillance et/ou synchronisation si dues. */
export async function runAutoJobs(
  supabase: SupabaseClient,
  opts: { job?: 'auto' | 'monitor' | 'sync'; force?: boolean } = {}
): Promise<CronJobSummary> {
  const job = opts.job ?? 'auto'
  const startedAt = new Date().toISOString()
  const out: CronJobSummary = {
    job,
    startedAt,
    finishedAt: startedAt,
    monitor: { ran: false },
    sync: { ran: false },
    errors: [],
  }

  if (job === 'auto' || job === 'monitor') {
    try {
      const res = await runDueMonitor(supabase, { force: opts.force === true })
      if (res) {
        out.monitor = {
          ran: true,
          checked: res.checked,
          ok: res.ok,
          failed: res.failed,
          recovered: res.recovered,
          incidentsOpened: res.incidentsOpened,
          incidentsResolved: res.incidentsResolved,
        }
      }
    } catch (err) {
      out.errors.push(`monitor: ${(err as Error)?.message || 'erreur inconnue'}`)
    }
  }

  if (job === 'auto' || job === 'sync') {
    try {
      const res = await runDueSync(supabase, { force: opts.force === true })
      if (res) {
        out.sync = {
          ran: true,
          jobId: res.jobId,
          status: res.status,
          inserted: res.applied.inserted,
          updated: res.applied.updated,
          removedDisabled: res.applied.removedDisabled,
          newTargets: res.totals.newTargets,
          modifiedTargets: res.totals.modifiedTargets,
          error: res.error,
        }
      }
    } catch (err) {
      out.errors.push(`sync: ${(err as Error)?.message || 'erreur inconnue'}`)
    }
  }

  out.finishedAt = new Date().toISOString()
  return out
}
