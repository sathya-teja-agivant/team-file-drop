# Team File Drop

<div align="center">

**A Secure, Role-Based File-Sharing Application for Project Teams**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Storage-3FCF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-06B6D4?logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-Package_Manager-F69220?logo=pnpm&logoColor=white)

</div>

Team File Drop is a secure, role-based file-sharing application for project teams. It uses private project rooms to control access, Supabase Storage for file data, and SHA-256 fingerprints to verify downloads.

---

## ✨ Features

- User registration with Super Admin approval
- Secure session-based authentication
- Super Admin, Room Admin, and Member roles
- Project rooms with membership management
- File upload, download, deletion, and integrity verification
- Private, room-scoped file access
- Short-lived signed download links
- Activity feed for uploads, downloads, memberships, and room changes
- Responsive React UI built with Tailwind CSS and shadcn/ui
- Server-side authorization on every protected API request

---

## 🛠️ Tech Stack

- React 19
- TypeScript
- Vite 8
- Nitro server
- React Router
- TanStack React Query
- Tailwind CSS
- shadcn/ui and Radix UI
- Supabase (Postgres tables and private Storage bucket)
- Vitest
- pnpm

---

## 📁 Project Structure

```text
team-file-drop/
├── src/
│   ├── components/       # Reusable UI and layout components
│   ├── lib/              # Authentication and client utilities
│   ├── pages/            # Application routes and screens
│   ├── App.tsx           # Route definitions
│   └── main.tsx          # React entry point
├── server/
│   ├── db/
│   │   ├── schema.ts     # Supabase table and RLS SQL
│   │   └── seed.ts       # Initial users, rooms, and files
│   ├── routes/api/       # Nitro API endpoints
│   ├── tests/            # Vitest server tests
│   ├── utils/            # Database, auth, room, and file helpers
│   └── storage.ts        # Storage and download-link logic
├── public/               # Static assets
├── .env.example          # Environment variable template
├── vite.config.ts        # Vite and Nitro configuration
└── nitro.config.ts       # Nitro server directory
```

---

## 📋 Prerequisites

- Node.js 22.13 or newer
- pnpm
- A Supabase project

Install pnpm if it is not already available:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

---

## 🗄️ Supabase Setup

1. Create a Supabase project at https://supabase.com.
2. Open the Supabase SQL editor.
3. Run the complete SQL from `server/db/schema.ts`.
4. In Supabase Storage, create a **private** bucket with a name matching `SUPABASE_STORAGE_BUCKET` in your `.env`.
5. Add environment variables for local development or hosting.

The application uses the service-role key only on the server. Never expose it through a `VITE_` variable or place it in browser code.

The first server request creates the configured storage bucket when needed and seeds the database only if the `users` table is empty. The seed routine creates starting users, rooms, memberships, files, and activity entries.

---

## ⚙️ Environment Variables

Copy the template:

```bash
cp .env.example .env
```

Fill in:

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Your Supabase project URL, for example `https://project-ref.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service-role key used by server-side code only |
| `SUPABASE_STORAGE_BUCKET` | Yes | Name of the private Storage bucket |
| `SESSION_SECRET` | Yes | Random secret of at least 32 bytes used to sign short-lived download links |

Example `.env`:

```dotenv
SUPABASE_URL=https://project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_STORAGE_BUCKET=team-file-drop
SESSION_SECRET=replace-with-a-random-secret-at-least-32-characters
```

Generate a secret with `openssl rand -base64 32` and replace the placeholder. Keep `.env` secret and out of Git. `.env.example` contains placeholders only and is safe to commit.

---

## 🚀 Local Development

```bash
git clone https://github.com/sathya-teja-agivant/team-file-drop.git
cd team-file-drop
pnpm install
cp .env.example .env
```

Add real Supabase values to `.env`, then start the app:

```bash
pnpm dev
```

The Vite/Nitro development server uses port `8080`:

```text
http://localhost:8080
```

---

## 👤 Initial Accounts

The seed routine creates an active Super Admin account:

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `alex.morgan@example.com` | `TeamDrop-2025!` |

Additional starting accounts include Room Admin and Member users. All seeded accounts use the same seed password:

```text
TeamDrop-2025!
```

Change or remove seed credentials before exposing a deployed environment. The `SAMPLE_PASSWORD` value is defined in `server/db/seed.ts`.

New registrations start in `pending` status and require approval or activation by a Super Admin.

---

## 📦 Available Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Vite/Nitro development server |
| `pnpm build` | Create a production build |
| `pnpm build:dev` | Create a development-mode build |
| `pnpm preview` | Preview the built application |
| `pnpm start` | Run the built Nitro server from `.output/server/index.mjs` |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run server Vitest tests |

---

## 🔐 Role and Permission Model

| Capability | Member | Room Admin | Super Admin |
| --- | --- | --- | --- |
| Sign in and manage own profile | Yes | Yes | Yes |
| View and upload in member rooms | Yes | Yes | Yes |
| Download or delete accessible room files | Yes | Yes | Yes |
| Create rooms and manage room members | No | Limited | Yes |
| Assign room admins | No | No | Yes |
| Approve, deactivate, or change users | No | No | Yes |

Authorization is enforced by server routes, not only by the UI.

---

## 🔌 API Overview

The backend exposes Nitro routes under `/api`:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/dashboard`
- `GET /api/activity`
- `GET|POST /api/rooms`
- `GET|PATCH /api/rooms/:id`
- `GET|POST /api/rooms/:id/files`
- `POST /api/rooms/:id/members`
- `DELETE /api/rooms/:id/members/:userId`
- `GET|DELETE /api/files/:id`
- `GET /api/files/:id/download`
- `POST /api/files/:id/link`
- `GET|PATCH /api/users/:id`

Uploads are limited to `25 MB`. Stored file bytes are private and served through authenticated routes after room membership and integrity checks.

---

## 🧪 Testing

Run the server test suite:

```bash
pnpm test
```

Tests load variables from Vite's test environment (including `.env.test`) and require valid Supabase configuration because they create and clean up records through Supabase.

Before running tests, do not use credentials for a database or storage bucket you need to preserve. Tests create temporary rows and remove their own test users, but use a dedicated Supabase project or bucket for the safest isolation.

---

## 🏗️ Production Build

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Add the four variables above to the hosting provider. Set `NODE_ENV=production` in the deployment runtime; it controls whether session cookies are marked `Secure`. Configure the session domain and HTTPS through the host.

---

## ☁️ Vercel Deployment

The repository includes `vercel.json` and a Nitro/Vite build setup.

1. Import the repository into Vercel.
2. Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, and a generated `SESSION_SECRET` to the Vercel project environment. Vercel sets `NODE_ENV=production` for production deployments.
3. Deploy with the package manager used by the repository (`pnpm`).
4. Run the SQL schema in the connected Supabase project and create the private storage bucket before the first request.

---

## 🛡️ Security Notes

- Do not commit `.env`, `.env.local`, `.env.test`, or service-role credentials.
- Supabase Row Level Security is enabled for application tables; server requests use the service-role key.
- Sessions are stored as SHA-256 token hashes in Supabase.
- Session cookies are HTTP-only and use `SameSite=Lax`.
- Download links expire after 60 seconds and are signed with `SESSION_SECRET`.
- File downloads are blocked when stored bytes do not match the recorded SHA-256 fingerprint.
- Newly registered accounts cannot sign in until a Super Admin activates them.
