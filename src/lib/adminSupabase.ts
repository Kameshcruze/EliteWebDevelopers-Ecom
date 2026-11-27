import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const ADMIN_TOKEN_STORAGE_KEY = 'commerce_studio_admin_token';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const supabaseUrl = env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isAdminSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export function getAdminToken(): string | null {
  try {
    const val = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setAdminToken(token: string): void {
  try {
    sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

export function isAdminSessionExpiredError(err: unknown): boolean {
  const msg =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('invalid or expired admin session') ||
    lower.includes('admin authentication required') ||
    lower.includes('session expired')
  );
}

const adminFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers ?? {});
  const token = getAdminToken();
  if (token) {
    headers.set('x-admin-token', token);
  }
  return fetch(input, {
    ...init,
    headers,
  });
};

export const adminSupabase: SupabaseClient | null = isAdminSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'commerce-studio-admin-noop',
      },
      global: {
        fetch: adminFetch,
      },
    })
  : null;
