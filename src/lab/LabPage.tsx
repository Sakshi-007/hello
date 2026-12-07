import { useEffect, useMemo, useRef, useState } from 'react'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { loadFonts } from '../lib/fonts'
import { FILMS, filmSeconds, type Film } from '../lib/films'
import { SAMPLE_LOGOS, sampleCustomer } from '../lib/samples'
import { FILM_WORDS } from '../videos/words'
import { DIRECTIONS } from './directions'
import { hash, loopSeconds, type Direction, type Env } from './kit'
import './lab.css'

/**
 * The lab: the two films the tool makes, Recommended and Lite, running live on Hello's own canvas renderer.
 * Each plays at the take Sakshi picked, with its sliders at their defaults (her settings), so it is the film the
 * tool previews and exports (lib/films.ts). Pick a film, a test logo and a format. Not part of the shipped tool.
 *
 * 7 Dec, night (her call, the films' clean slate): only these two, without the takes, sliders, notes or frame
 * name. Every other direction's code stays: the Videos page plays three of them, the tool borrows parts of
 * others, and `?bare=1` still draws any of them, at any take, for stills.
 */

const FORMATS = [
  { id: 'landscape', label: '16:9', w: 1920, h: 1080 },
  { id: 'square', label: '1:1', w: 1080, h: 1080 },
  { id: 'vertical', label: '9:16', w: 1080, h: 1920 },
  { id: 'classic', label: '4:3', w: 1440, h: 1080 },
] as const
type FormatId = (typeof FORMATS)[number]['id']

/** Waits for the film fonts (lib/fonts.ts, shared with the tool). */
function useFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    loadFonts().then(() => setReady(true))
  }, [])
  return ready
}

function useLogos() {
  const [logos, setLogos] = useState<Record<string, PreparedLogo>>({})
  useEffect(() => {
    let alive = true
    SAMPLE_LOGOS.forEach(async (s) => {
      try {
        const blob = await (await fetch(s.url)).blob()
        const prepared = await prepareLogo(blob)
        if (alive) setLogos((m) => ({ ...m, [s.fileName]: prepared }))
      } catch {
        // A broken sample just doesn't appear in the list.
      }
    })
    return () => {
      alive = false
    }
  }, [])
  return logos
}

function usePhoto(url: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    const i = new Image()
    i.onload = () => setImg(i)
    i.onerror = () => setImg(null)
    i.src = url
  }, [url])
  return img
}

type TweakValues = Record<string, number>

/** `tw=handle:20,dock5:1.6` → { handle: 20, dock5: 1.6 } (bare only). */
function parseTweaks(s: string | null): TweakValues | null {
  if (!s) return null
  const out: TweakValues = {}
  for (const pair of s.split(',')) {
    const [k, v] = pair.split(':')
    if (k && v !== undefined && Number.isFinite(Number(v))) out[k] = Number(v)
  }
  return out
}

function readParams() {
  const q = new URLSearchParams(location.search)
  return {
    d: q.get('d') ?? FILMS[0].id,
    logo: q.get('logo') ?? 'replit.svg',
    f: (q.get('f') as FormatId) ?? 'landscape',
    t: q.has('t') ? Number(q.get('t')) : null,
    bare: q.get('bare') === '1',
    /** Bare only: any direction's take (the page itself shows each film at her pick). */
    v: Number(q.get('v') ?? 0),
    /** Bare only: draw just these layers (comma-separated), at k× the format, and print the PNG for --dump-dom. */
    layers: q.get('layers')?.split(',') ?? null,
    k: Number(q.get('k') ?? 1),
    /** Bare only: a direction's sliders, as `id:value` pairs. */
    tw: parseTweaks(q.get('tw')),
    /** Bare only: the frame's name, as typed (missing = the researched one, or tldraw's "Frame"). */
    fn: q.get('fn'),
    /** 9:16's cursors on the phone interface, times their desktop size: 1 or 2 (Env.phoneCursor). */
    c: q.get('c') === '2' ? 2 : 1,
    /** Recommended's grid on 9:16, times its size: 1, 1.5 or 2 (Env.phoneGrid). */
    g: [1.5, 2].includes(Number(q.get('g'))) ? Number(q.get('g')) : 1,
  }
}

/** A film's name, as on the Videos page (Recommended, Lite). */
const nameOf = (f: Film) => FILM_WORDS[f.id]?.title ?? f.label

export function LabPage() {
  const initial = useMemo(readParams, [])
  const fontsReady = useFonts()
  const logos = useLogos()
  const photo = usePhoto('/lab-local/builder-standin.jpg')
  const [filmId, setFilmId] = useState(initial.d)
  const [logoName, setLogoName] = useState(initial.logo)
  const [formatId, setFormatId] = useState<FormatId>(initial.f)
  const [playing, setPlaying] = useState(initial.t === null)
  const [phase, setPhase] = useState(initial.t ?? 0)
  const [phoneCursor, setPhoneCursor] = useState(initial.c)
  const [phoneGrid, setPhoneGrid] = useState(initial.g)

  const film = FILMS.find((f) => f.id === filmId) ?? FILMS[0]
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]
  const logo = logos[logoName] ?? null
  const name = sampleCustomer(logoName) ?? 'Acme'

  useEffect(() => {
    if (initial.bare) return
    const q = new URLSearchParams()
    q.set('d', film.id)
    q.set('logo', logoName)
    q.set('f', formatId)
    if (phoneCursor !== 1) q.set('c', String(phoneCursor))
    if (phoneGrid !== 1) q.set('g', String(phoneGrid))
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [initial.bare, film.id, logoName, formatId, phoneCursor, phoneGrid])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT') return
      const i = FILMS.indexOf(film)
      if (e.key === 'ArrowDown' || e.key === 'j') setFilmId(FILMS[(i + 1) % FILMS.length].id)
      else if (e.key === 'ArrowUp' || e.key === 'k') setFilmId(FILMS[(i - 1 + FILMS.length) % FILMS.length].id)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((x) => !x)
      } else if (e.key === 'e') {
        setPlaying(false)
        setPhase(0.72)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [film])

  const env: Omit<Env, 'variant'> = { logo, name, seed: hash(name), photo, phoneCursor, phoneGrid }

  if (initial.bare) {
    // One frame at full output size, for screenshots and stills (headless Chrome). Any direction, at any take.
    const dir = DIRECTIONS.find((d) => d.id === initial.d) ?? DIRECTIONS[0]
    const v = Math.min(initial.v, dir.variants.length - 1)
    const ready = fontsReady && !!logo && (photo !== null || !dir.id.match(/split|builder/))
    const k = initial.k
    return (
      <Bare
        dir={dir}
        env={{ ...env, frame: initial.fn ?? undefined, variant: v, layers: initial.layers ?? undefined, tweaks: initial.tw ?? undefined }}
        format={{ w: format.w * k, h: format.h * k }}
        phase={initial.t ?? 0.6}
        ready={ready}
        dump={initial.layers !== null}
      />
    )
  }

  return (
    <div className="lab">
      <aside className="lab-side">
        <header className="lab-head">
          <h1>Hello lab</h1>
          <p>The two films, live, as the tool makes them. ↑↓ film · space pause · E jump to the end state</p>
        </header>
        <ol className="lab-list">
          {FILMS.map((f, i) => (
            <li key={f.id}>
              <button className={f.id === film.id ? 'on' : ''} onClick={() => setFilmId(f.id)}>
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                <span className="title">{nameOf(f)}</span>
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <main className="lab-main">
        <div className="lab-bar">
          <label>
            Logo
            <select value={logoName} onChange={(e) => setLogoName(e.target.value)}>
              {SAMPLE_LOGOS.map((s) => (
                <option key={s.fileName} value={s.fileName} disabled={!logos[s.fileName]}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="seg" role="group" aria-label="Format">
            {FORMATS.map((f) => (
              <button key={f.id} className={f.id === formatId ? 'on' : ''} onClick={() => setFormatId(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          {formatId === 'vertical' && film.id === 'figma-d' && <Pick label="Grid" values={[1, 1.5, 2]} value={phoneGrid} onPick={setPhoneGrid} />}
          {formatId === 'vertical' && <Pick label="Cursors" values={[1, 2]} value={phoneCursor} onPick={setPhoneCursor} />}
          <div className="lab-time">
            <button className="play" onClick={() => setPlaying((x) => !x)} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(phase * 1000)}
              onChange={(e) => {
                setPlaying(false)
                setPhase(Number(e.target.value) / 1000)
              }}
            />
            <span className="sec">{(phase * filmSeconds(film)).toFixed(1)}s</span>
          </div>
        </div>

        {fontsReady && <Player dir={film.direction} env={{ ...env, variant: film.variant }} format={format} playing={playing} phase={phase} onPhase={setPhase} />}
      </main>
    </div>
  )
}

/** A lab switch for the phone (9:16): a size, times the film's own. */
function Pick({ label, values, value, onPick }: { label: string; values: number[]; value: number; onPick: (v: number) => void }) {
  return (
    <div className="lab-pick">
      {label}
      <div className="seg" role="group" aria-label={`${label} on the phone`}>
        {values.map((v) => (
          <button key={v} className={v === value ? 'on' : ''} onClick={() => onPick(v)}>
            {v}×
          </button>
        ))}
      </div>
    </div>
  )
}

function Player({
  dir,
  env,
  format,
  playing,
  phase,
  onPhase,
}: {
  dir: Direction
  env: Env
  format: { w: number; h: number }
  playing: boolean
  phase: number
  onPhase: (p: number) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const live = useRef({ dir, env, phase, playing })
  live.current = { ...live.current, dir, env, playing }
  if (!playing) live.current.phase = phase

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(wrap.current!)
    return () => ro.disconnect()
  }, [])

  const fit = Math.min((box.w - 48) / format.w, (box.h - 48) / format.h)
  const cssW = Math.max(0, Math.floor(format.w * fit))
  const cssH = Math.max(0, Math.floor(format.h * fit))

  useEffect(() => {
    const c = canvas.current
    if (!c || !cssW) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    // Render at display size (capped at the real output size): textures are rebuilt per size.
    const pw = Math.min(format.w, Math.round(cssW * dpr))
    const ph = Math.round((pw * format.h) / format.w)
    c.width = pw
    c.height = ph
    const ctx = c.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let lastUi = 0
    const tick = (now: number) => {
      const L = live.current
      if (L.playing) {
        L.phase = (L.phase + (now - last) / 1000 / loopSeconds(L.dir, L.env.variant)) % 1
        if (now - lastUi > 100) {
          onPhase(L.phase)
          lastUi = now
        }
      }
      last = now
      ctx.save()
      L.dir.draw(ctx, pw, ph, L.phase, L.env)
      ctx.restore()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cssW, cssH, format.w, format.h])

  return (
    <div className="lab-stage" ref={wrap}>
      <canvas ref={canvas} style={{ width: cssW, height: cssH }} />
    </div>
  )
}

function Bare({ dir, env, format, phase, ready, dump = false }: { dir: Direction; env: Env; format: { w: number; h: number }; phase: number; ready: boolean; dump?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const out = useRef<HTMLPreElement>(null)
  useEffect(() => {
    if (!ready || !ref.current) return
    const ctx = ref.current.getContext('2d')!
    // Draw twice: some directions build textures lazily on the first pass.
    ctx.clearRect(0, 0, format.w, format.h)
    dir.draw(ctx, format.w, format.h, phase, env)
    ctx.clearRect(0, 0, format.w, format.h)
    dir.draw(ctx, format.w, format.h, phase, env)
    // Layer export: the frame as a transparent PNG, for headless Chrome's --dump-dom.
    if (dump && out.current) out.current.textContent = ref.current.toDataURL('image/png')
    document.body.dataset.ready = '1'
  })
  return (
    <>
      <canvas ref={ref} width={format.w} height={format.h} style={{ display: 'block' }} />
      {dump && <pre id="png" ref={out} style={{ display: 'none' }} />}
    </>
  )
}
