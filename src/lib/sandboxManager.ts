import crypto from 'node:crypto';
import type { Response } from 'express';
import { Sandbox } from 'e2b';
import { redactSensitiveText } from './serverSecurity.ts';

export const SANDBOX_WORKSPACE_ROOT = '/home/user/workspace';
export const SANDBOX_MAX_TTL_MS = 55 * 60_000;
export const SANDBOX_IDLE_TIMEOUT_MS = 30 * 60_000;
const MAX_OUTPUT_BUFFER_CHARS = 64_000;

export interface SandboxTokenPayload {
  sid: string;
  e2bSandboxId: string;
  ownerKey: string;
  exp: number;
}

export interface SandboxFileEntry {
  path: string;
  content: string;
}

interface LocalSandboxRecord {
  sid: string;
  e2bSandboxId: string;
  ownerKey: string;
  label: string;
  createdAt: number;
  expiresAt: number;
  lastActivityAt: number;
  sandbox: Sandbox | null;
  ptyPid: number | null;
  cols: number;
  rows: number;
  outputBuffer: string;
  subscribers: Set<Response>;
}

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getTokenSecret(): string {
  return (
    process.env.SANDBOX_SESSION_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    EPHEMERAL_FALLBACK_SECRET
  );
}

export function getConfiguredE2BApiKey(): string | undefined {
  const key = process.env.E2B_API_KEY?.trim();
  if (
    !key ||
    key === 'MY_E2B_API_KEY' ||
    key === 'e2b_your_key_here' ||
    key.startsWith('<')
  ) {
    return undefined;
  }
  return key;
}

export function getSandboxStatusInfo() {
  return {
    configured: Boolean(getConfiguredE2BApiKey()),
    provider: 'e2b' as const,
    workspaceRoot: SANDBOX_WORKSPACE_ROOT,
    maxSessionMinutes: Math.round(SANDBOX_MAX_TTL_MS / 60_000),
    idleTimeoutMinutes: Math.round(SANDBOX_IDLE_TIMEOUT_MS / 60_000),
    setupInstructions:
      'Set E2B_API_KEY in server environment variables (for example in .env locally or Vercel Project Settings > Environment Variables). Obtain a free-tier key at https://e2b.dev.',
  };
}

export function isSafeWorkspacePath(relPath: string): boolean {
  if (!relPath || relPath.length > 240) return false;
  if (relPath.startsWith('/') || relPath.startsWith('\\') || relPath.includes('\0')) return false;
  if (/^[a-zA-Z]:/.test(relPath)) return false;
  const segments = relPath.split('/');
  return segments.every(
    (seg) => seg.length > 0 && seg !== '.' && seg !== '..' && !seg.includes('\\')
  );
}

export function maskSandboxId(id: string): string {
  if (id.length <= 8) return id;
  return `${id.slice(0, 4)}…${id.slice(-4)}`;
}

export function signSandboxToken(payload: SandboxTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySandboxToken(token: string | null | undefined): SandboxTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SandboxTokenPayload;
    if (
      !parsed ||
      typeof parsed.sid !== 'string' ||
      typeof parsed.e2bSandboxId !== 'string' ||
      typeof parsed.ownerKey !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveSandboxOwnerKey(opts: {
  supabaseAccessToken?: string | null;
  clientSessionId?: string | null;
}): Promise<{ ownerKey: string; authKind: 'supabase' | 'guest' } | null> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (opts.supabaseAccessToken && supabaseUrl && supabaseKey) {
    try {
      const userRes = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${opts.supabaseAccessToken}`,
          apikey: supabaseKey,
        },
        signal: AbortSignal.timeout(5000),
      });
      if (userRes.ok) {
        const userJson = (await userRes.json()) as { id?: string };
        if (userJson?.id) {
          return { ownerKey: `user:${userJson.id}`, authKind: 'supabase' };
        }
      }
    } catch {
      // Fall through to check guest identifier
    }
  }

  const clientId = opts.clientSessionId?.trim();
  if (clientId && /^[a-zA-Z0-9_-]{16,80}$/.test(clientId)) {
    return { ownerKey: `guest:${clientId}`, authKind: 'guest' };
  }

  return null;
}

class SandboxSessionRegistry {
  private readonly sessions = new Map<string, LocalSandboxRecord>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpiredSessions();
    }, 60_000);
    this.cleanupTimer.unref?.();
  }

  private emitSse(res: Response, event: string, data: unknown): void {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // Ignore closed response stream errors
    }
  }

  private broadcastOutput(record: LocalSandboxRecord, chunk: string): void {
    if (!chunk) return;
    record.outputBuffer = (record.outputBuffer + chunk).slice(-MAX_OUTPUT_BUFFER_CHARS);
    record.lastActivityAt = Date.now();
    for (const sub of record.subscribers) {
      this.emitSse(sub, 'output', { text: chunk });
    }
  }

  private async getOrConnectSandbox(payload: SandboxTokenPayload, label = 'Linux Terminal'): Promise<LocalSandboxRecord> {
    const existing = this.sessions.get(payload.sid);
    if (existing) {
      existing.lastActivityAt = Date.now();
      if (!existing.sandbox) {
        const apiKey = getConfiguredE2BApiKey();
        if (!apiKey) throw new Error('E2B_NOT_CONFIGURED');
        existing.sandbox = await Sandbox.connect(payload.e2bSandboxId, {
          apiKey,
          timeoutMs: SANDBOX_MAX_TTL_MS,
        });
      }
      return existing;
    }

    const apiKey = getConfiguredE2BApiKey();
    if (!apiKey) throw new Error('E2B_NOT_CONFIGURED');

    const sandbox = await Sandbox.connect(payload.e2bSandboxId, {
      apiKey,
      timeoutMs: SANDBOX_MAX_TTL_MS,
    });

    const record: LocalSandboxRecord = {
      sid: payload.sid,
      e2bSandboxId: payload.e2bSandboxId,
      ownerKey: payload.ownerKey,
      label,
      createdAt: Date.now(),
      expiresAt: payload.exp,
      lastActivityAt: Date.now(),
      sandbox,
      ptyPid: null,
      cols: 100,
      rows: 26,
      outputBuffer: '',
      subscribers: new Set(),
    };
    this.sessions.set(payload.sid, record);
    return record;
  }

  async createSession(opts: {
    ownerKey: string;
    label?: string;
    cols?: number;
    rows?: number;
    files?: SandboxFileEntry[];
  }): Promise<{
    sessionId: string;
    sessionToken: string;
    sandboxIdMasked: string;
    label: string;
    createdAt: number;
    expiresAt: number;
    syncedFiles: number;
  }> {
    const apiKey = getConfiguredE2BApiKey();
    if (!apiKey) {
      throw new Error('E2B_NOT_CONFIGURED');
    }

    // Limit concurrent active sessions per owner to 4
    let ownerActiveCount = 0;
    for (const rec of this.sessions.values()) {
      if (rec.ownerKey === opts.ownerKey) ownerActiveCount += 1;
    }
    if (ownerActiveCount >= 4) {
      throw new Error('TOO_MANY_SESSIONS');
    }

    const sid = `sbx_${crypto.randomBytes(8).toString('hex')}`;
    const createdAt = Date.now();
    const expiresAt = createdAt + SANDBOX_MAX_TTL_MS;
    const cols = Math.min(240, Math.max(40, opts.cols ?? 100));
    const rows = Math.min(80, Math.max(12, opts.rows ?? 26));

    const sandbox = await Sandbox.create({
      apiKey,
      timeoutMs: SANDBOX_MAX_TTL_MS,
      metadata: {
        sid,
        owner: opts.ownerKey.slice(0, 64),
        app: 'codelab-ai',
      },
    });

    await sandbox.files.makeDir(SANDBOX_WORKSPACE_ROOT);

    let syncedFiles = 0;
    if (opts.files && opts.files.length > 0) {
      syncedFiles = await this.writeWorkspaceFiles(sandbox, opts.files);
    }

    const record: LocalSandboxRecord = {
      sid,
      e2bSandboxId: sandbox.sandboxId,
      ownerKey: opts.ownerKey,
      label: opts.label?.trim().slice(0, 40) || 'Linux Terminal',
      createdAt,
      expiresAt,
      lastActivityAt: createdAt,
      sandbox,
      ptyPid: null,
      cols,
      rows,
      outputBuffer: '',
      subscribers: new Set(),
    };
    this.sessions.set(sid, record);

    const sessionToken = signSandboxToken({
      sid,
      e2bSandboxId: sandbox.sandboxId,
      ownerKey: opts.ownerKey,
      exp: expiresAt,
    });

    return {
      sessionId: sid,
      sessionToken,
      sandboxIdMasked: maskSandboxId(sandbox.sandboxId),
      label: record.label,
      createdAt,
      expiresAt,
      syncedFiles,
    };
  }

  private async writeWorkspaceFiles(sandbox: Sandbox, files: SandboxFileEntry[]): Promise<number> {
    const valid = files.filter((f) => isSafeWorkspacePath(f.path));
    if (valid.length === 0) return 0;
    await sandbox.files.makeDir(SANDBOX_WORKSPACE_ROOT);
    await sandbox.files.writeFiles(
      valid.map((f) => ({
        path: `${SANDBOX_WORKSPACE_ROOT}/${f.path}`,
        data: f.content,
      }))
    );
    return valid.length;
  }

  async syncFiles(payload: SandboxTokenPayload, files: SandboxFileEntry[]): Promise<number> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');
    record.lastActivityAt = Date.now();
    return this.writeWorkspaceFiles(record.sandbox, files);
  }

  async readWorkspaceFiles(
    payload: SandboxTokenPayload,
    paths: string[]
  ): Promise<Array<{ path: string; content: string }>> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');
    record.lastActivityAt = Date.now();
    const out: Array<{ path: string; content: string }> = [];
    for (const rel of paths.slice(0, 30)) {
      if (!isSafeWorkspacePath(rel)) continue;
      try {
        const content = await record.sandbox.files.read(`${SANDBOX_WORKSPACE_ROOT}/${rel}`);
        if (typeof content === 'string') {
          out.push({ path: rel, content });
        }
      } catch {
        // Skip files that do not exist inside sandbox
      }
    }
    return out;
  }

  async attachStream(payload: SandboxTokenPayload, res: Response, cols = 100, rows = 26): Promise<() => void> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    record.subscribers.add(res);
    this.emitSse(res, 'ready', {
      sessionId: record.sid,
      sandboxIdMasked: maskSandboxId(record.e2bSandboxId),
      workspaceRoot: SANDBOX_WORKSPACE_ROOT,
      expiresAt: record.expiresAt,
    });

    if (record.outputBuffer) {
      this.emitSse(res, 'output', { text: record.outputBuffer });
    }

    if (record.ptyPid === null) {
      const decoder = new TextDecoder();
      record.cols = cols;
      record.rows = rows;
      const ptyHandle = await record.sandbox.pty.create({
        cols,
        rows,
        cwd: SANDBOX_WORKSPACE_ROOT,
        timeoutMs: 0,
        onData: (bytes: Uint8Array) => {
          const text = decoder.decode(bytes, { stream: true });
          this.broadcastOutput(record, text);
        },
      });
      record.ptyPid = ptyHandle.pid;

      // Monitor PTY exit in background without unhandled promise rejection
      ptyHandle.wait().then(() => {
        if (record.ptyPid === ptyHandle.pid) {
          record.ptyPid = null;
        }
        for (const sub of record.subscribers) {
          this.emitSse(sub, 'exit', { reason: 'Shell process exited' });
        }
      }).catch(() => {
        if (record.ptyPid === ptyHandle.pid) {
          record.ptyPid = null;
        }
      });
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 15_000);

    return () => {
      clearInterval(heartbeat);
      record.subscribers.delete(res);
    };
  }

  async sendPtyInput(payload: SandboxTokenPayload, data: string): Promise<void> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');
    record.lastActivityAt = Date.now();

    if (record.ptyPid === null) {
      const decoder = new TextDecoder();
      const handle = await record.sandbox.pty.create({
        cols: record.cols,
        rows: record.rows,
        cwd: SANDBOX_WORKSPACE_ROOT,
        timeoutMs: 0,
        onData: (bytes: Uint8Array) => {
          this.broadcastOutput(record, decoder.decode(bytes, { stream: true }));
        },
      });
      record.ptyPid = handle.pid;
    }

    const encoded = new TextEncoder().encode(data);
    await record.sandbox.pty.sendInput(record.ptyPid, encoded);
  }

  async resizePty(payload: SandboxTokenPayload, cols: number, rows: number): Promise<void> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');
    record.cols = Math.min(240, Math.max(40, cols));
    record.rows = Math.min(80, Math.max(12, rows));
    record.lastActivityAt = Date.now();
    if (record.ptyPid !== null) {
      await record.sandbox.pty.resize(record.ptyPid, { cols: record.cols, rows: record.rows });
    }
  }

  async runCommand(
    payload: SandboxTokenPayload,
    command: string
  ): Promise<{ stdout: string; stderr: string; exitCode: number; durationMs: number }> {
    const record = await this.getOrConnectSandbox(payload);
    if (!record.sandbox) throw new Error('SANDBOX_UNAVAILABLE');
    record.lastActivityAt = Date.now();

    const start = performance.now();
    this.broadcastOutput(record, `\r\n$ ${command}\r\n`);

    const result = await record.sandbox.commands.run(command, {
      cwd: SANDBOX_WORKSPACE_ROOT,
      timeoutMs: 45_000,
      onStdout: (chunk: string) => {
        this.broadcastOutput(record, chunk);
      },
      onStderr: (chunk: string) => {
        this.broadcastOutput(record, chunk);
      },
    });

    return {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: result.exitCode,
      durationMs: Math.round(performance.now() - start),
    };
  }

  async interruptOrRestart(
    payload: SandboxTokenPayload,
    files?: SandboxFileEntry[]
  ): Promise<{
    sessionId: string;
    sessionToken: string;
    sandboxIdMasked: string;
    label: string;
    createdAt: number;
    expiresAt: number;
    syncedFiles: number;
  }> {
    const existing = this.sessions.get(payload.sid);
    const label = existing?.label || 'Linux Terminal';
    await this.killSession(payload);
    return this.createSession({
      ownerKey: payload.ownerKey,
      label,
      files,
    });
  }

  async killSession(payload: SandboxTokenPayload): Promise<void> {
    const existing = this.sessions.get(payload.sid);
    if (existing) {
      this.sessions.delete(payload.sid);
      for (const sub of existing.subscribers) {
        this.emitSse(sub, 'exit', { reason: 'Sandbox terminated' });
        sub.end();
      }
      existing.subscribers.clear();
      if (existing.sandbox) {
        if (existing.ptyPid !== null) {
          await existing.sandbox.pty.kill(existing.ptyPid).catch(() => {});
        }
        await existing.sandbox.kill().catch(() => {});
        return;
      }
    }

    const apiKey = getConfiguredE2BApiKey();
    if (apiKey) {
      const sbx = await Sandbox.connect(payload.e2bSandboxId, { apiKey }).catch(() => null);
      if (sbx) {
        await sbx.kill().catch(() => {});
      }
    }
  }

  async cleanupExpiredSessions(): Promise<void> {
    const now = Date.now();
    for (const [sid, record] of this.sessions.entries()) {
      const isIdle = now - record.lastActivityAt > SANDBOX_IDLE_TIMEOUT_MS;
      const isExpired = now > record.expiresAt;
      if (!isIdle && !isExpired) continue;
      this.sessions.delete(sid);
      for (const sub of record.subscribers) {
        this.emitSse(sub, 'exit', { reason: isExpired ? 'Session TTL reached' : 'Idle timeout cleanup' });
        sub.end();
      }
      record.subscribers.clear();
      await record.sandbox?.kill().catch(() => {});
    }
  }

  formatSandboxError(err: unknown): { status: number; message: string } {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw === 'E2B_NOT_CONFIGURED') {
      return {
        status: 503,
        message:
          'Linux sandbox terminal requires E2B_API_KEY in server environment variables. Browser Python (Pyodide) remains fully operational without server credentials.',
      };
    }
    if (raw === 'TOO_MANY_SESSIONS') {
      return {
        status: 429,
        message: 'Maximum of 4 concurrent Linux sandbox sessions per workspace reached. Close an unused session first.',
      };
    }
    return {
      status: 502,
      message: redactSensitiveText(raw || 'Linux sandbox operation failed.'),
    };
  }
}

export const sandboxRegistry = new SandboxSessionRegistry();
