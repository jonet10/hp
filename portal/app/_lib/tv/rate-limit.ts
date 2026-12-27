/**
 * Limitation de débit simple, en mémoire de l'instance Worker.
 *
 * Chaque isolate Cloudflare possède son propre compteur (protection par
 * instance, pas distribuée). Les opérations sensibles (import, monitoring,
 * validation des droits) combinent cette limite avec l'authentification
 * administrateur et la journalisation d'audit.
 */

type Bucket = { count: number; resetAt: number }

const globalStore = globalThis as unknown as { __hpTvRateBuckets?: Map<string, Bucket> }

function store(): Map<string, Bucket> {
  if (!globalStore.__hpTvRateBuckets) globalStore.__hpTvRateBuckets = new Map()
  return globalStore.__hpTvRateBuckets
}

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const buckets = store()
  const now = Date.now()
  // Nettoyage opportuniste
  if (buckets.size > 500) {
    buckets.forEach((b, k) => {
      if (b.resetAt <= now) buckets.delete(k)
    })
  }
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }
  if (existing.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) }
  }
  existing.count += 1
  return { ok: true, retryAfterSec: 0 }
}

export function clientIp(req: Request): string {
  const h = req.headers
  return (
    h.get('cf-connecting-ip') ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    'local'
  )
}
