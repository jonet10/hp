'use client'

import { createBrowserClient } from '@supabase/ssr'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { createContext, useContext, useEffect, useState } from 'react'

/**
 * Contexte exposant le client Supabase côté navigateur aux composants clients.
 * La clé `anon` est utilisée (publique). La clé `service_role` n'est jamais exposée.
 */
const SupabaseContext = createContext<ReturnType<typeof createBrowserClient> | null>(null)

export function Providers({ children }: { children: React.ReactNode }) {
  const [supabaseClient, setSupabaseClient] = useState<ReturnType<typeof createBrowserClient> | null>(null)

  useEffect(() => {
    const client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    setSupabaseClient(client)
  }, [])

  return (
    <SupabaseContext.Provider value={supabaseClient}>
      <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
        {children}
      </NextThemesProvider>
    </SupabaseContext.Provider>
  )
}

/**
 * Hook pour accéder au client Supabase depuis un composant client.
 */
export function useSupabase() {
  const ctx = useContext(SupabaseContext)
  if (!ctx) {
    throw new Error('useSupabase doit être utilisé à l’intérieur du composant <Providers>.')
  }
  return ctx
}
