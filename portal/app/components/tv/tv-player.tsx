'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { HlsPlayer, type HlsPlayerStatus } from '@/app/components/hls-player'

export type TvPlayerChannel = {
  id?: string
  name: string
  slug?: string
  logo_url?: string | null
  hls_url: string
  quality?: string | null
  is_live?: boolean
  is_official?: boolean
}

/**
 * Lecteur Web TV enrichi : flux HLS (hls.js ou natif), badges DIRECT / qualité,
 * états de chargement, reconnexion et erreur avec bouton « Réessayer ».
 */
export function TvPlayer({
  channel,
  poster,
  autoPlay = false,
  showFooter = true,
}: {
  channel: TvPlayerChannel
  poster?: string | null
  autoPlay?: boolean
  showFooter?: boolean
}) {
  const [status, setStatus] = useState<HlsPlayerStatus>('loading')
  const [attempt, setAttempt] = useState(0)

  const onStatus = useCallback((s: HlsPlayerStatus) => setStatus(s), [])

  const live = Boolean(channel.is_live)
  const retry = () => {
    setStatus('loading')
    setAttempt((a) => a + 1)
  }

  return (
    <div className="rounded-2xl overflow-hidden bg-black border border-white/10 shadow-xl">
      <div className="relative aspect-video bg-black">
        <HlsPlayer
          key={`${channel.hls_url}-${attempt}`}
          src={channel.hls_url}
          poster={poster ?? undefined}
          className="w-full h-full object-contain bg-black"
          autoPlay={autoPlay}
          onStatus={onStatus}
        />

        {/* Badges haut */}
        <div className="pointer-events-none absolute top-0 inset-x-0 p-3 sm:p-4 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 via-black/20 to-transparent">
          <div className="flex flex-wrap items-center gap-1.5">
            {live ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-secondary-500 text-white text-[11px] font-bold tracking-wide shadow">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                EN DIRECT
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white/15 backdrop-blur text-white text-[11px] font-semibold">
                Lecture
              </span>
            )}
            {channel.is_official && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-primary-500/90 text-white text-[11px] font-bold">
                OFFICIEL HP
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {channel.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={channel.logo_url}
                alt=""
                className="h-8 w-8 sm:h-9 sm:w-9 object-contain rounded-lg bg-white/90 p-1 shadow"
              />
            )}
            {channel.quality && (
              <span className="px-2 py-1 rounded-md bg-white/15 backdrop-blur text-white text-[11px] font-bold">
                {channel.quality}
              </span>
            )}
          </div>
        </div>

        {/* État chargement / reconnexion */}
        {(status === 'loading' || status === 'reconnecting') && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 text-center px-4">
            <span className="h-9 w-9 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            <p className="text-white text-sm font-semibold">
              {status === 'reconnecting' ? 'Reconnexion au flux en cours…' : 'Connexion au flux…'}
            </p>
            <p className="text-white/60 text-xs max-w-sm">
              {channel.name}
              {status === 'reconnecting' ? ' — quelques secondes peuvent être nécessaires.' : ''}
            </p>
          </div>
        )}

        {/* Erreur définitive */}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950/90 text-center px-6">
            <div className="h-12 w-12 rounded-full bg-secondary-500/20 text-secondary-400 flex items-center justify-center text-xl font-bold">
              !
            </div>
            <p className="text-white text-sm font-semibold">Flux momentanément indisponible</p>
            <p className="text-white/60 text-xs max-w-sm">
              Impossible de lire « {channel.name} » pour le moment. Vérifiez votre connexion ou réessayez dans un instant.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={retry}
                className="px-4 py-2 rounded-lg bg-white text-neutral-900 text-xs font-bold hover:bg-neutral-200"
              >
                Réessayer
              </button>
              {channel.slug && (
                <Link
                  href={`/tv/chaine/${channel.slug}`}
                  className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
                >
                  Fiche de la chaîne
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {showFooter && (
        <div className="bg-neutral-950 text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {channel.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={channel.logo_url} alt="" className="h-9 w-9 rounded-lg bg-white/90 object-contain p-1 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-bold leading-tight truncate">{channel.name}</p>
              <p className="text-[11px] text-white/60">
                {live ? 'Diffusion en direct' : 'Flux HLS'}
                {channel.quality ? ` · ${channel.quality}` : ''}
              </p>
            </div>
          </div>
          {channel.slug && (
            <Link
              href={`/tv/chaine/${channel.slug}`}
              className="text-xs font-semibold text-white/80 hover:text-white underline underline-offset-2 whitespace-nowrap"
            >
              Voir la chaîne →
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
