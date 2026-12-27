/**
 * Point d'entrée Cloudflare Worker — Haïti Première.
 *
 * Enveloppe le worker OpenNext (qui ne gère que `fetch`) et y ajoute un
 * gestionnaire `scheduled` pour l'automatisation Web TV :
 *   - monitoring des flux (toutes les 30 min via Cron Trigger)
 *   - synchronisation iptv-org (selon l'intervalle configuré)
 *
 * Le handler `scheduled` appelle l'API interne protégée
 *   POST /api/internal/tv/cron?job=auto
 * avec l'en-tête `x-tv-cron-secret`.
 *
 * Secrets requis sur le Worker (`wrangler secret put ...`) :
 *   TV_CRON_SECRET  — secret partagé de l'API cron (obligatoire, au moins 16 caractères)
 * Variables optionnelles :
 *   TV_CRON_URL     — URL de base de l'API (par défaut l'URL de production du Worker)
 *
 * Déploiement (contournement Windows — cf. README) :
 *   1. `npm run cf:build` dans portal/
 *   2. copier .open-next/* et ce fichier (renommé cron-worker.js) vers le dossier
 *      de déploiement, avec un wrangler.json dont "main" vaut "cron-worker.js"
 *      et "triggers" contient un cron toutes les 30 minutes ;
 *   3. `wrangler deploy` puis `wrangler secret put TV_CRON_SECRET`.
 */
import nextWorker from './worker.js'

const DEFAULT_CRON_URL = 'https://haiti-premiere.kredomail0.workers.dev'

export default {
  async fetch(request, env, ctx) {
    return nextWorker.fetch(request, env, ctx)
  },

  async scheduled(controller, env, ctx) {
    const secret = env.TV_CRON_SECRET
    if (!secret || secret.length < 16) {
      console.error('[tv-cron] TV_CRON_SECRET absent ou trop court — exécution ignorée.')
      return
    }

    const base = String(env.TV_CRON_URL || DEFAULT_CRON_URL).replace(/\/+$/, '')
    const url = `${base}/api/internal/tv/cron?job=auto`

    ctx.waitUntil(
      (async () => {
        try {
          const started = Date.now()
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'x-tv-cron-secret': secret },
          })
          const body = await res.text().catch(() => '')
          console.log(`[tv-cron] ${res.status} en ${Date.now() - started} ms — ${body.slice(0, 800)}`)
        } catch (err) {
          console.error('[tv-cron] erreur réseau :', err && err.message ? err.message : err)
        }
      })()
    )
  },
}