export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente de validation',
  online: 'En ligne',
  offline: 'Hors ligne',
  invalid: 'Flux invalide',
  maintenance: 'En maintenance',
  disabled: 'Désactivé',
}

export const RIGHTS_LABELS: Record<string, string> = {
  confirmed: 'Autorisation confirmée',
  public_domain: 'Domaine public vérifié',
  pending: 'Autorisation en attente',
  not_authorized: 'Non autorisé',
  internal_only: 'Usage interne uniquement',
}
