# Hephaestus: project context for Claude Code

You are helping build **Hephaestus**, a desktop app for Windows and macOS. It is a student PBL (project-based learning) project built by one developer in 4 days, so keep everything simple, working and demonstrable. Prefer boring, well-known solutions over clever ones.

## What the app does
Hephaestus turns a person's Google Calendar and Gmail into one daily plan, with an AI chat that can read that plan and edit it.

1. **Google sign-in** (desktop OAuth with PKCE).
2. **Calendar sync**: read-only pull of the primary Google Calendar.
3. **Daily task list and checklist**: one list per day; add, edit, tick, delete; unfinished tasks roll over to the next day. Stored locally.
4. **Gmail sync**: read-only pull of recent inbox mail (sender, subject, snippet only). One click turns an email into a task.
5. **AI chat**: a full-screen Chat tab (its own screen, not a side panel) where the user talks to an LLM. The LLM sees today's events, tasks and mail snippets and can act through tools (create task, check off task, list events, list mail).

Typical day: the user opens the app and sees today's events plus a checklist; asks the chat "plan my day from my calendar and unread mail"; the chat creates tasks; the user ticks them off; leftovers roll over to tomorrow.

## Architecture (see docs/architecture.png)
- **Electron app, no backend server.** All data stays on the user's machine.
- **Renderer process** (React + TypeScript + Vite): the UI only. It has no Node access and never sees tokens or API keys.
- **Preload script**: exposes a small, named, typed API to the renderer through `contextBridge`. Nothing else.
- **Main process** (Node + TypeScript) owns everything sensitive, split into modules:
  - `auth/`: Google OAuth with PKCE via the system browser and a loopback redirect; stores the refresh token with Electron `safeStorage` (OS keychain-backed); keeps access tokens in memory only.
  - `sync/`: Calendar and Gmail read-only sync using plain `fetch` against Google REST APIs, with incremental sync (Calendar sync tokens, Gmail history IDs).
  - `chat/`: OpenRouter client (OpenAI-compatible API), tool-calling loop, primary model with automatic fallback to a second model, prompt-injection guards.
  - `db/`: SQLite via `better-sqlite3`, migrations, repository functions with parameterized SQL.
  - `ipc/`: the only way the renderer talks to main. Every channel is declared in `src/shared/ipc-contract.ts` and every payload is validated with `zod` in main.
- **External services**: OS keychain, Google OAuth, Google Calendar and Gmail APIs, OpenRouter (primary model Nemotron 3.5 Super VL, fallback Gemma 4 31B; the model IDs live in config, never hard-coded in logic).

## UI design (follow this exactly; simple dark theme, nothing flashy)
Dark theme only in v1. No shadows, gradients, animations or emoji (the one exception is the subtle corner glow behind the Calendar screen). Icons are small inline SVGs (18px, stroke 1.6, `currentColor`).

**Tokens** (CSS variables in `src/renderer/styles/theme.css`; never hard-code colours elsewhere):
- `--bg` #262624 (page), `--sidebar` #1F1E1D, `--surface` #30302E (cards, message bubbles), `--border` #3D3D3A, `--field` #262624 (inputs inside cards).
- `--text` #ECEBE4, `--text-muted` #B0AEA5, `--text-dim` #9C9A92 (all pass 4.5:1 on the backgrounds above).
- `--accent` #D97757 with `--on-accent` #1F1E1D text. Use the accent ONLY for: primary buttons, checked checkboxes, the progress bar, tool-action check icons, the focus ring and the border of the "Clear all local data" button.
- `--checkbox-border` #85837B.
- Type: system sans (`-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`), 14px/1.5. Screen titles 26px/600 (Chat 20px). Section labels 13px, 600, uppercase, letter-spacing 0.6px, `--text-muted`. Small text 12 to 13px.
- Serif (greeting on Today, month title and day dialog heading on Calendar): `--font-serif` = `Georgia, "Iowan Old Style", "Times New Roman", serif`. Greeting 32px, calendar month title 28px.
- Calendar tokens (used only on the Calendar screen): `--cal-bg` #121211 (page), `--cal-glow` #2B2418 (the one subtle radial glow in the top-right corner, the only gradient allowed), `--cal-cell` #1A1A19, `--cal-cell-dim` #0F0F0E (days outside the month), `--cal-border` #242423, `--cal-num-dim` #5E5D58 (numbers of days outside the month), `--cal-chip` #262624 (event chips), `--cal-ring` #E8E4D0 (cream outline of today's cell).
- Shape: radius 8px (buttons, inputs), 12px (cards), 999px (pills). 1px borders in `--border`. Focus ring: 2px accent, offset 2px.

**Layout**: fixed left sidebar 220px wide (`--sidebar`, 1px right border), main area to its right.
- Sidebar top: app name "Hephaestus" (17px/600), then nav items in this exact order: **Today, Calendar, Mail, Chat**. Each item: 18px icon, label, padding 9px 12px, radius 8px, muted text; the active item has `--surface` background and `--text`.
- Sidebar bottom (pinned): **Settings**, then the account row (round avatar with initial, email, "Signed in") under a 1px top border.
- Use a `HashRouter` (the packaged app is served from `app://hephaestus/`, not `file://`). Routes: `/` Today, `/calendar`, `/mail`, `/chat`, `/signin`, `/settings`. The sidebar items Today, Calendar, Mail and Chat each navigate to their own route and the active item follows the current route.

**Screens**
1. **Today** (`/`, content max-width 960px): first a greeting block, then the header, then two sections. **Greeting**: a large serif line (`--font-serif`, 32px) "Good morning, <first name>." before 12:00, "Good afternoon, <first name>." from 12:00 to 17:00 and "Good evening, <first name>." from 17:00 (local time); the first name comes from the signed-in Google profile, and when signed out or without a name the name and comma are dropped ("Good afternoon."). Under it one muted line computed locally (no model call): "You have N events and M tasks left today." (singular "1 event", "1 task"), or "Nothing scheduled yet. Add a task below, or ask the chat to plan your day." when both are zero. The pure functions are in `src/shared/greeting.ts`. **Header**: "Today", the day picker, "Synced x minutes ago" and a Refresh button (refreshes the calendar). Sections in this order: **Events** (card; each row has the time range in a 110px column, then the title, location dimmed), **Checklist** (4px progress bar, "x of y done", card of rows with a 22px custom checkbox, the title (struck through and dimmed when done) and a small pill for the source: Mail, Chat or Rolled over; an add-task row at the bottom). **Today has no mail section.**
2. **Chat** (`/chat`): its own full-screen tab. The main area contains ONLY the chat, in a centered column (max-width 760px): header "Chat" with a pill showing which model answered, the conversation, user messages right-aligned in `--surface` bubbles, assistant text unboxed, tool actions as small bordered chips with an accent check icon ("Created task: ..."), a delete-confirmation card with Cancel and Delete buttons, then at the bottom three quick-action pills (Plan my day, What's urgent in my mail?, Summarise my day) and a message box with an accent send button. There is NO chat panel on any other screen. The sidebar stays visible.
3. **Mail** (`/mail`, content max-width 960px): title "Mail", "Synced x minutes ago" and a Refresh button (`mail:refresh`, `mail:status`), then one card with the stored recent mail, newest first: sender in bold, subject dimmed, a one-line snippet with an ellipsis, the received time on the right, and an "Add to today" button on each row (one task per mail and day; shows "Added", disabled, if today already has a task for that mail). Empty state "Nothing in your inbox"; signed out: a short message with a link to `/signin`. Plain text only.
4. **Calendar** (`/calendar`, full width, no title bar; follows `docs/ui/calendar-reference.png`): page background `--cal-bg` with the corner glow. Header row: the month and year in the serif font on the left; on the right pill buttons "← prev", "Today", "next →" (999px radius, 1px `--cal-border`) and a "Month | Week" segmented control whose active segment is filled with `--surface`. Weekday labels MON to SUN (Monday first; uppercase, 13px, letter-spacing about 1.5px, `--text-dim`). Month grid: 7 columns, 10px gap, 14px cell radius, rows share the height equally (5 or 6 rows; 4 for a Monday-starting February), days of other months use `--cal-cell-dim`, day numbers top-left 13px `--text-dim`, today has a 2px `--cal-ring` outline and a brighter number. Each cell shows up to 3 one-line event chips (time and title, ellipsis) then "+N more". Clicking a day opens a dialog (native `<dialog>`, Escape or Close) with that day's events (time range or "All day", title, location). Week view: the same 7 columns for one week, taller cells listing every event. prev, next and Today move the month (or week). Days are real buttons with an `aria-label` giving the full date and number of events, visible focus, and arrow-key navigation. Events come from the local `events` table; the visible range plus one week either side is fetched from Google when you navigate (windowed fetch, cached 5 minutes; a sync token cannot be combined with timeMin/timeMax). Empty month: the grid still shows with the note "No events this month". Offline: stored events with "Offline, showing saved events."
5. **Sign in** (`/signin`, shown on first launch when signed out): centered 440px column with the app name, a one-line pitch, a card containing the accent "Sign in with Google" button and four plain bullets (read-only access to Calendar and Gmail; data stays on this computer; only the text sent to chat goes to the model service; token kept in the system keychain), and a "Continue without Google" link below it (checklist works offline; Calendar and mail need sign-in).
6. **Settings** (`/settings`, max-width 800px): three cards. **Google account** (email, Sign out button, note that signing out deletes and revokes the token). **Chat model** (OpenRouter API key password field with a Save key button and the note "Stored in your system keychain and never shown again", then Primary model and Fallback model text fields for model IDs). **Your data** (a note to turn on BitLocker or FileVault, a "Clear all local data" outline button with an accent border, and a note that it asks for confirmation). Show the app version at the bottom.

Always show model, email and task text as plain text. Every list needs an empty state ("No events today", "Nothing in your inbox", "No tasks yet"). Use real `<button>` and `<a>` elements with visible focus, and `aria-label` on icon-only buttons.

## Tech stack (do not swap without asking)
Electron, `electron-vite`, React, TypeScript (strict), `better-sqlite3`, `zod`, `vitest`, `electron-builder`. Plain CSS or CSS modules; no heavy UI framework. No server, no cloud database, no analytics.

## Folder layout
```
hephaestus/
  CLAUDE.md
  docs/architecture.png
  src/
    main/        index.ts, window.ts, ipc/, auth/, sync/, chat/, db/
    preload/     index.ts
    renderer/    App.tsx, styles/theme.css, features/{today,calendar,mail,chat,signin,settings}, lib/
    shared/      ipc-contract.ts, types.ts
  tests/
  .env.example   (never commit .env)
```
Each module owns its folder and exposes a small interface. Modules talk to each other through those interfaces, not through each other's internals.

## Non-negotiable security rules
1. Electron windows: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Strict Content-Security-Policy, no remote content. Deny `window.open` and block navigation away from the app; open external links in the system browser after checking the URL.
2. The renderer never receives tokens, API keys or raw Google responses. Expose only what the UI needs.
3. Validate every IPC argument and the sender in main with `zod`.
4. Google scopes are **read-only**: `calendar.readonly`, `gmail.readonly`, plus `openid email profile`. Never request more.
5. Refresh token and the user's OpenRouter key are stored only with `safeStorage`. Access tokens stay in memory. Nothing secret in SQLite, `localStorage`, logs or Git.
6. Parameterized SQL only. Store only sender, subject and snippet for mail, never full bodies.
7. **Prompt injection**: email text is untrusted data. It is always wrapped in clearly labelled delimiters in the prompt, the model has only the listed tools, tool arguments are validated in code, and destructive tools (delete) need explicit user confirmation in the UI.
8. Never log tokens, keys, prompts or mail content.
9. Render model and email output as plain text or sanitized markdown, never raw HTML.

## How to work
- Before coding a prompt's task, give a short plan (files you will create or change). Then implement.
- Make small commits with clear messages after each working step.
- Run `npm run typecheck`, `npm run lint` and `npm test` before saying you are done. Fix failures; do not weaken tests to pass.
- Do not add features, dependencies or abstractions that were not asked for. If something is ambiguous, pick the simplest option and note the assumption in your reply.
- If a library or API detail may have changed (Electron, Google APIs, OpenRouter model IDs), check its current documentation instead of relying on memory.
- When finished, report: what works, what you could not verify, and the exact commands to run it.
