import { createServerClient } from '@/app/_lib/supabase/server'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Podcasts',
  description: 'Écoutez les podcasts et émissions audio de Haïti Première.',
}

function formatDuration(seconds?: number | null) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  return `${m} min`
}

export default async function PodcastsPage() {
  const supabase = createServerClient()

  let podcasts: any[] = []
  if (supabase) {
    const { data, error } = await supabase
      .from('podcasts')
      .select('id, title, slug, description, cover_image_url, host_name, podcast_episodes ( id, title, slug, audio_url, duration, published_at, is_published )')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(24)
    if (error) console.error('[podcasts] chargement:', error.message)
    podcasts = data ?? []
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">Podcasts</h1>

        <div className="max-w-5xl mx-auto">
          {podcasts.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {podcasts.map((podcast: any) => {
                const episodes = (podcast.podcast_episodes ?? []).filter(
                  (e: any) => e.is_published
                )
                return (
                  <article
                    key={podcast.id}
                    className="rounded-xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="aspect-square bg-neutral-200 overflow-hidden">
                      {podcast.cover_image_url ? (
                        <img
                          src={podcast.cover_image_url}
                          alt={podcast.title}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                          Podcast
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">
                        {podcast.host_name ? `Animé par ${podcast.host_name}` : 'Podcast'}
                      </span>
                      <h3 className="mt-2 font-bold text-neutral-900 leading-tight">
                        {podcast.title}
                      </h3>
                      {podcast.description && (
                        <p className="mt-2 text-sm text-neutral-600 line-clamp-2">
                          {podcast.description}
                        </p>
                      )}
                      {episodes.length > 0 && (
                        <ul className="mt-4 space-y-3 border-t border-neutral-100 pt-3">
                          {episodes.slice(0, 3).map((ep: any) => (
                            <li key={ep.id}>
                              <p className="text-sm font-medium text-neutral-800">{ep.title}</p>
                              <p className="text-xs text-neutral-500">
                                {ep.duration ? formatDuration(ep.duration) : ''}
                              </p>
                              {ep.audio_url && (
                                <audio controls preload="none" src={ep.audio_url} className="w-full mt-1 h-8" />
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
              <p className="text-neutral-600">Aucun podcast publié pour le moment.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
