# Changelog

All notable changes. Format: Keep a Changelog. Versions: SemVer (pre-1.0).

## [Unreleased]

## [0.5.0] - 2026-12-07

### Added
- **You menu** from the avatar (sidebar and a new You tab on phones): profile card, Customize profile and banner, Day/Night/Auto, Activity, docks, Connections, settings and sign out. Sidebar gains a You group with Profile and banner and Settings. Home gets a Make it yours card with setup progress. Palette commands for profile, theme, connections and settings.
- **Docks in Messages**: dock strip at the top of the list and a Docks view with every channel, plus a friend-requests row. Accepting a request offers Say hi.
- **End-to-end encryption** for DMs and groups: P-256 identity keys made on the device, private key backed up wrapped with PBKDF2-SHA256 (600k) + AES-256-GCM, per-message AES-256-GCM keys wrapped per member with ECDH + HKDF. Safety codes in chat info, unlock prompt on new devices, TLS-only fallback clearly labelled when someone has no key yet. Attachments are stored privately but not yet end-to-end encrypted.
- **Friend requests**: DMs, calls and group adds need mutual friendship (403 `friends_only` otherwise). Requests panel in Activity, accept/decline, Add friend in profile peeks.
- **Night theme** (Settings, Appearance: Day, Night, Match device). Day stays the default.
- **Animated profile banners**: Aurora, Starfield, Lava lamp, Tide, Equalizer, Orbit (paused under reduced motion).
- **Connections**: Spotify now playing (needs `SPOTIFY_CLIENT_ID` on the API), verified GitHub, and profile links for YouTube, Twitch, X, Instagram, TikTok, Reddit, Steam, Bluesky, LinkedIn and websites.
- **macOS app**: universal `.dmg` plus updater bundle in the weekly release.
- **Landing page downloads** read from the latest GitHub release.
- **Add people** to existing groups; ToS and Privacy acceptance required at sign-up.
- **Official @mercury account** and a new pixel Mercury logo everywhere.

### Changed
- Web builds get a Check for updates button.

### Fixed
- Agents used a retired Gemini model even after picking another one.


### Added
- **Desktop and Android apps**: Windows (`.exe`), Linux (`.deb`, `.AppImage`) and Android (`.apk`) builds from `native/`, released every Monday by `.github/workflows/release.yml` after each desktop installer is installed and launched in CI. The apps check GitHub releases for updates, download and restart from inside the app, and show the release notes after an update. Settings › Preferences shows the app version.
- **Profile photo and banner**: crop to WebP with location data removed, seven banner presets or your own image, upload progress, Undo, drag and drop. Tapping a name in a chat opens a profile peek.
- **Peer-to-peer calls** over WebRTC with the API as signalling (no per-minute provider).
- **Legal pages**: Terms, Privacy, Cookies and storage, Acceptable use, Community guidelines, Copyright, Account deletion, Security.
- **Web Vitals** (LCP, INP, CLS) sent to `POST /v1/vitals`.

### Security
- Session in an httpOnly `__Host-` cookie with a CSRF header; tokens never in localStorage. Strict CSP and HSTS. Dependabot, gitleaks, CodeQL and `pnpm audit` in CI. React Router 7.

### Changed
- Messages are published right after the insert and the API runs next to the database in Tokyo; delivery between two browsers measured at 0.3 to 0.8 s.
- Routes and heavy libraries (xterm, WebUSB ADB, QR) load on demand; entry bundle size is checked in CI.

### Added (earlier)
- **Your device (`/ai/device`)**: pair a PC, VPS or Termux phone running the ai.secrets bridge (`npm install -g https://github.com/titan717/ai.secrets/releases/latest/download/secrets-ai.tgz`, then `secrets-ai pair`, or `--tunnel` from a phone). `/connect` asks before pairing and removes the token from the address bar. Tabs: Device, Tools (install and update CLIs with a live log), Agents (turn agents on or off, global context, notifications), Skills (from GitHub repos), REA (antigem_plugins) and GitHub (login, scopes and commit identity).
- **Claude Code, Codex and Cursor chats (`/ai/d/:id`)**: thinking, timed tool rows, permission cards, questionnaires, a working line, and a footer with tokens, cache, time, cost and model. Switch Build or Plan, approvals, effort, thinking and model (listed by the CLI itself) from chips. Fork Claude and Codex chats, keep saved prompts, and get a banner, notification or vibration when a run needs you or finishes.
- **Terminal (`/ai/term`)**: a real shell on your device with tabs, a program grid for Grok Build, OpenCode, Gemini, DeepSeek Harness and Antigravity, and phone key rows with Ctrl and Alt.
- **New run sheet**: pick the Mercury agent, a device agent or the terminal, with a project folder and recent folders.
- **Person profile (`/u/:username`)**: a cover in the person's colour, online light, status, about, joined and in-common chips; Message, Add friend, call and copy link; docks you share and groups together. Your own page shows who can see it.
- **Settings › Profile** with a live preview of your card, colour swatches, status ideas and a save bar that appears only when something changed.
- **Settings** rows get icon cubes; Notifications draws quiet hours as a day strip and previews a notification; Privacy previews what a friend sees and sets who can see your about and status; Preferences previews Enter and clock settings; Server shows a live status light, sign-in mode and latency.
- **Changelog page** redrawn with filters, a calendar cube per week and a tone per kind of change.
- **Onboarding (`/start`)**: six calm steps after sign-up (hello, how you show up, what brings you here, pace, agents, ready). Colour and status save to `PATCH /v1/me`, pace applies notification and quiet-hour settings, an optional OpenRouter or Gemini key stays on the device. Progress is kept per user, so "Finish later" and Esc resume where you stopped. The last step suggests next moves based on your answers.
- **Agent run detail**: a run header with a phase pill and block step meter, tool cards with a tone and glyph per tool kind on a dotted timeline, a check that pops when a tool finishes, an approval card that lists what the agent wants to change with "Not now" and "Allow once", a rose error card with a one-tap fix, and token, tool and model chips.
- **Landing page redesign (`apps/landing`)** in Voxel Serenity: a hero island of SVG voxel blocks that hop when pressed with three live cards (a conversation, an agent asking to draft, a quiet-hours switch) and pointer parallax, plus working demos for messages, Docks, an agent run, the coding-agent picker (downloads the real setup script), notification pace and the latest changelog week.
- **Agents → Plugins (`/ai/plugins`)**: three tabs with a sliding block indicator and live status LEDs.
  - **Coding agents**: Cursor, Codex, OpenCode, Antigravity and Claude Code as voxel cards. Pick any mix and a platform (macOS & Linux, Windows, Android · Termux). Download builds one setup script (`.sh` or `.ps1`) that checks for Git, curl, ripgrep and Node.js, asks once before installing missing ones with brew/apt/dnf/pacman/pkg or winget, runs each vendor's official installer, verifies with `--version` and lists the sign-in commands. The script is safe to re-run. Each card also has a copyable install command and its own download. The download button packs little blocks into a box, then turns green.
  - **GitHub**: a pre-filled fine-grained token link, then paste and verify against `api.github.com/user`. Shows the avatar, login and recently pushed repos, plus a "Let agents use GitHub" switch that drives the existing GitHub tools. The token stays on the device.
  - **Android**: ADB over WebUSB via ya-webadb (loaded on demand). Shows model, Android version, chip, battery and serial; has a small shell with quick commands; detects AntiGem (`ai.antigem`) and opens it or links the APK. Plain-language errors cover a busy device, a closed picker and blocked USB, and there are `adb pair`/`adb connect` helpers for wireless.
- **Docks, Activity, Calls, Settings and sign-in in Voxel Serenity** (`src/m/screens.css`): heroes with voxel art, tone-tinted dock cards and channel pills, Activity cards with kind badges, unread LEDs, sliding filter tabs and a slide-out on remove, a Settings profile card with an icon nav rail and a stretchier toggle, and a sign-in scene with bobbing blocks, arriving bubbles and pointer parallax. Pixel icons replace lucide on all of them. Demo mode now lists devices under Settings → Devices.
- Agents lobby: floating agent tiles and three shortcut cards into Plugins. The run list gets a pinned Plugins row with GitHub and phone LEDs.
- **Voxel Serenity theme**: light sky backdrop, frosted panels, pastel cubes, a 7×7 pixel icon set (`src/m/px.tsx`), a new Home screen (`/home`) and restyled Messages.
- **Weekly changelog (`/changelog`)**: one card per week from `GET /v1/changelog`, newest first, with New, Better and Fixed tags and links to try each change. Unseen weeks get an ember node and a dot on the Changelog nav item, the You tab and Settings; opening the page marks them seen. Demo mode serves the same entries from the mock router.
- **Sign in with username or email**: one field, `@` prefix only while it looks like a username, and calm messages for lockouts and password reuse.
- **Grace on the core API**: `AI_URL` now defaults to `${API_URL}/ai`, and every Grace request carries the session so stop, confirm and Secrets tools work.
- **Add friends screen (`/friends/add`)**: search friends by name and anyone by @username, "Add by username" shortcut, a People card with Add buttons, and the friends list with a live count badge and a "No friends match" empty state. Backed by new `GET/POST/DELETE /v1/friends` endpoints in the mock API (demo db bumped to v3) and a `useFriends` store. Reachable from Profile → "Add friends".

### Polish (P9)
- Removed the last glass blurs (`backdrop-filter`) from headers, the day separator, modal scrims, the vault viewer, call labels and moments chips. Surfaces are solid now.
- Removed gradient text. `.grad-text` is solid accent, and the Grace "live" label pulses its opacity instead of using a shimmering gradient clip.
- Swept the last cool or purple-leaning hexes into the Ember neutrals: auth, the settings hero (dark and light), the agent provider panel and the vault viewer.
- Settings switches and radios now fill with the accent when on, in every theme. Before this, light mode overrode the checked state.
- Phones: `/profile` gains a Workspace group (Notes, Tasks, Vault, Notifications center). Those routes now highlight the Profile tab.
- Perf: the boot logo and the in-app logo mark are served as small WebP files (from 228 KB to 10 KB), the Fontshare stylesheet loads without blocking render, and `robots.txt` is added. Lighthouse mobile on the shell scores 98–100 for performance and 100 for accessibility, best practices and SEO.

### Changed (Ember redesign)
- **P8 set pieces + micro animations:** chat bubbles take their squircle radius from
  `--r-bubble`/`--r-scale` with `html[data-bubble]` round / soft / sharp / outline variants and
  density-driven grouping; outgoing uses `--accent-fill` + `--on-accent`. A sent bubble lifts from
  the composer and settles with a small squash, and its tick becomes a ring that fills on read.
  Typing uses the square-eyed `Typing`. Messages get a desktop hover toolbar, long-press menu and
  swipe-to-reply on touch, a Make task action (creates a task and shows a toast), a diamond
  `LikeBurst` on react, double-tap to like, and a reaction picker that pops in 30ms apart.
  Moments: the story ring expands into the fullscreen viewer through a shared `layoutId`. Swipe
  down dismisses it with scale and rubber-band, and progress shows as segmented bars. Calls:
  the incoming call screen has ripple rings, glow, staggered Accept / Decline and haptics, and
  connecting shows rings orbiting the thinking Mascot. A failed call shows a sleeping Mascot.
  Docks: a 72px server rail with a sliding active pill, channel hover toolbars (copy link, edit),
  member names coloured by role (owner ember, admin gold) and breathing presence dots.
  Onboarding: `ObScreen` takes opt-in `mascot` and `step` props, which add a guide Mascot whose
  eyes follow the focused field and caret, plus a ring that fills step by step through signup.
  Every screen's empty and error states have a Mascot mood, and Chats and Moments have touch
  pull-to-refresh with mascot rings that stretch and spin.
- **P4 shell + navigation:** breakpoint moved to 900px. Phones get a 5-tab bottom bar (Home,
  Messages, Docks, Moments, Profile) with a sliding `layoutId` pill, ember floor glow and a tinted
  36px squircle behind the active icon; 900-1279px a 72px icon rail with Docks as squircle icons;
  1280px+ a labeled 232px sidebar with Workspace (Notes, Tasks, Vault) and Your Docks.
  `settings.navLayout` (auto / bottom / rail) is honoured via `html[data-nav]`. Calls moved into the
  Messages header. New Cmd/Ctrl+K quick switcher (fuzzy search over people, chats, Docks, pages
  and commands). Route transitions (fade + 8px rise; list to thread slides on phones) honour
  `useMotionOK`. Moments ring row on Home and Messages, floating compose button on Messages,
  redesigned Home, the blueprint kit remapped to Ember tokens with hairline groups, and every
  Sparkle/Sparkles icon replaced (Orbit, MascotFace and others) with a test that guards it.
- P6 Customization studio: Settings > Appearance rebuilt around a sticky live preview (real chat bubbles, density, radius, text size, avatar shape) with Theme (radial wipe from the tap point), Accent (presets, gradients, My Colors), Bubbles, Density, Shape, Text size, Navigation, Mascot (live preview) and shortcuts. Shareable theme codes (`S1.` + base64url) with copy/import and validation. Per-chat and per-Dock theme overrides (accent + wallpaper) from the conversation info panel and the Dock members panel, scoped via CSS vars. App icon screen restyled. P3 micro-interactions: Button press scale, Toggle thumb squash-and-stretch, ListItem press, Input focus bloom on `.input-wrap`, Avatar `--r-avatar` squircle with `orbit` ring and breathing presence dot.
- **P1 tokens + palette:** new warm black / pearl palette for dark, black and light themes; Ember
  is the default accent (`g-ember`), solids trimmed to Mono, Solar, Coral, Orange, Signal, Mint;
  every purple preset, glow, banner, share colour and moment background removed. Radius, font
  size, density, bubble, avatar and nav variables added for the customization studio.
- **Settings v4:** retired accents (Midnight, Secrets, purples) migrate to Ember; app icon is now
  Knot or Mascot; new appearance, quiet hours, per-chat/per-Dock theme and developer fields.
- Display font Bricolage Grotesque and mono JetBrains Mono (self-hosted); General Sans for UI.
- Tests: AA contrast for every accent x theme, v4 migration, no purple in stylesheets.
- **P2 brand:** new knot logo (from Drive) keyed to transparent; favicon SVG/ICO/16/32/48, apple
  touch icon, PWA icons (any + maskable) and `manifest.webmanifest`; theme-color `#0B0A09`. Pearl
  ghost mascot as layered transparent WebP (`public/mascot/`) with a `Mascot` component (idle,
  happy, wave, think, sleep, celebrate; blinks, pointer-tracking eyes, CSS floor glow, offscreen
  pause, hero fallback) and a once-per-session splash.
- **P3 motion core:** `src/lib/motion.ts` (ease, durations, springs, `useMotionOK`), `Pressable`,
  `LikeBurst` (amber diamonds), `RingLoader`, `Skeleton`, `Typing` (square eyes), call ripple,
  focus bloom, presence breathe, unread ping, button sheen and theme-wipe helper. Spinner is now
  the ember ring loader; empty states use the mascot.
- **P5 notifications:** toasts are one quiet top-center pill with a status dot, 3s, swipe to
  dismiss. New notification center at `/notifications` (tabs, Today / Yesterday / Earlier, unread
  dots, swipe and hover actions, inline reply, mascot empty state, skeleton). Live
  `{ t: "notification" }` WS frame, mock endpoints and seed, 404-tolerant client, ember glow band
  for calls and mentions only, Quiet hours controls in Settings > Notifications (`isQuiet`).
- **P7 backend integration:** real-service defaults (`API :8080`, `AI :8790`, `VOICE :8791`),
  `.env.example`, `pnpm dev:real`, `pnpm test:real`. Settings > Developer: demo-mode switch and
  API / AI / Voice URL overrides with live health dots (saved settings win over env; saving
  reloads). Startup `/health` check with a one-line "Can't reach the server" banner (Retry, Use
  demo mode); subtle "Reconnecting..." chip replaces the old connection banner. Signup gains an
  email + password step with a strength meter; login, reset, verify and change-password map
  backend codes to one-line messages and hide or mark "coming soon" when a route 404s. Session
  restore falls back to the stored bearer token. Grace gets `x-secrets-token` from
  `/v1/auth/service-token` (omitted when absent). Calls: 503 -> "Calls aren't set up on this
  server". Demo Google sign-in hidden against a real server. Contract doc WS frame tables match
  `src/shared/ws.ts` (incl. `notification`). `docs/INTEGRATION-STATUS.md` records what works
  against api.secrets and what's missing.

### Added (AI blueprint, `docs/BLUEPRINT-CHECKLIST.md` → AI blueprint)
- **Models sheet (p6–7):** Best plus the 11 blueprint models (GPT-6.2 Sol/Astra, Gemini 4 Carbon/Neon,
  Claude Sonnet/Opus 5.5, Claude Fable 5.2, Kimi K3, GLM 5.3, Grok 4.7, Nemotron 3.5 Super VL) with
  brand icons, Max/New badges and Thinking suffixes. Locked on the Free plan; Apex (demo plan switch)
  unlocks them and the picked model is used for Grace chats.
- **Grace agent (`/ai/agent`, p5, p14–18):** setup progress (0/3), recents, "Put Grace to work"
  suggestions with refresh, ask/do composer with Model chip, dictation and file attach, incognito
  mode, and a session view with live steps, worked-for timer, follow-ups, stop, Sources (Web,
  Connectors), rename, privacy link and delete.
- **Account panel (`/ai/account`, p8–9):** Automations, Artifacts, Plugins, Projects, Teammates
  (create), Sessions with All/Ask/Do filter and "Start something new".
- **Plugins (`/ai/plugins`, p10–13):** Plugins/Skills × Discover/Installed, install, on/off toggles
  and search.
- **Custom providers (`/ai/providers`, p19):** Connect grid, "All 335 providers" directory, Manual
  OpenAI/Anthropic-compatible endpoints, keys on this device.
- Library, Artifacts and Teammates pages; Sessions and Plugins in the Grace drawer.

### Fixed (AI)
- The demo AI provider streamed from a removed local service and every chat failed with "Can't reach
  the AI service". It now runs in the browser, with a thought summary, web-search activity and a
  time-of-day greeting (p20–22).
- Approval prompt grammar ("The assistant wants to drafting message").

### Changed
- Default accent is now Midnight blue (new first gradient, `g-midnight`). Existing installs on the old
  purple default move to Midnight once; the purple Secrets gradient is still in Colors.
- Accent colours are split into a readable tint for text/icons (always at least 4.5:1 on the theme
  background, for every accent) and a fill colour for buttons, toggles and badges.
- Unified neutral greys across all screens with the blueprint kit's cool greys; light-theme tertiary
  text now meets AA. Hardcoded purples (auth glow, logo glow, vault, share links, accent toggle,
  date picker, demo covers, "aurora" moment background) follow the accent.
- Share card defaults to Blue. Docks: removed the "Discover" label above "Find your people", and
  the Docks title uses the standard page-title size.

### Fixed
- The demo server now returns a fresh user after `PATCH /v1/me`, so the sidebar and avatars pick up a new colour straight away.
- Page headers no longer shrink and clip their title on short mobile screens (Moments, Tasks, Vault,
  Calls).
- Demo stories now show their own backgrounds instead of all falling back to the same one.

## [0.2.0] - 2026-11-28

Screens rebuilt to match the Secrets blueprint. See `docs/BLUEPRINT-CHECKLIST.md` and
`docs/BLUEPRINT-NOTES.md`.

### Added
- Share profile (`/share`): recolourable gradient QR card (tap to cycle, six colour dots), profile
  link with Copy, "Preview for signed-out visitors" toggle, Share (Web Share or copy) and Save image
  (PNG). Other people's cards at `/share?u=<username>`.
- What's new (`/whats-new`): mascot hero, version, sectioned notes, sticky Continue. Opens once after
  an update and from Help.
- Onboarding: Welcome ("The chat app that thinks with you."), Join or sign in (email/username, then
  password; old form at `/login/classic`), Google account chooser with demo accounts, and sign-up as
  name → birthday (date picker, 13+ check) → username (live availability, free suggestions).
- Settings rebuilt per blueprint: home (profile header, QR, Apex card, list, Add account, Log Out),
  Profile, Name (with display-name styles and name banners), About (160 characters, preset chips),
  Account, Appearance (theme, accent solids/gradients/custom with live preview, clock format,
  haptics, app icon, wallpaper), Fonts, Stories privacy and enable toggle with preview, Language,
  Help, Add account, Privacy, Notifications, Storage.
- First-run tips: Chats tour, workspace tour (Today, Notes, Vault), Dock Handles tip, stories
  preview tip; "Show tips again" in Help.
- Mobile chat list per the overview mockup (Stories row, Chats, Grace button, search in header).
- Mock API: stories, notes, tasks and vault data; `POST /v1/auth/google`; sign-up without email or
  password; seeded demo stories.
- ESLint (flat config) and Vitest + Testing Library with tests for each rebuilt screen;
  `pnpm check` runs typecheck, lint, test and build.

### Changed
- Public profile (`/u/:username`): cover with back and QR buttons, overlapping avatar, Add Friend,
  "Media, files and links".
- Repo is frontend only. README rewritten; the mock API is on unless `VITE_USE_MOCKS=false`.
- Default font is the phone's font; default accent was the Secrets purple gradient (now Midnight blue, see Unreleased).

### Removed
- References to the old `apps/*` and `packages/*` monorepo layout.
- The old profile page and share-profile modal (replaced by Settings → Profile and `/share`).

## [0.1.0]
### Added
- AI section ("Grace"): drawer, usage ring, composer with effort levels, models sheet, session menu,
  incognito chats, memory, scheduled tasks, share links.
- Chats, Docks, calls, notes, tasks, vault and moments on the mock API.
- Brand assets (logo, mascot, overview mockup).
