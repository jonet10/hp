# DOCUMENTATION DE LA BASE DE DONNÉES — HAÏTI PREMIÈRE

## Vue d'ensemble

La base de données est hébergée sur **Supabase PostgreSQL**. Elle contient toutes les tables nécessaires au fonctionnement éditorial, à la gestion des utilisateurs, à la Web TV, aux vidéos, aux podcasts, aux commentaires, aux notifications, à la monétisation et à l'audit.

Le schéma complet est défini dans : `backend/supabase/migrations/001_initial_schema.sql`,
complété par les migrations numérotées (dont `006_web_tv_platform.sql` et
`007_tv_programs_publication.sql` pour la plateforme Web TV/IPTV).

## Tables principales

### Identité et sécurité
| Table | Description |
|-------|-------------|
| `profiles` | Profils utilisateurs liés à Supabase Auth (soft delete) |
| `roles` | Rôles : SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, JOURNALISTE, EDITEUR, MODERATEUR, UTILISATEUR |
| `permissions` | Permissions granulaires (articles.create, articles.publish, etc.) |
| `role_permissions` | Liaison rôle ↔ permission |
| `user_roles` | Affectation de rôles aux utilisateurs |
| `audit_logs` | Journal des actions sensibles |

### Éditorial
| Table | Description |
|-------|-------------|
| `authors` | Auteurs / journalistes |
| `categories` | Catégories d'articles (arborescence possible via parent_id) |
| `articles` | Articles (statut : draft, submitted, in_review, approved, scheduled, published, unpublished, archived) |
| `article_translations` | Traductions (fr, ht) liées au même article |
| `article_categories` | Liaison article ↔ catégories |
| `article_revisions` | Historique des modifications |
| `article_media` | Médias attachés aux articles |
| `tags`, `article_tags` | Mots-clés |

### Vidéos et Web TV
| Table | Description |
|-------|-------------|
| `video_categories` | Catégories de vidéos |
| `videos` | Vidéos à la demande (URL HLS/storage externe, pas de gros fichiers en base) |
| `tv_streams` | Chaînes/flux de la Web TV : hls_url, provider, statut (pending/online/offline/invalid/maintenance/disabled), pays, langues, catégories, chaîne officielle HP, verrou éditorial, suivi de vérification (last_checked_at, consecutive_failures) |
| `tv_programs` | Programmation des émissions (direct, replay, archives), publication (`is_published`), liens EPG |
| `tv_providers` | Fournisseurs de flux déclarés (jamais de fournisseur codé en dur) |
| `tv_countries` | Référentiel pays (code ISO, langues par défaut) |
| `tv_languages` | Référentiel langues |
| `tv_categories` | Référentiel catégories de chaînes (FR/EN) |
| `tv_rights` | Droits de diffusion par chaîne (1 ligne, UNIQUE stream_id) : pending/confirmed/public_domain/not_authorized/internal_only, justificatif, vérificateur |
| `tv_epg_sources` | Sources XMLTV (guides électroniques) |
| `tv_import_jobs` | Historique des jobs d'import/synchronisation iptv-org |
| `tv_stream_checks` | Historique des vérifications de flux (monitoring) |
| `tv_incidents` | Incidents ouverts/résolus par les échecs de monitoring répétés |
| `tv_favorites` | Favoris chaînes par utilisateur (PK user_id+stream_id) |
| `tv_watch_history` | Historique de visionnage par utilisateur |
| `tv_settings` | Réglages de l'automatisation Web TV (intervalles, seuils, auto-ajout) |

**Règle de publication (règle absolue n°7)** : une chaîne n'est publique que si
`tv_stream_is_public(stream_id)` est vrai — `is_active`, statut `online`, flux HLS renseigné et
droits validés (`confirmed`/`public_domain`) ou chaîne officielle Haïti Première.

### Podcasts
| Table | Description |
|-------|-------------|
| `podcasts` | Séries de podcasts |
| `podcast_episodes` | Épisodes audio (URL audio, durée, reprise) |

### Communauté
| Table | Description |
|-------|-------------|
| `comments` | Commentaires (texte brut, pas de HTML) avec réponses (parent_id) |
| `comment_reports` | Signalements de commentaires |
| `reactions` | Réactions (like, love, etc.) |
| `bookmarks` | Favoris utilisateurs |
| `reading_history` | Historique de lecture |

### Notifications
| Table | Description |
|-------|-------------|
| `notifications` | Notifications (globales ou par utilisateur) |
| `notification_preferences` | Préférences par utilisateur, canal et catégorie |

### Monétisation
| Table | Description |
|-------|-------------|
| `advertisements` | Publicités (bannières, interstitiels, pré-roll vidéo) |
| `sponsors` | Sponsors d'émissions |

### Divers
| Table | Description |
|-------|-------------|
| `app_settings` | Paramètres globaux du média |
| `newsletter_subscribers` | Abonnés à la newsletter |
| `analytics_events` | Événements d'audience |

## Sécurité : Row Level Security (RLS)

RLS est activé sur **toutes** les tables. Les politiques principales :

- **Lecture publique** : articles publiés, catégories actives, vidéos publiées, TV, podcasts, commentaires approuvés, publicités actives, sponsors.
- **Écriture restreinte** : les articles ne peuvent être modifiés que par leur auteur (brouillons/soumis) ou par les rôles admin/éditeur/chef.
- **Données propres** : profils, bookmarks, historique, réactions, préférences notifications accessibles uniquement par le propriétaire.
- **Audit** : lecture des logs réservée aux rôles SUPER_ADMIN et ADMIN.

## Index

Des index sont créés sur les colonnes fréquemment interrogées : `articles(status)`, `articles(published_at)`, `videos(is_published, created_at)`, `tv_streams(is_live, is_active)`, `comments(article_id)`, `notifications(user_id)`, etc.

## Soft delete

Les tables `profiles`, `comments`, `articles` disposent d'une colonne `deleted_at` pour la suppression logique.

## Données de démonstration

Le fichier `backend/supabase/seed/001_demo_data.sql` contient des rôles, permissions, catégories et paramètres de démonstration. Ces données sont **uniquement pour le développement et les tests** et ne doivent pas être injectées en production sans décision explicite.

## Migrations

Les migrations sont versionnées dans `backend/supabase/migrations/`. Toute modification de schéma doit faire l'objet d'une nouvelle migration numérotée séquentiellement.
