# Journey: interaction design & engineering

How the tool and the films page came to be, and how they were built. The calls are collected in
[decisions.md](../decisions.md) (D1, D2…); the films' own story is in [motion design](motion-design.md). Dates are
December 2026.

## 1. What Steve's prototype gave (4 to 5 Dec)

The prototype had a dashboard, an editor with a knob for everything (motion, background, finish, caption) and a
working export in the browser: WebCodecs and `mp4-muxer`, with videos kept in IndexedDB. I kept the plumbing and
rethought the rest, starting from who uses it (D3). A marketer making a welcome post doesn't need a finish or a
motion curve. They need the customer's logo to look right, at every size, without thinking about it.

## 2. The architecture before the look (7 Dec)

- **Where things live.** First one site in three parts (the films, the tool, behind the scenes) with a switcher, then
  two links, because I didn't trust reviewers to find their way around one site (D25). In the end one repo serves
  both: the tool at `/`, the films at `/videos`.
- **The tool's flow.** Home, then a new video (a name, then a logo), then the editor, then Export. No save button:
  the prototype already saves a moment after every change, so Export is the only action.
- **Connect, don't copy (D29).** The tool draws the films with the lab's own code. Every later fix to a film reached
  the tool without anyone moving it.
- **Figma first (D28).** A first shell built straight in code was only a starting state. So the
  architecture came first, and the look was designed in Figma before anything was built.

## 3. Finding the look, in Figma (6 to 7 Dec)

- **Round 2, dark,** from a picture I liked and five UI references. Light was fine, it turned out: I'd meant how
  *clean* the references were, not their dark. And the tool shouldn't look like a canvas app.
- **Round 3, light:** Home with a big "Create a new video" card first, a new video asking for the logo first, the
  editor with the logo at the top and styles whose options change with the style.
- **Round 3b:** a floating pill player under the video (kept) and a panel of section cards (not sold).
- **Round 4:** made from designme's components, all 111 of them gone through. Not kept. What it taught:
  no rounded corners, edge to edge; no floating; no strokes that do no
  work; inputs must look like inputs; SF Pro Rounded.
- **Round 5:** the player docked or as the pill, side by side. The pill stayed.
- **Round 6:** the panel's content, from a brief I wrote: the order of the groups, one open at a time, the value shown
  when shut, Reset per group, the words for every section, and guardrails (limits on every field, long company
  names, every sticker combination). Four layouts side by side; I took the one with Style as a dropdown forward.
- **Round 7, hierarchy.** Everything sat at one level and one grey: it used to feel minimal, now it felt flat and
  busy. The principles came from Figma's own design panel: groups own their actions, one full-width hairline between
  groups is the only line, no strokes, three type levels, one rhythm (D31). Export became a sheet rising from the
  panel's foot, so the eye stays put and nothing floats.
- **Round 7b:** breathing room on one 4 px scale, and the stickers cut down to three controls.
- **Round 7c:** the art-directed style was cut, which left two, so Style became two big cards (D34). I picked the
  layout with pictures cropped close to the action.
- **The final handoff, then the "final final":** six small comments. The player lost its loop and zoom buttons and
  gained a shortcut in its tooltip; "none" became a tile; twelve cursor colours became seven (D38); long names are cut
  in the middle, so "deutsche-tel…ogo-mono.svg" still says it's an SVG.
- **Polish rounds:** three or more options for each of five comments. The picks: an ink name bar on the picked card;
  the logo as one big tile where the whole area replaces it; cursor colours as tint tiles that flood with colour from
  where you click; chunkier tabs on the films page. Then Size as a field with 10% steps, Reset beside it (D37).

## 4. Building the editor, one task per session (7 to 8 Dec)

The plan lives in [tool-build-plan.md](../tool-build-plan.md): small tasks, each naming its Figma frames, each
checked against them.

- **The theme and the font (T1).** Tailwind and shadcn, scoped to the tool so nothing on the lab or the older pages
  changed (checked element by element). The font was measured, not eyeballed (D32). Side by side, the two
  matched.
- **The parts and the frame (T2, T3).** Every box lands where the Figma's does, to the pixel. Found on the way: the
  Figma's icons were Lucide's shapes, and an old page's CSS was leaking into the tool.
- **The player (T4).** Drag anywhere on the track to scrub; Space plays and pauses, except while typing. Digits are
  tabular, so "/ 9.0 s" stays still as the time runs.
- **The groups (T5).** Shut, each shows its value, cut in the middle, measured in the panel's own font.
- **Style's cards (T6).** First they played all the time, which was worse. Now each rests on a still and plays under
  the pointer; when the pointer leaves, the still blurs back in, so two logos never show at once.
- **The interactions, built in with each group, not after.** Opening a group pauses the film on its moment (D35).
  Size per ratio. A PNG's white box removed by a flood fill from the edges, so the white inside letters survives.
- **A slow slider, measured.** Dragging Size felt clunky. It was ours, not the Mac: 11 frames a second, because every
  step re-made the welcome sticker. Now it draws quick frames while held and makes them exactly once on release.
- **The new list (N1 to N22),** from the design polish and my notes:
  - Use case zooms onto the frame's name while it's typed, drawn as tldraw draws a frame being renamed, with no caret
    on the film (D36).
  - Cursors: names that reach every frame and export, seven colours, the Flood, and no two people sharing a colour.
    Clicking a name zooms to that person; the zoom stays while their colours are open, since the name and its colours
    are one thing.
  - Export: a sheet with four sizes, each made at its own logo size.
  - A click on the film plays and pauses it (D41).
  - Errors that say what to do (D40).
  - Timeline marks: four looks built side by side on the live tool and picked by feel. Then tuned: the flag's line
    draws up in 70 ms; the window slides only once a mark is clicked, never on hover; the dot grows to 16 px; the
    click strip is 19 px wide.
  - The Style cards and the films page's cards share one piece of code for their selection.
  - Sample logos tried from the logo's Replace menu, chosen over a strip or a grid that would show every time Logo
    opens: samples are for trying, so they sit where a logo is chosen.
  - A safe area for the logo per ratio, researched with all 18 samples and the "logo soup" problem, then parked when
    its minimum and maximum made Size look broken (D22).
  - Recommended's grid stickers as slots with shelves, a pick arriving with a small pop and press. Lite's extra
    sticker dropped (D39).
  - Every grey word on a grey field darkened to read at 4.5:1.
- **The export dialog, Home and a new video** moved to a session of their own, to run alongside.

## 5. The films page (7 to 8 Dec)

Designed over four rounds in Figma, then built in its own branch and merged into `main`.

- **Designed:** the rail's cards bigger and stacked; the sticker sheet and the art direction as long pages that
  scroll, not video cards; the ratio switch back on top and a title over left-aligned text, easier to read; my
  vision before the art direction; a logo switcher so reviewers can see the films hold with any logo.
- **More sizes, designed for the editor:** a "+" beside the ratio switch. Any size can be removed except the last,
  and the "+" greys out when every size is in.
- **Built:**
  - the frame and the film, then the logo switcher (all 18 samples, arrow keys through the grid);
  - the rail's cards, each resting on its film's most telling moment;
  - the sticker sheet, live, with the light sweeping, on a hairline grid, and an Others tab that keeps the materials I
    didn't choose, from a frozen copy of their old code;
  - the art direction, with my words and every photo credited;
  - a line under each film not chosen, showing how far it got;
  - a desktop-only message that goes by the device, not the window's width.

## 6. What held it together

- **Films that are the same every time (D43).** Each film is a function of time and a seed, so a change could be
  checked against hundreds of frames drawn before it. Twice that caught real bugs: a font that sometimes loaded late
  and sat 2 px low, and crew names that changed partway through a film because a shuffle wasn't seeded.
- **Measure, don't guess (D44).** Export quality, frame times, contrast, font metrics, logo sizes, the motion's
  speed per frame. When I asked whether the lag was my Mac, the answer was a measurement, not an opinion.
- **Fast enough to feel.** Stickers are baked once and reused; the sheet relights only the stickers in view; sample
  logos are prepared in the page's idle moments. The editor and the films page hold 60 fps.
- **Scoped CSS.** The tool's styles can't reach the lab, the sticker lab or the older pages, and every change to them
  was checked there too.
- **Accessibility.** A keyboard path for every control, visible focus, reduced motion respected everywhere a thing
  moves, contrast checked, click targets checked against WCAG 2.2.
- **Parallel sessions, careful git (D48).** Up to five sessions, each on its own branch and worktree. Side branches
  merged `main` in before each task, tried first without touching anything. No rebases, no force, nothing rewritten.

## Not built

The art-directed cut; a real tldraw canvas in the tool; minimum and maximum logo boxes; Lite's extra sticker; Undo;
an agent using the tool; greys for a multi-colour logo, next. Why each, in [decisions.md](../decisions.md#not-built-on-purpose).
