# The Videos page: build plan

Written Mon 7 Dec 2026, from the Figma sections **"Videos · the logo switcher"**
(238:1164), **"Videos, round 3"**
(228:1164) and **"Videos · her four
comments"** (216:1164). She approved the
logo switcher the same day ("this figma looks good"). **One task per session:** build it, show it at a localhost link
(5175), take her notes, commit, then clear.

## What we're building

The page tldraw opens from her link, at `/videos`. It has no top bar. The grey stage takes the left of the window and
a 320 px rail is docked on the right, as in the editor.

- **The rail:** a two-tab switch at the top ("Selected", "Behind the scenes"), a hairline, then cards stacked one under
  another (280 wide, a 280 × 158 picture, a 32 px name row; the picked card is white and Medium). Selected lists the
  two films the tool makes: Recommended and Calm. Behind the scenes has three groups, each under a 48 px header with a
  hairline between them: Not chosen (Snap open, Pull it in, Recommended B), Made on the way (Sticker sheet) and What's
  next (Art direction). The rail's body scrolls under the tabs.
- **A film picked:** the ratio switch at the film's left edge and the logo switcher at its right edge, on one row.
  Under them the film (880 × 495 at 1440 × 900), the editor's player pill, then a title and a few lines of text,
  left-aligned with the film. The logo switcher swaps the film's logo for any of the 18 samples, and the pick stays
  when you change film or tab.
- **A sheet picked:** the stage shows a long page that scrolls (880 wide, 40 from the top, corners 4, a faint paper
  shadow). The sticker sheet is light; the art direction is dark (#444) and opens with her vision, then the credited
  photos.

**Not in this plan:** the "+" for more sizes and Custom size (those are the editor's, and Custom size is cut), an upload
on this page (your own logo is the tool's job), and anything not drawn in the Figma.

## How it connects to the rest

- **Built here, merged into main later.** The page is built in Hello-stickers on `stickers`, in its own folder
  (`src/videos/`), while the inkwell session builds the editor on `main`. When it's done, `stickers` is merged into
  `main` the way f95b9a4 was (a trial merge in a throwaway copy, a typecheck, then a plain merge, nothing rewritten),
  with her yes at that time. It has to be in `main` before she submits, since the site deploys from `main`.
- **Connect, don't copy.** The films are drawn by the lab's own code (`films.ts`, `render.ts`), the same as the tool's.
  The sticker sheet is drawn by the sticker code (`src/stickers/`). The player, the ratio switch, the tooltip, the theme
  and the card loops are the editor's own parts (T1–T6), used as they are.
- **Shared files are touched as little as possible**, so the merge stays clean. These are the only ones, each change
  small and adding something without changing what the tool does today:

| File | Change | Why |
|---|---|---|
| `src/main.tsx` | the `/videos` route (one import, one line) | the page's address |
| `src/tool/tool.css` | `@source '../videos';` | Tailwind only makes the classes it finds in the folders it's told about |
| `src/lib/render.ts` | `renderFrame` takes an optional film (default: the scene's, as today) | the films not chosen aren't in the tool's list, so `filmOf` would draw Recommended instead |
| `src/tool/FilmLoop.tsx` | optional film, width and height (defaults: today's 138 × 78) | the rail's cards are the Style cards' loop, bigger |
| `src/lib/samples.ts` | "BlackRock" and "GenioLearn" written as `brands.ts` writes them | the names come from the file names ("Blackrock"); this fixes the tool's New video dialog too |

- Any new part the page needs (the logo menu's popover) is written in `src/videos/`, using Radix (already installed),
  so it can't collide with a file inkwell adds to `src/components/ui/`.
- **All the page's words go in one file**, `src/videos/words.ts`: the titles, the text under each film and her vision.
  Where her words aren't written yet, it holds a bracketed placeholder, so she can change any of them in one place.

## The tasks

Each task lists its Figma nodes (read each one with `get_design_context` before building it), what's built, and when
it's done. Size: S = under an hour, M = a session, L = a long session.

**V1 · The page's frame and the film (M)** · 238:1167 (L1), 228:1213 (a film not chosen), 238:1271 (L5, 9:16)
- `/videos` inside `<ToolScope>`: the stage and the 320 rail, full height, no top bar. The tabs (designme's
  SegmentedControl) and the hairline; the rail's body is empty until V3.
- The stage, top to bottom: the ratio switch (16:9, 1:1, 9:16, 4:3, the editor's order) at the film's left edge; the
  film; the player pill (`Player`, as it is); the title (Semibold 16 on 24) over its text (Regular 13 on 20), ink,
  600 wide, left-aligned with the film. At 9:16 the switch keeps to the 16:9 film's edges and the film sits centred.
- Plays any of the five films with the Google sample, with Space to play and pause.
- Done when: at 1440 × 900 it lines up with 238:1167 side by side (the switch at y 84, the film at y 140, the pill at
  y 659), and the five films each play.

**V2 · The logo switcher (M)** · 238:1322 (hover), 238:1349 (open, menu 238:1376), 238:1574 (focus), 238:1220 (Walter
P Moore)
- The button ("Logo" grey, the name ink, the chevron), its right edge on the film's right edge; #f2f2f2, #e6e6e6 on
  hover and while open, the tool's focus ring.
- The menu 4 below it, right edges lined up: all 18 samples A to Z, 3 across, tiles 104 × 56, each logo in ink fitted
  in 76 × 24 (so white-only logos like Aries and Snaptrude still show), the picked tile #e6e6e6, hover #f2f2f2. Arrow
  keys move through the grid, Return picks, Esc shuts it and hands focus back.
- Picking one redraws the film (and, from V3, the rail's cards) with that logo, and the customer's own colour and use.
- Done when: L1–L6 match side by side, and the longest name (Walter P Moore) fits.

**V3 · The rail's cards (M)** · rails of 216:1165, 216:1206, 216:1268, 228:1213
- The cards on the grey track: 280 wide, the film's loop as the picture (the Style cards' 1.6× crop, still at rest,
  playing only under the pointer), the name row. Selected: Recommended (with its badge), Calm. Behind the scenes: the
  three groups and their headers.
- One card picked at a time across both tabs; the keyboard moves through the cards; the picked one shows on the
  stage.
- The Sticker sheet's and Art direction's pictures are the top of each sheet (stills until V4 and V5 make them).
- Done when: both tabs line up with the Figma's rails, and the body scrolls under the tabs.
- **Her picked and hover look (7 Dec, night), in place of rail A's ink bar:** the picked card sits on a blue sheet
  (tldraw's selection blue, `hsl(214, 84%, 56%)`, 6 wider all round, corners 10); every name bar stays grey. A new
  pick slides the sheet to it behind the cards between (450 ms); a pick from the other tab brings it in from the
  rail's right edge. A card under the pointer rises 4 with tldraw's shadow-2 (200 ms). CSS transitions, no GSAP
  needed. Reduced motion: the sheet jumps, the card takes the shadow without rising.
  **Her notes on it (7 Dec, night):** the blue too harsh, lighter; the shadow far too harsh, use the sheets' paper
  shadow; from the other tab, the sheet comes from that tab's side (on Selected from the right, on Behind the scenes
  from the left). Built as the new start (tldraw's light blue `#4ba1f1`, the paper shadow, "Tab's side"), all in
  `src/videos/cardLook.ts` (CARD_LOOK), with a floating **card lab** (`CardLab.tsx`, dev server only) to try colour,
  strength, inset, the slide's time and ease, where it comes from, and the lift's shadow and rise. Her pick from the
  lab becomes CARD_LOOK; the lab can stay (it never ships) or go, her call.
  **Locked (7 Dec, night), her values from the lab:** the sheet tldraw's selection blue `#3182ed` at 35%, 6 past the
  card; the slide 450 ms "in and out" (`cubic-bezier(0.77, 0, 0.175, 1)`); from the other tab's side; the lift 4 with
  tldraw's shadow-2. Now plain constants in Rail.tsx and videos.css; the lab and `cardLook.ts` are gone (in `5c20245`
  if she wants them back).

**V4 · The sticker sheet (M)** · 216:1268 (V3)
- The stage becomes a page that scrolls: the sheet 880 wide, 40 from the top and 40 past its end, corners 4, the paper
  shadow (y 1 blur 2 at 6% and y 4 blur 12 at 4%). No switch, player or text under it.
- The sheet is drawn by the sticker code (question 2 decides what's on it).
- Done when: it matches 216:1268 side by side and the rail's picture is the sheet's real top.

**V5 · Art direction (M–L)** · 228:1281 (her vision, 228:1331), 216:1314 (scrolled), 49:365 (the photos)
- The dark sheet (#444, corners 4, the paper shadow), in Inter as in the Figma: "What's next", the heading "Canvases
  have always been versatile", her proposal line, her brand paragraph, her vision, a hairline, the images' note, then
  the canvases in their groups (Claude's six, Hands, …), each pair with its credit as a real link (author, licence,
  source) from `sakshi-assets/hello/canvases-board-credits.md`.
- The photos are committed with the page (her call, 7 Dec), in `public/videos/art-direction/`, each saved at twice
  the size it shows and compressed. **Built (V5):** the Cosmos set (76:2, her answer to question 3) with its own
  credits (`sakshi-assets/hello/canvases-cosmos-credits.md`) and its own note; 88 photos at 320 tall (160 on the
  sheet), WebP 80: 1.5 MB in all, loaded as you scroll.
- Done when: it matches 228:1281 and 216:1314 side by side, every credit links to its source, and the photos load as
  you scroll (not all at once).
- **Her copy and groups (7 Dec, `dd00593`):** the heading is "An art-directed cut" (the "What's next" label over it
  stays), then her four paragraphs as written (her Notion "Plan, next steps and parked ideas", "Use the copy as
  written"); no proposal line and nothing about branding ("This is about just the video"); one caption per pair stays.
  "Claude's six" is gone: kolam and the sticky-note wall dropped, the chalkboard in the sticky notes' place, the book
  margin to Where thinking happens, the stencils to Walls and stone, the water calligraphy to Made to vanish, the
  napkin to Home (so the rail card's napkin, `8819596`, stays credited). 42 pairs in seven groups. Open: new group
  names that point to the use cases (her ask; Claude's suggestions went to her in chat).

**V5b · The BTS stage line (S–M)** · 307:2042 (the design session's handoff to this session: G `307:2048`, L
`307:2074`, the shared calls `307:2099`)
- Under each dropped video's player pill on Behind the scenes: its title, the reason it was dropped (her words, the
  `[Why it was dropped…]` slots in words.ts), then a small line of five stages, the same for every video: Idea,
  Direction, Building, Refining, Polish. It reads "got this far, then dropped", not "step 3, go to the next". The
  line spans the pill's 530 (points at 0, 132.5, 265, 397.5, 530), names Regular 12 on 16 (Idea left-aligned, Polish
  right-aligned, the rest centred), reached stages and the line ink #0a0a0a, the rest grey #8c8c8c; tldraw's name tag
  in ink, "Dropped here" (white Inter 12, padding 3 / 6, radius 6), its left edge on the stop.
- Two options, hers to pick: **G**, a 1 px hairline to the stop with a 1 × 6 tick up at each stage reached, the tag on
  the last tick, names 8 under; or **L**, a 2 px ink line to the stop, a 2 px stop bar from the tag to 5 under the
  line, then a 1 px grey dotted line (2 on, 4 off) from 7 past the stop to Polish, names 11 under.
- Not interactive anywhere (no pointer change, hover or focus). For screen readers one sentence instead of the
  drawing: "Snap open got as far as Building."
- Each dropped video needs two facts from her: the stage it stopped at, and the reason. The stages go in words.ts with
  the reasons.
- Done when: it matches her pick (G or L) side by side at 1440 × 900, for every dropped video, at every ratio.

**V6 · Checks, then the merge (M)** · everything above
- Keyboard and focus through the whole page, screen-reader names (the tabs, the cards, the menu, the player), reduced
  motion (films still, cards still).
- Worst cases: every sample logo on every film, a long name, a slow network for the photos, a small window.
- The lab, the stickers page and the tool unchanged; `npm run build` passes.
- Then the merge into `main`, with her yes: the trial merge first, the typecheck and the build on the result, then the
  plain merge. Pushing still waits for her yes too.

## What's left (7 Dec, evening: her Notion pages read through)

From "Art Direction Polish" (her tracking page for this side), "Plan, next steps and parked ideas" (her hand-in plan)
and "tldraw take-home". The videos side is called **Project Hello** (her name; the tab title on `/videos`).

Hers to give:
- **The Google Drive link** for "here" in the desktop-only message (`DESKTOP_ONLY.href` in words.ts). It comes last
  (her word, 7 Dec night): the films get polished first, then exported. She'll bring it; don't ask.
- ~~**Under the fold:** on a laptop-height window the text and the stage line sit below the window's edge.~~
  **Answered (7 Dec, night):** don't shrink the film; move the whole column up and halve the stage line's space.
  Built `db8e420`: the column starts 40 from the top (the sticker sheet's switch), the stage line 20 under the text;
  everything shows at 760, 800 and 900 tall.

**V6 checks, done (7 Dec, night),** after merging main in (`ac21793`):
- **Every sample logo on every film:** 18 logos × 5 films × 4 ratios, at two of each film's logo moments (720 stills,
  looked at as grids): every logo draws, none clipped or spilling, Walter P Moore's long name and BlackRock's wide
  mark included. The samples have no truly tall mark (the most compact are Walter P Moore and Baidu, about 3:1).
- **Keyboard and names:** Tab goes ratio, logo, time, play, the rail's tab, the picked card; arrows move through the
  cards and Space picks (the sheet follows); the sticker sheet's material switch and the art direction's credit
  links are reached too. Every stop has a name and a visible focus ring.
- **Reduced motion:** the cards stay on their stills and the sheet jumps (as built); the film played by itself, so
  now it opens paused on its card's still and plays only when asked (fixed in V6).
- **Slow network:** the art direction photos hold their boxes (no layout shift); the page's first frame drew the
  stage at zero width, the text a word to a line, for about a quarter second on every load and every return from a
  sheet, on any network: now measured before the first paint (fixed in V6).
- **Small windows:** under 1024 her message; 1024 × 640 and 1280 × 720 fit with nothing cut and no sideways scroll.
- **The lab, the stickers page and the tool:** load clean; the branch's changes to shared code add only optional
  arguments that default to the old behaviour. Typecheck and build pass.

**Merged into main (7 Dec, night, her yes):** main merged into stickers first (`0366a2b`, its one conflict in the
shared `src/lib/render.ts` resolved there: both the page's `film` argument and main's Cursors lift kept), then
stickers into main with no conflict (`395a3b7`, a merge commit). Main's tree is stickers' tree; /videos, /, /lab and
/stickers load clean on main's dev server. Main's push to `private` is the main session's (inkwell's).

**V7, the whole check pass on the Videos page (7 Dec, late night; her ask: "you take care of the video part", every
check here, so that once it's done she only has the films to think about; the films' polish is inkwell's, her call).**
Main merged in first (`36b17a1`, tool files only). Run in headless Chrome (the extension wasn't connected) from the
page's own code, at 1x:
- **Browser:** /videos, /lab, / and /stickers load with no errors and no sideways scroll. The only 404 is
  `favicon.ico`: the site has none (whole site, not the page's).
- **Every logo on every film:** 18 logos × 5 films × 4 ratios, at each film's two logo moments (found by drawing each
  film with and without a logo, 60 points a loop) plus the openings (the colour block, at 0.33 of the loop): every
  logo draws, none clipped. For the films' polish (inkwell's): in Recommended's 9:16 the colour tile is tall and
  narrow, so wide logos (Walter P Moore, BlackRock) come out small.
- **Code review** (13 findings, checked one by one) and **hygiene** (reuse, simplification, efficiency, altitude).
  Fixed, none visible at the sizes she designed: the stage line takes the pill's width (on a laptop's 625 tall
  window it stuck out 47 past the pill); a logo that fails to load sends the switcher back to the logo on screen
  (it named a logo the film wasn't showing, and couldn't be picked again); a sticker sheet bake that fails isn't kept,
  and passing through the materials bakes only the one on screen in every frame; dragged stickers stay where they
  were left after a visit to a film (as the sheet's comment promised); the sheet measures before its first paint (no
  bare frame); Space clicks only where it plays or presses (it clicked on the sheets, where it only scrolls); a paused
  film isn't redrawn every frame (0 draws in 2 s, was about 120); the art direction's widest pairs shrink to fit a
  1024 window (512 in a 426 sheet ran past it); a hidden h1 (Project Hello) and h2 (Sticker sheet) for screen
  readers; the logo button says it opens a dialog, as it does. Hygiene: kit's TAU, clamp, makeCanvas and shuffle (the
  same order), the shared reduced-motion check, one copy of the drag state, the stickers' order kept between frames,
  the stage line memoised, Space's rule handed from the stage to the click sound (`listenForSpace`).
- **Motion, on the production build:** 60 fps throughout (film, hover, ratio, logo menu, tabs, sheet slide, sticker
  sweep and drag, art direction scroll). One hitch left, below.
- **Keyboard, reduced motion, small windows:** as V6 (the pause button's ring is on its icon); 1024 × 640,
  1280 × 720, 1366 × 625 and 1440 × 900 fit with nothing cut.

Hers to decide (V7):
- **The first click freezes the page** for about 0.4 s in a browser that hasn't played sound yet (420 ms measured in
  a real Chrome window, 1 ms after): `new AudioContext()` opens the audio device on the main thread. Claude's
  suggestion: play the click through an audio element, her tuned sound rendered once offline (the press then blocks
  0.1 ms, the sound starts 3 ms after it). Making the context at load instead moves the freeze into loading (1.1 s).
- **iPads in landscape** (1133–1366 wide) get the full page, not her desktop-only message; touch can't hover the
  cards or drag the stickers. Suggestion: show the message to any device without a fine pointer that hovers.
- Left as they are (would change behaviour): the 18 prepared logos and every baked material are kept for the visit
  (so a pick swaps in at once); the background warm-up's timing (shared logo code).

Her answers (V7, 7 Dec night):
- **No click sound on the page** (not worth its first-press freeze): `useClickSound` and `listenForSpace` come off the Videos
  page, so the first-click freeze goes with it. Then, her word: the code and files go too (`click-sound.ts`,
  `ClickTuner.tsx`, the parked `TuneStart.tsx`, `public/sounds/uisfx/`); nothing else used them. They reach main
  with the next merge of `stickers` into it.
- **iPads keep the full page**, no desktop-only message. The rail's hover only plays a card's preview and lifts it;
  a tap picks, so touch loses nothing.
- **Stickers drag by touch** ("they should be able to"). The drag was pointer events already, but the browser took a
  finger as a scroll and cancelled it (measured: one `pointercancel`, the sticker moved 17 of 43 px). Now a touch
  that lands on a sticker isn't a scroll (a plain non-passive `touchstart`), one between stickers still scrolls the
  sheet, and only the first finger drags. Checked in headless Chrome as an iPad held sideways (1180 × 820, touch
  only): a 50 × 25 px finger drag moves the sticker 43 × 25 (its cell's edge stops the rest), no scroll, no cancel;
  a swipe between stickers scrolls 130 px and leaves them where they are.

**The editor's play and pause, on the page's player** (her ask, 7 Dec night: "main has a few play/pause interactions
for the video player"). The player is the editor's own (`src/tool/Player.tsx`), so its button already came with it,
and Space was here since V1. What main added in the stage, not the player, comes here too (main's N7): a left press
anywhere on the film plays and pauses it, on the press, so a pause stops on the frame pressed, with no pointer change
over the film; and a pause reaches the drawing loop at once (`changePlaying`), so the button and Space also stop on the
frame asked, not the next. The marks on the track (N12) are the editor's panel groups and stay there. Ours: a finger
plays and pauses on the tap, not the press, since a swipe on the film scrolls the stage on a short window. Checked in
headless Chrome: a click pauses with the frame unchanged 0.6 s later and plays on the next; a right press does
nothing; Space and the button still toggle; a finger tap toggles, and a swipe up from the film scrolls the stage
(68 px) with the film still playing.

**The skills review** (7 Dec night, her OK: "okay go on"). Report only; nothing built until she picks. `better-interface`
(all six domains) and `gestures` ran on `/videos`; `review-animations` is hers to start (`/review-animations`). Judged
against her Figma frames, this plan and `taste/tldraw/`: whatever would change those is listed apart, not proposed.
Clear: keyboard (every stop named, focus visible, in four views), headings and landmarks, the faces loaded for every
weight used, tabular figures on the time, reduced motion on every move, no `transition: all` or stray `will-change`.
Found, most important first:
1. High. Behind the scenes' list hints at nothing past its bottom edge at 1920 × 1080, 1728 × 1117, 1280 × 800 and
   1180 × 820 (an iPad held sideways): the edge lands in a gap between groups, a hairline only, and macOS hides the
   scrollbar, so the Art direction card (and at the last two, the Sticker sheet) goes unseen. Suggestion: a faint fade
   at the rail's bottom while more is below.
2. High. The Others note (`text-muted-foreground`, #737373, on the stage's #d9d9d9) is 3.36:1, under 4.5:1.
3. High. The art direction's images note (`text-white/50` on #444) is 3.81:1; at 60%, as the credits, 4.71:1.
4. High. If the opening logo fails to load, the stage shows "The Google sample could not be loaded." and no way on.
5. High (by the rules). The sticker drag has no keyboard path (WCAG 2.1.1); nothing else depends on it.
6. Medium. The sweep's 10 s loop has no pause on screen (2.2.2); reduced motion stops it.
7. Medium. 64 of the 85 photos take their pair's caption as their alt, so it's heard three times.
8. Low. The rail's list has no `overscroll-behavior: contain`.
9. Low. The photos on #444 have no faint edge (1 px white at 10%, inset).
Gestures: the drag is 1:1, re-renders nothing, the lift retargets mid-way, no momentum (right for placing); one option,
resistance near the cell's edge instead of a hard stop, still inside the cell.
Apart, as they'd change her design: the stage line's unreached names (#8c8c8c, 2.38:1, 307:2042); main's shared grey
labels on the controls (4.24:1, tldraw's look); film texts and art direction paragraphs past 75 characters a line (her
widths); 200% zoom on a laptop shows the desktop-only message (her call).

Her picks (8 Dec), built after merging main in (`a0e1f53`, no conflict):
1. **An accordion for Behind the scenes** (her idea: the groups have headings), in her order: What's next, Not chosen,
   Made on the way. The editor's own (`components/ui/accordion.tsx`: 48 headers, chevrons, hairlines, one open at a
   time, shadcn's opening, 8 to the first card); each group's cards their own ToggleGroup, so Tab reaches every header.
   Opens on the picked card's group, else What's next. Measured at 1440 × 820: all three headers and the Art direction
   card show on arrival; with Not chosen open (731 tall) Made on the way's header sits under the edge until it's shut.
   With reduced motion, a group opens at once (videos.css; the editor's accordion has no rule of its own).
2. **The Others note in ink** (was 3.36:1).
3. **The images' note at white 60%** (4.71:1).
4. **An empty state with Reload** (`LoadFailed`, VideosPage.tsx): the desktop message's layout, Claude's words in
   `LOAD_FAILED` (words.ts), hers to change; the editor's main button reloads the page. Rarer than the review said:
   Google's logo is inlined in the page's code, so only the fonts or the logo's drawing failing reaches it.
5. **Not doing: moving stickers by keyboard.** Her call: the sheet is a playground, not part of the submission.
6. **Not doing: a pause for the sweep.** Small, and reduced motion stops it; another material has no sweep.
7. **Fixed:** a photo with no note of its own has an empty alt; its pair's caption names it (64 of 84).
8. **Fixed:** the rail's list has `overscroll-behavior: contain`.
9. **Not doing: an edge on the photos.** Her call: dark edges melting into the sheet is "a feature, not a bug".

And from the "apart" list:
- **The stage line's unreached names** go to #5f5f5f, the lightest grey at 4.5:1 on the stage (4.52:1; was #8c8c8c).
- **Under 75 characters a line on the art direction:** her second and third paragraphs are one (her ask, "so it reads
  like one paragraph, and then ending with one line"), and the words' column is 500 wide (was 640, about 95 a line):
  her paragraphs now run 75 or fewer. Her closing line no longer fits one line at that width: it splits in two even
  halves (`text-wrap: balance`) rather than leave "on their own." alone. The note shares the column.
- **The film texts under each film stay as they are** (her no, 8 Dec), about 90 a line at the pill's 530.
- **Grey words on grey fields, everywhere** (her call, 8 Dec: "keep it consistent"): #737373 on #f2f2f2 is 4.24:1;
  they take main's `--field-label` #5c5c5c (5.97:1), made for this. The page's own part done here: the word "Logo"
  on the logo button (its chevron keeps the lighter grey, as the tool's chevrons: an icon needs 3:1). The shared
  parts are the tool's (inkwell's), to be done on main and merged in: the switches' unpicked names (designme.css,
  so the ratios, the rail's tabs and the sticker sheet's materials), the toggles' grey names and the cards' name bars
  (toggle.tsx, so the tool's Style cards and this rail's card names), the player's film length (Player.tsx) and the
  fields' placeholders (input.tsx).
- **200% zoom, answered (8 Dec, her pick of the common practice):** the message is decided by the device, not the
  window. A computer (any mouse or trackpad, `any-pointer: fine`) always gets the page; under 1024 wide, or zoomed in,
  the page keeps 1024 and scrolls sideways (its own wrapper's scroll, so nothing scrolls down). Touch-only devices get
  the page from 1024 wide (an iPad held sideways) and her message under it. Checked in headless Chrome: a laptop at
  200% (720 × 450) gets the page, 1024 wide, scrolling sideways; 1440 × 820 and 1024 × 640 don't scroll; a phone
  (390 × 844) and an iPad upright (820 × 1180) get the message; an iPad sideways (1180 × 820) gets the page.

Claude's, before the merge (V6):
- **The checks** as listed in V6, plus her hand-in checklist's logo cases on the page's switcher: a colour logo on
  white, very wide and very tall marks, long names (Walter P Moore). Roam isn't in the samples (her call, 6 Dec).
- **Her deadline:** due Tuesday 8 Dec, end of day; she aims to be deployed by Tuesday afternoon. So V6 and the merge
  into main (her yes) land by Tuesday morning.

At deploy (**inkwell's**, her call 7 Dec night: the Vercel connection and `vercel.json` are done from main; this
session stays off it):
- **`/videos` must open from a direct link.** The repo has no `vercel.json`; a Vite single-page app on Vercel needs a
  rewrite of every path to `index.html`, or `/videos` (and `/lab`, `/stickers`) 404 when opened directly. The same
  file can add an `X-Robots-Tag: noindex` header on `/videos` for crawlers that don't run JS.
- **The README never links `/videos`** (her hand-in plan). Checked 7 Dec: it doesn't; keep it so at the merge.

Lands here through shared code (no task, a recheck):
- **The films' polish** (her plan's "Polish, after the tool is built": tiles slide out from behind, "Welcome to
  tldraw" from fully outside the tile, the reverse-peel sticker drop, Recommended's end blur, the edge bend, 9:16's
  phone UI) is made in the lab's films, so the page shows it once main is merged in. After it lands: recheck every
  film on the page at every ratio, and recapture the Sticker sheet card's still if the stickers' look changed.
- ~~**The tool still says "Calm"** on its Style card (`src/tool/Panel.tsx`, inkwell's); this page says Lite.~~
  **Done on main** (`ac21793`, Tool N15), merged into stickers 7 Dec night.

Parked (hers, 7 Dec): Behind the scenes keeps its three dropped films; more may come later if there's time.

**V8 · Two more in Not chosen (her call, Tue 8 Dec; built on `export`, the "quick" session, while this one was idle).**
Ideas 1 and 2 of the "quill" session (canvas-drawn, dropped 6 Dec), as the videos saved then in sakshi-assets
`hello/not-chosen/`, not live code (nothing from the `ideas` branch). Her picks: idea 1 round 4, the construction
drawing ending in a zoom out ("Built on guides"); idea 2 round 4c, the mask on a spring, one at a time ("A canvas full
of work"). In the player, as the films are (pill, title, text, stage line); both switches **locked** on them (her
call), dimmed to 50% as the editor's dimmed Export, with one note on hover and focus (`SAVED_WORDS`). Titles, texts,
stages and the note are Claude's drafts, hers to change. Her order for Not chosen: Canvas in canvas, Pull it in, A
splash of colour, A canvas full of work, Built on guides. Her edit to A splash of colour: "Nothing wrong with the
video". Not chosen open is now taller than a laptop's window; the list scrolls.

## Claude's readings, to check with her as they're built

- The ratio switch reads 16:9, 1:1, 9:16, 4:3, the editor's order (the Figma's Videos frames still show 4:3 before
  9:16). Taken from her "this is good" on round 3; she didn't object when it was said.
- The rail's cards play only under the pointer, as the Style cards do (her note on those, 7 Dec), not all the time.
- The page opens on Selected, with Recommended picked and the Google logo.
- The sticker sheet's material switch (V4) sits where the sheet's top was, 40 from the top at its left edge, and the
  sheet 24 under it (96), as the ratio switch sits over the film; it opens on Digital and keeps the pick, as the logo.

## Questions for her, one at a time, as the tasks reach them

1. ~~**Before V1:** should the page's choices go in its address (`/videos?film=snap&logo=replit`), so a link can open
   on a given film or sheet?~~ **Answered:** no, not needed; every link opens on Recommended (7 Dec).
2. ~~**Before V4:** what's on the sticker sheet? The Figma's stand-in is Frame 5's "Digital · Shantell Sans" (every
   sticker, a section per phrase). The sticker code can draw it live, with the light sweeping across as on `/stickers`,
   or as a still. Which phrases and which materials (Digital, Paper, Aluminium, Foil)?~~ **Answered (7 Dec):** one
   phrase ("Build on top"), live with the light sweeping, Shantell Sans, and a switch at the top for the four
   materials ("a long list would be a bad idea but also don't want to hide").
3. ~~**Before V5:** which art direction? The open-licence canvases (49:365, 88 photos, the stand-in), the Cosmos set
   (76:2, 88 photos, the editorial look), or both, one after the other?~~ **Answered (7 Dec):** the Cosmos set
   (76:2) only.
4. ~~**Before V6:** narrow windows and phones aren't designed. Claude's suggestion: under about 900 px wide, the rail goes
   under the stage, the same parts stacked, with nothing new drawn. Or leave it desktop-only?~~ **Answered (7 Dec):**
   desktop-only. Under desktop size, a message saying it's an interactive tool built for desktop (her idea; its words
   and the width it starts at are hers to settle in V6). A phone layout is a question for after the submission.
   **Built 7 Dec:** her words, "This is an interactive tool built for desktop. Please visit it from a desktop. In the
   meantime you can see some video examples here", "here" to her Google Drive of videos (link to come), under 1024
   wide (Claude's call); `src/videos/DesktopOnly.tsx`. A responsive version: not doing it (her call: not
   before the submission).
5. **Any time before V6:** her words, all in `src/videos/words.ts`: the text under Recommended (Claude's draft from her
   Option D notes is there) and under Calm, why each of the three films wasn't chosen, and her vision for the art
   direction (**answered 7 Dec:** her four paragraphs, `dd00593`; and her copy for the three not chosen, with two new
   names: Snap open is now "A splash of colour", Recommended B "Canvas in canvas", Pull it in keeps its name).
6. **Before V5b:** the stage line, G or L (307:2042); and for each dropped video (A splash of colour, Pull it in,
   Canvas in canvas), the stage it stopped at: Idea, Direction, Building, Refining or Polish. **Built both, with a
   G / L switch (`8dedf25`), her ask to compare. Answered (7 Dec): G, with 40 above it (`7234474`); her stage names
   Idea, Sketch, Blocking, Timing, Polish; A splash of colour and Canvas in canvas stopped at Timing, Pull it in at
   Blocking.**
7. ~~**Any time before V6:** the art direction's group names, if she wants them to point to the use cases.~~
   **Answered (7 Dec, `7e72c0e`):** For leaving your mark, For working things out, For keeping a record, For memory,
   For the kitchen table, For a story on the move, For marking a place.
8. **Calm is now Lite** (her name, 7 Dec, `Videos: Calm is now Lite`). The tool's Style card (inkwell's) still says
   Calm. **Her words for Recommended and Lite** landed the same night (Notion, locked), with "the logo" in Pull it
   in's text; every placeholder in words.ts is now hers but the Google Drive link.
