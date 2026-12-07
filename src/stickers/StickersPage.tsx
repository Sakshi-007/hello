import { useEffect, useMemo, useRef, useState } from 'react'
import { loadTextures } from './bake'
import { type Face, type Look, type Material } from './designs'
import { LIGHT_PLAY, SIDE_AT, type Side } from './materials'
import { drawSheet, exportSheet, hitTest, layoutSheet, W, type SheetItem } from './scene'
import './stickers.css'

/** Every material the lab offers; an old link to one that's gone opens on shiny. */
const MATERIALS: Material[] = ['digital', 'paper', 'shiny', ...LIGHT_PLAY.map((m) => m.id)]

/**
 * The sticker lab, round 3: one sheet of stickers made from tldraw itself, for three
 * words. Change the words, the material and the type; double-click a sticker to
 * change its words in place. The light sweeps across on its own, from the left, past
 * the front, to the right and back (her ask, 6 Dec: to see the materials moving);
 * pause it, or drag across the sheet to move it by hand.
 */

/** One sweep there and back, in ms: slow, like turning a sticker in your hand. */
const SWEEP_MS = 10000
const TAU = Math.PI * 2

const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@600;700&family=IBM+Plex+Mono:wght@600&family=Shantell+Sans:wght@600;700&family=Inter:wght@400;500;600;700&display=block'

function useReady() {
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
    const want = ["700 20px 'IBM Plex Sans'", "600 20px 'IBM Plex Mono'", "700 20px 'Shantell Sans'", '500 20px Inter']
    Promise.all([
      sheet.then(() => Promise.all(want.map((f) => document.fonts.load(f).catch(() => null)))).then(() => document.fonts.ready),
      loadTextures(),
    ]).then(() => setReady(true))
  }, [])
  return ready
}

/**
 * Three words for each of the customers her note names, written from what each does
 * with tldraw (journey: the canvas research). Claude's suggestions, for testing short
 * and long words; marketing would pick the real ones. BlackRock's use is a guess.
 */
const WORD_SETS: { name: string; words: string[] }[] = [
  { name: 'Yours', words: ['Collaborate', 'Build on top', 'Own'] },
  { name: 'Replit', words: ['Sketch it', 'Try every variation', 'Ship it'] },
  { name: 'Google', words: ['Prompt', 'Connect the boxes', 'Run it on the canvas'] },
  { name: 'BlackRock', words: ['Map it out', 'Plan together', 'Own your data'] },
]

/** ?light=left|right|front, or a point of the sweep (-1 left … 1 right); none means it sweeps. */
function readLight(v: string | null): number | null {
  if (v === null) return null
  if (v in SIDE_AT) return SIDE_AT[v as Side]
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : null
}

function readParams() {
  const q = new URLSearchParams(location.search)
  const held = readLight(q.get('light'))
  const words = (q.get('words') ?? WORD_SETS[0].words.join('|')).split('|')
  while (words.length < 3) words.push('')
  return {
    words: words.slice(0, 3),
    material: MATERIALS.includes(q.get('material') as Material) ? (q.get('material') as Material) : 'shiny',
    face: (q.get('face') as Face) ?? 'plex',
    /** Where the light is held (the export and bare frames: the left if none). */
    light: held ?? -1,
    /** No ?light= in the lab: the light sweeps, unless the system asks for less motion. */
    sweep: held === null && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    bare: q.get('bare') === '1',
    /** ?only=id,id: export just these stickers (ids as in stickers.json, e.g. s0-star). */
    only: q.get('only')?.split(',').filter(Boolean),
    /** ?export=k: every sticker as its own PNG, k times larger, as JSON in the page (scripts/export-stickers.py). */
    exportK: Number(q.get('export')) || 0,
  }
}

function ExportDump({ words, look, k, only }: { words: string[]; look: Look; k: number; only?: string[] }) {
  const ready = useReady()
  const json = useMemo(() => (ready ? JSON.stringify(exportSheet(words, look, k, only)) : ''), [ready, words, look, k, only])
  return <pre id="stk-export">{json}</pre>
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

export function StickersPage() {
  const [initial] = useState(readParams)
  if (initial.exportK)
    return <ExportDump words={initial.words} look={{ material: initial.material, face: initial.face, light: initial.light }} k={initial.exportK} only={initial.only} />
  return <StickerLab />
}

function StickerLab() {
  const initial = useMemo(readParams, [])
  const ready = useReady()
  const [words, setWords] = useState<string[]>(initial.words)
  const [material, setMaterial] = useState<Material>(initial.material)
  const [face, setFace] = useState<Face>(initial.face)
  const [editing, setEditing] = useState<{ id: string; word: number } | null>(null)
  const [frameW, setFrameW] = useState(0)
  // The stickers are baked once for the left; the light moves when they're drawn.
  const look: Look = useMemo(() => ({ material, face }), [material, face])
  const [sweep, setSweep] = useState(initial.sweep && !initial.bare)
  /** Where the light is held while it isn't sweeping. */
  const [held, setHeld] = useState(initial.light)
  /** Where the light is right now (moves every frame while it sweeps). */
  const atRef = useRef(initial.light)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLInputElement>(null)
  const redrawRef = useRef<() => void>(() => {})

  const sheet = useMemo(() => (ready ? layoutSheet(words, look) : null), [ready, words, look])

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !sheet) return
    if (c.width !== W || c.height !== sheet.height) [c.width, c.height] = [W, sheet.height]
    const ctx = c.getContext('2d')!
    // Only the stickers in view are lit again each frame; the rest catch up on scroll.
    const view = (): [number, number] | undefined => {
      if (initial.bare) return undefined
      const r = c.getBoundingClientRect()
      const k = r.width / W
      return [Math.max(0, -r.top) / k - 40, (innerHeight - r.top) / k + 40]
    }
    const draw = () => {
      drawSheet(ctx, sheet, (it) => ({ x: it.x, y: it.y, rot: 0, scale: 1, lift: 0, opacity: 1 }), atRef.current, view())
      if (sliderRef.current) sliderRef.current.value = String(atRef.current)
    }
    redrawRef.current = draw
    if (!sweep) {
      draw()
      return
    }
    // Pick the sweep up from where the light is, heading right.
    let phase = Math.acos(-Math.max(-1, Math.min(1, atRef.current))) / TAU
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      phase += (now - last) / SWEEP_MS
      last = now
      atRef.current = -Math.cos(phase * TAU)
      draw()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sheet, sweep, held, initial.bare])

  /** Stop the sweep and hold the light at a point (-1 left … 1 right). */
  const holdAt = (at: number) => {
    atRef.current = at
    setSweep(false)
    setHeld(at)
  }

  useEffect(() => {
    if (initial.bare) return
    const q = new URLSearchParams()
    q.set('words', words.join('|'))
    q.set('material', material)
    q.set('face', face)
    if (!sweep) q.set('light', held === -1 ? 'left' : held === 1 ? 'right' : held === 0 ? 'front' : held.toFixed(2))
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [initial.bare, sweep, held, words, material, face])

  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const toCanvas = (e: React.PointerEvent | React.MouseEvent): [number, number] => {
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height]
  }

  const wordAt = (e: React.PointerEvent | React.MouseEvent): SheetItem | null => {
    if (!sheet) return null
    const hit = hitTest<SheetItem>(sheet.items, ...toCanvas(e))
    return hit && hit.s.word !== undefined ? hit : null
  }

  const editAt = (() => {
    if (!editing || !frameW || !sheet) return null
    const p = sheet.items.find((it) => it.s.id === editing.id)
    if (!p) return null
    const k = frameW / W
    return { left: p.x * k, top: (p.y + p.b.h / 2 - p.b.shadows[0].pad) * k + 12 }
  })()

  /** Dragging across the sheet moves the light: where the pointer is, left to right. */
  const drag = useRef<{ x: number; on: boolean } | null>(null)
  const lightAtPointer = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
  }

  const canvasEl = (
    <canvas
      ref={canvasRef}
      width={W}
      height={1080}
      onPointerDown={(e) => {
        if (e.button === 0 && !initial.bare) drag.current = { x: e.clientX, on: false }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d && (d.on || Math.abs(e.clientX - d.x) > 4)) {
          if (!d.on) e.currentTarget.setPointerCapture(e.pointerId)
          d.on = true
          e.currentTarget.style.cursor = 'grabbing'
          holdAt(Math.round(lightAtPointer(e) * 100) / 100)
          return
        }
        e.currentTarget.style.cursor = wordAt(e) ? 'text' : 'default'
      }}
      onPointerUp={(e) => {
        if (drag.current?.on) e.currentTarget.style.cursor = 'default'
        drag.current = null
      }}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={(e) => {
        const hit = wordAt(e)
        if (hit) setEditing({ id: hit.s.id, word: hit.s.word! })
      }}
      aria-label="Sticker sheet"
    />
  )

  if (initial.bare) return <div className="stk-bare">{canvasEl}</div>

  const setName = WORD_SETS.find((s) => s.words.join('|') === words.join('|'))?.name

  return (
    <div className="stk">
      <aside className="stk-side">
        <div>
          <h1>Stickers</h1>
          <p className="sub">Three words, every sticker, made from tldraw.</p>
        </div>

        <div className="stk-group">
          <span className="stk-label">Words</span>
          {words.map((w, i) => (
            <input
              key={i}
              className="stk-input"
              value={w}
              aria-label={`Word ${i + 1}`}
              onChange={(e) => setWords((ws) => ws.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
          <div className="stk-sets" role="group" aria-label="Word sets">
            {WORD_SETS.map((s) => (
              <button key={s.name} className={`stk-chip ${setName === s.name ? 'on' : ''}`} onClick={() => setWords([...s.words])}>
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="stk-group">
          <span className="stk-label">Material</span>
          <Seg value={material} onChange={setMaterial} options={[['digital', 'Digital'], ['paper', 'Paper'], ['shiny', 'Shiny']]} />
          <div className="stk-sets" role="radiogroup" aria-label="Light-play materials">
            {LIGHT_PLAY.map((m) => (
              <button key={m.id} role="radio" aria-checked={material === m.id} className={`stk-chip ${material === m.id ? 'on' : ''}`} onClick={() => setMaterial(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="stk-group">
          <span className="stk-label">Light</span>
          <div className="stk-row">
            <button className="stk-btn ghost stk-play" aria-pressed={sweep} onClick={() => (sweep ? holdAt(atRef.current) : setSweep(true))}>
              {sweep ? 'Pause' : 'Sweep'}
            </button>
            <div className="stk-light">
              <input
                ref={sliderRef}
                className="stk-range"
                type="range"
                min={-1}
                max={1}
                step={0.01}
                defaultValue={initial.light}
                aria-label="Where the light is, from the left to the right"
                onInput={(e) => holdAt(Number(e.currentTarget.value))}
              />
              <div className="stk-ticks" aria-hidden="true">
                <span>Left</span>
                <span>Front</span>
                <span>Right</span>
              </div>
            </div>
          </div>
        </div>
        <div className="stk-group">
          <span className="stk-label">Type</span>
          <Seg value={face} onChange={setFace} options={[['plex', 'IBM Plex Sans'], ['shantell', 'Shantell Sans']]} />
        </div>

        <p className="stk-hint">Double-click a sticker to change its words. Drag across the sheet to move the light.</p>
      </aside>

      <main className="stk-stage" onScroll={() => !sweep && redrawRef.current()}>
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
