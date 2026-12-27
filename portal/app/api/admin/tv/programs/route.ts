import { requireTvEditor } from '@/app/_lib/tv/auth'
import { createProgram } from '@/app/_lib/tv/program-service'
import { listAdminPrograms } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/programs — programmes (filtres : streamId, q, upcoming). */
export async function GET(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const { searchParams } = new URL(request.url)
  const programs = await listAdminPrograms(auth.supabase, {
    streamId: searchParams.get('streamId') ?? undefined,
    q: searchParams.get('q') ?? undefined,
    upcomingOnly: searchParams.get('upcoming') === '1',
    limit: Number(searchParams.get('limit') ?? '100') || 100,
  })
  return jsonOk({ ok: true, programs })
}

/** POST /api/admin/tv/programs — crée un programme manuel. */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limiter = rateLimit(`tv:admin:program:${auth.user.id}`, 60, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de requêtes, réessayez dans un instant.')
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const res = await createProgram(auth.supabase, body, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, program: res.program }, { status: 201 })
}
