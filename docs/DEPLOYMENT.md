# GUIDE DE DÉPLOIEMENT — HAÏTI PREMIÈRE

## Environnements

Trois environnements sont prévus :
- **Development** : développement local.
- **Staging** : recette, tests avant production.
- **Production** : mise en ligne publique.

## Variables d'environnement

Un fichier `.env.example` doit être créé à la racine de chaque application (web, mobile, admin). Les valeurs réelles ne doivent jamais être committées.

### Exemple `.env.example` (Supabase)

```env
# Supabase (commun aux trois applications)
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon_publique

# Application
NEXT_PUBLIC_APP_URL=https://haitipremiere.example.com
NEXT_PUBLIC_DEFAULT_LANGUAGE=fr

# Firebase Cloud Messaging (notifications mobiles) — optionnel, à configurer
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Fournisseur de streaming HLS — optionnel, à configurer selon le prestataire
NEXT_PUBLIC_STREAMING_PROVIDER=generic
NEXT_PUBLIC_STREAMING_HLS_URL=
```

### Clés secrètes (côté serveur / Edge Functions uniquement)

Ces clés ne doivent **jamais** apparaître côté client :
- `SUPABASE_SERVICE_ROLE_KEY` — clé de service Supabase (accès total, contournant RLS).
- Clés API du fournisseur de streaming.
- Clés de notification (Firebase Admin SDK).

## Déploiement du backend (Supabase)

1. Créer un projet Supabase.
2. Appliquer les migrations : `backend/supabase/migrations/001_initial_schema.sql`.
3. Configurer les politiques RLS (déjà incluses dans la migration).
4. Configurer Supabase Auth (emails, bestätigung, réinitialisation de mot de passe).
5. Créer un bucket Storage pour les images (articles, auteurs, couvertures TV).
6. Déployer les Edge Functions dans `backend/supabase/edge_functions/`.

## Déploiement du site web (Next.js)

1. Installer les dépendances : `npm install` (ou `yarn` / `pnpm`).
2. Copier `.env.example` vers `.env.local` et renseigner les valeurs.
3. Build : `npm run build`.
4. Démarrer : `npm start` ou déployer sur Vercel / Netlify / serveur Node.js.

## Déploiement de l'application mobile (Flutter)

1. Installer le SDK Flutter.
2. `flutter pub get` pour installer les dépendances.
3. Configurer `google-services.json` (Android) et `GoogleService-Info.plist` (iOS) pour Firebase (notifications push).
4. Build Android : `flutter build apk` ou `flutter build appbundle`.
5. Build iOS : `flutter build ipa` (nécessite un Mac et Xcode).

## Déploiement du back-office (Next.js, route /admin)

Le back-office peut être déployé en tant que sous-application Next.js ou sur le même projet que le site public, avec une protection par middleware vérifiant le rôle de l'utilisateur.

## Sauvegarde et restauration

- **Sauvegarde** : utiliser les outils de sauvegarde Supabase (pg_dump ou backup automatisé de la plateforme).
- **Restauration** : restaurer le dump SQL sur un nouveau projet Supabase, puis réappliquer les migrations et les policies RLS.
- Fréquence recommandée : quotidienne, avec conservation d'au moins 7 jours.

## Maintenance

- Surveiller les logs Supabase (auth, API, Edge Functions).
- Vérifier les politiques RLS après chaque modification de schéma.
- Nettoyer les anciens fichiers dans Supabase Storage.
- Mettre à jour les dépendances régulièrement.

## Domaine personnalisable

Le média doit pouvoir utiliser un domaine personnalisable (ex: `haitipremiere.ht` ou `haitipremiere.com`). Configurer le DNS et la variable `NEXT_PUBLIC_APP_URL` en conséquence.
