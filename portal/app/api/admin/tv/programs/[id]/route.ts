import { requireTvEditor } from '@/app/_lib/tv/auth'
import { deleteProgram, updateProgram } from '@/app/_lib/tv/program-service'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** PATCH /api/admin/tv/programs/[id] — met à jour un programme manuel. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limiter = rateLimit(`tv:admin:program:upd:${auth.user.id}`, 80, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de requêtes, réessayez dans un instant.')
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const res = await updateProgram(auth.supabase, params.id, body, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, program: res.program })
}

/** DELETE /api/admin/tv/programs/[id] — supprime un programme manuel (EPG protégé). */
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limiter = rateLimit(`tv:admin:program:del:${auth.user.id}`, 40, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de requêtes, réessayez dans un instant.')
  const res = await deleteProgram(auth.supabase, params.id, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true })
}
