/**
 * Edge Function : publish-article
 * ---------------------------------
 * Publique ou programme un article après validation éditoriale.
 *
 * Appelée par le back-office (côté serveur uniquement).
 * Utilise la clé Supabase `service_role` (jamais exposée côté client).
 *
 * Variables d'environnement requises :
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Corps de la requête (JSON) :
 *   { articleId: string, action: 'publish' | 'schedule' | 'unpublish' | 'archive', scheduledAt?: string }
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

serve(async (req) => {
  // Autoriser uniquement les requêtes POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: { articleId?: string; action?: string; scheduledAt?: string }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Corps de requête invalide' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!body.articleId || !body.action) {
    return new Response(JSON.stringify({ error: 'articleId et action requis' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  })

  // Récupérer l'article et son auteur
  const { data: article, error: fetchErr } = await supabase
    .from('articles')
    .select('*, authors ( * ), article_translations ( * )')
    .eq('id', body.articleId)
    .single()

  if (fetchErr || !article) {
    return new Response(JSON.stringify({ error: 'Article introuvable' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const now = new Date().toISOString()
  let update: Record<string, any> = { updated_at: now }

  // Logique métier par action
  switch (body.action) {
    case 'publish':
      update.status = 'published'
      update.published_at = now
      break
    case 'schedule':
      if (!body.scheduledAt) {
        return new Response(JSON.stringify({ error: 'scheduledAt requis pour la planification' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      update.status = 'scheduled'
      update.scheduled_at = body.scheduledAt
      break
    case 'unpublish':
      update.status = 'unpublished'
      update.unpublish_at = now
      break
    case 'archive':
      update.status = 'archived'
      update.deleted_at = now // soft delete
      break
    default:
      return new Response(JSON.stringify({ error: 'Action inconnue' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
  }

  // Mettre à jour l'article
  const { error: updErr } = await supabase
    .from('articles')
    .update(update)
    .eq('id', body.articleId)

  if (updErr) {
    return new Response(JSON.stringify({ error: updErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Créer une entrée dans le journal d'audit
  await supabase.from('audit_logs').insert({
    action: `article.${body.action}`,
    entity_type: 'article',
    entity_id: body.articleId,
    new_values: update,
    created_at: now,
  })

  // Créer une révision (historique des modifications)
  await supabase.from('article_revisions').insert({
    article_id: body.articleId,
    editor_id: article.author_id,
    change_summary: `Article ${body.action}`,
    created_at: now,
  })

  return new Response(
    JSON.stringify({ success: true, action: body.action, articleId: body.articleId }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  )
})
