'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, Badge, btnPrimary, btnSecondary, Card, inputCls, Notice } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type ResultRow = {
  streamId: string
  name: string
  slug: string
  available: boolean
  httpStatus: number | null
  responseMs: number
  segmentsFound: number
  manifestValid: boolean
  error: string | null
  statusBefore: string
  statusAfter: string
  consecutiveFailures: number
  incident: 'none' | 'opened' | 'escalated' | 'resolved'
}

type Summary = {
  checked: number
  ok: number
  failed: number
  recovered: number
  markedOffline: number
  markedInvalid: number
  incidentsOpened: number
  incidentsEscalated: number
  incidentsResolved: number
  results: ResultRow[]
  startedAt: string
  finishedAt: string
}

type CheckRow = {
  id: number
  checked_at: string
  check_type: string
  is_available: boolean
  http_status: number | null
  response_ms: number | null
  manifest_valid: boolean
  segments_found: number
  error: string | null
  stream_id: string
  stream?: { id: string; name: string; slug: string } | null
}

type IncidentRow = {
  id: string
  stream_id: string
  started_at: string
  ended_at: string | null
  severity: string
  reason: string | null
  resolved: boolean
  stream?: { id: string; name: string; slug: string } | null
}

type StatusData = {
  checks: CheckRow[]
  incidents: IncidentRow[]
  stats: {
    checks24h: number
    checksOk24h: number
    availabilityRate: number | null
    openIncidents: number
    criticalIncidents: number
    online: number
    offline: number
    invalid: number
    pending: number
  }
}

export function MonitorClient() {
  const [data, setData] = useState<StatusData | null>(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [limit, setLimit] = useState(20)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [summary, setSummary] = useState<Summary | null>(null)

  const load = useCallback(async () => {
    const res = await apiFetch<StatusData>('/api/admin/tv/monitor/status?limit=30')
    if (!res.ok) setError(res.data.error || 'Chargement du statut impossible.')
    else setData(res.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function runBatch() {
    setRunning(true)
    setError('')
    setNotice('')
    setSummary(null)
    const res = await apiFetch<{ summary: Summary }>('/api/admin/tv/monitor', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    })
    if (!res.ok) {
      setError(res.data.error || 'Surveillance impossible.')
    } else {
      setSummary(res.data.summary)
      const s = res.data.summary
      setNotice(`Contrôle terminé : ${s.checked} flux vérifié(s), ${s.ok} disponible(s), ${s.failed} en échec, ${s.incidentsOpened} incident(s) ouvert(s), ${s.incidentsResolved} résolu(s).`)
    }
    setRunning(false)
    await load()
  }

  const stats = data?.stats

  return (
    <div className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <Card title="Lancer une vérification">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <label className="block text-xs font-semibold text-neutral-500 uppercase mb-1" htmlFor="mon-limit">
              Flux par lot (1 à 50)
            </label>
            <input
              id="mon-limit"
              type="number"
              min={1}
              max={50}
              className={inputCls}
              value={limit}
              onChange={(e) => setLimit(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
            />
          </div>
          <button type="button" className={btnPrimary} onClick={runBatch} disabled={running}>
            {running ? 'Vérification en cours…' : 'Vérifier les flux actifs'}
          </button>
          <Link href="/admin/tv/channels" className={btnSecondary}>
            Vérifier une chaîne précise
          </Link>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          La surveillance automatique (cron toutes les 30 min) contrôle les flux actifs par lots selon les paramètres.
          Depuis la liste des chaînes, le bouton « Vérifier » permet de tester n’importe quelle chaîne, y compris en
          attente de publication, avant de la publier.
        </p>
      </Card>

      {summary && (
        <Card title={`Résultat du dernier contrôle (${formatDateTime(summary.startedAt)})`}>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 mb-4">
            <div className="rounded-lg border border-neutral-200 p-3">
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Vérifiés</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.checked}</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[11px] uppercase text-emerald-700 font-semibold">Disponibles</p>
              <p className="text-2xl font-bold text-emerald-900">{summary.ok}</p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-[11px] uppercase text-red-700 font-semibold">En échec</p>
              <p className="text-2xl font-bold text-red-900">{summary.failed}</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-[11px] uppercase text-amber-700 font-semibold">Incidents ouverts</p>
              <p className="text-2xl font-bold text-amber-900">{summary.incidentsOpened}</p>
            </div>
            <div className="rounded-lg border border-neutral-200 p-3">
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Rétablis</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.recovered}</p>
            </div>
            <div className="rounded-lg border border-neutral-200 p-3">
              <p className="text-[11px] uppercase text-neutral-400 font-semibold">Incidents résolus</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.incidentsResolved}</p>
            </div>
          </div>
          {summary.results.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                    <th className="py-2 pr-3">Chaîne</th>
                    <th className="py-2 pr-3">Résultat</th>
                    <th className="py-2 pr-3">HTTP</th>
                    <th className="py-2 pr-3">Segments</th>
                    <th className="py-2 pr-3">Durée</th>
                    <th className="py-2 pr-3">Statut</th>
                    <th className="py-2 pr-3">Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.results.map((r) => (
                    <tr key={r.streamId} className="border-b border-neutral-100 last:border-0">
                      <td className="py-2 pr-3">
                        <Link href={`/admin/tv/channels/${r.streamId}`} className="font-semibold text-neutral-800 hover:text-primary-600">
                          {r.name}
                        </Link>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge value={r.available ? 'online' : 'invalid'} label={r.available ? 'disponible' : 'échec'} />
                      </td>
                      <td className="py-2 pr-3 text-neutral-600">{r.httpStatus ?? '—'}</td>
                      <td className="py-2 pr-3 text-neutral-600">{r.segmentsFound}</td>
                      <td className="py-2 pr-3 text-neutral-600">{r.responseMs} ms</td>
                      <td className="py-2 pr-3 text-xs text-neutral-600">
                        {r.statusBefore} → {r.statusAfter}
                        {r.incident !== 'none' ? ` · incident ${r.incident}` : ''}
                      </td>
                      <td className="py-2 pr-3 text-xs text-neutral-600 max-w-sm">
                        {r.error ? <span className="text-red-700">{r.error}</span> : r.manifestValid ? 'Manifeste valide + segment sondé' : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-[11px] uppercase font-semibold text-neutral-400">Disponibilité 24 h</p>
          <p className="text-2xl font-bold text-neutral-900">{stats?.availabilityRate === null || stats?.availabilityRate === undefined ? '—' : `${stats.availabilityRate} %`}</p>
          <p className="text-[11px] text-neutral-500">{stats ? `${stats.checksOk24h}/${stats.checks24h} contrôles` : '…'}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-[11px] uppercase font-semibold text-neutral-400">Incidents ouverts</p>
          <p className="text-2xl font-bold text-neutral-900">{stats?.openIncidents ?? '—'}</p>
          <p className="text-[11px] text-neutral-500">{stats?.criticalIncidents ?? 0} critique(s)</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-[11px] uppercase font-semibold text-emerald-700">En ligne</p>
          <p className="text-2xl font-bold text-emerald-900">{stats?.online ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <p className="text-[11px] uppercase font-semibold text-orange-700">Hors ligne</p>
          <p className="text-2xl font-bold text-orange-900">{stats?.offline ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-[11px] uppercase font-semibold text-red-700">Invalides</p>
          <p className="text-2xl font-bold text-red-900">{stats?.invalid ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-[11px] uppercase font-semibold text-amber-700">En attente</p>
          <p className="text-2xl font-bold text-amber-900">{stats?.pending ?? '—'}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Derniers contrôles">
          {loading ? (
            <p className="text-sm text-neutral-500">Chargement…</p>
          ) : !data || data.checks.length === 0 ? (
            <p className="text-sm text-neutral-500">Aucun contrôle enregistré. Lancez une vérification ou attendez le prochain passage automatique.</p>
          ) : (
            <div className="overflow-x-auto max-h-[26rem] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="text-left uppercase text-neutral-400 border-b border-neutral-200">
                    <th className="py-2 pr-2">Date</th>
                    <th className="py-2 pr-2">Chaîne</th>
                    <th className="py-2 pr-2">Résultat</th>
                    <th className="py-2 pr-2">Type</th>
                    <th className="py-2 pr-2">Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {data.checks.map((c) => (
                    <tr key={c.id} className="border-b border-neutral-100 last:border-0">
                      <td className="py-1.5 pr-2 text-neutral-600 whitespace-nowrap">{formatDateTime(c.checked_at)}</td>
                      <td className="py-1.5 pr-2">
                        <Link href={`/admin/tv/channels/${c.stream_id}`} className="font-medium text-neutral-800 hover:text-primary-600">
                          {c.stream?.name ?? 'Chaîne'}
                        </Link>
                      </td>
                      <td className="py-1.5 pr-2">
                        <Badge value={c.is_available ? 'online' : 'invalid'} label={c.is_available ? 'OK' : 'échec'} />
                      </td>
                      <td className="py-1.5 pr-2 text-neutral-500">{c.check_type === 'scheduled' ? 'auto' : 'manuel'}</td>
                      <td className="py-1.5 pr-2 text-neutral-600">
                        {c.is_available ? `HTTP ${c.http_status ?? '—'} · ${c.segments_found} seg. · ${c.response_ms ?? 0} ms` : c.error || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Incidents">
          {!data || data.incidents.length === 0 ? (
            <p className="text-sm text-neutral-500">Aucun incident enregistré.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 max-h-[26rem] overflow-y-auto">
              {data.incidents.map((inc) => (
                <li key={inc.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/admin/tv/channels/${inc.stream_id}`} className="font-semibold text-sm text-neutral-900 hover:text-primary-600">
                      {inc.stream?.name ?? 'Chaîne'}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <Badge value={inc.severity === 'critical' ? 'critical' : inc.severity === 'warning' ? 'warning' : 'invalid'} label={inc.severity} />
                      <Badge value={inc.resolved ? 'online' : 'pending'} label={inc.resolved ? 'résolu' : 'ouvert'} />
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600 mt-0.5">{inc.reason ?? 'Flux indisponible'}</p>
                  <p className="text-[11px] text-neutral-400">
                    début {formatDateTime(inc.started_at)}
                    {inc.ended_at ? ` · fin ${formatDateTime(inc.ended_at)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
