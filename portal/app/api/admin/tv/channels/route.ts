import { requireTvEditor } from '@/app/_lib/tv/auth'
import { createChannel } from '@/app/_lib/tv/channel-service'
import { listAdminChannels } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/channels — liste paginée et filtrée des chaînes (RLS éditoriale). */
export async function GET(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const { searchParams } = new URL(request.url)
  const result = await listAdminChannels(auth.supabase, {
    q: searchParams.get('q') ?? undefined,
    status: searchParams.get('status') ?? undefined,
    provider: searchParams.get('provider') ?? undefined,
    country: (searchParams.get('country') ?? '').toUpperCase() || undefined,
    rights: searchParams.get('rights') ?? undefined,
    official: searchParams.get('official') === '1',
    sort: searchParams.get('sort') ?? 'created',
    page: Number(searchParams.get('page') ?? '1'),
    pageSize: Number(searchParams.get('pageSize') ?? '25'),
  })
  if (result.error) return jsonError(500, `Lecture des chaînes impossible : ${result.error}`)
  return jsonOk({ ok: true, ...result })
}

/** POST /api/admin/tv/channels — crée une chaîne (en attente par défaut). */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const limiter = rateLimit(`tv:admin:channel:create:${auth.user.id}`, 30, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de créations, réessayez dans un instant.')

  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const res = await createChannel(auth.supabase, body, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, channel: res.channel }, { status: 201 })
}
