# WORKFLOW ÉDITORIAL — HAÏTI PREMIÈRE

## Rôles et responsabilités

| Rôle | Pouvoirs |
|------|----------|
| SUPER_ADMIN | Accès total, gestion des comptes, permissions, configuration globale, infrastructure. |
| ADMIN | Gestion générale du média, utilisateurs, contenu, émissions, statistiques. |
| REDACTEUR_EN_CHEF | Gestion éditoriale, validation des articles, planification, attribution des sujets, correction. |
| JOURNALISTE | Création d'articles, modification de ses brouillons, ajout d'images, soumission pour validation, consultation de ses publications. |
| EDITEUR | Correction des articles, modification du contenu, préparation de la publication. |
| MODERATEUR | Gestion des commentaires, signalements, modération communautaire. |
| UTILISATEUR | Lecture, commentaires, favoris, partage, gestion de son profil. |

## Cycle de vie d'un article

```
BROUILLON → SOUMIS → EN RÉVISION → APPROUVÉ → PROGRAMMÉ → PUBLIÉ
```

États détaillés :

1. **BROUILLON (draft)** : création par un journaliste. Pas de publication possible.
2. **SOUMIS (submitted)** : le journaliste soumet son article pour validation.
3. **EN RÉVISION (in_review)** : le rédacteur en chef ou un éditeur examine l'article.
4. **APPROUVÉ (approved)** : l'article est validé éditorialement, prêt à être publié.
5. **PROGRAMMÉ (scheduled)** : l'article est planifié pour une publication à une date donnée.
6. **PUBLIÉ (published)** : l'article est visible sur le site web et l'application mobile.
7. **UNPUBLISHED (unpublished)** : l'article est retiré de la publication (peut être republié).
8. **ARCHIVÉ (archived)** : l'article est archivé (plus accessible publiquement, conservé en base).

## Règle absolue

**Un journaliste ne doit jamais pouvoir publier directement un article sans autorisation éditoriale.** Seul un rôle disposant de la permission `articles.publish` (REDACTEUR_EN_CHEF, ADMIN, SUPER_ADMIN) peut passer un article en statut publié.

## Historique et corrections

- Chaque modification significative d'un article génère une entrée dans `article_revisions` (éditeur, résumé du changement, horodatage).
- Les corrections d'articles publiés sont identifiées comme telles (mention éditoriale).
- Le soft delete permet de conserver l'historique en cas de suppression.

## Planification et dépublication

- Publication immédiate possible après approbation.
- Planification à une date future via le champ `scheduled_at`.
- Dépublication via le champ `unpublish_at` (retrait à une date donnée ou immédiat).
- Archivage pour retrait définitif de la visibilité publique.

## Vérification du parcours

Le parcours de test critique est :
1. Un administrateur crée un compte journaliste.
2. Le journaliste se connecte.
3. Il crée un article (brouillon).
4. Il soumet l'article.
5. Le rédacteur en chef le valide.
6. L'article est publié.
7. Il apparaît sur le site web.
8. Il apparaît dans l'application mobile.
9. Une notification peut être envoyée.
10. Un utilisateur peut consulter et enregistrer l'article.
