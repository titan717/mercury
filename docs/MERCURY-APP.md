# Mercury app: design and flows

One style, referenced from one product: **Linear's application UI**. Dark first, hierarchy by
brightness steps instead of size, hairline borders instead of boxes, a four-step surface ladder,
one accent used only for the next action, keyboard first with a command menu. Mercury keeps its
own ember accent and the landing page's type, so the app and `/welcome/` read as one product.

## Rules

- **One accent.** Ember marks the primary action on a screen, the unread state and focus. Never
  decoration, never gradients, never on large surfaces.
- **Brightness is hierarchy.** `--ink` for the thing you act on, `--ink-2` for supporting text,
  `--ink-3` for metadata. Sizes stay in a tight 12 to 15px band in the app chrome; only page
  titles use the display face.
- **Hairlines, not cards.** Group with space first, then a 1px `--line`. No cards inside cards,
  no shadows on dark except menus and dialogs.
- **Mono for machine text.** Handles, times, counts, keys and status run in JetBrains Mono.
- **No mascot, no emoji UI, no coachmark tours, no upsells.** Empty states say what to do next
  in one line and offer one button.
- **Motion** is 120 to 200ms opacity and 4 to 8px translate. Nothing loops except the typing
  indicator and the live dot. `prefers-reduced-motion` turns it off.

## Tokens (`src/m/m.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0B0A09` | canvas |
| `--s1 / --s2 / --s3 / --s4` | `#100E0D #161413 #1D1A18 #26221F` | sidebar, panels, hover, pressed |
| `--line / --line-2` | `rgba(244,237,232,.07) / .12` | dividers, inputs |
| `--ink / --ink-2 / --ink-3` | `#F4EDE8 #A39B94 #8C847D` | text steps (all AA on `--bg`) |
| `--ember / --ember-ink / --on-ember` | `#FE711D #FF8A3D #120A05` | primary action, accent text, text on ember |
| `--ok / --warn / --bad` | `#57D38C #F2C14E #F4505E` | status only |

Type: General Sans (UI), Bricolage Grotesque (page titles), JetBrains Mono (metadata).
Radius 6 / 8 / 12. Spacing on a 4px grid.

## Layout

- Desktop (>= 900px): 232px sidebar, list column 340px, detail fills the rest. Chats and Docks
  are master and detail; everything else is a single column capped at 720px.
- Mobile: one pane at a time with a 5-item tab bar (Chats, Docks, Agents, Activity, You). Detail screens
  hide the tab bar and show a back button.
- `Cmd/Ctrl K` opens the command menu everywhere: jump to any chat, dock, page or action.

## Flows

| Flow | Path | Activation |
| --- | --- | --- |
| First visit | `/welcome/` landing, then Open Mercury | app opens |
| Create account | `/signup`: name, username (live check), password, all on one screen | account exists |
| First run | `/start`: find a person by @username, or open the demo dock | first message sent |
| Sign in | `/login`: username and password on one screen | session |
| Message | `/chats`, `/chats/:id`: list, thread, composer, reply, react, info | message sent |
| New conversation | `N` or the compose button: search people, one picks a DM, more make a group | conversation |
| Docks | `/docks`, `/docks/:id/:channel`: yours, discover, join by code, create, channels, members, invite | joined or created |
| Agents | `/ai`, `/ai/:id`: run list, lobby with starters, streamed reasoning (collapsed), tool rows with Allow/Deny for writes, Fast/Think/Deep effort, stop, regenerate. Provider dialog: Demo, Gemini or OpenRouter with your own key, stored on device | first run |
| Calls | `/calls`: history, start from any chat | call placed |
| Activity | `/activity`: mentions, replies, invites, calls; mark read | caught up |
| You | `/settings`: profile, account, sessions, appearance, notifications, server | saved |

All data goes through `src/lib/api.ts` and the existing stores, so the same screens run on the
mock API (default) or on api.secrets with `VITE_USE_MOCKS=false`.
