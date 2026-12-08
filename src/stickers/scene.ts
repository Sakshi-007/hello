/**
 * The sticker sheet: every design for each of the three words, then the extras,
 * laid out like a printed sheet, to judge the stickers one by one.
 *
 * Round 2: the sheet is the only view. The canvas view (her Replit screenshot with
 * the stickers popping up around the logo) is gone for now, since composition isn't
 * what this round is about. It lives in commit 79d8cf7 if it's wanted again.
 */
import { bake, bakeSteps, drawSticker, hits, type Baked, type Light, type Pose } from './bake'
import { colours, design, DESIGNS, icon, ICONS, typeOf, type DesignId, type IconId, type Look } from './designs'
import { atOf, type Side } from './materials'

export const W = 1920

export interface Sticker {
  id: string
  /** Which of the three words it carries; none for an extra. */
  word?: number
  design: DesignId | IconId
  rot: number
  seed: number
}

export interface Placed {
  s: Sticker
  b: Baked
  x: number
  y: number
  scale: number
}

/* ---------------------------------------------------------------- baking, cached */

const baked = new Map<string, Baked>()

/** Which sticker it is, in which look, at which turn: everything in a bake's key but its size. */
const whoOf = (s: Sticker, text: string, look: Look, rot: number) =>
  [s.design, text, look.face, look.material, look.light ?? 'left', rot.toFixed(3), s.seed].join('|')

function keep(key: string, b: Baked) {
  baked.set(key, b)
  if (baked.size > 200) baked.delete(baked.keys().next().value!)
}

function bakeArgs(s: Sticker, text: string, look: Look, k: number, rot: number) {
  const c = colours(look)
  const t = typeOf(look.face)
  const art = s.word === undefined ? icon(s.design as IconId, c) : design(s.design as DesignId, text, t, c)
  return [art, { k, material: look.material, colours: c, rot, seed: s.seed, at: atOf(look.light) }] as const
}

const bakeNow = (s: Sticker, text: string, look: Look, k: number, rot: number) => bake(...bakeArgs(s, text, look, k, rot))

export function bakeFor(s: Sticker, text: string, look: Look, k: number, rot = s.rot): Baked {
  const who = whoOf(s, text, look, rot)
  const key = `${who}|${k.toFixed(3)}`
  let b = baked.get(key)
  if (b) {
    baked.delete(key)
    baked.set(key, b)
    return b
  }
  // Baked in the background already, waiting for the rest: wanted now, it's kept now.
  b = held.get(key)
  if (b) held.delete(key)
  else {
    if (waiting.get(who)?.key === key) waiting.delete(who)
    b = bakeNow(s, text, look, k, rot)
  }
  keep(key, b)
  return b
}

/* ---------------------------------------------------------------- baking in the background (C3 finding 4) */

/*
 * A sticker baked at a new size takes longer than a frame (its die-cut reads the canvas back, 10–30 ms each, more
 * zoomed in), so a size switch landing baked them all in its first still frame: one frame of 67–100 ms, a catch just
 * after the glide lands. The stage asks for them here instead (her call, 8 Dec): it draws each from the nearest bake
 * it has, these bake one step a frame (bake.ts bakeSteps: a whole sticker, 24 ms, was still too long), after the
 * frame, and only when all are made are they shown, all at once, so the stickers sharpen together, not one by one.
 */

/** Waiting to bake, one per sticker (a newer size wanted replaces an older one still waiting): who → the job. */
const waiting = new Map<string, { key: string; steps: () => Generator<void, Baked> }>()
/** Baked, held back till the rest are. */
const held = new Map<string, Baked>()
const readyListeners = new Set<() => void>()
let turn = 0
/** The bake under way: the first sticker waiting's, if it's still the size wanted. */
let running: { key: string; steps: Generator<void, Baked> } | null = null

function nextTurn() {
  if (turn) return
  // After the next frame's drawn: one bake between two frames, never inside one.
  turn = requestAnimationFrame(() => {
    setTimeout(() => {
      turn = 0
      const [who, job] = waiting.entries().next().value ?? []
      if (!who || !job) return
      // One step of the first sticker waiting; it's begun on its first turn (again, if a new size replaced it).
      if (running?.key !== job.key) running = { key: job.key, steps: job.steps() }
      const r = running.steps.next()
      if (!r.done) return nextTurn()
      waiting.delete(who)
      held.set(job.key, r.value)
      running = null
      if (waiting.size) return nextTurn()
      for (const [key, b] of held) keep(key, b)
      held.clear()
      for (const f of readyListeners) f()
    }, 0)
  })
}

/**
 * The sticker at `k` pixels a unit if it's been baked and shown, else null, and it's baked in the background (one a
 * frame). When every bake asked for is made, they're all kept at once and `onBakesReady`'s listeners are told, to
 * draw again.
 */
export function bakeLater(s: Sticker, text: string, look: Look, k: number, rot = s.rot): Baked | null {
  const who = whoOf(s, text, look, rot)
  const key = `${who}|${k.toFixed(3)}`
  const b = baked.get(key)
  if (b) {
    baked.delete(key)
    baked.set(key, b)
    return b
  }
  if (!held.has(key) && waiting.get(who)?.key !== key) {
    waiting.set(who, { key, steps: () => bakeSteps(...bakeArgs(s, text, look, k, rot)) })
    nextTurn()
  }
  return null
}

/** Called when the bakes asked of `bakeLater` are all made and kept. Returns the unsubscribe. */
export function onBakesReady(f: () => void): () => void {
  readyListeners.add(f)
  return () => readyListeners.delete(f)
}

/** The cut's extent in the sticker's own pixels, about its centre. */
function halfSize(b: Baked): [number, number] {
  return [b.w / 2 - b.shadows[0].pad, b.h / 2 - b.shadows[0].pad]
}

/* ---------------------------------------------------------------- the sheet */

export const K_SHEET = 1.0
const SHEET_M = 70
const SHEET_GAP = 46

export interface SheetItem extends Placed {
  /** Which group (word 0–2, or 3 for the extras). */
  group: number
}

export interface Sheet {
  items: SheetItem[]
  labels: { text: string; x: number; y: number }[]
  height: number
  side: Side | number
}

/** Every design for every word, then the extras (tldraw's mark first), in rows. */
export function layoutSheet(words: string[], look: Look): Sheet {
  const items: SheetItem[] = []
  const labels: Sheet['labels'] = []
  let y = SHEET_M
  const groups: { title: string; stickers: Sticker[] }[] = [
    ...words.map((w, i) => ({
      title: w || ' ',
      stickers: DESIGNS.map((d, j) => ({ id: `s${i}-${d.id}`, word: i, design: d.id, rot: 0, seed: 100 + i * 10 + j })),
    })),
    { title: 'Extras', stickers: ICONS.map((d, j) => ({ id: `s3-${d.id}`, design: d.id, rot: 0, seed: 200 + j })) },
  ]
  groups.forEach((g, gi) => {
    labels.push({ text: `${String(gi + 1).padStart(3, '0')}  ${g.title}`, x: SHEET_M, y })
    y += 44
    let x = SHEET_M
    let rowH = 0
    // Each row is laid out first, then its stickers are centred on the row's middle line.
    let row: { s: Sticker; b: Baked; x: number; hh: number }[] = []
    const flush = () => {
      for (const it of row) items.push({ s: it.s, b: it.b, x: it.x, y: y + rowH / 2, scale: 1, group: gi })
      row = []
    }
    for (const s of g.stickers) {
      const text = s.word === undefined ? '' : words[s.word]
      const b = bakeFor(s, text, look, K_SHEET, 0)
      const [hw, hh] = halfSize(b)
      if (x + hw * 2 > W - SHEET_M && x > SHEET_M) {
        flush()
        x = SHEET_M
        y += rowH + SHEET_GAP
        rowH = 0
      }
      row.push({ s, b, x: x + hw, hh })
      x += hw * 2 + SHEET_GAP
      rowH = Math.max(rowH, hh * 2)
    }
    flush()
    y += rowH + SHEET_GAP + 30
  })
  return { items, labels, height: Math.ceil(y + SHEET_M - 30), side: look.light ?? 'left' }
}

/**
 * The light over the sheet, at a point of its sweep (-1 left … 1 right): where the
 * shadows fall, and the shiny stickers' glossy streak, which travels across the
 * sheet as the light swings round. At the left it is where it always was.
 */
export function sheetLight(height: number, at: number | Side = 'left'): Light {
  const t = atOf(at)
  return { band: 0.6 * 760 + 0.8 * height * 0.33 + (t + 1) * SWEEP_BAND, dir: [0.6, 0.8], at: t }
}

/** How far the glossy streak travels over the whole sweep, in sheet pixels. */
const SWEEP_BAND = 520

/**
 * tldraw's canvas (its light theme's background, #f9fafb), so each sticker is seen
 * as it would sit on the canvas. Round 3, her call: the grey didn't work.
 */
const SHEET_BG = '#f9fafb'
/** tldraw's quiet UI text (--tl-color-text-3), for the sheet's own labels. */
const LABEL = 'hsl(204, 4%, 45%)'

/**
 * Draw the sheet with the light at `at` (its own still if left out). Only the
 * stickers between `view`'s two heights are lit again; the rest wait until they
 * come into view.
 */
export function drawSheet(ctx: CanvasRenderingContext2D, sheet: Sheet, poseOf: (it: SheetItem) => Pose, at?: number, view?: [number, number]) {
  ctx.fillStyle = SHEET_BG
  ctx.fillRect(0, 0, W, sheet.height)
  ctx.font = `500 22px Inter, sans-serif`
  ctx.letterSpacing = '0px'
  ctx.fillStyle = LABEL
  ctx.textBaseline = 'top'
  for (const l of sheet.labels) ctx.fillText(l.text, l.x, l.y)
  const light = sheetLight(sheet.height, at ?? sheet.side)
  for (const it of sheet.items) {
    const hh = it.b.h / 2
    const inView = !view || (it.y + hh > view[0] && it.y - hh < view[1])
    drawSticker(ctx, it.b, poseOf(it), light, 1, inView)
  }
}

/* ---------------------------------------------------------------- export */

export interface Exported {
  id: string
  /** Word 0–2, or 3 for the extras. */
  group: number
  label: string
  /** The cut's centre on the 1x sheet. */
  x: number
  y: number
  /** The PNG's own pixels are k times the sheet's. */
  k: number
  png: string
}

/**
 * Every sticker on the sheet, each alone on a transparent canvas with its shadow,
 * drawn k times larger, with where it sits on the 1x sheet. For placing the stickers
 * one by one somewhere else, such as Figma (6 Dec 2026).
 */
export function exportSheet(words: string[], look: Look, k: number, only?: string[]) {
  const sheet = layoutSheet(words, look)
  const label = new Map<string, string>([...DESIGNS, ...ICONS].map((d) => [d.id, d.label]))
  const light = sheetLight(sheet.height, sheet.side)
  const items = only?.length ? sheet.items.filter((it) => only.includes(it.s.id)) : sheet.items
  const stickers: Exported[] = items.map((it) => {
    const text = it.s.word === undefined ? '' : words[it.s.word]
    const b = bakeFor(it.s, text, look, k, 0)
    // Room for the widest shadow and how far it falls from the light.
    const m = b.shadows[2].pad + Math.ceil(8 * k)
    const c = document.createElement('canvas')
    c.width = b.w + m * 2
    c.height = b.h + m * 2
    drawSticker(c.getContext('2d')!, b, { x: c.width / 2, y: c.height / 2, rot: 0, scale: 1, lift: 0, opacity: 1 }, light, k)
    return { id: it.s.id, group: it.group, label: label.get(it.s.design) ?? it.s.design, x: it.x, y: it.y, k, png: c.toDataURL('image/png') }
  })
  return { width: W, height: sheet.height, labels: sheet.labels, stickers }
}

/* ---------------------------------------------------------------- hit tests */

export function hitTest<T extends Placed>(items: T[], x: number, y: number): T | null {
  for (const p of [...items].reverse()) {
    const dx = x - p.x
    const dy = y - p.y
    const c = Math.cos(-p.s.rot)
    const s = Math.sin(-p.s.rot)
    if (hits(p.b, (dx * c - dy * s) / p.scale, (dx * s + dy * c) / p.scale)) return p
  }
  return null
}
