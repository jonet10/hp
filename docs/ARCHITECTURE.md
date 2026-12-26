# DOCUMENTATION D'ARCHITECTURE — HAÏTI PREMIÈRE

## Vue d'ensemble

HAÏTI PREMIÈRE est une plateforme médiatique professionnelle composée de trois applications synchronisées partageant une même infrastructure backend :

1. **Application mobile** — Flutter (Android, iOS)
2. **Site web public** — Next.js, TypeScript, Tailwind CSS
3. **Back-office CMS** — Next.js (route `/admin`)

L'infrastructure backend repose sur **Supabase** (PostgreSQL, Auth, Storage, Realtime, Edge Functions).

---

## Diagramme logique (texte)

```
Utilisateurs finaux
   ├─ Site web public (Next.js) ──────┐
   ├─ App mobile (Flutter) ───────────┤
   └─ Back-office CMS (/admin) ───────┤
                                       ▼
                              Supabase (backend unifié)
   ├─ PostgreSQL (schéma relationnel, RLS)
   ├─ Auth (authentification, sessions)
   ├─ Storage (images, fichiers)
   ├─ Realtime (commentaires, notifications, direct TV)
   └─ Edge Functions (logique métier serveur)
```

---

## Pile technologique

| Couche | Technologie | Justification |
|--------|-------------|---------------|
| Mobile | Flutter | Cross-platform Android/iOS, performances, faible connectivité |
| Web public | Next.js 14+ (App Router), TypeScript, Tailwind CSS | SEO, SSR/SSG, performances, responsive |
| Admin | Next.js (sous-application ou même repo), TypeScript, Tailwind CMS | Interface professionnelle distincte |
| Backend | Supabase (PostgreSQL) | RLS, Auth, Storage, Realtime, Edge Functions, hébergement évolutif |
| Streaming | HLS (fournisseur abstrait, configurable) | Compatibilité large, qualité adaptative, pas de stockage gros fichiers en base |
| Notifications | Firebase Cloud Messaging (mobile) + Supabase Realtime (web/in-app) | Push multiplateforme |
| Design | Système de design commun (bleu profond #0E2A8C, rouge #CE1126, blanc) | Cohérence visuelle web/mobile/admin |

---

## Choix de conception clés

1. **Base de données unifiée** : les trois applications partagent le même schéma PostgreSQL et les mêmes politiques RLS. Aucune logique métier critique n'est dupliquée côté client.

2. **Traductions structurées** : les articles disposent d'une table `article_translations` liée à `articles`. Pas de mélange de langues dans une seule colonne. Une même identité éditoriale peut avoir plusieurs versions (fr, ht).

3. **Streaming abstrait** : la table `tv_streams` contient un champ `provider` et une URL HLS `hls_url`. Cela permet de changer de fournisseur de streaming sans modifier le code. Aucun fichier vidéo volumineux n'est stocké dans PostgreSQL.

4. **Sécurité par défaut** : RLS activé sur toutes les tables. Les permissions ne reposent jamais uniquement sur l'interface visuelle ; elles sont vérifiées côté serveur (Supabase/Edge Functions).

5. **Faible connectivité** : cache des articles, compression des images (WebP), lazy loading, pagination, mode lecture hors ligne pour les articles enregistrés, reconnexion automatique au flux vidéo.

6. **Pas de secrets côté client** : la clé `service_role` de Supabase n'est jamais exposée dans le navigateur ni l'application mobile. Seule la clé `anon` est utilisée côté client.

---

## Limites des intégrations externes

| Intégration | Statut | Note |
|-------------|--------|------|
| Supabase | À configurer | Nécessite un projet Supabase (URL + clé `anon`). |
| Firebase Cloud Messaging | À configurer | Nécessite un projet Firebase pour les notifications push mobile. |
| Fournisseur de streaming HLS | Non configuré | Aucun flux externe n'est intégré par défaut. L'interface TV fonctionne sans direct (affiche prochain programme et dernières vidéos). |
| Stockage des vidéos | Externe | Les fichiers vidéo doivent être hébergés sur un service adapté (S3, CDN, plateforme de streaming), jamais en base PostgreSQL. |

---

## Sécurité

- RLS sur toutes les tables exposées.
- Politiques d'accès par rôle (SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, JOURNALISTE, EDITEUR, MODERATEUR, UTILISATEUR).
- Validation côté serveur dans les Edge Functions.
- Pas de HTML/JS dans les commentaires (texte brut uniquement).
- Rate limiting à configurer via Supabase ou un proxy (à documenter selon l'hébergeur).
- Journal d'audit (`audit_logs`) pour les actions sensibles.
