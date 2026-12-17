import { create } from 'zustand';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  connectByoSupabase,
  disconnectByoSupabase,
  getSupabaseClient,
  getSupabaseConfig,
  restoreByoConfigFromOAuthRedirect,
  stashByoConfigForOAuthRedirect,
  type SupabaseConnectionConfig,
} from '../lib/supabase/client';

export interface UserProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  resource: string;
  timestamp: number;
  detail?: string;
}

export interface ParsedOAuthCallback {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  errorMessage: string | null;
  hasCallbackParams: boolean;
}

export function extractAuthErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as { message?: unknown }).message === 'string' &&
    (err as { message: string }).message.trim()
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

export function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return null;
}

export function parseOAuthCallbackParams(search: string, hash: string): ParsedOAuthCallback {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashRaw = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errorCode = searchParams.get('error') || hashParams.get('error');
  const errorDesc = searchParams.get('error_description') || hashParams.get('error_description');
  const code = searchParams.get('code');
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');

  const rawErr = errorDesc || errorCode;
  const errorMessage = rawErr ? rawErr.replace(/\+/g, ' ').slice(0, 260) : null;
  const hasCallbackParams = Boolean(code || errorCode || errorDesc || accessToken);

  return {
    code,
    accessToken,
    refreshToken,
    errorMessage,
    hasCallbackParams,
  };
}

function buildCleanedUrlAfterOAuth(href: string): string {
  try {
    const url = new URL(href);
    for (const key of [
      'code',
      'state',
      'error',
      'error_code',
      'error_description',
      'provider_token',
    ]) {
      url.searchParams.delete(key);
    }
    const cleanSearch = url.searchParams.toString();
    const hasOAuthHash =
      url.hash.includes('access_token=') ||
      url.hash.includes('refresh_token=') ||
      url.hash.includes('error=');
    return `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${hasOAuthHash ? '' : url.hash}`;
  } catch {
    return '/';
  }
}

export function buildUserFallbackProfile(user: User): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const username =
    (typeof meta.user_name === 'string' && meta.user_name.trim()) ||
    (typeof meta.preferred_username === 'string' && meta.preferred_username.trim()) ||
    null;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    username ||
    user.email?.split('@')[0] ||
    null;

  return {
    id: user.id,
    username,
    full_name: fullName,
    avatar_url: sanitizeAvatarUrl(meta.avatar_url),
    bio: null,
  };
}

async function resolveProfileForUser(client: SupabaseClient, user: User): Promise<UserProfile> {
  const fallback = buildUserFallbackProfile(user);
  try {
    const { data: prof } = await client
      .from('profiles')
      .select('id, username, full_name, avatar_url, bio')
      .eq('id', user.id)
      .maybeSingle();

    if (!prof) return fallback;
    return {
      id: user.id,
      username: (prof as UserProfile).username ?? fallback.username,
      full_name: (prof as UserProfile).full_name ?? fallback.full_name,
      avatar_url: sanitizeAvatarUrl((prof as UserProfile).avatar_url) ?? fallback.avatar_url,
      bio: (prof as UserProfile).bio ?? null,
    };
  } catch {
    return fallback;
  }
}

interface AuthState {
  config: SupabaseConnectionConfig;
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  oauthNotice: string | null;
  auditLogs: AuditLogEntry[];

  refreshConnection: () => Promise<void>;
  connectProject: (url: string, publishableKey: string) => Promise<void>;
  disconnectProject: () => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ needsEmailConfirm: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGitHub: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<Pick<UserProfile, 'username' | 'full_name' | 'bio'>>) => Promise<void>;
  recordAudit: (action: string, resource: string, detail?: string) => void;
  clearError: () => void;
  clearOAuthNotice: () => void;
}

let subscribedClient: SupabaseClient | null = null;
let authUnsubscribe: (() => void) | null = null;
let inFlightConnectionRefresh: Promise<void> | null = null;

function ensureAuthListener(client: SupabaseClient): void {
  if (subscribedClient === client) return;
  authUnsubscribe?.();
  subscribedClient = client;

  const { data } = client.auth.onAuthStateChange((event, nextSession) => {
    if (event === 'SIGNED_OUT') {
      useAuthStore.setState({ user: null, session: null, profile: null });
      return;
    }
    if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && nextSession?.user) {
      const nextUser = nextSession.user;
      useAuthStore.setState((prev) => ({
        session: nextSession,
        user: nextUser,
        profile: prev.profile?.id === nextUser.id ? prev.profile : buildUserFallbackProfile(nextUser),
      }));
      void resolveProfileForUser(client, nextUser).then((prof) => {
        if (useAuthStore.getState().user?.id === nextUser.id) {
          useAuthStore.setState({ profile: prof });
        }
      });
    }
  });

  authUnsubscribe = () => {
    data.subscription.unsubscribe();
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  config: getSupabaseConfig(),
  user: null,
  session: null,
  profile: null,
  loading: false,
  error: null,
  oauthNotice: null,
  auditLogs: [],

  recordAudit: (action, resource, detail) => {
    const entry: AuditLogEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      resource,
      timestamp: Date.now(),
      detail,
    };
    set((s) => ({ auditLogs: [entry, ...s.auditLogs.slice(0, 99)] }));

    const client = getSupabaseClient();
    const user = get().user;
    if (client && user) {
      void client.from('audit_logs').insert({
        user_id: user.id,
        action,
        resource_type: resource,
        metadata: detail ? { detail } : {},
      });
    }
  },

  clearError: () => set({ error: null }),
  clearOAuthNotice: () => set({ oauthNotice: null }),

  refreshConnection: async () => {
    if (inFlightConnectionRefresh) {
      return inFlightConnectionRefresh;
    }

    inFlightConnectionRefresh = (async () => {
      if (getSupabaseConfig().source === 'none') {
        restoreByoConfigFromOAuthRedirect();
      }

      const cfg = getSupabaseConfig();
      const client = getSupabaseClient();

      const callback =
        typeof window !== 'undefined'
          ? parseOAuthCallbackParams(window.location.search, window.location.hash)
          : {
              code: null,
              accessToken: null,
              refreshToken: null,
              errorMessage: null,
              hasCallbackParams: false,
            };

      if (callback.hasCallbackParams && typeof window !== 'undefined') {
        const cleanUrl = buildCleanedUrlAfterOAuth(window.location.href);
        window.history.replaceState(null, '', cleanUrl);
      }

      if (!client) {
        set({
          config: cfg,
          user: null,
          session: null,
          profile: null,
          loading: false,
          error: callback.errorMessage,
        });
        return;
      }

      ensureAuthListener(client);
      set({ loading: true, error: null });

      try {
        if (callback.errorMessage) {
          set({
            config: cfg,
            loading: false,
            error: `GitHub sign-in failed: ${callback.errorMessage}`,
          });
          return;
        }

        let session: Session | null = null;
        let oauthSignedIn = false;

        if (callback.code) {
          const { data, error } = await client.auth.exchangeCodeForSession(callback.code);
          if (error) throw error;
          session = data.session;
          oauthSignedIn = Boolean(session?.user);
        } else if (callback.accessToken && callback.refreshToken) {
          const { data, error } = await client.auth.setSession({
            access_token: callback.accessToken,
            refresh_token: callback.refreshToken,
          });
          if (error) throw error;
          session = data.session;
          oauthSignedIn = Boolean(session?.user);
        } else {
          const { data, error } = await client.auth.getSession();
          if (error) throw error;
          session = data.session;
        }

        const user = session?.user ?? null;
        const profile = user ? await resolveProfileForUser(client, user) : null;

        set({
          config: cfg,
          session,
          user,
          profile,
          loading: false,
          oauthNotice: oauthSignedIn ? 'Signed in with GitHub successfully.' : get().oauthNotice,
        });

        if (oauthSignedIn && user) {
          get().recordAudit(
            'auth.oauth_github',
            'account',
            profile?.username || user.email || user.id
          );
        }
      } catch (err: unknown) {
        set({
          config: cfg,
          loading: false,
          error: extractAuthErrorMessage(err, 'Unable to verify Supabase session.'),
        });
      }
    })();

    try {
      await inFlightConnectionRefresh;
    } finally {
      inFlightConnectionRefresh = null;
    }
  },

  connectProject: async (url, publishableKey) => {
    set({ loading: true, error: null });
    try {
      connectByoSupabase(url, publishableKey);
      await get().refreshConnection();
      get().recordAudit('supabase.connect', 'integration', url);
    } catch (err: unknown) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Connection failed.',
      });
      throw err;
    }
  },

  disconnectProject: async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => undefined);
    }
    authUnsubscribe?.();
    authUnsubscribe = null;
    subscribedClient = null;
    disconnectByoSupabase();
    set({
      config: getSupabaseConfig(),
      user: null,
      session: null,
      profile: null,
      error: null,
      oauthNotice: null,
    });
  },

  signUp: async (email, password, fullName) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Connect a Supabase project first.');
    set({ loading: true, error: null, oauthNotice: null });
    try {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: fullName ? { data: { full_name: fullName } } : undefined,
      });
      if (error) throw error;
      const needsEmailConfirm = !data.session;
      const user = data.user;
      const profile = user ? await resolveProfileForUser(client, user) : null;
      set({
        session: data.session,
        user,
        profile,
        loading: false,
      });
      if (user) {
        get().recordAudit('auth.signup', 'account', email);
      }
      return { needsEmailConfirm };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  signIn: async (email, password) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Connect a Supabase project first.');
    set({ loading: true, error: null, oauthNotice: null });
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const profile = data.user ? await resolveProfileForUser(client, data.user) : null;
      set({ session: data.session, user: data.user, profile, loading: false });
      get().recordAudit('auth.login', 'account', email);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  signInWithGitHub: async () => {
    const client = getSupabaseClient();
    if (!client) {
      const msg =
        'Connect a Supabase project first (or configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY).';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }

    set({ loading: true, error: null, oauthNotice: null });
    stashByoConfigForOAuthRedirect();

    try {
      const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
      const { error } = await client.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo,
        },
      });
      if (error) throw error;

      set({ oauthNotice: 'Redirecting to GitHub for authentication...' });
      // Safety reset if browser blocks navigation (e.g., popup/iframe restriction or tests)
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (useAuthStore.getState().loading) {
            useAuthStore.setState({ loading: false });
          }
        }, 4000);
      }
    } catch (err: unknown) {
      const msg = extractAuthErrorMessage(err, 'GitHub sign-in could not be started.');
      set({ loading: false, error: msg, oauthNotice: null });
      throw err instanceof Error ? err : new Error(msg);
    }
  },

  signOut: async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    get().recordAudit('auth.logout', 'account');
    set({ user: null, session: null, profile: null, oauthNotice: null });
  },

  resetPassword: async (email) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Connect a Supabase project first.');
    set({ loading: true, error: null, oauthNotice: null });
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      if (error) throw error;
      set({ loading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Password reset failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  updateProfile: async (updates) => {
    const client = getSupabaseClient();
    const user = get().user;
    if (!client || !user) throw new Error('Sign in to update your profile.');
    const { data, error } = await client
      .from('profiles')
      .upsert({ id: user.id, ...updates, updated_at: new Date().toISOString() })
      .select('id, username, full_name, avatar_url, bio')
      .single();
    if (error) throw error;
    set({ profile: data as UserProfile });
    get().recordAudit('profile.update', 'profile');
  },
}));
