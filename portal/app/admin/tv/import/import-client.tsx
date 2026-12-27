'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { apiFetch, Badge, btnPrimary, btnSecondary, Card, inputCls, labelCls, Notice } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type DiffSample = {
  externalId: string
  channelId: string
  name: string
  countryCode: string | null
  logoUrl: string | null
  categories: string[]
  streamUrl: string
  quality: string | null
  secure: boolean
  labels: string[]
}

type ModifiedSample = {
  existingId: string
  externalId: string
  name: string
  locked: boolean
  changes: { field: string; from: string | null; to: string | null }[]
}

type RemovedSample = { id: string; externalId: string; name: string; locked: boolean }

type ImportReport = {
  mode: string
  jobId: string | null
  status: string
  filters: Record<string, string | undefined>
  totals: {
    catalogChannels: number
    existingImported: number
    selectedForImport: number
    newTargets: number
    modifiedTargets: number
    removedTargets: number
    lockedModified: number
    unchanged: number
  }
  applied: {
    inserted: number
    updated: number
    removedDisabled: number
    removedFlaggedLocked: number
    skippedLocked: number
    errors: number
  }
  newItems: DiffSample[]
  modified: ModifiedSample[]
  removed: RemovedSample[]
  truncated: { newItems: boolean; modified: boolean; removed: boolean }
  facets: {
    countries: { code: string; name: string; count: number }[]
    categories: { slug: string; name_fr: string; count: number }[]
  }
  sourceStats: Record<string, number>
  generatedAt: string
  error: string | null
}

type Job = {
  id: string
  mode: string
  status: string
  started_at: string
  finished_at: string | null
  stats: Record<string, number> | null
  error: string | null
}

export function ImportClient() {
  const [country, setCountry] = useState('')
  const [category, setCategory] = useState('')
  const [language, setLanguage] = useState('')
  const [q, setQ] = useState('')
  const [report, setReport] = useState<ImportReport | null>(null)
  const [running, setRunning] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [jobs, setJobs] = useState<Job[]>([])
  const [facets, setFacets] = useState<ImportReport['facets']>({ countries: [], categories: [] })

  const loadJobs = useCallback(async () => {
    const res = await apiFetch<{ jobs: Job[] }>('/api/admin/tv/import/history?limit=15')
    if (res.ok) setJobs(res.data.jobs ?? [])
  }, [])

  const filters = useMemo(() => {
    const f: Record<string, string> = {}
    if (country) f.country = country
    if (category) f.category = category
    if (language.trim()) f.language = language.trim().toLowerCase()
    if (q.trim()) f.q = q.trim()
    return f
  }, [country, category, language, q])

  const runPreview = useCallback(async () => {
    setRunning('preview')
    setError('')
    setNotice('')
    setSelected(new Set())
    const res = await apiFetch<{ report: ImportReport }>('/api/admin/tv/import', {
      method: 'POST',
      body: JSON.stringify({ mode: 'preview', filters }),
    })
    if (!res.ok) {
      setError(res.data.error || 'Aperçu impossible.')
    } else {
      setReport(res.data.report)
      if (res.data.report.facets.countries.length > 0) setFacets(res.data.report.facets)
      setNotice(
        `Aperçu du ${formatDateTime(res.data.report.generatedAt)} : ${res.data.report.totals.newTargets} nouvelle(s) chaîne(s), ${res.data.report.totals.modifiedTargets} modifiée(s), ${res.data.report.totals.removedTargets} retirée(s) de la source.`
      )
    }
    setRunning(null)
    void loadJobs()
  }, [filters, loadJobs])

  useEffect(() => {
    void loadJobs()
    void runPreview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function runImport(mode: 'selection' | 'full' | 'sync') {
    setError('')
    setNotice('')
    if (mode === 'selection' && selected.size === 0) {
      setError('Cochez au moins une chaîne à importer.')
      return
    }
    if (mode === 'full') {
      const n = report?.totals.newTargets ?? 0
      if (!window.confirm(`Importer tout le résultat filtré ? ${n} nouvelle(s) chaîne(s) seront ajoutées en attente (non publiées).`)) return
    }
    if (mode === 'sync') {
      if (!window.confirm('Lancer la synchronisation maintenant ? Elle met à jour les chaînes iptv-org non verrouillées et signale les chaînes retirées de la source (sans jamais les supprimer ni toucher aux fiches verrouillées).')) return
    }
    setRunning(mode)
    const res = await apiFetch<{ report: ImportReport }>('/api/admin/tv/import', {
      method: 'POST',
      body: JSON.stringify(mode === 'selection' ? { mode, externalIds: Array.from(selected) } : { mode, filters: mode === 'full' ? filters : undefined }),
    })
    if (!res.ok) {
      setError(res.data.error || 'Import impossible.')
    } else {
      const r = res.data.report
      setReport(r)
      if (mode === 'selection') {
        setNotice(
          `Import terminé : ${r.applied.inserted} chaîne(s) ajoutée(s) en attente, ${r.applied.updated} mise(s) à jour` +
            (r.applied.errors > 0 ? `, ${r.applied.errors} erreur(s).` : '.' + (r.error ? ` ${r.error}` : ''))
        )
      } else if (mode === 'full') {
        setNotice(
          `Import complet terminé : ${r.applied.inserted} ajoutée(s), ${r.applied.updated} mise(s) à jour, ${r.applied.removedDisabled} retirée(s) désactivée(s)` +
            (r.applied.errors > 0 ? `, ${r.applied.errors} erreur(s).` : '.' + (r.error ? ` ${r.error}` : ''))
        )
      } else {
        setNotice(
          `Synchronisation terminée (${r.status}) : ${r.applied.inserted} ajoutée(s), ${r.applied.updated} mise(s) à jour, ${r.applied.skippedLocked} fiche(s) verrouillée(s) préservée(s), ${r.applied.removedDisabled} retirée(s) désactivée(s).`
        )
      }
      if (mode === 'selection') setSelected(new Set())
    }
    setRunning(null)
    void loadJobs()
    // Rafraîchit l'aperçu après un import (sans effacer le message de succès)
    const keep = notice
    const preview = await apiFetch<{ report: ImportReport }>('/api/admin/tv/import', { method: 'POST', body: JSON.stringify({ mode: 'preview', filters }) })
    if (preview.ok) {
      setReport(preview.data.report)
      if (preview.data.report.facets.countries.length > 0) setFacets(preview.data.report.facets)
    }
    void keep
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAllVisible() {
    if (!report) return
    const ids = report.newItems.map((i) => i.externalId)
    const allSelected = ids.length > 0 && ids.every((id) => selected.has(id))
    setSelected((prev) => {
      const next = new Set(prev)
      if (allSelected) ids.forEach((id) => next.delete(id))
      else ids.forEach((id) => next.add(id))
      return next
    })
  }

  const countryOptions = facets.countries.length > 0 ? facets.countries : []
  const categoryOptions = facets.categories.length > 0 ? facets.categories : []
  const t = report?.totals

  return (
    <div className="space-y-4">
      <Card title="Filtres du catalogue">
        <div className="grid gap-3 md:grid-cols-5 items-end">
          <div>
            <label className={labelCls} htmlFor="imp-country">Pays</label>
            <select id="imp-country" className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Tous les pays</option>
              {countryOptions.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code}) — {c.count}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="imp-cat">Catégorie</label>
            <select id="imp-cat" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Toutes les catégories</option>
              {categoryOptions.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name_fr} — {c.count}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="imp-lang">Langue (code, ex. fra, hat)</label>
            <input id="imp-lang" className={inputCls} value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="fra" maxLength={3} />
          </div>
          <div>
            <label className={labelCls} htmlFor="imp-q">Recherche</label>
            <input id="imp-q" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom de chaîne" />
          </div>
          <button type="button" className={btnPrimary} onClick={runPreview} disabled={running !== null}>
            {running === 'preview' ? 'Analyse…' : 'Analyser (aperçu)'}
          </button>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          Le catalogue iptv-org est mis en cache 10 minutes. Chaînes indisponibles dans la source : signalées « retirées »
          et jamais supprimées. Les fiches verrouillées (verrouillage éditorial) ne sont jamais modifiées.
        </p>
      </Card>

      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      {report && t && (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-[11px] uppercase font-semibold text-neutral-400">Catalogue total</p>
              <p className="text-2xl font-bold text-neutral-900">{report.sourceStats.retainedChannels ?? t.catalogChannels}</p>
              <p className="text-[11px] text-neutral-500">{report.sourceStats.sourceStreams ?? 0} flux · {report.sourceStats.hlsStreams ?? 0} HLS</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-[11px] uppercase font-semibold text-neutral-400">Déjà importées</p>
              <p className="text-2xl font-bold text-neutral-900">{t.existingImported}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-[11px] uppercase font-semibold text-amber-700">Nouvelles cibles</p>
              <p className="text-2xl font-bold text-amber-900">{t.newTargets}</p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-[11px] uppercase font-semibold text-blue-700">À mettre à jour</p>
              <p className="text-2xl font-bold text-blue-900">{t.modifiedTargets}</p>
              {t.lockedModified > 0 && <p className="text-[11px] text-blue-700">{t.lockedModified} verrouillée(s) ignorée(s)</p>}
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-[11px] uppercase font-semibold text-red-700">Retirées de la source</p>
              <p className="text-2xl font-bold text-red-900">{t.removedTargets}</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-[11px] uppercase font-semibold text-neutral-400">Inchangées</p>
              <p className="text-2xl font-bold text-neutral-900">{t.unchanged}</p>
              <p className="text-[11px] text-neutral-500">Droits pending : non publiées</p>
            </div>
          </div>

          <Card title={`Nouvelles chaînes à importer (${t.newTargets})`}>
            {report.newItems.length === 0 ? (
              <p className="text-sm text-neutral-500">Aucune nouvelle chaîne pour ces critères.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <button type="button" className={btnPrimary} onClick={() => runImport('selection')} disabled={running !== null || selected.size === 0}>
                    {running === 'selection' ? 'Import…' : `Importer la sélection (${selected.size})`}
                  </button>
                  <button type="button" className={btnSecondary} onClick={toggleAllVisible} disabled={running !== null}>
                    {report.newItems.every((i) => selected.has(i.externalId)) ? 'Tout désélectionner' : 'Tout sélectionner (affichées)'}
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => runImport('full')} disabled={running !== null}>
                    {running === 'full' ? 'Import…' : `Importer tout le résultat filtré (${t.newTargets})`}
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => runImport('sync')} disabled={running !== null}>
                    {running === 'sync' ? 'Synchronisation…' : 'Synchroniser maintenant'}
                  </button>
                </div>
                <p className="text-xs text-neutral-500 mb-3">
                  Sélection affichée : {report.newItems.length} / {t.newTargets}
                  {report.truncated.newItems ? ' — affinez les filtres (pays, catégorie) pour cibler les autres.' : ''}. Les
                  chaînes importées sont créées en attente, avec droits en attente.
                </p>
                <div className="max-h-[28rem] overflow-y-auto border border-neutral-200 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-neutral-50">
                      <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                        <th className="py-2 px-3 w-8" />
                        <th className="py-2 px-2">Chaîne</th>
                        <th className="py-2 px-2">Pays</th>
                        <th className="py-2 px-2">Catégories</th>
                        <th className="py-2 px-2">Flux</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.newItems.map((item) => (
                        <tr key={item.externalId} className="border-b border-neutral-100 last:border-0">
                          <td className="py-2 px-3 align-top">
                            <input type="checkbox" className="h-4 w-4 accent-primary-500" checked={selected.has(item.externalId)} onChange={() => toggle(item.externalId)} />
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              {item.logoUrl ? <img src={item.logoUrl} alt="" className="h-8 w-8 object-contain rounded bg-neutral-50 border border-neutral-100" /> : <div className="h-8 w-8 rounded bg-neutral-100" />}
                              <div>
                                <p className="font-semibold text-neutral-900">{item.name}</p>
                                <p className="text-[11px] text-neutral-400">{item.channelId}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-neutral-600">{item.countryCode ?? '—'}</td>
                          <td className="py-2 px-2 text-xs text-neutral-500">{item.categories.join(', ')}</td>
                          <td className="py-2 px-2 text-xs">
                            <span className={item.secure ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>{item.secure ? 'HTTPS' : 'HTTP'}</span>
                            {item.quality ? ` · ${item.quality}` : ''}
                            {item.labels.length > 0 ? ` · ${item.labels.join(', ')}` : ''}
                            <p className="text-[11px] text-neutral-400 truncate max-w-xs">{item.streamUrl}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          {report.modified.length > 0 && (
            <Card title={`Chaînes existantes modifiées (${t.modifiedTargets})`}>
              <ul className="divide-y divide-neutral-100 text-sm max-h-72 overflow-y-auto">
                {report.modified.map((m) => (
                  <li key={m.externalId} className="py-2">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/tv/channels/${m.existingId}`} className="font-semibold text-neutral-900 hover:text-primary-600">
                        {m.name}
                      </Link>
                      {m.locked && <Badge value="locked" label="verrouillée — préservée" />}
                    </div>
                    <p className="text-xs text-neutral-500">
                      {m.changes.map((c) => `${c.field}: ${c.from ?? '∅'} → ${c.to ?? '∅'}`).join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {report.removed.length > 0 && (
            <Card title={`Chaînes retirées du catalogue source (${t.removedTargets})`}>
              <p className="text-xs text-neutral-500 mb-2">
                Elles ne seront jamais supprimées : lors d’un import/sync elles sont désactivées et marquées « retirées » (les fiches verrouillées sont seulement signalées).
              </p>
              <ul className="divide-y divide-neutral-100 text-sm max-h-60 overflow-y-auto">
                {report.removed.map((r) => (
                  <li key={r.externalId} className="py-1.5 flex items-center justify-between gap-2">
                    <Link href={`/admin/tv/channels/${r.id}`} className="text-neutral-800 hover:text-primary-600">
                      {r.name} <span className="text-[11px] text-neutral-400">({r.externalId})</span>
                    </Link>
                    {r.locked && <Badge value="locked" label="verrouillée" />}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <Card title="Derniers jobs d’import">
        {jobs.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucun job enregistré.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">Statut</th>
                  <th className="py-2 pr-3">Résultat</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-b border-neutral-100 last:border-0">
                    <td className="py-2 pr-3 text-neutral-600 whitespace-nowrap">{formatDateTime(j.started_at)}</td>
                    <td className="py-2 pr-3">{j.mode}</td>
                    <td className="py-2 pr-3">
                      <Badge value={j.status} label={j.status} />
                    </td>
                    <td className="py-2 pr-3 text-xs text-neutral-600">
                      {j.mode === 'preview'
                        ? `aperçu · ${j.stats?.newTargets ?? 0} nouvelle(s), ${j.stats?.modifiedTargets ?? 0} modifiée(s)`
                        : `+${j.stats?.inserted ?? 0} · ${j.stats?.updated ?? 0} maj · ${j.stats?.removedDisabled ?? 0} retirées · ${j.stats?.errors ?? 0} err.`}
                      {j.error ? ` — ${j.error}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
