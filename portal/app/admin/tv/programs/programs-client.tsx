'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, Badge, btnDanger, btnPrimary, btnSecondary, btnSmall, Card, inputCls, labelCls, Notice } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type ChannelOpt = { id: string; name: string; slug: string; is_official: boolean; provider: string; status: string }

type Program = {
  id: string
  stream_id: string | null
  title: string
  description: string | null
  cover_image_url: string | null
  start_at: string
  end_at: string | null
  is_live: boolean
  is_replay: boolean
  source: string
  external_id: string | null
  is_published: boolean
  is_direct: boolean
  stream?: { id: string; name: string; slug: string; is_official?: boolean } | null
}

type EpgSource = {
  id: string
  name: string
  url: string
  country_code: string | null
  is_enabled: boolean
  last_import_at: string | null
  last_status: string | null
  last_error: string | null
  last_program_count: number
}

type EpgSummary = {
  sourceName: string
  fetchedBytes: number
  xmlChannels: number
  xmlProgrammes: number
  matchedChannels: number
  matchedStreams: number
  inserted: number
  skippedUnmatched: number
  skippedOutOfWindow: number
  truncated: boolean
  error: string | null
}

function localInputValue(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function haitiDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', {
    timeZone: 'America/Port-au-Prince',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type ProgramForm = {
  id: string | null
  stream_id: string
  title: string
  description: string
  cover_image_url: string
  start_at: string
  end_at: string
  is_live: boolean
  is_replay: boolean
  is_published: boolean
  is_direct: boolean
}

const EMPTY_PROGRAM: ProgramForm = {
  id: null,
  stream_id: '',
  title: '',
  description: '',
  cover_image_url: '',
  start_at: '',
  end_at: '',
  is_live: false,
  is_replay: false,
  is_published: true,
  is_direct: false,
}

export function ProgramsClient() {
  const [channels, setChannels] = useState<ChannelOpt[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const [filterChannel, setFilterChannel] = useState('')
  const [filterUpcoming, setFilterUpcoming] = useState(false)
  const [filterQ, setFilterQ] = useState('')

  const [form, setForm] = useState<ProgramForm>(EMPTY_PROGRAM)
  const [showForm, setShowForm] = useState(false)

  const [sources, setSources] = useState<EpgSource[]>([])
  const [srcName, setSrcName] = useState('')
  const [srcUrl, setSrcUrl] = useState('')
  const [srcCountry, setSrcCountry] = useState('HT')
  const [epgSummary, setEpgSummary] = useState<EpgSummary | null>(null)

  const loadChannels = useCallback(async () => {
    const res = await apiFetch<{ channels: ChannelOpt[] }>('/api/admin/tv/channels/options')
    if (res.ok) setChannels(res.data.channels ?? [])
  }, [])

  const loadPrograms = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ limit: '200' })
    if (filterChannel) params.set('streamId', filterChannel)
    if (filterUpcoming) params.set('upcoming', '1')
    if (filterQ.trim()) params.set('q', filterQ.trim())
    const res = await apiFetch<{ programs: Program[] }>(`/api/admin/tv/programs?${params.toString()}`)
    if (!res.ok) setError(res.data.error || 'Chargement des programmes impossible.')
    else setPrograms(res.data.programs ?? [])
    setLoading(false)
  }, [filterChannel, filterUpcoming, filterQ])

  const loadSources = useCallback(async () => {
    const res = await apiFetch<{ sources: EpgSource[] }>('/api/admin/tv/epg')
    if (res.ok) setSources(res.data.sources ?? [])
  }, [])

  useEffect(() => {
    void loadChannels()
    void loadSources()
  }, [loadChannels, loadSources])

  useEffect(() => {
    void loadPrograms()
  }, [loadPrograms])

  const channelName = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of channels) map.set(c.id, c.name)
    return map
  }, [channels])

  // Ouvre le formulaire prérempli sur la chaîne filtrée
  function openNew() {
    setForm({ ...EMPTY_PROGRAM, stream_id: filterChannel || '' })
    setShowForm(true)
    setError('')
    setNotice('')
  }

  function openEdit(p: Program) {
    setForm({
      id: p.id,
      stream_id: p.stream_id ?? '',
      title: p.title,
      description: p.description ?? '',
      cover_image_url: p.cover_image_url ?? '',
      start_at: localInputValue(p.start_at),
      end_at: localInputValue(p.end_at),
      is_live: p.is_live,
      is_replay: p.is_replay,
      is_published: p.is_published,
      is_direct: p.is_direct,
    })
    setShowForm(true)
    setError('')
    setNotice('')
  }

  async function saveProgram(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!form.stream_id) return setError('Sélectionnez une chaîne.')
    if (!form.title.trim()) return setError('Le titre est obligatoire.')
    if (!form.start_at || !form.end_at) return setError('Les dates de début et de fin sont obligatoires.')
    const startIso = new Date(form.start_at)
    const endIso = new Date(form.end_at)
    if (Number.isNaN(startIso.getTime()) || Number.isNaN(endIso.getTime())) return setError('Dates invalides.')
    if (endIso.getTime() <= startIso.getTime()) return setError('La fin doit être postérieure au début.')
    setBusy('save-program')
    const payload = {
      stream_id: form.stream_id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      cover_image_url: form.cover_image_url.trim() || null,
      start_at: startIso.toISOString(),
      end_at: endIso.toISOString(),
      is_live: form.is_live,
      is_replay: form.is_replay,
      is_published: form.is_published,
      is_direct: form.is_direct || form.is_live,
    }
    const res = form.id
      ? await apiFetch(`/api/admin/tv/programs/${form.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : await apiFetch('/api/admin/tv/programs', { method: 'POST', body: JSON.stringify(payload) })
    if (!res.ok) setError(res.data.error || 'Enregistrement impossible.')
    else {
      setNotice(form.id ? 'Programme mis à jour.' : 'Programme créé.')
      setShowForm(false)
      setForm(EMPTY_PROGRAM)
      await loadPrograms()
    }
    setBusy(null)
  }

  async function removeProgram(p: Program) {
    if (!window.confirm(`Supprimer le programme « ${p.title} » ?`)) return
    setBusy(`del-${p.id}`)
    setError('')
    const res = await apiFetch(`/api/admin/tv/programs/${p.id}`, { method: 'DELETE' })
    if (!res.ok) setError(res.data.error || 'Suppression impossible.')
    else setNotice('Programme supprimé.')
    setBusy(null)
    await loadPrograms()
  }

  async function quickToggle(p: Program, field: 'is_published' | 'is_direct' | 'is_live') {
    setBusy(`${field}-${p.id}`)
    setError('')
    const res = await apiFetch(`/api/admin/tv/programs/${p.id}`, { method: 'PATCH', body: JSON.stringify({ [field]: !p[field] }) })
    if (!res.ok) setError(res.data.error || 'Modification impossible.')
    setBusy(null)
    await loadPrograms()
  }

  async function importSource(body: Record<string, unknown>, key: string) {
    setBusy(key)
    setError('')
    setNotice('')
    setEpgSummary(null)
    const res = await apiFetch<{ summary: EpgSummary }>('/api/admin/tv/epg', { method: 'POST', body: JSON.stringify(body) })
    if (!res.ok) setError(res.data.error || 'Import EPG impossible.')
    else {
      setEpgSummary(res.data.summary)
      setNotice(`Guide « ${res.data.summary.sourceName} » importé : ${res.data.summary.inserted} programme(s) inséré(s).`)
      if (key === 'new-source') {
        setSrcName('')
        setSrcUrl('')
      }
    }
    setBusy(null)
    await Promise.all([loadSources(), loadPrograms()])
  }

  async function removeSource(s: EpgSource) {
    if (!window.confirm(`Supprimer la source EPG « ${s.name} » et tous ses programmes importés ?`)) return
    setBusy(`delsrc-${s.id}`)
    setError('')
    const res = await apiFetch(`/api/admin/tv/epg?id=${s.id}`, { method: 'DELETE' })
    if (!res.ok) setError(res.data.error || 'Suppression impossible.')
    else setNotice('Source EPG supprimée.')
    setBusy(null)
    await Promise.all([loadSources(), loadPrograms()])
  }

  return (
    <div className="space-y-5">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <Card
        title="Programmes"
        className="!p-0 overflow-hidden"
      >
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-end gap-3">
          <div className="w-64">
            <label className={labelCls} htmlFor="prog-channel">Chaîne</label>
            <select id="prog-channel" className={inputCls} value={filterChannel} onChange={(e) => setFilterChannel(e.target.value)}>
              <option value="">Toutes les chaînes</option>
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_official ? ' (officielle)' : ''} — {c.provider}
                </option>
              ))}
            </select>
          </div>
          <div className="w-48">
            <label className={labelCls} htmlFor="prog-q">Recherche titre</label>
            <input id="prog-q" className={inputCls} value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Titre…" />
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-700 pb-2">
            <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={filterUpcoming} onChange={(e) => setFilterUpcoming(e.target.checked)} />
            À venir / en cours uniquement
          </label>
          <button type="button" className={btnPrimary} onClick={openNew}>
            + Nouveau programme
          </button>
        </div>

        {showForm && (
          <form onSubmit={saveProgram} className="p-4 border-b border-neutral-200 bg-neutral-50 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-neutral-900">{form.id ? 'Modifier le programme' : 'Nouveau programme manuel'}</h3>
              <button type="button" className={btnSmall} onClick={() => setShowForm(false)}>
                Fermer
              </button>
            </div>
            {form.id && <p className="text-xs text-neutral-500">Heures saisies et affichées dans le fuseau local du navigateur. Le site public affiche l’heure d’Haïti (UTC-5).</p>}
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className={labelCls} htmlFor="pf-channel">Chaîne *</label>
                <select id="pf-channel" className={inputCls} value={form.stream_id} onChange={(e) => setForm({ ...form, stream_id: e.target.value })} required>
                  <option value="">— Choisir —</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.is_official ? ' (officielle)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelCls} htmlFor="pf-title">Titre *</label>
                <input id="pf-title" className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="pf-start">Début *</label>
                <input id="pf-start" type="datetime-local" className={inputCls} value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="pf-end">Fin *</label>
                <input id="pf-end" type="datetime-local" className={inputCls} value={form.end_at} onChange={(e) => setForm({ ...form, end_at: e.target.value })} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="pf-cover">Image de couverture (URL)</label>
                <input id="pf-cover" className={inputCls} value={form.cover_image_url} onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })} placeholder="https://…" />
              </div>
              <div className="md:col-span-3">
                <label className={labelCls} htmlFor="pf-desc">Description</label>
                <textarea id="pf-desc" className={inputCls} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} />
              </div>
            </div>
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
                Publié
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={form.is_live} onChange={(e) => setForm({ ...form, is_live: e.target.checked, is_direct: e.target.checked || form.is_direct })} />
                En direct
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={form.is_direct} onChange={(e) => setForm({ ...form, is_direct: e.target.checked })} />
                Émission de direct (is_direct)
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={form.is_replay} onChange={(e) => setForm({ ...form, is_replay: e.target.checked })} />
                Rediffusion / replay
              </label>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary} disabled={busy === 'save-program'}>
                {busy === 'save-program' ? 'Enregistrement…' : form.id ? 'Enregistrer' : 'Créer le programme'}
              </button>
              <button type="button" className={btnSecondary} onClick={() => setShowForm(false)}>
                Annuler
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200 bg-neutral-50">
                <th className="py-2.5 px-4">Programme</th>
                <th className="py-2.5 px-3">Chaîne</th>
                <th className="py-2.5 px-3">Horaires (heure d’Haïti)</th>
                <th className="py-2.5 px-3">État</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-neutral-500">
                    Chargement…
                  </td>
                </tr>
              )}
              {!loading && programs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                    Aucun programme. Créez un programme manuel ou importez un guide XMLTV ci-dessous.
                  </td>
                </tr>
              )}
              {programs.map((p) => (
                <tr key={p.id} className="border-b border-neutral-100 last:border-0 align-top">
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-neutral-900">{p.title}</p>
                    {p.description && <p className="text-xs text-neutral-500 line-clamp-2 max-w-md">{p.description}</p>}
                    <p className="text-[11px] text-neutral-400">source : {p.source === 'epg' ? 'EPG' : 'manuelle'}</p>
                  </td>
                  <td className="py-2.5 px-3 text-neutral-700">{p.stream?.name ?? channelName.get(p.stream_id ?? '') ?? '—'}</td>
                  <td className="py-2.5 px-3 text-xs text-neutral-600 whitespace-nowrap">
                    {haitiDateTime(p.start_at)}
                    <br />→ {haitiDateTime(p.end_at)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap gap-1">
                      {p.is_published ? <Badge value="online" label="publié" /> : <Badge value="disabled" label="brouillon" />}
                      {p.is_live && <Badge value="critical" label="direct" />}
                      {p.is_direct && <Badge value="info" label="émission direct" />}
                      {p.is_replay && <Badge value="pending" label="replay" />}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    {p.source === 'manual' ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button type="button" className={btnSmall} onClick={() => quickToggle(p, 'is_published')} disabled={busy !== null}>
                          {p.is_published ? 'Dépublier' : 'Publier'}
                        </button>
                        <button type="button" className={btnSmall} onClick={() => openEdit(p)} disabled={busy !== null}>
                          Modifier
                        </button>
                        <button type="button" className={btnSmall} onClick={() => removeProgram(p)} disabled={busy !== null}>
                          Supprimer
                        </button>
                      </div>
                    ) : (
                      <p className="text-right text-[11px] text-neutral-400">géré par l’import EPG</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Guide EPG (XMLTV)">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-800 mb-2">Ajouter et importer une source</h3>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!srcName.trim() || !srcUrl.trim()) {
                  setError('Nom et URL du guide XMLTV obligatoires.')
                  return
                }
                void importSource({ name: srcName.trim(), url: srcUrl.trim(), country_code: srcCountry.trim().toUpperCase() || undefined }, 'new-source')
              }}
            >
              <div>
                <label className={labelCls} htmlFor="epg-name">Nom de la source</label>
                <input id="epg-name" className={inputCls} value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder="Guide XMLTV — Haïti" maxLength={120} />
              </div>
              <div>
                <label className={labelCls} htmlFor="epg-url">URL du fichier XMLTV (.xml / .xml.gz non pris en charge)</label>
                <input id="epg-url" className={inputCls} value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} placeholder="https://exemple.tv/guide.xml" />
              </div>
              <div className="w-32">
                <label className={labelCls} htmlFor="epg-country">Pays (optionnel)</label>
                <input id="epg-country" className={inputCls} value={srcCountry} onChange={(e) => setSrcCountry(e.target.value.slice(0, 2).toUpperCase())} placeholder="HT" maxLength={2} />
              </div>
              <button type="submit" className={btnPrimary} disabled={busy !== null}>
                {busy === 'new-source' ? 'Téléchargement et analyse…' : 'Créer la source et importer'}
              </button>
              <p className="text-xs text-neutral-500">
                L’URL est téléchargée côté serveur avec protection SSRF (HTTPS/HTTP public uniquement, redirections
                revalidées), 15 Mo max, 25 000 programmes max. Les programmes sont associés aux chaînes par{' '}
                <code>epg_channel_id</code>, puis par slug, puis par nom. Les horaires sans décalage utilisent le fuseau
                défini dans Paramètres.
              </p>
            </form>

            {epgSummary && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-semibold mb-1">Dernier import : {epgSummary.sourceName}</p>
                <p>
                  {epgSummary.xmlChannels} chaîne(s) XML · {epgSummary.xmlProgrammes} programme(s) XML ·{' '}
                  {epgSummary.matchedChannels} correspondance(s) · {epgSummary.matchedStreams} flux ciblé(s)
                </p>
                <p>
                  {epgSummary.inserted} inséré(s) · {epgSummary.skippedUnmatched} sans correspondance ·{' '}
                  {epgSummary.skippedOutOfWindow} hors fenêtre (J-6h → J+9) · {(epgSummary.fetchedBytes / 1024).toFixed(0)} Ko
                  {epgSummary.truncated ? ' · tronqué' : ''}
                </p>
                {epgSummary.error && <p className="text-red-700 mt-1">{epgSummary.error}</p>}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-neutral-800 mb-2">Sources enregistrées</h3>
            {sources.length === 0 ? (
              <p className="text-sm text-neutral-500">Aucune source EPG enregistrée.</p>
            ) : (
              <ul className="space-y-2">
                {sources.map((s) => (
                  <li key={s.id} className="border border-neutral-200 rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-900 text-sm">{s.name}</p>
                        <p className="text-[11px] text-neutral-500 break-all">{s.url}</p>
                        <p className="text-xs text-neutral-600 mt-1">
                          Dernier import : {s.last_import_at ? formatDateTime(s.last_import_at) : 'jamais'} ·{' '}
                          {s.last_status ? <Badge value={s.last_status} label={s.last_status} /> : null} · {s.last_program_count} programme(s)
                        </p>
                        {s.last_error && <p className="text-xs text-red-700 mt-1">{s.last_error}</p>}
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button type="button" className={btnSmall} onClick={() => importSource({ source_id: s.id }, s.id)} disabled={busy !== null}>
                          {busy === s.id ? 'Import…' : 'Relancer'}
                        </button>
                        <button type="button" className={btnSmall} onClick={() => removeSource(s)} disabled={busy !== null}>
                          Supprimer
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
