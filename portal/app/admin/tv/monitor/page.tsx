import { MonitorClient } from './monitor-client'

export const dynamic = 'force-dynamic'

export default function AdminTvMonitorPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Surveillance des flux</h2>
        <p className="text-sm text-neutral-500">
          Chaque contrôle récupère le manifeste HLS, une variante média si nécessaire, vérifie la présence de segments et
          sonde les premiers octets du premier segment : un simple HTTP 200 ne suffit jamais. Deux échecs consécutifs
          basculent une chaîne en ligne vers « hors ligne » (ou « invalide ») et ouvrent un incident ; le retour à la
          normale résout l’incident.
        </p>
      </div>
      <MonitorClient />
    </div>
  )
}
