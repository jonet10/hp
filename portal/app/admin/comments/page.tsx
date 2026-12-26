import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminCommentsPage() {
  const supabase = createAdminServerClient()
  const canModerate = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'MODERATEUR'])

  let comments: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('comments')
      .select(`
        id, content, is_approved, is_reported, created_at,
        profiles ( full_name ),
        articles ( article_translations ( title ) )
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    comments = data ?? []
  }

  async function toggleApproval(id: string, current: boolean) {
    if (!canModerate) return
    await supabase?.from('comments').update({ is_approved: !current }).eq('id', id)
    window.location.reload()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Commentaires</h1>
          <p className="text-neutral-600">Modération communautaire et signalements.</p>
        </div>
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-neutral-50 border-b border-neutral-200">
            <tr>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Auteur</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Contenu</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Article</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {comments.length > 0 ? (
              comments.map((c: any) => (
                <tr key={c.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-neutral-900 text-sm">
                      {c.profiles?.full_name || 'Anonyme'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-neutral-700 text-sm">
                    {c.content?.length ? c.content.substring(0, 80) + (c.content.length > 80 ? '…' : '') : '—'}
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    {c.articles?.[0]?.article_translations?.[0]?.title || '—'}
                  </td>
                  <td className="px-6 py-4">
                    {c.is_reported ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                        Signalé
                      </span>
                    ) : c.is_approved ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                        Approuvé
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-600">
                        En attente
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      disabled={!canModerate}
                      onClick={() => toggleApproval(c.id, c.is_approved)}
                      className={`px-3 py-1.5 text-xs rounded ${c.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'} disabled:opacity-50`}
                    >
                      {c.is_approved ? 'Désapprouver' : 'Approuver'}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-neutral-400">
                  Aucun commentaire pour le moment.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!canModerate && (
        <div className="text-xs text-neutral-400 mt-2 italic">
          Vous n'avez pas les droits de modération. Contactez un administrateur.
        </div>
      )}
    </div>
  )
}
