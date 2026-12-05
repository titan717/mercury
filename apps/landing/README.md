# Mercury landing page

The public page for Mercury, in the same dark Ember look as the app. Every section is a
working demo rather than a picture: you can send a message, switch Dock channels, approve
a Grace tool call and open a command palette with Ctrl/⌘ K. The page is served by the app at `/welcome/`.

```bash
cd apps/landing
npm ci
npm run dev      # http://127.0.0.1:5280
npm run build    # dist/
```

## Files

| File | What it does |
| --- | --- |
| `src/App.tsx` | Nav, hero, feature sections, Lenis smooth scroll, reveal observer |
| `src/parts/AppWindow.tsx` | The hero window: a scripted conversation that types, sends, reads and reacts |
| `src/parts/Demos.tsx` | `TryMessage` (real composer), `DockDemo` (channels and invite link), `GraceDemo` (agent run with approval) |
| `src/parts/More.tsx` | Keyboard section with a live palette, changelog teaser, self-host command |
| `src/lib/hooks.ts` | In-view, tilt, magnetic buttons and typing helpers |
| `src/site.css` | Tokens shared with `src/m/m.css`, all motion, reduced-motion fallbacks |

The changelog teaser reads `src/lib/changelogData.ts` from the app, so the page and the
in-app changelog always show the same entries.
