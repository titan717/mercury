# Mercury landing page

A calm, voxel landing page: a few floating islands in pale blue haze, linked by small
ember messages. The page is served by the app at `/welcome/`.

```bash
cd apps/landing
npm ci
npm run dev      # http://127.0.0.1:5280
npm run build    # dist/
```

## How it works

Every voxel is generated in code. There are no 3D model files.

| File | What it does |
| --- | --- |
| `src/world/volume.ts` | Sparse voxel volume and a mesher that emits only exposed faces, with per-corner ambient occlusion |
| `src/world/build.ts` | Island generators: home (signal tower and lantern), cottages, the Dock village, the agent workshop |
| `src/world/World.ts` | three.js scene: screen-space sky, haze, sun and shadows, soft clouds, message arcs, glow halos, the agent build loop and the scroll camera |
| `src/Scene.tsx` | Mounts the canvas, maps scroll over the `[data-shot]` sections to camera progress, pauses when the tab is hidden |
| `src/App.tsx` | Page sections and copy |
| `src/site.css` | Type, spacing and buttons |

Each section has a camera shot and a mood (sky colours, sun, haze reach, glow). Scrolling
glides between them. Messages fly from dock to dock and the lantern or windows they land on
light up. In the agents section a house is first shown as a pale proposal, holds for a moment,
then is built block by block.

Fonts: Bricolage Grotesque (display) and General Sans (body). Ember `#FE711D` is used only for
messages, lanterns and the main button.

## Performance and access

- Pixel ratio is capped (1.5 on phones, 1.75 elsewhere) and phones get a smaller shadow map.
- The render loop stops when the tab is hidden.
- With `prefers-reduced-motion`, the scene is drawn as still frames that follow scroll.
- Without WebGL, the page falls back to the CSS sky gradient and stays readable.

## First-visit welcome

The app serves this page at `/welcome/`. `pnpm build:site` builds it and copies it into
`dist/welcome`; `scripts/welcome.ts` then adds a tiny gate to the app's `index.html`:

- the first visit to `/` on a device goes to `/welcome/` once
- returning visitors (a `mercury.welcomed` or `secrets.*` key in localStorage), deep links,
  `/?app` and automated browsers go straight to the app
- "Open Mercury" on the welcome page enters the app

A plain `pnpm build` without `apps/landing/dist` builds the app with no gate.
