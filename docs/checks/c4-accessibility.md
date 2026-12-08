# C4: accessibility check (better-accessibility)

Tue 8 Dec. One ranked report on the tool, run with the `better-accessibility` skill: keyboard and focus, screen-reader
names, zoom. Reduced motion is C3's: its gaps are listed at the end, none fixed. Her decisions (`docs/decisions.md`)
win; anything the skill suggests that they don't cover is an option for her, below.

## Scope and coverage

**Scope:** the whole tool, as C2 had it: Home (first run, ten videos, a card's menu, Rename, Delete, search), the New
video sheet, the editor (`/p/:id`: top bar, stage tools, size switch and its "+" menu, stickers on the film and their
shelf, player, the panel shut and with each group open, Replace's menu, a cursor's colours), full screen and the export
dialog. Not `/videos` (peel's), `/lab` or `/stickers`; they were only loaded, to see nothing broke.

**Built on C2:** C2 part two (`c2-interface-review.md`) already fixed the focus rings in forced colours, the ring's
colour, the New video sheet at 200 %, the tab order on the stage, the search's live region and the first-run film's
pause. Those were walked again here, not reported again.

**Boundary:** desktop only (D27), so 320 px reflow is out; 200 % zoom (720 × 450 CSS px) is in.

**How:** headless Chrome over CDP at 1440 × 900 and 720 × 450, `localhost:5178`, the `?data=` sets (one, worst,
empty). For each state: Chrome's accessibility tree (every control's role, name and state), a Tab walk recording what
has the focus and whether it draws a ring, each overlay opened from the keyboard and shut with Esc (where the focus
goes in and comes back), every control's size, the focused control checked against what's painted over it at 200 %,
and WCAG's text-spacing override (1.4.12) on every screen.

## Findings

Ranked, most severe first. Fixed ones say their commit; open ones are hers to call (options below).

### Keyboard and focus

| # | Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- | --- |
| 1 | HIGH | `src/tool/Preview.tsx:447` (toggleFull), `src/tool/FullScreen.tsx:81`, `src/tool/stage-tools.css:75` | Full screen takes the focus off the button and puts it nowhere. Chrome doesn't make the page behind a full-screen element inert, so the next Tab lands on the top bar's Back, Undo and the rest, drawn behind the film; Return there would leave the editor. The exit button isn't a Tab stop until then, and after 2 s still it fades (opacity 0) even with the focus on it | Fixed, `849bf10` (her call A) | A focus you can't see, on a control you can't see (2.4.7, 2.4.3). Esc, F and Space still work, so nobody is stuck. Reasoned from the code: headless Chrome refuses full screen, so this couldn't be watched |
| 2 | MEDIUM | `src/tool/Preview.tsx:819` | F toggles full screen from anywhere but a field, a menu or a dialog: on a panel header, the Time slider, a sticker tile | Fixed, `13cb885` (her call B) | A one-letter shortcut must be able to be turned off or work only where its control has the focus (2.1.4, level A). A speech-control user saying a word, or a stray F, flips the screen |
| 3 | MEDIUM | `src/pages/home-parts.tsx:46` (Sheet) | New video and Delete open with no Radix Trigger, so as they shut the focus fell to the page: the next Tab started from the top | Fixed, `2630896`: back to New video's button, or Delete's card ⋯; after a delete, the page's heading | 2.4.3 Focus Order |
| 4 | MEDIUM | `src/pages/Dashboard.tsx:350` (RenameField) | Return or Esc ended Rename and the field went with the focus in it | Fixed, `e36f2ee`: back to the card's ⋯ | 2.4.3 |
| 5 | MEDIUM | `src/tool/Editor.tsx:89`, `src/pages/Dashboard.tsx:46` | Going from Home to the editor, or back, left the focus on the page, and the title doesn't change (finding 9), so a screen reader said nothing at all about the new view | Fixed, `1b6f6ea`: the heading takes the focus once the view has loaded ("Replit", "Your videos"), with no ring. The editor's first Tab is now Undo; Back is one Shift+Tab | 2.4.3; a view change a screen-reader user can't otherwise hear |
| 6 | MEDIUM | `src/components/designme/lib/motion.tsx:198` (Tip) | A tooltip, on hover or keyboard focus, went only when the pointer or focus left | Fixed, `366707b`: Esc puts it away; whatever else Esc does still happens | 1.4.13 Content on Hover or Focus (dismissible) |
| 7 | LOW | `src/tool/Panel.tsx:1146` | At 200 %, Tab scrolled each row only just into view, where the scroll edge's pill sat on part of it (Stickers' header, Hand's tile, Green) | Fixed, `61b7e63`: 48 of scroll padding at the scroller's foot | 2.4.11 allows partly hidden; 2.4.12 asks for none. Checked: every panel Tab stop wholly in view at 720 × 450 |
| 8 | LOW | `src/tool/Preview.tsx:456` | If the browser refused full screen, the focus was left on the page | Fixed, `a4926cc`: back where it was | 2.4.3 |

### Names, roles and what's said

| # | Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- | --- |
| 9 | MEDIUM | `index.html:8` | Every view's title is "Logo Loops": Home, the editor of any video, the first run. The page itself says "project hello"; `/videos` says "Project Hello" | Fixed, `699dd43` (her call C) | 2.4.2 Page Titled: a title should say what the view is. It's also what a screen reader reads first, and what a tab or a history entry shows |
| 10 | MEDIUM | `src/pages/NewVideoDialog.tsx:305` | Empty, the logo button shows "Choose a file" but was named "Choose a logo: an SVG or PNG" | Fixed, `e3b9ec9`: "Choose a file: a logo, SVG or PNG" | 2.5.3 Label in Name (level A): "click Choose a file" found nothing |
| 11 | MEDIUM | `src/tool/Samples.tsx:52` | Replace's menu is a Radix popover, a dialog to a screen reader, with no name: "dialog" | Fixed, `d5b3029`: "Replace logo" | 4.1.2 Name, Role, Value |
| 12 | LOW | `src/pages/Dashboard.tsx:378` (DeleteSheet) | The focus starts on Delete's sheet; a screen reader heard only "Delete “Replit”?" | Fixed, `cd7e5be`: an alert dialog, described by "The video and its logo go for good. This can’t be undone." | 1.3.1; APG alert dialog |
| 13 | LOW | `src/tool/Player.tsx:102`, `UndoRedo.tsx:111`, `FullScreen.tsx:69` | Space, ⌘Z, ⇧⌘Z and F were only in tooltips, which screen readers don't read | Fixed, `15d9375`: `aria-keyshortcuts`, as the size switch's Delete had | 4.1.2 |
| 14 | LOW | `src/tool/Preview.tsx:839` | The editor had no main landmark (Home has): its landmarks were the top bar and "Video settings" | Fixed, `8c03188`: the stage is the main; same boxes, measured | 1.3.1 |

### Targets

| # | Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- | --- |
| 15 | LOW | `src/tool/size-switch.css:100` | A size's hover × answered on 22 × 28, on top of its size's button | Fixed, `315b97c`: 24 × 28, a pixel more each side, the mark where it was (475.5 across, before and after) | 2.5.8 Target Size (Minimum), 24. Every other control in the tool is 24 or more |

### Recommendations (no criterion broken)

| # | Severity | Location | What | Why left |
| --- | --- | --- | --- | --- |
| 16 | LOW | `src/components/ui/input.tsx:14` | The fields' focus mark is the fill going from #f2f2f2 to #e6e6e6, about 1.1:1, plus the caret | **Decision D.** The blinking caret meets 2.4.7; a stronger mark is AAA (2.4.13) |
| 17 | LOW | `src/tool/Panel.tsx` (group headers) | The panel's group names are h3 under the h1, with no h2 | A skipped level isn't a WCAG failure, and the names read well in a heading list. Left |

## Decisions for her

- **A. Full screen and the keyboard (finding 1).** My pick: going in, the focus goes to the exit button, inside full
  screen; Tab stays there (the film is the only other thing, and it isn't a stop); and the button stays shown while it
  has the keyboard's focus, so a pointer user sees nothing new (it already shows when the pointer moves). Coming out,
  the focus goes back where it was, as now. The other ways: the page behind is made inert while full screen is on, so
  Tab finds nothing, but the button still fades when the pointer rests; or leave it, since Esc, F and Space all work.
- **B. F for full screen (finding 2).** My pick: F works only while the focus is on the stage (the film, the player,
  the size switch, the tools above it) or on nothing (the page itself, the video's name), not in the panel, a field,
  a menu or a dialog. With a pointer nothing changes: a click on the stage leaves the focus there. The other way:
  leave it, as most video players do; the risk is speech control and a stray F.
- **C. The tab's title (finding 9).** My pick: the page's own name, "project hello" on Home, and the video's name
  first in the editor, "Replit · project hello", so tabs and history tell videos apart. The other way: keep "Logo
  Loops" as the tool's name, with the video's name in front in the editor ("Replit · Logo Loops").
- **D. The fields' focus (finding 16).** My pick: leave it: it's tldraw's field, and the caret shows where the focus is.
  The other way: the tool's ring (#5c5c5c, 2 px) round a focused field. A field takes `:focus-visible` on a click too,
  so pointer users would see it as well.

## Her calls (Tue 8 Dec)

All four as picked. A to C built, one commit each (`849bf10`, `13cb885`, `699dd43`); D left. A and B are reasoned
from the code and typechecked: headless Chrome refuses full screen, so they're for a look on main.

- **A, yes:** full screen puts the focus on the exit button; Tab stays on it; the button stays shown while it has the
  keyboard's focus (the 2 s fade only when it hasn't). Out: the focus back where it was, as now.
- **B, yes:** F works only while the focus is on the stage (film, player, size switch, the tools above it) or on
  nothing (the page, the video's name); not in the panel, a field, a menu or a dialog.
- **C, yes:** the tab says "project hello" on Home and "Replit · project hello" in the editor (the video's name,
  "Untitled" if none). `/videos` keeps its own.
- **D, yes:** left as it is.

## Reduced motion: gaps for C3 (none fixed here)

Measured with `prefers-reduced-motion: reduce` emulated in Chrome.

- **The panel's groups** open and shut with a 200 ms height animation (`accordion-down`, `accordion-up` from
  tw-animate-css, which has no reduced-motion rule): `src/tool/Panel.tsx:871`, `src/components/ui/accordion.tsx:107`.
- **The editor's film** plays on its own as the editor opens (`src/tool/Preview.tsx:326`), where the first run shows a
  still and Home's cards don't play. It has Pause and Space, so 2.2.2 is met; the skill's rule is that autoplay stops.
- **The export dialog's film** plays on its own as it opens (`src/tool/ExportDialog.tsx:491`); also has Pause.
- Everything else still running after 1.5 s with reduced motion: nothing (the editor and the first run, every
  `document.getAnimations()` checked).

## Verification

**Passed** (after the fixes; harness in the scratchpad, not committed):

- **Names:** 0 interactive nodes without a name on Home, the first run, the editor (every group open), Replace's
  menu, Export, New video, Delete, the card menu. (Chrome's tree shows `valuetext` empty for every slider, even a
  bare test page's; the DOM's `aria-valuetext` is right, "2.9 of 9.0 seconds", so that's the harness.)
- **Focus:** every Tab stop on Home (10 videos), the editor shut and each group open, Export, New video and Delete
  draws a ring; the ringless stops (the cards, the panel's headers, Pause) draw it on a part inside, seen in
  screenshots. Every overlay opened from the keyboard puts the focus inside and gives it back on Esc: Export, the
  "+" menu, Replace, the card menu, New video, Rename, Delete.
- **Keyboard paths for pointer actions:** the stickers on the film have the panel's Stickers group; Size and Time
  take arrows; a size is removed with Delete; a logo drop has Replace and New video's button; a cursor's colours open
  from the name or the chip and take arrows, Home, End and Esc.
- **Errors:** New video's empty Create video marks both fields `aria-invalid`, says why under each and puts the focus
  on the first; the logo's red line is an alert.
- **Zoom:** at 720 × 450 every Tab stop in the editor (each group open) and Home is wholly in view and unpainted-over
  (bar the dev-only data switch); C2 fixed the rest of 200 %.
- **Text spacing (1.4.12):** line height 1.5, letters 0.12 em, words 0.16 em, paragraphs 2 em on Home, the editor
  (Cursors, Use case, Stickers open), Export and New video: no text cut, seen in screenshots.
- **Targets (2.5.8):** every control 24 × 24 or more after fix 15 (the logo-size knob is 2 × 16 but its whole track
  answers).
- Typecheck and build pass; `/`, `/p/:id`, `/lab`, `/stickers`, `/videos` load with no console errors.

**Not verified:**

- A real screen reader (VoiceOver): names, roles and states came from Chrome's accessibility tree, not speech.
- A real full screen: headless Chrome refuses it, and the Chrome extension wasn't connected. Finding 1 is reasoned
  from the code.
- Windows high contrast (C2 emulated forced colours) and an iPad (D27 gives it the full page).
- Contrast: measured by C2; nothing here changed a colour.

## Seen on the way (not the tool)

- `/lab` has one slider with no name.

## Verdict

**Block:** one HIGH open (1), with two MEDIUM (2, 9): all three wait on her decisions A to C. Twelve fixed, one commit
each, none visible at 1440 × 900.
