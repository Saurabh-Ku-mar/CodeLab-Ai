# Security Model

CodeLab AI treats untrusted user code, imported archives, and API boundaries as security-critical surfaces:

1. **Preview Origin Isolation**:
   - The preview `<iframe>` uses `sandbox="allow-scripts allow-forms allow-modals"` and omits `allow-same-origin`.
   - User-authored HTML/JS runs in an opaque `null` origin and cannot access the parent IDE DOM, IndexedDB, cookies, or same-origin endpoints.
   - `postMessage` events from the preview are validated against a per-run nonce token.

2. **Safe Markdown & Output Rendering**:
   - Markdown previews are sanitized with `DOMPurify` before rendering.
   - Console, error, and diagnostics views render strings via React text bindings rather than raw HTML injection.

3. **ZIP Import Hardening (`src/lib/zip.ts`)**:
   - Enforces maximum compressed archive size (10 MB), maximum uncompressed size (25 MB), maximum individual file size (2 MB), and maximum file count (200).
   - Rejects path traversal (`..`), absolute paths, backslashes, null bytes, and binary files.

4. **Server & AI Key Isolation (`server.ts`)**:
   - `GEMINI_API_KEY` is accessed strictly on the server and never bundled into client assets.
   - `/api/*` endpoints enforce sliding-window IP rate limiting, JSON payload size caps, and strict input length/type validation.
   - No arbitrary shell execution endpoint exists.
