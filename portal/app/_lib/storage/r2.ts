import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

/**
 * Stockage des médias (images, vidéos, podcasts, documents) sur Cloudflare R2.
 *
 * Variables d'environnement requises (côté serveur uniquement, JAMAIS préfixées NEXT_PUBLIC_) :
 *   R2_ACCOUNT_ID        — identifiant du compte Cloudflare
 *   R2_ACCESS_KEY_ID     — clé d'accès API R2 (jeton S3)
 *   R2_SECRET_ACCESS_KEY — secret de la clé d'accès R2
 *   R2_BUCKET_NAME       — nom du bucket (ex. haiti-premiere-media)
 *   R2_PUBLIC_URL        — URL publique du bucket (domaine personnalisé ou https://pub-xxxx.r2.dev)
 */
export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME &&
      process.env.R2_PUBLIC_URL
  )
}

function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new Error('Stockage Cloudflare R2 non configuré (variables R2_* manquantes).')
  }

  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  })
}

/** Construit l'URL publique d'un objet R2 à partir de sa clé. */
export function buildPublicUrl(key: string): string {
  const base = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '')
  return `${base}/${key}`
}

/** Génère une URL d'envoi (PUT) signée, valable 10 minutes. */
export async function createPresignedUpload({
  key,
  contentType,
  expiresIn = 600,
}: {
  key: string
  contentType: string
  expiresIn?: number
}) {
  const client = getR2Client()
  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: key,
    ContentType: contentType,
  })
  const uploadUrl = await getSignedUrl(client, command, { expiresIn })
  return { uploadUrl, publicUrl: buildPublicUrl(key), key }
}

/** Supprime un objet R2 (utilisé en cas de remplacement/suppression de média). */
export async function deleteR2Object(key: string) {
  const client = getR2Client()
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
    })
  )
}
