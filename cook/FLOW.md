# Mercury user flow

From reference page 9 (`cook/refs/R09-flow.webp`), mapped to the routes that exist today.
The rule across every step: the user sets the pace. Nothing auto-advances, every agent
action that writes asks first, and every screen has a calm way back.

## 1. Arrive and set up

`/hello` welcome, then `/signup` (username, email, password) or `/login` (username or
email). New accounts land on `/start` to set a display name and avatar, then `/home`.
Joining a Dock by invite link and inviting friends happen from Home or Docks whenever
the user wants, never as a forced step.

## 2. Home `/home`

One calm overview: greeting with today's date, status pills (unread, agents working,
approvals waiting, activity), quick actions (new message, ask an agent, find a dock),
the latest agent run with segmented progress, recent conversations, the user's Docks
and this week's changelog.

## 3. Messages `/chats`, `/chats/:id`

Pick a person or group, open the thread, send text, photos and files, react, reply and
search. From a thread the user can hand work to an agent.

## 4. Coding agent `/ai`, `/ai/:id`

Describe the task, choose effort (fast, think, deep), read the plan, approve or deny each
tool call that writes, watch steps and logs, then stop, retry or continue. Runs are kept
on the device; the user's own model key powers them (Settings, AI).

## 5. Docks `/docks`, `/docks/:id/:channel`

Browse or create a Dock, join with an invite, talk in channels, see members.

## 6. Activity and calls `/activity`, `/calls`

Mentions, replies, invites and call history in one list.

## 7. Settings and trust `/settings/:section`

Profile, account and security, connected AI key and model, agent autonomy, privacy,
appearance, devices, and the weekly changelog.
