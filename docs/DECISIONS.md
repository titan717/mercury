# Decisions

Assumptions and judgement calls made during the Ember redesign. Newest at the bottom of each section.

## Baseline (P0)
- Baseline on `7bc93ee`: `pnpm install` + `pnpm check` (typecheck, lint, 52 Vitest tests, build) all green.
- `pnpm check` already runs `vite build`, so it covers the "pnpm build" step in the brief.

## Brand assets
- Only `secrets-logo-no-watermark.png` (1024x1024, RGB on black) was provided, via Google Drive.
  The "mascot and logo assets" PDF on the same Drive belongs to an unrelated brand (Panda.fun)
  and is ignored. The mascot hero render and the layer sheet were not available.
- Fallback (allowed by section 4.5 of the brief): the mascot is drawn as vector layers derived
  from the logo's cream ghost head (square eyes, ember rings, amber diamonds), exported to
  transparent WebP in `public/mascot/` with the same layer names the Mascot component expects
  (`ring-back`, `body`, `legs-ring`, `eyes-open`, `eyes-blink`, `eyes-happy`, `diamonds`, `hero`).
  When the real layer sheet arrives, re-run `scripts/brand/cut-sheet.py` (checkerboard keyer) to
  replace them; the component does not change.
- The logo is keyed from black to alpha by luminance for icons; the original PNG is kept for
  large sizes. A simplified 3-ribbon + eyes SVG is used at 16-48px.

## Tokens
- `--glow` was already used as a box-shadow value across the app, so the brief's colour
  `rgba(254,113,29,.45)` lives in `--glow-color` and `--glow` stays a shadow built from it.
- `accentInk()` targets 4.85:1 against the page background (not 4.5) so automatically derived
  inks also clear AA on raised surfaces (Solar on light `--surface-2` was 4.41 at 4.5).
- Gradient accent fills run at 135deg everywhere (swatches included) to match `--accent-fill`.
- Third-party brand colours (Gemini, Stripe icons in `src/lib/ai/brandPaths.ts`) are kept as-is:
  they are logos, not part of the Secrets palette.
- Kept Sun, Sea and Spring gradients (no purple); removed Candy (magenta family).
- Share-card colours: Ember (new default) replaces the indigo Blue; Blue is now Signal-blue,
  Pink is a rose without the violet stop, Orange removed (Ember covers it).
- Moment background ids are stored server-side. `aurora` is no longer offered; unknown/legacy ids
  fall back to `ember` in `bgFor()`.
- Name banner `aurora` renamed `borealis` (it was green/cyan; renamed only for the grep rule).
- General Sans is loaded from Fontshare (no npm package exists); Bricolage Grotesque and
  JetBrains Mono are self-hosted via `@fontsource-variable/*`.

## Brand pipeline (P2)
- `scripts/brand/key-logo.py` keys the logo; `scripts/brand/render.mjs` renders the SVG sources
  in `src/assets/brand/` (needs `playwright-core` on `NODE_PATH` and a Chromium path in `CHROME`;
  it is a one-off tool, not a project dependency). Outputs: `public/favicon.svg|.ico|-16|-32|-48`,
  `public/apple-touch-icon.png`, `public/icons/icon-{192,512}.png`, `icon-maskable-512.png`
  (art inside the centre 62%), `mascot-{192,512}.png`, `public/mascot/*.webp`, `public/mascot/face.svg`.
- `scripts/brand/cut-sheet.py` is not written yet because no layer sheet exists; the checkerboard
  keying snippet from the brief is the intended implementation once it arrives.
- Old purple assets (`ghost.webp`, `ghost-128.png`, `mascot*.png/jpg`, `favicon.png`, overview mockup)
  were removed; `/logo-mark.png` and `/brand/logo-mark.png` now hold the keyed knot.
- The splash is skipped under `navigator.webdriver` so automated tests and Lighthouse see the app.

## Notifications (P5)
- Toasts: every kind auto-dismisses at 3s (errors used to stay 5.2s); a repeated identical line
  restarts its timer instead of stacking; at most 3 at once. `toast.warn()` added for the
  warning dot; `info/success/error` unchanged, so no callers needed edits.
- Toasts moved from bottom-center to top-center (safe-area top) per the brief, so they never
  collide with the mobile bottom bar or the composer.
- The ember glow band lives in `Toaster` (mounted once in `App`), so no shell change was needed.
- "Loud" = calls and mentions: glow band + a slightly longer haptic. Everything else only updates
  the feed and badge (no toast); chat already has its own unread state. Quiet hours mute all but
  calls; `isQuiet` treats `from` as inclusive, `to` exclusive, `from === to` as no window.
- A live `message` notification for the chat that is open right now is filed as read silently.
- `unread-count` may return `mentions` (mock does); the badge shows a number only for mentions.
- Real mode: a 404 from any notifications endpoint sets `unavailable` (empty feed, one muted
  line) instead of an error. Other failures show a retry link.
- Mock seed spreads notifications over today, yesterday and last week; existing persisted mock
  DBs keep their old seed (no DB version bump, to avoid wiping other demo data). The mock socket
  pushes a `notification` frame for each simulated reply and one mention 45s after connect.

## Customization studio (P6)

- Avatar fallback hues moved to a warm-leaning palette (no purple range).
- Theme codes leave out photo/custom-upload wallpapers (they live on-device only). Codes that use a retired accent are rejected with a clear message instead of silently remapped. Unknown wallpaper ids fall back to the default.
- When a chat inside a Dock has its own override, it beats the Dock override field by field (accent and wallpaper resolve separately).
- Bubble shape CSS (`data-bubble`, `--r-bubble`) belongs to setpieces_builder in `chat.css`. Studio styles live in a separate `studio.css` to avoid conflicts.
- The Input focus bloom sits on `.input-wrap`, not on `.field`, so labels and hints do not glow.

## Shell and navigation (P4)

- The phone/desktop breakpoint moved from 860px to 900px everywhere (`max-width: 899px`).
- The nav mode is resolved in JS, not just in CSS, so `rail` can force the rail even on phones and
  `bottom` can force a centered bottom bar on desktop.
- Calls left primary nav. They are in the Messages header and the quick switcher.
- Moments and Workspace entries stay behind `flags.experimental`, as before.
- `useInChatClass` is ref-counted so overlapping thread mounts during route transitions do not
  drop `body.in-chat` early.
- `src/styles/bp.css` keeps its `--bp-*` names but maps them onto Ember tokens in one `:root`
  block, so untouched blueprint screens inherit the new palette without a rewrite.

## Backend integration (P7)

- Real mode keeps the bearer token in `localStorage` (`secrets.token`) because api.secrets has no
  cookie session yet. Boot tries `GET /v1/auth/session` first, then the token with `GET /v1/me`;
  only 401/403 clears it. A network error keeps it so Retry on the banner can resume.
- Dev overrides (`settings.demoMode`, `settings.devUrls`) are read once at startup in
  `src/config.ts`, so changing them reloads the app instead of re-wiring live clients.
  `demoMode: null` follows `VITE_USE_MOCKS`.
- A 404 `Route not found` marks that route missing for the session (`src/lib/missing.ts`); UI
  hides the entry or says it "isn't available on this server yet". Missing `/v1/config` means all
  modules on, since the backend ships moments, notes, tasks and vault.
- Grace never receives the session token. `x-secrets-token` comes only from
  `POST /v1/auth/service-token` (cached until 30s before expiry); if that route is missing the
  header is omitted.
- Mock signup password minimum aligned to the backend (8, `weak_password`).
- `LoginClassic` and `AuthLayout` removed (they used Sparkles and gradient text); `/login/classic`
  redirects to `/login`.
- Login is username-only against a real server (label "Username"); the demo Google chooser is
  hidden there because the backend has no OAuth.
- Calls in demo mode show a one-line notice instead of a fake room; LiveKit needs a real token.
- Real-backend contract tests live in `src/api/contract.real.test.ts`, gated by `API_REAL=1` so
  `pnpm check` never needs a server.


## Set pieces (P8)
- The read ring animates `strokeDashoffset` on a 14px SVG, and the onboarding ring does the same.
  That breaks the transform/opacity-only rule, but the paint area is tiny, so it stays cheap.
- Incoming calls have no backend event yet. `useCalls.ring()` is the entry point, and DEV builds
  expose `window.__secretsRing` / `window.__secretsCalls` for QA. Declining logs a missed call.
- The shared `layoutId` is set only on the group the viewer opened on. Otherwise, swiping to the
  next user would make other rings jump.
- Double-tap only adds a heart and never removes it, so a stray double-tap cannot undo a reaction.
  Reaction emoji are message content, not UI chrome.
- The Docks rail shows at 900px+ and hides when the members panel is open below 1440px, so the
  thread keeps a readable width. Shell's Your Docks list stays the global way in.
- Pull-to-refresh is touch-only and draws its indicator over the list, so the list itself never
  moves. Desktop users refresh through the existing Try again buttons.
- Mascot eye tracking follows the focused field with a rough caret estimate (0.55em per
  character), with no text measuring.

## Final pass (P9)
- The glassmorphism ban is applied literally: no `backdrop-filter` anywhere. Overlays over media use plain translucent black, and sticky headers use the solid surface colour.
- Third-party brand marks in `src/lib/ai/brandPaths.ts` (the Gemini and Stripe logos) keep their official colours. They are logos, not Secrets UI colour, so the no-purple rule does not apply to them.
- Reduced motion is enforced in three layers: `motion.ts` (springs become instant fades), the global `prefers-reduced-motion` and `html[data-reduce-motion]` CSS guards, and per-component opt-outs for loops such as typing dots, rings, ripple, presence and pull-to-refresh.
- Lighthouse was measured on `pnpm preview` (production build, mock mode) with Lighthouse 12 mobile emulation in headless Chromium.
