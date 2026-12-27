import { TvNav } from './tv-nav'

export const dynamic = 'force-dynamic'

export default function AdminTvLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-1">Web TV — Plateforme IPTV</h1>
        <p className="text-neutral-600">
          Chaînes, imports iptv-org, guide EPG, directs officiels, droits de diffusion et surveillance des flux.
        </p>
      </div>
      <TvNav />
      {children}
    </div>
  )
}
