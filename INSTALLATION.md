# Installation Guide

## Prerequisites

- **Node.js**: v22.x or newer recommended
- **npm**: v10.x or newer

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template if you plan to configure optional server secrets (AI, GitHub OAuth, or default Supabase):
   ```bash
   cp .env.example .env
   ```
3. Start the development server (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

## Optional Supabase Schema Setup

If you connect a Supabase project for Auth, Cloud Sync, or Database Studio SQL auditing, apply the SQL migration in `supabase/migrations/202612080001_codelab_schema.sql` using the Supabase SQL Editor or Supabase CLI (`supabase db push`).

## Production Build & Run

```bash
npm run build
NODE_ENV=production npm start
```

## Verification Commands

- Type checking: `npm run lint`
- Automated test suite: `npm test`
- Production bundle: `npm run build`
