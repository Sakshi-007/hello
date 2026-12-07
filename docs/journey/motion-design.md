# Journey: motion design

How the two films came to be, in order, dead ends included. The calls are collected in
[decisions.md](../decisions.md) (D1, D2…); this is the story around them. The other half of the journey is
[interaction design & engineering](interaction-design-and-engineering.md). Dates are December 2026.

## 1. Grokking the brand (4 to 5 Dec)

The baseline was tldraw's own customer posts: the logo traced in freehand ink, then snapping to a crisp black logo
on a near-white canvas, with the "made with tldraw" badge. Clean, but it could have been anyone's canvas.

Before drawing anything I looked at who the post is for (D1). tldraw's users sit in the design-engineer zone: the
founders and PMs who push for it, and the engineers who build with it and care how things feel. So every post has two
viewers, and the motion has to convince the second one.

Then two mood boards, one from Pinterest and one from Cosmos, 56 images each, in the same seven rows: quiet, loud,
flexible systems, canvas as structure, ink and hand-drawn type, retro photo collage, paper and print. Two poles: one
loud and full of character, one quiet, where the customer's brand is the star.

## 2. Wide, and wrong (5 Dec)

First, end states for five directions: ink, an arrow joining two logos, multiplayer cursors, AI agents, a retro
collage. None of them worked. They were too safe, dressed in tldraw's plain canvas.

Then a lab (D9): one page with every direction playing at every ratio, with sliders. Eleven directions and 31
variants in one evening: emboss on paper, moving dots, a logo cut out as a window, a hairline blueprint, a pattern
wall, cross-stitch, cyanotype, riso, sticky notes with a cursor high five, a builder's CRT, a split screen. My verdict:
none of it worked.

What went wrong: too wide, not deep. Nearly every frame was the same frame, the logo in the middle with an effect
round it. The materials looked like filters, and the blueprint had copied a reference's colours and grid (D8). So,
from here: at most three directions, one at a time, with tldraw clearly there in every one (D6, D10). And judged
moving, in the lab, not as stills on a board.

## 3. Three directions, taken deep (5 to 6 Dec)

**Real canvas.** One real tldraw gesture: a logo dragged in and dropped, leaving its print in a physical sheet. It
went down into the sheet when I meant raised, the shadows were wrong, nothing was crisp, and the grain looked like
fake stone. Out (D11).

**Welcome wall.** tldraw's sticky notes and cursors, and this time read from tldraw's source instead of invented
(the lab's cursor had been made up, and its note text was bold where tldraw's is regular). Three people join, each
clicks a note under the logo and types a welcome, and the canvas pans away into the loop. It stayed in
the running until the final cut.

**Split screen.** My idea: the customer's half plain white with their logo, tldraw's half a live canvas. Of three
takes, *Busy building* (a team making boxes, arrows and ink in tldraw while the camera moves on) worked. Its shapes
became exact ports of tldraw's own drawing code after I recorded myself using tldraw, so they'd move and look like
the real thing. *Hands it across* didn't work, but it gave me a new idea.

**Pull it in.** Their logo sits in their own world, black with the logo white. A cursor reaches across, pulls it into
tldraw, and tldraw's window grows to fill the screen. Inside tldraw the logo lands in colour: tldraw adds the colour.
It went through a lot:

- The pull didn't move like a person, so I asked for research on how people really move a mouse. An aimed move is a
  quick stroke that lands a little short, then a slower correction; a drag is slower than a point; a wrist traces an
  arc. That became one model every cursor in every film uses (D12).
- Multicolour logos were too much colour, so the logo became one colour and the brand's colour moved to a rectangle
  drawn round it (D13).
- The logo stopped in the middle, then the window finished growing. Now the window's edge rides the hand's drag: one
  motion.
- The two halves became macOS split view, measured from a screenshot of mine, then lost a black strip on top that
  looked wrong.
- A frame-by-frame motion review found the ending louder than the pull. Its pan peaked at about 8,000 px a second,
  which strobes at 30 fps, and nobody caused it. Now a person throws the canvas, slowing with tldraw's own friction,
  and your pointer drags the divider back to the middle, which is the first frame (D17).

## 4. Ideas led one at a time, in a second session (5 to 6 Dec)

Alongside, a second session (the `ideas` branch) took my own ideas one at a time.

- **Guides.** The logo forms out of construction lines, measured per logo the way a type designer draws them
  (baseline, x-height, cap height, ascender, descender), then a pinch zooms out to "Welcome to tldraw". The loop never
  deletes the logo; a hand throws the canvas instead ("we don't want customers to be deleted"). Four rounds in, the
  lesson was that tldraw has no rulers, so a film about tldraw shouldn't show any (D7). Dropped: nowhere close.
- **A canvas full of their work.** Cards of the customer's work on a canvas, dragged past. The first round was
  too busy and looked made up. The fix was generic skeleton UI on a clean grid: we can't use Google's interface, and the moment we
  add detail we're presenting it as real. Then a mask that closes the canvas into a window while it's dragged. Too
  busy, too much movement: dropped.
- **A blue light finds the logo.** Dropped after one round.

The canvas-drawn films fell short of what I usually make with GSAP, so idea two was remade in HyperFrames
and GSAP, outside the tool, to judge it free of the tool's limits. The code for all three ideas stays on the `ideas`
branch.

## 5. Stickers (5 to 6 Dec)

A third session made stickers, after a reference pack I loved: cute and techy, with no branding.

- **Real material, drawn in code:** a die-cut that follows the ink, a shadow in three layers cast from one light,
  paper with tooth and fibre (from a CC0 scan), vinyl with a reflection that stays put in the room as the sticker
  moves.
- **Only things from tldraw's world:** tldraw's badge with its round semicolon, a sticky note, the words in tldraw's
  cloud, as a selected text shape, circled in blue ink, as a React component, on a cursor's name tag; then its star,
  its arrow, a drawn scribble. Out: the heart, a highlighter, anything carried over from the reference, and the light
  blues. Never a black arrow on blue.
- **Materials:** research found about 25 kinds. Ten were made and lit from both sides; most were
  too playful or too colourful. The ones I liked were shown moving, with a light sweeping across them, and two stayed.
  Digital, Paper, Aluminium and Foil are the four in the tool (D23).

## 6. Snap open (6 Dec)

My own option, from frames I drew in Figma: quick cuts inside half a second, the mark selected, a snap into a browser
window, the dock rising, a rectangle drawn round the logo, a second snap.

- I asked for sliders in the lab rather than new numbers, so I could tune it myself.
- It kept stopping between frames, which I'd never meant. It became one spring from the mark to full screen, passing
  through the middle frame, and nothing waits.
- The selection's lines must sit exactly on the window's edge while it moves. Checked every 10 ms through both
  snaps in all three formats: about 1,700 checks, none off.
- The hatched rectangle became a real tldraw frame, named for what the customer builds (D14).
- The welcome sticker moved from inside the frame ("floating, not intentional") to over its corner. tldraw cuts off
  anything inside a frame at its edge, so it's dropped just outside, which is what tldraw allows.
- Long logos came out small. That started the logo sizing (D22).

## 7. One making, many films (6 Dec)

The making (people on the canvas, a frame round the logo, a sticker on it) was the best part of every option. So it
became the film, and only the opening and ending change between options (D15). It moved into one shared module in
small steps; after each, 720 frames were drawn again and matched the ones before, byte for byte.

My motion rule came with it (D16): always moving, easing like butter, things morphing into one another; quick snaps,
never jarring. The reference was Figma's Config branding. The Config speaker film was read frame by frame for its
eases: tiles pop in at two thirds of their size and grow into place, snaps land softly in about 0.3 s, and the one
near-still moment is 0.55 s.

Pull it in was rebuilt on the shared making, then given a smoothness pass. Everyone had finished about 1.5 s before
the throw, so the sticker took the spare time and the wave moved to greet it. The longest hold went from 1.5 s to
0.52 s, about the Config film's.

## 8. Recommended (6 to 7 Dec)

Another of mine from Figma: a tidy grid that reflows. tldraw's mark, then the customer's square comes out of it, the
grid grows to two by two, then three by two, and their tile moves to the middle and becomes a canvas, which fills the
screen and snaps back to the mark.

- Every reflow moves all the tiles at once, each a beat after the last, on springs; new tiles pop in from 70%. The
  grid drifts slowly, so the holds between beats never stand still.
- Their whole wordmark sits in their tile from 0.4 s, white on their colour (D5, D18).
- The cut to tldraw's white canvas first happened at 2.8 s with nothing on screen causing it. It didn't work because
  of where it happened. Now the cut is the moment the welcome sticker is let go: the sticker landing turns their
  colour into tldraw's canvas.
- Of four takes on what the people do next, I picked *three people, three things*: one sticks the welcome on, one
  moves it to the frame's corner, one adds a scribble. tldraw's blue "this goes in the frame" outline read as someone
  selecting and deselecting, so it's gone from this film.
- It felt rushed at the end, so it got a stay of about a second, and became 9 seconds (D21).
- A photo tile in my frames couldn't ship (it was someone else's picture), so it became tldraw's hand sticker on
  tldraw's blue sticky-note colour. Google's test colour moved to its red so it didn't sit blue beside blue.
- The logo sits a little above the middle, the sticker centred under it, overlapping it on purpose (that's why
  someone moves it), and the sticker is the same size on every logo.

## 9. Lite (7 Dec)

The other of my Figma options: tldraw's mark on black; white handles grow out of its corners and turn tldraw's blue;
the selection stretches the mark into a white plate carrying their wordmark; the plate opens into tldraw; the making
plays; it snaps back onto the mark.

- The close took 1.7 s for what the opening does in half a second, and its last 0.3 s had no motion at all. Now it
  snaps down and lands at 7.7 s, its last overshoot playing into the next loop, so the seam is a landing, not a stop.
- The swap from their canvas to tldraw's mark first used a fade, which laid a big grey semicolon over their logo. It's
  a heavy blur now: their canvas blurs and fades out while the mark comes into focus, the two overlapping for most of
  it, so there's always something in the window and nobody spots the swap.
- Its name was Selection, then Calm; I renamed it Lite: it's a lighter version of the same thing.

On the way, every logo in every film started being centred optically (D22): Runway looked high on its plate because
the tail of its "y" counted as much as its letters.

## 10. Canvas in canvas, and the final cut (7 Dec)

*Recommended B* tried to make the grid move the way tldraw does, as if someone were using it: the tiles are tldraw
shapes, dragged by named cursors, with tldraw's real selection box, snap lines and resize handles. Two versions, then
one cut down to two or three moves, one at a time. Still too much at once for 8 seconds (D19).

Then the cut (D20): Recommended and Lite stay. *Snap open*, *Pull it in* and *Recommended B* (the first and last renamed
*A splash of colour* and *Canvas in canvas*) went to Behind the scenes on the films page, each with why, and a line
under it showing how far it got.

## 11. Polish (7 to 8 Dec)

[To finish once the `films` branch is in: what's below is what had landed when this was written.]

- 9:16 gets tldraw's phone interface, drawn in code, with the cursors and selection handles at twice the size, and
  every name tag kept on screen.
- Recommended's tiles slide out from behind one another, and bow a little as they move, straightening as they settle.
- The welcome sticker comes in from wholly outside the tile.
- Recommended's close uses Lite's blur swap.

## What I'd do next

The art-directed cut (D24). People have always found a canvas for their work: a cave wall held a story, a chalkboard
a proof, a city wall a voice. tldraw brings that range to software, and each new customer is one more example. This
cut would place each announcement in that longer story. The research and a first set of pictures are on the films
page.

## What I took from it

- Judge motion moving. Stills on a board hid what was wrong and what was right.
- One idea taken all the way beat 31 sketches.
- Copying tldraw exactly, from its source, made the films feel native. Every part I invented looked fake next to it.
- Every move needs a cause: a hand, a click, a drop. Motion with nobody behind it reads as a machine.
- Watch it once, as someone scrolling past would. If two things happen at once, one of them goes.
- Give me a slider and I'll find the number faster than describing it.
