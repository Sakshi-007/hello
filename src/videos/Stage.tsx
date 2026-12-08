import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { filmSeconds, type Film } from '../lib/films'
import { ratioOf, sizeForFrame } from '../lib/logo-size'
import { swapAt } from '../lab/directions/selection'
import { fillOf, stageOf } from '../lab/making'
import { isPhone } from '../lab/phone'
import { envFor, renderFrame, type Scene } from '../lib/render'
import { getFormat, type Format } from '../lib/types'
import { SegmentedControl, Tip } from '../tool/designme'
import { glideEase, reducedMotion } from '../tool/glide'
import { getFontsVersion } from '../tool/middle-cut'
import { PILL_H, PILL_W, Player } from '../tool/Player'
import { StageLine } from './StageLine'
import { SAVED_WORDS, type FilmWords } from './words'

/**
 * The Videos page's stage with a film picked ("Videos · the logo switcher", 238:1167; 9:16 in 238:1271): the grey
 * left of the rail, holding one column. Top to bottom: the ratio switch (and, from V2, the logo switcher at the
 * other end of its row), the film, the editor's player pill, then the film's title over its text, on the pill's edges.
 *
 * Where things go, measured from the Figma at 1440 × 900 (a 1120 × 900 stage) and kept as rules:
 * - the film is 880 × 495 at 16:9, 120 in from each side (as in the editor), the same share of a smaller stage.
 * - the film's size leaves room for the column (switch 32, 24, the film, 24, the pill 56, 32, the text 68) and 84.5
 *   above and below it at 900 tall, the same share of a shorter stage, so the film is 880 × 495 at 900 tall.
 * - the column itself starts 40 from the top, as the sticker sheet's switch and the art direction sheet do, so the
 *   switch row stays put when you move between a film and a sheet. It was centred (the switch at 84); her ask (7 Dec):
 *   "shift it to the top because there's a lot of empty space on the top", the film at its size. At 900 tall the
 *   film is at 96, the pill at 615 and the title at 703, and a dropped film's stage line shows without scrolling.
 * - the switch's row keeps to the 16:9 film's edges whatever the size, so nothing moves sideways when
 *   you change size; the film sits in the middle of them (9:16 is 278 wide, at x 421).
 * - the switch row and the pill stay 24 from the film whatever its size, and the film stays centred where the tallest
 *   size would be (her ask, 8 Dec: it had a box as tall as the tallest size, so on a taller window a 16:9 film floated
 *   between them). At 900 tall every size is 495 tall, so nothing moves up or down there.
 * - a size switch glides, as the editor's does (her ask, 8 Dec): the film's box over 360 ms on the Size's curve, the
 *   film drawn at each shape between, the switch row and the pill with it. A window resized, another film and reduced
 *   motion land at once. Where it lands on another layout (9:16's phone), only the bits that changed swap under a
 *   short blur (her ask, the same day; "the landing swap", below).
 * - the text keeps to the pill's edges: as wide as the pill (530) and starting where it starts (x 295), her edit of
 *   238:1272, 7 Dec. A longer text runs on down, and the stage scrolls if it must.
 *
 * It owns the clock, as the editor's stage does (src/tool/Preview.tsx), so the rail doesn't re-render every frame.
 * Space plays and pauses from anywhere but a field or a focused button.
 *
 * With reduced motion a film doesn't play by itself (V6): it opens paused on its rail card's still (`still`, the
 * moment she picked for each card), and plays only when asked.
 *
 * A saved video (her call, 8 Dec: ideas 1 and 2, Behind the scenes · Not chosen) plays here too, in the film's box,
 * with the same pill, title, text and stage line: the video keeps its own time and the stage reads it. It was saved
 * with Google's logo at 16:9, so both switches lock on it (LogoSwitcher's `locked`), dimmed, the reason on hover; the
 * page's size and logo stay as they were for the films.
 */

/** The ratio switch's four, in the editor's order (src/tool/Preview.tsx). */
const SIZES = [
  { value: 'landscape', label: '16:9' },
  { value: 'square', label: '1:1' },
  { value: 'vertical', label: '9:16' },
  { value: 'classic', label: '4:3' },
]

/** From the stage's top to the switch: the sticker sheet's and the art direction's 40. */
const TOP = 40
const SWITCH_H = 32
const GAP = 24
/** From the pill to the title. */
const TEXT_GAP = 32
/** The text's room: a title (24), 4, two lines of 20. Kept for it whatever the film's text, so the film never moves. */
const TEXT_H = 68
/** Everything in the column but the film. */
const FIXED_H = SWITCH_H + GAP + GAP + PILL_H + TEXT_GAP + TEXT_H

/** Dev only: `?t=2.2` opens the film paused at 2.2 s, to set beside the Figma's stills (2.2 s). */
const START_AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('t')) || null : null

const stillMotion = reducedMotion

/** A size switch glides this long, on the Size's curve (glide.ts): the editor's stage's (Preview.tsx STAGE_GLIDE_MS). */
const SIZE_GLIDE_MS = 360

/** A film's box, as shown (CSS pixels). */
interface FilmRect {
  w: number
  h: number
}

/** A size switch under way: from where, to where, since when, and from which size. As the editor's (StageGlide). */
interface SizeGlide {
  from: FilmRect
  to: FilmRect
  t0: number
  /** The size the film set off from: a switch caught mid-way, the size it was going to. */
  fromFormat: Format
  raf: number
  /** The logo's on-screen width (CSS pixels) as last drawn. */
  logoW?: number
  /** A switch caught mid-way: the logo's width carries on from where that one had it. */
  fromLogoW?: number
  /** The logo's width at both ends, measured once, and again only if the film or its scene changes mid-switch. */
  ends?: { of: unknown[]; from: number | null; to: number | null }
}

/**
 * The film's box as shown: it glides to `to` when the size shown (`key`) changes on the same film, from wherever it
 * is, as the editor's stage does (Preview.tsx useStageGlide, her ask, 8 Dec: "in the editor it's a smooth glide"). It
 * lands at once when only the stage's size changed (a window resized), on another film or saved video, and with
 * reduced motion. The glide is handed back for the frame loop, which draws the film at each shape between.
 */
function useSizeGlide(to: FilmRect, key: string, sourceId: string, format: Format) {
  const [shown, setShown] = useState(to)
  const now = useRef(to)
  const glide = useRef<SizeGlide | null>(null)
  const last = useRef({ key, sourceId, format })
  useLayoutEffect(() => {
    const was = last.current
    last.current = { key, sourceId, format }
    const g = glide.current
    if (g) cancelAnimationFrame(g.raf)
    glide.current = null
    const from = now.current
    if (from.w === to.w && from.h === to.h) return
    if (was.key === key || was.sourceId !== sourceId || reducedMotion() || !from.w || !from.h) {
      now.current = to
      setShown(to)
      return
    }
    const t0 = performance.now()
    const step = (t: number) => {
      const k = glideEase(Math.min(1, (t - t0) / SIZE_GLIDE_MS))
      const r = { w: Math.round(from.w + (to.w - from.w) * k), h: Math.round(from.h + (to.h - from.h) * k) }
      now.current = r
      setShown(r)
      if (k < 1 && glide.current) glide.current.raf = requestAnimationFrame(step)
      else glide.current = null
    }
    // Caught mid-way, it carries on from what was shown.
    glide.current = { from, to, t0, fromFormat: was.format, fromLogoW: g?.logoW, raf: requestAnimationFrame(step) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.w, to.h, key, sourceId])
  useEffect(() => () => cancelAnimationFrame(glide.current?.raf ?? 0), [])
  return [shown, glide] as const
}

/** How wide a film has the logo at its slot in a W × H frame at this Size; null when there's none or it doesn't say. */
function logoWidthOf(film: Film, scene: Scene, W: number, H: number, size: number): number | null {
  if (!scene.logo || !film.direction.logoBox) return null
  scratch ??= document.createElement('canvas')
  const env = { ...envFor({ ...scene, draft: true }, film.variant), logoSize: size }
  const at = film.direction.logoBox(scratch.getContext('2d')!, W, H, env)
  return at ? at.box.w : null
}
let scratch: HTMLCanvasElement | undefined

/*
 * The landing swap (her ask, 8 Dec: "blur only what jumped, only at the landing"). A film picks its layout by its
 * frame's shape: across or upright (making.ts `land`), and on 9:16 tldraw.com as on a phone (its bar, toolbar, cursors
 * and logo bigger). Gliding, the box changes layout where it crosses one of those. Most crossings are in the glide's
 * quick part and pass unseen; one landing on 9:16 (or on 1:1 from 9:16) comes as the box is all but still, and the
 * tldraw bar jumped there. So at a change of layout while landing, only the parts of the picture that changed swap,
 * on the films' own blur swap (selection.ts swapAt, her tuned close): the old ones blur as they fade, the new ones
 * come into focus. Everything that stayed the same stays sharp.
 */

/** The layout a film picks for a frame's shape, by the films' own rules: across or upright (making.ts `land`), the
 * phone on 9:16, and the sizes drawn bigger (2:3, 21:9: making.ts STAGE and FILL). A change between two frames is a jump. */
const layoutOf = (w: number, h: number) => `${w >= h} ${isPhone(w, h)} ${stageOf(w, h)} ${fillOf(w, h)}`

/** The glide's last stretch: the box within this share of where it lands. */
const LANDING = 0.08
/** The swap's length: the films' close (swapAt: what goes fades and blurs over 240 of its 300 ms, what comes in focus
 * at 300), quicker, so it's done soon after the box lands. */
const LAND_SWAP_MS = 220
/** The blur at its height, a share of the film's short side. Her tuned close's is 12% (SWAP.blur), for a whole
 * window; here only the bits that jumped blur, small things (a bar, a toolbar, a cursor), so less does it. */
const LAND_BLUR = 0.02
/** "What changed" is read this many times smaller than the picture, so a line drawn a pixel over isn't a change. */
const MASK_K = 4
/** A small pixel changed when its red, green and blue moved by more than this between the two pictures, together. */
const SAME = 12

/** A swap under way, from `t0`: the picture laid out the old way, at the moment it began, and its pixels read small
 * (`px`, `pxW` × `pxH`), once. */
interface LandingSwap {
  t0: number
  old: HTMLCanvasElement
  px?: Uint8ClampedArray
  pxW?: number
  pxH?: number
  /** What it was made for: another film, logo, canvas or a box that moves on ends it. */
  of: unknown[]
  pw: number
  ph: number
}

const newCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** Canvases kept for the swap's work, made once: reading pictures small, and the mask as read and softened. */
const scratchOf: Record<string, HTMLCanvasElement> = {}
function scratchCanvas(name: string, w: number, h: number) {
  const c = (scratchOf[name] ??= newCanvas(w, h))
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  return c
}

/** `src`'s pixels, read at `w` × `h`. */
function smallPixels(src: HTMLCanvasElement, w: number, h: number) {
  const x = scratchCanvas('read', w, h).getContext('2d', { willReadFrequently: true })!
  x.clearRect(0, 0, w, h)
  x.drawImage(src, 0, 0, w, h)
  return x.getImageData(0, 0, w, h).data
}

/**
 * Where `after` differs from `before` (its pixels, read MASK_K smaller, `w` × `h`), grown by `grow` small pixels so a
 * blur has room inside it, and soft-edged so it fades into the sharp picture round it. Null if nothing changed.
 */
function maskOf(before: Uint8ClampedArray, after: HTMLCanvasElement, w: number, h: number, grow: number): HTMLCanvasElement | null {
  const p = before
  const q = smallPixels(after, w, h)
  const r = Math.ceil(grow)
  const across = new Uint8Array(w * h)
  let any = false
  for (let i = 0; i < w * h; i++) {
    const j = i * 4
    if (Math.abs(p[j] - q[j]) + Math.abs(p[j + 1] - q[j + 1]) + Math.abs(p[j + 2] - q[j + 2]) <= SAME) continue
    any = true
    const y = Math.floor(i / w)
    const x = i - y * w
    for (let d = Math.max(0, x - r); d <= Math.min(w - 1, x + r); d++) across[y * w + d] = 1
  }
  if (!any) return null
  const img = new ImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    if (!across[i]) continue
    const y = Math.floor(i / w)
    const x = i - y * w
    for (let d = Math.max(0, y - r); d <= Math.min(h - 1, y + r); d++) img.data[(d * w + x) * 4 + 3] = 255
  }
  const raw = scratchCanvas('raw', w, h)
  raw.getContext('2d')!.putImageData(img, 0, 0)
  const mask = scratchCanvas('mask', w, h)
  const mx = mask.getContext('2d')!
  mx.clearRect(0, 0, w, h)
  mx.filter = `blur(${r / 2}px)`
  mx.drawImage(raw, 0, 0)
  mx.filter = 'none'
  return mask
}

let layer: HTMLCanvasElement | undefined

/**
 * `src` over the film on `ctx` (`pw` × `ph`), only inside `mask`, `blur` device pixels soft, at `alpha`. The blur is
 * made small and scaled up (at most 6 pixels where it's made): a full-size heavy blur stalls a frame. The picture's
 * edges are carried out first, so a bit at the frame's edge (the bar) blurs into its own colours, not into nothing.
 */
function overlay(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, mask: HTMLCanvasElement, pw: number, ph: number, blur: number, alpha: number) {
  if (alpha <= 0.002) return
  const k = Math.max(1, blur / 6)
  const w = Math.ceil(pw / k)
  const h = Math.ceil(ph / k)
  layer ??= newCanvas(w, h)
  if (layer.width < w || layer.height < h) {
    layer.width = Math.max(layer.width, w)
    layer.height = Math.max(layer.height, h)
  }
  const x = layer.getContext('2d')!
  x.clearRect(0, 0, w, h)
  if (blur >= 0.5) {
    const m = (blur / k) * 2
    x.filter = `blur(${blur / k}px)`
    x.drawImage(src, -m, -m, w + 2 * m, h + 2 * m)
  }
  x.drawImage(src, 0, 0, w, h)
  x.filter = 'none'
  x.globalCompositeOperation = 'destination-in'
  x.drawImage(mask, 0, 0, w, h)
  x.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = alpha
  ctx.drawImage(layer, 0, 0, w, h, 0, 0, pw, ph)
  ctx.restore()
}

/** What the stage plays: a film, drawn by the films' code for the page's logo, or a saved video (cards.ts). */
export type StageSource =
  | { kind: 'film'; film: Film; scene: Scene }
  | { kind: 'saved'; id: string; video: string; seconds: number }

export function Stage({
  source,
  words,
  sizeId,
  onSize,
  logoSwitcher,
  still,
}: {
  /** The film, with the logo, the customer's name and the settings it reads (its scene); or a saved video. */
  source: StageSource
  words: FilmWords
  sizeId: string
  onSize: (id: string) => void
  /** The logo switcher, at the right end of the switch's row (V2). */
  logoSwitcher?: ReactNode
  /** The rail card's still, 0 to 1 of the film: where it opens, paused, with reduced motion. */
  still: number
}) {
  const saved = source.kind === 'saved' ? source : null
  const film = source.kind === 'film' ? source.film : null
  const scene = source.kind === 'film' ? source.scene : null
  const sourceId = saved ? saved.id : film!.id
  // A saved video is 16:9 whatever size the page is on; the page keeps its size for the films.
  const shownSize = saved ? 'landscape' : sizeId
  const format = getFormat(shownSize)
  const seconds = saved ? saved.seconds : filmSeconds(film!)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const reasonId = useId()
  const playedRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  // Where a film opens: playing from its start, or with reduced motion paused on its still (`?t=` first, in dev).
  const openAt = () => (stillMotion() ? still * seconds : 0)
  const [playing, setPlaying] = useState(START_AT === null && !stillMotion())
  const [time, setTime] = useState(() => START_AT ?? openAt())

  // Latest values for the animation loop without restarting it.
  const live = useRef({ scene, film, format, seconds, time, playing, scrubbing: false })
  live.current.scene = scene
  live.current.film = film
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing

  // Play or pause, at once for the loop too, so a pause stops on the frame it was asked on, not the next one (as the
  // editor's, Preview.tsx changePlaying).
  const changePlaying = (on: boolean) => {
    live.current.playing = on
    setPlaying(on)
  }
  // Whether the press on the film was a finger's: a finger plays and pauses on the tap, not the press (below).
  const tapped = useRef(false)

  // A new film starts from its beginning, or with reduced motion paused on its still (not the first one: it may open
  // at ?t=). A saved video starts where the stage's time is.
  const firstSource = useRef(sourceId)
  useEffect(() => {
    if (sourceId !== firstSource.current) {
      firstSource.current = ''
      const at = openAt()
      live.current.time = at
      setTime(at)
      if (stillMotion()) changePlaying(false)
    }
    if (videoRef.current) videoRef.current.currentTime = live.current.time
  }, [sourceId])

  // A saved video plays and pauses with the stage.
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (playing) v.play().catch(() => {})
    else v.pause()
  }, [playing, sourceId])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    // Measured now, before the first paint (V6): waiting for the observer's first call drew one frame at zero width,
    // the text a word to a line, for a quarter of a second on every load and every return from a sheet.
    setBox({ w: el.clientWidth, h: el.clientHeight })
    const ro = new ResizeObserver(([entry]) => {
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's room: 120 in at the sides and 84.5 above and below the column at 1120 × 900 (so 16:9 is exactly
  // 880 × 495 and every other size is 495 tall too), the same share of a smaller stage.
  const insetX = Math.min(120, Math.round(box.w * 0.107))
  const insetY = Math.min(84.5, box.h * 0.0939)
  const availW = Math.max(0, box.w - insetX * 2)
  const availH = Math.max(0, box.h - insetY * 2 - FIXED_H)
  const fitOf = (f: { width: number; height: number }) => Math.min(availW / f.width, availH / f.height)
  const sizeOf = (id: string) => {
    const f = getFormat(id)
    return { w: Math.round(f.width * fitOf(f)), h: Math.round(f.height * fitOf(f)) }
  }
  const [shownBox, glideRef] = useSizeGlide(sizeOf(shownSize), shownSize, sourceId, format)
  const { w: cssW, h: cssH } = shownBox
  // The film's size as the page shows it (React's last commit), for the frame loop, so mid-glide the picture always
  // takes the shape of the box on screen (as the editor's filmCss).
  const filmCss = useRef(shownBox)
  useLayoutEffect(() => {
    filmCss.current = { w: cssW, h: cssH }
  }, [cssW, cssH])
  // The last frame drawn (its layout and shape), and a landing swap under way (above).
  const drawnLast = useRef<{ kind: string; pw: number; ph: number } | null>(null)
  const landSwap = useRef<LandingSwap | null>(null)
  const wideW = sizeOf('landscape').w
  // The switch row and the pill stay with the film, 24 from it, whatever its size (her ask, 8 Dec): the room the column
  // keeps for the tallest size goes half above the switch row and half below the text, so the film stays centred
  // where it was. At 1440 × 900 every size is 495 tall and nothing moves; on a taller stage a 16:9 film no longer
  // floats in a 9:16 box, and changing size moves the switch row and the pill with the film's edges.
  const tallestH = Math.max(...SIZES.map(({ value }) => sizeOf(value).h))
  const slackTop = Math.floor((tallestH - cssH) / 2)
  const slackBottom = tallestH - cssH - slackTop
  // Whole pixels, measured from the stage's own left, so the film is never drawn half a pixel off (blurred).
  const colLeft = Math.floor((box.w - wideW) / 2)
  const filmLeft = Math.floor((box.w - cssW) / 2) - colLeft
  // The pill, and the text under it, on the pill's edges.
  const pillW = Math.min(PILL_W, wideW)

  const draw = (now = performance.now()) => {
    const canvas = canvasRef.current
    const css = filmCss.current
    if (!canvas || !css.w || !css.h) return
    const { scene, film, format, time, seconds } = live.current
    if (!scene || !film) return
    // A size switch gliding: the film drawn quick (Env.draft) at each shape between, as the editor's stage does, the
    // logo's on-screen width gliding straight from the old size's to the new one's. Left to the film, a shape between
    // lays the logo out at its own share, which dips as it passes square.
    const g = glideRef.current
    const shaping = g !== null && g.fromFormat.id !== format.id
    let liveSize: number | undefined
    if (shaping) {
      const p = glideEase(Math.min(1, (now - g.t0) / SIZE_GLIDE_MS))
      const a = sizeForFrame(scene.settings.logoSizes, g.fromFormat.width, g.fromFormat.height)
      const b = sizeForFrame(scene.settings.logoSizes, format.width, format.height)
      liveSize = a + (b - a) * p
      const cssWidth = (r: FilmRect, size: number) => {
        const w = logoWidthOf(film, scene, r.w * 2, r.h * 2, size)
        return w === null ? null : w / 2
      }
      const of = [a, b, scene, film]
      if (!g.ends || of.some((v, i) => v !== g.ends!.of[i])) {
        g.ends = { of, from: g.fromLogoW ?? cssWidth(g.from, a), to: cssWidth(g.to, b) }
      }
      const { from, to } = g.ends
      const here = cssWidth(css, liveSize)
      if (from !== null && to !== null && here) {
        g.logoW = from + (to - from) * p
        liveSize *= g.logoW / here
      }
    }
    // Drawn at display size, as the editor and the lab do (never bigger than the export): the films size everything
    // from the frame's short side, so this is the exported frame, smaller. Mid-glide, the picture takes the shape of
    // the box the page shows, so it's never squeezed into another.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let pw = Math.min(shaping ? Math.max(format.width, g.fromFormat.width) : format.width, Math.round(css.w * dpr))
    let ph = g ? Math.round((pw * css.h) / css.w) : Math.round((pw * format.height) / format.width)
    // The glide's last stretch, the box within LANDING of where it lands: if the size it lands on has a layout of its own
    // (9:16's phone; 1:1 from 9:16), the film is drawn as it will land, stretched to the box a little, so its layout
    // changes while the box still moves, under the landing swap (above). Left to itself it changed as the box all but
    // stopped, and the jump was seen.
    let landing = false
    const glided = liveSize
    if (shaping) {
      const tw = Math.min(Math.max(format.width, g.fromFormat.width), Math.round(g.to.w * dpr))
      const th = Math.round((tw * format.height) / format.width)
      const near = Math.abs(css.w - g.to.w) <= g.to.w * LANDING && Math.abs(css.h - g.to.h) <= g.to.h * LANDING
      if (near && layoutOf(pw, ph) !== layoutOf(tw, th)) {
        pw = tw
        ph = th
        liveSize = undefined
      }
      landing = near
      // A shape between that's the shape of another size (330 × 495 is 2:3) would be drawn as that size is, for a
      // frame (2:3's 15% bigger): it's drawn a pixel or two taller instead, which no one sees.
      const ends = [ratioOf(g.fromFormat.width, g.fromFormat.height), ratioOf(format.width, format.height)]
      for (let n = 0; n < 16; n++) {
        const r = ratioOf(pw, ph)
        if (!r || ends.includes(r)) break
        ph++
      }
    }
    const drawnScene: Scene = g ? { ...scene, draft: true, ...(liveSize === undefined ? {} : { liveSize }) } : scene
    const phase = time / seconds
    // Landing on another layout: the picture laid out the old way, at the last frame's shape, at this moment.
    const kind = layoutOf(pw, ph)
    const was = drawnLast.current
    let old: HTMLCanvasElement | null = null
    if (landing && was && was.kind !== kind) {
      old = newCanvas(was.pw, was.ph)
      renderFrame(old.getContext('2d')!, was.pw, was.ph, phase, { ...drawnScene, liveSize: glided }, film)
    }
    drawnLast.current = { kind, pw, ph }
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    renderFrame(ctx, pw, ph, phase, drawnScene, film)
    // Only what changed swaps, under a blur (above): the new picture as it's drawn, the old one over it fading.
    const B = LAND_BLUR * Math.min(pw, ph)
    const of = [canvas, film, scene]
    if (old) landSwap.current = { t0: now, old, of, pw, ph }
    const s = landSwap.current
    if (s) {
      const ms = now - s.t0
      // Where they differ is read again each frame: a playing film moves on under the old picture, held still.
      const w = Math.ceil(pw / MASK_K)
      const h = Math.ceil(ph / MASK_K)
      if (ms < LAND_SWAP_MS && (!s.px || s.pxW !== w || s.pxH !== h)) Object.assign(s, { px: smallPixels(s.old, w, h), pxW: w, pxH: h })
      const mask = ms < LAND_SWAP_MS ? maskOf(s.px!, canvas, w, h, (2 * B) / MASK_K) : null
      if (!mask || of.some((v, i) => v !== s.of[i]) || Math.abs(pw - s.pw) + Math.abs(ph - s.ph) > 8) {
        landSwap.current = null
      } else {
        const { out, goA, focus } = swapAt((ms * 300) / LAND_SWAP_MS, 300, 300)
        overlay(ctx, canvas, mask, pw, ph, B * (1 - focus), 1)
        overlay(ctx, s.old, mask, pw, ph, B * out, goA)
      }
    }
    // The track fills every frame, not only when the time's tenth changes, so it moves smoothly.
    if (playedRef.current) playedRef.current.style.transform = `scaleX(${time / seconds})`
  }

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastReported = -1
    // What the last frame was drawn from. A still film (paused, or with reduced motion) isn't drawn again every frame:
    // only when one of these changes (the fonts and the pixel ratio too, as FilmLoop's still is).
    let drawn: unknown[] = []
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      const video = videoRef.current
      if (video) {
        // A saved video keeps its own time (a drag on the pill sets it): the stage reads it, and fills the track.
        if (!live.current.scrubbing) live.current.time = video.currentTime
        if (playedRef.current) playedRef.current.style.transform = `scaleX(${live.current.time / live.current.seconds})`
      } else {
        if (live.current.playing && !live.current.scrubbing) {
          live.current.time = (live.current.time + dt) % live.current.seconds
        }
        const { scene, film, format, time } = live.current
        // The canvas too: back from a saved video, it's a new one, and the same frame is drawn on it again. The box as
        // shown and the glide too: a paused film is drawn at each shape of a size switch, and sharp again once it lands.
        const css = filmCss.current
        const of = [canvasRef.current, scene, film, format, time, getFontsVersion(), window.devicePixelRatio, css.w, css.h, glideRef.current]
        // A landing swap under way is drawn every frame, the film paused or not.
        if (landSwap.current || of.some((v, i) => v !== drawn[i])) {
          draw(now)
          drawn = of
        }
      }
      const tenth = Math.floor(live.current.time * 10)
      if (tenth !== lastReported) {
        lastReported = tenth
        setTime(live.current.time)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // One loop for the stage's life: it reads everything it draws from refs, so a glide's frames don't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // Space plays and pauses, except where Space means something already: typing in a field, or pressing a focused
    // button (the pause button presses itself; a tab or a card picks itself).
    const plays = (target: HTMLElement) => !(/INPUT|TEXTAREA|SELECT|BUTTON/.test(target.tagName) || target.isContentEditable)
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return
      if (!plays(e.target as HTMLElement)) return
      e.preventDefault()
      if (!e.repeat) changePlaying(!live.current.playing)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div ref={wrapRef} className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-stage">
      <div className="flex flex-col" style={{ width: wideW, marginLeft: colLeft, paddingTop: TOP + slackTop, paddingBottom: TOP + slackBottom }}>
        <div className="flex items-center justify-between gap-4">
          {saved ? (
            // Locked on a saved video (her call, 8 Dec): 16:9 shown, dimmed as the locked logo switcher is, the reason on
            // hover and on focus. Its choices do nothing.
            <>
              <Tip label={SAVED_WORDS.locked}>
                <div role="group" aria-disabled aria-describedby={reasonId} className="opacity-50 [&_button]:cursor-default">
                  <SegmentedControl as="radio" label="Preview size" options={SIZES} value="landscape" onValueChange={() => {}} />
                </div>
              </Tip>
              <span id={reasonId} className="sr-only">
                {SAVED_WORDS.locked}
              </span>
            </>
          ) : (
            <SegmentedControl as="radio" label="Preview size" options={SIZES} value={sizeId} onValueChange={onSize} />
          )}
          {logoSwitcher}
        </div>

        <div
          className="relative shrink-0 shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_48px_-12px_rgba(0,0,0,0.28)]"
          style={{
            width: cssW,
            height: cssH,
            marginLeft: filmLeft,
            marginTop: GAP,
            marginBottom: GAP,
          }}
          // A click anywhere on the film plays and pauses it, as the editor's does (main's N7, her call, 7 Dec, late
          // night; here at her ask, 7 Dec night): a left press, on the press, so a pause stops on the frame pressed,
          // and no pointer change over the film, as there. A finger plays and pauses on the tap instead: a press is
          // also how a swipe starts, and a swipe on the film scrolls the stage on a short window.
          onPointerDown={(e) => {
            tapped.current = e.pointerType === 'touch'
            if (e.button !== 0 || tapped.current) return
            changePlaying(!live.current.playing)
          }}
          onClick={() => {
            if (!tapped.current) return
            tapped.current = false
            changePlaying(!live.current.playing)
          }}
        >
          {saved ? (
            <video
              key={saved.id}
              ref={videoRef}
              src={saved.video}
              muted
              loop
              playsInline
              preload="auto"
              className="block bg-black"
              style={{ width: cssW, height: cssH }}
              aria-label={`${words.title}, the video as it was saved, with Google’s logo`}
            />
          ) : (
            <canvas
              ref={canvasRef}
              className="block"
              style={{ width: cssW, height: cssH }}
              role="img"
              aria-label={`${words.title}, the film, with the logo of ${scene!.name}`}
            />
          )}
        </div>

        {/* Positioned, and after the film, so it sits over the film's shadow (the Figma's pill is white to its top). */}
        <div className="relative self-center">
          <Player
            seconds={seconds}
            time={time}
            playing={playing}
            onPlayingChange={changePlaying}
            onSeek={(t) => {
              live.current.time = t
              setTime(t)
              if (videoRef.current) videoRef.current.currentTime = t
            }}
            onScrubbing={(on) => {
              live.current.scrubbing = on
              // A saved video holds still while the pill is dragged, as a film does, and plays on after if it was.
              const v = videoRef.current
              if (!v) return
              if (on) v.pause()
              else if (live.current.playing) v.play().catch(() => {})
            }}
            playedRef={playedRef}
            width={pillW}
          />
        </div>

        <div className="self-center" style={{ marginTop: TEXT_GAP, width: pillW, minHeight: TEXT_H }}>
          <h2 className="text-base leading-6 font-semibold">{words.title}</h2>
          <p className="mt-1 leading-5">{words.text}</p>
          {words.stoppedAt && <StageLine title={words.title} stoppedAt={words.stoppedAt} width={pillW} />}
        </div>
      </div>
    </div>
  )
}
