# Rounds: Voxel Serenity

Scores follow the brief: start 1.3, a good round adds 0.5 minus 0.2.

## Home

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Ember dark theme, no Home screen (`/home` redirected to chats). | Wrong identity for the brief. |
| 1 | 1.6 | Light lavender tokens, sky background, floating glass panels, Plus Jakarta Sans, pixel icon set, new `/home` with greeting, island art, status pills from real stores, quick actions, latest run card, recent conversations, Docks and changelog rail, mobile tab bar with center compose cube. | Some pixel glyphs unclear (Docks, Calls), mobile quick actions too tall, empty run card flat. |
| 2 | 1.9 | Docks glyph is now a stack of blocks, mobile quick actions are a 3-up row, empty run card shows a ghost segment bar, island smaller on mobile. | Calls glyph still weak; sidebar dock glyphs use one-letter initials; rail has no live state when no runs exist; Home needs a feel pass on hover timing on real devices. |

## Messages (list and thread)

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Flat Slack-style rows, line icons, list titled "Chats" while nav says Messages. | No bubbles, no warmth. |
| 1 | 1.6 | Bubbles (yours violet on the right, others white on the left with a tucked corner), pop-in on new bubbles, centered intro and day pill, soft card rows with a lifted active row, white composer with focus ring and a tactile send cube, pixel icons across list, header and message menu, list titled Messages. | No agent suggestion card or "Summarize thread" chips from the reference yet; info panel still flat; avatars align to the top of a bubble group, not the bottom. |

## Agents and Plugins

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Line icons, a plain lobby, no way to install agents or connect GitHub or a phone outside a settings dialog. | No identity, no plugins. |
| 1 | 1.6 | Pixel icons across runs; lobby with floating agent tiles and three plugin shortcut cards; pinned Plugins row with live LEDs; new `/ai/plugins` with a hero tower that lights up per connection, status chips, a sliding tab block, voxel agent cards that tilt on hover and pop a check when picked, a packing download animation, a sticky tray listing bundled packages, GitHub token flow with shake-on-error and staggered repos, Android stage with a pulsing cable, phone glow, device facts, AntiGem launch and a shell. | Run detail (steps, tool rows) still in the old flat style; lobby shop cards could show real install state; the Android stage needs a real-device pass. |
| 2 | 1.9 | Fixed mobile overflow from long commands, made the chips compact on phones, made the tray sticky only once something is picked, and gave the arrow glyphs a chevron head so they stop reading as "+". | Run timeline restyle; hover timing check on touch devices. |

## Docks

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Generic grid of flat cards, line icons, plain search. | No identity. |
| 1 | 1.6 | Hero with a floating dock island built from your docks, at-a-glance stats, tone-tinted cards with a voxel cover grid and a lifted initial cube that tilts on hover, a springy Join that pops green, a pill search, pixel icons. Dock detail has a badge card and channel pills with tinted hash cubes, and a friendly "pick a channel" scene. | Dock detail auto-opens the first channel so the pick scene is rarely seen on desktop; no stacked member avatars yet (API returns counts only). |

## Activity and Calls

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Title, segmented control and a lined list. | Flat, no hierarchy between unread and read. |
| 1 | 1.6 | Bell hero that rings while something is unread, unread summary pills, the sliding Plugins tab block with per-tab counts, cards with tinted kind badges, unread LEDs, hover tools that fade over the time, a soft slide-out on remove, sticky day pills. Calls gets the same hero, stats and an empty scene. | Remove is hover-only, so phones can only open and mark read; call history needs a real device pass. |

## Settings

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Text tabs above plain bordered rows. | Looked like a form, not a place. |
| 1 | 1.6 | Profile card with a pastel cover, icon nav rail (chips on phones) with tinted cubes, Plugins and Changelog links, a tinted section header per page, glass cards, a chunkier voxel toggle whose knob stretches as you press, device rows with cubes and a "This device" pill. Demo mode now lists devices. | Profile form repeats the rail card; no avatar upload preview. |

## Sign in, sign up, hello, reset

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | A bare form on the sky backdrop. | Nothing said what Mercury is. |
| 1 | 1.6 | Glass form card next to a scene: three voxel blocks (people, chat, agents) bobbing on a grid island, a short conversation that arrives one bubble at a time with a typing indicator, and a gentle pointer parallax. Phones get a three-block crown above the card. Errors shake, inputs lift on focus, the demo option slides its arrow. | The scene is the same on every auth page; signup could show the username preview inside it. |

## Onboarding

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | One "Start" card with two buttons. | Nothing to learn, nothing saved. |
| 1 | 1.6 | Six-step flow with a block progress track, direction-aware slides, live avatar preview with tone swatches and status ideas, goal toggles, pace radio cards wired to settings, inline AI key, tailored next steps. Resumable per user, Esc finishes later. | No illustration per step beyond the cube trio; Home does not yet offer "pick up where you left off". |

## Agent run detail

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Flat bordered tool rows, raw JSON on expand, a plain "Allow it?" line. | Hard to follow what happened. |
| 1 | 1.6 | Phase pill and block step meter, dotted timeline with tone cubes per tool kind, pop-in checks, approval card with readable fields and Allow once, readable "asked with / came back with" detail, rose error card, footer chips. | Reasoning panel still plain; no per-step timing. |

## Landing page

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Dark Ember page, unrelated to the new app look. | Two identities. |
| 1 | 1.6 | Full Voxel Serenity rebuild: hero island of hop-on-press SVG blocks with three live cards and parallax; demos for messages, Docks, agent run, agent picker with the real script, pace and changelog; one closing card with a copyable self-host command. | Island is mostly covered on phones; no scroll-linked storytelling yet; needs real-device motion tuning. |

## Person profile

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Lucide icons, a plain avatar row, "No one by that name" for any miss. | Nothing personal about it. |
| 1 | 1.6 | Shared `ProfileCard` with a cover of blocks seeded by the person and tinted in their colour, online light, status pill, joined and in-common chips; Message, Add friend toggle, call and copy link; side cards for your chat, docks you share and groups together; your own page explains who can see it. Friendly not-found with a way to find people. | No avatar upload; recent activity in shared docks not shown. |

## Settings

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Plain toggle rows, a form with a disabled save button. | Settings felt like a config file. |
| 1 | 1.6 | Profile editor with the same card as a live preview, colour swatches, status ideas with clear, counters, a save bar that slides up on change. Icon cubes on every row; quiet hours as a 24-hour strip with the current hour marked; a notification preview that follows the previews and sounds toggles; Privacy shows what a friend sees and picks who sees your about; Preferences types a message to show Enter and the clock; Server has a live status light with sign-in and database chips. | Devices still a plain list; no avatar crop or upload. |

## Changelog page

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | A list with a thin rail. | Hard to scan. |
| 1 | 1.6 | Hero with counts and a block stack, filter by New, Better or Fixed, a calendar cube per week, tone cubes per change with a kind chip and a nudging arrow to try it. | Only two weeks of history to show. |
