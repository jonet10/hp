# DOCUMENTATION API — HAÏTI PREMIÈRE

## Vue d'ensemble

HAÏTI PREMIÈRE utilise **Supabase** comme backend. L'API est exposée automatiquement via :
- **Supabase REST/GraphQL** (PostgREST) pour les opérations CRUD sur les tables.
- **Supabase Realtime** pour les fonctionnalités temps réel (commentaires, notifications, état du direct).
- **Supabase Edge Functions** pour la logique métier complexe (publication, envoi de notifications, modération).

Aucune API personnalisée n'est codée en dur ; toute la logique repose sur les politiques RLS et les fonctions edge.

## Authentification

Supabase Auth gère l'inscription, la connexion, la réinitialisation de mot de passe et les sessions. Côté client, seule la clé `anon` est utilisée.

## Endpoints principaux (via Supabase REST)

| Ressource | Endpoint | Accès |
|-----------|----------|-------|
| Articles | `/rest/v1/articles` | Lecture publique (publiés), écriture restreinte (auteurs/admin) |
| Traductions articles | `/rest/v1/article_translations` | Lecture publique |
| Catégories | `/rest/v1/categories` | Lecture publique |
| Auteurs | `/rest/v1/authors` | Lecture publique |
| Vidéos | `/rest/v1/videos` | Lecture publique (publiées) |
| TV streams | `/rest/v1/tv_streams` | Lecture publique |
| TV programs | `/rest/v1/tv_programs` | Lecture publique |
| Podcasts | `/rest/v1/podcasts` | Lecture publique |
| Podcast episodes | `/rest/v1/podcast_episodes` | Lecture publique (publiés) |
| Commentaires | `/rest/v1/comments` | Lecture (approuvés), écriture (utilisateurs connectés) |
| Réactions | `/rest/v1/reactions` | Écriture (propriétaire) |
| Favoris | `/rest/v1/bookmarks` | Écriture (propriétaire) |
| Historique | `/rest/v1/reading_history` | Écriture (propriétaire) |
| Notifications | `/rest/v1/notifications` | Lecture (propriétaire ou globales) |
| Préférences notifications | `/rest/v1/notification_preferences` | Écriture (propriétaire) |
| Publicités | `/rest/v1/advertisements` | Lecture publique (actives) |
| Sponsors | `/rest/v1/sponsors` | Lecture publique (actifs) |
| Newsletter | `/rest/v1/newsletter_subscribers` | Insertion publique |
| Profils | `/rest/v1/profiles` | Lecture publique (actifs), écriture (propriétaire) |
| Audit logs | `/rest/v1/audit_logs` | Lecture (admin uniquement) |

## Filtres et pagination

Supabase REST supporte les paramètres de requête :
- `?select=*` : champs à retourner.
- `?status=eq.published` : filtres.
- `?order=created_at.desc` : tri.
- `?limit=10&offset=0` : pagination.

## Realtime

S'abonner aux changements sur les tables :
- `comments` : nouveaux commentaires en temps réel.
- `notifications` : nouvelles notifications.
- `tv_streams` : changement d'état du direct (live/hors ligne).

## Edge Functions (à implémenter)

| Fonction | Rôle |
|----------|------|
| `publish-article` | Passe un article de `approved` à `published` (vérification des permissions côté serveur). |
| `send-notification` | Envoie une notification (push via FCM, web, in-app). |
| `moderate-comment` | Approuve/rejette un commentaire signalé. |
| `track-analytics` | Enregistre un événement d'audience. |

## Sécurité de l'API

- Toutes les requêtes sont vérifiées par les politiques RLS de PostgreSQL.
- La clé `service_role` n'est jamais utilisée côté client.
- Validation des données d'entrée (type, taille) côté serveur dans les Edge Functions.

## Exemple de requête (JavaScript)

```js
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

// Récupérer les articles publiés
const { data: articles, error } = await supabase
  .from('articles')
  .select(`
    *,
    article_translations(*),
    authors(*),
    article_categories(category_id)
  `)
  .eq('status', 'published')
  .order('published_at', { ascending: false })
  .limit(10)
```

## Limites

- Aucun fournisseur de streaming n'est configuré par défaut. L'URL HLS doit être renseignée dans l'admin pour chaque flux TV.
- Les notifications push mobiles requièrent un projet Firebase configuré.
