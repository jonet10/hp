import { SettingsClient } from './settings-client'

export const dynamic = 'force-dynamic'

export default function AdminTvSettingsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Paramètres de la plateforme Web TV</h2>
        <p className="text-sm text-neutral-500">
          Synchronisation iptv-org, surveillance automatique, fenêtre EPG et limites d’import. Modification réservée aux
          rôles SUPER_ADMIN et ADMIN.
        </p>
      </div>
      <SettingsClient />
    </div>
  )
}
