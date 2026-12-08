# The tool's editor: build plan

Written Mon 7 Dec 2026, from the Figma section **"Final final handoff"**
(188:998). It is a big
build, so it is cut into small tasks. **One task per session:** build it, show it at a localhost link,
take her notes, commit, then clear. From Mon 7 Dec, night, follow **"From here: the new list"** below,
which adds the design polish (Figma 280:1164).

## What we're building

The editor: a top bar, the grey stage with the film playing, and a 320 px panel docked on the right. The
panel has Style, then Logo, Tagline, Stickers and Cursors (one open at a time), and Export pinned at the
bottom. Every state in the section is a target: the editor (row 1), each group open (row 2) and 13
states inside the groups (row 3).

**Not in this plan, because they aren't designed yet:** Home (hover to play, quick download), the
logo-first dialog (a new video starts with its logo), export progress and done, and the Behind the
scenes page. They come after the editor, once the "tool" session has drawn them. *(Mon 7 Dec, night:
Home and New video are now drawn and on the list below, N6.)*

## The list now: build and checks only (Mon 7 Dec, late night)

She asked: put the sticker handoff (`347:1164`) in, and show the list with no polish: only the builds, then the
checks (code, UI, motion and the rest), each check run with the skills. Read for it: the handoff in Figma (its
build notes, `355:1164`, match the text copy), her Figma comments (none since 16:54 UTC; all folded in already),
her Notion pages ("Plan, next steps" unchanged since 17:41 UTC; "Art Direction Polish", edited 19:25 UTC, has
nothing new for inkwell).

In her order (she said yes to it, Mon 7 Dec, late night; then moved N12 up to right after N15, as it needs her
decisions and she wants them done):

| # | Task | Size |
|---|---|---|
| N15 | "Calm" becomes "Lite" · **built** | S |
| N12 | Timeline marks on the player: her four options, O, P, Q, R · **built; her pick: P with R's flag** | M |
| N19 | Style cards: the Videos rail's selection (blue sheet, hover lift), one shared code (her ask) · **built** | S |
| N20 | Cursors: clicking someone's name zooms a little onto their tag, like Use case (her ask) · **built; she's happy** | S |
| N17 | Cursors on the film: bigger, a dotted ring round each (her ask) · **built; ring in their own colour (her pick)** | S |
| N18 | Logo: the size grid shows when Logo opens, not only while Size is held; the grid needs work first (her notes) · **built; min/max boxes and frames by ratio parked** | S–M |
| N9a | Stickers: one list of slots and shelves, Recommended's rows in the panel, Pop + Press · **built** | M–L |
| N9b | ~~Stickers: Calm's extra sticker, its place, Size and Angle~~ **dropped** (her call, Mon 7 Dec, night) | M |
| N22 | Every grey word on a grey field in `--field-label` (#5c5c5c), not #737373 (4.24:1 on #f2f2f2) · **built** | S |
| N9c | Stickers on the film: badges, the docked shelf (Recommended's; Lite's + spot went with N9b) · **built** | M |
| N21 | ~~Export: one dialog, the video playing in it, a Download per size~~ **moved to the `export` session** (`Coding/Hello-export`) | M–L |
| N14 | More sizes: a "+" beside the ratio switch · **built, checked** (the export dialog's part waits for `export` in main) | M–L |
| N10 | ~~Home and New video, and the first run~~ **moved to the `export` session**, after its N21 | M–L |
| N13 | Undo and Redo (her call: "very important") · **built, beside the video's name (her pick)** | M |
| N24 | Zoom; the video glides on zoom and on a size switch (her ask, Tue 8 Dec) · **built; her second note in: Undo, Redo and Zoom in the stage's top right, the fade gone** | M |
| N23 | Export lists the video's sizes, not a fixed four (her note, Tue 8 Dec) · **built** (aeb3a65) | S–M |
| N25 | Full screen: the film alone, as big as the screen holds it (her ask, Tue 8 Dec) · **built** | S |
| N26 | Home with many videos: a list view, and a switch between grid and list (her ask, Tue 8 Dec, seeing the 150 set) · **her pick: B, by date, bigger rows; moved to the `export` session** (`Coding/Hello-export`) | M |
| C1 | Code check · **done** (c0d22bc, 89fab4a): seven bugs fixed, /simplify's cleanups in, nothing else seen changes | M |
| C2 | UI check · **parts one and two done**: every drawn state matches its Figma frame; better-interface report in `docs/checks/c2-interface-review.md` (5 HIGH); **the seven invisible fixes done** (1, 3, 4, 7, 8, 10, 11); **2 done** (ring #5c5c5c, hers); **5 done** (the pill at the scroll edge, hers); **6 done** (the first-run film's pause, a button on hover, hers); **9 done** (the export error says "Couldn’t make it. Try again.", D40); **part three done**: break-ui report in `docs/checks/c2-break-ui.md` (10 breaks, 2 Broken, both at 200 % zoom; 3 decisions), switch at `/?data=worst`; **her fixes done** (8 Dec: all seven, A as picked with a 48 floor, B left, C a "n / 80" counter); the search's clear × black (hers) | M |
| C3 | Motion check · **checked**: report `docs/checks/c3-motion.md`; every motion matches its numbers; **the slow film through a size switch fixed** (fe8df12); 6 findings for her (3 reduced-motion gaps, a 50 ms catch as a switch starts, the paused stage drawing every frame, the sheets' ease-in exit); **her calls (8 Dec): 1, 2, 3, 5, 6 fixed** (paused, the stage rests: main thread 5.5 % → 1 %); 4 measured again after her size-switch work landed, then **fixed** (stickers at a new size bake in the background, one step a frame, and swap in together: the landing's 50–67 ms frame gone); left, a 33–50 ms frame from the autosave's thumbnail 600 ms after a change | M |
| C4 | Accessibility check | S–M |
| C5 | Real files check: her "Before sending" list | M |

**Moved, Mon 7 Dec, late night (her call):** N21 then N10 are built in the `export` session (worktree
`Coding/Hello-export`, branch `export`, dev server 5177), alongside inkwell; inkwell skips both. Their notes stay
below as the record. **N22** came in the same note of hers: the switch's unpicked names (designme.css), the
toggle's names and the Style cards' name bars (toggle.tsx), the player's length ("/ 9.0 s", Player.tsx) and the
input's placeholder (input.tsx) now use `--field-label` (5.97:1 on #f2f2f2). Icons and chevrons stay as they are.

Each build task ends as before: typecheck, build, side by side with its Figma frames, her notes. C1 to C5 (N11,
below) run on the whole tool once the builds are in. What a skill suggests that her docs don't cover goes to her as
an option, not a change (CLAUDE.md).

**Off this list (her call):** N16, the films' polish; the motion no Figma draws (the accordion opening, the export
sheet), which N11 had as options; N1's Logo tile, which she'll design first; the hand-in. Their notes stay below.

## From here: the new list (Mon 7 Dec, night)

*(The order and what's on it: "The list now", above.)*

She asked: fold the design session's final handoff into the build, with the interaction design, as a new
list from where the build stands. One task per session, as before.

- **The handoff:** Figma section **"Final handoff · design polish"**
  (280:1164); the same notes as
  text in sakshi-assets, `hello/tool-polish-options/final-handoff-design-polish.md`. **Build from this section
  only:** the rounds above it (254:1164, 264:1164, 272:1164) hold options she didn't pick. Read each frame with
  `get_design_context` before building it.
- **New design, Mon 7 Dec, late night:** Figma section **"For the tool session · Timeline marks on the editor's
  player · Sakshi's four picks"** (307:1600),
  from two rounds in the design session. It's N12 below, no longer "if there's time" now that it's drawn.
- **The interaction design:** her Notion ("Editor interaction prompt (latest)", "Plan, next steps and parked
  ideas"), read twice; every note not yet built is a task below.
- **Done so far:** T1 to T10 (T3 is `d8ebf8b`, T7a, T9 + T10), then N1 to N8. The old tasks still open (T9b, T11, T12, T13,
  T14, T15) moved into this list; their notes further down stay as the record.
- **Kept, though 280:1164's frames show otherwise:** the group is "Use case", its field "What they're building"
  (the frames still say "Tagline"); the second card stays "Calm".
- **Motion goes in with each task** (the handoff's "Motion, all in one place"), reduced motion with it. No
  haptics: the tool is made for desktop.
- **The order:** the handoff's changes to groups already built come first, while they're small; then the rest
  of the editor (cursors, export, the Use case zoom, pausing, errors; the extra sticker, since dropped). Home and New video come
  last, once the editor is done (her call, Mon 7 Dec, night).

| # | Task | Size | Was |
|---|---|---|---|
| N1 | Style cards' name bar, and the Logo's file as a tile | M | handoff 1, 2 (T6, T7 again) |
| N2 | Size as a field, Reset beside it, 10% stops | M | handoff 3 (T7 again) |
| N3 | Cursors: the names, and the films reading them | M | T12, first half |
| N4 | Cursors: the seven tint tiles and the Flood | M | T12, handoff 4, 5 |
| N5 | Export at one or several ratios | M | T13 |
| N6 | Use case: zoom in on the frame's name | M | T9b |
| N7 | A click on the film plays and pauses it | S | Notion, T14's list |
| N8 | The error states | S–M | Notion, T14 |
| N9 | The extra sticker (became Recommended's sticker slots; Lite's extra dropped, 7 Dec night) | M–L | T11 |
| N10 | Home and New video, and the first run | M–L | T15, Notion |
| N11 | Checks | M | T14 |
| N12 | Timeline marks on the player: her four options, O, P, Q, R | M | T14's cut-first list; drawn 307:1600 |
| N13 | If there's time: Undo | S | T14's cut-first list |
| N14 | More sizes: a "+" beside the ratio switch | M–L | dropped from the list, found in the audit; 228:1164 |
| N15 | "Calm" becomes "Lite", as on the Videos page | S | found in the audit; her Videos notes |
| N16 | The films' polish: her list, what's left of it | L | found in the audit; her Notion "Polish" |
| — | Hand-in: what's left before sending | — | found in the audit; her Notion checklist |

**The audit (Mon 7 Dec, late night).** She found N14 had dropped out (the list was made from the design-polish
handoff only) and asked for a check that nothing else had. Read again, against this list: the journey (every tool,
design and inkwell entry since the tool's design began), every comment of hers in the Figma (48, 6–7 Dec), her four
Notion pages (the plan page changed at 17:41 UTC, three hours after this list was made; the "Art Direction Polish"
page is new), and this plan's old tasks and questions. What was missing is now N14, N15, N16 and the hand-in, plus
N9's handoff and N11's checks below. Checked, and not missing:
- Home's "quick download on hover" (her Figma comment, 6 Dec): her Notion later left sharing out of Home ("no
  download, no copy link"; "Sharing from the dashboard… left out for now").
- Her sticker rounds (Figma `314:1164`, `325:1164`, her comments there): all folded into the sticker handoff, N9.
- The Videos page's comments (rail, tabs, art direction, the BTS stage line, its ratio switch's place): the Videos
  session's, built or listed on its own page.
- Grey for multi-colour logos (her Notion's background-removal note): still open, in the reminders at the end.

Not on this list: handoff 6, the Videos page's rail A (280:1441). It's the Videos page's side panel, which the
Videos session builds on `stickers` (her call, Mon 7 Dec, night); she hands it the prompt.

**N1 · Style cards' name bar, and the Logo's file as a tile (M)** · 280:1374, 280:1174, 280:1508
- Style (handoff 1): no grey track. Cards 140 × 111, 8 apart, filling the 288 row, corners 4, clipped; the film
  140 × 79 (FilmLoop at that size), a 32 name bar under it. Picked: the bar #0a0a0a, the name white Medium 13,
  Recommended's star badge white (16 square, corners 4) with an ink star. Not picked: #f2f2f2, #737373 Regular 13.
  Hover as T6 (the name goes ink, the film plays under the pointer). A card-only look in `toggle.tsx`, so the
  Sticker style tiles don't change; `StyleGroup` in `Panel.tsx`.
- Logo (handoff 2): a tile 288 × 112, #f2f2f2, corners 4, the logo made black and centred (`LogoThumb`, bigger;
  how big a long or tall logo sits in it is ours to measure, her answer). Under it, 8 apart, a 24 row: the file name
  left (12, #737373, cut in the middle), Replace right (upload icon 14, Medium 12, #404040). Tile, name and Replace
  are one button, "Replace logo", one tab stop; a click anywhere opens the file picker. Hover anywhere: the tile
  #e8e8e8, Replace and its icon ink, in 150 ms. Focus: a 2 px #a3a3a3 ring, 2 out. The amber note and the error
  line stay under it.
- No empty tile to design (her answer): a new video asks for its logo first (N10).
- Done when: side by side with 280:1374 and 280:1508 at 1440 × 900.
- **Built** (Mon 7 Dec, night). Checked side by side with 280:1374 and 280:1508 at 1440 × 900: cards 140 × 111, 8
  apart; tile 288 × 112, the name row 24, 8 under it. Three calls of ours, to look at: the tile's logo is sized by
  area with the films' own rule (`fitLogo`), set so Google is the Figma's 132 × 44, a square mark stops at 72 tall,
  a very wide one at 80% of the width; it's centred optically as the films centre it, so Google sits about 4 px lower
  than the Figma's box-centred one; and the groups' bodies now reach the panel's edges while they clip, so the tile's
  focus ring (2 out) isn't cut at the sides. Until N10, a video with no logo shows the empty tile and "No logo yet".
- **Her note** (Mon 7 Dec, night): it needs a little more work, but she'll design it properly first, as the thumbnails
  can be customised too, so the whole effect comes off well. Wait for her design; go on to N2.

**N2 · Size as a field, Reset beside it, 10% stops (M)** · 280:1174, 280:1742
- Handoff 3: one field 244 × 36 (#f2f2f2, corners 4) and a 36 × 36 slot for Reset, 8 apart. "Size · 16:9" left
  (12, #5c5c5c), the % right (13, ink, tabular). The fill from the left is the size (#e3e3e3, hover #dddddd, held
  #d6d6d6) with a 2 × 16 ink edge; the end at (size − 50%) ÷ 80% of the width. Stops 50% to 130% in 10s, dots at
  the seven inner stops (100%'s darker). A press or drag lands on the nearest stop, `ew-resize`. Arrows one stop,
  Page Up/Down three, Home/End the ends.
- Reset: a 36 square beside the field, only while the shown ratio isn't at 100%; its slot stays when hidden.
  "Reset size, 16:9", tooltip "Reset size". It glides to 100% and puts focus on the field. The Logo header loses
  its Reset.
- Motion: the fill, its edge and the stage's logo glide to the stop in 90 ms while held, 220 ms after Reset or a
  key let go (`cubic-bezier(0.2, 0.8, 0.2, 1)`); Reset comes in over 160 ms from 85%, goes at once.
- Code: Radix Slider's primitives as the Size row's own part (`ui/slider.tsx` stays for `/tune` and `/kit`);
  `LOGO_SIZE_STEP` 0.01 → 0.1, a size saved in 1% steps rounds to the nearest stop when read. Kept: `onHeld`'s
  quick frames (`717a0da`), the safe-area grid while held (T8), play wins mid-drag.
- To feel it: https://claude.ai/artifact/3GGiucfK8jr5PFYwHaqVXH (B only, the second of four).
- Done when: every state in 280:1742 matches side by side, and the stage's logo glides with the fill at 60 fps.
- **Built** (Mon 7 Dec, night). Checked against 280:1742 and 280:1174 at 1440 × 900, 2×: the field 244 × 36, the dots
  at 29.5 … 212.5 (100%'s #8f8f8f), the edge 2 × 16 at 151.5 for 100% and 182 for 110%, the fill 152.5 and 183, Reset
  at 252, 24 under the file. Every state matches: rest, held (#d6d6d6), let go, keyboard focus (the ring round the
  field), Reset hovered (#e8e8e8, ink icon, tooltip "Reset size"), 50%. Keys: → 110, Page Up/Down ±30, Home/End the
  ends. The glide, measured frame by frame: Reset 130 → 100, a key, a drag: no frame over 17 ms while it moves, the
  stage's logo and the fill land together (the stage starts about a frame ahead). A key's one exact bake (81 ms) still
  lands after it stops, as before (`717a0da`).
  Code: `SizeRow` in `Panel.tsx` on Radix's Root and Thumb (the thumb is invisible, where the edge is: it's what the
  keyboard and a screen reader land on); `src/tool/glide.ts` (90 / 220 ms, the curve, for CSS and the stage);
  `Scene.liveSize` lets the stage draw its own ratio's logo mid-glide, quick (Env.draft) until it lands; `sizeOf`
  rounds a size saved in 1% steps to the nearest stop. Colours as tokens in `tool.css` (`field-label`, `size-fill…`,
  `size-stop…`). Calls of ours, to look at: at 50% the edge fades out (the Figma draws none there); Shift with an arrow
  moves three stops, as Page Up/Down; a key pressed once glides 220 ms, a key held down 90 ms (how we read "after a key
  let go"); with reduced motion the size lands at once and Reset fades in over 120 ms.
- **Her answers** (Mon 7 Dec, night): at 50% show the black line, stuck to the left edge: the edge now stays whole
  inside the field at both ends (0 at 50%, 242 at 130%, the same side rule on the right, Claude's), and is centred on
  the fill's end everywhere else, as the Figma has it. The keys: show the arrow keys clearly, and that's enough. The
  field's tooltip (pointed at, or reached by Tab; gone while held) says "Change size ↑ ↓", as Pause says Space.
  Page Up/Down and Shift + arrow still work, unsaid. Reduced motion as built is fine.

**N3 · Cursors: the names, and the films reading them (M)** · 188:1303, 188:1953, 280:1258
- Three names, each a coloured chip and a field ("First names read best."), as the final final handoff draws them.
  The films take the typed names and colours instead of the seeded ones (`crew()` in `split.ts`); the lab takes
  the seven colours too, and both films are re-checked at every ratio. The shut row shows the names; Reset sets
  them back; opening the group jumps to its slot (T7a).
- The colours stay the seeded ones until N4 gives the way to change them.
- **Built** (Mon 7 Dec, night). Checked against 188:1303 at 1440 × 900, 2×: "Names" and "First names read best." 16
  tall, 8 above the fields; each field 288 × 36, #f2f2f2, the chip 16 square (corners 4) 12 in and 10 down, the name
  36 in, Regular 13 ink; 8 between fields. Typed, the shut row says them ("Sakshi, Mei, Jonas", cut in the middle);
  Reset puts back the film's own and focus on the row; opening the group pauses on its slot (7.75 s, 6.75 s). Google's
  own crew is Max, Mei and Jonas, as the Figma has it.
  Code: `Settings.cursorNames` (three, empty = the film's own) → `Env.names` → `crew()` in `split.ts`, which also takes
  its colours from the seven now (`CURSOR_COLOURS` in `notes.ts`, two or three apart round the wheel; the seed is read
  as before, so every customer keeps their names). In the panel, `CursorNames` and `NameField`; the "film's own or
  typed" behaviour is shared with Use case and Sticker text (`useOwnOrTyped`). Each field is named by its colour
  ("Blue cursor's name") and points to the hint.
  Calls of ours, to look at: the film's name tag stops at tldraw's own 120 px and ends in "…" (`tagText` in `kit.ts`,
  from tldraw's editor.css `.tl-nametag`); a name takes at most 20 characters, with no counter (the hint covers it).
  Both films re-checked at 16:9, 1:1, 9:16 and 4:3 with "Sakshi", "Bartholomew Alexande" and "Jo": Calm clean
  everywhere. Recommended: at 1:1 and 4:3 a full-length tag on the green cursor (resting by the style panel) runs
  under tldraw's panel, and at 9:16 it reaches the frame's edge. Short names are clear.
- **Her answer** (Mon 7 Dec, night): leave it as it is; real tldraw does the same.

**N4 · Cursors: the seven tint tiles and the Flood (M)** · 280:1258, 280:1602, 280:1636
- Handoff 4: the palette opens under the name being changed: seven tiles, 36 square, corners 8, 6 apart. Rest:
  the colour at 16% on white, a 14 dot; hover 26%, the dot 18; picked: the colour fills it, the dot shrinks away,
  a white tick draws in. A press dips the tile to 94% for 110 ms; the name's chip takes the colour in 160 ms.
- Handoff 5, the Flood: a circle of the colour grows from the point pressed to the tile's farthest corner in 240 ms
  (`cubic-bezier(0.2, 0, 0, 1)`), clipped; at 85% the pick lands and the tick draws (140 ms); the circle fades in
  60 ms. From the keyboard it grows from the centre. Picking the picked colour does nothing. Reduced motion: a
  120 ms fade.
- A radio group, "Cursor colour, Max": arrows move, Enter or Space picks, Home/End, the focus ring as on Size.
- To feel it: https://claude.ai/artifact/Q2hCsXvNMdvRuk9ZEXgNgJ (look B, the Flood, Seven).
- **Built** (Mon 7 Dec, night). Checked against 280:1258 at 1440 × 900, 2× (Max cyan, Blue hovered): tiles 36, corners 8,
  at 0, 42 … 252 (6 apart), 8 under the field and 8 above the next; rest 16% with a 14 dot, hover 26% and 18, picked
  filled with the tick. The Flood measured frame by frame: the pick lands at about 85% (204 ms), the chip changes
  with it (160 ms), the circle is gone by about 300 ms; from the keyboard it grows from the centre; the picked one does
  nothing; with reduced motion the pick lands at once, no circle. The film takes the colour (Mei orange, checked on
  the stage). Reset puts the colours back too.
  Code: `Settings.cursorColours` (three ids, '' = the film's own) → `Env.colours` (hex, `render.ts`) → `crew()` in
  `split.ts`. In the panel, `NameField`'s chip is now a button, `Palette` (the radio group) and `Swatch` (one tile and
  its Flood); the look and motion are in `tool.css` (`.swatch…`, `.cursor-chip`).
  Calls of ours, to look at (how it opens isn't drawn): the chip opens that person's colours under their field and
  shuts them again (one person at a time; Escape shuts them too, focus back on the chip); it grows open in 200 ms on
  the tiles' curve and fades in; it stays open after a pick, so another can be tried; under the pointer the chip grows
  to 18, as the tiles' dots do, with the tooltip "Change colour". Opened from the keyboard, focus goes to the picked
  colour. Picking the film's own colour back counts as unchanged.
- **Her notes on N4** (Mon 7 Dec, night), **built**: (1) the palette also opens by itself when a name is clicked or
  tabbed into, the caret staying in the name; the chip still opens and shuts it. It shuts on Escape, a press outside
  the names, or focus going outside that person. (2) No two people share a colour: another's colour is taken, faded
  back to 32% with no hover or press, the tooltip "Taken by Mei"; the arrows step over it. Calls of ours: the taken
  look, and the tooltip naming who has it. The tick is the notes' path (as the live page), not the Figma frame's; the Figma's 80 ms frame draws a
  smaller circle than the handoff's curve gives, so the curve (and the live page) won.

**N5 · Export at one or several ratios (M)** · 188:1378
- As T13 below: the sheet from the bottom of the panel, four sizes, "Export 3 videos", each ratio at its own logo
  size. Progress and done aren't drawn: today's dialog stands in.
- **Built** (Mon 7 Dec, night). Checked against 188:1378 at 1440 × 900, 2×: the sheet 257 tall at the panel's foot,
  its line at the top, header 48 ("Export", the chevron down), four rows of 36 (tick 16 at 0, ratio at 28, size and
  use at 74, grey 12), 16, then the button 36, 12 from the bottom; the groups under white at 72%. The ticks are the
  video's own (`Settings.formats`, saved; an older video's 4:5 or 1.91:1 drop out); the button counts them ("Export 1
  video", "Export 0 videos", dimmed). A real export of 1:1 (at 70%) and 9:16 made both files, each ratio at its own
  Size, and the stage held its frame meanwhile (`frozen`).
  Code: `src/tool/ExportSheet.tsx` (the sheet, `EXPORT_SIZES`, `exportIds`), its look and motion in `tool.css`
  (`.export-…`); the panel's groups are `inert` while it's open. `src/tool/ExportProgress.tsx` replaces
  `src/components/ExportDialog.tsx`: the old dialog's styles stop at `.tool` (they never reach the tool), so it came
  out unstyled at the foot of the page; the stand-in is now the same job in the tool's own parts (Radix Dialog).
  Calls of ours, to look at (not drawn): the row's button and the sheet's are one, in one place, so it never moves:
  opening, the sheet rises behind it (260 ms, the palette's curve; shutting 200 ms), the ticks come up 8 and in, and
  its words grow by " 3 videos" as its chevron goes. Escape, the header, or a press on the faded groups shuts it; the
  stage stays usable (the size switch, play). The focus stays on the button when it opens (Shift+Tab reaches the
  ticks); a double click on Export only opens it. Reduced motion: it opens at once, the words fade in 120 ms. The
  stand-in dialog: "Exporting 2 videos", each size with a thin bar, then "Download again · 1.9 MB"; Cancel, then Done;
  Escape cancels, a click outside does nothing. Not done here: no logo or a browser that can't make videos only dims
  the button, unsaid (N8, the error states).

**N6 · Use case: zoom in on the frame's name while it's edited (M)**
- As T9b below: typing zooms the preview onto the frame's name with tldraw's own text-editing look (check how
  tldraw.com draws a frame's name while it's renamed); Enter or a click outside fades it and zooms back out. Smooth
  ("motion like butter"). Preview only.
- **Built (Mon 7 Dec, night).** Clicking into "What they're building" (the film is already paused on the group's
  slot) zooms the stage onto the frame's name. Enter, Escape or a click outside zooms back out, still paused; Enter
  and Escape put the focus on the group's header (tldraw hands it back to the canvas). Preview only: the export's
  frames are pixel for pixel what they were.
  - **tldraw's renaming look, from its source (5.7.0: FrameHeading, FrameLabelInput, tldraw.css, the overlays in
    `select.editing_shape`):** the frame shows only its indicator (the selection blue, 1.5px, no box, no handles);
    the name sits in an input on the panel colour (99% white) with a 1.5px blue ring inside, radius 4, as wide as
    the whole name (no ellipsis while editing); the text is 18% grey; the caret is 1px, as tall as Inter's line, and
    blinks 500 ms on and off, solid again on every change; selected text gets the Mac's highlight. Empty, the film's
    own name shows greyed with the caret before it (tldraw would show nothing; the panel shows the hint too).
    `frameNameEditing` in `tl-shapes.ts`.
  - **Where the name is:** every film's frame reports where it was drawn (`takeFrameDrawn`, with the canvas's
    transform), so the zoom finds it under each film's own camera, in both films and every size.
  - **The zoom** is the stage's, a loupe: the film is drawn bigger and cropped, so type and lines stay crisp. Even in
    log space, about the one point that stays put, 520 ms in, 420 ms out, cubic-bezier(0.3, 0, 0, 1); the look fades
    over 150 ms with it, never waiting. Reduced motion: lands at once.
  - **How close: A, her pick (7 Dec, night).** The films' tldraw at its own size, the 12px name 12px on the stage,
    the frame running off the view. B (the whole frame and its name filling the view, the name smaller) was built
    beside it as `?namezoom=frame` for her to compare, then taken out (`db2faa3` has it).
  - **Speed:** stickers were baked again at every zoom step (200 ms to 1.5 s a frame, measured). Recommended's own
    stickers now take the quick path the welcome already had while drafting (the nearest bake). Landed, only the logo
    bakes at the new size; the stickers stay on their nearest bake (`Env.stickersDraft`): baking them that big took
    2.7 s. Now 60 fps in and out (one slow frame on the first way out is the Style cards' thumbnails baking the new
    name, not the zoom).
  - **Calls for her:** that opening Use case doesn't zoom by itself, only clicking into the field (her two
    notes differ: "typing… zooms" and "when they click on Use case"); the stickers a little soft when landed close.
  - **Her answer** (Mon 7 Dec, late night, after N12): opening Use case means editing it, so save the click.
    Opening it, from its header or its mark on the track (again too, while it's open), now puts the focus in "What
    they're building", caret at the end: the stage zooms at once and typing renames. `openedAt` in Panel; Enter and
    Escape still hand the focus back to the header.
  - **Her call** (Mon 7 Dec, late night): no blinking caret on the film. It says "type here", and people would think
    the film itself is clickable and editable, which it isn't; the field is where you type. The renaming look stays
    (the box, its blue ring, the letters as typed, a selection highlighted).

**N7 · A click on the film plays and pauses it (S)**
- Her Notion: clicking the logo, the frame's name or a sticker on the film pauses it. Asked whether it also opens
  that thing's group.
- **Her answer** (Mon 7 Dec, late night): simpler than that. A click anywhere on the playing film pauses it, and
  nothing else: the panel is always there, so there's nothing to open. To edit, she goes to the panel (which jumps
  to the slots already) or to the slots. How the slots, the film and the panel work together gets worked out with
  the marks (N12).
- **Built** (Mon 7 Dec, late night). A left press anywhere on the film pauses it, on the press, so it stops on the
  frame pressed (the picture checked unchanged from the press on); a pause now reaches the stage's loop at once, so
  the button and Space also stop on the frame asked, not the next. A paused film stays paused: play is the button
  or Space, so a click there keeps doing what it did (with Use case zoomed in, it zooms back out, still paused). A
  right press does nothing; nor does a press while an export holds the film. `onPointerDown` on the film's box in
  `Preview.tsx`. Checks: job tmp `n7/` (`run.sh click.mjs out`).
- **Her note** (Mon 7 Dec, late night): clicking again should play it. **Built:** a click on the film now plays and
  pauses it, as the button does (play hides the handles, as the button's does). One exception, ours: while the
  frame's name is being typed (Use case zoomed in), the first click only leaves the field and zooms back out, as a
  click outside a name being edited does in tldraw; the next click plays.
- **Calls of ours, to look at:** that first click out of the zoom; no pointer change over the film.

**N8 · The error states (S–M)**
- Her checklist: a broken or unsupported file. Not drawn: build from the panel's existing error line and amber
  Alert, and show her. (The first run goes with Home, N10.)
- **Built (Mon 7 Dec, late night).** Not drawn, so built from the panel's own red line and amber note:
  - **A file that can't be the logo** leaves the logo already in, and the Logo group says why in the red line,
    naming the file (cut in the middle past 32 characters, so its type still shows), then what to do. Words
    (`logoProblemText` in `src/lib/logo.ts`): not an SVG or PNG, "“logo.jpg” can’t be used. Choose the logo as an
    SVG or a PNG."; can't be decoded, "“colab.svg” couldn’t be opened. It may be damaged; try another copy."; nothing
    visible in it, "“blank.png” is empty. Choose the file with the logo in it."; couldn't be stored, "… couldn’t be
    saved. Try again."; the video's own stored copy no longer opens, "This video’s logo couldn’t be opened. Choose it
    again." (the tile then says "No logo yet", the stage "Drop a logo here"). The old "Please choose…", "This image
    appears to be empty." etc. are gone.
  - **Wherever the file came from:** a file dropped on the stage while Logo was shut (or another group open) used to
    fail unseen. Now each new error opens Logo (the panel's open group is held in `Panel`), so the film goes to the
    logo's slot, as opening it does. The red line goes when Logo shuts, unless there's no logo at all.
  - **Two more amber notes**, in T8's look, one at a time, the most telling first: **a logo on a box** (a PNG whose
    outer edge is three-quarters solid and darker than white, `onBoxOf`): the films draw the box in black, the logo's
    light parts cut out, right for a badge, wrong for a logo on a background; "The video shows this logo’s box too, in
    black. For the logo alone, use a PNG with a see-through background, or an SVG." **A small PNG:** `logoStretch` in
    `render.ts` measures how many times the largest export (each ratio at its own Size, at the logo's slot) stretches
    the PNG's own pixels; over 1.5, "This logo is small, so it may look blurry in the video. A bigger PNG, or an SVG,
    will look sharp." It follows Size (measured when let go). Measured: Google 120 px wide 4.97×, 400 px 1.51× (just
    over), 1174 px 0.51×. Then T8's "We removed the background".
  - **Export says why it's dimmed** (left over from N5): under the ticks, "Add a logo first: drop one on the video."
    or "This browser can’t make videos. Use Chrome."; the sheet grows 24 for it, gliding (and shrinks back when a
    logo is dropped while it's open). The button is now `aria-disabled`, not `disabled`, so it keeps the focus it has
    when the sheet opens, and reads its reason. None ticked needs no words ("Export 0 videos").
  - **A size that fails to export** says "This size couldn’t be made. Export it again." (the encoder's message goes
    to the console).
  - Checks: job tmp `n8/` (`go.sh check.mjs out`; `files.mjs` makes the bad files in the page).
  - **Calls of ours, to look at:** the words; the 1.5 line for "small"; the box note also showing for a real badge
    (it says what happens, so it reads right either way); opening Logo by itself on an error; one note at a time,
    none while the red line shows; Export's reason in grey, not red. **Not done:** a failed save isn't shown anywhere
    (IndexedDB, rare); the top bar would be its place, not drawn.

**N9 · Stickers: the shelves, and Calm's extra sticker, in three tasks (N9a, N9b, N9c; N9b dropped)** · 347:1164
- **The handoff came** (Mon 7 Dec, late night): Figma section **"Stickers · final handoff (for inkwell)"**, the
  same notes as text in sakshi-assets `hello/tool-polish-options/final-handoff-stickers.md` (§ below are its
  sections). **Build from it only** (the rounds `314:1164` and `325:1164` hold options not picked; Recommended's
  Angle is parked, don't build it). Read each frame with `get_design_context` first. To feel it: "Stickers, live",
  https://claude.ai/artifact/RPT8VLX1VD9AGe653QGQZQ (its Angle on Recommended is the parked one).
- For all three: the pictures are peel's stickers (Figma page 1, Frame 5, Digital); the word stickers' words are
  placeholders (marketing writes the real ones); Kofi's scribble and "Welcome to tldraw" are locked, never listed.
- Answers question 7 below. Replaces T11's notes (one place she picks).

**N9a · One list of slots and shelves, Recommended's rows in the panel, Pop + Press (M–L)** · 347:1174, 347:1299, 353:1182
- §1: every sticker that can change is a **slot**: its place in the film, its moment, its **shelf**. The films, the
  dock (N9c) and the panel read one list, so a pick in one shows in the other at once. Recommended (2.0 s): yellow
  tile Select (the start) · Pen · Drawn star; blue tile Hand (the start) · Collaborators · SDK; grey tile six word
  stickers, Build on top · Sticky notes (the start), Ship it · Badge, Map it out · Cloud, Plan together · Cursor,
  Collaborate · Circled, Sketch it · Cloud. The films draw the pick in each slot.
- §2: Sticker style, then one 48 tall row per slot (thumbnail, name, chevron); open, its shelf sits in place as
  tiles, pictures on their tile's own colour (G2), word stickers as ready-made tiles (W2), the pick ringed in 2 px
  ink; one row open at a time. Opening a row pauses at 2.0 s and dims the other tiles (black at 60%, corners 8,
  200 ms). Reset on the group's header puts the three starts back.
- Today's Sticker text field goes (`STICKER_TEXT`, `STICKER_TEXT_MAX` in `src/lib/sticker-style.ts`, the field in
  `src/tool/Panel.tsx`).
- §5 Pop + Press, how a new sticker arrives (460 ms, scaled about its middle): 0–120 ms the old one to 0.8× and
  out, `cubic-bezier(.4,0,1,1)`; at 120 the new one lifted, 1.2×, 6 px up on a 960 film, shadow `0 10 9` black 28%;
  120–160 it fades in; 160–310 presses to 0.95×, flat, `cubic-bezier(.5,0,.9,.5)`; 310–460 settles to 1×,
  `cubic-bezier(.2,.8,.3,1)`. None picked: the old one shrinks to 0.8× and fades, 140 ms. Reduced motion: a 120 ms
  cross-fade.
- Done when: side by side with 347:1174 and 347:1299 at 1440 × 900; Pop + Press frame by frame against 353:1182.
- **Step 1 built** (Mon 7 Dec, night, `4b50676`): `src/lib/sticker-slots.ts` (slots, shelves, `pickOf`), Settings
  `stickerPicks`, Env `stickerPicks` / `stickerSwaps` / `stickerDim` / `reduceMotion`; Option D's tiles draw the pick
  (`slotSticker`: same area as the start, at most 164/204 of the tile), Pop + Press (`popPress`, `POP_MS`) and the dim
  (`dimOthers`, only paused, s = 0) are in the film, waiting on the stage to set them. The Sticker text field is gone.
  **Next:** the panel's rows (Figma read: "In the grid" label; rows 36 thumb on the tile colour, grey tile with a 1 px
  #ebebeb border, 26 sticker, 13 px name = the pick's name, 16 chevron, gap 12, 6 above and below; open: shelf tiles
  90 × 64, gap 8, corners 4, pictures 74 × 48 on the tile's colour, words 78 × 52 on #f2f2f2 with a "Pick one · 6 to
  pick from" row above (only W2 draws it), the pick a 2 px #0a0a0a border; 2 below a picture shelf). Open row state
  in Editor (`openSticker`), to Panel and Preview; opening a row = onEdit('stickers'); Esc and Reset close it. Preview:
  dim v over 200 ms while a row is open and paused on the slot; a pick → `stickerSwaps` for 460 ms; reduced motion.
- **Step 2 built** (Mon 7 Dec, night): the panel's rows and shelves (Panel.tsx `StickerSlots`, `ShelfSticker`). "In
  the grid", then a row per slot (Radix Accordion, one open), its pick's thumbnail baked by peel in the video's style,
  the pick's name (a screen reader hears the place first: "Yellow tile: Pen"), the chevron; open, the shelf (a Radix
  radio group, three across filling the 288, 64 tall), the pick a 2 px ink ring, hover ink at 20% (the dock's, §3),
  focus the tool's ring 2 out. Each sticker fits its box with the shadow's room the Figma's renders have (measured:
  57 × 56 units, the cut a little up and left). Checked at 1440 × 900, 2×: label 188, rows 212 / 350 / 406, the yellow
  shelf at 268, as 347:1299; the grey shelf as 347:1174. Editor holds the open row (`stickerRow`; shut with the group or
  another film). Opening a row or picking is an edit (2.0 s). Esc shuts the row, focus back on it; the group's Reset
  puts the style and this film's slots back (`picksReset`) and shuts it. **Next: step 3** (Preview: the dim, Pop +
  Press, reduced motion), then the frame-by-frame check against 353:1182.
- **Step 3 built** (Mon 7 Dec, night): the stage (Preview.tsx) takes `openSticker` from the Editor. The dim: paused
  on the stickers' slot with a row open, every other tile goes under black at 60% over 200 ms (CSS `ease`), out the
  same way; another row opened while dimmed, the light moves across in 200 ms (Env `stickerDim` gained `prev` / `p`,
  option-d.ts `dimOthers` lights each tile by its share). Pop + Press: the stage keeps the last picks, and a slot
  whose pick changes (a shelf, Reset) gets `stickerSwaps` for `POP_MS` from the one it replaced; reduced motion from
  the viewer's setting. Exports never set either. Checked frame by frame against 353:1182 (0, 60, 160, 310, 460 ms):
  the lifted shadow is cast, as in the Figma's picture, by the sticker's whole box (58 / 40.5 of its cut,
  `SHADOW_BOX`), not the cut alone, which looked flat beside it. The dim read off the stage every frame: in, across
  and out each about 200 ms, no jump. **N9a done.**
- **The lifted shadow, by eye** (Mon 7 Dec, late night, her numbers): the handoff's 0 10 9 at 28% was too harsh on the
  yellow tile. Set on the stage with the dev tuner (`?shadow`, ShadowTuner.tsx): **0 10 29, black 8%, cast by 1.23×
  the cut** (was the Figma's 58 / 40.5 box, 1.43×). `POP_SHADOW` in option-d.ts (`15a0e23`).

**N9b · Calm's extra sticker: its place, Size and Angle (M)** · 348:1168, 353:1206, 348:1279
- **Dropped** (Mon 7 Dec, night, her call): "I'll have to solve for a complexity which will add a variable in the
  motion design, no time." Lite keeps no slot of its own; its Stickers group is the Sticker style only. Nothing of it
  was committed (a first build was under way and was thrown away: the place, Size and Angle, a Pop + Press entrance).
  The `extra-sticker` slot in `src/lib/slots.ts` went too. The notes below stay as the record.
- Calm's one slot (6.75 s): None (the start) · SDK · Ink · Drawn and selected · Handles · Bound by an arrow (she
  chooses the shelf; these five are the start). The panel: Sticker style, then "Extra sticker", None first, then
  the five; Size and Angle under them. Reset on the header: None, 100%, 0°.
- §4 the place: always the frame's top left, where Recommended's scribble sits, centred at (630, 360) on a
  1920 × 1080 film with Google's logo, about 164 right and 104 down from the canvas frame's top-left corner. Tie it
  to that corner, so it follows the frame for every logo and ratio. 100% is as wide as the welcome's upright cut,
  0.52 × Google's wordmark (`STICK_W` in `src/lab/directions/peel.ts`, `logoSize` in `src/lab/making.ts`), 277 px on
  1920 × 1080. Size and Angle scale and turn it about its middle.
- §5 the fields, N2's Size field's look and part: Size 50–150% in 10% steps, filled from the left; Angle −12° to
  12° in 2° steps, filled from the middle, plus turns it anticlockwise as in Figma ("8°", "−6°"; the welcome's own
  tilt is −7° on it). Ticks 2 × 4 #c4c4c4, the start's #8f8f8f. Drag and arrows land on stops; hover #dddddd, held
  #d6d6d6 following in 90 ms (220 ms otherwise, `cubic-bezier(.2,.8,.2,1)`); focus a 2 px #a3a3a3 ring, 2 out;
  Reset (36 square) once off its start, its slot kept while hidden. None picked: both fields at 40%, out of the tab
  order, no Reset, their values kept for when a sticker comes back.
- Not designed: how the extra sticker enters while Calm plays (T11 left it open). Build a first take, show her.
- Done when: every state in 353:1206 side by side; the sticker in its place at every ratio, with every sample logo.

**N9c · Stickers on the film: badges, the docked shelf (M)** · 347:1363, 353:1169 (the + spot went with N9b)
- §5 badges (A1): paused, each sticker that can change wears a 20 px white badge with the swap mark (shadow `0 1 4`,
  black 30%), its centre on the cut's top right, 3 in and 4 down, turning with a turned sticker; in over 200 ms from
  0.6× (`cubic-bezier(.2,.8,.2,1)`). Gone while the film plays, while any shelf is open, while a sticker arrives.
  Each sticker answers over its cut plus 6 px all round, with the pointing hand.
- §3 Recommended (F3e): click one, its shelf docks, its row opens in the panel, every other tile dims (as N9a). The
  dock (sizes on a 960 film): centred, 8 above the film's bottom edge; white, corners 11, padding 4, gap 4, shadow
  `0 1 3` at 12% and `0 2 8` at 16%; items 40 tall (pictures 40 wide, word stickers 64), corners 9, on their tile's
  colour; hover a 2 px ring, ink at 20%; the pick a 2 px ink ring; it rises in over 160 ms from 8 px below. A pick
  swaps with Pop + Press, and the shelf stays open (C2).
- ~~§4 Calm (K1 + K2)~~ **dropped with N9b**: with no extra sticker, a **+ spot** at its place: a 26 px circle, 1.5 px dashed #3182ed border,
  white at 92%, a 12 px + in #3182ed; hover the border solid, white; open #d9e8fb. Click it: the shelf docks as
  Recommended's (items on #f4f4f5, None 52 wide, the stickers 64), its row opens in the panel, nothing dims. The
  badge once it has a sticker.
- It closes on a click on the film, Esc, another sticker (its shelf takes the place) or Play. With a shelf open, a
  click on the film only closes it, as a click out of the frame's name does (N7); the next click plays.
- Reduced motion: the dock and badges just appear.
- Done when: side by side with 347:1363 and 353:1169 at 1440 × 900.
- **Built** (Mon 7 Dec, late night): `src/tool/StickerSpots.tsx` (`StickerSpots`, `StickerDock`). The film notes where it
  drew each slot's sticker (option-d.ts `noteSlots` / `takeSlotsDrawn`, one line in `draw()` after the dim, away from the
  lines the films branch edits); the stage places a spot over each (the cut plus 6, the pointing hand) and its badge
  every frame, out of React, from the stickers' moment until the zoom, paused (not mid-scrub, not zoomed onto a name).
  A click: Stickers opens with that row, the film holds at 2.0 s, the shelf docks (Editor `stickerDocked`: only when
  opened from the film, as on her live page; a row opened in the panel dims but doesn't dock). The dock: Radix radio
  group, 40 tall items (pictures 40, the sticker 26.4 as 347:1384; words 64, fitted 56 × 32 as her live page), the pick
  2 px ink, hover 2 px ink at 20%; a pick is `stickerPicks` (Pop + Press, the shelf stays). Shuts: a click on the film
  (only that), Esc (focus back on the sticker), the same sticker again, another sticker (its shelf takes the place),
  Play (the row with it). Badges and dock in `tool.css` (`sticker-badge-in` 200 ms from 0.6×, `sticker-dock-in` 160 ms
  from 8 px below), none with reduced motion. The swap mark is the Figma's path (`Swap` in icons.tsx). Checked at
  1440 × 900 at 16:9, 1:1, 9:16, 4:3: the badge's centre 3 in and 4 down from the cut's corner (measured), the dock
  8 above the film's bottom. At 9:16 the word shelf (412 wide) is wider than the film and hangs past its sides.

**N21 · Export: one dialog, the video playing, a Download per size (M–L)** · 382:1164
- **The handoff came** (Mon 7 Dec, night; she asked to add it to the list): Figma section **"Export dialog · final
  handoff (for inkwell)"**, the same notes as text in sakshi-assets `hello/tool-polish-options/final-handoff-export-dialog.md`
  (sakshi-assets `757e60c`). **Build from it only:** `359:1164` (four ways) and `374:1164` (round 2) hold the options
  not picked. Her picks: P3 (the player pill) and R2 (an icon Download per row). Read each frame with
  `get_design_context` first: the flow `382:1176`, `382:1418`, `382:1648` (dialogs `382:1357`, `382:1599`,
  `382:1829`); the parts `383:1165` (player), `383:1228` (Download, seven states), `383:1329` (the panel's Export).
- What: the panel's Export opens one dialog at once (no sheet of ticks): 560 × 521, the video playing live in a
  528 × 297 preview with the P3 pill (pause, "2.0 / 9.0 s", a 160 slider, "30 fps"), then all four sizes as rows (a
  radio group, "Size on screen"), each with its own 28 square Download. Nothing is made until a Download is pressed,
  one size at a time (a second waits); made, it downloads and its row keeps a tick and the file size ("Download
  again" saves the same file). Error: "Couldn't make it", Try again.
- Goes: `ExportSheet.tsx`'s ticks, chevron and "Export 3 videos" (`EXPORT_SIZES` stays); `ExportProgress.tsx`'s
  titles, Cancel/Done and footnote; check what reads `Settings.formats` before taking it out.
- Not designed (first takes, show her): where the Export button's two dimmed reasons go (no logo; a browser that
  can't make videos); the dialog opening and closing, the ring arriving, the tick taking its place (reduced motion:
  they just appear).
- Done when: side by side with the three flow frames and every state in Row 2 at 1440 × 900.
- **Built in the `export` session** (Mon 7 to Tue 8 Dec): `aa0a3d3` (the dialog), then her asks: docked by the panel
  tried and dropped (`2ba01d9`, `3517708`: back in the middle, the whole page blurred, 12 px under ink at 32%), a click
  outside closes it (`0b8dee7`), one size system with a lab (`16303f6`), her pick 1.45x at 4:3, the lab gone
  (`abbba8e`: dialog 798 × 799, preview 766 × 575). `ExportSheet.tsx` and `ExportProgress.tsx` went; `Settings.formats`
  stays (C1). Still hers to look at: the dimmed Export's reason as its tooltip; the dialog in and out (200 / 150 ms,
  from 96%, to 98%); the ring and tick popping in (160 ms). Not tested: the live video pausing on a stutter while a size
  is made (headless never stuttered).

**N10 · Home and New video, and the first run (M–L)** · 202:1164 to 238:1164
- Her call (Mon 7 Dec, night): inkwell builds them, at the end, once the editor is done.
- Home: the dashboard, where they open their old videos and start a new one. New video: the sheet that pops up by
  itself, a name, then the logo, by upload, **paste** or a sample. Nothing takes a pasted logo today; Home and the
  dialog are still the original repo's (`Dashboard.tsx`, `NewProjectDialog.tsx`).
- The first run (her checklist): what marketing sees before uploading anything.
- Hover play on Home, Rename and Delete are on her cut-first list: in only if there's time.
- **Built in the `export` session** (Tue 8 Dec), from section 202:1164's H1 to H4 and N1 to N4 (238:1164 is the
  Videos page's switcher, not Home's), with the calls in its notes (208:1343) as drawn. Checked at 1440 × 900: first
  run, the empty sheet (560 × 584 at 440, 158), a sample picked, their own logo (Colab at 171 × 40), an unsupported
  file, Home with four videos, a card playing, the menu.
  - Home (`src/pages/Dashboard.tsx`, in the tool's theme now): "Your videos" and the count, search once there are
    videos, cards four across at 1440 (336 × 189), New video first, the last edited next. A card is the logo in black
    on the grey, sized by area as the editor's Logo tile (Google at the Figma's 118 × 40), its name, "Edited …" and the
    ⋯. Duplicate went (her Notion: no Duplicate). The top bar's name is hers since 8 Dec: "project hello", in the
    middle. A search with no match says so under the search box (her comment on 415:1574).
  - First run (Tue 8 Dec, her pick of option 1 in Figma 410:1164; every situation in 415:1164): while there are no
    videos, Home is the film page (`src/pages/FirstRun.tsx`). Recommended plays at 960 × 540 with a sample logo, the
    next of New video's twelve each loop (Luma first); under it "A partner video, made from their logo", her line,
    and New video. The film pauses behind the sheet and plays on when it closes (her call); it goes at the first
    video, no smaller film kept on (her call). Reduced motion: one still, Luma.
  - New video (`src/pages/NewVideoDialog.tsx`; `NewProjectDialog.tsx` and `Modal.tsx` went): a sheet with her sheet
    rules (the export dialog's blur, motion, and a click outside closes it). The name first (the focus starts there),
    then the logo: dropped (anywhere on the sheet), chosen, **pasted** (an image, or an SVG's own text; plain words
    still paste into the name), or one of the twelve samples the Figma shows, in its order. Their file is read at once:
    shown in the drop zone in black with Replace, or the zone turns amber and says why ("“x.pdf” isn’t an SVG or PNG",
    "couldn’t be read", "has nothing in it"), with Choose another file. Create video stores the video and its logo in
    one go (`db.ts` createProject) and opens it; the editor reads the logo as it always has.
  - Hover play: the pointer on a card, or the keyboard's focus, plays its video in the thumbnail, the whole frame,
    from where the Style card rests (Recommended 3.8 s, Lite 5.8 s); it fades in and back out over the logo (200 ms).
    Not with reduced motion.
  - Rename and Delete, from the ⋯ (204:1440). Not drawn, first takes to show her: Rename turns the name into the
    tool's field (Return or a click away keeps it, Esc doesn't); Delete asks in a small sheet ("Delete “Canary”?",
    one line, one ink Delete; × closes it).
  - Calls of ours, to look at: a picked sample doesn't fill in the name; the drop zone darkens a step while a file is
    dragged over the sheet, with no new words; paste isn't mentioned on the sheet (the Figma's words); a rename counts
    as an edit (the card moves to the front). `tool.css` now scans `src/pages` for classes (one line).
  - Left for C1: the old Home's classes in `styles.css` (`.dashboard`, `.modal`, `.card`…) and `db.ts`
    duplicateProject have no users now.

**N11 · Checks, now C1 to C5 (one per session)** · her call, Mon 7 Dec, late night: the list stops at the
checks, and each is run with the skills
- **C1 · Code:** `/code-review` on everything since N1, then `/simplify`; typecheck, `npm run build`, `/lab` and
  `/stickers` unchanged.
  - **Done, Tue 8 Dec.** The review (high) found eight: N23 itself (left for N23), and seven fixed in c0d22bc: Undo
    of a replaced logo now always puts its file back in storage (the moment carries it); a sample that can't be
    downloaded says so (new wording, N8's pattern: "“replit.svg” couldn’t be loaded. Check the connection and try
    again."); the latest logo asked for wins when two load at once; key nudges within a second are one step; ⌘Z works
    straight after a Size change; a new video's first logo isn't a step. /simplify's cleanups in 89fab4a (one
    ease-out and reduced-motion list in glide.ts, the size rules once in sizes.ts, the Style cards' stills not drawn
    again every render, less work per glide frame). Checked: 18 headless tests, and stills against the pre-C1 commit
    served side by side (identical but for the Recommended card's 14 px note no longer changing when Cursors opens).
  - **For C3:** the stage's frame loop restarts on every frame of a glide (its deps are cssW, cssH), so a playing
    film runs slow through a size switch. Fixing it changes timing, so it's C3's.
  - **When `export` merges:** one import clash in Panel.tsx: keep main's `EASE_OUT` in the glide import and
    export's `ExportButton` from './ExportDialog'.
- **C2 · UI:** every state side by side with its Figma frame at 1440 × 900; `better-interface` (one ranked report);
  `break-ui` with worst-case data (long names, empty fields, every sticker on every shelf, very wide and very tall
  logos).
  - **Part one done, Tue 8 Dec:** every state the Figma draws, beside the live tool at 1440 × 900 (headless, Figma
    left): the panel (280:1374, 280:1174, 280:1508, 280:1258, 347:1174, 347:1299, 188:1143, 188:1559), the export
    dialog (382:1176, 382:1418, 382:1648), the stickers on the film (347:1363, 353:1169), Home and New video
    (415:1164's 418:1168 to 418:1200), the editor whole. Nothing differs but her own later calls (Lite, Use case,
    Style's blue selection, "Recommended · 16:9", Replace's sample menu, a taken colour faded, one Export button,
    the 1.45× dialog, Home's top bar on the left, the light still behind the sheet) and the known font stand-in.
    Stills in sakshi-assets `hello/tool-c2/`. Left: `better-interface` and `break-ui`.
  - **Part two done, Tue 8 Dec:** `better-interface`, one ranked report: `docs/checks/c2-interface-review.md`. 11
    findings, 5 HIGH: focus rings vanish in Windows high contrast (`outline-none` + box-shadow rings); the ring
    colour #a3a3a3 under 3:1 on every surface; the New video sheet can't fit a short window (200 % zoom: title and
    Create video out of reach); "or paste one" at 4.24:1; Cursors under the panel's scroll edge with no cue at
    200 %. Invisible fixes (1, 3, 4, 7, 8, 10, 11) wait for her yes; visible ones (2, 5, 6, 9) are hers to call.
    Left: those fixes, then `break-ui`.
- **C3 · Motion:** every motion against its handoff's numbers (durations, curves; 60 fps while held);
  `improve-animations` and `fixing-motion-performance`; reduced motion everywhere.
  - **Checked, Tue 8 Dec:** `docs/checks/c3-motion.md`. Every timing matches the plan. The film ran at about 62 % speed
    through a size switch or zoom (the frame loop restarted each glide frame): fixed in fe8df12, 1.000 after. On the
    production build everything holds 60 fps (Size held: 0 long frames) but a switch's and a zoom's first frames
    (2 × ~50 ms, the films baking stickers at the new size). Six findings wait for her.
- **C4 · Accessibility:** `better-accessibility`: keyboard and focus, screen-reader names, reduced motion, zoom.
- **C5 · Real files, her "Before sending" checklist (Notion):** real MP4s at every ratio (every size N14 adds, too),
  the loop seamless, playing on X and LinkedIn; the export (WebCodecs) in Safari and Firefox; every sample logo, with
  the Roam PNG, a colour logo on white, very wide and very tall marks, long names; the first run and the error states.
  - **Checked, Tue 8 Dec:** `docs/checks/c5-real-files.md`. 364 MP4s (27 logos, both films, 7 sizes): all H.264
    High, 30 fps, index first, decode in Apple's player; the loop's join is an ordinary step in every one. The real
    export works on the production build from a fresh browser; the first run and the file errors read right. Ten
    findings wait for her (a small logo on a big white PNG drawn as a black block; a 12:1 wordmark under the sticker
    at 9:16; file names losing non-Latin letters; 21:9 wider than X's usual limit). Safari, Firefox and a real post
    on X and LinkedIn are hers.
- Off the list (her call): the motion no Figma draws (the accordion opening, the export sheet), which this task had
  as two or three options each. What's built stays as it is.

**N12 · Timeline marks on the player: her four options (M)** · 307:1600
- One mark on the player's track per panel group (Logo, Use case, Stickers, Cursors) at that group's slot
  (`src/lib/slots.ts`): a little bigger under the pointer, a clear open state while its group is open. The extra
  sticker has no mark in the drawings.
- **Four options, not narrowed yet:** build all four, switchable on the live tool (as N6's A and B were), for her to
  pick by feel; then take the others out.
  - **O · Peak, then it stands:** a 6 px dot; under the pointer it pulls up into a peak 8 × 20 (pointed top, square
    base); open, a 6 × 40 bar, the track's full height.
  - **P · Dot in a window:** a 6 px dot; under the pointer 8 px, with its window (0.3 s of film, 17 px, the track's
    height) fading in behind at 16%; open, the window at 24%, a 1 px line at the moment, the 8 px dot at its foot.
  - **Q · Dot with a name tag:** a 6 px dot; under the pointer 8 px, and tldraw's name tag rises from it on a 2 px
    stem, "Edit logo"; open, a 6 × 40 bar, the tag above it saying "Logo".
  - **R · Name tag, open in a window:** 2 × 10 ticks hanging from the track's top; under the pointer the tick runs
    2 × 40 with the name tag on it, "Edit logo"; open, a 17 px window at 24% round the line, the tag saying "Logo".
- **What all four share** (the section's "Calls to check"): x = slot ÷ film length × 514 from the track's left edge;
  tldraw's selection blue #3182ed, windows at 16% (pointer) and 24% (open); dots' centres 34 down the 40 track, under
  the time, and peaks, bars and stems grow up from the base line (37); words say what a click does ("Edit logo",
  "Edit use case", "Edit stickers", "Edit cursors"), in O and P the tool's own tooltip (as "Pause · Space"), in Q
  and R tldraw's collaborator name tag (#3182ed, radius 6, white Inter 12, padding 3 / 6), which says just the
  group's name while it's open; a click does what opening the group does (jump, pause, open it), and the open state
  lasts while the group is open; each mark answers over a 16 px column, the track's height; nothing needs hover,
  and they aren't Tab stops (the groups reach the same moments); motion 150 ms ease-out from the base, back in
  120 ms, reduced motion swaps with no grow.
- **The slots move:** her drawing spreads Recommended's three marks that now sit on one moment (7.75 s) through
  the stay: Logo 7.5, Use case 7.9, Cursors 8.3; Stickers stays 2.0. This also moves where opening those groups
  pauses, so check at each new moment that what the group changes is in view and at rest (Use case's name zoom from
  N6 at 7.9; all three cursors at 8.3, before the close at about 8.6).
- **Her answers** (Mon 7 Dec, late night, asked before the build):
  - **Lite's clash** (Stickers and Cursors both at 6.75 s): spread them, Stickers **6.5 s**, Cursors **7.0 s**, 32 px
    apart on the track. Lite's stills (6.25 to 7.2 s): the welcome has landed by 6.25, everything is at rest until the
    close starts at about 7.2, so both moments are at rest (the extra sticker, N9b, was dropped).
  - **A press on a mark:** a click opens its group; a press that moves more than about 3 px becomes the usual scrub,
    so the whole track still scrubs.
- `src/tool/Player.tsx` (the pill: 530, the track 514, already the Figma's).
- **Built** (Mon 7 Dec, late night), all four, for her to pick by feel: the dev switch in the stage's bottom-left
  corner ("Marks O P Q R") flips between them, and `?marks=o` (or p, q, r) picks one; the pick is kept in this
  browser. O until she picks; then the others and the switch come out.
  - `src/tool/Marks.tsx` draws them. O's dot, peak and bar (and P's and Q's dots) are one path of six curves in the
    same order, so each morphs point by point into the next from wherever it is (her peak is her own vector,
    `307:1631`). Windows, P's line, R's ticks and Q's and R's tags are plain boxes, growing from their base. In 150 ms
    and out in 120 ms on the tool's ease-out; with reduced motion the shapes swap and only fades stay.
  - `slots.ts`: Recommended's Logo 7.5, Use case 7.9, Cursors 8.3 (Stickers 2.0); Lite's Stickers 6.5, Cursors 7.0.
    Checked at each moment and 0.2 s either side: at rest (under 0.4% of the picture changes; Lite's close starts
    only after 7.0). Use case's name zoom lands at 7.9.
  - The open group is held by the editor now (it was the panel's, N8), so a mark opens it as the panel does.
  - Checked headless at 1440 × 900 against the Figma's frames: every mark within half a pixel of her x (rounded to
    the half pixel so the 1 px line and 2 px ticks stay crisp); a click on a mark opens its group, jumps and pauses;
    a 2 px wobble is still a click; a 60 px drag scrubs and opens nothing; the look holds through the press (no
    flicker back to rest).
  - **Calls for her:** the tag (Q, R) and the tooltip (O, P) sit 8 above the pill, as drawn, so they cover the
    film's bottom edge by 6 px (the Pause tooltip does too); in Q and R a hovered mark's tag covers the open one's
    when they're neighbours (Recommended's three are 23 px apart), the hovered on top; the tag's words swap at once
    ("Edit logo" to "Logo"); in O and P the tooltip waits as the tool's tooltips do (about 0.4 s), while Q's and R's
    tags rise at once; a mark isn't scrolled into view in the panel if the panel is scrolled (it fits at 900 tall).
  - For the motion check (C3): Q's and R's tags rise in CSS and start about two frames after the dot's morph (the
    compositor's start); the stem and the bar overlap meanwhile, so nothing shows, but drive them from one loop if it
    ever does.

- **Her pick** (Mon 7 Dec, late night, by feel on the live tool): the whole of P, with R's flag slapped on in place
  of P's tooltip (Hello `0f933a5` + `8582762`). At rest P's 6 dot; under the pointer P's 8 dot and window at 16%,
  and the flag goes up from the dot: a 2 px pole through the track to the name tag 16 above it, "Edit logo"; open,
  P's window at 24%, 1 px line, 8 dot. The pole and the open line are one box growing from the track's foot, the
  tag tied to its top, so a click lowers the flag into the line. O, Q, R, the dev switch, `?marks=` and the Tip round
  the marks came out (all still in `fcc3499`). My first try (`0f933a5`) also dropped P's window under the pointer,
  reading "instead of the hover state" as all of it; she meant only the tooltip, so the window came back.

**N19 · Style cards: the Videos rail's selection (S)** · her ask, Mon 7 Dec, late night
- Why: the Videos page's card look (027640b, on main since 395a3b7) is the tool's selected state too, and the rail and
  the tool should share the code, not copies of the values.
- **Built** (Hello `72c7419`): `src/components/ui/card-pick.tsx`. `CardGroup` (a card ToggleGroup with the blue sheet
  behind the picked card: #3182ed at 35%, 6 past every side, corners the card's + 6, sliding 450 ms on
  cubic-bezier(0.77, 0, 0.175, 1), jumping with reduced motion; `enterFrom` is the rail's tab-side entry, the tool
  passes none) and `CardFace` (the face rises 4 with tldraw's shadow-2, 200 ms on cubic-bezier(0.23, 1, 0.32, 1),
  hover devices only; reduced motion keeps the shadow, not the rise). The Style cards' name bar stays grey when
  picked (the ink bar is gone); Rail.tsx's useSheet/SHEET_* and videos.css's lift are gone.
- **Call for her:** the Style cards are 8 apart, so the sheet comes within 2 px of the other card.

**N20 · Cursors: clicking a name zooms onto their tag (S)** · her ask, Mon 7 Dec, late night
- Her words, summarised: do what Use case does for Cursors, but only when she clicks on someone's name: zoom in just a
  little, their name at the centre of the screen.
- **Built** (Hello `4a5e4d4`): kit.ts `cursor()` keeps each named tag's centre by colour (`takeCursorsDrawn`); each
  cursor name field carries `data-film-text="cursor"` and `data-film-cursor` (their colour); Preview's name zoom takes
  it as a second target: 1.5× (`CURSOR_ZOOM`), the tag's middle at the view's, the view kept inside the picture; a
  new name while in glides across (`mixView`, 520 ms). Enter, or Escape once the colours are shut, is done (header,
  zoom out), as with Use case. No renaming look: the tag already shows the name as typed.
- **Her fix** (Hello `e41be45`): clicking a colour zoomed back out. The name and its palette are one thing: the zoom
  now follows the person's whole row (focus anywhere in it, or their palette open: `data-film-cursor`,
  `data-film-row`, `data-open` on the row), and goes out when the palette shuts (a press or focus anywhere else). A
  colour just picked holds the view the frame before the film redraws them; the stage's first click leaves whenever
  the zoom is in.
- **Her call:** Recommended's Jonas is drawn near the film's bottom-right corner, so he lands at about 70% across and
  82% down, not the middle (the view can't leave the picture); she said that's fine, all good as it is.

**Next, in her order (Mon 7 Dec, late night):** N18, the size grid on opening Logo (ask her what the grid needs
first); then N9a on.

**N18 · Logo: the size grid when Logo opens (S–M)** · her ask, Mon 7 Dec, late night
- Why: every group's slot answers on the film (N17's note); opening Logo is a good moment to show the safe-area grid,
  so it's clear the logo's size can be changed. Now (T8) it shows only while the Size slider is held.
- She said the grid itself "needs a little bit of work" first: ask her what, before building (one question at a time).
- The grid today: `render.ts` `drawLogoGuides` / `safeGrid` (dashed edge, thirds, ink at low opacity, her round-6
  drawing, Figma `146:1554`); the stage fades it over `GRID_FADE` while Size is held on the logo's slot (Preview).
- **What the grid needs (her answer, Mon 7 Dec, night):** the grid lines show as soon as Logo opens, plus a SAFE AREA
  per ratio (1:1, 16:9, 4:3, and 9:16): inside it stays white, outside it a very light red tint. Claude recommends
  each ratio's safe area from all the logos; she changes it if she doesn't like it. First, though (her order): all the
  sample logos in the tool, so the safe area can be judged with every one of them.
- **Step 1, the samples in the Logo group (built, Mon 7 Dec, night).** Three ways on a dev switch (stage bottom-left,
  `?samples=a|b|c`, localStorage 'hello:samples'; `src/tool/Samples.tsx`), each the Videos page's ink tiles
  (`videos/logos.ts` inkTile, imported, not changed), all 18:
  - A · Strip (her idea): one row under the file, scrolling sideways (a mouse wheel too), 104 × 56 tiles on her New
    video's grey track (206:1254), the picked one white and in the middle on opening.
  - B · Grid: her New video track at the panel's width, three across, all 18 at once (pushes Size down a lot).
  - C · Menu (Claude's recommendation): nothing new in the panel; the file's button (Replace, now with a chevron)
    opens a menu under it: "Upload an SVG or PNG", then "Or try a sample" and the Videos page's logo menu (238:1376).
    Why: in the editor the logo is the customer's; samples are for trying, so they sit where a logo is chosen (New
    video, her 205:1234, and Replace), not beside it every time Logo opens.
  - Picking one is the same as dropping its file in (`loadSampleLogo` → `onLogoFile`); it shows picked at once.
  - **Her pick: C, the menu**, "a bit cleaner, fewer logos in one view", two versions to try. A and B are gone. The
    menu is now as wide as the file's button (its edges on it), Upload, a hairline, "Samples", then the samples
    scrolling inside it, the picked one in view on opening. On a dev switch (`?menu=1|2`, localStorage
    'hello:sample-menu'; `SampleMenu` in Samples.tsx):
    - 1 · Two across: 64 tall tiles, three rows and half of a fourth in view (six whole), picked #e6e6e6.
    - 2 · List: one logo a row (44), left-aligned on Upload's text, the picked one ticked; six and a half in view.
  - **Her pick: 1, two across** (Mon 7 Dec, night). The list and the dev switch are gone. Step 1 is done.
- **Step 2, the safe area per ratio (built, Mon 7 Dec, night).** Measured all 18 samples in both films at the four
  ratios, at 100% and 130% (both films place the logo alike). The safe area is now the LOGO's box, not the frame's
  room (T8): centred across the screen and on the logo's slot (where a Google-shaped logo sits at 100%), as wide and
  tall as its ratio's shares, `SAFE_AREA` in `lib/logo-size.ts` (one place for her to change):
  - 16:9: 66% × 28%. 4:3: 66% × 21%. 1:1: 55% × 16%. 9:16: 74% × 16%.
  - Wide: on 16:9 and 4:3 the longest logo at 100% fits (BlackRock, 65%) and the next (Snaptrude) still reaches 130%;
    9:16's long logos all meet the screen's sides at 100% already; on 1:1, past 55% the frame runs under tldraw's
    style panel (the stop T7 already had), so BlackRock, at 100%, is the one sample past its line there.
  - Tall: every sample reaches 130%, tails too (Tooning, Google and Runway sit lower, centred as the eye sees them).
  - A bigger Size stops at its edge (`making.ts` layout, with the old limits). The one change on the films: BlackRock
    on 16:9 now stops at 102% (it grew to 115%, its frame almost at the screen's edges). Nothing else moves.
  - On the stage it shows as soon as Logo opens on its slot, with the handles (no longer only while Size is held),
    fading in and out over 150 ms: outside it, the whole screen takes tldraw's red (#e03131) at 6%; inside it's left
    as the film has it; its edge dashed and thirds inside, as before (`render.ts` `safeGrid`).
  - Shapes without one (4:5, 1.91:1 exports) keep the frame's room as their only limit.
  - Stills: sakshi-assets `hello/tool-n18-safe/`.
  - **Open, one question for her:** BlackRock on 1:1 at 100% sits past its line (its frame already ran under the
    style panel). Let the films shrink a logo to fit its safe area at 100%, or leave it?

**N17 · Cursors on the film: bigger, with a dotted ring (S)** · her ask, Mon 7 Dec, late night
- Why (her words, summarised): every slot already has something on the film that answers its group: the logo is
  selected, Use case zooms, the stickers will have their badge (N9c). Cursors had nothing.
- What she asked for: when Cursors is opened, the cursors scale up a little, with a dotted line round each, not a
  circle: the outline of the cursor and its name tag together, as if the whole thing were a PNG with a stroke and a
  gap between the stroke and the PNG. Dotted, and moving, very subtly.
- **Built** (Mon 7 Dec, late night): while Cursors is open and the film is paused on its slot (Recommended 8.3 s,
  Lite 7.0 s), every named cursor grows 25% about its tip, and a ring of dots opens out from its edge to 4.5 px away
  (tldraw px), round the arrow and the tag as one shape, the dots creeping round at 2.4 px a second. In 380 ms on a
  long settle, out in 260 ms; play, a scrub away or shutting Cursors takes it back; reduced motion swaps it. Preview
  only: an export never draws it.
  - `src/lab/cursor-ring.ts`: the ring is the line at the gap of a distance field (the white arrow's two parts and the
    tag, joined with a smooth minimum so the arrow's ring meets the tag's in a soft curve), traced on a 0.35 px grid
    and kept per tag width and gap; the dots spaced so a whole number goes round (no seam as they creep). A name
    being typed reshapes it live.
  - `kit.ts` `cursor` draws it (`CursorLift`, `LIFT` holds the sizes); `render.ts` sets it for one frame from
    `Scene.cursorLift`; the stage sets that only on its own frame. Lite's first person was drawn as Pull it in's
    "becoming" pointer, tag and all; wholly theirs, it's now drawn by `cursor`, the same pixels, so it gets the ring.
  - Checked headless at 1440 × 900 (2x): Recommended at 16:9, Lite at 16:9 and 9:16, a long name, the way in in real
    time (screencast) and the way out on play.
  - **Her pick** (Mon 7 Dec, late night): the ring in each person's own colour, over tldraw's selection blue and ink
    (switchable for a while as "Ring"; the switch is out). She'd seen only two rings in Lite: the build before the
    "becoming" fix above; all three ring now.
  - **Calls for her:** 25% bigger; the gap 4.5 px; the dots' size and spacing (2 and 5.5 px) and their speed; the
    ring runs over what's near (Max's ring crosses the scribble's selection on Recommended).

**N13 · Undo and Redo (M)** · not drawn
- Ask her whether it's needed. **Her answer** (Tue 8 Dec): "no nono undo redo is very important, idk how I missed it".
- **Built** (Tue 8 Dec, Hello `9727938`): `lib/history.ts` (useHistory: past/future of Moments = settings + logo +
  logoName; previewFormat and formats are the view, carried; runs of frameName/cursorNames/logoSizes within 1 s are
  one step; a Size drag (`sizing`) is one step on let-go; a Size undone on a ratio not shown switches the stage to
  it; a replaced logo's file goes back into storage), `tool/UndoRedo.tsx` + `undo-redo.css` (two 32 buttons, Lucide
  undo-2/redo-2, tooltips "Undo ⌘Z" / "Redo ⇧⌘Z", "Nothing to undo" at 30%; ⌘Z, ⇧⌘Z, Ctrl+Z/Y; a text field keeps
  its own ⌘Z; nothing while a `[role=dialog][data-state=open]` is up). Editor: two imports after `filmOf`'s, the
  hook after `update`, the buttons in the header (off the export branch's hunks; the trial merge of `export` into
  main auto-merges Editor.tsx).
- **Her pick** (Tue 8 Dec, Hello `0bb1cbe`): **b**, beside the name. a and c went, with `?undo=` and
  `hello.undoPlace`. On the way she asked whether Reset makes Undo pointless; the answer kept it: Undo takes back a
  Reset you didn't mean, a replaced logo (no Reset) and a Size dragged off your own value (Reset goes to the start).
- **For the merge of `export` into main** (her yes): the trial merge's one conflict is `src/tool/icons.tsx`, where
  N14 (Plus, Remove) and N10 both added icons at the end: keep both.

**N24 · Zoom: "+" and "−" right of the player (M)** · her ask, Tue 8 Dec · not drawn
- **Her words:** "similar btns [to Undo] on the right side of the timeline for zoom in / out. just a + / -. all it
  does it scale up the video. max size would be till either edge touches the screen. minimum would be what we have
  as default right now". Then: "with a little margin on top/bottom"; the video glides between zoom steps "& also
  between ratio switch"; zoom isn't an Undo step (yes).
- **The sizes:** today's fit is the smallest. The largest for each size: the stage's full width, or the height that
  leaves the switch and the player 24 from the stage's top and bottom (the group's own gap), whichever comes first.
  Three stops, 0, ½ and 1 of the way (my call: the range is only about 1.15 to 1.4 times, so more stops would barely
  show). A fraction, so it holds across sizes: zoomed all the way on 16:9 is all the way on 9:16. The box stays as
  tall as the tallest size at every zoom, so the switch and the player still never move on a size switch.
- **The glide:** a zoom step and a size switch glide (`glideEase`, 360 ms, my call); a window resize lands at once;
  reduced motion lands at once. Mid-switch the film is drawn at each shape in between (the films lay out from the
  frame's shape, as in the lab) with the logo's Size between the two sizes' own, drafted until it lands.
- **The buttons:** 32 square, a 16 icon, 4 apart, as Undo's; in the "+"'s grey (`--field`, `--quiet`), the stage's
  own button; 8 right of the player, which stays centred, as the switch's track does with its "+". Tooltips "Zoom
  in" / "Zoom out"; at the ends greyed to 30% with "As big as it fits" / "As small as it goes", as the "+" says "All
  sizes added".
- **My calls:** kept for next time (`hello.zoom`), being the screen's, not the video's; no keys, since ⌘+ and ⌘−
  stay the browser's own zoom (people read with it); the player narrows on a narrow stage so the pair still fits.
- **Built** (Tue 8 Dec, Hello `08d862c`): `tool/Zoom.tsx` + `zoom.css`, `Minus` in icons.tsx (after Plus: the
  export merge's icons.tsx conflict is still "keep both"); Preview: ZOOM_STOPS, scaleOf, `useStageGlide` (the box's
  w, h and boxH glide; `glideRef` tells the frame loop a switch is under way), the Player wrapped in a relative div
  with the pair. **Two morphs for a size switch, for her to pick** (`?morph=fade|reflow`, kept in `hello.morph`):
  fade (default) draws both layouts at their landed sizes into `fadeLayers`, the one covering more under, the other
  over at its alpha, the old one's outside part fading to the film's ground (read off the under layer's left edge);
  reflow draws the film at each shape between with the logo's Size lerped (a shape between has no Size of its own),
  and its layout flips part way. Once she picks, the other goes (MORPH, storedMorph, `fadeLayers` or the reflow
  lines). Checked: see the commit; stills sakshi-assets `hello/tool-n24/`. Test scripts: job tmp n24/ (go.sh with
  saved.part prepended: zoom.mjs geometry, slow.mjs a tenth of the speed via an init script on performance.now and
  rAF, which needs Page.enable; perf3.mjs frame times; sizes.mjs three windows).
- **Her second note** (Tue 8 Dec, with a screenshot): the "+" and "−" moved out from under the pointer (right of the
  player, they went down the screen as the film grew), so a second click meant chasing them. "Undo, redo, and
  plus-minus together as a separate section on the wall itself, but right at the top-right corner"; plus and minus
  as zoom in and zoom out, a magnifier. And the glide on a size switch showed "ghost images".
- **Built** (Tue 8 Dec): `stage-tools.css` (was zoom.css; undo-redo.css gone): the four in the stage's top right, 24
  in, 32 squares, 4 apart in a pair and 8 between the pairs, all in the size switch's "+" grey, tooltips below. Undo
  and Redo left the top bar (Editor passes `<UndoRedo>` to Preview as `undoRedo`; ⌘Z unchanged). Zoom's icons are
  Lucide's zoom-out and zoom-in. Where the switch would reach the corner (a narrow stage, zoomed all the way in), the
  switch stops a gap under it (`toolsRow` in Preview). The player no longer narrows for the pair.
  - **The ghosts were the fade:** it dissolved the old layout into the new, so on the way everything showed twice (two
    frames, two logos, two stickers, two sets of cursor tags). Gone (MORPH, storedMorph, fadeLayers); a switch now
    always draws one film at each shape between. Its logo had dipped mid-way (the films size it from half the
    screen's width once it's wider than tall, so 4:5 to 21:9 lost a third as it passed square): now its on-screen
    width glides straight from one size's to the other's (`logoWidthAt` in render.ts, laid out quick: sharp, it cost
    about 100 ms a frame). Still dipping a little at that crossing, the same way: the sticker and the drawing (the
    films' rule; for her to call). Checked frame by frame at a tenth of the speed and for frame times (as smooth as
    before: one hitch on landing, the bake). Scripts: job tmp n25/.

**N14 · More sizes: a "+" beside the ratio switch (M–L)** · 228:1164, rows 2–3
- **Dropped from this list by mistake:** the list was made from the design polish's handoff only, and this round
  was never in a handoff. Her comments: on the editor (`188:2110`) "a disconnected plus button here would be good to
  add more aspect ratios"; on the first round (`219:1191`) "no custom size", and "You can remove any, you can add
  any, you can just not remove the last one. When everything is added the plus button gets disabled." Her verdict on
  round 3: "is good actually", taken as **S3b** (said to her then; she didn't object).
- The frames: S1 `232:1164` "+" pressed, its menu 4:5, 2:3, 21:9 (no Custom size); S2 `232:1233` 4:5 added and
  picked, the menu shows what's left; **S3b `232:1335`** a size hovered, every size 60 wide so only its × appears
  and nothing moves; S4 `232:1371` a default removed goes back into the menu in its usual place; S5 `232:1442` all
  seven in, "+" greyed, tooltip "All sizes added"; S6 `232:1481` one size left, no ×, tooltip "Keep at least one
  size". Notes `233:1164` and `233:1165`. Read them with `get_design_context` first.
- Written, not drawn: removing the size shown picks the one to its left (or the new first); an added size joins
  Export and a removed one leaves it; the switch keeps the order sizes were added.
- What it touches: the sizes are per video (Settings), the films must hold at 4:5, 2:3 and 21:9 (layouts, safe
  area, slots, the zoom of N6), each new ratio needs its Size range (`logo-size.ts` draws any other shape at 100%
  today), and the Export sheet's list grows (it's a fixed four). Check all three new shapes in both films first.
- **Built** (Tue 8 Dec, Hello `6e26093`): `lib/sizes.ts` (ALL_SIZES, START_SIZES, sizesOf, sizesLeft, shownSize,
  addSize, removeSize), `Settings.sizes`, FORMATS `tall` 2:3 1080 × 1620 and `cinema` 21:9 2520 × 1080, RATIOS
  seven (each its own Size; SAFE_AREA has only the four), `tool/SizeSwitch.tsx` + `size-switch.css` on the stage
  (Preview), Editor passes sizes/onAddSize/onRemoveSize. Both films checked at the three shapes first: they hold.
  Live geometry = S3b (track 408–712, "+" at 720, menu 4 under, 160 × 116).
- **Checked** (Tue 8 Dec, Hello `c104753`): side by side with S1–S6 at 1440 × 900, every state matches S3b (S1, S2,
  S4, S5 are drawn with the older content-wide sizes; S3b's 60 wins). Tooltips ~12% narrower than Figma's: the
  tool-wide font swap, not N14's. Frame by frame (CSS and timers slowed 20x), two bugs, both fixed: taking away the
  size shown when it was last left the knob up to 20 px past the track's end under the "+" (now the knob takes the
  shrink's 180 ms whenever the size going is at or left of the shown one); a size added by a click came in with a
  focus ring S2 doesn't draw (now a click leaves the focus alone; from the keys it still goes to the new size).
  Scripts: job tmp n14/ (go.sh states.mjs | motion.mjs | motion2.mjs | focus.mjs <out>; scripts/an.py reads the
  frame logs).
- **After `export` is merged into main, inkwell does it** (her call, Tue 8 Dec: the export session is done; no message to it). Its dialog replaces ExportSheet: list `sizesOf(settings.sizes)` instead of its fixed
  four, each size's word from ALL_SIZES `use`, and pass `settings.sizes` to `previewSize(previewFormat, sizes)`.
  Editor's logoStretch call can then pass the video's sizes too (render.ts already adds them).

**N23 · Export lists the video's sizes (S–M)** · her note, Tue 8 Dec, with a screenshot
- **Seen:** a video with 4:5, 2:3 and 21:9 in the size switch; the Export sheet still lists 16:9, 1:1, 9:16 and 4:3
  (main's ExportSheet's fixed `EXPORT_SIZES`), none ticked, and its button says "Export 0 videos".
- **The fix:** Export lists `sizesOf(settings.sizes)`, in the switch's order, each with its pixels and ALL_SIZES's
  `use` word, ticks from `formats`; its count and Download follow. Same work as N14's export note above.
- **Where:** main's `ExportSheet.tsx` is deleted by the `export` branch (its `ExportDialog.tsx` replaces it), so
  changing the sheet in main means a modify/delete conflict at the merge. Ask her first: merge `export` into main now
  (her yes), then fix it in ExportDialog; or fix main's sheet now and redo it in the dialog at the merge. Merging also
  brings the one known conflict (icons.tsx: keep both).
- **Built** (Tue 8 Dec, after `export` came into main, her yes to start at once): the export dialog
  (`ExportDialog.tsx`) lists `sizesOf(settings.sizes)`, in the switch's order, each with its pixels and ALL_SIZES's
  `use` word, and a Download for each. It opens on the size the stage shows (`shownSize` with the video's sizes);
  the arrows, Home and End move through the video's sizes. The dialog has no ticks, count or one Download any more
  (N21 gave each row its own), so `formats` isn't read here. The fixed `EXPORT_SIZES` is gone: the "may look blurry"
  note (Editor, New video) now measures the sizes Export makes, the video's own.
- **The dialog's height** follows the rows (a 40 row each) by N21's one system: never bigger than the window less 24,
  a smaller fit shrinks the whole dialog, keeping its shape. At 1440 × 900, up to five sizes keep her 798 wide and
  766 × 575 preview; six make it 731 × 548; seven 677 × 508 (the dialog 709 × 852).
- **Checked** in headless Chrome at 1440 × 900, 15 checks, no console errors: the four (unchanged, 798 × 799); all
  seven with 21:9 shown (rows, pixels, use words, a Download each, fits 24 clear, arrows wrap, End, 4:5 at its
  shape); 1:1, 4:5, 2:3, 21:9 in the order added, opening on 2:3, and a 21:9 file made and downloaded (3.0 MB);
  one size alone.

**N26 · Home with many videos: list view, and a grid / list switch (M)** · her ask, Tue 8 Dec · not drawn
- **Her words**, looking at Home with 150 videos (break-ui's set): "shall we make a quick list? Not list view but
  maybe list view with sort by date edited. It's already sorted by date edited though. A few good practice thought
  options and then a switch between grid and list."
- **To do:** a few good-practice options for a list of videos (rows sorted by date edited, as the grid already is),
  built live so she can switch between them (her pattern: a dev-only switch, `?param`, a key flips), then a grid /
  list switch on Home. Try it with `?data=many` (150) and `?data=worst` (long names, other scripts).
- **How it went:** she chose a quick mock-up over building in the app (Home's newest code was on `export`, not
  `main`). Four options on a private canvas, each a working Home at 1280 × 800 with the switch, search and the
  150 / worst data: A a table (Name, Created, Edited, sortable), B by date, C compact rows, D big rows.
- **Her pick (Tue 8 Dec): B, by date, "with slightly bigger cards".** Built by the `export` session, which holds
  Home (her call, the same night). What B is:
  - **The switch:** beside search, right of it, a grey track (#f2f2f2, 2 in, radius 4) holding two 32 squares, Grid
    then List (Lucide's layout-grid and list, 16, stroke 1.75); the one that's on is white with a 1 px soft shadow,
    ink icon; the other is see-through, #737373. Tooltips "Grid", "List"; `aria-pressed`. Grid is today's cards.
  - **Rows,** newest edit first (as the grid): `96px | name | edited | 28px` columns, gap 16, 70 high, 8 in at each
    side, radius 4; under the pointer the row turns #f2f2f2 and its ⋯ (28 square, #737373; the cards' menu) shows,
    right 8, centred. Thumb 96 × 54, radius 4, #f2f2f2, the logo inside at 62 % × 46 %, contained. Name 13 / 18
    semibold, one line, cut at the end with the whole name in a tooltip, `dir="auto"`. Edited on the right,
    12 / 16 #737373, as the cards say it ("3h ago", "Dec 3, 2026").
  - **Groups:** a heading before each: Today, Yesterday, Previous 7 days, then each month with its year
    ("November 2026"). Heading 12 / 16 semibold ink with its count after it in #737373 regular, 20 above and 8
    below, 8 in; it sticks to the top of the list as you scroll (white behind it).
  - **New video:** the first row, above Today: its thumb a dashed 1 px #c4c4c4 box with a + (16), "New video"
    13 semibold; under the pointer the row turns grey like the others.
  - **Search** filters the rows; groups with no match go; "No videos match “…”" as now.
  - **Check** with `?data=many` and `?data=worst`.
- **Built** (Tue 8 Dec, on `export`, `Dashboard.tsx` only): as above. Grid is the first view; the pick is kept for
  next time, as the stage's zoom is. Closed from the system where B didn't say: the switch's knob, shadow and hover
  are the size switch's, and nothing slides; New video stays the first row while searching, as its card does on the
  grid; a video with no logo says "No logo yet" in its thumbnail, as its card does; Rename puts the field where the
  name is and its counter where the date was; the ⋯ also shows on the keyboard's focus and while its menu is open
  (the row stays grey), and always on a screen with no pointer; a name in Arabic starts at the left like the others;
  a row reached by Tab stops under its heading. Checked in headless Chrome at 1440 × 900 and 720 × 450 with
  `?data=many` and `?data=worst`: groups, counts, the stuck heading, search, the menu, Rename, Tab order, the pick
  kept through a reload; no errors but the old favicon 404.

**N25 · Full screen (S)** · her ask, Tue 8 Dec · not drawn
- **Her words:** "there should be a way to preview the video full screen. For whatever reason. I was asked not to
  add a lot of bells and whistles but this is a video editor."
- **Closed from her system** (not drawn; her rule, 7 Dec: a gap I close myself): one more 32 square in the stage's top right
  corner, 8 after Zoom in (Lucide's maximize, as Zoom's magnifiers are Lucide's), tooltip "Full screen · F". The
  corner's width counts it, so the size switch still stops under the corner where it would reach it.
- **What full screen is:** the film's own box goes full screen (`FullScreen.tsx`, the Fullscreen API), so it's the
  same canvas and clock, drawn as big as the screen holds the size shown (16:9 on a 1440 × 900 screen: 1440 × 810),
  on black. Never sharper than the export, as on the stage. Nothing to edit on it: no switch, no player, no sticker
  badges or shelf, no handles. It plays as it opens (my call: you go there to watch it); a click or Space pauses.
- **Out:** Esc (the browser's), F, or the exit button (Lucide's minimize) in the screen's top right, 24 in. The button
  and the pointer show while the pointer moves and go after 2 s still, as a video player's controls do; no tooltip
  there (the tool's tooltips are drawn outside the film). The focus goes back where it was. An export opening takes
  it out first; the button is off while one runs. Hidden where a browser can't (an iPhone).
- **Checked** in headless Chrome, no console errors: the corner (Undo, Redo, Zoom out, Zoom in, Full screen), the
  tooltip, in by the button and by F (plays, fits the screen, centred, 16:9 and 9:16), Space and a click pause, the
  button and pointer go after 2 s and come back on a move, out by the button (no play toggle, the stage's size again,
  focus back on the button) and by F, F in a field types. Headless Chrome refuses a second full screen in one page at
  random (a plain `<div>` too), so going in again was tried only in a fresh page; the code path is the first one's.

**N15 · "Calm" becomes "Lite" (S)**
- The Videos page locked "Lite (was Calm)" on 7 Dec; its notes say the tool's Style card still says Calm and that
  it's inkwell's to rename "if you want them to match". Her Notion also says Calm "needs a new name". **Ask her
  first:** rename to Lite? (Question 3 below said Calm for now.)
- **Her answer** (Mon 7 Dec, late night): rename to Lite. **Built:** the second Style card says "Lite" (its name and
  its accessible name, `STYLES` in `Panel.tsx`); nothing else in the tool showed the word. The film, its id and the
  lab's names are unchanged. Checked at 1440 × 900: the cards read Recommended and Lite, hover and pick as before.

**N16 · The films' polish (L)** · her Notion, "Polish, after the tool is built"; her schedule puts it on Tuesday
· *off the build list (her call, Mon 7 Dec, late night): polish is done separately, with the skills*
- Already in: the new tiles slide out from behind the mark, never pop in (Recommended B1 revised, `e690100`); the
  B1 revision itself; "Welcome to tldraw" brought in from outside the tile (option-d.ts; check it's never
  half-cropped at any ratio).
- **Not built yet**, each to check with her as it's done:
  1. The sticker drop as a reverse peel (arrives curled, the curve falls and flattens as it sticks), the same drop
     everywhere, in both films.
  2. Recommended's end (about 8.5 s) takes Calm's tuned blur values exactly.
  3. Edge bend: frames bow a little while they move and straighten as they settle, as in Calm; one "bend amount"
     to tune by eye.
  4. Per ratio: only 9:16 switches to tldraw's phone UI; 16:9 and 1:1 stay; 4:3 checked at the end.
  5. The canvas's UI in code with a generic canvas name: today the top bar shows her board's name ("Hello · video
     ideas", "fresh mind", `snap.ts`).
- After it lands, the Videos page rechecks every film and retakes its Sticker sheet picture (its own notes).

**Hand-in: what's left before sending** (her Notion, "Hand-in" and "Before sending"; not inkwell's alone) ·
*after the checks, off the build list*
- A `vercel.json` so /videos, /lab and /stickers open from a direct link (the Videos session asked who adds it:
  ask her).
- Deploy to Vercel (the tool's preview; the Videos page unlisted, noindex is in).
- The public README: short and factual (what it is, the preview link, how to run it), never linking the Videos
  page.
- The public push is hers only (CLAUDE.md): all three branches to `origin` in one plain push.
- The email to Steve and Andreas with both links.

**At the end, remind her:** play wins mid-resize (confirm it); grey for multi-colour logos (T8, still open);
whether a copy of the journey log goes in the public repo.

## Where each part comes from

Her decision (6 Dec): **shadcn is the base, with designme's components on top.** designme's components
take our colours and corners through its **theme bridge** (`theme-bridge.css` maps shadcn's
`--background`, `--primary`, `--border`, `--radius`… onto its `--dm-` tokens). Where designme has no
such part, we use a shadcn component styled to match. The player stays ours.

**The theme's values come from the Figma** ("The system, for building it", node 188:2229), not from
designme's Studio light. Her notes on T6 replaced Studio's look: 4 px corners, no strokes, SF Pro
Rounded. She confirmed it (question 1).

| Part in the Figma | Component | From |
|---|---|---|
| Groups that open one at a time, value shown when shut | Accordion (`type="single"`, collapsible) | shadcn |
| Size switch 16:9 · 1:1 · 9:16 · 4:3 | SegmentedControl | designme (its shadcn registry), through the bridge |
| "Pause · Space" on hover | Tooltip | designme (registry), through the bridge |
| Export, Replace, Reset, back | Button (ink, quiet, icon) | shadcn (designme's buttons aren't in its registry) |
| Logo Size | Slider | shadcn (designme's slider isn't in its registry) |
| Tagline, sticker text, names | Input, filled, with our counter | shadcn |
| Style cards, sticker style tiles | ToggleGroup (single), our card and tile inside | shadcn |
| Extra sticker picker, cursor colours (open in place) | Collapsible + ToggleGroup grid | shadcn |
| Export sizes | Checkbox | shadcn |
| "We removed the background…" | Alert, amber | shadcn |
| Export sheet inside the panel | ours (shadcn's Sheet covers the whole window) | ours |
| Player pill (pause, time, track) | ours | ours |
| Icons (chevron, upload, reset, download, star) | designme's icons, as in the Figma | designme `icons.tsx` |
| Sticker pictures in the picker and tiles | `src/stickers` (peel's renderer) | ours |

- designme is MIT: its copyright notice goes with any of its code we add.
- Font: SF Pro Rounded only shows in Safari, and Apple's licence doesn't allow hosting it. So the tool
  hosts **Google Sans Flex** (OFL), tuned to feel like SF Pro Rounded, the same in every browser (her
  answer to question 2; her reasoning is in her Notion, "Panel font: decision note").
- Tailwind v4 (which shadcn needs) has a CSS reset. It must not change the lab, the stickers page or the
  films. It goes in scoped and gets checked before and after with screenshots.

## The tasks

Each task lists its Figma nodes (read each one with `get_design_context` before building it), what's
built, and when it's done. Size: S = under an hour, M = a session, L = a long session.

### Phase 0: foundations

**T1 · Tailwind, shadcn and the theme, scoped (M)**
- Add Tailwind v4 and shadcn (`components.json`, the `@/` alias, `cn`). Write the theme from 188:2229:
  ink #0a0a0a, muted #737373, quiet #404040, fields #f2f2f2, focused #e6e6e6, line #ebebeb, warning
  #fdf1dc / #c96a00 / #6b3f00, radius 4, the `ui-rounded` font stack, 4 px spacing steps.
- Keep the reset away from `/lab`, `/stickers` and the films (scoped under the tool's root).
- Done when: screenshots of `/lab`, `/stickers` and Home are the same before and after.
- **Done (7 Dec night).** What it is:
  - `src/tool/tool.css` is the theme: Tailwind's theme and utilities, its reset (`src/tool/preflight.css`,
    a copy scoped to `.tool`), shadcn's tokens with the Figma's colours, corners 4, the font. Only
    `src/tool/` and `src/components/ui/` are scanned for classes.
  - `<ToolScope>` (`src/tool/ToolScope.tsx`) puts `tool` on `<body>` while a tool page is open, so Radix's
    portals wear the theme too. The old pages' CSS sits in a `legacy` cascade layer, first in the order set
    in `index.html`, so Tailwind's utilities win inside the tool and nothing else changes.
  - shadcn: `components.json` (Radix, the nova preset, the CSS above), the `@/` alias, `cn`
    (`src/lib/utils.ts`). Radix because tldraw's own UI is built on it. No components yet (T2).
  - The font: `scripts/make-ui-font.py` cuts Google Sans Flex with roundness 100, optical size 18 and width
    89 baked in (only the weight varies, 300 to 700), latin + latin-ext, 72 KB, in `public/fonts/` with its
    OFL. Measured against SF Pro Rounded: stems within 0.6%, text width within 0.3%, x-height the same.
    Weights: Regular 410, Medium 495, Semibold 560 (`font-normal`, `font-medium`, `font-semibold`).
    Sizes: `text-xs` 12, `text-sm` 13 (line heights 16 for now; check against the panels in T3).
  - `/kit` (dev only) shows SF Pro Rounded beside the tool's font, and the colours.
  - Checked: every element's computed style on Home, the lab (three views), the stickers page and the
    old editor is the same before and after (canvas pixels move only because the films play).

**T2 · designme parts and a kit page (S–M)**
- Add designme's `core`, `theme-bridge`, `segmented-control` and `tooltip` from its shadcn registry, its
  icons and its MIT notice. Add the shadcn parts from the table.
- A dev-only `/kit` page shows every part in its states (rest, hover, focus, on, off), set beside the
  Figma's.
- Done when: every part on `/kit` matches the Figma's values (corners, fills, type sizes).
- **Done (7 Dec night).** What it is:
  - designme (`src/components/designme/`, from its registry at commit 4af23ba, unchanged, with its MIT notice in
    `LICENSE.md`): `designme.css`, the six `lib/` files the parts import, `theme-bridge.css` and the
    `SegmentedControl` (the size switch). The tooltip is core's `Tip`; the registry's `tooltip` item is only a
    toolbar demo, so it isn't copied, nor are the unused `lib/` files (they include third-party flags and logos).
    Import designme only from `src/tool/designme.ts`, which loads its CSS in order: designme, the bridge, then
    `src/tool/designme.css` (the Figma's sizes for the switch and the tooltip, and the tool's font).
  - `<ToolScope>` also sets designme's Studio style on `<body>`; `<html data-theme="light">` keeps designme out of
    dark mode (otherwise a dark Mac turns every page's `color-scheme` dark).
  - shadcn's accordion, button, slider, input, toggle, toggle-group, collapsible, checkbox and alert, restyled to
    the Figma in their own files (no strokes, fills, corners 4, 36 rows, 48 headers). The accordion's header takes
    the shut `value` and open `actions` (Reset). Radix (`radix-ui`) underneath.
  - Icons: the Figma's own (`src/tool/icons.tsx`), copied path for path. They're Lucide's shapes, not designme's
    (designme's chevrons match; its check, upload, warning and reset don't), so the plan's "designme icons" was
    wrong.
  - The older pages' CSS is now also wrapped in `@scope (html) to (.tool)`: their `.grid` was reaching Tailwind's
    `grid` inside the tool. Every class name of theirs now stops at the tool.
  - 13 px text is on 18 lines, as in the Figma's panels (T1 had 16).
  - `/kit`: panels 7, 11 and 6 built from the parts beside the Figma's exports (heights within 1 px), then each
    part in its states. Checked: forced hover and focus, the tooltip, and the old pages' computed styles (0 rows
    changed on all 7 views, light and dark).
  - Known: SF Pro Rounded's digits are about 14% wider than Google Sans Flex's (words match within 2%), so the
    size switch is 173 wide, not 200. Tabular digits would be 9% wider than SF's. For the player's time (T4).
  - Known: the Figma's caret is 2 px; a browser's is 1 px.
  - Cost: designme.css is 110 KB (the CSS bundle is 23 KB gzipped); revisit in T14.

### Phase 1: the editor's frame

**T3 · Layout: top bar, stage, panel (M)** · nodes 188:2110 (top bar 188:2111, stage 188:2117, panel
188:2143) · **Done** (`d8ebf8b`)
- Top bar 56 (back, the video's name). Grey stage with the film playing (today's `Stage` renderer), its
  soft shadow, and the size switch above it. Panel 320, docked full height, scrolling, with the Export
  row pinned. Today's editor sidebar goes (it stays in git history).
- Done when: at 1440 × 900 it lines up with 188:2110 side by side.

**T4 · The player pill (S–M)** · 188:2110
- Pause/play, "2.2 / 9.0 s", a grey track that fills as the film plays (drag it to scrub), the tooltip
  "Pause · Space", and the Space key (not while typing in a field). No loop, no zoom (her comment).
- **Done (7 Dec night).** What it is:
  - `src/tool/Player.tsx`, used by the stage. Press anywhere on the track and drag: the film follows and holds
    until you let go, then carries on if it was playing. The button's box is as tall as the pill, so designme's
    Tip lands 8 above the pill, centred on the button, as in 189:998. "Play · Space" when paused.
  - The track is also a keyboard slider: arrows ±0.1 s (Shift ±1 s), Home, End. Space plays and pauses unless
    a field or a button has focus (a focused button presses itself, so it never toggles twice).
  - The digits question settled itself: Google Sans Flex's tabular digits come out the Figma's width within
    1 px ("2.2 / 9.0 s" 61 wide) and hold "/ 9.0 s" still. Its own digits are 17% narrower and shift by 7 px.
  - The pill stays 530 in every size (wider than a square or 9:16 film, as in the Figma's 16:9 it's narrower),
    and narrows only on a stage too small for it.
  - Found and fixed: on a window narrower than 1440 × 900's shape, 16:9 is held by the width, so the switch and
    the player jumped when you changed size. The film's box is now the tallest size's height, the film centred
    in it.
  - Checked: 1440 × 900 lines up with 188:2117 to the pixel (pill, track, played fill, time, tooltip); scrubbing,
    holding while playing, Space, keys; 800, 1024 and 1440 wide in all four sizes; Home, lab and stickers
    unchanged (0 rows).
  - Known: the Figma's tooltip is 100 wide because its text boxes are fixed at 38; ours hugs the words (87).

**T5 · Groups: open, shut, Reset, cut in the middle (M)** · 188:999 (all shut), 188:2047 (long names)
- One group open at a time. When a group is shut, its row shows the value at the 160 px column.
  Reset shows only when a group differs from its default.
- One helper cuts long values in the middle, measured in the real font ("deutsche-t…o-mono.svg").
- **Done (7 Dec night).** What it is:
  - `src/tool/middle-cut.ts` (the cut, and a measurer in the element's own font) and `src/tool/MiddleCut.tsx` (one
    line that fits its box). The accordion's shut value uses it on the 160 column. It keeps as many characters as fit,
    half from each end (the end gets the odd one, so a file keeps its type), drops a space next to the "…", never
    splits an emoji or an accented letter, and cuts again once the web font has loaded. Screen readers get the
    whole value.
  - `Group` in `Panel.tsx`: each group's shut value, and Reset (12 before the chevron, "Reset Frame name" to a screen
    reader) only while it's open and differs from its default. Pressing Reset hands focus back to the group's row.
  - What each group resets today: Frame name (back to the film's own); Logo resets its Size, so it shows from T7.
    Stickers and Cursors have nothing to reset until T10–T12.
  - Shut values: the logo's file name; the frame's name; Stickers "Digital" (Option D's, fixed until T10); Cursors the
    three names the film shows (seeded from the customer's name until T12, e.g. "Max, Mei, Jonas" for Google).
  - Checked: 188:999 and 188:2047 side by side at 1440 × 900 (values at x 120, 160 wide; Reset ends 12 before the
    chevron); canvas widths equal the browser's within 0.02 px; one open at a time; build passes.
  - Different from the Figma: our cuts fill the column, so they keep a few more letters ("deutsche-tel…ogo-mono.svg",
    158 wide) than the Figma's hand-cut "deutsche-t…o-mono.svg" (134).

**T6 · Style: the two cards (M)** · 188:999, panel 188:2143
- The grey track holding two cards (138 wide, 138 × 78 thumbnail, 32 px name row), plus Recommended's
  badge. The second card is called **Calm** for now (its film is Selection; a better name comes later).
  Each thumbnail loops its film, drawn small by the renderer and cropped 1.6× on the logo and cursors.
  Picking a card switches the film.
- **Done (7 Dec night).** What it is:
  - `src/tool/FilmLoop.tsx`: each card plays its film with the video's own logo, names and frame name, on a loop at
    the film's own length (9 s, 8 s). Her GIFs in the Figma are the frame's middle at 1.6×, which this matches
    (Selection's frame is 47% of the width full size, 75% in hers and ours).
  - How it's drawn: the film is drawn as it exports (1920 × 1080), the middle 1200 across is kept and scaled down to
    the card. Drawn at the card's own size the films went soft: a logo is baked once and drawn about 10% bigger as it
    grows, which shows at 95 px wide, and the stickers' words stopped reading. Cost: about 1–2 ms a card a frame in
    software; the editor held 60 fps at 1× and 2× pixel density.
  - Each card rests on the moment her still in the Figma shows (Recommended 3.8 s, Calm 5.8 s) and plays only while
    the pointer is on it (her note, 7 Dec: playing all the time was worse). It plays on from the still, so nothing
    jumps. When the pointer leaves, the still fades back in over 250 ms, easing out, while the film keeps moving and
    blurs under it (up to 3% of the card's height), so the two never read as a double image. A touch doesn't play it;
    with reduced motion it never plays.
  - Found and fixed: the editor never loaded the films' fonts on opening (only an autosave did), so the stage, and now
    the cards, could bake a sticker in a fallback font and keep it. It now waits for them, as the lab does.
  - The Figma's still stand-ins (`public/kit/stand-ins/thumb-*.png`) are gone; `/kit`'s Style cards play the Google
    sample too.
  - Checked: at 1440 × 900 the cards sit where 188:2145 has them (20 and 162 in, 60 down, 138 × 78), beside her stills
    at 2×; picking Calm switches the stage; at rest both stay still; under the pointer only that card plays; after
    leaving it lands on exactly its still; reduced motion gives stills; no console errors; build passes.
  - For T13: a hovered card doesn't stop while exporting (the stage has `frozen`); it draws between the export's
    frames, which is safe but slows it.

### Proposal, Mon 7 Dec: building the interactions in with each group (approved Mon 7 Dec: "go ahead with the tasks")

She asked for this before T7: read her Notion ("Editor interaction prompt (latest)" and "Plan, next steps and
parked ideas", both 7 Dec) and say how the interaction design fits the build. Due Tuesday EOD; her list of
what must work by Monday night decides the order.

**The idea: build each group with its interaction, not in two passes.** The old plan built the controls now
and the interactions later, which means going back into every group a second time. Instead, one small task
first lays the shared track (the slots, and pausing and jumping to them), and then each group task builds its
control, the film reading it, and its jump, all in one go.

What her interaction notes change in the tasks below:

- **Size is per ratio.** `logoScale` becomes one number per ratio (16:9, 1:1, 9:16, 4:3), each starting from
  its own default. The ratio switch above the film says which ratio you're editing, and the Size row says it
  too ("Size · 16:9"). Reset sets back only that ratio. Export uses each ratio's own size. The films must keep
  the selection box, the frame and the stickers spaced and in the safe area at every size, at every ratio:
  that is most of T7's work.
- **Range: 50% to 130% for now** (her answer), per ratio, in one config object. A dev-only `?size=70-130` lets
  her try other ranges in the editor and fix them; the range then decides where the safe-area grid lines sit.
- **Slots.** Each film gets a short list of slots: a time, and what can be seen there (logo, frame name,
  cursors, sticker text around 5 s, extra sticker). Placeholder times she can adjust.
- **Jump on edit (the simple version from her cut list):** opening a group, or putting focus in one of its
  controls, pauses the film and jumps to that group's one fixed frame. No "nearest frame" logic.
- **Play clears everything:** pressing play hides handles, grids and highlights, and plays on from there.
- **No hover in the editor:** nothing may depend on hover. The Style cards' hover play (T6, her note) only adds
  a preview: on touch they rest on their stills and a tap still picks. Kept unless she says otherwise.
- **Home and New video** (name, then the logo: upload, paste or a sample) are on her must-work list, but not in
  this plan yet. They're drawn in the Figma's section 202:1164 (frames 204:1164…, 205:1164…), and the "tool"
  session left open which folder and branch builds them. Added as T15 below, unless she gives them elsewhere.

The order, by her must-work list (S = under an hour, M = a session, L = a long session):

1. **T7a · Slots and jumps (S).** The slot data for both films; opening or focusing a group pauses and jumps;
   play hides handles. Checked with the groups that exist now (Logo, Frame name).
2. **T7 · Logo: file, Replace, Size per ratio (L).** As above, and both films read the size.
3. **T8 · PNG background removal and the safe-area grid (M).** Her method: edge flood fill, near-white to
   clear, the rest to black (grey for colour). Amber note under the file field. The grid shows only while Size
   is dragged, clamped per ratio. Before it, ask her: what happens if play is pressed mid-resize.
4. **T9 + T10 · Frame name, sticker style, "Build on top" text (M).** Together: each is a field or tiles plus
   its jump.
5. **T12 · Cursors: names and colours (M).**
6. **T13 · Export at one or several ratios (M).**
7. **T15 · Home and New video (M–L).** From 202:1164: the cards, New video (name, then logo), opening a video.
8. **T11 · The extra sticker, in one place she picks (M).** Position, turn and entry time in one config
   object. Not on her must-work list, so after the rest.
9. **T14 · Checks**, then her cut-first list if there's time: timeline markers that light up on focus, a
   click on the film pauses it, hover play on Home, Rename and Delete, Undo (ask her whether it's needed).

### Phase 2: the groups, in the approved order

Each group is built with its interaction: its control, the films reading it, and its jump.

**T7a · Slots and jumps (S)**
- **Done (Mon 7 Dec).** What it is:
  - `src/lib/slots.ts`: each film's slots, a time and what's seen there, by group (logo, frame-name, stickers,
    cursors, extra-sticker). Placeholder times for her to adjust, picked from a contact sheet of each film every
    quarter second, where what the group changes is on screen and at rest. Recommended: the stickers at 2.0 s (the
    grid at rest, "Build on top" in it); logo, frame name and cursors at 7.75 s (the stay: the logo is never alone
    on that canvas, the welcome sticker sits on it until Noor moves it out). Calm: logo 2.5 s (alone on the
    canvas), frame name 4.5 s (before the sticker comes), stickers and cursors 6.75 s.
  - Opening a group, focus coming into one of its controls from outside them, or its Reset, pauses the film and
    jumps to its slot (`Group`'s `onEdit` → the editor → the stage's `jump`). Moving between a group's own controls
    doesn't, so a moment she scrubs to stays until focus comes back from the film. Passing over a group's row with
    Tab doesn't either.
  - Play (the button or Space) hides every handle (`editing` back to null) and plays on from where it is; the group
    stays open. Shutting the group hides them too and leaves the film paused.
  - Claude's call, hers to undo: picking the other Style while a group is open lands on the same group's slot in
    the new film (otherwise a new film starts at 0).
  - Nothing on the film shows the editing yet: the group being edited is on the film's box as `data-editing`, for
    T7's logo handles to read.
  - Checked in headless Chrome (job tmp t7a/check.mjs): every way in and out above, both films, no console errors;
    typecheck and build pass.

**T7 · Logo: file, Replace, Size per ratio (L)** · 188:1062
- The file field (thumb, name), Replace (upload), Size (slider). **Both films start reading the size** (no film
  reads `logoScale` today), in the lab's code, so the lab and the tool stay one renderer.
- Size is per ratio: `logoScale` becomes one number per ratio (16:9, 1:1, 9:16, 4:3), each from its own default.
  The Size row says which ratio it edits ("Size · 16:9"); Reset sets back only that ratio; export uses each ratio's
  own. Range 50% to 130% (her answer), per ratio, in one config object; a dev-only `?size=70-130` to try others.
- The films keep the selection box, the frame and the stickers spaced and in the safe area at every size, at every
  ratio: most of the work.
- The logo's handles show while `editing === 'logo'` and go on play.
- **Done (Mon 7 Dec).** What it is:
  - `src/lib/logo-size.ts`: the config (`LOGO_SIZE`, each ratio's min, max and start: 50%, 130%, 100% for all four
    now), `ratioOf(W, H)`, and the helpers. A video keeps `settings.logoSizes`, only the ratios that were changed
    (`{ "9:16": 0.8 }`); a missing one is at its start. `logoScale` is gone: no film ever read it, and an older
    video's is dropped on opening (`db.ts`). Dev only: `?size=70-130` tries another range on every ratio.
  - The films read it in one place: `renderFrame` gives the film `env.logoSize` for the frame's own ratio, so the
    preview, the Style cards (16:9) and every export each draw their ratio's size. Any other shape (4:5) draws 100%.
  - `layout()` in `making.ts` (both films' layout) scales the logo after its usual sizing. Smaller is always fine.
    Bigger stops where it would leave the safe area: the width the frame's least side padding allows, 40% of its half
    of the screen, and a frame that still fits between the top bar and the toolbar. The sticker never changes size
    (it's sized by Google's wordmark at 100%). Option D's drop keeps Google's at 100% as its reference, so a bigger
    logo zooms the tile out as a longer one does; the size shows once the canvas fills the screen.
  - Found at 1:1 (and 4:3 for long logos): the frame went under tldraw's style panel (top right) as the logo grew,
    and BlackRock's already did at 100%. New rule, for the films that show the panel (`panel: true`, Option D and
    Selection): the frame's sides narrow first, down to their least, then a bigger Size stops before the frame's top
    right reaches under the panel (or the frame sits below it, as on 9:16). The film's own size never gets smaller:
    BlackRock at 1:1 keeps its logo and gets tighter sides. Snap open and Pull it in (behind the scenes) unchanged.
  - Measured at 130% (job tmp t7/cap.mjs): Google and Walter P Moore reach the full 130% at every ratio (Google's
    frame at 1:1 with tighter sides). A long logo stops earlier: BlackRock at 115% on 16:9, 102% on 4:3 and 100% on
    1:1 and 9:16, so there the slider's top end does nothing. T8's grid will show why while dragging.
  - The panel's Size row (188:1100): "Size · 16:9" (the ratio the stage shows; the Figma's label says only "Size",
    so the slider is shorter than its 236), the slider 50–130% in 1% steps, its knob at 62% of the track at 100% as in
    the Figma. No number on screen; a screen reader hears "Logo size, 16:9" and the percentage (the slider now puts
    its name and value on the knob). Disabled until there's a logo. Switching the stage's ratio switches which size
    it moves. Reset (shows when the shown ratio's differs) sets back only that ratio.
  - The logo's handles: tldraw's own selection (`selectionBox`, the films' interface scale) round the logo, drawn
    over the preview only, while the Logo group is being edited and the film is paused on the logo's slot. Scrubbing
    away or playing hides them. Each film gives its logo's box at the slot (`Direction.logoBox`).
  - Checked: contact sheets of both films at their slots, every ratio, 50 / 100 / 130%, Google, BlackRock and Walter
    P Moore (job tmp t7/sizes.mjs), and both films over time at 130% and 50% (t7/time.mjs); in the editor (t7/ed.mjs):
    drag to 130%, keyboard to 80% on 9:16, sizes kept per ratio and saved, Reset only the shown ratio, handles on
    Recommended (7.75 s) and Calm (2.5 s), gone on play; no console errors; typecheck and build pass.
  - Not done here: the file chip's thumbnail shows the logo in its colours (the Figma's is made black): T8, with the
    PNG background removal.

**T8 · PNG background removal and the safe-area grid (M)** · 188:1467
- **Before it, ask her:** what happens if play is pressed mid-resize.
- While Size is dragged, the knob grows a halo and the safe-area grid shows on the canvas, clamped per ratio.
- A PNG on a solid box gets its background removed (`prepareLogo` only detects it today). Her method: edge flood
  fill, near-white to clear, the rest to black (grey for colour). The amber note under the file field.
- **Done (Mon 7 Dec):**
  - Her answer first: play wins, as everywhere (question 8 below; remind her to confirm once all is built).
  - `removeBackground` in `lib/logo.ts`, only for a PNG whose edge is mostly opaque near-white (a box): a flood from
    the edges through near-white (darkest channel 225 or more) turns clear; the white it doesn't reach (counters,
    white letters on a badge) stays, as her note says. The soft rim where ink meets white (the flood's or a
    counter's, 2 px at 2048) is unmixed from the white against the ink next to it, so edges stay smooth and Google's
    blue keeps a whole edge. Then the usual trim, so the logo is sized by its ink, not its box. Not removed: a
    coloured box (her method is near-white only), a transparent PNG, any SVG, or a flood that would leave next to
    nothing. `PreparedLogo.backgroundRemoved` shows the amber note (Figma 188:1509, already in the kit).
  - The ink keeps its colours in the prepared logo: every film already draws logos in one colour (`logoOne`), which
    is "the rest to black". **"Grey for multi-colour" is not built:** the films make every logo, SVG or PNG, one
    black today; greys would change Google's look in both films. Asked her.
  - Found on the way, fixed in `logoOne` (`split-pull.ts`): it scaled the logo first and made white clear after, so
    where ink meets a white part the scaled grey drew as solid ink: a PNG's Google came out a pixel bolder round its
    counters than the SVG's. Now the white is made clear once at the logo's own size (`oneFull`), then scaled. Of
    the 18 samples, 16 are pixel-identical before and after; Baidu's white "du" and Endless's white ring keep their
    shape better. Each size is now a plain scaled copy, no pixel pass.
  - The file chip's thumbnail is drawn with `logoOne` in black, as the Figma's "made black" (a white logo shows too).
  - The safe-area grid: `layout()` returns `safe`, where the films keep the frame (between the top bar with the
    frame's name and the toolbar's tray, 86% of the width, the style panel's corner cut out), handed out by
    `Direction.logoBox`. `drawLogoGuides` (`lib/render.ts`) draws it dashed with thirds, ink at 40% and 14%, in the
    film's interface scale, under the logo's handles. It shows only while Size is held on the logo's slot, fading
    in and out over 150 ms (the halo's own transition). A logo that stops growing has its frame against its edge.
  - The halo: the slider takes `held` from the editor (`data-held` → the knob's 6 px ring), so it shows whether the
    knob or the track was pressed, and goes the moment play is pressed mid-drag. Without `held` it's the old
    `:active` halo. The editor's `held` ends on release or play; `sizing` (quick frames) still settles 250 ms later.
  - Checked (job tmp t8/): 11 samples drawn onto white, light grey and blue boxes and as transparent PNGs (ink
    shape vs the original 0.96 to 0.997, proportions kept, the blue box and transparent PNGs untouched, 15 to 60 ms
    each); edges over dark grey, no halo; Google from PNG and SVG at the same weight; both films at all four ratios
    held (grid at 7.8 s and 2.5 s); Space mid-drag plays, hides grid and halo, the drag carries on; arrow keys held
    show it, let go hides it; slider still 0 long tasks while dragging; no console errors; typecheck and build pass.

**T9 + T10 · Frame name, sticker style, "Build on top" text (M)** · 188:1143, 188:1559, 188:1211, 188:1860
- **Frame name, not "Tagline"** (her answer): the name on the frame in the film. Offer her 2 or 3 plainer words to
  pick from. "What they're building", a live counter that stops input at 28, the focus state (darker fill, a caret).
  It already reaches the films (`env.frame`).
- Sticker style (Digital, Paper, Aluminium, Foil) swaps every sticker in every film and ratio. Sticker text (16 max)
  is only the "Build on top" sticker in Recommended's grid. All other stickers are fixed (no drag, swap or remove).
- Each jumps to its slot (already wired by T7a).
- **Done (Mon 7 Dec).** What it is:
  - Her answer first: **Calm gets peel's arrow**, as Recommended has. Calm's welcome was the older blue badge, drawn by
    hand, which a Sticker style couldn't change. The arrow and its helpers moved from Option D to
    `src/lab/directions/peel.ts` (`peelWelcome(s, material)`), and Selection lays out with it. Calm's frames sit
    exactly where they did at every ratio and Size (Google, BlackRock, Walter P Moore at 50/100/130%); only the
    sticker on the frame's corner changed. The lab's Selection shows it too.
  - `src/lib/sticker-style.ts`: the four styles (Digital, Paper, Aluminium = peel's brushed, Foil), "Build on top",
    and the limits (16, 28). Settings gain `stickerStyle` ('digital') and `stickerText` ('' = "Build on top"); older
    videos get both on opening (db.ts fills new settings). `envFor` hands the films `env.stickers` (a peel material)
    and `env.stickerText`.
  - The films read them in one place each: Option D's `peelOf(env)` (on its plan as `G.peel`) bakes every sticker
    (Select, Build on top, Hand, the scribble, the welcome) in that material, and "Build on top" with the typed words;
    Selection's welcome in that material. peel's paper and smudge scans now load with the film fonts (`loadFonts`),
    so a Paper sticker is never baked before them (the editor, the lab and export all wait for it).
  - The panel: `TextField` (label row with the live counter, `maxLength` stops typing at the limit, the filled field
    darkens on focus) for Frame name ("What they're building", 28) and Sticker text (16). The field shows what the film
    shows, in ink, so it's edited from there; emptied while typing, the film goes back to its own and the field shows
    it greyed; leaving fills it in again. Typing the film's own back, or only spaces, counts as unchanged, so Reset
    goes. The Figma's "Tagline" is "Frame name" everywhere.
  - Sticker style: the four tiles (shadcn ToggleGroup, `tile` size), each picture the films' own Select sticker
    baked by peel's renderer in that material at 40 px (`StickerTile`), so a tile shows what the films will. The
    Stickers row shows the style's name when shut; its Reset sets back the style and the text.
  - Claude's call, hers to undo: Sticker text shows only while Recommended is picked (Calm has no words to change).
  - Not here: the Extra sticker row (T11).
  - Seen: long words make the note's words smaller (peel's note shrinks them, then widens, and the grid fits the note
    to its tile): "Collaborate live" (16) reads at about half the size of "Build on top".
  - Checked in headless Chrome (job tmp t9/): open, type, 28 stops typing, empty, leave, type its own back, saved;
    all four styles on Recommended at 2.0 s and on Calm at 6.75 s, the Style cards follow; Sticker text 16; Calm hides
    the text field; Reset; /lab, /stickers and /kit load with no console errors; typecheck and build pass.

**Her Notion read again (Mon 7 Dec, evening): what this plan had missed**

She asked for a second read of "Editor interaction prompt (latest)" and "Plan, next steps and parked ideas"
for interaction notes the tasks had dropped. Four:

1. **The Use case zoom** (her Polish list, "Frame name edit"): never made a task. Now T9b, below.
2. **Home and New video aren't anyone's.** T15 was pointed at the Videos page, but that's a different page
   (`/videos`, Selected and Behind the scenes). Home (her past videos and a New video card) and New video (a name,
   then the logo: upload, **paste** or a sample) are still the original repo's `Dashboard.tsx` and
   `NewProjectDialog.tsx`, untouched, and nothing in the app takes a pasted logo. Both are on her must-work list.
   Ask her which session builds them (the Figma's 202:1164).
3. **The extra sticker is one place, not three.** Her cut list ("Simple version instead of full") says one
   placement she picks, no 3 candidates. T11 below is corrected.
4. **A click on an editable thing in the film pauses it** (logo, frame name, a sticker): her note is about the
   editable things, not any click. T14's cut-first item, worded as she wrote it. Also there from her checklist:
   the first run (what marketing sees before uploading anything) and the error states (a broken or unsupported
   file), for T14.

Still open from before: grey for multi-colour logos (T8), Undo (ask), play mid-resize (confirm at the end).

**T9b · Use case: zoom in on the frame's name while it's edited (M)** · her Notion, Polish: "Frame name edit" · *now N6*
- Her words (Notion): "typing the frame name in the panel zooms the preview in on it and shows tldraw's own
  text-editing look (thin blue outline, caret). Letters appear live as they type. On Enter or click outside, the
  decoration fades and the view zooms back out, ready to play. Preview only, never in the export."
- Her words (7 Dec, evening): when they click on Use case, the video zooms into the frame; what they write already
  appears on the frame, but should show in a better decorated way.
- The name already reaches the films live (`env.frame`), and opening the group already pauses and jumps to its
  slot (Recommended 7.75 s, Calm 4.5 s). What's new: the zoom on the frame's name, tldraw's own editing look drawn
  on it (match real tldraw, her rule: check how tldraw.com draws a frame's name while it's renamed), and
  the way back out. Motion: smooth, never jarring (her "motion like butter").
- Preview only: export never draws it.

**T12 · Cursors: names and colours (M)** · 188:1303, 188:1953 · *now N3 and N4*
- Three names (each a coloured square and a field; "First names read best."). The palette opens under the name
  being changed: seven colours, 36 px squares, a white tick.
- The films take the typed names and colours instead of the seeded ones (`crew()` in `split.ts`). The lab takes
  the seven colours too; Recommended and Calm get re-checked.

**T13 · Export at one or several ratios (M)** · 188:1378 · *now N5*
- The pinned Export row opens a sheet from the bottom of the panel. The groups fade under white at 72%. Four sizes
  (16:9 Website, 1:1 Feed, 9:16 Stories, 4:3 Slides; today's list has seven) and "Export 3 videos", wired to
  today's `export.ts`, each ratio at its own logo size.
- Progress and done aren't designed: today's dialog stands in until they are.
- A hovered Style card doesn't stop while exporting (the stage has `frozen`): safe, but it slows the export.

**T15 · Home and New video (M–L)** · 202:1164 to 238:1164 · *now N10*
- Corrected (7 Dec, evening): the Videos page in `Hello-stickers` is a different page (`/videos`). Home and New
  video (name, then the logo: upload, paste or a sample) aren't built anywhere yet; ask her which session builds
  them (see "Her Notion read again" above).

**T11 · Stickers: the extra sticker (M–L)** · 188:1632, 188:1757 · *now N9*
- The picker opens in place: the None tile (a crossed square), then the 12 stickers. When one is picked, the row
  shows the sticker, its name and × to remove it. Zero or one, never more, on the canvas.
- Her notes: its position, turn and entry time in one config object. One placement, picked by her (her cut list,
  "Simple version instead of full": no 3 candidates). Its slot (a placeholder today) moves to where it lands.
- Stickers were reopened for design (7 Dec, night): wait for the design session's picks before building this.

### Phase 3: finish

**T14 · Checks (M), then her cut-first list if there's time** · *now N11, N12 and N13* (timeline markers that light up on focus, a click on
the film pauses it, hover play on Home, Rename and Delete, Undo: ask her whether it's needed)
- Keyboard and focus, screen-reader names, reduced motion (better-accessibility).
- Worst-case data: long names, empty fields, every sticker combination (break-ui).
- `/lab` and `/stickers` unchanged, `npm run build` passes.
- Motion that the Figma doesn't show (the accordion opening, the sheet, the palette) is built as two or
  three options for her to pick, not decided by Claude.

## Questions for her, one at a time, as the tasks reach them

1. ~~**Before T1:** the theme takes the Figma's values (4 px, fills, SF Pro Rounded), and designme's parts
   wear them through the bridge, not Studio light's round look. Right?~~ **Answered:** yes, the Figma's values.
2. ~~**Before T1:** on Windows and Android, which font stands in for SF Pro Rounded?~~ **Answered:** Google
   Sans Flex everywhere, its roundness, width and weight set to look like SF Pro Rounded, and the settings
   must hold in every browser (done in T1).
3. ~~**Before T6:** the second card says "Calm", but the film behind it is Selection. Which name?~~
   **Answered:** "Calm" for now; it gets renamed later. (The Videos page now says "Lite": N15.)
4. ~~**Before T7:** the Size slider's smallest and largest (still open in the Figma).~~ **Answered:** 50% to 130%
   for now (maybe 70% to 130%); she'll try it in the editor and fix it. That decides the grid lines.
5. ~~**Before T9:** the group is "Tagline" in some panels and "Frame name" in others. Which one?~~
   **Answered:** not Tagline. It's the frame's name, so "Frame name", or any word that's easier to
   understand (offer options at T9).
6. ~~**Before T10:** may `stickers` (Aluminium and Foil) be merged into main?~~ **Done** (af12feb).
7. ~~**Before T11:** where does an extra sticker appear in each film? And should the picker hide stickers
   the film already uses?~~ **Answered** by the sticker handoff (N9, `347:1164`): Recommended swaps its three grid
   stickers from shelves; Calm adds one at the frame's top left.
8. ~~**Before T8:** what happens if play is pressed mid-resize?~~ **Answered (for now):** play wins, as
   everywhere: the size stays where the knob is, the grid and halo go, the film plays on. **Remind her once
   everything is built** to confirm it: she finds "play, the grid stays until you let go" interesting too, but
   not worth its complexity now.
