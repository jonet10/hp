-- ============================================================================
-- SCHÉMA INITIAL — HAÏTI PREMIÈRE
-- Base de données PostgreSQL (Supabase)
-- ============================================================================
-- Ce schéma définit toutes les tables, contraintes, index et politiques RLS
-- nécessaires au fonctionnement de la plateforme média (site web, mobile, admin).
-- ============================================================================

-- ------------------------------------------------------------
-- Extensions
-- ------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- Table : app_settings (paramètres globaux du média)
-- ------------------------------------------------------------
CREATE TABLE public.app_settings (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    key text UNIQUE NOT NULL,
    value jsonb NOT NULL DEFAULT '{}'::jsonb,
    description text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : roles
-- ------------------------------------------------------------
CREATE TABLE public.roles (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text UNIQUE NOT NULL,               -- SUPER_ADMIN, ADMIN, REDACTEUR_EN_CHEF, JOURNALISTE, EDITEUR, MODERATEUR, UTILISATEUR
    label text NOT NULL,
    description text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : permissions
-- ------------------------------------------------------------
CREATE TABLE public.permissions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    code text UNIQUE NOT NULL,               -- articles.create, articles.publish, admin.users, etc.
    label text NOT NULL,
    description text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : role_permissions (liaison rôle <-> permission)
-- ------------------------------------------------------------
CREATE TABLE public.role_permissions (
    role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (role_id, permission_id)
);

-- ------------------------------------------------------------
-- Table : profiles (profils utilisateurs liés à Supabase Auth)
-- ------------------------------------------------------------
CREATE TABLE public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text,
    full_name text,
    phone text,
    avatar_url text,
    bio text,
    language text NOT NULL DEFAULT 'fr',     -- fr ou ht
    is_active boolean NOT NULL DEFAULT true,
    is_verified boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz                    -- soft delete
);

-- ------------------------------------------------------------
-- Table : user_roles (liaison utilisateur <-> rôles)
-- ------------------------------------------------------------
CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    assigned_by uuid REFERENCES public.profiles(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, role_id)
);

-- ------------------------------------------------------------
-- Table : authors (auteurs / journalistes)
-- ------------------------------------------------------------
CREATE TABLE public.authors (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text UNIQUE NOT NULL,
    phone text,
    bio text,
    avatar_url text,
    slug text UNIQUE NOT NULL,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : categories
-- ------------------------------------------------------------
CREATE TABLE public.categories (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text,
    color text,
    parent_id uuid REFERENCES public.categories(id),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : article_translations (contenu éditorial par langue)
-- ------------------------------------------------------------
CREATE TABLE public.article_translations (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id uuid NOT NULL,
    language_code text NOT NULL,              -- fr, ht
    title text NOT NULL,
    summary text,
    content text NOT NULL,
    slug text NOT NULL,
    seo_title text,
    seo_description text,
    reading_time integer DEFAULT 0,           -- en minutes
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (article_id, language_code),
    UNIQUE (slug, language_code)
);

-- ------------------------------------------------------------
-- Table : articles
-- ------------------------------------------------------------
CREATE TABLE public.articles (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    author_id uuid NOT NULL REFERENCES public.authors(id) ON DELETE RESTRICT,
    editor_id uuid REFERENCES public.profiles(id),      -- qui a validé/corrigé
    featured_image_url text,
    status text NOT NULL DEFAULT 'draft',    -- draft, submitted, in_review, approved, scheduled, published, unpublished, archived
    published_at timestamptz,
    scheduled_at timestamptz,
    unpublish_at timestamptz,
    is_breaking boolean NOT NULL DEFAULT false,
    allow_comments boolean NOT NULL DEFAULT true,
    is_premium boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz                    -- soft delete
);

-- ------------------------------------------------------------
-- Table : article_categories (liaison article <-> catégories)
-- ------------------------------------------------------------
CREATE TABLE public.article_categories (
    article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    PRIMARY KEY (article_id, category_id)
);

-- ------------------------------------------------------------
-- Table : article_revisions (historique des modifications)
-- ------------------------------------------------------------
CREATE TABLE public.article_revisions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    editor_id uuid REFERENCES public.profiles(id),
    change_summary text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : article_media (médias attachés aux articles)
-- ------------------------------------------------------------
CREATE TABLE public.article_media (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    url text NOT NULL,
    type text NOT NULL,                      -- image, video, document
    caption text,
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : tags
-- ------------------------------------------------------------
CREATE TABLE public.tags (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text UNIQUE NOT NULL,
    slug text UNIQUE NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : article_tags
-- ------------------------------------------------------------
CREATE TABLE public.article_tags (
    article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
    PRIMARY KEY (article_id, tag_id)
);

-- ------------------------------------------------------------
-- Table : video_categories
-- ------------------------------------------------------------
CREATE TABLE public.video_categories (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : videos
-- ------------------------------------------------------------
CREATE TABLE public.videos (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    title text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text,
    category_id uuid REFERENCES public.video_categories(id),
    video_url text NOT NULL,                 -- URL HLS ou stockage externe (pas dans PostgreSQL)
    thumbnail_url text,
    duration integer,                        -- secondes
    is_live boolean NOT NULL DEFAULT false,
    is_published boolean NOT NULL DEFAULT true,
    views_count integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz
);

-- ------------------------------------------------------------
-- Table : tv_streams (flux de la Web TV)
-- ------------------------------------------------------------
CREATE TABLE public.tv_streams (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    slug text UNIQUE NOT NULL,
    hls_url text,                            -- URL du flux HLS (abstrait, fournisseur configurable)
    provider text NOT NULL DEFAULT 'generic',-- fournisseur de streaming (abstrait)
    is_active boolean NOT NULL DEFAULT false,
    is_live boolean NOT NULL DEFAULT false,
    current_program_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : tv_programs (programmation des émissions)
-- ------------------------------------------------------------
CREATE TABLE public.tv_programs (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    stream_id uuid REFERENCES public.tv_streams(id) ON DELETE SET NULL,
    title text NOT NULL,
    description text,
    cover_image_url text,
    start_at timestamptz NOT NULL,
    end_at timestamptz,
    is_live boolean NOT NULL DEFAULT false,
    is_replay boolean NOT NULL DEFAULT false,
    replay_video_id uuid REFERENCES public.videos(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : podcasts (séries)
-- ------------------------------------------------------------
CREATE TABLE public.podcasts (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    title text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text,
    cover_image_url text,
    host_name text,
    rss_feed_url text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : podcast_episodes
-- ------------------------------------------------------------
CREATE TABLE public.podcast_episodes (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    podcast_id uuid NOT NULL REFERENCES public.podcasts(id) ON DELETE CASCADE,
    title text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text,
    audio_url text NOT NULL,
    duration integer,                        -- secondes
    is_published boolean NOT NULL DEFAULT true,
    published_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : comments
-- ------------------------------------------------------------
CREATE TABLE public.comments (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
    video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
    podcast_episode_id uuid REFERENCES public.podcast_episodes(id) ON DELETE CASCADE,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_id uuid REFERENCES public.comments(id) ON DELETE CASCADE,  -- réponses
    content text NOT NULL,                   -- texte brut, pas de HTML
    is_approved boolean NOT NULL DEFAULT true,
    is_reported boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

-- ------------------------------------------------------------
-- Table : comment_reports
-- ------------------------------------------------------------
CREATE TABLE public.comment_reports (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    comment_id uuid NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
    reporter_id uuid REFERENCES public.profiles(id),
    reason text NOT NULL,
    status text NOT NULL DEFAULT 'pending',  -- pending, reviewed, dismissed
    reviewed_by uuid REFERENCES public.profiles(id),
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : reactions
-- ------------------------------------------------------------
CREATE TABLE public.reactions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
    comment_id uuid REFERENCES public.comments(id) ON DELETE CASCADE,
    type text NOT NULL,                      -- like, love, haha, wow, sad, angry
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, article_id, comment_id)
);

-- ------------------------------------------------------------
-- Table : bookmarks (favoris)
-- ------------------------------------------------------------
CREATE TABLE public.bookmarks (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
    video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
    podcast_episode_id uuid REFERENCES public.podcast_episodes(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, article_id, video_id, podcast_episode_id)
);

-- ------------------------------------------------------------
-- Table : reading_history
-- ------------------------------------------------------------
CREATE TABLE public.reading_history (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
    read_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, article_id)
);

-- ------------------------------------------------------------
-- Table : notifications
-- ------------------------------------------------------------
CREATE TABLE public.notifications (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,  -- null = notification globale
    title text NOT NULL,
    body text NOT NULL,
    type text NOT NULL,                      -- breaking_news, new_article, new_video, new_podcast, live_start
    data jsonb DEFAULT '{}'::jsonb,
    is_read boolean NOT NULL DEFAULT false,
    sent_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : notification_preferences
-- ------------------------------------------------------------
CREATE TABLE public.notification_preferences (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    channel text NOT NULL DEFAULT 'push',    -- push, web, in_app
    category text NOT NULL,                  -- breaking_news, new_article, etc.
    enabled boolean NOT NULL DEFAULT true,
    UNIQUE (user_id, channel, category)
);

-- ------------------------------------------------------------
-- Table : advertisements
-- ------------------------------------------------------------
CREATE TABLE public.advertisements (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    title text NOT NULL,
    advertiser_name text NOT NULL,
    image_url text,
    click_url text,
    position text NOT NULL,                  -- banner, interstitial, video_pre_roll
    is_active boolean NOT NULL DEFAULT true,
    start_date timestamptz,
    end_date timestamptz,
    impressions_count integer NOT NULL DEFAULT 0,
    clicks_count integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : sponsors
-- ------------------------------------------------------------
CREATE TABLE public.sponsors (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    logo_url text,
    website_url text,
    description text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : newsletter_subscribers
-- ------------------------------------------------------------
CREATE TABLE public.newsletter_subscribers (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    email text UNIQUE NOT NULL,
    language text NOT NULL DEFAULT 'fr',
    is_active boolean NOT NULL DEFAULT true,
    subscribed_at timestamptz NOT NULL DEFAULT now(),
    unsubscribed_at timestamptz
);

-- ------------------------------------------------------------
-- Table : analytics_events
-- ------------------------------------------------------------
CREATE TABLE public.analytics_events (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid REFERENCES public.profiles(id),
    event_type text NOT NULL,                -- page_view, article_read, video_play, etc.
    entity_type text,                        -- article, video, podcast
    entity_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Table : audit_logs (journal d'audit des actions sensibles)
-- ------------------------------------------------------------
CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid REFERENCES public.profiles(id),
    action text NOT NULL,                    -- article.publish, user.create, etc.
    entity_type text,
    entity_id uuid,
    old_values jsonb,
    new_values jsonb,
    ip_address text,
    user_agent text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- INDEX
-- ============================================================================
CREATE INDEX idx_articles_status ON public.articles(status);
CREATE INDEX idx_articles_published_at ON public.articles(published_at);
CREATE INDEX idx_articles_author ON public.articles(author_id);
CREATE INDEX idx_article_translations_article_lang ON public.article_translations(article_id, language_code);
CREATE INDEX idx_article_translations_slug_lang ON public.article_translations(slug, language_code);
CREATE INDEX idx_videos_published ON public.videos(is_published, created_at DESC);
CREATE INDEX idx_videos_live ON public.videos(is_live);
CREATE INDEX idx_tv_streams_live ON public.tv_streams(is_live, is_active);
CREATE INDEX idx_tv_programs_start ON public.tv_programs(start_at);
CREATE INDEX idx_comments_article ON public.comments(article_id, created_at DESC);
CREATE INDEX idx_comments_parent ON public.comments(parent_id);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, sent_at DESC);
CREATE INDEX idx_bookmarks_user ON public.bookmarks(user_id);
CREATE INDEX idx_reading_history_user ON public.reading_history(user_id, read_at DESC);
CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX idx_analytics_events_created ON public.analytics_events(created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tv_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.podcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.podcast_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- POLITIQUES RLS
-- ==========================================================================--

-- Lectures publiques (lecteurs anonymes et authentifiés)
CREATE POLICY "app_settings_public_read" ON public.app_settings FOR SELECT USING (true);
CREATE POLICY "roles_public_read" ON public.roles FOR SELECT USING (true);
CREATE POLICY "permissions_public_read" ON public.permissions FOR SELECT USING (true);
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (is_active = true);
CREATE POLICY "authors_public_read" ON public.authors FOR SELECT USING (is_active = true);

-- Articles publiés : lecture publique
CREATE POLICY "articles_public_read" ON public.articles FOR SELECT
    USING (status = 'published' AND (unpublish_at IS NULL OR unpublish_at > now()));
CREATE POLICY "article_translations_public_read" ON public.article_translations FOR SELECT USING (true);
CREATE POLICY "article_categories_public_read" ON public.article_categories FOR SELECT USING (true);
CREATE POLICY "article_media_public_read" ON public.article_media FOR SELECT USING (true);
CREATE POLICY "tags_public_read" ON public.tags FOR SELECT USING (true);
CREATE POLICY "article_tags_public_read" ON public.article_tags FOR SELECT USING (true);

-- Vidéos publiées : lecture publique
CREATE POLICY "videos_public_read" ON public.videos FOR SELECT USING (is_published = true);
CREATE POLICY "video_categories_public_read" ON public.video_categories FOR SELECT USING (is_active = true);

-- TV : lecture publique
CREATE POLICY "tv_streams_public_read" ON public.tv_streams FOR SELECT USING (true);
CREATE POLICY "tv_programs_public_read" ON public.tv_programs FOR SELECT USING (true);

-- Podcasts : lecture publique
CREATE POLICY "podcasts_public_read" ON public.podcasts FOR SELECT USING (is_active = true);
CREATE POLICY "podcast_episodes_public_read" ON public.podcast_episodes FOR SELECT USING (is_published = true);

-- Commentaires approuvés : lecture publique
CREATE POLICY "comments_public_read" ON public.comments FOR SELECT USING (is_approved = true AND deleted_at IS NULL);
CREATE POLICY "reactions_public_read" ON public.reactions FOR SELECT USING (true);

-- Publicités actives : lecture publique
CREATE POLICY "advertisements_public_read" ON public.advertisements FOR SELECT USING (is_active = true);
CREATE POLICY "sponsors_public_read" ON public.sponsors FOR SELECT USING (is_active = true);

-- Profils : lecture publique de base, écriture sur soi-même
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (is_active = true);
CREATE POLICY "profiles_own_write" ON public.profiles FOR ALL USING (auth.uid() = id);

-- user_roles : lecture publique, écriture admin seulement
CREATE POLICY "user_roles_public_read" ON public.user_roles FOR SELECT USING (true);
CREATE POLICY "user_roles_admin_write" ON public.user_roles FOR ALL
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN', 'ADMIN') AND ur.user_id = auth.uid()
    ));

-- articles : gestion éditoriale (auteur peut créer/modifier ses brouillons; admin/chef valident)
CREATE POLICY "articles_author_manage" ON public.articles FOR ALL
    USING (auth.uid() = (
        SELECT user_id FROM public.authors WHERE id = articles.author_id LIMIT 1
    ) AND status IN ('draft','submitted'));
CREATE POLICY "articles_admin_manage" ON public.articles FOR ALL
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN','REDACTEUR_EN_CHEF','EDITEUR')
    ));

-- commentaires : écriture utilisateurs connectés, modération modérateur/admin
CREATE POLICY "comments_auth_insert" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "comments_own_update" ON public.comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "comments_mod_delete" ON public.comments FOR DELETE
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN','MODERATEUR')
    ));

-- bookmarks, reading_history, reactions : écriture sur soi-même
CREATE POLICY "bookmarks_own" ON public.bookmarks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "reading_history_own" ON public.reading_history FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "reactions_own" ON public.reactions FOR ALL USING (auth.uid() = user_id);

-- notifications : lecture sur soi-même
CREATE POLICY "notifications_own_read" ON public.notifications FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "notifications_own_update" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- notification_preferences : sur soi-même
CREATE POLICY "notification_preferences_own" ON public.notification_preferences FOR ALL USING (auth.uid() = user_id);

-- newsletter : insertion publique, lecture admin
CREATE POLICY "newsletter_public_insert" ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY "newsletter_admin_read" ON public.newsletter_subscribers FOR SELECT
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN')
    ));

-- audit_logs : lecture admin seulement
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs FOR SELECT
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN')
    ));

-- analytics_events : insertion publique/automatique, lecture admin
CREATE POLICY "analytics_public_insert" ON public.analytics_events FOR INSERT WITH CHECK (true);
CREATE POLICY "analytics_admin_read" ON public.analytics_events FOR SELECT
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN')
    ));

-- comment_reports : lecture modérateur/admin, écriture utilisateur
CREATE POLICY "comment_reports_insert" ON public.comment_reports FOR INSERT WITH CHECK (true);
CREATE POLICY "comment_reports_mod_read" ON public.comment_reports FOR SELECT
    USING (auth.uid() IN (
        SELECT user_id FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE r.name IN ('SUPER_ADMIN','ADMIN','MODERATEUR')
    ));

-- Toutes les autres tables : lecture publique par défaut, écriture restreinte (à affiner par rôle)
-- (les tables sans politique explicite d'écriture restent en lecture seule publique)

COMMENT ON TABLE public.articles IS 'Articles éditoriaux. Statut : draft/submitted/in_review/approved/scheduled/published/unpublished/archived.';
COMMENT ON TABLE public.article_translations IS 'Traductions d articles (fr/ht) liées au même article éditorial.';
COMMENT ON TABLE public.tv_streams IS 'Flux de la Web TV. hls_url abstraite (fournisseur configurable).';
COMMENT ON TABLE public.videos IS 'Vidéos à la demande. Pas de stockage de gros fichiers dans PostgreSQL.';

-- ============================================================
-- Correctifs (FK article_translations -> articles + GRANTs)
-- ============================================================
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


-- ============================================================
-- Correctif RLS (recursion user_roles) — voir 003_fix_rls_recursion.sql
-- ============================================================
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

