# Environment Variables

All core local platform features (Visual Builder, multi-file CodeMirror/Monaco editing, HTML/CSS/JS/TS/React preview, Pyodide Python execution, IndexedDB storage, ZIP import/export, local SEO/Security/WCAG scanners, and all 17 developer tools) work with **zero environment variables configured**.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server only | Optional | Enables `/api/ai/*` AI Website Builder & Coding Assistant endpoints via `@google/genai`. |
| `OPENAI_API_KEY` | Server only | Optional | Optional OpenAI-compatible server-side AI provider fallback. |
| `OPENAI_BASE_URL` | Server only | Optional | Base URL for OpenAI-compatible API (defaults to `https://api.openai.com/v1`). |
| `GITHUB_CLIENT_ID` | Server only | Optional | Enables GitHub OAuth sign-in flow at `/api/github/oauth/start`. |
| `GITHUB_CLIENT_SECRET` | Server only | Optional | Server-side OAuth token exchange at `/auth/github/callback`. |
| `APP_URL` | Server only | Optional | Base application URL for self-referential links and OAuth redirect URIs. |
| `PORT` | Server only | Optional | HTTP server port (defaults to `3000`). |
| `VITE_SUPABASE_URL` | Client | Optional | Enables default Supabase Auth, Database Studio, and Cloud Sync. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client | Optional | Preferred public publishable key (`sb_publishable_...`) for Supabase client access. |
| `VITE_SUPABASE_ANON_KEY` | Client | Optional | Legacy public anon key fallback for Supabase client integration (users can also connect a BYO Supabase project directly in the UI). |
| `SUPABASE_URL` | Server only | Optional | Server-side Supabase project URL for persisting published `/templates` and screenshots in PostgreSQL & Storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Optional | Server-side Supabase service role key (never exposed to browser) for `/api/admin/*` project publishing and Storage uploads. |
| `ADMIN_PASSCODE` | Server only | Optional | Explicit administrator passcode for `/admin/projects`. If omitted, `/admin/projects` provides a one-time first-run password setup locked after completion. |
| `ADMIN_EMAILS` | Server only | Optional | Comma-separated Supabase Auth email allowlist permitted to authenticate as administrator on `/admin/projects`. |
| `E2B_API_KEY` | Server only | Optional | Enables Mode B isolated Full Linux Sandbox Terminal (`e2b` microVMs) via `/api/sandbox/*`. Never exposed to browser. |
| `SANDBOX_SESSION_SECRET` | Server only | Optional | HMAC-SHA256 signing secret for Linux sandbox ownership tokens across serverless instances (auto-generated ephemerally if omitted). |

