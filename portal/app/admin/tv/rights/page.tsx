import { RightsClient } from './rights-client'

export const dynamic = 'force-dynamic'

export default function AdminTvRightsPage({ searchParams }: { searchParams: { status?: string } }) {
  const allowed = ['pending', 'confirmed', 'public_domain', 'not_authorized', 'internal_only']
  const initial = searchParams.status && allowed.includes(searchParams.status) ? searchParams.status : 'pending'
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Droits de diffusion</h2>
        <p className="text-sm text-neutral-500">
          Règle éditoriale : aucun flux tiers n’est publiable sans autorisation vérifiée. Les chaînes importées arrivent
          avec des droits « en attente » et restent invisibles. Validez les droits (et publiez si le flux est vérifié)
          uniquement lorsque vous disposez d’une autorisation ou d’un contenu du domaine public.
        </p>
      </div>
      <RightsClient initialStatus={initial} />
    </div>
  )
}
