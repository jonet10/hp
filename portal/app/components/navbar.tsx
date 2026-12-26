'use client'

import Link from 'next/link'
import { useTheme } from 'next-themes'
import { useState } from 'react'
import { Menu, Sun, Moon } from 'lucide-react'

const NAV_ITEMS = [
  { href: '/', label: 'Accueil' },
  { href: '/actualites', label: 'Actualités' },
  { href: '/tv', label: 'TV' },
  { href: '/videos', label: 'Vidéos' },
  { href: '/podcasts', label: 'Podcasts' },
  { href: '/search', label: 'Recherche' },
]

export function Navbar() {
  const [open, setOpen] = useState(false)
  const { setTheme, theme, systemTheme } = useTheme()
  const isDark = theme === 'system' ? systemTheme === 'dark' : theme === 'dark'

  return (
    <nav className="sticky top-0 z-50 border-b border-neutral-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/[0.9]">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center" aria-label="Haïti Première — Accueil">
          <img src="/logo-full.png" alt="Haïti Première" className="h-12 w-auto" />
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-medium text-neutral-600 hover:text-primary-600 transition-colors">
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="p-2 rounded-md text-neutral-600 hover:bg-neutral-100 transition-colors"
            aria-label="Changer de thème"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link href="/admin/login" className="hidden sm:block btn-primary text-sm">
            Se connecter
          </Link>
          <button
            onClick={() => setOpen(true)}
            className="md:hidden p-2 text-neutral-600"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 bg-white">
          <div className="container-page py-6 space-y-4">
            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="flex items-center gap-2 text-sm font-medium text-neutral-600"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {isDark ? 'Clair' : 'Sombre'}
            </button>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block px-4 py-3 text-sm font-medium text-neutral-600 hover:bg-neutral-50 hover:text-primary-600 rounded-lg transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/admin/login"
              onClick={() => setOpen(false)}
              className="block px-4 py-3 text-sm font-medium text-neutral-600 hover:bg-neutral-50 rounded-lg transition-colors"
            >
              Se connecter
            </Link>
          </div>
        </div>
      )}
    </nav>
  )
}
