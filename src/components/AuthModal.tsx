import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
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

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const config = useAuthStore((s) => s.config);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const connectProject = useAuthStore((s) => s.connectProject);
  const disconnectProject = useAuthStore((s) => s.disconnectProject);
  const signIn = useAuthStore((s) => s.signIn);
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

  const [usernameDraft, setUsernameDraft] = useState(profile?.username || '');
  const [nameDraft, setNameDraft] = useState(profile?.full_name || '');

  if (!open) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearError();
    try {
      await connectProject(supaUrl, supaKey);
      setShowByo(false);
      setNotice('Connected to Supabase project in memory.');
    } catch {
      // Error is handled in store
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearError();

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Cloud Connection"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]">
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
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Sessions remain strictly in memory (never written to localStorage). Local IndexedDB projects always work without signing in.
        </p>

        {/* Connection Banner */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#1E2D45] dark:bg-[#050B16]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-cyan-500" />
              <span className="font-medium">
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
          <form onSubmit={handleConnect} className="mt-3 space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs">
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
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {user ? (
          <div className="mt-5 space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-[#1E2D45]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-500">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {profile?.full_name || user.email}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#718096]">{user.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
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
        ) : (
          config.source !== 'none' && (
            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`rounded-md py-1.5 font-medium ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300' : 'text-slate-500'}`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className={`rounded-md py-1.5 font-medium ${mode === 'register' ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300' : 'text-slate-500'}`}
                >
                  Create Account
                </button>
              </div>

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
                {loading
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
          )
        )}
      </div>
    </div>
  );
};
