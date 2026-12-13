# Daylo

A calm, local-first productivity workspace: tasks, notes, goals, habits, a focus timer, guided breathing with
relaxing soundscapes, recurring automations, and an optional AI assistant backed by free OpenRouter models.

Everything you create is stored in your browser's `localStorage`. The only server code is a small API route that
proxies assistant requests to OpenRouter so the API key never reaches the browser.

For production hosting, see the [GitHub and Vercel deployment guide](HOSTING_GUIDE.md).

## Getting started

Requires Node.js 20.9 or later.

```powershell
npm install
copy .env.example .env.local   # then set OPENROUTER_API_KEY (optional)
npm run dev
```

Open <http://localhost:3000>. The app works without an API key; the assistant replies with a setup message until one
is configured. Never put the key in a `NEXT_PUBLIC_` variable.

| Variable               | Purpose                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`   | Server-side key for the assistant. Optional.                                                  |
| `OPENROUTER_MODEL`     | Default model when the client doesn't send one. Must be one of the IDs in `lib/ai-models.ts`. |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL used for metadata, sitemap, and robots. Defaults to `https://daylo.app`.        |

## Scripts

| Command             | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Start the dev server                                    |
| `npm run build`     | Production build                                        |
| `npm start`         | Serve the production build                              |
| `npm test`          | Unit, API-route, and app-flow tests (Vitest)            |
| `npm run typecheck` | TypeScript check                                        |
| `npm run format`    | Format everything with Prettier                         |
| `npm run check`     | Typecheck, format check, and tests — run before pushing |

## Project structure

```
app/
  api/assistant/route.ts     OpenRouter proxy: validation, rate limit, model fallback
  components/
    AppShell.tsx             Landing ↔ workspace switch, onboarding, section routing
    workspace/
      WorkspaceProvider.tsx  All persisted state and domain actions (useWorkspace)
      views/                 One component per section (Today, Tasks, Notes, …)
      …                      Sidebar, Topbar, TaskList, ItemDialog, etc.
    assistant/               Chat panel, conversation history, message rendering
    onboarding/              Name prompt and guided tour
    landing/                 Marketing page
    ui/                      Small shared primitives (menu, empty state, progress)
  hooks/                     Focus timer, breathing session, automation runner, reminders, clock
lib/
  productivity.ts            Domain types and pure functions (unit tested)
  storage.ts                 localStorage keys and the usePersistentState hook
  assistant.ts               Client-side assistant request and reply cache
  ai-models.ts               Allowed free models (shared by client and server)
  breathing.ts               Breathing patterns and pure session timing (unit tested)
  ambient.ts                 Web Audio soundscapes (generated live, no audio files)
  backup.ts, dates.ts, …     Focused helpers
tests/                       Vitest + Testing Library
```

## Data and integration boundaries

- **Storage.** Tasks, notes, goals, habit check-ins, chats, and settings live in this browser only. There is no
  account, sync, or multi-user isolation. Settings can export, import, and clear the data.
- **AI.** The assistant sends the recent conversation plus a few open tasks, goals, and today's habits to OpenRouter.
  Free model providers have their own retention policies, so avoid confidential data. Replies are text only; the model
  cannot change your data.
- **Calendar** is an internal view of today's open tasks; external calendars are not connected.
- **Automations and reminders** run only while Daylo is open in a tab. Running them while the app is closed would
  need a server-side scheduler.
- **Screen time** is not available to web pages, so Daylo doesn't estimate it.
