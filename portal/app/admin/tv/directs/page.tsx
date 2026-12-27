import Link from 'next/link'
import { DirectsClient } from './directs-client'

export const dynamic = 'force-dynamic'

export default function AdminTvDirectsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Directs officiels Haïti Première</h2>
          <p className="text-sm text-neutral-500">
            Chaînes officielles (régie propre) : elles peuvent être publiées sans autorisation tierce. Elles disposent de
            la page <code>/tv/direct</code> et sont mises en avant sur <code>/tv</code> lorsqu’elles sont en direct.
          </p>
        </div>
        <Link href="/admin/tv/channels/new?official=1" className="inline-flex items-center px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600">
          + Nouveau direct officiel
        </Link>
      </div>
      <DirectsClient />
    </div>
  )
}
