import { requireTvEditor } from '@/app/_lib/tv/auth'
import { updateChannelRights } from '@/app/_lib/tv/channel-service'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/tv/rights/validate
 * { stream_id, rights_status, source_origin?, owner?, authorization_type?, proof_url?, notes?, publish? }
 * Valide ou met à jour les droits de diffusion d'une chaîne.
 * - droits "confirmed" / "public_domain" : publication possible ;
 * - tout autre statut : la chaîne est immédiatement dépubliée (sauf chaîne officielle) ;
 * - publish: true active aussi la chaîne (statut "online") si les droits sont valides et le flux HLS présent.
 */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const limiter = rateLimit(`tv:admin:rights:${auth.user.id}`, 60, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de validations, réessayez dans un instant.')

  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const streamId = typeof body.stream_id === 'string' ? body.stream_id.trim() : ''
  if (!/^[0-9a-f-]{36}$/i.test(streamId)) return jsonError(400, 'Chaîne invalide.')

  const patch: Record<string, unknown> = { rights: body, rights_status: body.rights_status }
  if (body.publish === true) {
    patch.is_active = true
    patch.status = 'online'
  }
  const res = await updateChannelRights(auth.supabase, streamId, patch, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, channel: res.channel })
}
