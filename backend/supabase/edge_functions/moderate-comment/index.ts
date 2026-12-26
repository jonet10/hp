/**
 * Edge Function : moderate-comment
 * --------------------------------
 * Modère un commentaire (approuver / rejeter / supprimer).
 *
 * Appelée par le back-office de modération.
 * Utilise la clé Supabase `service_role` (jamais exposée côté client).
 *
 * Variables d'environnement requises :
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Corps de la requête (JSON) :
 *   { commentId: string, action: 'approve' | 'reject' | 'delete', reason?: string }
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: { commentId?: string; action?: string; reason?: string }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Corps de requête invalide' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!body.commentId || !body.action) {
    return new Response(JSON.stringify({ error: 'commentId et action requis' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  })

  const now = new Date().toISOString()

  switch (body.action) {
    case 'approve':
      await supabase
        .from('comments')
        .update({ is_approved: true, is_reported: false, updated_at: now })
        .eq('id', body.commentId)
      break
    case 'reject':
      await supabase
        .from('comments')
        .update({ is_approved: false, is_reported: true, updated_at: now })
        .eq('id', body.commentId)
      break
    case 'delete':
      await supabase
        .from('comments')
        .update({ deleted_at: now, is_approved: false }) // soft delete
        .eq('id', body.commentId)
      break
    default:
      return new Response(JSON.stringify({ error: 'Action inconnue' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
  }

  // Journal d'audit
  await supabase.from('audit_logs').insert({
    action: `comment.${body.action}`,
    entity_type: 'comment',
    entity_id: body.commentId,
    new_values: { action: body.action, reason: body.reason },
    created_at: now,
  })

  return new Response(
    JSON.stringify({ success: true, action: body.action, commentId: body.commentId }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  )
})
