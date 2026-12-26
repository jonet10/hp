# Edge Functions — Supabase (Haïti Première)

Ce dossier contient les Edge Functions côté serveur du back-office.
Elles utilisent la clé `service_role` de Supabase (accès administratif complet)
et ne doivent **JAMAIS** être appelées directement depuis le navigateur
ni l'application mobile avec cette clé.

## Fonctions

| Fonction | Rôle | Appelée par |
|----------|------|-------------|
| `publish-article` | Publie, programme, dépublie ou archive un article + journal d'audit + révision | Back-office admin (action de publication) |
| `notify-subscribers` | Envoie une notification aux abonnés (newsletter / push / in-app) | Back-office admin (notifications) |
| `moderate-comment` | Approuve, rejette ou supprime un commentaire + journal d'audit | Back-office admin (modération) |

## Configuration requise

Dans les paramètres de ton projet Supabase (Edge Functions → Variables d'environnement) :

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | URL de ton projet Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service_role (secrète, côté serveur uniquement) |
| `FCM_SERVER_KEY` | (Optionnel) Clé serveur Firebase pour les notifications push mobiles |

## Déploiement

Depuis le dossier racine, avec la CLI Supabase :

```bash
supabase functions deploy publish-article
supabase functions deploy notify-subscribers
supabase functions deploy moderate-comment
```

## Appel depuis le back-office

Les fonctions sont appelées depuis le back-office Next.js (côté serveur) via `fetch`
avec l'URL de l'Edge Function et l'en-tête `Authorization: Bearer <ANON_KEY>`
ou via le client Supabase côté serveur.

**Règle de sécurité** : la clé `service_role` ne transite jamais côté client.
Les appels depuis le navigateur utilisent le client `anon` et les politiques RLS.
