# Journey: motion design

How the two films came to be, in order, dead ends included. Each part is the problem, my research, my solution. The
calls are collected in [decisions.md](../decisions.md); the other journeys are
[interaction design](interaction-design.md) and [engineering](engineering.md). Dates are December 2026.

## 1. Who it's for (4 to 5 Dec)

**Problem.** tldraw's customer posts traced the logo in freehand ink, then snapped to a crisp logo on a near-white
canvas with the "made with tldraw" label. Clean, but it could have been anyone's canvas.

**Research.** Before drawing anything I mapped who uses tldraw, on a line from product and strategy people (0) to
backend and systems engineers (100), with evidence for each point:

| Where | Who | Evidence |
|---|---|---|
| ~15 | Free tldraw.com users | PMs, founders and students making maps and plans. They don't buy the SDK. |
| ~30 | Founders and PMs who push for it | A lead PM at ClickUp brought it in; AI startups built on it from day one. |
| ~48 | AI tinkerers and demo makers | Make Real, agents on the canvas, a large following on X. |
| ~58 | Design engineers | tldraw's own heart: its founder went from painter to designer to coder. |
| ~68 | Frontend and product engineers | The daily users: React and TypeScript, over 600K npm downloads a week; Padlet and Mobbin shipped tools in weeks. |
| ~85 | Backend and infrastructure engineers | Care about sync and scale; the brand rarely talks to them. |

The people who choose tldraw sit between about 45 and 72: builders, between polished and deeply technical, who like
the implementation and building together before the polish. So every post has two viewers. One asks "who else trusts
tldraw?", and the logo answers. The other asks "is this well made?", and the craft of the motion answers (D1).

Then two mood boards of 56 images each, in the same seven rows: quiet, loud, flexible systems, canvas as structure,
ink and hand-drawn type, retro photo collage, paper and print. Two poles: one loud and full of character, one quiet,
where the customer's brand is the star.

**Solution.** A direction to hold every idea against: sharp, human, but not soft. And the idea that runs through both
films: a canvas people build on together (top five, 1).

## 2. The motion lab (5 Dec)

**Problem.** Motion judged as stills on a board hides what's wrong and what's right.

**Solution.** I started all the motion work in a lab (D9): one page with every direction playing at every ratio, with
sliders for the numbers that matter, so I could tune timing myself and see it moving. In it I explored 14 films and 35
versions of them, all still playable at `/lab`. The tool came later, drawn by the same code.

## 3. Wide, then deep (5 Dec)

**Problem.** My first end states for five directions (ink, an arrow joining two logos, multiplayer cursors, AI
agents, a retro collage) were too safe. Then eleven directions in one evening: emboss on paper, moving
dots, a logo cut out as a window, a pattern wall, cross-stitch, cyanotype, riso, sticky notes, a split screen. None
of it held up.

**What I found.** Too wide, not deep. Nearly every frame was the logo in the middle with an effect round it, and the
materials looked like filters (D11).

**Solution.** Three directions at most, one at a time, with tldraw clearly there in every one, each taken all the way
and judged moving (D6, D10).

## 4. Three directions, taken deep (5 to 6 Dec)

**Real canvas.** A logo dragged in and dropped, leaving its print in a physical sheet. The grain read as fake stone
and nothing was crisp. Out (D11).

**Welcome wall.** tldraw's sticky notes and cursors, now read from tldraw's source instead of drawn by eye (D7).
Three people join, each types a welcome, and the canvas pans away into the loop. It stayed in the running until the
final cut.

**Split screen.** My idea: the customer's half plain white with their logo, tldraw's half a live canvas. A team
making boxes, arrows and ink while the camera moves on worked best. I recorded my own screen using tldraw, and its
shapes became exact ports of tldraw's drawing code, so they move and look like the real thing.

**Pull it in.** Their logo sits in their own world; a cursor reaches across, pulls it into tldraw, and tldraw's window
grows to fill the screen.

- **Problem:** the pull didn't move like a person. **Research:** how people really move a mouse: an aimed move is a
  quick stroke that lands a little short, then a slower correction; a drag is slower than a point; a wrist traces an
  arc. **Solution:** one model every cursor in every film uses (D12).
- Multicolour logos were too much colour, so the logo became one colour and the brand's colour moved beside it (D13).
- The window used to finish growing after the logo stopped. Now its edge rides the hand's drag: one motion.
- A frame-by-frame review found the ending louder than the pull, with nobody causing it, and fast enough to strobe.
  Now a person throws the canvas, slowing with tldraw's own friction, and the divider is dragged back to the middle,
  which is the first frame (D17).

## 5. My own ideas, one at a time (5 to 6 Dec)

Alongside, I took my own ideas one at a time on their own branch (`ideas`).

- **Guides.** The logo forms out of construction lines, measured per logo the way a type designer draws them, then
  the view pulls out to "Welcome to tldraw". tldraw has no rulers, so a film about tldraw shouldn't show any (D7).
  Dropped.
- **A canvas full of their work.** Cards of the customer's work on a canvas, dragged past. Detail made it look like
  their real product, which we can't show, so it became generic interface on a clean grid. Still too much movement.
  Dropped. I also remade it in HyperFrames and GSAP, to judge the idea apart from the tool's limits.
- **A light that finds the logo.** Dropped after one round.

## 6. Stickers (5 to 6 Dec)

**Problem.** Stickers had to feel real and belong to tldraw, with no branding borrowed from anywhere.

**Research.** About 25 kinds of sticker material. Ten were made and lit from both sides.

**Solution.**
- Real material, drawn in code: a die-cut that follows the ink, a shadow cast from one light, paper with tooth and
  fibre, vinyl with a reflection that stays put as the sticker moves.
- Only things from tldraw's world: its mark with the round semicolon, a sticky note, its star, its arrow, a
  scribble.
- Most materials were too playful or too colourful for tldraw. Digital, Paper, Aluminium and Foil are the four in the
  tool (D23).

## 7. Snap open, and the key frames (6 Dec)

From here every film started as frames I drew by hand. Snap open: quick cuts inside half a second, the mark selected,
a snap into a browser window, a frame drawn round the logo, a second snap.

- **Problem:** it stopped between frames. **Solution:** one spring from the mark to full screen, passing through the
  middle frame, so nothing waits.
- The selection's lines sit exactly on the window's edge while it moves: checked every 10 ms through both snaps, in
  every format.
- The rectangle became a real tldraw frame, named for what the customer builds (D14).
- Long logos came out small. That started the logo sizing (D22).

## 8. One making, many films (6 Dec)

**Problem.** The making (people on the canvas, a frame round the logo, a sticker on it) was the best part of every
direction, but each film had its own copy.

**Solution.** It became the film (D15), and only the opening and ending change. It moved into one shared piece of
code in small steps, each checked frame for frame against the one before.

With it came my motion rule (D16): always moving, things turning into one another, quick snaps that land softly,
never jarring. A reference film, read frame by frame, gave the eases: tiles pop in from two thirds of their size,
snaps land in about 0.3 s, and the one near-still moment is just over half a second. Pull it in's longest hold went
from 1.5 s to about half a second.

## 9. Recommended (6 to 7 Dec)

![Two of my key frames for Recommended: tldraw's mark with the customer's square coming out of it, then the grid at two by two](../images/key-frames-recommended.png)

From my frames: tldraw's mark, then the customer's square comes out of it, the grid grows to two by two, then three
by two, and their tile moves to the middle and becomes a canvas, which fills the screen and snaps back to the mark.

- Every reflow moves all the tiles at once, each a beat after the last, on springs; the grid drifts so the holds never
  stand still.
- Their whole wordmark is in their tile from 0.4 s, white on their colour (D5, D18).
- **Problem:** the cut to tldraw's canvas happened with nothing on screen causing it, and read as a glitch.
  **Solution:** the cut is the moment the welcome sticker is let go: the sticker landing turns their colour into
  tldraw's canvas.
- Three people, three things: one sticks the welcome on, one moves it to the frame's corner, one adds a scribble.
- It felt rushed at the end, so it got about a second on the finished canvas and became 9 seconds (D21).
- A photo tile in my frames was someone else's picture and couldn't ship, so it became tldraw's hand sticker.

## 10. Lite (7 Dec)

![Four of my key frames for Lite: tldraw's mark with white handles, the handles turning blue, the selection carrying the customer's wordmark, and back to the mark](../images/key-frames-lite.png)

From my frames: tldraw's mark on black; white handles grow out of its corners and turn tldraw's blue; the selection
stretches the mark into a white plate carrying their wordmark; the plate opens into tldraw; the making plays; it
snaps back onto the mark.

- **Problem:** the close took three times as long as the opening, and its end stood still. **Solution:** it snaps down
  and lands just before the loop ends, its last overshoot playing into the next loop, so the loop's join is a landing,
  not a stop.
- **Problem:** fading from their canvas to tldraw's mark laid a big grey semicolon over their logo. **Solution:** a
  blur: their canvas blurs out while the mark comes into focus, overlapping, so there's always something in the
  window.
- Logos are centred by eye (D22): one looked high on its plate because the tail of its "y" counted as much as its
  letters.

## 11. The final cut (7 Dec)

I tried making Recommended's grid move the way tldraw does, the tiles as tldraw shapes dragged by named cursors, with
real selection and snap lines. Cut down to two or three moves, it was still too much at once for 8 seconds (D19).

Recommended and Lite stay (D20). The other three, and two of my earlier ideas, are on the films page under Behind the
scenes, each with why, and a line showing how far it got.

## 12. Polish (7 to 8 Dec)

- 9:16 gets tldraw's phone interface, drawn in code, with the cursors and handles at twice the size and every name
  tag kept on screen.
- Recommended's tiles slide out from behind one another, and the welcome sticker comes in from wholly outside its
  tile.
- Both films close with the same tuned blur back to tldraw's mark.
- 21:9 and 2:3 a little bigger, nothing cropped, and every size change glides.
- Every film checked at every ratio with every sample logo, and the loop's join checked after every timing change.

**[To finish once `main` is merged into `stickers`: check this list against `main`.]**

## 13. What I'd do next

The art-directed angle (D24). People have always found a canvas for their work: a cave wall held a story, a
chalkboard a proof, a city wall a voice. tldraw brings that range to software, and each new customer is one more
example. I researched canvases through history, in seven groups from walls and stone to things made to vanish; the
research and a first set of pictures are on the films page.

## What I took from it

**[To finish: mine to rewrite.]**

- Judge motion moving. Stills on a board hid what was wrong and what was right.
- One idea taken all the way beat 31 sketches.
- Copying tldraw exactly, from its source, made the films feel native. Every part I invented looked fake next to it.
- Every move needs a cause: a hand, a click, a drop. Motion with nobody behind it reads as a machine.
- Watch it once, as someone scrolling past would. If two things happen at once, one of them goes.
- Give me a slider and I'll find the number faster than describing it.
