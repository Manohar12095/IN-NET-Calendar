# IN NET Calendar

> **A smart personal calendar app** — powered by [IN NET CREATIONS](https://innetcreations.com)

Built with **Next.js 16**, **Supabase**, **Tailwind CSS v4**, and **Framer Motion**.

---

## 🚀 Quick Start (Windows)

**Just double-click `run.bat`** — it handles everything automatically:

- Installs dependencies if missing
- Creates `.env.local` if not present
- Starts the dev server
- Opens your browser automatically at [http://localhost:3000](http://localhost:3000)

```
📁 innet Calendar/
└── run.bat   ← Double-click this to start!
```

---

## ⚙️ Manual Setup

If you prefer to run things manually:

### 1. Prerequisites

- [Node.js](https://nodejs.org/) v18+

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example file and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

Then edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

> Get these from your [Supabase project dashboard](https://supabase.com/dashboard) → **Project Settings → API**.

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🗂️ Project Structure

```
app/
├── (auth)/          # Auth pages: login, signup, onboarding, etc.
│   ├── login/
│   ├── signup/
│   ├── onboarding/
│   ├── verify-email/
│   ├── forgot-password/
│   └── reset-password/
├── (app)/           # Protected app pages (require login)
│   └── dashboard/
└── auth/callback/   # Supabase OAuth callback handler

components/
├── layout/          # TopBar, Sidebar, MobileNav
└── ui/              # Reusable UI components (shadcn/ui)

lib/supabase/        # Supabase client utilities (client, server, middleware)
store/               # Zustand global state stores
```

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| [Next.js 16](https://nextjs.org) | React framework (App Router) |
| [Supabase](https://supabase.com) | Auth + PostgreSQL database |
| [Tailwind CSS v4](https://tailwindcss.com) | Styling |
| [Framer Motion](https://www.framer.com/motion/) | Animations |
| [shadcn/ui](https://ui.shadcn.com/) | UI component library |
| [Zustand](https://zustand-demo.pmnd.rs/) | State management |
| [React Query](https://tanstack.com/query) | Server state management |
| [Zod](https://zod.dev/) | Schema validation |
| [date-fns](https://date-fns.org/) | Date utilities |

---

## 🔑 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint checks |

---

## 📝 Notes

- The app uses **Supabase Auth** for user authentication (email/password + Google OAuth).
- After signing up, users are directed to **onboarding** to set up their profile.
- The `middleware.ts` (root-level) protects all routes — unauthenticated users are redirected to `/login`.
- The Spline 3D background is automatically **disabled on mobile** and when `prefers-reduced-motion` is enabled.

---

*Made with ❤️ by IN NET CREATIONS*
