import Link from 'next/link'
import { getCategories, getPublishedArticles } from '@/app/_lib/data/articles'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Actualités',
  description: 'Toutes les dernières actualités publiées par Haïti Première.',
}

function formatDateFR(dateString?: string | null) {
  if (!dateString) return ''
  return new Date(dateString).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export default async function ActualitesPage() {
  const [categories, result] = await Promise.all([
    getCategories(),
    getPublishedArticles({ language: 'fr', limit: 50 }),
  ])
  const articles = result.articles as any[]

  return (
    <div className="container-page py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-neutral-900">Actualités</h1>
        <p className="text-neutral-600 mt-2">
          Toutes les dernières informations publiées par la rédaction.
        </p>
      </div>

      {/* Filtres par catégorie */}
      {(categories as any[]).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          {(categories as any[]).map((cat) => (
            <Link
              key={cat.id}
              href={`/categorie/${cat.slug}`}
              className="px-3 py-1.5 rounded-full border border-neutral-200 bg-white text-sm text-neutral-700 hover:border-primary-500 hover:text-primary-600 transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      )}

      {articles.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((art: any) => (
            <Link
              key={art.id}
              href={`/articles/${art.slug}`}
              className="rounded-xl border border-neutral-200 bg-white overflow-hidden hover:shadow-md transition-shadow group flex flex-col"
            >
              <div className="aspect-video bg-neutral-200 overflow-hidden">
                {art.articles?.featured_image_url ? (
                  <img
                    src={art.articles.featured_image_url}
                    alt={art.title}
                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                    Haïti Première
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">
                  {art.categories?.name ?? 'Actualités'}
                </span>
                <h2 className="mt-2 font-bold text-neutral-900 leading-tight group-hover:text-primary-600 transition-colors">
                  {art.title}
                </h2>
                {art.summary && (
                  <p className="mt-2 text-sm text-neutral-600 line-clamp-2">{art.summary}</p>
                )}
                <div className="mt-4 flex items-center justify-between text-xs text-neutral-400">
                  <span>{art.reading_time > 0 ? `${art.reading_time} min de lecture` : 'Article'}</span>
                  <time>{formatDateFR(art.articles?.published_at)}</time>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
          <p className="text-neutral-600">Aucun article publié pour le moment.</p>
        </div>
      )}
    </div>
  )
}
