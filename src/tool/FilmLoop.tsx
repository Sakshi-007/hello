import { useEffect, useRef } from 'react'
import { filmOf, filmSeconds, type Film } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { getFormat } from '../lib/types'
import { getFontsVersion } from './middle-cut'

/**
 * A Style card's thumbnail (188:2151, 188:2158, "loop (closer crop, 1.6×)"): the film playing on a loop, drawn small by
 * the films' own renderer, 1.6 times closer than the whole frame so the logo and the cursors read at 140 wide. Her
 * GIFs in the Figma are exactly that: the frame's middle, 1.6×, the film at its own length.
 *
 * It rests on `from` (a phase, 0–1), the moment her still shows, and plays only while `playing` (the pointer is on the
 * card: her note, 7 Dec). It plays on from the still, so nothing jumps; when the pointer leaves, the still fades back
 * in over the film in a quarter of a second, the film moving and blurring under it. With reduced motion it stays on
 * the still.
 *
 * The Videos page's rail uses it too (src/videos/Rail.tsx), bigger (288 × 162), with films the tool doesn't offer
 * (`film`) and, for those, the whole frame (`crop` 1). Left out, each is the Style card's, as here.
 */

/**
 * How long a card takes to settle back on its still, and how: quick, easing out, never a cut. The film blurs as the
 * still comes in over it (up to 3% of the card's height), so the two never read as a double image (her note on
 * Selection's swap, 7 Dec).
 */
const BACK_MS = 250
const BACK_BLUR = 0.03
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)

/** How much closer than the whole frame: the Figma's "closer crop, 1.6×". */
export const CROP = 1.6

/** The card's picture, in CSS pixels (140 × 79, the design polish's 280:1374; was 138 × 78 on the grey track). */
export const THUMB_W = 140
export const THUMB_H = 79

/** Where the film is drawn before it's made small: one canvas, as the cards draw one after the other. */
let big: HTMLCanvasElement | null = null

/**
 * One frame of `scene` in its film, `pw` × `ph` device pixels, 1.6× closer. The film is drawn as it exports (1920 ×
 * 1080), its middle 1200 across is kept, and that is scaled down to the card: the exported film, closer and smaller,
 * as her GIFs are. Drawn at the card's own size the films go soft (a logo is baked once and drawn a little bigger as
 * it grows, which shows at 95 px wide), and stickers' words stop reading. Only moved, never scaled, while it's drawn,
 * so the films' sizes and caches are the export's.
 *
 * Always a quick frame (Scene.draft): the card reuses the logo and stickers the preview has baked, drawn to size,
 * and bakes only what nobody has yet. Once the exact ones exist it draws them, so it's the same picture; at 140 wide a
 * near size never shows. Without this, each step of the Size slider baked the card's own (the slider's jank, 7 Dec).
 *
 * `film` and `crop` as FilmLoop's: the scene's film and the Style cards' 1.6× unless given.
 */
export function drawCropped(
  ctx: CanvasRenderingContext2D,
  pw: number,
  ph: number,
  phase: number,
  scene: Scene,
  blur = 0,
  film?: Film,
  crop = CROP,
) {
  const f = getFormat('landscape')
  const cw = Math.round(f.width / crop)
  const ch = Math.round((cw * ph) / pw)
  big ??= document.createElement('canvas')
  if (big.width !== cw || big.height !== ch) {
    big.width = cw
    big.height = ch
  }
  const b = big.getContext('2d')!
  b.setTransform(1, 0, 0, 1, 0, 0)
  b.clearRect(0, 0, cw, ch)
  b.save()
  b.translate(-Math.round((f.width - cw) / 2), -Math.round((f.height - ch) / 2))
  renderFrame(b, f.width, f.height, phase, { ...scene, draft: true }, film)
  b.restore()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, pw, ph)
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = blur > 0 ? `blur(${blur}px)` : 'none'
  ctx.drawImage(big, 0, 0, pw, ph)
  ctx.filter = 'none'
}

export function FilmLoop({
  scene,
  from,
  playing,
  film: given,
  width = THUMB_W,
  height = THUMB_H,
  crop = CROP,
}: {
  scene: Scene
  from: number
  playing: boolean
  /** The film to play: the scene's own unless given (the Videos page's films not chosen aren't in the tool's list). */
  film?: Film
  /** The picture's size in CSS pixels: the Style card's 140 × 79 unless given. */
  width?: number
  height?: number
  /** How much closer than the whole frame: the Style card's 1.6× unless given; 1 is the whole frame. */
  crop?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  // The latest scene and pointer for the loop, without restarting it.
  const live = useRef({ scene, playing })
  live.current = { scene, playing }
  const film = given ?? filmOf(scene.settings.film)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const seconds = filmSeconds(film)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    // The still: the film at `from`, drawn again only when something it shows changes (the scene, the fonts arriving,
    // the screen's pixel size).
    const still = document.createElement('canvas')
    let stillOf: unknown[] = []
    let clock = 0 // when the film was at its start, as performance.now() counts
    let veil = 1 // how much of the still is over the film: 1 at rest, 0 while it plays
    let veilFrom = 1
    let veilTo = 1
    let veilAt = 0
    let resting = false // the still is on the canvas, so nothing needs drawing
    let raf = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const { scene, playing } = live.current
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.round(width * dpr)
      const ph = Math.round(height * dpr)
      const of = [scene, getFontsVersion(), pw, ph]
      if (of.some((v, i) => v !== stillOf[i])) {
        still.width = pw
        still.height = ph
        drawCropped(still.getContext('2d')!, pw, ph, from, scene, 0, film, crop)
        stillOf = of
        resting = false
      }
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
        resting = false
      }
      const want = playing && !reduce.matches ? 0 : 1
      if (want !== veilTo) {
        if (want === 0 && veil === 1) {
          // From rest: the film starts where the still is, so the still can go at once.
          clock = now - from * seconds * 1000
          veil = veilFrom = veilTo = 0
        } else {
          veilFrom = veil
          veilTo = want
          veilAt = now
        }
      }
      if (veil !== veilTo) veil = now - veilAt >= BACK_MS ? veilTo : veilFrom + (veilTo - veilFrom) * easeOut((now - veilAt) / BACK_MS)
      if (veil === 1) {
        if (!resting) {
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, pw, ph)
          ctx.drawImage(still, 0, 0)
          resting = true
        }
        return
      }
      resting = false
      drawCropped(ctx, pw, ph, ((now - clock) / 1000 / seconds) % 1, scene, veil * BACK_BLUR * ph, film, crop)
      if (veil > 0) {
        ctx.globalAlpha = veil
        ctx.drawImage(still, 0, 0)
        ctx.globalAlpha = 1
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [film, from, width, height, crop])

  return <canvas ref={ref} className="block" style={{ width, height }} />
}
