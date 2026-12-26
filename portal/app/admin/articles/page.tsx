import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-neutral-100 text-neutral-600',
  submitted: 'bg-amber-100 text-amber-700',
  in_review: 'bg-blue-100 text-blue-700',
  approved: 'bg-indigo-100 text-indigo-700',
  scheduled: 'bg-purple-100 text-purple-700',
  published: 'bg-emerald-100 text-emerald-700',
  unpublished: 'bg-neutral-200 text-neutral-500',
  archived: 'bg-neutral-200 text-neutral-400',
}

export default async function AdminArticlesPage() {
  const supabase = createAdminServerClient()
  const canPublish = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF', 'EDITEUR'])
  const canManageAll = await hasAnyRole(['SUPER_ADMIN', 'ADMIN'])

  let articles: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('articles')
      .select(`
        id, title, status, created_at, published_at, is_breaking, featured_image_url,
        authors ( first_name, last_name ),
        article_translations ( language_code, title, slug )
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    articles = (data ?? []).map((a: any) => ({
      ...a,
      translation: (a.article_translations ?? []).find((t: any) => t.language_code === 'fr') ?? (a.article_translations ?? [])[0],
    }))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Gestion des articles</h1>
          <p className="text-neutral-600">
            Workflow éditorial : Brouillon → Soumis → En révision → Approuvé → Programmé → Publié.
          </p>
        </div>
        <Link
          href="/admin/articles/new"
          className={`btn-primary ${!canManageAll ? 'opacity-50 pointer-events-none' : ''}`}
        >
          + Nouvel article
        </Link>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré. La liste des articles s'affichera après configuration.
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-neutral-50 border-b border-neutral-200">
            <tr>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Article</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Auteur</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Catégories</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Créé le</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {articles.length > 0 ? (
              articles.map((a: any) => (
                <tr key={a.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-neutral-900">
                      {a.translation?.title || a.title || '(sans titre)'}
                    </div>
                    {a.is_breaking && (
                      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase text-red-600 bg-red-50">
                        Urgent
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-neutral-600">
                    {a.authors ? `${a.authors.first_name || ''} ${a.authors.last_name || ''}`.trim() : '—'}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[a.status] || STATUS_COLORS.draft}`}
                    >
                      {a.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    —
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    {a.created_at ? new Date(a.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/admin/articles/${a.id}`}
                      className="text-sm font-medium text-primary-600 hover:underline"
                    >
                      Voir
                    </Link>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-neutral-400">
                  Aucun article pour le moment.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-neutral-400 mt-2">
        {canPublish ? '' : 'Vous n\'avez pas les droits de publication. Contactez un administrateur.'}
      </div>
    </div>
  )
}
