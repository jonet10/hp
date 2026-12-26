# GUIDE DE TESTS — HAÏTI PREMIÈRE

## Types de tests

- Tests unitaires.
- Tests d'intégration.
- Tests API.
- Tests des permissions (RBAC).
- Tests RLS (Row Level Security).
- Tests d'authentification.
- Tests du workflow éditorial.
- Tests de publication.
- Tests des notifications.
- Tests du lecteur vidéo.
- Tests de navigation mobile.
- Tests responsive.
- Tests de sécurité.

## Parcours de test critique (obligatoire)

Le parcours suivant doit être vérifié end-to-end :

1. Un administrateur crée un journaliste.
2. Le journaliste se connecte.
3. Il crée un article (brouillon).
4. Il soumet son article.
5. Le rédacteur en chef le valide.
6. L'article est publié.
7. Il apparaît sur le site web (`/actualites` ou `/article/[slug]`).
8. Il apparaît dans l'application mobile (onglet Actualités).
9. Une notification peut être envoyée.
10. Un utilisateur peut consulter et enregistrer l'article (favori).

## Autres parcours à vérifier

- **Direct TV** : activation d'un direct depuis l'admin, affichage du lecteur LIVE sur le site et l'app, reconnexion après coupure, affichage du prochain programme quand aucun direct n'est actif.
- **Podcasts** : création d'un épisode, lecture audio, reprise de lecture, contrôle de vitesse.
- **Modération** : publication d'un commentaire, signalement, approbation/rejet par un modérateur, suppression.
- **Publication planifiée** : création d'un article programmé à une date future, vérification qu'il n'apparaît pas avant la date, qu'il apparaît après.
- **Journaliste ne peut pas publier directement** : tentative de passage d'un article en `published` par un journaliste doit être rejetée.

## Tests de sécurité

- Vérifier qu'un journaliste ne peut pas accéder aux fonctions d'administration (lecture/écriture sur les tables admin).
- Vérifier que la clé `service_role` n'est pas exposée côté client.
- Vérifier qu'aucun HTML/JS n'est exécutable dans un commentaire.
- Vérifier les politiques RLS sur chaque table (tentative d'accès par un rôle non autorisé).

## Environnement de test

Les tests doivent être exécutés sur un environnement **staging** avec la base de données de démonstration clairement identifiée. Aucune donnée de production ne doit être utilisée pour les tests.

## Automatisation

Les tests peuvent être automatisés avec :
- Flutter : `flutter test` pour l'application mobile.
- Next.js : Jest / Vitest + Playwright ou Cypress pour le site web et l'admin.
- Supabase : tests SQL sur les politiques RLS.

## Critère de fin de test

Une fonctionnalité n'est considérée comme terminée que si :
1. Elle est développée.
2. Elle a été testée (unitaires + intégration + parcours réel).
3. Les tests de sécurité sont passés.
4. Le build passe sans erreur de compilation.
