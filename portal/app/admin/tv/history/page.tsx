import { requireTvEditor } from '@/app/_lib/tv/auth'
import { listImportJobs } from '@/app/_lib/tv/repositories'
import { formatDateTime } from '../_components/format'

export const dynamic = 'force-dynamic'

const MODE_LABELS: Record<string, string> = {
  preview: 'Aperçu (sans écriture)',
  selection: 'Import d’une sélection',
  full: 'Import complet filtré',
  sync: 'Synchronisation',
}

export default async function AdminTvHistoryPage() {
  const auth = await requireTvEditor()
  if (!auth.ok) {
    return <div className="bg-white border border-neutral-200 rounded-xl p-6 text-sm text-neutral-700">{auth.error}</div>
  }
  const jobs = await listImportJobs(auth.supabase, 60)

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Historique des imports et synchronisations</h2>
        <p className="text-sm text-neutral-500">
          Chaque analyse, import ou synchronisation iptv-org est journalisé (qui, quand, filtres, résultats, erreurs).
        </p>
      </div>

      {jobs.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-500">
          Aucun job enregistré. Rendez-vous dans « Import iptv-org » pour lancer une analyse.
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const stats = (job.stats ?? {}) as Record<string, number>
            const report = (job.report ?? {}) as {
              totals?: Record<string, number>
              applied?: Record<string, number>
            }
            const totals = report.totals ?? {}
            const applied = report.applied ?? stats
            const filters = (job.filters ?? {}) as Record<string, unknown>
            const activeFilters = Object.entries(filters).filter(([, v]) => typeof v === 'string' && v.length > 0)
            return (
              <details key={job.id} className="bg-white border border-neutral-200 rounded-xl shadow-sm p-4">
                <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${job.status === 'success' ? 'bg-emerald-100 text-emerald-800' : job.status === 'partial' ? 'bg-amber-100 text-amber-800' : job.status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                      {job.status}
                    </span>
                    <span className="font-semibold text-neutral-900 text-sm">{MODE_LABELS[job.mode] ?? job.mode}</span>
                    <span className="text-xs text-neutral-500">{formatDateTime(job.started_at)}</span>
                    {job.finished_at && (
                      <span className="text-xs text-neutral-400">
                        (durée {Math.max(0, Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000))} s)
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-600">
                    {job.mode === 'preview'
                      ? `${totals.newTargets ?? 0} nouvelle(s) · ${totals.modifiedTargets ?? 0} modifiée(s) · ${totals.removedTargets ?? 0} retirée(s)`
                      : `+${applied.inserted ?? 0} ajoutée(s) · ${applied.updated ?? 0} mise(s) à jour · ${applied.removedDisabled ?? 0} retirée(s)`}
                  </span>
                </summary>
                <div className="mt-3 pt-3 border-t border-neutral-100 grid gap-3 md:grid-cols-2 text-xs text-neutral-600">
                  <div>
                    <p className="font-semibold uppercase text-neutral-400 mb-1">Filtres</p>
                    <p>{activeFilters.length > 0 ? activeFilters.map(([k, v]) => `${k}=${String(v)}`).join(' · ') : 'aucun (catalogue complet)'}</p>
                    <p className="mt-2">
                      <span className="font-semibold text-neutral-500">Job :</span> <code>{job.id}</code>
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold uppercase text-neutral-400 mb-1">Détail</p>
                    <p>
                      Catalogue : {totals.catalogChannels ?? '—'} chaînes · existantes : {totals.existingImported ?? '—'} · inchangées :{' '}
                      {totals.unchanged ?? '—'}
                    </p>
                    <p>
                      Verrouillées préservées : {applied.skippedLocked ?? totals.lockedModified ?? 0} · retirées verrouillées signalées :{' '}
                      {applied.removedFlaggedLocked ?? 0} · erreurs : {applied.errors ?? 0}
                    </p>
                    {job.error && <p className="text-red-700 mt-1">Erreur : {job.error}</p>}
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      )}
    </div>
  )
}
