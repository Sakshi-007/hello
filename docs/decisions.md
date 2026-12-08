# Decisions

Every call that shaped Hello, with why, and what I didn't do. Where a decision was later changed, the entry says so.
The journey tells the same story in order, dead ends included: [motion design](journey/motion-design.md) and
[interaction design & engineering](journey/interaction-design-and-engineering.md). Dates are December 2026.

The five that shaped everything else:

- **D3** The tool is for sales and marketing, not designers.
- **D7** tldraw as it really is, read from its own source.
- **D15** The making is the film.
- **D28** Design in Figma first, then build to match.
- **D29** Connect, don't copy.

## Who it's for, and what to make

**D1. For modern tools with an opinion on design** (5 Dec)
tldraw's users sit between product people and backend engineers: the founders and PMs who push for it, and the
design engineers and frontend developers who build with it. So the post has two viewers. One asks "who else trusts
tldraw?", and the logo answers that. The other asks "is this well made?", and the craft of the motion answers that.
The direction I kept: sharp, human, but not soft.

**D2. Spend the time on the interactions and the film** (5 Dec)
Less is more. It's a marketing asset, so it should have character and be on-brand; tldraw's brand is quiet, which is
a chance to give it some. Making "the best tool ever" was never the goal.

**D3. The tool is for sales and marketing, not designers** (5 Dec)
The flow is: X is a customer, drop in their logo, check it at every size, export. So it's not a Canva-style editor.
A few styles that each look finished with zero edits, and only the controls worth having ("generous but not
infinite"). The type, the motion, its timing and the layout are locked. The list of controls changed as the films
did; where it landed is D30.

**D4. No real tldraw canvas inside the tool** (5 Dec)
Putting the tldraw SDK in the tool would have taken about a day I didn't have. tldraw's look is drawn by our own code
instead (D7). This is on record as a choice, not something I missed.

**D5. Wordmarks, always** (6 Dec)
Plenty of brands are wordmark only, so the whole wordmark is the rule that works for every customer. tldraw's Roam
Research sample is the icon alone, so it's left out of the lists; a "Roam" wordmark, taken from its site's header,
stands in.

## tldraw, as it really is

**D6. tldraw is clearly there in every option** (5 Dec)
The first rounds could have been any brand's logo reveal. From then on, every film is on tldraw's canvas, with its
toolbar, its cursors and its shapes.

**D7. Only what tldraw really has, read from its source** (5 Dec)
The toolbar, the badge, the cursor and its name tag, the selection, frames, notes, arrows, the laser and snap lines
are ported from tldraw 5.7.0's published source, not drawn by eye. tldraw has no rulers, so the films don't show any.
A thrown canvas slows with tldraw's own camera friction. The one liberty is the multiplayer cursors, since nobody
knows what someone else's cursor looks like. Smaller liberties are written down where they happen (a sticker dragged
out of the image button; a collaborator's pan moving our view).

**D8. References are mood, never a source** (5 Dec)
An early direction copied a pinned blueprint's colours and grid. It went, and from then on nothing is lifted from a
reference: icons, patterns and palettes come from tldraw itself.

## The films

**D9. A lab before the tool, on the same renderer** (5 Dec)
A page with every direction playing at every ratio, with sliders, to find the style in motion. The tool is the simple
version of it, drawn by the same code.

**D10. Deep, not wide** (5 Dec)
The second round was 31 variants in one evening, and none of it worked: the logo in the middle with an effect round
it. From then on, three directions at most, one at a time, each taken all the way. And judged in motion, not as stills.

**D11. Crisp and real: no faked materials** (5 Dec)
An embossed "real canvas" made from code noise looked like fake stone and softened every edge. Materials faked in
code went (emboss, cyanotype, riso). Exact detail is the bar.

**D12. Hands move like hands** (5 Dec)
An aimed mouse move is a quick stroke that lands a little short, then a small correction. A drag is slower than a
point, a wrist traces an arc, and people settle before they press (Woodworth; Meyer et al.; Fitts; Flash and Hogan).
Every cursor in every film moves from one shared model of this.

**D13. The logo is one colour, and the brand's colour goes beside it** (6 Dec)
Multicolour logos were too much colour, and logo files don't agree (some are all white, some take the text colour).
So the logo is black on tldraw's white and white on black. The brand's colour, looked up on the brand's own site,
goes on the tile next to it.

**D14. A real tldraw frame, named for what the customer builds** (6 Dec)
People know how a frame gets made in tldraw, so the films make one round the logo. Its name is what that customer
builds with tldraw ("Stitch" for Google), with a public source for each; with no source it stays tldraw's own
"Frame". Nothing is made up, and the tool asks marketing for it. The name appears already set: renaming it on camera
would make the film too busy.

**D15. The making is the film** (6 Dec)
The multiplayer making (a frame drawn round the logo, a sticker put on it, people coming and going) is the heart of
every option; only the opening and the ending change. It became one shared module, so a fix to it shows in every film
at once. Each step of that move was checked against 720 frames rendered before it, pixel for pixel.

**D16. Always moving, like butter** (6 Dec)
No dead holds. Hand-offs overlap instead of waiting their turn, snaps are quick springs that land softly, and shapes
morph into the next where they can. The only near-still moment is a short read of the finished canvas. Checked by
rendering the films frame by frame and listing every stretch where nothing moves, or where something jumps.

**D17. Every move has a cause** (6 Dec)
A frame-by-frame review found Pull it in's ending louder than the pull it ended, with nobody behind it. Motion with
no hand behind it reads as a machine. Now a person throws the canvas, and another drags the divider back.

**D18. Their logo in the first half second; tldraw at both ends** (6 Dec)
The hook is the customer: people see who tldraw now works with before they scroll past. Opening and closing on
tldraw's mark makes the whole video tldraw's.

**D19. One main move at a time** (7 Dec)
Someone scrolling a feed sees it once. So each film is tested as a first-time viewer would see it: one main thing
happening at any moment.

**D20. Two films: Recommended and Lite** (7 Dec)
Of five finished films I kept two. The other three are on the films page with my reasons. *A splash of colour* was
the only one with colour, and for a brand that barely uses colour it was the one to let go. *Pull it in* told the
story through its motion, but looked too simple. *Canvas in canvas* was too much at once for 8 seconds; it could work
at 12.

**D21. Recommended is 9 seconds** (7 Dec)
Once the sticker is moved to the frame's corner, the film snapped straight back to the mark, and it felt rushed. I
gave it a stay of about a second on the finished canvas, tried 8.7 and 9 seconds, and went with 9. Lite is 8, as the
brief asks.

**D22. Logos sized by shape and weight, centred by eye** (6 to 7 Dec)
The same width for every logo made long ones tiny; the same height made them huge. Now a compact logo gets the same
area as Google's, a long one keeps more of its height (its width grows by its ratio to the power 0.75), and every
logo is evened out by how heavy its ink is. Logos are centred on their letters, not their tails: a part hanging below
the baseline counts for a quarter. Checked on all 18 samples at all four ratios. A minimum and maximum box per ratio
was built and then parked: Size kept moving past them, which made it look broken.

**D23. Four sticker materials, quiet and real** (6 Dec)
Digital, Paper, Aluminium and Foil. Ten more were made and lit from both sides (holographic, glitter, lenticular,
mirror and others), and most were too playful or too colourful. The nine I didn't take are on the sticker sheet's
Others tab.

**D24. The art-directed cut waits** (7 Dec)
People have always found a canvas for their work: a cave wall, a chalkboard, a napkin. This cut would tell each
announcement as part of that longer story. It didn't make this round: I put my time into two styles marketing can run
on their own. It's on the films page under What's next.

## The tool

**D25. Two links, one repo** (7 Dec)
Reviewers shouldn't have to find their way around a site, so there are two links: the films and the tool. Both live
in this fork, the tool at `/` and the films at `/videos`.

**D26. The films page wears the editor's shell** (7 Dec)
The same stage, player and rail of cards as the editor, so it reads as part of the tool. A logo switcher shows the
films holding up with any logo. Behind the scenes holds what I didn't choose and why, with a line under each film
showing how far it got (Idea, Sketch, Blocking, Timing, Polish).

**D27. Desktop only** (7 Dec)
The tool is for people at a desk. On a phone the films page says so and points to example videos; an iPad gets the
full page.

**D28. Design in Figma first, then build to match** (7 Dec)
The tool's look went through more than a dozen rounds in Figma before any of it was built, so I had control over it. Then it was
built to the Figma's measurements, checked side by side.

**D29. Connect, don't copy** (7 Dec)
The tool and the films page call the lab's film code directly. A fix in the lab is a fix in the tool's preview and in
its exports.

**D30. What marketing can change, and what's locked** (6 to 7 Dec)
The panel, in order: Style, Logo, Use case, Stickers, Cursors, then Export. Groups are shut by default, one open at a
time; a shut group shows its value, and Reset only appears once something has changed. Locked: the type, the motion
and its timing, the layout, and the "Welcome to tldraw" sticker, the one playful sticker in the set.

**D31. Flat, light, edge to edge** (6 to 7 Dec)
After rounds I didn't like (dark, floating, cards inside cards, a rounded component kit), the panel docks edge to
edge and nothing floats but the player. No strokes on any component: fill and space separate things, and one
hairline between groups is the only line. Corners are 4 px, and inputs look like inputs. From Figma's own design
panel I took the principles, not the look: groups own their actions, three levels of type, one rhythm.

**D32. SF Pro Rounded, made to work on the web** (7 Dec)
SF Pro Rounded can't ship as a web font. Google Sans Flex has axes for roundness and width, so it's cut to match:
roundness 100, optical size 18, width 89, measured against SF Pro Rounded's stems and line widths to within 1%. The
settings are baked into the font file, so no browser can drop them.

**D33. shadcn underneath, designme's parts on top, scoped** (7 Dec)
shadcn on Radix (the base tldraw's own interface uses), themed with the Figma's values, and designme's segmented
control and tooltip through its theme bridge. All of it is scoped to the tool, so the lab and the other pages don't
change; that was checked element by element.

**D34. Style is two big cards** (7 Dec)
With only two styles, a dropdown hides the choice for no reason. Two cards side by side, with pictures big enough to
tell them apart at a glance. Each plays its film under the pointer and rests on a still otherwise.

**D35. Editing jumps the film to that thing** (7 Dec)
Each group has a moment in the film where its thing is clearly on screen. Opening the group pauses the film there,
and play hides the handles. Marks on the timeline show those moments: click one to open its group, drag from it to
scrub. Four looks for the marks were built side by side and picked by feel.

**D36. Show what's being edited, on the film** (7 Dec)
Opening Logo selects the logo with tldraw's handles. Typing the frame's name zooms in on it, drawn the way tldraw
draws a frame being renamed, with no caret on the film (a caret would say the film itself can be typed in). Clicking
someone's name zooms to their cursor. None of this is ever in an export.

**D37. Size moves in 10% steps, per ratio** (7 Dec)
A thin slider became one field with stops from 50% to 130%. Each ratio keeps its own size. Reset sits beside the
field, not in the group's header, and only shows once the size has moved.

**D38. Seven cursor colours, never shared** (7 Dec)
tldraw's twelve cursor colours were too many, and none of them gives a white name the 4.5:1 contrast small text
needs. Seven, darkened until white reads at 4.6:1 or more, far apart from each other. Two people can't have the same one.

**D39. Stickers marketing can swap, and one they can't** (7 Dec)
The sticker style changes every sticker, and each of Recommended's three grid stickers can be swapped from a shelf.
"Welcome to tldraw" stays as it is. An extra sticker for Lite was dropped: it would add one more variable to the
motion, with no time to get it right.

**D40. Errors say what to do** (7 Dec)
A file that can't be a logo is named, with what to try instead. A PNG on a white box loses the box, with a note to
check the edges; a small PNG warns that it may look blurry; Export says why it's dimmed.

**D41. A click on the film plays and pauses it, nothing more** (7 Dec)
The panel is always there, so a click on the logo doesn't need to open anything.

**D42. No click sound** (7 Dec)
A tuned click on every press was built, and it was too much, in the editor and then on the films page too.

## Engineering

**D43. Films that are the same every time, and loop to the pixel**
Each film is a function of time. Names and colours come from a shuffle seeded by the customer's name, never at
random, and the last frame lands on the first. That's what let big changes be checked against hundreds of frames,
byte for byte.

**D44. Measure, don't guess**
Export quality (46 to 50 dB against the frames as drawn, past what the eye can tell), frame times, contrast ratios,
font measurements, logo sizes across all 18 samples. When something felt slow, it was measured first: the Size
slider dropped to 11 frames a second because every step re-made a sticker, so now it reuses the nearest one while
held and makes it exactly once on release.

## How I worked

**D45. I direct and design; Claude writes the code** (5 Dec)
Claude wrote the code and proposed options. I made the calls, judged every round, and drew the final films' key
frames and the tool's screens in Figma.

**D46. Show the mess** (5 Dec)
Build in public, never squash, and every commit says why. The dead ends are part of the work.

**D47. Options side by side, one question at a time** (5 Dec)
For any choice that shows, two or more options built next to each other, and I pick. Options only come from my
words; extras are suggested, not built in.

**D48. Parallel sessions, careful git** (5 to 7 Dec)
Up to five sessions at once, each on its own branch and worktree, merging `main` in before each task. No rebases, no
force pushes, no history rewritten.

## Not built, on purpose

- A real tldraw canvas in the tool (D4).
- The art-directed cut (D24).
- Minimum and maximum logo boxes per ratio, and frames shaped by ratio (D22).
- An extra sticker for Lite (D39).
- Undo.
- An agent using the tool through its address or an MCP server: an idea, parked.
- Greys for a multi-colour logo: each of its colours a different grey, so its parts stay apart when the film draws it
  in one colour. Today every logo is one black; greys would change Google in both films. An engineering next step.
- [Anything else to list before sending]
