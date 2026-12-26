
# Vertex Tasks

Vertex Tasks is a multi-user to-do list web application built by **Vertex Labs** for the ATF AI Challenge 2026 warm-up exercise.

Users can create an account, manage their personal task lists, track completed tasks and access their data from different devices. The application also supports optional list sharing and other productivity features.

- **Live application:** https://vertex-warmup-task-deta.vercel.app/
- **Repository:** https://github.com/VertexlabsATF26/vertex-warmup-task

## Test account

The application includes a prepared demo account with sample lists and a mixture of completed, open and overdue tasks.

- **Email:** `judge.demo@vertexlabs.dev`
- **Password:** Supplied separately.

The password is set by the team when the demo account is created or reset. It is not hardcoded in the source code.

## Features

### Authentication
- Register with an email address and password.
- Sign in and sign out.
- Persistent sessions using Supabase authentication cookies.
- Password reset by email.
- Clear validation and error messages for missing fields, invalid email addresses, incorrect credentials and duplicate accounts.
- Optional Google and GitHub sign-in when configured.

### Task lists
- Create new lists.
- Rename existing lists.
- Delete lists with a confirmation step.
- View personal lists and lists explicitly shared with the user.
- See the number of open tasks in each list.

### Tasks
- Add, edit and delete tasks.
- Mark tasks as completed or reopen them.
- Completed tasks are visually distinguished and displayed below open tasks.
- Set due dates.
- Identify tasks that are due today or overdue.
- Reorder tasks using drag and drop.
- Filter tasks by All, Open and Done.
- Clear completed tasks.

### List sharing
- Share a list with another registered user by email.
- View people who have access to a list.
- Remove a collaborator's access.
- Shared users can access the lists and tasks that have been shared with them.

### User experience and accessibility
- Responsive layouts for phones and desktop browsers.
- Dark mode with a saved theme preference.
- Keyboard support for task reordering.
- Screen-reader labels and visible focus states.
- Loading indicators and feedback during actions.

## Technology stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Frontend | React 19 and TypeScript |
| Styling | Tailwind CSS 4 |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Database security | PostgreSQL Row-Level Security (RLS) |
| Drag and drop | dnd-kit |
| Icons | Lucide React |
| Testing | Vitest |
| Code quality | ESLint and TypeScript |
| Continuous integration | GitHub Actions |
| Hosting | Vercel |

## Data security

Application data is stored in Supabase PostgreSQL rather than only in the browser.

Row-Level Security policies protect the database tables:
- Users can access their own lists and tasks.
- Users can access another person's lists only when those lists have been explicitly shared with them.
- Only list owners can delete their lists.
- Signed-out visitors do not receive access to application data.
- Anonymous access to the application data tables is revoked.

Passwords are managed by Supabase Auth and are not stored as plain text by the application.

The service-role key is used only by the local demo seeding script. It must never be exposed in client-side code, committed to Git or added to Vercel environment variables.

## Run locally

### Requirements

- Node.js 22 or newer
- npm
- A Supabase project

### 1. Clone the repository

```bash
git clone https://github.com/VertexlabsATF26/vertex-warmup-task.git
cd vertex-warmup-task
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up Supabase

Create a Supabase project.

Open the Supabase **SQL Editor**, copy the contents of `supabase/schema.sql` and run the SQL.

This creates the required database tables, triggers, functions, indexes and Row-Level Security policies.

### 4. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

Add your Supabase project URL and anon key to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_OAUTH_PROVIDERS=
```

You can find the Supabase URL and anon key under **Project Settings > API**.

For easier local testing, you can disable email confirmation under **Authentication > Providers > Email** in Supabase.

Under **Authentication > URL Configuration**, configure:

- Site URL: `http://localhost:3000`
- Redirect URL: `http://localhost:3000/**`

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build the production application |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run automated tests |
| `npm run seed` | Create or reset the demo account and sample data |

## Create or reset the demo account

The repository includes `scripts/seed-demo.mjs` to prepare the demo account.

To use it, add the following values to your local `.env.local` file:

```env
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
DEMO_EMAIL=judge.demo@vertexlabs.dev
DEMO_PASSWORD=choose-a-password-for-the-demo-account
```

The script uses `judge.demo@vertexlabs.dev` by default if `DEMO_EMAIL` is not supplied.

Run:

```bash
npm run seed
```

The script creates the account if it does not exist. If it already exists, the script updates its password and confirms the email address.

It then deletes the existing lists owned by that demo account and recreates the sample lists and tasks.

**Important:** Running the seed script resets the demo account's lists and tasks. Do not run it if you need to preserve existing demo data.

The password you choose in `.env.local` is the password to provide with the assessment submission. Do not commit `.env.local` or the service-role key to the repository.

## Deployment

The application is hosted on Vercel.

To deploy your own copy:

1. Push the repository to GitHub.
2. Import the repository into Vercel.
3. Add the required environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL`
   - `NEXT_PUBLIC_OAUTH_PROVIDERS` (only if using social sign-in).
4. Deploy the application.
5. Add your deployed HTTPS URL to Supabase under **Authentication > URL Configuration** as the Site URL and an allowed redirect URL.

The repository also includes GitHub Actions workflows:

- **CI:** Runs installation, linting, type-checking, tests and a production build on pushes to `main` and pull requests.
- **Keep alive:** Sends a daily request to the application's health endpoint to help prevent inactivity-related pauses on the free Supabase project.

If the deployment domain changes, update the URL in `.github/workflows/keep-alive.yml`.

## Known issues and limitations

- List sharing requires the recipient to have an existing Vertex Tasks account.
- Shared lists do not update in real time for other users; refreshing the page retrieves the latest data.
- Email confirmation and password reset depend on Supabase email delivery limits.
- Due dates and overdue indicators use the browser's local time zone.
- Task reordering saves position changes individually. If the connection is interrupted during a reorder, some changes may not be saved.
- The sharing process can indicate whether an account exists for an entered email address.

## Team workflow

The team uses feature branches and pull requests for changes. Pull requests are reviewed before merging into `main`.

Before submitting changes, run:

```bash
npm run lint
npm run typecheck
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow.
