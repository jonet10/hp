# WEB TV ET STREAMING — HAÏTI PREMIÈRE

## Vue d'ensemble

Module de télévision numérique nommé **HAÏTI PREMIÈRE TV**. Permet la diffusion vidéo en direct, le replay et les archives vidéo.

## Fonctionnalités

- Diffusion vidéo en direct (lecteur HTML5).
- Compatibilité HLS (HTTP Live Streaming).
- Mode plein écran.
- Contrôle du volume.
- Qualité adaptative (selon la connexion et le fournisseur).
- Indicateur LIVE.
- Gestion des interruptions et reconnexion automatique.
- Informations sur le programme diffusé.
- Programmation des émissions (horaires, titre, couverture).
- Replay et archives vidéo.

## Back-office TV

Dans le CMS administratif :
- Créer un flux TV.
- Modifier un flux.
- Activer/désactiver un direct.
- Définir une URL HLS.
- Programmer une émission (titre, couverture, heure de début/fin).
- Consulter l'état du flux.
- Gérer les rediffusions.

## Architecture streaming (abstraite)

La table `tv_streams` contient :
- `hls_url` : URL du flux HLS.
- `provider` : nom du fournisseur de streaming (ex: "generic", "aws", "cloudflare", etc.).

Cette abstraction permet de changer de fournisseur de streaming sans modifier le code de l'application. Aucun fournisseur n'est codé en dur.

## Règles importantes

- **Ne jamais stocker de fichiers vidéo volumineux directement dans PostgreSQL.** Les vidéos doivent être hébergées sur un service de stockage et de streaming adapté (S3 + CloudFront, plateforme de streaming spécialisée, etc.).
- Le système doit fonctionner même si aucun direct n'est actif. Dans ce cas, l'interface affiche une élégante carte avec le prochain programme et les dernières vidéos.
- **Ne pas intégrer de flux externes sans autorisation de diffusion.**

## États de l'interface TV

| État | Affichage |
|------|-----------|
| Direct actif | Lecteur vidéo en direct avec indicateur LIVE et programme en cours. |
| Aucun direct | Carte avec le prochain programme programmé + dernières vidéos à la demande. |
| Flux non configuré | Message indiquant que le direct n'est pas encore configuré (lien vers l'admin pour l'administrateur). |
