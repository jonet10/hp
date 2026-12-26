import Link from 'next/link'

const FOOTER_LINKS = [
  { label: 'À propos', href: '/a-propos' },
  { label: 'Contact', href: '/contact' },
  { label: 'Confidentialité', href: '/confidentialite' },
  { label: 'Conditions d\'utilisation', href: '/conditions' },
  { label: 'Newsletter', href: '/newsletter' },
]

export function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-900 text-neutral-300 mt-auto">
      <div className="container-page py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 mb-10">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="inline-block mb-4" aria-label="Haïti Première — Accueil">
              <img src="/logo-banner.png" alt="Haïti Première" className="h-16 w-auto rounded-lg" />
            </Link>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Média généraliste indépendant destiné au public haïtien, à la diaspora et au public international.
            </p>
          </div>
          <div>
            <h3 className="text-white font-semibold mb-4">Navigation</h3>
            <ul className="space-y-2 text-sm">
              {FOOTER_LINKS.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-neutral-400 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-white font-semibold mb-4">Contenus</h3>
            <ul className="space-y-2 text-sm">
              <li><Link href="/actualites" className="text-neutral-400 hover:text-white transition-colors">Actualités</Link></li>
              <li><Link href="/tv" className="text-neutral-400 hover:text-white transition-colors">TV en direct</Link></li>
              <li><Link href="/videos" className="text-neutral-400 hover:text-white transition-colors">Vidéos</Link></li>
              <li><Link href="/podcasts" className="text-neutral-400 hover:text-white transition-colors">Podcasts</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-white font-semibold mb-4">Réseaux</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="text-neutral-400 hover:text-white transition-colors">Facebook</a></li>
              <li><a href="#" className="text-neutral-400 hover:text-white transition-colors">X (Twitter)</a></li>
              <li><a href="#" className="text-neutral-400 hover:text-white transition-colors">Instagram</a></li>
              <li><a href="#" className="text-neutral-400 hover:text-white transition-colors">YouTube</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-neutral-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} Haïti Première. Tous droits réservés.</p>
          <p>L'information au cœur d'Haïti.</p>
        </div>
      </div>
    </footer>
  )
}
