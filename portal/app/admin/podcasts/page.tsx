import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminPodcastsPage() {
  const supabase = createAdminServerClient()
  const canManage = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF'])

  let podcasts: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('podcasts')
      .select('*, podcast_episodes(*)')
      .order('created_at', { ascending: false })
    podcasts = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Podcasts</h1>
          <p className="text-neutral-600">Gestion des séries et épisodes audio.</p>
        </div>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {podcasts.length > 0 ? (
          podcasts.map((p: any) => (
            <PodcastCard key={p.id} podcast={p} canManage={canManage} />
          ))
        ) : (
          <div className="lg:col-span-3">
            <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-8 text-center">
              <div className="text-3xl mb-3">🎙️</div>
              <h3 className="font-bold text-neutral-900 mb-2">Aucun podcast</h3>
              <p className="text-neutral-600 text-sm">
                Aucun podcast n'a encore été créé. Les séries et épisodes seront gérés ici.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PodcastCard({ podcast, canManage }: { podcast: any; canManage: boolean }) {
  const episodeCount = (podcast.podcast_episodes ?? []).length
  return (
    <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
      <div className="h-40 bg-neutral-200 relative flex items-center justify-center">
        {podcast.cover_image_url ? (
          <img src={podcast.cover_image_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-3xl">🎙️</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-bold text-neutral-900 text-sm mb-1">{podcast.title}</h3>
        <p className="text-xs text-neutral-500 mb-3">{podcast.description || '—'}</p>
        <div className="flex justify-between items-center">
          <span className="text-xs text-neutral-600">{episodeCount} épisode(s)</span>
          <button
            disabled={!canManage}
            className="px-3 py-1.5 text-xs rounded border border-neutral-300 text-neutral-600 disabled:opacity-50"
          >
            Modifier
          </button>
        </div>
      </div>
    </div>
  )
}
