import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { filmSeconds, type Film } from '../lib/films'
import { SWAP, swapAt } from '../lab/directions/selection'
import { renderFrame, type Scene } from '../lib/render'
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
 *   switch row and the pill with it. Inside it the film swaps under a blur, the films' own (her next note: laid out at
 *   each shape between, the film's tldraw bar jumped; "blur transitions everywhere"): the old size's picture blurs
 *   out as the new size's comes into focus. A window resized, another film and reduced motion land at once.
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
/**
 * The swap inside it, on the films' curves (selection.ts swapAt): the picture it left fades and blurs over its first
 * 240 ms; the new one is there under it throughout, fully blurred until 60 ms, in focus as the box lands at 360.
 */
const SWAP_IN = 300

/** A film's box, as shown (CSS pixels). */
interface FilmRect {
  w: number
  h: number
}

/** A size switch under way: from where, to where, since when, from which size, and the picture it left. */
interface SizeGlide {
  from: FilmRect
  to: FilmRect
  t0: number
  /** The size the film set off from: a switch caught mid-way, the size it was going to. */
  fromFormat: Format
  raf: number
  /** The film as it was on screen when the switch was asked for (caught mid-way, the swap as it was): it blurs out. */
  leaving: HTMLCanvasElement | null
}

/**
 * The film's box as shown: it glides to `to` when the size shown (`key`) changes on the same film, from wherever it
 * is, as the editor's stage does (Preview.tsx useStageGlide, her ask, 8 Dec). It lands at once when only the stage's
 * size changed (a window resized), on another film or saved video, and with reduced motion. The glide is handed back
 * for the frame loop, which swaps the pictures under a blur as the box glides (her next note, the same day: the films
 * laid out at each shape between jumped, their tldraw bar most of all; "we are going with blur transitions
 * everywhere"). `snapshot` takes the picture on screen as the switch is asked for.
 */
function useSizeGlide(
  to: FilmRect,
  key: string,
  sourceId: string,
  format: Format,
  snapshot: () => HTMLCanvasElement | null,
) {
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
    glide.current = { from, to, t0, fromFormat: was.format, leaving: snapshot(), raf: requestAnimationFrame(step) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.w, to.h, key, sourceId])
  useEffect(() => () => cancelAnimationFrame(glide.current?.raf ?? 0), [])
  return [shown, glide] as const
}

/** A copy of what a canvas shows now. */
function copyOf(canvas: HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (!canvas || !canvas.width || !canvas.height) return null
  const c = document.createElement('canvas')
  c.width = canvas.width
  c.height = canvas.height
  c.getContext('2d')!.drawImage(canvas, 0, 0)
  return c
}

/** The swap's scratch canvases: the new size's picture before it's placed, and each picture's small, padded copy. */
const swapScratch = {
  incoming: null as HTMLCanvasElement | null,
  small: [null, null] as (HTMLCanvasElement | null)[],
  soft: [null, null] as (HTMLCanvasElement | null)[],
}
const sized = (c: HTMLCanvasElement | null, w: number, h: number) => {
  const out = c ?? document.createElement('canvas')
  if (out.width !== w || out.height !== h) {
    out.width = w
    out.height = h
  }
  return out
}

/**
 * The blur is drawn small, and scaled up: at most 6 pixels of blur where it's made, so a heavy one costs a fraction of
 * the full size's work and looks the same (measured: a full-size blur of 120 pixels stalled the first frame 110 ms).
 */
const BLUR_AT_MOST = 6

/**
 * One of the swap's pictures, filling the box (cropped, as a cover), `blur` device pixels soft, `alpha` there. Its
 * edges are carried out before it's blurred, so the blur reads the film's own edge colour there and not the stage's
 * grey (a canvas blur takes what's outside as clear): the swap stays the film's colours to the box's edges.
 */
function drawLayer(ctx: CanvasRenderingContext2D, slot: 0 | 1, src: HTMLCanvasElement, pw: number, ph: number, blur: number, alpha: number) {
  const s = Math.max(pw / src.width, ph / src.height)
  const x = (pw - src.width * s) / 2
  const y = (ph - src.height * s) / 2
  ctx.globalAlpha = alpha
  if (blur < 0.5) {
    ctx.drawImage(src, x, y, src.width * s, src.height * s)
    ctx.globalAlpha = 1
    return
  }
  // The picture at its size in the box, made k times smaller.
  const k = Math.max(1, blur / BLUR_AT_MOST)
  const sw = Math.max(1, Math.round((src.width * s) / k))
  const sh = Math.max(1, Math.round((src.height * s) / k))
  const kx = (src.width * s) / sw
  const ky = (src.height * s) / sh
  const b = blur / k
  const p = Math.ceil(b * 2.5)
  const small = (swapScratch.small[slot] = sized(swapScratch.small[slot], sw + 2 * p, sh + 2 * p))
  const sx = small.getContext('2d')!
  sx.clearRect(0, 0, small.width, small.height)
  sx.imageSmoothingEnabled = true
  sx.imageSmoothingQuality = 'medium'
  sx.drawImage(src, p, p, sw, sh)
  // Its edges carried out p pixels: sides, then corners, the outermost row or column of pixels stretched.
  sx.imageSmoothingEnabled = false
  sx.drawImage(small, p, p, 1, sh, 0, p, p, sh)
  sx.drawImage(small, p + sw - 1, p, 1, sh, p + sw, p, p, sh)
  sx.drawImage(small, 0, p, sw + 2 * p, 1, 0, 0, sw + 2 * p, p)
  sx.drawImage(small, 0, p + sh - 1, sw + 2 * p, 1, 0, p + sh, sw + 2 * p, p)
  const soft = (swapScratch.soft[slot] = sized(swapScratch.soft[slot], sw + 2 * p, sh + 2 * p))
  const fx = soft.getContext('2d')!
  fx.clearRect(0, 0, soft.width, soft.height)
  fx.filter = `blur(${b}px)`
  fx.drawImage(small, 0, 0)
  fx.filter = 'none'
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(soft, x - p * kx, y - p * ky, soft.width * kx, soft.height * ky)
  ctx.globalAlpha = 1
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
  const [shownBox, glideRef] = useSizeGlide(sizeOf(shownSize), shownSize, sourceId, format, () => copyOf(canvasRef.current))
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

  const draw = (now = performance.now()) => {
    const canvas = canvasRef.current
    const css = filmCss.current
    if (!canvas || !css.w || !css.h) return
    const { scene, film, format, time, seconds } = live.current
    if (!scene || !film) return
    // A size switch gliding: the box glides, and inside it the film swaps under a blur, as the films' own swaps do
    // (selection.ts swapAt and SWAP.blur, her tuned close): the picture it left blurs as it fades, and the new size,
    // laid out as it lands, comes into focus under it as the box lands. Each fills the box between, cropped. No
    // shape between is ever laid out, so nothing in the film jumps.
    const g = glideRef.current
    const swapping = g !== null && g.fromFormat.id !== format.id
    // Drawn at display size, as the editor and the lab do (never bigger than the export): the films size everything
    // from the frame's short side, so this is the exported frame, smaller. Mid-glide, the canvas is the box's shape.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.min(swapping ? Math.max(format.width, g.fromFormat.width) : format.width, Math.round(css.w * dpr))
    const ph = g ? Math.round((pw * css.h) / css.w) : Math.round((pw * format.height) / format.width)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    if (swapping) {
      const { out, goA, focus } = swapAt(now - g.t0, SWAP_IN, SIZE_GLIDE_MS)
      const blur = SWAP.blur * Math.min(pw, ph)
      // The new size as it lands, drawn quick (Env.draft), at its landed size.
      const tw = Math.min(format.width, Math.round(g.to.w * dpr))
      const th = Math.round((tw * format.height) / format.width)
      const incoming = (swapScratch.incoming = sized(swapScratch.incoming, tw, th))
      const ix = incoming.getContext('2d')!
      ix.setTransform(1, 0, 0, 1, 0, 0)
      renderFrame(ix, tw, th, time / seconds, { ...scene, draft: true }, film)
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, pw, ph)
      drawLayer(ctx, 0, incoming, pw, ph, blur * (1 - focus), 1)
      if (g.leaving && goA > 0) drawLayer(ctx, 1, g.leaving, pw, ph, blur * out, goA)
      if (playedRef.current) playedRef.current.style.transform = `scaleX(${time / seconds})`
      return
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    renderFrame(ctx, pw, ph, time / seconds, g ? { ...scene, draft: true } : scene, film)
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
        if (of.some((v, i) => v !== drawn[i])) {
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
