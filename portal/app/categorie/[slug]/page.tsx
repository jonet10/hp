import Link from 'next/link'
import { getCategories, getPublishedArticles } from '@/app/_lib/data/articles'

export const dynamic = 'force-dynamic'

function formatDateFR(dateString?: string | null) {
  if (!dateString) return ''
  return new Date(dateString).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const categories = await getCategories()
  const category = (categories as any[]).find((c) => c.slug === params.slug)
  return {
    title: `${category?.name ?? params.slug} | Haïti Première`,
    description: category?.description || `Actualités de la rubrique ${category?.name ?? params.slug}.`,
  }
}

export default async function CategoriePage({ params }: { params: { slug: string } }) {
  const [categories, result] = await Promise.all([
    getCategories(),
    getPublishedArticles({ language: 'fr', limit: 100, categorySlug: params.slug }),
  ])

  const category = (categories as any[]).find((c) => c.slug === params.slug)
  const articles = result.articles as any[]

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <div className="mb-6">
          <Link href="/" className="text-sm font-medium text-neutral-500 hover:text-primary-600">
            ← Retour à l&apos;accueil
          </Link>
          <h1 className="text-3xl font-bold text-neutral-900 mt-3">
            {category?.name ?? 'Catégorie introuvable'}
          </h1>
          {category?.description && (
            <p className="text-neutral-600 mt-2">{category.description}</p>
          )}
        </div>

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
                    {category?.name ?? 'Actualités'}
                  </span>
                  <h3 className="mt-2 font-bold text-neutral-900 leading-tight group-hover:text-primary-600 transition-colors">
                    {art.title}
                  </h3>
                  {art.summary && (
                    <p className="mt-2 text-sm text-neutral-600 line-clamp-2">{art.summary}</p>
                  )}
                  <div className="mt-4 flex items-center justify-between text-xs text-neutral-400">
                    <span>{art.reading_time > 0 ? `${art.reading_time} min de lecture` : 'Lecture'}</span>
                    <time>{formatDateFR(art.articles?.published_at)}</time>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
            <p className="text-neutral-600">
              Aucun article publié dans cette rubrique pour le moment.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
