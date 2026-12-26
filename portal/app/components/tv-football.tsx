import type { FootballFixture } from '@/app/_lib/tv/external'

/** Formatage des dates en heure d'Haïti (UTC-5, sans changement d'heure). */
function formatDay(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'America/Port-au-Prince',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso))
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'America/Port-au-Prince',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

function TeamBadge({ src }: { src: string | null }) {
  if (!src) return <span className="inline-block w-4 h-4 rounded-full bg-neutral-200 shrink-0" aria-hidden="true" />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="w-4 h-4 object-contain shrink-0" loading="lazy" />
  )
}

function FixtureRow({ fixture }: { fixture: FootballFixture }) {
  const finished = fixture.status === 'finished'
  return (
    <li className="flex items-start gap-3 py-3 border-b border-neutral-100 last:border-0">
      <div className="w-[86px] shrink-0">
        <p className="text-[11px] font-semibold text-neutral-700 capitalize">{formatDay(fixture.date)}</p>
        <p className="text-[11px] text-neutral-400">{formatTime(fixture.date)} (HA)</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-neutral-900 leading-snug">
          <span className="inline-flex items-center gap-1.5">
            <TeamBadge src={fixture.homeBadge} />
            {fixture.home}
          </span>
          <span className="text-neutral-400 font-normal mx-1.5">vs</span>
          <span className="inline-flex items-center gap-1.5">
            <TeamBadge src={fixture.awayBadge} />
            {fixture.away}
          </span>
        </p>
        <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
          {fixture.league}
          {fixture.venue ? ` • ${fixture.venue}` : ''}
        </p>
      </div>
      {finished && fixture.homeScore !== null && fixture.awayScore !== null && (
        <span className="shrink-0 px-2 py-1 rounded-lg bg-neutral-900 text-white text-xs font-bold whitespace-nowrap">
          {fixture.homeScore} – {fixture.awayScore}
        </span>
      )}
    </li>
  )
}

/**
 * Section Football : prochains matchs et derniers résultats (TheSportsDB).
 * Ne s'affiche que si au moins une donnée est disponible.
 */
export function TvFootball({
  upcoming,
  results,
}: {
  upcoming: FootballFixture[]
  results: FootballFixture[]
}) {
  if (upcoming.length === 0 && results.length === 0) return null

  return (
    <section className="mb-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 className="text-xl font-bold text-neutral-900">Football</h2>
        <span className="text-[11px] text-neutral-400">
          Données : TheSportsDB · heures d&apos;Haïti (UTC-5)
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wide mb-2">
            Prochains matchs
          </h3>
          {upcoming.length > 0 ? (
            <ul>
              {upcoming.map((f) => (
                <FixtureRow key={f.id} fixture={f} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500 py-3">Aucun match programmé pour le moment.</p>
          )}
        </div>
        <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wide mb-2">
            Derniers résultats
          </h3>
          {results.length > 0 ? (
            <ul>
              {results.map((f) => (
                <FixtureRow key={f.id} fixture={f} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500 py-3">Aucun résultat récent disponible.</p>
          )}
        </div>
      </div>
    </section>
  )
}
