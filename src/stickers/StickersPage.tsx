import { useEffect, useMemo, useRef, useState } from 'react'
import { loadTextures } from './bake'
import { type Face, type Look, type Material } from './designs'
import { LIGHT_PLAY, type Side } from './materials'
import { drawSheet, exportSheet, hitTest, layoutSheet, W, type SheetItem } from './scene'
import './stickers.css'

/**
 * The sticker lab, round 3: one sheet of stickers made from tldraw itself, for three
 * words. Change the words, the material and the type; double-click a sticker to
 * change its words in place.
 */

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

function readParams() {
  const q = new URLSearchParams(location.search)
  const words = (q.get('words') ?? WORD_SETS[0].words.join('|')).split('|')
  while (words.length < 3) words.push('')
  return {
    words: words.slice(0, 3),
    material: (q.get('material') as Material) ?? 'shiny',
    face: (q.get('face') as Face) ?? 'plex',
    /** ?light=left|right|front: where the light comes from (the light-play materials answer it). */
    light: (q.get('light') as Side) ?? 'left',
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
  const look: Look = useMemo(() => ({ material, face, light: initial.light }), [material, face, initial.light])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)

  const sheet = useMemo(() => (ready ? layoutSheet(words, look) : null), [ready, words, look])

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !sheet) return
    if (c.width !== W || c.height !== sheet.height) [c.width, c.height] = [W, sheet.height]
    drawSheet(c.getContext('2d')!, sheet, (it) => ({ x: it.x, y: it.y, rot: 0, scale: 1, lift: 0, opacity: 1 }))
  }, [sheet])

  useEffect(() => {
    if (initial.bare) return
    const q = new URLSearchParams()
    q.set('words', words.join('|'))
    q.set('material', material)
    q.set('face', face)
    if (initial.light !== 'left') q.set('light', initial.light)
    history.replaceState(null, '', `${location.pathname}?${q}`)
  }, [initial.bare, initial.light, words, material, face])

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

  const canvasEl = (
    <canvas
      ref={canvasRef}
      width={W}
      height={1080}
      onPointerMove={(e) => (e.currentTarget.style.cursor = wordAt(e) ? 'text' : 'default')}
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
          <span className="stk-label">Type</span>
          <Seg value={face} onChange={setFace} options={[['plex', 'IBM Plex Sans'], ['shantell', 'Shantell Sans']]} />
        </div>

        <p className="stk-hint">Double-click a sticker to change its words.</p>
      </aside>

      <main className="stk-stage">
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
