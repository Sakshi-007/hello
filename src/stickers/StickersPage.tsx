import { useEffect, useMemo, useRef, useState } from 'react'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { SAMPLE_LOGOS } from '../lib/samples'
import type { Pose } from './bake'
import { DESIGNS, ICONS, type DesignId, type Face, type Look, type Material, type Palette } from './designs'
import {
  bakeFor,
  drawCanvas,
  drawSheet,
  generate,
  H,
  hitTest,
  K_ICON,
  K_WORD,
  layoutSheet,
  placeOnCanvas,
  stickersOf,
  W,
  type Placed,
  type SheetItem,
} from './scene'
import './stickers.css'

/**
 * The sticker lab: three words, many kinds of sticker, around a customer's logo on
 * tldraw's canvas. Change the words, the material, the colours and the type; drag
 * stickers around; double-click one to change its words.
 */

type Arrive = 'pop' | 'cut'
type View = 'canvas' | 'sheet'

const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@600;700&family=Shantell+Sans:wght@600;700&family=Inter:wght@400;500;600;700&display=block'

function useFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const sheet = new Promise<void>((resolve) => {
      const existing = document.querySelector<HTMLLinkElement>('link[data-stk-fonts]')
      if (existing?.sheet) return resolve()
      const link = existing ?? document.createElement('link')
      link.addEventListener('load', () => resolve(), { once: true })
      link.addEventListener('error', () => resolve(), { once: true })
      if (!existing) {
        link.rel = 'stylesheet'
        link.href = FONTS_URL
        link.dataset.stkFonts = '1'
        document.head.appendChild(link)
      }
    })
    const want = ["700 20px 'IBM Plex Sans'", "700 20px 'Shantell Sans'", '400 20px Inter', '500 20px Inter']
    sheet
      .then(() => Promise.all(want.map((f) => document.fonts.load(f).catch(() => null))))
      .then(() => document.fonts.ready)
      .then(() => setReady(true))
  }, [])
  return ready
}

function useLogo(fileName: string) {
  const [logo, setLogo] = useState<PreparedLogo | null>(null)
  useEffect(() => {
    let alive = true
    const s = SAMPLE_LOGOS.find((x) => x.fileName === fileName) ?? SAMPLE_LOGOS[0]
    fetch(s.url)
      .then((r) => r.blob())
      .then(prepareLogo)
      .then((l) => alive && setLogo(l))
      .catch(() => alive && setLogo(null))
    return () => {
      alive = false
    }
  }, [fileName])
  return logo
}

function readParams() {
  const q = new URLSearchParams(location.search)
  const seed = Number(q.get('seed') ?? 1)
  const words = (q.get('words') ?? 'Collaborate|Build on top|Own').split('|')
  while (words.length < 3) words.push('')
  const designs = (q.get('designs')?.split(',') as DesignId[] | undefined) ?? generate(seed).designs
  return {
    seed,
    words: words.slice(0, 3),
    designs: [designs[0], designs[1], designs[2]] as [DesignId, DesignId, DesignId],
    extra: Number(q.get('extra') ?? 3),
    material: (q.get('material') as Material) ?? 'shiny',
    palette: (q.get('palette') as Palette) ?? 'green',
    face: (q.get('face') as Face) ?? 'plex',
    arrive: (q.get('arrive') as Arrive) ?? 'pop',
    view: (q.get('view') as View) ?? 'canvas',
    logo: q.get('logo') ?? 'replit.svg',
    bare: q.get('bare') === '1',
    /** Bare only: milliseconds into the pop-up, frozen. Leave out for the end state. */
    t: q.has('t') ? Number(q.get('t')) : null,
  }
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="stk-seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

const POP_START = 400
const gapFor = (a: Arrive) => (a === 'cut' ? 200 : 230)
const POP_MS = 280

/** Where a sticker is in its pop-up, `elapsed` ms after the start. */
function popPose(p: Placed, elapsed: number, arrive: Arrive, dragLift: number): Pose {
  const t0 = POP_START + p.order * gapFor(arrive)
  const pose: Pose = { x: p.x, y: p.y, rot: p.s.rot, scale: 1, lift: 0, opacity: 1 }
  if (arrive === 'cut') {
    // As in the A24 film: each sticker is simply there, from one frame to the next.
    if (elapsed < t0) pose.opacity = 0
  } else {
    // Pressed on: it arrives a little big and held up, and settles flat.
    const t = Math.min(1, Math.max(0, (elapsed - t0) / POP_MS))
    if (t <= 0) pose.opacity = 0
    const e = 1 - Math.pow(1 - t, 3)
    pose.scale = 1 + 0.12 * (1 - e)
    pose.lift = 1 - e
    pose.opacity = Math.min(1, t * 6)
  }
  pose.lift = Math.max(pose.lift, dragLift)
  pose.scale *= 1 + 0.035 * dragLift
  return pose
}

export function StickersPage() {
  const initial = useMemo(readParams, [])
  const fontsReady = useFonts()
  const [words, setWords] = useState<string[]>(initial.words)
  const [seed, setSeed] = useState(initial.seed)
  const [designs, setDesigns] = useState(initial.designs)
  const [extra, setExtra] = useState(initial.extra)
  const [material, setMaterial] = useState<Material>(initial.material)
  const [palette, setPalette] = useState<Palette>(initial.palette)
  const [face, setFace] = useState<Face>(initial.face)
  const [arrive, setArrive] = useState<Arrive>(initial.arrive)
  const [view, setView] = useState<View>(initial.view)
  const [logoName, setLogoName] = useState(initial.logo)
  const [moved, setMoved] = useState<Record<string, [number, number]>>({})
  const [z, setZ] = useState<string[]>([])
  const [editing, setEditing] = useState<{ id: string; word: number } | null>(null)
  const [frameW, setFrameW] = useState(0)
  const logo = useLogo(logoName)
  const look: Look = useMemo(() => ({ material, palette, face }), [material, palette, face])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const startRef = useRef(performance.now())
  const dirtyRef = useRef(true)
  const dragRef = useRef<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const liftsRef = useRef<Record<string, number>>({})

  const mix = useMemo(() => ({ designs, icons: generate(seed).icons, seed }), [designs, seed])
  const stickers = useMemo(() => stickersOf(mix, extra), [mix, extra])
  const list = useMemo(
    () => (fontsReady ? stickers.map((s) => ({ s, b: bakeFor(s, s.word === undefined ? '' : words[s.word], look, s.word === undefined ? K_ICON : K_WORD) })) : []),
    [fontsReady, stickers, words, look],
  )
  // Where they sit is worked out once per mix, so typing doesn't shuffle them about.
  const layoutKey = [seed, extra, logoName, designs.join(','), face, fontsReady, !!logo].join('|')
  const spots = useMemo(() => {
    const m: Record<string, { x: number; y: number; order: number }> = {}
    for (const p of placeOnCanvas(list, logo, seed, {})) m[p.s.id] = { x: p.x, y: p.y, order: p.order }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])
  const placed: Placed[] = useMemo(
    () =>
      list
        .filter(({ s }) => spots[s.id])
        .map(({ s, b }) => {
          const at = moved[s.id] ?? [spots[s.id].x, spots[s.id].y]
          return { s, b, x: at[0], y: at[1], scale: 1, order: spots[s.id].order }
        }),
    [list, spots, moved],
  )
  const zOrder = useMemo(() => [...placed.map((p) => p.s.id).filter((id) => !z.includes(id)), ...z], [placed, z])
  const sheet = useMemo(() => (fontsReady && view === 'sheet' ? layoutSheet(words, look) : null), [fontsReady, view, words, look])

  // Everything the drawing loop needs, always current.
  const live = useRef({ placed, zOrder, sheet, view, arrive, designs, logo, bare: initial.bare, t: initial.t })
  live.current = { placed, zOrder, sheet, view, arrive, designs, logo, bare: initial.bare, t: initial.t }
  useEffect(() => {
    dirtyRef.current = true
  })

  // Replay the pop-up whenever the mix changes.
  useEffect(() => {
    startRef.current = performance.now()
  }, [seed, extra, arrive, logoName])

  useEffect(() => {
    if (initial.bare) return
    const q = new URLSearchParams()
    q.set('words', words.join('|'))
    q.set('seed', String(seed))
    q.set('designs', designs.join(','))
    q.set('extra', String(extra))
    q.set('material', material)
    q.set('palette', palette)
    q.set('face', face)
    q.set('arrive', arrive)
    q.set('view', view)
    q.set('logo', logoName)
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [initial.bare, words, seed, designs, extra, material, palette, face, arrive, view, logoName])

  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The drawing loop: draws when something changed, or while anything is moving.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const L = live.current
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      let moving = false
      const lifts = liftsRef.current
      const held = dragRef.current?.id
      for (const id of new Set([...Object.keys(lifts), ...(held ? [held] : [])])) {
        const target = id === held ? 1 : 0
        const v = lifts[id] ?? 0
        const nv = v + (target - v) * (1 - Math.exp(-dt / 0.07))
        lifts[id] = Math.abs(nv - target) < 0.002 ? target : nv
        if (lifts[id] !== target || v !== nv) moving = true
      }
      const elapsed = L.t ?? (L.bare ? 1e9 : now - startRef.current)
      const popEnd = POP_START + L.placed.length * gapFor(L.arrive) + POP_MS + 50
      const popping = L.view === 'canvas' && elapsed < popEnd
      const c = canvasRef.current
      if (c && (dirtyRef.current || popping || moving)) {
        dirtyRef.current = false
        const ctx = c.getContext('2d')!
        if (L.view === 'canvas') {
          if (c.width !== W || c.height !== H) [c.width, c.height] = [W, H]
          const d = dragRef.current
          const shown = L.placed.map((p) => (d && p.s.id === d.id ? { ...p, x: d.x, y: d.y } : p))
          drawCanvas(ctx, L.logo, shown, (p) => popPose(p, elapsed, L.arrive, lifts[p.s.id] ?? 0), L.zOrder)
        } else if (L.sheet) {
          if (c.width !== W || c.height !== L.sheet.height) [c.width, c.height] = [W, L.sheet.height]
          drawSheet(
            ctx,
            L.sheet,
            (it) => it.s.word !== undefined && L.designs[it.s.word] === it.s.design,
            (it) => ({ x: it.x, y: it.y, rot: 0, scale: 1, lift: 0, opacity: 1 }),
          )
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  /* ------------------------------------------------ pointer */

  const toCanvas = (e: React.PointerEvent | React.MouseEvent): [number, number] => {
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height]
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (view !== 'canvas' || e.button !== 0) return
    const [x, y] = toCanvas(e)
    const hit = hitTest(placed, x, y, zOrder)
    if (!hit) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { id: hit.s.id, dx: x - hit.x, dy: y - hit.y, x: hit.x, y: hit.y }
    setZ((zz) => [...zz.filter((id) => id !== hit.s.id), hit.s.id])
  }
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    const [x, y] = toCanvas(e)
    if (d) {
      d.x = x - d.dx
      d.y = y - d.dy
      dirtyRef.current = true
      return
    }
    const items: Placed[] = view === 'canvas' ? placed : (sheet?.items ?? [])
    e.currentTarget.style.cursor = hitTest(items, x, y, view === 'canvas' ? zOrder : undefined) ? (view === 'canvas' ? 'grab' : 'pointer') : 'default'
  }
  const onPointerUp = () => {
    const d = dragRef.current
    if (!d) return
    dragRef.current = null
    setMoved((m) => ({ ...m, [d.id]: [d.x, d.y] }))
  }
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (view !== 'sheet' || !sheet) return
    const hit = hitTest<SheetItem>(sheet.items, ...toCanvas(e))
    if (!hit || hit.s.word === undefined) return
    const w = hit.s.word
    setDesigns((ds) => ds.map((d, i) => (i === w ? hit.s.design : d)) as typeof ds)
  }
  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const [x, y] = toCanvas(e)
    const items: Placed[] = view === 'canvas' ? placed : (sheet?.items ?? [])
    const hit = hitTest(items, x, y, view === 'canvas' ? zOrder : undefined)
    if (hit && hit.s.word !== undefined) setEditing({ id: hit.s.id, word: hit.s.word })
  }

  const editAt = (() => {
    if (!editing || !frameW) return null
    const items: Placed[] = view === 'canvas' ? placed : (sheet?.items ?? [])
    const p = items.find((it) => it.s.id === editing.id)
    if (!p) return null
    const k = frameW / W
    return { left: p.x * k, top: (p.y + p.b.h / 2 - p.b.shadows[0].pad) * k + 12 }
  })()

  const regenerate = () => {
    const next = seed + 1
    setSeed(next)
    setDesigns(generate(next).designs)
    setMoved({})
    setZ([])
  }
  const replay = () => {
    startRef.current = performance.now()
    dirtyRef.current = true
  }

  const canvasEl = (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label="Sticker stage"
    />
  )

  if (initial.bare) return <div className="stk-bare">{canvasEl}</div>

  return (
    <div className="stk">
      <aside className="stk-side">
        <div>
          <h1>Stickers</h1>
          <p className="sub">Three words, many stickers, around their logo.</p>
        </div>

        <div className="stk-group">
          <span className="stk-label">Words</span>
          {words.map((w, i) => (
            <div className="stk-word" key={i}>
              <input
                value={w}
                aria-label={`Word ${i + 1}`}
                onChange={(e) => setWords((ws) => ws.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <select
                aria-label={`Sticker for word ${i + 1}`}
                value={designs[i]}
                onChange={(e) => setDesigns((ds) => ds.map((d, j) => (j === i ? (e.target.value as DesignId) : d)) as typeof ds)}
              >
                {DESIGNS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <div className="stk-row">
            <button className="stk-btn" onClick={regenerate}>
              Generate
            </button>
            <button className="stk-btn ghost" onClick={replay}>
              Replay
            </button>
            <span className="stk-hint">mix {seed}</span>
          </div>
        </div>

        <div className="stk-group">
          <span className="stk-label">Extra stickers</span>
          <div className="stk-row">
            <button className="stk-btn ghost" aria-label="Fewer" onClick={() => setExtra((n) => Math.max(0, n - 1))}>
              −
            </button>
            <span className="stk-count">{extra}</span>
            <button className="stk-btn ghost" aria-label="More" onClick={() => setExtra((n) => Math.min(ICONS.length, n + 1))}>
              +
            </button>
          </div>
        </div>

        <div className="stk-group">
          <span className="stk-label">Material</span>
          <Seg value={material} onChange={setMaterial} options={[['digital', 'Digital'], ['paper', 'Paper'], ['shiny', 'Shiny']]} />
        </div>
        <div className="stk-group">
          <span className="stk-label">Colours</span>
          <Seg value={palette} onChange={setPalette} options={[['green', 'Green'], ['blue', 'tldraw blue']]} />
        </div>
        <div className="stk-group">
          <span className="stk-label">Type</span>
          <Seg value={face} onChange={setFace} options={[['plex', 'IBM Plex Sans'], ['shantell', 'Shantell Sans']]} />
        </div>
        <div className="stk-group">
          <span className="stk-label">Arrive</span>
          <Seg value={arrive} onChange={setArrive} options={[['pop', 'Pop'], ['cut', 'Cut']]} />
        </div>
        <div className="stk-group">
          <span className="stk-label">View</span>
          <Seg value={view} onChange={setView} options={[['canvas', 'On the canvas'], ['sheet', 'Sheet']]} />
        </div>
        <div className="stk-group">
          <span className="stk-label">Logo</span>
          <select value={logoName} onChange={(e) => setLogoName(e.target.value)} aria-label="Logo">
            {SAMPLE_LOGOS.map((s) => (
              <option key={s.fileName} value={s.fileName}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <p className="stk-hint">
          {view === 'canvas'
            ? 'Drag a sticker to move it. Double-click one to change its words.'
            : 'Click a sticker to use it for that word. Double-click to change the words.'}
        </p>
      </aside>

      <main className={`stk-stage ${view}`}>
        <div className="stk-frame" ref={frameRef}>
          {canvasEl}
          {editing && editAt && (
            <input
              className="stk-edit"
              style={editAt}
              autoFocus
              aria-label="Sticker words"
              value={words[editing.word]}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setWords((ws) => ws.map((x, j) => (j === editing.word ? e.target.value : x)))}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && setEditing(null)}
              onBlur={() => setEditing(null)}
            />
          )}
        </div>
      </main>
    </div>
  )
}
