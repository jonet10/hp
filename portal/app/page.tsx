import Link from 'next/link'
import { getCategories } from '@/app/_lib/data/articles'
import { getPublishedArticles } from '@/app/_lib/data/articles'
import { getTvStream } from '@/app/_lib/data/articles'
import { getRelatedArticles } from '@/app/_lib/data/articles'

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}

function formatDateFR(dateString: string | null) {
  if (!dateString) return ''
  return new Date(dateString).toLocaleDateString('fr-FR', DATE_OPTIONS)
}

function readingTimeFromContent(content?: string | null) {
  if (!content) return 5
  const words = content.trim().split(/\s+/).length
  return Math.max(1, Math.ceil(words / 200))
}

export const metadata = {
  title: 'Haïti Première — L\'information au cœur d\'Haïti',
  description:
    'Média généraliste indépendant destiné au public haïtien, à la diaspora haïtienne et au public international. Actualités, politique, économie, société, culture, sports et plus encore, en français et créole haïtien.',
  openGraph: {
    title: 'Haïti Première — L\'information au cœur d\'Haïti',
    description:
      'Média généraliste indépendant destiné au public haïtien, à la diaspora haïtienne et au public international.',
    siteName: 'Haïti Première',
    locale: 'fr_FR',
    type: 'website',
  },
}

export default async function HomePage() {
  const [categories, featuredResult, tvStream] = await Promise.all([
    getCategories(),
    getPublishedArticles({ language: 'fr', limit: 12 }),
    getTvStream(),
  ])

  const featuredArticles = featuredResult.articles ?? []

  // Article principal (À LA UNE) : le plus récent, ou l'article en breaking s'il existe
  const breaking = featuredArticles.find((a: any) => a.articles?.is_breaking)
  const mainArticle = breaking || featuredArticles[0]
  const otherArticles = featuredArticles.filter(
    (a: any) => a.articles?.id !== mainArticle?.articles?.id
  )

  // Regroupement par catégorie pour la section "Actualités par catégorie"
  const articlesByCategory = new Map<string, any[]>()
  for (const cat of categories as any[]) {
    articlesByCategory.set(cat.slug, [])
  }
  for (const art of otherArticles) {
    const cat = (art as any).categories
    if (cat && cat.slug && articlesByCategory.has(cat.slug)) {
      articlesByCategory.get(cat.slug)?.push(art)
    }
  }

  // Dernières actualités (hors article principal), limitées
  const latestArticles = otherArticles.slice(0, 6)

  // Programme TV en cours / prochain
  const now = new Date()
  const programs = (tvStream?.tv_programs ?? []).filter(
    (p: any) => !p.end_at || new Date(p.end_at) > now
  )
  const currentProgram = programs.find((p: any) => p.is_live)
  const nextProgram = programs.find((p: any) => !p.is_live && new Date(p.start_at) > now)

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Barre supérieure avec date et informations */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="container-page flex h-10 items-center justify-between text-xs text-neutral-500">
          <span className="font-medium">{formatDateFR(new Date().toISOString())}</span>
          <div className="flex items-center gap-4">
            <span>Haïti Première</span>
            <span className="hidden md:inline">•</span>
            <span className="hidden md:inline">fr / ht</span>
          </div>
        </div>
      </header>

      <main>
        {/* Hero / À LA UNE */}
        {mainArticle ? (
          <section className="border-b border-neutral-200 bg-white py-8 md:py-12">
            <div className="container-page">
              <div className="flex flex-col lg:flex-row gap-6">
                {/* Article principal */}
                <div className="flex-1 lg:flex-2.5">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase text-secondary-500 bg-secondary-50">
                      À LA UNE
                    </span>
                    {mainArticle.articles?.is_breaking && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold uppercase">
                        Urgent
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/articles/${mainArticle.slug}`}
                    className="block"
                  >
                    <h1 className="text-3xl lg:text-5xl font-bold text-neutral-900 leading-tight mb-4 group-hover:underline decoration-primary-500 decoration-2 underline-offset-4">
                      {mainArticle.title}
                    </h1>
                  </Link>
                  <p className="text-lg lg:text-xl text-neutral-600 leading-relaxed mb-4">
                    {mainArticle.summary || 'Lire l\'article complet.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 mb-6">
                    <span>
                      {mainArticle.articles?.authors?.first_name ||
                      mainArticle.articles?.authors?.last_name
                        ? `${mainArticle.articles.authors.first_name} ${mainArticle.articles.authors.last_name}`
                        : 'Rédaction'}
                    </span>
                    <span>•</span>
                    <time>{mainArticle.articles.published_at ? formatDateFR(mainArticle.articles.published_at) : ''}</time>
                    <span>•</span>
                    <span>{readingTimeFromContent(mainArticle.content)} min de lecture</span>
                  </div>
                </div>

                {/* Dernières actualités (encadré latéral) */}
                <div className="lg:flex-1 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-primary-600">Dernières actualités</h2>
                  <div className="space-y-3">
                    {latestArticles.slice(0, 5).map((art: any) => (
                      <Link key={art.id} href={`/articles/${art.slug}`} className="block">
                        <article className="flex items-start gap-3 p-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 transition-colors group">
                          {art.featured_image_url ? (
                            <img
                              src={art.featured_image_url}
                              alt=""
                              className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-20 h-20 rounded-lg bg-neutral-100 flex-shrink-0" />
                          )}
                          <div>
                            <p className="text-xs font-medium text-neutral-900 leading-snug group-hover:text-primary-600 transition-colors">
                              {art.title}
                            </p>
                            <p className="text-[10px] text-neutral-500 mt-0.5">
                              {art.categories?.name || ''}
                            </p>
                          </div>
                        </article>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="py-12">
            <div className="container-page">
              <div className="text-center text-neutral-400">
                <p>Aucun article publié pour le moment.</p>
              </div>
            </div>
          </section>
        )}

        {/* Actualités par catégorie */}
        <section className="py-12">
          <div className="container-page">
            <h2 className="text-2xl font-bold text-neutral-900 mb-8">Actualités par catégorie</h2>
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from(articlesByCategory.entries()).map(([slug, items]) => {
                const cat = (categories as any[]).find((c: any) => c.slug === slug)
                if (!cat) return null
                return (
                  <section key={slug} className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
                    <div className="p-4 border-b border-neutral-100 bg-neutral-50">
                      <Link
                        href={`/categorie/${slug}`}
                        className="flex items-center gap-2"
                      >
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            cat.color
                              ? `text-${cat.color.replace('#', '')}`
                              : 'text-primary-600'
                          }`}
                        >
                          {cat.name}
                        </span>
                      </Link>
                    </div>
                    <div className="p-4">
                      {(items as any[]).slice(0, 4).map((art: any) => (
                        <Link key={art.id} href={`/articles/${art.slug}`} className="block">
                          <div className="flex items-start gap-3 mb-3 last:mb-0 group">
                            {art.featured_image_url ? (
                              <img
                                src={art.featured_image_url}
                                alt=""
                                className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-neutral-100 flex-shrink-0" />
                            )}
                            <div className="flex-1">
                              <p className="text-sm font-medium text-neutral-900 leading-snug group-hover:text-primary-600 transition-colors">
                                {art.title}
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-1">
                                {art.articles?.published_at ? formatDateFR(art.articles.published_at) : ''}
                              </p>
                            </div>
                          </div>
                        </Link>
                      ))}
                      {(items as any[]).length === 0 && (
                        <p className="text-[12px] text-neutral-400 italic">Aucun article publié.</p>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        </section>

        {/* Bloc Haïti Première TV */}
        <section className="py-12 border-t border-neutral-200 bg-white">
          <div className="container-page">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-neutral-900">Haïti Première TV</h2>
              <Link href="/tv" className="text-sm font-medium text-primary-600 hover:underline">
                Voir tous les programmes →
              </Link>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 overflow-hidden shadow-sm">
              <div className="aspect-video bg-neutral-200 relative">
                {currentProgram ? (
                  <>
                    <span className="absolute top-4 left-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-500 text-white text-xs font-bold">
                      • LIVE
                    </span>
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                      <h3 className="text-xl font-bold text-neutral-900 mb-2">
                        {currentProgram.title}
                      </h3>
                      <p className="text-neutral-600 text-sm">{currentProgram.description || 'Direct en cours'}</p>
                    </div>
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-200 text-neutral-500 text-xs font-bold mb-4">
                      Hors direct
                    </span>
                    <h3 className="text-lg font-bold text-neutral-900 mb-2">
                      {nextProgram ? nextProgram.title : 'Aucun programme pour le moment'}
                    </h3>
                    <p className="text-neutral-500 text-sm">
                      {nextProgram
                        ? `Prochain programme : ${new Date(nextProgram.start_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                        : 'Consultez les dernières vidéos ci-dessous.'}
                    </p>
                  </div>
                )}
              </div>
              {nextProgram && !currentProgram ? (
                <div className="p-4 border-t border-neutral-200 bg-white text-center">
                  <p className="text-sm text-neutral-500">Prochainement : {nextProgram.title}</p>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Dernières vidéos (Vidéothèque) */}
        <section className="py-12">
          <div className="container-page">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-neutral-900">Dernières vidéos</h2>
              <Link href="/videos" className="text-sm font-medium text-primary-600 hover:underline">
                Voir la vidéothèque →
              </Link>
            </div>
            <div className="text-center text-neutral-400 py-8">
              <p>La vidéothèque sera alimentée depuis l'administration (table `videos`). Aucun fichier vidéo n'est stocké en base.</p>
            </div>
          </div>
        </section>

        {/* Podcasts */}
        <section className="py-12 border-t border-neutral-200 bg-white">
          <div className="container-page">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-neutral-900">Podcasts</h2>
              <Link href="/podcasts" className="text-sm font-medium text-primary-600 hover:underline">
                Voir les podcasts →
              </Link>
            </div>
            <div className="text-center text-neutral-400 py-8">
              <p>Les épisodes de podcasts seront affichés depuis l'administration (tables `podcasts` et `podcast_episodes`).</p>
            </div>
          </div>
        </section>

        {/* Newsletter */}
        <section className="py-16 bg-neutral-900 text-neutral-100">
          <div className="container-page">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-2xl font-bold text-white mb-4">Newsletter Haïti Première</h2>
              <p className="text-neutral-400 mb-8">
                Recevez chaque semaine l'essentiel de l'information, en français et en créole haïtien.
              </p>
              <form className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto" action="#" method="POST">
                <input
                  type="email"
                  placeholder="Votre adresse e-mail"
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-600 bg-neutral-800 text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  required
                />
                <button type="submit" className="btn-primary px-8">
                  S'abonner
                </button>
              </form>
              <p className="text-[11px] text-neutral-500 mt-4">
                Votre adresse e-mail est utilisée uniquement pour vous envoyer notre newsletter.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
