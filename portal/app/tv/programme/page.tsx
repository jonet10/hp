import Link from 'next/link'
import type { Metadata } from 'next'
import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicPrograms, haitiDateKey, haitiDayRange, type PublicProgram } from '@/app/_lib/tv/repositories'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Guide TV — programmes par chaîne et par jour | Haïti Première TV',
  description: 'Consultez la grille des programmes des chaînes Haïti Première et partenaires, en heure d’Haïti (UTC-5).',
}

const TZ = 'America/Port-au-Prince'

function addDays(dateKey: string, days: number): string {
  const d = new Date(`${dateKey}T12:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function haitiTime(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d)
}

function longDate(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00-05:00`)
  if (Number.isNaN(d.getTime())) return dateKey
  const s = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

type ChannelGroup = {
  streamId: string
  name: string
  slug: string
  logo_url: string | null
  is_official: boolean
  programs: PublicProgram[]
}

export default async function TvGuidePage({ searchParams }: { searchParams: { date?: string } }) {
  const supabase = createPublicClient()
  const todayKey = haitiDateKey()
  const requested = typeof searchParams.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date) ? searchParams.date : todayKey
  const range = haitiDayRange(requested)
  const dateKey = range ? requested : todayKey
  const dayRange = range ?? haitiDayRange(todayKey)!
  const isToday = dateKey === todayKey
  const now = Date.now()

  const programs = supabase
    ? await getPublicPrograms(supabase, { startIso: dayRange.startIso, endIso: dayRange.endIso, limit: 1000 })
    : []

  const groupMap = new Map<string, ChannelGroup>()
  for (const p of programs) {
    if (!p.stream?.id || !p.stream?.slug) continue
    const g = groupMap.get(p.stream.id) ?? {
      streamId: p.stream.id,
      name: p.stream.name,
      slug: p.stream.slug,
      logo_url: p.stream.logo_url ?? null,
      is_official: Boolean(p.stream.is_official),
      programs: [],
    }
    g.programs.push(p)
    groupMap.set(p.stream.id, g)
  }
  const groups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.is_official !== b.is_official) return a.is_official ? -1 : 1
    return a.name.localeCompare(b.name, 'fr')
  })

  const quickDates = [
    { key: addDays(todayKey, -1), label: 'Hier' },
    { key: todayKey, label: 'Aujourd’hui' },
    { key: addDays(todayKey, 1), label: 'Demain' },
    { key: addDays(todayKey, 2), label: longDate(addDays(todayKey, 2)).replace(/^\w/, (c) => c.toLowerCase()) },
  ]

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 text-white">
        <div className="container-page py-8">
          <nav className="text-xs text-white/65 mb-3 flex flex-wrap items-center gap-1.5">
            <Link href="/" className="hover:text-white">
              Accueil
            </Link>
            <span>/</span>
            <Link href="/tv" className="hover:text-white">
              Web TV
            </Link>
            <span>/</span>
            <span className="text-white/90">Guide TV</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Programme TV</p>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mt-1">Guide TV</h1>
              <p className="text-white/80 text-sm mt-2">
                {longDate(dateKey)} · heure d’Haïti (UTC-5)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/tv/programme?date=${addDays(dateKey, -1)}`}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition"
                aria-label="Jour précédent"
              >
                ← {addDays(dateKey, -1)}
              </Link>
              <Link
                href={`/tv/programme?date=${addDays(dateKey, 1)}`}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition"
                aria-label="Jour suivant"
              >
                {addDays(dateKey, 1)} →
              </Link>
              <Link
                href="/tv"
                className="px-3.5 py-2 rounded-xl bg-white text-primary-700 hover:bg-neutral-100 text-sm font-semibold transition"
              >
                Web TV
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page py-8 space-y-6">
        {/* Sélection rapide de date */}
        <div className="flex flex-wrap items-center gap-2">
          {quickDates.map((q) => (
            <Link
              key={q.key}
              href={`/tv/programme?date=${q.key}`}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition capitalize ${
                q.key === dateKey
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
              }`}
            >
              {q.label}
            </Link>
          ))}
        </div>

        {!supabase && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Le guide TV est momentanément indisponible (configuration serveur incomplète).
          </div>
        )}

        {groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-3">
            <p className="text-lg font-bold text-neutral-900">Aucun programme publié pour cette date</p>
            <p className="text-sm text-neutral-500 max-w-lg mx-auto">
              La grille des programmes est mise à jour régulièrement par la rédaction. Essayez une autre date ou revenez
              plus tard.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {!isToday && (
                <Link
                  href="/tv/programme"
                  className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold transition"
                >
                  Voir aujourd’hui
                </Link>
              )}
              <Link
                href="/tv/direct"
                className="px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition"
              >
                Directs officiels
              </Link>
              <Link
                href="/tv"
                className="px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition"
              >
                Catalogue Web TV
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Accès rapide par chaîne */}
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <a
                  key={g.streamId}
                  href={`#chaine-${g.slug}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-200 hover:border-primary-300 text-xs font-semibold text-neutral-700 transition"
                >
                  {g.logo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.logo_url} alt="" className="h-4 w-4 object-contain" />
                  )}
                  {g.name}
                  <span className="text-neutral-400 font-normal">({g.programs.length})</span>
                </a>
              ))}
            </div>

            <div className="space-y-5">
              {groups.map((g) => (
                <section
                  key={g.streamId}
                  id={`chaine-${g.slug}`}
                  className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-neutral-50 border-b border-neutral-200">
                    <div className="flex items-center gap-3 min-w-0">
                      {g.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={g.logo_url} alt="" className="h-10 w-10 rounded-xl bg-white border border-neutral-200 object-contain p-1 shrink-0" />
                      ) : (
                        <span className="h-10 w-10 rounded-xl bg-primary-100 text-primary-700 text-xs font-black flex items-center justify-center shrink-0">
                          {g.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="font-bold text-neutral-900 truncate">{g.name}</h2>
                          {g.is_official && (
                            <span className="px-1.5 py-0.5 rounded bg-primary-100 text-primary-700 text-[10px] font-bold">
                              OFFICIEL HP
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500">{g.programs.length} programme(s) ce jour</p>
                      </div>
                    </div>
                    <Link
                      href={`/tv/chaine/${g.slug}`}
                      className="px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold transition whitespace-nowrap"
                    >
                      Regarder la chaîne →
                    </Link>
                  </div>
                  <ul className="divide-y divide-neutral-100">
                    {g.programs.map((p) => {
                      const s = new Date(p.start_at).getTime()
                      const e = p.end_at ? new Date(p.end_at).getTime() : s + 3600_000
                      const isNow = isToday && s <= now && e > now
                      const past = e <= now
                      return (
                        <li
                          key={p.id}
                          className={`px-4 sm:px-5 py-3 flex gap-3 sm:gap-5 ${isNow ? 'bg-secondary-50/70' : past ? 'opacity-70' : ''}`}
                        >
                          <div className="w-24 sm:w-28 shrink-0">
                            <p className="font-bold text-neutral-900 text-sm">{haitiTime(p.start_at)}</p>
                            <p className="text-[11px] text-neutral-500">{p.end_at ? `→ ${haitiTime(p.end_at)}` : 'durée n.c.'}</p>
                            {isNow && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-secondary-500 text-white text-[10px] font-bold">
                                EN CE MOMENT
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-semibold text-neutral-900">{p.title}</h3>
                              {p.is_direct && (
                                <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">DIRECT</span>
                              )}
                              {p.is_replay && (
                                <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px] font-bold">REPLAY</span>
                              )}
                            </div>
                            {p.description && <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{p.description}</p>}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}

        <p className="text-xs text-neutral-500 text-center">
          Horaires affichés en heure d’Haïti (America/Port-au-Prince, UTC-5). Les programmes peuvent être modifiés sans
          préavis.
        </p>
      </div>
    </div>
  )
}
