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
 * Home is what the tool makes. Recommended plays big (960, the whole frame) with a sample logo in it, the next sample
 * each loop, so it reads as any partner. Under it one line says what it is, her line says how, and one button starts
 * it: New video. From the first video on, Home is the grid (her call, 8 Dec: no smaller film kept on).
 *
 * The film pauses where it is while the New video sheet is open, behind its blur, and plays on when it closes (her
 * call, 8 Dec). With reduced motion it's one still, one sample.
 */
export function FirstRun({ paused, fontsReady, onNew }: { paused: boolean; fontsReady: boolean; onNew: () => void }) {
  return (
    <div className="flex flex-col items-center pt-10 pb-12">
      <WelcomeFilm paused={paused} fontsReady={fontsReady} />
      <h1 className="mt-8 text-[15px] leading-5 font-semibold">A partner video, made from their logo</h1>
      <p className="mt-1.5 text-[13px] leading-[18px] text-muted-foreground">
        Creating a vid for sm is as simple as dropping in their logo and exporting.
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

/** With reduced motion, the moment it rests on: the Figma's still (the logo in the frame, the stickers on). */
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
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const [first, setFirst] = useState<Loaded | null>(null)
  const live = useRef({ paused })
  live.current = { paused }

  useEffect(() => {
    let alive = true
    load(SAMPLES[0]).then((l) => alive && setFirst(l))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!first || !fontsReady) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const seconds = filmSeconds(film)
    const sceneOf = (l: Loaded): Scene => ({ settings: { ...DEFAULT_SETTINGS, film: film.id }, logo: l.logo, name: l.name })

    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.round(W * dpr)
      const ph = Math.round(H * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
    }
    const draw = (phase: number, scene: Scene) => {
      size()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      renderFrame(ctx, canvas.width, canvas.height, phase, scene)
    }

    if (reduced) {
      draw(STILL_AT, sceneOf(first))
      return
    }

    // The loop: which sample is in, and the next one, made ready while this one plays, so the swap never waits.
    let index = 0
    let scene = sceneOf(first)
    let next: Loaded | null = null
    let alive = true
    const ready = (i: number) => load(SAMPLES[i % SAMPLES.length]).then((l) => alive && (next = l))
    ready(1)

    let played = 0 // seconds of film played, kept while paused
    let last = performance.now()
    let loop = 0
    let raf = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = (now - last) / 1000
      last = now
      if (live.current.paused) return
      played += Math.min(dt, 0.1) // a long gap (a hidden tab) doesn't skip the film ahead
      const at = played / seconds
      if (Math.floor(at) !== loop) {
        loop = Math.floor(at)
        // A new loop starts on black with tldraw's mark: the moment to change the partner.
        if (next) {
          index = (index + 1) % SAMPLES.length
          scene = sceneOf(next)
          next = null
          ready(index + 1)
        }
      }
      draw(at % 1, scene)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [first, fontsReady, reduced])

  return (
    <div className="overflow-hidden rounded bg-field" style={{ width: W, height: H }}>
      <canvas
        ref={ref}
        role="img"
        aria-label="A sample video playing, with a different sample logo each time"
        className="block"
        style={{ width: W, height: H }}
      />
    </div>
  )
}
