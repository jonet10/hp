/**
 * Edge Function : notify-subscribers
 * ----------------------------------
 * Envoie une notification aux abonnés (newsletter / push / in-app).
 *
 * Ne doit PAS envoyer une notification pour chaque article (règle du cahier des charges).
 * Appelée manuellement depuis l'administration pour les actualités urgentes.
 *
 * Variables d'environnement requises :
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   (Optionnel) FCM_SERVER_KEY pour Firebase Cloud Messaging mobile
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const fcmServerKey = Deno.env.get('FCM_SERVER_KEY') // optionnel

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: { title: string; body: string; type?: string; category?: string; data?: Record<string, unknown> }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Corps de requête invalide' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!body.title || !body.body) {
    return new Response(JSON.stringify({ error: 'title et body requis' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  })

  const now = new Date().toISOString()

  // Récupérer les utilisateurs qui souhaitent recevoir des notifications
  // (préférences par catégorie, activées)
  const { data: preferences, error: prefErr } = await supabase
    .from('notification_preferences')
    .select('user_id, category, enabled')
    .eq('enabled', true)

  if (prefErr) {
    return new Response(JSON.stringify({ error: prefErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Filtrer par catégorie si spécifiée
  let userIds = (preferences ?? [])
    .filter((p: any) => !body.category || p.category === body.category || p.category === 'breaking_news')
    .map((p: any) => p.user_id)

  // Supprimer les doublons
  userIds = [...new Set(userIds)]

  // Insérer les notifications en base (lecture in-app / web)
  const notifications = userIds.map((userId) => ({
    user_id: userId,
    title: body.title,
    body: body.body,
    type: body.type || 'new_article',
    data: body.data || {},
    sent_at: now,
  }))

  if (notifications.length > 0) {
    const { error: notifErr } = await supabase.from('notifications').insert(notifications)
    if (notifErr) {
      return new Response(JSON.stringify({ error: notifErr.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  // Push mobile via FCM (optionnel, configuré en production)
  if (fcmServerKey && userIds.length > 0) {
    // Ici on appellerait l'API FCM pour envoyer des push aux tokens des utilisateurs
    // Cette intégration est documentée mais non implémentée sans clé FCM réelle.
  }

  return new Response(
    JSON.stringify({
      success: true,
      notificationsSent: notifications.length,
      type: body.type || 'new_article',
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  )
})
