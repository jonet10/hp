import type { SupabaseClient } from '@supabase/supabase-js'

export type TvSettings = {
  sync_enabled: boolean
  sync_interval_hours: number
  sync_auto_add: boolean
  monitor_enabled: boolean
  monitor_interval_minutes: number
  monitor_batch_size: number
  epg_timezone: string
  import_max_selection: number
  import_batch_size: number
}

export const DEFAULT_TV_SETTINGS: TvSettings = {
  sync_enabled: true,
  sync_interval_hours: 24,
  sync_auto_add: false,
  monitor_enabled: true,
  monitor_interval_minutes: 30,
  monitor_batch_size: 20,
  epg_timezone: 'America/Port-au-Prince',
  import_max_selection: 500,
  import_batch_size: 200,
}

export type TvSettingKey = keyof TvSettings

export type TvSettingDefinition = {
  key: TvSettingKey
  label: string
  description: string
  type: 'boolean' | 'number' | 'string'
  min?: number
  max?: number
}

export const TV_SETTING_DEFINITIONS: TvSettingDefinition[] = [
  {
    key: 'sync_enabled',
    label: 'Synchronisation automatique activée',
    description: 'Synchronise quotidiennement les métadonnées iptv-org (quotidienne si le cron est actif).',
    type: 'boolean',
  },
  {
    key: 'sync_interval_hours',
    label: 'Intervalle de synchronisation (heures)',
    description: 'Fréquence minimale entre deux synchronisations automatiques.',
    type: 'number',
    min: 1,
    max: 168,
  },
  {
    key: 'sync_auto_add',
    label: 'Ajouter automatiquement les nouvelles chaînes',
    description:
      'Si désactivé, la synchronisation met à jour les chaînes existantes sans ajouter les nouvelles (elles restent visibles dans l’aperçu d’import). Les nouvelles chaînes sont toujours créées en attente, non publiées.',
    type: 'boolean',
  },
  {
    key: 'monitor_enabled',
    label: 'Surveillance automatique activée',
    description: 'Vérifie les flux actifs lors des passages planifiés.',
    type: 'boolean',
  },
  {
    key: 'monitor_interval_minutes',
    label: 'Intervalle de surveillance (minutes)',
    description: 'Fréquence de vérification des flux (30 à 60 minutes recommandé).',
    type: 'number',
    min: 5,
    max: 1440,
  },
  {
    key: 'monitor_batch_size',
    label: 'Flux vérifiés par lot',
    description: 'Nombre de flux contrôlés à chaque exécution (limite la charge réseau).',
    type: 'number',
    min: 1,
    max: 50,
  },
  {
    key: 'epg_timezone',
    label: 'Fuseau horaire du guide (EPG)',
    description: 'Fuseau IANA appliqué aux horaires XMLTV sans décalage (ex. America/Port-au-Prince).',
    type: 'string',
  },
  {
    key: 'import_max_selection',
    label: 'Sélection manuelle maximale',
    description: 'Nombre maximal de chaînes pouvant être importées en une sélection.',
    type: 'number',
    min: 1,
    max: 5000,
  },
  {
    key: 'import_batch_size',
    label: 'Taille des lots d’import',
    description: 'Nombre de chaînes insérées par lot lors d’un import.',
    type: 'number',
    min: 20,
    max: 500,
  },
]

function coerce(key: TvSettingKey, value: unknown): unknown {
  const fallback = DEFAULT_TV_SETTINGS[key]
  if (typeof fallback === 'boolean') return typeof value === 'boolean' ? value : fallback
  if (typeof fallback === 'number') {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) return fallback
    const def = TV_SETTING_DEFINITIONS.find((d) => d.key === key)
    let out = Math.round(n)
    if (def?.min !== undefined) out = Math.max(def.min, out)
    if (def?.max !== undefined) out = Math.min(def.max, out)
    return out
  }
  if (typeof fallback === 'string') return typeof value === 'string' && value.trim() ? value.trim() : fallback
  return fallback
}

/** Lit les paramètres tv_settings (RLS : lecture autorisée à l'équipe TV / admin). */
export async function getTvSettings(supabase: SupabaseClient): Promise<TvSettings> {
  const settings: TvSettings = { ...DEFAULT_TV_SETTINGS }
  try {
    const { data, error } = await supabase.from('tv_settings').select('key, value')
    if (error || !Array.isArray(data)) return settings
    for (const row of data as { key: string; value: unknown }[]) {
      if (row.key in settings) {
        ;(settings as Record<string, unknown>)[row.key] = coerce(row.key as TvSettingKey, row.value)
      }
    }
  } catch {
    /* paramètres par défaut */
  }
  return settings
}

/** Valide un patch de paramètres ; retourne les valeurs nettoyées. */
export function sanitizeSettingsPatch(input: unknown): Partial<TvSettings> {
  const out: Partial<TvSettings> = {}
  if (!input || typeof input !== 'object') return out
  const src = input as Record<string, unknown>
  for (const def of TV_SETTING_DEFINITIONS) {
    if (!(def.key in src)) continue
    const raw = src[def.key]
    if (def.type === 'boolean') {
      if (typeof raw === 'boolean') (out as Record<string, unknown>)[def.key] = raw
    } else if (def.type === 'number') {
      const n = typeof raw === 'number' ? raw : Number(raw)
      if (Number.isFinite(n)) {
        let v = Math.round(n)
        if (def.min !== undefined) v = Math.max(def.min, v)
        if (def.max !== undefined) v = Math.min(def.max, v)
        ;(out as Record<string, unknown>)[def.key] = v
      }
    } else if (typeof raw === 'string' && raw.trim()) {
      const v = raw.trim().slice(0, 80)
      if (def.key === 'epg_timezone') {
        try {
          new Intl.DateTimeFormat('fr-FR', { timeZone: v }).format(new Date())
        } catch {
          continue
        }
      }
      ;(out as Record<string, unknown>)[def.key] = v
    }
  }
  return out
}

/** Enregistre des paramètres (RLS : SUPER_ADMIN / ADMIN uniquement). */
export async function updateTvSettings(
  supabase: SupabaseClient,
  patch: Partial<TvSettings>,
  userId: string | null
): Promise<{ ok: boolean; error?: string }> {
  const rows = Object.entries(patch).map(([key, value]) => ({
    key,
    value,
    updated_at: new Date().toISOString(),
    updated_by: userId,
  }))
  if (rows.length === 0) return { ok: true }
  const { error } = await supabase.from('tv_settings').upsert(rows, { onConflict: 'key' })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
