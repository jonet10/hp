import Link from 'next/link'
import { Play } from 'lucide-react'

// TODO: Ces données seront remplacées par des requêtes Supabase réelles.
// Elles servent de structure de composants pour le développement.
const CATEGORIES = [
  { name: 'Politique', slug: 'politique', color: '#E1120C' },
  { name: 'Économie', slug: 'economie', color: '#0B2E9E' },
  { name: 'Société', slug: 'societe', color: '#0B2E9E' },
  { name: 'International', slug: 'international', color: '#0B2E9E' },
  { name: 'Culture', slug: 'culture', color: '#0B2E9E' },
  { name: 'Sports', slug: 'sports', color: '#0B2E9E' },
]

const FEATURED = {
  title: 'Haïti renforce ses mécanismes de protection civile',
  summary:
    'Le gouvernement annonce un plan national de réduction des risques de catastrophes, dans un contexte de vulnérabilité sismique et climatique.',
  image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&q=80',
  category: 'Actualités Nationales',
  readingTime: 5,
}

const LATEST = [
  {
    title: 'Nouvelle étape dans le dialogue inter-haïtien',
    summary: 'Les représentants des secteurs politiques se retrouvent pour poursuivre les discussions.',
    category: 'Politique',
    time: '2h',
  },
  {
    title: 'Marché : stabilisation du gourde face au dollar',
    summary: 'La Banque de la République d\'Haïti publie son dernier rapport sur le marché des changes.',
    category: 'Économie',
    time: '5h',
  },
  {
    title: 'Festival de jazz de Port-au-Prince : programmation dévoilée',
    summary: 'L\'édition annuelle met à l\'honneur la musique haïtienne et caribéenne.',
    category: 'Culture',
    time: '8h',
  },
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Barre supérieure avec date et infos */}
      <header className="border-b border-neutral-200 bg-neutral-900 text-neutral-200">
        <div className="container-page flex items-center justify-between py-2 text-xs sm:text-sm md:px-8">
          <span className="flex items-center gap-1">
            <time dateTime={new Date().toISOString()}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
          </span>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden md:block">Haïti Première — L'information au cœur d'Haïti.</span>
            <button className="text-neutral-400 hover:text-white transition-colors">fr</button>
            <button className="text-neutral-400 hover:text-white transition-colors">ht</button>
          </div>
        </div>
      </header>

      <div className="container-page py-8">
        {/* Logo + Menu (déjà dans Navbar) */}
        
        {/* Grande section À LA UNE */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-neutral-900">À LA UNE</h2>
            <Link href="/actualites" className="text-sm font-medium text-primary-600 hover:text-primary-700">Voir tous les articles →</Link>
          </div>

          {/* Article principal */}
          <article className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7">
              <div className="relative aspect-video rounded-2xl overflow-hidden">
                <img src={FEATURED.image} alt={FEATURED.title} className="object-cover w-full h-full" />
                <span className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-semibold text-neutral-900 border border-neutral-200">
                  {FEATURED.category}
                </span>
              </div>
              <h1 className="mt-6 text-3xl lg:text-4xl font-bold text-neutral-900 leading-tight">{FEATURED.title}</h1>
              <p className="mt-4 text-lg text-neutral-600 leading-relaxed">{FEATURED.summary}</p>
              <div className="mt-6 flex items-center gap-4 text-sm text-neutral-500">
                <span>{FEATURED.readingTime} min de lecture</span>
                <span>•</span>
                <time>{new Date().toLocaleDateString('fr-FR')}</time>
              </div>
            </div>

            {/* Dernières actualités (encadré droit) */}
            <div className="lg:col-span-5 space-y-6">
              {LATEST.map((item, i) => (
                <article key={i} className="flex gap-4">
                  <div className="flex-shrink-0 w-24 h-24 rounded-xl overflow-hidden bg-neutral-200">
                    <img src="https://images.unsplash.com/photo-1469854821627-81c6b200d54b?w=400&q=80" alt="" className="object-cover w-full h-full" />
                  </div>
                  <div>
                    <h3 className="font-bold text-neutral-900 leading-tight">{item.title}</h3>
                    <p className="text-xs text-neutral-500 mt-1">{item.category}</p>
                    <time className="text-xs text-neutral-400">{item.time}</time>
                  </div>
                </article>
              ))}
            </div>
          </article>
        </section>

        {/* Actualités par catégorie */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-neutral-900 mb-6">Actualités par catégorie</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <Link key={cat.slug} href={`/categorie/${cat.slug}`} className="group block">
                <div className="rounded-xl border border-neutral-200 bg-white p-6 hover:shadow-md transition-shadow">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[color:var(--cat-color)] text-white" style={{ '--cat-color': cat.color } as unknown as React.CSSProperties}>
                    {cat.name}
                  </span>
                  <h3 className="mt-3 font-bold text-neutral-900 group-hover:text-primary-600 transition-colors">
                    Dernières {cat.name.toLowerCase()}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">Voir les articles récents de cette catégorie →</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Bloc Web TV */}
        <section className="mb-12 rounded-2xl border border-neutral-200 bg-white p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-neutral-900">Haïti Première TV</h2>
            <Link href="/tv" className="text-sm font-medium text-primary-600 hover:text-primary-700">Voir la TV →</Link>
          </div>
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="lg:w-1/2 relative aspect-video rounded-xl overflow-hidden bg-neutral-200">
              {/* Placeholder lecteur TV - sera remplacé par le vrai lecteur HLS */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400">
                <Play className="w-10 h-10 mb-2 opacity-50" />
                <p className="text-sm">Direct non disponible actuellement</p>
              </div>
            </div>
            <div className="lg:w-1/2 space-y-4">
              <h3 className="font-bold text-neutral-900">Prochain programme</h3>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
                <h4 className="font-semibold text-neutral-900">Journal de 20h</h4>
                <p className="text-sm text-neutral-600 mt-1">Édition du soir — Retrouvez l'essentiel de l'actualité du jour.</p>
                <p className="text-xs text-neutral-500 mt-2">Diffusion dans 2h</p>
              </div>
              <h3 className="font-bold text-neutral-900 mt-6">Dernières vidéos</h3>
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3">
                    <div className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-neutral-200">
                      <img src="https://images.unsplash.com/photo-1504711439468-3297f852b8be?w=200&q=80" alt="" className="object-cover w-full h-full" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-neutral-900 leading-tight">Reportage Haïti Première #{i}</h4>
                      <p className="text-xs text-neutral-500">Reportage</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Podcasts */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-neutral-900">Podcasts</h2>
            <Link href="/podcasts" className="text-sm font-medium text-primary-600 hover:text-primary-700">Tous les podcasts →</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <div className="aspect-square rounded-xl overflow-hidden bg-neutral-200">
                  <img src="https://images.unsplash.com/photo-1590464433361-978779b9c2c4?w=300&q=80" alt="" className="object-cover w-full h-full" />
                </div>
                <h4 className="font-bold text-sm text-neutral-900">Épisode {i}</h4>
                <p className="text-xs text-neutral-500">Série d'information</p>
              </div>
            ))}
          </div>
        </section>

        {/* Newsletter */}
        <section className="rounded-2xl border border-neutral-200 bg-primary-500 p-8 md:p-12 text-white">
          <h2 className="text-2xl font-bold mb-4">Recevez nos actualités</h2>
          <p className="text-primary-100 mb-6 max-w-md">Abonnez-vous à la newsletter d'Haïti Première pour recevoir l'essentiel de l'information chaque jour.</p>
          <form className="flex flex-col sm:flex-row gap-3 max-w-xl">
            <input
              type="email"
              placeholder="Votre email"
              className="flex-1 px-4 py-3 rounded-lg text-neutral-900 outline-none focus:ring-2 focus:ring-white"
            />
            <button className="btn-secondary px-8">S'abonner</button>
          </form>
        </section>
      </div>
    </div>
  )
}
