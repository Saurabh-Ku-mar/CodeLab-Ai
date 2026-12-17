// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import type { Session, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  connectByoSupabase,
  disconnectByoSupabase,
  getSupabaseClient,
  restoreByoConfigFromOAuthRedirect,
  stashByoConfigForOAuthRedirect,
} from '../lib/supabase/client';
import {
  buildUserFallbackProfile,
  parseOAuthCallbackParams,
  sanitizeAvatarUrl,
  useAuthStore,
} from '../store/useAuthStore';

const TEST_SUPABASE_URL = 'https://codelab-oauth-test.supabase.co';
const TEST_PUBLISHABLE_KEY = 'sb_publishable_demo_public_key_123456';

function createMockGitHubUser(): User {
  return {
    id: 'usr_github_123',
    app_metadata: { provider: 'github', providers: ['github'] },
    user_metadata: {
      user_name: 'octocat-dev',
      full_name: 'Octo Dev',
      avatar_url: 'https://avatars.githubusercontent.com/u/583231?v=4',
    },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    email: 'octo@example.com',
  } as User;
}

describe('GitHub OAuth Architecture & Client Invariants', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
    await useAuthStore.getState().disconnectProject();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    disconnectByoSupabase();
  });

  it('uses a single Supabase client factory and exposes zero client secrets in frontend auth code', () => {
    const authFiles = [
      'src/lib/supabase/client.ts',
      'src/store/useAuthStore.ts',
      'src/components/AuthModal.tsx',
      'src/App.tsx',
    ];
    for (const rel of authFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
      expect(content).not.toContain('GITHUB_CLIENT_SECRET');
      expect(content).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
      if (rel !== 'src/lib/supabase/client.ts') {
        expect(content).not.toContain('createClient(');
      }
    }

    const modalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    expect(modalSrc).toContain('Continue with GitHub');
    expect(modalSrc).toContain('Redirecting to GitHub...');
  });

  it('parses PKCE codes, implicit hash tokens, and OAuth errors accurately and sanitizes avatar URLs', () => {
    expect(parseOAuthCallbackParams('?code=abc123&state=xyz', '')).toEqual({
      code: 'abc123',
      accessToken: null,
      refreshToken: null,
      errorMessage: null,
      hasCallbackParams: true,
    });

    expect(
      parseOAuthCallbackParams('', '#access_token=tok_1&refresh_token=ref_1&token_type=bearer')
    ).toEqual({
      code: null,
      accessToken: 'tok_1',
      refreshToken: 'ref_1',
      errorMessage: null,
      hasCallbackParams: true,
    });

    expect(
      parseOAuthCallbackParams('?error=access_denied&error_description=User+denied+access', '')
    ).toEqual({
      code: null,
      accessToken: null,
      refreshToken: null,
      errorMessage: 'User denied access',
      hasCallbackParams: true,
    });

    expect(sanitizeAvatarUrl('https://avatars.githubusercontent.com/u/1?v=4')).toBe(
      'https://avatars.githubusercontent.com/u/1?v=4'
    );
    expect(sanitizeAvatarUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeAvatarUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('errors cleanly when signInWithGitHub is called without a connected Supabase project', async () => {
    await expect(useAuthStore.getState().signInWithGitHub()).rejects.toThrow(/Connect a Supabase project/i);
    expect(useAuthStore.getState().error).toMatch(/Connect a Supabase project/i);
    expect(useAuthStore.getState().loading).toBe(false);
  });

  it('invokes supabase.auth.signInWithOAuth with github provider & window.location.origin and surfaces OAuth errors', async () => {
    const client = connectByoSupabase(TEST_SUPABASE_URL, TEST_PUBLISHABLE_KEY);
    expect(getSupabaseClient()).toBe(client);

    const signInSpy = vi.spyOn(client.auth, 'signInWithOAuth').mockResolvedValue({
      data: { provider: 'github', url: `${TEST_SUPABASE_URL}/auth/v1/authorize?provider=github` },
      error: null,
    });

    await useAuthStore.getState().signInWithGitHub();

    expect(signInSpy).toHaveBeenCalledTimes(1);
    expect(signInSpy).toHaveBeenCalledWith({
      provider: 'github',
      options: {
        redirectTo: window.location.origin,
      },
    });
    expect(useAuthStore.getState().oauthNotice).toBe('Redirecting to GitHub for authentication...');

    // Verify OAuth provider errors are surfaced cleanly
    signInSpy.mockResolvedValueOnce({
      data: { provider: 'github', url: null },
      error: { message: 'Unsupported provider: provider is not enabled', name: 'AuthApiError', status: 400 } as never,
    });

    await expect(useAuthStore.getState().signInWithGitHub()).rejects.toThrow(/Unsupported provider/i);
    expect(useAuthStore.getState().loading).toBe(false);
    expect(useAuthStore.getState().error).toMatch(/Unsupported provider/i);
  });

  it('completes PKCE redirect callback once, restores BYO config, populates GitHub profile, scrubs URL, and avoids localStorage tokens', async () => {
    const client = connectByoSupabase(TEST_SUPABASE_URL, TEST_PUBLISHABLE_KEY);
    stashByoConfigForOAuthRedirect();

    // Simulate page reload dropping in-memory activeClient before refreshConnection runs
    disconnectByoSupabase();
    // Re-stash after disconnect cleared it (simulating redirect return before disconnect was called)
    window.sessionStorage.setItem(
      'codelab_byo_oauth_pending',
      JSON.stringify({ url: TEST_SUPABASE_URL, publishableKey: TEST_PUBLISHABLE_KEY })
    );
    expect(restoreByoConfigFromOAuthRedirect()).toBe(true);

    const restoredClient = getSupabaseClient();
    expect(restoredClient).not.toBeNull();
    expect(restoredClient).not.toBe(client); // fresh instance after reload, singleton within session

    const mockUser = createMockGitHubUser();
    const mockSession = {
      access_token: 'access_tok_in_memory_only',
      refresh_token: 'refresh_tok_in_memory_only',
      expires_in: 3600,
      token_type: 'bearer',
      user: mockUser,
    } as Session;

    const exchangeSpy = vi
      .spyOn(restoredClient!.auth, 'exchangeCodeForSession')
      .mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });

    // Mock profile lookup fallback (no profiles row yet)
    vi.spyOn(restoredClient!, 'from').mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      insert: () => Promise.resolve({ data: null, error: null }),
    } as never);

    window.history.replaceState(null, '', '/?code=pkce_auth_code_999&state=abc');

    // Concurrent calls (like React StrictMode double-effect) must exchange the single-use code once
    await Promise.all([
      useAuthStore.getState().refreshConnection(),
      useAuthStore.getState().refreshConnection(),
    ]);

    expect(exchangeSpy).toHaveBeenCalledTimes(1);
    expect(exchangeSpy).toHaveBeenCalledWith('pkce_auth_code_999');
    expect(window.location.search).toBe('');

    const state = useAuthStore.getState();
    expect(state.user?.id).toBe('usr_github_123');
    expect(state.session?.access_token).toBe('access_tok_in_memory_only');
    expect(state.profile).toEqual(buildUserFallbackProfile(mockUser));
    expect(state.profile?.username).toBe('octocat-dev');
    expect(state.oauthNotice).toBe('Signed in with GitHub successfully.');
    expect(state.error).toBeNull();

    // Ensure session tokens are never leaked into localStorage or sessionStorage
    expect(window.localStorage.length).toBe(0);
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i) || '';
      const v = window.sessionStorage.getItem(k) || '';
      expect(v).not.toContain('access_tok_in_memory_only');
      expect(v).not.toContain('refresh_tok_in_memory_only');
    }

    vi.spyOn(restoredClient!.auth, 'signOut').mockResolvedValue({ error: null });
    await useAuthStore.getState().signOut();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('captures OAuth error parameters from callback URL and cleans browser history', async () => {
    connectByoSupabase(TEST_SUPABASE_URL, TEST_PUBLISHABLE_KEY);
    window.history.replaceState(
      null,
      '',
      '/?error=access_denied&error_description=The+user+denied+the+request'
    );

    await useAuthStore.getState().refreshConnection();

    expect(window.location.search).toBe('');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().error).toBe('GitHub sign-in failed: The user denied the request');
  });
});
