import { createAdminServerClient } from '@/app/_lib/supabase/admin'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** GET /api/tv/favorites — chaînes favorites de l'utilisateur connecté. */
export async function GET() {
  const supabase = createAdminServerClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return jsonError(401, 'Connexion requise pour retrouver vos favoris.')

  const { data, error } = await supabase
    .from('tv_favorites')
    .select('stream_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return jsonError(500, 'Favoris indisponibles.')
  return jsonOk({ ok: true, favorites: data ?? [] })
}

/** POST /api/tv/favorites { stream_id } — ajoute une chaîne aux favoris. */
export async function POST(request: Request) {
  const supabase = createAdminServerClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return jsonError(401, 'Connexion requise pour ajouter un favori.')

  const limiter = rateLimit(`tv:fav:${user.id}`, 60, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de requêtes, réessayez dans un instant.')

  const body = await readJsonBody(request)
  const streamId = typeof body?.stream_id === 'string' ? body.stream_id.trim() : ''
  if (!/^[0-9a-f-]{36}$/i.test(streamId)) return jsonError(400, 'Chaîne invalide.')

  const { error } = await supabase
    .from('tv_favorites')
    .upsert({ user_id: user.id, stream_id: streamId }, { onConflict: 'user_id,stream_id', ignoreDuplicates: true })
  if (error) {
    if (error.code === '42501') return jsonError(403, 'Cette chaîne n’est pas publiée.')
    return jsonError(500, 'Ajout du favori impossible.')
  }
  return jsonOk({ ok: true, favorited: true }, { status: 201 })
}

/** DELETE /api/tv/favorites?streamId=... — retire une chaîne des favoris. */
export async function DELETE(request: Request) {
  const supabase = createAdminServerClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return jsonError(401, 'Connexion requise.')

  const streamId = new URL(request.url).searchParams.get('streamId') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(streamId)) return jsonError(400, 'Chaîne invalide.')

  const { error } = await supabase.from('tv_favorites').delete().eq('user_id', user.id).eq('stream_id', streamId)
  if (error) return jsonError(500, 'Retrait du favori impossible.')
  return jsonOk({ ok: true, favorited: false })
}
