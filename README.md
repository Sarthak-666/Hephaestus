# Hephaestus

A desktop app for Windows and macOS that turns your Google Calendar and Gmail into one daily plan, with an AI chat that can read and edit that plan. Everything stays on your computer.

> Work in progress. This README covers setup so far; the full documentation comes with the final release.

## What is in the app

- **Today**: a greeting, today's events and the daily checklist (add, edit, tick, reorder, roll over). The chat can add and tick tasks here. Mail is no longer shown on this screen.
- **Calendar**: a Monday-first month grid (or a single week) of your Google Calendar events. Click a day to see its events, use prev, Today and next to move around, and arrow keys to move between days. Months you open are fetched from Google on demand and stored locally.
- **Mail**: your 25 most recent inbox emails (sender, subject and a one-line snippet only), each with an **Add to today** button that creates one "Reply: …" task.
- **Chat**: ask about your day or have it plan your checklist; deleting a task always needs your confirmation.
- **Settings**: Google account, chat model and API key, and **Clear all local data**.

## Requirements

- Node.js 22.12 or newer (developed with Node 24)
- A Google account
- For Google sign-in: a Google Cloud project (free), set up as below

The checklist works without any Google setup. Calendar and mail need sign-in.

## Set up Google sign-in

Hephaestus signs in with your own Google Cloud OAuth client. It only asks for **read-only** access to Calendar and Gmail, plus your name and email.

1. **Create a project.** Open the [Google Cloud console](https://console.cloud.google.com/), and create a new project (for example "Hephaestus").
2. **Enable the APIs.** Go to **APIs & Services > Library**, search for **Google Calendar API** and click **Enable**, then do the same for **Gmail API**.
3. **Configure the consent screen.** Go to **Google Auth platform > Branding** and click **Get started**:
   - App name: `Hephaestus`, user support email: your email.
   - Audience: **External**.
   - Contact information: your email. Accept the policy and click **Create**.
4. **Add yourself as a test user.** Go to **Google Auth platform > Audience**. Leave the publishing status on **Testing**. Under **Test users**, click **Add users**, add the Google account you will sign in with, and save. Only test users can sign in while the app is in Testing.
5. **Add the scopes.** Go to **Google Auth platform > Data Access > Add or remove scopes** and add exactly these, then save:
   - `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/gmail.readonly`
6. **Create the OAuth client.** Go to **Google Auth platform > Clients > Create client**, choose application type **Desktop app**, name it `Hephaestus Desktop` and click **Create**. Copy the **Client ID** and **Client secret**.
7. **Add them to `.env`.** In the project folder, copy `.env.example` to `.env` and fill in both values:

   ```
   GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```

   `.env` is git-ignored; never commit it. Restart `npm run dev` after changing it.

### How sign-in works

- Clicking **Sign in with Google** opens Google's consent page in your normal browser. Hephaestus listens on `127.0.0.1` on a random port for Google's redirect, using PKCE and a random `state` value. If you do not finish within 2 minutes, sign-in stops with a message.
- Because the app is in Testing, Google shows a "Google hasn't verified this app" warning. Click **Continue**. On the consent page, keep **both** the Calendar and Gmail boxes ticked; Hephaestus needs both and will ask you to sign in again otherwise.
- The refresh token is encrypted with the operating system's keychain (Electron `safeStorage`) and stored in the app's data folder. Access tokens stay in memory only. No token is ever written to the database, logs or the app's UI.
- **Sign out** (in Settings) deletes the stored token and revokes Hephaestus's access at Google.

**Troubleshooting**

- *"Google sign-in is not set up in this build"*: `.env` was missing or incomplete when the app was built. Fill it in (or set the environment variables) and rebuild or restart `npm run dev`.
- *"Error 403: access_denied"* in the browser: the account is not a test user (step 4).
- *"Google did not return a refresh token"*: remove Hephaestus at [myaccount.google.com/permissions](https://myaccount.google.com/permissions) and sign in again.

## Run and test

```
npm install
npm run dev        # start the app
npm run typecheck
npm run lint
npm test
```

## Install

Download the installer for your system from the latest successful run of the **Build installers** workflow (GitHub > Actions > the run > Artifacts): `hephaestus-windows` contains the `.exe`, `hephaestus-macos` contains the `.dmg`.

Version 1 is **not code-signed** (signing certificates cost money), so your system will warn you the first time. This is expected:

- **Windows:** SmartScreen shows "Windows protected your PC". Click **More info**, then **Run anyway**.
- **macOS:** Right-click (or Control-click) the app and choose **Open**, then click **Open** in the dialog. You only need to do this the first time. If macOS says the app is "damaged" (it can on Apple Silicon for unsigned apps), run `xattr -cr /Applications/Hephaestus.app` in Terminal once and open it again.

The app stores its data (database and encrypted tokens) in your user profile: `%APPDATA%\hephaestus` on Windows, `~/Library/Application Support/hephaestus` on macOS. **Settings > Your data > Clear all local data** removes it, and uninstalling alone does not.

## Build installers yourself

```
npm run dist:win   # Windows installer (NSIS) into dist/
npm run dist:mac   # macOS .dmg into dist/ (only works on a Mac)
```

Each command first builds the app, then packages it with electron-builder (`electron-builder.yml`). Only the built app is packaged: no sources, tests, docs, `.env`, databases or source maps. `better-sqlite3` ships a prebuilt Node-API binary that works in Electron as it is, so nothing is compiled during packaging; the `.node` files are unpacked from the asar archive so they can load. The packaged binary also has Electron's `runAsNode` fuse turned off (see `docs/security-review.md`).

### Google credentials at build time

The installer needs your Google client ID and secret inside it, because the app has no server. They are read **at build time**, from either:

- a local `.env` file (see "Set up Google sign-in"), or
- environment variables `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. In GitHub Actions these come from repository secrets: **Settings > Secrets and variables > Actions > New repository secret**, add both names.

They are compiled into the main-process code only. They are never committed (`.env` is git-ignored) and are never given to the page. Without them the installer still builds and runs, but **Sign in with Google** explains that sign-in is not set up in this build.

**A Desktop-app client secret is not truly secret.** Anyone who has the installer can extract it, and Google's own documentation says installed apps cannot keep a client secret confidential. That is why sign-in uses PKCE and a one-time loopback redirect, which protect the login even if the client secret is known. The secret only identifies *this app* to Google. It does not give access to anyone's account. Do not reuse a client that has other powers, and keep the consent screen scopes read-only.

**The OpenRouter key is different: it is never bundled.** Each user enters their own key in the Chat tab (or Settings) when they first use the chat. It is stored on their computer encrypted with the operating system's keychain, is never shown again, and never leaves the main process.

### Continuous integration

`.github/workflows/build.yml` runs on every push to `main` and on manual dispatch (Actions > Build installers > Run workflow). For Windows and macOS it installs dependencies with `npm ci`, runs typecheck, lint and tests, builds the installer and uploads it as a workflow artifact. A failing check stops the build, so an installer is only produced from code that passes.
