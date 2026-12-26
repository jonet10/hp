import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createServerClient } from '@/app/_lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function AuteurPage({ params }: { params: { slug: string } }) {
  const supabase = createServerClient()
  if (!supabase) notFound()

  const { data: author, error } = await supabase
    .from('authors')
    .select('id, first_name, last_name, slug, bio, avatar_url, is_active')
    .eq('slug', params.slug)
    .eq('is_active', true)
    .maybeSingle()

  if (error) console.error('[auteur] chargement:', error.message)
  if (!author) notFound()

  const { data: translations, error: artError } = await supabase
    .from('article_translations')
    .select(
      `
      id, title, summary, slug, reading_time,
      articles!inner ( id, status, published_at, featured_image_url, author_id, unpublish_at, deleted_at )
    `
    )
    .eq('language_code', 'fr')
    .eq('articles.author_id', author.id)
    .eq('articles.status', 'published')
    .order('created_at', { ascending: false })
    .limit(24)

  if (artError) console.error('[auteur] articles:', artError.message)

  const articles = (translations ?? []).filter((t: any) => {
    const a = t.articles
    if (!a) return false
    if (a.unpublish_at && new Date(a.unpublish_at) <= new Date()) return false
    return !a.deleted_at
  })

  const fullName = `${author.first_name ?? ''} ${author.last_name ?? ''}`.trim() || 'Auteur'

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="container-page py-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-6 mb-8">
            {author.avatar_url ? (
              <img
                src={author.avatar_url}
                alt={fullName}
                className="w-24 h-24 rounded-full object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-neutral-200 flex items-center justify-center text-2xl font-bold text-neutral-500">
                {fullName.charAt(0)}
              </div>
            )}
            <div>
              <h1 className="text-2xl font-bold text-neutral-900">{fullName}</h1>
              <p className="text-neutral-600 mt-1">Journaliste — Haïti Première</p>
              {author.bio && <p className="text-sm text-neutral-600 mt-2 max-w-xl">{author.bio}</p>}
            </div>
          </div>

          <h2 className="text-xl font-bold text-neutral-900 mb-4">Articles publiés</h2>

          {articles.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((art: any) => (
                <Link
                  key={art.id}
                  href={`/articles/${art.slug}`}
                  className="rounded-xl border border-neutral-200 bg-white overflow-hidden hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="aspect-video bg-neutral-200 overflow-hidden">
                    {art.articles?.featured_image_url ? (
                      <img
                        src={art.articles.featured_image_url}
                        alt={art.title}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                        Haïti Première
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-neutral-900 leading-tight">{art.title}</h3>
                    {art.summary && (
                      <p className="mt-2 text-sm text-neutral-600 line-clamp-2">{art.summary}</p>
                    )}
                    <p className="mt-2 text-xs text-neutral-400">
                      {art.reading_time > 0 ? `${art.reading_time} min de lecture` : 'Article'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
              <p className="text-neutral-600 text-sm">Aucun article publié pour cet auteur.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
