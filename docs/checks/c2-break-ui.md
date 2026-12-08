# C2 part three: break-ui, the worst data a marketer could give the tool

Tue 8 Dec. Home, New video, the editor, and Export, tried with the worst names, logos and counts a real marketer
could hand them, inside the tool's own limits (a name 80, Use case 28, a cursor 20). Nothing was changed in the
tool to make a break: the data went in where hers does, through the video store.

**The switch (dev only):** `localhost:5173/?data=worst` opens it, bottom left, on Home and in the editor. Demo (her
own videos), Worst case (ten videos), Empty (the first run), One, 150 (two years of videos). Each set but Demo is its
own browser database, so her videos are never touched. A set is filled again each time it's picked, and keeps your
changes until then, through reloads. Close goes back to her videos and hides the switch. Code: `src/lib/data-switch.ts`,
`src/lib/worst-data.ts` (the ten videos and their logos), `src/tool/DataSwitch.tsx`. A build has none of it.

**Worst case, one failure per video:** the longest name (80), "X", a name with no space to break at, Japanese, Arabic,
an emoji first, Vietnamese marks, two called "Untitled"; a very wide logo (12 to 1), a tall crest (1 to 3), a 48 × 16
PNG, a white logo, an app icon on its own colour, four colours, a hairline logo, an SVG with no size; and two New video
can't make (it checks the logo before the video exists): no logo, and a stored logo that's broken, put straight
into the store to see how the tool copes if one ever goes missing. The first video also has all seven sizes, 21:9 shown, the logo at 130 % everywhere, long
cursor names and the longest sticker words. Every name is made up.

**Checked at:** 1440 × 900, and 720 × 450 for 200 % zoom (as C2 part two did). No dark mode or right-to-left layout:
the tool has neither. No console errors in any run. All findings were seen in screenshots, except 9 (reasoned from
the CSS). Finding 3 was first rated Broken; her question (can a video exist without a logo?) showed it can't
happen through the tool, so it's Fragile.

## What broke

| # | Severity | Where | Worst case | What happens | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Broken | Export | 7 sizes, 200 % zoom | The sheet is 542 tall in a 450 window, and nothing scrolls: its title and × sit 46 px above the top, and 21:9's row is below the bottom (Esc still closes). The player's "30 fps" is cut at the sheet's right edge. | Cap it at the window less 48 and let the middle scroll, as C2 fix 3 did for New video (`max-h-[calc(100dvh-48px)]`, `overflow-y-auto` on the middle) |
| 2 | Broken | Size switch | 6 or 7 sizes, 200 % zoom | Wider than the stage (400 wide). With six, the + is under the panel, so the seventh can't be added. With seven, 16:9 starts 10 px off the stage and 21:9 ends 10 px under the panel. | See decision A |
| 3 | Fragile | Home card | A stored logo that can't be opened (New video can't make one; only storage going wrong could) | The card says "No logo yet", which isn't true. The editor says "This video's logo couldn't be opened. Choose it again." | Tell "none" from "can't be opened" in `useLogo`; the card says "Logo couldn't be opened" |
| 4 | Ugly | Cursors, shut | "Aleksandra Kowalczyk, Maximilian Schröder, Bartholomew Fitz" | Cut in the middle: "Aleksandra K…tholomew Fitz". Maximilian disappears, and two names are cut mid-word. The middle cut is right for a file name, whose end is its type, but wrong for a list. | Cut lists at the end: "Aleksandra Kowalczyk, Maxi…". Logo keeps its middle cut |
| 5 | Ugly | Style card, Lite | A 12 to 1 wordmark at 130 % | The card's 1.6× close crop cuts the logo: "Northwind Industries Holdi". The film itself keeps it whole at every size. | See decision B |
| 6 | Ugly | Delete sheet | The 80-character name | The title loses its end: "Delete “Northwind Industries Holdings — enterprise launc…", with no closing quote and no question mark. | Let the sheet's title wrap to a second line |
| 7 | Fragile | Home card | Any name over about 40 characters | Cut with "…" and nothing shows the rest (Rename does, but that's a change). | `title` on the name, so a hover shows it whole |
| 8 | Fragile | Home, 150 videos | 150 cards | Each card prepares its logo at full size (2048 on the long side, 3.9 MB on average): about 590 MB of canvas for 150. The page still opens quickly here (no long task over 150 ms), but it uses more memory with every video. | Prepare a card's logo at card size, and only once the card scrolls into view; the full size only for playing |
| 9 | Fragile | Home search | A query with no space or hyphen, over 240 px | The no-match line has no break rule, so the word would run past the window's right edge. (A hyphen saves the one tried.) | `[overflow-wrap:anywhere]` on `#no-match` |
| 10 | Fragile | New video, Rename | A pasted name over 80 | It stops at 80 with no sign; "and more" is just gone. The panel's fields show "26 / 28". | See decision C |

Where each fix goes: 1 `src/tool/ExportDialog.tsx:156`; 2 `src/tool/SizeSwitch.tsx:191`, `src/tool/size-switch.css`;
3 `src/pages/Dashboard.tsx:221` and `:436` (useLogo); 4 `src/components/ui/accordion.tsx:71` (a group says how
it's cut); 5 `src/tool/FilmLoop.tsx:30` (CROP); 6 `src/pages/home-parts.tsx:56`; 7 `src/pages/Dashboard.tsx:240`;
8 `src/pages/Dashboard.tsx:436`, `src/lib/logo.ts:5`; 9 `src/pages/Dashboard.tsx:103`;
10 `src/pages/NewVideoDialog.tsx:267`, `src/pages/Dashboard.tsx:324`.

## Decisions for her

- **A. Seven sizes on a narrow stage.** My pick: the segments narrow to fit the stage (60 to 44 each), as macOS's
  segmented controls do, so all seven and the + stay on screen; only at 200 % zoom or a small window, nothing changes
  at 1440 × 900. The other ways: the switch scrolls sideways, keeping the shown size in view (hides sizes), or it
  wraps to two rows (moves the film down).
- **B. Lite's card and a very wide logo.** My pick: for a logo wider than the close crop, the card eases its crop out
  just enough to keep the logo whole. The other way: leave it, since the film is right and the card is only a
  preview.
- **C. A name over 80.** My pick: leave it. No real customer's video name gets close, and a counter on a name field
  is noise. The other way: show "80 / 80" once it's reached, as the panel's fields do.

## Her calls, and the fixes (Tue 8 Dec)

She said yes to all seven plain fixes; A as I picked it; B left as it is ("it's fine really"); C fixed her way, a
counter. All checked at 1440 × 900 (nothing changed there) and 720 × 450, with no console errors; typecheck and build
pass.

| # | Commit | What it does now |
| --- | --- | --- |
| 1 | `bd9311f` | The preview shrinks for the window's height only to 352 across (the 319 player pill, 16 spare each side); past that the dialog stops at the window less 24 and, under its header, the preview and rows scroll. Seven sizes at 200 %: 384 × 402, it opens with the size on screen in view. |
| 2 (A) | `c7b2925` | Every size narrows alike to fit, down to 48, not 44: at 44 the hover × had no room beside "16:9" (22 across). Still too wide at 48, the switch moves left of centre just enough to keep the "+" 8 clear of the panel. Seven at 720 × 450: 48 each; at 800 × 600: 53, centred. |
| 3 | `c6d35ce` | The card says "Logo couldn’t be opened" for a stored logo that can't be; "No logo yet" only when there's none. |
| 4 | `224fcca` | The shut Cursors group cuts at the end: "Aleksandra Kowalczyk, Max…". A group says how it's cut (`cut`); Logo keeps the middle. |
| 5 (B) | none | Left, her call: the film is right, the card is a preview. |
| 6 | `61f36eb` | A sheet's title wraps (66 tall for two lines; one line stays 48), so Delete keeps its closing quote and "?". |
| 7 | `c6d35ce` | A cut name shows whole in the tool's tooltip, under it, only when it's cut. |
| 8 | `c6d35ce` | A card reads its logo only within a screen of the window, at full size (so its measures are the editor's), then keeps a copy 1024 on its long side and frees the big one. 150 videos: 27 cards read on opening, about 2 MB each with the film's ink copy (was 3.9 MB for the logo alone, on every card). |
| 9 | `c6d35ce` | The no-match line breaks anywhere; a 57-character query with no space stays inside a 720 window. |
| 10 (C) | `b710ade` | "n / 80": on New video's Name line (as the panel's "21 / 28"), and under Rename's field at its right end. Screen readers hear "n of 80 characters". |

## Seen on the way (not from the data)

- Home warms New video's twelve samples at full size (about 43 MB, seen while measuring fix 8). It doesn't grow with
  the videos, so it's left.
- The search box's clear × was Chrome's own blue one. Her call (8 Dec): black. It's now the tool's ink, the sheets' × at 16, 12 from the right as the magnifier is from the left (`tool.css`); a click still clears.

## What held up

- **Names:** the 80-character one on the cards, in the editor's top bar (whole at 1440) and in New video; "X"; the
  one with no space; Japanese, Arabic (reads right to left), an emoji first, Vietnamese marks (not clipped), on the
  cards, the top bar, the panel and in the films' frame names and cursor tags. Two "Untitled" cards: their dates
  tell them apart.
- **File names:** cut in the middle so ".svg" stays, in the Logo group and New video's red line (the line wraps
  whole).
- **Logos:** the very wide one stays inside both films at 21:9 and 9:16 at 130 %; the tall crest; the white one
  (drawn in ink); the app icon on its own colour (the amber note says so); four colours; the hairline one; an SVG
  with no size. The 48 × 16 PNG is blurry, but the Logo group's amber note says so.
- **No logo:** the stage says "Drop a logo here" and Export greys. **A broken one in the editor:** the red line and
  "Choose it again".
- **Sizes:** seven at 1440 × 900, in the switch and in Export; one size can't be removed.
- **Counts and dates:** Empty is the first run; One says "Your videos 1"; 150 makes a full grid that searches.
  "just now", "1m ago", "59m ago", "23h ago", then dates, a year back and more.
- **Panel fields:** long cursor names, a 26 of 28 Use case.
