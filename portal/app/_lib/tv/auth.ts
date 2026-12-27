import type { SupabaseClient, User } from '@supabase/supabase-js'
import { createAdminServerClient, getUserRoles } from '@/app/_lib/supabase/admin'

/** Rôles autorisés à gérer la Web TV (alignés sur les politiques RLS 005/006). */
export const TV_EDITOR_ROLES = ['SUPER_ADMIN', 'ADMIN', 'REDACTEUR_EN_CHEF', 'EDITEUR']
/** Rôles autorisés à modifier les paramètres et les référentiels. */
export const TV_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN']

export type TvAuthSuccess = { ok: true; supabase: SupabaseClient; user: User; roles: string[] }
export type TvAuthFailure = { ok: false; status: number; error: string }
export type TvAuthResult = TvAuthSuccess | TvAuthFailure

/** Vérifie la session Supabase (cookies) et le rôle de l'utilisateur. */
export async function requireTvRoles(allowed: string[]): Promise<TvAuthResult> {
  const supabase = createAdminServerClient()
  if (!supabase) return { ok: false, status: 503, error: 'Supabase n’est pas configuré.' }
  let user: User | null = null
  try {
    const res = await supabase.auth.getUser()
    user = res.data.user ?? null
  } catch {
    user = null
  }
  if (!user) return { ok: false, status: 401, error: 'Authentification requise.' }
  const roles = await getUserRoles()
  if (!roles.some((r) => allowed.includes(r))) {
    return { ok: false, status: 403, error: 'Accès refusé : rôle insuffisant pour cette action.' }
  }
  return { ok: true, supabase: supabase as unknown as SupabaseClient, user, roles }
}

export function requireTvEditor(): Promise<TvAuthResult> {
  return requireTvRoles(TV_EDITOR_ROLES)
}

export function requireTvAdmin(): Promise<TvAuthResult> {
  return requireTvRoles(TV_ADMIN_ROLES)
}
