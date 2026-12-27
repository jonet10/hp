import { ImportClient } from './import-client'

export const dynamic = 'force-dynamic'

export default function AdminTvImportPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Import du catalogue iptv-org</h2>
        <p className="text-sm text-neutral-500">
          Analysez les différences avec le catalogue public iptv-org, puis importez une sélection ou tout un résultat
          filtré. Toute chaîne importée arrive <strong>en attente</strong>, non publiée, avec des droits{' '}
          <strong>en attente</strong> : elle reste invisible sur le site jusqu’à validation des droits.
        </p>
      </div>
      <ImportClient />
    </div>
  )
}
