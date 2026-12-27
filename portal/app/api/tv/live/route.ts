import { createPublicClient } from '@/app/_lib/supabase/public'
import { getOfficialBroadcasts, getOfficialSchedule } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/tv/live — chaînes officielles Haïti Première (direct + programme en cours / suivant). */
export async function GET() {
  const supabase = createPublicClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const [broadcasts, schedule] = await Promise.all([getOfficialBroadcasts(supabase), getOfficialSchedule(supabase)])
  return jsonOk(
    {
      ok: true,
      broadcasts: broadcasts.map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        logo_url: b.logo_url,
        cover_url: b.cover_url,
        is_live: b.is_live,
        quality: b.quality,
        hls_url: b.hls_url,
        currentProgram: b.currentProgram,
        nextProgram: b.nextProgram,
      })),
      schedule,
    },
    { cache: 'public, s-maxage=30, stale-while-revalidate=120' }
  )
}
