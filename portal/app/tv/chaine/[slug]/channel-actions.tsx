'use client'

import { useEffect, useState } from 'react'

const FAV_KEY = 'hp_tv_favorites_v1'

export type FavoriteMeta = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  country_code: string | null
  language_codes: string[]
  categories: string[]
}

function readFavs(): FavoriteMeta[] {
  try {
    const raw = window.localStorage.getItem(FAV_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as FavoriteMeta[]) : []
  } catch {
    return []
  }
}

/** Bouton « Ajouter aux favoris » de la fiche chaîne (stockage local + miroir serveur si connecté). */
export function ChannelFavoriteButton({ channel }: { channel: FavoriteMeta }) {
  const [favs, setFavs] = useState<FavoriteMeta[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setFavs(readFavs())
    setReady(true)
  }, [])

  const isFav = favs.some((f) => f.id === channel.id)

  function toggle() {
    const exists = favs.some((f) => f.id === channel.id)
    const next = exists ? favs.filter((f) => f.id !== channel.id) : [channel, ...favs]
    setFavs(next)
    try {
      window.localStorage.setItem(FAV_KEY, JSON.stringify(next.slice(0, 60)))
    } catch {
      /* stockage indisponible */
    }
    // Miroir serveur silencieux (échoue sans conséquence si non connecté)
    if (exists) {
      fetch(`/api/tv/favorites?streamId=${encodeURIComponent(channel.id)}`, { method: 'DELETE' }).catch(() => {})
    } else {
      fetch('/api/tv/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stream_id: channel.id }),
      }).catch(() => {})
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!ready}
      aria-pressed={isFav}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition ${
        isFav
          ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
          : 'bg-white border-neutral-300 text-neutral-800 hover:bg-neutral-50'
      }`}
    >
      <span className="text-base leading-none">{isFav ? '★' : '☆'}</span>
      {isFav ? 'Dans mes favoris' : 'Ajouter aux favoris'}
    </button>
  )
}
