# Hello

Welcome videos for tldraw's new customers, and a tool to make them.

This is my take-home for tldraw's design engineer role. Steve's brief (at the bottom of this page) asked for two
things: a looping video that reveals a new customer's logo, and an app that sales and marketing can use on their own
to make one for any customer. This fork has both, and the work that led to them.

| | |
|---|---|
| **The films** | [Preview link]/videos |
| **The tool** | [Preview link] |
| **How I got here** | [Decisions](docs/decisions.md) · Journey: [motion design](docs/journey/motion-design.md) and [interaction design & engineering](docs/journey/interaction-design-and-engineering.md) |

Both are made for desktop. Exporting needs a recent Chrome, Edge or Safari.

## Where to start

1. **Watch the films** (`/videos`). Two styles, Recommended and Lite. Change the logo (top right of the film) and the
   ratio (top left) to see them hold up across 18 real customer logos. *Behind the scenes* has the films I didn't
   choose and why, the sticker sheet, and the art-directed cut I'd make next.
2. **Make one** (`/`). Start a new video, give it a logo, pick a style, change what marketing is allowed to change,
   and export MP4s.
3. **Read the decisions** ([docs/decisions.md](docs/decisions.md)): every call that shaped the work, with why, and
   what I chose not to do.

## What I made

**Two films, one idea.** tldraw is a canvas people build on together. So in both films the customer's logo lands on
a tldraw canvas and the people already there welcome it: someone draws a frame round it, named for what the customer
is building with tldraw; someone sticks "Welcome to tldraw" on it. The cursors, the frame, the selection and the
toolbar are tldraw's own.

- **Recommended:** It opens and closes on tldraw, so the brand frames the whole video. The customer's logo appears in
  the first half second, on its own brand colour. That's the hook: people see who tldraw is now working with, so they
  don't scroll past. When the welcome sticker drops, that colour block turns into a canvas, and as you zoom in you see
  it was a tldraw canvas all along. (9 seconds.)
- **Lite:** The same story with less going on. The logo still lands in the first half second, and the whole thing
  plays as one piece in 8 seconds, as the brief asked. The motion comes from the canvas's own selection handles, so
  the tool itself does the reveal.

**A tool marketing can run on their own.** The people using it are in sales and marketing, not design. The flow is:
a new customer, their logo in, a look at every size, export. So every style looks finished without a single edit,
and the side panel holds only what's worth changing:

- **Style:** Recommended or Lite.
- **Logo:** upload an SVG or PNG, or try a sample; its size, set per ratio.
- **Use case:** what they're building with tldraw, written on the frame.
- **Stickers:** what they're made of (Digital, Paper, Aluminium, Foil) and the stickers in Recommended's grid.
- **Cursors:** the people's names and colours.
- **Export:** 16:9, 1:1, 9:16 and 4:3, each made at its own logo size.

Opening a group jumps the film to the moment its thing is on screen and pauses there, with that thing shown as it's
being edited (the logo selected, the frame's name zoomed in on). Marks on the timeline show those moments.

**Room for any logo.** Logos come in every shape. Each one is trimmed, made one colour (black on tldraw's white),
sized by its shape and the weight of its ink, and centred the way the eye sees it, so a hanging "g" or "y" doesn't
push it up. A PNG sitting on a white box loses the box. Every film was checked with all 18 sample logos at all four
ratios.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
```

| Page | What's there |
|---|---|
| `/` | Home: your videos, and a new one |
| `/p/:id` | The editor |
| `/videos` | The films, and Behind the scenes |
| `/lab` | Where the films were made, every one I tried included |
| `/stickers` | The sticker lab |
| `/kit` | The tool's parts, side by side with the Figma (dev only) |

Videos are kept in your browser (IndexedDB). Export runs in the browser too, with WebCodecs (H.264) and `mp4-muxer`,
as in Steve's prototype.

## How it's built

- The films are drawn in code on a canvas, frame by frame, as a function of time. So a frame is the same every time,
  and every loop ends exactly on its first frame. The lab, the tool's preview and its exports all draw with the same
  code: a fix in one is a fix in all of them.
- tldraw's interface, cursors, shapes, frames and selection are read from tldraw 5.7.0's own source and drawn to
  match it, not drawn by eye.
- The tool's interface was designed in Figma first, then built to match it: shadcn (on Radix) with designme's
  segmented control and tooltip, themed with the Figma's values and scoped so it can't change the lab or the other
  pages.
- Its font is Google Sans Flex, cut to match SF Pro Rounded (which can't ship on the web) and baked into one file, so
  every browser shows the same thing.

[AGENTS.md](AGENTS.md) has the details for anyone, or any agent, about to change the code.

## How I worked

- I designed and directed; Claude Code wrote the code.
- Nothing is squashed. The dead ends and U-turns stay in the history on purpose, and each commit's body says why:
  the context, what was tried, what was seen, what was decided, what's next.
- Up to five sessions ran side by side, each in its own worktree and branch: `main` (the tool), `ideas` (ideas I led
  one at a time), `stickers` (the stickers, then the films page), `films` (the films' polish) and `export` (the export
  dialog and Home). Side branches merged `main` in before each task; nothing was rebased or rewritten.

## Credits

- tldraw: the brief, the starting prototype, the sample logos, and the look and behaviour the films are built from.
- Fonts: Google Sans Flex, Inter, Shantell Sans and IBM Plex (SIL Open Font License).
- designme's segmented control and tooltip (MIT; notice in `src/components/designme/`).
- Paper and smudge textures from [ambientCG](https://ambientcg.com) (CC0).
- The art direction's photos belong to their photographers. They're shown for representation only, each credited
  under its pair on the page.

<details>
<summary><strong>The original brief</strong></summary>

Hey, this is Steve. I'd like you to work on a new design for tldraw's customer announcement media assets.

There are two tasks here:

First, I want you to come up with the design itself. It should be a looping 8-second video that reveals the customer's logo. You can view our past announcements and tweets at https://x.com/tldraw (or search `from:tldraw customer` on X). Do your best to grok the brand and the vibe... but feel free to deviate from prior designs, use your own design taste, and come up with something better. It must loop seamlessly and export as MP4 at common social media sizes (16:9, 1:1, 4:3).

Second, I want you to create a new application that our sales and marketing team can use independently to produce these assets in the future. Logos come in all sorts of shapes and sizes, so your design will have to have some flex to it. The application should let a user make any adjustments needed to dial in the design for a given asset.

I took a shot at a prototype with Claude. If it helps, you can check out my prompt in [one-shot-prompt.md](one-shot-prompt.md).

Use my prototype as the starting point and deliver the finished prototype for review. Fork this repo, commit your work, and put the result online somewhere (e.g. Vercel). Send us the link to your fork and the preview so that we can review (steve@tldraw.com or andreas@tldraw.com).

Good luck!

</details>
