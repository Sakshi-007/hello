import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { FILMS, filmSeconds } from '../lib/films'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { renderFrame, type Scene } from '../lib/render'
import { loadSampleLogo, sampleCustomer, SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { DEFAULT_SETTINGS } from '../lib/types'
import { useReducedMotion } from './home-parts'

/**
 * Home's first run (her pick, 8 Dec: option 1 of 410:1164, every situation in 415:1164): while there are no videos,
 * Home is what the tool makes. Recommended sits big (960, the whole frame) with a sample logo in it. Under it her copy
 * (her pick of 8 Dec, cleaned up from her line on 415:1169) says what it is and how, and one button starts it: New video. From the first video on, Home is the grid (her
 * call, 8 Dec: no smaller film kept on).
 *
 * The film is a thumbnail that plays only under the pointer (her note on 418:1168), as Home's cards do: the still is
 * its light moment, never the black of a loop's start (her note on 418:1172), and it's what shows behind the New video
 * sheet's blur. Each loop brings the next sample, and the still follows. With reduced motion it's the still alone.
 */
export function FirstRun({ paused, fontsReady, onNew }: { paused: boolean; fontsReady: boolean; onNew: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-10">
      <WelcomeFilm paused={paused} fontsReady={fontsReady} />
      <h1 className="mt-8 text-[15px] leading-5 font-semibold">A video for every partner</h1>
      <p className="mt-1.5 text-[13px] leading-[18px] text-muted-foreground">
        Making one is as simple as dropping in their logo and exporting.
      </p>
      <Button className="mt-6 px-6" onClick={onNew}>
        New video
      </Button>
    </div>
  )
}

/** The stage: 960 × 540, the cards' grey and corners until the film can draw. */
const W = 960
const H = 540

/**
 * How wide the film shows: 960 where the screen has room, else as wide as fits, so the film, the words and New video
 * always fit on one screen (her note, 8 Dec). The height left for the film is the screen less the top bar and the same
 * again at the foot (56 + 56), the page's padding (40 + 40) and the words and button under it (136): 328 in all. Never
 * under 480, so the film still reads on a very short window.
 */
const SHOWN_W = `max(480px, min(${W}px, 100vw - 48px, (100dvh - 328px) * 16 / 9))`

/** The samples it plays, in turn: the four the Figma shows first, then the rest of New video's twelve. */
const ORDER = [
  'luma-ai.svg',
  'replit.svg',
  'google.svg',
  'runway.svg',
  'canary.svg',
  'lovart.svg',
  'honeycomb.svg',
  'blackrock.svg',
  'snaptrude.svg',
  'playground-ai.svg',
  'aries.svg',
  'tooning.svg',
]
const SAMPLES = ORDER.map((f) => SAMPLE_LOGOS.find((s) => s.fileName === f)).filter((s): s is SampleLogo => !!s)

/** The thumbnail, and where each hover plays from: the Figma's still (the logo in the frame, the stickers on). */
const STILL_AT = 0.75

const film = FILMS[0]

interface Loaded {
  logo: PreparedLogo
  name: string
}

/** A sample's logo, made ready once; a sample that fails is skipped. */
const loaded = new Map<string, Promise<Loaded | null>>()
function load(sample: SampleLogo): Promise<Loaded | null> {
  let p = loaded.get(sample.fileName)
  if (!p) {
    p = loadSampleLogo(sample)
      .then(prepareLogo)
      .then((logo) => ({ logo, name: sampleCustomer(sample.fileName) ?? sample.name }))
      .catch(() => null)
    loaded.set(sample.fileName, p)
  }
  return p
}

function WelcomeFilm({ paused, fontsReady }: { paused: boolean; fontsReady: boolean }) {
  const stillRef = useRef<HTMLCanvasElement>(null)
  const liveRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const [first, setFirst] = useState<Loaded | null>(null)
  const [hovered, setHovered] = useState(false)
  // It plays only under the pointer (her note on 418:1168), never behind the sheet, never with reduced motion.
  const playing = hovered && !paused && !reduced
  const live = useRef({ playing })
  live.current = { playing }

  useEffect(() => {
    let alive = true
    load(SAMPLES[0]).then((l) => alive && setFirst(l))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!first || !fontsReady) return
    const still = stillRef.current!
    const canvas = liveRef.current!
    const seconds = filmSeconds(film)
    const sceneOf = (l: Loaded): Scene => ({ settings: { ...DEFAULT_SETTINGS, film: film.id }, logo: l.logo, name: l.name })

    const draw = (c: HTMLCanvasElement, phase: number, scene: Scene) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.round(W * dpr)
      const ph = Math.round(H * dpr)
      if (c.width !== pw || c.height !== ph) {
        c.width = pw
        c.height = ph
      }
      const ctx = c.getContext('2d')!
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, c.width, c.height)
      renderFrame(ctx, c.width, c.height, phase, scene)
    }

    // The thumbnail: the film's light moment (the logo in the frame, the stickers on), with whichever sample is in.
    let scene = sceneOf(first)
    draw(still, STILL_AT, scene)
    if (reduced) return

    // The loop: which sample is in, and the next one, made ready while this one plays, so the swap never waits.
    let index = 0
    let next: Loaded | null = null
    let alive = true
    const ready = (i: number) => load(SAMPLES[i % SAMPLES.length]).then((l) => alive && (next = l))
    ready(1)

    let played = STILL_AT * seconds // seconds of film; each play starts on the thumbnail, so nothing jumps
    let was = false
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = (now - last) / 1000
      last = now
      const on = live.current.playing
      if (on !== was) {
        // The live film shows once it has drawn; on the pointer leaving it fades (200 ms, as a card's) to the still.
        canvas.style.transition = on ? 'none' : 'opacity 200ms'
        if (!on) canvas.style.opacity = '0'
        if (on) played = STILL_AT * seconds // each hover plays from the thumbnail again
        was = on
      }
      if (!on) return
      const before = Math.floor(played / seconds)
      played += Math.min(dt, 0.1) // a long gap (a hidden tab) doesn't skip the film ahead
      const at = played / seconds
      if (Math.floor(at) !== before && next) {
        // A new loop starts on black with tldraw's mark: the moment to change the partner. The thumbnail follows.
        index = (index + 1) % SAMPLES.length
        scene = sceneOf(next)
        next = null
        ready(index + 1)
        draw(still, STILL_AT, scene)
      }
      draw(canvas, at % 1, scene)
      canvas.style.opacity = '1'
    }
    raf = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [first, fontsReady, reduced])

  return (
    <div
      className="relative aspect-video overflow-hidden rounded bg-field"
      style={{ width: SHOWN_W }}
      onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <canvas
        ref={stillRef}
        role="img"
        aria-label="A sample video: it plays under the pointer, with a different sample logo each time"
        className="block size-full"
      />
      <canvas
        ref={liveRef}
        aria-hidden
        className="absolute inset-0 block size-full"
        style={{ opacity: 0 }}
      />
    </div>
  )
}
