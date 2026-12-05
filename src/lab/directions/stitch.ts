import {
  clamp,
  cursor,
  ease,
  fitLogo,
  idOf,
  lerp,
  logoCoverage,
  makeCanvas,
  memo,
  mixHex,
  rng,
  seg,
  selection,
  TAU,
  TL,
  toolbar,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'
import type { PreparedLogo } from '../../lib/logo'

/**
 * "canvas based elements, dither / cross stitch pattern": the logo is stitched
 * into aida cloth, cross by cross, or placed pixel by pixel on graph paper.
 * tldraw's selection box and toolbar sit on top as real objects.
 */
export const stitch: Direction = {
  id: 'stitch',
  title: 'Cross-stitch and pixels on a canvas',
  note: 'canvas based elements, dither / cross stitch pattern',
  idea: 'The logo is stitched into aida cloth one cross at a time, or placed pixel by pixel on graph paper. tldraw’s selection box and a toolbar sticker sit on top as physical objects.',
  combines: 'Pixel beetles + selection boxes, MS Paint toolbox sticker',
  variants: ['Cross-stitch', 'Pixels on graph paper', 'Stitch + selection + sticker'],
  draw,
}

function aida(W: number, H: number, s: number): HTMLCanvasElement {
  return memo(`aida:${W}:${H}:${s.toFixed(2)}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    x.fillStyle = '#efe8d6'
    x.fillRect(0, 0, W, H)
    // Woven blocks: each cell slightly raised, holes at the corners.
    const r = rng(5)
    for (let y = 0; y < H; y += s) {
      for (let q = 0; q < W; q += s) {
        const v = (r() - 0.5) * 10
        x.fillStyle = `rgb(${239 + v},${232 + v},${214 + v})`
        x.fillRect(q + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72)
        x.fillStyle = 'rgba(255,255,255,0.35)'
        x.fillRect(q + s * 0.14, y + s * 0.14, s * 0.72, s * 0.12)
      }
    }
    x.fillStyle = 'rgba(120,100,70,0.35)'
    for (let y = 0; y < H; y += s) for (let q = 0; q < W; q += s) x.fillRect(q - s * 0.07, y - s * 0.07, s * 0.14, s * 0.14)
    return c
  })
}

function graphPaper(W: number, H: number, s: number): HTMLCanvasElement {
  return memo(`graph:${W}:${H}:${s.toFixed(2)}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    x.fillStyle = '#f6f5f0'
    x.fillRect(0, 0, W, H)
    const u = Math.min(W, H) / 1080
    for (let k = 0, q = 0; q < W; q += s, k++) {
      x.fillStyle = k % 5 === 0 ? 'rgba(70,120,200,0.32)' : 'rgba(70,120,200,0.14)'
      x.fillRect(q, 0, u, H)
    }
    for (let k = 0, y = 0; y < H; y += s, k++) {
      x.fillStyle = k % 5 === 0 ? 'rgba(70,120,200,0.32)' : 'rgba(70,120,200,0.14)'
      x.fillRect(0, y, W, u)
    }
    return c
  })
}

interface Layout {
  box: Box
  cols: number
  rows: number
  gx: number
  gy: number
}

function layout(logo: PreparedLogo, W: number, H: number, s: number): Layout {
  const { w, h } = fitLogo(logo, W, H, 0.46, 0.74, 0.46)
  const cols = Math.round(w / s)
  const rows = Math.round(h / s)
  // Snap to the cloth's grid.
  const gx = Math.round((W - cols * s) / 2 / s) * s
  const gy = Math.round((H - rows * s) / 2 / s) * s
  return { box: { x: gx, y: gy, w: cols * s, h: rows * s }, cols, rows, gx, gy }
}

/** All the stitches, pre-rendered once: a darker under-thread, the cross, a sheen. */
function stitched(logo: PreparedLogo, L: Layout, s: number): HTMLCanvasElement {
  return memo(`stitched:${idOf(logo)}:${L.cols}:${L.rows}:${s.toFixed(2)}`, () => {
    const cv = logoCoverage(logo, L.cols, L.rows)
    const pad = s
    const c = makeCanvas(L.cols * s + pad * 2, L.rows * s + pad * 2)
    const x = c.getContext('2d')!
    x.lineCap = 'round'
    const r = rng(9)
    for (let row = 0; row < L.rows; row++) {
      for (let q = 0; q < L.cols; q++) {
        const i = row * L.cols + q
        if (cv.a[i] < 0.42) continue
        const col = cv.color[i]
        const x0 = pad + q * s
        const y0 = pad + row * s
        const j = () => (r() - 0.5) * s * 0.06
        const legs: [number, number, number, number][] = [
          [x0 + s * 0.1 + j(), y0 + s * 0.9 + j(), x0 + s * 0.9 + j(), y0 + s * 0.1 + j()],
          [x0 + s * 0.1 + j(), y0 + s * 0.1 + j(), x0 + s * 0.9 + j(), y0 + s * 0.9 + j()],
        ]
        for (const [a, b, cc, d] of legs) {
          x.strokeStyle = 'rgba(40,25,10,0.28)'
          x.lineWidth = s * 0.36
          x.beginPath()
          x.moveTo(a + s * 0.04, b + s * 0.05)
          x.lineTo(cc + s * 0.04, d + s * 0.05)
          x.stroke()
          x.strokeStyle = mixHex(col, '#000000', 0.12)
          x.lineWidth = s * 0.32
          x.beginPath()
          x.moveTo(a, b)
          x.lineTo(cc, d)
          x.stroke()
          x.strokeStyle = mixHex(col, '#ffffff', 0.35)
          x.lineWidth = s * 0.08
          x.beginPath()
          x.moveTo(lerp(a, cc, 0.2) - s * 0.05, lerp(b, d, 0.2) - s * 0.03)
          x.lineTo(lerp(a, cc, 0.8) - s * 0.05, lerp(b, d, 0.8) - s * 0.03)
          x.stroke()
        }
      }
    }
    return c
  })
}

function needle(ctx: Ctx, x: number, y: number, u: number, threadColor: string, W: number) {
  ctx.save()
  ctx.strokeStyle = threadColor
  ctx.lineWidth = 2.2 * u
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.bezierCurveTo(x + 80 * u, y - 140 * u, W - 300 * u, -40 * u, W + 40 * u, -60 * u)
  ctx.stroke()
  ctx.translate(x, y)
  ctx.rotate(-0.9)
  const g = ctx.createLinearGradient(0, -3 * u, 0, 3 * u)
  g.addColorStop(0, '#f4f4f4')
  g.addColorStop(1, '#8a8a8a')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-6 * u, 0)
  ctx.lineTo(70 * u, -2.6 * u)
  ctx.lineTo(74 * u, 0)
  ctx.lineTo(70 * u, 2.6 * u)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function sticker(ctx: Ctx, x: number, y: number, u: number, rot: number, alpha: number) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.shadowColor = 'rgba(40,30,10,0.3)'
  ctx.shadowBlur = 12 * u
  ctx.shadowOffsetY = 5 * u
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(-260 * u, -48 * u, 520 * u, 96 * u, 22 * u)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  toolbar(ctx, 0, 26 * u, u * 1.0, 2)
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const v = env.variant
  const logo = env.logo
  const pixels = v === 1
  const s = (pixels ? 12 : 10) * u
  ctx.drawImage(pixels ? graphPaper(W, H, s) : aida(W, H, s), 0, 0)
  if (!logo) return
  const L = layout(logo, W, H, s)
  const build = ease.inOut(seg(p, 0.06, 0.5))
  const undo = ease.inOut(seg(p, 0.88, 0.98))

  if (pixels) {
    const cv = logoCoverage(logo, L.cols, L.rows)
    const r = rng(env.seed)
    for (let row = 0; row < L.rows; row++) {
      for (let q = 0; q < L.cols; q++) {
        const i = row * L.cols + q
        const at = r() * 0.7 + (q / L.cols) * 0.3
        if (cv.a[i] < 0.45) continue
        const t = clamp((build - at * 0.85) / 0.15) * (1 - clamp((undo - at * 0.85) / 0.15))
        if (t <= 0) continue
        const k = ease.outBack(t)
        const cx = L.gx + q * s + s / 2
        const cy = L.gy + row * s + s / 2
        const sz = (s - 1.5 * u) * k
        ctx.fillStyle = cv.color[i]
        ctx.fillRect(cx - sz / 2, cy - sz / 2, sz, sz)
      }
    }
  } else {
    const img = stitched(logo, L, s)
    const pad = s
    const total = L.rows
    const done = build * (1 - undo) * total
    const full = Math.floor(done)
    const part = done - full
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, L.gy + full * s)
    // The current row, sewn left to right on even rows, right to left on odd.
    const ry = L.gy + full * s
    if (full % 2 === 0) ctx.rect(0, ry, L.gx + part * L.box.w, s)
    else ctx.rect(L.gx + (1 - part) * L.box.w, ry, W, s)
    ctx.clip()
    ctx.drawImage(img, L.gx - pad, L.gy - pad)
    ctx.restore()
    if (build > 0 && build < 1) {
      const nx = full % 2 === 0 ? L.gx + part * L.box.w : L.gx + (1 - part) * L.box.w
      needle(ctx, nx, ry + s / 2, u, logo.brandColors[0] ?? '#1d1d1d', W)
    }
  }

  // Selection and cursor (variants 2 and 3): the shape is picked up, as on tldraw.
  if (v !== 0) {
    const sel = ease.out(seg(p, 0.52, 0.58)) * (1 - seg(p, 0.84, 0.88))
    const b = { x: L.box.x - 8 * u, y: L.box.y - 8 * u, w: L.box.w + 16 * u, h: L.box.h + 16 * u }
    selection(ctx, b, u, sel)
    if (sel > 0) {
      const t = ease.inOut(seg(p, 0.5, 0.6))
      const cx = lerp(W * 0.8, b.x + b.w - 30 * u, t) + Math.sin(TAU * p * 2) * 4 * u
      const cy = lerp(H * 0.86, b.y + b.h + 24 * u, t)
      ctx.save()
      ctx.globalAlpha = sel
      cursor(ctx, cx, cy, u, v === 1 ? TL.violet : '#111', v === 1 ? env.name.toLowerCase() : undefined)
      ctx.restore()
    }
  }
  if (v === 2) {
    const st = ease.outBack(seg(p, 0.58, 0.66)) * (1 - ease.inOut(seg(p, 0.86, 0.92)))
    sticker(ctx, W * 0.5, H - 110 * u, u * (0.9 + 0.1 * st), -0.05, clamp(st * 2))
  }
}
