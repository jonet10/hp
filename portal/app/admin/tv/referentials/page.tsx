import { ReferentialsClient } from './referentials-client'

export const dynamic = 'force-dynamic'

export default function AdminTvReferentialsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Référentiels</h2>
        <p className="text-sm text-neutral-500">
          Pays, langues et catégories utilisés pour classer les chaînes et alimenter les filtres du catalogue public.
          La désactivation retire l’élément des filtres (les chaînes existantes sont conservées).
        </p>
      </div>
      <ReferentialsClient />
    </div>
  )
}
