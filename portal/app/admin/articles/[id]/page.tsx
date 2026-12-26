import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  submitted: 'Soumis',
  in_review: 'En révision',
  approved: 'Approuvé',
  scheduled: 'Programmé',
  published: 'Publié',
  unpublished: 'Dépublié',
  archived: 'Archivé',
}

export default async function AdminArticleDetailPage({ params }: { params: { id: string } }) {
  const supabase = createAdminServerClient()
  if (!supabase) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold text-neutral-900">Détail de l'article</h1>
        <p className="text-neutral-600">Supabase non configuré.</p>
      </div>
    )
  }

  const canPublish = await hasAnyRole(['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF', 'EDITEUR'])
  const isAdminOrSuper = await hasAnyRole(['SUPER_ADMIN', 'ADMIN'])

  const { data: article, error } = await supabase
    .from('articles')
    .select(`
      *,
      authors ( first_name, last_name, email, slug ),
      article_translations ( * ),
      article_categories ( categories ( name, slug ) ),
      article_media ( * )
    `)
    .eq('id', params.id)
    .single()

  if (error || !article) {
    notFound()
  }

  const frTranslation = (article.article_translations ?? []).find((t: any) => t.language_code === 'fr')
  const htTranslation = (article.article_translations ?? []).find((t: any) => t.language_code === 'ht')

  async function changeStatus(newStatus: string) {
    if (!supabase) return
    const { error: updErr } = await supabase
      .from('articles')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', params.id)
    if (updErr) {
      alert(`Erreur : ${updErr.message}`)
      return
    }
    // Log d'audit
    await supabase.from('audit_logs').insert({
      action: `article.${newStatus}`,
      entity_type: 'article',
      entity_id: params.id,
      new_values: { status: newStatus },
    })
    window.location.reload()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/admin/articles" className="text-sm text-neutral-600 hover:text-primary-600">
          ← Retour aux articles
        </Link>
        <div className="flex gap-2">
          <button
            onClick={() => changeStatus('draft')}
            disabled={!canPublish}
            className="px-3 py-1.5 text-xs border border-neutral-300 rounded text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
          >
            Brouillon
          </button>
          <button
            onClick={() => changeStatus('submitted')}
            disabled={!canPublish}
            className="px-3 py-1.5 text-xs border border-neutral-300 rounded text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
          >
            Soumettre
          </button>
          {canPublish && (
            <>
              <button
                onClick={() => changeStatus('approved')}
                className="px-3 py-1.5 text-xs border border-emerald-200 rounded text-emerald-700 hover:bg-emerald-50"
              >
                Approuver
              </button>
              <button
                onClick={() => changeStatus('published')}
                className="px-3 py-1.5 text-xs border border-primary-600 bg-primary-600 text-white rounded hover:bg-primary-700"
              >
                Publier
              </button>
              <button
                onClick={() => changeStatus('archived')}
                disabled={!isAdminOrSuper}
                className="px-3 py-1.5 text-xs border border-neutral-300 rounded text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
              >
                Archiver
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Contenu éditorial */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
            <h2 className="text-2xl font-bold text-neutral-900 mb-2">
              {frTranslation?.title || article.title || '(sans titre)'}
            </h2>
            <p className="text-neutral-600 text-sm mb-4">
              Statut :{' '}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor(article.status)}`}
              >
                {STATUS_LABELS[article.status] || article.status}
              </span>
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Résumé</label>
              <p className="text-neutral-700">{frTranslation?.summary || '—'}</p>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Contenu</label>
              <div className="prose prose-sm text-neutral-700 max-w-none">
                {frTranslation?.content ? (
                  <div dangerouslySetInnerHTML={{ __html: frTranslation.content }} />
                ) : (
                  <p className="text-neutral-400 italic">Aucun contenu.</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3 text-xs text-neutral-500">
              <div>
                <div className="font-medium text-neutral-900 text-sm">{article.authors?.first_name || ''} {article.authors?.last_name || ''}</div>
                <div>Auteur</div>
              </div>
              <div>
                <div className="font-medium text-neutral-900 text-sm">{article.categories?.length ? article.categories.map((c: any) => c.categories.name).join(', ') : '—'}</div>
                <div>Catégorie(s)</div>
              </div>
              <div>
                <div className="font-medium text-neutral-900 text-sm">{article.created_at ? new Date(article.created_at).toLocaleString('fr-FR') : '—'}</div>
                <div>Créé le</div>
              </div>
            </div>
          </div>

          {/* Traduction créole */}
          {htTranslation && (
            <div className="bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-neutral-900 mb-3 flex items-center gap-2">
                <span>🇭🇹</span> Version créole haïtien
              </h3>
              <div className="prose prose-sm text-neutral-700 max-w-none">
                <div dangerouslySetInnerHTML={{ __html: htTranslation.content || '' }} />
              </div>
            </div>
          )}

          {/* Révisions / historique */}
          <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-neutral-900 mb-4">Historique des modifications</h3>
            <div className="text-neutral-400 text-sm italic">
              Le journal d'audit et les révisions s'afficheront ici (table `article_revisions`).
            </div>
          </div>
        </div>

        {/* Sidebar métadonnées */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-neutral-900 mb-4">Métadonnées SEO</h3>
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-neutral-500 uppercase">Slug (FR)</label>
              <p className="text-neutral-700 text-sm font-mono">{frTranslation?.slug || '—'}</p>
              <label className="block text-xs font-semibold text-neutral-500 uppercase">Temps de lecture</label>
              <p className="text-neutral-700 text-sm">{frTranslation?.reading_time ?? 0} min</p>
              <label className="block text-xs font-semibold text-neutral-500 uppercase">Commentaires autorisés</label>
              <p className="text-neutral-700 text-sm">{article.allow_comments ? 'Oui' : 'Non'}</p>
              <label className="block text-xs font-semibold text-neutral-500 uppercase">Article urgent</label>
              <p className="text-neutral-700 text-sm">{article.is_breaking ? 'Oui' : 'Non'}</p>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-neutral-900 mb-4">Médias</h3>
            {article.article_media?.length ? (
              article.article_media.map((m: any) => (
                <div key={m.id} className="flex items-center gap-3 mb-3 p-3 bg-neutral-50 rounded">
                  <img
                    src={m.url}
                    alt=""
                    className="w-12 h-12 object-cover rounded"
                  />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-neutral-900">{m.type}</p>
                    <p className="text-[10px] text-neutral-500 truncate">{m.url}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-neutral-400 text-sm italic">Aucun média attaché.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function statusColor(status: string) {
  const map: Record<string, string> = {
    draft: 'bg-neutral-100 text-neutral-600',
    submitted: 'bg-amber-100 text-amber-700',
    in_review: 'bg-blue-100 text-blue-700',
    approved: 'bg-indigo-100 text-indigo-700',
    scheduled: 'bg-purple-100 text-purple-700',
    published: 'bg-emerald-100 text-emerald-700',
    unpublished: 'bg-neutral-200 text-neutral-500',
    archived: 'bg-neutral-200 text-neutral-400',
  }
  return map[status] || map.draft
}
