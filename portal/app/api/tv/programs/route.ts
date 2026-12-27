import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicPrograms, haitiDateKey, haitiDayRange } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/**
 * GET /api/tv/programs?date=AAAA-MM-JJ&streamId=...
 * Programmes publiés d'une journée locale haïtienne (par défaut aujourd'hui).
 */
export async function GET(request: Request) {
  const supabase = createPublicClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')

  const { searchParams } = new URL(request.url)
  const date = searchParams.get('date') || haitiDateKey()
  const range = haitiDayRange(date)
  if (!range) return jsonError(400, 'Date invalide (format attendu : AAAA-MM-JJ).')
  const streamId = searchParams.get('streamId') || undefined
  if (streamId && !/^[0-9a-f-]{36}$/i.test(streamId)) return jsonError(400, 'Chaîne invalide.')

  const programs = await getPublicPrograms(supabase, {
    startIso: range.startIso,
    endIso: range.endIso,
    streamId,
    limit: Number(searchParams.get('limit') ?? '500') || 500,
  })
  return jsonOk(
    { ok: true, date, timezone: 'America/Port-au-Prince', programs },
    { cache: 'public, s-maxage=30, stale-while-revalidate=120' }
  )
}
