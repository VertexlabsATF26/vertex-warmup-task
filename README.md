# Vertex Tasks

A secure, multi-user to-do list web app built by **Vertex Labs** for the ATF AI Challenge 2026 warm-up exercise.

- **Live app:** https://vertex-warmup-task-deta.vercel.app/
- **Test account:** `judge.demo@vertexlabs.dev` / `<DEMO_PASSWORD>` (has three lists with a mix of open, done and overdue items)

## What was built

**Accounts and sessions**
- Sign up, log in and log out with email and password. Passwords are handled and hashed by Supabase Auth, never stored in plain text.
- The session is stored in cookies and refreshed by a server-side proxy, so it survives page refreshes until you log out or it expires. The proxy and server-rendered pages send signed-out visitors to `/login`.
- Clear messages for empty fields, invalid emails, wrong credentials and duplicate accounts.

**Lists and tasks**
- Create, rename and delete lists (deleting asks for confirmation).
- Add, edit, tick/untick and delete tasks. Done tasks are struck through and moved to the bottom.
- Each list shows how many tasks are still open.

**Data and security**
- Everything is stored in PostgreSQL (Supabase), so it follows you across browsers and devices.
- Row-Level Security is enforced in the database. A user can only read or change their own lists and tasks (plus lists another user has explicitly shared with them), even when editing URLs or calling the API directly.
- No secrets are committed. Only the public anon key is used in the browser.
- Security headers are set on every response (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

**Phone and desktop**
- On phones, one pane shows at a time: pick a list, see its tasks, and use "All lists" to go back. On desktop both panes show side by side.
- Large tap targets (40px) on phones and 16px inputs so the page doesn't zoom when you type.
- Buttons show a loading state and are disabled while a request is running, which prevents double submits.
- Friendly error messages, plus loading, error and "page not found" screens.

**Stretch goals included**
1. Due dates, with a "Due today" badge and highlighted overdue tasks
2. Drag-and-drop reordering (mouse, touch and keyboard), saved to the database
3. All / Open / Done filter and a "Clear completed" button
4. Password reset by email, plus optional Google and GitHub sign-in
5. Share a list with another user by email (owner can see and remove access)
6. Automated tests, lint, type-check and build on every push (GitHub Actions)
7. Accessibility: keyboard use, screen-reader labels, visible focus, skip link, native dialogs, readable text contrast
8. Dark mode that remembers your choice with no flash on load

## Stack and hosting

| Part | Choice |
|---|---|
| App | Next.js (App Router), React, TypeScript |
| Styling | Tailwind CSS, self-hosted Plus Jakarta Sans font |
| Auth and database | Supabase (Auth + PostgreSQL + Row-Level Security) |
| Drag and drop | dnd-kit |
| Tests / CI | Vitest, GitHub Actions |
| Hosting | Vercel (HTTPS) |
| Uptime | A daily GitHub Action pings `/api/health`, which runs one database query so the free Supabase project is not paused for inactivity |

## Run it locally

Requires Node.js 22 or newer and a free Supabase project.

1. Install dependencies:
   ```bash
   npm install
   ```
2. In Supabase, open **SQL Editor**, paste the contents of `supabase/schema.sql` and run it.
3. Copy the example env file and fill in your project URL and anon key (Supabase: **Project Settings > API**):
   ```bash
   cp .env.example .env.local
   ```
4. For easy testing, open **Authentication > Providers > Email** and turn off **Confirm email**.
5. In **Authentication > URL Configuration**, set Site URL to `http://localhost:3000` and add `http://localhost:3000/**` to Redirect URLs.
6. Start the app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

Other commands: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

### Optional: Google and GitHub sign-in
Enable the provider in **Authentication > Providers**, add its client ID and secret, then set `NEXT_PUBLIC_OAUTH_PROVIDERS=github,google` (only the ones you enabled). Buttons are hidden when this is empty.

### Create the test account
Put `SUPABASE_SERVICE_ROLE_KEY` (Supabase: **Project Settings > API**) and a `DEMO_PASSWORD` in `.env.local`, then run:
```bash
npm run seed
```
This creates or resets `judge.demo@vertexlabs.dev` with sample lists. The service-role key bypasses all security rules: keep it in `.env.local` only, never in Git or Vercel.

## Deploy

1. Push the repo to GitHub.
2. Import it in Vercel and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and `NEXT_PUBLIC_OAUTH_PROVIDERS` if used). Set the Node.js version to 22.x.
3. After the first deploy, add your Vercel URL to Supabase **Authentication > URL Configuration** (Site URL and `https://your-app.vercel.app/**` in Redirect URLs).
4. The keep-alive workflow in `.github/workflows/keep-alive.yml` pings the live URL daily. Update the URL in that file if your domain changes.

## Team workflow

Changes go through pull requests that the team lead reviews, and CI must be green before merging. See `CONTRIBUTING.md`.

## Known issues and limitations

- Sharing needs the other person to already have an account. Shared lists also appear in the recipient's list view (marked "Shared with you"). The test account has no shared lists, so it only shows its own.
- Shared lists update when the page is refreshed (no live sync between users yet).
- Email confirmation and password reset rely on Supabase's built-in email sender, which has low sending limits on the free tier.
- Dates use the browser's local time zone when deciding what is overdue or due today.
- Reordering saves each moved task separately, so a lost connection mid-drag can leave a partly saved order. Refreshing shows what was saved.
- The share dialog tells the owner whether an email has an account, which is a deliberate trade-off for a simple sharing flow.