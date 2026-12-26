-- ============================================================================
-- 002 — Correctifs appliqués après la création initiale du schéma
--
-- 1) Clé étrangère manquante article_translations.article_id -> articles.id
--    (nécessaire pour que l'API Supabase/PostgREST puisse joindre les tables)
-- 2) GRANTs manquants : sans eux, PostgreSQL renvoie « permission denied »
--    avant même d'évaluer les politiques RLS.
--
-- À exécuter une seule fois dans Supabase → SQL Editor → New query → Run.
-- ============================================================================

-- 1) Clé étrangère article_translations -> articles
ALTER TABLE public.article_translations
  DROP CONSTRAINT IF EXISTS article_translations_article_id_fkey;

ALTER TABLE public.article_translations
  ADD CONSTRAINT article_translations_article_id_fkey
  FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;

-- 2) Droits d'accès (les politiques RLS continuent de filtrer ligne par ligne)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Lecture : tout le public, filtrée par les politiques RLS
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;

-- Écriture : uniquement les utilisateurs connectés (RLS filtre par rôle / propriétaire)
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

-- Formulaires publics autorisés par RLS (newsletter, statistiques, signalement)
GRANT INSERT ON public.newsletter_subscribers, public.analytics_events, public.comment_reports TO anon;

-- Séquences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- service_role (côté serveur uniquement) conserve tous les droits
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 3) Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
