'use client'

import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'

export type HlsPlayerStatus = 'loading' | 'playing' | 'reconnecting' | 'error'

/**
 * Lecteur HLS pour la Web TV.
 * - Safari / iOS / Android : lecture native du flux .m3u8 si supportée.
 * - Chrome / Firefox / Edge : lecture via hls.js (MSE).
 *
 * Fiabilité : reprise automatique sur erreur réseau/média (hls.js), puis
 * recréation complète du lecteur après un court délai (3 tentatives max).
 * Le flux doit provenir d'une source autorisée (régie propre, contrat ou
 * droits validés dans l'administration).
 */
export function HlsPlayer({
  src,
  poster,
  className,
  autoPlay = false,
  muted = false,
  onStatus,
}: {
  src: string
  poster?: string
  className?: string
  autoPlay?: boolean
  muted?: boolean
  onStatus?: (status: HlsPlayerStatus) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const statusCbRef = useRef(onStatus)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    statusCbRef.current = onStatus
  }, [onStatus])

  useEffect(() => {
    setAttempt(0)
  }, [src])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return

    let hls: Hls | null = null
    let destroyed = false
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let networkRecoveries = 0
    let mediaRecoveries = 0

    const report = (status: HlsPlayerStatus) => {
      if (!destroyed) statusCbRef.current?.(status)
    }

    const scheduleRetry = () => {
      if (destroyed) return
      if (attempt >= 3) {
        report('error')
        return
      }
      report('reconnecting')
      retryTimer = setTimeout(() => {
        if (!destroyed) setAttempt((a) => a + 1)
      }, 6000)
    }

    report('loading')

    const onPlaying = () => report('playing')
    const onErrorNative = () => {
      if (!destroyed) scheduleRetry()
    }
    video.addEventListener('playing', onPlaying)
    video.addEventListener('error', onErrorNative)

    const tryPlay = () => {
      const p = video.play()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }

    const nativeHls = video.canPlayType('application/vnd.apple.mpegurl')

    if (nativeHls) {
      if (autoPlay) video.autoplay = true
      video.src = src
      video.load()
      if (autoPlay) tryPlay()
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
        maxBufferLength: 30,
        manifestLoadingTimeOut: 12000,
        manifestLoadingMaxRetry: 2,
        levelLoadingTimeOut: 12000,
        fragLoadingTimeOut: 20000,
      })
      const instance = hls
      instance.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) tryPlay()
      })
      instance.on(Hls.Events.ERROR, (_event, data) => {
        if (destroyed || !hls) return
        if (!data.fatal) return
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRecoveries < 2) {
          networkRecoveries += 1
          report('reconnecting')
          instance.startLoad()
          return
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
          mediaRecoveries += 1
          report('reconnecting')
          instance.recoverMediaError()
          return
        }
        // Échec fatal persistant : on détruit puis on retente après délai
        try {
          instance.destroy()
        } catch {
          /* ignore */
        }
        hls = null
        scheduleRetry()
      })
      instance.loadSource(src)
      instance.attachMedia(video)
    } else {
      video.src = src
      if (autoPlay) tryPlay()
    }

    return () => {
      destroyed = true
      if (retryTimer) clearTimeout(retryTimer)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('error', onErrorNative)
      if (hls) {
        try {
          hls.destroy()
        } catch {
          /* ignore */
        }
        hls = null
      }
      video.removeAttribute('src')
      try {
        video.load()
      } catch {
        /* ignore */
      }
    }
  }, [src, attempt, autoPlay])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.muted = muted
  }, [muted])

  return (
    <video
      key={`${src}-${attempt}`}
      ref={videoRef}
      controls
      playsInline
      poster={poster}
      className={className}
    />
  )
}
