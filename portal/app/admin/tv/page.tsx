import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'
import { isSportsDbUsingTestKey, isTmdbConfigured } from '@/app/_lib/tv/external'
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
        <h3 className="text-lg font-bold text-neutral-900 mb-3">Sources externes de la page /tv</h3>
        <ul className="space-y-2 text-sm text-neutral-600">
          <li>
            <strong className="text-neutral-800">Football (TheSportsDB)</strong> :{' '}
            {isSportsDbUsingTestKey()
              ? 'actif avec la clé de test publique. Définissez SPORTSDB_API_KEY pour une clé dédiée.'
              : 'actif avec votre clé SPORTSDB_API_KEY.'}{' '}
            Prochains matchs et derniers résultats affichés sur /tv.
          </li>
          <li>
            <strong className="text-neutral-800">Films &amp; Séries (TMDB)</strong> :{' '}
            {isTmdbConfigured()
              ? 'configuré — la section « tendances » est affichée sur /tv.'
              : "non configuré — ajoutez TMDB_API_KEY (clé gratuite sur themoviedb.org) dans portal/.env.local puis en secret Worker pour afficher la section « tendances »."}
          </li>
        </ul>
      </div>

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
