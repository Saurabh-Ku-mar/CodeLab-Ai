# Architecture Overview

## Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, CodeMirror 6 (default) + lazy-loaded `@monaco-editor/react` (optional), Zustand, IndexedDB (`idb`), JSZip, Sucrase, Marked, DOMPurify, js-beautify, diff, `@supabase/supabase-js`.
- **Backend (`server.ts`)**: Express 4 serving Vite middleware in development, static `dist/` in production, `/vendor/*` React 19 ESM bundles for offline sandboxed preview, `/api/share` snapshot endpoints, Zod-validated `/api/ai/*` (Gemini + optional OpenAI-compatible adapter), SSRF-checked `/api/scan/url` & `/api/proxy`, `/api/github/*` & `/auth/github/callback`, `/api/deploy/vercel/*`, `/api/templates*`, `/api/admin/*`, `/robots.txt`, and dynamic `/sitemap.xml`.

## Core Design Decisions

1. **Single Project Source of Truth (`useIdeStore`)**:
   - Both the Visual Drag-and-Drop Builder (`src/lib/visualModel.ts`) and Developer Studio editors (`CodeEditor.tsx` / `MonacoCodeEditor.tsx`) read and mutate the exact same `Project.files` state in Zustand/IndexedDB via `applyFilesBatch` and `updateFileContent`.
2. **CodeMirror 6 Default + Optional Monaco**:
   - CodeMirror 6 stays the lightweight default editor optimized for fast load times and mobile devices. Monaco can be toggled on demand in Settings and lazy-loads cleanly.
3. **Preview Isolation & No Global COOP/COEP Breaking Third-Party Tools**:
   - Web preview runs inside `<iframe sandbox="allow-scripts allow-forms allow-modals">` without `allow-same-origin` (`src/lib/bundler.ts` and `src/lib/projectPreview.ts`).
   - Rather than imposing restrictive global `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers (which would break OAuth popups, external image assets, and Supabase/esm.sh cross-origin requests), CodeLab AI executes web/React apps with Sucrase + dynamic `<script type="importmap">` (`esm.sh` + local `/vendor/*` React 19) and Python in a dedicated Pyodide Web Worker.
4. **Supabase Auth & Cloud Sync (`supabase/migrations/202612080001_codelab_schema.sql` & `202612100001_project_templates_admin.sql`)**:
   - Optional PostgreSQL schema with `auth.uid()` Row Level Security, `public.is_admin()` role enforcement, `published_projects` catalog, and `project-assets` / `project-screenshots` storage policies.
   - `ProjectTemplatesRepository` (`src/lib/projectTemplatesRepo.ts`) automatically selects Supabase PostgreSQL + Storage when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, falling back to an atomic local server JSON + uploads store otherwise.
   - Browser auth uses in-memory `SupportedStorage` (`src/lib/supabase/client.ts`) and in-memory admin tokens (`src/store/useAdminStore.ts`) rather than `localStorage` for access tokens.

## Execution Engines

1. **Web Bundler (`src/lib/bundler.ts`)**: Resolves local HTML `<link>` and `<script>` references, compiles basic SCSS, transpiles TS/JSX/TSX via Sucrase, merges `package.json` dependencies into `<script type="importmap">` (`https://esm.sh/<pkg>@<ver>?external=react,react-dom`) while pinning local `/vendor/react*.mjs`, and injects a nonce-verified `postMessage` bridge.
2. **Isolated JS Worker (`src/workers/js.worker.ts`)**: Executes standalone JS/TS computations off the main thread with a 5-second timeout.
3. **Mode A — Persistent Browser Python (`src/workers/pyodide.worker.ts`)**: Runs Python 3 via Pyodide WebAssembly in a dedicated Web Worker with persistent `__codelab_session_ns__` variables across consecutive runs, interactive `input()`, `micropip` / Pyodide wheels, Matplotlib `Agg` rendering, and scoped CDN asset caching (`/sw-pyodide-cache.js`).
4. **Mode B — Full Linux Sandbox (`src/lib/sandboxManager.ts`)**: Provisions isolated remote Linux Firecracker microVMs via the `e2b` SDK (`/api/sandbox/*`), streaming real Bash PTY I/O over authenticated SSE (`Authorization: Bearer`) and syncing project files strictly to `/home/user/workspace`. Requires `E2B_API_KEY` on the server; never runs host shell commands.

## Known Limitations

- Languages marked as Highlight / Edit (`C`, `C++`, `Java`, `PHP`, `SQL`, `Go`, `Rust`) provide CodeMirror syntax editing only; Bash/Linux execution requires Mode B with `E2B_API_KEY` configured.
- Pyodide requires network access to `cdn.jsdelivr.net` on first load before Service Worker caching takes effect.
- Shareable snapshots created via `/api/share` are stored in bounded server memory (up to 200 snapshots, 512 KB max each).

