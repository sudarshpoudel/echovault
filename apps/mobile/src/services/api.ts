/**
 * EchoVault API Client
 *
 * All requests go to the local API service.
 * API base URL and auth token come from secure storage only.
 * NEVER hardcode credentials here.
 */

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

async function getAuthToken(): Promise<string | null> {
  // In production: retrieve JWT from expo-secure-store
  // SecureStore.getItemAsync('auth_token')
  return null;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    // Never expose raw server error to UI
    const status = response.status;
    if (status === 401) throw new Error('Authentication required');
    if (status === 403) throw new Error('Access denied');
    if (status === 404) throw new Error('Not found');
    throw new Error('Request failed');
  }

  return response.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};
