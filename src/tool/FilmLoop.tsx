import { useEffect, useRef } from 'react'
import { filmOf, filmSeconds } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { getFormat } from '../lib/types'
import { getFontsVersion } from './middle-cut'

/**
 * A Style card's thumbnail (188:2151, 188:2158, "loop (closer crop, 1.6×)"): the film playing on a loop, drawn small by
 * the films' own renderer, 1.6 times closer than the whole frame so the logo and the cursors read at 138 wide. Her
 * GIFs in the Figma are exactly that: the frame's middle, 1.6×, the film at its own length.
 *
 * It starts at `from` (a phase, 0–1), the moment her still shows; with reduced motion it stays there.
 */

/** How much closer than the whole frame: the Figma's "closer crop, 1.6×". */
export const CROP = 1.6

/** The card's picture, in CSS pixels (138 × 78, the Figma's). */
export const THUMB_W = 138
export const THUMB_H = 78

/** Where the film is drawn before it's made small: one canvas, as the cards draw one after the other. */
let big: HTMLCanvasElement | null = null

/**
 * One frame of `scene` in its film, `pw` × `ph` device pixels, 1.6× closer. The film is drawn as it exports (1920 ×
 * 1080), its middle 1200 across is kept, and that is scaled down to the card: the exported film, closer and smaller,
 * as her GIFs are. Drawn at the card's own size the films go soft (a logo is baked once and drawn a little bigger as
 * it grows, which shows at 95 px wide), and stickers' words stop reading. Only moved, never scaled, while it's drawn,
 * so the films' sizes and caches are the export's.
 */
export function drawCropped(ctx: CanvasRenderingContext2D, pw: number, ph: number, phase: number, scene: Scene) {
  const f = getFormat('landscape')
  const cw = Math.round(f.width / CROP)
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
  renderFrame(b, f.width, f.height, phase, scene)
  b.restore()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, pw, ph)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(big, 0, 0, pw, ph)
}

export function FilmLoop({ scene, from }: { scene: Scene; from: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  // The latest scene for the loop, without restarting it.
  const live = useRef(scene)
  live.current = scene
  const film = scene.settings.film

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const seconds = filmSeconds(filmOf(film))
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now() - from * seconds * 1000
    // With reduced motion only a change is drawn: a new scene, or the fonts it uses arriving.
    let drawn: [Scene, number, number] | null = null
    let raf = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.round(THUMB_W * dpr)
      const ph = Math.round(THUMB_H * dpr)
      if (still.matches) {
        const key: [Scene, number, number] = [live.current, getFontsVersion(), pw]
        if (drawn && drawn.every((v, i) => v === key[i])) return
        drawn = key
      } else drawn = null
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      const phase = still.matches ? from : ((now - start) / 1000 / seconds) % 1
      drawCropped(ctx, pw, ph, phase, live.current)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [film, from])

  return <canvas ref={ref} className="block h-[78px] w-[138px] rounded-[3px]" />
}
