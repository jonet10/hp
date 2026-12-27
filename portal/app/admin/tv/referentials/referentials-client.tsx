'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch, btnPrimary, btnSecondary, btnSmall, Card, inputCls, labelCls, Notice } from '../_components/ui'

type Country = { code: string; name: string; flag: string | null; default_languages: string[]; is_active: boolean; count: number }
type Language = { code: string; name: string; is_active: boolean; count: number }
type Category = { slug: string; name_fr: string; name_en: string; description: string | null; sort_order: number; is_active: boolean; count: number }

type Data = { countries: Country[]; languages: Language[]; categories: Category[] }

export function ReferentialsClient() {
  const [data, setData] = useState<Data>({ countries: [], languages: [], categories: [] })
  const [tab, setTab] = useState<'countries' | 'languages' | 'categories'>('countries')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Formulaires
  const [cCode, setCCode] = useState('')
  const [cName, setCName] = useState('')
  const [cFlag, setCFlag] = useState('')
  const [cLangs, setCLangs] = useState('')
  const [lCode, setLCode] = useState('')
  const [lName, setLName] = useState('')
  const [kSlug, setKSlug] = useState('')
  const [kFr, setKFr] = useState('')
  const [kEn, setKEn] = useState('')
  const [kDesc, setKDesc] = useState('')
  const [kOrder, setKOrder] = useState('200')

  const load = useCallback(async () => {
    const res = await apiFetch<Data>('/api/admin/tv/referentials')
    if (!res.ok) setError(res.data.error || 'Chargement impossible.')
    else setData({ countries: res.data.countries ?? [], languages: res.data.languages ?? [], categories: res.data.categories ?? [] })
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function post(body: Record<string, unknown>, key: string, message: string) {
    setBusy(key)
    setError('')
    setNotice('')
    const res = await apiFetch('/api/admin/tv/referentials', { method: 'POST', body: JSON.stringify(body) })
    if (!res.ok) setError(res.data.error || 'Enregistrement impossible.')
    else {
      setNotice(message)
      await load()
      return true
    }
    return false
  }

  async function toggle(type: string, key: string, id: string, is_active: boolean) {
    await post({ type, action: 'toggle', [key]: id, is_active: !is_active }, `toggle-${id}`, 'Statut mis à jour.')
  }

  return (
    <div className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['countries', `Pays (${data.countries.length})`],
            ['languages', `Langues (${data.languages.length})`],
            ['categories', `Catégories (${data.categories.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={tab === key ? 'px-4 py-2 rounded-lg text-sm font-semibold bg-primary-500 text-white' : 'px-4 py-2 rounded-lg text-sm font-semibold border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'countries' && (
        <>
          <Card title="Ajouter / mettre à jour un pays">
            <form
              className="grid gap-3 md:grid-cols-5 items-end"
              onSubmit={async (e) => {
                e.preventDefault()
                const ok = await post(
                  {
                    type: 'countries',
                    action: 'upsert',
                    code: cCode,
                    name: cName,
                    flag: cFlag || null,
                    default_languages: cLangs.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
                  },
                  'add-country',
                  'Pays enregistré.'
                )
                if (ok) {
                  setCCode('')
                  setCName('')
                  setCFlag('')
                  setCLangs('')
                }
              }}
            >
              <div>
                <label className={labelCls} htmlFor="r-ccode">Code ISO (2 lettres) *</label>
                <input id="r-ccode" className={inputCls} value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase().slice(0, 2))} placeholder="HT" maxLength={2} required />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls} htmlFor="r-cname">Nom *</label>
                <input id="r-cname" className={inputCls} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Haïti" maxLength={100} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-cflag">Drapeau (emoji, optionnel)</label>
                <input id="r-cflag" className={inputCls} value={cFlag} onChange={(e) => setCFlag(e.target.value)} placeholder="🇭🇹" maxLength={8} />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-clangs">Langues par défaut (fra,hat)</label>
                <input id="r-clangs" className={inputCls} value={cLangs} onChange={(e) => setCLangs(e.target.value)} placeholder="fra,hat" />
              </div>
              <div className="md:col-span-5">
                <button type="submit" className={btnPrimary} disabled={busy !== null}>
                  {busy === 'add-country' ? 'Enregistrement…' : 'Enregistrer le pays'}
                </button>
              </div>
            </form>
          </Card>
          <Card title="Pays" className="!p-0 overflow-hidden">
            <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-neutral-50">
                  <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-3">Nom</th>
                    <th className="py-2.5 px-3">Langues par défaut</th>
                    <th className="py-2.5 px-3">Chaînes</th>
                    <th className="py-2.5 px-3">État</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                        Chargement…
                      </td>
                    </tr>
                  )}
                  {data.countries.map((c) => (
                    <tr key={c.code} className="border-b border-neutral-100 last:border-0">
                      <td className="py-2 px-4 font-mono text-xs">{c.code}</td>
                      <td className="py-2 px-3">
                        {c.flag ? `${c.flag} ` : ''}
                        {c.name}
                      </td>
                      <td className="py-2 px-3 text-xs text-neutral-500">{(c.default_languages ?? []).join(', ') || '—'}</td>
                      <td className="py-2 px-3">{c.count}</td>
                      <td className="py-2 px-3">
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                          {c.is_active ? 'actif' : 'désactivé'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" className={btnSmall} onClick={() => toggle('countries', 'code', c.code, c.is_active)} disabled={busy !== null}>
                          {c.is_active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === 'languages' && (
        <>
          <Card title="Ajouter / mettre à jour une langue">
            <form
              className="grid gap-3 md:grid-cols-4 items-end"
              onSubmit={async (e) => {
                e.preventDefault()
                const ok = await post({ type: 'languages', action: 'upsert', code: lCode, name: lName }, 'add-lang', 'Langue enregistrée.')
                if (ok) {
                  setLCode('')
                  setLName('')
                }
              }}
            >
              <div>
                <label className={labelCls} htmlFor="r-lcode">Code (ISO 639-2/3, ex. fra, hat) *</label>
                <input id="r-lcode" className={inputCls} value={lCode} onChange={(e) => setLCode(e.target.value.toLowerCase().slice(0, 3))} placeholder="hat" maxLength={3} required />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls} htmlFor="r-lname">Nom *</label>
                <input id="r-lname" className={inputCls} value={lName} onChange={(e) => setLName(e.target.value)} placeholder="Créole haïtien" maxLength={100} required />
              </div>
              <button type="submit" className={btnPrimary} disabled={busy !== null}>
                {busy === 'add-lang' ? 'Enregistrement…' : 'Enregistrer la langue'}
              </button>
            </form>
          </Card>
          <Card title="Langues" className="!p-0 overflow-hidden">
            <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-neutral-50">
                  <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-3">Nom</th>
                    <th className="py-2.5 px-3">Chaînes</th>
                    <th className="py-2.5 px-3">État</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.languages.map((l) => (
                    <tr key={l.code} className="border-b border-neutral-100 last:border-0">
                      <td className="py-2 px-4 font-mono text-xs">{l.code}</td>
                      <td className="py-2 px-3">{l.name}</td>
                      <td className="py-2 px-3">{l.count}</td>
                      <td className="py-2 px-3">
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${l.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                          {l.is_active ? 'actif' : 'désactivé'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" className={btnSmall} onClick={() => toggle('languages', 'code', l.code, l.is_active)} disabled={busy !== null}>
                          {l.is_active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === 'categories' && (
        <>
          <Card title="Ajouter / mettre à jour une catégorie">
            <form
              className="grid gap-3 md:grid-cols-6 items-end"
              onSubmit={async (e) => {
                e.preventDefault()
                const ok = await post(
                  {
                    type: 'categories',
                    action: 'upsert',
                    slug: kSlug,
                    name_fr: kFr,
                    name_en: kEn || kFr,
                    description: kDesc || null,
                    sort_order: Number(kOrder) || 200,
                  },
                  'add-cat',
                  'Catégorie enregistrée.'
                )
                if (ok) {
                  setKSlug('')
                  setKFr('')
                  setKEn('')
                  setKDesc('')
                  setKOrder('200')
                }
              }}
            >
              <div>
                <label className={labelCls} htmlFor="r-kslug">Slug *</label>
                <input id="r-kslug" className={inputCls} value={kSlug} onChange={(e) => setKSlug(e.target.value.toLowerCase())} placeholder="religion" maxLength={40} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-kfr">Nom français *</label>
                <input id="r-kfr" className={inputCls} value={kFr} onChange={(e) => setKFr(e.target.value)} placeholder="Religion" maxLength={80} required />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-ken">Nom anglais</label>
                <input id="r-ken" className={inputCls} value={kEn} onChange={(e) => setKEn(e.target.value)} placeholder="Religious" maxLength={80} />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-kdesc">Description</label>
                <input id="r-kdesc" className={inputCls} value={kDesc} onChange={(e) => setKDesc(e.target.value)} maxLength={400} />
              </div>
              <div>
                <label className={labelCls} htmlFor="r-korder">Ordre</label>
                <input id="r-korder" type="number" className={inputCls} value={kOrder} onChange={(e) => setKOrder(e.target.value)} />
              </div>
              <button type="submit" className={btnPrimary} disabled={busy !== null}>
                {busy === 'add-cat' ? '…' : 'Enregistrer'}
              </button>
            </form>
          </Card>
          <Card title="Catégories" className="!p-0 overflow-hidden">
            <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-neutral-50">
                  <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                    <th className="py-2.5 px-4">Slug</th>
                    <th className="py-2.5 px-3">Nom (FR / EN)</th>
                    <th className="py-2.5 px-3">Ordre</th>
                    <th className="py-2.5 px-3">Chaînes</th>
                    <th className="py-2.5 px-3">État</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((c) => (
                    <tr key={c.slug} className="border-b border-neutral-100 last:border-0">
                      <td className="py-2 px-4 font-mono text-xs">{c.slug}</td>
                      <td className="py-2 px-3">
                        {c.name_fr} <span className="text-neutral-400">/ {c.name_en}</span>
                      </td>
                      <td className="py-2 px-3">{c.sort_order}</td>
                      <td className="py-2 px-3">{c.count}</td>
                      <td className="py-2 px-3">
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                          {c.is_active ? 'actif' : 'désactivé'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" className={btnSmall} onClick={() => toggle('categories', 'slug', c.slug, c.is_active)} disabled={busy !== null || c.slug === 'xxx'}>
                          {c.is_active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
      <p className="text-xs text-neutral-500">
        Les modifications de référentiels sont réservées aux rôles SUPER_ADMIN et ADMIN (politiques RLS). Les comptes
        éditeurs peuvent consulter mais non modifier.
      </p>
      <button type="button" className={btnSecondary} onClick={() => void load()} disabled={loading}>
        Rafraîchir
      </button>
    </div>
  )
}
