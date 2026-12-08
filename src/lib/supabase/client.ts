import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';

export interface SupabaseConnectionConfig {
  url: string;
  publishableKey: string;
  source: 'env' | 'byo' | 'none';
}

// In-memory auth storage adapter (never persists access tokens in localStorage)
class InMemoryAuthStorage implements SupportedStorage {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

const memoryStorage = new InMemoryAuthStorage();

let activeClient: SupabaseClient | null = null;
let activeConfig: SupabaseConnectionConfig = {
  url: '',
  publishableKey: '',
  source: 'none',
};

export function readEnvSupabaseConfig(): SupabaseConnectionConfig {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const publishableKey =
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    '';

  if (url && publishableKey) {
    return { url, publishableKey, source: 'env' };
  }
  return { url: '', publishableKey: '', source: 'none' };
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function isSecretServiceRoleKey(key: string): boolean {
  const trimmed = key.trim();
  if (trimmed.startsWith('sb_secret_')) return true;
  // Decode JWT payload if possible to block service_role keys from browser usage
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload?.role === 'service_role') return true;
    } catch {
      // Ignore malformed JWT
    }
  }
  return false;
}

export function getSupabaseConfig(): SupabaseConnectionConfig {
  if (activeConfig.source === 'byo') return activeConfig;
  return readEnvSupabaseConfig();
}

export function getSupabaseClient(): SupabaseClient | null {
  if (activeClient) return activeClient;
  const cfg = getSupabaseConfig();
  if (cfg.source === 'none' || !cfg.url || !cfg.publishableKey) return null;

  activeClient = createClient(cfg.url, cfg.publishableKey, {
    auth: {
      storage: memoryStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  activeConfig = cfg;
  return activeClient;
}

export function connectByoSupabase(url: string, publishableKey: string): SupabaseClient {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = publishableKey.trim();

  if (!isValidSupabaseUrl(cleanUrl)) {
    throw new Error('Enter a valid HTTPS Supabase project URL.');
  }
  if (!cleanKey) {
    throw new Error('Publishable (or anon) key is required.');
  }
  if (isSecretServiceRoleKey(cleanKey)) {
    throw new Error('Security check: never enter a secret or service_role key in the browser. Use your publishable/anon key only.');
  }

  activeClient = createClient(cleanUrl, cleanKey, {
    auth: {
      storage: memoryStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  activeConfig = { url: cleanUrl, publishableKey: cleanKey, source: 'byo' };
  return activeClient;
}

export function disconnectByoSupabase(): void {
  activeClient = null;
  activeConfig = readEnvSupabaseConfig();
}
