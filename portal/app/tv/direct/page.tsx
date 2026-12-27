import Link from 'next/link'
import { createPublicClient } from '@/app/_lib/supabase/public'
import { getOfficialBroadcasts, getOfficialSchedule } from '@/app/_lib/tv/repositories'
import { DirectsClient, type DirectChannel, type DirectProgram } from './directs-client'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Directs officiels — Haïti Première TV',
  description: 'Suivez les directs officiels de Haïti Première et consultez la grille des émissions à venir.',
}

function mini(p: { title: string; start_at: string; end_at: string | null } | null) {
  return p ? { title: p.title, start_at: p.start_at, end_at: p.end_at ?? null } : null
}

export default async function TvDirectPage() {
  const supabase = createPublicClient()
  const [broadcasts, schedule] = supabase
    ? await Promise.all([getOfficialBroadcasts(supabase), getOfficialSchedule(supabase)])
    : [[], []]

  const channels: DirectChannel[] = broadcasts.map((b) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    description: b.description,
    logo_url: b.logo_url,
    cover_url: b.cover_url,
    is_live: b.is_live,
    quality: b.quality,
    hls_url: b.hls_url,
    currentProgram: mini(b.currentProgram),
    nextProgram: mini(b.nextProgram),
  }))

  const programs: DirectProgram[] = schedule.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    cover_image_url: p.cover_image_url,
    start_at: p.start_at,
    end_at: p.end_at,
    is_live: p.is_live,
    is_replay: p.is_replay,
    is_direct: Boolean(p.is_direct),
    stream: p.stream
      ? { name: p.stream.name, slug: p.stream.slug, logo_url: p.stream.logo_url, is_official: Boolean(p.stream.is_official) }
      : null,
  }))

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-gradient-to-r from-neutral-950 via-primary-800 to-primary-600 text-white">
        <div className="container-page py-8 sm:py-10">
          <nav className="text-xs text-white/60 mb-3 flex flex-wrap items-center gap-1.5">
            <Link href="/" className="hover:text-white">
              Accueil
            </Link>
            <span>/</span>
            <Link href="/tv" className="hover:text-white">
              Web TV
            </Link>
            <span>/</span>
            <span className="text-white/90">Directs officiels</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary-300">Régie Haïti Première</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-black tracking-tight">Directs officiels</h1>
              <p className="mt-2 text-white/75 text-sm sm:text-base">
                Les antennes officielles de Haïti Première en continu, avec le programme en cours et la grille à venir
                (heure d’Haïti, UTC-5).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/tv"
                className="px-4 py-2.5 rounded-xl bg-white text-primary-700 hover:bg-neutral-100 text-sm font-semibold transition"
              >
                ← Catalogue Web TV
              </Link>
              <Link
                href="/tv/programme"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition"
              >
                Guide TV
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page py-8 space-y-10">
        <DirectsClient channels={channels} programs={programs} />
      </div>
    </div>
  )
}
