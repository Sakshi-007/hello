# Hello

Welcome videos for tldraw's new customers, and a tool that sales and marketing use to make them on their own. My
take-home for tldraw's design engineer role, built on Steve's prototype (his brief is at the bottom).

| | |
|---|---|
| **The films** | [project-hello-app.vercel.app/videos](https://project-hello-app.vercel.app/videos) |
| **The tool** | [project-hello-app.vercel.app](https://project-hello-app.vercel.app) |

Made for desktop. Exporting needs a recent Chrome, Edge or Safari.

## What I did

- I researched who tldraw's customers are, set the direction from it, and drew every frame of the two final films by hand.
- I designed the tool and its interactions for the people who'll use it: sales and marketing, not designers.
- I made the engineering calls, set the quality bar and directed the build, with Claude Code writing the code to them.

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
| `/videos` | The two films, and Behind the scenes |
| `/stickers` | The sticker lab |

Videos are kept in your browser (IndexedDB). Export runs in the browser too (WebCodecs and `mp4-muxer`).

## Read next

- [Decisions](docs/decisions.md): the what and why, top five first.
- Journeys: [motion design](docs/journey/motion-design.md), [interaction design](docs/journey/interaction-design.md),
  [engineering](docs/journey/engineering.md).
- [Checks](docs/checks.md): every check I ran, with its worst case and result.
- [AGENTS.md](AGENTS.md): the detail, for anyone (or any agent) about to change the code.

The history is kept whole: nothing is squashed, and each commit says why.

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
