import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { FILMS, filmSeconds } from '../lib/films'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { renderFrame, type Scene } from '../lib/render'
import { loadSampleLogo, sampleCustomer, SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { DEFAULT_SETTINGS } from '../lib/types'
import { useReducedMotion } from './home-parts'
import { EASE_OUT } from '../tool/glide'
import { Pause, Play } from '../tool/icons'
import { PauseSwitch, usePauseSwitch } from './PauseSwitch'

/**
 * Home's first run (her pick, 8 Dec: option 1 of 410:1164, every situation in 415:1164): while there are no videos,
 * Home is what the tool makes. Recommended sits big (960, the whole frame) with a sample logo in it. Under it her copy
 * (her pick of 8 Dec, cleaned up from her line on 415:1169) says what it is and how, and one button starts it: New video. From the first video on, Home is the grid (her
 * call, 8 Dec: no smaller film kept on).
 *
 * The film plays on its own (she tried it playing only under the pointer, 8 Dec, and went back: it's more alive
 * this way). It opens on its light moment, and behind the New video sheet's blur it rests on that same still, never
 * the black of a loop's start (her note on 418:1172); when the sheet closes it plays on from there. Each loop brings
 * the next sample, and the still follows. With reduced motion it's the still alone.
 *
 * It can be paused (C2 finding 6: anything that moves for over 5 s needs a way to stop it), by her editor's rule
 * (D41): a click anywhere on the film pauses it on the frame pressed, and plays it again; Tab lands on the film, and
 * Space or Enter does the same. What shows that it can is hers to pick (PauseSwitch.tsx, `?pause`).
 */
export function FirstRun({ paused, fontsReady, onNew }: { paused: boolean; fontsReady: boolean; onNew: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-10">
      <WelcomeFilm paused={paused} fontsReady={fontsReady} />
      <h1 className="mt-8 text-title font-semibold">A video for every partner</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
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

/** The still, and where the film starts and plays on from after the sheet: the Figma's still (the logo in the frame, the stickers on). */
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
  const flashRef = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()
  const { cue } = usePauseSwitch()
  const [first, setFirst] = useState<Loaded | null>(null)
  // Her pause (D41): a click on the film, or Space or Enter on it.
  const [held, setHeld] = useState(false)
  const [flashed, setFlashed] = useState<'pause' | 'play'>('pause')
  // It plays, except when it's been paused, behind the sheet, and with reduced motion.
  const playing = !held && !paused && !reduced
  const live = useRef({ playing, sheet: paused })
  live.current = { playing, sheet: paused }

  const toggle = () => {
    const hold = !held
    // At once for the loop too, so a pause stops on the frame it was asked on, as the editor's does.
    live.current.playing = !hold && !paused && !reduced
    setHeld(hold)
    if (cue !== 'flash') return
    // Flash: what was just done shows in the middle, grows in from three quarters (no overshoot) and fades.
    setFlashed(hold ? 'pause' : 'play')
    const el = flashRef.current
    el?.getAnimations().forEach((a) => a.cancel())
    el?.animate(
      [
        { opacity: 0, transform: 'scale(0.75)', easing: EASE_OUT },
        { opacity: 1, transform: 'scale(1)', offset: 0.3 },
        { opacity: 1, transform: 'scale(1)', offset: 0.55, easing: 'ease-in' },
        { opacity: 0, transform: 'scale(1)' },
      ],
      { duration: 800 },
    )
  }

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

    let played = STILL_AT * seconds // seconds of film; each play starts on the still, so nothing jumps
    let wasSheet: boolean | null = null
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = (now - last) / 1000
      last = now
      const sheet = live.current.sheet
      if (sheet !== wasSheet) {
        // The live film shows once it has drawn; when the sheet opens it fades (200 ms, as a card's) to the still.
        canvas.style.transition = sheet ? 'opacity 200ms' : 'none'
        if (sheet) canvas.style.opacity = '0'
        else {
          // After the sheet it plays on from the still, or, paused, rests on it.
          played = STILL_AT * seconds
          draw(canvas, STILL_AT, scene)
          canvas.style.opacity = '1'
        }
        wasSheet = sheet
      }
      // Paused, it stays on the frame it was paused on.
      if (!live.current.playing) return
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

  // The corner button (Hover, Always): Pause while it plays, Play while it's paused; the two swap in place. 12 in
  // from the right and 32 up, clear of the film's own "Made with tldraw" (3 to 19 up, 3 to 51 in, at 960).
  const corner = cue === 'hover' || cue === 'always'
  const cornerShown = cue === 'always' || held
  const swap = (on: boolean) => ({
    opacity: on ? 1 : 0,
    scale: on ? '1' : '0.75',
    transition: `opacity 150ms ${EASE_OUT}, scale 150ms ${EASE_OUT}`,
  })

  return (
    <div
      className="group/film relative aspect-video overflow-hidden rounded bg-field has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:outline-hidden"
      style={{ width: SHOWN_W }}
    >
      <canvas
        ref={stillRef}
        role="img"
        aria-label="A sample video playing, with a different sample logo each time"
        className="block size-full"
      />
      <canvas
        ref={liveRef}
        aria-hidden
        className="absolute inset-0 block size-full"
        style={{ opacity: 0 }}
      />
      {/* With reduced motion it's a still: nothing to pause. */}
      {!reduced && (
        <button
          type="button"
          aria-label={held ? 'Play' : 'Pause'}
          className="absolute inset-0 focus-visible:outline-hidden"
          // On the press, so a pause stops on the frame pressed (D41, as the editor's stage); a key's click has no
          // press, so Space and Enter come through onClick.
          onPointerDown={(e) => e.button === 0 && toggle()}
          onClick={(e) => e.detail === 0 && toggle()}
        >
          {corner && (
            <span
              aria-hidden
              data-shown={cornerShown || undefined}
              className="absolute right-3 bottom-8 grid size-8 scale-75 place-items-center rounded-full bg-background text-foreground opacity-0 shadow-popover group-hover/film:scale-100 group-hover/film:opacity-100 group-has-focus-visible/film:scale-100 group-has-focus-visible/film:opacity-100 data-shown:scale-100 data-shown:opacity-100"
              style={{ transition: `opacity 200ms ${EASE_OUT}, scale 200ms ${EASE_OUT}` }}
            >
              <Pause className="col-start-1 row-start-1" style={swap(!held)} />
              <Play className="col-start-1 row-start-1" style={swap(held)} />
            </span>
          )}
          {cue === 'flash' && (
            <span
              ref={flashRef}
              aria-hidden
              className="absolute top-1/2 left-1/2 -mt-7 -ml-7 grid size-14 place-items-center rounded-full bg-background text-foreground opacity-0 shadow-popover"
            >
              {flashed === 'pause' ? <Pause width={24} height={24} /> : <Play width={24} height={24} />}
            </span>
          )}
        </button>
      )}
      <PauseSwitch />
    </div>
  )
}
