import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminTvPage() {
  const supabase = createAdminServerClient()
  const canManage = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF'])

  let streams: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('tv_streams')
      .select('*, tv_programs(*)')
      .order('created_at', { ascending: false })
    streams = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Web TV — Haïti Première TV</h1>
          <p className="text-neutral-600">Gestion des flux, directs et programmation.</p>
        </div>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {streams.length > 0 ? (
          streams.map((s: any) => (
            <StreamCard key={s.id} stream={s} canManage={canManage} />
          ))
        ) : (
          <div className="lg:col-span-3">
            <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-8 text-center">
              <div className="text-3xl mb-3">📺</div>
              <h3 className="font-bold text-neutral-900 mb-2">Aucun flux TV configuré</h3>
              <p className="text-neutral-600 text-sm">
                Aucun flux HLS n'est défini. Le flux TV sera créé depuis l'administration une fois
                qu'une autorisation de diffusion sera configurée.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-bold text-neutral-900 mb-4">Note importante</h3>
        <p className="text-neutral-600 text-sm">
          Aucun flux externe n'est intégré sans autorisation de diffusion. Le système fonctionne
          même sans direct : il affiche alors le prochain programme et les dernières vidéos.
        </p>
      </div>
    </div>
  )
}

function StreamCard({ stream, canManage }: { stream: any; canManage: boolean }) {
  const isLive = stream.is_live && stream.is_active
  return (
    <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
      <div className="h-40 bg-neutral-200 relative">
        <span className={`absolute top-3 left-3 px-2 py-1 rounded text-[10px] font-bold ${isLive ? 'bg-red-500 text-white' : 'bg-neutral-200 text-neutral-500'}`}>
          {isLive ? '• LIVE' : 'Inactif'}
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-bold text-neutral-900">{stream.name}</h3>
        <p className="text-xs text-neutral-500 mb-3">{stream.provider || 'generic'} • {stream.hls_url || 'Aucune URL HLS'}</p>
        <div className="flex gap-2">
          <button disabled={!canManage} className="flex-1 px-3 py-2 text-xs rounded border border-neutral-300 text-neutral-600 disabled:opacity-50">
            Modifier
          </button>
          <button
            disabled={!canManage}
            onClick={() => {}}
            className={`flex-1 px-3 py-2 text-xs rounded ${isLive ? 'bg-primary-600 text-white' : 'bg-emerald-100 text-emerald-700'} disabled:opacity-50`}
          >
            {isLive ? 'Arrêter le direct' : 'Activer'}
          </button>
        </div>
        <div className="mt-3">
          <p className="text-xs font-medium text-neutral-700 mb-1">Programmes :</p>
          {(stream.tv_programs ?? []).slice(0, 3).map((p: any) => (
            <div key={p.id} className="flex justify-between text-xs text-neutral-600 mb-1">
              <span>{p.title}</span>
              <span>{p.is_live ? 'En direct' : new Date(p.start_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
