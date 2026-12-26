-- ============================================================================
-- DONNÉES DE DÉMONSTRATION — HAÏTI PREMIÈRE
-- ============================================================================
-- ATTENTION : Ces données sont exclusivement destinées au développement et aux tests.
-- Elles doivent être clairement identifiées comme des données de démonstration
-- et ne doivent JAMAIS être injectées en production sans décision explicite.
-- ============================================================================

-- Rôles
INSERT INTO public.roles (name, label, description) VALUES
('SUPER_ADMIN', 'Super Administrateur', 'Accès total, gestion des comptes, permissions, configuration globale.'),
('ADMIN', 'Administrateur', 'Gestion générale du média, utilisateurs, contenu, émissions, statistiques.'),
('REDACTEUR_EN_CHEF', 'Rédacteur en Chef', 'Gestion éditoriale, validation des articles, planification, attribution des sujets.'),
('JOURNALISTE', 'Journaliste', 'Création d articles, modification de ses brouillons, soumission pour validation.'),
('EDITEUR', 'Éditeur', 'Correction des articles, modification du contenu, préparation de la publication.'),
('MODERATEUR', 'Modérateur', 'Gestion des commentaires, signalement des contenus, modération communautaire.'),
('UTILISATEUR', 'Utilisateur', 'Lecture, commentaires, favoris, partage, gestion de son profil.')
ON CONFLICT (name) DO NOTHING;

-- Permissions de base
INSERT INTO public.permissions (code, label, description) VALUES
('articles.create', 'Créer des articles', 'Permet de créer des articles (brouillons).'),
('articles.edit_own', 'Modifier ses propres articles', 'Permet de modifier ses propres brouillons et articles soumis.'),
('articles.submit', 'Soumettre un article', 'Permet de soumettre un article pour validation éditoriale.'),
('articles.publish', 'Publier des articles', 'Permet de publier directement des articles (admin/chef seulement).'),
('articles.validate', 'Valider des articles', 'Permet de valider/rejeter des articles soumis (rédacteur en chef).'),
('admin.users', 'Gestion des utilisateurs', 'Gestion des comptes utilisateurs et rôles.'),
('admin.content', 'Gestion du contenu', 'Gestion globale du contenu éditorial.'),
('admin.tv', 'Gestion de la Web TV', 'Gestion des flux TV, directs, programmes.'),
('admin.comments', 'Modération des commentaires', 'Modération, signalements, suppression de commentaires.'),
('admin.settings', 'Gestion des paramètres', 'Configuration globale du média.')
ON CONFLICT (code) DO NOTHING;

-- Affectation permissions aux rôles (exemple)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'ADMIN' AND p.code IN ('articles.create','articles.edit_own','articles.submit','articles.publish','articles.validate','admin.users','admin.content','admin.tv','admin.comments','admin.settings')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'REDACTEUR_EN_CHEF' AND p.code IN ('articles.create','articles.edit_own','articles.submit','articles.publish','articles.validate','admin.content')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'JOURNALISTE' AND p.code IN ('articles.create','articles.edit_own','articles.submit')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'EDITEUR' AND p.code IN ('articles.create','articles.edit_own','articles.submit','articles.publish')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'MODERATEUR' AND p.code IN ('admin.comments')
ON CONFLICT DO NOTHING;

-- Catégories (démonstration)
INSERT INTO public.categories (name, slug, description, color, is_active) VALUES
('Actualités Nationales', 'actualites-nationales', 'Actualités d Haïti.', '#0E2A8C', true),
('Actualités Internationales', 'actualites-internationales', 'Actualités du monde.', '#0E2A8C', true),
('Politique', 'politique', 'Actualités politiques.', '#CE1126', true),
('Économie', 'economie', 'Actualités économiques.', '#0E2A8C', true),
('Société', 'societe', 'Actualités sociales.', '#0E2A8C', true),
('Sécurité', 'securite', 'Actualités de sécurité.', '#CE1126', true),
('Culture', 'culture', 'Actualités culturelles.', '#0E2A8C', true),
('Sports', 'sports', 'Actualités sportives.', '#0E2A8C', true),
('Technologie', 'technologie', 'Actualités technologiques.', '#0E2A8C', true),
('Éducation', 'education', 'Actualités éducatives.', '#0E2A8C', true),
('Santé', 'sante', 'Actualités de santé.', '#0E2A8C', true),
('Reportages', 'reportages', 'Reportages de terrain.', '#0E2A8C', true)
ON CONFLICT (slug) DO NOTHING;

-- Paramètres de l application
INSERT INTO public.app_settings (key, value, description) VALUES
('media_name', '"Haïti Première"', 'Nom commercial du média.'),
('media_tagline', '"L information au cœur d Haïti."', 'Signature du média.'),
('primary_color', '"#0E2A8C"', 'Couleur principale (bleu profond).'),
('secondary_color', '"#CE1126"', 'Couleur secondaire (rouge).'),
('default_language', '"fr"', 'Langue par défaut (fr ou ht).'),
('maintenance_mode', 'false', 'Mode maintenance.')
ON CONFLICT (key) DO NOTHING;

-- Flux TV (exemple - aucun flux externe réel, fournisseur générique non configuré)
INSERT INTO public.tv_streams (name, slug, hls_url, provider, is_active, is_live) VALUES
('Haïti Première TV', 'haiti-premiere-tv', NULL, 'generic', true, false)
ON CONFLICT (slug) DO NOTHING;

COMMENT ON TABLE public.roles IS 'Rôles utilisateurs du système éditorial.';
COMMENT ON TABLE public.permissions IS 'Permissions granulaires par rôle.';
-- Ces données sont uniquement pour le développement et les tests.
