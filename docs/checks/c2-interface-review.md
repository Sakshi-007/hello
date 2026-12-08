# C2, part two: interface review (better-interface)

Tue 8 Dec. One ranked report on the tool, run with the `better-interface` skill and its six domain skills
(accessibility, layout, writing, typography, colours, UI polish). Read-only: nothing was changed by the review.
Her decisions (`docs/decisions.md`) win; anything a skill suggests that they don't cover is an option for her.

## Scope and coverage

**Scope:** the whole tool, every screen a user passes through: Home (first run, four videos, a card's menu, search),
the New video sheet, the editor (`/p/:id`: top bar, stage, size switch, stickers on the film, player, stage tools,
the panel shut and with each group open) and the export dialog.

**Stack:** React 19, Vite, Tailwind 4 (scoped to `.tool`), shadcn on Radix, designme's segmented control and
tooltip. Tokens in `src/tool/tool.css`.

**Project docs read:** `AGENTS.md`, `docs/decisions.md` (D25–D44, especially D27 desktop only, D31 flat, D38 cursor
contrast, D40 errors say what to do, D41 a click on the film plays and pauses it), `docs/tool-build-plan.md`.

**Boundary:** 320 px reflow is out, by D27 (desktop only; WCAG 1.4.10 also excepts two-dimensional editors). 200 %
zoom of a 1440 × 900 window (720 × 450 CSS px) is in. Long and worst-case data is part three (`break-ui`); motion
timing is C3.

| Domain | Evidence inspected | Result |
| --- | --- | --- |
| Accessibility | Accessibility tree in 9 states; Tab walked through every state; dialogs' focus trap; forced colours emulated; live regions; reduced-motion guards; drag alternatives (Size, Time, marks, logo drop); size removal by Delete key | 4 |
| Layout | 200 % zoom on the editor, Home and New video; tab order against visual order on the stage; panel scroll | 3 |
| Writing | Every error and blocked message (`logo.ts`, `ExportDialog.tsx`, `NewVideoDialog.tsx`, `Dashboard.tsx`), Delete's question, button labels, case | 1 |
| Typography | Type tokens (`tool.css:47–50`), literal sizes and line heights, numerals on changing values, weights | 1 |
| Colours | Rendered contrast of every visible text run in 9 states, measured against the background it sits on; focus ring against its three surfaces; colour literals | 1 (+ the ring, filed under Accessibility) |
| UI polish | Transitions (`transition-all`, `will-change`), hover gating, keyframes and their reduced-motion fallbacks, shadow and colour literals | 1 |

## Findings

| # | Severity | Domain | Location | Before | After | Why |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | HIGH | Accessibility | 36 `outline-none` in 14 files, e.g. `src/components/ui/button.tsx:15`, `accordion.tsx:64`, `src/tool/Panel.tsx:848`, `ExportDialog.tsx:277`, `Dashboard.tsx:148`; plain CSS `stage-tools.css:30`, `size-switch.css:77,108,142` | `outline-none focus-visible:ring-2 focus-visible:ring-ring` (the ring is a box-shadow) | `outline-hidden` (Tailwind 4's own: no outline normally, a transparent 2 px one that forced colours paint); in the CSS files `outline: 2px solid transparent; outline-offset: 2px` | Windows high contrast removes every box-shadow, so no control shows focus at all (2.4.7). Checked: with forced colours on, the focused control has `box-shadow: none`, `outline-style: none`. Nothing changes in normal colours |
| 2 | HIGH | Accessibility | `src/tool/tool.css:124` (one token, every control) | `--ring: #a3a3a3`: 2.52:1 on white, 2.25:1 on the field grey, 1.79:1 on the stage's grey (`#d9d9d9`, where Undo, Zoom and Full screen sit) | Hers to pick (a colour). Existing tokens that pass 3:1 on all three: `--muted-foreground` #737373 (4.74 / 4.24 / 3.36) or `--field-label` #5c5c5c (6.69 / 5.97 / 4.74) | A focus ring must reach 3:1 against what it touches (1.4.11). On the stage it's close to invisible |
| 3 | HIGH | Layout | `src/pages/home-parts.tsx:50` (the sheet's shell) | `fixed inset-0 m-auto h-fit`, no max height, nothing scrolls. The New video sheet is 649 tall | Cap it at the window (`max-h-[calc(100dvh-48px)]`) and let the sample grid scroll (`min-h-0 overflow-y-auto overscroll-contain`), the title and Create video staying put | At 200 % zoom the title and name field sit above the window and Create video below it, out of reach (measured: sheet at y −99.5; Create video at 501–537 of 450). Same on any window under ~650 tall, e.g. a 1280 × 720 laptop |
| 4 | HIGH | Colours | `src/pages/NewVideoDialog.tsx:306` | `text-muted-foreground` (#737373) on the drop area's #f2f2f2: "or paste one", 4.24:1 | `text-field-label` (#5c5c5c, 5.97:1), the token she made for exactly this (`tool.css:137`: "a label inside a grey field") | Text under 4.5:1 (1.4.3). The only text run below AA in the tool (Create video greyed is inactive, so exempt) |
| 5 | HIGH | Layout | `src/tool/Panel.tsx:1136` (the panel's scroller) | At 200 % zoom (or a short window) Cursors sits wholly under the scroll edge: content 387, box 333. Nothing peeks, and macOS hides the scrollbar | Hers to pick (visible): a soft fade or a hairline at the scroll edge while there's more below, or the last row peeking 16–32 px | A group reachable only past a scroll edge with no cue. At 1440 × 900 with everything shut it fits |
| 6 | MEDIUM | Accessibility | `src/pages/FirstRun.tsx:95` | The first-run film plays on its own, for ever, with no way to pause (with reduced motion it's a still) | Hers to pick: her editor's rule (D41), a click on the film pauses and plays it, plus a keyboard path (Space on the focused film, or a small pause button) | Moving content over 5 s needs a pause (2.2.2, level A). She chose autoplay on purpose; this keeps it |
| 7 | MEDIUM | Layout | `src/tool/Preview.tsx:932` (stage tools after the player at `:912`); `src/tool/Player.tsx` (Time before Play) | Tab goes: size switch → stickers → Time → Play → Undo, Redo, Zoom, Full screen → panel. The tools sit at the stage's top | Move the `.stage-tools` div above `<SizeSwitch>` in `Preview.tsx` (it's absolutely placed, so nothing moves); Play before Time in the player | Focus order should follow what you see (2.4.3). No visible change |
| 8 | MEDIUM | Accessibility | `src/pages/Dashboard.tsx:102` | `{noMatch && <p role="status">No videos match …</p>}`: the region mounts with its text | Render the `role="status"` paragraph always, put the text in when nothing matches | A live region that arrives with its words is often not read, so a screen-reader user typing a search hears nothing when nothing matches |
| 9 | LOW | Writing | `src/tool/ExportDialog.tsx:367` | Error words "Couldn’t make it", the way out only a ↻ icon (its name, "Try 16:9 again", is in the tooltip) | "Couldn’t make it. Try again." | Her D40: errors say what to do |
| 10 | LOW | Typography | `src/tool/tool.css:47–50`; `text-[13px]` ×3, `text-[12px]`, `text-[15px]` ×3, `leading-[18px]` ×3 (e.g. `Editor.tsx:340`, `FirstRun.tsx`, `NewVideoDialog.tsx:305`) | Scale in px; literals that repeat the tokens (13 px = `text-sm`, 12 px = `text-xs`); 15 px off the scale | Use `text-sm` / `text-xs` for the repeats; add a `--text-base: 15px` token for the titles. (rem instead of px would let a reader's browser font size apply; low priority for a dense desktop tool where zoom works) | One scale, one source. No visible change |
| 11 | LOW | UI polish | Popover shadow written 4 times (`SizeSwitch.tsx`, `Samples.tsx:55`, `Dashboard.tsx`, `ExportDialog.tsx`); dialog shadow twice (`ExportDialog.tsx:156`, `home-parts.tsx:50`); hover ring twice (`Panel.tsx:890`, `StickerSpots.tsx:113`) | Literals, e.g. `shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)]` | Three tokens in `tool.css` (`--shadow-popover`, `--shadow-dialog`, `--ring-hover`) | The same detail kept in one place. No visible change |

## Verification

**Passed** (headless Chrome over CDP, `localhost:5173`, 1440 × 900 at 1×; harness in the job's `tmp/c2i/`):

- **Names:** the full accessibility tree in 9 states (editor all shut; Logo, Use case, Stickers, Cursors open; the
  export dialog; first run; Home with four videos and a card's menu; the New video sheet): 0 interactive nodes
  without a name.
- **Focus:** Tab through each state; every stop matched a `:focus-visible` rule that draws something (editor 20
  stops; Home 11; first run 1). Export dialog (8 stops) and New video (5) keep focus inside.
- **Contrast:** every visible text run in the 9 states against the background it renders on: one below AA (finding 4);
  "Create video" greyed at 2.00:1 is inactive, so exempt.
- **Reduced motion:** every keyframe and glide has a fallback (`tool.css`, `size-switch.css`, `glide.ts`,
  `FilmLoop.tsx`, `FirstRun.tsx`, `Marks.tsx`, designme).
- **Errors:** each names a way forward (logo can't be used, can't be opened, can't be saved, can't be loaded; export
  blocked; save failed), except finding 9. Delete asks first, naming the video; Create video stays pressable and marks
  what's missing.
- **Keyboard paths for pointer actions:** removing a size (Delete or Backspace, `aria-keyshortcuts`), Size and Time
  (arrow keys), marks (the panel's headers do the same), logo drop (Replace).
- **Polish:** no `transition-all`, no `will-change`, hover styles gated to hover-capable pointers.
- No console errors in any run.

**Measured for findings:** forced colours via `Emulation.setEmulatedMedia` (finding 1); 200 % zoom as a 720 × 450
viewport (findings 3 and 5); the ring's pairs computed from the tokens (finding 2).

**Not verified:**

- A real screen reader (VoiceOver): names and roles came from Chrome's accessibility tree, not spoken output.
- Real Windows high contrast: forced colours were emulated in Chrome only.
- iPad (D27 gives it the full page): iOS zooms the page on inputs under 16 px; not tried on a device.
- 320 px reflow: out of scope by D27.
- Long and worst-case data, truncation of long names: part three, `break-ui`.
- Motion timing and frame rate: C3.

## Verdict

**Block:** five HIGH findings remain. Fixes that change nothing you can see at 1440 × 900: 1, 3, 4 (HIGH), 7, 8
(MEDIUM), 10, 11 (LOW). Visible, so hers to call: 2, 5 (HIGH), 6 (MEDIUM), 9's words (LOW, but her own D40 rule).

## Fixes (Tue 8 Dec, on her yes)

The seven invisible fixes are in `main`, one commit each, checked with the same harness. Nothing changes at
1440 × 900 in normal colours.

| # | Commit | What changed | Checked |
| --- | --- | --- | --- |
| 1 | `c35aa67` | `focus-visible:outline-hidden` in place of `outline-none` (36 places, 14 files); the logo-size field `has-focus-visible:outline-hidden`; the three plain-CSS buttons a transparent 2 px outline in `:focus-visible`. Not the report's bare `outline-hidden`: Tailwind 4.3.5 gives it a transparent outline at all times under forced colours, so every button would wear a box | Forced colours: every Tab stop in the editor (shut, Logo, Stickers), export, Home and New video draws an outline. Normal: none shows |
| 2 | `8468f06` | `--ring` #a3a3a3 → #5c5c5c (`--field-label`'s grey), hers (B), picked live with a dev-only switch (`5151464`, removed in `8468f06`) | 6.69 white / 5.97 field / 4.74 stage. Tab through editor, export, Home: every ring computes rgb(92, 92, 92) |
| 3 | `f5f68b4` | The Sheet caps at the window less 48; the New video form's middle scrolls (the whole middle, not only the samples), title and Create video stay | 1440 × 900 unchanged (649 tall); 720 × 450: sheet 24–426, Create video 378–414, End reaches the last sample |
| 4 | `2265fd5` | "or paste one" in `text-field-label` | 5.97:1 (5.46 hovered, 5.36 a file held over) |
| 5 | `c2354f2` | A pill 12 px over Export's line while there's more below, naming the group wholly under the edge ("Cursors") or "More"; a click scrolls to the end. Hers, of four shown live (fade, shadow, rail, pill: `cd41db4`). Pointer only: no Tab stop, `aria-hidden` | 720 × 450: shows at the top (54 px under), goes at the end; word holds through a scroll; 0 Tab stops; never at 1440 × 900 |
| 6 | `23308d3` | The film is one button (D41): a press pauses it on the frame pressed, a second plays it; Tab, Space, Enter. A 32 round Pause button, 32 in from the right and the bottom (her note), shows on hover, on focus, and while paused (then Play). Hers, of four shown live (click, hover, always, flash: `bc635ea`). A pause holds through the New video sheet; no button with reduced motion | Hidden while playing with the pointer away; shown on hover, Tab and paused; 32 / 32 at 960 and 480; clears "Made with tldraw" (19 px up) |
| 7 | `a052e82` | `.stage-tools` first in the stage (z-index 1 keeps it painted on top); Play out of the Time slider, before it, in the same place | Tab: top bar → Undo, Redo, Zoom, Full screen → sizes → stickers → Play → Time → panel. Play's box unchanged |
| 8 | `394bc3a` | The search's `role="status"` line always mounted, filled when nothing matches | Present and empty before a search; filled for "zzz"; empty again for "goo" |
| 9 | `d5e4f0c` | The error beside a size that couldn't be made reads "Couldn’t make it. Try again." (was "Couldn’t make it"; "Try again" was only the ↻'s tooltip). The status line says "Couldn’t make 16:9. Try again." Her words (D40) | All seven sizes made to fail: the words clear the row's own by 348 px or more, and end 4 before the ↻ as before |
| 10 | `588242c` | `text-sm` for 13 on 18 ×3; new `--text-title` (15 on 20) for the three names. Not `--text-base`: the Videos page uses it as 16. Marks' tag left: it copies tldraw's own 12 px Inter | Six runs compute as before |
| 11 | `04cb52b` | `--shadow-popover`, `--shadow-dialog`, `--shadow-tile-hover` | Nine places compute the same box-shadow as before |

Left out on purpose: `src/videos` (the Videos page, the stickers session's files), the old prototype's `styles.css`,
`/stickers`. Typecheck and build pass; `/lab`, `/stickers` and `/videos` load with no console errors.

Fix 2, the ring's colour, is hers: #5c5c5c (8 Dec). Fix 5, the scroll edge's cue, is hers: the pill (8 Dec). Fix 6, the first-run film's pause, is hers: a button on
hover (8 Dec). Fix 9, the export error's words, are hers (D40) (8 Dec). All eleven findings are fixed.

Seen while checking 9, not yet fixed: the red words (`--destructive` #d63943) are 4.64:1 on white but 4.15:1 on
the grey row of the size on screen (#f2f2f2), under 4.5:1 for 12 px. The grey words on that row had the same
problem and moved to `--field-label` (N22). Her call (8 Dec): it stays as it is.
