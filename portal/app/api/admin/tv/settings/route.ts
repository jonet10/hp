import { requireTvAdmin, requireTvEditor } from '@/app/_lib/tv/auth'
import { getTvSettings, sanitizeSettingsPatch, TV_SETTING_DEFINITIONS, updateTvSettings } from '@/app/_lib/tv/settings'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { logTvAudit } from '@/app/_lib/tv/audit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/settings — paramètres du module (lecture équipe TV). */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const settings = await getTvSettings(auth.supabase)
  return jsonOk({ ok: true, settings, definitions: TV_SETTING_DEFINITIONS })
}

/** PUT /api/admin/tv/settings — mise à jour (réservée SUPER_ADMIN / ADMIN, RLS). */
export async function PUT(request: Request) {
  const auth = await requireTvAdmin()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const patch = sanitizeSettingsPatch(body)
  if (Object.keys(patch).length === 0) return jsonError(400, 'Aucun paramètre valide à enregistrer.')
  const previous = await getTvSettings(auth.supabase)
  const res = await updateTvSettings(auth.supabase, patch, auth.user.id)
  if (!res.ok) return jsonError(500, `Enregistrement impossible : ${res.error}`)
  const settings = await getTvSettings(auth.supabase)
  await logTvAudit(auth.supabase, auth.user.id, 'tv.settings.update', 'tv_settings', null, patch as Record<string, unknown>, previous as unknown as Record<string, unknown>, request)
  return jsonOk({ ok: true, settings })
}
