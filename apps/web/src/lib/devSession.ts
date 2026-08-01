import { useSyncExternalStore } from 'react';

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
  emitSessionChange();
}

export function clearDevSession(): void {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(VAULT_KEY);
  emitSessionChange();
}

export function getDevVaultId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(VAULT_KEY);
}

export function setDevVaultId(vaultId: string): void {
  localStorage.setItem(VAULT_KEY, vaultId);
  emitSessionChange();
}

export function isSignedIn(): boolean {
  return getDevSession() !== null && getDevVaultId() !== null;
}


// ─────────────────────────────────────────────────────────────
// React bindings
// ─────────────────────────────────────────────────────────────

/**
 * Subscribe to localStorage changes made through this module.
 *
 * These values live outside React, so reading them in an effect and calling
 * setState is the wrong shape: it renders once with a wrong value, then again
 * with the right one, and React's `set-state-in-effect` rule flags it. It also
 * misses updates made in another tab.
 *
 * useSyncExternalStore is the supported way to read an external value: one
 * render on the client, an SSR snapshot that matches the server, and cross-tab
 * updates for free.
 */
const listeners = new Set<() => void>();

function emitSessionChange(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** Cached so useSyncExternalStore sees a stable reference between renders. */
let sessionSnapshot: DevSession | null = null;
let sessionSnapshotRaw: string | null = null;

function getSessionSnapshot(): DevSession | null {
  const raw = localStorage.getItem(SESSION_KEY);
  if (raw !== sessionSnapshotRaw) {
    sessionSnapshotRaw = raw;
    sessionSnapshot = raw ? (JSON.parse(raw) as DevSession) : null;
  }
  return sessionSnapshot;
}

/** The server has no localStorage, so it renders the signed-out shape. */
function getServerSnapshot(): DevSession | null {
  return null;
}

export function useDevSession(): DevSession | null {
  return useSyncExternalStore(subscribe, getSessionSnapshot, getServerSnapshot);
}

export function useDevVaultId(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(VAULT_KEY),
    () => null
  );
}

// ── API helpers — all calls go to localhost:3000 ───────────────
// X-Dev-Auth header is sent on every request so that dev bypass works
// even when the API was started without dev-local.mjs (fallback bypass).
// The token is a fixed non-secret dev string; the API rejects it in production.

/**
 * API base URL.
 *
 * Derived from the page's own hostname rather than hardcoded to localhost. When
 * the app is opened from another device — a phone on the same network at
 * http://192.168.x.x:3001 — "localhost" means that device, not the machine
 * running the API, so every request failed with no useful error.
 *
 * Override with NEXT_PUBLIC_API_URL when the API is not on port 3000 of the same
 * host as the web app.
 */
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:3000`
    : 'http://localhost:3000');

const API = API_BASE;
/**
 * Auth only. Use for requests with no body.
 *
 * Sending `Content-Type: application/json` on a bodyless request makes Fastify
 * try to parse a body that is not there and reject it with
 * "Body cannot be empty when content-type is set to 'application/json'". DELETE
 * is the case that bit us: every delete failed before reaching the route, which
 * looked exactly like deletion being broken server-side. It was not.
 */
const DEV_AUTH_ONLY = {
  'X-Dev-Auth': 'echovault-dev-bypass-v1',
};

/** Auth plus a JSON body declaration. Only for requests that actually send one. */
const DEV_HEADERS = {
  'Content-Type': 'application/json',
  ...DEV_AUTH_ONLY,
};

/**
 * Turn a failed response into an Error worth reading.
 *
 * A 500 says only "An unexpected error occurred" by design — the detail stays
 * server-side. Including the requestId lets that message be matched to the exact
 * line in the API log, which is the difference between a bug report that can be
 * acted on and one that cannot.
 */
async function apiError(res: Response): Promise<Error> {
  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    requestId?: string;
  };
  const message = body.error?.message ?? `Request failed (${res.status})`;
  if (res.status >= 500 && body.requestId) {
    return new Error(`${message} (reference: ${body.requestId})`);
  }
  return new Error(message);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: DEV_HEADERS,
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await apiError(res);
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: DEV_AUTH_ONLY,
  });
  if (!res.ok) throw await apiError(res);
  return res.json() as Promise<T>;
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'PATCH',
    headers: DEV_HEADERS,
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await apiError(res);
  return res.json() as Promise<T>;
}

/**
 * Upload a FormData body.
 *
 * Content-Type is deliberately omitted so the browser sets the multipart
 * boundary. The dev auth header is still required — these upload routes are no
 * longer open.
 */
export async function apiUpload<T>(path: string, body: FormData): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: DEV_AUTH_ONLY,
    body,
  });
  if (!res.ok) throw await apiError(res);
  return res.json() as Promise<T>;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'DELETE',
    headers: DEV_AUTH_ONLY,
  });
  if (!res.ok) throw await apiError(res);
  return res.json() as Promise<T>;
}
