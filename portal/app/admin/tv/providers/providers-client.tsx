'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch, btnPrimary, btnSecondary, Card, inputCls, labelCls, Notice } from '../_components/ui'

type Provider = {
  slug: string
  name: string
  base_url: string | null
  description: string | null
  license_note: string | null
  is_enabled: boolean
  last_import_at: string | null
}

const IMPLEMENTED = new Set(['manual', 'iptv-org'])

export function ProvidersClient() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [drafts, setDrafts] = useState<Record<string, { description: string; license_note: string }>>({})

  const load = useCallback(async () => {
    const res = await apiFetch<{ providers: Provider[] }>('/api/admin/tv/providers')
    if (!res.ok) setError(res.data.error || 'Chargement impossible.')
    else {
      const list = res.data.providers ?? []
      setProviders(list)
      const d: Record<string, { description: string; license_note: string }> = {}
      for (const p of list) d[p.slug] = { description: p.description ?? '', license_note: p.license_note ?? '' }
      setDrafts(d)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function patch(p: Provider, payload: Record<string, unknown>, key: string, message: string) {
    setBusy(`${p.slug}:${key}`)
    setError('')
    setNotice('')
    const res = await apiFetch('/api/admin/tv/providers', { method: 'PATCH', body: JSON.stringify({ slug: p.slug, ...payload }) })
    if (!res.ok) setError(res.data.error || 'Mise à jour impossible.')
    else {
      setNotice(message)
      await load()
    }
    setBusy(null)
  }

  return (
    <div className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      {loading && <p className="text-sm text-neutral-500">Chargement…</p>}

      {providers.map((p) => {
        const implemented = IMPLEMENTED.has(p.slug)
        const draft = drafts[p.slug] ?? { description: p.description ?? '', license_note: p.license_note ?? '' }
        return (
          <Card key={p.slug}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-neutral-900">{p.name}</h3>
                  <code className="text-[11px] text-neutral-400">{p.slug}</code>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${p.is_enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                    {p.is_enabled ? 'activé' : p.is_enabled ? '' : 'non activé'}
                  </span>
                  {!implemented && <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">connecteur non intégré</span>}
                </div>
                {p.base_url && <p className="text-xs text-neutral-500 mt-0.5 break-all">{p.base_url}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {implemented && p.slug === 'iptv-org' && (
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={busy !== null}
                    onClick={() => patch(p, { is_enabled: !p.is_enabled }, 'toggle', p.is_enabled ? 'Fournisseur iptv-org désactivé.' : 'Fournisseur iptv-org activé.')}
                  >
                    {p.is_enabled ? 'Désactiver iptv-org' : 'Activer iptv-org'}
                  </button>
                )}
                {!implemented && (
                  <span className="text-xs text-neutral-400 italic self-center">Non activable : aucun connecteur n’est encore développé pour ce fournisseur.</span>
                )}
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor={`desc-${p.slug}`}>
                  Description
                </label>
                <textarea
                  id={`desc-${p.slug}`}
                  className={inputCls}
                  rows={2}
                  value={draft.description}
                  disabled={p.slug === 'manual'}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [p.slug]: { ...draft, description: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor={`lic-${p.slug}`}>
                  Note de licence / droits
                </label>
                <textarea
                  id={`lic-${p.slug}`}
                  className={inputCls}
                  rows={2}
                  value={draft.license_note}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [p.slug]: { ...draft, license_note: e.target.value } }))}
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[11px] text-neutral-400">Dernier import : {p.last_import_at ? new Date(p.last_import_at).toLocaleString('fr-FR') : 'jamais'}</p>
              <button
                type="button"
                className={btnPrimary}
                disabled={busy !== null || p.slug === 'manual'}
                onClick={() =>
                  patch(
                    p,
                    { description: draft.description, license_note: draft.license_note },
                    'save',
                    `Fournisseur « ${p.name} » mis à jour.`
                  )
                }
              >
                {busy === `${p.slug}:save` ? 'Enregistrement…' : 'Enregistrer les notes'}
              </button>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
