-- ============================================================================
-- 006 - Plateforme Web TV Haïti Première
--
-- Transforme le module Web TV (tv_streams / tv_programs) en plateforme complète :
--   * chaînes enrichies (pays, langues, catégories, statut, droits, source...)
--   * fournisseurs (iptv-org, ...), référentiels pays / langues / catégories
--   * droits de diffusion (tv_rights), EPG (tv_epg_sources + tv_programs)
--   * importations (tv_import_jobs), surveillance (tv_stream_checks, tv_incidents)
--   * favoris / historique (tv_favorites, tv_watch_history), paramètres (tv_settings)
--
-- Idempotente : peut être ré-exécutée sans perte de données.
-- Prérequis : 003_fix_rls_recursion.sql (fonction public.user_has_any_role).
-- À exécuter dans Supabase → SQL Editor → New query → Run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Référentiels : fournisseurs, pays, langues, catégories
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tv_providers (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9][a-z0-9_-]{1,40}$'),
  name text NOT NULL,
  base_url text,
  description text,
  license_note text,
  is_enabled boolean NOT NULL DEFAULT false,
  last_import_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.tv_providers (slug, name, base_url, description, license_note, is_enabled) VALUES
  ('manual', 'Saisie manuelle', NULL,
   'Chaînes ajoutées ou flux officiels saisis par l''équipe Haïti Première.',
   'Droits internes / autorisation confirmée par l''équipe.', true),
  ('iptv-org', 'iptv-org', 'https://iptv-org.github.io/api/',
   'Catalogue communautaire mondial de chaînes et de flux publics (API JSON, sans clé).',
   'Les flux proviennent de sources publiques tierces : aucune autorisation commerciale n''est implicite. Validation des droits obligatoire avant publication.', true),
  ('free-tv', 'Free-TV/IPTV', 'https://github.com/Free-TV/IPTV',
   'Connecteur playlist M3U prévu — non activé.',
   'Une URL publique sur GitHub n''est pas une autorisation de diffusion.', false),
  ('teleonline', 'Teleonline', 'https://teleonline.github.io/',
   'Connecteur prévu — non activé.',
   'Vérification des droits obligatoire avant toute publication.', false)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.tv_countries (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
  name text NOT NULL,
  flag text,
  default_languages text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tv_languages (
  code text PRIMARY KEY CHECK (code ~ '^[a-z]{2,3}$'),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tv_categories (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9_-]+$'),
  name_fr text NOT NULL,
  name_en text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.tv_categories (slug, name_fr, name_en, sort_order, is_active) VALUES
  ('news', 'Actualités', 'News', 10, true),
  ('sports', 'Sports', 'Sports', 20, true),
  ('entertainment', 'Divertissement', 'Entertainment', 30, true),
  ('music', 'Musique', 'Music', 40, true),
  ('movies', 'Films', 'Movies', 50, true),
  ('series', 'Séries', 'Series', 55, true),
  ('documentary', 'Documentaires', 'Documentary', 60, true),
  ('education', 'Éducation', 'Education', 70, true),
  ('religious', 'Religion', 'Religious', 80, true),
  ('kids', 'Enfants', 'Kids', 90, true),
  ('culture', 'Culture', 'Culture', 100, true),
  ('business', 'Économie', 'Business', 110, true),
  ('politics', 'Politique', 'Politics', 120, true),
  ('general', 'Généraliste', 'General', 130, true),
  ('lifestyle', 'Style de vie', 'Lifestyle', 140, true),
  ('science', 'Science', 'Science', 150, true),
  ('cooking', 'Cuisine', 'Cooking', 160, true),
  ('family', 'Famille', 'Family', 170, true),
  ('comedy', 'Humour', 'Comedy', 180, true),
  ('animation', 'Animation', 'Animation', 190, true),
  ('classic', 'Classiques', 'Classic', 200, true),
  ('weather', 'Météo', 'Weather', 210, true),
  ('travel', 'Voyage', 'Travel', 220, true),
  ('outdoor', 'Plein air', 'Outdoor', 230, true),
  ('auto', 'Automobile', 'Auto', 240, true),
  ('public', 'Service public', 'Public', 250, true),
  ('legislative', 'Parlementaire', 'Legislative', 260, true),
  ('shop', 'Téléachat', 'Shop', 270, true),
  ('relax', 'Détente', 'Relax', 280, true),
  ('interactive', 'Interactif', 'Interactive', 290, true),
  ('woman', 'Femmes', 'Woman', 300, true),
  ('xxx', 'Contenu adulte (exclu)', 'XXX', 999, false)
ON CONFLICT (slug) DO NOTHING;

-- Langues et pays essentiels (complétés automatiquement par l'import iptv-org)
INSERT INTO public.tv_languages (code, name) VALUES
  ('fra', 'Français'), ('hat', 'Créole haïtien'), ('eng', 'Anglais'),
  ('spa', 'Espagnol'), ('por', 'Portugais')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.tv_countries (code, name, flag, default_languages) VALUES
  ('HT', 'Haïti', '🇭🇹', ARRAY['fra','hat']),
  ('FR', 'France', '🇫🇷', ARRAY['fra']),
  ('US', 'États-Unis', '🇺🇸', ARRAY['eng']),
  ('CA', 'Canada', '🇨🇦', ARRAY['eng','fra']),
  ('DO', 'République dominicaine', '🇩🇴', ARRAY['spa']),
  ('JM', 'Jamaïque', '🇯🇲', ARRAY['eng']),
  ('GB', 'Royaume-Uni', '🇬🇧', ARRAY['eng'])
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2) Chaînes : extension de tv_streams (aucune donnée supprimée)
-- ----------------------------------------------------------------------------

ALTER TABLE public.tv_streams
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS country_code text,
  ADD COLUMN IF NOT EXISTS language_codes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS categories text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS stream_type text NOT NULL DEFAULT 'hls',
  ADD COLUMN IF NOT EXISTS stream_source_url text,
  ADD COLUMN IF NOT EXISTS quality text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS is_official boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS editorial_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS epg_channel_id text,
  ADD COLUMN IF NOT EXISTS last_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_check_ok boolean,
  ADD COLUMN IF NOT EXISTS consecutive_failures integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source_removed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_streams_external_id_key') THEN
    ALTER TABLE public.tv_streams ADD CONSTRAINT tv_streams_external_id_key UNIQUE (external_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_streams_stream_type_check') THEN
    ALTER TABLE public.tv_streams ADD CONSTRAINT tv_streams_stream_type_check
      CHECK (stream_type IN ('hls', 'dash', 'other'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_streams_status_check') THEN
    ALTER TABLE public.tv_streams ADD CONSTRAINT tv_streams_status_check
      CHECK (status IN ('pending', 'online', 'offline', 'invalid', 'maintenance', 'disabled'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_streams_country_code_fkey') THEN
    ALTER TABLE public.tv_streams ADD CONSTRAINT tv_streams_country_code_fkey
      FOREIGN KEY (country_code) REFERENCES public.tv_countries(code) ON UPDATE CASCADE ON DELETE SET NULL;
  END IF;
END $$;

-- Reprise des données existantes : le flux historique devient la chaîne officielle HP
UPDATE public.tv_streams
SET provider = 'manual'
WHERE provider IS NULL OR provider IN ('', 'generic');

UPDATE public.tv_streams
SET status = CASE WHEN is_active THEN 'online' ELSE 'pending' END
WHERE external_id IS NULL
  AND NOT is_official;

UPDATE public.tv_streams
SET is_official = true,
    provider = 'manual',
    status = CASE WHEN status = 'pending' THEN 'online' ELSE status END,
    is_active = true,
    epg_channel_id = COALESCE(epg_channel_id, slug)
WHERE slug = 'haiti-premiere-tv';

CREATE INDEX IF NOT EXISTS idx_tv_streams_status ON public.tv_streams(status);
CREATE INDEX IF NOT EXISTS idx_tv_streams_country ON public.tv_streams(country_code);
CREATE INDEX IF NOT EXISTS idx_tv_streams_categories ON public.tv_streams USING gin(categories);
CREATE INDEX IF NOT EXISTS idx_tv_streams_languages ON public.tv_streams USING gin(language_codes);
CREATE INDEX IF NOT EXISTS idx_tv_streams_last_checked ON public.tv_streams(last_checked_at);
CREATE INDEX IF NOT EXISTS idx_tv_streams_provider ON public.tv_streams(provider);
CREATE INDEX IF NOT EXISTS idx_tv_streams_epg_channel ON public.tv_streams(epg_channel_id);

-- ----------------------------------------------------------------------------
-- 3) Droits de diffusion (1 ligne par chaîne)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tv_rights (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id uuid NOT NULL UNIQUE REFERENCES public.tv_streams(id) ON DELETE CASCADE,
  source_origin text,
  owner text,
  rights_status text NOT NULL DEFAULT 'pending'
    CHECK (rights_status IN ('confirmed', 'public_domain', 'pending', 'not_authorized', 'internal_only')),
  authorization_type text,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  proof_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.tv_rights (stream_id, rights_status, source_origin, owner, authorization_type)
SELECT s.id,
       CASE WHEN s.is_official THEN 'confirmed' ELSE 'pending' END,
       CASE WHEN s.is_official THEN 'Régie propre Haïti Première' ELSE NULL END,
       CASE WHEN s.is_official THEN 'Haïti Première' ELSE NULL END,
       CASE WHEN s.is_official THEN 'production interne' ELSE NULL END
FROM public.tv_streams s
ON CONFLICT (stream_id) DO NOTHING;

-- Création automatique de la fiche droits à chaque nouvelle chaîne
CREATE OR REPLACE FUNCTION public.tv_streams_create_rights()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.tv_rights (stream_id, rights_status)
  VALUES (NEW.id, 'pending')
  ON CONFLICT (stream_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tv_streams_create_rights ON public.tv_streams;
CREATE TRIGGER trg_tv_streams_create_rights
  AFTER INSERT ON public.tv_streams
  FOR EACH ROW EXECUTE FUNCTION public.tv_streams_create_rights();

-- Fonction de visibilité publique (SECURITY DEFINER pour éviter la récursion RLS)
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
      AND s.status = 'online'
      AND (s.is_official = true OR r.rights_status IN ('confirmed', 'public_domain'))
  );
$$;

REVOKE ALL ON FUNCTION public.tv_stream_is_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tv_stream_is_public(uuid) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4) Programmes TV : extension de tv_programs (EPG + manuel)
-- ----------------------------------------------------------------------------

ALTER TABLE public.tv_programs
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS epg_source_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_programs_source_check') THEN
    ALTER TABLE public.tv_programs ADD CONSTRAINT tv_programs_source_check
      CHECK (source IN ('manual', 'epg'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tv_epg_sources (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  url text NOT NULL,
  format text NOT NULL DEFAULT 'xmltv' CHECK (format IN ('xmltv')),
  country_code text REFERENCES public.tv_countries(code) ON UPDATE CASCADE ON DELETE SET NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  last_import_at timestamptz,
  last_status text,
  last_error text,
  last_program_count integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tv_programs_epg_source_id_fkey') THEN
    ALTER TABLE public.tv_programs ADD CONSTRAINT tv_programs_epg_source_id_fkey
      FOREIGN KEY (epg_source_id) REFERENCES public.tv_epg_sources(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tv_programs_source_start ON public.tv_programs(source, start_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_tv_programs_epg_external
  ON public.tv_programs(stream_id, external_id)
  WHERE source = 'epg' AND external_id IS NOT NULL AND stream_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5) Importations, surveillance, incidents
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tv_import_jobs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider text NOT NULL DEFAULT 'iptv-org',
  mode text NOT NULL DEFAULT 'preview'
    CHECK (mode IN ('preview', 'selection', 'full', 'sync')),
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'success', 'partial', 'failed')),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  report jsonb,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tv_import_jobs_started ON public.tv_import_jobs(started_at DESC);

CREATE TABLE IF NOT EXISTS public.tv_stream_checks (
  id bigserial PRIMARY KEY,
  stream_id uuid NOT NULL REFERENCES public.tv_streams(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL DEFAULT now(),
  check_type text NOT NULL DEFAULT 'manual' CHECK (check_type IN ('manual', 'scheduled')),
  is_available boolean NOT NULL DEFAULT false,
  http_status integer,
  response_ms integer,
  manifest_valid boolean NOT NULL DEFAULT false,
  segments_found integer NOT NULL DEFAULT 0,
  error text
);

CREATE INDEX IF NOT EXISTS idx_tv_stream_checks_stream_date ON public.tv_stream_checks(stream_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_tv_stream_checks_date ON public.tv_stream_checks(checked_at DESC);

CREATE TABLE IF NOT EXISTS public.tv_incidents (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id uuid NOT NULL REFERENCES public.tv_streams(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  severity text NOT NULL DEFAULT 'error' CHECK (severity IN ('warning', 'error', 'critical')),
  reason text,
  resolved boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_tv_incidents_stream ON public.tv_incidents(stream_id, started_at DESC);

-- ----------------------------------------------------------------------------
-- 6) Favoris, historique de visionnage (utilisateurs connectés), paramètres
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tv_favorites (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stream_id uuid NOT NULL REFERENCES public.tv_streams(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, stream_id)
);

CREATE TABLE IF NOT EXISTS public.tv_watch_history (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stream_id uuid NOT NULL REFERENCES public.tv_streams(id) ON DELETE CASCADE,
  watched_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tv_watch_history_user ON public.tv_watch_history(user_id, watched_at DESC);

CREATE TABLE IF NOT EXISTS public.tv_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.tv_settings (key, value) VALUES
  ('sync_enabled', 'true'::jsonb),
  ('sync_interval_hours', '24'::jsonb),
  ('monitor_enabled', 'true'::jsonb),
  ('monitor_batch_size', '20'::jsonb),
  ('monitor_interval_minutes', '30'::jsonb),
  ('epg_timezone', '"America/Port-au-Prince"'::jsonb),
  ('import_max_selection', '500'::jsonb),
  ('import_batch_size', '200'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7) RLS
-- ----------------------------------------------------------------------------

ALTER TABLE public.tv_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_languages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_rights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_epg_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_stream_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_settings ENABLE ROW LEVEL SECURITY;

-- Référentiels : lecture publique
DROP POLICY IF EXISTS "tv_providers_public_read" ON public.tv_providers;
CREATE POLICY "tv_providers_public_read" ON public.tv_providers FOR SELECT USING (true);
DROP POLICY IF EXISTS "tv_countries_public_read" ON public.tv_countries;
CREATE POLICY "tv_countries_public_read" ON public.tv_countries FOR SELECT USING (true);
DROP POLICY IF EXISTS "tv_languages_public_read" ON public.tv_languages;
CREATE POLICY "tv_languages_public_read" ON public.tv_languages FOR SELECT USING (true);
DROP POLICY IF EXISTS "tv_categories_public_read" ON public.tv_categories;
CREATE POLICY "tv_categories_public_read" ON public.tv_categories FOR SELECT USING (true);

-- Référentiels : écriture admin
DROP POLICY IF EXISTS "tv_providers_admin_write" ON public.tv_providers;
CREATE POLICY "tv_providers_admin_write" ON public.tv_providers FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));
DROP POLICY IF EXISTS "tv_countries_admin_write" ON public.tv_countries;
CREATE POLICY "tv_countries_admin_write" ON public.tv_countries FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));
DROP POLICY IF EXISTS "tv_languages_admin_write" ON public.tv_languages;
CREATE POLICY "tv_languages_admin_write" ON public.tv_languages FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));
DROP POLICY IF EXISTS "tv_categories_admin_write" ON public.tv_categories;
CREATE POLICY "tv_categories_admin_write" ON public.tv_categories FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- Chaînes : lecture publique = en ligne + droits validés (ou chaîne officielle HP)
DROP POLICY IF EXISTS "tv_streams_public_read" ON public.tv_streams;
CREATE POLICY "tv_streams_public_read" ON public.tv_streams FOR SELECT
  USING (
    public.tv_stream_is_public(id)
    OR public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR'])
  );

-- Programmes : lecture publique uniquement pour les chaînes publiques
DROP POLICY IF EXISTS "tv_programs_public_read" ON public.tv_programs;
CREATE POLICY "tv_programs_public_read" ON public.tv_programs FOR SELECT
  USING (
    public.tv_stream_is_public(stream_id)
    OR public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR'])
  );

-- Droits : équipe TV uniquement
DROP POLICY IF EXISTS "tv_rights_editorial_all" ON public.tv_rights;
CREATE POLICY "tv_rights_editorial_all" ON public.tv_rights FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

-- Tables d'exploitation : équipe TV uniquement
DROP POLICY IF EXISTS "tv_epg_sources_editorial_all" ON public.tv_epg_sources;
CREATE POLICY "tv_epg_sources_editorial_all" ON public.tv_epg_sources FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

DROP POLICY IF EXISTS "tv_import_jobs_editorial_all" ON public.tv_import_jobs;
CREATE POLICY "tv_import_jobs_editorial_all" ON public.tv_import_jobs FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

DROP POLICY IF EXISTS "tv_stream_checks_editorial_all" ON public.tv_stream_checks;
CREATE POLICY "tv_stream_checks_editorial_all" ON public.tv_stream_checks FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

DROP POLICY IF EXISTS "tv_incidents_editorial_all" ON public.tv_incidents;
CREATE POLICY "tv_incidents_editorial_all" ON public.tv_incidents FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR']));

DROP POLICY IF EXISTS "tv_settings_admin_all" ON public.tv_settings;
CREATE POLICY "tv_settings_admin_all" ON public.tv_settings FOR ALL
  USING (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']))
  WITH CHECK (public.user_has_any_role(ARRAY['SUPER_ADMIN','ADMIN']));

-- Favoris / historique : chacun les siens (utilisateurs authentifiés)
DROP POLICY IF EXISTS "tv_favorites_own" ON public.tv_favorites;
CREATE POLICY "tv_favorites_own" ON public.tv_favorites FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tv_watch_history_own" ON public.tv_watch_history;
CREATE POLICY "tv_watch_history_own" ON public.tv_watch_history FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8) Privilèges (la RLS reste le filtre principal)
-- ----------------------------------------------------------------------------

GRANT SELECT ON public.tv_providers, public.tv_countries, public.tv_languages, public.tv_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tv_providers, public.tv_countries, public.tv_languages, public.tv_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tv_rights, public.tv_epg_sources, public.tv_import_jobs, public.tv_stream_checks, public.tv_incidents, public.tv_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tv_favorites, public.tv_watch_history TO authenticated;
GRANT SELECT ON public.tv_streams, public.tv_programs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tv_streams, public.tv_programs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.tv_stream_checks_id_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.tv_watch_history_id_seq TO authenticated;

-- Recharge le cache de schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';
