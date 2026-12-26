import { createServerClient as createSupabaseServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Indique si les variables Supabase sont configurées.
 * Permet au site de s'afficher avec des états vides tant que
 * NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY ne sont pas renseignés.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
}

/**
 * Crée un client Supabase côté serveur (Server Component / Route Handler).
 * Retourne null si Supabase n'est pas encore configuré (démarrage local sans .env.local).
 * Utilise uniquement la clé `anon` exposée publiquement. La clé `service_role`
 * ne doit jamais être manipulée ici.
 */
export function createServerClient() {
  if (!isSupabaseConfigured()) {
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
            // Appelé depuis un Server Component : l'écriture des cookies est interdite.
            // Le middleware se charge de rafraîchir la session.
          }
        },
      },
    }
  )
}
