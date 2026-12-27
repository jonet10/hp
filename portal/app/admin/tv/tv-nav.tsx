'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/admin/tv', label: 'Tableau de bord', exact: true },
  { href: '/admin/tv/channels', label: 'Chaînes' },
  { href: '/admin/tv/import', label: 'Import iptv-org' },
  { href: '/admin/tv/programs', label: 'Programmes & EPG' },
  { href: '/admin/tv/directs', label: 'Directs' },
  { href: '/admin/tv/rights', label: 'Droits' },
  { href: '/admin/tv/monitor', label: 'Surveillance' },
  { href: '/admin/tv/history', label: 'Historique' },
  { href: '/admin/tv/referentials', label: 'Référentiels' },
  { href: '/admin/tv/providers', label: 'Fournisseurs' },
  { href: '/admin/tv/settings', label: 'Paramètres' },
]

export function TvNav() {
  const pathname = usePathname()
  return (
    <nav className="bg-white border border-neutral-200 rounded-xl p-2 shadow-sm overflow-x-auto">
      <div className="flex flex-wrap gap-1">
        {TABS.map((tab) => {
          const active = tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={
                active
                  ? 'px-3 py-1.5 rounded-lg text-sm font-semibold bg-primary-500 text-white'
                  : 'px-3 py-1.5 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-primary-600'
              }
            >
              {tab.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
