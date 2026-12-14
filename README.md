# IN NET Calendar

**AI-connected personal planning platform — powered by IN NET CREATIONS**

Contact: `innetcreations@gmail.com`  
Repository: `https://github.com/Manohar12095/IN-NET-Calendar`

---

## Phase 1 — Foundation Setup

### 1. Environment Variables
Copy `.env.example` to `.env.local` (or update the existing `.env.local`) with your Supabase project credentials:

- `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` for local dev)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`, optional until Phase 8)

### 2. Database Migrations (Supabase)
Apply both SQL migrations in order to your Supabase Postgres database:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_security_hardening.sql`

- Via Supabase Dashboard: open **SQL Editor**, paste and run `0001_initial_schema.sql`, then `0002_security_hardening.sql`.
- Or via Supabase CLI: `supabase login`, `supabase link --project-ref <your-ref>`, and `supabase db push`.

### 3. Supabase Auth Configuration
In Supabase Dashboard → **Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:3000` (or your Vercel production URL)
- Add redirect URLs:
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/confirm`
- Enable **Google** provider under **Authentication → Providers** if using Google OAuth.

### 4. Quick Launch (Windows)
Double-click `start-in-net-calendar.bat` (or run it from a terminal) for an interactive launcher:
- Press **Enter** (`1`) to auto-check `.env.local`, start the dev server, and open `http://localhost:3000`
- Option `2` builds and runs production mode
- Option `3` runs `test`, `typecheck`, and `lint`
- Option `4` builds and runs Playwright E2E browser tests (`test:e2e`)
- Option `5` opens `.env.local` in Notepad
- Direct CLI flags also work: `start-in-net-calendar.bat dev`, `prod`, `check`, `e2e`, or `env`
- Double-click `push.bat` (or run `push.bat "your commit message"`) to safely stage changes (blocking `.env.local`), commit, and push to GitHub `main`.

### 5. Manual Commands
*(On Windows PowerShell with script execution restricted, use `npm.cmd` / `npx.cmd`.)*

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run build
npm.cmd run test:e2e
```

### 6. Vercel Deployment Checklist
1. Push this repository to GitHub (`.env.local` is gitignored via `.gitignore` and `.vercelignore`).
2. Import the repository into **Vercel** (`vercel.json` is preconfigured for `nextjs` and `engines.node >= 20.9.0`).
3. Set these **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `NEXT_PUBLIC_SITE_URL` (`https://your-app.vercel.app`)
   - *(Optional until Phase 8)* `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`)
4. Apply both `supabase/migrations/0001_initial_schema.sql` and `supabase/migrations/0002_security_hardening.sql` in Supabase Dashboard → SQL Editor.
5. In Supabase Dashboard → **Authentication → URL Configuration**, set **Site URL** to `https://your-app.vercel.app` and add `https://your-app.vercel.app/auth/callback` and `https://your-app.vercel.app/auth/confirm` (plus `https://*-<your-scope>.vercel.app/**` if using Preview Deployments).
6. Verify deployment health at `https://your-app.vercel.app/api/health`.
