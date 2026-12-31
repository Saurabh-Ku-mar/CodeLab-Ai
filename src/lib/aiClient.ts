export type AiProviderId = 'auto' | 'gemini' | 'deepseek' | 'openai';

export type AiErrorCategory =
  | 'BACKEND_UNAVAILABLE'
  | 'AUTHENTICATION_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'MISSING_PROVIDER_CONFIG'
  | 'INVALID_PROVIDER_CREDENTIALS'
  | 'PROVIDER_RATE_LIMIT'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'PROVIDER_UNAVAILABLE'
  | 'REQUEST_TIMEOUT'
  | 'INVALID_SERVER_RESPONSE'
  | 'NETWORK_ERROR'
  | 'INVALID_REQUEST';

export class AiClientError extends Error {
  readonly category: AiErrorCategory;
  readonly httpStatus?: number;
  readonly requestId?: string;

  constructor(message: string, category: AiErrorCategory, httpStatus?: number, requestId?: string) {
    super(message);
    this.name = 'AiClientError';
    this.category = category;
    this.httpStatus = httpStatus;
    this.requestId = requestId;
  }
}

export interface AiProviderStatusItem {
  id: string;
  configured: boolean;
  model: string;
}

export interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
  actions?: string[];
  providers?: AiProviderStatusItem[];
  envStatus?: {
    GEMINI_API_KEY: boolean;
    DEEPSEEK_API_KEY: boolean;
    OPENAI_API_KEY: boolean;
  };
}

export interface AiAssistPayload {
  action: string;
  prompt: string;
  code?: string;
  language?: string;
  targetLanguage?: string;
  fileName?: string;
  errorMessage?: string;
  provider?: AiProviderId;
  projectFiles?: Array<{ path: string; language?: string; content: string }>;
}

export interface AiAssistResult {
  summary: string;
  explanation: string;
  suggestedCode?: string;
  generatedFiles?: Array<{ path: string; content: string }>;
  notes?: string[];
  model: string;
  provider: string;
  requestId?: string;
}

export interface AcademyTutorPayload {
  action: string;
  teachingLanguage: 'en' | 'hinglish';
  languageId: string;
  lessonTitle?: string;
  prompt: string;
  code?: string;
  errorMessage?: string;
  completedLessonsCount?: number;
  revealSolution?: boolean;
  provider?: AiProviderId;
}

export interface AcademyTutorResult {
  summary: string;
  explanation: string;
  analogy?: string;
  guidingQuestion?: string;
  hint?: string;
  suggestedCode?: string;
  model?: string;
  provider?: string;
  requestId?: string;
}

export const AI_ERROR_LABELS: Record<AiErrorCategory, string> = {
  BACKEND_UNAVAILABLE: 'Backend Unavailable',
  AUTHENTICATION_REQUIRED: 'Authentication Required',
  PERMISSION_DENIED: 'Permission Denied',
  MISSING_PROVIDER_CONFIG: 'Provider Not Configured',
  INVALID_PROVIDER_CREDENTIALS: 'Invalid Provider Credentials',
  PROVIDER_RATE_LIMIT: 'Rate Limit Reached',
  PROVIDER_QUOTA_EXCEEDED: 'Quota Exceeded',
  PROVIDER_UNAVAILABLE: 'Provider Temporarily Unavailable',
  REQUEST_TIMEOUT: 'Request Timed Out',
  INVALID_SERVER_RESPONSE: 'Invalid Server Response',
  NETWORK_ERROR: 'Network Connection Failed',
  INVALID_REQUEST: 'Invalid Request',
};

const DEFAULT_TIMEOUT_MS = 45_000;

function mapStatusToCategory(status: number, serverCode?: string): AiErrorCategory {
  if (
    serverCode &&
    [
      'BACKEND_UNAVAILABLE',
      'AUTHENTICATION_REQUIRED',
      'PERMISSION_DENIED',
      'MISSING_PROVIDER_CONFIG',
      'INVALID_PROVIDER_CREDENTIALS',
      'PROVIDER_RATE_LIMIT',
      'PROVIDER_QUOTA_EXCEEDED',
      'PROVIDER_UNAVAILABLE',
      'REQUEST_TIMEOUT',
      'INVALID_SERVER_RESPONSE',
      'INVALID_REQUEST',
    ].includes(serverCode)
  ) {
    return serverCode as AiErrorCategory;
  }
  if (status === 400) return 'INVALID_REQUEST';
  if (status === 401) return 'AUTHENTICATION_REQUIRED';
  if (status === 403) return 'PERMISSION_DENIED';
  if (status === 404) return 'BACKEND_UNAVAILABLE';
  if (status === 429) return 'PROVIDER_RATE_LIMIT';
  if (status === 502) return 'PROVIDER_UNAVAILABLE';
  if (status === 503) return 'BACKEND_UNAVAILABLE';
  if (status === 504) return 'REQUEST_TIMEOUT';
  return status >= 500 ? 'BACKEND_UNAVAILABLE' : 'INVALID_SERVER_RESPONSE';
}

function createCombinedSignal(external?: AbortSignal, timeoutMs = DEFAULT_TIMEOUT_MS): {
  signal: AbortSignal;
  cleanup: () => void;
  didTimeout: () => boolean;
} {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (external) {
    if (external.aborted) {
      controller.abort();
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function normalizeAssistData(raw: Record<string, unknown>): AiAssistResult {
  const nested =
    raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : raw;

  const explanation =
    typeof nested.explanation === 'string'
      ? nested.explanation
      : typeof nested.content === 'string'
        ? nested.content
        : typeof raw.explanation === 'string'
          ? raw.explanation
          : '';

  const summary =
    typeof nested.summary === 'string' && nested.summary.trim()
      ? nested.summary
      : typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary
        : 'AI analysis complete';

  return {
    summary,
    explanation,
    suggestedCode:
      typeof nested.suggestedCode === 'string' && nested.suggestedCode.trim()
        ? nested.suggestedCode
        : undefined,
    generatedFiles: Array.isArray(nested.generatedFiles)
      ? (nested.generatedFiles as Array<{ path: string; content: string }>)
      : undefined,
    notes: Array.isArray(nested.notes) ? (nested.notes as string[]) : undefined,
    model: typeof nested.model === 'string' ? nested.model : 'unknown',
    provider: typeof nested.provider === 'string' ? nested.provider : 'unknown',
    requestId: typeof raw.requestId === 'string' ? raw.requestId : undefined,
  };
}

function normalizeTutorData(raw: Record<string, unknown>): AcademyTutorResult {
  const nested =
    raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : raw;

  return {
    summary: typeof nested.summary === 'string' ? nested.summary : 'Tutor guidance',
    explanation:
      typeof nested.explanation === 'string'
        ? nested.explanation
        : typeof nested.content === 'string'
          ? nested.content
          : '',
    analogy: typeof nested.analogy === 'string' ? nested.analogy : undefined,
    guidingQuestion: typeof nested.guidingQuestion === 'string' ? nested.guidingQuestion : undefined,
    hint: typeof nested.hint === 'string' ? nested.hint : undefined,
    suggestedCode: typeof nested.suggestedCode === 'string' ? nested.suggestedCode : undefined,
    model: typeof nested.model === 'string' ? nested.model : undefined,
    provider: typeof nested.provider === 'string' ? nested.provider : undefined,
    requestId: typeof raw.requestId === 'string' ? raw.requestId : undefined,
  };
}

async function fetchJsonSafely<T>(
  url: string,
  init: RequestInit,
  options?: { timeoutMs?: number; signal?: AbortSignal }
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const { signal, cleanup, didTimeout } = createCombinedSignal(options?.signal, options?.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(init.headers || {}),
      },
      signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const text = await res.text();

    if (!contentType.includes('application/json')) {
      const looksLikeServerCrash = text.includes('FUNCTION_INVOCATION_FAILED') || res.status >= 500;
      const looksLikeHtml = text.trim().startsWith('<!doctype') || text.trim().startsWith('<html');
      if (looksLikeServerCrash || res.status >= 500) {
        throw new AiClientError(
          'The server AI backend failed to respond properly (HTTP ' + res.status + '). Check Vercel function logs and deployment status.',
          'BACKEND_UNAVAILABLE',
          res.status
        );
      }
      if (looksLikeHtml || res.status === 404) {
        throw new AiClientError(
          'The AI endpoint returned an unexpected HTML page instead of JSON. Verify backend API routing on the deployment.',
          'BACKEND_UNAVAILABLE',
          res.status
        );
      }
      throw new AiClientError(
        'The server returned an unexpected non-JSON response.',
        'INVALID_SERVER_RESPONSE',
        res.status
      );
    }

    let data: Record<string, unknown>;
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Not an object');
      }
      data = parsed as Record<string, unknown>;
    } catch {
      throw new AiClientError(
        'The server returned invalid JSON data.',
        'INVALID_SERVER_RESPONSE',
        res.status
      );
    }

    if (!res.ok || data.success === false) {
      const errorObj =
        data.error && typeof data.error === 'object' && !Array.isArray(data.error)
          ? (data.error as Record<string, unknown>)
          : undefined;
      const detailsObj =
        data.details && typeof data.details === 'object' && !Array.isArray(data.details)
          ? (data.details as Record<string, unknown>)
          : undefined;
      const serverCode =
        (typeof data.code === 'string' && data.code) ||
        (typeof errorObj?.code === 'string' && errorObj.code) ||
        (typeof detailsObj?.code === 'string' && detailsObj.code) ||
        undefined;
      const message =
        (typeof data.error === 'string' && data.error) ||
        (typeof errorObj?.message === 'string' && errorObj.message) ||
        (typeof detailsObj?.message === 'string' && detailsObj.message) ||
        'AI request failed.';
      const requestId =
        (typeof detailsObj?.requestId === 'string' && detailsObj.requestId) ||
        (typeof data.requestId === 'string' && data.requestId) ||
        undefined;
      throw new AiClientError(message, mapStatusToCategory(res.status, serverCode), res.status, requestId);
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    if (err instanceof AiClientError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (didTimeout()) {
        throw new AiClientError(
          'The AI request timed out before the server responded. Please try again.',
          'REQUEST_TIMEOUT',
          504
        );
      }
      throw new AiClientError('AI request cancelled.', 'NETWORK_ERROR');
    }
    if (err instanceof Error && err.name === 'AbortError') {
      if (didTimeout()) {
        throw new AiClientError(
          'The AI request timed out before the server responded. Please try again.',
          'REQUEST_TIMEOUT',
          504
        );
      }
      throw new AiClientError('AI request cancelled.', 'NETWORK_ERROR');
    }
    throw new AiClientError(
      'Unable to connect to the server AI endpoint. Check your network connection or deployment availability.',
      'NETWORK_ERROR'
    );
  } finally {
    cleanup();
  }
}

export async function fetchAiStatus(signal?: AbortSignal): Promise<AiStatusResponse> {
  const { data } = await fetchJsonSafely('/api/ai/status', { method: 'GET' }, { timeoutMs: 10_000, signal });
  return {
    configured: Boolean(data.configured),
    provider: typeof data.provider === 'string' ? data.provider : 'gemini',
    model: typeof data.model === 'string' ? data.model : 'unavailable',
    actions: Array.isArray(data.actions) ? (data.actions as string[]) : undefined,
    providers: Array.isArray(data.providers) ? (data.providers as AiProviderStatusItem[]) : undefined,
    envStatus:
      data.envStatus && typeof data.envStatus === 'object'
        ? (data.envStatus as AiStatusResponse['envStatus'])
        : undefined,
  };
}

export async function requestAiAssist(
  payload: AiAssistPayload,
  options?: { signal?: AbortSignal; timeoutMs?: number; apiKey?: string }
): Promise<AiAssistResult> {
  const { data } = await fetchJsonSafely(
    '/api/ai/assist',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options?.apiKey ? { ...payload, apiKey: options.apiKey } : payload),
    },
    options
  );
  return normalizeAssistData(data);
}

export async function requestAcademyTutor(
  payload: AcademyTutorPayload,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<AcademyTutorResult> {
  const { data } = await fetchJsonSafely(
    '/api/academy/tutor',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options
  );
  return normalizeTutorData(data);
}
