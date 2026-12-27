import { ProvidersClient } from './providers-client'

export const dynamic = 'force-dynamic'

export default function AdminTvProvidersPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Fournisseurs de sources</h2>
        <p className="text-sm text-neutral-500">
          Seul iptv-org est connecté (API JSON publique sans clé). Les fournisseurs prévus mais non intégrés restent
          affichés honnêtement comme « non activés » et ne peuvent pas être activés tant que leur connecteur n’existe pas.
        </p>
      </div>
      <ProvidersClient />
    </div>
  )
}
