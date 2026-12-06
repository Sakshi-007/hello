import { useEffect, useMemo, useRef, useState } from 'react'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { SAMPLE_LOGOS } from '../lib/samples'
import { FPS } from '../lib/types'
import { light } from './light'
import { LOOP, knobDefaults, multiValue, type Idea, type IdeaEnv, type Knob, type KnobValues } from './idea'
import '../lab/lab.css'
import './ideas.css'

/**
 * Ideas: the directions Sakshi leads, one at a time (the "quill" session), apart
 * from the lab. Each idea plays live with its switches; the URL keeps every choice.
 *
 * Stills: `?bare=1&t=4.2` draws one frame at full output size (t in seconds) and
 * sets `body[data-ready]` once fonts and the logo are in, for headless Chrome.
 */

// Ideas 1 (guides.ts) and 2 (canvasful.ts) are dropped: off the page, their code kept.
const IDEAS: Idea[] = [light]

const FORMATS = [
  { id: 'landscape', label: '16:9', w: 1920, h: 1080 },
  { id: 'square', label: '1:1', w: 1080, h: 1080 },
  { id: 'classic', label: '4:3', w: 1440, h: 1080 },
  { id: 'vertical', label: '9:16', w: 1080, h: 1920 },
] as const
type Format = (typeof FORMATS)[number]

/* ---------------------------------------------------------------- fonts */

const GOOGLE_FONTS =
  'https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@400;600;700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=block'

/** Neue Haas Display lives only on Sakshi's machine (git-ignored), never in the repo. */
const NEUE_HAAS = [
  ['NeueHaasDisplayRoman.ttf', '400'],
  ['NeueHaasDisplayMediu.ttf', '500'],
  ['NeueHaasDisplayBold.ttf', '700'],
] as const

let fontsLoading: Promise<{ neue: boolean }> | null = null

function loadFonts(): Promise<{ neue: boolean }> {
  if (fontsLoading) return fontsLoading
  // Wait for the stylesheet first: before its @font-face rules exist,
  // document.fonts.load resolves at once with nothing loaded.
  const sheet = new Promise<void>((resolve) => {
    const existing = document.querySelector<HTMLLinkElement>('link[data-ideas-fonts]')
    if (existing?.sheet) return resolve()
    const link = existing ?? document.createElement('link')
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
    if (!existing) {
      link.rel = 'stylesheet'
      link.href = GOOGLE_FONTS
      link.dataset.ideasFonts = '1'
      document.head.appendChild(link)
    }
  })
  const google = sheet.then(() =>
    Promise.all(["400 20px 'Shantell Sans'", "600 20px 'Shantell Sans'", '400 20px Inter', '500 20px Inter', '600 20px Inter', "400 20px 'IBM Plex Mono'", "500 20px 'IBM Plex Mono'"].map((f) => document.fonts.load(f).catch(() => null))),
  )
  const neue = Promise.all(
    NEUE_HAAS.map(async ([file, weight]) => {
      try {
        const face = new FontFace('Neue Haas Display', `url(/lab-local/fonts/${file})`, { weight })
        await face.load()
        document.fonts.add(face)
        return true
      } catch {
        return false
      }
    }),
  )
  fontsLoading = Promise.all([google, neue]).then(([, n]) => document.fonts.ready.then(() => ({ neue: n.every(Boolean) })))
  return fontsLoading
}

function useFonts() {
  const [state, setState] = useState<{ ready: boolean; neue: boolean }>({ ready: false, neue: false })
  useEffect(() => {
    let alive = true
    loadFonts().then(({ neue }) => alive && setState({ ready: true, neue }))
    return () => {
      alive = false
    }
  }, [])
  return state
}

/* ---------------------------------------------------------------- logos */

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

/* ---------------------------------------------------------------- URL */

function readParams() {
  const q = new URLSearchParams(location.search)
  const idea = IDEAS.find((i) => i.id === q.get('i')) ?? IDEAS[0]
  const knobs = knobDefaults(idea)
  for (const k of idea.knobs) {
    const v = q.get(k.id)
    if (!v) continue
    if (k.multi) {
      const on = k.options.filter((o) => multiValue(v).includes(o.id)).map((o) => o.id)
      if (on.length) knobs[k.id] = on.join('+')
    } else if (k.options.some((o) => o.id === v)) knobs[k.id] = v
  }
  const t = q.has('t') ? Number(q.get('t')) : null
  return {
    idea: idea.id,
    knobs,
    logo: q.get('logo') ?? 'replit.svg',
    f: FORMATS.find((f) => f.id === q.get('f'))?.id ?? 'landscape',
    t: t !== null && Number.isFinite(t) ? t : null,
    bare: q.get('bare') === '1',
  }
}

const toPhase = (seconds: number) => (((seconds / LOOP) % 1) + 1) % 1

/* ---------------------------------------------------------------- page */

export function IdeasPage() {
  const initial = useMemo(readParams, [])
  const fonts = useFonts()
  const logos = useLogos()
  const [ideaId, setIdeaId] = useState(initial.idea)
  const [knobs, setKnobs] = useState<KnobValues>(initial.knobs)
  const [logoName, setLogoName] = useState(initial.logo)
  const [formatId, setFormatId] = useState<Format['id']>(initial.f)
  const [playing, setPlaying] = useState(initial.t === null)
  const [phase, setPhase] = useState(initial.t === null ? 0 : toPhase(initial.t))

  const idea = IDEAS.find((i) => i.id === ideaId) ?? IDEAS[0]
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]
  const logo = logos[logoName] ?? null
  const name = (SAMPLE_LOGOS.find((s) => s.fileName === logoName)?.name ?? 'Acme').replace(/ AI$/, '')
  const env: IdeaEnv = { logo, name, knobs }

  useEffect(() => {
    if (initial.bare) return
    const q = new URLSearchParams()
    q.set('i', idea.id)
    const defaults = knobDefaults(idea)
    for (const k of idea.knobs) if (knobs[k.id] !== defaults[k.id]) q.set(k.id, knobs[k.id])
    q.set('logo', logoName)
    q.set('f', formatId)
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [initial.bare, idea, knobs, logoName, formatId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'SELECT' || tag === 'INPUT') return
      const frame = 1 / (LOOP * FPS)
      if (e.key === ' ') {
        e.preventDefault()
        setPlaying((x) => !x)
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        setPlaying(false)
        const step = (e.shiftKey ? FPS : 1) * frame * (e.key === 'ArrowRight' ? 1 : -1)
        setPhase((p) => (((p + step) % 1) + 1) % 1)
      } else if (e.key === '0') {
        setPlaying(false)
        setPhase(0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (initial.bare) {
    return <Bare idea={idea} env={env} format={format} phase={initial.t === null ? 0.5 : toPhase(initial.t)} ready={fonts.ready && !!logo} />
  }

  const usesNeue = idea.knobs.some((k) => k.id === 'type') && (knobs.type ?? 'neue') === 'neue'

  return (
    <div className="lab ideas">
      <aside className="lab-side">
        <header className="lab-head">
          <h1>Hello ideas</h1>
          <p>Sakshi’s ideas, one at a time. Space pause · ←→ one frame (⇧ one second) · 0 back to the start</p>
        </header>
        <ol className="lab-list">
          {IDEAS.map((d, i) => (
            <li key={d.id}>
              <button
                className={d.id === idea.id ? 'on' : ''}
                onClick={() => {
                  setIdeaId(d.id)
                  setKnobs(knobDefaults(d))
                }}
              >
                <span className="num">{String(d.num ?? i + 1).padStart(2, '0')}</span>
                <span className="txt">
                  <span className="title">{d.title}</span>
                  <span className="note">“{d.note}”</span>
                </span>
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
              <button key={f.id} className={f.id === formatId ? 'on' : ''} aria-pressed={f.id === formatId} onClick={() => setFormatId(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="lab-time">
            <button className="play" onClick={() => setPlaying((x) => !x)} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <input
              type="range"
              aria-label="Time"
              min={0}
              max={LOOP * FPS - 1}
              value={Math.round(phase * LOOP * FPS) % (LOOP * FPS)}
              onChange={(e) => {
                setPlaying(false)
                setPhase(Number(e.target.value) / (LOOP * FPS))
              }}
            />
            <span className="sec">{(phase * LOOP).toFixed(2)}s</span>
          </div>
        </div>

        {fonts.ready && <Player idea={idea} env={env} format={format} playing={playing} phase={phase} onPhase={setPhase} />}

        <section className="lab-info">
          <div className="ideas-knobs">
            {idea.knobs.map((k) => (
              <div key={k.id} className="ideas-knob">
                <span className="ideas-knob-label">{k.label}</span>
                <div className="seg" role="group" aria-label={k.label}>
                  {k.options.map((o) => {
                    const on = isOn(k, knobs[k.id], o.id)
                    return (
                      <button
                        key={o.id}
                        className={on ? 'on' : ''}
                        aria-pressed={on}
                        onClick={() => setKnobs((v) => ({ ...v, [k.id]: flip(k, v[k.id], o.id) }))}
                      >
                        {o.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="idea">{idea.summary}</p>
          {fonts.ready && usesNeue && !fonts.neue && (
            <p className="combines">Neue Haas Display isn’t on this machine, so the words fall back to Helvetica.</p>
          )}
        </section>
      </main>
    </div>
  )
}

/* ---------------------------------------------------------------- switches */

function isOn(k: Knob, value: string, option: string): boolean {
  return k.multi ? multiValue(value).includes(option) : value === option
}

/** A plain switch picks one option; a multi switch toggles it, keeping at least one on. */
function flip(k: Knob, value: string, option: string): string {
  if (!k.multi) return option
  const on = new Set(multiValue(value))
  if (on.has(option)) {
    if (on.size > 1) on.delete(option)
  } else on.add(option)
  return k.options
    .map((o) => o.id)
    .filter((id) => on.has(id))
    .join('+')
}

/* ---------------------------------------------------------------- player */

function Player({
  idea,
  env,
  format,
  playing,
  phase,
  onPhase,
}: {
  idea: Idea
  env: IdeaEnv
  format: Format
  playing: boolean
  phase: number
  onPhase: (p: number) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const live = useRef({ idea, env, phase, playing })
  live.current = { ...live.current, idea, env, playing }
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
    // Render at display size (capped at the real output size): layouts are worked out per size.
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
        L.phase = (L.phase + (now - last) / 1000 / LOOP) % 1
        if (now - lastUi > 50) {
          onPhase(L.phase)
          lastUi = now
        }
      }
      last = now
      ctx.save()
      L.idea.draw(ctx, pw, ph, L.phase, L.env)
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

function Bare({ idea, env, format, phase, ready }: { idea: Idea; env: IdeaEnv; format: Format; phase: number; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!ready || !ref.current) return
    const ctx = ref.current.getContext('2d')!
    idea.draw(ctx, format.w, format.h, phase, env)
    document.body.dataset.ready = '1'
  })
  return <canvas ref={ref} width={format.w} height={format.h} style={{ display: 'block' }} />
}
