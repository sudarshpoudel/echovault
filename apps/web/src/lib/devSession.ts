/**
 * Dev Session — client-side auth for local dev mode (no Keycloak)
 *
 * In DEV_MODE the API accepts ALL requests as the hardcoded dev user.
 * We store a simple flag in localStorage so the web app knows
 * the user has "signed in" and which vault they created.
 *
 * This file is ONLY used in dev mode.
 * In production, auth goes through Keycloak OIDC — this file
 * is never imported by any production code path.
 */

const SESSION_KEY = 'echovault_dev_session';
const VAULT_KEY   = 'echovault_dev_vault_id';

export interface DevSession {
  name: string;
  email: string;
  signedInAt: string;
}

export function getDevSession(): DevSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as DevSession; } catch { return null; }
}

export function setDevSession(session: DevSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearDevSession(): void {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(VAULT_KEY);
}

export function getDevVaultId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(VAULT_KEY);
}

export function setDevVaultId(vaultId: string): void {
  localStorage.setItem(VAULT_KEY, vaultId);
}

export function isSignedIn(): boolean {
  return getDevSession() !== null && getDevVaultId() !== null;
}

// ── API helpers — all calls go to localhost:3000 ───────────────
// X-Dev-Auth header is sent on every request so that dev bypass works
// even when the API was started without dev-local.mjs (fallback bypass).
// The token is a fixed non-secret dev string; the API rejects it in production.

const API = 'http://localhost:3000';
const DEV_HEADERS = {
  'Content-Type': 'application/json',
  'X-Dev-Auth': 'echovault-dev-bypass-v1',
};

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: DEV_HEADERS,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: { message?: string } }).error?.message ?? `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: DEV_HEADERS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: { message?: string } }).error?.message ?? `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'PATCH',
    headers: DEV_HEADERS,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: { message?: string } }).error?.message ?? `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'DELETE',
    headers: DEV_HEADERS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: { message?: string } }).error?.message ?? `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}
