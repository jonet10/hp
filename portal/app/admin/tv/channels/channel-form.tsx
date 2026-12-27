'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { apiFetch, Badge, btnDanger, btnPrimary, btnSecondary, btnSmall, Card, inputCls, labelCls, Notice, RIGHTS_LABELS, STATUS_LABELS } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type RefData = {
  countries: { code: string; name: string; flag: string | null; is_active: boolean }[]
  languages: { code: string; name: string; is_active: boolean }[]
  categories: { slug: string; name_fr: string; is_active: boolean }[]
}

type ProviderOpt = { slug: string; name: string; is_enabled: boolean }

type CatalogChannel = {
  id: string
  name: string
  logo: string | null
  categories: string[]
  url: string
  secure: boolean
  quality: string | null
  tags: string[]
}

type FormState = {
  name: string
  slug: string
  hls_url: string
  provider: string
  quality: string
  description: string
  logo_url: string
  cover_url: string
  country_code: string
  language_codes: string[]
  categories: string[]
  epg_channel_id: string
  status: string
  is_active: boolean
  is_live: boolean
  is_official: boolean
  is_featured: boolean
  editorial_locked: boolean
  rights_status: string
  owner: string
  source_origin: string
  authorization_type: string
  proof_url: string
  notes: string
}

const EMPTY_FORM: FormState = {
  name: '',
  slug: '',
  hls_url: '',
  provider: 'manual',
  quality: '',
  description: '',
  logo_url: '',
  cover_url: '',
  country_code: '',
  language_codes: [],
  categories: [],
  epg_channel_id: '',
  status: 'pending',
  is_active: false,
  is_live: false,
  is_official: false,
  is_featured: false,
  editorial_locked: false,
  rights_status: 'pending',
  owner: '',
  source_origin: '',
  authorization_type: '',
  proof_url: '',
  notes: '',
}

function slugify(text: string) {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'chaine'
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary-500" />
      <span>
        <span className="block text-sm font-medium text-neutral-800">{label}</span>
        {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
      </span>
    </label>
  )
}

const CATALOG_CATEGORIES = [
  { value: 'all', label: 'Toutes catégories' },
  { value: 'news', label: 'Actualités' },
  { value: 'sports', label: 'Sports' },
  { value: 'entertainment', label: 'Divertissement' },
  { value: 'movies', label: 'Films' },
  { value: 'series', label: 'Séries' },
  { value: 'music', label: 'Musique' },
  { value: 'kids', label: 'Jeunesse' },
  { value: 'documentary', label: 'Documentaire' },
  { value: 'religious', label: 'Religieux' },
  { value: 'general', label: 'Généraliste' },
]

const CATALOG_COUNTRIES = [
  { code: 'HT', label: 'Haïti' },
  { code: 'FR', label: 'France' },
  { code: 'US', label: 'États-Unis' },
  { code: 'CA', label: 'Canada' },
  { code: 'DO', label: 'République dominicaine' },
  { code: 'JM', label: 'Jamaïque' },
  { code: 'GB', label: 'Royaume-Uni' },
]

export function ChannelForm({ mode, channelId, initialOfficial = false }: { mode: 'create' | 'edit'; channelId?: string; initialOfficial?: boolean }) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(() => ({ ...EMPTY_FORM, is_official: initialOfficial }))
  const [slugTouched, setSlugTouched] = useState(mode === 'edit')
  const [refs, setRefs] = useState<RefData>({ countries: [], languages: [], categories: [] })
  const [providers, setProviders] = useState<ProviderOpt[]>([])
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Catalogue iptv-org (aide à la saisie)
  const [catalogCountry, setCatalogCountry] = useState('HT')
  const [catalogCategory, setCatalogCategory] = useState('all')
  const [catalog, setCatalog] = useState<CatalogChannel[]>([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [catalogLoaded, setCatalogLoaded] = useState(false)

  const set = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  // Référentiels + fournisseurs
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [r, p] = await Promise.all([apiFetch<RefData>('/api/admin/tv/referentials'), apiFetch<{ providers: ProviderOpt[] }>('/api/admin/tv/providers')])
      if (cancelled) return
      if (r.ok) setRefs({ countries: r.data.countries ?? [], languages: r.data.languages ?? [], categories: r.data.categories ?? [] })
      if (p.ok) setProviders(p.data.providers ?? [])
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Chargement de la chaîne en édition
  const loadChannel = useCallback(async () => {
    if (mode !== 'edit' || !channelId) return
    const res = await apiFetch<{ channel: Record<string, any> }>(`/api/admin/tv/channels/${channelId}`)
    if (!res.ok) {
      setError(res.data.error || 'Chaîne introuvable.')
      setLoading(false)
      return
    }
    const ch = res.data.channel
    const r = Array.isArray(ch.tv_rights) ? ch.tv_rights[0] : ch.tv_rights
    setForm({
      name: ch.name ?? '',
      slug: ch.slug ?? '',
      hls_url: ch.hls_url ?? '',
      provider: ch.provider ?? 'manual',
      quality: ch.quality ?? '',
      description: ch.description ?? '',
      logo_url: ch.logo_url ?? '',
      cover_url: ch.cover_url ?? '',
      country_code: ch.country_code ?? '',
      language_codes: Array.isArray(ch.language_codes) ? ch.language_codes : [],
      categories: Array.isArray(ch.categories) ? ch.categories : [],
      epg_channel_id: ch.epg_channel_id ?? '',
      status: ch.status ?? 'pending',
      is_active: Boolean(ch.is_active),
      is_live: Boolean(ch.is_live),
      is_official: Boolean(ch.is_official),
      is_featured: Boolean(ch.is_featured),
      editorial_locked: Boolean(ch.editorial_locked),
      rights_status: r?.rights_status ?? 'pending',
      owner: r?.owner ?? '',
      source_origin: r?.source_origin ?? '',
      authorization_type: r?.authorization_type ?? '',
      proof_url: r?.proof_url ?? '',
      notes: r?.notes ?? '',
    })
    setMeta(ch)
    setSlugTouched(true)
    setLoading(false)
  }, [mode, channelId])

  useEffect(() => {
    void loadChannel()
  }, [loadChannel])

  async function onNameChange(value: string) {
    set('name', value)
    if (!slugTouched) set('slug', value ? slugify(value) : '')
  }

  function toggleInArray(key: 'language_codes' | 'categories', value: string) {
    setForm((prev) => {
      const list = prev[key]
      return { ...prev, [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] }
    })
  }

  async function loadCatalog() {
    setCatalogLoading(true)
    setCatalogError('')
    try {
      const params = new URLSearchParams({ country: catalogCountry, category: catalogCategory })
      const res = await fetch(`/api/tv/catalog?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || `Erreur HTTP ${res.status}`)
      setCatalog(Array.isArray(data.channels) ? data.channels : [])
      setCatalogLoaded(true)
    } catch (err) {
      setCatalogError((err as Error)?.message || 'Catalogue indisponible.')
    } finally {
      setCatalogLoading(false)
    }
  }

  function useCatalogChannel(ch: CatalogChannel) {
    setForm((prev) => {
      const nextCats = new Set(prev.categories)
      for (const c of ch.categories) {
        const slug = c.toLowerCase().trim()
        if (slug !== 'xxx' && slug !== 'adult') nextCats.add(slug)
      }
      return {
        ...prev,
        name: prev.name.trim() ? prev.name : ch.name,
        slug: prev.slug.trim() ? prev.slug : slugify(ch.name),
        hls_url: ch.url,
        logo_url: ch.logo ?? prev.logo_url,
        quality: ch.quality ?? prev.quality,
        epg_channel_id: prev.epg_channel_id || ch.id,
        country_code: prev.country_code || catalogCountry,
        provider: prev.provider === 'manual' || !prev.provider ? 'iptv-org' : prev.provider,
        categories: Array.from(nextCats),
      }
    })
    if (!slugTouched) setSlugTouched(true)
    setNotice(`Flux repris du catalogue iptv-org : « ${ch.name} ». Vérifiez les droits de diffusion avant toute publication.`)
  }

  const rightsValid = form.rights_status === 'confirmed' || form.rights_status === 'public_domain'
  const canPublish = (rightsValid || form.is_official) && form.hls_url.trim().length > 0

  function buildPayload(): Record<string, unknown> {
    return {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      hls_url: form.hls_url.trim() || null,
      stream_type: 'hls',
      provider: form.provider || 'manual',
      quality: form.quality.trim() || null,
      description: form.description.trim() || null,
      logo_url: form.logo_url.trim() || null,
      cover_url: form.cover_url.trim() || null,
      country_code: form.country_code.trim().toUpperCase() || null,
      language_codes: form.language_codes,
      categories: form.categories,
      epg_channel_id: form.epg_channel_id.trim() || null,
      status: form.status,
      is_active: form.is_active,
      is_live: form.is_live,
      is_official: form.is_official,
      is_featured: form.is_featured,
      editorial_locked: form.editorial_locked,
      rights_status: form.rights_status,
      owner: form.owner.trim() || '',
      source_origin: form.source_origin.trim() || '',
      authorization_type: form.authorization_type.trim() || '',
      proof_url: form.proof_url.trim() || '',
      notes: form.notes.trim() || '',
    }
  }

  async function save() {
    setError('')
    setNotice('')
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(form.slug.trim().toLowerCase())) {
      setError('Slug invalide : minuscules, chiffres et tirets uniquement (2 à 80 caractères).')
      return
    }
    if (form.hls_url.trim() && !/\.m3u8(\?|$)/i.test(form.hls_url.trim())) {
      setError('Le flux doit être un manifeste HLS (.m3u8).')
      return
    }
    setSaving(true)
    try {
      const payload = buildPayload()
      if (mode === 'create') {
        const res = await apiFetch<{ channel: { id: string } }>('/api/admin/tv/channels', { method: 'POST', body: JSON.stringify(payload) })
        if (!res.ok) {
          setError(res.data.error || 'Création impossible.')
          return
        }
        setNotice('Chaîne créée. Vous pouvez maintenant la vérifier et gérer ses droits.')
        router.push(`/admin/tv/channels/${res.data.channel.id}`)
        router.refresh()
      } else if (channelId) {
        const res = await apiFetch(`/api/admin/tv/channels/${channelId}`, { method: 'PATCH', body: JSON.stringify(payload) })
        if (!res.ok) {
          setError(res.data.error || 'Enregistrement impossible.')
          return
        }
        setNotice('Chaîne enregistrée.')
        await loadChannel()
        router.refresh()
      }
    } finally {
      setSaving(false)
    }
  }

  async function publishNow() {
    if (!channelId) return
    setError('')
    setNotice('')
    if (!rightsValid && !form.is_official) {
      setError('Validez d’abord les droits (Autorisation confirmée ou Domaine public vérifié) ou marquez la chaîne comme officielle Haïti Première.')
      return
    }
    if (!form.hls_url.trim()) {
      setError('Ajoutez une URL de flux HLS avant de publier.')
      return
    }
    setPendingAction('publish')
    try {
      // 1) Enregistre la fiche complète, 2) valide les droits + active si demandé
      const saveRes = await apiFetch(`/api/admin/tv/channels/${channelId}`, { method: 'PATCH', body: JSON.stringify(buildPayload()) })
      if (!saveRes.ok) {
        setError(saveRes.data.error || 'Enregistrement impossible.')
        return
      }
      const res = await apiFetch('/api/admin/tv/rights/validate', {
        method: 'POST',
        body: JSON.stringify({
          stream_id: channelId,
          rights_status: form.rights_status === 'confirmed' || form.rights_status === 'public_domain' ? form.rights_status : 'confirmed',
          owner: form.owner.trim() || undefined,
          source_origin: form.source_origin.trim() || undefined,
          authorization_type: form.authorization_type.trim() || undefined,
          proof_url: form.proof_url.trim() || undefined,
          notes: form.notes.trim() || undefined,
          publish: true,
        }),
      })
      if (!res.ok) {
        setError(res.data.error || 'Publication impossible.')
        return
      }
      setNotice('Droits validés et chaîne publiée (active, en ligne).')
      await loadChannel()
      router.refresh()
    } finally {
      setPendingAction(null)
    }
  }

  async function checkStream() {
    if (!channelId) return
    setError('')
    setNotice('')
    setPendingAction('check')
    try {
      const res = await apiFetch<{ summary: { results: { available: boolean; error: string | null; httpStatus: number | null; segmentsFound: number; responseMs: number }[] } }>(
        '/api/admin/tv/monitor',
        { method: 'POST', body: JSON.stringify({ streamIds: [channelId] }) }
      )
      if (!res.ok) {
        setError(res.data.error || 'Vérification impossible.')
        return
      }
      const r = res.data.summary.results[0]
      if (!r) {
        setNotice('Aucun résultat de vérification.')
      } else if (r.available) {
        setNotice(`Flux disponible : HTTP ${r.httpStatus ?? '—'}, ${r.segmentsFound} segment(s), réponse en ${r.responseMs} ms.`)
      } else {
        setError(`Flux indisponible : ${r.error || 'erreur inconnue'}`)
      }
      await loadChannel()
      router.refresh()
    } finally {
      setPendingAction(null)
    }
  }

  async function removeChannel() {
    if (!channelId) return
    if (!window.confirm('Supprimer définitivement cette chaîne ? Ses programmes et son historique de surveillance seront aussi supprimés.')) return
    setPendingAction('delete')
    setError('')
    try {
      const res = await apiFetch(`/api/admin/tv/channels/${channelId}`, { method: 'DELETE' })
      if (!res.ok) {
        setError(res.data.error || 'Suppression impossible.')
        return
      }
      router.push('/admin/tv/channels')
      router.refresh()
    } finally {
      setPendingAction(null)
    }
  }

  const providerOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of providers) map.set(p.slug, p.is_enabled ? p.name : `${p.name} (non activé)`)
    if (form.provider && !map.has(form.provider)) map.set(form.provider, form.provider)
    return Array.from(map.entries())
  }, [providers, form.provider])

  const visibleCategories = useMemo(
    () => refs.categories.filter((c) => c.slug !== 'xxx' && c.slug !== 'adult'),
    [refs.categories]
  )

  const metaRights = meta?.tv_rights && !Array.isArray(meta.tv_rights) ? (meta.tv_rights as Record<string, unknown>) : null

  if (loading) {
    return <Card><p className="text-sm text-neutral-500">Chargement de la chaîne…</p></Card>
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/tv/channels" className="text-xs font-semibold text-primary-600 hover:underline">
            ← Retour aux chaînes
          </Link>
          <h2 className="text-xl font-bold text-neutral-900 mt-1">{mode === 'create' ? 'Nouvelle chaîne TV' : `Modifier : ${form.name || 'chaîne'}`}</h2>
        </div>
        {mode === 'edit' && meta && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
            <Badge value={String(meta.status ?? 'pending')} label={STATUS_LABELS[String(meta.status)] ?? String(meta.status)} />
            <Badge value={form.rights_status} label={RIGHTS_LABELS[form.rights_status] ?? form.rights_status} />
            {meta.is_official === true && <span className="px-2 py-0.5 rounded bg-primary-100 text-primary-700 font-semibold text-[11px]">Officielle HP</span>}
            {meta.editorial_locked === true && <span className="px-2 py-0.5 rounded bg-neutral-200 text-neutral-700 font-semibold text-[11px]">Verrouillée</span>}
          </div>
        )}
      </div>

      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      {mode === 'edit' && channelId && (
        <Card title="État technique">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Dernier contrôle</p>
              <p className="text-neutral-800">{formatDateTime(meta?.last_checked_at as string | null)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Dernier résultat</p>
              <p className="text-neutral-800">
                {meta?.last_check_ok === true ? 'Disponible' : meta?.last_check_ok === false ? 'Indisponible' : 'Jamais vérifié'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Échecs consécutifs</p>
              <p className="text-neutral-800">{Number(meta?.consecutive_failures ?? 0)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Source</p>
              <p className="text-neutral-800 break-all">
                {String(meta?.provider ?? '—')}
                {meta?.external_id ? ` · ${String(meta.external_id)}` : ''}
              </p>
            </div>
          </div>
          {meta?.source_removed_at ? (
            <div className="mt-3">
              <Notice kind="warning">Cette chaîne n’est plus présente dans le catalogue source (marquée retirée le {formatDateTime(String(meta.source_removed_at))}). Elle n’a pas été supprimée.</Notice>
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={checkStream} disabled={pendingAction !== null || !form.hls_url}>
              {pendingAction === 'check' ? 'Vérification…' : 'Vérifier le flux maintenant'}
            </button>
            <button type="button" className={btnSecondary} onClick={publishNow} disabled={pendingAction !== null || !canPublish}>
              {pendingAction === 'publish' ? 'Publication…' : 'Valider les droits et publier'}
            </button>
            <button type="button" className={btnDanger} onClick={removeChannel} disabled={pendingAction !== null}>
              Supprimer la chaîne
            </button>
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            « Vérifier le flux » contrôle réellement le manifeste HLS, ses segments et sonde les premiers octets du premier segment.
            « Valider les droits et publier » enregistre la fiche puis active la chaîne (statut en ligne) si les droits sont validés ou si elle est officielle.
          </p>
        </Card>
      )}

      <Card title="Informations générales">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="ch-name">Nom de la chaîne *</label>
            <input id="ch-name" className={inputCls} value={form.name} onChange={(e) => onNameChange(e.target.value)} maxLength={120} placeholder="Ex. Haïti Première TV" />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-slug">Slug (URL) *</label>
            <input
              id="ch-slug"
              className={inputCls}
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                set('slug', e.target.value.toLowerCase())
              }}
              maxLength={80}
              placeholder="haiti-premiere-tv"
            />
            <p className="text-[11px] text-neutral-400 mt-1">Adresse publique : /tv/chaine/{form.slug || 'slug'}</p>
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-hls">URL du flux HLS (.m3u8) *</label>
            <input id="ch-hls" className={inputCls} value={form.hls_url} onChange={(e) => set('hls_url', e.target.value)} placeholder="https://exemple.tv/live/stream.m3u8" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="ch-provider">Fournisseur</label>
              <select id="ch-provider" className={inputCls} value={form.provider} onChange={(e) => set('provider', e.target.value)}>
                {providerOptions.map(([slug, name]) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="ch-quality">Qualité</label>
              <input id="ch-quality" className={inputCls} value={form.quality} onChange={(e) => set('quality', e.target.value)} placeholder="1080p" maxLength={20} />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls} htmlFor="ch-desc">Description</label>
            <textarea id="ch-desc" className={inputCls} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} placeholder="Présentation de la chaîne, sa ligne éditoriale, sa provenance…" />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-logo">URL du logo (PNG/JPG/WEBP, SVG refusé)</label>
            <input id="ch-logo" className={inputCls} value={form.logo_url} onChange={(e) => set('logo_url', e.target.value)} placeholder="https://…/logo.png" />
            {form.logo_url && <img src={form.logo_url} alt="" className="mt-2 h-12 w-12 object-contain rounded border border-neutral-200 bg-neutral-50 p-1" />}
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-cover">URL de l’image de couverture</label>
            <input id="ch-cover" className={inputCls} value={form.cover_url} onChange={(e) => set('cover_url', e.target.value)} placeholder="https://…/cover.jpg" />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-country">Pays</label>
            <select id="ch-country" className={inputCls} value={form.country_code} onChange={(e) => set('country_code', e.target.value)}>
              <option value="">— Non défini —</option>
              {form.country_code && !refs.countries.some((c) => c.code === form.country_code) && <option value={form.country_code}>{form.country_code}</option>}
              {refs.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag ? `${c.flag} ` : ''}
                  {c.name} ({c.code}){c.is_active ? '' : ' — désactivé'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-epg">Identifiant EPG (epg_channel_id)</label>
            <input id="ch-epg" className={inputCls} value={form.epg_channel_id} onChange={(e) => set('epg_channel_id', e.target.value)} placeholder="Ex. HaitiNewsChannel.ht" maxLength={200} />
            <p className="text-[11px] text-neutral-400 mt-1">Utilisé pour associer les programmes du guide XMLTV à cette chaîne.</p>
          </div>
        </div>

        <div className="grid gap-5 mt-5 md:grid-cols-2">
          <div>
            <p className={labelCls}>Langues ({form.language_codes.length})</p>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto border border-neutral-200 rounded-lg p-2">
              {refs.languages.length === 0 && <span className="text-xs text-neutral-400">Aucune langue référencée.</span>}
              {refs.languages.map((l) => (
                <label key={l.code} className="inline-flex items-center gap-1.5 text-xs text-neutral-700 bg-neutral-50 border border-neutral-200 rounded px-2 py-1 cursor-pointer">
                  <input type="checkbox" className="accent-primary-500" checked={form.language_codes.includes(l.code)} onChange={() => toggleInArray('language_codes', l.code)} />
                  {l.name} ({l.code})
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className={labelCls}>Catégories ({form.categories.length})</p>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto border border-neutral-200 rounded-lg p-2">
              {visibleCategories.length === 0 && <span className="text-xs text-neutral-400">Aucune catégorie référencée.</span>}
              {visibleCategories.map((c) => (
                <label key={c.slug} className="inline-flex items-center gap-1.5 text-xs text-neutral-700 bg-neutral-50 border border-neutral-200 rounded px-2 py-1 cursor-pointer">
                  <input type="checkbox" className="accent-primary-500" checked={form.categories.includes(c.slug)} onChange={() => toggleInArray('categories', c.slug)} />
                  {c.name_fr}
                </label>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card title="Catalogue public iptv-org — aide à la saisie">
        <p className="text-xs text-neutral-500 mb-3">
          Reprenez un flux HLS du catalogue communautaire iptv-org pour préremplir la fiche. Un flux du catalogue n’est
          jamais publié automatiquement : vérifiez son fonctionnement et ses droits de diffusion.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <label className={labelCls} htmlFor="cat-country">Pays du catalogue</label>
            <select id="cat-country" className={inputCls} value={catalogCountry} onChange={(e) => setCatalogCountry(e.target.value)}>
              {CATALOG_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-48">
            <label className={labelCls} htmlFor="cat-category">Catégorie</label>
            <select id="cat-category" className={inputCls} value={catalogCategory} onChange={(e) => setCatalogCategory(e.target.value)}>
              {CATALOG_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className={btnSecondary} onClick={loadCatalog} disabled={catalogLoading}>
            {catalogLoading ? 'Chargement…' : 'Charger le catalogue'}
          </button>
        </div>
        {catalogError && (
          <div className="mt-3">
            <Notice kind="error">{catalogError}</Notice>
          </div>
        )}
        {catalogLoaded && catalog.length === 0 && !catalogError && (
          <p className="mt-3 text-sm text-neutral-500">Aucune chaîne HLS trouvée pour ces critères.</p>
        )}
        {catalog.length > 0 && (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-96 overflow-y-auto pr-1">
            {catalog.map((ch) => (
              <li key={`${ch.id}-${ch.url}`} className="border border-neutral-200 rounded-lg p-3 flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  {ch.logo ? <img src={ch.logo} alt="" className="h-9 w-9 object-contain rounded bg-neutral-50 border border-neutral-100" /> : <div className="h-9 w-9 rounded bg-neutral-100" />}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-900 truncate">{ch.name}</p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {ch.quality ?? 'qualité n.c.'} · {ch.secure ? 'HTTPS' : 'HTTP'} · {ch.categories.join(', ') || 'général'}
                    </p>
                  </div>
                </div>
                <button type="button" className={btnSmall} onClick={() => useCatalogChannel(ch)}>
                  Utiliser ce flux
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Publication, droits de diffusion et options">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={labelCls} htmlFor="ch-status">Statut technique</label>
            <select id="ch-status" className={inputCls} value={form.status} onChange={(e) => set('status', e.target.value)}>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-rights">Statut des droits</label>
            <select
              id="ch-rights"
              className={inputCls}
              value={form.rights_status}
              onChange={(e) => {
                const v = e.target.value
                set('rights_status', v)
                if ((v === 'pending' || v === 'not_authorized' || v === 'internal_only') && !form.is_official) {
                  setForm((prev) => ({ ...prev, is_active: false, is_live: false, status: prev.status === 'online' ? 'pending' : prev.status }))
                }
              }}
            >
              {Object.entries(RIGHTS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-auth-type">Type d’autorisation</label>
            <input id="ch-auth-type" className={inputCls} value={form.authorization_type} onChange={(e) => set('authorization_type', e.target.value)} placeholder="Contrat, courriel, licence libre…" maxLength={120} />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-owner">Ayant droit / propriétaire</label>
            <input id="ch-owner" className={inputCls} value={form.owner} onChange={(e) => set('owner', e.target.value)} placeholder="Ex. Télé Haïti" maxLength={200} />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-proof">Justificatif (URL)</label>
            <input id="ch-proof" className={inputCls} value={form.proof_url} onChange={(e) => set('proof_url', e.target.value)} placeholder="https://…/autorisation.pdf" />
          </div>
          <div>
            <label className={labelCls} htmlFor="ch-origin">Origine de la source</label>
            <input id="ch-origin" className={inputCls} value={form.source_origin} onChange={(e) => set('source_origin', e.target.value)} placeholder="Site officiel de la chaîne, iptv-org…" maxLength={500} />
          </div>
          <div className="md:col-span-3">
            <label className={labelCls} htmlFor="ch-notes">Notes internes (droits / vérifications)</label>
            <textarea id="ch-notes" className={inputCls} rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-5">
          <Toggle label="Chaîne active (publiée)" hint="Visible sur le site si en ligne + flux HLS + droits validés." checked={form.is_active} onChange={(v) => set('is_active', v)} />
          <Toggle label="En direct (is_live)" hint="Badge DIRECT et mise en avant. Nécessite active + HLS + droits." checked={form.is_live} onChange={(v) => set('is_live', v)} />
          <Toggle label="Chaîne officielle Haïti Première" hint="Régie propre : publiable sans droit tiers." checked={form.is_official} onChange={(v) => set('is_official', v)} />
          <Toggle label="Mise en avant (featured)" hint="Priorité dans le catalogue public." checked={form.is_featured} onChange={(v) => set('is_featured', v)} />
          <Toggle label="Verrouillage éditorial" hint="Protège la fiche des mises à jour automatiques iptv-org." checked={form.editorial_locked} onChange={(v) => set('editorial_locked', v)} />
        </div>

        {!canPublish && (form.is_active || form.status === 'online' || form.is_live) && (
          <div className="mt-4">
            <Notice kind="warning">
              Attention : sans droits validés (ou statut officiel), la chaîne ne pourra pas être publiée — le serveur la
              remettra en attente / désactivée.
            </Notice>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" className={btnPrimary} onClick={save} disabled={saving || pendingAction !== null}>
            {saving ? 'Enregistrement…' : mode === 'create' ? 'Créer la chaîne' : 'Enregistrer les modifications'}
          </button>
          <Link href="/admin/tv/channels" className={btnSecondary}>
            Annuler
          </Link>
          {mode === 'edit' && metaRights?.verified_at ? (
            <span className="text-xs text-neutral-500">
              Droits vérifiés le {formatDateTime(String(metaRights.verified_at))}
            </span>
          ) : null}
        </div>
      </Card>
    </div>
  )
}
