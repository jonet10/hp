import { createServerClient as createSupabaseServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Client Supabase côté serveur réservé au back-office admin.
 *
 * Utilise la clé `anon` (publique) côté serveur : les politiques RLS
 * filtrent déjà par rôle (SUPER_ADMIN / ADMIN / ...). La clé `service_role`
 * ne doit jamais être manipulée côté client ni exposée au navigateur.
 *
 * Retourne null si Supabase n'est pas encore configuré.
 */
export function createAdminServerClient() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null
  }

  const cookieStore = cookies()

  return createSupabaseServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component : écriture impossible, la session est rafraîchie par le middleware.
          }
        },
      },
    }
  )
}

/**
 * Récupère les noms de rôles de l'utilisateur actuellement authentifié.
 * Filtre explicitement par user_id : on ne renvoie jamais les rôles des autres comptes.
 */
export async function getUserRoles(): Promise<string[]> {
  const supabase = createAdminServerClient()
  if (!supabase) return []

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('user_roles')
    .select('roles ( name )')
    .eq('user_id', user.id)

  if (error) {
    console.error('[admin] getUserRoles:', error.message)
    return []
  }

  return (data ?? [])
    .map((row: any) => row.roles?.name)
    .filter((name: unknown): name is string => typeof name === 'string')
}

/**
 * Vérifie si l'utilisateur courant possède au moins un des rôles autorisés.
 */
export async function hasAnyRole(allowedRoles: string[]): Promise<boolean> {
  const roles = await getUserRoles()
  return roles.some((r) => allowedRoles.includes(r))
}
