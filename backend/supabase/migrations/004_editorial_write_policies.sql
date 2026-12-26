-- ============================================================================
-- 004 - Politiques RLS d'écriture éditoriale (CMS /admin)
--
-- Les tables article_translations, article_categories et article_media
-- n'avaient qu'une politique de lecture publique : un journaliste ou un
-- rédacteur ne pouvait donc pas enregistrer un article depuis le CMS.
-- Cette migration ajoute les politiques d'écriture pour les rôles éditoriaux
-- et l'insertion dans le journal d'audit (audit_logs) par son auteur.
--
-- À exécuter une seule fois dans Supabase → SQL Editor → New query → Run.
-- Prérequis : 003_fix_rls_recursion.sql (fonction public.user_has_any_role).
-- ============================================================================

-- 1) Traductions d'articles (FR / HT) : lecture publique (déjà en place)
DROP POLICY IF EXISTS "article_translations_editorial_write" ON public.article_translations;
CREATE POLICY "article_translations_editorial_write" ON public.article_translations
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']));

-- 2) Catégories d'articles : liaison article <-> catégorie
DROP POLICY IF EXISTS "article_categories_editorial_write" ON public.article_categories;
CREATE POLICY "article_categories_editorial_write" ON public.article_categories
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']));

-- 3) Médias attachés aux articles (images de une, vidéos, documents)
DROP POLICY IF EXISTS "article_media_editorial_write" ON public.article_media;
CREATE POLICY "article_media_editorial_write" ON public.article_media
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE']));

-- 4) Journal d'audit : chaque utilisateur éditorial peut insérer ses propres
--    entrées (user_id = auth.uid()) ; la lecture reste réservée aux admins.
DROP POLICY IF EXISTS "audit_logs_editorial_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_editorial_insert" ON public.audit_logs
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR','JOURNALISTE'])
  );

-- Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
