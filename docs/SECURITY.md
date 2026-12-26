# DOCUMENTATION DE SÉCURITÉ — HAÏTI PREMIÈRE

## Principes

La sécurité est obligatoire et intégrée dès la conception. Aucun contrôle visuel ne suffit à protéger une fonctionnalité : toutes les vérifications sont effectuées côté serveur.

## Authentification

- Utilisation de **Supabase Auth** pour la gestion des comptes et des sessions.
- Réinitialisation sécurisée des mots de passe via les emails de confirmation/reinitialisation de Supabase.
- Gestion des sessions côté client (stockage du token JWT, renouvellement automatique).
- Aucun mot de passe stocké en clair.

## Contrôle d'accès par rôle (RBAC)

Rôles définis : SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, JOURNALISTE, EDITEUR, MODERATEUR, UTILISATEUR.

Chaque rôle possède des permissions granulaires stockées dans la table `permissions` et liées via `role_permissions`. Les politiques RLS de PostgreSQL enforcent ces règles au niveau de la base de données.

Exemple : un journaliste ne peut jamais publier directement un article. Seul un rôle `REDACTEUR_EN_CHEF`, `ADMIN` ou `SUPER_ADMIN` peut passer un article au statut `published`.

## Row Level Security (RLS)

RLS est activé sur toutes les tables exposées. Les politiques définissent qui peut lire/écrire quelles lignes. Par exemple :

- `articles` : lecture publique pour les articles publiés ; écriture restreinte à l'auteur (brouillons) ou aux rôles éditoriaux.
- `profiles` : écriture uniquement par le propriétaire du profil.
- `audit_logs` : lecture réservée à SUPER_ADMIN et ADMIN.

## Clés secrètes

- La clé Supabase `service_role` **NE DOIT JAMAIS** être exposée dans le navigateur, l'application mobile ou tout code côté client.
- Seule la clé `anon` (publique, limitée par RLS) est utilisée côté client.
- Les clés API externes (Firebase, fournisseur de streaming) sont stockées dans les variables d'environnement du serveur / Edge Functions uniquement.

## Protection des données

- Pas de stockage de fichiers vidéo volumineux dans PostgreSQL.
- Validation des fichiers uploadés (type MIME, taille maximale).
- Protection XSS : les commentaires sont stockés en texte brut, aucun HTML ni script n'est autorisé.
- Protection CSRF à configurer selon le mode d'authentification (cookies vs tokens).
- Rate limiting à implémenter (via Supabase, un proxy ou un Edge Function) pour les endpoints sensibles (authentification, envoi de commentaires, notifications).

## Journal d'audit

Toutes les actions sensibles (publication d'article, création d'utilisateur, modification de paramètres, modération de commentaire) sont enregistrées dans la table `audit_logs` avec : utilisateur, action, entité, valeurs avant/après, adresse IP, user agent, horodatage.

## Tests de sécurité obligatoires

Un test doit vérifier qu'un utilisateur ayant le rôle `JOURNALISTE` ne peut pas accéder aux fonctions réservées à l'administration (lecture/écriture sur les tables d'administration, publication directe d'article, etc.).

## Variables d'environnement sensibles

Ne jamais committer de valeurs réelles. Fournir un `.env.example` avec des placeholders.
