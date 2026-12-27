import Link from 'next/link'
import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicFacets, getOfficialBroadcasts, listPublicChannels } from '@/app/_lib/tv/repositories'
import type { OfficialBroadcast, PublicChannel, PublicFacets, PublicProgram } from '@/app/_lib/tv/repositories'
import { getFootballFixtures, getTmdbTrending } from '@/app/_lib/tv/external'
import { TvFootball } from '@/app/components/tv-football'
import { TvTrending } from '@/app/components/tv-trending'
import { TvPortal, type PortalBroadcast, type PortalChannel, type PortalFacets } from './tv-portal'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Haïti Première TV — Directs, chaînes et programmes',
  description:
    'Regardez Haïti Première TV en direct, découvrez le catalogue des chaînes partenaires et consultez le guide des programmes.',
}

const EMPTY_FACETS: PublicFacets = { total: 0, countries: [], languages: [], categories: [] }

function formatDuration(seconds?: number | null) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function miniProgram(p: PublicProgram | null) {
  if (!p) return null
  return { title: p.title, start_at: p.start_at, end_at: p.end_at ?? null }
}

function toPortalChannel(c: PublicChannel): PortalChannel {
  return {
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
  }
}

function toPortalBroadcast(b: OfficialBroadcast): PortalBroadcast {
  return {
    ...toPortalChannel(b),
    hls_url: b.hls_url,
    currentProgram: miniProgram(b.currentProgram),
    nextProgram: miniProgram(b.nextProgram),
  }
}

export default async function TVPage() {
  const supabase = createPublicClient()

  const [broadcastsRes, listRes, facetsRes, videosRes, football, trending] = await Promise.all([
    supabase ? getOfficialBroadcasts(supabase) : Promise.resolve<OfficialBroadcast[]>([]),
    supabase
      ? listPublicChannels(supabase, { page: 1, pageSize: 12, sort: 'name' })
      : Promise.resolve({ items: [] as PublicChannel[], total: 0, page: 1, pageSize: 12, totalPages: 0 }),
    supabase ? getPublicFacets(supabase) : Promise.resolve(EMPTY_FACETS),
    supabase
      ? supabase
          .from('videos')
          .select('id, title, slug, thumbnail_url, duration, is_live, published_at, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(6)
      : Promise.resolve({ data: [] as any[] }),
    getFootballFixtures(),
    getTmdbTrending(),
  ])

  const broadcasts = broadcastsRes.map(toPortalBroadcast)
  const initialItems = listRes.items.map(toPortalChannel)
  const facets: PortalFacets = {
    total: facetsRes.total,
    countries: facetsRes.countries,
    languages: facetsRes.languages,
    categories: facetsRes.categories,
  }
  const videos: any[] = videosRes.data ?? []
  const liveOfficials = broadcasts.filter((b) => b.is_live).length

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Bandeau d'en-tête */}
      <header className="bg-gradient-to-r from-primary-700 via-primary-500 to-primary-600 text-white">
        <div className="container-page py-8 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Web TV · Haïti Première</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-black tracking-tight">Haïti Première TV</h1>
              <p className="mt-2 text-white/80 text-sm sm:text-base">
                Le direct officiel, les chaînes partenaires et le guide des programmes — où que vous soyez.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/tv/direct"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary-500 hover:bg-secondary-600 text-white text-sm font-bold transition shadow"
              >
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                Directs officiels
              </Link>
              <Link
                href="/tv/programme"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition"
              >
                Guide TV
              </Link>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-3 max-w-lg">
            <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wide text-white/60 font-semibold">Chaînes publiées</dt>
              <dd className="text-2xl font-black">{listRes.total}</dd>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wide text-white/60 font-semibold">Officielles</dt>
              <dd className="text-2xl font-black">{broadcasts.length}</dd>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wide text-white/60 font-semibold">En direct</dt>
              <dd className="text-2xl font-black">{liveOfficials}</dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="container-page py-8 space-y-12">
        {!supabase && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            La Web TV est momentanément indisponible (configuration serveur incomplète). Les autres contenus restent
            accessibles.
          </div>
        )}

        <TvPortal
          broadcasts={broadcasts}
          initialItems={initialItems}
          initialTotal={listRes.total}
          initialTotalPages={Math.max(1, listRes.totalPages)}
          facets={facets}
        />

        {/* Dernières vidéos */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-bold text-neutral-900">Dernières vidéos</h2>
              <p className="text-sm text-neutral-500">Replays, reportages et émissions de la rédaction.</p>
            </div>
            <Link href="/videos" className="text-sm font-semibold text-primary-600 hover:underline whitespace-nowrap">
              Toutes les vidéos →
            </Link>
          </div>
          {videos.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((video: any) => (
                <article key={video.id} className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition">
                  <div className="aspect-video bg-neutral-200 overflow-hidden">
                    {video.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={video.thumbnail_url} alt={video.title} className="object-cover w-full h-full" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">Vidéo</div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-neutral-900 leading-tight">{video.title}</h3>
                    <p className="mt-1 text-xs text-neutral-500">
                      {video.is_live ? 'Direct' : 'Vidéo à la demande'}
                      {video.duration ? ` · ${formatDuration(video.duration)}` : ''}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
              <p className="text-neutral-600 text-sm">Aucune vidéo publiée pour le moment.</p>
            </div>
          )}
        </section>

        {/* Football : prochains matchs et derniers résultats (TheSportsDB) */}
        <TvFootball upcoming={football.upcoming} results={football.results} />

        {/* Films & Séries : tendances (TMDB, si TMDB_API_KEY est configurée) */}
        <TvTrending items={trending.items} />
      </div>
    </div>
  )
}
