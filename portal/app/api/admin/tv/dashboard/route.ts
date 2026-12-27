import { requireTvEditor } from '@/app/_lib/tv/auth'
import { getOfficialBroadcasts, getTvDashboardStats, listImportJobs, listIncidents } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/dashboard — indicateurs, derniers imports et incidents ouverts. */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const [stats, jobs, incidents, official] = await Promise.all([
    getTvDashboardStats(auth.supabase),
    listImportJobs(auth.supabase, 5),
    listIncidents(auth.supabase, { openOnly: true, limit: 10 }),
    getOfficialBroadcasts(auth.supabase),
  ])
  // Nombre de chaînes réellement publiables (publiées publiquement)
  return jsonOk({
    ok: true,
    stats,
    jobs,
    incidents,
    official: official.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      is_live: o.is_live,
      status: o.status,
      currentProgram: o.currentProgram ? { title: o.currentProgram.title, start_at: o.currentProgram.start_at, end_at: o.currentProgram.end_at } : null,
    })),
  })
}
