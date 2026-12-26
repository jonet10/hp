'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

export default function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (signInError) throw signInError
      router.push('/admin/dashboard')
    } catch (err: any) {
      const msg = String(err?.message || '')
      if (msg.toLowerCase().includes('invalid login credentials')) {
        setError('Email ou mot de passe incorrect. Vérifiez que le compte existe dans Supabase (Authentication → Users).')
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        setError('Email non confirmé. Dans Supabase → Authentication → Users, confirmez l’email du compte.')
      } else {
        setError(msg || 'Connexion échouée')
      }
    } finally {
      setLoading(false)
    }
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 p-6">
        <div className="bg-white rounded-xl border border-neutral-200 p-8 shadow-sm max-w-md w-full">
          <h1 className="text-2xl font-bold text-neutral-900 mb-2">Connexion Admin</h1>
          <p className="text-neutral-600 mb-6">
            Supabase n'est pas encore configuré. Renseignez les variables dans
            <code className="bg-neutral-200 px-1 py-0.5 rounded">portal/.env.local</code>.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 p-6">
      <div className="bg-white rounded-xl border border-neutral-200 p-8 shadow-sm max-w-md w-full">
        <div className="flex flex-col items-center gap-1 mb-6">
          <img src="/logo-full.png" alt="Haïti Première" className="h-24 w-auto" />
          <h1 className="text-lg font-bold text-neutral-900">Administration</h1>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Mot de passe</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary disabled:opacity-50"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          Accès réservé aux rôles SUPER_ADMIN et ADMIN.
        </p>
      </div>
    </div>
  )
}
