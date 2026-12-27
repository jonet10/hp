/**
 * Validation et assainissement pour le module Web TV.
 * Fonctions pures (aucune dépendance Next/Supabase) — testables isolément.
 */

export type StreamType = 'hls' | 'dash' | 'other'
export type StreamStatus = 'pending' | 'online' | 'offline' | 'invalid' | 'maintenance' | 'disabled'
export type RightsStatus = 'confirmed' | 'public_domain' | 'pending' | 'not_authorized' | 'internal_only'

export const STREAM_STATUSES: StreamStatus[] = ['pending', 'online', 'offline', 'invalid', 'maintenance', 'disabled']
export const RIGHTS_STATUSES: RightsStatus[] = ['confirmed', 'public_domain', 'pending', 'not_authorized', 'internal_only']
export const STREAM_TYPES: StreamType[] = ['hls', 'dash', 'other']

export const STATUS_LABELS: Record<StreamStatus, string> = {
  pending: 'En attente de validation',
  online: 'En ligne',
  offline: 'Hors ligne',
  invalid: 'Flux invalide',
  maintenance: 'En maintenance',
  disabled: 'Désactivé',
}

export const RIGHTS_LABELS: Record<RightsStatus, string> = {
  confirmed: 'Autorisation confirmée',
  public_domain: 'Domaine public vérifié',
  pending: 'Autorisation en attente',
  not_authorized: 'Non autorisé',
  internal_only: 'Usage interne uniquement',
}

export const STREAM_TYPE_LABELS: Record<StreamType, string> = {
  hls: 'HLS (.m3u8)',
  dash: 'MPEG-DASH (.mpd)',
  other: 'Autre',
}

/** Seuls ces statuts de droits permettent une publication publique. */
export function hasValidatedRights(status: unknown): boolean {
  return status === 'confirmed' || status === 'public_domain'
}

export function isRightsStatus(value: unknown): value is RightsStatus {
  return typeof value === 'string' && (RIGHTS_STATUSES as string[]).includes(value)
}

export function isStreamStatus(value: unknown): value is StreamStatus {
  return typeof value === 'string' && (STREAM_STATUSES as string[]).includes(value)
}

export function isStreamType(value: unknown): value is StreamType {
  return typeof value === 'string' && (STREAM_TYPES as string[]).includes(value)
}

/** Slug URL-safe : minuscules, sans accents, tirets. */
export function slugify(text: string, fallback = 'chaine'): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
  return slug || fallback
}

/** Texte nettoyé (contrôle caractères, longueur bornée). Retourne null si vide. */
export function sanitizeText(value: unknown, maxLength: number): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string' && typeof value !== 'number') return null
  // eslint-disable-next-line no-control-regex
  const cleaned = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
  if (!cleaned) return null
  return cleaned.slice(0, maxLength)
}

/** Recherche : ne conserve que lettres/chiffres/espaces (évite l'injection de filtres PostgREST). */
export function normalizeSearch(q: unknown): string {
  if (typeof q !== 'string') return ''
  return q
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}

// ---------------------------------------------------------------------------
// Validation d'URL et protection SSRF (partie pure)
// ---------------------------------------------------------------------------

export type UrlValidation = { ok: true; url: URL } | { ok: false; error: string }

const MAX_URL_LENGTH = 2048

/** Ports de services sensibles toujours refusés. */
const SENSITIVE_PORTS = new Set([
  21, 22, 23, 25, 53, 110, 111, 135, 137, 138, 139, 143, 161, 389, 445, 465, 514, 587, 636, 873, 993, 995,
  1080, 1433, 1521, 1883, 2049, 2181, 2375, 2376, 3306, 3389, 4369, 5432, 5672, 5900, 5984, 6379, 6443, 7001,
  8009, 8086, 8161, 8500, 8888, 9000, 9042, 9090, 9092, 9200, 9300, 9418, 11211, 15672, 27017,
  // 8888 est aussi utilisé par certains flux IPTV : interdit par prudence (service interne courant)
])

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'instance-data',
  'instance-data.ec2.internal',
  'metadata.azure.internal',
  'metadata.tencentyun.com',
])

/** Domaines qui résolvent vers une IP arbitraire (contournement SSRF classique). */
const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
  '.home.arpa',
  '.lan',
  '.intranet',
  '.corp',
  '.home',
  '.arpa',
  '.onion',
  '.nip.io',
  '.sslip.io',
  '.xip.io',
  '.localtest.me',
  '.lvh.me',
  '.vcap.me',
  '.lacolhost.com',
  '.127.0.0.1.nip.io',
]

function parseIpv4(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return null
  const parts = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]
  if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  return parts
}

function isForbiddenIpv4(parts: number[]): boolean {
  const [a, b, c] = parts
  if (a === 0) return true // 0.0.0.0/8
  if (a === 10) return true // 10/8
  if (a === 127) return true // loopback
  if (a >= 224) return true // multicast + réservé + broadcast
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT 100.64/10
  if (a === 169 && b === 254) return true // link-local / métadonnées cloud
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16/12
  if (a === 192 && b === 168) return true // 192.168/16
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true // 192.0.0/24, TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true // 6to4 relay anycast
  if (a === 198 && (b === 18 || b === 19)) return true // benchmark
  if (a === 198 && b === 51 && c === 100) return true // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true // TEST-NET-3
  return false
}

function parseIpv6(input: string): number[] | null {
  let host = input.toLowerCase()
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1)
  const pct = host.indexOf('%')
  if (pct >= 0) host = host.slice(0, pct)
  if (!host.includes(':')) return null

  const lastColon = host.lastIndexOf(':')
  const tail = host.slice(lastColon + 1)
  const v4 = parseIpv4(tail)
  if (v4) {
    const hi = ((v4[0] << 8) | v4[1]).toString(16)
    const lo = ((v4[2] << 8) | v4[3]).toString(16)
    host = host.slice(0, lastColon + 1) + hi + ':' + lo
  }

  const halves = host.split('::')
  if (halves.length > 2) return null
  const left = halves[0] === '' ? [] : halves[0].split(':')
  const right = halves.length === 2 ? (halves[1] === '' ? [] : halves[1].split(':')) : []
  let groups: string[]
  if (halves.length === 2) {
    const missing = 8 - left.length - right.length
    if (missing < 1) return null
    groups = [...left, ...Array.from({ length: missing }, () => '0'), ...right]
  } else {
    groups = left
  }
  if (groups.length !== 8) return null
  const nums: number[] = []
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null
    nums.push(parseInt(g, 16))
  }
  return nums
}

function isForbiddenIpv6(g: number[]): boolean {
  const [a, b] = g
  // ::, ::1, ::ffff:x.x.x.x (IPv4 mappé/compatible) et ::/96
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0) return true
  if (a === 0x64 && b === 0xff9b) return true // NAT64
  if (a === 0x100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true // discard-only
  if (a === 0x2001 && (b === 0x0db8 || b === 0x0000 || b === 0x0002)) return true // doc, teredo, benchmarking
  if (a === 0x2002) return true // 6to4
  if ((a & 0xfe00) === 0xfc00) return true // ULA fc00::/7
  if ((a & 0xffc0) === 0xfe80) return true // link-local
  if ((a & 0xffc0) === 0xfec0) return true // site-local (obsolète)
  if ((a & 0xff00) === 0xff00) return true // multicast
  return false
}

/** Vérifie qu'un nom d'hôte n'est ni local, ni privé, ni réservé. */
export function isForbiddenHost(hostname: string): boolean {
  let host = hostname.trim().toLowerCase()
  if (!host) return true
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1)
  if (host.endsWith('.')) host = host.slice(0, -1)

  const v4 = parseIpv4(host)
  if (v4) return isForbiddenIpv4(v4)
  if (host.includes(':')) {
    const v6 = parseIpv6(host)
    return v6 ? isForbiddenIpv6(v6) : true
  }

  if (BLOCKED_HOSTNAMES.has(host)) return true
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true
  // Nom d'hôte à label unique (intranet) refusé — un domaine public contient au moins un point.
  if (!host.includes('.')) return true
  // Caractères autorisés uniquement (IDN en punycode accepté)
  if (!/^[a-z0-9.-]+$/.test(host)) return true
  if (host.startsWith('-') || host.endsWith('-') || host.includes('..')) return true
  return false
}

function portAllowed(url: URL): boolean {
  if (!url.port) return true
  const port = Number(url.port)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false
  if (SENSITIVE_PORTS.has(port)) return false
  if (port < 1024 && port !== 80 && port !== 443) return false
  return true
}

/**
 * Valide une URL distante (http/https uniquement, sans identifiants, hôte public).
 * Protection SSRF de base : IP privées/locales/réservées, ports sensibles, noms internes.
 */
export function validateRemoteUrl(raw: unknown, opts: { allowHttp?: boolean } = {}): UrlValidation {
  if (typeof raw !== 'string') return { ok: false, error: 'URL manquante.' }
  const value = raw.trim()
  if (!value) return { ok: false, error: 'URL manquante.' }
  if (value.length > MAX_URL_LENGTH) return { ok: false, error: 'URL trop longue (2048 caractères max).' }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F\s]/.test(value)) return { ok: false, error: 'URL invalide (espaces ou caractères de contrôle).' }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return { ok: false, error: 'URL invalide.' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, error: 'Seuls les protocoles http et https sont autorisés.' }
  }
  if (url.protocol === 'http:' && opts.allowHttp === false) {
    return { ok: false, error: 'HTTPS obligatoire.' }
  }
  if (url.username || url.password) {
    return { ok: false, error: 'Les identifiants dans l’URL ne sont pas autorisés.' }
  }
  if (isForbiddenHost(url.hostname)) {
    return { ok: false, error: 'Adresse refusée : hôte privé, local ou réservé (protection SSRF).' }
  }
  if (!portAllowed(url)) {
    return { ok: false, error: 'Port refusé (service sensible ou non autorisé).' }
  }
  // URL normalisée, sans fragment
  url.hash = ''
  return { ok: true, url }
}

/**
 * Valide l'URL d'un flux selon son type.
 * - hls : chemin terminé par .m3u8 (ou .m3u)
 * - dash : chemin terminé par .mpd (lecture non prise en charge par le lecteur actuel)
 */
export function validateStreamUrl(raw: unknown, streamType: StreamType = 'hls'): UrlValidation {
  const base = validateRemoteUrl(raw)
  if (!base.ok) return base
  const path = base.url.pathname.toLowerCase()
  if (streamType === 'hls') {
    if (!path.endsWith('.m3u8') && !path.endsWith('.m3u')) {
      return { ok: false, error: 'Un flux HLS doit pointer vers un manifeste .m3u8.' }
    }
  } else if (streamType === 'dash') {
    if (!path.endsWith('.mpd')) return { ok: false, error: 'Un flux MPEG-DASH doit pointer vers un fichier .mpd.' }
  }
  return base
}

/** Vérifie qu'une URL d'image (logo, couverture) est sûre. */
export function validateImageUrl(raw: unknown): UrlValidation {
  const base = validateRemoteUrl(raw)
  if (!base.ok) return base
  const path = base.url.pathname.toLowerCase()
  if (/\.(svg|html?|js|mjs|php|exe)$/.test(path)) {
    return { ok: false, error: 'Format d’image refusé (SVG/HTML/script interdits).' }
  }
  return base
}

/** Extrait un code pays ISO alpha-2 valide, sinon null. */
export function normalizeCountryCode(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const code = value.trim().toUpperCase()
  return /^[A-Z]{2}$/.test(code) ? code : null
}

/** Extrait une liste de codes langues (alpha-2/3) bornée. */
export function normalizeLanguageCodes(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const code = item.trim().toLowerCase()
    if (/^[a-z]{2,3}$/.test(code) && !out.includes(code)) out.push(code)
    if (out.length >= 12) break
  }
  return out
}

/** Extrait une liste de catégories (slugs) bornée. */
export function normalizeCategorySlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const slug = item.trim().toLowerCase()
    if (/^[a-z0-9_-]{2,40}$/.test(slug) && !out.includes(slug)) out.push(slug)
    if (out.length >= 12) break
  }
  return out
}
