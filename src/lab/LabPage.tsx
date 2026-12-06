import { useEffect, useMemo, useRef, useState } from 'react'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { SAMPLE_LOGOS } from '../lib/samples'
import { LOOP_SECONDS } from '../lib/types'
import { tldrawUse } from './brands'
import { DIRECTIONS, GROUPS } from './directions'
import { hash, loopSeconds, type Direction, type Env, type Tweak } from './kit'
import './lab.css'

/**
 * The lab: every video direction from the ideas board, running live on Hello's own
 * canvas renderer. Pick a direction, a variant, a test logo and a format; or open
 * the contact sheet to see them all at once. Not part of the shipped tool.
 */

const FORMATS = [
  { id: 'landscape', label: '16:9', w: 1920, h: 1080 },
  { id: 'square', label: '1:1', w: 1080, h: 1080 },
  { id: 'vertical', label: '9:16', w: 1080, h: 1920 },
] as const
type FormatId = (typeof FORMATS)[number]['id']

const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@400;600;700&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@600;700&family=Instrument+Serif&family=Archivo+Black&display=block'

function useFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Wait for the stylesheet first: before its @font-face rules exist,
    // document.fonts.load resolves at once with nothing loaded.
    const sheetLoaded = new Promise<void>((resolve) => {
      const existing = document.querySelector<HTMLLinkElement>('link[data-lab-fonts]')
      if (existing?.sheet) return resolve()
      const link = existing ?? document.createElement('link')
      link.addEventListener('load', () => resolve(), { once: true })
      link.addEventListener('error', () => resolve(), { once: true })
      if (!existing) {
        link.rel = 'stylesheet'
        link.href = FONTS_URL
        link.dataset.labFonts = '1'
        document.head.appendChild(link)
      }
    })
    // Every weight FONTS_URL offers. A weight left out loads only when the canvas first asks for it,
    // so that first drawing falls back to another font; a still frame (?t=) never redraws to heal it.
    const want = [
      ...[400, 600, 700].map((w) => `${w} 20px 'Shantell Sans'`),
      ...[400, 500, 600, 700, 800].map((w) => `${w} 20px Inter`),
      ...[400, 500, 600].map((w) => `${w} 20px 'IBM Plex Mono'`),
      // peel's stickers set their words in IBM Plex Sans (Option D's tiles).
      ...[600, 700].map((w) => `${w} 20px 'IBM Plex Sans'`),
      "20px 'Instrument Serif'",
      "20px 'Archivo Black'",
    ]
    sheetLoaded
      .then(() => Promise.all(want.map((f) => document.fonts.load(f).catch(() => null))))
      .then(() => document.fonts.ready)
      .then(() => setReady(true))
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
const TWEAKS_KEY = 'hello-lab-tweaks'

/** `tw=handle:20,dock5:1.6` → { handle: 20, dock5: 1.6 } */
function parseTweaks(s: string | null): TweakValues | null {
  if (!s) return null
  const out: TweakValues = {}
  for (const pair of s.split(',')) {
    const [k, v] = pair.split(':')
    if (k && v !== undefined && Number.isFinite(Number(v))) out[k] = Number(v)
  }
  return out
}

/** Only the sliders that have moved from their defaults, for the URL. */
function formatTweaks(defs: Tweak[] | undefined, vals: TweakValues | undefined): string {
  if (!defs || !vals) return ''
  return defs
    .filter((t) => vals[t.id] !== undefined && vals[t.id] !== t.value)
    .map((t) => `${t.id}:${vals[t.id]}`)
    .join(',')
}

function loadTweaks(): Record<string, TweakValues> {
  try {
    return JSON.parse(localStorage.getItem(TWEAKS_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function readParams() {
  const q = new URLSearchParams(location.search)
  return {
    d: q.get('d') ?? DIRECTIONS[0].id,
    v: Number(q.get('v') ?? 0),
    logo: q.get('logo') ?? 'replit.svg',
    f: (q.get('f') as FormatId) ?? 'landscape',
    sheet: q.get('sheet') === '1',
    t: q.has('t') ? Number(q.get('t')) : null,
    bare: q.get('bare') === '1',
    /** Bare only: draw just these layers (comma-separated), at k× the format, and print the PNG for --dump-dom. */
    layers: q.get('layers')?.split(',') ?? null,
    k: Number(q.get('k') ?? 1),
    /** The direction's sliders, as `id:value` pairs (only the ones moved from their defaults). */
    tw: parseTweaks(q.get('tw')),
    /** The frame's name, as typed (missing = the researched one, or tldraw's "Frame"). */
    fn: q.get('fn'),
  }
}

export function LabPage() {
  const initial = useMemo(readParams, [])
  const fontsReady = useFonts()
  const logos = useLogos()
  const photo = usePhoto('/lab-local/builder-standin.jpg')
  const [dirId, setDirId] = useState(initial.d)
  const [variant, setVariant] = useState(initial.v)
  const [logoName, setLogoName] = useState(initial.logo)
  // The frame's name per logo, once someone types one (until then, what that customer is known to use tldraw for).
  const [frames, setFrames] = useState<Record<string, string>>(() => (initial.fn !== null ? { [initial.logo]: initial.fn } : {}))
  const [formatId, setFormatId] = useState<FormatId>(initial.f)
  const [sheet, setSheet] = useState(initial.sheet)
  const [playing, setPlaying] = useState(initial.t === null)
  const [phase, setPhase] = useState(initial.t ?? 0)
  // Slider values per direction: kept in this browser, and the current direction's in the URL
  // (a link carries them; the URL wins over what's stored).
  const [allTweaks, setAllTweaks] = useState<Record<string, TweakValues>>(() => {
    const stored = loadTweaks()
    return initial.tw ? { ...stored, [initial.d]: initial.tw } : stored
  })

  const dir = DIRECTIONS.find((d) => d.id === dirId) ?? DIRECTIONS[0]
  const v = Math.min(variant, dir.variants.length - 1)
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]
  const logo = logos[logoName] ?? null
  const name = (SAMPLE_LOGOS.find((s) => s.fileName === logoName)?.name ?? 'Acme').replace(/ AI$/, '')

  const tweaks = allTweaks[dir.id]
  const frame = frames[logoName]
  const twParam = formatTweaks(dir.tweaks, tweaks)
  useEffect(() => {
    const q = new URLSearchParams()
    q.set('d', dir.id)
    if (v) q.set('v', String(v))
    q.set('logo', logoName)
    q.set('f', formatId)
    if (sheet) q.set('sheet', '1')
    if (twParam) q.set('tw', twParam)
    if (frame !== undefined) q.set('fn', frame)
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [dir.id, v, logoName, formatId, sheet, twParam, frame])

  useEffect(() => {
    localStorage.setItem(TWEAKS_KEY, JSON.stringify(allTweaks))
  }, [allTweaks])

  const setTweak = (id: string, value: number) => setAllTweaks((m) => ({ ...m, [dir.id]: { ...m[dir.id], [id]: value } }))
  const resetTweaks = () => setAllTweaks((m) => ({ ...m, [dir.id]: {} }))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT') return
      const i = DIRECTIONS.findIndex((d) => d.id === dir.id)
      if (e.key === 'ArrowDown' || e.key === 'j') {
        setDirId(DIRECTIONS[(i + 1) % DIRECTIONS.length].id)
        setVariant(0)
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        setDirId(DIRECTIONS[(i - 1 + DIRECTIONS.length) % DIRECTIONS.length].id)
        setVariant(0)
      } else if (e.key === 'ArrowRight') setVariant((x) => (x + 1) % dir.variants.length)
      else if (e.key === 'ArrowLeft') setVariant((x) => (x - 1 + dir.variants.length) % dir.variants.length)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((x) => !x)
      } else if (e.key === 's') setSheet((x) => !x)
      else if (e.key === 'e') {
        setPlaying(false)
        setPhase(0.72)
      }
      else return
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dir])

  const env: Omit<Env, 'variant'> = { logo, name, seed: hash(name), photo, frame }

  if (initial.bare) {
    // One frame at full output size, for screenshots and stills (headless Chrome).
    const ready = fontsReady && !!logo && (photo !== null || !dir.id.match(/split|builder/))
    const k = initial.k
    return (
      <Bare
        dir={dir}
        env={{ ...env, variant: v, layers: initial.layers ?? undefined, tweaks: initial.tw ?? undefined }}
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
          <p>Video directions from the ideas board, live. ↑↓ direction · ←→ variant · space pause · S all at once · E jump to the end state</p>
        </header>
        <ol className="lab-list">
          {DIRECTIONS.map((d, i) => (
            <li key={d.id}>
              {GROUPS.filter((g) => g.directions[0] === d).map((g) => (
                <h2 key={g.title} className="lab-group">
                  {g.title}
                </h2>
              ))}
              <button
                className={d.id === dir.id ? 'on' : ''}
                onClick={() => {
                  setDirId(d.id)
                  setVariant(0)
                  setSheet(false)
                }}
              >
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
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
              <button key={f.id} className={f.id === formatId ? 'on' : ''} onClick={() => setFormatId(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="View">
            <button className={!sheet ? 'on' : ''} onClick={() => setSheet(false)}>
              One
            </button>
            <button
              className={sheet ? 'on' : ''}
              onClick={() => {
                setSheet(true)
                setPlaying(false)
                setPhase(0.72)
              }}
            >
              All
            </button>
          </div>
          {(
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
              <span className="sec">{(phase * loopSeconds(dir, v)).toFixed(1)}s</span>
            </div>
          )}
        </div>

        {fontsReady && !sheet && (
          <>
            <Player dir={dir} env={{ ...env, variant: v, tweaks }} format={format} playing={playing} phase={phase} onPhase={setPhase} />
            <section className="lab-info">
              <div className="lab-variants">
                {dir.variants.map((name, i) => (
                  <button key={name} className={i === v ? 'on' : ''} onClick={() => setVariant(i)}>
                    {name}
                  </button>
                ))}
              </div>
              <p className="idea">{dir.idea}</p>
              {dir.combines && <p className="combines">{dir.combines}</p>}
              {dir.frameName && (
                <FrameName
                  value={frame}
                  known={tldrawUse(name)}
                  onChange={(t) => setFrames((m) => ({ ...m, [logoName]: t }))}
                  onReset={() =>
                    setFrames((m) => {
                      const { [logoName]: _, ...rest } = m
                      return rest
                    })
                  }
                />
              )}
              {dir.tweaks && <Tweaks defs={dir.tweaks} values={tweaks ?? {}} onChange={setTweak} onReset={resetTweaks} />}
            </section>
          </>
        )}
        {fontsReady && sheet && (
          <Sheet
            env={env}
            tweaks={allTweaks}
            format={format}
            playing={playing}
            phase={phase}
            onPhase={setPhase}
            onPick={(d, i) => {
              setDirId(d.id)
              setVariant(i)
              setSheet(false)
            }}
          />
        )}
      </main>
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

/** Every direction and variant at once, each tile redrawn in turn to keep the page responsive. */
function Sheet({
  env,
  tweaks,
  format,
  playing,
  phase,
  onPhase,
  onPick,
}: {
  env: Omit<Env, 'variant'>
  tweaks: Record<string, TweakValues>
  format: { w: number; h: number }
  playing: boolean
  phase: number
  onPhase: (p: number) => void
  onPick: (d: Direction, v: number) => void
}) {
  const tiles = useMemo(() => DIRECTIONS.flatMap((d) => d.variants.map((name, v) => ({ d, v, name }))), [])
  const refs = useRef<(HTMLCanvasElement | null)[]>([])
  const live = useRef({ env, tweaks, playing, phase })
  live.current.env = env
  live.current.tweaks = tweaks
  live.current.playing = playing
  if (!playing) live.current.phase = phase

  useEffect(() => {
    let raf = 0
    let i = 0
    let last = performance.now()
    let lastUi = 0
    const tick = (now: number) => {
      const L = live.current
      if (L.playing) {
        L.phase = (L.phase + (now - last) / 1000 / LOOP_SECONDS) % 1
        if (now - lastUi > 150) {
          onPhase(L.phase)
          lastUi = now
        }
      }
      last = now
      const p = L.phase
      const t0 = performance.now()
      // Draw as many tiles as fit in ~12ms, round-robin.
      let n = 0
      while (n < tiles.length && performance.now() - t0 < 12) {
        const k = i % tiles.length
        const c = refs.current[k]
        if (c) {
          const ctx = c.getContext('2d')!
          ctx.save()
          // The sheet keeps one clock in seconds: a longer loop shows the same moment as the rest.
          const sec = loopSeconds(tiles[k].d, tiles[k].v)
          const pk = sec === LOOP_SECONDS ? p : ((p * LOOP_SECONDS) / sec) % 1
          tiles[k].d.draw(ctx, c.width, c.height, pk, { ...L.env, variant: tiles[k].v, tweaks: L.tweaks[tiles[k].d.id] })
          ctx.restore()
        }
        i++
        n++
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiles])

  const tw = format.w >= format.h ? 480 : 270
  const th = Math.round((tw * format.h) / format.w)
  return (
    <div className="lab-sheet">
      {tiles.map((t, k) => (
        <figure key={`${t.d.id}-${t.v}`} onClick={() => onPick(t.d, t.v)}>
          <canvas
            ref={(el) => {
              refs.current[k] = el
            }}
            width={tw}
            height={th}
          />
          <figcaption>
            <b>{String(DIRECTIONS.indexOf(t.d) + 1).padStart(2, '0')}</b> {t.d.title} · {t.name}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

/** The direction's sliders, in their groups; each shows its value, and a moved one is marked. */
function Tweaks({ defs, values, onChange, onReset }: { defs: Tweak[]; values: TweakValues; onChange: (id: string, v: number) => void; onReset: () => void }) {
  const groups = [...new Set(defs.map((t) => t.group))]
  const moved = defs.some((t) => values[t.id] !== undefined && values[t.id] !== t.value)
  return (
    <div className="lab-tweaks">
      {groups.map((g) => (
        <fieldset key={g}>
          <legend>{g}</legend>
          {defs
            .filter((t) => t.group === g)
            .map((t) => {
              const val = values[t.id] ?? t.value
              const changed = val !== t.value
              return (
                <label key={t.id} className={changed ? 'moved' : ''} title={`default ${t.value}${t.unit ?? ''}`}>
                  <span className="name">{t.label}</span>
                  <input type="range" min={t.min} max={t.max} step={t.step} value={val} onChange={(e) => onChange(t.id, Number(e.target.value))} onDoubleClick={() => onChange(t.id, t.value)} />
                  <span className="val">
                    {val}
                    {t.unit}
                  </span>
                </label>
              )
            })}
        </fieldset>
      ))}
      <button className="reset" onClick={onReset} disabled={!moved}>
        Reset all
      </button>
    </div>
  )
}

/**
 * The frame's name (Snap open): what the customer uses tldraw for. Marketing knows it from the deal;
 * for the sample logos it starts as what each one is publicly known to use tldraw for (brands.ts,
 * with sources), and empty means tldraw's own name for a frame, "Frame".
 */
function FrameName({ value, known, onChange, onReset }: { value: string | undefined; known: string; onChange: (t: string) => void; onReset: () => void }) {
  return (
    <div className="lab-frame-name">
      <label>
        <span className="name">Frame name</span>
        <input type="text" value={value ?? known} placeholder="Frame" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      </label>
      <span className="hint">What they use tldraw for. Left empty, tldraw calls it “Frame”.</span>
      <button className="reset" onClick={onReset} disabled={value === undefined}>
        Reset
      </button>
    </div>
  )
}
