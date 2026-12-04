# Rounds

Critics: fresh-context subagents that saw only side-by-side images (reference left, render right) and the rubric. Bar 90. Scores are the median of two critics, rounded.

| Round | Focus | Composition | Light | Color | Materials | Detail | Type |
| --- | --- | --- | --- | --- | --- | --- | --- |
| r04 | First full pass: world, shots, copy | 72 | 55 | 58 | 59 | 61 | 84 |
| r10 | Sky dome, per-section moods, glow halos, darker AO, fog banks, fewer props | 80 | 66 | 69 | 70 | 64 | 85 |
| r12 | Screen-space sky with top-left bloom, soft sprite clouds, rock fading into haze, filled agent roof, larger keycaps | 80 | 71 | 79 | 69 | 66 | 84 |

## Changes per round

- r01-r03: camera pan sign fixed (subjects were behind the copy); text veil removed (it washed out right-side scenes); frame-rate independent scroll smoothing; agent "proposal then build" loop.
- r04-r07: one island that passed through the camera path removed; mobile framing lifts subjects above the copy; sky dome with per-section mood (day, open, dusk village, still, warm home); additive glow halos on lantern, windows and square; key light from the upper left of frame; tone mapping off so the pale blue sky reads true.
- r08-r12: bluer haze, fresher greens, fog banks under islands; voxel clouds replaced by soft puffs; screen-space sky gradient (warm white bloom upper left, cool blue lower right); rock undersides fade into haze; agent roof filled; body text darkened; keycaps enlarged.
- r13: plaza light softened (was blowing out), agent proposal ghost lighter, one roof colour for the village.

## Open gaps (from r12 critics)

- Island materials and detail: finer voxels, more colour variation and stepped rock terraces would lift materials and detail toward the bar.
- Village roofs could use stepped gables and chimneys.
- The far islands in the messages shot read small; one clearer cottage hero there would help.

Stills: `cook/stills/`.
