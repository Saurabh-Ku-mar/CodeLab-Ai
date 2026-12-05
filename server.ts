import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();

// --- Rate Limiting (Sliding Window in memory) ---
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || 'unknown');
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
  | 'explain'
  | 'bugs'
  | 'fix'
  | 'refactor'
  | 'optimize'
  | 'component'
  | 'explain-error'
  | 'tests'
  | 'docs'
  | 'chat';

const ALLOWED_ACTIONS = new Set<AIAction>([
  'generate',
  'explain',
  'bugs',
  'fix',
  'refactor',
  'optimize',
  'component',
  'explain-error',
  'tests',
  'docs',
  'chat',
]);

interface AIAssistInput {
  action: AIAction;
  prompt: string;
  code?: string;
  language?: string;
  fileName?: string;
  errorMessage?: string;
}

interface AIAssistOutput {
  summary: string;
  explanation: string;
  suggestedCode?: string;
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

function getConfiguredGeminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return undefined;
  return key;
}

class GeminiAIProvider implements AIProvider {
  readonly id = 'gemini';
  readonly model = 'gemini-4-hydrogen';

  isConfigured(): boolean {
    return Boolean(getConfiguredGeminiKey());
  }

  async assist(input: AIAssistInput): Promise<AIAssistOutput> {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      throw new Error('AI_NOT_CONFIGURED');
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = [
      'You are CodeLab AI, a senior software engineering assistant embedded inside a multi-language Web IDE.',
      'Be accurate, concise, security-conscious, and practical.',
      'Never invent APIs or pretend code ran when it did not.',
      'When modifying or generating code, return clean, complete, production-ready code for the target file inside `suggestedCode` without markdown code fences inside the JSON string.',
      'For read-only questions (`explain`, `bugs`, `explain-error`, `chat`), leave `suggestedCode` empty unless a concrete code fix is helpful.',
    ].join(' ');

    const userParts: string[] = [
      `Action: ${input.action}`,
      input.language ? `Language: ${input.language}` : '',
      input.fileName ? `File: ${input.fileName}` : '',
      `User Request: ${input.prompt}`,
      input.errorMessage ? `Compiler/Runtime Error:\n${input.errorMessage}` : '',
      input.code ? `Current File Content:\n${input.code}` : '',
    ].filter(Boolean);

    const response = await ai.models.generateContent({
      model: this.model,
      contents: userParts.join('\n\n'),
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'A brief 1-sentence summary of the answer or proposed change.',
            },
            explanation: {
              type: Type.STRING,
              description: 'Clear technical explanation, findings, or guidance in plain markdown.',
            },
            suggestedCode: {
              type: Type.STRING,
              description: 'Optional complete updated or generated file content without markdown fences. Empty string if no code replacement is proposed.',
            },
            notes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Optional short bullet points of edge cases, warnings, or verification steps.',
            },
          },
          required: ['summary', 'explanation'],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) {
      throw new Error('Empty response received from AI provider.');
    }

    let parsed: {
      summary?: string;
      explanation?: string;
      suggestedCode?: string;
      notes?: string[];
    };
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        summary: 'AI response',
        explanation: raw,
        model: this.model,
        provider: this.id,
      };
    }

    return {
      summary: parsed.summary || 'Analysis complete',
      explanation: parsed.explanation || '',
      suggestedCode: parsed.suggestedCode && parsed.suggestedCode.trim().length > 0 ? parsed.suggestedCode : undefined,
      notes: Array.isArray(parsed.notes) ? parsed.notes.slice(0, 6) : undefined,
      model: this.model,
      provider: this.id,
    };
  }
}

const aiProvider: AIProvider = new GeminiAIProvider();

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

function isSafeRelativePath(p: string): boolean {
  if (!p || p.length > 240) return false;
  if (p.startsWith('/') || p.startsWith('\\') || p.includes('\0')) return false;
  const segments = p.split('/');
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..' && !seg.includes('\\'));
}

// --- Express App Setup ---
async function createServer(): Promise<void> {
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
    app.use('/vendor', (_req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      next();
    }, express.static(vendorDir));
  }

  app.use('/api', express.json({ limit: '768kb' }));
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
    res.json({
      configured: aiProvider.isConfigured(),
      provider: aiProvider.id,
      model: aiProvider.model,
      actions: Array.from(ALLOWED_ACTIONS),
    });
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    if (!aiProvider.isConfigured()) {
      res.status(503).json({
        error:
          'No server-side AI model is currently configured. Set GEMINI_API_KEY in Settings > Secrets to enable AI assistance. All editor, preview, Python, and developer tools continue to work locally.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }

    const action = typeof body.action === 'string' ? (body.action as AIAction) : 'chat';
    if (!ALLOWED_ACTIONS.has(action)) {
      res.status(400).json({ error: 'Unsupported AI action requested.' });
      return;
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: 'Prompt must be between 1 and 4000 characters.' });
      return;
    }

    const code = typeof body.code === 'string' ? body.code.slice(0, 40_000) : undefined;
    const language = typeof body.language === 'string' ? body.language.slice(0, 40) : undefined;
    const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 120) : undefined;
    const errorMessage = typeof body.errorMessage === 'string' ? body.errorMessage.slice(0, 4000) : undefined;

    try {
      const result = await aiProvider.assist({
        action,
        prompt,
        code,
        language,
        fileName,
        errorMessage,
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI request failed.';
      if (message === 'AI_NOT_CONFIGURED') {
        res.status(503).json({
          error: 'No server-side AI model is currently configured.',
        });
        return;
      }
      const status =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
            ? 502
            : 500;
      res.status(status).json({
        error:
          status === 429
            ? 'AI rate or quota limit reached. Please try again shortly.'
            : status === 502
              ? 'Server AI credentials could not be verified. Check Settings > Secrets.'
              : `AI request failed: ${message}`,
      });
    }
  });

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
      sanitizedFiles.push({
        path: filePath,
        name: fileName,
        language,
        content,
      });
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

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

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

createServer().catch((err) => {
  console.error('Failed to start CodeLab AI server:', err);
  process.exit(1);
});
