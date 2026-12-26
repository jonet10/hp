import { defineCloudflareConfig } from '@opennextjs/cloudflare/config'

/**
 * Configuration OpenNext pour le déploiement Cloudflare Workers.
 * Les pages du portail sont rendues dynamiquement (données Supabase en temps réel) ;
 * aucun cache incrémental R2 n'est activé tant que le bucket de cache n'est pas créé.
 */
export default defineCloudflareConfig({})
