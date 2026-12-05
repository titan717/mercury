# Cook brief: Mercury voxel landing

Started: 2026-12-04 07:40 IST. Time: no cap ("take as long as you want"); floor set to several rounds with critics.
Target: replace apps/landing (served at /welcome/) with a calm, atmospheric, voxel landing page with lots of whitespace.
Deliverable: apps/landing source, built into dist/welcome by `pnpm build:site`; pushed to main (Vercel) and republished to getmercury.pplx.app (user authorized both earlier).

## References
- R01 abeto Messenger (messenger.abeto.co): tiny voxel planet in a vast flat colour field. Take: scale (world is small, field is huge), calm.
- R02 Tiny Glade: soft painterly light, haze, cozy diorama.
- R03 Townscaper: block-by-block building, quiet copy.
- R04 Playdate: product storytelling, one idea per screen, big whitespace.
- R05 Poolside: restrained off-white product layout, small type, generous margins.
- R06 UI Capsule Voxel Landing: ground-laid isometric voxel world as landing.
- T01-T03: generated targets for the scene (island with signal tower, islands linked by ember message arcs, lit dock village).

## Bar (eyeballed by fresh critics, 0-100 vs targets; UI dims mapped)
composition/layout 90, light 88, color 90, materials (voxel read, AO) 88, detail 85, motion 9/10, typography & spacing 90.

## Rules
- Zero external 3D assets; every voxel generated in code (three.js).
- One style: calm voxel diorama in pale haze. Ember (#FE711D) only for messages, lanterns and the primary CTA.
- Slop bans: eyebrow labels, mono uppercase text, serif fonts, purple, beige, 01/02/03 counters, glowing orbs, shockwave rings, decorative particles, long thin decorative lines, em dashes, mascots.
- Reduced motion: static scene. Mobile: capped pixel ratio, cheaper shadows. Pause when hidden.

## Decisions
- No intake questions: user said take as long as needed; defaults chosen and logged here.
- Light, cool off-white haze (not beige) to deliver "lots of whitespace"; app itself stays dark.
- Old CRT/ASCII retro landing and its Rust wasm engine are retired; voxel direction replaces it.
