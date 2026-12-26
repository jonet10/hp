import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminDashboardPage() {
  const supabase = createAdminServerClient()

  let stats: any = {
    articles_total: 0,
    articles_published: 0,
    articles_pending: 0,
    articles_draft: 0,
    users_count: 0,
    comments_count: 0,
    videos_count: 0,
  }

  if (supabase) {
    // Nombre total d'articles
    const { count: articles_total } = await supabase.from('articles').select('*', { head: true })
    // Publiés
    const { count: articles_published } = await supabase
      .from('articles')
      .select('*', { head: true })
      .eq('status', 'published')
    // En attente (submitted/in_review/approved)
    const { count: articles_pending } = await supabase
      .from('articles')
      .select('*', { head: true })
      .in('status', ['submitted', 'in_review', 'approved'])
    // Brouillons
    const { count: articles_draft } = await supabase
      .from('articles')
      .select('*', { head: true })
      .eq('status', 'draft')
    // Utilisateurs
    const { count: users_count } = await supabase.from('profiles').select('*', { head: true })
    // Commentaires
    const { count: comments_count } = await supabase.from('comments').select('*', { head: true })
    // Vidéos publiées
    const { count: videos_count } = await supabase
      .from('videos')
      .select('*', { head: true })
      .eq('is_published', true)

    stats = {
      articles_total: articles_total ?? 0,
      articles_published: articles_published ?? 0,
      articles_pending: articles_pending ?? 0,
      articles_draft: articles_draft ?? 0,
      users_count: users_count ?? 0,
      comments_count: comments_count ?? 0,
      videos_count: videos_count ?? 0,
    }
  }

  const canManageUsers = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF'])

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-2">Tableau de bord</h1>
        <p className="text-neutral-600">
          Vue d'ensemble du média Haïti Première.
        </p>
      </div>

      {/* Cartes stats */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Articles" value={stats.articles_total} subtitle="Tous statuts" color="primary" />
        <StatCard title="Publiés" value={stats.articles_published} subtitle="En ligne" color="green" />
        <StatCard title="En attente" value={stats.articles_pending} subtitle="À valider" color="amber" />
        <StatCard title="Brouillons" value={stats.articles_draft} subtitle="Non soumis" color="neutral" />
        <StatCard title="Utilisateurs" value={stats.users_count} subtitle="Comptes actifs" color="blue" />
        <StatCard title="Commentaires" value={stats.comments_count} subtitle="À modérer" color="purple" />
        <StatCard title="Vidéos" value={stats.videos_count} subtitle="Publiées" color="indigo" />
      </div>

      {/* Accès rapide */}
      <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-4">
        <QuickCard
          href="/admin/articles"
          label="Gérer les articles"
          description="Créer, éditer, valider, publier"
          icon="📰"
        />
        <QuickCard
          href="/admin/users"
          label="Utilisateurs & rôles"
          description={canManageUsers ? 'Créer journaliste, admin, etc.' : 'Accès restreint'}
          icon="👥"
          disabled={!canManageUsers}
        />
        <QuickCard
          href="/admin/tv"
          label="Web TV"
          description="Flux, directs, programmes"
          icon="📺"
        />
        <QuickCard
          href="/admin/comments"
          label="Commentaires"
          description="Modération et signalements"
          icon="💬"
        />
      </div>

      {/* Activité récente (placeholder connecté) */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-bold text-neutral-900 mb-4">Activité récente</h2>
        <div className="text-neutral-400 text-sm italic">
          Supabase Realtime sera branché ici pour afficher les actions éditoriales en direct.
        </div>
      </div>
    </div>
  )
}

function StatCard({ title, value, subtitle, color }: { title: string; value: number; subtitle: string; color: string }) {
  const colors: Record<string, string> = {
    primary: 'text-primary-600 border-primary-100 bg-primary-50',
    green: 'text-emerald-600 border-emerald-100 bg-emerald-50',
    amber: 'text-amber-600 border-amber-100 bg-amber-50',
    neutral: 'text-neutral-600 border-neutral-100 bg-neutral-50',
    blue: 'text-blue-600 border-blue-100 bg-blue-50',
    purple: 'text-purple-600 border-purple-100 bg-purple-50',
    indigo: 'text-indigo-600 border-indigo-100 bg-indigo-50',
  }
  return (
    <div className={`rounded-xl border p-5 ${colors[color] ?? colors.primary}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">{title}</p>
      <p className="text-2xl font-bold text-neutral-900 mb-1">{value}</p>
      <p className="text-xs text-neutral-500">{subtitle}</p>
    </div>
  )
}

function QuickCard({ href, label, description, icon, disabled }: { href: string; label: string; description: string; icon: string; disabled?: boolean }) {
  return (
    <Link
      href={href}
      className={`group block rounded-xl border p-5 hover:shadow-md transition-all ${disabled ? 'opacity-50 pointer-events-none' : 'border-neutral-200 bg-white hover:border-primary-200'}`}
    >
      <div className="text-2xl mb-3">{icon}</div>
      <h3 className="font-bold text-neutral-900 mb-1">{label}</h3>
      <p className="text-xs text-neutral-500">{description}</p>
    </Link>
  )
}
