import { ProgramsClient } from './programs-client'

export const dynamic = 'force-dynamic'

export default function AdminTvProgramsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Programmes & guide EPG</h2>
        <p className="text-sm text-neutral-500">
          Créez les programmes manuels (émissions, directs, replays) et importez un guide XMLTV. Seuls les programmes
          publiés des chaînes publiques sont visibles sur le site.
        </p>
      </div>
      <ProgramsClient />
    </div>
  )
}
