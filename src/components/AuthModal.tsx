import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const config = useAuthStore((s) => s.config);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const oauthNotice = useAuthStore((s) => s.oauthNotice);
  const clearError = useAuthStore((s) => s.clearError);
  const clearOAuthNotice = useAuthStore((s) => s.clearOAuthNotice);
  const connectProject = useAuthStore((s) => s.connectProject);
  const disconnectProject = useAuthStore((s) => s.disconnectProject);
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithGitHub = useAuthStore((s) => s.signInWithGitHub);
  const signUp = useAuthStore((s) => s.signUp);
  const signOut = useAuthStore((s) => s.signOut);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [showByo, setShowByo] = useState(config.source === 'none');
  const [supaUrl, setSupaUrl] = useState(config.url);
  const [supaKey, setSupaKey] = useState(config.publishableKey);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [oauthPending, setOauthPending] = useState(false);

  const [usernameDraft, setUsernameDraft] = useState(profile?.username || '');
  const [nameDraft, setNameDraft] = useState(profile?.full_name || '');

  useEffect(() => {
    setUsernameDraft(profile?.username || '');
    setNameDraft(profile?.full_name || '');
  }, [profile?.username, profile?.full_name]);

  useEffect(() => {
    if (!loading) {
      setOauthPending(false);
    }
  }, [loading]);

  if (!open) return null;

  const activeSuccess = notice || oauthNotice;
  const authProvider =
    (user?.app_metadata?.provider as string | undefined) ||
    (Array.isArray(user?.app_metadata?.providers) ? String(user.app_metadata.providers[0]) : undefined);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearError();
    clearOAuthNotice();
    try {
      await connectProject(supaUrl, supaKey);
      setShowByo(false);
      setNotice('Connected to Supabase project in memory.');
    } catch {
      // Error is handled in store
    }
  };

  const handleGitHubOAuth = async () => {
    setNotice(null);
    clearError();
    clearOAuthNotice();
    if (config.source === 'none') {
      setShowByo(true);
    }
    setOauthPending(true);
    try {
      await signInWithGitHub();
    } catch {
      setOauthPending(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearError();
    clearOAuthNotice();

    if (mode === 'reset') {
      try {
        await resetPassword(email.trim());
        setNotice('Password reset instructions sent if the account exists.');
      } catch {
        // handled by store
      }
      return;
    }

    if (mode === 'register') {
      if (password.length < 8) {
        setNotice('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setNotice('Passwords do not match.');
        return;
      }
      try {
        const res = await signUp(email.trim(), password, fullName.trim() || undefined);
        setNotice(
          res.needsEmailConfirm
            ? 'Account created. Check your inbox to confirm your email before signing in.'
            : 'Account created and signed in.'
        );
      } catch {
        // handled by store
      }
      return;
    }

    try {
      await signIn(email.trim(), password);
      setNotice('Signed in successfully.');
    } catch {
      // handled by store
    }
  };

  const renderGitHubButton = () => (
    <button
      type="button"
      onClick={() => void handleGitHubOAuth()}
      disabled={loading}
      data-testid="github-oauth-button"
      className="group flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:border-cyan-400/60 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-cyan-500/35 dark:bg-[#101D30]/90 dark:text-[#F1F5F9] dark:hover:border-cyan-400 dark:hover:bg-[#14253D]"
    >
      {oauthPending && loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          <span>Redirecting to GitHub...</span>
        </>
      ) : (
        <>
          <GitHubMark className="h-4 w-4 text-white transition-transform group-hover:scale-105 dark:text-cyan-300" />
          <span>Continue with GitHub</span>
        </>
      )}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Cloud Connection"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-[#1E2D45] dark:bg-[#091426]/95 dark:shadow-[0_24px_64px_-12px_rgba(34,211,238,0.16)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
              CodeLab Cloud Account
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Sessions remain strictly in memory (never written to localStorage). Local IndexedDB projects always work without signing in.
        </p>

        {/* Connection Banner */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#1E2D45] dark:bg-[#050B16]/90">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-cyan-500" />
              <span className="font-medium text-slate-800 dark:text-[#F1F5F9]">
                {config.source === 'none'
                  ? 'No Supabase Project Connected'
                  : `Connected (${config.source === 'env' ? 'Environment' : 'Custom Project'})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowByo((v) => !v)}
              className="text-cyan-600 hover:underline dark:text-cyan-400"
            >
              {showByo ? 'Hide' : config.source === 'none' ? 'Connect' : 'Configure'}
            </button>
          </div>
          {config.url && (
            <div className="mt-1 truncate font-mono text-[11px] text-slate-500 dark:text-[#718096]">
              {config.url}
            </div>
          )}
        </div>

        {showByo && (
          <form
            onSubmit={handleConnect}
            className="mt-3 space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs"
          >
            <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Connect Your Supabase Project
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">Project URL</label>
              <input
                type="url"
                required
                value={supaUrl}
                onChange={(e) => setSupaUrl(e.target.value)}
                placeholder="https://xyzcompany.supabase.co"
                className="w-full rounded-lg border border-cyan-500/35 bg-white px-3 py-2 font-mono text-xs focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">
                Publishable / Anon Key (Never enter secret/service_role key)
              </label>
              <input
                type="password"
                required
                value={supaKey}
                onChange={(e) => setSupaKey(e.target.value)}
                placeholder="sb_publishable_... or eyJ..."
                className="w-full rounded-lg border border-cyan-500/35 bg-white px-3 py-2 font-mono text-xs focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              {config.source === 'byo' && (
                <button
                  type="button"
                  onClick={() => void disconnectProject()}
                  className="text-rose-500 hover:underline"
                >
                  Disconnect
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="ml-auto rounded-lg bg-cyan-600 px-3.5 py-1.5 font-semibold text-white hover:bg-cyan-500"
              >
                Connect Project
              </button>
            </div>
          </form>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeSuccess && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{activeSuccess}</span>
          </div>
        )}

        {user ? (
          <div className="mt-5 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#1E2D45] dark:bg-[#050B16]/70">
              <div className="flex min-w-0 items-center gap-2.5">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name || 'User avatar'}
                    className="h-9 w-9 shrink-0 rounded-full border border-cyan-500/40 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-500">
                    <User className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {profile?.full_name || profile?.username || user.email || 'Authenticated User'}
                    </span>
                    {authProvider === 'github' && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-700 dark:text-cyan-300">
                        <GitHubMark className="h-2.5 w-2.5" />
                        GitHub
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-[#718096]">
                    {profile?.username ? `@${profile.username}` : ''}
                    {profile?.username && user.email ? ' · ' : ''}
                    {user.email || ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setNotice(null);
                try {
                  await updateProfile({
                    username: usernameDraft.trim() || null,
                    full_name: nameDraft.trim() || null,
                  });
                  setNotice('Profile saved.');
                } catch {
                  // handled
                }
              }}
              className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">Profile Details</div>
              <div>
                <label className="mb-1 block text-[11px]">Display Name</label>
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]">Username</label>
                <input
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  placeholder="developer_handle"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-cyan-600 py-2 font-semibold text-white hover:bg-cyan-500"
              >
                Save Profile
              </button>
            </form>
          </div>
        ) : config.source === 'none' ? (
          <div className="mt-4 space-y-3 text-xs">
            {renderGitHubButton()}
            <p className="text-center text-[11px] text-slate-500 dark:text-[#718096]">
              Connect your Supabase project above (or configure{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> +{' '}
              <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>) to authenticate with GitHub or email.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearError();
                  setNotice(null);
                }}
                className={`rounded-md py-1.5 font-medium transition-colors ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300' : 'text-slate-500 hover:text-slate-700 dark:hover:text-[#A8B6C8]'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  clearError();
                  setNotice(null);
                }}
                className={`rounded-md py-1.5 font-medium transition-colors ${mode === 'register' ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300' : 'text-slate-500 hover:text-slate-700 dark:hover:text-[#A8B6C8]'}`}
              >
                Create Account
              </button>
            </div>

            {mode !== 'reset' && (
              <>
                {renderGitHubButton()}

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1E2D45]" />
                  <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400 dark:text-[#718096]">
                    or continue with email
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1E2D45]" />
                </div>
              </>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="mb-1 block font-medium">Full Name (Optional)</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full rounded-lg border border-cyan-500/35 bg-slate-50 px-3 py-2 focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-medium">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@example.com"
                  className="w-full rounded-lg border border-cyan-500/35 bg-slate-50 px-3 py-2 focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-medium">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => setMode('reset')}
                        className="text-[11px] text-cyan-600 hover:underline dark:text-cyan-400"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="min-w-0 flex-1 rounded-lg border border-cyan-500/35 bg-slate-50 px-3 py-2 focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="rounded-lg border border-slate-200 px-2.5 text-slate-600 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="mb-1 block font-medium">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-cyan-500/35 bg-slate-50 px-3 py-2 focus:border-cyan-400 focus:outline-none dark:bg-[#050B16]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-cyan-600 py-2.5 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {loading && !oauthPending
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'reset'
                      ? 'Send Reset Link'
                      : 'Sign In'}
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-center text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
