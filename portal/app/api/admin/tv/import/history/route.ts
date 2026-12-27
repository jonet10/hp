import { requireTvEditor } from '@/app/_lib/tv/auth'
import { listImportJobs } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/import/history — derniers jobs d'import/synchronisation. */
export async function GET(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limit = Number(new URL(request.url).searchParams.get('limit') ?? '25') || 25
  const jobs = await listImportJobs(auth.supabase, limit)
  return jsonOk({ ok: true, jobs })
}
