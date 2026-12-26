'use client'

import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { R2Upload } from '../../_components/r2-upload'

const CATEGORIES = [
  { name: 'Actualités Nationales', slug: 'actualites-nationales' },
  { name: 'Politique', slug: 'politique' },
  { name: 'Économie', slug: 'economie' },
  { name: 'Société', slug: 'societe' },
  { name: 'International', slug: 'international' },
  { name: 'Culture', slug: 'culture' },
  { name: 'Sports', slug: 'sports' },
  { name: 'Technologie', slug: 'technologie' },
]

function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'article'
}

function readingTimeMinutes(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

export default function NewArticlePage() {
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0].slug)
  const [language, setLanguage] = useState('fr')
  const [coverUrl, setCoverUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      setError('Supabase non configuré. Renseignez portal/.env.local.')
      setLoading(false)
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Non authentifié. Reconnectez-vous.')

      // Récupérer l'auteur associé à l'utilisateur connecté
      const { data: author } = await supabase
        .from('authors')
        .select('id')
        .eq('email', user.email)
        .maybeSingle()

      if (!author) {
        throw new Error(
          "Aucun auteur n'est associé à ce compte. Un administrateur doit créer la fiche auteur avec cet e-mail."
        )
      }

      const now = new Date().toISOString()
      const slug = `${slugify(title)}-${Date.now().toString(36)}`

      // 1) Créer l'article en brouillon (jamais publié directement par un journaliste)
      const { data: article, error: articleErr } = await supabase
        .from('articles')
        .insert({
          author_id: author.id,
          status: 'draft',
          allow_comments: true,
          featured_image_url: coverUrl || null,
          created_at: now,
          updated_at: now,
        })
        .select('id')
        .single()

      if (articleErr) throw articleErr

      // 2) Enregistrer la traduction (FR ou HT)
      const { error: translationErr } = await supabase.from('article_translations').insert({
        article_id: article.id,
        language_code: language,
        title: title.trim(),
        summary: summary.trim(),
        content: content.trim(),
        slug,
        reading_time: readingTimeMinutes(content),
        created_at: now,
        updated_at: now,
      })

      if (translationErr) throw translationErr

      // 3) Associer la catégorie (si elle existe dans la base)
      const { data: categoryRow } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', category)
        .maybeSingle()

      if (categoryRow?.id) {
        const { error: categoryErr } = await supabase.from('article_categories').insert({
          article_id: article.id,
          category_id: categoryRow.id,
        })
        if (categoryErr) throw categoryErr
      }

      // 4) Attacher l'image de une envoyée sur Cloudflare R2
      if (coverUrl) {
        const { error: mediaErr } = await supabase.from('article_media').insert({
          article_id: article.id,
          url: coverUrl,
          type: 'image',
          caption: title.trim(),
          is_primary: true,
        })
        if (mediaErr) throw mediaErr
      }

      // 5) Journal d'audit
      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: 'article.create',
        entity_type: 'article',
        entity_id: article.id,
        new_values: { status: 'draft', title: title.trim(), language },
      })

      setTitle('')
      setSummary('')
      setContent('')
      setCoverUrl('')
      setSuccess('Article créé en brouillon. Il attendra la validation éditoriale avant publication.')
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la création')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-2">Nouvel article</h1>
        <p className="text-neutral-600">
          Créer un brouillon. L'article sera soumis à validation éditoriale avant publication
          (workflow : Brouillon → Soumis → En révision → Approuvé → Publié).
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {!process.env.NEXT_PUBLIC_SUPABASE_URL && (
        <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 text-neutral-600 text-sm">
          Supabase non configuré. Renseignez les variables dans <code className="bg-neutral-200 px-1 py-0.5 rounded">portal/.env.local</code>.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Titre ({language === 'fr' ? 'français' : 'créole haïtien'})</label>
          <input
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Résumé</label>
          <textarea
            required
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Contenu complet</label>
          <textarea
            required
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
          />
          <p className="text-[11px] text-neutral-400 mt-1">
            Aucun HTML ni script n'est autorisé (texte brut, sanitisation côté serveur).
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">Image de une (Cloudflare R2)</label>
          <R2Upload
            folder="articles"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            label="Envoyer une image de une"
            currentUrl={coverUrl}
            onUploaded={(url) => setCoverUrl(url)}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Langue</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
            >
              <option value="fr">Français</option>
              <option value="ht">Créole haïtien</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !title || !summary || !content}
          className="w-full btn-primary disabled:opacity-50 disabled:pointer-events-none"
        >
          {loading ? 'Création...' : 'Enregistrer en brouillon'}
        </button>

        <p className="text-[11px] text-neutral-400 text-center">
          Un journaliste ne peut jamais publier directement. L'article sera en statut
          « Brouillon » jusqu'à validation par un rédacteur en chef.
        </p>
      </form>
    </div>
  )
}
