import { requireTvEditor } from '@/app/_lib/tv/auth'
import { runMonitorBatch } from '@/app/_lib/tv/monitor'
import { jsonError, jsonOk, readJsonBody } from '@/app/_lib/tv/http'
import { rateLimit } from '@/app/_lib/tv/rate-limit'
import { logTvAudit } from '@/app/_lib/tv/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * POST /api/admin/tv/monitor
 * { streamIds?: string[], limit?: number }
 * Lance une vérification réelle des flux (manifeste HLS + variante + segments + sonde).
 * Sans streamIds, sélectionne les flux actifs jamais contrôlés puis les plus anciens.
 */
export async function POST(request: Request) {
  const auth = await requireTvEditor()
  if (!auth.ok) return jsonError(auth.status, auth.error)

  const limiter = rateLimit(`tv:admin:monitor:${auth.user.id}`, 8, 60_000)
  if (!limiter.ok) return jsonError(429, 'Trop de lancements de surveillance, réessayez dans un instant.')

  const body = (await readJsonBody(request)) ?? {}
  let streamIds: string[] | undefined
  if (Array.isArray(body.streamIds)) {
    const ids = body.streamIds.filter((x): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x))
    if (ids.length === 0) return jsonError(400, 'Aucune chaîne valide à vérifier.')
    if (ids.length > 20) return jsonError(400, '20 chaînes maximum par vérification manuelle.')
    streamIds = ids
  }
  const limitNum = body.limit !== undefined ? Number(body.limit) : undefined
  const limit = limitNum !== undefined && Number.isFinite(limitNum) ? Math.min(Math.max(Math.round(limitNum), 1), 50) : undefined

  try {
    const summary = await runMonitorBatch(auth.supabase, { streamIds, limit, checkType: 'manual' })
    await logTvAudit(
      auth.supabase,
      auth.user.id,
      'tv.monitor.run',
      'tv_streams',
      streamIds && streamIds.length === 1 ? streamIds[0] : null,
      {
        checked: summary.checked,
        ok: summary.ok,
        failed: summary.failed,
        markedOffline: summary.markedOffline,
        markedInvalid: summary.markedInvalid,
        incidentsOpened: summary.incidentsOpened,
        incidentsResolved: summary.incidentsResolved,
      },
      null,
      request
    )
    return jsonOk({ ok: true, summary })
  } catch (err) {
    return jsonError(500, (err as Error)?.message || 'Surveillance impossible.')
  }
}
