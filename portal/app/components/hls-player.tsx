'use client'

import { useEffect, useRef } from 'react'
import Hls from 'hls.js'

/**
 * Lecteur HLS pour la Web TV.
 * - Safari / iOS / Android : lecture native du flux .m3u8 si supportée
 * - Chrome / Firefox / Edge : lecture via hls.js (MSE)
 * Le flux doit provenir d'une source autorisée (régie propre ou fournisseur sous contrat).
 */
export function HlsPlayer({
  src,
  poster,
  className,
}: {
  src: string
  poster?: string
  className?: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    let hls: Hls | null = null
    let recoveryAttempts = 0

    const nativeHls = video.canPlayType('application/vnd.apple.mpegurl')

    if (nativeHls) {
      video.src = src
    } else if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true })
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal || !hls) return
        // Tentative de reprise automatique (réseau / média) avant abandon
        if (recoveryAttempts < 2) {
          recoveryAttempts += 1
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad()
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError()
          return
        }
        hls.destroy()
        hls = null
      })
      hls.loadSource(src)
      hls.attachMedia(video)
    } else {
      video.src = src
    }

    return () => {
      if (hls) {
        hls.destroy()
        hls = null
      }
      // Libère le lecteur natif
      video.removeAttribute('src')
      video.load()
    }
  }, [src])

  return <video ref={videoRef} controls playsInline poster={poster} className={className} />
}
