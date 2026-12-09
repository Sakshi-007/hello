# Checks

Every check I ran: what I tested, the worst case, and the result.

## How to run them yourself

- **Worst-case data:** clone the repo, run it in dev (`npm install`, then `npm run dev`), and open Home with
  `?data=worst` (or `many`, `empty`, `one`): `localhost:5173/?data=worst`. A switch at the bottom left changes the
  set; your own videos are never touched.
- **Any logo, any ratio:** on the films page (`/videos`), the logo switcher (top right of the film) has all 18 samples,
  and the ratio switch (top left) every size.
- **Frame comparisons:** frames drawn inside the page straight from the canvas, across the whole loop, at every
  format, with logos of every shape, before and after a change, then compared byte for byte.
- **Frame rate:** headless Chrome on the production build, at 1440 × 900 and 60 Hz, recording every frame's interval
  in the page while the thing is used.

## The films

| What | Worst case | Result |
|---|---|---|
| The loop's join | Every film after every timing change | The last frame lands on the first, to the pixel |
| Logos | All 18 samples, from a 12 to 1 wordmark to a tall icon, at every ratio | Each sits in its place, sized and centred by eye |
| Refactors | Hundreds of frames before and after each change to shared code | Byte for byte the same; two real bugs caught (a late font, an unseeded shuffle) |
| The selection on a moving window | Every 10 ms through both snaps, in every format | About 1,700 checks, none off |
| Holds and jumps | Every film, frame by frame | No dead holds; the longest went from 1.5 s to about half a second |
| Motion with no cause | A pan fast enough to strobe at 30 fps | Replaced by a throw with tldraw's own friction |
| Export quality | Exported frames against the frames as drawn | Past what the eye can tell |

## The tool

| What | Worst case | Result |
|---|---|---|
| Code review | Everything built since the first task | Eight issues; seven fixed at once, the eighth (a film slowing through a size switch) in the motion check |
| Against the Figma | Every drawn state, side by side | Every state matches its frame |
| Interface review | Every screen, at 200% zoom too, in forced colours | Five high findings (focus rings invisible in high contrast, a ring too faint, a sheet out of reach at 200%, one text under 4.5:1, a hidden scroll), all fixed |
| Worst-case data | 80-character names, no spaces, Japanese, Arabic, an emoji first; a 12 to 1 logo, a tall crest, a 48 × 16 PNG, a white logo, a hairline logo; all seven sizes at 200% zoom | Ten breaks (two broken, both at 200%); nine fixed, one left by choice (a very long wordmark is cropped on Lite's small card; the film keeps it whole) |
| Many videos | 150 videos, two years of them, on Home | Opens quickly; led to a list view by date |
| Motion | Every animation against its numbers, the film's clock, reduced motion everywhere | All match; a film that slowed through a size switch now keeps its pace; a paused stage rests (main thread load cut to a fifth); three reduced-motion gaps fixed. One long frame after a switch to a size not drawn yet is gone too: the stickers bake in the background and swap in together. |
| Accessibility | Every screen and overlay by keyboard alone: focus order and rings, screen-reader names (from Chrome's accessibility tree), 200% zoom, WCAG's text-spacing override, target sizes. Full screen from the keyboard: focus lands on the exit button and stays there, Space plays and pauses, F or Return leaves and focus goes back | 17 findings, 15 fixed and 2 left by choice (a field's caret stays its focus mark, as in tldraw; one skipped heading level). Checked on `main`: passed |
| Real files | 364 real MP4s (every sample and worst-case logo, both films, all seven sizes), decoded frame by frame and in Apple's own player; the export from a fresh browser on the production build; 21 broken, empty, wrong and odd logo files | Every file plays, the loop's join is an ordinary frame step in all 364, and every file is within X's and LinkedIn's published limits but one (21:9 is wider than X's usual 1920); a logo small on a big white PNG, once drawn as a black block, now shows its mark; Safari's export stalls, so it isn't supported. Not yet checked: Firefox and a real post. Each finding is fixed or listed under Known limits. |

## The films page

| What | Worst case | Result |
|---|---|---|
| Keyboard and screen readers | Tabs, cards, the logo menu, the player | Every control reachable and named |
| Reduced motion | Films and cards | Still |
| Logos and sizes | Every sample on every film | All hold |
| Slow network | 88 art-direction photos | Load as you scroll |
| Small window and phones | Home, a video and Videos: a small desktop window; a phone; an iPad | Desktop message on phones only; iPads get the full page |

## Known limits

- **A cut-off PNG is taken:** Chrome draws the part it could read, with nothing said (C5, finding 7).
- **21:9 on X:** it's 2520 × 1080; X gives no largest size, guides say 1920 wide, so X may scale it down or turn it away (C5, finding 9).
- **A very wide logo at 9:16:** a 12:1 wordmark in Recommended fills the frame's width, so the scribble sticker and Max's name tag sit on it; no sample is that wide (C5, finding 2).
- **File names drop non-Latin letters:** "Wiśniewska" becomes `wi-niewska-…mp4`, and a Japanese or Arabic name `logo-loop-…mp4` (C5, finding 4).
- **A big file with a small mark comes out soft:** the file is shrunk to 2048 before its white is trimmed, so the mark keeps few pixels; New video says it may look blurry (C5, finding 11).
- **Export doesn't work in Safari:** use Chrome or Edge.
- **A short hitch on first load:** the films page freezes for about a third of a second while the film sets up, and twice more briefly around 5.5 seconds, then plays smoothly. It's in the code, not the device or network; a fix for later.
