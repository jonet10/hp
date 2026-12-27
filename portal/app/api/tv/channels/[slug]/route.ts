import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicChannelBySlug } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/** GET /api/tv/channels/[slug] — fiche publique d'une chaîne + programmes à venir. */
export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const supabase = createPublicClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')

  const { channel, programs, related } = await getPublicChannelBySlug(supabase, params.slug)
  if (!channel) return jsonError(404, 'Chaîne introuvable ou non publiée.')

  return jsonOk(
    {
      ok: true,
      channel,
      programs,
      related: related.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        logo_url: c.logo_url,
        country_code: c.country_code,
      })),
    },
    { cache: 'public, s-maxage=30, stale-while-revalidate=120' }
  )
}
