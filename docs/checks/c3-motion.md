# C3: motion check

Tue 8 Dec. Every motion in the tool against its numbers in `docs/tool-build-plan.md`, frame rate while things move,
and reduced motion everywhere. Run with `improve-animations` (Emil Kowalski's rules) and
`fixing-motion-performance`. Her decisions win; what a skill suggests that her docs don't cover is an option for her.
One bug was fixed during the check (below); her calls on the rest, and those fixes, are under it.

## How it was checked

- **Numbers:** every timing constant and CSS transition or keyframe in `src/tool`, `src/components/ui`,
  `src/pages` and designme's segmented control and tooltip, read against the plan's numbers for that motion.
- **Frame rate:** headless Chrome at 1440 × 900, 60 Hz, frame intervals recorded in the page (a long frame = over
  25 ms), on the **production build** (`vite preview`): the dev server's React adds its own hitches (21 long frames
  dragging Size on dev, none on the build).
- **The film's clock:** the player's played fill read every frame, film seconds against wall seconds.
- **Reduced motion:** emulated, then every running animation and transition collected while the tool is used
  (groups, Size, Cursors, the palette, a size switch, zoom, the + menu, a tooltip, Export, Home, New video); any that
  moves, sizes or scales something is listed. Canvas motion (name zoom, cursors' lift, sticker swaps, marks) can't be
  seen that way, so its code was read: each checks `reducedMotion()`.
- **Main thread:** Chrome's TaskDuration over 3 s, playing and paused.

## Fixed during the check

| # | What | Fix |
| --- | --- | --- |
| 0 | **HIGH.** A playing film ran at 0.61 to 0.65 of its speed through a size switch (and a zoom) and skipped a draw: the stage's frame loop restarted on every frame of the glide (its effect depended on the film's shown size) and each restart dropped the time since the last frame. Found in C1, left for C3. | `fe8df12`: the loop starts once and calls the latest `draw` through a ref. Measured after: 1.000 through a switch, a zoom in and out, no draw skipped. |

## Her calls, and the fixes (8 Dec)

She said fix 1, 2, 3, 5 and 6. 4 was parked till her size switch work (on `export`) was in main. Each fix checked on the production build in
headless Chrome.

**4, measured again (8 Dec, after `export` merged, `010d7c3`):** still there, and no worse than before the merge
(the same runs on `00caee8` and `126e81d`). Corrected: the long frame isn't at the switch's start but about 90 ms
after its glide lands, one frame of 67 to 100 ms, playing. Only when the stickers land at a pixel size they haven't
been drawn at yet: a new size, or a zoom (the zoom is kept between visits, so a size seen at another zoom counts as
new). That frame cuts the stickers again: 18 `getImageData` reads (50 to 95 ms of the frame) and 50 to 100 new
canvases (`src/stickers/bake.ts`). Going back to a size and zoom already drawn: no long frame. Her call (8 Dec): bake
them in the background, the nearest bake on show till all are ready, then swap. Fixed: row 4 below.

| # | Fix | Checked |
| --- | --- | --- |
| 1 | `motion-reduce:animate-none!` on the groups' content (`Panel.tsx`, `accordion.tsx`): the `!` because tw-animate's `data-open:` rule comes later in the CSS with the same weight, and won without it. | Reduced motion: no `accordion-down` while Logo opens. |
| 2 | designme.css: under reduced motion `.dm-tip` has no rise and no blur, so it only fades. | Reduced: transform and filter `none`, opacity still eases; the same on `/videos`. |
| 3 | The chip's hover scale is `motion-safe:` only. | Reduced: scale `none` under the pointer; without, 1.125 as before. |
| 5 | The stage rests: paused with nothing moving, the frame loop keeps its clock but skips the draw. It draws again on a render (a setting, the time, the stage's size), on focus or a caret moving in the panel, a person's colours opening, a font arriving, and keeps drawing while anything moves (a glide, the Size glide, the Cursors look, the grid fading, the dim, a sticker's Pop, the name zoom). It rests after 3 still frames, as some of what a frame draws waits on the frame before. Back from a rest, the renaming look fades from then, not from the last frame drawn. | Paused: 0 draws a second, main thread 1 % (was 60 and 5.5 %); playing 60 as before. Woke and rested again for: Logo opening, Cursors (draws on while it's open: its dots creep), a cursor's name zoom, a Size key glide, a size switch, a zoom, a step on the time track, a sticker's dim and its Pop. |
| 6 | The sheets go out on the tool's ease-out, cubic-bezier(0.2, 0, 0, 1). | Export's exit runs on it. |
| 4 | On the tool's stage, a sticker at a size not baked yet is baked in the background (`stickers/scene.ts` `bakeLater`), drawn from its nearest bake till then. One step a frame, after the frame (`bake.ts` `bakeSteps`: grow, fill, round, finish, shadows; a whole sticker was up to 24 ms, the welcome's die-cut). When all are made they're kept at once and the stage draws again, so the stickers sharpen together. A newer size asked for replaces one still waiting. Only the stage asks (`Env.stickersLater`); exports, the cards and `/videos` bake as before. In the films' code, kept small (the films session's). | Prod build, 6 switches to a new size: the 50–67 ms frame just after landing is gone in all 6 (before: in all 6). After a switch, the stage is pixel-identical to a fresh load at that size. `/videos` and `/lab` draw, no console errors. **Left, not 4:** a 33–50 ms frame about 600 ms after any change, in both builds: the autosave's thumbnail (`Editor.tsx:197`, two frames at 640 × 360 600 ms after a change). |

## The numbers

Every motion matches its plan numbers:

| Motion | Plan | Code |
| --- | --- | --- |
| Size glide, held / a key or Reset | 90 / 220 ms, cubic-bezier(0.2, 0.8, 0.2, 1) | `glide.ts` 90, 220, same curve |
| Size's Reset in | 160 ms from 85 %, goes at once; reduced: 120 ms fade | `tool.css` size-reset-in, Panel.tsx:1440 |
| Swatch press, Flood, tick, chip | 110 ms dip to 94 %; Flood 240 ms, lands at 85 %, fades 60 ms; tick 140 ms; chip 160 ms | `Panel.tsx` PRESS_MS 110, FLOOD_MS 240, FLOOD_FADE_MS 60; `tool.css` 140, 160 |
| Palette | 200 ms on the tool's ease-out (mine); reduced: 120 ms fade | `PALETTE_MS` 200 |
| Name zoom | 520 in, 420 out | `NAME_IN_MS`, `NAME_OUT_MS` |
| Cursors' lift | 380 in, 260 out | `LIFT_IN_MS`, `LIFT_OUT_MS` |
| Sticker dim | 200 ms | `DIM_MS` 200 |
| Sticker badge, dock | 200 ms from 0.6×; 160 ms from 8 below | `tool.css` sticker-badge-in, sticker-dock-in |
| Marks | 150 in, 120 out, ease-out; flag line 70; slide 200 | `Marks.tsx` IN_MS, OUT_MS, LINE_MS, SLIDE_MS |
| Style cards' sheet, face | 450 ms (0.77, 0, 0.175, 1); 200 ms rise 4 | `card-pick.tsx` |
| Style card back to its still | 250 ms, easing out | `FilmLoop.tsx` BACK_MS |
| Stage glide (switch, zoom) | 360 ms on the glide's curve | `STAGE_GLIDE_MS` |
| Size switch, a size in / out | 200 / 180 ms | `size-switch.css` --ss-in, --ss-out (JS waits 200) |
| Sheets in / out (Export, New video, Delete) | 150 / 150 ms, from 96 %, to 98 % (her call, 8 Dec) | `tool.css` export-in, export-out |

The plan's N21 line ("200 / 150 ms") is the record from before her 8 Dec call; the code has her 150 both ways.

## Frame rate (production build)

| Moving | Frames | Long |
| --- | --- | --- |
| The film playing; paused | 59; 53 | 0; 0 |
| A group opening (Logo, Cursors) | 161; 81 | 0; 0 |
| Size held and dragged | 434 | 0 |
| Size, six key presses (glides) | 91 | 0 |
| A colour pick (the Flood) | 85 | 0 |
| **A size switch, playing** | 37 | **2 (50 ms)** |
| **A zoom in, playing** | 65 | **2 (up to 67 ms)** |

## Findings, for her

Ranked. 1 to 3 are invisible unless reduced motion is on; 4 to 6 are hers to call.

| # | Severity | Where | Finding | Fix |
| --- | --- | --- | --- | --- |
| 1 | MEDIUM | `Panel.tsx:871`, `accordion.tsx:107` | With reduced motion, the panel's groups still slide open and shut in height, 200 ms (tw-animate's accordion-down/up have no reduced-motion fallback). | `motion-reduce:animate-none` on both: the group opens at once. |
| 2 | MEDIUM | `designme.css:419`, `motion.tsx:226` | With reduced motion, the tooltip still rises 4 px (and unblurs). designme's reduced-motion rule covers `[data-dm] *`, the descendants, and the tooltip carries `data-dm` itself. Also on `/videos`. | Add `:where([data-dm])` itself to that rule, so the tooltip only fades. |
| 3 | LOW | `Panel.tsx:431`, `tool.css` (.cursor-chip) | With reduced motion, a name's colour chip still grows 12.5 % under the pointer (the reduced rule shortens its transition, not the scale). | No scale under reduced motion; its colour still changes. |
| 4 | LOW | `src/stickers/bake.ts:44`, called from the films (`option-d.ts:205`, `peel.ts:61`) | The first frames of a size switch or zoom take about 50 ms twice: the films cut the stickers' outline (`getImageData`) at the new size, even while drawing quick. Once per size; you can see a small catch as the glide starts. | Option: draw the glide's frames with the stickers' nearest bake, and bake the new size once it lands (as the logo does). In the films' code (`src/lab`, `src/stickers`), shared with the films session. |
| 5 | LOW | `Preview.tsx:771` | Paused, the stage still draws the film every frame: the main thread is as busy paused (8.3 %) as playing (8.3 %). Nothing to see; it costs battery while she edits. | Option: when paused and nothing is moving (no glide, lift, grid, name zoom, dim or swap), skip the draw until something changes. |
| 6 | LOW | `tool.css:320` | The sheets go out on an ease-in, cubic-bezier(0.4, 0, 1, 1). Emil's rule: exits ease out too, so the response starts at once. 150 ms, so it's subtle. | Option: export-out on the tool's ease-out, cubic-bezier(0.2, 0, 0, 1). A visible change, hers to call. |

**Cleared:**
- **Easing:** no `ease-in` on entrances, no `transition: all`.
- **Hover:** hover motion is gated to devices that hover (Tailwind 4's `hover:`, `@media (hover: hover)` in
  `size-switch.css`, `stage-tools.css` and the swatches).
- **Keyframes on rapid toggles:** the knob, the sheet, the marks and the palette are transitions, so they turn
  mid-way.
- **Layout animation:** the stage glide, the size switch's widths and knob, the palette and the groups' heights all
  animate layout. Each is one-shot, small, and measured at 60 fps; the stage glide has to resize the film's box to
  morph one ratio into another.
- **Blur:** the scrim's 12 px blur is static and only its opacity fades. The Style card's blur is at most 3 % of
  its height, for 250 ms.
- **Loops:** the Style cards' loops rest without drawing.
- **Reduced motion:** a size switch, zoom, the + menu, Export, Home, a card and New video move nothing.

**Missed opportunities:** none filed. The motion no Figma draws is off the list, by her call.
