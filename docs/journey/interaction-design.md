# Journey: interaction design

How the tool and the films page came to be. Each part is the problem, my research, my solution. The calls are
collected in [decisions.md](../decisions.md); the other journeys are [motion design](motion-design.md) and
[engineering](engineering.md). Dates are December 2026.

## My interaction model

Editing jumps the film to the moment that thing is on screen, and the edit shows live on
the film, the way tldraw shows it. Marks on the timeline show those moments. One group is open at a time. There is no
save: every change keeps itself, so Export is the only action. The detail is in D35 to D41.

## 1. Who uses it, and for what (4 to 5 Dec)

**Problem.** Steve's prototype had a dashboard, an editor with a control for everything (motion, background, finish,
caption) and a working export in the browser.

**Research.** The people using it are in sales and marketing, not design. A welcome post is: a new customer, their
logo in, a look at every size, export. They don't need a finish or a motion curve. They need the logo to look right
at every size without thinking about it.

**Solution.** Every style looks finished with no edits, and the panel holds only what's worth changing (D3, D30). I
kept the prototype's plumbing (browser export, videos kept in the browser) and rethought the rest.

## 2. The flow before the look (7 Dec)

- **Two links.** One repo serves both: the tool at `/`, the films at `/videos`, so a reviewer goes straight to either
  (D25).
- **The flow.** Home, a new video (a name, then its logo), the editor, then Export. No save button: every change is
  saved a moment after it's made, so Export is the only action.
- **Figma first** (D28). The look was designed before anything was built, so every screen and state was decided
  before code.

## 3. Finding the look, in Figma (6 to 7 Dec)

Each round solved one problem.

- **Clean, not dark.** A dark first round showed that what I wanted from my references was how clean they were. And
  the tool shouldn't look like a canvas app.
- **Logo first.** Home with a big "Create a new video" first, and a new video that asks for its logo before anything
  else.
- **One player, no cards in the panel.** The player became a small floating bar under the film; cards inside the
  panel added edges and no order.
- **What the panel isn't.** A round built from a full component kit showed what to avoid: rounded corners, floating
  parts, strokes that do no work. Inputs must look like inputs.
- **The panel's content.** The order of the groups, one open at a time, the value shown when shut, Reset per group,
  the words, and limits on every field.
- **Hierarchy.** Everything sat at one level and one grey: it felt flat and busy. From Figma's own design panel I took
  the principles: groups own their actions, one hairline between groups is the only line, three levels of type, one
  rhythm (D31). Export became a sheet rising from the panel's foot, so the eye stays put.
- **Spacing.** Everything on one 4 px scale, and the stickers down to three controls.
- **Style as cards.** With two styles left, Style became two big cards with pictures cropped close to the action
  (D34).
- **The small things.** Twelve cursor colours became seven (D38); long names are cut in the middle, so a file name
  still says it's an SVG; the logo is one big tile you replace by dropping a file on it; Size became one field with
  10% steps (D37).

## 4. My briefs, and the handoffs I directed

Each one decided something before it was built:

- **The mood board brief:** two poles, quiet and loud, and flexible systems, because the template changes every time.
- **The side panel brief:** the groups, their order, their words, and a limit on every field.
- **The interaction brief:** every group jumps the film to its moment, and shows what's being edited on the film.
- **The final handoff:** every screen and state of the editor, the target for each build task.
- **The polish handoff:** the Style cards' name bar, the logo as a tile, Size as a field, the cursor colour tiles.
- **The timeline marks handoff:** four looks for the marks, to try on the live tool.
- **The sticker brief and handoff:** one list of sticker places; "Welcome to tldraw" locked, Recommended's three grid
  stickers swappable, Lite's extra sticker dropped (D39).
- **The export dialog handoff:** one dialog, the video playing in it, a download per size.
- **The films page handoff:** a line under each film I didn't choose, showing how far it got.

## 5. The editor's interactions (7 to 8 Dec)

**Problem.** A panel of controls beside a playing film: you change something and can't see where it shows.

**Solution.** Editing jumps the film to that thing (D35), and shows it being edited (D36).

- **Opening a group** pauses the film on the moment its thing is clearly on screen. Marks on the timeline show those
  moments: click one to open its group, drag from it to scrub. I tried four looks for the marks on the live tool and
  tuned the one that read clearest: a small flag whose line draws up, sliding only when clicked, never on hover.
- **Logo** selects the logo with tldraw's handles. Size is set per ratio. A PNG on a white box loses the box, but the
  white inside its letters stays.
- **Use case** zooms onto the frame's name while it's typed, drawn as tldraw draws a frame being renamed, with no text
  cursor on the film.
- **Cursors:** clicking someone's name zooms to their cursor, and the zoom stays while their colours are open, since a
  name and its colours are one thing. Colours are tint tiles that fill with colour from where you click.
- **Style's cards** rest on a still and play under the pointer; when it leaves, the still blurs back in, so two logos
  never show at once.
- **Sample logos** sit in the logo's Replace menu: samples are for trying, so they're where a logo is chosen, not on
  show every time Logo opens.
- **A click on the film** plays and pauses it, nothing more (D41).
- **Errors say what to do** (D40).
- Every grey word on a grey field darkened to read at 4.5:1.

## 6. Home, a new video, and Export (8 Dec)

- **Export** is one dialog with the video playing in it and a download per size, each made at its own logo size, and
  it lists exactly the sizes the video has.
- **Home** shows your videos as cards: the customer's logo, its name and when it was edited. The pointer on a card
  plays its video in the thumbnail. With many videos, a switch shows them as a list by date.
- **A new video** is a sheet: a name, then the logo, dropped, chosen, pasted or one of the samples. A file that can't
  be the logo says why at once.
- **The first run** is the film page. With no videos yet, Home plays Recommended big with a sample logo, a new sample
  each loop, and one button: New video. From the first video on, Home is the grid. The film can be paused, with a
  button that shows on hover.

## 7. The last day (8 Dec)

- **Undo and Redo** for every change (D49). Typing, or nudging Size with the arrow keys, is one step until a pause; a
  drag is one step. Reset starts a group over; Undo takes back the last move, a Reset included.
- **Zoom and full screen** (D50). The zoom buttons first sat by the player and slid away from the pointer as the film
  grew, so they moved into one fixed corner with Undo and Redo.
- **More sizes** (D51): a "+" beside the ratio switch. Any size can be removed except the last.

## 8. The films page (7 to 8 Dec)

**Problem.** A reviewer should see the films as a customer would, with any logo, and see what I didn't choose.

**Solution.** The films page wears the editor's frame (D26): the same stage, player and list of cards, so it reads as
part of the tool.

- A logo switcher with all 18 samples, so the films can be seen holding up with any logo.
- Cards that rest on each film's most telling moment. The picked card sits on a light blue sheet that slides to the
  next pick, tuned by eye in a small lab of its own.
- The sticker sheet, live, with the light sweeping across it, and an Others tab with the materials I didn't choose.
- The art direction, with my words and every photo credited.
- A line under each film I didn't choose, showing how far it got.
- A desktop-only message that goes by the device, not the window's width (D27).
