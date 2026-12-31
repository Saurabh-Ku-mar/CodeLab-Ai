import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { redactSensitiveText, validateSafePublicUrl } from './src/lib/serverSecurity.ts';
import { ProjectTemplatesRepository } from './src/lib/projectTemplatesRepo.ts';
import { buildIsolatedNewTabShellHtml } from './src/lib/previewRenderer.ts';
import {
  getSandboxStatusInfo,
  isSafeWorkspacePath,
  resolveSandboxOwnerKey,
  sandboxRegistry,
  verifySandboxToken,
  type SandboxTokenPayload,
} from './src/lib/sandboxManager.ts';

const templatesRepo = new ProjectTemplatesRepository();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();

// --- Rate Limiting (Sliding Window in memory) ---
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const rateBuckets = new Map<string, number[]>();

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || 'unknown';
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Rate limit exceeded. Please wait a moment before sending another request.',
    });
    return;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  if (rateBuckets.size > 2000) {
    for (const [key, list] of rateBuckets.entries()) {
      if (list.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateBuckets.delete(key);
      }
    }
  }
  next();
}

// --- Provider-Independent AI Assistant Architecture ---
type AIAction =
  | 'generate'
  | 'generate-python'
  | 'generate-website'
  | 'explain'
  | 'bugs'
  | 'debug-python'
  | 'fix'
  | 'refactor'
  | 'optimize'
  | 'convert'
  | 'component'
  | 'explain-error'
  | 'tests'
  | 'docs'
  | 'seo'
  | 'accessibility'
  | 'security'
  | 'chat';

const ALLOWED_ACTIONS = [
  'generate',
  'generate-python',
  'generate-website',
  'explain',
  'bugs',
  'debug-python',
  'fix',
  'refactor',
  'optimize',
  'convert',
  'component',
  'explain-error',
  'tests',
  'docs',
  'seo',
  'accessibility',
  'security',
  'chat',
] as const;

interface ProjectContextFile {
  path: string;
  language?: string;
  content: string;
}

interface AIAssistInput {
  action: AIAction;
  prompt: string;
  code?: string;
  language?: string;
  targetLanguage?: string;
  fileName?: string;
  errorMessage?: string;
  projectFiles?: ProjectContextFile[];
}

interface AIAssistOutput {
  summary: string;
  explanation: string;
  suggestedCode?: string;
  generatedFiles?: Array<{ path: string; content: string }>;
  notes?: string[];
  model: string;
  provider: string;
}

interface AIProvider {
  readonly id: string;
  readonly model: string;
  isConfigured(): boolean;
  assist(input: AIAssistInput): Promise<AIAssistOutput>;
}

type AIErrorCode =
  | 'INVALID_REQUEST'
  | 'AUTHENTICATION_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'MISSING_PROVIDER_CONFIG'
  | 'INVALID_PROVIDER_CREDENTIALS'
  | 'PROVIDER_RATE_LIMIT'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'PROVIDER_UNAVAILABLE'
  | 'REQUEST_TIMEOUT'
  | 'INVALID_SERVER_RESPONSE';

interface ClassifiedAiError {
  httpStatus: number;
  code: AIErrorCode;
  message: string;
}

const SUPPORTED_GEMINI_MODELS = ['gemini-helium', 'gemini-4-hydrogen'] as const;

class AiProviderError extends Error {
  readonly status?: number;
  readonly code?: string;
  constructor(message: string, opts?: { status?: number; code?: string }) {
    super(message);
    this.name = 'AiProviderError';
    this.status = opts?.status;
    this.code = opts?.code;
  }
}

function getConfiguredGeminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key.startsWith('MY_')) return undefined;
  return key;
}

function getConfiguredDeepSeekKey(): string | undefined {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return undefined;
  return key;
}

function getConfiguredOpenAIKey(): string | undefined {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return undefined;
  return key;
}

function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured || SUPPORTED_GEMINI_MODELS[0];
}

function logAiEvent(payload: {
  requestId: string;
  endpoint: string;
  provider: string;
  model: string;
  action: string;
  durationMs: number;
  httpStatus: number;
  errorCode?: string;
}): void {
  const line = JSON.stringify({
    event: 'ai_request',
    timestamp: new Date().toISOString(),
    ...payload,
  });
  if (payload.httpStatus >= 400) {
    console.warn(line);
  } else {
    console.info(line);
  }
}

function classifyAiError(err: unknown, providerLabel: string): ClassifiedAiError {
  const raw = err instanceof Error ? err.message : String(err || 'AI request failed.');
  const safe = redactSensitiveText(raw);
  const statusFromErr =
    err instanceof AiProviderError
      ? err.status
      : typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : undefined;
  const codeFromErr = err instanceof AiProviderError ? err.code : undefined;

  if (codeFromErr === 'AI_NOT_CONFIGURED' || safe === 'AI_NOT_CONFIGURED') {
    return {
      httpStatus: 503,
      code: 'MISSING_PROVIDER_CONFIG',
      message: `${providerLabel} is not configured on the server. Add the provider API key in Vercel Environment Variables and redeploy.`,
    };
  }
  if (
    codeFromErr === 'TIMEOUT' ||
    safe.includes('AbortError') ||
    safe.toLowerCase().includes('timed out') ||
    safe.toLowerCase().includes('timeout')
  ) {
    return {
      httpStatus: 504,
      code: 'REQUEST_TIMEOUT',
      message: `${providerLabel} request timed out. Try a shorter prompt or retry shortly.`,
    };
  }
  if (
    statusFromErr === 401 ||
    safe.includes('API_KEY_INVALID') ||
    safe.includes('invalid_api_key') ||
    safe.includes('Incorrect API key') ||
    safe.includes('401')
  ) {
    return {
      httpStatus: 502,
      code: 'INVALID_PROVIDER_CREDENTIALS',
      message: `${providerLabel} credentials could not be verified. Check the API key configured in server environment variables.`,
    };
  }
  if (statusFromErr === 403 || safe.includes('PERMISSION_DENIED')) {
    return {
      httpStatus: 403,
      code: 'PERMISSION_DENIED',
      message: `${providerLabel} denied access for this request or API key.`,
    };
  }
  if (safe.toLowerCase().includes('insufficient_quota') || safe.toLowerCase().includes('quota exceeded')) {
    return {
      httpStatus: 429,
      code: 'PROVIDER_QUOTA_EXCEEDED',
      message: `${providerLabel} quota exceeded. Check billing or usage limits for this provider.`,
    };
  }
  if (statusFromErr === 429 || safe.includes('RESOURCE_EXHAUSTED') || safe.includes('429')) {
    return {
      httpStatus: 429,
      code: 'PROVIDER_RATE_LIMIT',
      message: `${providerLabel} rate limit reached. Please wait a moment and try again.`,
    };
  }
  if (
    statusFromErr === 502 ||
    statusFromErr === 503 ||
    statusFromErr === 504 ||
    safe.includes('UNAVAILABLE') ||
    safe.includes('high demand') ||
    safe.includes('overloaded') ||
    safe.includes('ECONNREFUSED') ||
    safe.includes('ENOTFOUND') ||
    safe.includes('fetch failed')
  ) {
    return {
      httpStatus: 503,
      code: 'PROVIDER_UNAVAILABLE',
      message: `${providerLabel} is temporarily unavailable or experiencing high demand. Please retry shortly.`,
    };
  }
  if (
    safe.toLowerCase().includes('empty response') ||
    safe.toLowerCase().includes('unexpected end of json') ||
    safe.toLowerCase().includes('invalid json')
  ) {
    return {
      httpStatus: 502,
      code: 'INVALID_SERVER_RESPONSE',
      message: `${providerLabel} returned an unexpected or empty response.`,
    };
  }
  return {
    httpStatus: 502,
    code: 'PROVIDER_UNAVAILABLE',
    message: `${providerLabel} request failed. Please try again shortly.`,
  };
}

function stripMarkdownCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  return match ? match[1].trim() : trimmed;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = stripMarkdownCodeFence(raw);
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        const sliced = JSON.parse(cleaned.slice(first, last + 1));
        return sliced && typeof sliced === 'object' && !Array.isArray(sliced)
          ? (sliced as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new AiProviderError(`${label} timed out after ${Math.round(ms / 1000)}s.`, { status: 504, code: 'TIMEOUT' }));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isSafeRelativePath(p: string): boolean {
  if (!p || p.length > 240) return false;
  if (p.startsWith('/') || p.startsWith('\\') || p.includes('\0')) return false;
  const segments = p.split('/');
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..' && !seg.includes('\\'));
}

function parseProviderOutput(raw: string, model: string, provider: string): AIAssistOutput {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AiProviderError('Empty response received from AI provider.', { status: 502 });
  }
  const parsed = extractJsonObject(trimmed);
  if (!parsed) {
    return {
      summary: 'AI response',
      explanation: trimmed,
      model,
      provider,
    };
  }

  const rawFiles = Array.isArray(parsed.generatedFiles) ? parsed.generatedFiles : undefined;
  const safeFiles = rawFiles
    ? rawFiles
        .filter(
          (f): f is { path: string; content: string } =>
            Boolean(f) &&
            typeof f === 'object' &&
            typeof (f as { path?: unknown }).path === 'string' &&
            isSafeRelativePath((f as { path: string }).path) &&
            typeof (f as { content?: unknown }).content === 'string'
        )
        .slice(0, 20)
    : undefined;

  const suggested =
    typeof parsed.suggestedCode === 'string' && parsed.suggestedCode.trim().length > 0
      ? parsed.suggestedCode
      : undefined;

  const notes = Array.isArray(parsed.notes)
    ? parsed.notes.filter((n): n is string => typeof n === 'string').slice(0, 6)
    : undefined;

  return {
    summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : 'Analysis complete',
    explanation: typeof parsed.explanation === 'string' ? parsed.explanation : '',
    suggestedCode: suggested,
    generatedFiles: safeFiles && safeFiles.length > 0 ? safeFiles : undefined,
    notes: notes && notes.length > 0 ? notes : undefined,
    model,
    provider,
  };
}

function buildAiPromptParts(input: AIAssistInput): { systemInstruction: string; userPrompt: string } {
  const isFullSite = input.action === 'generate-website';
  const systemInstruction = [
    'You are CodeLab AI, a senior Python software engineering and security architect embedded inside a browser-based coding IDE.',
    'Focus primarily on Python 3 development (PEP 8, type hints, docstrings, pytest/unittest, Pyodide compatibility) while also supporting coding-related HTML/CSS/JS/SQL UI components when explicitly requested.',
    'Be accurate, concise, security-conscious, and practical. Never invent APIs or pretend code ran when it did not.',
    isFullSite
      ? 'Generate a complete, responsive, accessible multi-file web project inside `generatedFiles` (typically index.html, styles.css, app.js). Every generated path must be a safe relative path.'
      : 'When modifying or generating code for the active file, return clean, complete, production-ready code inside `suggestedCode` without markdown code fences inside the JSON string.',
    input.action === 'generate-python'
      ? 'Write idiomatic PEP-8 Python 3 code compatible with standard library or Pyodide scientific wheels (numpy, pandas, matplotlib, sympy).'
      : '',
    input.action === 'debug-python'
      ? 'Diagnose Python tracebacks, indentation issues, NameError/TypeError/ValueError/KeyError, or Pyodide WASM constraints, explain the root cause clearly, and provide corrected Python 3 code in `suggestedCode`.'
      : '',
    input.action === 'component'
      ? 'Keep UI Component output strictly focused on clean, accessible coding-related developer interfaces.'
      : '',
    input.action === 'convert' && input.targetLanguage
      ? `Convert the provided code cleanly to idiomatic ${input.targetLanguage}, preserving behavior and edge-case handling, and place the full converted code in \`suggestedCode\`.`
      : '',
    'For read-only questions (`explain`, `bugs`, `explain-error`, `seo`, `accessibility`, `security`, `chat`), leave `suggestedCode` empty unless a concrete fix is helpful.',
  ]
    .filter(Boolean)
    .join(' ');

  const projectContext =
    input.projectFiles && input.projectFiles.length > 0
      ? `Project Files Context:\n${input.projectFiles
          .slice(0, 12)
          .map((f) => `--- ${f.path} (${f.language || 'text'}) ---\n${f.content.slice(0, 3500)}`)
          .join('\n\n')}`
      : '';

  const userParts = [
    `Action: ${input.action}`,
    input.language ? `Source Language: ${input.language}` : '',
    input.targetLanguage ? `Target Language: ${input.targetLanguage}` : '',
    input.fileName ? `Active File: ${input.fileName}` : '',
    `User Request: ${input.prompt}`,
    input.errorMessage ? `Compiler/Runtime Error:\n${input.errorMessage}` : '',
    input.code ? `Current File Content:\n${input.code}` : '',
    projectContext,
  ].filter(Boolean);

  return { systemInstruction, userPrompt: userParts.join('\n\n') };
}

class GeminiAIProvider implements AIProvider {
  readonly id = 'gemini';
  constructor(private readonly apiKeyOverride?: string) {}
  get model(): string {
    return getGeminiModel();
  }

  isConfigured(): boolean {
    return Boolean(this.apiKeyOverride || getConfiguredGeminiKey());
  }

  async generateJson(systemInstruction: string, userPrompt: string, schema: Record<string, unknown>, timeoutMs = 28_000): Promise<string> {
    const apiKey = this.apiKeyOverride || getConfiguredGeminiKey();
    if (!apiKey) throw new AiProviderError('AI_NOT_CONFIGURED', { code: 'AI_NOT_CONFIGURED' });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const activeModel = this.model;
    const callOnce = async () => {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: activeModel,
          input: userPrompt,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        }),
        timeoutMs,
        'Google Gemini'
      );
      return (interaction.output_text ?? '').trim();
    };

    try {
      return await callOnce();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
      if (isTransient) {
        await new Promise((r) => setTimeout(r, 800));
        return await callOnce();
      }
      throw err;
    }
  }

  async assist(input: AIAssistInput): Promise<AIAssistOutput> {
    const { systemInstruction, userPrompt } = buildAiPromptParts(input);
    const raw = await this.generateJson(systemInstruction, userPrompt, {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        explanation: { type: 'string' },
        suggestedCode: { type: 'string' },
        generatedFiles: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              content: { type: 'string' },
            },
            required: ['path', 'content'],
          },
        },
        notes: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['summary', 'explanation'],
    });
    return parseProviderOutput(raw, this.model, this.id);
  }
}

class ChatCompletionsProvider implements AIProvider {
  readonly id: string;
  private readonly apiKeyGetter: () => string | undefined;
  private readonly baseUrlGetter: () => string;
  private readonly modelGetter: () => string;
  private readonly label: string;

  constructor(opts: {
    id: string;
    label: string;
    apiKeyGetter: () => string | undefined;
    baseUrlGetter: () => string;
    modelGetter: () => string;
  }) {
    this.id = opts.id;
    this.label = opts.label;
    this.apiKeyGetter = opts.apiKeyGetter;
    this.baseUrlGetter = opts.baseUrlGetter;
    this.modelGetter = opts.modelGetter;
  }

  get model(): string {
    return this.modelGetter();
  }

  isConfigured(): boolean {
    return Boolean(this.apiKeyGetter());
  }

  async generateJson(systemInstruction: string, userPrompt: string, schemaHint: string, timeoutMs = 28_000): Promise<string> {
    const apiKey = this.apiKeyGetter();
    if (!apiKey) throw new AiProviderError('AI_NOT_CONFIGURED', { code: 'AI_NOT_CONFIGURED' });

    const baseUrl = this.baseUrlGetter().replace(/\/+$/, '');
    const activeModel = this.modelGetter();
    let res: globalThis.Response;
    try {
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: activeModel,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `${systemInstruction} ${schemaHint}`,
            },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Timeout') || msg.includes('Abort')) {
        throw new AiProviderError(`${this.label} timed out.`, { status: 504, code: 'TIMEOUT' });
      }
      throw new AiProviderError(`${this.label} network error: ${redactSensitiveText(msg)}`, { status: 503 });
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new AiProviderError(`${this.label} error (${res.status}): ${redactSensitiveText(txt.slice(0, 240))}`, {
        status: res.status,
      });
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim() || '';
    if (!raw) throw new AiProviderError(`Empty response from ${this.label}.`, { status: 502 });
    return raw;
  }

  async assist(input: AIAssistInput): Promise<AIAssistOutput> {
    const { systemInstruction, userPrompt } = buildAiPromptParts(input);
    const raw = await this.generateJson(
      systemInstruction,
      userPrompt,
      'Always respond with a valid JSON object containing keys: summary (string), explanation (string), optional suggestedCode (string), optional generatedFiles ([{path, content}]), optional notes ([string]).'
    );
    return parseProviderOutput(raw, this.model, this.id);
  }
}

const geminiProvider = new GeminiAIProvider();
const deepseekProvider = new ChatCompletionsProvider({
  id: 'deepseek',
  label: 'DeepSeek',
  apiKeyGetter: getConfiguredDeepSeekKey,
  baseUrlGetter: () => process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com',
  modelGetter: () => process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
});
const openaiProvider = new ChatCompletionsProvider({
  id: 'openai',
  label: 'OpenAI-compatible provider',
  apiKeyGetter: getConfiguredOpenAIKey,
  baseUrlGetter: () => process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1',
  modelGetter: () => process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
});

function getProviderLabel(id: string): string {
  if (id === 'gemini') return 'Google Gemini';
  if (id === 'deepseek') return 'DeepSeek';
  if (id === 'openai') return 'OpenAI-compatible provider';
  return 'AI provider';
}

function selectAiProvider(requested?: string, personalApiKey?: string): AIProvider {
  // Personal credentials are request-scoped: they are never written to process.env or persisted.
  const personalKey = personalApiKey?.trim();
  if (personalKey) {
    if (!requested || requested === 'auto' || requested === 'gemini') return new GeminiAIProvider(personalKey);
    if (requested === 'deepseek') return new ChatCompletionsProvider({
      id: 'deepseek', label: 'DeepSeek', apiKeyGetter: () => personalKey,
      baseUrlGetter: () => process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com',
      modelGetter: () => process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
    });
    if (requested === 'openai') return new ChatCompletionsProvider({
      id: 'openai', label: 'OpenAI-compatible provider', apiKeyGetter: () => personalKey,
      baseUrlGetter: () => process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1',
      modelGetter: () => process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    });
  }
  // Never silently switch when the caller explicitly requests a specific provider.
  if (requested === 'gemini') return geminiProvider;
  if (requested === 'deepseek') return deepseekProvider;
  if (requested === 'openai') return openaiProvider;

  if (geminiProvider.isConfigured()) return geminiProvider;
  if (deepseekProvider.isConfigured()) return deepseekProvider;
  if (openaiProvider.isConfigured()) return openaiProvider;
  return geminiProvider;
}

// --- Shareable Project Snapshot Store (Safe bounded store) ---
interface SharedFile {
  path: string;
  name: string;
  language: string;
  content: string;
}

interface SharedProject {
  id: string;
  name: string;
  description: string;
  entryHtmlPath?: string;
  files: SharedFile[];
  createdAt: number;
}

const MAX_SHARED_PROJECTS = 200;
const MAX_SHARED_PROJECT_BYTES = 512 * 1024;
const sharedProjects = new Map<string, SharedProject>();

// --- Zod Validation Schemas ---
const AiAssistSchema = z.object({
  action: z.enum(ALLOWED_ACTIONS).default('chat'),
  prompt: z.string().trim().min(1).max(4000),
  code: z.string().max(40_000).optional(),
  language: z.string().max(40).optional(),
  targetLanguage: z.string().max(40).optional(),
  fileName: z.string().max(160).optional(),
  errorMessage: z.string().max(4000).optional(),
  provider: z.enum(['auto', 'gemini', 'deepseek', 'openai']).optional(),
  apiKey: z.string().trim().min(1).max(512).optional(),
  projectFiles: z
    .array(
      z.object({
        path: z.string().max(200),
        language: z.string().max(40).optional(),
        content: z.string().max(12_000),
      })
    )
    .max(15)
    .optional(),
});

const UrlScanSchema = z.object({
  url: z.string().trim().min(4).max(2048),
});

const ProxyRequestSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  url: z.string().trim().min(4).max(2048),
  headers: z.record(z.string(), z.string()).optional(),
  body: z.string().max(100_000).optional(),
});

const GitHubCreateRepoSchema = z.object({
  name: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9._-]+$/),
  description: z.string().max(300).optional(),
  privateRepo: z.boolean().optional(),
});

const GitHubPushSchema = z.object({
  owner: z.string().trim().min(1).max(100),
  repo: z.string().trim().min(1).max(100),
  branch: z.string().trim().min(1).max(100).default('main'),
  message: z.string().trim().min(1).max(300),
  files: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(240),
        content: z.string().max(400_000),
      })
    )
    .min(1)
    .max(80),
});

const VercelDeploySchema = z.object({
  projectName: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  target: z.enum(['preview', 'production']).default('preview'),
  files: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(240),
        content: z.string().max(400_000),
      })
    )
    .min(1)
    .max(100),
});

function extractHeaderToken(req: Request, headerName: string): string | null {
  const raw = req.headers[headerName.toLowerCase()];
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim() || null;
  }
  return null;
}

// --- Express App Setup ---
export async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Serve public vendor modules (React ESM for sandboxed null-origin preview iframes)
  const vendorDir = path.resolve(ROOT_DIR, 'public', 'vendor');
  if (fs.existsSync(vendorDir)) {
    app.use(
      '/vendor',
      (_req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        next();
      },
      express.static(vendorDir)
    );
  }

  // Serve verified uploaded project screenshots safely (non-executable static assets)
  app.get('/uploads/screenshots/:fileName', (req: Request, res: Response) => {
    const fileName = String(req.params.fileName || '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(fileName)) {
      res.status(404).end();
      return;
    }
    const uploadsDir = templatesRepo.getUploadsDir();
    const resolved = path.resolve(uploadsDir, fileName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Allow larger JSON payload strictly for verified screenshot uploads, keep 1 MB cap elsewhere
  app.use('/api/admin/upload-screenshot', express.json({ limit: '6mb' }));
  app.use('/api', express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'codelab-ai',
      environment: IS_PROD ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const primary = selectAiProvider();
    const providers = [
      { id: geminiProvider.id, configured: geminiProvider.isConfigured(), model: geminiProvider.model },
      { id: deepseekProvider.id, configured: deepseekProvider.isConfigured(), model: deepseekProvider.model },
      { id: openaiProvider.id, configured: openaiProvider.isConfigured(), model: openaiProvider.model },
    ];
    res.json({
      configured: providers.some((p) => p.configured),
      provider: primary.id,
      model: primary.model,
      actions: ALLOWED_ACTIONS.filter((a) => a !== 'convert'),
      providers,
      envStatus: {
        GEMINI_API_KEY: geminiProvider.isConfigured(),
        DEEPSEEK_API_KEY: deepseekProvider.isConfigured(),
        OPENAI_API_KEY: openaiProvider.isConfigured(),
      },
    });
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    const requestId = crypto.randomUUID();
    const startedAt = Date.now();
    const parsed = AiAssistSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Invalid AI request payload.';
      logAiEvent({
        requestId,
        endpoint: '/api/ai/assist',
        provider: 'none',
        model: 'none',
        action: 'invalid',
        durationMs: Date.now() - startedAt,
        httpStatus: 400,
        errorCode: 'INVALID_REQUEST',
      });
      res.status(400).json({
        success: false,
        error: msg,
        code: 'INVALID_REQUEST',
        details: { code: 'INVALID_REQUEST', message: msg, category: 'INVALID_REQUEST', requestId },
      });
      return;
    }

    const provider = selectAiProvider(parsed.data.provider, parsed.data.apiKey);
    if (!provider.isConfigured()) {
      const isExplicit = parsed.data.provider && parsed.data.provider !== 'auto';
      const label = getProviderLabel(provider.id);
      const msg = isExplicit
        ? `${label} is not configured on the server. Set its API key in Vercel Environment Variables and redeploy.`
        : 'No server-side AI provider is currently configured. Set GEMINI_API_KEY, DEEPSEEK_API_KEY, or OPENAI_API_KEY in Vercel Environment Variables and redeploy. Local Python execution and developer tools continue to work.';
      logAiEvent({
        requestId,
        endpoint: '/api/ai/assist',
        provider: provider.id,
        model: provider.model,
        action: parsed.data.action,
        durationMs: Date.now() - startedAt,
        httpStatus: 503,
        errorCode: 'MISSING_PROVIDER_CONFIG',
      });
      res.status(503).json({
        success: false,
        error: msg,
        code: 'MISSING_PROVIDER_CONFIG',
        details: {
          code: 'MISSING_PROVIDER_CONFIG',
          message: msg,
          category: 'MISSING_PROVIDER_CONFIG',
          requestId,
          provider: provider.id,
        },
      });
      return;
    }

    try {
      const result = await provider.assist({
        action: parsed.data.action,
        prompt: parsed.data.prompt,
        code: parsed.data.code,
        language: parsed.data.language,
        targetLanguage: parsed.data.targetLanguage,
        fileName: parsed.data.fileName,
        errorMessage: parsed.data.errorMessage,
        projectFiles: parsed.data.projectFiles,
      });
      logAiEvent({
        requestId,
        endpoint: '/api/ai/assist',
        provider: result.provider,
        model: result.model,
        action: parsed.data.action,
        durationMs: Date.now() - startedAt,
        httpStatus: 200,
      });
      res.json({
        success: true,
        requestId,
        ...result,
        data: {
          content: result.explanation || result.summary,
          ...result,
        },
      });
    } catch (err: unknown) {
      const classified = classifyAiError(err, getProviderLabel(provider.id));
      logAiEvent({
        requestId,
        endpoint: '/api/ai/assist',
        provider: provider.id,
        model: provider.model,
        action: parsed.data.action,
        durationMs: Date.now() - startedAt,
        httpStatus: classified.httpStatus,
        errorCode: classified.code,
      });
      res.status(classified.httpStatus).json({
        success: false,
        error: classified.message,
        code: classified.code,
        details: {
          code: classified.code,
          message: classified.message,
          category: classified.code,
          requestId,
          provider: provider.id,
        },
      });
    }
  });

  // --- CodeLab Academy Personal AI Tutor Endpoint (Server-Side Only) ---
  const AcademyTutorSchema = z.object({
    action: z
      .enum([
        'explain-concept',
        'teach-hinglish',
        'give-example',
        'explain-error',
        'explain-code',
        'give-hint',
        'generate-practice',
        'recommend-next',
        'freeform',
      ])
      .default('freeform'),
    teachingLanguage: z.enum(['en', 'hinglish']).default('en'),
    languageId: z.string().trim().min(1).max(30),
    lessonTitle: z.string().trim().max(160).optional(),
    prompt: z.string().trim().min(1).max(2000),
    code: z.string().max(20_000).optional(),
    errorMessage: z.string().max(3000).optional(),
    completedLessonsCount: z.number().int().min(0).max(500).optional(),
    revealSolution: z.boolean().optional(),
    provider: z.enum(['auto', 'gemini', 'deepseek', 'openai']).optional(),
  });

  app.post('/api/academy/tutor', async (req: Request, res: Response) => {
    const requestId = crypto.randomUUID();
    const startedAt = Date.now();
    const parsed = AcademyTutorSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Invalid tutor request.';
      res.status(400).json({
        success: false,
        error: msg,
        code: 'INVALID_REQUEST',
        details: { code: 'INVALID_REQUEST', message: msg, category: 'INVALID_REQUEST', requestId },
      });
      return;
    }

    const input = parsed.data;
    const provider = selectAiProvider(input.provider);
    if (!provider.isConfigured()) {
      const msg =
        'CodeLab Academy AI Tutor requires GEMINI_API_KEY, DEEPSEEK_API_KEY, or OPENAI_API_KEY configured in server environment variables. Lessons, examples, and local Python execution continue to work.';
      logAiEvent({
        requestId,
        endpoint: '/api/academy/tutor',
        provider: provider.id,
        model: provider.model,
        action: input.action,
        durationMs: Date.now() - startedAt,
        httpStatus: 503,
        errorCode: 'MISSING_PROVIDER_CONFIG',
      });
      res.status(503).json({
        success: false,
        error: msg,
        code: 'MISSING_PROVIDER_CONFIG',
        details: { code: 'MISSING_PROVIDER_CONFIG', message: msg, category: 'MISSING_PROVIDER_CONFIG', requestId },
      });
      return;
    }

    const isHinglish = input.teachingLanguage === 'hinglish' || input.action === 'teach-hinglish';
    const systemInstruction = [
      'You are CodeLab Academy Personal Tutor, a warm, patient, beginner-first Python programming mentor.',
      isHinglish
        ? 'Teach primarily in natural conversational Hinglish (everyday Hindi words written clearly in the English/Roman script mixed with simple technical terms, e.g., "Variables ek box ki tarah hote hain jisme aap data store karte ho").'
        : 'Teach in clear, jargon-free, friendly English. Explain every technical word the first time it appears.',
      'Adapt depth to an absolute beginner unless the learner asks an advanced question.',
      !input.revealSolution
        ? 'CRITICAL PEDAGOGICAL RULE: If the learner asks about an exercise or requests a hint (`give-hint`), guide them step by step with a small clue and a guiding question—do NOT dump the complete exercise solution immediately.'
        : 'The learner explicitly asked for a worked demonstration; explain why each step works clearly.',
      'Never fabricate runtime execution results.',
      'Return valid JSON matching the schema: { summary, explanation, analogy, guidingQuestion, hint, suggestedCode }.',
    ].join(' ');

    const userPrompt = [
      `Action: ${input.action}`,
      `Course Language: ${input.languageId}`,
      input.lessonTitle ? `Current Lesson: ${input.lessonTitle}` : '',
      typeof input.completedLessonsCount === 'number'
        ? `Completed Lessons Count: ${input.completedLessonsCount}`
        : '',
      `Learner Question / Request: ${input.prompt}`,
      input.errorMessage ? `Error Output:\n${input.errorMessage}` : '',
      input.code ? `Current Code:\n${input.code}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      let raw: string;
      if (provider instanceof GeminiAIProvider) {
        raw = await provider.generateJson(systemInstruction, userPrompt, {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            explanation: { type: 'string' },
            analogy: { type: 'string' },
            guidingQuestion: { type: 'string' },
            hint: { type: 'string' },
            suggestedCode: { type: 'string' },
          },
          required: ['summary', 'explanation'],
        }, 24_000);
      } else {
        raw = await (provider as ChatCompletionsProvider).generateJson(
          systemInstruction,
          userPrompt,
          'Respond strictly with a JSON object containing keys: summary, explanation, optional analogy, optional guidingQuestion, optional hint, optional suggestedCode.',
          24_000
        );
      }

      const obj = extractJsonObject(raw) || { summary: 'Tutor guidance', explanation: raw };
      const payload = {
        summary: typeof obj.summary === 'string' && obj.summary.trim() ? obj.summary.trim() : 'Tutor guidance',
        explanation: typeof obj.explanation === 'string' ? obj.explanation : raw,
        analogy: typeof obj.analogy === 'string' && obj.analogy.trim() ? obj.analogy : undefined,
        guidingQuestion:
          typeof obj.guidingQuestion === 'string' && obj.guidingQuestion.trim()
            ? obj.guidingQuestion
            : undefined,
        hint: typeof obj.hint === 'string' && obj.hint.trim() ? obj.hint : undefined,
        suggestedCode:
          typeof obj.suggestedCode === 'string' && obj.suggestedCode.trim() ? obj.suggestedCode : undefined,
        model: provider.model,
        provider: provider.id,
      };
      logAiEvent({
        requestId,
        endpoint: '/api/academy/tutor',
        provider: provider.id,
        model: provider.model,
        action: input.action,
        durationMs: Date.now() - startedAt,
        httpStatus: 200,
      });
      res.json({
        success: true,
        requestId,
        ...payload,
        data: { content: payload.explanation, ...payload },
      });
    } catch (err: unknown) {
      const classified = classifyAiError(err, getProviderLabel(provider.id));
      logAiEvent({
        requestId,
        endpoint: '/api/academy/tutor',
        provider: provider.id,
        model: provider.model,
        action: input.action,
        durationMs: Date.now() - startedAt,
        httpStatus: classified.httpStatus,
        errorCode: classified.code,
      });
      res.status(classified.httpStatus).json({
        success: false,
        error: classified.message,
        code: classified.code,
        details: {
          code: classified.code,
          message: classified.message,
          category: classified.code,
          requestId,
          provider: provider.id,
        },
      });
    }
  });

  // --- Live Website Security, Header, Performance & SEO URL Scanner (SSRF-safe) ---
  app.post('/api/scan/url', async (req: Request, res: Response) => {
    const parsed = UrlScanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid HTTP or HTTPS URL.' });
      return;
    }

    try {
      const targetUrl = await validateSafePublicUrl(parsed.data.url);
      const start = performance.now();
      const upstream = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'CodeLab-AI-Audit/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      const ttfbMs = Math.round(performance.now() - start);
      const text = (await upstream.text()).slice(0, 512_000);
      const totalMs = Math.round(performance.now() - start);

      const headerNames = [
        'strict-transport-security',
        'content-security-policy',
        'x-frame-options',
        'x-content-type-options',
        'referrer-policy',
        'permissions-policy',
        'access-control-allow-origin',
        'cache-control',
        'content-encoding',
      ];
      const headers: Record<string, string | null> = {};
      for (const h of headerNames) {
        headers[h] = upstream.headers.get(h);
      }

      const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text);
      const descMatch = /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i.exec(text);
      const canonicalMatch = /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["'][^>]*>/i.exec(text);
      const ogTitleMatch = /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["'][^>]*>/i.exec(text);
      const langMatch = /<html[^>]*lang=["']([^"']+)["']/i.exec(text);
      const h1Count = (text.match(/<h1\b/gi) || []).length;
      const jsonLdCount = (text.match(/type=["']application\/ld\+json["']/gi) || []).length;
      const imgTags = text.match(/<img\b[^>]*>/gi) || [];
      const imgMissingAlt = imgTags.filter((tag) => !/\balt\s*=/i.test(tag)).length;
      const scriptCount = (text.match(/<script\b/gi) || []).length;

      res.json({
        url: targetUrl.toString(),
        finalProtocol: targetUrl.protocol,
        https: targetUrl.protocol === 'https:',
        status: upstream.status,
        redirectLocation: upstream.headers.get('location'),
        timing: { ttfbMs, totalMs },
        bytes: Buffer.byteLength(text, 'utf8'),
        headers,
        seo: {
          title: titleMatch?.[1]?.trim() || null,
          description: descMatch?.[1]?.trim() || null,
          canonical: canonicalMatch?.[1]?.trim() || null,
          ogTitle: ogTitleMatch?.[1]?.trim() || null,
          htmlLang: langMatch?.[1]?.trim() || null,
          h1Count,
          jsonLdCount,
          imgCount: imgTags.length,
          imgMissingAlt,
          scriptCount,
        },
      });
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Unable to scan URL.'),
      });
    }
  });

  // --- SSRF-Safe HTTP Proxy for API Playground ---
  app.post('/api/proxy', async (req: Request, res: Response) => {
    const parsed = ProxyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid proxy request.' });
      return;
    }

    try {
      const targetUrl = await validateSafePublicUrl(parsed.data.url);
      const forbiddenHeaders = new Set(['host', 'connection', 'content-length', 'cookie']);
      const safeHeaders: Record<string, string> = {};
      if (parsed.data.headers) {
        for (const [k, v] of Object.entries(parsed.data.headers)) {
          if (!forbiddenHeaders.has(k.toLowerCase())) {
            safeHeaders[k] = v;
          }
        }
      }

      const start = performance.now();
      const upstream = await fetch(targetUrl.toString(), {
        method: parsed.data.method,
        headers: safeHeaders,
        body: parsed.data.method !== 'GET' ? parsed.data.body : undefined,
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
      const text = (await upstream.text()).slice(0, 512_000);
      const durationMs = Math.round(performance.now() - start);

      const resHeaders: Record<string, string> = {};
      upstream.headers.forEach((v, k) => {
        resHeaders[k] = v;
      });

      res.json({
        status: upstream.status,
        durationMs,
        headers: resHeaders,
        body: text,
      });
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Proxy request failed.'),
      });
    }
  });

  // --- GitHub OAuth + Git API Proxy (Tokens stay strictly in client memory / headers) ---
  app.get('/api/github/status', (_req: Request, res: Response) => {
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
    res.json({
      oauthConfigured: Boolean(clientId && clientSecret),
    });
  });

  app.get('/api/github/oauth-url', (req: Request, res: Response) => {
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    if (!clientId || !process.env.GITHUB_CLIENT_SECRET?.trim()) {
      res.status(503).json({
        error: 'GitHub OAuth app credentials (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) are not configured on the server. Use a fine-grained Personal Access Token in memory instead.',
      });
      return;
    }
    const appUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const state = crypto.randomBytes(12).toString('hex');
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${appUrl}/auth/github/callback`,
      scope: 'repo read:user',
      state,
    });
    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  app.get('/auth/github/callback', async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();

    if (!code || !clientId || !clientSecret) {
      res.status(400).send('<p>GitHub OAuth configuration or authorization code missing.</p>');
      return;
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
      if (!tokenData.access_token) {
        res.status(400).send(`<p>GitHub OAuth error: ${tokenData.error_description || 'Token exchange failed.'}</p>`);
        return;
      }

      const payloadJson = JSON.stringify({
        type: 'CODELAB_GITHUB_OAUTH',
        token: tokenData.access_token,
      });

      res.send(`<!DOCTYPE html>
<html><body><p>Authentication complete. Closing window...</p>
<script>
if (window.opener) {
  window.opener.postMessage(${payloadJson}, window.location.origin);
  window.close();
}
</script></body></html>`);
    } catch {
      res.status(500).send('<p>Failed to complete GitHub OAuth exchange.</p>');
    }
  });

  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-github-token');
    if (!token) {
      res.status(401).json({ error: 'GitHub token required in X-GitHub-Token header.' });
      return;
    }

    try {
      const [userRes, reposRes] = await Promise.all([
        fetch('https://api.github.com/user', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'CodeLab-AI' },
        }),
        fetch('https://api.github.com/user/repos?sort=updated&per_page=30', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'CodeLab-AI' },
        }),
      ]);
      if (!userRes.ok || !reposRes.ok) {
        res.status(userRes.status === 401 ? 401 : 502).json({ error: 'GitHub authentication or API lookup failed.' });
        return;
      }
      const user = (await userRes.json()) as { login: string; avatar_url?: string };
      const repos = (await reposRes.json()) as Array<Record<string, unknown>>;
      res.json({
        user: { login: user.login, avatarUrl: user.avatar_url },
        repos: repos.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          private: r.private,
          defaultBranch: r.default_branch,
          htmlUrl: r.html_url,
          updatedAt: r.updated_at,
        })),
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'GitHub request failed.') });
    }
  });

  app.get('/api/github/repo/files', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-github-token');
    const owner = String(req.query.owner || '').trim();
    const repo = String(req.query.repo || '').trim();
    const branch = String(req.query.branch || 'main').trim();
    if (!token || !/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
      res.status(400).json({ error: 'Valid GitHub token, owner, and repo are required.' });
      return;
    }

    try {
      const ghHeaders = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CodeLab-AI',
      };
      const [treeRes, commitsRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers: ghHeaders }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=10`, { headers: ghHeaders }),
      ]);
      if (!treeRes.ok) {
        res.status(treeRes.status).json({ error: 'Could not read repository file tree.' });
        return;
      }
      const treeData = (await treeRes.json()) as { tree?: Array<{ path: string; type: string; size?: number; sha: string }> };
      const blobs = (treeData.tree || [])
        .filter((item) => item.type === 'blob' && isSafeRelativePath(item.path) && (item.size ?? 0) < 180_000)
        .filter((item) => !/\.(png|jpe?g|gif|webp|ico|woff2?|pdf|zip|exe)$/i.test(item.path))
        .slice(0, 45);

      const files: Array<{ path: string; content: string }> = [];
      for (const blob of blobs) {
        const blobRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs/${blob.sha}`, { headers: ghHeaders });
        if (!blobRes.ok) continue;
        const blobJson = (await blobRes.json()) as { content?: string; encoding?: string };
        if (blobJson.encoding === 'base64' && blobJson.content) {
          const decoded = Buffer.from(blobJson.content.replace(/\n/g, ''), 'base64').toString('utf8');
          if (!decoded.includes('\0')) {
            files.push({ path: blob.path, content: decoded });
          }
        }
      }

      const commits = commitsRes.ok
        ? ((await commitsRes.json()) as Array<{ sha: string; commit: { message: string; author?: { date?: string; name?: string } } }>).map((c) => ({
            sha: c.sha.slice(0, 7),
            message: c.commit.message.split('\n')[0],
            author: c.commit.author?.name || 'unknown',
            date: c.commit.author?.date || '',
          }))
        : [];

      res.json({ files, commits });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to fetch repo files.') });
    }
  });

  app.post('/api/github/repos', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-github-token');
    if (!token) {
      res.status(401).json({ error: 'GitHub token required.' });
      return;
    }
    const parsed = GitHubCreateRepoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid repository parameters.' });
      return;
    }

    try {
      const ghRes = await fetch('https://api.github.com/user/repos', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'CodeLab-AI',
        },
        body: JSON.stringify({
          name: parsed.data.name,
          description: parsed.data.description || 'Created with CodeLab AI',
          private: Boolean(parsed.data.privateRepo),
          auto_init: true,
        }),
      });
      const data = (await ghRes.json()) as Record<string, unknown>;
      if (!ghRes.ok) {
        res.status(ghRes.status).json({ error: String(data.message || 'Could not create repository.') });
        return;
      }
      res.status(201).json({
        name: data.name,
        fullName: data.full_name,
        defaultBranch: data.default_branch,
        htmlUrl: data.html_url,
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'GitHub API error.') });
    }
  });

  app.post('/api/github/push', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-github-token');
    if (!token) {
      res.status(401).json({ error: 'GitHub token required.' });
      return;
    }
    const parsed = GitHubPushSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid push payload.' });
      return;
    }

    const { owner, repo, branch, message, files } = parsed.data;
    if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo) || files.some((f) => !isSafeRelativePath(f.path))) {
      res.status(400).json({ error: 'Invalid repository or file paths.' });
      return;
    }

    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'CodeLab-AI',
    };

    try {
      const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`, {
        headers: ghHeaders,
      });
      if (!refRes.ok) {
        res.status(refRes.status).json({ error: `Branch "${branch}" not found on ${owner}/${repo}.` });
        return;
      }
      const refJson = (await refRes.json()) as { object: { sha: string } };
      const headSha = refJson.object.sha;

      const commitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits/${headSha}`, {
        headers: ghHeaders,
      });
      const commitJson = (await commitRes.json()) as { tree: { sha: string } };

      const treeEntries = [];
      for (const f of files) {
        const blobRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs`, {
          method: 'POST',
          headers: ghHeaders,
          body: JSON.stringify({ content: f.content, encoding: 'utf-8' }),
        });
        const blobJson = (await blobRes.json()) as { sha: string };
        treeEntries.push({ path: f.path, mode: '100644', type: 'blob', sha: blobJson.sha });
      }

      const newTreeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({ base_tree: commitJson.tree.sha, tree: treeEntries }),
      });
      const newTree = (await newTreeRes.json()) as { sha: string };

      const newCommitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({ message, tree: newTree.sha, parents: [headSha] }),
      });
      const newCommit = (await newCommitRes.json()) as { sha: string; html_url?: string };

      const updateRefRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
        {
          method: 'PATCH',
          headers: ghHeaders,
          body: JSON.stringify({ sha: newCommit.sha }),
        }
      );
      if (!updateRefRes.ok) {
        res.status(updateRefRes.status).json({ error: 'Failed to update branch ref on GitHub.' });
        return;
      }

      res.json({
        sha: newCommit.sha.slice(0, 7),
        commitUrl: newCommit.html_url || `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
        filesPushed: files.length,
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'GitHub push failed.') });
    }
  });

  // --- Vercel Deployment Adapter (User-authorized X-Vercel-Token) ---
  app.get('/api/deploy/vercel/projects', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-vercel-token');
    if (!token) {
      res.status(401).json({ error: 'Vercel API token required in X-Vercel-Token header.' });
      return;
    }

    try {
      const vRes = await fetch('https://api.vercel.com/v9/projects?limit=20', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await vRes.json()) as { projects?: Array<Record<string, unknown>>; error?: { message?: string } };
      if (!vRes.ok) {
        res.status(vRes.status).json({ error: data.error?.message || 'Vercel projects lookup failed.' });
        return;
      }
      res.json({
        projects: (data.projects || []).map((p) => ({
          id: p.id,
          name: p.name,
          framework: p.framework,
          updatedAt: p.updatedAt,
        })),
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'Vercel API error.') });
    }
  });

  app.post('/api/deploy/vercel/deploy', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-vercel-token');
    if (!token) {
      res.status(401).json({ error: 'Vercel API token required.' });
      return;
    }
    const parsed = VercelDeploySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deployment payload.' });
      return;
    }
    if (parsed.data.files.some((f) => !isSafeRelativePath(f.path))) {
      res.status(400).json({ error: 'Unsafe file path detected.' });
      return;
    }

    try {
      const vRes = await fetch('https://api.vercel.com/v13/deployments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: parsed.data.projectName,
          target: parsed.data.target === 'production' ? 'production' : undefined,
          files: parsed.data.files.map((f) => ({
            file: f.path,
            data: f.content,
          })),
          projectSettings: {
            framework: null,
          },
        }),
      });
      const data = (await vRes.json()) as Record<string, unknown>;
      if (!vRes.ok) {
        const errObj = data.error as { message?: string } | undefined;
        res.status(vRes.status).json({ error: errObj?.message || 'Vercel deployment failed.' });
        return;
      }

      res.status(201).json({
        id: data.id,
        url: data.url ? `https://${data.url}` : null,
        inspectorUrl: data.inspectorUrl || null,
        readyState: data.readyState || data.status || 'QUEUED',
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'Vercel deployment request failed.') });
    }
  });

  app.get('/api/deploy/vercel/deployments/:id', async (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-vercel-token');
    const id = String(req.params.id || '').trim();
    if (!token || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Valid deployment ID and Vercel token required.' });
      return;
    }

    try {
      const [depRes, eventsRes] = await Promise.all([
        fetch(`https://api.vercel.com/v13/deployments/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`https://api.vercel.com/v3/deployments/${id}/events`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const depData = (await depRes.json()) as Record<string, unknown>;
      if (!depRes.ok) {
        res.status(depRes.status).json({ error: 'Unable to fetch deployment status.' });
        return;
      }
      const eventsRaw = eventsRes.ok ? ((await eventsRes.json()) as Array<{ text?: string; created?: number }>) : [];
      const logs = Array.isArray(eventsRaw)
        ? eventsRaw
            .map((ev) => ev.text)
            .filter((t): t is string => Boolean(t))
            .slice(-30)
        : [];

      res.json({
        id: depData.id,
        readyState: depData.readyState,
        url: depData.url ? `https://${depData.url}` : null,
        inspectorUrl: depData.inspectorUrl || null,
        logs,
      });
    } catch (err: unknown) {
      res.status(502).json({ error: redactSensitiveText(err instanceof Error ? err.message : 'Unable to poll deployment.') });
    }
  });

  // --- Shareable Project Snapshot Endpoints ---
  app.post('/api/share', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid project payload.' });
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '';
    const entryHtmlPath = typeof body.entryHtmlPath === 'string' ? body.entryHtmlPath.trim().slice(0, 240) : undefined;
    const rawFiles = Array.isArray(body.files) ? body.files : [];

    if (!name || rawFiles.length === 0 || rawFiles.length > 60) {
      res.status(400).json({ error: 'Project must include a name and between 1 and 60 files.' });
      return;
    }

    let totalBytes = 0;
    const sanitizedFiles: SharedFile[] = [];
    for (const item of rawFiles) {
      if (!item || typeof item !== 'object') {
        res.status(400).json({ error: 'Malformed file entry.' });
        return;
      }
      const f = item as Record<string, unknown>;
      const filePath = typeof f.path === 'string' ? f.path.trim() : '';
      const fileName = typeof f.name === 'string' ? f.name.trim().slice(0, 120) : '';
      const language = typeof f.language === 'string' ? f.language.trim().slice(0, 40) : 'plaintext';
      const content = typeof f.content === 'string' ? f.content : '';

      if (!isSafeRelativePath(filePath) || !fileName) {
        res.status(400).json({ error: `Invalid file path: ${filePath}` });
        return;
      }
      totalBytes += Buffer.byteLength(content, 'utf8');
      if (totalBytes > MAX_SHARED_PROJECT_BYTES) {
        res.status(413).json({ error: 'Shared project exceeds the 512 KB snapshot limit.' });
        return;
      }
      sanitizedFiles.push({ path: filePath, name: fileName, language, content });
    }

    if (sharedProjects.size >= MAX_SHARED_PROJECTS) {
      const oldestKey = sharedProjects.keys().next().value;
      if (oldestKey) sharedProjects.delete(oldestKey);
    }

    const id = crypto.randomBytes(8).toString('hex');
    sharedProjects.set(id, {
      id,
      name,
      description,
      entryHtmlPath: entryHtmlPath && isSafeRelativePath(entryHtmlPath) ? entryHtmlPath : undefined,
      files: sanitizedFiles,
      createdAt: Date.now(),
    });

    res.status(201).json({
      id,
      urlPath: `/?share=${id}`,
    });
  });

  app.get('/api/share/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!/^[a-f0-9]{16}$/.test(id)) {
      res.status(400).json({ error: 'Invalid share identifier.' });
      return;
    }
    const project = sharedProjects.get(id);
    if (!project) {
      res.status(404).json({ error: 'Shared project snapshot not found or expired.' });
      return;
    }
    res.json({ project });
  });

  // --- Public Project Templates Library APIs ---
  app.get('/api/templates', async (req: Request, res: Response) => {
    try {
      const result = await templatesRepo.queryProjects(
        {
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          category: typeof req.query.category === 'string' ? req.query.category : undefined,
          technology: typeof req.query.technology === 'string' ? req.query.technology : undefined,
          sort:
            req.query.sort === 'oldest' || req.query.sort === 'popular' || req.query.sort === 'latest'
              ? req.query.sort
              : 'latest',
          page: req.query.page ? Number(req.query.page) : 1,
          limit: req.query.limit ? Number(req.query.limit) : 12,
        },
        false
      );
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to load published templates.'),
      });
    }
  });

  app.get('/api/templates/:slug', async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const project = await templatesRepo.getProjectBySlug(slug, false);
      if (!project) {
        res.status(404).json({ error: 'Published project template not found.' });
        return;
      }
      res.json({ project });
    } catch (err: unknown) {
      res.status(500).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to load project template.'),
      });
    }
  });

  app.post('/api/templates/:slug/track', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const metric = req.body?.metric === 'copy' ? 'copy' : req.body?.metric === 'view' ? 'view' : null;
    if (!metric) {
      res.status(400).json({ error: 'Invalid metric type.' });
      return;
    }
    try {
      await templatesRepo.trackMetric(slug, metric);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to record metric.' });
    }
  });

  // --- Protected Admin Authorization & Project Publisher APIs ---
  const resolveAdminCaller = async (req: Request): Promise<{ ok: boolean; label: string }> => {
    const token = extractHeaderToken(req, 'x-admin-token');
    if (!token) return { ok: false, label: '' };
    const session = templatesRepo.verifySessionToken(token);
    if (session) return { ok: true, label: session.sub };
    return templatesRepo.verifySupabaseAdminToken(token);
  };

  const requireAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const caller = await resolveAdminCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Administrator authorization required.' });
      return;
    }
    (req as Request & { adminLabel?: string }).adminLabel = caller.label;
    next();
  };

  app.get('/api/admin/status', async (req: Request, res: Response) => {
    const status = templatesRepo.getAdminConfigStatus();
    const caller = await resolveAdminCaller(req);
    res.json({
      ...status,
      authenticated: caller.ok,
      adminLabel: caller.ok ? caller.label : null,
    });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const schema = z.object({
      password: z.string().min(8).max(128),
      label: z.string().trim().max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password must be at least 8 characters.' });
      return;
    }
    try {
      templatesRepo.setupFirstRunAdmin(parsed.data.password, parsed.data.label);
      const token = templatesRepo.issueSessionToken(parsed.data.label || 'CodeLab Admin');
      res.status(201).json({ token, adminLabel: parsed.data.label || 'CodeLab Admin' });
    } catch (err: unknown) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Admin setup unavailable.' });
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const schema = z.object({
      password: z.string().min(1).max(128).optional(),
      supabaseAccessToken: z.string().min(10).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide an administrator password or verified Supabase session.' });
      return;
    }

    if (parsed.data.supabaseAccessToken) {
      const check = await templatesRepo.verifySupabaseAdminToken(parsed.data.supabaseAccessToken);
      if (!check.ok) {
        res.status(403).json({ error: 'This account does not have administrator privileges.' });
        return;
      }
      const token = templatesRepo.issueSessionToken(check.label);
      res.json({ token, adminLabel: check.label });
      return;
    }

    if (!parsed.data.password) {
      res.status(400).json({ error: 'Administrator password is required.' });
      return;
    }

    const status = templatesRepo.getAdminConfigStatus();
    if (status.needsSetup) {
      res.status(409).json({ error: 'Administrator password has not been claimed yet. Complete first-run setup first.' });
      return;
    }

    const result = templatesRepo.verifyAdminPassword(parsed.data.password);
    if (!result.ok) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = templatesRepo.issueSessionToken(result.label);
    res.json({ token, adminLabel: result.label });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractHeaderToken(req, 'x-admin-token');
    templatesRepo.revokeSessionToken(token);
    res.json({ ok: true });
  });

  app.get('/api/admin/projects', requireAdmin, async (req: Request, res: Response) => {
    try {
      const result = await templatesRepo.queryProjects(
        {
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          category: typeof req.query.category === 'string' ? req.query.category : undefined,
          status:
            req.query.status === 'draft' || req.query.status === 'published' ? req.query.status : 'all',
          sort: 'latest',
          page: req.query.page ? Number(req.query.page) : 1,
          limit: req.query.limit ? Number(req.query.limit) : 50,
        },
        true
      );
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to list admin projects.'),
      });
    }
  });

  app.get('/api/admin/projects/:slug', requireAdmin, async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const project = await templatesRepo.getProjectBySlug(slug, true);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json({ project });
    } catch (err: unknown) {
      res.status(500).json({ error: 'Failed to load project.' });
    }
  });

  app.post('/api/admin/projects', requireAdmin, async (req: Request, res: Response) => {
    try {
      const adminLabel = (req as Request & { adminLabel?: string }).adminLabel || 'CodeLab Admin';
      const created = await templatesRepo.createProject(req.body, adminLabel);
      res.status(201).json({ project: created });
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to create project.'),
      });
    }
  });

  app.put('/api/admin/projects/:id', requireAdmin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const updated = await templatesRepo.updateProject(id, req.body);
      res.json({ project: updated });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update project.';
      res.status(msg.includes('not found') ? 404 : 400).json({ error: redactSensitiveText(msg) });
    }
  });

  app.post('/api/admin/projects/:id/duplicate', requireAdmin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const duplicated = await templatesRepo.duplicateProject(id);
      res.status(201).json({ project: duplicated });
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to duplicate project.'),
      });
    }
  });

  app.delete('/api/admin/projects/:id', requireAdmin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      await templatesRepo.deleteProject(id);
      res.json({ ok: true });
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Failed to delete project.'),
      });
    }
  });

  app.post('/api/admin/upload-screenshot', requireAdmin, async (req: Request, res: Response) => {
    const schema = z.object({
      dataUrl: z.string().min(20).max(5_500_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid PNG, JPEG, or WEBP screenshot under 3 MB.' });
      return;
    }
    try {
      const uploaded = await templatesRepo.saveScreenshot(parsed.data.dataUrl);
      res.status(201).json(uploaded);
    } catch (err: unknown) {
      res.status(400).json({
        error: redactSensitiveText(err instanceof Error ? err.message : 'Screenshot upload failed.'),
      });
    }
  });

  // Isolated New-Tab Standalone Preview Shell (published projects only; opaque null-origin iframe)
  app.get('/preview/templates/:slug', async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const project = await templatesRepo.getProjectBySlug(slug, false);
      if (!project) {
        res
          .status(404)
          .type('text/html')
          .send('<!doctype html><html><body style="font-family:system-ui;padding:32px;background:#050B16;color:#f1f5f9;"><h1>Preview Not Found</h1><p>This project is unavailable or not published.</p></body></html>');
        return;
      }
      const html = buildIsolatedNewTabShellHtml({
        title: project.title,
        htmlCode: project.htmlCode,
        cssCode: project.cssCode,
        jsCode: project.jsCode,
      });
      res
        .setHeader('X-Robots-Tag', 'noindex, nofollow')
        .setHeader('Referrer-Policy', 'no-referrer')
        .setHeader('X-Content-Type-Options', 'nosniff')
        .setHeader('Content-Security-Policy', "object-src 'none'; base-uri 'none';")
        .type('text/html')
        .send(html);
    } catch {
      res.status(500).type('text/plain').send('Failed to load project preview.');
    }
  });

  // Dynamic SEO Sitemap & Robots excluding /admin
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nAllow: /templates\nDisallow: /admin/\nDisallow: /preview/\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    try {
      const published = await templatesRepo.queryProjects({ limit: 60 }, false);
      const staticUrls = ['/', '/templates'];
      const projectUrls = published.items.map((p) => `/templates/${p.slug}`);
      const allUrls = [...staticUrls, ...projectUrls];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls
        .map((u) => `  <url>\n    <loc>${baseUrl}${u}</loc>\n  </url>`)
        .join('\n')}\n</urlset>\n`;
      res.type('application/xml').send(xml);
    } catch {
      res.status(500).type('text/plain').send('Unable to generate sitemap');
    }
  });

  // --- Isolated Linux Sandbox Terminal Endpoints (E2B microVMs) ---
  const sandboxCreateBuckets = new Map<string, number[]>();
  const sandboxCreateLimiter = (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || 'unknown';
    const now = Date.now();
    const recent = (sandboxCreateBuckets.get(ip) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= 10) {
      res.status(429).json({
        error: 'Too many sandbox creation requests. Please wait a minute before starting another sandbox.',
      });
      return;
    }
    recent.push(now);
    sandboxCreateBuckets.set(ip, recent);
    next();
  };

  const requireSandboxOwner = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const token = extractHeaderToken(req, 'x-sandbox-token');
    const payload = verifySandboxToken(token);
    const sid = String(req.params.id || '').trim();
    if (!payload || !sid || payload.sid !== sid) {
      res.status(401).json({ error: 'Valid sandbox session token required.' });
      return;
    }

    const owner = await resolveSandboxOwnerKey({
      supabaseAccessToken: extractHeaderToken(req, 'x-supabase-token'),
      clientSessionId:
        typeof req.headers['x-sandbox-client-id'] === 'string'
          ? req.headers['x-sandbox-client-id']
          : null,
    });
    if (!owner || owner.ownerKey !== payload.ownerKey) {
      res.status(403).json({ error: 'Sandbox session does not belong to the active caller.' });
      return;
    }

    (req as Request & { sandboxPayload?: SandboxTokenPayload }).sandboxPayload = payload;
    next();
  };

  const SandboxFileSchema = z.object({
    path: z.string().trim().min(1).max(240),
    content: z.string().max(400_000),
  });

  app.get('/api/sandbox/status', (_req: Request, res: Response) => {
    res.json(getSandboxStatusInfo());
  });

  app.post('/api/sandbox/sessions', sandboxCreateLimiter, async (req: Request, res: Response) => {
    const schema = z.object({
      label: z.string().trim().max(40).optional(),
      cols: z.number().int().min(40).max(240).optional(),
      rows: z.number().int().min(12).max(80).optional(),
      files: z.array(SandboxFileSchema).max(80).optional(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sandbox session request.' });
      return;
    }

    const files = parsed.data.files ?? [];
    if (files.some((f) => !isSafeWorkspacePath(f.path))) {
      res.status(400).json({ error: 'Unsafe relative file path detected in workspace sync payload.' });
      return;
    }

    const owner = await resolveSandboxOwnerKey({
      supabaseAccessToken: extractHeaderToken(req, 'x-supabase-token'),
      clientSessionId:
        typeof req.headers['x-sandbox-client-id'] === 'string'
          ? req.headers['x-sandbox-client-id']
          : null,
    });
    if (!owner) {
      res.status(401).json({
        error: 'Caller session identity required (sign in or supply valid x-sandbox-client-id header).',
      });
      return;
    }

    try {
      const session = await sandboxRegistry.createSession({
        ownerKey: owner.ownerKey,
        label: parsed.data.label,
        cols: parsed.data.cols,
        rows: parsed.data.rows,
        files,
      });
      res.status(201).json(session);
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/sandbox/sessions/:id/stream', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const cols = Number(req.query.cols) || 100;
    const rows = Number(req.query.rows) || 26;
    try {
      const detach = await sandboxRegistry.attachStream(payload, res, cols, rows);
      req.on('close', () => {
        detach();
      });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else {
        res.end();
      }
    }
  });

  app.post('/api/sandbox/sessions/:id/input', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      data: z.string().min(1).max(16_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Input data must be between 1 and 16,000 characters.' });
      return;
    }
    try {
      await sandboxRegistry.sendPtyInput(payload, parsed.data.data);
      res.json({ ok: true });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/sandbox/sessions/:id/resize', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      cols: z.number().int().min(40).max(240),
      rows: z.number().int().min(12).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid terminal dimensions.' });
      return;
    }
    try {
      await sandboxRegistry.resizePty(payload, parsed.data.cols, parsed.data.rows);
      res.json({ ok: true });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/sandbox/sessions/:id/exec', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      command: z.string().trim().min(1).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Command string is required (max 2,000 chars).' });
      return;
    }
    try {
      const result = await sandboxRegistry.runCommand(payload, parsed.data.command);
      res.json(result);
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/sandbox/sessions/:id/sync', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      files: z.array(SandboxFileSchema).min(1).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide 1 to 80 files to sync.' });
      return;
    }
    if (parsed.data.files.some((f) => !isSafeWorkspacePath(f.path))) {
      res.status(400).json({ error: 'Unsafe file path rejected by sandbox path confinement.' });
      return;
    }
    try {
      const synced = await sandboxRegistry.syncFiles(payload, parsed.data.files);
      res.json({ synced });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/sandbox/sessions/:id/pull', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      paths: z.array(z.string().trim().min(1).max(240)).min(1).max(30),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide 1 to 30 relative file paths to read.' });
      return;
    }
    if (parsed.data.paths.some((p) => !isSafeWorkspacePath(p))) {
      res.status(400).json({ error: 'Unsafe file path rejected.' });
      return;
    }
    try {
      const files = await sandboxRegistry.readWorkspaceFiles(payload, parsed.data.paths);
      res.json({ files });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/sandbox/sessions/:id/restart', sandboxCreateLimiter, requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    const schema = z.object({
      files: z.array(SandboxFileSchema).max(80).optional(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid restart payload.' });
      return;
    }
    const files = parsed.data.files ?? [];
    if (files.some((f) => !isSafeWorkspacePath(f.path))) {
      res.status(400).json({ error: 'Unsafe file path rejected.' });
      return;
    }
    try {
      const nextSession = await sandboxRegistry.interruptOrRestart(payload, files);
      res.status(201).json(nextSession);
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.delete('/api/sandbox/sessions/:id', requireSandboxOwner, async (req: Request, res: Response) => {
    const payload = (req as Request & { sandboxPayload: SandboxTokenPayload }).sandboxPayload;
    try {
      await sandboxRegistry.killSession(payload);
      res.json({ ok: true });
    } catch (err: unknown) {
      const formatted = sandboxRegistry.formatSandboxError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Daily learning reminders & Web Push subscription endpoints (strictly validated)
  const ReminderSchema = z.object({
    enabled: z.boolean(),
    timeLocal: z.string().regex(/^\d{2}:\d{2}$/),
    days: z.array(z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])).max(7),
    dailyTargetMinutes: z.number().int().min(5).max(240).optional(),
    dailyLessonsGoal: z.number().int().min(1).max(10).optional(),
  });

  const PushSubSchema = z.object({
    endpoint: z.string().url().max(2048),
    keys: z.object({
      p256dh: z.string().min(10).max(512),
      auth: z.string().min(8).max(256),
    }),
  });

  let latestReminderSchedule: z.infer<typeof ReminderSchema> = {
    enabled: false,
    timeLocal: '19:00',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    dailyTargetMinutes: 30,
    dailyLessonsGoal: 1,
  };
  const pushEndpoints = new Set<string>();

  app.get('/api/reminders', (_req: Request, res: Response) => {
    res.json({ ok: true, reminder: latestReminderSchedule });
  });

  app.post('/api/reminders', (req: Request, res: Response) => {
    const parsed = ReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reminder schedule payload.' });
      return;
    }
    latestReminderSchedule = parsed.data;
    res.json({ ok: true, reminder: latestReminderSchedule });
  });

  app.get('/api/push/subscribe', (_req: Request, res: Response) => {
    const configured = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
    res.json({
      configured,
      publicKey: configured ? process.env.VAPID_PUBLIC_KEY : null,
      subscriptionCount: pushEndpoints.size,
      message: configured
        ? 'Web Push VAPID keys configured.'
        : 'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not configured on the server. In-app and local browser alerts are active.',
    });
  });

  app.post('/api/push/subscribe', (req: Request, res: Response) => {
    const parsed = PushSubSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid push subscription object.' });
      return;
    }
    const configured = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
    pushEndpoints.add(parsed.data.endpoint);
    res.json({
      ok: true,
      configured,
      message: configured
        ? 'Push subscription registered.'
        : 'Subscription recorded in session; configure VAPID keys to enable background push delivery.',
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: 'API endpoint not found.',
      code: 'BACKEND_UNAVAILABLE',
    });
  });

  // Global JSON error handler for API routes (prevents HTML/text error pages for malformed JSON or uncaught errors)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const isSyntaxErr =
      err instanceof SyntaxError &&
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      (err as { status?: number }).status === 400;
    const status = isSyntaxErr ? 400 : 500;
    const code = isSyntaxErr ? 'INVALID_REQUEST' : 'BACKEND_UNAVAILABLE';
    const message = isSyntaxErr
      ? 'Invalid JSON request body.'
      : 'An unexpected server error occurred.';
    res.status(status).json({
      success: false,
      error: message,
      code,
    });
  });

  return app;
}

async function startStandaloneServer(): Promise<void> {
  const app = await createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeLab AI server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

if (process.env.VERCEL !== '1' && !process.env.VITEST) {
  startStandaloneServer().catch((err) => {
    console.error('Failed to start CodeLab AI server:', err);
    process.exit(1);
  });
}
