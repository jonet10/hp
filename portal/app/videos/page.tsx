import { createServerClient } from '@/app/_lib/supabase/server'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Vidéos',
  description: 'Reportages, émissions et vidéos à la demande de Haïti Première.',
}

function formatDuration(seconds?: number | null) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default async function VideosPage() {
  const supabase = createServerClient()

  let videos: any[] = []
  if (supabase) {
    const { data, error } = await supabase
      .from('videos')
      .select('id, title, slug, description, thumbnail_url, video_url, duration, is_live, views_count, created_at, video_categories ( name, slug )')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(48)
    if (error) console.error('[videos] chargement:', error.message)
    videos = data ?? []
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">Vidéos</h1>

        <div className="max-w-5xl mx-auto">
          {videos.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-4">
              {videos.map((video: any) => (
                <article
                  key={video.id}
                  className="rounded-xl border border-neutral-200 bg-white overflow-hidden hover:shadow-md transition-shadow group flex flex-col"
                >
                  <div className="aspect-video bg-neutral-200 overflow-hidden">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                        Vidéo
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">
                      {video.video_categories?.name ?? 'Vidéo'}
                    </span>
                    <h3 className="mt-2 font-bold text-neutral-900 leading-tight group-hover:text-primary-600 transition-colors">
                      {video.title}
                    </h3>
                    <p className="mt-1 text-xs text-neutral-500">
                      {video.duration ? formatDuration(video.duration) : ''}
                      {video.duration && video.views_count ? ' • ' : ''}
                      {video.views_count ? `${video.views_count} vues` : ''}
                    </p>
                    {video.video_url && (
                      <a
                        href={video.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Regarder →
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
              <p className="text-neutral-600">
                Aucune vidéo publiée pour le moment.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
