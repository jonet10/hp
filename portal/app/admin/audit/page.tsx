import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminAuditPage() {
  const supabase = createAdminServerClient()
  const canRead = await hasAnyRole(['SUPER_ADMIN', 'ADMIN'])

  let logs: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('audit_logs')
      .select(`
        action, entity_type, entity_id, old_values, new_values, ip_address, created_at,
        profiles ( full_name )
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    logs = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Journal d'audit</h1>
          <p className="text-neutral-600">Historique des actions sensibles du média.</p>
        </div>
      </div>

      {!canRead && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Accès réservé aux administrateurs.
        </div>
      )}

      {!supabase && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré.
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-neutral-50 border-b border-neutral-200">
            <tr>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Action</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Entité</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Utilisateur</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Date</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase text-right">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {logs.length > 0 ? (
              logs.map((l: any) => (
                <tr key={`${l.action}-${l.created_at}`} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-neutral-700">{l.action}</td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">{l.entity_type || '—'}</td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    {l.profiles?.full_name || '—'}
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    {l.created_at ? new Date(l.created_at).toLocaleString('fr-FR') : '—'}
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm text-right">{l.ip_address || '—'}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-neutral-400">
                  Aucun journal d'audit pour le moment.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
