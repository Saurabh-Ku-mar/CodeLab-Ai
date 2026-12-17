import { useAuthStore } from '../store/useAuthStore';

export interface SandboxStatusResponse {
  configured: boolean;
  provider: 'e2b';
  workspaceRoot: string;
  maxSessionMinutes: number;
  idleTimeoutMinutes: number;
  setupInstructions: string;
}

export interface CreatedSandboxResponse {
  sessionId: string;
  sessionToken: string;
  sandboxIdMasked: string;
  label: string;
  createdAt: number;
  expiresAt: number;
  syncedFiles: number;
}

export interface AnsiSegment {
  text: string;
  className: string;
}

const CLIENT_ID_KEY = 'codelab_sandbox_client_id';

export function getSandboxClientId(): string {
  if (typeof window === 'undefined') return 'server_client_fallback_id';
  try {
    let existing = window.sessionStorage.getItem(CLIENT_ID_KEY);
    if (!existing || existing.length < 16) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      existing = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      window.sessionStorage.setItem(CLIENT_ID_KEY, existing);
    }
    return existing;
  } catch {
    return 'fallback_sandbox_client_0001';
  }
}

function buildSandboxHeaders(sessionToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-sandbox-client-id': getSandboxClientId(),
  };
  const supaToken = useAuthStore.getState().session?.access_token;
  if (supaToken) {
    headers['x-supabase-token'] = supaToken;
  }
  if (sessionToken) {
    headers['x-sandbox-token'] = sessionToken;
  }
  return headers;
}

export async function getSandboxStatus(): Promise<SandboxStatusResponse> {
  const res = await fetch('/api/sandbox/status');
  if (!res.ok) {
    throw new Error('Unable to inspect Linux sandbox availability.');
  }
  return (await res.json()) as SandboxStatusResponse;
}

export async function createSandboxSession(opts: {
  label?: string;
  cols?: number;
  rows?: number;
  files?: Array<{ path: string; content: string }>;
}): Promise<CreatedSandboxResponse> {
  const res = await fetch('/api/sandbox/sessions', {
    method: 'POST',
    headers: buildSandboxHeaders(),
    body: JSON.stringify(opts),
  });
  const data = (await res.json().catch(() => ({}))) as CreatedSandboxResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to start Linux sandbox.');
  }
  return data;
}

export async function sendSandboxInput(
  sessionId: string,
  sessionToken: string,
  data: string
): Promise<void> {
  const res = await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/input`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ data }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to send terminal input.');
  }
}

export async function resizeSandboxPty(
  sessionId: string,
  sessionToken: string,
  cols: number,
  rows: number
): Promise<void> {
  await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/resize`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ cols, rows }),
  }).catch(() => {});
}

export async function execSandboxCommand(
  sessionId: string,
  sessionToken: string,
  command: string
): Promise<{ stdout: string; stderr: string; exitCode: number; durationMs: number }> {
  const res = await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/exec`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ command }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    stdout?: string;
    stderr?: string;
    exitCode?: number;
    durationMs?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Sandbox command failed.');
  }
  return {
    stdout: data.stdout || '',
    stderr: data.stderr || '',
    exitCode: data.exitCode ?? 0,
    durationMs: data.durationMs ?? 0,
  };
}

export async function syncSandboxFiles(
  sessionId: string,
  sessionToken: string,
  files: Array<{ path: string; content: string }>
): Promise<number> {
  const res = await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/sync`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ files }),
  });
  const data = (await res.json().catch(() => ({}))) as { synced?: number; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to sync project files to Linux sandbox.');
  }
  return data.synced ?? 0;
}

export async function pullSandboxFiles(
  sessionId: string,
  sessionToken: string,
  paths: string[]
): Promise<Array<{ path: string; content: string }>> {
  const res = await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/pull`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ paths }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    files?: Array<{ path: string; content: string }>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to read files from Linux sandbox.');
  }
  return data.files ?? [];
}

export async function restartSandboxSession(
  sessionId: string,
  sessionToken: string,
  files?: Array<{ path: string; content: string }>
): Promise<CreatedSandboxResponse> {
  const res = await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}/restart`, {
    method: 'POST',
    headers: buildSandboxHeaders(sessionToken),
    body: JSON.stringify({ files }),
  });
  const data = (await res.json().catch(() => ({}))) as CreatedSandboxResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to restart Linux sandbox.');
  }
  return data;
}

export async function killSandboxSession(sessionId: string, sessionToken: string): Promise<void> {
  await fetch(`/api/sandbox/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    headers: buildSandboxHeaders(sessionToken),
  }).catch(() => {});
}

export async function openSandboxSseStream(opts: {
  sessionId: string;
  sessionToken: string;
  cols: number;
  rows: number;
  signal: AbortSignal;
  onReady?: (info: { workspaceRoot: string; sandboxIdMasked: string }) => void;
  onOutput: (text: string) => void;
  onExit?: (reason: string) => void;
  onError?: (msg: string) => void;
}): Promise<void> {
  const res = await fetch(
    `/api/sandbox/sessions/${encodeURIComponent(opts.sessionId)}/stream?cols=${opts.cols}&rows=${opts.rows}`,
    {
      method: 'GET',
      headers: buildSandboxHeaders(opts.sessionToken),
      signal: opts.signal,
    }
  );

  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Stream connection failed (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const frame = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      const lines = frame.split('\n');
      let dataLine = '';
      currentEvent = 'message';
      for (const line of lines) {
        if (line.startsWith(':')) continue;
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }
      if (dataLine) {
        try {
          const parsed = JSON.parse(dataLine) as Record<string, unknown>;
          if (currentEvent === 'ready') {
            opts.onReady?.({
              workspaceRoot: String(parsed.workspaceRoot || '/home/user/workspace'),
              sandboxIdMasked: String(parsed.sandboxIdMasked || ''),
            });
          } else if (currentEvent === 'output' && typeof parsed.text === 'string') {
            opts.onOutput(parsed.text);
          } else if (currentEvent === 'exit') {
            opts.onExit?.(String(parsed.reason || 'Disconnected'));
          } else if (currentEvent === 'error') {
            opts.onError?.(String(parsed.message || 'Stream error'));
          }
        } catch {
          // Ignore malformed keepalive frames
        }
      }
      sepIndex = buffer.indexOf('\n\n');
    }
  }
}

const ANSI_COLOR_CLASSES: Record<number, string> = {
  30: 'text-slate-400',
  31: 'text-rose-400',
  32: 'text-emerald-400',
  33: 'text-amber-300',
  34: 'text-sky-400',
  35: 'text-violet-400',
  36: 'text-cyan-300',
  37: 'text-slate-100',
  90: 'text-slate-500',
  91: 'text-rose-300',
  92: 'text-emerald-300',
  93: 'text-amber-200',
  94: 'text-sky-300',
  95: 'text-violet-300',
  96: 'text-cyan-200',
  97: 'text-white',
};

/**
 * Safely strips non-SGR terminal control sequences (bracketed paste, OSC titles, cursor codes)
 * and parses ANSI color SGR codes into React-renderable text segments without innerHTML.
 */
export function parseAnsiSegments(raw: string): AnsiSegment[] {
  // Normalize carriage returns & strip OSC sequences like \x1b]0;title\x07
  const cleaned = raw
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
    .replace(/\u001b\[\?[0-9;]*[hl]/g, '')
    .replace(/\r\n/g, '\n');

  const segments: AnsiSegment[] = [];
  const sgrRegex = /\u001b\[([0-9;]*)([A-Za-z])/g;
  let lastIndex = 0;
  let activeColor = 'text-slate-100';
  let isBold = false;

  let match: RegExpExecArray | null;
  while ((match = sgrRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const slice = cleaned.slice(lastIndex, match.index).replace(/\r/g, '');
      if (slice) {
        segments.push({
          text: slice,
          className: `${activeColor}${isBold ? ' font-semibold' : ''}`,
        });
      }
    }
    lastIndex = sgrRegex.lastIndex;

    if (match[2] === 'm') {
      const codes = (match[1] || '0').split(';').map((n) => Number(n));
      for (const code of codes) {
        if (code === 0) {
          activeColor = 'text-slate-100';
          isBold = false;
        } else if (code === 1) {
          isBold = true;
        } else if (code === 22) {
          isBold = false;
        } else if (ANSI_COLOR_CLASSES[code]) {
          activeColor = ANSI_COLOR_CLASSES[code];
        }
      }
    }
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).replace(/\r/g, '');
    if (tail) {
      segments.push({
        text: tail,
        className: `${activeColor}${isBold ? ' font-semibold' : ''}`,
      });
    }
  }

  return segments;
}
