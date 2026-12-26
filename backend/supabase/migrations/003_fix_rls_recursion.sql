-- ============================================================================
-- 003 — Correctif RLS : récursion infinie sur public.user_roles
--
-- Les politiques d'administration interrogeaient directement public.user_roles,
-- ce qui déclenche « infinite recursion detected in policy for relation user_roles ».
-- Solution : une fonction SECURITY DEFINER qui vérifie les rôles sans repasser
-- par les politiques RLS de user_roles.
--
-- À exécuter une seule fois dans Supabase → SQL Editor → New query → Run.
-- ============================================================================

-- 1) Fonction utilitaire : l'utilisateur connecté a-t-il l'un des rôles donnés ?
CREATE OR REPLACE FUNCTION public.user_has_any_role(role_names text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND r.name = ANY (role_names)
  );
$$;

REVOKE ALL ON FUNCTION public.user_has_any_role(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_has_any_role(text[]) TO anon, authenticated;

-- 2) user_roles : lecture de ses propres rôles (ou admin), écriture admin uniquement
DROP POLICY IF EXISTS "user_roles_public_read" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_admin_write" ON public.user_roles;

CREATE POLICY "user_roles_read_own_or_admin" ON public.user_roles
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN'])
  );

CREATE POLICY "user_roles_admin_write" ON public.user_roles
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- 3) articles : gestion éditoriale
DROP POLICY IF EXISTS "articles_admin_manage" ON public.articles;
CREATE POLICY "articles_admin_manage" ON public.articles
  FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

-- 4) commentaires : suppression par les modérateurs / admins
DROP POLICY IF EXISTS "comments_mod_delete" ON public.comments;
CREATE POLICY "comments_mod_delete" ON public.comments
  FOR DELETE
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','MODERATEUR']));

-- 5) newsletter : lecture admin
DROP POLICY IF EXISTS "newsletter_admin_read" ON public.newsletter_subscribers;
CREATE POLICY "newsletter_admin_read" ON public.newsletter_subscribers
  FOR SELECT
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- 6) journal d'audit : lecture admin
DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- 7) analytics : lecture admin
DROP POLICY IF EXISTS "analytics_admin_read" ON public.analytics_events;
CREATE POLICY "analytics_admin_read" ON public.analytics_events
  FOR SELECT
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- 8) signalements de commentaires : lecture modérateur/admin
DROP POLICY IF EXISTS "comment_reports_mod_read" ON public.comment_reports;
CREATE POLICY "comment_reports_mod_read" ON public.comment_reports
  FOR SELECT
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','MODERATEUR']));

-- Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
