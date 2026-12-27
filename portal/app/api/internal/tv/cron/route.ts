import { createMaintenanceClient } from '@/app/_lib/tv/cron'
import { runAutoJobs } from '@/app/_lib/tv/cron'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/** Comparaison à temps constant (longueurs égales). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function providedSecret(request: Request): string {
  const header = request.headers.get('x-tv-cron-secret')
  if (header) return header
  const auth = request.headers.get('authorization') ?? ''
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim()
  return ''
}

/**
 * /api/internal/tv/cron?job=auto|monitor|sync[&force=1]
 *
 * Déclenché par le Cron Trigger Cloudflare (toutes les 30 minutes) ou manuellement.
 * Protégé par le secret TV_CRON_SECRET (en-tête x-tv-cron-secret ou Authorization: Bearer).
 * Se connecte avec le compte technique TV_CRON_EMAIL (rôle ADMIN, RLS) ou
 * SUPABASE_SERVICE_ROLE_KEY s'il est configuré côté serveur.
 */
async function handle(request: Request) {
  const expected = process.env.TV_CRON_SECRET
  if (!expected || expected.length < 16) {
    return jsonError(503, 'Cron non configuré (TV_CRON_SECRET absent ou trop court).')
  }
  const secret = providedSecret(request)
  if (!secret || !safeEqual(secret, expected)) {
    return jsonError(401, 'Secret de cron invalide.')
  }

  const url = new URL(request.url)
  const jobRaw = url.searchParams.get('job') ?? 'auto'
  const job = jobRaw === 'monitor' || jobRaw === 'sync' ? jobRaw : 'auto'
  const force = url.searchParams.get('force') === '1'

  const supabase = await createMaintenanceClient()
  if (!supabase) {
    return jsonError(503, 'Compte technique indisponible (TV_CRON_EMAIL / TV_CRON_PASSWORD) ou Supabase non configuré.')
  }

  const summary = await runAutoJobs(supabase, { job, force })
  return jsonOk({ ok: summary.errors.length === 0, ...summary })
}

export async function POST(request: Request) {
  return handle(request)
}

export async function GET(request: Request) {
  return handle(request)
}
