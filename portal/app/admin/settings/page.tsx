import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminSettingsPage() {
  const supabase = createAdminServerClient()
  const isSuperAdmin = await hasAnyRole(['SUPER_ADMIN'])

  let settings: any[] = []
  if (supabase) {
    const { data } = await supabase.from('app_settings').select('*').order('key', { ascending: true })
    settings = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Paramètres du média</h1>
          <p className="text-neutral-600">Configuration globale d'Haïti Première.</p>
        </div>
        {!isSuperAdmin && (
          <div className="text-xs text-neutral-400 italic">Accès SUPER_ADMIN requis pour modifier.</div>
        )}
      </div>

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-neutral-50 border-b border-neutral-200">
            <tr>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Clé</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Valeur</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Description</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {settings.length > 0 ? (
              settings.map((s: any) => (
                <tr key={s.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-neutral-900">{s.key}</td>
                  <td className="px-6 py-4 text-neutral-700 text-sm">
                    {typeof s.value === 'string' ? s.value : JSON.stringify(s.value)}
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">{s.description || '—'}</td>
                  <td className="px-6 py-4 text-right">
                    {!isSuperAdmin ? (
                      <span className="text-neutral-400">—</span>
                    ) : (
                      <button className="text-xs font-medium text-primary-600 hover:underline disabled:opacity-50">
                        Modifier
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-neutral-400">
                  Aucun paramètre configuré.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-bold text-neutral-900 mb-4">Langues supportées</h3>
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-neutral-700">Français (fr)</span>
            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Actif</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-neutral-700">Créole haïtien (ht)</span>
            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Actif</span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-bold text-neutral-900 mb-4">Identité visuelle</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase mb-1">Couleur principale</p>
            <div className="w-12 h-8 rounded-lg border border-neutral-300 bg-[#0B2E9E]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase mb-1">Couleur secondaire</p>
            <div className="w-12 h-8 rounded-lg border border-neutral-300 bg-[#E1120C]" />
          </div>
        </div>
      </div>
    </div>
  )
}
