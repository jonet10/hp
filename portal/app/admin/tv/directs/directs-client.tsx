'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, Badge, btnSmall, inputCls, Notice, STATUS_LABELS } from '../_components/ui'
import { formatDateTime } from '../_components/format'

type Channel = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  status: string
  is_active: boolean
  is_live: boolean
  is_featured: boolean
  quality: string | null
  last_checked_at: string | null
  last_check_ok: boolean | null
  tv_rights?: { rights_status?: string } | { rights_status?: string }[]
}

type ChannelOpt = { id: string; name: string; slug: string; is_official: boolean; provider: string; status: string }

type Program = {
  id: string
  stream_id: string | null
  title: string
  start_at: string
  end_at: string | null
  is_live: boolean
  is_published: boolean
  stream?: { id: string; name: string; slug: string } | null
}

function haitiDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { timeZone: 'America/Port-au-Prince', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function rightsOf(ch: Channel): string {
  const r = ch.tv_rights
  if (!r) return 'pending'
  return (Array.isArray(r) ? r[0] : r)?.rights_status ?? 'pending'
}

export function DirectsClient() {
  const [channels, setChannels] = useState<Channel[]>([])
  const [officialOpts, setOfficialOpts] = useState<ChannelOpt[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const [chRes, optRes, progRes] = await Promise.all([
      apiFetch<{ items: Channel[] }>('/api/admin/tv/channels?official=1&pageSize=100&sort=name'),
      apiFetch<{ channels: ChannelOpt[] }>('/api/admin/tv/channels/options'),
      apiFetch<{ programs: Program[] }>('/api/admin/tv/programs?upcoming=1&limit=200'),
    ])
    if (!chRes.ok) setError(chRes.data.error || 'Chargement des chaînes officielles impossible.')
    else setChannels(chRes.data.items ?? [])
    const opts = optRes.ok ? optRes.data.channels ?? [] : []
    setOfficialOpts(opts.filter((c) => c.is_official))
    const officialIds = new Set(opts.filter((c) => c.is_official).map((c) => c.id))
    setPrograms(progRes.ok ? (progRes.data.programs ?? []).filter((p) => p.stream_id && officialIds.has(p.stream_id)) : [])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function patch(ch: Channel, payload: Record<string, unknown>, key: string, message: string) {
    setBusy(`${ch.id}:${key}`)
    setError('')
    setNotice('')
    const res = await apiFetch(`/api/admin/tv/channels/${ch.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    if (!res.ok) setError(`${ch.name} : ${res.data.error || 'modification impossible.'}`)
    else setNotice(message)
    setBusy(null)
    await load()
  }

  return (
    <div className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 text-sm text-neutral-600">
          {loading ? 'Chargement…' : `${channels.length} chaîne(s) officielle(s)`}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200 bg-neutral-50">
                <th className="py-2.5 px-4">Chaîne officielle</th>
                <th className="py-2.5 px-3">Statut</th>
                <th className="py-2.5 px-3">Droits</th>
                <th className="py-2.5 px-3">Direct</th>
                <th className="py-2.5 px-3">Contrôle</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!loading && channels.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                    Aucune chaîne officielle. Créez un direct officiel ou cochez « Chaîne officielle » sur une fiche chaîne.
                  </td>
                </tr>
              )}
              {channels.map((ch) => {
                const published = ch.is_active && ch.status === 'online'
                return (
                  <tr key={ch.id} className="border-b border-neutral-100 last:border-0 align-top">
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5">
                        {ch.logo_url ? (
                          <img src={ch.logo_url} alt="" className="h-9 w-9 object-contain rounded bg-neutral-50 border border-neutral-100 shrink-0" />
                        ) : (
                          <div className="h-9 w-9 rounded bg-primary-50 text-primary-700 shrink-0 flex items-center justify-center text-[10px] font-bold">HP</div>
                        )}
                        <div>
                          <Link href={`/admin/tv/channels/${ch.id}`} className="font-semibold text-neutral-900 hover:text-primary-600">
                            {ch.name}
                          </Link>
                          <p className="text-[11px] text-neutral-500">
                            /tv/chaine/{ch.slug}
                            {ch.quality ? ` · ${ch.quality}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <Badge value={ch.status} label={STATUS_LABELS[ch.status] ?? ch.status} />
                      <p className="text-[11px] text-neutral-400 mt-1">{ch.is_active ? 'active' : 'inactive'}</p>
                    </td>
                    <td className="py-3 px-3">
                      <Badge value={rightsOf(ch)} label={rightsOf(ch) === 'confirmed' ? 'confirmés' : rightsOf(ch)} />
                    </td>
                    <td className="py-3 px-3">
                      <label className="flex items-center gap-2 text-xs text-neutral-700">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-secondary-500"
                          checked={ch.is_live}
                          disabled={busy !== null || (!published && !ch.is_live)}
                          onChange={(e) => patch(ch, { is_live: e.target.checked }, 'live', e.target.checked ? `${ch.name} : mode DIRECT activé.` : `${ch.name} : mode DIRECT désactivé.`)}
                        />
                        {ch.is_live ? 'EN DIRECT' : 'hors direct'}
                      </label>
                      {!published && !ch.is_live && <p className="text-[11px] text-neutral-400 mt-1">Publiez la chaîne pour activer le direct.</p>}
                    </td>
                    <td className="py-3 px-3 text-xs text-neutral-600">
                      {ch.last_checked_at ? (
                        <>
                          <span className={ch.last_check_ok ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>{ch.last_check_ok ? 'OK' : 'Échec'}</span>
                          <br />
                          {formatDateTime(ch.last_checked_at)}
                        </>
                      ) : (
                        <span className="text-neutral-400">Jamais vérifié</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!published ? (
                          <button
                            type="button"
                            className={btnSmall}
                            disabled={busy !== null}
                            onClick={() => patch(ch, { is_active: true, status: 'online' }, 'pub', `${ch.name} publiée (en ligne).`)}
                          >
                            Publier
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={btnSmall}
                            disabled={busy !== null}
                            onClick={() => patch(ch, { is_active: false, is_live: false, status: 'offline' }, 'unpub', `${ch.name} dépubliée.`)}
                          >
                            Dépublier
                          </button>
                        )}
                        <select
                          className="px-2 py-1 rounded-md border border-neutral-300 text-xs bg-white"
                          aria-label={`Statut de ${ch.name}`}
                          value={ch.status}
                          disabled={busy !== null}
                          onChange={(e) =>
                            patch(
                              ch,
                              { status: e.target.value, ...(e.target.value !== 'online' ? { is_live: false } : {}) },
                              'status',
                              `${ch.name} : statut « ${STATUS_LABELS[e.target.value] ?? e.target.value} ».`
                            )
                          }
                        >
                          {Object.entries(STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <Link href={`/admin/tv/channels/${ch.id}`} className={btnSmall}>
                          Modifier
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-neutral-900">Grille des programmes officiels à venir</h3>
          <Link href="/admin/tv/programs" className="text-xs font-semibold text-primary-600 hover:underline">
            Gérer les programmes →
          </Link>
        </div>
        {programs.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Aucun programme publié à venir pour les chaînes officielles. Ajoutez des programmes manuels depuis « Programmes
            &amp; EPG » ou importez un guide XMLTV.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-sm">
            {programs.slice(0, 20).map((p) => (
              <li key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-neutral-900">{p.title}</span>
                  <span className="text-neutral-500"> · {p.stream?.name ?? 'Chaîne officielle'}</span>
                  <span className="block text-xs text-neutral-500">
                    {haitiDateTime(p.start_at)} → {haitiDateTime(p.end_at)} (heure d’Haïti)
                  </span>
                </div>
                <div className="flex gap-1">
                  {p.is_live && <Badge value="critical" label="direct" />}
                  {!p.is_published && <Badge value="disabled" label="brouillon" />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
