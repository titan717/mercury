<p align="center"><img src="public/mark.svg" width="72" alt="Mercury mark"></p>

# Mercury

Direct messages, team docks and coding agents in one calm, keyboard-first app, drawn in the Voxel Serenity style.

This repository is the **web client** (React app) plus the **marketing landing page**. It ships with a
built-in mock API, so it runs with no server, database or account. Point it at
[api.secrets](https://github.com/titan717/api.secrets) when you want real data.

## Download the apps

Get the latest Windows, macOS (universal: Apple silicon and Intel), Linux and Android builds from [GitHub releases](https://github.com/titan717/mercury/releases/latest). They load https://secretsgg.vercel.app in a native window and update themselves. Windows SmartScreen may warn because the installer has no paid code-signing certificate (updates are still verified with Mercury's own signing key); choose More info, then Run anyway. On macOS the app is ad-hoc signed but not notarized, so the first time right-click Mercury in Applications and choose Open (or run `xattr -dr com.apple.quarantine /Applications/Mercury.app`). On Android, allow installs from your browser when asked.

## Run it

```bash
pnpm install
pnpm dev                 # app on http://localhost:5173, mock API on
```

Open the app and choose **Try the demo**, or sign in as **ava / secrets123**. Demo data lives in the
browser tab and resets on reload.

Against the real backend:

```bash
cp .env.example .env.local   # set VITE_USE_MOCKS=false and the service URLs
pnpm dev:real
```

## Deploy on Vercel

The repo is ready to import as-is. `vercel.json` sets everything; there is nothing to configure in the
dashboard beyond the optional environment variables.

| Setting | Value (from `vercel.json`) |
|---|---|
| Framework | Vite |
| Root directory | `/` (repo root) |
| Install | `pnpm install --frozen-lockfile` |
| Build | `pnpm build:site` (builds `apps/landing` into `dist/welcome`, then the app into `dist`) |
| Output | `dist` |
| Node | 20 or newer |

Routing and caching:

- `/welcome/` serves the landing page. First-time visitors to `/` are sent there once
  (`scripts/welcome.ts`); add `?app` to skip it.
- Every other path falls back to `index.html`, so deep links like `/chats/:id` or `/docks/:id` work on
  refresh.
- Hashed files under `/assets` and `/welcome/assets` are cached for a year; HTML is always revalidated
  so a new deploy shows up immediately.

Environment variables (Project → Settings → Environment Variables). With none set, the deploy runs
the demo with the mock API.

| Variable | Purpose |
|---|---|
| `VITE_USE_MOCKS` | `false` to use the real backend |
| `VITE_API_URL` | Base URL of api.secrets, e.g. `https://api.example.com` |
| `VITE_AI_URL` | Agents bridge URL (optional) |
| `VITE_VOICE_URL` | Voice and video service URL (optional) |
| `VITE_WS_URL` | WebSocket override; defaults to `${VITE_API_URL}/v1/ws` |

`VITE_` variables are baked in at build time, so redeploy after changing them. The API must allow the
Vercel domain in its CORS settings.

Pushing to `main` deploys to production; other branches get preview URLs.

### Accounts and data on Supabase

Sign-in, storage and the database run on [Supabase](https://supabase.com) through
[api.secrets](https://github.com/titan717/api.secrets). The app never holds a Supabase key: it talks to the API,
and the API keeps passwords in Supabase Auth, files in a private Storage bucket and data in Supabase Postgres
with row level security on every table. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`,
`SUPABASE_JWT_SECRET` and `DATABASE_URL` on the API (see its README). Username or email sign-in works the
same, and Settings › Server shows "Supabase Auth" once it is on.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | App dev server with hot reload, mock API |
| `pnpm dev:real` | Dev server against the real services |
| `pnpm build` | Typecheck and build the app to `dist/` |
| `pnpm build:landing` | Build the landing page |
| `pnpm build:site` | Landing and app together, as Vercel runs it |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint over `src/` |
| `pnpm test` | Vitest (jsdom) |
| `pnpm check` | Typecheck, lint, test and build |

## App flows

| Flow | Route |
|---|---|
| Entry, sign in, sign up, password reset | `/hello`, `/login`, `/signup`, `/forgot`, `/reset`, `/verify` |
| First run | `/start` |
| Home | `/home` |
| Chats | `/chats`, `/chats/:id` |
| Docks (channels, members, roles, invites) | `/docks`, `/docks/:id/:channelId` |
| Activity | `/activity` |
| Calls | `/calls` |
| Agents | `/ai`, `/ai/:id` |
| Agent plugins (coding agents, GitHub, Android) | `/ai/plugins?tab=agents\|github\|android` |
| Settings | `/settings/:section` |
| Profiles | `/u/:username` |

Keyboard: `Ctrl/⌘ K` command menu, `N` new message, `/` search, `G` then `H`/`C`/`D`/`A`/`S` to jump.

## Agent plugins

Agents → Plugins (`/ai/plugins`) connects the outside world. Every part runs only when you press its button.

- **Coding agents.** Cursor (`agent`), Codex (`codex`), OpenCode (`opencode`), Antigravity (`agy`) and Claude Code (`claude`). Pick any mix and a platform, and Mercury downloads one setup script (`src/lib/agents/installers.ts`). The script checks for Git, curl, ripgrep and Node.js, asks once before installing missing ones (brew, apt, dnf, pacman, Termux `pkg` or winget), runs each vendor's official installer, then verifies with `--version`. It is safe to re-run. The commands match [AntiGem](https://github.com/antigem/antigem).
- **GitHub.** Paste a fine-grained token and Mercury verifies it against `api.github.com`. The same token powers the agents' GitHub tools and never leaves the browser except to GitHub.
- **Android.** ADB over WebUSB with [ya-webadb](https://github.com/yume-chan/ya-webadb) in Chrome or Edge, loaded on demand (`src/lib/agents/adb.ts`). It shows device facts and a small shell, and detects or opens [AntiGem](https://github.com/antigem/antigem/releases) to run agents on the phone. Wireless pairing helpers produce `adb pair` and `adb connect` commands.

## Agents on your own device

Claude Code, Codex and Cursor run on a machine you own, not in Mercury. Mercury talks to the [ai.secrets](https://github.com/titan717/ai.secrets) bridge on that machine.

```bash
npm install -g https://github.com/titan717/ai.secrets/releases/latest/download/secrets-ai.tgz
secrets-ai pair            # same computer
secrets-ai pair --tunnel   # phone, Safari, or another machine (an https link through cloudflared)
```

Open the printed link (it lands on `/connect`, asks first, then removes the token from the address bar). Sign in to each CLI once on the device (`claude`, `codex login`, `cursor-agent login`).

- `/ai/device/:section`: Device, Tools (install and update CLIs with a live log), Agents (on/off, global context, notifications), Skills (from GitHub), REA (antigem_plugins), GitHub (gh login, scopes, commit identity).
- `/ai/d/:chatId`: a device chat with thinking, timed tools, permissions, questionnaires, model and effort chips, fork (Claude and Codex), saved prompts and usage totals.
- `/ai/term/:termId?`: real terminals (xterm over WebSocket) with phone key rows. `?program=claude&cwd=...` starts one directly.

Chats are kept in this browser and replayed from the bridge after a reconnect. Cursor's print mode has no per-action approvals and can't be forked.

## Layout

| Path | What |
|---|---|
| `src/m` | The Mercury app: shell, screens, kit components, styles (`m.css` base, `voxel.css` theme, `plugins.css`), pixel icons (`px.tsx`) |
| `src/lib/agents` | Agent installers, GitHub connection, WebUSB ADB |
| `src/api/mock` | Mock API with seeded data |
| `src/shared` | Wire contracts (REST, realtime, AI, voice) |
| `src/lib`, `src/stores` | API client, flags, AI runtime, Zustand stores |
| `src/styles` | Older styles, loaded in a low-priority cascade layer |
| `apps/landing` | Landing page, served at `/welcome/` |
| `docs/MERCURY-APP.md` | Design rules, tokens and every flow |

## Design

**Voxel Serenity**: a calm, spatial, light interface. A soft sky gradient sits behind frosted panels with
24px corners. Icons are chunky 7×7 voxel glyphs with a pale bevel, and tiles come in pastel cubes
(sky, mint, peach, rose, lilac). One deep violet (`#6a4cf0`) marks the next action. Type is Plus
Jakarta Sans and JetBrains Mono on an 8px grid. Buttons press down like keys, and motion is springy,
150–450ms and fully reduced under `prefers-reduced-motion`. Tap targets are at least 44px and text
meets WCAG AA. Every screen (Home, Messages, Docks, Activity, Calls, Agents, Plugins, Settings and
sign-in) opens with the same glass hero and voxel art, so the app reads as one place. Details in [docs/MERCURY-APP.md](docs/MERCURY-APP.md) and [cook/BRIEF.md](cook/BRIEF.md).

## Security

See [SECURITY.md](SECURITY.md). The mock API is for demos only: it keeps data in the browser and does
no real authentication. Messages are not end-to-end encrypted yet.
