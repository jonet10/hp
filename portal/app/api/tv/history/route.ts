import { createAdminServerClient } from '@/app/_lib/supabase/admin'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** GET /api/tv/history — historique de visionnage récent de l'utilisateur connecté. */
export async function GET() {
  const supabase = createAdminServerClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return jsonError(401, 'Connexion requise pour retrouver votre historique.')

  const { data, error } = await supabase
    .from('tv_watch_history')
    .select('id, stream_id, watched_at')
    .eq('user_id', user.id)
    .order('watched_at', { ascending: false })
    .limit(30)
  if (error) return jsonError(500, 'Historique indisponible.')
  return jsonOk({ ok: true, history: data ?? [] })
}

/** POST /api/tv/history { stream_id } — enregistre un visionnage. */
export async function POST(request: Request) {
  const supabase = createAdminServerClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return jsonError(401, 'Connexion requise.')

  const limiter = rateLimit(`tv:hist:${user.id}`, 120, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de requêtes, réessayez dans un instant.')

  const body = await readJsonBody(request)
  const streamId = typeof body?.stream_id === 'string' ? body.stream_id.trim() : ''
  if (!/^[0-9a-f-]{36}$/i.test(streamId)) return jsonError(400, 'Chaîne invalide.')

  const { error } = await supabase.from('tv_watch_history').insert({ user_id: user.id, stream_id: streamId })
  if (error) {
    if (error.code === '42501') return jsonError(403, 'Cette chaîne n’est pas publiée.')
    return jsonError(500, 'Enregistrement impossible.')
  }
  // Purge opportuniste : conserve les 50 derniers visionnages
  const { data: old } = await supabase
    .from('tv_watch_history')
    .select('id')
    .eq('user_id', user.id)
    .order('watched_at', { ascending: false })
    .range(50, 120)
  if (old && old.length > 0) {
    await supabase
      .from('tv_watch_history')
      .delete()
      .eq('user_id', user.id)
      .in(
        'id',
        old.map((r) => (r as { id: number }).id)
      )
  }
  return jsonOk({ ok: true }, { status: 201 })
}
