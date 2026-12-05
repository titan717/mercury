# Mercury app: design and flows

One visual identity on every screen: **Voxel Serenity**, a calm, atmospheric and spatial interface. It uses
tactile voxel elements, soft light, generous negative space and quiet depth. UI consistency follows
shadcn (structure), Magic UI and rareui (motion details) and Three-style isometric tiles. Messaging,
docks and coding agents share it, so the product reads as one place.

## Rules

- **One action colour.** Deep violet `--ember` (`#6a4cf0`) marks the next action, the selected state
  and focus. Pastels are for tiles and status, never for body text.
- **Float, don't box.** The sky gradient sits behind frosted panels (`--glass`, 24px radius, one soft
  violet shadow). Inside a panel, group with space first, then a soft row card. No cards inside cards.
- **Cubes carry meaning.** Every icon is a 7×7 voxel glyph (`src/m/px.tsx`) with a pale bevel on
  each top face. Coloured tiles (`.cube[data-tone]`: sky, mint, peach, rose, lilac) say what kind of
  thing a row is.
- **Tactile controls.** Buttons and tabs have an inner bottom edge and press down 1–2px on `:active`.
  Toggles and segmented controls slide with a spring.
- **Mono for machine text.** Commands, handles, times, counts and serials use JetBrains Mono.
- **Never rush.** Every connect or install step waits for the user's press, explains itself in one
  line and can be left and resumed. Errors are plain language with the fix in the sentence.
- **Motion** runs 150–450ms. Entrances rise 6–10px with a 40–60ms stagger, and confirmations pop
  with a spring (`--spring`). Only a few things loop: floating tiles, live LEDs and the busy USB cable.
  `prefers-reduced-motion` stops every loop.
- **Access.** Text meets WCAG AA, every tap target is at least 44px, tabs support arrow keys, and
  status changes are announced (`aria-live`).

## Tokens (`src/m/m.css`, `src/m/voxel.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#f1eefb` | canvas under the sky gradient |
| `--glass / --glass-hi` | `rgba(255,255,255,.66) / .86` | panels, cards |
| `--ink / --ink-2 / --ink-3` | `#1e1b2e #57526b #6c6682` | text steps |
| `--ember / --ember-hi / --ember-ink` | `#6a4cf0 #7a5ff6 #5b3fd6` | primary action, links |
| `--sky --mint --peach --rose --lilac` | `#dfe9fd #d8f5e9 #fde6cf #fbe0ea #e9e2fd` | cube tints |
| `--ok / --warn / --bad` | `#23a072 #c97a1f #dc3f56` | status only |
| `--ease / --spring` | `cubic-bezier(.22,1,.36,1)` / `cubic-bezier(.34,1.4,.5,1)` | motion |

Type: Plus Jakarta Sans Variable for UI and titles, JetBrains Mono for machine text. Radius 10 / 14 / 20,
24 for panels. Spacing on an 8px grid.

## Layout

- Desktop (>= 900px): a 248px floating sidebar, a 340px list panel and a detail panel, each a separate
  frosted card 12px apart.
- Mobile: one pane at a time with a floating tab bar (Home, Messages, a centre compose cube, Agents,
  Activity). Detail screens show a back pill.
- `Cmd/Ctrl K` opens the command menu everywhere.

## Flows

| Flow | Path | Activation |
| --- | --- | --- |
| Create account / sign in | `/signup`, `/login` (username or email): glass form beside a voxel scene with arriving bubbles and pointer parallax | session |
| Home | `/home`: greeting, quick tiles, resume, agent runs, docks, changelog | first action |
| Message | `/chats`, `/chats/:id`: list, bubbles, reply, react, composer | message sent |
| Docks | `/docks`: hero island, tinted dock cards, Join pop, discover search; `/docks/:id/:channel`: badge card and channel pills | joined or created |
| Agents | `/ai`, `/ai/:id`: lobby with floating agent tiles, starters, plugin shortcuts; runs with streamed reasoning, tool rows with Allow/Deny, effort, stop, regenerate | first run |
| Plugins | `/ai/plugins?tab=agents\|github\|android`: coding-agent setup scripts, GitHub token connect, Android over WebUSB ADB | agent installed / account or phone connected |
| Activity | `/activity`: ringing bell hero, unread pills, sliding filter tabs with counts, kind-badged cards, hover tools, slide-out remove | caught up |
| Calls | `/calls`: hero, talk-time stats, redial cubes | call placed |
| Changelog | `/changelog` | seen |
| Settings | `/settings/:section`: profile card, icon nav rail (chips on phones), tinted section header, glass cards, voxel toggles | saved |

Screen styles for Docks, Activity, Calls, Settings and sign-in live in `src/m/screens.css` and share the `vx-*` hero, stats and section classes.

### Plugins in detail

- **Coding agents** (`src/lib/agents/installers.ts`): Cursor, Codex, OpenCode, Antigravity, Claude Code.
  The script only uses each vendor's official installer. It asks before installing the Git, curl,
  ripgrep or Node.js prerequisites, then verifies the binary. Unsupported platform and agent pairs
  are disabled with a reason.
- **GitHub** (`src/lib/agents/github.ts`): fine-grained token, verified against `/user`, repos from
  `/user/repos`. The token is shared with the agents' GitHub tools (`useAiSettings.githubToken`).
- **Android** (`src/lib/agents/adb.ts`): `@yume-chan/adb` over WebUSB, imported on demand. Device
  facts come from `getprop`, battery from `dumpsys battery`, AntiGem detection from `pm list packages`,
  and launch uses `monkey -p ai.antigem`.

All data goes through `src/lib/api.ts` and the stores, so screens run on the mock API (default) or on
api.secrets with `VITE_USE_MOCKS=false`.
