'use client'

import type { ReactNode } from 'react'

export const inputCls =
  'w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60'
export const labelCls = 'block text-xs font-semibold text-neutral-500 uppercase mb-1'
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed'
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-neutral-800 text-sm font-semibold hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed'
export const btnDanger =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-secondary-500 text-white text-sm font-semibold hover:bg-secondary-600 disabled:opacity-50 disabled:cursor-not-allowed'
export const btnSmall =
  'inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed'

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-neutral-200 rounded-xl shadow-sm p-5 ${className}`}>
      {title && <h2 className="text-base font-bold text-neutral-900 mb-4">{title}</h2>}
      {children}
    </section>
  )
}

export function Notice({ kind, children }: { kind: 'error' | 'success' | 'info' | 'warning'; children: ReactNode }) {
  const cls =
    kind === 'error'
      ? 'bg-red-50 border-red-200 text-red-800'
      : kind === 'success'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
        : kind === 'warning'
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-blue-50 border-blue-200 text-blue-800'
  return <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>
}

const STATUS_STYLES: Record<string, string> = {
  online: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-amber-100 text-amber-800',
  offline: 'bg-orange-100 text-orange-800',
  invalid: 'bg-red-100 text-red-800',
  maintenance: 'bg-blue-100 text-blue-800',
  disabled: 'bg-neutral-200 text-neutral-600',
  confirmed: 'bg-emerald-100 text-emerald-800',
  public_domain: 'bg-emerald-100 text-emerald-800',
  not_authorized: 'bg-red-100 text-red-800',
  internal_only: 'bg-neutral-200 text-neutral-700',
  success: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-800',
  running: 'bg-blue-100 text-blue-800',
  warning: 'bg-amber-100 text-amber-800',
  critical: 'bg-red-100 text-red-800',
}

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${STATUS_STYLES[value] ?? 'bg-neutral-100 text-neutral-700'}`}>
      {label ?? value}
    </span>
  )
}

export { formatDateTime, STATUS_LABELS, RIGHTS_LABELS } from './format'

export async function apiFetch<T = any>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      cache: 'no-store',
    })
    let data: any = null
    try {
      data = await res.json()
    } catch {
      data = null
    }
    return { ok: res.ok, status: res.status, data: (data ?? { error: `Réponse invalide (HTTP ${res.status}).` }) as T & { error?: string } }
  } catch (err) {
    return { ok: false, status: 0, data: { error: (err as Error)?.message || 'Erreur réseau.' } as T & { error?: string } }
  }
}

