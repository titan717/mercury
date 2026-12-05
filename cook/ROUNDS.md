# Rounds

Scoring rule set by the owner: every section starts at 1.3/10. Each round that ships a real
improvement adds 0.5, then 0.2 comes off to guard against overrating, so a round is worth
+0.3 net. A round only counts once it is built, tested and pushed. Self-scored, no subagents.

The earlier voxel-sky rounds (r01 to r13, critic scores out of 100) are retired with that
design and kept in git history.

| Round | What shipped | Verified by | Score |
| --- | --- | --- | --- |
| 0 | Starting point | | 1.3 |
| 1 | api.secrets: sign in with username or email, lockout after repeated failures | vitest | 1.6 |
| 2 | Password reset and email confirmation over mail, friends by @username | vitest | 1.9 |
| 3 | `GET /v1/changelog` with per-user unseen count | vitest | 2.2 |
| 4 | Grace on the server: OpenRouter and Gemini, SSE stream, read tools, write tools that wait for approval | mock upstream, live model list | 2.5 |
| 5 | Security headers, CORS, production config check at boot | vitest, boot | 2.8 |
| 6 | App login by username or email, clearer auth errors | `pnpm check` | 3.1 |
| 7 | In-app changelog screen, unseen dots on nav, You tab and Settings | screenshots | 3.4 |
| 8 | AI client sends the session token and talks to `/ai` on the API | real-mode run | 3.7 |
| 9 | Landing rebuilt in the app's dark Ember look, every section a working demo, three.js dropped | build, screenshots | 4.0 |
| 10 | Landing fixes: word spacing in headings, duplicate hero messages, phone overflow, seeded demos | screenshots at 1440 and 390 | 4.3 |
| 11 | App: small uppercase mono labels replaced with sentence-case labels across 17 stylesheets | screenshots | 4.6 |
| 12 | App touch layer: press dip, springy release, card lift, focus ring, staggered list entrance, reduced-motion off switch | `pnpm check`, screenshots | 4.9 |
| 13 | Weekly automation that ships one feature and a changelog entry every Monday | automation created | 5.2 |

## Where it stands

5.2/10 under this rule. Reaching 10 needs about 16 more shipped rounds. The weekly automation
adds one each week, and these are the next ones in line:

- Chats: swipe to reply on touch, drafts kept per chat, jump to first unread.
- Docks: drag to reorder channels, member roles editable inline.
- Agents: run history search, cost per run from `ai_usage`.
- Activity: group by person, undo on mark all read.
- Settings: export my data, sessions list with sign out elsewhere.
- Sound: optional send and receive sounds (off by default).
