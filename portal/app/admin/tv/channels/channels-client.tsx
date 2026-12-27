'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, Badge, btnSecondary, btnSmall, inputCls, Notice, RIGHTS_LABELS, STATUS_LABELS } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type Row = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  provider: string
  country_code: string | null
  categories: string[]
  status: string
  is_active: boolean
  is_live: boolean
  is_official: boolean
  is_featured: boolean
  last_checked_at: string | null
  last_check_ok: boolean | null
  consecutive_failures: number
  hls_url?: string | null
  tv_rights?: { rights_status?: string } | { rights_status?: string }[] | null
}

function rightsOf(row: Row): string {
  const r = row.tv_rights
  if (!r) return 'pending'
  const obj = Array.isArray(r) ? r[0] : r
  return obj?.rights_status ?? 'pending'
}

export function ChannelsClient() {
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [rights, setRights] = useState('')
  const [provider, setProvider] = useState('')
  const [country, setCountry] = useState('')
  const [sort, setSort] = useState('created')
  const [appliedQ, setAppliedQ] = useState('')

  const load = useCallback(
    async (targetPage: number) => {
      setLoading(true)
      setError('')
      const params = new URLSearchParams({ page: String(targetPage), pageSize: '25', sort })
      if (appliedQ.trim()) params.set('q', appliedQ.trim())
      if (status) params.set('status', status)
      if (rights) params.set('rights', rights)
      if (provider.trim()) params.set('provider', provider.trim())
      if (country.trim()) params.set('country', country.trim().toUpperCase())
      const res = await apiFetch<{ items: Row[]; total: number; totalPages: number; page: number }>(`/api/admin/tv/channels?${params.toString()}`)
      if (!res.ok) {
        setError(res.data.error || 'Chargement impossible.')
        setRows([])
      } else {
        setRows(res.data.items ?? [])
        setTotal(res.data.total ?? 0)
        setTotalPages(res.data.totalPages ?? 1)
        setPage(res.data.page ?? targetPage)
      }
      setLoading(false)
    },
    [appliedQ, status, rights, provider, country, sort]
  )

  useEffect(() => {
    void load(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, appliedQ, status, rights, provider, country, sort])

  function applyFilters(e: React.FormEvent) {
    e.preventDefault()
    setPage(1)
    setAppliedQ(q)
  }

  async function quickPatch(row: Row, label: string, payload: Record<string, unknown>, okMessage: string) {
    setBusy(`${row.id}:${label}`)
    setError('')
    setNotice('')
    const res = await apiFetch(`/api/admin/tv/channels/${row.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    if (!res.ok) setError(`${row.name} : ${res.data.error || 'action impossible.'}`)
    else setNotice(okMessage)
    setBusy(null)
    await load(page)
  }

  async function checkNow(row: Row) {
    setBusy(`${row.id}:check`)
    setError('')
    setNotice('')
    const res = await apiFetch<{ summary: { results: { available: boolean; error: string | null; segmentsFound: number; httpStatus: number | null; responseMs: number }[] } }>(
      '/api/admin/tv/monitor',
      { method: 'POST', body: JSON.stringify({ streamIds: [row.id] }) }
    )
    if (!res.ok) {
      setError(`${row.name} : ${res.data.error || 'vérification impossible.'}`)
    } else {
      const r = res.data.summary.results[0]
      if (r?.available) setNotice(`${row.name} : flux disponible (HTTP ${r.httpStatus ?? '—'}, ${r.segmentsFound} segment(s), ${r.responseMs} ms).`)
      else setError(`${row.name} : flux indisponible — ${r?.error || 'erreur inconnue'}`)
    }
    setBusy(null)
    await load(page)
  }

  return (
    <div className="space-y-4">
      <form onSubmit={applyFilters} className="bg-white border border-neutral-200 rounded-xl shadow-sm p-4 grid gap-3 md:grid-cols-7 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Recherche</label>
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou slug" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Statut</label>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Droits</label>
          <select className={inputCls} value={rights} onChange={(e) => setRights(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(RIGHTS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Fournisseur</label>
          <select className={inputCls} value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="">Tous</option>
            <option value="manual">manual</option>
            <option value="iptv-org">iptv-org</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Pays</label>
          <input className={inputCls} value={country} onChange={(e) => setCountry(e.target.value.slice(0, 2))} placeholder="HT" maxLength={2} />
        </div>
        <div className="flex gap-2">
          <select className={inputCls} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Tri">
            <option value="created">Plus récentes</option>
            <option value="name">Nom A→Z</option>
            <option value="checked">Contrôle récent</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-sm font-semibold">
            Filtrer
          </button>
        </div>
      </form>

      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between text-sm text-neutral-600">
          <span>
            {loading ? 'Chargement…' : `${total} chaîne(s)`} · page {page}/{totalPages}
          </span>
          <div className="flex gap-2">
            <button type="button" className={btnSmall} disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              ← Précédent
            </button>
            <button type="button" className={btnSmall} disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
              Suivant →
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200 bg-neutral-50">
                <th className="py-2.5 px-4">Chaîne</th>
                <th className="py-2.5 px-3">Pays</th>
                <th className="py-2.5 px-3">Statut</th>
                <th className="py-2.5 px-3">Droits</th>
                <th className="py-2.5 px-3">Dernier contrôle</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                    Aucune chaîne ne correspond à ces critères.
                  </td>
                </tr>
              )}
              {rows.map((row) => {
                const rStatus = rightsOf(row)
                const publishable = row.is_official || rStatus === 'confirmed' || rStatus === 'public_domain'
                const published = row.is_active && row.status === 'online'
                return (
                  <tr key={row.id} className="border-b border-neutral-100 last:border-0 align-top">
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5">
                        {row.logo_url ? (
                          <img src={row.logo_url} alt="" className="h-9 w-9 object-contain rounded bg-neutral-50 border border-neutral-100 shrink-0" />
                        ) : (
                          <div className="h-9 w-9 rounded bg-neutral-100 shrink-0 flex items-center justify-center text-[10px] text-neutral-400 font-semibold">TV</div>
                        )}
                        <div className="min-w-0">
                          <Link href={`/admin/tv/channels/${row.id}`} className="font-semibold text-neutral-900 hover:text-primary-600">
                            {row.name}
                          </Link>
                          <p className="text-[11px] text-neutral-500">
                            {row.slug} · {row.provider}
                            {row.is_official ? ' · officielle' : ''}
                            {row.is_live ? ' · direct' : ''}
                            {row.is_featured ? ' · à la une' : ''}
                          </p>
                          {row.categories.length > 0 && <p className="text-[11px] text-neutral-400 truncate max-w-xs">{row.categories.join(', ')}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-neutral-700">{row.country_code ?? '—'}</td>
                    <td className="py-3 px-3">
                      <Badge value={row.status} label={STATUS_LABELS[row.status] ?? row.status} />
                      {row.is_active && <p className="text-[11px] text-neutral-400 mt-1">active</p>}
                    </td>
                    <td className="py-3 px-3">
                      <Badge value={rStatus} label={RIGHTS_LABELS[rStatus] ?? rStatus} />
                    </td>
                    <td className="py-3 px-3 text-xs text-neutral-600">
                      {row.last_checked_at ? (
                        <>
                          <span className={row.last_check_ok ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                            {row.last_check_ok ? 'OK' : 'Échec'}
                          </span>
                          <br />
                          {formatDateTime(row.last_checked_at)}
                          {row.consecutive_failures > 0 ? ` · ${row.consecutive_failures} échec(s)` : ''}
                        </>
                      ) : (
                        <span className="text-neutral-400">Jamais vérifié</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Link href={`/admin/tv/channels/${row.id}`} className={btnSmall}>
                          Modifier
                        </Link>
                        <button type="button" className={btnSmall} onClick={() => checkNow(row)} disabled={busy !== null}>
                          {busy === `${row.id}:check` ? '…' : 'Vérifier'}
                        </button>
                        {!published && publishable && row.hls_url && (
                          <button
                            type="button"
                            className={btnSmall}
                            onClick={() => quickPatch(row, 'pub', { is_active: true, status: 'online' }, `${row.name} publiée (en ligne).`)}
                            disabled={busy !== null}
                          >
                            Publier
                          </button>
                        )}
                        {published && (
                          <button
                            type="button"
                            className={btnSmall}
                            onClick={() => quickPatch(row, 'unpub', { is_active: false, is_live: false, status: 'offline' }, `${row.name} dépubliée.`)}
                            disabled={busy !== null}
                          >
                            Dépublier
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
