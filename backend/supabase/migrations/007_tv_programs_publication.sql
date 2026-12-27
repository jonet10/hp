-- ============================================================================
-- 007 - Web TV : publication des programmes et visibilité publique stricte
--
-- * tv_programs.is_published : publier / dépublier un programme ou un direct
-- * tv_programs.is_direct    : réservation de direct (Directs Haïti Première)
-- * tv_stream_is_public()    : une chaîne n'est publique que si elle est
--                              active, en ligne, avec un flux, et que ses
--                              droits sont validés (ou chaîne officielle HP)
-- * paramètres additionnels de synchronisation
--
-- Idempotente. Prérequis : 006_web_tv_platform.sql.
-- ============================================================================

ALTER TABLE public.tv_programs
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_direct boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_tv_programs_stream_start ON public.tv_programs(stream_id, start_at);
CREATE INDEX IF NOT EXISTS idx_tv_programs_published_start ON public.tv_programs(is_published, start_at);

-- Visibilité publique : en ligne + active + flux + droits validés (ou officiel HP)
CREATE OR REPLACE FUNCTION public.tv_stream_is_public(p_stream_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tv_streams s
    LEFT JOIN public.tv_rights r ON r.stream_id = s.id
    WHERE s.id = p_stream_id
      AND s.is_active = true
      AND s.status = 'online'
      AND s.hls_url IS NOT NULL
      AND (s.is_official = true OR r.rights_status IN ('confirmed', 'public_domain'))
  );
$$;

DROP POLICY IF EXISTS "tv_programs_public_read" ON public.tv_programs;
CREATE POLICY "tv_programs_public_read" ON public.tv_programs FOR SELECT
  USING (
    (is_published AND public.tv_stream_is_public(stream_id))
    OR public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR'])
  );

INSERT INTO public.tv_settings (key, value) VALUES
  ('sync_auto_add', 'false'::jsonb),
  ('last_monitor_run_at', 'null'::jsonb),
  ('last_sync_run_at', 'null'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
