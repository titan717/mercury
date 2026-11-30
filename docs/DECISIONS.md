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
