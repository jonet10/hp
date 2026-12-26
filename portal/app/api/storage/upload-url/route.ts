import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'
import { createPresignedUpload, isR2Configured } from '@/app/_lib/storage/r2'

/**
 * POST /api/storage/upload-url
 * ---------------------------------
 * Renvoie une URL d'envoi signée (PUT) vers Cloudflare R2 après vérification
 * de l'utilisateur (session Supabase + rôle éditorial). Le fichier ne transite
 * jamais par le serveur Next.js : le navigateur l'envoie directement à R2.
 *
 * Corps : { fileName: string, contentType: string, size: number, folder?: string }
 */
const ALLOWED_FOLDERS = ['articles', 'videos', 'podcasts', 'tv', 'general'] as const

const ALLOWED_TYPES: RegExp[] = [
  /^image\/(jpeg|png|webp|gif|avif)$/,
  /^video\/(mp4|webm|quicktime)$/,
  /^audio\/(mpeg|mp3|mp4|wav|ogg|webm)$/,
  /^application\/pdf$/,
]

const MAX_SIZE_BYTES = 2 * 1024 * 1024 * 1024 // 2 Go (vidéos incluses)

function sanitizeFileName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(-90) || 'fichier'
}

export async function POST(request: Request) {
  if (!isR2Configured()) {
    return NextResponse.json(
      {
        error:
          'Stockage Cloudflare R2 non configuré. Ajoutez R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME et R2_PUBLIC_URL.',
      },
      { status: 503 }
    )
  }

  const supabase = createAdminServerClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase non configuré.' }, { status: 500 })
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentification requise.' }, { status: 401 })
  }

  const allowed = await hasAnyRole([
    'SUPER_ADMIN',
    'ADMIN',
    'REDACTEUR_EN_CHEF',
    'EDITEUR',
    'JOURNALISTE',
  ])
  if (!allowed) {
    return NextResponse.json(
      { error: 'Accès refusé : rôle éditorial requis pour envoyer un média.' },
      { status: 403 }
    )
  }

  let body: {
    fileName?: string
    contentType?: string
    size?: number
    folder?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Corps de requête invalide.' }, { status: 400 })
  }

  const contentType = String(body.contentType || '').toLowerCase().trim()
  const fileName = String(body.fileName || '').trim()
  const size = Number(body.size || 0)
  const folder = ALLOWED_FOLDERS.includes(body.folder as any) ? body.folder! : 'general'

  if (!fileName || !contentType) {
    return NextResponse.json({ error: 'fileName et contentType sont requis.' }, { status: 400 })
  }
  if (!ALLOWED_TYPES.some((re) => re.test(contentType))) {
    return NextResponse.json(
      { error: 'Type de fichier non autorisé (images, vidéos, audio ou PDF uniquement).' },
      { status: 415 }
    )
  }
  if (!Number.isFinite(size) || size <= 0 || size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: 'Taille de fichier invalide (2 Go maximum).' }, { status: 400 })
  }

  const now = new Date()
  const key = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}-${sanitizeFileName(fileName)}`

  try {
    const { uploadUrl, publicUrl } = await createPresignedUpload({ key, contentType })
    return NextResponse.json({ uploadUrl, publicUrl, key })
  } catch (err: any) {
    console.error('[api/storage/upload-url]', err)
    return NextResponse.json(
      { error: err?.message || 'Impossible de générer l’URL d’envoi.' },
      { status: 500 }
    )
  }
}
