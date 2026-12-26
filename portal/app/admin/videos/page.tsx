import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

function VideoCard({ video, canManage }: { video: any; canManage: boolean }) {
  return (
    <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
      <div className="h-40 bg-neutral-200 relative">
        {video.thumbnail_url ? (
          <img src={video.thumbnail_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-neutral-400">
            Vidéo
          </div>
        )}
        {video.is_live && (
          <span className="absolute top-3 left-3 px-2 py-1 rounded text-[10px] font-bold bg-red-500 text-white">
            • LIVE
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-bold text-neutral-900 text-sm mb-1">{video.title}</h3>
        <p className="text-xs text-neutral-500 mb-3">
          {video.video_category?.name || 'Sans catégorie'} • {video.duration ? Math.floor(video.duration / 60) + ' min' : '—'}
        </p>
        <div className="flex gap-2">
          <button disabled={!canManage} className="flex-1 px-3 py-2 text-xs rounded border border-neutral-300 text-neutral-600 disabled:opacity-50">
            Modifier
          </button>
          <Link
            href={`/admin/videos/${video.id}`}
            className="flex-1 px-3 py-2 text-xs rounded bg-neutral-100 text-neutral-700 disabled:opacity-50"
          >
            Voir
          </Link>
        </div>
      </div>
    </div>
  )
}

export default async function AdminVideosPage() {
  const supabase = createAdminServerClient()
  const canManage = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF'])

  let videos: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('videos')
      .select('*, video_categories ( name, slug )')
      .order('created_at', { ascending: false })
      .limit(50)
    videos = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Vidéothèque</h1>
          <p className="text-neutral-600">Gestion des vidéos à la demande et des droits de diffusion.</p>
        </div>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {videos.length > 0 ? (
          videos.map((v: any) => (
            <VideoCard key={v.id} video={v} canManage={canManage} />
          ))
        ) : (
          <div className="lg:col-span-3">
            <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-8 text-center">
              <div className="text-3xl mb-3">📼</div>
              <h3 className="font-bold text-neutral-900 mb-2">Aucune vidéo</h3>
              <p className="text-neutral-600 text-sm">
                Aucune vidéo publiée n'a encore été ajoutée à la vidéothèque.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-bold text-neutral-900 mb-4">Note sur le stockage</h3>
        <p className="text-neutral-600 text-sm">
          Les fichiers vidéo volumineux ne sont jamais stockés dans PostgreSQL. Seul l'URL du
          flux HLS ou de stockage externe est référencée dans la table `videos`.
        </p>
      </div>
    </div>
  )
}
