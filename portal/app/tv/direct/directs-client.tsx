'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { TvPlayer } from '@/app/components/tv/tv-player'

export type DirectChannel = {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  cover_url: string | null
  is_live: boolean
  quality: string | null
  hls_url: string
  currentProgram: { title: string; start_at: string; end_at: string | null } | null
  nextProgram: { title: string; start_at: string; end_at: string | null } | null
}

export type DirectProgram = {
  id: string
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
  is_direct: boolean
  stream: { name: string; slug: string; logo_url: string | null; is_official: boolean } | null
}

const TZ = 'America/Port-au-Prince'

function haitiDateKey(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '1970-01-01'
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function haitiDayLabel(dateKey: string, todayKey: string, tomorrowKey: string): string {
  if (dateKey === todayKey) return 'Aujourd’hui'
  if (dateKey === tomorrowKey) return 'Demain'
  // Midi local pour éviter tout glissement de date
  const d = new Date(`${dateKey}T12:00:00-05:00`)
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(d)
}

function haitiTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d)
}

function haitiDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function DirectsClient({ channels, programs }: { channels: DirectChannel[]; programs: DirectProgram[] }) {
  const [selectedId, setSelectedId] = useState<string>(() => (channels.find((c) => c.is_live) ?? channels[0])?.id ?? '')
  const [now, setNow] = useState<number>(0)

  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const selected = useMemo(() => channels.find((c) => c.id === selectedId) ?? channels[0] ?? null, [channels, selectedId])

  const groups = useMemo(() => {
    const map = new Map<string, DirectProgram[]>()
    for (const p of programs) {
      const key = haitiDateKey(p.start_at)
      const list = map.get(key) ?? []
      list.push(p)
      map.set(key, list)
    }
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([key, list]) => ({ key, items: list.sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()) }))
  }, [programs])

  const todayKey = now ? haitiDateKey(new Date(now).toISOString()) : ''
  const tomorrowKey = now ? haitiDateKey(new Date(now + 24 * 3600_000).toISOString()) : ''

  if (channels.length === 0) {
    return (
      <>
        <section className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-3">
          <p className="text-lg font-bold text-neutral-900">Aucun direct officiel en ligne pour le moment</p>
          <p className="text-sm text-neutral-500 max-w-xl mx-auto">
            Les antennes officielles de Haïti Première apparaîtront ici dès leur mise en ligne par la régie. En attendant,
            vous pouvez parcourir le catalogue des chaînes publiées ou consulter le guide des programmes.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Link
              href="/tv"
              className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold transition"
            >
              Catalogue Web TV
            </Link>
            <Link
              href="/tv/programme"
              className="px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition"
            >
              Guide TV
            </Link>
          </div>
        </section>

        {groups.length > 0 && (
          <ScheduleSection groups={groups} now={now} todayKey={todayKey} tomorrowKey={tomorrowKey} />
        )}
      </>
    )
  }

  return (
    <>
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {selected && (
            <>
              <TvPlayer
                channel={{
                  id: selected.id,
                  name: selected.name,
                  slug: selected.slug,
                  logo_url: selected.logo_url,
                  hls_url: selected.hls_url,
                  quality: selected.quality,
                  is_live: selected.is_live,
                  is_official: true,
                }}
                poster={selected.cover_url ?? undefined}
              />
              {(selected.currentProgram || selected.nextProgram) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-secondary-600">En ce moment</p>
                    {selected.currentProgram ? (
                      <>
                        <p className="font-bold text-neutral-900 mt-1">{selected.currentProgram.title}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {haitiTime(selected.currentProgram.start_at)}
                          {selected.currentProgram.end_at ? ` – ${haitiTime(selected.currentProgram.end_at)}` : ''} (heure d’Haïti)
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-neutral-500 mt-1">Aucun programme en cours renseigné.</p>
                    )}
                  </div>
                  <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-primary-600">À suivre</p>
                    {selected.nextProgram ? (
                      <>
                        <p className="font-bold text-neutral-900 mt-1">{selected.nextProgram.title}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {haitiDateTime(selected.nextProgram.start_at)} (heure d’Haïti)
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-neutral-500 mt-1">Aucun programme suivant annoncé.</p>
                    )}
                  </div>
                </div>
              )}
              {selected.description && <p className="text-sm text-neutral-600 leading-relaxed">{selected.description}</p>}
            </>
          )}
        </div>

        <aside className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-500">Antennes officielles</h2>
          <div className="space-y-2">
            {channels.map((c) => {
              const active = selected?.id === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left flex items-center gap-3 rounded-2xl border p-3 transition ${
                    active
                      ? 'bg-primary-500 text-white border-primary-500 shadow-md'
                      : 'bg-white hover:border-primary-300 border-neutral-200 text-neutral-900'
                  }`}
                >
                  {c.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logo_url} alt="" className="h-11 w-11 rounded-xl bg-white object-contain p-1 border border-neutral-200 shrink-0" />
                  ) : (
                    <span className="h-11 w-11 rounded-xl bg-primary-100 text-primary-700 text-xs font-black flex items-center justify-center shrink-0">
                      HP
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-bold text-sm truncate">{c.name}</span>
                      {c.is_live && (
                        <span
                          className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            active ? 'bg-secondary-500 text-white' : 'bg-secondary-50 text-secondary-700'
                          }`}
                        >
                          DIRECT
                        </span>
                      )}
                    </span>
                    <span className={`block text-[11px] truncate ${active ? 'text-white/75' : 'text-neutral-500'}`}>
                      {c.currentProgram ? `En cours : ${c.currentProgram.title}` : c.description || 'Programme à venir'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          {selected && (
            <Link
              href={`/tv/chaine/${selected.slug}`}
              className="block text-center px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-sm font-semibold text-neutral-800 transition"
            >
              Fiche de {selected.name} →
            </Link>
          )}
        </aside>
      </section>

      <ScheduleSection groups={groups} now={now} todayKey={todayKey} tomorrowKey={tomorrowKey} />
    </>
  )
}

function ScheduleSection({
  groups,
  now,
  todayKey,
  tomorrowKey,
}: {
  groups: { key: string; items: DirectProgram[] }[]
  now: number
  todayKey: string
  tomorrowKey: string
}) {
  return (
    <section aria-labelledby="grille-directs">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <div>
          <h2 id="grille-directs" className="text-2xl font-bold text-neutral-900">
            Grille des directs officiels
          </h2>
          <p className="text-sm text-neutral-500">Programmes à venir et en cours, affichés en heure d’Haïti (UTC-5).</p>
        </div>
        <Link href="/tv/programme" className="text-sm font-semibold text-primary-600 hover:underline">
          Guide complet →
        </Link>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">
          Aucun programme à venir n’est publié pour les chaînes officielles. Revenez bientôt pour découvrir la nouvelle
          grille.
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <div key={g.key} className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
              <div className="px-4 sm:px-5 py-3 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-2">
                <h3 className="font-bold text-neutral-900 capitalize">
                  {todayKey ? haitiDayLabel(g.key, todayKey, tomorrowKey) : g.key}
                </h3>
                <span className="text-xs text-neutral-500">{g.items.length} émission(s)</span>
              </div>
              <ul className="divide-y divide-neutral-100">
                {g.items.map((p) => {
                  const start = new Date(p.start_at).getTime()
                  const end = p.end_at ? new Date(p.end_at).getTime() : start + 3600_000
                  const isNow = now > 0 && start <= now && end > now
                  return (
                    <li key={p.id} className={`px-4 sm:px-5 py-3 flex flex-col sm:flex-row gap-2 sm:gap-4 ${isNow ? 'bg-secondary-50/60' : ''}`}>
                      <div className="sm:w-28 shrink-0">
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
                          <p className="font-semibold text-neutral-900">{p.title}</p>
                          {p.is_direct && (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">DIRECT</span>
                          )}
                          {p.is_replay && (
                            <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px] font-bold">REPLAY</span>
                          )}
                        </div>
                        {p.description && <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{p.description}</p>}
                      </div>
                      {p.stream && (
                        <div className="sm:w-52 shrink-0 flex items-center gap-2 sm:justify-end">
                          {p.stream.logo_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.stream.logo_url} alt="" className="h-7 w-7 rounded-md bg-neutral-50 border border-neutral-200 object-contain p-0.5" />
                          )}
                          <Link
                            href={`/tv/chaine/${p.stream.slug}`}
                            className="text-xs font-semibold text-primary-600 hover:underline truncate"
                          >
                            {p.stream.name}
                          </Link>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
