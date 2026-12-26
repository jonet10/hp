# GUIDE DU BACK-OFFICE (CMS) — HAÏTI PREMIÈRE

## Accès

URL : `/admin`

L'interface d'administration est distincte du site public et de l'application mobile. L'accès est réservé aux utilisateurs disposant d'un rôle autorisé (SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, EDITEUR, MODERATEUR, selon le module).

## Dashboard

Le tableau de bord affiche :
- Nombre d'articles (total, publiés, en attente, brouillons).
- Nombre d'utilisateurs.
- Nombre de commentaires (à modérer, approuvés).
- Vidéos publiées.
- État du direct (en ligne / hors ligne).
- Statistiques d'audience (événements analytics).
- Activité récente (journal d'audit).

## Modules administratifs

| Module | Fonctions |
|--------|-----------|
| 1. Gestion des articles | Créer, éditer, soumettre, valider, publier, planifier, dé publier, archiver. |
| 2. Gestion des catégories | Créer, modifier, activer/désactiver des catégories d'articles et de vidéos. |
| 3. Gestion des journalistes | Créer et gérer les profils journalistes/auteurs. |
| 4. Gestion des rédacteurs | Gérer les comptes éditeurs. |
| 5. Gestion des administrateurs | Gérer les comptes administrateurs et super-admin. |
| 6. Gestion des auteurs | Lier un utilisateur à un profil auteur, gérer les slugs et biographies. |
| 7. Gestion des images | Upload, organisation, suppression d'images (articles, auteurs, couvertures). |
| 8. Gestion des vidéos | Upload/lien de vidéos, miniatures, catégories, publication. |
| 9. Gestion de la Web TV | Créer/modifier les flux TV, activer/désactiver les directs, URL HLS. |
| 10. Gestion des directs | Activer/désactiver un direct, consulter l'état du flux. |
| 11. Gestion des podcasts | Créer des séries, gérer les épisodes et flux RSS. |
| 12. Gestion des émissions | Programmer les émissions TV (titre, couverture, horaires). |
| 13. Gestion des commentaires | Approuver, signaler, supprimer des commentaires. |
| 14. Gestion des utilisateurs | Activer/désactiver des comptes, gérer les rôles. |
| 15. Gestion des publicités | Créer des bannières, publicités interstitielles, pré-roll vidéo. |
| 16. Gestion des sponsors | Gérer les sponsors d'émissions (logo, site web). |
| 17. Gestion des notifications | Créer et envoyer des notifications (push, web, interne). |
| 18. Gestion de la newsletter | Gérer les abonnés, langues, envois. |
| 19. Gestion des langues | Configurer les langues disponibles (fr, ht). |
| 20. Gestion des paramètres | Nom du média, signature, couleurs, maintenance, etc. |
| 21. Statistiques et rapports | Audience, articles les plus lus, vidéos les plus vues. |
| 22. Journal d'audit | Consulter l'historique des actions sensibles. |

## Workflow éditorial dans le CMS

Un journaliste crée un article en brouillon → le soumet → le rédacteur en chef valide → l'article est publié (ou planifié). Un journaliste ne peut jamais publier directement.

## Sécurité

- Toutes les actions sont journalisées dans `audit_logs`.
- Les politiques RLS restreignent l'accès aux données selon le rôle.
- La clé `service_role` de Supabase n'est jamais exposée côté client.

## Données de démonstration

Les données présentes dans le seed (rôles, catégories, paramètres) sont uniquement pour le développement et les tests.
