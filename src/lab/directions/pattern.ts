import {
  brandOf,
  clamp,
  ease,
  fitLogo,
  hexToHsl,
  hexToRgb,
  hslToHex,
  logoAt,
  madeWith,
  memo,
  mixHex,
  rng,
  roundRect,
  seg,
  TAU,
  TL_COLOURS,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'
import type { PreparedLogo } from '../../lib/logo'

/**
 * "colorful repeatable patterns": a wall of tiles, each one of tldraw's own shapes
 * in one of its fill styles. The arrangement is rolled from the customer's name,
 * so every welcome is different but the system is the same. A card opens in the
 * middle with the logo; while it holds, tiles keep re-rolling.
 */
export const pattern: Direction = {
  id: 'pattern',
  title: 'Pattern wall: tldraw’s shapes as a system',
  note: 'colorful repeatable patterns here',
  idea: 'A wall of tiles made from tldraw’s own shapes and fill styles. The layout comes from the customer’s name, so every welcome looks different but follows the same rules. A card opens in the middle with the logo, and tiles keep re-rolling around it.',
  variants: ['Brand colours', 'tldraw colours', 'Black, paper + one colour'],
  draw,
}

type ShapeKind = 'rect' | 'ellipse' | 'triangle' | 'diamond' | 'star' | 'hexagon' | 'arrow' | 'cross' | 'quarter' | 'pill'
type FillKind = 'solid' | 'hatch' | 'dots' | 'stripes' | 'rings' | 'outline' | 'half'
const SHAPES: ShapeKind[] = ['rect', 'ellipse', 'triangle', 'diamond', 'star', 'hexagon', 'arrow', 'cross', 'quarter', 'pill']
const FILLS: FillKind[] = ['solid', 'solid', 'hatch', 'dots', 'stripes', 'rings', 'outline', 'half']

function palette(logo: PreparedLogo | null, v: number): { bgs: string[]; fgs: string[] } {
  const paper = '#f3efe6'
  const ink = '#151515'
  if (v === 1) return { bgs: [paper, ink, ...TL_COLOURS], fgs: [paper, ink, ...TL_COLOURS] }
  const brand = brandOf(logo, '#4465e9')
  if (v === 2) return { bgs: [paper, ink, brand, paper], fgs: [ink, paper, brand] }
  const [h, s, l] = hexToHsl(brand)
  const comp = hslToHex(h + 0.5, Math.min(0.75, s + 0.1), clamp(l, 0.45, 0.62))
  const near = hslToHex(h + 0.09, Math.min(0.85, s), clamp(l + 0.12, 0.3, 0.75))
  const second = logo?.brandColors[1] ?? near
  const cols = [brand, mixHex(brand, '#ffffff', 0.55), mixHex(brand, '#000000', 0.45), comp, second, paper, ink]
  return { bgs: cols, fgs: cols }
}

function lum(hex: string) {
  const [r, g, b] = hexToRgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

interface Tile {
  bg: string
  fg: string
  shape: ShapeKind
  fill: FillKind
  rot: number
}

function rollTile(seed: number, i: number, roll: number, pal: { bgs: string[]; fgs: string[] }): Tile {
  const r = rng(seed ^ (i * 2654435761) ^ (roll * 40503))
  r()
  const bg = pal.bgs[Math.floor(r() * pal.bgs.length)]
  let fg = pal.fgs[Math.floor(r() * pal.fgs.length)]
  for (let k = 0; k < 6 && Math.abs(lum(fg) - lum(bg)) < 0.22; k++) fg = pal.fgs[Math.floor(r() * pal.fgs.length)]
  return {
    bg,
    fg,
    shape: SHAPES[Math.floor(r() * SHAPES.length)],
    fill: FILLS[Math.floor(r() * FILLS.length)],
    rot: Math.floor(r() * 4) * (Math.PI / 2),
  }
}

function shapePath(kind: ShapeKind, T: number): Path2D {
  return memo(`pat-shape:${kind}:${Math.round(T)}`, () => {
    const m = T * 0.14
    const s = T - m * 2
    const c = T / 2
    const p = new Path2D()
    const poly = (pts: [number, number][]) => {
      p.moveTo(pts[0][0], pts[0][1])
      for (const [x, y] of pts.slice(1)) p.lineTo(x, y)
      p.closePath()
    }
    switch (kind) {
      case 'rect':
        p.roundRect(m, m, s, s, T * 0.04)
        break
      case 'ellipse':
        p.arc(c, c, s / 2, 0, TAU)
        break
      case 'triangle':
        poly([[c, m], [T - m, T - m], [m, T - m]])
        break
      case 'diamond':
        poly([[c, m], [T - m, c], [c, T - m], [m, c]])
        break
      case 'star': {
        const pts: [number, number][] = []
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i / 10) * TAU
          const r = i % 2 ? s * 0.22 : s * 0.5
          pts.push([c + Math.cos(a) * r, c + Math.sin(a) * r])
        }
        poly(pts)
        break
      }
      case 'hexagon': {
        const pts: [number, number][] = []
        for (let i = 0; i < 6; i++) pts.push([c + Math.cos((i / 6) * TAU) * s * 0.5, c + Math.sin((i / 6) * TAU) * s * 0.5])
        poly(pts)
        break
      }
      case 'arrow':
        poly([[m, c - s * 0.18], [c + s * 0.05, c - s * 0.18], [c + s * 0.05, m + s * 0.08], [T - m, c], [c + s * 0.05, T - m - s * 0.08], [c + s * 0.05, c + s * 0.18], [m, c + s * 0.18]])
        break
      case 'cross': {
        const k = s * 0.2
        poly([[c - k, m], [c + k, m], [c + k, c - k], [T - m, c - k], [T - m, c + k], [c + k, c + k], [c + k, T - m], [c - k, T - m], [c - k, c + k], [m, c + k], [m, c - k], [c - k, c - k]])
        break
      }
      case 'quarter':
        p.moveTo(m, m)
        p.arc(m, m, s, 0, Math.PI / 2)
        p.closePath()
        break
      case 'pill':
        p.roundRect(m, c - s * 0.24, s, s * 0.48, s * 0.24)
        break
    }
    return p
  })
}

function drawTile(ctx: Ctx, t: Tile, T: number) {
  ctx.fillStyle = t.bg
  ctx.fillRect(0, 0, T, T)
  const path = shapePath(t.shape, T)
  ctx.save()
  ctx.translate(T / 2, T / 2)
  ctx.rotate(t.rot)
  ctx.translate(-T / 2, -T / 2)
  ctx.fillStyle = t.fg
  ctx.strokeStyle = t.fg
  const lw = T * 0.035
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  if (t.fill === 'solid') {
    ctx.fill(path)
  } else if (t.fill === 'outline') {
    ctx.stroke(path)
  } else {
    ctx.save()
    ctx.clip(path)
    if (t.fill === 'half') {
      ctx.fillRect(0, 0, T / 2, T)
    } else if (t.fill === 'hatch') {
      ctx.lineWidth = T * 0.03
      ctx.beginPath()
      for (let k = -T; k < T * 2; k += T / 11) {
        ctx.moveTo(k, 0)
        ctx.lineTo(k + T, T)
      }
      ctx.stroke()
    } else if (t.fill === 'dots') {
      ctx.beginPath()
      const g = T / 9
      for (let y = g / 2; y < T; y += g) for (let x = g / 2; x < T; x += g) {
        ctx.moveTo(x + g * 0.28, y)
        ctx.arc(x, y, g * 0.28, 0, TAU)
      }
      ctx.fill()
    } else if (t.fill === 'stripes') {
      for (let y = 0; y < T; y += T / 7) ctx.fillRect(0, y, T, T / 14)
    } else if (t.fill === 'rings') {
      ctx.lineWidth = T * 0.03
      for (let r = T * 0.05; r < T; r += T / 13) {
        ctx.beginPath()
        ctx.arc(T / 2, T / 2, r, 0, TAU)
        ctx.stroke()
      }
    }
    ctx.restore()
    ctx.lineWidth = lw
    ctx.stroke(path)
  }
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const logo = env.logo
  const pal = palette(logo, env.variant)
  const T = Math.min(W, H) / 4.5
  const cols = Math.ceil(W / T)
  const rows = Math.ceil(H / T)
  const ox = (W - cols * T) / 2
  const oy = (H - rows * T) / 2

  // The card in the middle, snapped to the grid.
  // Same parity as the grid, so the card sits dead centre.
  let cardCols = clamp(Math.round(cols * 0.5), 2, cols - 2)
  let cardRows = clamp(Math.round(rows * 0.45), 1, rows - 2)
  if ((cols - cardCols) % 2) cardCols += cardCols + 1 <= cols - 2 ? 1 : -1
  if ((rows - cardRows) % 2) cardRows += cardRows + 1 <= rows - 2 ? 1 : -1
  const c0 = Math.floor((cols - cardCols) / 2)
  const r0 = Math.floor((rows - cardRows) / 2)
  const inCard = (q: number, r: number) => q >= c0 && q < c0 + cardCols && r >= r0 && r < r0 + cardRows

  ctx.fillStyle = '#f3efe6'
  ctx.fillRect(0, 0, W, H)

  // Re-roll beats while holding: each beat flips about a third of the tiles.
  const beats = [0.52, 0.62, 0.72]
  const cardOpen = ease.outBack(seg(p, 0.3, 0.42)) * (1 - ease.inOut(seg(p, 0.86, 0.94)))

  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const i = r * cols + q
      const diag = (q + r) / (cols + rows)
      const inT = seg(p, 0.04 + diag * 0.22, 0.12 + diag * 0.22)
      const outT = seg(p, 0.84 + (1 - diag) * 0.1, 0.9 + (1 - diag) * 0.1)
      let roll = 0
      let flip = 1
      const r2 = rng(env.seed + i * 7)
      for (const b of beats) {
        if (r2() < 0.35) {
          const t = seg(p, b, b + 0.05)
          if (t >= 0.5) roll++
          if (t > 0 && t < 1) flip = Math.abs(Math.cos(Math.PI * t))
        }
      }
      let sx = flip * Math.sin((Math.PI / 2) * ease.out(inT)) * (1 - ease.in(outT))
      if (logo && inCard(q, r)) sx *= 1 - seg(p, 0.27, 0.32)
      if (sx <= 0.01) continue
      const tile = rollTile(env.seed, i, roll, pal)
      ctx.save()
      ctx.translate(ox + q * T + T / 2, oy + r * T + T / 2)
      ctx.scale(sx, 1)
      ctx.translate(-T / 2, -T / 2)
      drawTile(ctx, tile, T)
      ctx.restore()
    }
  }

  // Grid lines between tiles, like a printed sheet.
  ctx.strokeStyle = 'rgba(21,21,21,0.9)'
  ctx.lineWidth = 2 * u
  const gridIn = ease.out(seg(p, 0.04, 0.2)) * (1 - seg(p, 0.92, 1))
  ctx.globalAlpha = gridIn
  ctx.beginPath()
  for (let q = 0; q <= cols; q++) {
    ctx.moveTo(ox + q * T, 0)
    ctx.lineTo(ox + q * T, H)
  }
  for (let r = 0; r <= rows; r++) {
    ctx.moveTo(0, oy + r * T)
    ctx.lineTo(W, oy + r * T)
  }
  ctx.stroke()
  ctx.globalAlpha = 1

  if (logo && cardOpen > 0.001) {
    const cx = ox + (c0 + cardCols / 2) * T
    const cy = oy + (r0 + cardRows / 2) * T
    const cw = cardCols * T
    const chh = cardRows * T
    ctx.save()
    ctx.translate(cx, cy)
    ctx.globalAlpha = clamp(cardOpen * 3)
    ctx.scale(lerpPos(cardOpen), lerpPos(cardOpen))
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#151515'
    ctx.lineWidth = 2 * u
    roundRect(ctx, -cw / 2, -chh / 2, cw, chh, 0)
    ctx.fill()
    ctx.stroke()
    if (logo) {
      const { w, h } = fitLogo(logo, cw * 0.72, chh * 0.62, 1, 1, 1)
      const k = Math.min(1, (cw * 0.72) / w, (chh * 0.56) / h)
      const lw = w * k
      const lh = h * k
      ctx.drawImage(logoAt(logo, lw, lh), -lw / 2, -lh / 2 - chh * 0.04)
      ctx.fillStyle = '#6b6b68'
      ctx.font = `500 ${Math.max(12, 15 * u)}px 'IBM Plex Mono', monospace`
      ctx.textAlign = 'center'
      ctx.fillText(`hello, ${env.name.toLowerCase()}`, 0, chh / 2 - 26 * u)
    }
    ctx.restore()
  }

  if (logo) madeWith(ctx, W - 14 * u, H - 14 * u, u, cardOpen)
}

const lerpPos = (t: number) => 0.92 + 0.08 * t
