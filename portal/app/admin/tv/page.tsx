import Link from 'next/link'
import { requireTvEditor } from '@/app/_lib/tv/auth'
import { isSportsDbUsingTestKey, isTmdbConfigured } from '@/app/_lib/tv/external'
import { getTvDashboardStats, listImportJobs, listIncidents, listProviders } from '@/app/_lib/tv/repositories'
import { getTvSettings } from '@/app/_lib/tv/settings'
import { formatDateTime } from './_components/format'

export const dynamic = 'force-dynamic'

function Stat({ label, value, sub, tone = 'default' }: { label: string; value: number | string; sub?: string; tone?: 'default' | 'ok' | 'warn' | 'bad' | 'info' }) {
  const toneCls =
    tone === 'ok'
      ? 'border-emerald-200 bg-emerald-50'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50'
        : tone === 'bad'
          ? 'border-red-200 bg-red-50'
          : tone === 'info'
            ? 'border-blue-200 bg-blue-50'
            : 'border-neutral-200 bg-white'
  return (
    <div className={`rounded-xl border p-4 shadow-sm ${toneCls}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-neutral-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>}
    </div>
  )
}

export default async function AdminTvDashboardPage() {
  const auth = await requireTvEditor()
  if (!auth.ok) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-6 text-sm text-neutral-700">
        {auth.error}
      </div>
    )
  }

  const [stats, jobs, incidents, providers, settings] = await Promise.all([
    getTvDashboardStats(auth.supabase),
    listImportJobs(auth.supabase, 5),
    listIncidents(auth.supabase, { openOnly: true, limit: 8 }),
    listProviders(auth.supabase),
    getTvSettings(auth.supabase),
  ])

  // Chaînes réellement publiées = actives + en ligne + flux HLS + droits valides ou officielles
  const publishableSub =
    stats.online > 0
      ? `${stats.online} en ligne · ${stats.rightsConfirmed} droits validés`
      : 'Aucune chaîne en ligne'

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Chaînes au catalogue" value={stats.total} sub={`${stats.imported} iptv-org · ${stats.manual} manuelles`} />
        <Stat label="Publiées (en ligne)" value={stats.online} sub={publishableSub} tone={stats.online > 0 ? 'ok' : 'default'} />
        <Stat label="En attente" value={stats.pending} sub="À vérifier et valider" tone={stats.pending > 0 ? 'warn' : 'default'} />
        <Stat label="Hors ligne / invalides" value={stats.offline + stats.invalid} sub={`${stats.maintenance} en maintenance · ${stats.disabled} désactivées`} tone={stats.offline + stats.invalid > 0 ? 'bad' : 'default'} />
        <Stat label="Droits validés" value={stats.rightsConfirmed} sub="Autorisation confirmée / domaine public" tone="ok" />
        <Stat label="Droits en attente" value={stats.rightsPending} sub="Non publiables avant validation" tone={stats.rightsPending > 0 ? 'warn' : 'default'} />
        <Stat label="Incidents ouverts" value={stats.openIncidents} sub={`${stats.criticalIncidents} critiques`} tone={stats.openIncidents > 0 ? 'bad' : 'ok'} />
        <Stat
          label="Disponibilité 24 h"
          value={stats.availabilityRate === null ? '—' : `${stats.availabilityRate} %`}
          sub={stats.checks24h > 0 ? `${stats.checksOk24h}/${stats.checks24h} contrôles réussis` : 'Aucun contrôle récent'}
          tone={stats.availabilityRate === null ? 'default' : stats.availabilityRate >= 90 ? 'ok' : 'warn'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
          <h2 className="text-base font-bold text-neutral-900 mb-3">Actions rapides</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/admin/tv/channels/new" className="rounded-lg bg-primary-500 text-white px-4 py-2.5 text-sm font-semibold text-center hover:bg-primary-600">
              + Nouvelle chaîne
            </Link>
            <Link href="/admin/tv/import" className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-center hover:bg-neutral-50">
              Importer depuis iptv-org
            </Link>
            <Link href="/admin/tv/rights?status=pending" className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-center hover:bg-neutral-50">
              Valider les droits en attente
            </Link>
            <Link href="/admin/tv/monitor" className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-center hover:bg-neutral-50">
              Surveiller les flux
            </Link>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-neutral-600">
            <div>
              <dt className="font-semibold uppercase text-neutral-400">Synchronisation auto</dt>
              <dd>{settings.sync_enabled ? `activée · toutes les ${settings.sync_interval_hours} h` : 'désactivée'}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-neutral-400">Surveillance auto</dt>
              <dd>{settings.monitor_enabled ? `activée · toutes les ${settings.monitor_interval_minutes} min` : 'désactivée'}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-neutral-400">Ajout auto (sync)</dt>
              <dd>{settings.sync_auto_add ? 'activé' : 'désactivé (import manuel)'}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-neutral-400">Programmes publiés</dt>
              <dd>
                {stats.programsPublished} / {stats.programsTotal}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-neutral-900">Incidents ouverts</h2>
            <Link href="/admin/tv/monitor" className="text-xs font-semibold text-primary-600 hover:underline">
              Voir la surveillance →
            </Link>
          </div>
          {incidents.length === 0 ? (
            <p className="text-sm text-neutral-500">Aucun incident ouvert. Les flux publiés sont contrôlés automatiquement.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {incidents.map((inc) => (
                <li key={inc.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/admin/tv/channels/${inc.stream_id}`} className="font-semibold text-neutral-800 hover:text-primary-600 truncate">
                      {inc.stream?.name ?? 'Chaîne'}
                    </Link>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${inc.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                      {inc.severity === 'critical' ? 'CRITIQUE' : 'AVERTISSEMENT'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 line-clamp-2">{inc.reason ?? 'Flux indisponible'}</p>
                  <p className="text-[11px] text-neutral-400">depuis le {formatDateTime(inc.started_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-neutral-900">Derniers imports / synchronisations</h2>
          <Link href="/admin/tv/history" className="text-xs font-semibold text-primary-600 hover:underline">
            Tout l&apos;historique →
          </Link>
        </div>
        {jobs.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucun import enregistré pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-400 border-b border-neutral-200">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">Statut</th>
                  <th className="py-2 pr-3">Résumé</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => {
                  const stats = (j.stats ?? {}) as Record<string, number>
                  return (
                    <tr key={j.id} className="border-b border-neutral-100 last:border-0">
                      <td className="py-2 pr-3 whitespace-nowrap text-neutral-600">{formatDateTime(j.started_at)}</td>
                      <td className="py-2 pr-3">{j.mode}</td>
                      <td className="py-2 pr-3">{j.status}</td>
                      <td className="py-2 pr-3 text-xs text-neutral-600">
                        {j.mode === 'preview'
                          ? `aperçu${stats.newTargets !== undefined ? ` · ${stats.newTargets} nouvelle(s) cible(s)` : ''}`
                          : `+${stats.inserted ?? 0} ajoutées · ${stats.updated ?? 0} mises à jour · ${stats.removedDisabled ?? 0} retirées`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
          <h2 className="text-base font-bold text-neutral-900 mb-3">Fournisseurs de sources</h2>
          <ul className="space-y-2 text-sm text-neutral-600">
            {providers.map((p) => (
              <li key={p.slug} className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-semibold text-neutral-800">{p.name}</span>
                  <p className="text-xs text-neutral-500">{p.description}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded whitespace-nowrap ${p.is_enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                  {p.is_enabled ? 'activé' : 'non activé'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
          <h2 className="text-base font-bold text-neutral-900 mb-3">Sources externes de la page /tv</h2>
          <ul className="space-y-2 text-sm text-neutral-600">
            <li>
              <strong className="text-neutral-800">Football (TheSportsDB)</strong> :{' '}
              {isSportsDbUsingTestKey()
                ? 'actif avec la clé de test publique. Définissez SPORTSDB_API_KEY pour une clé dédiée.'
                : 'actif avec votre clé SPORTSDB_API_KEY.'}{' '}
              Prochains matchs et derniers résultats affichés sur /tv.
            </li>
            <li>
              <strong className="text-neutral-800">Films &amp; Séries (TMDB)</strong> :{' '}
              {isTmdbConfigured()
                ? 'configuré — la section « tendances » est affichée sur /tv.'
                : "non configuré — ajoutez TMDB_API_KEY (clé gratuite sur themoviedb.org) dans portal/.env.local puis en secret Worker pour afficher la section « tendances »."}
            </li>
          </ul>
        </section>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm p-5">
        <h2 className="text-base font-bold text-neutral-900 mb-2">Rappel — droits de diffusion</h2>
        <p className="text-neutral-600 text-sm">
          Aucun flux tiers n&apos;est publié sans autorisation de diffusion vérifiée (statut{' '}
          <strong>Autorisation confirmée</strong> ou <strong>Domaine public vérifié</strong>), à l&apos;exception des chaînes
          officielles Haïti Première. Les chaînes importées d&apos;iptv-org arrivent en attente, non publiées, et le
          catalogue source ne garantit aucun droit. Chaque flux est vérifié réellement (manifeste HLS, variante,
          segments, sonde) avant d&apos;être considéré comme en ligne.
        </p>
      </div>
    </div>
  )
}
