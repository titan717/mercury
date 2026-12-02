# Mercury landing page

The marketing site for Mercury: encrypted messaging, team Docks and AI coding agents in one app.

## Run it

```bash
cd apps/landing
npm install
npm run dev       # http://localhost:5280
npm run build     # type-checks, then builds to dist/
```

The hero's 3D orbit is drawn by a small Rust module compiled to WebAssembly (`engine/`).
The built file is committed as `public/engine.wasm`, so you only need Rust if you change it:

```bash
rustup target add wasm32-unknown-unknown
npm run wasm
```

If WebAssembly can't load, `src/lib/engine.ts` falls back to a TypeScript copy of the same rasterizer.

## How it is built

| Part | What it does |
| --- | --- |
| `engine/src/lib.rs` | `no_std` Rust ASCII rasterizer: three orbit rings and a core, shaded into a character grid |
| `src/lib/crt.ts` | WebGL pass that bends the canvas into a CRT tube: barrel warp, scanlines, bloom, phosphor tint |
| `src/components/Crt.tsx` | The hero terminal: HUD, boot log and a small shell (`help`, `seal`, `agents`, `phosphor`…) |
| `src/components/Seal.tsx` | Pinned scroll story: a message is typed, sealed, relayed as ciphertext and opened |
| `src/components/Index.tsx` | `ls ~/mercury`: each folder opens a live mini demo of the feature |
| `src/components/Agents.tsx` | Agent terminal with streaming output, a tool approval prompt and a diff |
| `src/components/Rest.tsx` | Ticker, BYO-model patch bay, spec sheet, FAQ, closer and footer |
| `src/lib/scroll.ts` | Lenis smooth scroll wired to GSAP ScrollTrigger |

## Design rules

- One style: a warm-black stage, pearl type and one Ember phosphor (`#FF8A3D`), taken from the app's `docs/DESIGN.md`.
- Retro comes from terminal grammar (mono caps labels, brackets, inverted slabs, dotted leaders, key hints), never from extra colours.
- No mascot, no gradient text, no glass, no emoji UI.
- Fonts: Bricolage Grotesque (display), General Sans (body), JetBrains Mono (labels and terminals).

## Keys

| Key | Action |
| --- | --- |
| `P` / `1`–`4` | Change the CRT phosphor |
| `M` | Sound on or off |
| `C D V O W K` | Open a folder in the index |
| `R` | Run the agent demo again |
| `Y` / `N` | Approve or deny the agent's edit |
| `?` | Show every shortcut |

Motion respects `prefers-reduced-motion`.

## First-visit welcome

The app serves this page at `/welcome/`. `pnpm build:site` builds it and copies it into
`dist/welcome`; `scripts/welcome.ts` then adds a tiny gate to the app's `index.html`:

- the first visit to `/` on a device goes to `/welcome/` once
- returning visitors (a `mercury.welcomed` or `secrets.*` key in localStorage), deep links,
  `/?app` and automated browsers go straight to the app
- "Open Mercury" on the welcome page enters the app

A plain `pnpm build` without `apps/landing/dist` builds the app with no gate.
