import { NextResponse } from 'next/server'

/** Réponses JSON standardisées pour les routes du module Web TV. */

export function jsonOk<T>(data: T, init?: { status?: number; cache?: string; headers?: Record<string, string> }) {
  const headers: Record<string, string> = { ...(init?.headers ?? {}) }
  if (init?.cache) headers['Cache-Control'] = init.cache
  return NextResponse.json(data, { status: init?.status ?? 200, headers })
}

export function jsonError(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error, ...(extra ?? {}) }, { status })
}

export async function readJsonBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await req.text()
    if (!raw || raw.length > 200_000) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function booleanParam(value: string | null, fallback = false): boolean {
  if (value === null) return fallback
  return value === '1' || value === 'true' || value === 'yes'
}
