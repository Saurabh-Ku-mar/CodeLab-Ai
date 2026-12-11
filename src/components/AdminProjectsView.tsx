import React, { useEffect, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, basicSetup } from 'codemirror';
import { css as cssLang } from '@codemirror/lang-css';
import { html as htmlLang } from '@codemirror/lang-html';
import { javascript as jsLang } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  Lock,
  LogOut,
  Play,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { useAdminStore } from '../store/useAdminStore';
import { useAuthStore } from '../store/useAuthStore';
import { useIdeStore } from '../store/useIdeStore';
import {
  isValidSlug,
  slugifyProjectTitle,
  TEMPLATE_CATEGORIES,
  type ProjectQueryResult,
  type PublishedProject,
  type PublishedProjectInput,
  type PublishedProjectSummary,
} from '../types/templates';
import { SandboxedProjectPreview } from './SandboxedProjectPreview';

interface AdminProjectsViewProps {
  onViewPublicProject: (slug: string) => void;
}

const EMPTY_FORM: PublishedProjectInput = {
  title: '',
  slug: '',
  description: '',
  fullDescription: '',
  category: TEMPLATE_CATEGORIES[0],
  technologies: ['HTML', 'CSS', 'JavaScript'],
  tags: [],
  thumbnailUrl: '',
  htmlCode: '',
  cssCode: '',
  jsCode: '',
  demoUrl: '',
  status: 'draft',
  featured: false,
  authorName: 'Saurabh Kumar',
};

const CodeMirrorSourcePane: React.FC<{
  language: 'html' | 'css' | 'js';
  value: string;
  onChange: (next: string) => void;
}> = ({ language, value, onChange }) => {
  const theme = useIdeStore((s) => s.settings.theme);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const langExt =
      language === 'html' ? htmlLang() : language === 'css' ? cssLang() : jsLang({ jsx: true });
    const extensions = [
      basicSetup,
      langExt,
      EditorView.updateListener.of((u) => {
        if (u.docChanged) {
          onChangeRef.current(u.state.doc.toString());
        }
      }),
      EditorView.theme({
        '&': {
          height: '340px',
          fontSize: '13px',
          backgroundColor: theme === 'dark' ? '#050B16' : '#FFFFFF',
        },
        '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono)' },
      }),
    ];
    if (theme === 'dark') extensions.push(oneDark);

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: host,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Re-initialize only on language/theme switch; external updates synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, theme]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur !== value) {
      view.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="overflow-hidden rounded-lg border border-slate-200 dark:border-[#1E2D45]"
    />
  );
};

export const AdminProjectsView: React.FC<AdminProjectsViewProps> = ({ onViewPublicProject }) => {
  const authenticated = useAdminStore((s) => s.authenticated);
  const adminLabel = useAdminStore((s) => s.adminLabel);
  const needsSetup = useAdminStore((s) => s.needsSetup);
  const storageBackend = useAdminStore((s) => s.storageBackend);
  const authLoading = useAdminStore((s) => s.loading);
  const authError = useAdminStore((s) => s.error);
  const refreshStatus = useAdminStore((s) => s.refreshStatus);
  const setupFirstRunAdmin = useAdminStore((s) => s.setupFirstRunAdmin);
  const loginWithPassword = useAdminStore((s) => s.loginWithPassword);
  const loginWithSupabaseToken = useAdminStore((s) => s.loginWithSupabaseToken);
  const logout = useAdminStore((s) => s.logout);
  const fetchProjects = useAdminStore((s) => s.fetchProjects);
  const fetchProjectBySlug = useAdminStore((s) => s.fetchProjectBySlug);
  const createProject = useAdminStore((s) => s.createProject);
  const updateProject = useAdminStore((s) => s.updateProject);
  const duplicateProject = useAdminStore((s) => s.duplicateProject);
  const deleteProject = useAdminStore((s) => s.deleteProject);
  const uploadScreenshot = useAdminStore((s) => s.uploadScreenshot);

  const supabaseSession = useAuthStore((s) => s.session);
  const supabaseUser = useAuthStore((s) => s.user);

  // Auth form state
  const [passInput, setPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [labelInput, setLabelInput] = useState('Saurabh Kumar');
  const [showPass, setShowPass] = useState(false);

  // Dashboard list state
  const [listData, setListData] = useState<ProjectQueryResult | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published'>('all');
  const [catFilter, setCatFilter] = useState('All');

  // Create / Edit studio state
  const [mode, setMode] = useState<'table' | 'editor'>('table');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugLocked, setSlugLocked] = useState(false);
  const [form, setForm] = useState<PublishedProjectInput>(EMPTY_FORM);
  const [techDraft, setTechDraft] = useState('HTML, CSS, JavaScript');
  const [tagsDraft, setTagsDraft] = useState('');
  const [codeTab, setCodeTab] = useState<'html' | 'css' | 'js'>('html');
  const [showLivePreview, setShowLivePreview] = useState(true);

  const [saving, setSaving] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const reloadProjects = async () => {
    if (!authenticated) return;
    setListLoading(true);
    try {
      const res = await fetchProjects({
        q: searchQ.trim() || undefined,
        category: catFilter,
        status: statusFilter,
      });
      setListData(res);
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load admin projects.',
      });
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    if (authenticated && mode === 'table') {
      void reloadProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, mode, searchQ, statusFilter, catFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setSlugLocked(false);
    setForm(EMPTY_FORM);
    setTechDraft(EMPTY_FORM.technologies.join(', '));
    setTagsDraft('');
    setCodeTab('html');
    setConfirmPublishOpen(false);
    setBanner(null);
    setMode('editor');
  };

  const openEditForm = async (summary: PublishedProjectSummary) => {
    setBanner(null);
    try {
      const full: PublishedProject = await fetchProjectBySlug(summary.slug);
      setEditingId(full.id);
      setSlugLocked(true);
      setForm({
        title: full.title,
        slug: full.slug,
        description: full.description,
        fullDescription: full.fullDescription,
        category: full.category,
        technologies: full.technologies,
        tags: full.tags,
        thumbnailUrl: full.thumbnailUrl,
        htmlCode: full.htmlCode,
        cssCode: full.cssCode,
        jsCode: full.jsCode,
        demoUrl: full.demoUrl,
        status: full.status,
        featured: full.featured,
        authorName: full.authorName,
      });
      setTechDraft(full.technologies.join(', '));
      setTagsDraft(full.tags.join(', '));
      setCodeTab('html');
      setConfirmPublishOpen(false);
      setMode('editor');
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to open project for editing.',
      });
    }
  };

  const handleSaveProject = async (targetStatus?: 'draft' | 'published') => {
    setBanner(null);
    const cleanTitle = form.title.trim();
    const cleanSlug = (form.slug || slugifyProjectTitle(cleanTitle)).trim().toLowerCase();
    if (cleanTitle.length < 2) {
      setBanner({ type: 'error', text: 'Project title must be at least 2 characters.' });
      return;
    }
    if (!isValidSlug(cleanSlug)) {
      setBanner({
        type: 'error',
        text: 'Slug must use lowercase letters, numbers, and hyphens only (e.g. glass-pricing-cards).',
      });
      return;
    }
    if (form.description.trim().length < 4) {
      setBanner({ type: 'error', text: 'Short description must be at least 4 characters.' });
      return;
    }

    const payload: PublishedProjectInput = {
      ...form,
      title: cleanTitle,
      slug: cleanSlug,
      description: form.description.trim(),
      technologies: techDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: tagsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status: targetStatus ?? form.status,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateProject(editingId, payload);
        setBanner({
          type: 'success',
          text:
            payload.status === 'published'
              ? `Updated and published "${payload.title}" to /templates/${payload.slug}.`
              : `Saved draft "${payload.title}".`,
        });
      } else {
        await createProject(payload);
        setBanner({
          type: 'success',
          text:
            payload.status === 'published'
              ? `Published "${payload.title}" to /templates/${payload.slug}.`
              : `Created draft "${payload.title}".`,
        });
      }
      setConfirmPublishOpen(false);
      setMode('table');
      await reloadProjects();
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save project.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleScreenshotFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBanner({ type: 'error', text: 'Only PNG, JPEG, and WEBP screenshots are allowed.' });
      e.target.value = '';
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Screenshot exceeds the 3 MB size limit.' });
      e.target.value = '';
      return;
    }

    setUploadProgress(25);
    setBanner(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setUploadProgress(65);
        const res = await uploadScreenshot(String(reader.result || ''));
        setForm((prev) => ({ ...prev, thumbnailUrl: res.url }));
        setUploadProgress(100);
        setBanner({ type: 'success', text: 'Screenshot uploaded and verified.' });
      } catch (err: unknown) {
        setBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'Screenshot upload failed.',
        });
      } finally {
        setTimeout(() => setUploadProgress(null), 600);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTogglePublish = async (summary: PublishedProjectSummary) => {
    try {
      const full = await fetchProjectBySlug(summary.slug);
      const nextStatus = full.status === 'published' ? 'draft' : 'published';
      await updateProject(full.id, {
        title: full.title,
        slug: full.slug,
        description: full.description,
        fullDescription: full.fullDescription,
        category: full.category,
        technologies: full.technologies,
        tags: full.tags,
        thumbnailUrl: full.thumbnailUrl,
        htmlCode: full.htmlCode,
        cssCode: full.cssCode,
        jsCode: full.jsCode,
        demoUrl: full.demoUrl,
        status: nextStatus,
        featured: full.featured,
        authorName: full.authorName,
      });
      setBanner({
        type: 'success',
        text: nextStatus === 'published' ? `Published "${full.title}".` : `Unpublished "${full.title}" to draft.`,
      });
      await reloadProjects();
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to change publish status.',
      });
    }
  };

  // --- Unauthorized Gate ---
  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-slate-200 bg-white/95 p-6 shadow-xl backdrop-blur-md dark:border-[#1E2D45] dark:bg-[#091426]/95">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-500">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">
                {needsSetup ? 'Claim Administrator Access' : 'Administrator Sign-In'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
                Protected workspace · Excluded from public indexing
              </p>
            </div>
          </div>

          {authError && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {needsSetup ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (passInput.length < 8 || passInput !== confirmPassInput) return;
                await setupFirstRunAdmin(passInput, labelInput).catch(() => undefined);
              }}
              className="mt-5 space-y-3 text-xs"
            >
              <p className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 leading-relaxed text-cyan-900 dark:text-cyan-200">
                No server <code>ADMIN_PASSCODE</code> is configured yet. Claim your initial administrator password below (hashed with scrypt on the server; locks automatically after setup).
              </p>

              <div>
                <label className="mb-1 block font-medium">Author / Admin Name</label>
                <input
                  value={labelInput}
                  onChange={(e) => setLabelInput(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium">Administrator Password (min 8 chars)</label>
                <div className="flex gap-1.5">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-cyan-500/40 bg-slate-50 px-3 py-2 focus:outline-none dark:bg-[#050B16]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="rounded-lg border border-slate-200 px-2.5 dark:border-[#1E2D45]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium">Confirm Password</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  className="w-full rounded-lg border border-cyan-500/40 bg-slate-50 px-3 py-2 focus:outline-none dark:bg-[#050B16]"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading || passInput.length < 8 || passInput !== confirmPassInput}
                className="min-h-[40px] w-full rounded-lg bg-cyan-600 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {authLoading ? 'Securing Admin...' : 'Claim & Enter Admin Dashboard'}
              </button>
            </form>
          ) : (
            <div className="mt-5 space-y-4 text-xs">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await loginWithPassword(passInput).catch(() => undefined);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-medium">Administrator Password</label>
                  <div className="flex gap-1.5">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={passInput}
                      onChange={(e) => setPassInput(e.target.value)}
                      placeholder="Enter administrator passcode"
                      className="min-w-0 flex-1 rounded-lg border border-cyan-500/40 bg-slate-50 px-3 py-2 focus:outline-none dark:bg-[#050B16]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="rounded-lg border border-slate-200 px-2.5 dark:border-[#1E2D45]"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="min-h-[40px] w-full rounded-lg bg-cyan-600 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {authLoading ? 'Verifying...' : 'Sign In to Admin Dashboard'}
                </button>
              </form>

              {supabaseSession?.access_token && supabaseUser && (
                <div className="border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
                  <p className="mb-2 text-[11px] text-slate-500 dark:text-[#A8B6C8]">
                    Signed into Supabase as <strong>{supabaseUser.email}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() =>
                      void loginWithSupabaseToken(supabaseSession.access_token).catch(() => undefined)
                    }
                    className="min-h-[38px] w-full rounded-lg border border-cyan-500/40 bg-cyan-500/10 font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
                  >
                    Verify Supabase Admin Role
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Dashboard ---
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      {/* Top Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-600 dark:text-cyan-400">
            <ShieldCheck className="h-4 w-4" />
            <span className="font-semibold">Admin Project Publisher</span>
            <span aria-hidden="true">·</span>
            <span>{adminLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Database className="h-3 w-3" />
              {storageBackend === 'supabase' ? 'Supabase DB + Storage' : 'Server Persistent Store'}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            {mode === 'table'
              ? 'Manage Published Templates'
              : editingId
                ? `Edit Project: ${form.title || 'Untitled'}`
                : 'Create New Template Project'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'table' ? (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <Plus className="h-4 w-4" />
              <span>Create Project</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode('table')}
              className="min-h-[40px] rounded-lg border border-slate-200 px-3.5 text-xs font-medium dark:border-[#1E2D45]"
            >
              Back to Table
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Lock Admin</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
            banner.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {mode === 'table' ? (
        <div className="space-y-4">
          {/* Table Search & Filter Bar */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-12 dark:border-[#1E2D45] dark:bg-[#091426]">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 sm:col-span-6 dark:border-[#1E2D45] dark:bg-[#050B16]">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Filter by title, slug, or tech..."
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'published')}
              aria-label="Filter status"
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs sm:col-span-3 dark:border-[#1E2D45] dark:bg-[#050B16]"
            >
              <option value="all">Status: All</option>
              <option value="published">Published Only</option>
              <option value="draft">Drafts Only</option>
            </select>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter category"
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs sm:col-span-3 dark:border-[#1E2D45] dark:bg-[#050B16]"
            >
              <option value="All">Category: All</option>
              {TEMPLATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Management Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
            {listLoading ? (
              <div className="space-y-2 p-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded bg-slate-100 dark:bg-[#101D30]" />
                ))}
              </div>
            ) : !listData || listData.items.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs text-slate-500 dark:text-[#A8B6C8]">
                No projects yet. Click <strong>Create Project</strong> to publish your first template directly from the dashboard.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                    <th className="px-4 py-3 font-medium">Project</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Views / Copies</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                  {listData.items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-[#101D30]/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          <span>{row.title}</span>
                          {row.featured && (
                            <span title="Featured" aria-label="Featured" className="inline-flex">
                              <Star className="h-3.5 w-3.5 text-amber-500" />
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-[#718096]">
                          /templates/{row.slug}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-[#A8B6C8]">{row.category}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            row.status === 'published'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {row.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#A8B6C8]">
                        {row.viewsCount} / {row.copiesCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {row.status === 'published' && (
                            <button
                              type="button"
                              onClick={() => onViewPublicProject(row.slug)}
                              title="Open public project page"
                              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleTogglePublish(row)}
                            title={row.status === 'published' ? 'Unpublish to Draft' : 'Publish'}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium hover:border-cyan-500 dark:border-[#1E2D45]"
                          >
                            {row.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void openEditForm(row)}
                            title="Edit project"
                            className="rounded p-1.5 text-cyan-600 hover:bg-cyan-500/10 dark:text-cyan-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await duplicateProject(row.id);
                              setBanner({ type: 'success', text: `Duplicated "${row.title}" as a new draft.` });
                              await reloadProjects();
                            }}
                            title="Duplicate project"
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteId === row.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteProject(row.id);
                                  setConfirmDeleteId(null);
                                  setBanner({ type: 'success', text: `Deleted "${row.title}".` });
                                  await reloadProjects();
                                }}
                                className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded px-1.5 py-1 text-[11px] text-slate-500"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              title="Delete project"
                              className="rounded p-1.5 text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        /* Create / Edit Project Studio Form */
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Metadata Column */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs lg:col-span-5 dark:border-[#1E2D45] dark:bg-[#091426]">
              <div>
                <label className="mb-1 block font-semibold">Project Title</label>
                <input
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: slugLocked ? prev.slug : slugifyProjectTitle(nextTitle),
                    }));
                  }}
                  placeholder="Interactive Glass Pricing Grid"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">URL Slug</label>
                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]">
                  <span className="text-slate-400">/templates/</span>
                  <input
                    value={form.slug}
                    onChange={(e) => {
                      setSlugLocked(true);
                      setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }));
                    }}
                    placeholder="interactive-glass-pricing-grid"
                    className="min-w-0 flex-1 bg-transparent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Short Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Concise summary shown on project cards and SEO descriptions."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Full Description (Optional)</label>
                <textarea
                  rows={3}
                  value={form.fullDescription}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullDescription: e.target.value }))}
                  placeholder="Detailed walkthrough, features, and customization notes."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  >
                    {TEMPLATE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Author Name</label>
                  <input
                    value={form.authorName || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, authorName: e.target.value }))}
                    placeholder="Saurabh Kumar"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Technologies (comma-separated)</label>
                <input
                  value={techDraft}
                  onChange={(e) => setTechDraft(e.target.value)}
                  placeholder="HTML, CSS, JavaScript, Tailwind"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Tags (comma-separated)</label>
                <input
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  placeholder="responsive, dark-mode, pricing"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Optional External Demo URL</label>
                <input
                  type="url"
                  value={form.demoUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, demoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              {/* Screenshot Upload */}
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
                <label className="block font-semibold">Screenshot / Thumbnail (PNG/JPEG/WEBP &le; 3 MB)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleScreenshotFile}
                  className="hidden"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Upload Image</span>
                  </button>
                  <input
                    value={form.thumbnailUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, thumbnailUrl: e.target.value }))}
                    placeholder="Or paste https:// image URL"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>
                {uploadProgress !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#101D30]">
                    <div
                      className="h-full bg-cyan-500 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}
                {form.thumbnailUrl && (
                  <div className="aspect-[16/9] overflow-hidden rounded-lg border border-slate-200 dark:border-[#1E2D45]">
                    <img
                      src={form.thumbnailUrl}
                      alt="Uploaded thumbnail preview"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Publish Controls */}
              <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm((prev) => ({ ...prev, featured: e.target.checked }))}
                    />
                    <span>Featured Project</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setConfirmPublishOpen(false);
                        void handleSaveProject('draft');
                      }}
                      className="min-h-[38px] rounded-lg border border-slate-200 px-3.5 font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-[#1E2D45] dark:hover:bg-[#101D30]"
                    >
                      Save Draft
                    </button>
                    {editingId && form.status === 'published' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setConfirmPublishOpen(false);
                          void handleSaveProject('published');
                        }}
                        className="min-h-[38px] rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 font-semibold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-50 dark:text-cyan-300"
                      >
                        Save Changes
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmPublishOpen(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-4 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{saving ? 'Saving...' : 'Publish Live'}</span>
                    </button>
                  </div>
                </div>

                {confirmPublishOpen && (
                  <div
                    role="region"
                    aria-label="Confirm live publication"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3"
                  >
                    <div className="text-xs text-slate-800 dark:text-[#F1F5F9]">
                      Confirm publishing <strong>{form.title.trim() || 'this project'}</strong> to the public{' '}
                      <span className="font-mono">/templates</span> library?
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmPublishOpen(false)}
                        className="min-h-[32px] rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-white dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#091426]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveProject('published')}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                      >
                        <Send className="h-3 w-3" />
                        <span>{saving ? 'Publishing...' : 'Confirm & Publish'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Source Editors & Preview Column */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
                    {(['html', 'css', 'js'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCodeTab(tab)}
                        className={`rounded-md px-3 py-1 text-xs font-medium uppercase ${
                          codeTab === tab
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                            : 'text-slate-600 dark:text-[#A8B6C8]'
                        }`}
                      >
                        {tab === 'js' ? 'JavaScript' : tab.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLivePreview(true);
                        window.setTimeout(() => {
                          previewPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }, 40);
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Live Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLivePreview((p) => !p)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium dark:border-[#1E2D45]"
                    >
                      <Globe className="h-3.5 w-3.5 text-cyan-500" />
                      <span>{showLivePreview ? 'Hide Preview' : 'Show Preview'}</span>
                    </button>
                  </div>
                </div>

                {codeTab === 'html' && (
                  <CodeMirrorSourcePane
                    language="html"
                    value={form.htmlCode}
                    onChange={(v) => setForm((prev) => ({ ...prev, htmlCode: v }))}
                  />
                )}
                {codeTab === 'css' && (
                  <CodeMirrorSourcePane
                    language="css"
                    value={form.cssCode}
                    onChange={(v) => setForm((prev) => ({ ...prev, cssCode: v }))}
                  />
                )}
                {codeTab === 'js' && (
                  <CodeMirrorSourcePane
                    language="js"
                    value={form.jsCode}
                    onChange={(v) => setForm((prev) => ({ ...prev, jsCode: v }))}
                  />
                )}
              </div>

              {showLivePreview && (
                <div ref={previewPanelRef} className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">
                    Testing unsaved HTML, CSS, and JavaScript changes across Mobile (375px), Tablet (768px), Desktop (1440px), and Full Width before publishing.
                  </div>
                  <SandboxedProjectPreview
                    title={form.title || 'Admin Pre-Publish Preview'}
                    htmlCode={form.htmlCode}
                    cssCode={form.cssCode}
                    jsCode={form.jsCode}
                    demoUrl={form.demoUrl}
                    minHeightClass="h-[400px]"
                    defaultDevice="responsive"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
