'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

const STATUS_ORDER = ['draft', 'submitted', 'in_review', 'approved', 'scheduled', 'published', 'archived'] as const

/**
 * Boutons de changement de statut d'un article (workflow éditorial).
 * Les droits réels sont appliqués par les politiques RLS Supabase :
 * un journaliste ne peut modifier que ses propres brouillons/soumissions,
 * la publication est réservée aux rôles éditoriaux habilités.
 */
export function ArticleStatusActions({
  articleId,
  currentStatus,
  canPublish,
  isAdminOrSuper,
}: {
  articleId: string
  currentStatus: string
  canPublish: boolean
  isAdminOrSuper: boolean
}) {
  const router = useRouter()
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  async function changeStatus(newStatus: string) {
    if (pending) return
    setPending(newStatus)
    setError('')
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Session expirée. Reconnectez-vous.')

      const { error: updErr } = await supabase
        .from('articles')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', articleId)

      if (updErr) {
        throw new Error(
          updErr.message.includes('row-level security')
            ? "Action non autorisée pour votre rôle ou ce statut (règle de sécurité RLS)."
            : updErr.message
        )
      }

      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: `article.${newStatus}`,
        entity_type: 'article',
        entity_id: articleId,
        old_values: { status: currentStatus },
        new_values: { status: newStatus },
      })

      router.refresh()
    } catch (err: any) {
      setError(err?.message || 'Erreur lors du changement de statut.')
    } finally {
      setPending(null)
    }
  }

  const btn =
    'px-3 py-1.5 text-xs border rounded disabled:opacity-50 disabled:cursor-not-allowed'
  const neutral = `${btn} border-neutral-300 text-neutral-600 hover:bg-neutral-50`
  const primary = `${btn} border-primary-600 bg-primary-600 text-white hover:bg-primary-700`
  const emerald = `${btn} border-emerald-200 text-emerald-700 hover:bg-emerald-50`

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2 justify-end">
        {canPublish && (
          <button
            type="button"
            onClick={() => changeStatus('draft')}
            disabled={pending !== null || currentStatus === 'draft'}
            className={neutral}
          >
            {pending === 'draft' ? '…' : 'Brouillon'}
          </button>
        )}
        <button
          type="button"
          onClick={() => changeStatus('submitted')}
          disabled={pending !== null || !['draft', 'submitted'].includes(currentStatus)}
          className={neutral}
        >
          {pending === 'submitted' ? '…' : 'Soumettre'}
        </button>
        {canPublish && (
          <>
            <button
              type="button"
              onClick={() => changeStatus('approved')}
              disabled={pending !== null || !['submitted', 'in_review', 'approved'].includes(currentStatus)}
              className={emerald}
            >
              {pending === 'approved' ? '…' : 'Approuver'}
            </button>
            <button
              type="button"
              onClick={() => changeStatus('published')}
              disabled={pending !== null || !['approved', 'scheduled'].includes(currentStatus)}
              className={primary}
              title={
                ['approved', 'scheduled'].includes(currentStatus)
                  ? 'Publier cet article'
                  : "L'article doit d'abord être approuvé"
              }
            >
              {pending === 'published' ? '…' : 'Publier'}
            </button>
            <button
              type="button"
              onClick={() => changeStatus('archived')}
              disabled={pending !== null || !isAdminOrSuper || currentStatus === 'archived'}
              className={neutral}
            >
              {pending === 'archived' ? '…' : 'Archiver'}
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1 max-w-xs text-right">
          {error}
        </p>
      )}
    </div>
  )
}
