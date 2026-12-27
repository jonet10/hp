import { requireTvEditor } from '@/app/_lib/tv/auth'
import { listIncidents, listMonitorChecks, getTvDashboardStats } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/monitor/status — derniers contrôles, incidents et disponibilité 24 h. */
export async function GET(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get('limit') ?? '25') || 25, 1), 100)
  const [checks, incidents, stats] = await Promise.all([
    listMonitorChecks(auth.supabase, limit),
    listIncidents(auth.supabase, { limit: 30 }),
    getTvDashboardStats(auth.supabase),
  ])
  return jsonOk({
    ok: true,
    checks,
    incidents,
    stats: {
      checks24h: stats.checks24h,
      checksOk24h: stats.checksOk24h,
      availabilityRate: stats.availabilityRate,
      openIncidents: stats.openIncidents,
      criticalIncidents: stats.criticalIncidents,
      online: stats.online,
      offline: stats.offline,
      invalid: stats.invalid,
      pending: stats.pending,
    },
  })
}
