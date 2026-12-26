import Link from 'next/link'
import { createServerClient } from '@/app/_lib/supabase/server'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Recherche',
  description: 'Recherchez des articles publiés sur Haïti Première.',
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string }
}) {
  const q = (searchParams.q ?? '').trim()
  const supabase = createServerClient()

  let results: any[] = []
  if (q && supabase) {
    // Nettoie les caractères réservés à la syntaxe de filtre PostgREST
    const term = q.replace(/[%_,()*]/g, ' ').trim()
    if (term) {
      const { data, error } = await supabase
        .from('article_translations')
        .select(
          `
          id, title, summary, slug, reading_time, created_at,
          articles!inner ( id, status, published_at, featured_image_url, unpublish_at, deleted_at )
        `
        )
        .eq('language_code', 'fr')
        .eq('articles.status', 'published')
        .or(`title.ilike.%${term}%,summary.ilike.%${term}%`)
        .order('created_at', { ascending: false })
        .limit(30)

      if (error) console.error('[search] requête:', error.message)
      results = (data ?? []).filter((t: any) => {
        const a = t.articles
        if (!a) return false
        if (a.unpublish_at && new Date(a.unpublish_at) <= new Date()) return false
        return !a.deleted_at
      })
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <h1 className="text-3xl font-bold text-neutral-900 mb-8">Recherche</h1>

        <div className="max-w-3xl mx-auto">
          <form method="get" action="/search" className="relative">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Rechercher des articles…"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 text-neutral-900 text-lg"
            />
            <button
              type="submit"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
            >
              Rechercher
            </button>
          </form>

          {q ? (
            <div className="mt-8">
              <p className="text-sm text-neutral-500 mb-4">
                {results.length > 0
                  ? `${results.length} résultat${results.length > 1 ? 's' : ''} pour « ${q} »`
                  : `Aucun résultat pour « ${q} »`}
              </p>

              {results.length > 0 && (
                <div className="space-y-4">
                  {results.map((art: any) => (
                    <Link
                      key={art.id}
                      href={`/articles/${art.slug}`}
                      className="block rounded-xl border border-neutral-200 bg-white p-5 hover:shadow-md transition-shadow"
                    >
                      <h2 className="font-bold text-neutral-900">{art.title}</h2>
                      {art.summary && (
                        <p className="mt-1 text-sm text-neutral-600 line-clamp-2">{art.summary}</p>
                      )}
                      <p className="mt-2 text-xs text-neutral-400">
                        {art.articles?.published_at
                          ? new Date(art.articles.published_at).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })
                          : ''}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-8 text-neutral-500 text-sm">
              Saisissez un mot-clé pour rechercher dans les articles publiés.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
