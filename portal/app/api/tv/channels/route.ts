import { createPublicClient } from '@/app/_lib/supabase/public'
import { listPublicChannels } from '@/app/_lib/tv/repositories'
import { jsonError, jsonOk } from '@/app/_lib/tv/http'

export const dynamic = 'force-dynamic'

/**
 * GET /api/tv/channels
 * Catalogue public des chaînes publiées (RLS anon : droits validés ou chaîne officielle,
 * flux en ligne et actif uniquement).
 * Paramètres : q, country, language, category, sort (name|recent|popular), page, pageSize.
 */
export async function GET(request: Request) {
  const supabase = createPublicClient()
  if (!supabase) return jsonError(503, 'Supabase n’est pas configuré.')

  const { searchParams } = new URL(request.url)
  const result = await listPublicChannels(supabase, {
    q: searchParams.get('q') ?? undefined,
    country: (searchParams.get('country') ?? '').toUpperCase() || undefined,
    language: (searchParams.get('language') ?? '').toLowerCase() || undefined,
    category: (searchParams.get('category') ?? '').toLowerCase() || undefined,
    sort: searchParams.get('sort') ?? 'name',
    page: Number(searchParams.get('page') ?? '1'),
    pageSize: Number(searchParams.get('pageSize') ?? '12'),
  })

  if (result.error) {
    return jsonError(500, `Catalogue indisponible : ${result.error}`)
  }
  return jsonOk(
    {
      ok: true,
      items: result.items.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        logo_url: c.logo_url,
        cover_url: c.cover_url,
        country_code: c.country_code,
        language_codes: c.language_codes ?? [],
        categories: c.categories ?? [],
        is_live: c.is_live,
        is_official: c.is_official,
        is_featured: c.is_featured,
        quality: c.quality,
        epg_channel_id: c.epg_channel_id ?? null,
        updated_at: c.updated_at,
      })),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    },
    { cache: 'public, s-maxage=30, stale-while-revalidate=120' }
  )
}
