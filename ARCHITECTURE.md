# Architecture Overview

## Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, CodeMirror 6, Zustand, IndexedDB (`idb`), JSZip, Sucrase, Marked, DOMPurify, js-beautify, diff.
- **Backend (`server.ts`)**: Express 4 serving Vite middleware in development, static `dist/` in production, `/vendor/*` React 19 ESM bundles for offline sandboxed preview, `/api/share` snapshot endpoints, and `/api/ai/*` rate-limited Gemini proxy routes.

## Execution Engines

1. **Web Bundler (`src/lib/bundler.ts`)**: Resolves local HTML `<link>` and `<script>` references, compiles basic SCSS, transpiles TS/JSX/TSX via Sucrase, generates an inline `<script type="importmap">`, and injects a nonce-verified `postMessage` bridge for console/error/fetch telemetry.
2. **Isolated JS Worker (`src/workers/js.worker.ts`)**: Executes standalone JS/TS computations off the main thread with a 5-second timeout.
3. **Pyodide Web Worker (`src/workers/pyodide.worker.ts`)**: Loads Pyodide WebAssembly on demand only when a user executes Python code, keeping initial page load fast on mobile devices.

## Known Limitations

- Languages marked as Highlight / Edit (`C`, `C++`, `Java`, `PHP`, `SQL`, `Go`, `Rust`, `Bash`) provide CodeMirror syntax editing only; no arbitrary shell or remote un-sandboxed compiler endpoint is exposed.
- Pyodide requires network access to `cdn.jsdelivr.net` on first Python run to download WebAssembly runtime assets.
- Shareable snapshots created via `/api/share` are stored in bounded server memory (up to 200 snapshots, 512 KB max each).
