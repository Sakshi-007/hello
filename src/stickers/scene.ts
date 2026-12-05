/**
 * The two views of the sticker lab.
 *
 *   canvas  Sakshi's screenshot: tldraw's canvas, their logo selected on a hatched
 *           frame, three collaborators, the toolbar. The stickers pop up around it.
 *   sheet   every design for each of the three words, laid out like a sticker sheet,
 *           to compare kinds and pick one per word.
 */
import { cursor, madeWith, pageMenu, rng, selection, toolbar, type Box, type Ctx } from '../lab/kit'
import type { PreparedLogo } from '../lib/logo'
import { bake, drawSticker, hits, type Baked, type Light, type Pose } from './bake'
import { colours, design, DESIGNS, icon, ICONS, typeOf, type DesignId, type IconId, type Look } from './designs'

export const W = 1920
export const H = 1080

export interface Sticker {
  /** w0–w2 for the words, i0… for the extra stickers. */
  id: string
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
  order: number
}

/* ---------------------------------------------------------------- baking, cached */

const baked = new Map<string, Baked>()

export function bakeFor(s: Sticker, text: string, look: Look, k: number, rot = s.rot): Baked {
  const key = [s.design, text, look.palette, look.face, look.material, k.toFixed(3), rot.toFixed(3), s.seed].join('|')
  let b = baked.get(key)
  if (b) {
    baked.delete(key)
    baked.set(key, b)
    return b
  }
  const c = colours(look)
  const t = typeOf(look.face)
  const art = s.word === undefined ? icon(s.design as IconId, c) : design(s.design as DesignId, text, t, c)
  b = bake(art, { k, material: look.material, colours: c, rot, seed: s.seed })
  baked.set(key, b)
  if (baked.size > 160) baked.delete(baked.keys().next().value!)
  return b
}

/** Forget every baked sticker (after the fonts arrive, say). */
export function clearBakes() {
  baked.clear()
}

/* ---------------------------------------------------------------- the mix */

export interface Mix {
  designs: [DesignId, DesignId, DesignId]
  icons: IconId[]
  seed: number
}

/** A fresh mix from a seed: three different designs for the words, and the extras. */
export function generate(seed: number): Mix {
  const r = rng(seed * 7919 + 13)
  const pool = DESIGNS.map((d) => d.id)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const icons = ICONS.map((d) => d.id).filter((d) => d !== 'mark')
  for (let i = icons.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[icons[i], icons[j]] = [icons[j], icons[i]]
  }
  return { designs: [pool[0], pool[1], pool[2]], icons: ['mark', ...icons], seed }
}

export function stickersOf(mix: Mix, extra: number): Sticker[] {
  const r = rng(mix.seed * 31 + 5)
  const tilt = () => (r() < 0.5 ? -1 : 1) * (0.05 + r() * 0.17)
  const words: Sticker[] = mix.designs.map((d, i) => ({ id: `w${i}`, word: i, design: d, rot: tilt(), seed: mix.seed * 10 + i }))
  const extras: Sticker[] = mix.icons.slice(0, extra).map((d, i) => ({ id: `i${i}`, design: d, rot: tilt(), seed: mix.seed * 10 + 5 + i }))
  return [...words, ...extras]
}

/* ---------------------------------------------------------------- the canvas view */

const U = 1.37 // tldraw's interface at the screenshot's size
const FRAME: Box = { x: 451, y: 213, w: 1064, h: 637 } // the hatched image, from the screenshot
const PEOPLE = [
  { name: 'Noor', color: '#BD54C6', x: 1141, y: 384 },
  { name: 'Kofi', color: '#7B66DC', x: 760, y: 677 },
  { name: 'Mei', color: '#FF802B', x: 1236, y: 861 },
]
/** Pixels per sticker unit on the canvas. */
export const K_WORD = 1.18
export const K_ICON = 1.12

export function logoBox(logo: PreparedLogo | null): Box {
  const aspect = logo ? logo.width / logo.height : 3.5
  let w = FRAME.w * 0.6
  let h = w / aspect
  if (h > FRAME.h * 0.4) {
    h = FRAME.h * 0.4
    w = h * aspect
  }
  return { x: FRAME.x + (FRAME.w - w) / 2, y: FRAME.y + (FRAME.h - h) / 2, w, h }
}

/** Places to keep clear: tldraw's interface and the logo itself. */
function keepClear(logo: Box): Box[] {
  const m = 26
  return [
    { x: logo.x - m, y: logo.y - m, w: logo.w + m * 2, h: logo.h + m * 2 },
    { x: 0, y: 0, w: 250, h: 100 }, // page menu
    { x: W / 2 - 350, y: H - 170, w: 700, h: 170 }, // toolbar and its tray
    { x: W - 190, y: H - 70, w: 190, h: 70 }, // made with tldraw
  ]
}

/** The cut's extent in the sticker's own pixels, about its centre. */
function halfSize(b: Baked): [number, number] {
  return [b.w / 2 - b.shadows[0].pad, b.h / 2 - b.shadows[0].pad]
}

function aabb(b: Baked, x: number, y: number, rot: number, scale: number): Box {
  const [hw0, hh0] = halfSize(b)
  const c = Math.abs(Math.cos(rot))
  const s = Math.abs(Math.sin(rot))
  const hw = (hw0 * c + hh0 * s) * scale
  const hh = (hw0 * s + hh0 * c) * scale
  return { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 }
}

function overlap(a: Box, b: Box): number {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return x > 0 && y > 0 ? x * y : 0
}

function gapBetween(a: Box, b: Box): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w))
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h))
  return Math.hypot(dx, dy) - (dx === 0 && dy === 0 ? overlap(a, b) / 400 : 0)
}

/**
 * Scatter the stickers around the image: each one somewhere along the frame's edge,
 * half on and half off, clear of the logo, the interface and each other.
 */
export function placeOnCanvas(list: { s: Sticker; b: Baked }[], logo: PreparedLogo | null, seed: number, moved: Record<string, [number, number]>): Placed[] {
  const r = rng(seed * 104729 + 3)
  const clear = keepClear(logoBox(logo))
  const done: { box: Box }[] = []
  const out: Placed[] = []
  // Biggest first, so they get the roomiest spots.
  const byArea = [...list].sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h)
  const per = 2 * (FRAME.w + FRAME.h)
  for (const item of byArea) {
    let best: { x: number; y: number; score: number } | null = null
    for (let tries = 0; tries < 500; tries++) {
      let d = r() * per
      let px: number, py: number, nx: number, ny: number
      if (d < FRAME.w) [px, py, nx, ny] = [FRAME.x + d, FRAME.y, 0, -1]
      else if ((d -= FRAME.w) < FRAME.h) [px, py, nx, ny] = [FRAME.x + FRAME.w, FRAME.y + d, 1, 0]
      else if ((d -= FRAME.h) < FRAME.w) [px, py, nx, ny] = [FRAME.x + FRAME.w - d, FRAME.y + FRAME.h, 0, 1]
      else [px, py, nx, ny] = [FRAME.x, FRAME.y + FRAME.h - (d - FRAME.w), -1, 0]
      const [hw, hh] = halfSize(item.b)
      const reach = Math.abs(nx) * hw + Math.abs(ny) * hh
      const off = (-0.35 + r() * 1.05) * reach
      const x = px + nx * off
      const y = py + ny * off
      const box = aabb(item.b, x, y, item.s.rot, 1)
      if (box.x < 24 || box.y < 24 || box.x + box.w > W - 24 || box.y + box.h > H - 24) continue
      if (clear.some((c) => overlap(c, box) > 0)) continue
      const near = done.length ? Math.min(...done.map((o) => gapBetween(o.box, box))) : 400
      if (near < 6) continue
      // Room around it matters most; a little preference for sitting across the edge.
      const score = Math.min(near, 260) - Math.abs(off / reach - 0.2) * 40
      if (!best || score > best.score) best = { x, y, score }
    }
    if (!best) {
      // Nowhere good: tuck it in the corner of the canvas rather than drop it.
      best = { x: 160 + out.length * 40, y: 200 + out.length * 40, score: 0 }
    }
    done.push({ box: aabb(item.b, best.x, best.y, item.s.rot, 1) })
    out.push({ s: item.s, b: item.b, x: best.x, y: best.y, scale: 1, order: 0 })
  }
  // They pop up in turn, clockwise from the top left.
  const cx = FRAME.x + FRAME.w / 2
  const cy = FRAME.y + FRAME.h / 2
  const angle = (p: Placed) => (Math.atan2(p.y - cy, p.x - cx) + Math.PI * 2.75) % (Math.PI * 2)
  ;[...out].sort((a, b) => angle(a) - angle(b)).forEach((p, i) => (p.order = i))
  for (const p of out) {
    const m = moved[p.s.id]
    if (m) [p.x, p.y] = m
  }
  return out
}

/** tldraw's pattern fill, as in the screenshot: pale paper, fine light-red hatching. */
function hatch(ctx: Ctx, b: Box) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
  ctx.fillStyle = '#fcf7f6'
  ctx.fillRect(b.x, b.y, b.w, b.h)
  ctx.strokeStyle = 'rgba(232, 128, 128, 0.42)'
  ctx.lineWidth = 2
  const step = 9.5
  for (let d = -b.h; d < b.w; d += step) {
    ctx.beginPath()
    ctx.moveTo(b.x + d, b.y)
    ctx.lineTo(b.x + d + b.h, b.y + b.h)
    ctx.stroke()
  }
  ctx.restore()
}

export const CANVAS_LIGHT: Light = { band: 0.6 * 700 + 0.8 * 360, dir: [0.6, 0.8] }

export interface PoseOf {
  (p: Placed): Pose
}

export function drawCanvas(ctx: Ctx, logo: PreparedLogo | null, placed: Placed[], poseOf: PoseOf, z: string[]) {
  ctx.fillStyle = '#f9fafa'
  ctx.fillRect(0, 0, W, H)
  hatch(ctx, FRAME)
  if (logo) {
    const lb = logoBox(logo)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(logo.image, lb.x, lb.y, lb.w, lb.h)
  }
  const order = [...placed].sort((a, b) => z.indexOf(a.s.id) - z.indexOf(b.s.id))
  for (const p of order) drawSticker(ctx, p.b, poseOf(p), CANVAS_LIGHT, 1)
  // tldraw draws its selection above every shape, so it crosses the stickers.
  selection(ctx, FRAME, 4.2)
  for (const c of PEOPLE) cursor(ctx, c.x, c.y, 1.5, c.color, c.name)
  pageMenu(ctx, 15 * U, 12 * U, U)
  toolbar(ctx, W / 2, H - 15, U, 0, 1, false, { actions: true })
  madeWith(ctx, W, H, U)
}

/* ---------------------------------------------------------------- the sheet view */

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
}

/** Every design for every word, then the extras, in rows like a printed sheet. */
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
    for (const s of g.stickers) {
      const text = s.word === undefined ? '' : words[s.word]
      const b = bakeFor(s, text, look, K_SHEET, 0)
      const [hw, hh] = halfSize(b)
      if (x + hw * 2 > W - SHEET_M && x > SHEET_M) {
        x = SHEET_M
        y += rowH + SHEET_GAP
        rowH = 0
      }
      items.push({ s, b, x: x + hw, y: y + hh, scale: 1, order: 0, group: gi })
      x += hw * 2 + SHEET_GAP
      rowH = Math.max(rowH, hh * 2)
    }
    y += rowH + SHEET_GAP + 30
  })
  return { items, labels, height: Math.ceil(y + SHEET_M - 30) }
}

export function sheetLight(height: number): Light {
  return { band: 0.6 * 760 + 0.8 * height * 0.33, dir: [0.6, 0.8] }
}

export function drawSheet(ctx: Ctx, sheet: Sheet, chosen: (it: SheetItem) => boolean, poseOf: (it: SheetItem) => Pose) {
  ctx.fillStyle = '#c8c8c8' // the reference board's grey
  ctx.fillRect(0, 0, W, sheet.height)
  ctx.font = `500 22px Inter, sans-serif`
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.textBaseline = 'top'
  for (const l of sheet.labels) ctx.fillText(l.text, l.x, l.y)
  const light = sheetLight(sheet.height)
  for (const it of sheet.items) drawSticker(ctx, it.b, poseOf(it), light, 1)
  for (const it of sheet.items) {
    if (!chosen(it)) continue
    const [hw, hh] = halfSize(it.b)
    selection(ctx, { x: it.x - hw - 6, y: it.y - hh - 6, w: hw * 2 + 12, h: hh * 2 + 12 }, 1.6)
  }
}

/* ---------------------------------------------------------------- hit tests */

export function hitTest<T extends Placed>(items: T[], x: number, y: number, z?: string[]): T | null {
  const order = z ? [...items].sort((a, b) => z.indexOf(b.s.id) - z.indexOf(a.s.id)) : [...items].reverse()
  for (const p of order) {
    const dx = x - p.x
    const dy = y - p.y
    const c = Math.cos(-p.s.rot)
    const s = Math.sin(-p.s.rot)
    if (hits(p.b, (dx * c - dy * s) / p.scale, (dx * s + dy * c) / p.scale)) return p
  }
  return null
}
