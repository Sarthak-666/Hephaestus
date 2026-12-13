# Hephaestus
# Hephaestus

A desktop app for Windows and macOS that turns your Google Calendar and Gmail into one daily plan, with an AI chat that can read and edit that plan.

## Features

- **Daily checklist:** add, edit, reorder and tick off tasks. Unfinished tasks roll over to the next day. Works offline without an account.
- **Calendar sync:** read-only view of your primary Google Calendar.
- **Gmail sync:** recent inbox mail (sender, subject and snippet only), with one-click email-to-task.
- **AI chat:** ask it to plan your day, find urgent mail or manage tasks. It falls back to a second model if the first fails.

## Architecture

There is no backend server, and data is stored on your machine.

![Architecture](docs/architecture.png)

- **Renderer** (React): UI only, with no access to Node, tokens or keys
- **Preload:** a small typed API between the UI and the main process
- **Main process:** authentication, sync, chat and the SQLite database

## Tech stack

Electron, electron-vite, React, TypeScript, SQLite (better-sqlite3), Zod, Vitest, OpenRouter

## Setup

### Requirements

- Node.js and npm
- A Google Cloud project
- An [OpenRouter](https://openrouter.ai) API key

### Google Cloud

1. Enable the Google Calendar API and Gmail API.
2. Set up the OAuth consent screen in Testing mode and add yourself as a test user.
3. Create an OAuth client of type **Desktop app**.

### Run the app

```bash
npm install
cp .env.example .env    # Windows: copy .env.example .env
npm run dev
```

Before running `npm run dev`, add your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`. Enter your OpenRouter key in the app under **Settings**.

### Checks

```bash
npm run typecheck
npm run lint
npm test
```

## Security and privacy

- Google access is read-only.
- The sign-in token and API key are encrypted using the operating system's secure storage.
- Email bodies and attachments are never fetched or stored.
- Email and calendar text is treated as untrusted input to reduce prompt-injection risk.
- The chat cannot delete a task without your confirmation.
- The local database is not encrypted by the app, so turn on BitLocker or FileVault.
- Chat requests send your message, today's events and tasks, and recent mail snippets to the model provider through OpenRouter.

## Limitations

- Calendar and mail cannot be edited from the app.
- No cloud sync or backup.
- Dark theme only.
