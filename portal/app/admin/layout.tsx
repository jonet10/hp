import Link from 'next/link'
import { createAdminServerClient, getUserRoles } from '@/app/_lib/supabase/admin'
import { LogoutButton } from './logout-button'

const ADMIN_NAV = [
  { href: '/admin/dashboard', label: 'Tableau de bord', icon: '⌘' },
  { href: '/admin/articles', label: 'Articles', icon: '📄' },
  { href: '/admin/users', label: 'Utilisateurs', icon: '👥' },
  { href: '/admin/tv', label: 'Web TV', icon: '📺' },
  { href: '/admin/videos', label: 'Vidéos', icon: '🎬' },
  { href: '/admin/podcasts', label: 'Podcasts', icon: '🎙️' },
  { href: '/admin/comments', label: 'Commentaires', icon: '💬' },
  { href: '/admin/settings', label: 'Paramètres', icon: '⚙️' },
  { href: '/admin/audit', label: "Journal d'audit", icon: '📋' },
]

// La session et les rôles sont lus à chaque requête : pas de mise en cache statique.
export const dynamic = 'force-dynamic'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createAdminServerClient()
  if (!supabase) {
    return (
      <div className="min-h-screen bg-neutral-50 p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Back-office Haïti Première</h1>
        <p className="mt-4 text-neutral-600">
          Supabase n&apos;est pas encore configuré. Renseignez{' '}
          <code className="bg-neutral-200 px-1 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code> et{' '}
          <code className="bg-neutral-200 px-1 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
          dans <code className="bg-neutral-200 px-1 py-0.5 rounded">portal/.env.local</code>.
        </p>
      </div>
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Non connecté : le middleware n'autorise que /admin/login, on affiche la page telle quelle.
  if (!user) {
    return <>{children}</>
  }

  const roles = await getUserRoles()
  const isAdmin = roles.some((r) => ['SUPER_ADMIN', 'ADMIN'].includes(r))

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 p-6">
        <div className="bg-white rounded-xl border border-neutral-200 p-8 shadow-sm max-w-md w-full text-center space-y-4">
          <div className="text-3xl">🔒</div>
          <h1 className="text-xl font-bold text-neutral-900">Accès refusé</h1>
          <p className="text-sm text-neutral-600">
            Le compte <span className="font-medium">{user.email}</span> n&apos;a pas de rôle
            administrateur (SUPER_ADMIN ou ADMIN).
          </p>
          <LogoutButton className="w-full px-4 py-2 rounded-lg bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="flex flex-col md:flex-row">
        {/* Sidebar admin */}
        <aside className="hidden md:flex flex-col w-64 bg-white border-r border-neutral-200 h-[calc(100vh-4rem)] sticky top-4 z-20">
          <div className="p-6 border-b border-neutral-200">
            <Link href="/admin/dashboard" className="flex items-center gap-2">
              <img src="/logo-icon.png" alt="Haïti Première" className="h-9 w-9 rounded-lg object-cover" />
              <span className="font-bold text-xl tracking-tight text-neutral-900">Admin</span>
            </Link>
          </div>
          <nav className="p-4 space-y-1">
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-primary-600 transition-colors"
              >
                <span className="w-5 text-center text-xs">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto p-4 border-t border-neutral-200">
            <p className="px-3 pb-2 text-[11px] text-neutral-400 truncate">{user.email}</p>
            <LogoutButton />
          </div>
        </aside>

        {/* Contenu principal */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="container-page">{children}</div>
        </main>
      </div>
    </div>
  )
}
