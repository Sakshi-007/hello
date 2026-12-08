/*
 * Frozen copy (Videos page, Behind the scenes): src/stickers/bake.ts as it was in 5c7873b (6 Dec 2026), before her
 * pick took these materials out of the sticker lab (f6751e9). Only the imports changed, and the two types the lab's
 * designs.ts held then are written out here. It bakes the materials she tried and didn't choose, so the page can show
 * them lit live; it isn't kept up to date. The sticker code in use is src/stickers/.
 */
/**
 * Turning artwork into a sticker: the die-cut, the material, the shadow, the shine.
 *
 * Everything that doesn't change while a sticker moves (its cut, its printed face,
 * its blurred shadows) is baked once into canvases. What does change with where it
 * sits (the light's reflection on a shiny one, how far it is lifted) is applied as
 * it is drawn, in world space, so a glossy sticker catches the light differently
 * in each place, as a real one would.
 */
import { type Art as DesignArt, type Colours } from '../../stickers/designs'
import { type Ctx } from '../../lab/kit'
import { hash2, isLightPlay, lightFrom, lightPlay, vnoise, type LightPlay, type Relight } from './materials'
import paperUrl from '../../stickers/textures/paper-001.jpg'
import smudgesUrl from '../../stickers/textures/smudges-003.jpg'

/** designs.ts's Material, as it was in 5c7873b. */
export type Material = 'digital' | 'paper' | 'shiny' | LightPlay
/** designs.ts's Art, as it was in 5c7873b: a second picture, for a lenticular sticker to change to when tilted. */
export type Art = DesignArt & { drawB?(ctx: Ctx): void }

const TAU = Math.PI * 2

/**
 * Light comes from the top left, a little in front: shadows fall down and to the right.
 * It can also be anywhere along a sweep from there, past the front, to the right
 * (materials.ts): -1 is the top left, 0 the front, 1 the right.
 */

export interface Baked {
  /** Canvas size in pixels; the sticker is drawn centred. */
  w: number
  h: number
  /** Printed face on its stock, finished in its material. */
  body: HTMLCanvasElement
  /** Solid cut shape. */
  cut: HTMLCanvasElement
  /** Cut alpha, for hit tests. */
  alpha: Uint8ClampedArray
  /** Blurred copies of the cut: contact, key, ambient. */
  shadows: { c: HTMLCanvasElement; pad: number }[]
  material: Material
  seed: number
  /** Where the light was when it was baked (-1 left … 1 right). */
  at: number
  /** Light-play stickers: light the body again for another point of the sweep. */
  relight?: Relight
  /** Where the light is in the body as it stands. */
  lit: number
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return [c, c.getContext('2d', { willReadFrequently: true })!]
}

/* ---------------------------------------------------------------- scanned textures */

/**
 * Two CC0 scans from ambientCG (see textures/README.md), in grey: white paper's tooth
 * (Paper001) and the smudges a hand leaves on a glossy surface (SurfaceImperfections003).
 * They tile, so a sticker reads them from its own spot, wrapping round.
 */
interface Tex {
  w: number
  h: number
  /** Grey levels, 0–255. */
  v: Uint8ClampedArray
  mean: number
}

let paperTex: Tex | null = null
let smudgeTex: Tex | null = null

async function loadTex(url: string): Promise<Tex> {
  const img = new Image()
  img.src = url
  await img.decode()
  const [, g] = canvas(img.naturalWidth, img.naturalHeight)
  g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, img.naturalWidth, img.naturalHeight).data
  const v = new Uint8ClampedArray(d.length / 4)
  let sum = 0
  for (let i = 0; i < v.length; i++) sum += v[i] = d[i * 4]
  return { w: img.naturalWidth, h: img.naturalHeight, v, mean: sum / v.length }
}

let loading: Promise<void> | null = null

/** Load the scans once; stickers baked before they arrive fall back to drawn noise. */
export function loadTextures(): Promise<void> {
  loading ??= Promise.all([loadTex(paperUrl), loadTex(smudgesUrl)])
    .then(([p, s]) => {
      paperTex = p
      smudgeTex = s
    })
    .catch(() => {})
  return loading
}

const texAt = (t: Tex, x: number, y: number) => t.v[(((y % t.h) + t.h) % t.h) * t.w + (((x % t.w) + t.w) % t.w)]

/* ---------------------------------------------------------------- the die-cut */

/**
 * The cut: the ink grown by `r` pixels in every direction, its holes filled, its
 * corners rounded the way a plotter's blade rounds them.
 */
function dieCut(art: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const w = art.width
  const h = art.height
  const [, g] = canvas(w, h)
  for (const f of [1, 0.72, 0.45, 0.2]) {
    const n = Math.max(12, Math.round(32 * f))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU
      g.drawImage(art, Math.cos(a) * r * f, Math.sin(a) * r * f)
    }
  }
  g.drawImage(art, 0, 0)

  // Solid where there is ink (or grown ink), then flood the outside from the border:
  // whatever the flood can't reach is a hole, and gets filled.
  const src = g.getImageData(0, 0, w, h).data
  const solid = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) solid[i] = src[i * 4 + 3] > 90 ? 1 : 0
  const outside = new Uint8Array(w * h)
  const stack: number[] = []
  const push = (i: number) => {
    if (!solid[i] && !outside[i]) {
      outside[i] = 1
      stack.push(i)
    }
  }
  for (let x = 0; x < w; x++) {
    push(x)
    push((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    push(y * w)
    push(y * w + w - 1)
  }
  while (stack.length) {
    const i = stack.pop()!
    const x = i % w
    if (x > 0) push(i - 1)
    if (x < w - 1) push(i + 1)
    if (i >= w) push(i - w)
    if (i < w * (h - 1)) push(i + w)
  }
  const [filled, f] = canvas(w, h)
  const fd = f.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    fd.data[i * 4] = fd.data[i * 4 + 1] = fd.data[i * 4 + 2] = 255
    fd.data[i * 4 + 3] = outside[i] ? 0 : 255
  }
  f.putImageData(fd, 0, 0)

  // Round every corner: blur, then cut back at the half-way line with a soft edge.
  const [cut, k] = canvas(w, h)
  k.filter = `blur(${Math.max(1, r * 0.38)}px)`
  k.drawImage(filled, 0, 0)
  k.filter = 'none'
  const cd = k.getImageData(0, 0, w, h)
  for (let i = 0; i < w * h; i++) {
    const a = cd.data[i * 4 + 3] / 255
    const e = Math.min(1, Math.max(0, (a - 0.44) / 0.12))
    cd.data[i * 4] = cd.data[i * 4 + 1] = cd.data[i * 4 + 2] = 255
    cd.data[i * 4 + 3] = Math.round(e * e * (3 - 2 * e) * 255)
  }
  k.putImageData(cd, 0, 0)
  return cut
}

/** A rounded card round everything drawn, `r` clear of it. */
function cardCut(art: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const w = art.width
  const h = art.height
  const d = art.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  let x0 = w
  let y0 = h
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 90) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  const [cut, g] = canvas(w, h)
  g.fillStyle = '#fff'
  g.beginPath()
  g.roundRect(x0 - r, y0 - r, x1 - x0 + r * 2, y1 - y0 + r * 2, r * 1.6)
  g.fill()
  return cut
}

/* ---------------------------------------------------------------- materials */

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * Paper: uncoated stock with a tooth and a soft mottle; the ink sits in it, a little
 * flat and broken where the paper's grain didn't take it.
 */
function paperFinish(body: Ctx, art: Ctx, w: number, h: number, k: number, seed: number, stock: string) {
  const bd = body.getImageData(0, 0, w, h)
  const ad = art.getImageData(0, 0, w, h).data
  const [sr, sg, sb] = hexRgb(stock)
  const fine = 1 / Math.max(0.8, k * 0.9)
  // Where on the scan this sticker was cut from.
  const ox = Math.floor(hash2(seed, 1, 9) * 4096)
  const oy = Math.floor(hash2(seed, 2, 9) * 4096)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (bd.data[i + 3] === 0) continue
      const ink = ad[i + 3] / 255
      // Tooth: the scanned paper where it has loaded (its own grain and fibre, made a
      // little stronger, as a raking light would show it), else drawn grain and fibre.
      // A broad mottle on top either way.
      const grain = paperTex ? (texAt(paperTex, x + ox, y + oy) - paperTex.mean) * 1.9 + (hash2(x, y, seed) - 0.5) * 3 : (hash2(x, y, seed) - 0.5) * 10
      const fibre = paperTex ? 0 : (vnoise(x * fine * 0.5, y * fine * 2.2, seed + 7) - 0.5) * 7
      const mottle = (vnoise(x / (26 * k), y / (26 * k), seed + 3) - 0.5) * 8
      let r = bd.data[i]
      let g = bd.data[i + 1]
      let b = bd.data[i + 2]
      if (ink > 0) {
        // Ink on uncoated paper: a touch lighter and uneven, broken here and there
        // where the paper's tooth didn't take it.
        const cover = vnoise(x / (9 * k), y / (9 * k), seed + 5)
        const speck = vnoise(x * fine * 0.45, y * fine * 0.45, seed + 11)
        const gap = Math.max(0, (speck - 0.84) / 0.16) * 0.3 + 0.05 + cover * 0.05
        const t = Math.min(1, gap) * ink
        r += (sr - r) * t
        g += (sg - g) * t
        b += (sb - b) * t
      }
      const n = (grain + fibre) * (1 - ink * 0.5) + mottle
      bd.data[i] = r + n
      bd.data[i + 1] = g + n
      bd.data[i + 2] = b + n * 0.92
    }
  }
  body.putImageData(bd, 0, 0)
}

/**
 * A sticker's thickness: a faint dark lip along the edge facing away from the light.
 * `rot` turns the world's light into the sticker's own frame. Paper and shiny bake
 * it once, for the light at the left (a pixel wide, it doesn't show moving); the
 * light-play stickers draw their own as the light moves (materials.ts).
 */
function edgeShade(body: Ctx, cut: HTMLCanvasElement, rot: number, px: number, alpha: number) {
  const cos = Math.cos(-rot)
  const sin = Math.sin(-rot)
  const { x: Lx, y: Ly } = lightFrom(-1)
  const lx = Lx * cos - Ly * sin
  const ly = Lx * sin + Ly * cos
  const [rim, r] = canvas(cut.width, cut.height)
  r.drawImage(cut, 0, 0)
  r.globalCompositeOperation = 'destination-out'
  r.drawImage(cut, lx * px, ly * px)
  r.globalCompositeOperation = 'source-in'
  r.fillStyle = `rgba(20,22,30,${alpha})`
  r.fillRect(0, 0, rim.width, rim.height)
  body.save()
  body.globalCompositeOperation = 'source-atop'
  body.filter = `blur(${px * 0.5}px)`
  body.drawImage(rim, 0, 0)
  body.restore()
}

/* ---------------------------------------------------------------- baking */

export interface BakeOptions {
  /** Pixels per sticker unit. */
  k: number
  material: Material
  colours: Colours
  /** Rotation it will be drawn at, so its edge shading faces the world's light. */
  rot: number
  seed: number
  /** Where the light is along its sweep, -1 left (the default) … 1 right. */
  at?: number
}

export function bake(art: Art, o: BakeOptions): Baked {
  const { k } = o
  const pad = Math.ceil((art.edge + 3) * k)
  const w = Math.ceil(art.w * k) + pad * 2
  const h = Math.ceil(art.h * k) + pad * 2

  const [ink, ic] = canvas(w, h)
  ic.translate(pad, pad)
  ic.scale(k, k)
  art.draw(ic)
  ic.setTransform(1, 0, 0, 1, 0, 0)

  // Lenticular holds two pictures; its cut goes round both.
  let inkB: Ctx | undefined
  let cutFrom = ink
  if (o.material === 'lenticular' && art.drawB) {
    const [b, bc2] = canvas(w, h)
    bc2.translate(pad, pad)
    bc2.scale(k, k)
    art.drawB(bc2)
    bc2.setTransform(1, 0, 0, 1, 0, 0)
    inkB = bc2
    const [both, uc] = canvas(w, h)
    uc.drawImage(ink, 0, 0)
    uc.drawImage(b, 0, 0)
    cutFrom = both
  }
  // Lenticular plastic is thick: it's cut as a plain rounded card, not round the art.
  const cut = o.material === 'lenticular' ? cardCut(cutFrom, art.edge * k) : dieCut(cutFrom, art.edge * k)
  const at = o.at ?? -1

  const [body, bc] = canvas(w, h)
  bc.drawImage(cut, 0, 0)
  bc.globalCompositeOperation = 'source-in'
  bc.fillStyle = o.colours.stock
  bc.fillRect(0, 0, w, h)
  bc.globalCompositeOperation = 'source-over'
  bc.drawImage(ink, 0, 0)

  let relight: Relight | undefined
  if (o.material === 'paper') {
    paperFinish(bc, ic, w, h, k, o.seed, o.colours.stock)
    edgeShade(bc, cut, o.rot, Math.max(1, k * 0.9), 0.1)
  } else if (o.material === 'shiny') {
    edgeShade(bc, cut, o.rot, Math.max(1.2, k * 1.1), 0.16)
  } else if (isLightPlay(o.material)) {
    relight = lightPlay({ material: o.material, body: bc, ink: ic, inkB, cut, w, h, k, pad, artW: art.w, artH: art.h, seed: o.seed, rot: o.rot })
    relight(at)
  }

  const alpha = cut.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data.filter((_, i) => i % 4 === 3)

  // Shadows: the cut, blurred at three distances, in a cool near-black.
  const shadows = [1.2, 6, 20].map((b) => {
    const blur = b * Math.max(0.8, k * 0.75)
    const sp = Math.ceil(blur * 2.6)
    const [s, sc] = canvas(w + sp * 2, h + sp * 2)
    sc.filter = `blur(${blur}px)`
    sc.drawImage(cut, sp, sp)
    sc.filter = 'none'
    sc.globalCompositeOperation = 'source-in'
    sc.fillStyle = 'rgb(18,20,30)'
    sc.fillRect(0, 0, s.width, s.height)
    return { c: s, pad: sp }
  })

  return { w, h, body, cut, alpha, shadows, material: o.material, seed: o.seed, at, relight, lit: at }
}

/** Is the point (in the sticker's own pixels, centred) on the sticker? */
export function hits(b: Baked, lx: number, ly: number): boolean {
  const x = Math.round(lx + b.w / 2)
  const y = Math.round(ly + b.h / 2)
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return false
  return b.alpha[y * b.w + x] > 60
}

/* ---------------------------------------------------------------- drawing */

export interface Pose {
  x: number
  y: number
  rot: number
  scale: number
  /** 0 = stuck flat; 1 = held up off the surface. */
  lift: number
  opacity: number
}

/** How the three shadow layers sit, for a material and a lift. */
function shadowLayers(m: Material, lift: number, unit: number, lightAt: number) {
  const L = lift
  const from = lightFrom(lightAt)
  const away = { x: -from.x, y: -from.y }
  const at = (d: number) => ({ dx: away.x * d * unit, dy: away.y * d * unit })
  // Paper is thin and matte: a tighter, softer shadow. Vinyl stands a touch prouder.
  const base = m === 'paper' ? 0.8 : 1
  return [
    { i: 0, a: (m === 'digital' ? 0.18 : 0.32) * (1 - L), ...at(0.6), grow: 1 },
    { i: 1, a: (m === 'digital' ? 0.2 : 0.17) * base * (1 - L * 0.35), ...at((2.4 + L * 10) * base), grow: 1 + L * 0.015 },
    { i: 2, a: (0.09 + L * 0.06) * base, ...at((6 + L * 20) * base), grow: 1 + L * 0.03 },
  ]
}

const sheenCanvases = new WeakMap<Baked, [HTMLCanvasElement, Ctx]>()

/**
 * The reflection of a big soft light across a glossy surface, fixed in the world:
 * a broad band and a thin bright streak, both running across the frame at a slant.
 * `band` places it, in world pixels along `dir`.
 */
function sheen(b: Baked, p: Pose, world: { band: number; dir: [number, number] }) {
  let pair = sheenCanvases.get(b)
  if (!pair) {
    pair = canvas(b.w, b.h)
    sheenCanvases.set(b, pair)
  }
  const [c, g] = pair
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.clearRect(0, 0, b.w, b.h)
  // From world space into this sticker's pixels.
  g.translate(b.w / 2, b.h / 2)
  g.scale(1 / p.scale, 1 / p.scale)
  g.rotate(-p.rot)
  g.translate(-p.x, -p.y)
  const [dx, dy] = world.dir
  // The band shifts a little as the sticker lifts: it tilts toward the light.
  const s0 = world.band - p.lift * 90
  const ox = dx * s0
  const oy = dy * s0
  const grad = g.createLinearGradient(ox - dx * 420, oy - dy * 420, ox + dx * 420, oy + dy * 420)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.36, 'rgba(255,255,255,0.04)')
  grad.addColorStop(0.47, 'rgba(255,255,255,0.17)')
  grad.addColorStop(0.52, 'rgba(255,255,255,0.2)')
  grad.addColorStop(0.58, 'rgba(255,255,255,0.04)')
  grad.addColorStop(0.68, 'rgba(255,255,255,0)')
  grad.addColorStop(0.7, 'rgba(255,255,255,0.55)')
  grad.addColorStop(0.712, 'rgba(255,255,255,0)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(p.x - 4000, p.y - 4000, 8000, 8000)
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'destination-in'
  g.drawImage(b.cut, 0, 0)
  // Real vinyl is never perfectly clean: where a hand has smudged it, the reflection
  // goes soft and breaks up. The smudges are on the sticker, so they move with it.
  const sm = smudgeMask(b)
  if (sm) g.drawImage(sm, 0, 0)
  return c
}

const smudgeMasks = new WeakMap<Baked, HTMLCanvasElement>()

/** How much of the reflection each point of the sticker keeps: less where it's smudged. */
function smudgeMask(b: Baked): HTMLCanvasElement | null {
  if (!smudgeTex) return null
  let m = smudgeMasks.get(b)
  if (m) return m
  const [c, g] = canvas(b.w, b.h)
  const id = g.createImageData(b.w, b.h)
  const ox = Math.floor(hash2(b.seed, 3, 9) * 4096)
  const oy = Math.floor(hash2(b.seed, 4, 9) * 4096)
  const t = smudgeTex
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const v = (texAt(t, x + ox, y + oy) - t.mean) / 40
      const keep = Math.min(1, Math.max(0.35, 0.9 - v * 0.45))
      const i = (y * b.w + x) * 4
      id.data[i] = id.data[i + 1] = id.data[i + 2] = 255
      id.data[i + 3] = keep * 255
    }
  }
  g.putImageData(id, 0, 0)
  smudgeMasks.set(b, c)
  m = c
  return m
}

export interface Light {
  band: number
  dir: [number, number]
  /** Where the light is along its sweep; each sticker's own if left out. */
  at?: number
}

/**
 * Draw a sticker: its shadow on the surface, then the sticker, then (if glossy) its
 * shine. A light-play sticker is lit again first if the light has moved, unless
 * `relight` is false (it's out of view, and can wait).
 */
export function drawSticker(ctx: Ctx, b: Baked, p: Pose, light: Light, unit = 1, relight = true) {
  if (p.opacity <= 0) return
  const at = light.at ?? b.at
  if (relight && b.relight && b.lit !== at) {
    b.relight(at)
    b.lit = at
  }
  for (const l of shadowLayers(b.material, p.lift, unit, at)) {
    if (l.a <= 0.002) continue
    const sh = b.shadows[l.i]
    ctx.save()
    ctx.globalAlpha = p.opacity * l.a
    ctx.translate(p.x + l.dx, p.y + l.dy)
    ctx.rotate(p.rot)
    ctx.scale(p.scale * l.grow, p.scale * l.grow)
    ctx.drawImage(sh.c, -b.w / 2 - sh.pad, -b.h / 2 - sh.pad)
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = p.opacity
  ctx.translate(p.x, p.y)
  ctx.rotate(p.rot)
  ctx.scale(p.scale, p.scale)
  ctx.drawImage(b.body, -b.w / 2, -b.h / 2)
  if (b.material === 'shiny') {
    ctx.globalCompositeOperation = 'screen'
    ctx.drawImage(sheen(b, p, light), -b.w / 2, -b.h / 2)
  }
  ctx.restore()
}
