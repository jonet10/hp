'use client'

import { useState } from 'react'

/**
 * Composant d'envoi de média vers Cloudflare R2.
 * Demande une URL signée à /api/storage/upload-url, puis envoie le fichier
 * directement à R2 (aucun passage par le serveur Next.js).
 */
export function R2Upload({
  folder = 'articles',
  accept = 'image/*',
  label = 'Choisir un fichier',
  currentUrl,
  onUploaded,
}: {
  folder?: 'articles' | 'videos' | 'podcasts' | 'tv' | 'general'
  accept?: string
  label?: string
  currentUrl?: string
  onUploaded: (publicUrl: string, key: string) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(currentUrl || '')

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    setProgress(0)

    try {
      const res = await fetch('/api/storage/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          size: file.size,
          folder,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la demande d’envoi')

      // PUT direct navigateur -> Cloudflare R2 avec progression
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', data.uploadUrl)
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) setProgress(Math.round((ev.loaded / ev.total) * 100))
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve()
          else reject(new Error(`Échec de l’envoi vers R2 (HTTP ${xhr.status})`))
        }
        xhr.onerror = () =>
          reject(
            new Error(
              'Échec de l’envoi vers R2. Vérifiez la configuration CORS du bucket (PUT autorisé pour ce domaine).'
            )
          )
        xhr.send(file)
      })

      setPreview(data.publicUrl)
      onUploaded(data.publicUrl, data.key)
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’envoi')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer">
        <span>{uploading ? `Envoi… ${progress}%` : label}</span>
        <input
          type="file"
          accept={accept}
          onChange={handleFile}
          disabled={uploading}
          className="hidden"
        />
      </label>
      <p className="text-[11px] text-neutral-400">
        Stockage : Cloudflare R2 (images, vidéos, audio, PDF — 2 Go max par fichier).
      </p>
      {preview && (
        <div className="mt-2">
          {preview.match(/\.(png|jpe?g|webp|gif|avif)(\?|$)/i) || preview.startsWith('blob:') ? (
            <img src={preview} alt="Aperçu" className="h-24 w-auto rounded-lg border border-neutral-200 object-cover" />
          ) : (
            <p className="text-xs text-emerald-700 break-all">{preview}</p>
          )}
        </div>
      )}
      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md p-2">{error}</p>
      )}
    </div>
  )
}
