import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_ERROR_LABELS,
  AiClientError,
  fetchAiStatus,
  requestAiAssist,
} from '../lib/aiClient';

describe('AI Client Service (Frontend Request & Error Categorization)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('calls /api/ai/assist with POST, JSON headers, and parses wrapped { success, data } response', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          requestId: 'req-123',
          data: {
            summary: 'Python add helper',
            explanation: 'Adds two integers safely.',
            suggestedCode: 'def add(a: int, b: int) -> int:\n    return a + b',
            model: 'gemini-helium',
            provider: 'gemini',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const result = await requestAiAssist({
      action: 'generate-python',
      prompt: 'Write add(a, b)',
      language: 'python',
      provider: 'gemini',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/ai/assist');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toMatchObject({
      action: 'generate-python',
      prompt: 'Write add(a, b)',
      language: 'python',
      provider: 'gemini',
    });
    expect(result.summary).toBe('Python add helper');
    expect(result.suggestedCode).toContain('def add');
    expect(result.provider).toBe('gemini');
    expect(result.requestId).toBe('req-123');
  });

  it('sends a personal provider key only in the AI assist request body when supplied', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, summary: 'ok', explanation: 'ok', provider: 'gemini', model: 'test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    await requestAiAssist(
      { action: 'explain', prompt: 'Explain this', provider: 'gemini' },
      { apiKey: 'personal-test-key' }
    );
    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ provider: 'gemini', apiKey: 'personal-test-key' });
  });

  it('detects Vercel FUNCTION_INVOCATION_FAILED plain-text 500 responses as BACKEND_UNAVAILABLE', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('A server error has occurred\nFUNCTION_INVOCATION_FAILED', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    ) as unknown as typeof fetch;

    await expect(
      requestAiAssist({ action: 'explain', prompt: 'Explain this' })
    ).rejects.toMatchObject({
      name: 'AiClientError',
      category: 'BACKEND_UNAVAILABLE',
      httpStatus: 500,
    });
  });

  it('detects unexpected HTML SPA fallback responses as BACKEND_UNAVAILABLE', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<!doctype html><html><body>SPA</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    ) as unknown as typeof fetch;

    await expect(fetchAiStatus()).rejects.toMatchObject({
      category: 'BACKEND_UNAVAILABLE',
    });
  });

  it('maps server JSON error codes accurately (missing config, invalid credentials, rate limit, quota, timeout)', async () => {
    const cases = [
      { status: 503, code: 'MISSING_PROVIDER_CONFIG', expected: 'MISSING_PROVIDER_CONFIG' },
      { status: 502, code: 'INVALID_PROVIDER_CREDENTIALS', expected: 'INVALID_PROVIDER_CREDENTIALS' },
      { status: 429, code: 'PROVIDER_RATE_LIMIT', expected: 'PROVIDER_RATE_LIMIT' },
      { status: 429, code: 'PROVIDER_QUOTA_EXCEEDED', expected: 'PROVIDER_QUOTA_EXCEEDED' },
      { status: 504, code: 'REQUEST_TIMEOUT', expected: 'REQUEST_TIMEOUT' },
      { status: 401, code: 'AUTHENTICATION_REQUIRED', expected: 'AUTHENTICATION_REQUIRED' },
      { status: 403, code: 'PERMISSION_DENIED', expected: 'PERMISSION_DENIED' },
    ];

    for (const c of cases) {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: `Test ${c.code}`,
            code: c.code,
            details: { code: c.code, message: `Test ${c.code}`, requestId: 'rid-1' },
          }),
          { status: c.status, headers: { 'Content-Type': 'application/json' } }
        )
      ) as unknown as typeof fetch;

      try {
        await requestAiAssist({ action: 'chat', prompt: 'hi' });
        expect.fail(`Expected ${c.expected}`);
      } catch (err) {
        expect(err).toBeInstanceOf(AiClientError);
        expect((err as AiClientError).category).toBe(c.expected);
        expect(AI_ERROR_LABELS[(err as AiClientError).category]).toBeTruthy();
      }
    }
  });

  it('handles network failures and request timeouts cleanly', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch;
    await expect(
      requestAiAssist({ action: 'explain', prompt: 'hi' })
    ).rejects.toMatchObject({ category: 'NETWORK_ERROR' });

    globalThis.fetch = vi.fn((_url, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const abortErr = new Error('aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    }) as unknown as typeof fetch;

    await expect(
      requestAiAssist({ action: 'explain', prompt: 'slow' }, { timeoutMs: 25 })
    ).rejects.toMatchObject({ category: 'REQUEST_TIMEOUT' });
  });
});

describe('Python-Only AI Assistant Cleanup & Approval Workflow Contracts', () => {
  it('removes Convert Language while preserving all 12 required actions and approval controls', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AiAssistantPanel.tsx'),
      'utf-8'
    );
    expect(src).not.toContain('Convert Language');
    expect(src).not.toContain('CONVERT_TARGET_LANGUAGES');

    for (const label of [
      'Generate Code',
      'Generate Python',
      'Explain Code',
      'Debug Python',
      'Detect Bugs',
      'Fix Code',
      'Optimize',
      'Test Cases',
      'Explain Error',
      'Generate Docs',
      'Refactor',
      'UI Component',
    ]) {
      expect(src).toContain(label);
    }

    expect(src).toContain('Changes require your approval before modifying files.');
    expect(src).toContain('Approve & Apply');
    expect(src).toContain('Reject');
  });

  it('fixes DebuggingLabView response parsing to use requestAiAssist instead of non-existent data.result', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/workspaces/DebuggingLabView.tsx'),
      'utf-8'
    );
    expect(src).toContain('requestAiAssist');
    expect(src).not.toContain('data.result');
  });
});

describe('Backend Express AI Routes, Validation & Vercel Configuration', () => {
  it('preserves Vercel API routing with maxDuration and awaits response lifecycle in api/[...path].ts', () => {
    const vercel = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf-8')) as {
      functions?: Record<string, { maxDuration?: number }>;
      rewrites: Array<{ source: string; destination: string }>;
    };
    expect(vercel.functions?.['api/[...path].ts']?.maxDuration).toBeGreaterThanOrEqual(30);
    expect(vercel.rewrites.some((r) => r.source === '/api/(.*)' && r.destination === '/api/[...path]')).toBe(true);

    const handlerSrc = fs.readFileSync(path.resolve(process.cwd(), 'api/[...path].ts'), 'utf-8');
    expect(handlerSrc).toContain("res.once('finish'");
    expect(handlerSrc).toContain('BACKEND_UNAVAILABLE');
  });

  it('validates payloads, reports envStatus without leaking secrets, and never silently switches explicit providers', async () => {
    const savedGemini = process.env.GEMINI_API_KEY;
    const savedDeepSeek = process.env.DEEPSEEK_API_KEY;
    const savedOpenAI = process.env.OPENAI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      delete process.env.DEEPSEEK_API_KEY;
      delete process.env.OPENAI_API_KEY;

      const { createApp } = await import('../../server');
      const app = await createApp();
      const http = await import('node:http');
      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as { port: number };
      const base = `http://127.0.0.1:${port}`;

      try {
        // Status returns booleans only, no keys
        const stRes = await fetch(`${base}/api/ai/status`);
        expect(stRes.status).toBe(200);
        const stBody = (await stRes.json()) as {
          configured: boolean;
          actions: string[];
          envStatus: Record<string, boolean>;
        };
        expect(stBody.configured).toBe(false);
        expect(stBody.actions).not.toContain('convert');
        expect(stBody.envStatus).toEqual({
          GEMINI_API_KEY: false,
          DEEPSEEK_API_KEY: false,
          OPENAI_API_KEY: false,
        });

        // Empty prompt rejected with 400 JSON
        const badRes = await fetch(`${base}/api/ai/assist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'generate-python', prompt: '' }),
        });
        expect(badRes.status).toBe(400);
        const badBody = (await badRes.json()) as { success: boolean; code: string };
        expect(badBody.success).toBe(false);
        expect(badBody.code).toBe('INVALID_REQUEST');

        // Missing provider key returns 503 MISSING_PROVIDER_CONFIG
        const missRes = await fetch(`${base}/api/ai/assist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'generate-python', prompt: 'hello world', provider: 'deepseek' }),
        });
        expect(missRes.status).toBe(503);
        const missBody = (await missRes.json()) as {
          success: boolean;
          code: string;
          details: { provider: string };
        };
        expect(missBody.success).toBe(false);
        expect(missBody.code).toBe('MISSING_PROVIDER_CONFIG');
        expect(missBody.details.provider).toBe('deepseek');

        // Malformed JSON body returns 400 JSON, never HTML
        const malRes = await fetch(`${base}/api/ai/assist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{bad json',
        });
        expect(malRes.status).toBe(400);
        expect(malRes.headers.get('content-type')).toContain('application/json');
      } finally {
        server.close();
      }
    } finally {
      if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
      if (savedDeepSeek !== undefined) process.env.DEEPSEEK_API_KEY = savedDeepSeek;
      if (savedOpenAI !== undefined) process.env.OPENAI_API_KEY = savedOpenAI;
    }
  });
});
