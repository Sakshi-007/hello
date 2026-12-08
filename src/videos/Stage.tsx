import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { filmSeconds, type Film } from '../lib/films'
import { ratioOf, sizeForFrame } from '../lib/logo-size'
import { isPhone } from '../lab/phone'
import type { Between, BetweenEnd } from '../lab/kit'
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
 *   motion land at once. A switch to or from 9:16 (tldraw.com as on a phone, another layout) glides too: the film is
 *   laid out a share of each end, so every part scales and moves with the box, and only the interface one end has
 *   and the other hasn't fades (her ask, the same day; "between", below).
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
  /** A switch between two layouts (below): the film laid out `k0` to `k1` of the way from `from` to `to`, with the box;
   * each end's box (as `from` and `to` above, CSS pixels), the frame its sizes come from. */
  between?: { from: Kind; to: Kind; fromBox: FilmRect; toBox: FilmRect; k0: number; k1: number }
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
    const between = betweenOf(g, was.format, format, from, to)
    glide.current = { from, to, t0, fromFormat: was.format, fromLogoW: g?.logoW, between, raf: requestAnimationFrame(step) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.w, to.h, key, sourceId])
  useEffect(() => () => cancelAnimationFrame(glide.current?.raf ?? 0), [])
  return [shown, glide] as const
}

/** How wide a film has the logo at its slot in a W × H frame at this Size; null when there's none or it doesn't say. */
function logoWidthOf(film: Film, scene: Scene, W: number, H: number, size: number, between?: Between): number | null {
  if (!scene.logo || !film.direction.logoBox) return null
  scratch ??= document.createElement('canvas')
  const env = { ...envFor({ ...scene, draft: true, between }, film.variant), logoSize: size }
  const at = film.direction.logoBox(scratch.getContext('2d')!, W, H, env)
  return at ? at.box.w : null
}
let scratch: HTMLCanvasElement | undefined

/*
 * Between (her ask, 8 Dec: "When I move from 1:1 to 9:16, I feel like the video is changing... Why can't you scale
 * everything, and just the thing that's changing, that's completely going away, which is the top bar... can just have
 * a transition?").
 * The films draw 9:16 as tldraw.com on a phone (phone.ts): the plan turned a quarter, the cursors and the grid 2×, the
 * phone's top row and toolbar, no style panel. 16:9, 1:1 and 4:3 share one layout, so a switch among them is drawn at
 * each shape on the way and reads as the same film squashed or grown. A switch to or from 9:16 is drawn the same way,
 * and at each shape the film is laid out a share of the way from one end's layout to the other's (Env.between), that
 * share the box's own: every place and size glides with the box (the columns into rows, the cursors growing), and the
 * desktop's interface and the phone's cross-fade through the middle of it (lab/interface.ts). At either end it's
 * drawn exactly as at rest.
 */

/** The layout a film picks for a size, by the films' own rules: across or upright, and the phone on 9:16. */
type Kind = Pick<BetweenEnd, 'land' | 'phone'>
const kindOf = (f: Format): Kind => ({ land: f.width >= f.height, phone: isPhone(f.width, f.height) })
const sameKind = (a: Kind, b: Kind) => a.land === b.land && a.phone === b.phone

/**
 * How far a switch's box has come from its `from` to its `to`, `box` the one on screen (the larger change says): the
 * film is drawn that far, so it moves with the box. Not by the clock: the box is set by React after the frame that
 * worked it out is drawn, a frame behind it, and a film drawn by the clock ran a frame ahead of its box, nearly a
 * fifth of the way on the first one (her recording, 8 Dec: things spreading past the box's edges as it set off).
 */
function glidedTo(g: Pick<SizeGlide, 'from' | 'to'>, box: FilmRect): number {
  const dw = g.to.w - g.from.w
  const dh = g.to.h - g.from.h
  const p = Math.abs(dw) >= Math.abs(dh) ? (box.w - g.from.w) / dw : (box.h - g.from.h) / dh
  return Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 1
}

/** The share of the way a switch's film is laid out, its box `p` of the way there, from its `from` layout to its `to`. */
const shareAt = (b: NonNullable<SizeGlide['between']>, p: number) => b.k0 + (b.k1 - b.k0) * p

/** The between a switch from `fromFormat` (shown as `fromBox`) to `format` (`toBox`) makes: none when both lay out
 * alike. Caught mid-way through another, it carries on from the share that one had reached at the box it sets off
 * from, toward whichever end it now goes to, that end's box now the new one's. A switch that set off mid-way through a
 * glide among the sizes that lay out alike starts from the box shown, so its first frame is the one on screen. */
function betweenOf(g: SizeGlide | null, fromFormat: Format, format: Format, fromBox: FilmRect, toBox: FilmRect): SizeGlide['between'] {
  const to = kindOf(format)
  const was = g?.between
  if (g && was) {
    const k = shareAt(was, glidedTo(g, fromBox))
    if (sameKind(to, was.to)) return { ...was, toBox, k0: k, k1: 1 }
    if (sameKind(to, was.from)) return { ...was, fromBox: toBox, k0: k, k1: 0 }
  }
  const from = kindOf(fromFormat)
  return sameKind(from, to) ? undefined : { from, to, fromBox, toBox, k0: 0, k1: 1 }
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

  const draw = () => {
    const canvas = canvasRef.current
    const css = filmCss.current
    if (!canvas || !css.w || !css.h) return
    const { scene, film, format, time, seconds } = live.current
    if (!scene || !film) return
    const phase = time / seconds
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const g = glideRef.current
    // A size switch, gliding: the film drawn quick (Env.draft) at each shape between, as the editor's stage does, the
    // logo's on-screen width gliding straight from the old size's to the new one's. Left to the film, a shape between
    // lays the logo out at its own share, which dips as it passes square. To or from 9:16, laid out between (above).
    // All of it as far as the box on screen has come (glidedTo).
    const shaping = g !== null && g.fromFormat.id !== format.id
    // Drawn at display size, as the editor and the lab do (never bigger than the export): the films size everything
    // from the frame's short side, so this is the exported frame, smaller. Mid-glide, the picture takes the shape of
    // the box the page shows, so it's never squeezed into another.
    const pw = Math.min(shaping ? Math.max(format.width, g.fromFormat.width) : format.width, Math.round(css.w * dpr))
    let ph = g ? Math.round((pw * css.h) / css.w) : Math.round((pw * format.height) / format.width)
    if (shaping) {
      // A shape between that's the shape of another size (330 × 495 is 2:3) would be drawn as that size is, for a
      // frame (2:3's 15% bigger): it's drawn a pixel or two taller instead, which no one sees.
      const ends = [ratioOf(g.fromFormat.width, g.fromFormat.height), ratioOf(format.width, format.height)]
      for (let n = 0; n < 16; n++) {
        const r = ratioOf(pw, ph)
        if (!r || ends.includes(r)) break
        ph++
      }
    }
    let liveSize: number | undefined
    let between: Between | undefined
    if (shaping) {
      const p = glidedTo(g, css)
      if (g.between) {
        // Each end's frame against the one drawn now: each end's sizes come from its own (lab/kit.ts BetweenEnd). Both
        // go from the page's pixels to the canvas's by one scale (pw / css.w), so a shape nudged a pixel or two taller
        // (above) leaves each end its own shape: by the box's height, the 9:16 end of a switch from 16:9 came out 0.9%
        // too tall there, wasn't 9:16, and was drawn for that frame as a desktop's.
        const scale = pw / css.w
        const end = (kind: Kind, box: FilmRect): BetweenEnd => ({ ...kind, w: box.w / css.w, h: (box.h * scale) / ph })
        between = { from: end(g.between.from, g.between.fromBox), to: end(g.between.to, g.between.toBox), k: shareAt(g.between, p) }
      }
      const a = sizeForFrame(scene.settings.logoSizes, g.fromFormat.width, g.fromFormat.height)
      const b = sizeForFrame(scene.settings.logoSizes, format.width, format.height)
      liveSize = a + (b - a) * p
      const cssWidth = (r: FilmRect, size: number, laid?: Between) => {
        const w = logoWidthOf(film, scene, r.w * 2, r.h * 2, size, laid)
        return w === null ? null : w / 2
      }
      const of = [a, b, scene, film]
      if (!g.ends || of.some((v, i) => v !== g.ends!.of[i])) {
        g.ends = { of, from: g.fromLogoW ?? cssWidth(g.from, a), to: cssWidth(g.to, b) }
      }
      const { from, to } = g.ends
      // Measured on the frame drawn (its shape, nudged or not) where it's laid out between.
      const here = cssWidth(g.between ? { w: css.w, h: (css.w * ph) / pw } : css, liveSize, between)
      if (from !== null && to !== null && here) {
        g.logoW = from + (to - from) * p
        liveSize *= g.logoW / here
      }
    }
    const drawnScene: Scene = g ? { ...scene, draft: true, ...(liveSize === undefined ? {} : { liveSize }), between } : scene
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    renderFrame(ctx, pw, ph, phase, drawnScene, film)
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
        // A switch under way is drawn every frame, the film paused or not.
        if (glideRef.current || of.some((v, i) => v !== drawn[i])) {
          draw()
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
