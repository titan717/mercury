# Brief: Voxel Serenity (started 2026-12-05)

Mercury puts messages, communities (Docks) and coding agents in one place. This run
replaces the Ember theme (orange on near-black) with Voxel Serenity, following the
owner's reference deck (Drive, "Mercury reference", 10 pages; crops in `cook/refs`).
The Ember run is archived in `cook-archive/2026-12-05/`.

## The feel

Calm, airy and spatial. A pale lavender sky sits behind floating frosted-white panels.
Ink is a deep violet-black. Small tactile blocks (icon cubes, buttons with a pressed
bottom edge, segmented progress) carry the voxel idea. Nothing shouts and nothing rushes
the user: copy is plain, empty states explain the next step, and motion is soft and short.

## Tokens (src/m/m.css `.mx`, src/m/voxel.css)

| Role | Value |
| --- | --- |
| Sky background | gradient #e8e3fb to #f6eef6, with white and pink cloud radials |
| Panel | rgba(255,255,255,.66), blur 22px, 1px white edge, 24px radius |
| Ink | #1e1b2e, #57526b, #6c6682 |
| Accent | violet #6a4cf0, hover #7a5ff6, text #5b3fd6, deep #4a35b0 |
| Tints | lilac #e9e2fd, sky #dfe9fd, mint #d8f5e9, peach #fde6cf, rose #fbe0ea |
| Type | Plus Jakarta Sans (UI and display), JetBrains Mono for times and versions |
| Radius | 10 / 14 / 20, panels 24, pills 999 |
| Motion | 150 to 250ms for state, springs for press and hover, 600ms staggered entrances |

## Rules

- One identity on every screen: sky, glass panels, violet accent, pixel icons.
- Icons come from `src/m/px.tsx` (7x7 grid, rounded cells, top bevel). No new lucide
  icons on Voxel screens. Swap lucide out screen by screen.
- Every number on screen comes from a store. No sample text in components.
- Press feedback on every control: buttons sink 1px, tiles lift 3px on hover.
- `prefers-reduced-motion` turns off float, parallax and segment animation.
- Violet is the accent by the owner's request; the old "no purple" rule is retired.
- Still banned: eyebrow labels in uppercase, serif headlines, glowing orbs, decorative
  particles, numbered section counters, em dashes in copy.

## Screen order

1. Home (shell, sidebar, tab bar)
2. Messages list
3. Thread (agent suggestion card, composer)
4. Agents (run list, run detail with steps)
5. Docks
6. Activity
7. Settings
8. Sign in and onboarding
9. Landing page

## Scoring

Each section starts at 1.3/10. A round may add 0.5, and every gain is docked 0.2, so a
good round nets +0.3. Rounds are logged in `cook/ROUNDS.md` with what changed and what
still falls short. The run is not done until every section reads 10/10.
