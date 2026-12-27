'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, Badge, btnPrimary, btnSmall, inputCls, Notice, RIGHTS_LABELS, STATUS_LABELS } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type Row = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  provider: string
  country_code: string | null
  status: string
  is_active: boolean
  is_official: boolean
  hls_url?: string | null
  last_check_ok: boolean | null
  last_checked_at: string | null
  tv_rights?: { rights_status?: string } | { rights_status?: string }[] | null
}

function rightsOf(row: Row): string {
  const r = row.tv_rights
  if (!r) return 'pending'
  const obj = Array.isArray(r) ? r[0] : r
  return obj?.rights_status ?? 'pending'
}

const STATUS_VALUES = Object.keys(RIGHTS_LABELS)
const VALID = new Set(['confirmed', 'public_domain'])

export function RightsClient({ initialStatus }: { initialStatus: string }) {
  const [status, setStatus] = useState(initialStatus)
  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [choice, setChoice] = useState<Record<string, string>>({})
  const [publish, setPublish] = useState<Record<string, boolean>>({})

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ rights: status, page: String(page), pageSize: '25', sort: 'name' })
    if (appliedQ.trim()) params.set('q', appliedQ.trim())
    const res = await apiFetch<{ items: Row[]; total: number; totalPages: number }>(`/api/admin/tv/channels?${params.toString()}`)
    if (!res.ok) {
      setError(res.data.error || 'Chargement impossible.')
      setRows([])
    } else {
      setRows(res.data.items ?? [])
      setTotal(res.data.total ?? 0)
      setTotalPages(res.data.totalPages ?? 1)
    }
    setLoading(false)
  }, [status, page, appliedQ])

  useEffect(() => {
    setChoice({})
    setPublish({})
    void load()
  }, [load])

  async function validateRight(row: Row) {
    const next = choice[row.id] ?? rightsOf(row)
    const shouldPublish = (publish[row.id] ?? false) && (VALID.has(next) || row.is_official)
    if (shouldPublish && row.last_check_ok === false && !window.confirm('Le dernier contrôle de ce flux a échoué. Publier quand même ?')) return
    if (!VALID.has(next) && !window.confirm(`Passer les droits en « ${RIGHTS_LABELS[next]} » ? La chaîne sera dépubliée si nécessaire.`)) return
    setBusy(row.id)
    setError('')
    setNotice('')
    const res = await apiFetch('/api/admin/tv/rights/validate', {
      method: 'POST',
      body: JSON.stringify({ stream_id: row.id, rights_status: next, publish: shouldPublish }),
    })
    if (!res.ok) setError(`${row.name} : ${res.data.error || 'validation impossible.'}`)
    else {
      setNotice(
        shouldPublish
          ? `${row.name} : droits « ${RIGHTS_LABELS[next]} » enregistrés et chaîne publiée.`
          : `${row.name} : droits mis à jour (${RIGHTS_LABELS[next]}).`
      )
    }
    setBusy(null)
    await load()
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1">Statut des droits</label>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_VALUES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setPage(1)
                  setStatus(s)
                }}
                className={
                  status === s
                    ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-500 text-white'
                    : 'px-3 py-1.5 rounded-lg text-xs font-semibold border border-neutral-300 text-neutral-700 hover:bg-neutral-50'
                }
              >
                {RIGHTS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
        <form
          className="flex items-end gap-2 ml-auto"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setAppliedQ(q)
          }}
        >
          <div>
            <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1" htmlFor="rights-q">
              Recherche
            </label>
            <input id="rights-q" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou slug" />
          </div>
          <button type="submit" className={btnPrimary}>
            Rechercher
          </button>
        </form>
      </div>

      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between text-sm text-neutral-600">
          <span>{loading ? 'Chargement…' : `${total} chaîne(s) avec le statut « ${RIGHTS_LABELS[status]} »`} · page {page}/{totalPages}</span>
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
                <th className="py-2.5 px-3">Statut / contrôle</th>
                <th className="py-2.5 px-3">Nouveau statut des droits</th>
                <th className="py-2.5 px-3 text-right">Validation</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-neutral-500">
                    Aucune chaîne dans cette catégorie.
                  </td>
                </tr>
              )}
              {rows.map((row) => {
                const current = rightsOf(row)
                const next = choice[row.id] ?? current
                const validNext = VALID.has(next) || row.is_official
                return (
                  <tr key={row.id} className="border-b border-neutral-100 last:border-0 align-top">
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5">
                        {row.logo_url ? (
                          <img src={row.logo_url} alt="" className="h-9 w-9 object-contain rounded bg-neutral-50 border border-neutral-100 shrink-0" />
                        ) : (
                          <div className="h-9 w-9 rounded bg-neutral-100 shrink-0 flex items-center justify-center text-[10px] text-neutral-400 font-semibold">TV</div>
                        )}
                        <div>
                          <Link href={`/admin/tv/channels/${row.id}`} className="font-semibold text-neutral-900 hover:text-primary-600">
                            {row.name}
                          </Link>
                          <p className="text-[11px] text-neutral-500">
                            {row.provider} · {row.country_code ?? 'pays n.c.'} · {row.slug}
                            {row.is_official ? ' · officielle' : ''}
                          </p>
                          <Link href={`/admin/tv/channels/${row.id}`} className="text-[11px] text-primary-600 hover:underline">
                            Détails, justificatif, notes →
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <Badge value={current} label={RIGHTS_LABELS[current] ?? current} />
                      <p className="text-xs text-neutral-600 mt-1">
                        {STATUS_LABELS[row.status] ?? row.status}
                        {row.is_active ? ' · active' : ''}
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {row.last_checked_at
                          ? `contrôle ${row.last_check_ok ? 'OK' : 'échoué'} · ${formatDateTime(row.last_checked_at)}`
                          : 'flux jamais vérifié'}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        className={inputCls}
                        aria-label={`Nouveau statut des droits pour ${row.name}`}
                        value={next}
                        onChange={(e) => setChoice((prev) => ({ ...prev, [row.id]: e.target.value }))}
                      >
                        {STATUS_VALUES.map((s) => (
                          <option key={s} value={s}>
                            {RIGHTS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                      <label className="mt-2 flex items-center gap-2 text-xs text-neutral-700">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary-500"
                          checked={publish[row.id] ?? false}
                          disabled={!validNext}
                          onChange={(e) => setPublish((prev) => ({ ...prev, [row.id]: e.target.checked }))}
                        />
                        Publier aussi (actif + en ligne)
                      </label>
                      {!validNext && <p className="text-[11px] text-neutral-400 mt-1">Publication impossible sans droits validés.</p>}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button type="button" className={btnSmall} onClick={() => validateRight(row)} disabled={busy !== null || (next === current && !(publish[row.id] ?? false))}>
                        {busy === row.id ? '…' : 'Valider'}
                      </button>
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
