# C5: real files check

Tue 8 Dec. Her "Before sending" list (Notion): real MP4s at every ratio, the loop seamless, files that play on X and
LinkedIn, the export in Safari and Firefox; every sample logo, with the Roam PNG, a colour logo on white, very wide
and very tall marks, long names; the first run, and the error states for a broken or unsupported file.

## How it was checked

- **Every file:** the tool's own export (`exportVideo`, WebCodecs) in Chrome. Every sample logo (18) and every
  worst-case logo (9 of the 10; Acme's is broken on purpose), in both films, at all 7 sizes: **364 MP4s**. Each
  was read with `ffprobe`, decoded frame by frame with `ffmpeg`, and its end state (the thumbnail's moment) laid out
  in sheets for each film and size.
- **The real path:** on the production build (`vite preview`), in a fresh browser: the first run, New video with
  a sample, Create video, Export, and every size downloaded from the dialog.
- **Apple's player:** 14 files (both films, every size) decoded in full by macOS's own video stack (`avconvert`,
  AVFoundation: what Safari, iPhone and QuickTime use).
- **The loop:** the step from the last frame back to the first, against every other step in the same film.
- **Error states:** 21 odd files dropped into New video on the production build: wrong types (JPG, WebP, GIF, PDF,
  text), damaged ones (a web page saved as `.png`, a cut-off PNG, a 0-byte SVG), empty ones (all clear, all white,
  an empty SVG), and hard ones (8000 × 8000, white on white, white on clear, SVG with `<style>`, with live text, with
  a script, `.SVG` in capitals, an SVG named `.png`).
- **X and LinkedIn:** the files against their published limits (sources below). No post was made: that's hers.

## What holds

| What | Worst case | Result |
| --- | --- | --- |
| The files | 364 MP4s, both films, 7 sizes, 27 logos | Every one H.264 High, yuv420p, 30 fps, square pixels; 270 frames (Recommended, 9 s) or 240 (Lite, 8 s); index at the front, so a file starts playing before it has all loaded; 0.8 to 3.6 MB |
| The loop | Every file | The step from the last frame to the first is no bigger than an ordinary one: in every file it is under the 60th percentile of the film's own steps |
| Apple's player | Both films, all 7 sizes | Every frame decodes |
| The real export | Fresh browser, production build, all four starting sizes from the dialog | Made and downloaded in 12 s, file names right, no console errors |
| Logos | All 18 samples, the Roam PNG, a colour logo on white, a 12:1 wordmark, a tall crest, an app icon, a hairline mark, a white logo | Every sample sits in its place at every size; the worst cases too, but for 2 and 5 below |
| First run | A fresh browser on the production build | The film, "A video for every partner", New video; no console errors or warnings |
| Wrong type | JPG, WebP, GIF, PDF, text | "“logo.jpg” can’t be used. Choose the logo as an SVG or a PNG." |
| Damaged | A web page saved as `.png`, a 0-byte SVG | "“fake.png” couldn’t be opened. It may be damaged; try another copy." The logo already in stays in |
| Empty | All clear PNG, empty SVG | "“blank.svg” is empty. Choose the file with the logo in it." |
| A colour logo on white | PNG | Background removed, "We removed the background. Check the edges look clean." |
| SVGs as brand kits make them | `<style>` classes, `.SVG`, a `<script>` | Drawn right; the script never runs (an image can't run one) |
| X | Limits: H.264 High, 1:3 to 3:1, up to 40 fps, 512 MB | All within, but for 9 (21:9's width) |
| LinkedIn | Limits: H.264 in MP4, 256 × 144 to 4096 × 2304, 1:2.4 to 2.4:1, 10 to 60 fps, 3 s to 15 min, at least 75 KB | All within |

## Findings

Ranked. None stops a send. Each is hers to call.

| # | What | Where | Fix |
| --- | --- | --- | --- |
| 1 | **MEDIUM.** A PNG logo that's small on a big white canvas keeps its white box, and the films draw that box as a black block (with the "black block" warning). An 8000 × 8000 white PNG with an 820 × 120 mark does it: the mark is under 0.2 % of the image, and the background removal takes "next to nothing left" to mean there was no box. Brand kits do export artboards with a lot of white round the logo. | `src/lib/logo.ts`, `removeBackground`: `left < N * 0.002` | Count what's left in pixels, not as a share (or a much smaller share), and call a file with nothing left "empty" |
| 2 | **MEDIUM, worst case only.** A 12:1 wordmark in Recommended at 9:16: the logo fills the frame's width, so the scribble sticker and Max's name tag sit on "Northwind". Every sample is clear of them. | `src/lab/directions/option-d.ts` (the films' code) | Hers: leave it (no sample is that wide), or move the top-left sticker and cursor up when the logo is that wide |
| 3 | **LOW.** An all-white PNG gets the "black block" warning, not "is empty". | `logo.ts`, same line as 1 | Comes with 1 |
| 4 | **LOW.** File names drop letters that aren't plain Latin: "Wiśniewska" → `wi-niewska-…mp4`, Vietnamese → `c-ng-ty-nh-s-ng-m-i-ra-m-t-…mp4`, a Japanese or Arabic name → `logo-loop-…mp4`. | `src/lib/export.ts`, `fileNameFor` | Strip the accents first (`normalize('NFKD')`), and keep any letter or digit (`\p{L}\p{N}`) |
| 5 | ~~**LOW.** A tiny PNG (48 × 16) is drawn soft, with nothing said.~~ **Withdrawn:** New video and the Logo group already say "This logo is small, so it may look blurry in the video. A bigger PNG, or an SVG, will look sharp." The sweep went round that sheet, so it didn't show. | | |
| 6 | **LOW.** An SVG whose words are live text (not outlined) draws them in a stand-in font: the brand's font isn't there. | `logo.ts` | A note when the SVG has `<text>`: "This logo has live text, so it may not use its own font. Outline the text, or use a PNG." |
| 7 | **LOW.** A cut-off PNG is taken: Chrome draws the part it could read. | `logo.ts`, `loadImage` | Rare. `img.decode()` may catch it; or leave it |
| 8 | **LOW.** An SVG saved with a `.png` name says "couldn’t be opened". | `logo.ts`, `isSvg` trusts the type | Rare. Look at the file's first bytes when a PNG won't open |
| 9 | **INFO.** 21:9 is 2520 × 1080. X's own docs give no largest size; third-party guides give 1920 × 1200. X may scale it down or turn it away. | `src/lib/types.ts` | Hers: leave it, or make 21:9 1920 × 823 |
| 10 | **INFO.** The files are tagged BT.709 colours with sRGB's curve (`iec61966-2-1`), as Chrome makes them. Every player tried reads them right. | Chrome's encoder | None |
| 11 | **LOW, seen after fix 1.** A big file with a small mark (8000 × 8000, the mark 820 px across) is shrunk to 2048 before its white is trimmed, so the mark keeps only 211 px: it's called small and drawn soft, though the file had enough. | `logo.ts`, `prepareLogo`: `MAX_RASTER` applies to the whole file | Find the ink's bounds on a small pass, then draw only that part at up to 2048 |

## Her calls, and the fixes (8 Dec)

| # | Her call | Fix |
| --- | --- | --- |
| 1 | Fix it | `logo.ts`: what's left after the flood is counted in pixels (at least 64, an 8 × 8 square), not as 0.2 % of the image. An all-white file now loses its box and reads as empty (3 comes with it); nothing left on a light grey box (a white logo on #eee) keeps its box, as before. Checked: all 18 samples and the Roam PNG give the same pixels as before; of the 22 test files only three change, the three meant to (8000 × 8000 and 4000 × 4000 with small marks now cut out, all white now "is empty"). The film draws the mark, not a block. |
| 3 | Show "is empty" | Came with fix 1: an all-white PNG says "“all-white.png” is empty. Choose the file with the logo in it." Checked again on the production build. |
| 6 | Warn | `logo.ts`: an SVG with `<text>` gets an amber note in New video and the Logo group: "Outline the text in this SVG so it shows in its own font." Checked: `text.svg` shows it; the other SVGs and the samples don't (none has live text). |
| 8 | Say so | `logo.ts`: a `.png` that won't open but starts like an SVG (`isSvg`'s own check) says "This looks like an SVG saved as .png. Save it as .svg and try again." Checked with `svg-named.png`; a web page saved as `.png` still says "couldn’t be opened". |

## Not checked here (hers)

- **Safari and Firefox.** Firefox isn't on this Mac. Safari (27) can be driven only once remote automation is turned
  on (its Develop menu, and `safaridriver --enable` with her password). Or by hand: open the live link in each,
  make a video, export one size.
- **Playing on X and LinkedIn.** That needs a real post (a private or draft post would do). The files meet both sites'
  published limits, but for 9 on X.

## Sources

- X: [X API media best practices](https://docs.x.com/x-api/media/quickstart/best-practices) (1:3 to 3:1);
  [Typefully](https://typefully.com/blog/video-formats-twitter) and [Zernio](https://docs.zernio.com/platforms/twitter/media)
  (1920 × 1200, 40 fps).
- LinkedIn: [video sharing help](https://www.linkedin.com/help/linkedin/answer/a548372).

The harness lives outside the repo (the job's tmp `c5/`: `ex.mjs`, `sweep.mjs`, `ui.mjs`, `ui2.mjs`, `seam.py`,
`sheets.py`). The sheets and stills are in sakshi-assets `hello/tool-c5/`.
