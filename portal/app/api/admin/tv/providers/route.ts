import { requireTvAdmin, requireTvEditor } from '@/app/_lib/tv/auth'
import { listProviders } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { sanitizeText, validateRemoteUrl } from '@/app/_lib/tv/validation'
import { logTvAudit } from '@/app/_lib/tv/audit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/providers — état des fournisseurs (actifs / prévus non activés). */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const providers = await listProviders(auth.supabase)
  return jsonOk({ ok: true, providers })
}

/** PATCH /api/admin/tv/providers { slug, is_enabled?, name?, description?, license_note? } (ADMIN). */
export async function PATCH(request: Request) {
  const auth = await requireTvAdmin()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
  if (!/^[a-z0-9][a-z0-9_-]{1,40}$/.test(slug)) return jsonError(400, 'Fournisseur invalide.')

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (typeof body.is_enabled === 'boolean') patch.is_enabled = body.is_enabled
  if (body.name !== undefined) {
    const name = sanitizeText(body.name, 80)
    if (!name) return jsonError(400, 'Nom invalide.')
    patch.name = name
  }
  if (body.description !== undefined) patch.description = sanitizeText(body.description, 600)
  if (body.license_note !== undefined) patch.license_note = sanitizeText(body.license_note, 600)
  if (body.base_url !== undefined && body.base_url !== null && body.base_url !== '') {
    const v = validateRemoteUrl(body.base_url)
    if (!v.ok) return jsonError(400, `URL de base : ${v.error}`)
    patch.base_url = v.url.toString()
  }
  if (Object.keys(patch).length === 1) return jsonError(400, 'Aucune modification à enregistrer.')

  const { data, error } = await auth.supabase.from('tv_providers').update(patch).eq('slug', slug).select('*').maybeSingle()
  if (error) return jsonError(500, `Mise à jour impossible : ${error.message}`)
  if (!data) return jsonError(404, 'Fournisseur introuvable.')
  await logTvAudit(auth.supabase, auth.user.id, 'tv.provider.update', 'tv_providers', null, { slug, ...patch }, null, request)
  return jsonOk({ ok: true, provider: data })
}
