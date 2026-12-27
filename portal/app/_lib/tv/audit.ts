import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Journalise une opération sensible du module Web TV dans audit_logs.
 * N'échoue jamais l'action principale si la journalisation échoue.
 */
export async function logTvAudit(
  supabase: SupabaseClient,
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  newValues?: Record<string, unknown> | null,
  oldValues?: Record<string, unknown> | null,
  req?: Request
): Promise<void> {
  try {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const idOk = entityId && uuidRe.test(entityId) ? entityId : null
    await supabase.from('audit_logs').insert({
      user_id: userId,
      action: action.slice(0, 120),
      entity_type: entityType.slice(0, 60),
      entity_id: idOk,
      new_values: newValues ?? null,
      old_values: oldValues ?? null,
      ip_address: req ? (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null)?.slice(0, 80) ?? null : null,
      user_agent: req ? (req.headers.get('user-agent') || '').slice(0, 300) || null : null,
    })
  } catch {
    /* la journalisation ne doit jamais bloquer l'action */
  }
}
