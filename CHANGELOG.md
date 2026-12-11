# Changelog

<!-- Generated from src/shared/changelog.json by `npm run changelog`. Edit the JSON, not this file. -->

## Mercury v0.7

**An agent that can look things up.** Grace gets a toolkit: web search, deep research with cited sources and Dock actions, each with its own On, Ask or Off switch. Home is simpler, legal pages scroll again, and Mercury now has native apps.

### New
- **Agent toolkit**: Every tool Grace can use is now in one list in Agent settings, grouped by what it touches. Set each one to On, Ask or Off. Anything that changes something always asks you first.
- **Web search and deep research**: Ask Grace to research a topic and she runs several searches in parallel, reads the best pages and writes a report with numbered sources you can open. Only your search words leave Mercury, and there's an hourly limit per person.
- **Dock tools**: Ask Grace to list your Docks, create one, rename it, add a channel or make an invite link. She shows you exactly what will change before she does it.
- **Native apps**: Mercury for Android, Windows, macOS and iOS, built in Flutter with no web views. Get them from the download page.

### Better
- **A new Home**: Ask Grace straight from Home, or tap a ready-made prompt like "List my Docks" or "Research with sources". Unread chats come first, and there are no more placeholder cards.
- **Easier to use**: Clearer labels, larger tap targets, visible focus rings, plain-text previews in the runs list, and a profile card that goes away once your profile is done.

### Fixed
- **Legal pages scroll again**: The Terms, Privacy and other legal pages, and the download page, now scroll on every screen size. Page titles no longer say Mercury twice.

## Mercury v0.6

**Chat that keeps up with you.** Swipe to reply, hold for reactions, @mentions, photos and GIFs from a new + menu, and agents that can actually do things in Mercury, with a model switcher and memory.

### New
- **Swipe to reply**: Swipe a message to the right to reply to it. Tap the quote in a reply to jump back to the original.
- **Hold for reactions and more**: Press and hold a message (or right-click it) for quick reactions, Reply, Copy text, Mention, Copy link, Quote, Pin, Edit and Delete. Double-tap to send a heart.
- **@mentions**: Type @ to pick someone from the chat. Mentions are highlighted, and messages that mention you stand out.
- **The + menu**: Add photos, GIFs, emoji, code blocks, spoilers or a mention from the + button. You can also paste or drag photos into a chat and watch them upload.
- **GIFs**: Search for a GIF, or paste a link, and send it with one tap. You can also type /gif followed by what you want.
- **Formatting and shortcuts**: Use **bold**, *italic*, `code`, code blocks, > quotes and ||spoilers||. Type /shrug, /me or /spoiler, or :emoji: names. Ctrl+B, I and E format your selection, and pressing Up edits your last message.
- **Agents can use Mercury**: Ask an agent to message someone, react, find people, send a friend request, start a group, set your status or open a screen. Anything that changes something asks you first, and your messages stay end-to-end encrypted.
- **Model switcher in the chat**: Pick the provider and model right in the agent composer, search the list, or type in any model id.
- **Agent memory**: Agents can remember facts you ask them to keep. View, add or forget them in agent settings. Secrets are never saved.

### Better
- **Easier to catch up**: A New messages line shows where you left off, and a Jump to latest button counts what arrived while you were scrolled up. Drafts stay put and show in the chat list. Use Alt+Up and Alt+Down to move between chats.
- **A changelog that writes itself**: Each release now takes its notes from one list, so this page, the release page and the notes you see after an update always match.

### Fixed
- **Agents stopped mid-run on Gemini**: Runs that used tools on Gemini models failed with a missing thought_signature error. Tool calls now keep their signatures, so the run finishes.
- **Deleting asks inside the app**: Deleting a message now uses an in-app confirmation instead of the browser pop-up.

## Mercury v0.5

**Private by default, and Mercury at night.** Direct messages and groups are now end-to-end encrypted. Friends come first, profiles can move, Mercury has a night theme, a new logo and a Mac app.

### New
- **One place for you**: Tap your avatar (or You on a phone) for your profile card, Customize profile and banner, Day or Night, Activity, docks, Connections and settings. Home shows how much of your profile is set up, and accepting a friend request offers Say hi.
- **Docks inside Messages**: Your docks sit at the top of Messages, and the Docks tab lists every channel next to your chats, unread first.
- **End-to-end encrypted chats**: Messages in DMs and groups are locked on your device and only open on the devices of the people in the chat. Not even Mercury can read them. Compare the safety code in chat info to be sure nobody is in the middle.
- **Friend requests**: Send a request by @username and message once they accept. Requests wait for you in Activity, where you can accept or decline them.
- **Night theme**: Settings, Appearance switches between Day, Night or your device setting. Night is an ink-violet sky with the same frosted panels.
- **Animated banners**: Six moving covers for your profile: Aurora, Starfield, Lava lamp, Tide, Equalizer and Orbit. They hold still when you prefer less motion.
- **Connections**: Show what you are listening to on Spotify and link GitHub, YouTube, Twitch, X, Instagram, TikTok, Reddit, Steam, Bluesky, LinkedIn or your website on your profile. You choose which ones people see.
- **Mercury for Mac**: A universal app for Apple silicon and Intel joins Windows, Linux and Android. Every app updates itself on Mondays and shows you what changed.
- **Add people to a group**: Open a group's info and choose Add people to bring in more friends.
- **A new look for Mercury**: A new pixel logo based on the Mercury symbol, and the official @mercury account to welcome you, answer questions and share news.

### Better
- **Check for updates any time**: Settings, Preferences has a Check for updates button, so you don't have to wait for Monday.
- **Clear Terms at sign-up**: New accounts tick a box to accept the Terms and Privacy Policy, with links to read both first.

### Fixed
- **Your Gemini model sticks**: Picking a model like Gemini 3.5 Flash in Agents settings is saved and used. Retired models are swapped out automatically.

## Mercury v0.4

**Your own device, and a calmer look.** Pair your PC, VPS or phone and run Claude Code, Codex and Cursor from Mercury with a real terminal next to them. Plus Voxel Serenity, a new Home, Plugins, email sign-in, friends and Grace on your own key.

### New
- **Run Claude Code, Codex and Cursor on your device**: Pair a PC, VPS or Termux phone with one command and start a chat from New run. You see the agent think, each tool it uses and how long it took, and it asks before risky changes. Switch Build or Plan, effort and model from chips, fork a chat, and get a nudge when it needs you.
- **A real terminal**: Open a shell on your device from Agents, or start Grok Build, OpenCode, Gemini, DeepSeek Harness or Antigravity in their own tab. On phones, a key row gives you Ctrl, Alt, Tab and arrows.
- **Set up your device from Mercury**: Install and update coding CLIs with a live log, add skills from GitHub, install REA for reverse engineering, and check which GitHub account and commit name your agents use.
- **Plugins for agents**: Agents → Plugins sets up Cursor, Codex, OpenCode, Antigravity and Claude Code with one script that installs what they need. It also connects GitHub with your own token and talks to an Android phone over USB, right from the browser.
- **A calmer Mercury**: A new light look called Voxel Serenity: soft sky, frosted panels, chunky pixel icons and a Home screen that gathers your messages, runs and docks in one place.
- **A gentle first setup**: New accounts get six short steps: pick a colour and status, say what brings you here, choose how loud Mercury should be and bring an AI key if you like. Skip any of it, or finish later from where you left off.
- **Profiles with their own colour**: Every person page has a cover in their colour, Message and Add friend in one place, and the docks and groups you share. Your own page tells you who can see it.
- **Sign in with email or username**: Use whichever you remember. Forgot your password? A reset link now lands in your inbox.
- **Grace runs on your key**: Add an OpenRouter or Gemini key in Agents settings. Replies stream straight from the model, and the key stays on your device.
- **Friends**: Add people by @username. They get a notification, and adding each other back makes it mutual.
- **This changelog**: Every week, what shipped and where to try it. A dot on Changelog and on You tells you when there is something new.

### Better
- **Agent runs you can follow**: Each run shows a step meter, a card per tool tinted by what it does, and a clear approval card that shows exactly what the agent wants to change before you allow it once.
- **Edit your profile with a live preview**: Settings, Profile shows your card exactly as others see it while you type. Pick a colour, tap a status idea, and save from the bar that slides up when something changed.
- **Settings you can see working**: Quiet hours draw your day as a strip, Privacy shows what a friend sees as you flip read receipts and typing, Preferences types a message to show what Enter does, and Server shows a live status light.
- **Sign-in runs on Supabase**: Servers with Supabase set keep passwords in Supabase Auth and files in Supabase Storage, with row level security on every table. You sign in with your username or email like before, and older accounts move over the next time you sign in.
- **Docks, Activity and Settings redrawn**: Docks get tinted covers and a Join that pops, Activity groups what is new with a bell that rings until you have looked, and Settings has a profile card and icon nav. Calls and sign-in match too.
- **Messages feel softer**: Rounder bubbles, a tactile composer and clearer rows in the list, so long threads are easier to scan.
- **Safer accounts**: Ten wrong passwords lock sign-in for 15 minutes, and resetting a password signs out every other device.

### Fixed
- **Email confirmation works**: Confirmation links now arrive by email and open straight into the app.

## Mercury v0.2

**Ember, everywhere.** A redesign of every screen, with calmer surfaces and motion that responds to you.

### New
- **Bubbles that feel sent**: A sent message lifts from the composer and settles; its tick fills as a ring when it is read.
- **Notifications**: Mentions, reactions, invites and calls in one list, live over the socket.

### Better
- **Every flow redrawn**: Sign-in, first run, chats, Docks, activity, calls, agents and settings share one quiet visual language.

### Fixed
- **Steadier reconnects**: Messages queued offline send in order when you come back, without duplicates.
