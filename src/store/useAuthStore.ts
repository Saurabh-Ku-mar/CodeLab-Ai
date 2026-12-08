import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import {
  connectByoSupabase,
  disconnectByoSupabase,
  getSupabaseClient,
  getSupabaseConfig,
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

interface AuthState {
  config: SupabaseConnectionConfig;
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  auditLogs: AuditLogEntry[];

  refreshConnection: () => Promise<void>;
  connectProject: (url: string, publishableKey: string) => Promise<void>;
  disconnectProject: () => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ needsEmailConfirm: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<Pick<UserProfile, 'username' | 'full_name' | 'bio'>>) => Promise<void>;
  recordAudit: (action: string, resource: string, detail?: string) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  config: getSupabaseConfig(),
  user: null,
  session: null,
  profile: null,
  loading: false,
  error: null,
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

  refreshConnection: async () => {
    const cfg = getSupabaseConfig();
    const client = getSupabaseClient();
    if (!client) {
      set({ config: cfg, user: null, session: null, profile: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      const session = data.session;
      const user = session?.user ?? null;
      let profile: UserProfile | null = null;
      if (user) {
        const { data: prof } = await client
          .from('profiles')
          .select('id, username, full_name, avatar_url, bio')
          .eq('id', user.id)
          .maybeSingle();
        profile = prof ?? {
          id: user.id,
          username: null,
          full_name: user.email?.split('@')[0] ?? null,
          avatar_url: null,
          bio: null,
        };
      }
      set({ config: cfg, session, user, profile, loading: false });
    } catch (err: unknown) {
      set({
        config: cfg,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to check Supabase session.',
      });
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
    disconnectByoSupabase();
    set({
      config: getSupabaseConfig(),
      user: null,
      session: null,
      profile: null,
      error: null,
    });
  },

  signUp: async (email, password, fullName) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Connect a Supabase project first.');
    set({ loading: true, error: null });
    try {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: fullName ? { data: { full_name: fullName } } : undefined,
      });
      if (error) throw error;
      const needsEmailConfirm = !data.session;
      set({
        session: data.session,
        user: data.user,
        loading: false,
      });
      if (data.user) {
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
    set({ loading: true, error: null });
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      set({ session: data.session, user: data.user, loading: false });
      await get().refreshConnection();
      get().recordAudit('auth.login', 'account', email);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  signOut: async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    get().recordAudit('auth.logout', 'account');
    set({ user: null, session: null, profile: null });
  },

  resetPassword: async (email) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Connect a Supabase project first.');
    set({ loading: true, error: null });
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
