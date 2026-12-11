# Security Model

CodeLab AI treats untrusted user code, imported archives, BYO credentials, external HTTP requests, and API boundaries as security-critical surfaces:

1. **Preview Origin Isolation**:
   - The preview `<iframe>` (`src/components/PreviewPane.tsx`, `src/components/SandboxedProjectPreview.tsx`, and `/preview/templates/:slug`) uses `sandbox="allow-scripts allow-forms allow-modals"` and omits `allow-same-origin`.
   - User-authored HTML/JS runs in an opaque `null` origin and cannot access the parent IDE DOM, IndexedDB, cookies, or same-origin endpoints.
   - `postMessage` events from the preview are validated against a per-run nonce token.

2. **SSRF Protection (`src/lib/serverSecurity.ts`)**:
   - `/api/scan/url` and `/api/proxy` validate URLs with Zod and `validateSafePublicUrl`, rejecting `localhost`, `.local`, `.internal`, cloud metadata (`169.254.169.254`), loopback, private IPv4/IPv6 ranges, embedded credentials, and non-HTTP(S) protocols, and disable automatic redirects (`redirect: 'manual'`).
   - Sensitive headers (`Authorization`, API tokens) are redacted from error logs via `redactSensitiveText`.

3. **Supabase & Client Token Hygiene (`src/lib/supabase/client.ts`)**:
   - Bring-Your-Own Supabase connection validation rejects `sb_secret_` keys and decoded `service_role` JWTs from ever being entered or used in browser state.
   - Supabase session tokens stay in memory via a custom `SupportedStorage` adapter rather than persisting raw JWTs to `localStorage`.
   - Cloud database schema (`supabase/migrations/202612080001_codelab_schema.sql`) enforces `auth.uid()` Row Level Security across all user tables.

4. **Safe Markdown & Output Rendering**:
   - Markdown previews are sanitized with `DOMPurify` before rendering.
   - Console, error, scan, and diagnostics views render strings via React text bindings rather than raw HTML injection.

5. **ZIP Import Hardening (`src/lib/zip.ts`)**:
   - Enforces maximum compressed archive size (10 MB), maximum uncompressed size (25 MB), maximum individual file size (2 MB), and maximum file count (200).
   - Rejects path traversal (`..`), absolute paths, backslashes, null bytes, and binary files.

6. **Server & Key Isolation (`server.ts`)**:
   - `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GITHUB_CLIENT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and `ADMIN_PASSCODE` are accessed strictly on the server and never bundled into client assets.
   - `/api/*` endpoints enforce sliding-window IP rate limiting, JSON payload size caps, Zod input schemas, and no arbitrary shell execution endpoint exists.

7. **Admin Project Publisher & Screenshot Uploads (`src/lib/projectTemplatesRepo.ts`)**:
   - All `/api/admin/*` mutations require a server-signed HMAC-SHA256 Bearer session token stored strictly in browser memory (never in `localStorage` or `sessionStorage`).
   - Passcodes are hashed with `scrypt` + per-record random salt and verified with `crypto.timingSafeEqual`. First-run admin setup auto-locks once claimed or when `ADMIN_PASSCODE` is set.
   - Screenshot uploads enforce a 3 MB size limit, verify binary `PNG`/`JPEG`/`WEBP` magic bytes on the server, sanitize storage paths, and reject disguised non-image files.
   - Public `/api/templates` and `/sitemap.xml` queries strictly filter to `status = 'published'`, and `/admin/projects` sets `noindex, nofollow`.

