import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Client Supabase public (sans session ni cookies).
 *
 * Utilisé par les pages et API publiques afin que les données renvoyées
 * soient TOUJOURS filtrées par les politiques RLS `anon`, même si un
 * administrateur connecté consulte le site public.
 */
export function createPublicClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-client-info': 'haiti-premiere-public' } },
  })
}
