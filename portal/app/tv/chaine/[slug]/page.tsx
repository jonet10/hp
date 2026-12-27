import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createPublicClient } from '@/app/_lib/supabase/public'
import { getPublicChannelBySlug } from '@/app/_lib/tv/repositories'
import { TvPlayer } from '@/app/components/tv/tv-player'
import { ChannelFavoriteButton } from './channel-actions'

export const dynamic = 'force-dynamic'

const TZ = 'America/Port-au-Prince'

function haitiTime(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d)
}

function haitiDateTime(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

const CATEGORY_LABELS: Record<string, string> = {
  news: 'Actualités',
  sports: 'Sports',
  entertainment: 'Divertissement',
  movies: 'Films',
  series: 'Séries',
  music: 'Musique',
  kids: 'Jeunesse',
  documentary: 'Documentaire',
  religious: 'Religieux',
  general: 'Généraliste',
  lifestyle: 'Art de vivre',
  business: 'Économie',
  education: 'Éducation',
  culture: 'Culture',
  weather: 'Météo',
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const supabase = createPublicClient()
  if (!supabase) return { title: 'Chaîne — Haïti Première TV' }
  const { channel } = await getPublicChannelBySlug(supabase, params.slug)
  if (!channel) return { title: 'Chaîne introuvable — Haïti Première TV' }
  return {
    title: `${channel.name} — Haïti Première TV`,
    description: channel.description || `Regardez ${channel.name} sur Haïti Première TV.`,
  }
}

export default async function TvChannelPage({ params }: { params: { slug: string } }) {
  const supabase = createPublicClient()
  if (!supabase) notFound()
  const { channel, programs, related } = await getPublicChannelBySlug(supabase, params.slug)
  if (!channel) notFound()

  const now = Date.now()
  const nextProgram = programs.find((p) => new Date(p.start_at).getTime() > now) ?? null
  const currentProgram =
    programs.find((p) => {
      const s = new Date(p.start_at).getTime()
      const e = p.end_at ? new Date(p.end_at).getTime() : s + 3600_000
      return s <= now && e > now
    }) ?? null

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-gradient-to-r from-primary-800 via-primary-600 to-primary-700 text-white">
        <div className="container-page py-6 sm:py-8">
          <nav className="text-xs text-white/65 mb-4 flex flex-wrap items-center gap-1.5">
            <Link href="/" className="hover:text-white">
              Accueil
            </Link>
            <span>/</span>
            <Link href="/tv" className="hover:text-white">
              Web TV
            </Link>
            <span>/</span>
            <Link href="/tv/programme" className="hover:text-white">
              Guide
            </Link>
            <span>/</span>
            <span className="text-white/90">{channel.name}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-4">
            {channel.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={channel.logo_url}
                alt=""
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white object-contain p-2 shadow-lg shrink-0"
              />
            ) : (
              <span className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white/15 border border-white/20 text-white font-black text-2xl flex items-center justify-center shrink-0">
                {channel.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{channel.name}</h1>
                {channel.is_live && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-secondary-500 text-white text-[11px] font-bold">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    EN DIRECT
                  </span>
                )}
                {channel.is_official && (
                  <span className="px-2.5 py-1 rounded-md bg-white/15 text-[11px] font-bold">OFFICIEL HP</span>
                )}
                {channel.quality && (
                  <span className="px-2.5 py-1 rounded-md bg-white/15 text-[11px] font-bold">{channel.quality}</span>
                )}
              </div>
              <p className="text-white/70 text-sm mt-1">
                {channel.country_code ? `Pays : ${channel.country_code}` : 'Pays non précisé'}
                {channel.categories.length > 0 ? ` · ${channel.categories.map((c) => CATEGORY_LABELS[c] ?? c).join(', ')}` : ''}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page py-8 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <TvPlayer
            channel={{
              id: channel.id,
              name: channel.name,
              slug: channel.slug,
              logo_url: channel.logo_url,
              hls_url: channel.hls_url,
              quality: channel.quality,
              is_live: channel.is_live,
              is_official: channel.is_official,
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <ChannelFavoriteButton
              channel={{
                id: channel.id,
                name: channel.name,
                slug: channel.slug,
                logo_url: channel.logo_url,
                country_code: channel.country_code,
                language_codes: channel.language_codes ?? [],
                categories: channel.categories ?? [],
              }}
            />
            <Link
              href="/tv"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50 text-sm font-semibold transition"
            >
              ← Tout le catalogue
            </Link>
            <Link
              href="/tv/direct"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50 text-sm font-semibold transition"
            >
              Directs officiels
            </Link>
          </div>

          {(channel.description || channel.categories.length > 0 || channel.language_codes.length > 0) && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
              <h2 className="text-lg font-bold text-neutral-900 mb-2">À propos de la chaîne</h2>
              {channel.description && <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">{channel.description}</p>}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {channel.categories.map((c) => (
                  <span key={c} className="px-2 py-1 rounded-md bg-neutral-100 text-neutral-700 text-xs font-medium">
                    {CATEGORY_LABELS[c] ?? c}
                  </span>
                ))}
                {channel.language_codes.map((l) => (
                  <span key={l} className="px-2 py-1 rounded-md bg-primary-50 text-primary-700 text-xs font-semibold uppercase">
                    {l}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-neutral-900 mb-3">Programme</h2>
            {currentProgram || nextProgram ? (
              <div className="space-y-3">
                {currentProgram && (
                  <div className="rounded-xl bg-secondary-50 border border-secondary-100 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-secondary-700">En ce moment</p>
                    <p className="font-bold text-neutral-900 mt-0.5">{currentProgram.title}</p>
                    <p className="text-xs text-neutral-500">
                      {haitiTime(currentProgram.start_at)}
                      {currentProgram.end_at ? ` – ${haitiTime(currentProgram.end_at)}` : ''} (heure d’Haïti)
                    </p>
                    {currentProgram.description && (
                      <p className="text-xs text-neutral-600 mt-1 line-clamp-3">{currentProgram.description}</p>
                    )}
                  </div>
                )}
                {nextProgram && (
                  <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-primary-600">À suivre</p>
                    <p className="font-bold text-neutral-900 mt-0.5">{nextProgram.title}</p>
                    <p className="text-xs text-neutral-500">{haitiDateTime(nextProgram.start_at)} (heure d’Haïti)</p>
                    {nextProgram.description && (
                      <p className="text-xs text-neutral-600 mt-1 line-clamp-3">{nextProgram.description}</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">Aucun programme publié pour cette chaîne pour le moment.</p>
            )}

            {programs.length > 0 && (
              <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                {programs.slice(0, 12).map((p) => {
                  const s = new Date(p.start_at).getTime()
                  const e = p.end_at ? new Date(p.end_at).getTime() : s + 3600_000
                  const isNow = s <= now && e > now
                  return (
                    <li key={p.id} className="py-2.5 flex items-start gap-3 text-sm">
                      <div className="w-24 shrink-0 text-xs text-neutral-500">
                        <p className="font-semibold text-neutral-800">{haitiTime(p.start_at)}</p>
                        {p.end_at && <p>{haitiTime(p.end_at)}</p>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`font-medium ${isNow ? 'text-secondary-700' : 'text-neutral-800'}`}>{p.title}</p>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {isNow && <span className="text-[10px] font-bold text-secondary-600">EN CE MOMENT</span>}
                          {p.is_live && <span className="text-[10px] font-bold text-secondary-600">DIRECT</span>}
                          {p.is_replay && <span className="text-[10px] font-bold text-neutral-400">REPLAY</span>}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link href="/tv/programme" className="inline-block mt-3 text-sm font-semibold text-primary-600 hover:underline">
              Guide TV complet →
            </Link>
          </section>

          {related.length > 0 && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-neutral-900 mb-3">Chaînes du même pays</h2>
              <ul className="space-y-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/tv/chaine/${r.slug}`}
                      className="flex items-center gap-3 rounded-xl border border-neutral-200 p-2.5 hover:border-primary-300 hover:bg-primary-50/40 transition"
                    >
                      {r.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.logo_url} alt="" className="h-9 w-9 rounded-lg bg-neutral-50 object-contain p-1 border border-neutral-100" />
                      ) : (
                        <span className="h-9 w-9 rounded-lg bg-primary-100 text-primary-700 text-[11px] font-black flex items-center justify-center">
                          {r.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-neutral-900 truncate">{r.name}</span>
                        <span className="block text-[11px] text-neutral-500">{r.quality || 'Flux HLS'}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
