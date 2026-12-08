# AGENTS.md

For an agent, or a person, about to read or change this repo. What it is and why: [README.md](README.md), then
[docs/decisions.md](docs/decisions.md).

## Commands

```sh
npm install
npm run dev        # Vite, http://localhost:5173
npm run typecheck  # tsc -b
npm run build      # typecheck, then the production build
```

There are no unit tests. A change is checked by typecheck, build, and looking at frames (see "Checking a change").

## Map

| Path | What |
|---|---|
| `src/main.tsx` | The routes |
| `src/pages/Dashboard.tsx` | Home (`/`) |
| `src/tool/` | The editor (`/p/:id`): `Editor.tsx`, `Panel.tsx` (the side panel's groups), `Preview.tsx` (the stage), `Player.tsx`, `Marks.tsx` (timeline marks), `ExportSheet.tsx`, `tool.css` (the tool's scoped theme) |
| `src/components/ui/` | shadcn parts (Radix), restyled to the Figma |
| `src/components/designme/` | designme's segmented control and tooltip (MIT) |
| `src/lab/` | The films and the lab (`/lab`): `kit.ts` (the `Direction` and `Env` types, seeded random, tldraw's interface drawn), `making.ts` (the shared multiplayer scene), `hand.ts` (how cursors move), `directions/*.ts` (one file per film), `brands.ts` (each sample's brand colour and what it builds with tldraw, with sources) |
| `src/lib/` | `films.ts` (which films the tool offers), `render.ts` (a video's settings to a frame), `export.ts` (MP4 through WebCodecs), `db.ts` (IndexedDB), `logo.ts` (`prepareLogo`: trim, one colour, white box, optical centre), `logo-size.ts` (Size range and steps), `slots.ts` (each panel group's moment in each film), `sticker-slots.ts`, `fonts.ts` |
| `src/stickers/` | The sticker lab (`/stickers`): designs, materials, baking, textures |
| `src/videos/` | The films page (`/videos`). Every word on it is in `words.ts` |
| `sample-logos/` | The sample logos, listed automatically (`src/lib/samples.ts`) |
| `scripts/` | `gen-tldraw-ui.py` (tldraw's icons into `src/lab/tldraw-ui.ts`), `make-ui-font.py` (cuts the UI font), `export-stickers.py`, `export-layers.py` |
| `docs/` | Decisions, the journey, and the build plans for the editor and the films page |
| `taste/tldraw/` | tldraw's look, read from its 5.7.0 source |

## How a film works

A film is a `Direction` (`src/lab/kit.ts`). `draw(ctx, W, H, p, env)` draws one frame of a W × H video at phase `p`,
from 0 to 1 through its loop. `env` carries the prepared logo, the customer's name (which seeds the crew's names and
colours), the take (`variant`), the frame's name, and the tool's settings: logo size, sticker style and picks,
cursor names and colours. A loop is 8 seconds unless the film's `seconds()` says otherwise; Recommended's is 9.
Exports are 30 fps.

The tool offers `FILMS` in `src/lib/films.ts`: Recommended (`figma-d`) and Lite (`selection`). `BEHIND_THE_SCENES`
holds the three not chosen (`snap`, `pull`, `rec-b`), for the films page. Everything else in `src/lab/directions/` is
an exploration, still playable in the lab. Two more not chosen on the films page aren't films: they're MP4s saved
from earlier ideas (`public/videos/not-chosen/`, `kind: 'saved'` in `src/videos/cards.ts`), played as they are, so the
page's logo and size switches lock on them.

## Rules that keep it working

1. **Connect, don't copy.** The tool, `/videos` and `/lab` draw with the same film code. Change a film in
   `src/lab/`, never a copy of it in the tool.
2. **Loops are seamless.** Phase 1 draws the same frame as phase 0. Check the seam after any timing change.
3. **The same every time.** No `Math.random` or clock time inside a draw: use `rng`, `shuffle` and `hash` from
   `kit.ts`, seeded from the customer's name, so a customer always gets the same crew.
4. **Fonts and textures before drawing.** Nothing draws a film until `loadFonts()` (`src/lib/fonts.ts`) resolves. A
   canvas never redraws text that fell back to another font, and an export would keep it.
5. **Exports never show editing aids:** handles, the safe area, zooms, cursor rings, a sticker's pop. Those come from
   the stage only.
6. **Only what tldraw really has.** Copy its look and behaviour from its source (`taste/tldraw/`, `kit.ts`), not by
   eye. The one liberty is the multiplayer cursors. tldraw has no rulers.
7. **The logo is one colour in the films:** black on white, white on black. The brand's colour (`brands.ts`) goes on
   a tile, never into the logo.
8. **The tool's CSS is scoped:** a `tool` class on `<body>`, Tailwind's reset scoped to it, the older pages' CSS in a
   lower cascade layer. When you touch it, check `/lab` and `/stickers` haven't changed.
9. **Any change to logos is checked on all 18 samples at 16:9, 1:1, 9:16 and 4:3.**

## Checking a change

- `/lab?d=<film>&v=<take>&logo=<file>&f=<format>&t=<seconds>` opens a film at a moment. Formats: `landscape` (16:9),
  `square`, `vertical` (9:16), `classic` (4:3). Add `bare=1` for the frame alone, for screenshots.
- `/p/<id>?t=2.2` opens a video in the editor, paused at 2.2 s.
- For a refactor that shouldn't change how a film looks, render frames across the loop before and after, at every
  format, with a few logos (Google, Replit, Playground and BlackRock cover the shapes), and compare them byte for byte.
  Draw them inside the page from the canvas: browser screenshots differ in faint text shading from run to run.

## Common changes

| To | Change |
|---|---|
| Add a sample logo | Put the SVG or PNG in `sample-logos/` (listed automatically), then its brand colour and its tldraw use, with a source, in `src/lab/brands.ts` |
| Change a word on the films page | `src/videos/words.ts` |
| Change the Size range or its steps | `src/lib/logo-size.ts` |
| Change where a panel group pauses the film | `src/lib/slots.ts` (the timeline marks follow it) |
| Recut the UI font | `scripts/make-ui-font.py` |

## Not in the repo

`public/lab-local/` is git-ignored: a stand-in photo for one early exploration (the lab's "builder", which says so
when it's missing) and, on the `ideas` branch, a licensed font (Neue Haas Grotesk). Never commit it. The tool and the
films page need nothing from it.

## Branches

`main` is the submission. `ideas`, `stickers`, `films` and `export` were sessions working alongside it, kept for their
history.
