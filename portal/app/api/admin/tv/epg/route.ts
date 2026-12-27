import { requireTvEditor } from '@/app/_lib/tv/auth'
import { deleteEpgSource, importEpg } from '@/app/_lib/tv/program-service'
import { listEpgSources } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/** GET /api/admin/tv/epg — sources EPG/XMLTV enregistrées. */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const sources = await listEpgSources(auth.supabase)
  return jsonOk({ ok: true, sources })
}

/**
 * POST /api/admin/tv/epg
 * - { source_id } : relance l'import d'une source existante ;
 * - { name, url, country_code? } : crée la source puis importe le guide XMLTV.
 * Téléchargement protégé SSRF, 15 Mo max, analyse XMLTV, correspondance par epg_channel_id / slug / nom.
 */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const limiter = rateLimit(`tv:admin:epg:${auth.user.id}`, 6, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop d’imports EPG, réessayez dans un instant.')
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const res = await importEpg(auth.supabase, body, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true, summary: res.summary })
}

/** DELETE /api/admin/tv/epg?id=... — supprime une source EPG et ses programmes. */
export async function DELETE(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const id = new URL(request.url).searchParams.get('id') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(400, 'Source EPG invalide.')
  const res = await deleteEpgSource(auth.supabase, id, auth.user.id, request)
  if (!res.ok) return jsonError(res.status, res.error)
  return jsonOk({ ok: true })
}
