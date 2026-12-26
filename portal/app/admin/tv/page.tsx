import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'
import { TvManager } from './tv-manager'

export const dynamic = 'force-dynamic'

export default async function AdminTvPage() {
  const supabase = createAdminServerClient()
  const canManage = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF'])

  let streams: any[] = []
  let loadError = ''
  if (supabase) {
    const { data, error } = await supabase
      .from('tv_streams')
      .select('*, tv_programs(*)')
      .order('created_at', { ascending: false })
    if (error) loadError = error.message
    streams = data ?? []
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-2">Web TV — Haïti Première TV</h1>
        <p className="text-neutral-600">Gestion des flux, directs et programmation.</p>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <TvManager
        initialStreams={streams}
        canManage={canManage}
        supabaseReady={Boolean(supabase)}
        loadError={loadError}
      />

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-bold text-neutral-900 mb-2">Note importante</h3>
        <p className="text-neutral-600 text-sm">
          N&apos;ajoutez que des flux HLS pour lesquels vous disposez d&apos;une autorisation de diffusion
          (votre propre régie, un fournisseur sous contrat ou un flux libre de droits). Le système
          fonctionne même sans direct : la page TV affiche alors le prochain programme et les
          dernières vidéos.
        </p>
      </div>
    </div>
  )
}
