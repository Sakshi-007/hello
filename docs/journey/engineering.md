# Journey: engineering

The engineering calls I made, the standards I set, and how the build was run. Each part is the problem, my research,
my solution. The raw numbers are in [AGENTS.md](../../AGENTS.md); the other journeys are
[motion design](motion-design.md) and [interaction design](interaction-design.md). Dates are December 2026.

## 1. One renderer for everything

**Problem.** A film plays in four places: the lab (in dev), the tool's preview, its exports and the films page. Four copies
would drift, and a fix in one would miss the others.

**Solution.** One piece of film code, called by all four (D29). A film is a function of time: give it a moment and a
size, and it draws that frame. The lab came first; the tool was built on the same code. Every later fix to a film
reached the tool without anyone moving it.

## 2. The same frames every time, checked frame by frame

**Problem.** A film that changes on every play can't be checked, and an export that differs from the preview can't be
trusted.

**Solution.** Names and colours come from a shuffle seeded by the customer's name, never at random, and the last frame
lands on the first (D43). So before and after any change that shouldn't change how a film looks, I had hundreds of
frames drawn and compared byte for byte. That caught real bugs twice: a font that sometimes loaded late and sat 2 px
low, and names that changed partway through a film because a shuffle wasn't seeded.

## 3. tldraw, from its source

**Problem.** Parts drawn by eye looked fake next to tldraw.

**Research.** tldraw's source is public. I also recorded my own screen using tldraw, to see how its shapes are drawn
and move.

**Solution.** The interface, cursors, shapes, frames and selection are ported from tldraw 5.7.0's source (D7), and its
icons are generated from it by a script, so they match exactly.

## 4. The logo pipeline

**Problem.** Logos come in every shape, colour and file. The same width made long logos tiny; the same height made them
huge. Some files are white on nothing, some are PNGs on a white box.

**Research.** I looked at how logo walls handle mixed logos, and measured all 18 samples.

**Solution.** Every logo goes through one pipeline: trimmed, made one colour, a PNG's white box removed by filling in
from its edges (so the white inside letters stays), sized by its shape and the weight of its ink, and centred on its
letters, not its tails (D22). Sample logos are prepared in the page's idle moments. Any change to it is checked on all
18 samples at every ratio.

## 5. Measure, don't guess

**Problem.** "It feels slow" can be the code, the machine or the eye.

**Solution.** Measure first, then change (D44). Dragging Size lagged behind the pointer: measured, it ran at 11 frames
a second because every step re-made the welcome sticker. Now it reuses the nearest one while held and makes it exactly
once on release. The same standard covers export quality (checked against the frames as drawn, past what the eye can
tell), contrast, font measurements and logo sizes.

## 6. Performance

- Stickers are drawn once and reused; the sticker sheet relights only the stickers in view.
- A paused stage rests instead of redrawing, which cut the main thread's load to a fifth.
- A playing film keeps its pace through a size switch or a zoom; it used to slow down.
- The editor and the films page hold 60 fps.

## 7. One font, the same in every browser

**Problem.** I wanted SF Pro Rounded, and found it only renders in Safari.

**Solution.** I tuned Google Sans Flex's axes to match it, measured against its strokes to within 1%, and baked the
settings into one font file, so no browser can drop them (D32).

## 8. Scoped styles

**Problem.** The films, the labs and the older pages all live in the same app as the tool. The tool's new look (fonts,
colours, buttons) would have leaked into all of them and quietly changed how they look.

**Solution.** The tool's styles only apply inside the tool, so the other pages keep their own look. After every change,
the other pages were checked element by element to make sure nothing had moved (D33).

## 9. Export in the browser

Kept from Steve's prototype and extended: MP4 made in the browser with WebCodecs, each size made at its own logo size.
Editing aids (handles, zooms, cursor rings) are drawn on the stage only, never in an export.

## 10. Running the build

**Problem.** Four days, two films, a tool and a films page, all moving at once.

**Solution.** Up to six AI coding agents at once, each on its own branch and worktree with its own job: the tool, my
ideas, the stickers and the films page, the films' polish, the export dialog and Home, and accessibility. I wrote the
rules for all of them: who owns which files, merge `main` in before each task (tried first without touching anything),
stop and ask when a merge reaches someone else's code (D48). Every task was small, had a bar it had to meet, and was
judged in the running app before the next began.

## How it was built

For each part: what I did, and the bar I set.

### The films

| What | The bar, and how it was judged |
|---|---|
| The motion lab | Every direction at every ratio, with sliders, so motion is judged moving |
| The cursor model | Every cursor moves the way research says people move a mouse; watched in every film |
| The shared making | Moved into one piece of code in small steps, each step frame for frame identical to the one before |
| Recommended and Lite | Built to my hand-drawn frames, then timed in the lab; every frame read for holds and jumps |
| The loops | The last frame lands on the first, to the pixel; checked after every timing change |
| Polish | Every film at every ratio with all 18 samples; 9:16 with tldraw's phone interface |

### The tool

| What | The bar, and how it was judged |
|---|---|
| Foundations: theme, font, parts | Built to the Figma's values; the lab and other pages unchanged, element by element; the font within 1% of SF Pro Rounded |
| The editor's frame and player | Every box where the Figma's is, side by side at 1440 × 900 |
| The groups: Style, Logo, Use case, Stickers, Cursors | Every state matches its Figma frame; each group pauses the film on its moment |
| The interactions: marks, name zoom, cursor zoom, click to play | Tried in the running tool, in motion; timings set by eye and written down |
| Export, Home, New video | Each size made at its own logo size; works with no videos and with 150 |
| Undo, Zoom, full screen, more sizes | Every change undoable, a replaced logo included; nothing in an export but the film |
| The checks | Code, interface, worst-case data, motion, accessibility and real files, each with its findings fixed or decided ([checks.md](../checks.md)) |

### The films page

| What | The bar, and how it was judged |
|---|---|
| The frame, the film and the logo switcher | Matches its Figma side by side; all 18 samples, by keyboard too |
| The list of cards | Each card rests on its film's most telling moment; the picked card's look tuned by eye in a small lab |
| The sticker sheet | Live, with the light sweeping, and only the stickers in view relit |
| The art direction | Every photo credited and linked; photos load as you scroll |
| The line under each film not chosen | Matches its Figma at every ratio; read as one sentence by a screen reader |
| Checks, then the merge into `main` | Keyboard, screen-reader names, reduced motion, every sample on every film, a slow network, a small window |
