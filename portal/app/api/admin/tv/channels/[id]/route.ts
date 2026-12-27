import { requireTvEditor } from '@/app/_lib/tv/auth'
import { deleteChannel, updateChannel } from '@/app/_lib/tv/channel-service'
import { getAdminChannel } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/channels/[id] — fiche complète d'une chaîne (droits inclus). */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const channel = await getAdminChannel(auth.supabase, params.id)
  if (!channel) return jsonError(404, 'Chaîne introuvable.')
  return jsonOk({ ok: true, channel })
}

/** PATCH /api/admin/tv/channels/[id] — met à jour la chaîne (édition partielle). */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const limiter = rateLimit(`tv:admin:channel:update:${auth.user.id}`, 60, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de modifications, réessayez dans un instant.')

  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const res = await updateChannel(auth.supabase, params.id, body, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, channel: res.channel })
}

/** PUT — alias de PATCH pour les clients qui envoient une fiche complète. */
export async function PUT(request: Request, ctx: { params: { id: string } }) {
  return PATCH(request, ctx)
}

/** DELETE /api/admin/tv/channels/[id] — supprime une chaîne et ses données liées. */
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const limiter = rateLimit(`tv:admin:channel:delete:${auth.user.id}`, 20, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de suppressions, réessayez dans un instant.')

  const res = await deleteChannel(auth.supabase, params.id, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true })
}
