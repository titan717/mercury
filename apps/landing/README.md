# Mercury landing page

The public page for Mercury, in the same Voxel Serenity look as the app: a soft lilac sky,
frosted cards, pastel voxel blocks and springy motion. Every section is a working demo:
the hero island's blocks hop when you poke them, you can write back to Maya, switch Dock
channels, approve an agent step, pick coding agents and download the real setup script,
and try the three notification paces. The page is served by the app at `/welcome/`.

```bash
cd apps/landing
npm ci
npm run dev      # http://127.0.0.1:5280
npm run build    # dist/
```

## Files

| File | What it does |
| --- | --- |
| `src/App.tsx` | Nav, hero, feature rows, workshop, pace, changelog, closing card, Lenis scroll |
| `src/parts/Hero.tsx` | Hero island with three live floating cards and pointer parallax |
| `src/parts/Voxel.tsx` | SVG isometric `Cube` and `Island` (painter-sorted blocks that hop on press) |
| `src/parts/Demos.tsx` | `TryMessage`, `DockDemo`, `AgentDemo`, `AgentPicker`, `PaceDemo`, `ChangelogList` |
| `src/parts/Px.tsx` | Copy of the app's 7x7 voxel icon set (`src/m/px.tsx`) |
| `src/lib/hooks.ts` | In-view, magnetic buttons and typing helpers |
| `src/site.css` | Tokens shared with `src/m/m.css` and `voxel.css`, all motion, reduced-motion fallbacks |

The changelog reads `src/lib/changelogData.ts` and the agent picker reads
`src/lib/agents/installers.ts` from the app, so the page always matches what ships.
