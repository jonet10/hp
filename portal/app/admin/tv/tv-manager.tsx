'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

type TvProgram = {
  id: string
  stream_id: string | null
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
}

type TvStream = {
  id: string
  name: string
  slug: string
  hls_url: string | null
  provider: string
  is_active: boolean
  is_live: boolean
  created_at: string
  tv_programs?: TvProgram[]
}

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

const CATALOG_COUNTRIES = [
  { code: 'HT', label: 'Haïti' },
  { code: 'FR', label: 'France' },
  { code: 'US', label: 'États-Unis' },
  { code: 'CA', label: 'Canada' },
  { code: 'DO', label: 'République dominicaine' },
]

const CATALOG_CATEGORIES = [
  { value: 'all', label: 'Toutes catégories' },
  { value: 'sports', label: 'Sport' },
  { value: 'movies', label: 'Films' },
  { value: 'series', label: 'Séries' },
  { value: 'news', label: 'Information' },
  { value: 'kids', label: 'Jeunesse' },
  { value: 'entertainment', label: 'Divertissement' },
  { value: 'documentary', label: 'Documentaire' },
  { value: 'music', label: 'Musique' },
  { value: 'religious', label: 'Religieux' },
  { value: 'general', label: 'Généraliste' },
]

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-500'
const labelCls = 'block text-xs font-semibold text-neutral-500 uppercase mb-1'

function slugify(text: string) {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'flux-tv'
  )
}

function formatDate(value?: string | null) {
  if (!value) return ''
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Valeur locale (datetime-local) -> ISO UTC */
function localInputToIso(value: string) {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function TvManager({
  initialStreams,
  canManage,
  supabaseReady,
  loadError,
}: {
  initialStreams: TvStream[]
  canManage: boolean
  supabaseReady: boolean
  loadError: string
}) {
  const router = useRouter()
  const streams = initialStreams

  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // --- Création de flux ---
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newHls, setNewHls] = useState('')
  const [newProvider, setNewProvider] = useState('generic')

  // --- Édition de flux ---
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editHls, setEditHls] = useState('')
  const [editProvider, setEditProvider] = useState('generic')

  // --- Autorisation de diffusion (obligatoire pour tout flux HLS) ---
  const [rightsConfirmed, setRightsConfirmed] = useState(false)

  // --- Catalogue public iptv-org ---
  const [catalogCountry, setCatalogCountry] = useState('HT')
  const [catalogCategory, setCatalogCategory] = useState('all')
  const [catalog, setCatalog] = useState<CatalogChannel[]>([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [catalogLoaded, setCatalogLoaded] = useState(false)

  // --- Ajout de programme ---
  const [programStreamId, setProgramStreamId] = useState<string | null>(null)
  const [pTitle, setPTitle] = useState('')
  const [pDescription, setPDescription] = useState('')
  const [pStart, setPStart] = useState('')
  const [pEnd, setPEnd] = useState('')
  const [pIsLive, setPIsLive] = useState(false)

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  function humanError(err: unknown) {
    const raw = (err as { message?: string })?.message || 'Erreur inattendue.'
    if (raw.includes('row-level security')) {
      return "Action non autorisée par les règles de sécurité (RLS). Vérifiez que la migration 005_tv_editorial_write_policies.sql est appliquée et que votre rôle est SUPER_ADMIN, ADMIN ou RÉDACTEUR EN CHEF."
    }
    const code = (err as { code?: string })?.code
    if (code === '23505') return 'Ce slug est déjà utilisé par un autre flux. Choisissez-en un autre.'
    if (code === '23503') return 'Le flux associé est introuvable.'
    return raw
  }

  async function run(
    key: string,
    fn: (userId: string) => Promise<void>,
    okMessage: string
  ) {
    if (!canManage) {
      setError("Votre rôle ne permet pas de gérer la Web TV.")
      return
    }
    setPending(key)
    setError('')
    setNotice('')
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Session expirée. Reconnectez-vous.')
      await fn(user.id)
      setNotice(okMessage)
      router.refresh()
    } catch (err) {
      setError(humanError(err))
    } finally {
      setPending(null)
    }
  }

  async function logAudit(userId: string, action: string, entityId: string, values: Record<string, unknown>) {
    // Journal d'audit : une erreur ici ne doit pas faire échouer l'action principale
    try {
      await supabase.from('audit_logs').insert({
        user_id: userId,
        action,
        entity_type: 'tv_stream',
        entity_id: entityId,
        new_values: values,
      })
    } catch {
      /* ignore */
    }
  }

  function validateHls(url: string) {
    if (!url) return ''
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return "L'URL HLS doit commencer par https:// (recommandé) ou http://."
      }
      return ''
    } catch {
      return "L'URL HLS n'est pas valide."
    }
  }

  async function loadCatalog() {
    if (!canManage) {
      setCatalogError("Votre rôle ne permet pas de gérer la Web TV.")
      return
    }
    setCatalogLoading(true)
    setCatalogError('')
    setError('')
    try {
      const res = await fetch(
        `/api/tv/catalog?country=${encodeURIComponent(catalogCountry)}&category=${encodeURIComponent(catalogCategory)}`,
        { cache: 'no-store' }
      )
      const json = (await res.json()) as { channels?: CatalogChannel[]; error?: string }
      if (!res.ok) throw new Error(json.error || 'Erreur lors du chargement du catalogue.')
      setCatalog(json.channels ?? [])
      setCatalogLoaded(true)
    } catch (err) {
      setCatalogError((err as Error)?.message || 'Erreur lors du chargement du catalogue.')
      setCatalog([])
    } finally {
      setCatalogLoading(false)
    }
  }

  function useCatalogChannel(ch: CatalogChannel) {
    if (!canManage) {
      setError("Votre rôle ne permet pas de gérer la Web TV.")
      return
    }
    setNewName(ch.name.slice(0, 120))
    setNewSlug('')
    setNewHls(ch.url)
    setNewProvider('iptv-org')
    setRightsConfirmed(false)
    setShowCreate(true)
    setEditId(null)
    setError('')
    setNotice('')
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) {
      setError('Le nom du flux est obligatoire.')
      return
    }
    const slug = (newSlug.trim() || slugify(name)).toLowerCase()
    const hls = newHls.trim()
    const hlsErr = validateHls(hls)
    if (hlsErr) {
      setError(hlsErr)
      return
    }
    if (hls && !rightsConfirmed) {
      setError(
        "Confirmez que vous disposez d'une autorisation de diffusion pour ce flux avant de l'ajouter."
      )
      return
    }
    await run(
      'create',
      async (userId) => {
        const { data, error: insertErr } = await supabase
          .from('tv_streams')
          .insert({
            name,
            slug,
            hls_url: hls || null,
            provider: newProvider.trim() || 'generic',
            is_active: true,
            is_live: false,
          })
          .select('id')
          .single()
        if (insertErr) throw insertErr
        await logAudit(userId, 'tv_stream.create', data.id, { name, slug, provider: newProvider.trim() || 'generic' })
        setNewName('')
        setNewSlug('')
        setNewHls('')
        setNewProvider('generic')
        setRightsConfirmed(false)
        setShowCreate(false)
      },
      'Flux TV créé.'
    )
  }

  function startEdit(s: TvStream) {
    setEditId(s.id)
    setEditName(s.name)
    setEditSlug(s.slug)
    setEditHls(s.hls_url || '')
    setEditProvider(s.provider || 'generic')
    setError('')
    setNotice('')
  }

  async function handleUpdate(s: TvStream) {
    const name = editName.trim()
    if (!name) {
      setError('Le nom du flux est obligatoire.')
      return
    }
    const hls = editHls.trim()
    const hlsErr = validateHls(hls)
    if (hlsErr) {
      setError(hlsErr)
      return
    }
    const slug = (editSlug.trim() || slugify(name)).toLowerCase()
    await run(
      `edit-${s.id}`,
      async (userId) => {
        const { error: updErr } = await supabase
          .from('tv_streams')
          .update({
            name,
            slug,
            hls_url: hls || null,
            provider: editProvider.trim() || 'generic',
            updated_at: new Date().toISOString(),
          })
          .eq('id', s.id)
        if (updErr) throw updErr
        await logAudit(userId, 'tv_stream.update', s.id, { name, slug })
        setEditId(null)
      },
      'Flux TV mis à jour.'
    )
  }

  async function toggleLive(s: TvStream) {
    const nextLive = !(s.is_live && s.is_active)
    if (nextLive && !s.hls_url) {
      setError("Ajoutez d'abord une URL HLS à ce flux avant d'activer le direct.")
      return
    }
    await run(
      `live-${s.id}`,
      async (userId) => {
        const { error: updErr } = await supabase
          .from('tv_streams')
          .update({
            is_live: nextLive,
            is_active: nextLive ? true : s.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq('id', s.id)
        if (updErr) throw updErr
        await logAudit(userId, nextLive ? 'tv_stream.go_live' : 'tv_stream.stop_live', s.id, {
          is_live: nextLive,
        })
      },
      nextLive ? 'Le direct est lancé.' : 'Le direct est arrêté.'
    )
  }

  async function handleDelete(s: TvStream) {
    if (
      !window.confirm(
        `Supprimer définitivement le flux « ${s.name} » et ses programmes ? Cette action est irréversible.`
      )
    ) {
      return
    }
    await run(
      `delete-${s.id}`,
      async (userId) => {
        const { error: progErr } = await supabase.from('tv_programs').delete().eq('stream_id', s.id)
        if (progErr) throw progErr
        const { error: delErr } = await supabase.from('tv_streams').delete().eq('id', s.id)
        if (delErr) throw delErr
        await logAudit(userId, 'tv_stream.delete', s.id, { name: s.name })
        if (editId === s.id) setEditId(null)
        if (programStreamId === s.id) setProgramStreamId(null)
      },
      'Flux TV supprimé.'
    )
  }

  function openProgramForm(streamId: string) {
    setProgramStreamId(programStreamId === streamId ? null : streamId)
    setPTitle('')
    setPDescription('')
    setPStart('')
    setPEnd('')
    setPIsLive(false)
    setError('')
    setNotice('')
  }

  async function handleAddProgram(e: React.FormEvent, stream: TvStream) {
    e.preventDefault()
    const title = pTitle.trim()
    if (!title) {
      setError('Le titre du programme est obligatoire.')
      return
    }
    const startIso = localInputToIso(pStart)
    if (!startIso) {
      setError('La date et heure de début sont obligatoires.')
      return
    }
    const endIso = localInputToIso(pEnd)
    if (endIso && endIso <= startIso) {
      setError('La fin du programme doit être postérieure à son début.')
      return
    }
    await run(
      `program-${stream.id}`,
      async (userId) => {
        const { data, error: insertErr } = await supabase
          .from('tv_programs')
          .insert({
            stream_id: stream.id,
            title,
            description: pDescription.trim() || null,
            start_at: startIso,
            end_at: endIso,
            is_live: pIsLive,
            is_replay: false,
          })
          .select('id')
          .single()
        if (insertErr) throw insertErr
        await logAudit(userId, 'tv_program.create', stream.id, { title })
        setPTitle('')
        setPDescription('')
        setPStart('')
        setPEnd('')
        setPIsLive(false)
        setProgramStreamId(null)
      },
      'Programme ajouté.'
    )
  }

  async function handleDeleteProgram(program: TvProgram) {
    if (!window.confirm(`Supprimer le programme « ${program.title} » ?`)) return
    await run(
      `del-program-${program.id}`,
      async (userId) => {
        const { error: delErr } = await supabase.from('tv_programs').delete().eq('id', program.id)
        if (delErr) throw delErr
        await logAudit(userId, 'tv_program.delete', program.stream_id || program.id, { title: program.title })
      },
      'Programme supprimé.'
    )
  }

  return (
    <div className="space-y-5">
      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Impossible de charger les flux TV : {loadError}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">{error}</div>
      )}
      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {canManage && supabaseReady && (
        <div>
          <button
            type="button"
            onClick={() => {
              setShowCreate((v) => !v)
              setError('')
              setNotice('')
            }}
            className="btn-primary"
          >
            {showCreate ? 'Fermer le formulaire' : '+ Ajouter un flux TV'}
          </button>
        </div>
      )}

      {showCreate && canManage && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5 space-y-4"
        >
          <h2 className="font-bold text-neutral-900">Nouveau flux TV</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="tv-new-name">
                Nom du flux *
              </label>
              <input
                id="tv-new-name"
                className={inputCls}
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value)
                  if (!newSlug) setNewSlug('')
                }}
                placeholder="Haïti Première TV"
                maxLength={120}
                required
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="tv-new-slug">
                Slug (laisser vide pour générer automatiquement)
              </label>
              <input
                id="tv-new-slug"
                className={inputCls}
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder={slugify(newName || 'flux tv')}
                maxLength={60}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="tv-new-hls">
                URL HLS (.m3u8) — optionnelle, obligatoire pour passer en direct
              </label>
              <input
                id="tv-new-hls"
                className={inputCls}
                value={newHls}
                onChange={(e) => setNewHls(e.target.value)}
                placeholder="https://exemple.diffusion.tv/direct/index.m3u8"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="tv-new-provider">
                Fournisseur / régie
              </label>
              <input
                id="tv-new-provider"
                className={inputCls}
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                placeholder="generic"
                maxLength={60}
              />
            </div>
          </div>
          {newHls.trim() && (
            <label className="flex items-start gap-2 text-xs text-neutral-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
              />
              <span>
                Je confirme que ce flux provient d&apos;une source autorisée (régie propre, fournisseur
                sous contrat ou flux libre de droits) et que sa diffusion sur Haïti Première est permise.
              </span>
            </label>
          )}
          <button
            type="submit"
            disabled={pending !== null || (Boolean(newHls.trim()) && !rightsConfirmed)}
            className="btn-primary disabled:opacity-50"
          >
            {pending === 'create' ? 'Création…' : 'Créer le flux'}
          </button>
        </form>
      )}

      {supabaseReady && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5 space-y-4">
          <div>
            <h2 className="font-bold text-neutral-900">
              Catalogue de chaînes publiques{' '}
              <span className="text-xs font-normal text-neutral-400">(source : iptv-org)</span>
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              Chaînes librement accessibles référencées par le projet communautaire iptv-org. Les flux
              peuvent être indisponibles, géo-bloqués ou changer sans préavis : testez-les avant de les
              passer en direct. Vous devez vérifier les droits de diffusion pour Haïti Première.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[150px]">
              <label className={labelCls} htmlFor="catalog-country">
                Pays
              </label>
              <select
                id="catalog-country"
                className={inputCls}
                value={catalogCountry}
                onChange={(e) => {
                  setCatalogCountry(e.target.value)
                  setCatalogLoaded(false)
                  setCatalog([])
                }}
              >
                {CATALOG_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-[180px]">
              <label className={labelCls} htmlFor="catalog-category">
                Catégorie
              </label>
              <select
                id="catalog-category"
                className={inputCls}
                value={catalogCategory}
                onChange={(e) => {
                  setCatalogCategory(e.target.value)
                  setCatalogLoaded(false)
                  setCatalog([])
                }}
              >
                {CATALOG_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={catalogLoading || !canManage}
              onClick={loadCatalog}
              className="btn-primary text-xs py-2 disabled:opacity-50"
            >
              {catalogLoading ? 'Chargement…' : 'Charger le catalogue'}
            </button>
          </div>

          {catalogError && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {catalogError}
            </p>
          )}

          {catalogLoaded && catalog.length === 0 && !catalogError && (
            <p className="text-sm text-neutral-500">
              Aucune chaîne HLS trouvée pour ce pays et cette catégorie.
            </p>
          )}

          {catalog.length > 0 && (
            <div className="max-h-80 overflow-y-auto border border-neutral-200 rounded-lg divide-y divide-neutral-100">
              {catalog.map((ch) => (
                <div
                  key={`${ch.id}-${ch.url}`}
                  className="flex items-center gap-3 p-3 hover:bg-neutral-50"
                >
                  {ch.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ch.logo}
                      alt=""
                      className="w-10 h-10 object-contain rounded bg-neutral-100 shrink-0"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-neutral-100 shrink-0 flex items-center justify-center text-neutral-400 text-xs">
                      TV
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-neutral-900 truncate">
                      {ch.name}
                      {ch.quality ? (
                        <span className="ml-2 text-[10px] font-medium text-neutral-400">
                          {ch.quality}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {ch.categories.join(' · ') || 'Sans catégorie'}
                      {ch.tags.length > 0 ? ` — ${ch.tags.join(', ')}` : ''}
                    </p>
                    <p className="text-[10px] text-neutral-400 truncate">{ch.url}</p>
                  </div>
                  {!ch.secure && (
                    <span
                      className="text-[10px] px-2 py-1 rounded bg-amber-100 text-amber-700 shrink-0"
                      title="Flux HTTP : bloqué par les navigateurs sur un site HTTPS"
                    >
                      HTTP
                    </span>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => useCatalogChannel(ch)}
                      className="text-xs px-3 py-1.5 rounded border border-primary-600 text-primary-700 hover:bg-primary-50 shrink-0"
                    >
                      Utiliser ce flux
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {streams.length > 0 ? (
          streams.map((s) => {
            const isLive = s.is_live && s.is_active
            const programs = [...(s.tv_programs ?? [])].sort(
              (a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime()
            )
            const busy = pending !== null
            return (
              <div
                key={s.id}
                className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden flex flex-col"
              >
                <div className="h-28 bg-neutral-900 relative">
                  <span
                    className={`absolute top-3 left-3 px-2 py-1 rounded text-[10px] font-bold ${
                      isLive ? 'bg-red-500 text-white' : 'bg-neutral-200 text-neutral-500'
                    }`}
                  >
                    {isLive ? '• LIVE' : s.is_active ? 'Actif' : 'Inactif'}
                  </span>
                  {s.hls_url && (
                    <span className="absolute top-3 right-3 px-2 py-1 rounded text-[10px] font-semibold bg-white/10 text-white">
                      HLS
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-bold text-neutral-900">{s.name}</h3>
                  <p className="text-[11px] text-neutral-400 mb-1">/{s.slug}</p>
                  <p className="text-xs text-neutral-500 mb-3 break-all">
                    {s.provider || 'generic'} •{' '}
                    {s.hls_url ? (
                      <span className="text-emerald-700">flux configuré</span>
                    ) : (
                      <span className="text-amber-600">aucune URL HLS</span>
                    )}
                  </p>
                  {s.hls_url && (
                    <p className="text-[10px] text-neutral-400 break-all mb-3 line-clamp-2">{s.hls_url}</p>
                  )}

                  {canManage && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => (editId === s.id ? setEditId(null) : startEdit(s))}
                        className="flex-1 px-3 py-2 text-xs rounded border border-neutral-300 text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                      >
                        {editId === s.id ? 'Annuler' : 'Modifier'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleLive(s)}
                        className={`flex-1 px-3 py-2 text-xs rounded disabled:opacity-50 ${
                          isLive
                            ? 'bg-primary-600 text-white hover:bg-primary-700'
                            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                        }`}
                      >
                        {pending === `live-${s.id}`
                          ? 'Patientez…'
                          : isLive
                            ? 'Arrêter le direct'
                            : 'Activer le direct'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(s)}
                        className="px-3 py-2 text-xs rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {pending === `delete-${s.id}` ? 'Suppression…' : 'Supprimer'}
                      </button>
                    </div>
                  )}

                  {editId === s.id && canManage && (
                    <div className="mb-4 p-3 rounded-lg bg-neutral-50 border border-neutral-200 space-y-3">
                      <div>
                        <label className={labelCls} htmlFor={`edit-name-${s.id}`}>
                          Nom
                        </label>
                        <input
                          id={`edit-name-${s.id}`}
                          className={inputCls}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={labelCls} htmlFor={`edit-slug-${s.id}`}>
                          Slug
                        </label>
                        <input
                          id={`edit-slug-${s.id}`}
                          className={inputCls}
                          value={editSlug}
                          onChange={(e) => setEditSlug(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={labelCls} htmlFor={`edit-hls-${s.id}`}>
                          URL HLS (.m3u8)
                        </label>
                        <input
                          id={`edit-hls-${s.id}`}
                          className={inputCls}
                          value={editHls}
                          onChange={(e) => setEditHls(e.target.value)}
                          placeholder="https://…/index.m3u8"
                        />
                      </div>
                      <div>
                        <label className={labelCls} htmlFor={`edit-provider-${s.id}`}>
                          Fournisseur / régie
                        </label>
                        <input
                          id={`edit-provider-${s.id}`}
                          className={inputCls}
                          value={editProvider}
                          onChange={(e) => setEditProvider(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdate(s)}
                        className="w-full btn-primary text-xs py-2 disabled:opacity-50"
                      >
                        {pending === `edit-${s.id}` ? 'Enregistrement…' : 'Enregistrer les modifications'}
                      </button>
                    </div>
                  )}

                  <div className="mt-auto">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold text-neutral-700">
                        Programmes ({programs.length})
                      </p>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openProgramForm(s.id)}
                          className="text-[11px] font-medium text-primary-600 hover:underline"
                        >
                          {programStreamId === s.id ? 'Fermer' : '+ Ajouter'}
                        </button>
                      )}
                    </div>

                    {programs.length > 0 ? (
                      <div className="space-y-1.5 mb-2">
                        {programs.slice(0, 5).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-start justify-between gap-2 text-xs text-neutral-600 border-b border-neutral-100 pb-1.5"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-neutral-800 truncate">{p.title}</p>
                              <p className="text-[10px] text-neutral-400">
                                {p.is_live ? 'En direct' : formatDate(p.start_at)}
                              </p>
                            </div>
                            {canManage && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteProgram(p)}
                                className="text-[10px] text-red-500 hover:underline disabled:opacity-50 shrink-0"
                                aria-label={`Supprimer le programme ${p.title}`}
                              >
                                Suppr.
                              </button>
                            )}
                          </div>
                        ))}
                        {programs.length > 5 && (
                          <p className="text-[10px] text-neutral-400">
                            + {programs.length - 5} autre(s) programme(s)
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-neutral-400 italic mb-2">Aucun programme.</p>
                    )}

                    {programStreamId === s.id && canManage && (
                      <form
                        onSubmit={(e) => handleAddProgram(e, s)}
                        className="mt-2 p-3 rounded-lg bg-neutral-50 border border-neutral-200 space-y-3"
                      >
                        <div>
                          <label className={labelCls} htmlFor={`p-title-${s.id}`}>
                            Titre du programme *
                          </label>
                          <input
                            id={`p-title-${s.id}`}
                            className={inputCls}
                            value={pTitle}
                            onChange={(e) => setPTitle(e.target.value)}
                            placeholder="Journal du soir"
                            required
                          />
                        </div>
                        <div>
                          <label className={labelCls} htmlFor={`p-desc-${s.id}`}>
                            Description (optionnelle)
                          </label>
                          <textarea
                            id={`p-desc-${s.id}`}
                            className={inputCls}
                            rows={2}
                            value={pDescription}
                            onChange={(e) => setPDescription(e.target.value)}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className={labelCls} htmlFor={`p-start-${s.id}`}>
                              Début *
                            </label>
                            <input
                              id={`p-start-${s.id}`}
                              type="datetime-local"
                              className={inputCls}
                              value={pStart}
                              onChange={(e) => setPStart(e.target.value)}
                              required
                            />
                          </div>
                          <div>
                            <label className={labelCls} htmlFor={`p-end-${s.id}`}>
                              Fin (optionnelle)
                            </label>
                            <input
                              id={`p-end-${s.id}`}
                              type="datetime-local"
                              className={inputCls}
                              value={pEnd}
                              onChange={(e) => setPEnd(e.target.value)}
                            />
                          </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-neutral-700">
                          <input
                            type="checkbox"
                            checked={pIsLive}
                            onChange={(e) => setPIsLive(e.target.checked)}
                          />
                          Programme en direct
                        </label>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full btn-primary text-xs py-2 disabled:opacity-50"
                        >
                          {pending === `program-${s.id}` ? 'Ajout…' : 'Ajouter le programme'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        ) : (
          <div className="md:col-span-2 lg:col-span-3">
            <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-8 text-center">
              <div className="text-3xl mb-3">📺</div>
              <h3 className="font-bold text-neutral-900 mb-2">Aucun flux TV configuré</h3>
              <p className="text-neutral-600 text-sm max-w-xl mx-auto">
                {canManage
                  ? "Cliquez sur « + Ajouter un flux TV » pour créer votre premier flux (nom, flux HLS optionnel) puis ajoutez-y des programmes."
                  : "Aucun flux HLS n'est défini. Un administrateur ou un rédacteur en chef peut en créer depuis cette page."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
