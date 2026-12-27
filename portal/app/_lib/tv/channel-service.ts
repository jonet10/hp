import type { SupabaseClient } from '@supabase/supabase-js'
import {
  hasValidatedRights,
  isRightsStatus,
  isStreamStatus,
} from './validation'
import {
  normalizeCategorySlugs,
  normalizeCountryCode,
  normalizeLanguageCodes,
  sanitizeText,
  slugify,
  validateImageUrl,
  validateRemoteUrl,
  validateStreamUrl,
  type RightsStatus,
  type StreamStatus,
  type StreamType,
} from './validation'
import { getAdminChannel, pickRights, type AdminChannel } from './repositories'
import { logTvAudit } from './audit'

export type ServiceOk = { ok: true; channel: AdminChannel }
export type ServiceErr = { ok: false; status: number; error: string }

type Body = Record<string, unknown>

function asBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1 || value === '1') return true
  if (value === 'false' || value === 0 || value === '0') return false
  return undefined
}

function has(body: Body, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined
}

function emptyToNull(value: unknown): unknown {
  // Clé absente (undefined), nulle ou chaîne vide → null (champ non fourni / à vider)
  if (value === undefined || value === null) return null
  if (typeof value === 'string' && value.trim() === '') return null
  return value
}

type NormalizedRights = {
  rights_status: RightsStatus
  source_origin: string | null
  owner: string | null
  authorization_type: string | null
  proof_url: string | null
  notes: string | null
}

function parseRightsInput(body: Body, existing?: NormalizedRights | null): { ok: true; rights: NormalizedRights } | { ok: false; error: string } {
  const src: Body = body.rights && typeof body.rights === 'object' ? { ...body, ...(body.rights as Body) } : body
  const base: NormalizedRights = existing ?? {
    rights_status: 'pending',
    source_origin: null,
    owner: null,
    authorization_type: null,
    proof_url: null,
    notes: null,
  }
  let rights_status: RightsStatus = base.rights_status
  const rawStatus = src.rights_status
  if (rawStatus !== undefined && rawStatus !== null && rawStatus !== '') {
    if (!isRightsStatus(rawStatus)) return { ok: false, error: 'Statut des droits invalide.' }
    rights_status = rawStatus
  }
  const pickText = (key: keyof NormalizedRights, max: number): string | null => {
    if (!has(src, key)) return base[key] as string | null
    return sanitizeText(src[key], max)
  }
  const source_origin = pickText('source_origin', 500)
  const owner = pickText('owner', 200)
  const authorization_type = pickText('authorization_type', 120)
  const notes = pickText('notes', 2000)
  let proof_url: string | null = base.proof_url
  if (has(src, 'proof_url')) {
    const raw = emptyToNull(src.proof_url)
    if (raw === null) proof_url = null
    else {
      const v = validateRemoteUrl(raw)
      if (!v.ok) return { ok: false, error: `Justificatif (URL) : ${v.error}` }
      proof_url = v.url.toString()
    }
  }
  return { ok: true, rights: { rights_status, source_origin, owner, authorization_type, proof_url, notes } }
}

async function countryExists(supabase: SupabaseClient, code: string): Promise<boolean> {
  const { data, error } = await supabase.from('tv_countries').select('code').eq('code', code).maybeSingle()
  return !error && Boolean(data)
}

/** Crée une chaîne (statut par défaut : en attente, non publiée) + sa fiche droits. */
export async function createChannel(
  supabase: SupabaseClient,
  body: Body,
  userId: string | null,
  req?: Request
): Promise<ServiceOk | ServiceErr> {
  const name = sanitizeText(body.name, 120)
  if (!name || name.length < 2) return { ok: false, status: 400, error: 'Le nom de la chaîne est obligatoire (2 caractères minimum).' }

  const rawSlug = typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim().toLowerCase() : slugify(name)
  if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(rawSlug)) {
    return { ok: false, status: 400, error: 'Slug invalide (minuscules, chiffres et tirets uniquement, 2 à 80 caractères).' }
  }

  // Type de flux : seul HLS est pris en charge par le lecteur actuel
  if (has(body, 'stream_type') && body.stream_type && body.stream_type !== 'hls') {
    return { ok: false, status: 400, error: 'Seuls les flux HLS (.m3u8) sont pris en charge par le lecteur actuel.' }
  }
  const stream_type: StreamType = 'hls'

  let hls_url: string | null = null
  const rawHls = emptyToNull(body.hls_url)
  if (rawHls !== null) {
    const v = validateStreamUrl(rawHls, 'hls')
    if (!v.ok) return { ok: false, status: 400, error: `URL du flux : ${v.error}` }
    hls_url = v.url.toString()
  }

  let logo_url: string | null = null
  const rawLogo = emptyToNull(body.logo_url)
  if (rawLogo !== null) {
    const v = validateImageUrl(rawLogo)
    if (!v.ok) return { ok: false, status: 400, error: `Logo : ${v.error}` }
    logo_url = v.url.toString()
  }
  let cover_url: string | null = null
  const rawCover = emptyToNull(body.cover_url)
  if (rawCover !== null) {
    const v = validateImageUrl(rawCover)
    if (!v.ok) return { ok: false, status: 400, error: `Image de couverture : ${v.error}` }
    cover_url = v.url.toString()
  }

  const country_code = has(body, 'country_code') ? normalizeCountryCode(emptyToNull(body.country_code)) : null
  if (has(body, 'country_code') && emptyToNull(body.country_code) !== null && !country_code) {
    return { ok: false, status: 400, error: 'Code pays invalide (format ISO alpha-2, ex. HT).' }
  }
  if (country_code && !(await countryExists(supabase, country_code))) {
    return { ok: false, status: 400, error: `Pays inconnu dans le référentiel : ${country_code}.` }
  }

  const language_codes = has(body, 'language_codes') ? normalizeLanguageCodes(body.language_codes) : []
  const categories = has(body, 'categories') ? normalizeCategorySlugs(body.categories) : []

  const parsedRights = parseRightsInput(body, null)
  if (!parsedRights.ok) return { ok: false, status: 400, error: parsedRights.error }
  const rights = parsedRights.rights

  const is_official = asBool(body.is_official) ?? false
  const is_featured = asBool(body.is_featured) ?? false
  const editorial_locked = asBool(body.editorial_locked) ?? false
  let is_active = asBool(body.is_active) ?? false
  let is_live = asBool(body.is_live) ?? false
  let status: StreamStatus = 'pending'
  if (has(body, 'status') && body.status !== null && body.status !== '') {
    if (!isStreamStatus(body.status)) return { ok: false, status: 400, error: 'Statut de chaîne invalide.' }
    status = body.status
  } else if (is_active) {
    status = 'online'
  }
  if (status === 'online') is_active = true

  const publishable = is_official || hasValidatedRights(rights.rights_status)
  if (is_active || status === 'online') {
    if (!hls_url) return { ok: false, status: 400, error: 'Impossible de publier une chaîne sans URL de flux HLS.' }
    if (!publishable) {
      return {
        ok: false,
        status: 400,
        error: 'Publication refusée : les droits de diffusion doivent être confirmés (ou la chaîne marquée officielle Haïti Première).',
      }
    }
  }
  if (is_live) {
    if (!is_active || status !== 'online' || !hls_url) {
      return { ok: false, status: 400, error: 'Un direct nécessite une chaîne active, en ligne, avec un flux HLS.' }
    }
    if (!publishable) return { ok: false, status: 400, error: 'Direct refusé : droits de diffusion non validés.' }
  }
  if (status === 'offline' || status === 'invalid') {
    if (!hls_url) return { ok: false, status: 400, error: 'Ce statut nécessite une URL de flux HLS.' }
  }

  const providerRaw = typeof body.provider === 'string' && body.provider.trim() ? body.provider.trim().toLowerCase() : 'manual'
  if (!/^[a-z0-9_-]{2,40}$/.test(providerRaw)) return { ok: false, status: 400, error: 'Fournisseur invalide.' }

  const nowIso = new Date().toISOString()
  const row = {
    name,
    slug: rawSlug,
    hls_url,
    stream_source_url: hls_url,
    provider: providerRaw,
    stream_type,
    quality: sanitizeText(body.quality, 20),
    description: sanitizeText(body.description, 2000),
    logo_url,
    cover_url,
    country_code,
    language_codes,
    categories,
    status,
    is_active,
    is_live,
    is_official,
    is_featured,
    editorial_locked,
    epg_channel_id: sanitizeText(body.epg_channel_id, 200),
    updated_at: nowIso,
  }

  const { data, error } = await supabase.from('tv_streams').insert(row).select('id').single()
  if (error) {
    if (error.code === '23505') return { ok: false, status: 409, error: 'Ce slug est déjà utilisé par une autre chaîne.' }
    if (error.code === '23503') return { ok: false, status: 400, error: 'Référence invalide (pays ou fournisseur).' }
    return { ok: false, status: 500, error: `Création impossible : ${error.message}` }
  }
  const newId = String((data as { id: string }).id)

  const validated = hasValidatedRights(rights.rights_status)
  const { error: rightsError } = await supabase.from('tv_rights').upsert(
    {
      stream_id: newId,
      rights_status: rights.rights_status,
      source_origin: rights.source_origin,
      owner: rights.owner,
      authorization_type: rights.authorization_type,
      proof_url: rights.proof_url,
      notes: rights.notes,
      verified_at: validated ? nowIso : null,
      verified_by: validated ? userId : null,
      updated_at: nowIso,
    },
    { onConflict: 'stream_id' }
  )
  if (rightsError) console.error('[channel-service] tv_rights upsert:', rightsError.message)

  await logTvAudit(
    supabase,
    userId,
    'tv.channel.create',
    'tv_streams',
    newId,
    { name, slug: rawSlug, status, is_active, is_official, provider: providerRaw, rights_status: rights.rights_status },
    null,
    req
  )

  const channel = await getAdminChannel(supabase, newId)
  if (!channel) return { ok: false, status: 500, error: 'Chaîne créée mais relecture impossible.' }
  return { ok: true, channel }
}

/** Met à jour une chaîne et ses droits. */
export async function updateChannel(
  supabase: SupabaseClient,
  id: string,
  body: Body,
  userId: string | null,
  req?: Request
): Promise<ServiceOk | ServiceErr> {
  const existing = await getAdminChannel(supabase, id)
  if (!existing) return { ok: false, status: 404, error: 'Chaîne introuvable.' }
  const existingRightsRaw = pickRights(existing)
  const existingRights: NormalizedRights | null = existingRightsRaw
    ? {
        rights_status: isRightsStatus(existingRightsRaw.rights_status) ? existingRightsRaw.rights_status : 'pending',
        source_origin: existingRightsRaw.source_origin,
        owner: existingRightsRaw.owner,
        authorization_type: existingRightsRaw.authorization_type,
        proof_url: existingRightsRaw.proof_url,
        notes: existingRightsRaw.notes,
      }
    : null

  // Champs simples
  const name = has(body, 'name') ? sanitizeText(body.name, 120) : existing.name
  if (!name || name.length < 2) return { ok: false, status: 400, error: 'Le nom de la chaîne est obligatoire (2 caractères minimum).' }

  let slug = existing.slug
  if (has(body, 'slug')) {
    slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug)) {
      return { ok: false, status: 400, error: 'Slug invalide (minuscules, chiffres et tirets uniquement, 2 à 80 caractères).' }
    }
  }

  if (has(body, 'stream_type') && body.stream_type && body.stream_type !== 'hls') {
    return { ok: false, status: 400, error: 'Seuls les flux HLS (.m3u8) sont pris en charge par le lecteur actuel.' }
  }

  let hls_url: string | null = existing.hls_url
  if (has(body, 'hls_url')) {
    const raw = emptyToNull(body.hls_url)
    if (raw === null) hls_url = null
    else {
      const v = validateStreamUrl(raw, 'hls')
      if (!v.ok) return { ok: false, status: 400, error: `URL du flux : ${v.error}` }
      hls_url = v.url.toString()
    }
  }

  let logo_url: string | null = existing.logo_url
  if (has(body, 'logo_url')) {
    const raw = emptyToNull(body.logo_url)
    if (raw === null) logo_url = null
    else {
      const v = validateImageUrl(raw)
      if (!v.ok) return { ok: false, status: 400, error: `Logo : ${v.error}` }
      logo_url = v.url.toString()
    }
  }
  let cover_url: string | null = existing.cover_url
  if (has(body, 'cover_url')) {
    const raw = emptyToNull(body.cover_url)
    if (raw === null) cover_url = null
    else {
      const v = validateImageUrl(raw)
      if (!v.ok) return { ok: false, status: 400, error: `Image de couverture : ${v.error}` }
      cover_url = v.url.toString()
    }
  }

  let country_code: string | null = existing.country_code
  if (has(body, 'country_code')) {
    const raw = emptyToNull(body.country_code)
    if (raw === null) country_code = null
    else {
      const code = normalizeCountryCode(raw)
      if (!code) return { ok: false, status: 400, error: 'Code pays invalide (format ISO alpha-2, ex. HT).' }
      if (code !== existing.country_code && !(await countryExists(supabase, code))) {
        return { ok: false, status: 400, error: `Pays inconnu dans le référentiel : ${code}.` }
      }
      country_code = code
    }
  }

  const language_codes = has(body, 'language_codes') ? normalizeLanguageCodes(body.language_codes) : existing.language_codes ?? []
  const categories = has(body, 'categories') ? normalizeCategorySlugs(body.categories) : existing.categories ?? []
  const description = has(body, 'description') ? sanitizeText(body.description, 2000) : existing.description
  const quality = has(body, 'quality') ? sanitizeText(body.quality, 20) : existing.quality
  const epg_channel_id = has(body, 'epg_channel_id') ? sanitizeText(body.epg_channel_id, 200) : existing.epg_channel_id ?? null
  let provider = existing.provider || 'manual'
  if (has(body, 'provider') && typeof body.provider === 'string' && body.provider.trim()) {
    const p = body.provider.trim().toLowerCase()
    if (!/^[a-z0-9_-]{2,40}$/.test(p)) return { ok: false, status: 400, error: 'Fournisseur invalide.' }
    provider = p
  }

  const parsedRights = parseRightsInput(body, existingRights)
  if (!parsedRights.ok) return { ok: false, status: 400, error: parsedRights.error }
  const rights = parsedRights.rights

  const is_official = asBool(body.is_official) ?? existing.is_official
  const is_featured = asBool(body.is_featured) ?? existing.is_featured
  let is_active = asBool(body.is_active) ?? existing.is_active
  let is_live = asBool(body.is_live) ?? existing.is_live
  let status: StreamStatus = isStreamStatus(body.status) ? body.status : (isStreamStatus(existing.status) ? existing.status : 'pending')
  if (has(body, 'status') && body.status !== null && body.status !== '' && !isStreamStatus(body.status)) {
    return { ok: false, status: 400, error: 'Statut de chaîne invalide.' }
  }
  if (has(body, 'status') && body.status === 'online') is_active = true
  if (!has(body, 'status') && has(body, 'is_active') && is_active && status !== 'online' && status !== 'maintenance') {
    // Réactivation demandée sans statut explicite
    if (['pending', 'offline', 'disabled'].includes(status)) status = 'online'
  }
  if (has(body, 'status') && !has(body, 'is_active') && status !== 'online' && status !== 'offline' && status !== 'invalid') {
    // Statut explicite non publié : on désactive sauf maintenance
    if (status === 'pending' || status === 'disabled') is_active = false
  }
  // Une chaîne non publiée (pas en ligne ou inactive) ne peut pas être en direct
  if (status !== 'online' || !is_active) is_live = false

  // Verrouillage éditorial automatique des chaînes importées modifiées à la main
  let editorial_locked = asBool(body.editorial_locked) ?? existing.editorial_locked
  const editorialChanged =
    name !== existing.name ||
    description !== existing.description ||
    logo_url !== existing.logo_url ||
    cover_url !== existing.cover_url ||
    country_code !== existing.country_code ||
    JSON.stringify(language_codes) !== JSON.stringify(existing.language_codes ?? []) ||
    JSON.stringify(categories) !== JSON.stringify(existing.categories ?? [])
  if (has(body, 'editorial_locked') && body.editorial_locked === false) {
    editorial_locked = false
  } else if (provider !== 'manual' && editorialChanged && !has(body, 'editorial_locked')) {
    editorial_locked = true
  }

  const publishable = is_official || hasValidatedRights(rights.rights_status)

  // Si les droits ne sont plus valides : dépublication immédiate (hors chaîne officielle)
  let rightsInvalidated = false
  if (!publishable) {
    if (is_active || status === 'online' || is_live) {
      is_active = false
      is_live = false
      status = rights.rights_status === 'pending' ? 'pending' : 'disabled'
      rightsInvalidated = true
    }
  }

  if ((is_active || status === 'online') && !rightsInvalidated) {
    if (!hls_url) return { ok: false, status: 400, error: 'Impossible de publier une chaîne sans URL de flux HLS.' }
    if (!publishable) {
      return { ok: false, status: 400, error: 'Publication refusée : les droits de diffusion doivent être confirmés.' }
    }
  }
  if (is_live && !rightsInvalidated) {
    if (!is_active || status !== 'online' || !hls_url) {
      return { ok: false, status: 400, error: 'Un direct nécessite une chaîne active, en ligne, avec un flux HLS.' }
    }
    if (!publishable) return { ok: false, status: 400, error: 'Direct refusé : droits de diffusion non validés.' }
  }
  if ((status === 'offline' || status === 'invalid') && !hls_url) {
    return { ok: false, status: 400, error: 'Ce statut nécessite une URL de flux HLS.' }
  }

  const nowIso = new Date().toISOString()
  const patch = {
    name,
    slug,
    hls_url,
    stream_source_url: hls_url,
    provider,
    stream_type: 'hls',
    quality,
    description,
    logo_url,
    cover_url,
    country_code,
    language_codes,
    categories,
    status,
    is_active,
    is_live,
    is_official,
    is_featured,
    editorial_locked,
    epg_channel_id,
    updated_at: nowIso,
  }
  const { error } = await supabase.from('tv_streams').update(patch).eq('id', id)
  if (error) {
    if (error.code === '23505') return { ok: false, status: 409, error: 'Ce slug est déjà utilisé par une autre chaîne.' }
    return { ok: false, status: 500, error: `Mise à jour impossible : ${error.message}` }
  }

  const validated = hasValidatedRights(rights.rights_status)
  const rightsUnchanged = existingRightsRaw?.rights_status === rights.rights_status
  const verifiedAt = validated ? (rightsUnchanged && existingRightsRaw?.verified_at ? existingRightsRaw.verified_at : nowIso) : null
  const verifiedBy = validated ? userId : null
  const { error: rightsError } = await supabase.from('tv_rights').upsert(
    {
      stream_id: id,
      rights_status: rights.rights_status,
      source_origin: rights.source_origin,
      owner: rights.owner,
      authorization_type: rights.authorization_type,
      proof_url: rights.proof_url,
      notes: rights.notes,
      verified_at: verifiedAt,
      verified_by: verifiedBy,
      updated_at: nowIso,
    },
    { onConflict: 'stream_id' }
  )
  if (rightsError) {
    console.error('[channel-service] tv_rights upsert:', rightsError.message)
    return { ok: false, status: 500, error: `Droits non enregistrés : ${rightsError.message}` }
  }

  await logTvAudit(
    supabase,
    userId,
    'tv.channel.update',
    'tv_streams',
    id,
    {
      name,
      slug,
      status,
      is_active,
      is_live,
      is_official,
      provider,
      editorial_locked,
      rights_status: rights.rights_status,
      rights_invalidated: rightsInvalidated,
    },
    {
      name: existing.name,
      slug: existing.slug,
      status: existing.status,
      is_active: existing.is_active,
      provider: existing.provider,
      rights_status: existingRights?.rights_status ?? null,
    },
    req
  )

  const channel = await getAdminChannel(supabase, id)
  if (!channel) return { ok: false, status: 500, error: 'Chaîne mise à jour mais relecture impossible.' }
  return { ok: true, channel }
}

/** Supprime une chaîne (et ses données liées par cascade). */
export async function deleteChannel(
  supabase: SupabaseClient,
  id: string,
  userId: string | null,
  req?: Request
): Promise<{ ok: true } | ServiceErr> {
  const existing = await getAdminChannel(supabase, id)
  if (!existing) return { ok: false, status: 404, error: 'Chaîne introuvable.' }
  const { error } = await supabase.from('tv_streams').delete().eq('id', id)
  if (error) return { ok: false, status: 500, error: `Suppression impossible : ${error.message}` }
  await logTvAudit(
    supabase,
    userId,
    'tv.channel.delete',
    'tv_streams',
    id,
    null,
    { name: existing.name, slug: existing.slug, provider: existing.provider, official: existing.is_official },
    req
  )
  return { ok: true }
}

/** Valide / met à jour les droits de diffusion d'une chaîne (action dédiée). */
export async function updateChannelRights(
  supabase: SupabaseClient,
  streamId: string,
  body: Body,
  userId: string | null,
  req?: Request
): Promise<ServiceOk | ServiceErr> {
  return updateChannel(supabase, streamId, { rights: body, rights_status: body.rights_status }, userId, req)
}
