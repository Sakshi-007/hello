# Decisions

The what and why of Hello. The five that shaped everything else come first, then every other call, grouped. Each
gives the problem, what I found out, and what I did. The journeys tell the same story in order:
[motion design](journey/motion-design.md), [interaction design](journey/interaction-design.md) and
[engineering](journey/engineering.md). Dates are December 2026.

## The top five

### 1. A canvas people build on together (motion, 5 to 6 Dec)

**Problem.** tldraw's past posts traced the logo on a near-white canvas. Clean, but it could have been anyone's
canvas, and it said nothing about who chooses tldraw.
**What I found.** I mapped who uses tldraw on a line from product people to deeply technical ones, with evidence
for each point. The ones who choose it sit in the middle: builders, between polished and deeply technical, who like
the implementation and building together before the polish.
**What I did.** Every film shows people making something together on tldraw's own canvas around the customer's logo:
someone draws a frame round it, someone sticks "Welcome to tldraw" on it. That making is one shared piece of both
films (D15).
**Trade-off.** The logo shares the screen with people, a frame and stickers, so each film is busier than a plain logo
reveal. To keep it readable in under 10 seconds, each film keeps to one main move at a time (D19).

### 2. Only what tldraw really has, read from its source (motion and engineering, 5 Dec)

**Problem.** The first cursors and notes I tried were drawn by eye, and next to the real thing they looked fake.
**What I found.** tldraw's source is public, so its look and behaviour can be read exactly, not guessed.
**What I did.** The toolbar, cursors and name tags, selection, frames, notes, arrows, snap lines and the camera's
friction are ported from tldraw 5.7.0's source (D7).
**Trade-off.** I can only show what tldraw has. A film about construction lines went, because tldraw has no rulers.
The one liberty I took is the multiplayer cursors.

### 3. Every frame drawn by hand before it moved (motion, 6 to 7 Dec)

**Problem.** My first round in the lab (in dev) was 31 variants in one evening, and none of them held up: nearly every frame
was the logo in the middle with an effect round it.
**What I found.** Variety wasn't the problem. Composition was: what's on screen at each moment, and why.
**What I did.** I drew every frame of both final films by hand in Figma before they were animated, then built them
to those frames and tuned the motion in the lab with sliders (D9).
**Trade-off.** A slower start, and the composition is set before the motion is tried. Motion still found what stills
can't, like a cut with nothing on screen causing it, and an ending that felt rushed. So the frames set the
composition, and the timing was decided moving.

### 4. Finished with zero edits, and only the controls worth having (interaction, 5 to 7 Dec)

**Problem.** Steve's prototype had a control for everything: motion, background, finish, caption.
**What I found.** The people using it are in sales and marketing. Their whole job is: a new customer, their logo in,
a look at every size, export.
**What I did.** Every style looks finished with no edits. The panel holds only Style, Logo, Use case, Stickers,
Cursors and Export. The type, the motion and its timing, and the layout are locked (D3, D30).
**Trade-off.** What marketing can change is limited on purpose. There's enough to make each video fit its partner, but
not enough to change the look. These videos will keep coming, one for every partner, and they only build an identity of
their own if they stay consistent. A new style is a design job. That's the point: every post stays on brand, and nobody
has to be a designer to make one.

### 5. One renderer, the same frames every time, measured (engineering, 5 to 8 Dec)

**Problem.** A film plays in four places: the lab, the tool's preview, its exports and the films page. Copies drift,
and a film that changes on every play can't be checked.
**What I did.** One piece of film code draws all four (D29). Each film is a function of time and a seed, so the same
customer always gets the same frames (D43). Every big change was checked against hundreds of frames drawn before it,
byte for byte, and anything that felt slow was measured before it was changed (D44).
**Trade-off.** The films are drawn in code, not in a video tool, so there are no ready-made effects: each blur, glow
or peel is written from scratch. That costs time up front, but every video after that gets it for free. In return a fix
in one place is a fix everywhere, and nothing reaches an export unchecked.

## Who it's for, and what to make

**D1. For builders who care how things feel** (5 Dec)
Before designing anything I mapped who tldraw's customers are, on a line from product people to backend engineers,
with evidence for each point: public case studies, the showcase, the licence model, npm and GitHub numbers. The people
who choose tldraw are in the middle: the founders and PMs who push for it, and the design engineers and frontend
developers who build with it. They're builders, between polished and deeply technical, who like the implementation
and building together before the polish. That's where "a canvas people build on together" comes from. It also means
every post has two viewers. One asks "who else trusts tldraw?", and the logo answers. The other asks "is this well
made?", and the craft of the motion answers. The direction I kept: sharp, human, but not soft.

**D2. Ready with zero edits, changeable only where it adds value** (5 Dec)
It ships with zero edits and leaves room to change only what adds value.

**D3. The tool is for sales and marketing, not designers** (5 Dec)
So it's not a design editor. A few styles that each look finished with zero edits, and only the controls worth having
("generous but not infinite"). Where the list of controls landed is D30.

**D4. No real tldraw canvas inside the tool** (5 Dec)
Putting the tldraw SDK in the tool would have taken about a day I didn't have. tldraw's look is drawn by our own code
instead (D7). A choice, not something I missed.

**D5. Wordmarks, always** (6 Dec)
My research found that every brand has some form of wordmark, and not every brand has an icon. So the whole wordmark
is the rule that works for every customer. tldraw's Roam Research sample is the icon alone, so a "Roam" wordmark from
its site's header stands in.

## tldraw, as it really is

**D6. tldraw is clearly there in every film** (5 Dec)
My first directions could have been any brand's logo reveal. From then on every film is on tldraw's canvas, with its
toolbar, its cursors and its shapes.

**D7. Only what tldraw really has, read from its source** (5 Dec)
The toolbar, the "made with tldraw" label, the cursor and its name tag, the selection, frames, notes, arrows, the
laser and snap lines are ported from tldraw 5.7.0's published source, not drawn by eye. tldraw has no rulers, so the
films don't show any. A thrown canvas slows with tldraw's own camera friction. The one liberty I took is the
multiplayer cursors.

**D8. References are mood, never a source** (5 Dec)
Nothing is lifted from a reference. Icons, patterns and palettes come from tldraw itself.

## The films

**D9. A lab first, then the tool on the same code** (5 Dec)
I started all the motion work in a lab: one page with every direction playing at every ratio, with sliders, to
explore directions and find the style in motion. The tool came after, drawn by the same code.

**D10. Deep, not wide** (5 Dec)
I started wide, and nearly every frame came out as the logo in the middle with an effect round it. So: three
directions at most, one at a time, each taken all the way, and judged in motion, not as stills.

**D11. Crisp and real: no faked materials** (5 Dec)
An embossed "real canvas" made from code noise looked like fake stone and softened every edge. Materials faked in
code went. Exact detail is the bar.

**D12. Hands move like hands** (5 Dec)
My first cursors didn't move like a person. The research on how people move a mouse says an aimed
move is a quick stroke that lands a little short, then a small correction; a drag is slower than a point; a wrist
traces an arc; people settle before they press (Woodworth; Meyer et al.; Fitts; Flash and Hogan). Every cursor in
every film moves on one shared model of this.

**D13. The logo is one colour, and the brand's colour goes beside it** (6 Dec)
Multicolour logos were too much colour, and logo files don't agree (some all white, some taking the text colour).
So the logo is black on tldraw's white and white on black. The brand's colour, taken from the brand's own site, goes
on the tile next to it.

**D14. A real tldraw frame, named for what the customer builds** (6 Dec)
People know how a frame is made in tldraw, so the films make one round the logo. Its name is what that customer
builds with tldraw ("Stitch" for Google), with a public source for each; with no source it stays tldraw's own
"Frame". Nothing is made up, and the tool asks marketing for it. The name appears already set: typing it on camera
would make the film too busy.

**D15. The making is the film** (6 Dec)
The making (a frame drawn round the logo, a sticker put on it, people coming and going) was the strongest part of
every direction. So it became the heart of every film, and only the opening and ending change. It's one shared piece
of code, so a fix to it shows in every film at once.

**D16. Always moving** (6 Dec)
No dead holds. Hand-offs overlap instead of waiting their turn, snaps are quick springs that land softly, and shapes
turn into the next where they can. The only near-still moment is a short read of the finished canvas. Checked frame
by frame for every stretch where nothing moves, or where something jumps.

**D17. Every move has a cause** (6 Dec)
Motion with no hand behind it reads as a machine. A frame-by-frame review found one ending louder than the move it
ended, with nobody causing it. Now a person throws the canvas, and another drags the divider back.

**D18. Their logo in the first half second; tldraw at both ends** (6 Dec)
The hook is the customer: people see who tldraw now works with before they scroll past. Opening and closing on
tldraw's mark makes the whole video tldraw's.

**D19. One main move at a time** (7 Dec)
Someone scrolling a feed sees it once. So each film is watched as a first-time viewer would see it: one main thing
happening at any moment.

**D20. Two films: Recommended and Lite** (7 Dec)
Of five finished films I kept two. The other three are on the films page with my reasons. *A splash of colour* was
the only one with colour, and for a brand that barely uses colour it was the one to let go. *Pull it in* told the
story through its motion, but looked too simple. *Canvas in canvas* was too much at once for 8 seconds; it could work
at 12. Two earlier ideas are there too, as the videos they were when I dropped them.

**D21. Recommended is 9 seconds** (7 Dec)
Once the sticker moved to the frame's corner, the film went straight back to the mark and felt rushed. I gave it about
a second on the finished canvas, tried 8.7 and 9 seconds, and kept 9. Lite is 8, as the brief asks.

**D22. Logos sized by shape and weight, centred by eye** (6 to 8 Dec)
The same width for every logo made long ones tiny; the same height made them huge. Now a compact logo gets the same
area as Google's, a long one keeps more of its height, and every logo is evened out by how heavy its ink is. Logos
are centred on their letters, not their tails, so a hanging "g" or "y" doesn't push them up. A minimum and maximum
box per ratio was built and then parked: Size kept moving past them, which made it look broken. In their place,
each logo now has its own range in each ratio, worked out from the logo: big enough that its lines stay readable and it
fills more than the grid's middle cell, small enough that its frame keeps clear of the screen's edge. Outside that
range Size turns a subtle red: I don't recommend it, but you can still do it.

**D23. Four sticker materials, quiet and real** (6 Dec)
Digital, Paper, Aluminium and Foil. Ten more were made and lit (holographic, glitter, lenticular, mirror and others);
most were too playful or too colourful for tldraw. The ones I left out are on the sticker sheet's Others tab.

**D24. The art-directed cut waits** (7 Dec)
People have always found a canvas for their work: a cave wall, a chalkboard, a napkin. This cut would tell each
announcement as part of that longer story. It didn't make this round: I put my time into two styles marketing can run
on their own. It's an angle I'd like to explore next, and it's on the films page under What's next.

## The tool

**D25. Two links, one repo** (7 Dec)
Two links and nothing to navigate, so a reviewer goes straight to the films or the tool. Both live in
this fork, the tool at `/` and the films at `/videos`.

**D26. The films page wears the editor's frame** (7 Dec)
The same stage, player and list of cards as the editor, so it reads as part of the tool. A logo switcher shows the
films holding up with any logo. Behind the scenes holds what I didn't choose and why, with a line under each film
showing how far it got, from idea to polish.

**D27. Desktop only** (7 Dec)
The tool is for people at a desk. On a phone every page (Home, the editor, the films page) says so and points to
the GitHub repository; an iPad held sideways gets the full page.

**D28. Design in Figma first, then build to match** (6 to 7 Dec)
Every screen and state was decided in Figma before code, each round solving one problem:
- a dark first round showed that what I wanted from my references was how clean they were, not dark;
- the next set the flow: Home, a new video that asks for its logo first, then the editor;
- the next settled the player as a small floating bar under the film, and dropped cards inside the panel;
- a round built from a full component kit showed what the panel shouldn't be: rounded, floating, stroked;
- the panel's content round fixed the groups' order, one open at a time, and limits on every field;
- the hierarchy round gave it three levels of type and one line between groups;
- a spacing round put everything on one 4 px scale;
- with two styles left, Style became two cards;
- a final round settled the small things: cursor colours, long names, the player's buttons.

Then I built it to the Figma's measurements and checked it side by side, state by state.

**D29. Connect, don't copy** (7 Dec)
The tool and the films page call the lab's film code directly. A fix in the lab is a fix in the tool's preview and in
its exports.

**D30. What marketing can change, and what's locked** (6 to 7 Dec)
The panel, in order: Style, Logo, Use case, Stickers, Cursors, then Export. Groups are shut by default, one open at a
time; a shut group shows its value, and Reset only appears once something has changed. Locked: the type, the motion
and its timing, the layout, and the "Welcome to tldraw" sticker.

**D31. Flat, light, edge to edge** (6 to 7 Dec)
The panel docks edge to edge and nothing floats but the player. No strokes on any component: fill and space separate
things, and one hairline between groups is the only line. Inputs look like inputs. From Figma's own design panel I
took the principles, not the look: groups own their actions, three levels of type, one rhythm.

**D32. SF Pro Rounded, made to work on the web** (7 Dec)
I wanted SF Pro Rounded, and found it only renders in Safari: it can't ship as a web font. Google Sans Flex has axes
for roundness and width, so I tuned it to match SF Pro Rounded, measured to within 1%, and baked the settings into the
font file so every browser shows the same thing.

**D33. shadcn underneath, designme's parts on top, scoped** (7 Dec)
shadcn on Radix (the base tldraw's own interface uses), themed with the Figma's values, and designme's segmented
control and tooltip. All of it is scoped to the tool, so the lab and the other pages don't change; checked element by
element.

**D34. Style is two big cards** (7 Dec)
With only two styles, a dropdown hides the choice for no reason. Two cards side by side, big enough to tell apart at a
glance. Each plays its film under the pointer and rests on a still otherwise.

**D35. Editing jumps the film to that thing** (7 Dec)
Each group has a moment in the film where its thing is clearly on screen. Opening the group pauses the film there.
Marks on the timeline show those moments: click one to open its group, drag from it to scrub.

**D36. Show what's being edited, on the film** (7 Dec)
Opening Logo selects the logo with tldraw's handles. Typing the frame's name zooms in on it, drawn the way tldraw
draws a frame being renamed, with no text cursor on the film (that would say the film itself can be typed in).
Clicking someone's name zooms to their cursor. None of this is ever in an export.

**D37. Size moves in 10% steps, per ratio** (7 Dec)
A thin slider became one field with stops from 50% to 130%. Each ratio keeps its own size. Reset sits beside the
field and only shows once the size has moved.

**D38. Seven cursor colours, never shared** (7 Dec)
tldraw's twelve cursor colours were too many, and none gives a white name the 4.5:1 contrast small text needs. Seven,
darkened until white reads at 4.6:1 or more, far apart from each other. Two people can't have the same one.

**D39. Stickers marketing can swap, and one they can't** (7 Dec)
The sticker material changes every sticker, and each of Recommended's three grid stickers can be swapped. "Welcome to
tldraw" stays as it is. An extra sticker for Lite was dropped: one more variable in the motion, with no time to get it
right.

**D40. Errors say what to do** (7 Dec)
A file that can't be a logo is named, with what to try instead. A PNG on a white box loses the box, with a note to
check the edges; a small PNG warns that it may look blurry; Export says why it's dimmed.

**D41. A click on the film plays and pauses it, nothing more** (7 Dec)
The panel is always there, so a click on the logo doesn't need to open anything.

**D42. No click sound** (7 Dec)
A tuned click on every press was built and tried in the editor and on the films page. It added noise to every press
without helping anyone, so it went, code and files.

## Engineering

**D43. Films that are the same every time, and loop to the pixel**
Each film is a function of time. Names and colours come from a shuffle seeded by the customer's name, never at
random, and the last frame lands on the first. That's what let big changes be checked against hundreds of frames,
byte for byte.

**D44. Measure, don't guess**
Export quality, frame times, contrast, font measurements, logo sizes across all 18 samples. When something felt slow
it was measured first. Dragging Size lagged: it ran at 11 frames a second because every step re-made a sticker, so
now it reuses the nearest one while held and makes it exactly once on release.

## How I worked

**D45. My role** (5 Dec)
I designed and specified it, set the engineering standards and made the engineering calls. Claude Code wrote the code
to them, and I reviewed every change.

**D46. Show the work** (5 Dec)
Nothing squashed, and every commit says why. The dead ends are part of the work.

**D47. Decide in the running thing** (5 Dec)
Every choice that shows was decided in the running tool or the lab, in motion, at every ratio, never from a
description or a still. Nothing goes in that I didn't decide.

**D48. Parallel work, careful git** (5 to 8 Dec)
Up to six AI coding agents at once, each on its own branch and worktree with its own job, and written rules for all
of them: who owns which files, merge `main` in before each task (tried first without touching anything), stop and ask
when a merge reaches someone else's code. No rebases or force pushes while building.
At the end, the history was rewritten once to take private chat out of commit messages and old drafts, with every
commit kept.

## The tool, the last day

**D49. Undo and Redo, for every change** (8 Dec)
Without Undo people work carefully, and careful is slow. Every change is a step, a replaced logo included.

**D50. Zoom and full screen** (8 Dec)
Zoom is for checking a small logo up close; full screen is the film as people will see it, with nothing on it to edit.

**D51. More sizes, and Export makes the ones you have** (8 Dec)
Social posts need more than the brief's three sizes: 9:16 is there from the start, and 4:5, 2:3 and 21:9 are a click
away. Export makes exactly the video's sizes, each at its own logo size.

**D52. Checked the way a team would, before shipping** (8 Dec)
A tool other people rely on needs its checks run before it ships, not after: code, interface, worst-case data, motion,
accessibility and real files, each with its findings fixed or decided. The list is in [checks.md](checks.md).

**D53. A size switch cuts instead of gliding** (8 Dec)
**Problem.** In the editor and on the films page, changing a video's size glided the film to its new shape. On the
way, parts of the picture jumped: the logo, the tiles, tldraw's bar, worst of all going to or from 9:16.
**What I found.** The glide wasn't the bug. The films are composed separately for each size: 9:16 is tldraw on a
phone, with its own bar, bigger cursors and the canvas laid out again, and 21:9 and 2:3 are drawn a little bigger. A
glide draws the film at every shape between two sizes, and nobody designed those shapes, so the layout changes
mid-move. I tried five fixes in an afternoon, each checked frame by frame: a blur over the whole film, a blur over only
what changed, a cross-fade between the two ends, a blend of the two layouts, and a fix for the swelling that blend
caused. Each traded one jump for another, and each made the code harder to reason about.
**What I did.** I stopped, reverted all five, and made a size switch an instant cut. A clean, simple transition is
better than a faulty smooth one. A zoom still glides: it only scales the picture, and nothing is laid out again.
**Trade-off.** The switch no longer shows the frame changing shape, and a smooth transition is what I wanted. The
attempts and their reverts stay in the history (D46). The real fix belongs in the films themselves: each part given
its own path between two layouts, designed like any other move (What's next).

## Not built, on purpose

- A real tldraw canvas in the tool (D4).
- The art-directed cut (D24).
- Hard stops on Size: outside a logo's range it turns red, but still lets you go there (D22).
- An extra sticker for Lite (D39).
- A click sound (D42).
- A glide between sizes (D53).
- An agent using the tool through an MCP server (What's next).
- Greys for a multi-colour logo (What's next).

## What's next

**An MCP agent.** Give an agent the cursor names, the use case and a link to the logo, and it builds the video. The
tool already has every input it needs, so making a welcome video could be fully automated.

**Multicolour logos.** Today every logo becomes one solid colour, which flattens logos like Mastercard's, where the
colours are the logo. Next I'd build a greyscale method that keeps the tonal separation between colours. I didn't
have time to build it.

**Size switches that glide, designed in the films** (D53). Each part of a film gets its own path from one size's
layout to the next, timed like any other move, so a switch to 9:16 reads as tldraw turning into its phone layout
instead of a jump. That's motion design work in the films themselves, not a fix in the stage that shows them.

**The art-directed angle** (D24). People have always found a canvas for their work: a cave wall held a story, a
chalkboard a proof, a city wall a voice. tldraw brings that range to software, and each new customer is one more
example. I researched canvases through history, in seven groups from walls and stone to things made to vanish; the
research and a first set of pictures are on the films page.
