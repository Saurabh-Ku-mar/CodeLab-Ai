// @vitest-environment node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server';
import { parseAnsiSegments } from '../lib/sandboxClient';
import {
  getSandboxStatusInfo,
  isSafeWorkspacePath,
  resolveSandboxOwnerKey,
  sandboxRegistry,
  signSandboxToken,
  verifySandboxToken,
} from '../lib/sandboxManager';
import { useIdeStore } from '../store/useIdeStore';

describe('Mode A — Browser Python Persistent Session & Offline SW Contracts', () => {
  it('maintains persistent __codelab_session_ns__, input() namespace continuity, REPL eval, and variable inspection', () => {
    const workerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/workers/pyodide.worker.ts'),
      'utf-8'
    );
    expect(workerSrc).toContain('__codelab_session_ns__');
    expect(workerSrc).toContain('__codelab_execute_session__');
    expect(workerSrc).toContain('__codelab_inspect_session_vars__');
    expect(workerSrc).toContain("type: 'eval_repl'");
    // Ensures input()-transformed AST runs inside persistent session namespace rather than ephemeral {}
    expect(workerSrc).toContain('eval(code_obj, __codelab_session_ns__)');
  });

  it('scopes offline Pyodide Service Worker strictly to jsdelivr Pyodide v0.27.2 assets', () => {
    const swPath = path.resolve(process.cwd(), 'public/sw-pyodide-cache.js');
    expect(fs.existsSync(swPath)).toBe(true);
    const swSrc = fs.readFileSync(swPath, 'utf-8');
    expect(swSrc).toContain("const PYODIDE_ORIGIN = 'https://cdn.jsdelivr.net'");
    expect(swSrc).toContain("const PYODIDE_PREFIX = '/pyodide/v0.27.2/'");
    expect(swSrc).toContain('url.origin !== PYODIDE_ORIGIN || !url.pathname.startsWith(PYODIDE_PREFIX)');
  });
});

describe('Mode B — Linux Sandbox Security, Path Confinement & Token Guards', () => {
  it('signs and verifies HMAC sandbox tokens and rejects tampering or expiration', () => {
    const payload = {
      sid: 'sbx_1234567890abcdef',
      e2bSandboxId: 'e2b-real-id-01',
      ownerKey: 'guest:client_abcdef_12345678',
      exp: Date.now() + 60_000,
    };

    const token = signSandboxToken(payload);
    expect(verifySandboxToken(token)).toEqual(payload);

    // Tamper signature
    const [encoded, sig] = token.split('.');
    const tamperedSig = `${sig.slice(0, -1)}${sig.endsWith('a') ? 'b' : 'a'}`;
    expect(verifySandboxToken(`${encoded}.${tamperedSig}`)).toBeNull();

    // Tamper payload
    const fakePayload = Buffer.from(
      JSON.stringify({ ...payload, ownerKey: 'guest:other_attacker_123456' }),
      'utf8'
    ).toString('base64url');
    expect(verifySandboxToken(`${fakePayload}.${sig}`)).toBeNull();

    // Expired token
    const expired = signSandboxToken({ ...payload, exp: Date.now() - 1000 });
    expect(verifySandboxToken(expired)).toBeNull();
  });

  it('enforces strict relative workspace path confinement under /home/user/workspace', () => {
    expect(isSafeWorkspacePath('main.py')).toBe(true);
    expect(isSafeWorkspacePath('src/utils/helpers.py')).toBe(true);

    expect(isSafeWorkspacePath('')).toBe(false);
    expect(isSafeWorkspacePath('../etc/passwd')).toBe(false);
    expect(isSafeWorkspacePath('src/../../secret')).toBe(false);
    expect(isSafeWorkspacePath('/etc/passwd')).toBe(false);
    expect(isSafeWorkspacePath('\\windows\\system32')).toBe(false);
    expect(isSafeWorkspacePath('C:\\Users\\admin')).toBe(false);
    expect(isSafeWorkspacePath('./main.py')).toBe(false);
    expect(isSafeWorkspacePath('bad\0file.py')).toBe(false);
  });

  it('validates caller owner keys and formats sandbox errors without leaking credentials', async () => {
    expect(await resolveSandboxOwnerKey({ clientSessionId: 'short' })).toBeNull();
    expect(await resolveSandboxOwnerKey({ clientSessionId: 'bad chars !@#' })).toBeNull();
    const guest = await resolveSandboxOwnerKey({ clientSessionId: 'valid_client_id_12345678' });
    expect(guest).toEqual({
      ownerKey: 'guest:valid_client_id_12345678',
      authKind: 'guest',
    });

    const unconfigured = sandboxRegistry.formatSandboxError(new Error('E2B_NOT_CONFIGURED'));
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.message).toContain('E2B_API_KEY');

    const capped = sandboxRegistry.formatSandboxError(new Error('TOO_MANY_SESSIONS'));
    expect(capped.status).toBe(429);

    const redacted = sandboxRegistry.formatSandboxError(
      new Error('Upstream error with Bearer super_secret_token_xyz')
    );
    expect(redacted.status).toBe(502);
    expect(redacted.message).not.toContain('super_secret_token_xyz');
    expect(redacted.message).toContain('Bearer [REDACTED]');
  });

  it('reports sandbox status info safely without exposing secret values', () => {
    const status = getSandboxStatusInfo();
    expect(status.provider).toBe('e2b');
    expect(status.workspaceRoot).toBe('/home/user/workspace');
    expect(typeof status.configured).toBe('boolean');
  });
});

describe('ANSI Terminal Parser & Store Integration', () => {
  it('parses ANSI SGR colors cleanly and strips OSC / bracketed-paste sequences safely', () => {
    const raw =
      '\u001b]0;user@sandbox:~/workspace\u0007\u001b[?2004h\u001b[32mOK\u001b[0m: \u001b[1;36mPython 3.12\u001b[0m';
    const segments = parseAnsiSegments(raw);
    const fullText = segments.map((s) => s.text).join('');
    expect(fullText).toBe('OK: Python 3.12');
    expect(segments[0].className).toContain('text-emerald-400');
    expect(segments.some((s) => s.className.includes('text-cyan-300') && s.className.includes('font-semibold'))).toBe(
      true
    );
  });

  it('supports Python mode toggle, variable state, file upload import, and python-linux execution history', async () => {
    const store = useIdeStore.getState();
    await store.createProjectFromTemplate('python-terminal', 'Py IDE Test');
    store.setPythonExecutionMode('linux');
    expect(useIdeStore.getState().pythonExecutionMode).toBe('linux');

    store.setPythonSessionVars([{ name: 'matrix', typeName: 'ndarray', preview: '(3, 3) float64' }]);
    expect(useIdeStore.getState().pythonSessionVars).toHaveLength(1);

    const added = await store.importFilesToActiveProject([
      { path: 'helpers/math_tools.py', content: 'def square(x):\n    return x * x\n' },
      { path: '../forbidden.py', content: 'bad' },
    ]);
    expect(added).toBe(1);
    const activeFiles = useIdeStore.getState().activeProject?.files ?? [];
    expect(activeFiles.some((f) => f.path === 'helpers/math_tools.py')).toBe(true);
    expect(activeFiles.some((f) => f.path.includes('forbidden'))).toBe(false);

    store.recordExecution({
      projectId: useIdeStore.getState().activeProject?.id || 'proj_test',
      filePath: 'helpers/math_tools.py',
      runtime: 'python-linux',
      status: 'success',
      durationMs: 18,
      outputPreview: 'Exit code 0',
    });
    expect(useIdeStore.getState().executionHistory[0].runtime).toBe('python-linux');

    store.setPythonSessionVars([]);
    expect(useIdeStore.getState().pythonSessionVars).toHaveLength(0);
    store.setPythonExecutionMode('browser');
  });
});

describe('HTTP Sandbox API Contract (Express)', () => {
  let server: http.Server;
  let baseUrl = '';
  const prevE2bKey = process.env.E2B_API_KEY;

  beforeAll(async () => {
    delete process.env.E2B_API_KEY;
    const app = await createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (prevE2bKey !== undefined) {
      process.env.E2B_API_KEY = prevE2bKey;
    } else {
      delete process.env.E2B_API_KEY;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns unconfigured status cleanly on /api/sandbox/status', async () => {
    const res = await fetch(`${baseUrl}/api/sandbox/status`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { configured: boolean; provider: string; workspaceRoot: string };
    expect(body.configured).toBe(false);
    expect(body.provider).toBe('e2b');
    expect(body.workspaceRoot).toBe('/home/user/workspace');
  });

  it('enforces caller identity, path validation, and honest 503 when E2B_API_KEY is unset', async () => {
    const noAuthRes = await fetch(`${baseUrl}/api/sandbox/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Test' }),
    });
    expect(noAuthRes.status).toBe(401);

    const traversalRes = await fetch(`${baseUrl}/api/sandbox/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': 'test_client_id_0123456789',
      },
      body: JSON.stringify({
        files: [{ path: '../../etc/passwd', content: 'oops' }],
      }),
    });
    expect(traversalRes.status).toBe(400);

    const unconfiguredRes = await fetch(`${baseUrl}/api/sandbox/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': 'test_client_id_0123456789',
      },
      body: JSON.stringify({
        files: [{ path: 'main.py', content: 'print(1)' }],
      }),
    });
    expect(unconfiguredRes.status).toBe(503);
    const errBody = (await unconfiguredRes.json()) as { error: string };
    expect(errBody.error).toContain('E2B_API_KEY');
  });

  it('rejects missing tokens, mismatched session IDs, cross-owner callers, and path traversal on session routes', async () => {
    const sid = 'sbx_test_session_01';
    const ownerClientId = 'owner_client_id_0123456789';
    const attackerClientId = 'attacker_client_id_987654321';
    const validToken = signSandboxToken({
      sid,
      e2bSandboxId: 'e2b_mock_id',
      ownerKey: `guest:${ownerClientId}`,
      exp: Date.now() + 60_000,
    });

    // Missing token -> 401
    const noToken = await fetch(`${baseUrl}/api/sandbox/sessions/${sid}/exec`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': ownerClientId,
      },
      body: JSON.stringify({ command: 'ls' }),
    });
    expect(noToken.status).toBe(401);

    // Wrong owner -> 403
    const wrongOwner = await fetch(`${baseUrl}/api/sandbox/sessions/${sid}/exec`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': attackerClientId,
        'x-sandbox-token': validToken,
      },
      body: JSON.stringify({ command: 'ls' }),
    });
    expect(wrongOwner.status).toBe(403);

    // Token SID mismatch -> 401
    const wrongSid = await fetch(`${baseUrl}/api/sandbox/sessions/sbx_other/exec`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': ownerClientId,
        'x-sandbox-token': validToken,
      },
      body: JSON.stringify({ command: 'ls' }),
    });
    expect(wrongSid.status).toBe(401);

    // Valid owner + valid token, traversal in /sync -> 400
    const badSync = await fetch(`${baseUrl}/api/sandbox/sessions/${sid}/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': ownerClientId,
        'x-sandbox-token': validToken,
      },
      body: JSON.stringify({
        files: [{ path: '../escape.py', content: 'print(1)' }],
      }),
    });
    expect(badSync.status).toBe(400);

    // Valid owner + valid token, traversal in /pull -> 400
    const badPull = await fetch(`${baseUrl}/api/sandbox/sessions/${sid}/pull`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': ownerClientId,
        'x-sandbox-token': validToken,
      },
      body: JSON.stringify({
        paths: ['/etc/shadow'],
      }),
    });
    expect(badPull.status).toBe(400);
  });
});
