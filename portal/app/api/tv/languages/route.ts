import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicFacets } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/tv/languages — langues disposant au moins une chaîne publiée. */
export async function GET() {
  const supabase = createPublicClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')
  const facets = await getPublicFacets(supabase)
  return jsonOk({ ok: true, languages: facets.languages }, { cache: 'public, s-maxage=120, stale-while-revalidate=600' })
}
