# HAÏTI PREMIÈRE

**L'information au cœur d'Haïti.**

Plateforme médiatique professionnelle :

1. **Site web public** — Next.js 14 (App Router), TypeScript, Tailwind CSS
2. **Back-office CMS** — intégré au portail Next.js sur `/admin`
3. **Application mobile** — Flutter (Android, iOS)
4. **Backend** — Supabase (PostgreSQL, Auth, RLS) + Edge Functions
5. **Stockage des médias** — Cloudflare R2 (images, vidéos, podcasts, documents)
6. **Hébergement web** — Cloudflare Workers via `@opennextjs/cloudflare`

## Identité

- Nom commercial : HAÏTI PREMIÈRE
- Signature : « L'information au cœur d'Haïti. »
- Langues : Français, Créole haïtien
- Couleurs : Bleu profond `#0B2E9E`, Rouge `#E1120C`, Blanc
- Logos : `portal/public/logo-full.png`, `logo-icon.png`, `logo-banner.png`

## Structure du dépôt

```
/.env.example                      -> Modèle de variables d'environnement (Supabase, R2…)
/.dev.vars.example                 -> Modèle pour `wrangler` / aperçu Cloudflare local
/backend/supabase/migrations       -> Migrations SQL versionnées (001 → 005)
/backend/supabase/edge_functions   -> Edge Functions Supabase (publish-article, notify-subscribers, moderate-comment)
/backend/supabase/seed             -> Données de démonstration (clairement identifiées)
/docs                              -> Documentation
/portal                            -> Site public + back-office /admin (Next.js)
/portal/app/_lib/storage/r2.ts     -> Client Cloudflare R2 (côté serveur)
/portal/app/api/storage/upload-url -> API d'URL d'envoi signée (PUT direct vers R2)
/portal/app/admin/_components/r2-upload.tsx -> Composant d'envoi de média (admin)
/mobile_app/haiti_premiere_app     -> Application Flutter
/Images                            -> Logos sources
```

## Démarrage rapide

### Prérequis

- Un projet [Supabase](https://supabase.com) (PostgreSQL, Auth, RLS)
- [Node.js](https://nodejs.org) 20+ pour le portail Next.js
- [Flutter SDK](https://flutter.dev) pour l'application mobile
- Un compte [Cloudflare](https://dash.cloudflare.com) avec R2 activé pour le stockage des médias
- `wrangler` (inclus dans les devDependencies du portail)

### 1. Base de données Supabase

Dans **Supabase → SQL Editor**, exécuter dans l'ordre (chaque fichier est idempotent) :

1. `backend/supabase/migrations/001_initial_schema.sql` (schéma complet, 33 tables, RLS, + 002/003/004/005)
2. `backend/supabase/migrations/002_grants_and_fk.sql` — si 001 n'a pas déjà été ré-appliqué
3. `backend/supabase/migrations/003_fix_rls_recursion.sql` — corrige la récursion RLS sur `user_roles`
4. `backend/supabase/migrations/004_editorial_write_policies.sql` — politiques d'écriture éditoriales du CMS
5. `backend/supabase/migrations/005_tv_editorial_write_policies.sql` — politiques d'écriture pour la Web TV (`tv_streams`, `tv_programs`)
6. Pour le développement uniquement : `backend/supabase/seed/001_demo_data.sql` (rôles, catégories, démo)

Créer le compte administrateur :

- **Supabase → Authentication → Users → Add user** : `admin@hp.ht`, mot de passe fort, **Auto Confirm** activé
- Puis, dans **SQL Editor** :

```sql
INSERT INTO public.user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, u.id
FROM auth.users u
JOIN public.roles r ON r.name = 'SUPER_ADMIN'
WHERE u.email = 'admin@hp.ht'
ON CONFLICT (user_id, role_id) DO NOTHING;
```

### 2. Variables d'environnement

```bash
cp .env.example portal/.env.local
```

Renseigner dans `portal/.env.local` :

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anon (publique) |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` en dev |
| `R2_ACCOUNT_ID` | Identifiant du compte Cloudflare |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Clé API R2 (jeton S3) — **serveur uniquement** |
| `R2_BUCKET_NAME` | Nom du bucket (ex. `haiti-premiere-media`) |
| `R2_PUBLIC_URL` | URL publique du bucket (`https://pub-xxxx.r2.dev` ou domaine personnalisé) |

> Ne jamais committer `.env.local` ni aucune clé `service_role` / `R2_SECRET_ACCESS_KEY`.

### 3. Portail web + admin (Next.js)

```bash
cd portal
npm install
npm run dev
```

- Site public : http://localhost:3000
- Back-office : http://localhost:3000/admin (connexion `/admin/login`)

### 4. Application mobile (Flutter)

```bash
cd mobile_app/haiti_premiere_app
flutter pub get
flutter run \
  --dart-define=SUPABASE_URL=https://votre-projet.supabase.co \
  --dart-define=SUPABASE_KEY=votre_cle_publishable
```

## Stockage des médias : Cloudflare R2

Les médias des publications ne sont pas stockés dans Supabase Storage mais dans **Cloudflare R2** :

- `POST /api/storage/upload-url` vérifie la session Supabase puis le rôle éditorial
  (`SUPER_ADMIN`, `ADMIN`, `REDACTEUR_EN_CHEF`, `EDITEUR`, `JOURNALISTE`), valide le type
  (images, vidéos, audio, PDF) et la taille (2 Go max), puis renvoie une **URL PUT signée** valable 10 minutes.
- Le navigateur envoie ensuite le fichier **directement à R2** (aucun passage par le serveur Next.js).
- L'URL publique (`R2_PUBLIC_URL/...`) est enregistrée dans `articles.featured_image_url`
  et `article_media` lors de la création de l'article.

Mise en place du bucket :

```bash
wrangler r2 bucket create haiti-premiere-media
# Activer l'accès public (r2.dev) : Cloudflare Dashboard → R2 → bucket → Settings → Public access
# Créer un jeton API R2 (Object Read & Write) : R2 → Manage R2 API Tokens
```

**CORS du bucket** (Cloudflare Dashboard → R2 → bucket → Settings → CORS Policy) :

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["http://localhost:3000", "https://haiti-premiere.<votre-sous-domaine>.workers.dev"],
        "methods": ["PUT", "GET", "HEAD"],
        "headers": ["Content-Type"]
      },
      "exposeHeaders": ["ETag"],
      "maxAgeSeconds": 3600
    }
  ]
}
```

Ou en ligne de commande : `wrangler r2 bucket cors set haiti-premiere-media --file cors.json` (puis `--remote` si besoin).

## Déploiement Cloudflare (Workers)

Le portail est déployé sur Cloudflare Workers avec `@opennextjs/cloudflare`.

```bash
cd portal
npm run cf:build     # build Next.js + bundle Worker dans .open-next/
npm run cf:preview   # aperçu local du Worker (http://localhost:8787)
npm run cf:deploy    # déploie sur Cloudflare Workers
```

Avant le premier déploiement :

1. `wrangler login` (ou `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` dans l'environnement)
2. Renseigner les variables du Worker :
   - **Build-time** (inlinées dans le bundle) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_DEFAULT_LOCALE`, `NEXT_PUBLIC_SUPPORTED_LOCALES`
   - **Secrets runtime** :
     ```bash
     wrangler secret put R2_ACCOUNT_ID
     wrangler secret put R2_ACCESS_KEY_ID
     wrangler secret put R2_SECRET_ACCESS_KEY
     wrangler secret put R2_BUCKET_NAME
     wrangler secret put R2_PUBLIC_URL
     ```
3. Dans `wrangler.jsonc`, le Worker s'appelle `haiti-premiere` ; adapter `name` / la route personnalisée si besoin.

> `NEXT_PUBLIC_*` doit être présent **au moment du build** (`.env.local`, variables d'environnement du shell
> ou variables de build Cloudflare Workers Builds connecté au dépôt GitHub `jonet10/hp`).

## Web TV : flux HLS et API gratuites

La Web TV (`/tv`, administration `/admin/tv`) lit les flux **HLS (`.m3u8`)** via `hls.js`
(Safari/iOS utilisent la lecture native). Un flux n'est diffusé publiquement que s'il est actif **et** en direct.

Dans `/admin/tv`, le **catalogue de chaînes publiques** (`GET /api/tv/catalog?country=HT&category=sports`)
interroge le projet communautaire [iptv-org](https://github.com/iptv-org/iptv) — gratuit, sans clé API — et
préremplit le formulaire de création (pays : Haïti, France, États-Unis, Canada, République dominicaine).
Chaque flux doit être testé puis confirmé comme autorisé avant création (règle absolue n°7).

### Intégrations affichées sur `/tv` (métadonnées uniquement)

- **Football — TheSportsDB** (`portal/app/_lib/tv/external.ts`) : prochains matchs et derniers résultats
  (Ligue 1, Premier League, La Liga, Serie A, Bundesliga), heures affichées en heure d'Haïti (UTC-5).
  La clé de test publique `123` est utilisée par défaut ; définir `SPORTSDB_API_KEY` pour une clé dédiée.
  Cache serveur : 15 minutes (2 minutes en cas d'échec/quota).
- **Films & Séries — TMDB** : tendances de la semaine (`trending/all/week`, `fr-FR`), affiches, note et lien
  vers la fiche TMDB officielle. Nécessite une clé gratuite : créer un compte sur
  [themoviedb.org](https://www.themoviedb.org/settings/api) puis renseigner `TMDB_API_KEY` (clé API v3 **ou**
  jeton lecture v4). Sans clé, la section est simplement masquée (aucune erreur visible) et `/admin/tv`
  indique « non configuré ». Cache serveur : 1 heure.

Variables à ajouter dans `portal/.env.local`, puis en production Cloudflare Workers :

```bash
wrangler secret put SPORTSDB_API_KEY   # facultatif (123 par défaut)
wrangler secret put TMDB_API_KEY       # obligatoire pour la section Films & Séries
```

Autres API gratuites utiles (métadonnées uniquement, **aucune ne fournit de flux vidéo en direct légaux**) :

| Besoin | API | Gratuit | Clé | Remarque |
|--------|-----|---------|-----|----------|
| Chaînes TV en direct | iptv-org (`/api/tv/catalog`) | Oui | Non | **Intégré** — flux communautaires, disponibilité variable, droits à vérifier |
| Foot : scores, calendrier, équipes | [TheSportsDB](https://www.thesportsdb.com/api.php) | Oui | Clé de test `123` ou clé dédiée | **Intégré** sur `/tv` — pas de vidéo |
| Films / séries : fiches, affiches, tendances | [TMDB](https://developer.themoviedb.org/) | Oui | Clé gratuite | **Intégré** sur `/tv` si `TMDB_API_KEY` — métadonnées + disponibilités légales (JustWatch) |
| Foot : compétitions, classements | [Football-Data.org](https://www.football-data.org/) | Oui (10 req/min) | Token gratuit | Pas de vidéo |
| Foot : statistiques détaillées | [API-Football](https://www.api-football.com/) | Oui (100 req/jour) | Clé gratuite | Pas de vidéo |
| Films / séries : fiches simples | [OMDb](https://www.omdbapi.com/) | Oui (1 000 req/jour) | Clé gratuite | Métadonnées |
| Où regarder légalement | [Watchmode](https://api.watchmode.com/) | Oui (offre limitée) | Clé gratuite | Disponibilités par pays |
| Films libres de droits | [Internet Archive](https://archive.org/advancedsearch.php) | Oui | Non | Films du domaine public (lecture directe) |

> **Important** : il n'existe pas d'API gratuite et légale pour diffuser en direct la Ligue 1, la Ligue des
> champions ou des films/séries récents. Les listes « IPTV gratuites » qui les proposent sont presque toujours
> non autorisées. Pour un flux sportif ou cinéma, utiliser vos propres droits (régie, contrat) ou des flux
> libres de droits (FIFA+, chaînes publiques, Internet Archive). Les scores/calendriers (TheSportsDB,
> Football-Data.org) peuvent alimenter la grille des programmes sans diffuser d'images.

## Documentation

| Document | Contenu |
|----------|---------|
| `docs/ARCHITECTURE.md` | Architecture générale et choix techniques |
| `docs/DATABASE.md` | Schéma et documentation de la base de données |
| `docs/SECURITY.md` | Règles de sécurité, RLS, clés secrètes |
| `docs/EDITORIAL_WORKFLOW.md` | Workflow éditorial et rôles |
| `docs/DEPLOYMENT.md` | Guide de déploiement (Cloudflare, R2) |
| `docs/MOBILE_APP.md` | Guide de l'application mobile Flutter |
| `docs/WEB_TV.md` | Web TV et streaming HLS |
| `docs/ADMIN_GUIDE.md` | Guide du back-office CMS |
| `docs/API.md` | Documentation de l'API Supabase |
| `docs/TESTING.md` | Guide de tests |
| `docs/ROADMAP.md` | Feuille de route |

## Règles absolues

1. Pas de maquette : code fonctionnel uniquement.
2. Pas de bouton inactif.
3. Pas de donnée fictive présentée comme réelle.
4. Pas de clé secrète exposée côté client.
5. Sécurité jamais désactivée (RLS active sur toutes les tables exposées).
6. Pas de publication sans validation éditoriale (`draft → submitted → in_review → approved → scheduled → published`).
7. Pas de flux vidéo externe sans autorisation.
8. Données de démonstration clairement identifiées.
