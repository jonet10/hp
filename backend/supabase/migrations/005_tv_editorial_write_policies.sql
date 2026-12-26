-- ============================================================================
-- 005 - Politiques RLS d'écriture pour la Web TV (CMS /admin/tv)
--
-- Les tables tv_streams et tv_programs n'avaient qu'une politique de lecture
-- publique : l'administration ne pouvait ni créer de flux, ni lancer un direct,
-- ni programmer une émission. Cette migration autorise l'écriture aux rôles
-- éditoriaux habilités (SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, EDITEUR).
--
-- À exécuter une seule fois dans Supabase → SQL Editor → New query → Run.
-- Prérequis : 003_fix_rls_recursion.sql (fonction public.user_has_any_role).
-- ============================================================================

-- 1) Flux TV (création, modification, activation du direct, suppression)
DROP POLICY IF EXISTS "tv_streams_editorial_write" ON public.tv_streams;
CREATE POLICY "tv_streams_editorial_write" ON public.tv_streams
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

-- 2) Programmes TV (grille des programmes)
DROP POLICY IF EXISTS "tv_programs_editorial_write" ON public.tv_programs;
CREATE POLICY "tv_programs_editorial_write" ON public.tv_programs
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

-- Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
