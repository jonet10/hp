import { requireTvAdmin, requireTvEditor } from '@/app/_lib/tv/auth'
import { listReferentials } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { sanitizeText } from '@/app/_lib/tv/validation'
import { logTvAudit } from '@/app/_lib/tv/audit'

export const dynamic = 'force-dynamic'

/** GET /api/admin/tv/referentials — pays, langues et catégories avec compteurs d'usage. */
export async function GET() {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const data = await listReferentials(auth.supabase)
  return jsonOk({ ok: true, ...data })
}

/**
 * POST /api/admin/tv/referentials
 * { type: 'countries'|'languages'|'categories', action: 'upsert'|'toggle'|'delete', ... }
 * Réservé SUPER_ADMIN / ADMIN (RLS).
 */
export async function POST(request: Request) {
  const auth = await requireTvAdmin()
  if (!auth.ok) return jsonError(auth.status, auth.error)
  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const type = body.type
  const action = body.action ?? 'upsert'
  const nowIso = new Date().toISOString()

  if (type === 'countries') {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    if (!/^[A-Z]{2}$/.test(code)) return jsonError(400, 'Code pays invalide (2 lettres, ex. HT).')
    if (action === 'toggle' || action === 'delete') {
      const is_active = action === 'toggle' ? body.is_active === true : false
      const { error } = await auth.supabase.from('tv_countries').update({ is_active, updated_at: nowIso }).eq('code', code)
      if (error) return jsonError(500, `Mise à jour impossible : ${error.message}`)
    } else {
      const name = sanitizeText(body.name, 100)
      if (!name || name.length < 2) return jsonError(400, 'Nom du pays obligatoire.')
      const langs = Array.isArray(body.default_languages)
        ? body.default_languages.filter((x: unknown): x is string => typeof x === 'string' && /^[a-z]{2,3}$/.test(x)).slice(0, 8)
        : []
      const { error } = await auth.supabase.from('tv_countries').upsert(
        { code, name, flag: sanitizeText(body.flag, 8), default_languages: langs, is_active: body.is_active !== false, updated_at: nowIso },
        { onConflict: 'code' }
      )
      if (error) return jsonError(500, `Enregistrement impossible : ${error.message}`)
    }
    await logTvAudit(auth.supabase, auth.user.id, `tv.referential.country.${action}`, 'tv_countries', null, { code, ...body }, null, request)
    return jsonOk({ ok: true })
  }

  if (type === 'languages') {
    const code = typeof body.code === 'string' ? body.code.trim().toLowerCase() : ''
    if (!/^[a-z]{2,3}$/.test(code)) return jsonError(400, 'Code langue invalide (2 ou 3 lettres, ex. fr, hat).')
    if (action === 'toggle' || action === 'delete') {
      const is_active = action === 'toggle' ? body.is_active === true : false
      const { error } = await auth.supabase.from('tv_languages').update({ is_active, updated_at: nowIso }).eq('code', code)
      if (error) return jsonError(500, `Mise à jour impossible : ${error.message}`)
    } else {
      const name = sanitizeText(body.name, 100)
      if (!name || name.length < 2) return jsonError(400, 'Nom de la langue obligatoire.')
      const { error } = await auth.supabase.from('tv_languages').upsert(
        { code, name, is_active: body.is_active !== false, updated_at: nowIso },
        { onConflict: 'code' }
      )
      if (error) return jsonError(500, `Enregistrement impossible : ${error.message}`)
    }
    await logTvAudit(auth.supabase, auth.user.id, `tv.referential.language.${action}`, 'tv_languages', null, { code, ...body }, null, request)
    return jsonOk({ ok: true })
  }

  if (type === 'categories') {
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
    if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(slug)) return jsonError(400, 'Identifiant de catégorie invalide.')
    if (slug === 'xxx' || slug === 'adult') return jsonError(400, 'Cette catégorie est interdite.')
    if (action === 'toggle' || action === 'delete') {
      const is_active = action === 'toggle' ? body.is_active === true : false
      const { error } = await auth.supabase.from('tv_categories').update({ is_active, updated_at: nowIso }).eq('slug', slug)
      if (error) return jsonError(500, `Mise à jour impossible : ${error.message}`)
    } else {
      const name_fr = sanitizeText(body.name_fr, 80)
      const name_en = sanitizeText(body.name_en, 80) ?? name_fr
      if (!name_fr) return jsonError(400, 'Nom français de la catégorie obligatoire.')
      const sort_order = Number.isFinite(Number(body.sort_order)) ? Math.max(0, Math.min(9999, Math.round(Number(body.sort_order)))) : 100
      const { error } = await auth.supabase.from('tv_categories').upsert(
        {
          slug,
          name_fr,
          name_en,
          description: sanitizeText(body.description, 400),
          sort_order,
          is_active: body.is_active !== false,
          updated_at: nowIso,
        },
        { onConflict: 'slug' }
      )
      if (error) return jsonError(500, `Enregistrement impossible : ${error.message}`)
    }
    await logTvAudit(auth.supabase, auth.user.id, `tv.referential.category.${action}`, 'tv_categories', null, { slug, ...body }, null, request)
    return jsonOk({ ok: true })
  }

  return jsonError(400, 'Type de référentiel invalide (countries, languages ou categories).')
}
