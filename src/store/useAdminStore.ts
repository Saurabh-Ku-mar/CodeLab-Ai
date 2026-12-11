import { create } from 'zustand';
import type {
  ProjectQueryResult,
  PublishedProject,
  PublishedProjectInput,
} from '../types/templates';

interface AdminStatusResponse {
  configured: boolean;
  needsSetup: boolean;
  supabaseEnabled: boolean;
  storageBackend: 'supabase' | 'local-server';
  authenticated: boolean;
  adminLabel: string | null;
}

interface AdminState {
  token: string | null; // Kept strictly in memory — never written to localStorage/sessionStorage
  authenticated: boolean;
  adminLabel: string | null;
  needsSetup: boolean;
  configured: boolean;
  supabaseEnabled: boolean;
  storageBackend: 'supabase' | 'local-server';
  loading: boolean;
  error: string | null;

  refreshStatus: () => Promise<void>;
  setupFirstRunAdmin: (password: string, label?: string) => Promise<void>;
  loginWithPassword: (password: string) => Promise<void>;
  loginWithSupabaseToken: (supabaseAccessToken: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;

  fetchProjects: (params?: { q?: string; category?: string; status?: 'all' | 'draft' | 'published' }) => Promise<ProjectQueryResult>;
  fetchProjectBySlug: (slug: string) => Promise<PublishedProject>;
  createProject: (input: PublishedProjectInput) => Promise<PublishedProject>;
  updateProject: (id: string, input: PublishedProjectInput) => Promise<PublishedProject>;
  duplicateProject: (id: string) => Promise<PublishedProject>;
  deleteProject: (id: string) => Promise<void>;
  uploadScreenshot: (dataUrl: string) => Promise<{ url: string; bytes: number }>;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const useAdminStore = create<AdminState>((set, get) => ({
  token: null,
  authenticated: false,
  adminLabel: null,
  needsSetup: false,
  configured: false,
  supabaseEnabled: false,
  storageBackend: 'local-server',
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  refreshStatus: async () => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: authHeaders(get().token),
      });
      if (!res.ok) return;
      const data = (await res.json()) as AdminStatusResponse;
      set({
        configured: data.configured,
        needsSetup: data.needsSetup,
        supabaseEnabled: data.supabaseEnabled,
        storageBackend: data.storageBackend,
        authenticated: data.authenticated,
        adminLabel: data.adminLabel,
      });
    } catch {
      // Ignore transient status check errors
    }
  },

  setupFirstRunAdmin: async (password, label) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, label }),
      });
      const data = (await res.json()) as { token?: string; adminLabel?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Admin setup failed.');
      }
      set({
        token: data.token,
        authenticated: true,
        adminLabel: data.adminLabel || 'CodeLab Admin',
        needsSetup: false,
        configured: true,
        loading: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Admin setup failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  loginWithPassword: async (password) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; adminLabel?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Invalid administrator credentials.');
      }
      set({
        token: data.token,
        authenticated: true,
        adminLabel: data.adminLabel || 'Admin',
        loading: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  loginWithSupabaseToken: async (supabaseAccessToken) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supabaseAccessToken }),
      });
      const data = (await res.json()) as { token?: string; adminLabel?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Account is not authorized as administrator.');
      }
      set({
        token: data.token,
        authenticated: true,
        adminLabel: data.adminLabel || 'Admin',
        loading: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authorization failed.';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  logout: async () => {
    const token = get().token;
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: authHeaders(token),
      }).catch(() => undefined);
    }
    set({
      token: null,
      authenticated: false,
      adminLabel: null,
      error: null,
    });
  },

  fetchProjects: async (params = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    const res = await fetch(`/api/admin/projects?${qs.toString()}`, {
      headers: authHeaders(get().token),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to load admin projects.');
    return data as ProjectQueryResult;
  },

  fetchProjectBySlug: async (slug) => {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(slug)}`, {
      headers: authHeaders(get().token),
    });
    const data = (await res.json()) as { project?: PublishedProject; error?: string };
    if (!res.ok || !data.project) throw new Error(data.error || 'Project not found.');
    return data.project;
  },

  createProject: async (input) => {
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(get().token),
      },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { project?: PublishedProject; error?: string };
    if (!res.ok || !data.project) throw new Error(data.error || 'Failed to create project.');
    return data.project;
  },

  updateProject: async (id, input) => {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(get().token),
      },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { project?: PublishedProject; error?: string };
    if (!res.ok || !data.project) throw new Error(data.error || 'Failed to update project.');
    return data.project;
  },

  duplicateProject: async (id) => {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      headers: authHeaders(get().token),
    });
    const data = (await res.json()) as { project?: PublishedProject; error?: string };
    if (!res.ok || !data.project) throw new Error(data.error || 'Failed to duplicate project.');
    return data.project;
  },

  deleteProject: async (id) => {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(get().token),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to delete project.');
  },

  uploadScreenshot: async (dataUrl) => {
    const res = await fetch('/api/admin/upload-screenshot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(get().token),
      },
      body: JSON.stringify({ dataUrl }),
    });
    const data = (await res.json()) as { url?: string; bytes?: number; error?: string };
    if (!res.ok || !data.url) throw new Error(data.error || 'Screenshot upload failed.');
    return { url: data.url, bytes: data.bytes ?? 0 };
  },
}));
