# PLAN D'EXÉCUTION — HAÏTI PREMIÈRE

## État initial (audit)
- Dépôt : vide. Aucun code existant.
- Aucune dépendance, aucun secret, aucune variable d'environnement.
- Création from scratch.

## Structure du dépôt
```
/backend/supabase/migrations   -> Migrations SQL versionnées
/backend/supabase/edge_functions -> Edge Functions Supabase
/backend/supabase/seed       -> Données de démonstration identifiées
/docs                        -> Documentation (ARCHITECTURE, DATABASE, SECURITY, DEPLOYMENT, EDITORIAL_WORKFLOW, MOBILE_APP, WEB_TV, ADMIN_GUIDE, API, TESTING, ROADMAP)
/portal                      -> Site public Next.js + TypeScript + Tailwind
/mobile_app                  -> Application Flutter (Android + iOS)
/admin_cms                   -> Back-office CMS Next.js
```

## Ordre de développement (modules)

### Phase 1 — Fondations backend & sécurité (Semaine 1)
1. Schéma SQL complet : profils, rôles, permissions, utilisateurs, auteurs, catégories, articles, traductions, révisions, médias, vidéos, podcasts, flux TV, programmes TV, commentaires, réactions, signets, historique, notifications, publicités, sponsors, newsletter, analytics, audit_logs, paramètres.
2. RLS sur toutes les tables.
3. Politiques d'accès par rôle (SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, JOURNALISTE, EDITEUR, MODERATEUR, UTILISATEUR).
4. Edge Functions : publication, notification, modération.
5. Seed de démonstration clairement identifié.

### Phase 2 — Back-office CMS (Semaine 2)
1. Authentification et contrôle d'accès par rôle.
2. Dashboard avec statistiques.
3. Gestion articles (créer, éditer, soumettre, valider, publier, planifier, dé publier, archiver).
4. Gestion catégories, auteurs, journalistes, rédacteurs, administrateurs.
5. Gestion images, vidéos, podcasts, émissions, directs.
6. Gestion commentaires, utilisateurs, publicités, sponsors, newsletter, langues, paramètres.
7. Journal d'audit.
8. Tests de permissions (journaliste ne peut pas accéder aux fonctions admin).

### Phase 3 — Site public Next.js (Semaine 3)
1. Toutes les pages listées dans le master prompt.
2. Page d'accueil éditoriale (À LA UNE, article principal, dernières actus, par catégorie, TV en direct, vidéos populaires, reportages, podcasts, newsletter).
3. Page article avec métadonnées SEO, temps de lecture, articles associés, partage, commentaires.
4. SEO : sitemap, robots, Open Graph, Twitter Cards, Schema.org NewsArticle, canonical URLs.
5. Multilingue FR/HT.
6. Mode clair/sombre.

### Phase 4 — Application mobile Flutter (Semaine 4)
1. Authentification, profils, gestion langues.
2. Navigation : Accueil, Actualités, TV, Vidéos, Profil.
3. Actualités avec cache, pagination, lecture hors ligne.
4. Web TV / direct vidéo HLS adaptatif, reconnexion automatique.
5. Vidéos à la demande, podcasts (lecture arrière-plan, vitesse, reprise).
6. Favoris, historique, commentaires, partage, notifications push (FCM).
7. Optimisation faible connectivité (compression, lazy loading, cache).

### Phase 5 — Intégration & tests (Semaine 5)
1. Connexion des trois interfaces aux mêmes données Supabase.
2. Parcours réel : admin crée journaliste -> journaliste se connecte -> crée article -> soumet -> rédacteur en chef valide -> publié -> apparaît site + mobile -> notification -> utilisateur lit et sauvegarde.
3. Tests unitaires, d'intégration, permissions, RLS, auth, workflow éditorial, publication, notifications, lecteur vidéo, navigation, responsive, sécurité.
4. Tests direct, podcasts, modération.

### Phase 6 — Déploiement & documentation (Semaine 6)
1. .env.example, documentation variables d'environnement.
2. Scripts de déploiement dev/staging/prod.
3. Guides sauvegarde, restauration, maintenance.
4. Documentation complète (tous les docs).
5. Rapport de livraison final.

## Règles absolues appliquées
- Pas de maquette, pas de bouton inactif, pas de donnée fictive présentée comme réelle.
- Pas de clés secrètes exposées.
- RLS activé, sécurité non désactivée.
- Pas de publication sans validation éditoriale.
- Données de démonstration clairement identifiées.
- Pas de flux vidéo externe sans autorisation.
