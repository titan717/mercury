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
| 2 | 1.9 | Send path trimmed: the server publishes the new message right after the insert and does read receipts and unread counts afterwards; the API runs in Tokyo next to the database. Measured in production between two browsers: shown locally in about 20 ms, received in 0.3 to 0.8 s (was about 1.9 s). Tapping a name or avatar opens a profile peek with Message, Voice call and Full profile. | No agent suggestion card yet; delivery from outside Asia still crosses an ocean. |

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
| 2 | 1.9 | Calls are peer to peer over WebRTC with the API as signalling, so there is no per-minute bill. Production test: rings in 0.8 s, connects in about 4 s, both sides see the timer and the hang-up. The empty calls card now shows a phone instead of a check. | No TURN relay, so strict corporate networks may fail to connect. |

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
| 2 | 1.9 | Photo upload with centre crop to WebP and location data removed, seven banner presets plus your own image, upload progress, Undo on remove, drag and drop. Banner is saved on the server and checked (only http(s) or uploaded files). App version row with update check inside the desktop and Android apps. | Devices still a plain list. |

## Changelog page

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | A list with a thin rail. | Hard to scan. |
| 1 | 1.6 | Hero with counts and a block stack, filter by New, Better or Fixed, a calendar cube per week, tone cubes per change with a kind chip and a nudging arrow to try it. | Only two weeks of history to show. |

## Your device (pairing, tools, skills, REA, GitHub)

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Nothing: agents only ran in the cloud with a BYOK key. | No way to use Claude Code, Codex or Cursor. |
| 1 | 1.6 | `/connect` asks before pairing and strips the token from history; device card with facts and agent pills; three pairing steps with copyable commands; tools list with install, update and a live log; skills from GitHub; REA from antigem_plugins; GitHub login and commit identity. | Install command pointed at an npm name that was never published. |
| 2 | 1.9 | Install now uses a prebuilt GitHub release (`secrets-ai.tgz`) checked end to end; long commands wrap instead of scrolling; the tab is called Tools and the card says what it is. | Workspace path truncates without a way to see it all; skills tab has no suggestions when empty. |
| 3 | 2.1 | Checked against a live bridge on desktop and phone: every tab loads real data, no clipped text. Docked 0.1 because the tunnel was only verified up to URL issuance and real CLI logins were not tested here. | Needs a run on a real phone over `--tunnel`. |

## Device chat (Claude Code, Codex, Cursor)

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Did not exist. | |
| 1 | 1.6 | Welcome with starter prompts; turns with thought blocks, tool rows timed in ms, permission card (Not now, Allow all in this chat, Allow once), questionnaire with Other, working line with seconds and counts, footer with copy, fork, ask again, tokens, cache, time, cost and model. Chips for Build/Plan, approvals, effort, thinking, model (from the CLI) and saved prompts. | Composer chips took three rows on phones; header subtitle wrapped. |
| 2 | 1.9 | Chips scroll in one row on phones with a soft fade while send stays put; the subtitle truncates on one line. | Effort chip label could say Default instead of a level when unset. |
| 3 | 2.1 | Full flow run against the bridge: thinking, three tools, questions answered, edit, finish with real totals. Docked 0.1 since Codex and Cursor were driven by test fixtures, not signed-in CLIs. | Real Codex and Cursor sessions on a user device. |

## Terminal

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Did not exist. | |
| 1 | 1.6 | xterm with an ink theme and pastel colours, sessions pill, program grid, exit overlay with Start again, key rows with one-shot and locked Ctrl/Alt and hold-to-repeat. | Last column clipped on phones. |
| 2 | 1.9 | Cells are measured again once the mono font loads, font size follows the screen, and glyphs may spill into the gutter so nothing clips. | Old sessions pile up when opening many program links. |
| 3 | 2.1 | Shell checked on desktop and a 390px phone with a 60-column line. Docked 0.1: tmux persistence untested here. | Session tidy-up. |

## Legal pages

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | None. | |
| 1 | 1.6 | Terms, Privacy, Cookies, Acceptable use, Security and a legal hub, linked from the landing footer and Settings, contact iamamit2official@gmail.com. | Written from a template, not reviewed by a lawyer. |

## Desktop and Android apps, updates

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Web only. | |
| 1 | 1.6 | Tauri app for Windows (.exe) and Linux (.deb, .AppImage), Capacitor app for Android (.apk), all signed with generated keys. Weekly release workflow builds them, installs and launches each desktop build in CI, and publishes a GitHub release with a signed `latest.json`. Inside the apps an update card downloads and restarts, and after an update a What's new dialog shows the release notes. | No macOS build; Windows installer is not code-signed by a public CA, so SmartScreen will warn. |

## Security and speed

| Round | Score | What changed | Still short |
| --- | --- | --- | --- |
| 0 | 1.3 | Session and GitHub token in localStorage, no CSP, one big bundle. | One XSS would leak both tokens. |
| 1 | 1.6 | Session moved to an httpOnly `__Host-` cookie with a CSRF header, GitHub token kept server side, strict CSP and HSTS, routes and heavy agent libraries lazy loaded with an entry budget checked in CI, self-hosted fonts, Web Vitals reporting, Dependabot, gitleaks, CodeQL and `pnpm audit` in CI. | Service worker deliberately not added yet. |

## Week 50 rounds (0.5.0)

Each round adds 0.5 and takes back 0.2, so a round is worth 0.3. Sections only move when they got real work and were checked on the live site.

| Section | Before | After | Rounds | What changed | Still short |
| --- | --- | --- | --- | --- | --- |
| Messages | 1.9 | 2.5 | 2 | End-to-end encryption for DMs and groups with safety codes and an unlock prompt (live test: delivered in 874 ms, server stored only ciphertext); friends-only DMs; Add people to groups. | Attachments not end-to-end encrypted; no multi-device key sync beyond the password backup. |
| Settings | 1.9 | 2.5 | 2 | Night theme, animated banners, Connections (Spotify now playing, GitHub, 11 profile links), Check for updates, backup rewrapped on password change. | Spotify needs API credentials to go live. |
| Person profile | 1.6 | 1.9 | 1 | Friend actions (Add, Accept, Requested), connections, animated banners, official Mercury account with the new logo. | |
| Activity and Calls | 1.9 | 2.2 | 1 | Friend requests panel; calls limited to friends. | No TURN relay. |
| Sign in, sign up, hello, reset | 1.6 | 1.9 | 1 | Terms and Privacy checkbox required at sign-up, key unlock on sign-in. | Reset makes a new key, so older encrypted messages stay closed. |
| Landing page | 1.6 | 1.9 | 1 | Downloads section read from the latest release, highlights your platform; new logo. | |
| Desktop and Android apps, updates | 1.6 | 1.9 | 1 | Universal macOS build with signed updater bundle. | Not notarized; Windows not CA-signed. |
| Security and speed | 1.6 | 1.9 | 1 | End-to-end encryption on top of the cookie session and CSP. | Initial CSS is 295 kB. |
| Agents and Plugins | 1.9 | 2.2 | 1 | Saved Gemini model is used; retired 2.5 models are mapped to current ones. | |

The 3.4 target is not reached yet for any section under this rule; the next rounds should go to Messages and Settings first.

## Mercury v0.6 rounds

Same rule: +0.5, then -0.2 for honesty, so +0.3 per round. Checked in demo mode in the browser (desktop and phone, Day and Night); the live site moves once the pending deploy lands.

| Section | Before | After | Rounds | What changed | Still short |
| --- | --- | --- | --- | --- | --- |
| Messages | 2.5 | 3.1 | 2 | Swipe to reply, hold or right-click menu with reactions and 9 actions, double-tap heart, @mentions with autocomplete and ping highlight, + menu (photos, GIFs, emoji, code, spoiler, mention), paste and drag photos with progress, GIF search, markdown and spoilers, slash commands, :emoji:, New messages line, Jump to latest, reply jump with flash, drafts in the list, Alt+Up/Down, in-app delete confirm. | Photos only (no files or voice notes); no threads or message search inside a chat. |
| Agents and Plugins | 2.2 | 2.8 | 2 | Gemini thought signatures echoed (the reported mid-run error), in-app tools so agents can message, react, find people, add friends, make groups, set status and open screens with approval, model switcher in the composer, memory with a settings list. Demo verified: "message @maya saying hi" asked for approval and delivered the DM. | Tools are only offered when Mercury tools are on; no scheduled agents yet. |
| Changelog and releases | 1.9 | 2.2 | 1 | One changelog.json drives the in-app page, CHANGELOG.md (checked in CI) and the GitHub release notes; versions shown as Mercury v0.6, no dates. | Build numbers stay calendar-based so installed apps keep updating. |
