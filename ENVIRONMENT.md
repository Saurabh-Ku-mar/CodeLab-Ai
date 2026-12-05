# Environment Variables

All core local IDE features (multi-file editing, HTML/CSS/JS/TS/React preview, Pyodide Python execution, IndexedDB storage, ZIP import/export, and all 17 developer tools) work with **zero environment variables configured**.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server only | Optional | Enables `/api/ai/*` AI Coding Assistant endpoints via `@google/genai`. |
| `APP_URL` | Server only | Optional | Base application URL for self-referential links. |
| `PORT` | Server only | Optional | HTTP server port (defaults to `3000`). |
| `VITE_SUPABASE_URL` | Client | Optional | Enables optional Supabase cloud sync when configured. |
| `VITE_SUPABASE_ANON_KEY` | Client | Optional | Public anon key for optional Supabase client integration. |
