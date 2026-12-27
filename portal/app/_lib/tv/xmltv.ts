/**
 * Analyseur XMLTV (guides TV électroniques) sans dépendance externe.
 * Adapté à l'environnement Cloudflare Workers (pas de DOMParser).
 */

export type XmltvChannel = { id: string; names: string[] }

export type XmltvProgramme = {
  channelId: string
  start: string // ISO 8601 UTC
  stop: string | null // ISO 8601 UTC
  title: string
  description: string | null
  category: string | null
}

export type ParseXmltvResult = {
  valid: boolean
  error: string | null
  channels: XmltvChannel[]
  programmes: XmltvProgramme[]
  truncated: boolean
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function cleanText(input: string, max: number): string {
  return decodeXmlEntities(input)
    .replace(/<[^>]+>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function getAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')
  const m = re.exec(attrs)
  if (!m) return null
  return decodeXmlEntities(m[1] ?? m[2] ?? '').trim()
}

function tagContent(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i')
  const m = re.exec(block)
  return m ? cleanText(m[1], tag === 'desc' ? 1000 : 200) : null
}

/**
 * Convertit une date XMLTV `YYYYMMDDHHMMSS +HHMM` en ISO UTC.
 * Si le décalage est absent, `defaultOffsetMinutes` est utilisé.
 */
export function parseXmltvTime(value: string, defaultOffsetMinutes = 0): string | null {
  if (typeof value !== 'string') return null
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})?(\d{2})?\s*(?:([+-])(\d{2}):?(\d{2})?)?/.exec(value.trim())
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const hour = Number(m[4])
  const minute = Number(m[5] ?? '0')
  const second = Number(m[6] ?? '0')
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null
  let offset = defaultOffsetMinutes
  if (m[7]) {
    const sign = m[7] === '-' ? -1 : 1
    offset = sign * (Number(m[8]) * 60 + Number(m[9] ?? '0'))
  }
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second) - offset * 60_000
  if (!Number.isFinite(utcMs)) return null
  return new Date(utcMs).toISOString()
}

/** Décalage (minutes) d'un fuseau IANA par rapport à UTC à une date donnée. */
export function timezoneOffsetMinutes(timeZone: string, at: Date = new Date()): number {
  if (timeZone === 'America/Port-au-Prince') return -300 // UTC-5 toute l'année (pas d'heure d'été)
  if (timeZone === 'UTC' || timeZone === 'Etc/UTC') return 0
  try {
    const dtf = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    const part = dtf.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? ''
    const m = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/.exec(part)
    if (m) {
      const sign = m[1] === '-' ? -1 : 1
      return sign * (Number(m[2]) * 60 + Number(m[3] ?? '0'))
    }
    if (/^GMT$/.test(part)) return 0
  } catch {
    /* fuseau inconnu : UTC par défaut */
  }
  return 0
}

/** Analyse un document XMLTV. Limite le nombre de programmes pour protéger la mémoire. */
export function parseXmltv(xml: string, opts: { maxProgrammes?: number; defaultOffsetMinutes?: number } = {}): ParseXmltvResult {
  const maxProgrammes = Math.min(Math.max(opts.maxProgrammes ?? 20000, 1), 50000)
  const defaultOffset = opts.defaultOffsetMinutes ?? 0
  const empty: ParseXmltvResult = { valid: false, error: null, channels: [], programmes: [], truncated: false }
  if (typeof xml !== 'string' || !xml.trim()) return { ...empty, error: 'Document XMLTV vide.' }
  if (!/<tv(?:\s|>)/i.test(xml)) return { ...empty, error: 'Document XMLTV invalide : balise <tv> absente.' }

  const channels: XmltvChannel[] = []
  const channelRe = /<channel\b([^>]*)>([\s\S]*?)<\/channel>/gi
  let cm: RegExpExecArray | null
  while ((cm = channelRe.exec(xml)) !== null) {
    const id = getAttr(cm[1], 'id')
    if (!id) continue
    const names: string[] = []
    const nameRe = /<display-name(?:\s[^>]*)?>([\s\S]*?)<\/display-name>/gi
    let nm: RegExpExecArray | null
    while ((nm = nameRe.exec(cm[2])) !== null) {
      const label = cleanText(nm[1], 120)
      if (label && !names.includes(label)) names.push(label)
    }
    channels.push({ id: id.slice(0, 200), names })
    if (channels.length >= 5000) break
  }

  const programmes: XmltvProgramme[] = []
  let truncated = false
  const progRe = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi
  let pm: RegExpExecArray | null
  while ((pm = progRe.exec(xml)) !== null) {
    if (programmes.length >= maxProgrammes) {
      truncated = true
      break
    }
    const attrs = pm[1]
    const channelId = getAttr(attrs, 'channel')
    const startRaw = getAttr(attrs, 'start')
    if (!channelId || !startRaw) continue
    let start = parseXmltvTime(startRaw, defaultOffset)
    if (!start) continue
    const stopRaw = getAttr(attrs, 'stop')
    let stop = stopRaw ? parseXmltvTime(stopRaw, defaultOffset) : null
    if (stop && new Date(stop).getTime() <= new Date(start).getTime()) stop = null
    if (!stop) {
      // Durée inconnue : 30 minutes par défaut pour permettre l'affichage
      stop = new Date(new Date(start).getTime() + 30 * 60_000).toISOString()
    }
    const title = tagContent(pm[2], 'title')
    if (!title) continue
    const description = tagContent(pm[2], 'desc')
    const category = tagContent(pm[2], 'category')
    programmes.push({
      channelId: channelId.slice(0, 200),
      start,
      stop,
      title,
      description,
      category,
    })
  }

  return { valid: true, error: null, channels, programmes, truncated }
}
