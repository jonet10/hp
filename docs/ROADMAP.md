# FEUILLE DE ROUTE — HAÏTI PREMIÈRE

## Phase 1 — Fondations backend & sécurité (Semaine 1)

- [ ] Schéma SQL complet (migration 001).
- [ ] RLS sur toutes les tables.
- [ ] Politiques d'accès par rôle (7 rôles).
- [ ] Données de démonstration identifiées (seed).
- [ ] Edge Functions de base (publication, notification).
- [ ] Tests RLS et permissions.

## Phase 2 — Back-office CMS (Semaine 2)

- [ ] Authentification et contrôle d'accès par rôle.
- [ ] Dashboard avec statistiques.
- [ ] Gestion complète des articles (workflow éditorial).
- [ ] Gestion catégories, auteurs, journalistes, rédacteurs, administrateurs.
- [ ] Gestion images, vidéos, podcasts, émissions, directs.
- [ ] Gestion commentaires, utilisateurs, publicités, sponsors, newsletter, langues, paramètres.
- [ ] Journal d'audit.
- [ ] Tests : journaliste ne peut pas accéder aux fonctions admin.

## Phase 3 — Site public Next.js (Semaine 3)

- [ ] Toutes les pages (accueil, catégories, article, auteur, TV, vidéos, podcasts, recherche, à propos, contact, confidentialité, conditions).
- [ ] Page d'accueil éditoriale (À LA UNE, article principal, dernières actus, par catégorie, TV en direct, vidéos populaires, reportages, podcasts, newsletter).
- [ ] Page article avec SEO, temps de lecture, articles associés, partage, commentaires.
- [ ] SEO : sitemap, robots.txt, Open Graph, Twitter Cards, Schema.org NewsArticle, canonical URLs.
- [ ] Multilingue FR/HT.
- [ ] Mode clair/sombre.
- [ ] Optimisation images, chargement rapide.

## Phase 4 — Application mobile Flutter (Semaine 4)

- [ ] Authentification, profils, gestion langues.
- [ ] Navigation : Accueil, Actualités, TV, Vidéos, Profil.
- [ ] Actualités avec cache, pagination, lecture hors ligne.
- [ ] Web TV / direct vidéo HLS adaptatif, reconnexion automatique.
- [ ] Vidéos à la demande, podcasts (arrière-plan, vitesse, reprise).
- [ ] Favoris, historique, commentaires, partage, notifications push (FCM).
- [ ] Optimisation faible connectivité.

## Phase 5 — Intégration & tests (Semaine 5)

- [ ] Connexion des trois interfaces aux mêmes données Supabase.
- [ ] Parcours critique (admin → journaliste → article → publié → site + mobile → notification → utilisateur).
- [ ] Tests complets (unitaires, intégration, permissions, RLS, auth, publication, notifications, vidéo, navigation, responsive, sécurité).
- [ ] Tests direct, podcasts, modération.

## Phase 6 — Déploiement & documentation (Semaine 6)

- [ ] `.env.example` et documentation des variables.
- [ ] Scripts de déploiement dev/staging/prod.
- [ ] Guides sauvegarde, restauration, maintenance.
- [ ] Documentation complète (tous les docs).
- [ ] Rapport de livraison final.
- [ ] État de préparation à la production.

## Extensions futures (post-lancement)

- Abonnements premium.
- Monétisation avancée (publicités vidéo, articles sponsorisés).
- Applications TV connectées (Android TV, Apple TV).
- Newsletter automatisée.
- Alertes SMS.
