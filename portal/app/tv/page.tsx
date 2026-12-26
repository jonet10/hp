import { getTvStream } from '@/app/_lib/data/articles'
import { createServerClient } from '@/app/_lib/supabase/server'
import { getFootballFixtures, getTmdbTrending } from '@/app/_lib/tv/external'
import { HlsPlayer } from '@/app/components/hls-player'
import { TvFootball } from '@/app/components/tv-football'
import { TvTrending } from '@/app/components/tv-trending'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Haïti Première TV',
  description: 'Regardez Haïti Première TV en direct et retrouvez les dernières vidéos.',
}

function formatDuration(seconds?: number | null) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default async function TVPage() {
  const supabase = createServerClient()
  // Sources externes (mises en cache) chargées en parallèle du flux TV
  const [stream, football, trending] = await Promise.all([
    getTvStream(),
    getFootballFixtures(),
    getTmdbTrending(),
  ])

  let videos: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('videos')
      .select('id, title, slug, thumbnail_url, duration, is_live, published_at, created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(6)
    videos = data ?? []
  }

  const isLive = Boolean(stream?.is_live && stream?.hls_url)
  const programs: any[] = stream?.tv_programs ?? []

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">Haïti Première TV</h1>

        <div className="max-w-4xl mx-auto">
          {/* Lecteur TV / Direct */}
          <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm mb-8">
            <div className="aspect-video bg-neutral-900 flex items-center justify-center">
              {stream?.hls_url ? (
                <HlsPlayer
                  src={stream.hls_url}
                  poster={programs[0]?.cover_image_url ?? undefined}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="text-center px-6">
                  {isLive && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold mb-4">
                      • DIRECT
                    </span>
                  )}
                  <p className="text-neutral-400 text-sm">
                    {stream
                      ? "Aucun flux vidéo n'est configuré pour le moment."
                      : "Aucun flux TV actif n'est configuré. Ajoutez un flux dans l'administration."}
                  </p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-neutral-200">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-neutral-900">
                  {stream?.name ?? 'Haïti Première TV'}
                </h2>
                {isLive && (
                  <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                    EN DIRECT
                  </span>
                )}
              </div>
              {programs.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {programs.slice(0, 3).map((p: any) => (
                    <li key={p.id} className="text-sm text-neutral-700">
                      <span className="font-medium">{p.title}</span>
                      {p.is_live && <span className="ml-2 text-red-600 text-xs font-semibold">• en direct</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-neutral-600 mt-2">
                  Aucune émission programmée pour le moment.
                </p>
              )}
            </div>
          </section>

          {/* Dernières vidéos */}
          <section>
            <h2 className="text-xl font-bold text-neutral-900 mb-6">Dernières vidéos</h2>
            {videos.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-3">
                {videos.map((video: any) => (
                  <article
                    key={video.id}
                    className="rounded-xl border border-neutral-200 bg-white overflow-hidden shadow-sm"
                  >
                    <div className="aspect-video bg-neutral-200 overflow-hidden">
                      {video.thumbnail_url ? (
                        <img
                          src={video.thumbnail_url}
                          alt={video.title}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                          Vidéo
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-neutral-900 leading-tight">{video.title}</h3>
                      <p className="mt-1 text-xs text-neutral-500">
                        {video.is_live ? 'Direct' : 'Vidéo à la demande'}
                        {video.duration ? ` • ${formatDuration(video.duration)}` : ''}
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
          <div className="mt-10">
            <TvFootball upcoming={football.upcoming} results={football.results} />
          </div>

          {/* Films & Séries : tendances (TMDB, si TMDB_API_KEY est configurée) */}
          <TvTrending items={trending.items} />
        </div>
      </div>
    </div>
  )
}
