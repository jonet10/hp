import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getArticleBySlug, getRelatedArticles } from '@/app/_lib/data/articles'

function formatDateFR(dateString: string | null) {
  if (!dateString) return ''
  return new Date(dateString).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export const metadata = async ({ params }: { params: { slug: string } }) => {
  const article = await getArticleBySlug({ slug: params.slug, language: 'fr' })
  if (!article) {
    return { title: 'Article introuvable | Haïti Première' }
  }
  return {
    title: `${article.title} | Haïti Première`,
    description: article.summary || 'Lire l\'article sur Haïti Première.',
    openGraph: {
      title: article.title,
      description: article.summary,
      type: 'article',
      images: article.articles?.featured_image_url ? [article.articles.featured_image_url] : [],
    },
  }
}

export default async function ArticlePage({ params }: { params: { slug: string } }) {
  const article = await getArticleBySlug({ slug: params.slug, language: 'fr' })

  if (!article) {
    notFound()
  }

  const authors = article.articles?.authors
  const authorName = authors
    ? `${authors.first_name || ''} ${authors.last_name || ''}`.trim() || 'Rédaction'
    : 'Rédaction'
  const authorAvatar = authors?.avatar_url
  const readingTime =
    article.reading_time > 0 ? article.reading_time : readingTimeFromContent(article.content)

  const related = await getRelatedArticles({
    articleId: article.articles.id,
    categorySlug: article.categories?.slug,
    language: 'fr',
    limit: 3,
  })

  return (
    <article className="min-h-screen bg-neutral-50">
      <div className="container-page py-8 md:py-12">
        <div className="max-w-3xl mx-auto">
          {/* Catégorie + temps de lecture */}
          <div className="flex flex-wrap items-center gap-3 mb-4 text-xs font-semibold uppercase tracking-wider text-primary-600">
            <span>{article.categories?.name || 'Actualités'}</span>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-500">
              {readingTime} min de lecture
            </span>
          </div>

          {/* Titre */}
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 leading-tight mb-4">
            {article.title}
          </h1>

          {/* Résumé */}
          <p className="text-lg text-neutral-600 leading-relaxed mb-6">
            {article.summary || ''}
          </p>

          {/* Auteur + date */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 border-b border-neutral-200 pb-6">
            <div className="flex items-center gap-3">
              {authorAvatar ? (
                <img
                  src={authorAvatar}
                  alt={authorName}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-neutral-200 flex items-center justify-center text-[10px] font-bold text-neutral-500">
                  {authorName.charAt(0)}
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-neutral-900">{authorName}</p>
                <p className="text-xs text-neutral-500">
                  {article.articles.published_at ? formatDateFR(article.articles.published_at) : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <span className="hover:text-primary-600 cursor-pointer">Partager</span>
            </div>
          </div>

          {/* Image principale */}
          {article.articles?.featured_image_url && (
            <div className="rounded-2xl overflow-hidden mb-8 shadow-sm">
              <img
                src={article.articles.featured_image_url}
                alt={article.title}
                className="object-cover w-full h-auto"
                loading="lazy"
              />
            </div>
          )}

          {/* Contenu complet */}
          <div className="prose prose-lg text-neutral-800 leading-relaxed mb-12">
            {article.content ? (
              <div
                dangerouslySetInnerHTML={{ __html: article.content }}
                className="prose-internal"
              />
            ) : (
              <p className="text-neutral-500 italic">Aucun contenu disponible.</p>
            )}
          </div>

          {/* Articles associés */}
          <section className="mb-12">
            <h3 className="text-xl font-bold text-neutral-900 mb-4">Articles associés</h3>
            <div className="grid gap-4 md:grid-cols-3">
              {related.length > 0 ? (
                related.map((item: any) => (
                  <Link key={item.id} href={`/articles/${item.slug}`} className="group block">
                    <div className="rounded-xl border border-neutral-200 bg-white p-4 hover:shadow-md transition-shadow">
                      <h4 className="font-bold text-neutral-900 group-hover:text-primary-600 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-xs text-neutral-500 mt-1">Lire l'article →</p>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-neutral-400 text-sm italic">Aucun article associé.</p>
              )}
            </div>
          </section>

          {/* Commentaires */}
          <section className="border-t border-neutral-200 pt-8">
            <h3 className="text-xl font-bold text-neutral-900 mb-6">Commentaires</h3>
            {article.articles?.allow_comments === false ? (
              <p className="text-neutral-400 text-sm italic">
                Les commentaires sont désactivés pour cet article.
              </p>
            ) : (
              <div className="text-neutral-400 text-sm italic">
                L'espace commentaires sera connecté à Supabase (table `comments`, modération activée).
              </div>
            )}
          </section>
        </div>
      </div>
    </article>
  )
}

function readingTimeFromContent(content?: string | null) {
  if (!content) return 5
  const words = content.trim().split(/\s+/).length
  return Math.max(1, Math.ceil(words / 200))
}
