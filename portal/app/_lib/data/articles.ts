import { createServerClient } from '@/app/_lib/supabase/server'

/**
 * Transforme une ligne `article_translations` (avec `articles` imbriqué) en objet
 * attendu par les pages : champs de la traduction + `articles` + `categories`.
 */
function mapTranslation(row: any) {
  const article = row?.articles ?? null
  const categoryLinks: any[] = article?.article_categories ?? []
  const categories = categoryLinks
    .map((link: any) => link?.categories)
    .filter(Boolean)

  return {
    ...row,
    articles: article,
    categories: categories[0] ?? null,
    allCategories: categories,
    article_categories: categoryLinks,
  }
}

function isPubliclyVisible(row: any) {
  const article = row?.articles
  if (!article) return false
  if (article.status !== 'published') return false
  if (article.unpublish_at && new Date(article.unpublish_at) <= new Date()) return false
  return !article.deleted_at
}

/**
 * Récupère les catégories actives pour le menu et la navigation.
 */
export async function getCategories() {
  const supabase = createServerClient()
  if (!supabase) {
    console.warn("[data/articles] Supabase non configuré — retour d'un tableau vide.")
    return []
  }
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, color, description')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error) {
    console.error('[data/articles] getCategories:', error.message)
    return []
  }
  return data ?? []
}

/**
 * Récupère les articles publiés (avec leur traduction dans la langue demandée).
 * Respecte le statut éditorial : seuls les articles publiés et non expirés sont exposés.
 * Pas de donnée fictive : retourne un tableau vide si la base est vide.
 */
export async function getPublishedArticles({
  language = 'fr',
  limit = 20,
  offset = 0,
  categorySlug,
}: {
  language?: string
  limit?: number
  offset?: number
  categorySlug?: string
} = {}) {
  const supabase = createServerClient()
  if (!supabase) {
    console.warn('[data/articles] Supabase non configuré — retour vide.')
    return { articles: [], count: 0 }
  }

  const { data, error } = await supabase
    .from('article_translations')
    .select(
      `
      *,
      articles!inner (
        id, status, published_at, featured_image_url, is_breaking, allow_comments,
        author_id, editor_id, unpublish_at, deleted_at,
        authors ( id, first_name, last_name, slug, avatar_url, bio ),
        article_categories ( categories ( id, name, slug, color ) )
      )
    `
    )
    .eq('language_code', language)
    .eq('articles.status', 'published')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) {
    console.error('[data/articles] getPublishedArticles:', error.message)
    return { articles: [], count: 0 }
  }

  // Filtrage défensif (doublon de RLS) + filtre catégorie optionnel
  const articles = (data ?? [])
    .map(mapTranslation)
    .filter(isPubliclyVisible)
    .filter((t: any) => !categorySlug || t.categories?.slug === categorySlug)

  return { articles, count: articles.length }
}

/**
 * Récupère un article publié par son slug et sa langue.
 * Retourne null si l'article n'existe pas ou n'est pas publié.
 */
export async function getArticleBySlug({ slug, language = 'fr' }: { slug: string; language?: string }) {
  const supabase = createServerClient()
  if (!supabase) {
    console.warn('[data/articles] Supabase non configuré — article indisponible.')
    return null
  }
  const { data, error } = await supabase
    .from('article_translations')
    .select(
      `
      *,
      articles!inner (
        id, status, published_at, featured_image_url, is_breaking, allow_comments,
        author_id, editor_id, unpublish_at, deleted_at, created_at, updated_at,
        authors ( id, first_name, last_name, slug, avatar_url, bio ),
        article_categories ( categories ( id, name, slug, color ) )
      )
    `
    )
    .eq('slug', slug)
    .eq('language_code', language)
    .eq('articles.status', 'published')
    .maybeSingle()

  if (error) {
    console.error('[data/articles] getArticleBySlug:', error.message)
    return null
  }

  if (!data) {
    return null
  }

  const article = mapTranslation(data)
  if (!isPubliclyVisible(article)) {
    return null
  }

  return article
}

/**
 * Récupère les articles associés à un article (même catégorie de préférence, exclu lui-même).
 */
export async function getRelatedArticles({
  articleId,
  categorySlug,
  language = 'fr',
  limit = 3,
}: {
  articleId: string
  categorySlug?: string
  language?: string
  limit?: number
}) {
  const supabase = createServerClient()
  if (!supabase) {
    console.warn('[data/articles] Supabase non configuré — retour vide.')
    return []
  }

  const { data, error } = await supabase
    .from('article_translations')
    .select(
      `
      *,
      articles!inner (
        id, status, published_at, featured_image_url, author_id, unpublish_at, deleted_at,
        authors ( first_name, last_name, slug ),
        article_categories ( categories ( id, name, slug, color ) )
      )
    `
    )
    .eq('language_code', language)
    .eq('articles.status', 'published')
    .neq('articles.id', articleId)
    .order('created_at', { ascending: false })
    .limit(limit * 4)

  if (error) {
    console.error('[data/articles] getRelatedArticles:', error.message)
    return []
  }

  const rows = (data ?? []).map(mapTranslation).filter(isPubliclyVisible)
  const sameCategory = categorySlug
    ? rows.filter((r: any) =>
        (r.allCategories ?? []).some((c: any) => c?.slug === categorySlug)
      )
    : []
  const others = rows.filter((r: any) => !sameCategory.includes(r))

  return [...sameCategory, ...others].slice(0, limit)
}

/**
 * Récupère le flux TV actif et le programme en cours / à venir.
 */
export async function getTvStream() {
  const supabase = createServerClient()
  if (!supabase) {
    console.warn('[data/articles] Supabase non configuré — flux TV indisponible.')
    return null
  }
  const { data, error } = await supabase
    .from('tv_streams')
    .select(
      `
      *,
      tv_programs (
        id, title, description, cover_image_url, start_at, end_at, is_live, is_replay
      )
    `
    )
    .eq('is_active', true)
    // Si plusieurs flux actifs existent, priorité au direct puis au plus récemment mis à jour
    .order('is_live', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error('[data/articles] getTvStream:', error.message)
    return null
  }
  return data ?? null
}
