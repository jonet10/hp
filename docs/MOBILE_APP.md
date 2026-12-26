# GUIDE DE L'APPLICATION MOBILE — HAÏTI PREMIÈRE

## Vue d'ensemble

Application mobile développée avec **Flutter**, ciblant **Android** et **iOS**. Conçue pour être rapide, fluide et optimisée pour les connexions Internet faibles.

## Navigation principale

5 onglets de navigation bas :
1. **Accueil** — articles à la une, direct TV, vidéos populaires, podcasts.
2. **Actualités** — liste paginée des articles par catégorie.
3. **TV** — Web TV en direct (flux HLS), prochain programme, replay.
4. **Vidéos** — vidéothèque avec catégories, recherche, vidéos similaires.
5. **Profil** — connexion, gestion du compte, favoris, historique, préférences de langue et notifications.

## Fonctionnalités

- **Authentification** : connexion/inscription via Supabase Auth.
- **Actualités** : lecture d'articles, cache pour lecture hors ligne, pagination.
- **Web TV / Direct vidéo** : lecteur vidéo HTML5 adaptatif, indicateur LIVE, qualité adaptative, reconnexion automatique, gestion des interruptions réseau.
- **Vidéos à la demande** : lecture, miniatures, durée, description, partage.
- **Podcasts** : lecteur audio avec lecture en arrière-plan, contrôle de vitesse, barre de progression, reprise de lecture, téléchargement hors ligne (si autorisé).
- **Notifications push** : Firebase Cloud Messaging (FCM), préférences par utilisateur et par catégorie.
- **Recherche** : recherche d'articles, vidéos, podcasts.
- **Favoris** : enregistrement d'articles, vidéos, épisodes.
- **Historique** : historique de lecture des articles.
- **Commentaires** : lecture et publication de commentaires modérés.
- **Partage** : partage d'articles, vidéos, émissions.
- **Profil utilisateur** : modification des informations, gestion de la langue (fr/ht).
- **Gestion des langues** : basculement français / créole haïtien.

## Optimisations faible connectivité

- Mise en cache des articles déjà lus.
- Compression et chargement différé des images (WebP).
- Pagination pour limiter la quantité de données transférées.
- Lecteur vidéo adaptatif (qualité selon la connexion).
- Reconnexion automatique au flux vidéo en cas de coupure.
- Gestion explicite des erreurs réseau.
- Mode lecture hors ligne pour les articles déjà enregistrés (favoris).
- Synchronisation lorsque la connexion revient.

## Notifications

- Notifications mobiles via Firebase Cloud Messaging (si configuré).
- Notifications lorsque l'application est fermée.
- Préférences de notification par utilisateur et par catégorie (breaking news, nouvel article, nouveau direct, etc.).
- Pas d'envoi automatique pour chaque article (choix éditorial).

## Données de démonstration

Aucune donnée d'actualité fictive n'est présentée comme réelle. Les contenus affichés proviennent de la base de données Supabase (articles publiés).

## Configuration requise

- Projet Supabase (URL + clé anon).
- Projet Firebase pour FCM (notifications push).
- Fournisseur de flux HLS pour la Web TV (optionnel, l'interface fonctionne sans direct).
