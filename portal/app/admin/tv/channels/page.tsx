import Link from 'next/link'
import { ChannelsClient } from './channels-client'

export const dynamic = 'force-dynamic'

export default function AdminTvChannelsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Chaînes TV</h2>
          <p className="text-sm text-neutral-500">
            Toutes les chaînes (officielles, manuelles, importées). Une chaîne n’est publique que si elle est active, en
            ligne, avec flux HLS et droits validés (ou officielle).
          </p>
        </div>
        <Link href="/admin/tv/channels/new" className="inline-flex items-center px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600">
          + Nouvelle chaîne
        </Link>
      </div>
      <ChannelsClient />
    </div>
  )
}
