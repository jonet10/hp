import type { TmdbItem } from '@/app/_lib/tv/external'

/**
 * Section Films & Séries : tendances de la semaine (TMDB).
 * Ne s'affiche que si TMDB_API_KEY est configurée et renvoie des résultats.
 * Chaque fiche renvoie vers sa page officielle TMDB (aucun flux vidéo intégré).
 */
export function TvTrending({ items }: { items: TmdbItem[] }) {
  if (items.length === 0) return null

  return (
    <section className="mb-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 className="text-xl font-bold text-neutral-900">Films &amp; Séries — tendances</h2>
        <span className="text-[11px] text-neutral-400">
          Données : TMDB · les fiches s&apos;ouvrent sur TMDB
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {items.map((item) => {
          const year = item.date ? item.date.slice(0, 4) : null
          const kindLabel = item.mediaType === 'movie' ? 'Film' : 'Série'
          const href = `https://www.themoviedb.org/${item.mediaType}/${item.id}?language=fr-FR`
          return (
            <a
              key={`${item.mediaType}-${item.id}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group block"
            >
              <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-neutral-200 border border-neutral-200 shadow-sm">
                {item.posterUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs px-3 text-center">
                    {item.title}
                  </div>
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold uppercase">
                  {kindLabel}
                </span>
                {item.voteAverage !== null && (
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-amber-300 text-[10px] font-bold">
                    ★ {item.voteAverage.toFixed(1)}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-sm font-semibold text-neutral-900 line-clamp-2 group-hover:text-primary-700">
                {item.title}
              </h3>
              {year && <p className="text-xs text-neutral-500">{year}</p>}
            </a>
          )
        })}
      </div>
    </section>
  )
}
