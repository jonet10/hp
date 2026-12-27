import { requireTvEditor } from '@/app/_lib/tv/auth'
import { runImport, type ImportMode } from '@/app/_lib/tv/importer'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'
import { logTvAudit } from '@/app/_lib/tv/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const MODES: ImportMode[] = ['preview', 'selection', 'full', 'sync']

/**
 * POST /api/admin/tv/import
 * { mode: 'preview'|'selection'|'full'|'sync', filters?, externalIds?, forceRefresh? }
 * - preview : calcule les différences sans écrire de chaînes ;
 * - selection : importe uniquement les externalIds choisis (plafonné par import_max_selection) ;
 * - full : importe tout le résultat filtré (plafond de sécurité) ;
 * - sync : synchronisation (n'ajoute que si sync_auto_add est activé).
 * Toutes les nouvelles chaînes sont créées "pending", non publiées, droits "pending".
 */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const body = await readJsonBody(request)
  if (!body) return jsonError(400, 'Corps de requête JSON invalide.')
  const mode = body.mode as ImportMode
  if (!MODES.includes(mode)) return jsonError(400, 'Mode d’import invalide (preview, selection, full ou sync).')

  const isPreview = mode === 'preview'
  const limiter = rateLimit(`tv:admin:import:${mode}:${auth.user.id}`, isPreview ? 15 : 6, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de demandes d’import, réessayez dans un instant.')

  const rawFilters = body.filters && typeof body.filters === 'object' ? (body.filters as Record<string, unknown>) : {}
  const filters = {
    country: typeof rawFilters.country === 'string' ? rawFilters.country : undefined,
    language: typeof rawFilters.language === 'string' ? rawFilters.language : undefined,
    category: typeof rawFilters.category === 'string' ? rawFilters.category : undefined,
    q: typeof rawFilters.q === 'string' ? rawFilters.q : undefined,
  }
  const externalIds = Array.isArray(body.externalIds)
    ? body.externalIds.filter((x): x is string => typeof x === 'string').slice(0, 6000)
    : undefined

  try {
    const report = await runImport(auth.supabase, {
      mode,
      filters,
      externalIds,
      userId: auth.user.id,
      forceRefresh: body.forceRefresh === true,
    })
    if (!isPreview) {
      await logTvAudit(
        auth.supabase,
        auth.user.id,
        `tv.import.${mode}`,
        'tv_import_jobs',
        report.jobId,
        {
          inserted: report.applied.inserted,
          updated: report.applied.updated,
          removedDisabled: report.applied.removedDisabled,
          skippedLocked: report.applied.skippedLocked,
          errors: report.applied.errors,
          filters: report.filters,
        },
        null,
        request
      )
    }
    return jsonOk({ ok: true, report })
  } catch (err) {
    const message = (err as Error)?.message || 'Erreur inconnue pendant l’import.'
    return jsonError(502, message)
  }
}
