# Secrets design system

Lit from within: a black stage, pearl surfaces, one ember accent. Calm by default, one loud
thing per screen (a glow, a big heading, an unread state).

## Lean rule
Black, pearl, one ember accent. The mascot is the only illustration. Gradients live only in
rings and glows. Never: sparkle icons, glass everywhere, cards inside cards, rainbow gradients,
gradient-text headlines, floating orbs, filler copy, emoji as UI, stock illustrations.

## Tokens (`src/styles/tokens.css`)
| Token | Dark | Black | Light |
| --- | --- | --- | --- |
| `--bg` | `#0B0A09` | `#000` | `#FBF8F5` |
| `--surface-1..4` | `#141211 #1D1A18 #26221F #322D29` | `#0A0908 #141211 #1D1A18 #26221F` | `#FFF #F5F0EB #EBE4DD #DDD4CB` |
| `--text / -2 / -3` | `#F4EDE8 #A39B94 #8C847D` | same | `#1A1511 #6B625A #756B62` |
| `--border` | `rgba(255,240,230,.08)` | same | `rgba(26,21,17,.09)` |

Accent (Ember): `--accent` ink `#FF8A3D` on dark, `#C2410C` on light; `--accent-solid #FE711D`;
`--accent-fill linear-gradient(135deg,#FF8A2A,#FE5A1B)`; `--on-accent #120A05` (never white on
orange: 2.8:1). `--ring-gradient`, `--ring-conic`, `--glow-color`, `--floor-glow` for rings and glows.
Light theme swaps the orange glow for a soft warm-gray shadow.

Status: `--online #57F287`, `--idle #FEE75C`, `--success #00BA7C`, `--warning #FFC040`,
`--danger #F43F5E`, `--like var(--accent)`.

### Accent presets (`src/lib/theme.ts`)
Gradients: Ember (default, first so unknown ids fall back to it), Sun, Sea, Spring.
Solids: Mono, Solar, Coral, Orange, Signal, Mint. Custom colours via the picker.
`onColor()` judges a gradient by its midpoint and returns `#120A05` or white.
Tests enforce AA (4.5:1) for ink-on-surface (3 surfaces x 3 themes) and text-on-fill.

### Customization variables
Written on `<html>` by `applyAppearance()`:
`--r-scale` (0.5-1.5), `--font-scale` (0.9-1.2), `data-density` (compact/default/cozy -> `--density`),
`data-bubble` (round/soft/sharp/outline), `data-avatar` (squircle/circle -> `--r-avatar`),
`data-nav` (auto/bottom/rail), `data-mascot` (full/calm/off), `data-reduce-motion`.

## Type
UI: General Sans. Display (big headings, splash wordmark, empty states): Bricolage Grotesque.
Mono (usernames, metadata): JetBrains Mono. Scale 12/14/16/20/28/40 x `--font-scale`; body
line-height 1.45.

## Shape and spacing
Squircle language. Radii `--r-1..4` = 8/12/16/24 x `--r-scale`, plus `--r-pill`, `--r-bubble`.
4px grid. Hairline dividers instead of cards; no cards inside cards.

## Icons
lucide-react only, strokeWidth 1.75, sizes 16/20/24. Active = `fill="currentColor"
fillOpacity={0.18}` + accent ink inside a 36px squircle tinted `--accent-tint`, ember floor glow
underneath. Moments use a ring icon (Orbit/CircleDot); Grace uses the mini mascot face.

## Motion (`src/lib/motion.ts`)
Micro 90-140ms, standard 200-320ms, hero 400-700ms. Ease-out to enter, springs only for press and
pop. Animate transform and opacity only. `useMotionOK()` honours both `settings.reduceMotion` and
`prefers-reduced-motion`; when false, swap motion for fades or nothing. Pair key interactions with
`haptic()`.

## Mascot
Rings are the signature motif (story rings, online orbit, focus rings, loaders, unread pings).
Amber diamonds are the particle shape. Square eyes become the typing indicator. Floor glow sits
under the active tab, floating buttons and modals.

## Notifications
- **Toast** (`src/ui/Toaster.tsx`): one line, top-center pill on `--surface-3` with a hairline
  border, a 7px status dot (accent / success / warning / danger), no icon, no close button.
  Enters with `spring.pop` (fade only under reduced motion), leaves after 3s or on an 80px
  sideways drag. Long lines ellipsize.
- **Glow band** (`.notif-glow`): radial ember wash 72px tall across the top edge for 2.6s, only
  for calls and mentions, never during quiet hours (calls excepted).
- **Center** (`/notifications`): pill tabs All / Mentions / Calls / Docks (count on Mentions
  only), group labels Today / Yesterday / Earlier, hairline rows: 40px avatar (mascot face for
  system rows), one ellipsized line (title in ink, body in `--text-3`), mono time, 7px
  `.unread-dot`. Desktop: Reply / Mark read / Delete fade in on hover or focus. Touch: swipe right
  = read, swipe left = delete (labels fade in behind the row), Reply stays visible. Inline reply
  is a pill input under the row; Enter sends, Escape closes. Empty state uses the sleeping
  mascot; loading uses `Skeleton` rows.
- Badge hook: `useNotificationUnread()` / `useUnreadNotifications()` in
  `src/stores/notifications.ts`: dot when anything is unread, number only for mentions.

## Customization studio (P6)

- `src/routes/settings/Studio.tsx` is Settings > Appearance. The preview card is sticky at the top and renders real `.msg-row` / `.bubble` markup, so it follows `data-bubble`, `--r-scale`, `--font-scale`, `--density` and `--r-avatar` with no separate styles. Extra preview rows hide under 600px.
- Sections are separated by hairlines; there are no nested cards. Segmented controls use a motion `layoutId` pill. Theme changes go through `applyWithWipe` from the tap point; reduced motion swaps instantly.
- Theme codes: `S1.<base64url JSON array>` with 11 fields (theme, accent id or custom hex, bubble, density, radius, font scale, avatar, nav, mascot, font, wallpaper). `decodePreset` in `src/lib/themeCode.ts` validates ranges and enums.
- Scoped overrides: `useThemeOverride(chatId, dockId)` returns a style object (`scopedAccentStyle`: --accent, --accent-tint, --like and others) plus a wallpaper. ChatView applies it on `.chat-wrap`, and DocksPage applies it on the split container. The picker lives in `src/routes/chats/ThemeOverridePicker.tsx` (`.tov` classes in `src/styles/studio.css`).
- UI kit: Button `whileTap` 0.97 (spring.press), ListItem 0.985, Toggle thumb travels on spring.pop with a scaleX/scaleY squash. Avatar `shape` is optional: when omitted, `avatar-auto` follows `--r-avatar`. `orbit="new" | "online"` draws a ring; online presence dots breathe.

## Shell and navigation (P4)

- Modes: `bottom` (phones, under 900px), `rail` (900-1279px, 72px), `sidebar` (1280px+, `--sidebar-w`).
  `useNavMode()` in `src/routes/shell/nav.ts` resolves the mode from `settings.navLayout` and
  matchMedia, and it is exposed as `.shell[data-mode]`. Tab definitions live in `TABS` / `WORKSPACE`.
- TabIcon: the active tab gets a framer `layoutId="tab-pill"` pill and an ember floor glow. The
  icon sits in a 36px squircle tinted with `--accent-tint`, with `fill=currentColor` at fillOpacity .18.
  Badges come from `NavBadge`: a dot, or a number for mentions only.
- Quick switcher (`QuickSwitcher.tsx`): Cmd/Ctrl+K opens it, state is `ui.switcherOpen`, ranking
  comes from `fuzzyRank` (`src/lib/fuzzy.ts`). Arrow keys plus Enter work; Esc closes it.
  It is a centered modal on a scrim, not glass.
- Route stage: `useOutlet` + `AnimatePresence`, keyed by `routeKey()` (per section, so tab
  switches animate but in-section changes do not, except chats/thread and docks/channel on phones,
  which slide on x).
- Compose FAB: phones only, on the Messages list, with an ember floor glow. Hidden in a thread.
- Shell surfaces use hairline dividers, not cards. Big headings use `--font-display`, and
  usernames/metadata use `--font-mono`.

## Integration UI (P7)

- `ServerBanner`: fixed, top-center pill on `--surface-2` with a hairline border. Icon (CloudOff,
  1.75) + "Can't reach the server" + ember "Retry" + quiet outlined "Use demo mode". Under 420px
  the icon drops and the second button reads "Demo mode" so the line never ellipsizes at 375px.
  Fades/rises in through `dur.fast` / `ease.out`; stays up while a retry is in flight.
- `ReconnectChip`: small muted pill, shown only after the socket was online and dropped, with a
  900ms delay so brief blips never flash it.
- Settings > Developer: grouped rows (no nested cards). Demo-mode switch, three mono URL fields
  with the build default as placeholder, a status dot + one line per service, "Save and reload".
- Auth screens share `ObScreen` on the black stage with the mascot (`.ob-guide`) above the title.
  The account step adds a 3-segment strength meter and a show/hide eye; errors are one line in
  `.ob-bad`. Reset / verify use the same layout with a single footer pill.


## Set pieces (P8)
- **Bubbles** (`chat.css`): radius = `--rb` from `--r-bubble × --r-scale`, tail corner `--rt`;
  `html[data-bubble]` round / soft / sharp / outline. Grouping gaps scale with `--density`. Colours
  come only from `--accent-fill`, `--on-accent`, `--bubble-in` so per-chat themes apply.
- **Send:** a pending bubble mounted with `is-fresh` rises 14px from the composer, then lands on
  `spring.pop` with a 0.96/1.03 squash. **TickRing** (`chats/TickRing.tsx`): sent tick, then a ring
  that fills on read (`tickProgress`).
- **Message actions** (`chats/msgActions.ts`): `messageToTask` (title capped at 120), `createDoubleTap`
  (280ms), `swipeOffset` (reply at 56px, rubber-band past it). **ReactionPicker** staggers its
  items with `stagger(i, 0.03)` on `spring.pop`. Reactions fire `LikeBurst`.
- **Moments viewer** (`moments/viewerLogic.ts`): `ringLayoutId(userId)` is shared by the ring and
  the viewer card. Drag down past 120px (or a fast flick) dismisses. While dragging, the card scales
  down and the backdrop fades.
- **Calls** (`calls/CallRings.tsx`): `IncomingCallScreen` (call-ripple + glow, haptic every 2.2s,
  Esc declines), `CallConnecting` (two orbit rings and an ember diamond around Mascot think).
- **Docks rail:** 48px squircles, a 4px ember pill on the `dock-rail-pill` layoutId, hover stub.
  `.hover-tools` are hover/focus-within toolbars (hidden on `hover: none`). Role tones come from
  `--role-owner` / `--role-admin`.
- **Onboarding:** `<ObScreen mascot step>` renders `ObGuide` (Mascot `track` + SVG ring). Mascot
  `track` also follows `focusin` / `input` targets via `ui/mascotLook.ts`.
- **Pull-to-refresh** (`ui/PullToRefresh.tsx`, `lib/pull.ts`): touch-only and only at scrollTop 0.
  The damped distance tops out at 120px and triggers at 68px with a haptic tick. The rings stretch
  (`ringStretch`) while you pull and spin while it refreshes.

## Final pass (P9)
- Surfaces are always solid. Overlays on photos and video use `rgba(0,0,0,.45–.55)` with no blur.
- Toggles: when checked, the track uses `--accent-fill` and the knob uses `--on-accent`. When unchecked, the track is `--surface-4` (with a white knob in light mode). Radios use the accent ring and dot.
- Workspace on phones lives in the Profile tab under a "Workspace" label, and is hidden at 900px+ where the sidebar has it.
