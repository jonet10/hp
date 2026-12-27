import { requireTvEditor } from '@/app/_lib/tv/auth'
import { listChannelOptions } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/channels/options — liste légère (id, nom, slug) pour les sélecteurs. */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const channels = await listChannelOptions(auth.supabase)
  return jsonOk({ ok: true, channels })
}
