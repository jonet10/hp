'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch, btnPrimary, Card, inputCls, labelCls, Notice } from '../_components/ui'

type Def = { key: string; label: string; description: string; type: 'boolean' | 'number' | 'string'; min?: number; max?: number }
type Settings = Record<string, boolean | number | string>

export function SettingsClient() {
  const [defs, setDefs] = useState<Def[]>([])
  const [settings, setSettings] = useState<Settings>({})
  const [original, setOriginal] = useState<Settings>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const res = await apiFetch<{ settings: Settings; definitions: Def[] }>('/api/admin/tv/settings')
    if (!res.ok) setError(res.data.error || 'Chargement impossible.')
    else {
      setDefs(res.data.definitions ?? [])
      setSettings(res.data.settings ?? {})
      setOriginal(res.data.settings ?? {})
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function update(key: string, value: boolean | number | string) {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  async function save() {
    setSaving(true)
    setError('')
    setNotice('')
    const patch: Record<string, unknown> = {}
    for (const d of defs) {
      if (settings[d.key] !== original[d.key]) patch[d.key] = settings[d.key]
    }
    if (Object.keys(patch).length === 0) {
      setNotice('Aucune modification à enregistrer.')
      setSaving(false)
      return
    }
    const res = await apiFetch<{ settings: Settings }>('/api/admin/tv/settings', { method: 'PUT', body: JSON.stringify(patch) })
    if (!res.ok) setError(res.data.error || 'Enregistrement impossible.')
    else {
      setSettings(res.data.settings)
      setOriginal(res.data.settings)
      setNotice('Paramètres enregistrés.')
    }
    setSaving(false)
  }

  if (loading) return <Card><p className="text-sm text-neutral-500">Chargement…</p></Card>

  return (
    <div className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <Card title="Réglages">
        <div className="space-y-5">
          {defs.map((d) => (
            <div key={d.key} className="grid gap-2 md:grid-cols-3 md:items-start pb-4 border-b border-neutral-100 last:border-0 last:pb-0">
              <div>
                <label className="block text-sm font-semibold text-neutral-900" htmlFor={`set-${d.key}`}>
                  {d.label}
                </label>
                <code className="text-[11px] text-neutral-400">{d.key}</code>
              </div>
              <div className="md:col-span-2">
                {d.type === 'boolean' ? (
                  <label className="flex items-center gap-2 text-sm text-neutral-700">
                    <input
                      id={`set-${d.key}`}
                      type="checkbox"
                      className="h-4 w-4 accent-primary-500"
                      checked={Boolean(settings[d.key])}
                      onChange={(e) => update(d.key, e.target.checked)}
                    />
                    {settings[d.key] ? 'Activé' : 'Désactivé'}
                  </label>
                ) : d.type === 'number' ? (
                  <input
                    id={`set-${d.key}`}
                    type="number"
                    className={`${inputCls} max-w-xs`}
                    min={d.min}
                    max={d.max}
                    value={Number(settings[d.key] ?? 0)}
                    onChange={(e) => update(d.key, Number(e.target.value))}
                  />
                ) : (
                  <input
                    id={`set-${d.key}`}
                    className={`${inputCls} max-w-xs`}
                    value={String(settings[d.key] ?? '')}
                    onChange={(e) => update(d.key, e.target.value)}
                  />
                )}
                <p className="text-xs text-neutral-500 mt-1.5">{d.description}</p>
                {d.type === 'number' && (d.min !== undefined || d.max !== undefined) && (
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Valeurs autorisées : {d.min ?? '—'} à {d.max ?? '—'}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-3">
          <button type="button" className={btnPrimary} onClick={save} disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
          </button>
          <span className="text-xs text-neutral-500">
            Les tâches automatiques sont exécutées par le cron Cloudflare (toutes les 30 min) selon ces intervalles.
          </span>
        </div>
      </Card>
      <Notice kind="info">
        Le cron appelle <code>/api/internal/tv/cron</code> avec le secret <code>TV_CRON_SECRET</code> et se connecte via le
        compte technique <code>TV_CRON_EMAIL</code>. Il vérifie la surveillance due, la synchronisation iptv-org due, et
        rien d’autre. Sans secret ou sans compte technique configuré, la route répond 503 et aucune action n’est exécutée.
      </Notice>
    </div>
  )
}
