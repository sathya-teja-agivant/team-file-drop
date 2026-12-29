# Tech Stack

- You are building a React application.
- Use TypeScript.
- Use React Router. KEEP the routes in src/App.tsx
- Always put source code in the src folder.
- Put pages into src/pages/
- Put components into src/components/
- The main page (default page) is src/pages/Index.tsx
- UPDATE the main page to include the new components. OTHERWISE, the user can NOT see any components!
- ALWAYS try to use the shadcn/ui library.
- Styling: build the interface from shadcn/ui components (Button, Card, Input, Label, Dialog, Table, Tabs, Badge, Select and so on) and give them the app's look through the theme's color variables. Do NOT hand-style elements with long Tailwind class lists, and do NOT rewrite a shadcn component's own classes. Use Tailwind utility classes only for layout around components (flex, grid, gap, spacing, responsive). If a component you need is not in src/components/ui yet, add it in the shadcn style first, then use it.
- The app has ONE appearance: light. Do NOT create a dark mode, a dark theme, a theme toggle or any `dark:` styles, and do not read `prefers-color-scheme`.
- Quality bar: the interface must be beautiful AND work. Build exactly what the spec asks for, and make every requirement reachable and usable in the UI. Every screen needs a clear layout and hierarchy, consistent spacing, and its empty, loading and error states. No lorem ipsum, and no buttons that do nothing.
- Connect as you build: before you call a piece of work done, what you wrote is used. Starting data is loaded where the app keeps its data, every function is called by the screen or code that needs it, and every component is shown somewhere. A function nothing calls does nothing for the person using the app.

Available packages and libraries:

- The lucide-react package is installed for icons.
- The `motion` package is installed for animation (use the pieces in src/components/motion.tsx).
- You ALREADY have ALL the shadcn/ui components and their dependencies installed. So you don't need to install them again.
- You have ALL the necessary Radix UI components installed.
- Use prebuilt components from the shadcn/ui library after importing them. Note that these files shouldn't be edited, so make new components if you need to change them.

# Ready-made pieces (already in the app: use them, do not rebuild them)

- Page frame: wrap the routes in src/App.tsx with `AppShell` (src/components/layout/AppShell.tsx), one `nav` entry per page, and the layout the approved blueprint names: `layout="sidebar"` (the default), `"topbar"` or `"focused"`. A one-screen app can use `"focused"`.
- Every page is a `PageContainer` holding a `PageHeader`, then `Section`s. Headline numbers on a dashboard: `StatCard`.
- Every list, table or data screen has all three states: `EmptyState`, `LoadingState`, `ErrorState` (src/components/states/).
- Entrances: `FadeIn`, `Stagger` with `StaggerItem`, `PageTransition`, `Pressable` (src/components/motion.tsx). One short entrance per section. Never loop an animation.
- Icons: import from `@/lib/icons` first (every name in it exists). Otherwise import the exact name from `lucide-react`. Never use emoji as icons.
- Data kept in the browser: keep every kind of record in a store made with `createStore` (src/lib/store.ts), with its starting data in the same call, so it is always loaded. Read it in components with `.use()` and change it with `.set()`; every screen showing it updates. Do not keep app data in useState or read localStorage yourself. If these rules give the app a database, its records go there instead, and a store holds only what stays in the browser (filters, drafts, a selection).
- Sign-in (when the app has its own users, not Supabase or Neon): use `signIn`, `signOut`, `useUser` and `RequireSignIn` from src/lib/auth.tsx for what the screens show; do not write your own. It is not protection on its own: if the app has a server, anything private is checked there too.
- Each of these files begins with a comment showing how to use it. Read it before you use the piece.
- If the user picked a theme, its instructions give the exact values for `src/globals.css` and the font to import. Follow them and keep the variable names.

<!-- nitro:start -->

## Nitro Server Layer

This project has a Nitro server layer for backend API routes. A `nitro.config.ts` at the app root sets `serverDir: "./server"` — do not move or remove it.

### vite.config.ts

`vite.config.ts` already imports `nitro` from `"nitro/vite"` and registers `nitro()` as the LAST entry in the `plugins` array. Do not move it earlier — it must run after Vite's module-transform middleware, otherwise Nitro's SPA fallback intercepts Vite internal URLs (`/src/*.tsx`, `/@vite/client`, `/@react-refresh`, `/@fs/*`) and returns `index.html`, breaking the preview.

### API Route Conventions

- Write routes in `server/routes/api/` (NEVER top-level `/api/`).
- Dynamic routes: `[param].ts`. Method-specific: `hello.get.ts`, `hello.post.ts`.
- Runtime config: `useRuntimeConfig()` (env vars prefixed with `NITRO_`).

### Imports — read carefully

Imports come from two different sources:

- `defineHandler` and `useRuntimeConfig` are imported from **`"nitro"`**.
- **Every request/response helper comes from `"nitro/h3"`** — Nitro v3 re-exports h3 utilities through that subpath. Common ones: `readBody`, `readValidatedBody`, `getQuery`, `getRouterParam`, `getRouterParams`, `createError`, `sendError`, `setResponseStatus`, `getRequestHeaders`, `getRequestURL`, `setCookie`, `getCookie`, `deleteCookie`.

Worked example — `server/routes/api/todos.post.ts`:

```ts
import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";

export default defineHandler(async (event) => {
  const body = await readBody<{ title?: string }>(event);
  if (!body?.title) {
    throw createError({ statusCode: 400, statusMessage: "title is required" });
  }
  return { ok: true, title: body.title };
});
```

### Server-side packages

Any package used inside `server/` (auth SDKs, third-party API clients) must be in `package.json`. Add it before writing the first server file that imports it. NEVER import these from `src/` — code under `src/` ships to the browser, so importing server packages there leaks them and usually breaks the build.

### Database: SQLite

Keep the app's data in SQLite, in the file `data.db` at the app root. Do NOT use Supabase, Neon, Postgres or any hosted database. Node has SQLite built in (`node:sqlite`, Node 22.13 or newer), so do not add a database package.

Make these files:

1. `server/db/schema.ts`: the tables and the starting data, as plain SQL.

```ts
export const SCHEMA = `
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

export const SEED = `
INSERT INTO tasks (title, done) VALUES
  ('Draft the Q3 budget', 1),
  ('Review vendor contracts', 0);
`;
```

2. `server/utils/db.ts`: opens the file and builds it from the two constants above.

```ts
import { DatabaseSync } from "node:sqlite";
import { SCHEMA, SEED } from "../db/schema";

// Add 1 to VERSION whenever SCHEMA or SEED changes. The database is then
// rebuilt, and the data in it is replaced by the seed data.
const VERSION = 1;

// Keep this line exactly: tests run against a separate file, data.test.db,
// which Bolt names in BOLT_DATABASE_FILE. Without it they would change data.db.
export const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");

const { user_version } = db.prepare("PRAGMA user_version").get() as {
  user_version: number;
};
if (user_version !== VERSION) {
  db.exec("PRAGMA foreign_keys = OFF");
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[];
  for (const { name } of tables) db.exec(`DROP TABLE IF EXISTS "${name}"`);
  db.exec(SCHEMA);
  db.exec(SEED);
  db.exec(`PRAGMA user_version = ${VERSION}`);
}
db.exec("PRAGMA foreign_keys = ON");
```

3. The API routes that read and write it, for example `server/routes/api/tasks.get.ts`:

```ts
import { defineHandler } from "nitro";
import { db } from "../../utils/db";

export default defineHandler(() => db.prepare("SELECT * FROM tasks ORDER BY id DESC").all());
```

Rules:
- Every table goes in SCHEMA, and every main table gets realistic starting data in SEED (about 8-15 rows), the same data the screens show. The app must start with data in it. It is the app's own data: no screen, label or message calls it sample, demo or test data.
- Pass values with `?` placeholders: `db.prepare("SELECT * FROM tasks WHERE id = ?").get(id)`. Never build SQL text from user input.
- Booleans are integers (0 or 1). Dates are text in ISO format.
- Import `db` only in files under `server/`. The browser gets data by calling `/api/...` with `fetch`.
- `data.db` and `data.test.db` (the separate file tests use) are git-ignored. Never commit them.
- To check your work, use the `execute_sqlite` tool: it runs SQL on the same file, so you can read back what the app saved. Whatever you create with it must also be in SCHEMA or SEED, because the file can be deleted.

### Common mistakes

- `import { readBody } from "nitro"` → wrong. h3 utilities are not exported from `"nitro"`. Use `"nitro/h3"`.
- `import { readBody } from "h3"` → wrong. Even though Nitro is built on h3, you import through `"nitro/h3"` (the version Nitro re-exports), not `"h3"` directly.
- `nitro()` placed before `react()` in `plugins` → wrong. Must be the LAST entry, otherwise the SPA fallback intercepts Vite internals.
- Omitting `nitro()` from `vite.config.ts` entirely → `/api/*` returns `index.html` instead of JSON.
- Importing server-only packages or referencing server-only env vars (`process.env.DATABASE_URL`, secrets) from `src/` → wrong. The Vite client bundle is public; this leaks them. Server code lives in `server/` only.

<!-- nitro:end -->
