'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { TvPlayer, type TvPlayerChannel } from '@/app/components/tv/tv-player'

export type PortalMiniProgram = { title: string; start_at: string; end_at: string | null }

export type PortalChannel = {
  id: string
  name: string
  slug: string
  description: string | null
  logo_url: string | null
  cover_url?: string | null
  country_code: string | null
  language_codes: string[]
  categories: string[]
  is_live: boolean
  is_official: boolean
  is_featured: boolean
  quality: string | null
}

export type PortalBroadcast = PortalChannel & {
  hls_url: string
  currentProgram: PortalMiniProgram | null
  nextProgram: PortalMiniProgram | null
}

export type PortalFacets = {
  total: number
  countries: { code: string; name: string; flag: string | null; count: number }[]
  languages: { code: string; name: string; count: number }[]
  categories: { slug: string; name_fr: string; count: number }[]
}

type StoredChannel = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  country_code: string | null
  language_codes: string[]
  categories: string[]
}

type PlayingInfo = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  hls_url: string
  quality: string | null
  is_live: boolean
  is_official: boolean
  description: string | null
  currentProgram: PortalMiniProgram | null
  nextProgram: PortalMiniProgram | null
}

type Mode = 'all' | 'favorites' | 'recent'

const FAV_KEY = 'hp_tv_favorites_v1'
const RECENT_KEY = 'hp_tv_recent_v1'

function readStore(key: string): StoredChannel[] {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (x): x is StoredChannel => x && typeof x.id === 'string' && typeof x.slug === 'string' && typeof x.name === 'string'
    )
  } catch {
    return []
  }
}

function writeStore(key: string, list: StoredChannel[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list.slice(0, 60)))
  } catch {
    /* stockage local indisponible (navigation privée…) */
  }
}

function toStored(ch: StoredChannel | PortalChannel): StoredChannel {
  return {
    id: ch.id,
    name: ch.name,
    slug: ch.slug,
    logo_url: ch.logo_url ?? null,
    country_code: ch.country_code ?? null,
    language_codes: Array.isArray(ch.language_codes) ? ch.language_codes : [],
    categories: Array.isArray(ch.categories) ? ch.categories : [],
  }
}

function formatHaitiTime(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'America/Port-au-Prince',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  } catch {
    return ''
  }
}

export function TvPortal({
  broadcasts,
  initialItems,
  initialTotal,
  initialTotalPages,
  facets,
}: {
  broadcasts: PortalBroadcast[]
  initialItems: PortalChannel[]
  initialTotal: number
  initialTotalPages: number
  facets: PortalFacets
}) {
  const initialLive = broadcasts.find((b) => b.is_live) ?? broadcasts.find((b) => b.hls_url) ?? null
  const [playing, setPlaying] = useState<PlayingInfo | null>(() =>
    initialLive
      ? {
          id: initialLive.id,
          name: initialLive.name,
          slug: initialLive.slug,
          logo_url: initialLive.logo_url,
          hls_url: initialLive.hls_url,
          quality: initialLive.quality,
          is_live: initialLive.is_live,
          is_official: initialLive.is_official,
          description: initialLive.description,
          currentProgram: initialLive.currentProgram,
          nextProgram: initialLive.nextProgram,
        }
      : null
  )
  const [playLoading, setPlayLoading] = useState<string | null>(null)
  const [playError, setPlayError] = useState('')
  const playerRef = useRef<HTMLDivElement>(null)

  // Catalogue
  const [items, setItems] = useState<PortalChannel[]>(initialItems)
  const [total, setTotal] = useState(initialTotal)
  const [totalPages, setTotalPages] = useState(initialTotalPages)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [country, setCountry] = useState('')
  const [language, setLanguage] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<'name' | 'recent' | 'popular'>('name')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [mode, setMode] = useState<Mode>('all')

  // Favoris et historique (localStorage + miroir serveur si connecté)
  const [favs, setFavs] = useState<StoredChannel[]>([])
  const [recent, setRecent] = useState<StoredChannel[]>([])
  const [authed, setAuthed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const firstFetch = useRef(true)

  useEffect(() => {
    setFavs(readStore(FAV_KEY))
    setRecent(readStore(RECENT_KEY))
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/tv/favorites', { cache: 'no-store' })
        if (cancelled) return
        if (res.status === 401) {
          setAuthed(false)
          return
        }
        if (!res.ok) return
        const data = await res.json()
        const serverIds = new Set<string>((data?.favorites ?? []).map((f: { stream_id: string }) => f.stream_id))
        setAuthed(true)
        const local = readStore(FAV_KEY)
        for (const f of local) {
          if (!serverIds.has(f.id)) {
            fetch('/api/tv/favorites', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ stream_id: f.id }),
            }).catch(() => {})
          }
        }
      } catch {
        /* hors ligne : les favoris restent locaux */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Chargement du catalogue depuis l'API publique
  useEffect(() => {
    if (mode !== 'all') return
    if (firstFetch.current) {
      firstFetch.current = false
      if (!appliedQ && !country && !language && !category && page === 1 && sort === 'name' && reloadKey === 0) return
    }
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ page: String(page), pageSize: '12', sort })
    if (appliedQ.trim()) params.set('q', appliedQ.trim())
    if (country) params.set('country', country)
    if (language) params.set('language', language)
    if (category) params.set('category', category)
    fetch(`/api/tv/channels?${params.toString()}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.error || `Erreur HTTP ${res.status}`)
        return data
      })
      .then((data) => {
        setItems(Array.isArray(data.items) ? data.items : [])
        setTotal(Number(data.total) || 0)
        setTotalPages(Math.max(1, Number(data.totalPages) || 1))
        setLoading(false)
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return
        setError((err as Error)?.message || 'Catalogue momentanément indisponible.')
        setLoading(false)
      })
    return () => controller.abort()
  }, [appliedQ, country, language, category, sort, page, mode, reloadKey])

  const countryMap = useMemo(() => {
    const m = new Map<string, { name: string; flag: string | null }>()
    for (const c of facets.countries) m.set(c.code, { name: c.name, flag: c.flag })
    return m
  }, [facets.countries])

  const categoryMap = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of facets.categories) m.set(c.slug, c.name_fr)
    return m
  }, [facets.categories])

  const languageMap = useMemo(() => {
    const m = new Map<string, string>()
    for (const l of facets.languages) m.set(l.code, l.name)
    return m
  }, [facets.languages])

  const favoriteIds = useMemo(() => new Set(favs.map((f) => f.id)), [favs])

  const hasFilters = Boolean(appliedQ.trim() || country || language || category)

  const matchesLocal = useCallback(
    (ch: StoredChannel) => {
      const needle = appliedQ.trim().toLowerCase()
      if (needle && !ch.name.toLowerCase().includes(needle)) return false
      if (country && ch.country_code !== country) return false
      if (language && !ch.language_codes.includes(language)) return false
      if (category && !ch.categories.includes(category)) return false
      return true
    },
    [appliedQ, country, language, category]
  )

  const localAll = mode === 'favorites' ? favs : mode === 'recent' ? recent : []
  const localItems = useMemo(() => localAll.filter(matchesLocal), [localAll, matchesLocal])

  const shownItems: PortalChannel[] =
    mode === 'all'
      ? items
      : localItems.map((c) => ({
          ...c,
          description: null,
          is_live: false,
          is_official: false,
          is_featured: false,
          quality: null,
        }))

  function recordRecent(ch: StoredChannel | PortalChannel) {
    const meta = toStored(ch)
    const next = [meta, ...readStore(RECENT_KEY).filter((r) => r.id !== meta.id)].slice(0, 12)
    setRecent(next)
    writeStore(RECENT_KEY, next)
    if (authed) {
      fetch('/api/tv/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stream_id: meta.id }),
      }).catch(() => {})
    }
  }

  function toggleFavorite(ch: StoredChannel | PortalChannel) {
    const exists = favs.some((f) => f.id === ch.id)
    const next = exists ? favs.filter((f) => f.id !== ch.id) : [toStored(ch), ...favs]
    setFavs(next)
    writeStore(FAV_KEY, next)
    if (authed) {
      if (exists) {
        fetch(`/api/tv/favorites?streamId=${encodeURIComponent(ch.id)}`, { method: 'DELETE' }).catch(() => {})
      } else {
        fetch('/api/tv/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stream_id: ch.id }),
        }).catch(() => {})
      }
    }
  }

  async function playChannel(ch: PortalChannel | PortalBroadcast | StoredChannel, scroll = true) {
    setPlayError('')
    const existingBroadcast = broadcasts.find((b) => b.id === ch.id)
    if (existingBroadcast) {
      setPlaying({
        id: existingBroadcast.id,
        name: existingBroadcast.name,
        slug: existingBroadcast.slug,
        logo_url: existingBroadcast.logo_url,
        hls_url: existingBroadcast.hls_url,
        quality: existingBroadcast.quality,
        is_live: existingBroadcast.is_live,
        is_official: existingBroadcast.is_official,
        description: existingBroadcast.description,
        currentProgram: existingBroadcast.currentProgram,
        nextProgram: existingBroadcast.nextProgram,
      })
      recordRecent(existingBroadcast)
      if (scroll) playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    setPlayLoading(ch.id)
    try {
      const res = await fetch(`/api/tv/channels/${encodeURIComponent(ch.slug)}`, { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.channel?.hls_url) {
        throw new Error(data?.error || 'Cette chaîne n’est plus disponible.')
      }
      const c = data.channel as PortalChannel & { hls_url: string }
      setPlaying({
        id: c.id,
        name: c.name,
        slug: c.slug,
        logo_url: c.logo_url,
        hls_url: c.hls_url,
        quality: c.quality,
        is_live: c.is_live,
        is_official: c.is_official,
        description: c.description,
        currentProgram: null,
        nextProgram: null,
      })
      recordRecent(ch)
      if (scroll) playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      setPlayError((err as Error)?.message || 'Lecture impossible pour le moment.')
    } finally {
      setPlayLoading(null)
    }
  }

  function resetFilters() {
    setQ('')
    setAppliedQ('')
    setCountry('')
    setLanguage('')
    setCategory('')
    setPage(1)
  }

  const activeFiltersCount = [appliedQ.trim(), country, language, category].filter(Boolean).length
  const playerChannel: TvPlayerChannel | null = playing
    ? {
        id: playing.id,
        name: playing.name,
        slug: playing.slug,
        logo_url: playing.logo_url,
        hls_url: playing.hls_url,
        quality: playing.quality,
        is_live: playing.is_live,
        is_official: playing.is_official,
      }
    : null

  const liveCount = broadcasts.filter((b) => b.is_live).length

  return (
    <div className="space-y-8">
      {/* ---------------- Lecteur + directs officiels ---------------- */}
      <section ref={playerRef} className="scroll-mt-24">
        <div className="rounded-3xl bg-gradient-to-br from-primary-800 via-primary-600 to-primary-700 p-3 sm:p-5 lg:p-6 shadow-lg">
          <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
            <div className="lg:col-span-2">
              {playerChannel ? (
                <TvPlayer channel={playerChannel} />
              ) : (
                <div className="rounded-2xl overflow-hidden border border-white/10 bg-neutral-950">
                  <div className="aspect-video flex flex-col items-center justify-center text-center px-6 gap-3">
                    <div className="h-14 w-14 rounded-2xl bg-white/10 flex items-center justify-center">
                      <span className="text-white font-black text-lg tracking-tight">HP</span>
                    </div>
                    <p className="text-white font-bold text-lg">Haïti Première TV</p>
                    <p className="text-white/65 text-sm max-w-md">
                      Aucun direct officiel n’est en ligne pour l’instant. Choisissez une chaîne dans le catalogue
                      ci-dessous pour lancer la lecture.
                    </p>
                  </div>
                  <div className="bg-neutral-950 px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-white/70 text-xs font-semibold">Lecteur Web TV — flux HLS</span>
                    <Link href="/tv/direct" className="text-xs font-semibold text-white/80 hover:text-white underline underline-offset-2">
                      Page des directs →
                    </Link>
                  </div>
                </div>
              )}

              {playError && (
                <div className="mt-3 rounded-lg bg-secondary-500/20 border border-secondary-400/40 text-white text-sm px-4 py-2.5">
                  {playError}
                </div>
              )}

              {playing && (
                <div className="mt-4 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold">{playing.name}</h2>
                    {playing.is_official && (
                      <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold tracking-wide">OFFICIEL HP</span>
                    )}
                    {playing.is_live && (
                      <span className="px-2 py-0.5 rounded bg-secondary-500 text-[10px] font-bold tracking-wide">EN DIRECT</span>
                    )}
                  </div>
                  {playing.currentProgram && (
                    <p className="mt-1 text-sm text-white/80">
                      <span className="font-semibold">En ce moment :</span> {playing.currentProgram.title}
                      {playing.currentProgram.end_at ? ` · jusqu’à ${formatHaitiTime(playing.currentProgram.end_at)} (HA)` : ''}
                    </p>
                  )}
                  {!playing.currentProgram && playing.nextProgram && (
                    <p className="mt-1 text-sm text-white/80">
                      <span className="font-semibold">À suivre :</span> {playing.nextProgram.title} à{' '}
                      {formatHaitiTime(playing.nextProgram.start_at)} (HA)
                    </p>
                  )}
                  {playing.description && <p className="mt-2 text-sm text-white/70 line-clamp-2 max-w-3xl">{playing.description}</p>}
                </div>
              )}
            </div>

            {/* Colonne directs officiels */}
            <aside className="rounded-2xl bg-white/10 backdrop-blur border border-white/10 p-4 text-white flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm uppercase tracking-wide text-white/90">Directs officiels</h2>
                {liveCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-secondary-400 animate-pulse" />
                    {liveCount} en direct
                  </span>
                ) : (
                  <span className="text-[11px] text-white/55">hors direct</span>
                )}
              </div>

              {broadcasts.length === 0 ? (
                <p className="text-sm text-white/70">
                  Aucune chaîne officielle publiée pour le moment. Revenez bientôt.
                </p>
              ) : (
                <ul className="space-y-2">
                  {broadcasts.slice(0, 5).map((b) => {
                    const active = playing?.id === b.id
                    return (
                      <li key={b.id}>
                        <button
                          type="button"
                          onClick={() => playChannel(b)}
                          className={`w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2 transition border ${
                            active
                              ? 'bg-white text-neutral-900 border-white shadow'
                              : 'bg-white/5 hover:bg-white/15 border-white/10 text-white'
                          }`}
                        >
                          {b.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.logo_url} alt="" className="h-9 w-9 rounded-lg bg-white object-contain p-1 shrink-0" />
                          ) : (
                            <span className="h-9 w-9 rounded-lg bg-primary-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                              HP
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold truncate">{b.name}</span>
                            <span className={`block text-[11px] truncate ${active ? 'text-neutral-500' : 'text-white/65'}`}>
                              {b.is_live ? (b.currentProgram ? b.currentProgram.title : 'En direct') : b.description || 'Programme à venir'}
                            </span>
                          </span>
                          {b.is_live && (
                            <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-secondary-500 text-white">
                              DIRECT
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}

              <div className="mt-auto flex flex-col gap-2 pt-2 border-t border-white/10">
                <Link
                  href="/tv/direct"
                  className="w-full text-center px-3 py-2 rounded-lg bg-secondary-500 hover:bg-secondary-600 text-white text-sm font-semibold transition"
                >
                  Tous les directs officiels
                </Link>
                <Link
                  href="/tv/programme"
                  className="w-full text-center px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition"
                >
                  Guide TV des programmes
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ---------------- Catalogue ---------------- */}
      <section aria-labelledby="catalogue-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="catalogue-title" className="text-2xl font-bold text-neutral-900">
              Catalogue des chaînes
            </h2>
            <p className="text-sm text-neutral-500">
              Chaînes officielles Haïti Première et chaînes partenaires dont les droits de diffusion sont validés.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-white border border-neutral-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                view === 'grid' ? 'bg-primary-500 text-white' : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              Grille
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                view === 'list' ? 'bg-primary-500 text-white' : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              Liste
            </button>
          </div>
        </div>

        {/* Onglets */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `Toutes${mode === 'all' ? ` (${total})` : ''}`],
              ['favorites', `Mes favoris (${favs.length})`],
              ['recent', `Récemment regardées (${recent.length})`],
            ] as [Mode, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key)
                setPage(1)
              }}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition border ${
                mode === key
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Filtres */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setAppliedQ(q)
            setPage(1)
          }}
          className="bg-white border border-neutral-200 rounded-2xl shadow-sm p-4 grid gap-3 md:grid-cols-12 items-end"
        >
          <div className="md:col-span-4">
            <label htmlFor="tv-q" className="block text-[11px] font-semibold uppercase tracking-wide text-neutral-400 mb-1">
              Rechercher une chaîne
            </label>
            <div className="flex gap-2">
              <input
                id="tv-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nom de la chaîne…"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="tv-country" className="block text-[11px] font-semibold uppercase tracking-wide text-neutral-400 mb-1">
              Pays
            </label>
            <select
              id="tv-country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value)
                setPage(1)
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Tous les pays</option>
              {facets.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag ? `${c.flag} ` : ''}
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="tv-lang" className="block text-[11px] font-semibold uppercase tracking-wide text-neutral-400 mb-1">
              Langue
            </label>
            <select
              id="tv-lang"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value)
                setPage(1)
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Toutes les langues</option>
              {facets.languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.count})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="tv-cat" className="block text-[11px] font-semibold uppercase tracking-wide text-neutral-400 mb-1">
              Catégorie
            </label>
            <select
              id="tv-cat"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setPage(1)
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Toutes les catégories</option>
              {facets.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name_fr} ({c.count})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <select
              aria-label="Trier"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as 'name' | 'recent' | 'popular')
                setPage(1)
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="name">Nom (A→Z)</option>
              <option value="popular">À la une d’abord</option>
              <option value="recent">Mises à jour récentes</option>
            </select>
            <button
              type="submit"
              className="shrink-0 px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold transition"
            >
              OK
            </button>
          </div>
        </form>

        {/* Barre de résultats */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
          <p>
            {mode === 'all' ? (
              loading ? (
                'Chargement du catalogue…'
              ) : (
                <>
                  <span className="font-semibold text-neutral-900">{total}</span> chaîne{total > 1 ? 's' : ''} publiée
                  {total > 1 ? 's' : ''}
                  {hasFilters ? ' correspondant à votre recherche' : ''}
                </>
              )
            ) : mode === 'favorites' ? (
              <>
                <span className="font-semibold text-neutral-900">{localItems.length}</span> favori{localItems.length > 1 ? 's' : ''}{' '}
                {hasFilters ? 'correspondant aux filtres' : ''}
              </>
            ) : (
              <>
                <span className="font-semibold text-neutral-900">{localItems.length}</span> chaîne
                {localItems.length > 1 ? 's' : ''} récemment regardée{localItems.length > 1 ? 's' : ''}
              </>
            )}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-primary-600 hover:underline"
            >
              Réinitialiser les filtres ({activeFiltersCount})
            </button>
          )}
        </div>

        {error && mode === 'all' && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}{' '}
            <button type="button" className="font-semibold underline" onClick={() => setReloadKey((k) => k + 1)}>
              Réessayer
            </button>
          </div>
        )}

        {/* Grille / liste */}
        {loading && mode === 'all' ? (
          <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'space-y-3'}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-44 rounded-2xl bg-white border border-neutral-200 animate-pulse" />
            ))}
          </div>
        ) : shownItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-3">
            {mode === 'favorites' ? (
              <>
                <p className="text-neutral-800 font-semibold">Aucune chaîne favorite pour le moment</p>
                <p className="text-sm text-neutral-500 max-w-md mx-auto">
                  Touchez l’étoile sur une chaîne du catalogue pour la retrouver ici. Vos favoris sont enregistrés sur cet
                  appareil{authed ? ' et associés à votre compte' : ''}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('all')
                    resetFilters()
                  }}
                  className="inline-flex px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600"
                >
                  Parcourir le catalogue
                </button>
              </>
            ) : mode === 'recent' ? (
              <>
                <p className="text-neutral-800 font-semibold">Aucune chaîne regardée récemment</p>
                <p className="text-sm text-neutral-500 max-w-md mx-auto">
                  Les chaînes que vous lancez apparaissent ici pour reprendre la lecture en un clic.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('all')
                    resetFilters()
                  }}
                  className="inline-flex px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600"
                >
                  Parcourir le catalogue
                </button>
              </>
            ) : hasFilters ? (
              <>
                <p className="text-neutral-800 font-semibold">Aucune chaîne ne correspond à ces critères</p>
                <p className="text-sm text-neutral-500 max-w-md mx-auto">
                  Essayez un autre pays, une autre langue ou une autre catégorie.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600"
                >
                  Réinitialiser les filtres
                </button>
              </>
            ) : (
              <>
                <p className="text-neutral-800 font-semibold">Aucune chaîne publiée pour le moment</p>
                <p className="text-sm text-neutral-500 max-w-lg mx-auto">
                  Seules les chaînes officielles Haïti Première et les chaînes dont les droits de diffusion ont été validés
                  par la rédaction apparaissent dans ce catalogue. De nouvelles chaînes sont publiées régulièrement.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'space-y-3'}>
              {shownItems.map((ch) => {
                const isFav = favoriteIds.has(ch.id)
                const isPlaying = playing?.id === ch.id
                const flag = ch.country_code ? countryMap.get(ch.country_code)?.flag ?? null : null
                const countryName = ch.country_code ? countryMap.get(ch.country_code)?.name ?? ch.country_code : null
                if (view === 'list') {
                  return (
                    <article
                      key={ch.id}
                      className={`flex items-center gap-4 rounded-2xl border bg-white p-3 sm:p-4 transition hover:shadow-md ${
                        isPlaying ? 'border-primary-500 ring-1 ring-primary-500/30' : 'border-neutral-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => playChannel(ch)}
                        className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl bg-gradient-to-br from-primary-50 to-neutral-100 border border-neutral-200 flex items-center justify-center overflow-hidden"
                        aria-label={`Regarder ${ch.name}`}
                      >
                        {ch.logo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ch.logo_url} alt="" className="h-12 w-12 sm:h-14 sm:w-14 object-contain" loading="lazy" />
                        ) : (
                          <span className="text-primary-700 font-black text-lg">{ch.name.slice(0, 2).toUpperCase()}</span>
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-bold text-neutral-900 truncate">{ch.name}</h3>
                          {ch.is_live && (
                            <span className="px-1.5 py-0.5 rounded bg-secondary-500 text-white text-[10px] font-bold">DIRECT</span>
                          )}
                          {ch.is_official && (
                            <span className="px-1.5 py-0.5 rounded bg-primary-100 text-primary-700 text-[10px] font-bold">OFFICIEL</span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {flag ? `${flag} ` : ''}
                          {countryName ?? 'Pays non précisé'}
                          {ch.quality ? ` · ${ch.quality}` : ''}
                          {playLoading === ch.id ? ' · chargement…' : ''}
                        </p>
                        {ch.description && <p className="text-xs text-neutral-500 mt-1 line-clamp-1">{ch.description}</p>}
                        {ch.categories.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {ch.categories.slice(0, 4).map((c) => (
                              <span key={c} className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px] font-medium">
                                {categoryMap.get(c) ?? c}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(ch)}
                          aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                          aria-pressed={isFav}
                          className={`h-8 w-8 rounded-full border flex items-center justify-center text-base leading-none transition ${
                            isFav
                              ? 'bg-amber-50 border-amber-300 text-amber-500'
                              : 'bg-white border-neutral-200 text-neutral-400 hover:text-amber-500 hover:border-amber-300'
                          }`}
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                        <button
                          type="button"
                          onClick={() => playChannel(ch)}
                          disabled={playLoading === ch.id}
                          className="px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 disabled:opacity-60 text-white text-xs font-semibold transition whitespace-nowrap"
                        >
                          {playLoading === ch.id ? 'Chargement…' : isPlaying ? 'À l’écran' : 'Regarder'}
                        </button>
                      </div>
                    </article>
                  )
                }
                return (
                  <article
                    key={ch.id}
                    className={`group rounded-2xl border bg-white overflow-hidden transition hover:shadow-lg hover:-translate-y-0.5 ${
                      isPlaying ? 'border-primary-500 ring-1 ring-primary-500/30' : 'border-neutral-200'
                    }`}
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => playChannel(ch)}
                        className="block w-full text-left"
                        aria-label={`Regarder ${ch.name}`}
                      >
                        <div className="relative h-28 bg-gradient-to-br from-primary-50 via-white to-neutral-100 flex items-center justify-center overflow-hidden">
                          {ch.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ch.logo_url}
                              alt=""
                              className="h-16 w-16 object-contain transition group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <span className="h-16 w-16 rounded-2xl bg-primary-500 text-white font-black text-xl flex items-center justify-center shadow">
                              {ch.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                            {ch.is_live && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-secondary-500 text-white text-[10px] font-bold shadow">
                                <span className="h-1 w-1 rounded-full bg-white animate-pulse" />
                                DIRECT
                              </span>
                            )}
                            {ch.is_official && (
                              <span className="px-1.5 py-0.5 rounded bg-primary-500 text-white text-[10px] font-bold shadow">
                                OFFICIEL
                              </span>
                            )}
                          </div>
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-neutral-900/80 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition">
                            ▶ Regarder
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(ch)}
                        aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                        aria-pressed={isFav}
                        className={`absolute top-2 right-2 h-8 w-8 rounded-full border flex items-center justify-center text-base leading-none shadow-sm transition ${
                          isFav
                            ? 'bg-amber-50 border-amber-300 text-amber-500'
                            : 'bg-white/90 border-neutral-200 text-neutral-400 hover:text-amber-500 hover:border-amber-300'
                        }`}
                      >
                        {isFav ? '★' : '☆'}
                      </button>
                    </div>
                    <div className="p-3.5">
                      <h3 className="font-bold text-neutral-900 leading-tight truncate">{ch.name}</h3>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {flag ? `${flag} ` : ''}
                        {countryName ?? 'Pays non précisé'}
                        {ch.quality ? ` · ${ch.quality}` : ''}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2 min-h-[22px]">
                        {ch.categories.slice(0, 2).map((c) => (
                          <span key={c} className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px] font-medium">
                            {categoryMap.get(c) ?? c}
                          </span>
                        ))}
                        {ch.categories.length > 2 && (
                          <span className="px-1.5 py-0.5 rounded bg-neutral-50 text-neutral-400 text-[10px] font-medium">
                            +{ch.categories.length - 2}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => playChannel(ch)}
                        disabled={playLoading === ch.id}
                        className="mt-3 w-full px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 disabled:opacity-60 text-white text-xs font-semibold transition"
                      >
                        {playLoading === ch.id ? 'Chargement…' : isPlaying ? 'À l’écran' : 'Regarder'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>

            {mode === 'all' && totalPages > 1 && (
              <nav className="flex flex-wrap items-center justify-center gap-2 pt-2" aria-label="Pagination du catalogue">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
                >
                  ← Précédent
                </button>
                {Array.from({ length: totalPages })
                  .map((_, i) => i + 1)
                  .filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1)
                  .map((n, idx, arr) => (
                    <span key={n} className="inline-flex items-center gap-2">
                      {idx > 0 && arr[idx - 1] !== n - 1 && <span className="text-neutral-400 text-xs">…</span>}
                      <button
                        type="button"
                        onClick={() => setPage(n)}
                        disabled={loading}
                        aria-current={n === page ? 'page' : undefined}
                        className={`min-w-[34px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          n === page
                            ? 'bg-primary-500 border-primary-500 text-white'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        {n}
                      </button>
                    </span>
                  ))}
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
                >
                  Suivant →
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {/* Lien vers le guide */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-neutral-900">Programme TV</h2>
          <p className="text-sm text-neutral-500">
            Consultez la grille des émissions par chaîne et par jour, en heure d’Haïti (UTC-5).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tv/programme"
            className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold transition"
          >
            Ouvrir le guide TV
          </Link>
          <Link
            href="/tv/direct"
            className="px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition"
          >
            Directs officiels
          </Link>
        </div>
      </section>
    </div>
  )
}
