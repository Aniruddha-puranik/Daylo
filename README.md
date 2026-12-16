# Daylo

A calm, local-first daily planner: tasks with real dates and repeats, a focus timer, guided breathing, habits and a
weekly review. Everything is stored on your device. No account, works offline, installable as an app.

## Features

- **Today, Upcoming, Inbox, Projects.** Due dates, times, repeats, priorities, time estimates, steps (subtasks)
  and notes. On wide screens Today adds a column with the week, an hour-by-hour schedule and the days ahead.
- **Quick add in plain language.** `Call Sam tomorrow 4pm #work !1 ~20m` or `Standup every weekday 9:30am`.
  Press <kbd>N</kbd> anywhere to add, <kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> to search and jump.
- **Plan my day.** Lays today's tasks out as time blocks you approve before anything changes. Works on the device;
  uses AI for smarter plans when the server has an OpenRouter key, or when you connect your own OpenRouter account
  in Settings.
- **Focus.** Pomodoro-style timer that keeps running while you move around the app, with automatic breaks.
- **Meditate.** Twelve guided sessions (beginners, stress, focus, sleep, kindness, morning) from 3 to 30 minutes,
  with recorded narration, captions, background sound and an unguided timer.
- **Breathe.** Three guided patterns with synthesized ambient sound (no audio files).
- **Calendar.** Day and week views: drag tasks onto a time, drag a block's edge to resize it, drop one on the tray
  to unschedule it, or click an empty slot to add a task there. On touch, press and hold to pick a task up.
- **Habits.** Planned weekdays, streaks that skip rest days, a check-off strip on Today, and counted goals such as
  8 glasses of water, tapped one at a time.
- **Daily check-in.** Mood, energy and a journal line on Today; Review shows how the week felt.
- **Weekly review.** Tasks done, focus time, habit consistency, mood and energy, and overdue work to carry over.
- **Reminders** for timed tasks while Daylo is open, plus a calendar export (.ics with alerts) so your calendar app
  reminds you when it is closed. **Export / import**, light and dark themes, a time-of-day background glow.
- **Daylo 1 users** have their tasks, habits and focus history brought over automatically on first launch.

## Getting started

Requires Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env.local   # optional: add OPENROUTER_API_KEY for AI planning
npm run dev                  # http://localhost:3000
```

| Script           | What it does                               |
| ---------------- | ------------------------------------------ |
| `npm run dev`    | Development server                         |
| `npm run build`  | Production build                           |
| `npm run check`  | Typecheck, lint, format check and tests    |
| `npm test`       | Tests only (`npm run test:watch` to watch) |
| `npm run format` | Format everything with Prettier            |

## How it is built

Next.js 16 (App Router), React 19, TypeScript (strict), Dexie (IndexedDB), Zod, CSS Modules, Vitest.

```
src/
  app/            routes: one URL per screen, plus the /api/plan route, icons and manifest
  components/     shell (sidebar, tab bar, command menu), tasks, focus timer, UI primitives
  features/       one folder per screen
  lib/            pure logic: dates, repeats, quick-add parser, selectors, planner, timer
  lib/db/         schema (Zod), database (Dexie), repositories, backup and migration
tests/            unit, data-layer and API route tests
public/sw.js      service worker: offline support and notifications
```

**Data.** Records are validated with Zod on every write and carry `id`, `createdAt`, `updatedAt` and a `deletedAt`
tombstone, so deletes can be undone and a sync engine can be added later without a schema change. Schema changes go
in a new `version()` block in `src/lib/db/database.ts`; existing versions are never edited.

**Dates** are calendar strings (`YYYY-MM-DD`, `HH:mm`) rather than timestamps, so a task due on Friday stays on
Friday across time zones and daylight saving.

**AI planning.** `/api/plan` only accepts same-origin requests, validates input and output with Zod, drops task ids
the model invented, and is rate limited per client (shared across instances when Upstash Redis is configured). If
the AI is unavailable, the app falls back to the on-device planner.

**Your own OpenRouter key.** People can connect their own OpenRouter account in Settings (OAuth with PKCE, or by
pasting a key), so planning runs on their account. Following OpenRouter's guidance, the key is never stored where page
scripts can read it: the server trades the sign-in code for the key and returns it in an encrypted (AES-256-GCM),
`HttpOnly`, `SameSite=Strict` cookie scoped to `/api`. Daylo keeps no copy, and backups and exports never include it.
`/api/plan` uses that key first, then the server's, then the on-device planner. Requires `KEY_COOKIE_SECRET`.

## Meditation narration

The narration in `public/voice` is generated with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open-source
neural voice (Apache-2.0) that runs locally. After editing a script line in `src/lib/meditation.ts`, render the
changed lines (needs ffmpeg; a test fails until every line has audio):

```bash
cd scripts/voice
npm install
npm run generate                              # only new or changed lines are rendered
npm run generate -- --voice bf_emma           # switch voice (re-renders everything)
```

## Deploying

Any Node host works; Vercel needs no configuration. Set `OPENROUTER_API_KEY` and `KEY_COOKIE_SECRET` (and optionally
`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and `NEXT_PUBLIC_SITE_URL`) in the host's environment
settings, never in a committed file. Without `KEY_COOKIE_SECRET` the "connect your own account" option is hidden.

## Roadmap

- Optional accounts and sync across devices (the data model is ready for it)
- Push reminders when the app is closed (needs sync's server side)
- Goals linked to tasks, and a calendar view
