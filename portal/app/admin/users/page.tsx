import Link from 'next/link'
import { createAdminServerClient, hasAnyRole } from '@/app/_lib/supabase/admin'

export default async function AdminUsersPage() {
  const supabase = createAdminServerClient()
  const canManage = await hasAnyRole(['SUPER_ADMIN', 'ADMIN'])

  let profiles: any[] = []
  if (supabase) {
    const { data } = await supabase
      .from('profiles')
      .select(`
        id, email, full_name, language, is_active, is_verified, created_at,
        user_roles ( roles ( name ) )
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    profiles = data ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">Utilisateurs & rôles</h1>
          <p className="text-neutral-600">Gestion des comptes et des rôles éditoriaux.</p>
        </div>
        {!canManage && (
          <div className="text-xs text-neutral-400 italic">Accès en lecture seule.</div>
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
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Utilisateur</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Rôles</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Langue</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {profiles.length > 0 ? (
              profiles.map((p: any) => (
                <tr key={p.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-neutral-900">{p.full_name || p.email || '—'}</div>
                    <p className="text-[11px] text-neutral-500">{p.email}</p>
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">
                    {p.user_roles?.length ? p.user_roles.map((ur: any) => ur.roles.name).join(', ') : 'Aucun rôle'}
                  </td>
                  <td className="px-6 py-4 text-neutral-600 text-sm">{p.language === 'ht' ? 'Créole' : 'Français'}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}
                    >
                      {p.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {canManage ? (
                      <Link
                        href={`/admin/users/${p.id}`}
                        className="text-sm font-medium text-primary-600 hover:underline"
                      >
                        Modifier
                      </Link>
                    ) : (
                      <span className="text-sm text-neutral-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-neutral-400">
                  Aucun utilisateur pour le moment.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
