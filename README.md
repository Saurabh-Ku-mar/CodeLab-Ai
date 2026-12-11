# CodeLab AI

**Build. Design. Code. Secure. Manage. Deploy.**  
*Founded by Saurabh Kumar.*

CodeLab AI is a local-first, cloud-ready, free-to-use AI-powered website development platform and multi-file Web IDE built with React 19, TypeScript, Tailwind CSS v4, CodeMirror 6 (with optional Monaco Editor), Zustand, IndexedDB, Pyodide WebAssembly, Supabase integration, and Express 4.

## Six Integrated Workspaces

1. **Create Studio**:
   - **AI Website Builder**: Prompt-to-multi-file website generator with inspect-before-apply file diff review plus conversational AI Coding Assistant.
   - **Visual Drag-and-Drop Builder**: Bidirectional section & page editor (`index.html` + `styles.css`), live device switcher (Desktop / Tablet / Mobile), and design-token theme editor operating on the same underlying project files.
   - **15 Starter Templates**: 11 original templates (Blank HTML, Portfolio, Landing Page, Responsive Dashboard, Login Page, Registration Page, Blog, E-Commerce Frontend, React TSX App, Modular JavaScript App, Python Playground) plus 4 Full-Stack starters (Tailwind SaaS Starter, Next.js App Router Starter, Supabase Full-Stack Starter, Node ESM API Starter).
   - **Component Library**: Reusable HTML & TSX sections insertable directly into the active project.

2. **Developer Studio**:
   - **CodeMirror 6 (Default) & Optional Monaco Editor**: Syntax highlighting across 20 languages, multi-tab editing, line numbers, code folding, formatting, diagnostics, and an instant editor engine switcher in Settings.
   - **Sandboxed Live Preview & Package Manager**: Multi-file HTML/CSS/SCSS/JS/TS/JSX/TSX/React 19 preview inside an origin-isolated `<iframe>`, plus npm registry search updating `package.json` and auto-injecting ES module import maps.
   - **On-Demand Python Execution**: Pyodide WebAssembly execution in an isolated Web Worker.
   - **17 Developer Tools**: JSON validator/formatter, HTML/CSS diagnostics, formatter/minifier, regex tester, Markdown preview, WCAG contrast checker, Base64/URL/HTML codecs, timestamps, diff viewer, and cross-file search.

3. **Backend & Database Studio**:
   - **Supabase Studio**: Schema/table inspector via PostgREST OpenAPI, table row browser, SQL & RLS audit helpers, `project-assets` storage browser, and Realtime channel tester (supports env config or Bring-Your-Own Supabase project).
   - **API Playground**: Browser and SSRF-protected server-proxy HTTP client with generated `fetch` and `curl` snippets.

4. **Website Management Studio**:
   - **My Websites & Cloud Sync**: Local IndexedDB management, `.zip` export/import, and conflict-safe push/pull synchronization to Supabase.
   - **GitHub Integration**: OAuth/session-backed repository creation and file commits via `/api/github/*`.
   - **Deployments & Analytics**: Real Vercel deployment creation/status polling via `/api/deploy/vercel/*`, `vercel.json` / `Dockerfile` / ZIP bundle export, and transparent browser session & fair-use tracking.

5. **Quality & Security Studio**:
   - **SEO Studio**: Local source audits, live URL HTTP header/SEO inspection (`/api/scan/url`), `sitemap.xml`, and `robots.txt` generators.
   - **Security Center**: Exposed-secret scanner, XSS/eval checks, and live npm dependency CVE auditing via `api.osv.dev`.
   - **Performance & WCAG Studio**: Asset weight analysis, render-blocking script detection, viewport checks, and HTML accessibility landmark/alt-text audits.

6. **AI Studio**:
   - Server-side Gemini (`@google/genai`) and optional OpenAI-compatible provider adapter behind `/api/ai/*`. All core IDE, Visual Builder, Database, Quality, and Export features operate even when no AI key is configured.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Project Templates Library & Admin Publisher

- **`/templates`**: Browse published web projects with search, category & technology filters, sorting, pagination, quick live preview links, copyable code, and access to all 15 IDE starter blueprints.
- **`/templates/[slug]`**: Dedicated project showcase with interactive sandboxed preview, 3-tab syntax-highlighted CodeMirror 6 source code viewer (`HTML`, `CSS`, `JavaScript`), individual file & `.zip` downloads, and one-click `Open in IDE`.
- **`/templates/[slug]/preview`**: Full-viewport interactive live preview workspace executing saved HTML, CSS, and JavaScript with Mobile (`375px`), Tablet (`768px`), Desktop (`1440px`), and Full-width modes, Refresh, Fullscreen, and isolated Open in New Tab (`/preview/templates/[slug]`).
- **`/admin/projects`**: Protected Admin Project Publisher (hidden from public navigation) for creating, editing, duplicating, publishing/unpublishing, and deleting template projects, uploading verified `PNG`/`JPEG`/`WEBP` screenshots, and testing unsaved changes before publishing.
- **Database Migration**: Run `supabase/migrations/202612080001_codelab_schema.sql` and `supabase/migrations/202612100001_project_templates_admin.sql` when connecting Supabase PostgreSQL + Storage; otherwise the server automatically persists published projects locally in `data/`.

