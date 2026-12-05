# Mercury landing

The marketing page served at `/welcome/`. It is built into `dist/welcome` by `pnpm build:site` at the repo root.

- `src/Hero.tsx`: headline, the start bar (shared with `/hello` as `view-transition-name: mercury-bar`) and the live demo window.
- `src/live/`: a faithful, self-contained copy of the Mercury interface running on sample data (chats, docks with roles, an agent asking permission, a call, the command menu). Nothing in it talks to a server.
- `src/Story.tsx`: the scroll story. A sticky window follows the chapter in view (IntersectionObserver, no scroll library).
- `scripts/prerender.mjs`: renders the page to HTML at build time so the headline paints before scripts run. Set `SITE_URL` to make OG URLs absolute; otherwise `VERCEL_PROJECT_PRODUCTION_URL` is used, else root-relative.
- `og/`: source for `public/og.png` (`node apps/landing/og/render.cjs` with Playwright installed).
- `src/fonts/`: self-hosted woff2, see `LICENSES.md`.

```sh
npm --prefix apps/landing ci
npm --prefix apps/landing run dev     # http://127.0.0.1:5280
npm --prefix apps/landing run build
```

Reduced motion: the demo does not autoplay and entrances are static. The visitor can still use it.
