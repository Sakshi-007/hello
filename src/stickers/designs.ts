/**
 * The sticker designs: what is printed on each sticker, before it is cut and given a
 * material. Each design takes the words and returns its artwork in sticker units
 * ("su"); `bake.ts` cuts it out and finishes it.
 *
 * The family follows Sakshi's main reference, the green / black / white Telegram
 * pack (cosmos.so/e/2111836294): flat shapes, heavy caps, thick white die-cut edges.
 */
import { TL_ICONS } from '../lab/tldraw-ui'
import { tldrawMark, type Ctx } from '../lab/kit'

export type Palette = 'green' | 'blue'
export type Face = 'plex' | 'shantell'
export type Material = 'digital' | 'paper' | 'shiny'

export interface Look {
  palette: Palette
  face: Face
  material: Material
}

export interface Colours {
  accent: string
  /** Text and shapes on the accent. */
  onAccent: string
  ink: string
  /** The sticker's own stock: what shows in the die-cut edge. */
  stock: string
}

export function colours(look: Look): Colours {
  // Green measured from the reference pack (#95e21c); blue is tldraw's own.
  const accent = look.palette === 'green' ? '#95e21c' : '#4465e9'
  return {
    accent,
    onAccent: look.palette === 'green' ? '#111111' : '#ffffff',
    ink: '#111111',
    stock: look.material === 'paper' ? '#f3efe5' : '#ffffff',
  }
}

/* ---------------------------------------------------------------- type */

export interface Type {
  face: Face
  caps: boolean
  font(size: number): string
  tracking(size: number): string
}

export function typeOf(face: Face): Type {
  if (face === 'shantell') {
    return { face, caps: false, font: (s) => `700 ${s}px 'Shantell Sans', sans-serif`, tracking: () => '0px' }
  }
  return { face, caps: true, font: (s) => `700 ${s}px 'IBM Plex Sans', sans-serif`, tracking: (s) => `${(-0.01 * s).toFixed(2)}px` }
}

let measureCtx: Ctx | null = null
function mctx(): Ctx {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')!
  return measureCtx
}

function setType(ctx: Ctx, t: Type, size: number) {
  ctx.font = t.font(size)
  ctx.letterSpacing = t.tracking(size)
}

function width(t: Type, text: string, size: number): number {
  const c = mctx()
  setType(c, t, size)
  return c.measureText(text).width
}

export interface Block {
  lines: string[]
  size: number
  /** Widest line. */
  w: number
  /** Top of the first line's caps to the last line's baseline. */
  h: number
  capH: number
  lead: number
}

/** The best way to break `words` into exactly `n` lines: the narrowest widest line. */
function balance(t: Type, words: string[], n: number, size: number): string[] {
  if (n <= 1 || words.length <= 1) return [words.join(' ')]
  let best: string[] = [words.join(' ')]
  let bestW = Infinity
  const walk = (start: number, left: number, acc: string[]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(start).join(' ')]
      const w = Math.max(...lines.map((l) => width(t, l, size)))
      if (w < bestW) {
        bestW = w
        best = lines
      }
      return
    }
    for (let i = start + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...acc, words.slice(start, i).join(' ')])
  }
  walk(0, Math.min(n, words.length), [])
  return best
}

/**
 * Lay the words out in as few lines as fit `maxW` (never more than `maxLines`),
 * each break chosen so the lines come out as even as they can.
 */
export function block(t: Type, text: string, size: number, maxW: number, maxLines: number, oneWordPerLine = false): Block {
  const shown = (t.caps ? text.toUpperCase() : text).trim() || ' '
  const words = shown.split(/\s+/)
  let lines: string[] = [shown]
  if (oneWordPerLine) lines = words
  else {
    for (let n = 1; n <= maxLines; n++) {
      lines = balance(t, words, n, size)
      if (Math.max(...lines.map((l) => width(t, l, size))) <= maxW) break
    }
  }
  const c = mctx()
  setType(c, t, size)
  const capH = c.measureText('H').actualBoundingBoxAscent
  const lead = size * (t.caps ? 1.02 : 1.12)
  const w = Math.max(...lines.map((l) => c.measureText(l).width))
  return { lines, size, w, h: capH + (lines.length - 1) * lead, capH, lead }
}

/** Draw a block with the top of its caps at `top`. */
function drawBlock(ctx: Ctx, t: Type, b: Block, x: number, top: number, color: string, align: CanvasTextAlign = 'left') {
  setType(ctx, t, b.size)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  b.lines.forEach((line, i) => ctx.fillText(line, x, top + b.capH + i * b.lead))
  ctx.textAlign = 'left'
}

/* ---------------------------------------------------------------- designs */

/** Artwork in sticker units: `draw` paints into [0, w] × [0, h]; the cut runs `edge` outside the ink. */
export interface Art {
  w: number
  h: number
  edge: number
  draw(ctx: Ctx): void
}

export type DesignId = 'badge' | 'tile' | 'ring' | 'bow' | 'blobs' | 'squiggle' | 'stack' | 'chart' | 'outline'
export type IconId = 'mark' | 'cursor' | 'checker' | 'burst' | 'rings' | 'flame' | 'hand' | 'pencil'

export const DESIGNS: { id: DesignId; label: string }[] = [
  { id: 'badge', label: 'Badge' },
  { id: 'tile', label: 'Tile' },
  { id: 'ring', label: 'Ring' },
  { id: 'bow', label: 'Bow' },
  { id: 'blobs', label: 'Blobs' },
  { id: 'squiggle', label: 'Squiggle' },
  { id: 'stack', label: 'Stack' },
  { id: 'chart', label: 'Chart' },
  { id: 'outline', label: 'Outline' },
]

export const ICONS: { id: IconId; label: string }[] = [
  { id: 'mark', label: 'tldraw mark' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'checker', label: 'Checker' },
  { id: 'burst', label: 'Burst' },
  { id: 'rings', label: 'Rings' },
  { id: 'flame', label: 'Flame' },
  { id: 'hand', label: 'Hand' },
  { id: 'pencil', label: 'Pencil' },
]

const round = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
}

/** The diagonal checker from the reference: half-cells cut corner to corner. */
function checker(ctx: Ctx, x: number, y: number, s: number, n: number, color: string) {
  const c = s / n
  ctx.fillStyle = color
  // Every other cell holds a triangle, all facing the same way, so they run in diagonals.
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if ((i + j) % 2) continue
      const px = x + i * c
      const py = y + j * c
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px, py + c)
      ctx.lineTo(px + c, py + c)
      ctx.closePath()
      ctx.fill()
      // The cell to its right closes the diagonal with the opposite half.
      if (i + 1 < n) {
        ctx.beginPath()
        ctx.moveTo(px + c, py)
        ctx.lineTo(px + 2 * c, py)
        ctx.lineTo(px + c, py + c)
        ctx.closePath()
        ctx.fill()
      }
    }
  }
}

export function design(id: DesignId, text: string, t: Type, c: Colours): Art {
  switch (id) {
    case 'badge': {
      // An accent card, the checker on its left, the words beside it.
      const b = block(t, text, 30, 230, 3)
      const pad = 18
      const ih = Math.max(b.h + pad * 2, 84)
      const icon = ih - pad * 2
      const w = pad + icon + 16 + b.w + pad + 2
      return {
        w,
        h: ih,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.accent
          round(ctx, 0, 0, w, ih, 12)
          ctx.fill()
          checker(ctx, pad, pad, icon, 3, c.ink)
          drawBlock(ctx, t, b, pad + icon + 16, (ih - b.h) / 2, c.onAccent)
        },
      }
    }
    case 'tile': {
      // A black tile: six dots up top, the words in the bottom-left corner.
      const b = block(t, text, 24, 150, 3)
      const pad = 20
      const w = Math.max(b.w + pad * 2, 132)
      const h = Math.max(pad + 34 + 30 + b.h + pad, w * 0.9)
      return {
        w,
        h,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.ink
          round(ctx, 0, 0, w, h, 18)
          ctx.fill()
          ctx.fillStyle = '#ffffff'
          for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 3; col++) {
              ctx.beginPath()
              ctx.arc(pad + 5 + col * 19, pad + 5 + row * 18, 5, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          drawBlock(ctx, t, b, pad, h - pad - b.h, '#ffffff')
        },
      }
    }
    case 'ring': {
      // A fat accent ring and the words beside it, on one white cut.
      const b = block(t, text, 34, 250, 3)
      const R = Math.max(52, b.h * 0.62)
      const gap = 20
      const w = R * 2 + gap + b.w
      const h = Math.max(R * 2, b.h + 12)
      return {
        w,
        h,
        edge: 15,
        draw(ctx) {
          ctx.fillStyle = c.accent
          ctx.beginPath()
          ctx.arc(R, h / 2, R, 0, Math.PI * 2)
          ctx.arc(R, h / 2, R * 0.45, 0, Math.PI * 2, true)
          ctx.fill()
          drawBlock(ctx, t, b, R * 2 + gap, (h - b.h) / 2, c.ink)
        },
      }
    }
    case 'bow': {
      // A candy-wrapper bow: flared ends, pinched in the middle, split down the centre.
      const b = block(t, text, 32, 220, 2)
      const wing = 44
      const w = b.w + wing * 2
      const h = b.h + 64
      const pinch = h * 0.12
      return {
        w,
        h,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.accent
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.quadraticCurveTo(w * 0.25, pinch * 0.3, w / 2, pinch)
          ctx.quadraticCurveTo(w * 0.75, pinch * 0.3, w, 0)
          ctx.lineTo(w - wing * 0.55, h / 2)
          ctx.lineTo(w, h)
          ctx.quadraticCurveTo(w * 0.75, h - pinch * 0.3, w / 2, h - pinch)
          ctx.quadraticCurveTo(w * 0.25, h - pinch * 0.3, 0, h)
          ctx.lineTo(wing * 0.55, h / 2)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = c.stock
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(w / 2, pinch)
          ctx.lineTo(w / 2, h - pinch)
          ctx.stroke()
          drawBlock(ctx, t, b, w / 2, (h - b.h) / 2, c.onAccent === '#ffffff' ? '#ffffff' : c.ink, 'center')
        },
      }
    }
    case 'blobs': {
      // A black bar with a row of accent ovals behind the words.
      const b = block(t, text, 30, 320, 2)
      const oh = b.h + 40
      const ow = oh * 0.92
      const step = ow * 0.6
      const n = Math.max(3, Math.ceil((b.w + 24) / step) + 1)
      const band = (n - 1) * step + ow
      const inset = 12
      const w = band - ow * 0.5 + inset * 2
      const h = oh + inset * 2
      return {
        w,
        h,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.ink
          round(ctx, 0, 0, w, h, 10)
          ctx.fill()
          ctx.save()
          round(ctx, inset * 0.6, inset * 0.6, w - inset * 1.2, h - inset * 1.2, 6)
          ctx.clip()
          ctx.fillStyle = c.accent
          const x0 = w / 2 - ((n - 1) * step) / 2
          for (let i = 0; i < n; i++) {
            ctx.beginPath()
            ctx.ellipse(x0 + i * step, h / 2, ow / 2, oh / 2, 0, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.restore()
          drawBlock(ctx, t, b, w / 2, (h - b.h) / 2, c.onAccent, 'center')
        },
      }
    }
    case 'squiggle': {
      // An accent line loops, then runs under the words into an arrow.
      const b = block(t, text, 34, 250, 2)
      const lw = 13
      const tx = 58
      const ty = 30
      const w = tx + b.w + 30
      const h = ty + b.h + 46
      return {
        w,
        h,
        edge: 13,
        draw(ctx) {
          const endX = tx + b.w + 18
          const endY = ty + b.h + 34
          ctx.strokeStyle = c.accent
          ctx.lineWidth = lw
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(lw * 0.6, ty + b.h * 0.6)
          ctx.bezierCurveTo(lw * 0.6, -8, tx + 34, -4, tx + 22, ty + 8)
          ctx.bezierCurveTo(tx + 10, ty + 22, tx - 26, ty + 12, tx - 30, ty + b.h * 0.6)
          ctx.bezierCurveTo(tx - 34, ty + b.h + 34, tx + b.w * 0.45, ty + b.h + 30, endX - 10, endY - 6)
          ctx.stroke()
          // The arrowhead, along the line's last direction.
          const a = Math.atan2(6, 10)
          ctx.save()
          ctx.translate(endX, endY - 2)
          ctx.rotate(a)
          ctx.beginPath()
          ctx.moveTo(10, 0)
          ctx.lineTo(-12, -14)
          ctx.lineTo(-12, 14)
          ctx.closePath()
          ctx.fillStyle = c.accent
          ctx.lineWidth = 5
          ctx.strokeStyle = c.accent
          ctx.fill()
          ctx.stroke()
          ctx.restore()
          drawBlock(ctx, t, b, tx, ty, c.ink)
        },
      }
    }
    case 'stack': {
      // Big words stacked one per line, an accent moon behind them, cut close.
      const b = block(t, text, 60, 0, 3, true)
      const R = Math.max(b.h * 0.4, 30)
      // The moon rises just past the end of the last line, tucked under its last letter.
      const last = width(t, b.lines[b.lines.length - 1], b.size)
      const mx = last + R * 0.45
      const w = Math.max(b.w, mx + R)
      const h = b.h
      return {
        w,
        h,
        edge: 12,
        draw(ctx) {
          const my = b.lines.length > 1 ? h - R * 0.85 : h * 0.5
          ctx.save()
          ctx.beginPath()
          ctx.arc(mx, my, R, 0, Math.PI * 2)
          ctx.arc(mx - R * 0.5, my - R * 0.18, R * 0.82, 0, Math.PI * 2, true)
          ctx.fillStyle = c.accent
          ctx.fill('evenodd')
          ctx.restore()
          drawBlock(ctx, t, b, 0, 0, c.ink)
        },
      }
    }
    case 'chart': {
      // A black screen with an accent line climbing stairs, the word small in its corner.
      const b = block(t, text, 15, 110, 2)
      const s = Math.max(128, b.w + 72)
      return {
        w: s,
        h: s,
        edge: 10,
        draw(ctx) {
          ctx.fillStyle = c.ink
          round(ctx, 0, 0, s, s, 18)
          ctx.fill()
          drawBlock(ctx, t, b, s - 18, 18, '#ffffff', 'right')
          ctx.fillStyle = '#ffffff'
          ctx.save()
          ctx.translate(30, 34)
          ctx.rotate(Math.PI / 4)
          ctx.fillRect(-6, -6, 12, 12)
          ctx.restore()
          ctx.strokeStyle = c.accent
          ctx.lineWidth = 4
          ctx.lineJoin = 'miter'
          const steps = 5
          const x0 = 26
          const y0 = s - 30
          const x1 = s - 26
          const y1 = 18 + b.h + 22
          const dx = (x1 - x0) / steps
          const dy = (y0 - y1) / steps
          ctx.beginPath()
          ctx.moveTo(x0, y0)
          for (let i = 0; i < steps; i++) {
            ctx.lineTo(x0 + dx * (i + 1), y0 - dy * i)
            ctx.lineTo(x0 + dx * (i + 1), y0 - dy * (i + 1))
          }
          ctx.stroke()
        },
      }
    }
    case 'outline': {
      // Just the words: accent letters with an ink keyline, cut around their shape.
      const b = block(t, text, 58, 340, 2)
      const sw = 3.5
      return {
        w: b.w + sw * 2,
        h: b.h + sw * 2,
        edge: 10,
        draw(ctx) {
          setType(ctx, t, b.size)
          ctx.textBaseline = 'alphabetic'
          ctx.lineJoin = 'round'
          ctx.lineWidth = sw * 2
          ctx.strokeStyle = c.ink
          ctx.fillStyle = c.accent
          b.lines.forEach((line, i) => {
            const y = sw + b.capH + i * b.lead
            ctx.strokeText(line, sw, y)
            ctx.fillText(line, sw, y)
          })
        },
      }
    }
  }
}

/* ---------------------------------------------------------------- icon stickers */

const FLAME = new Path2D(
  'M50 0C54 22 74 34 86 54C98 74 96 100 78 114C66 124 56 126 48 126C26 126 6 110 6 84C6 66 16 52 26 44C26 58 32 68 42 72C34 50 38 20 50 0Z',
)

export function icon(id: IconId, c: Colours): Art {
  switch (id) {
    case 'mark':
      // tldraw's own mark, as a sticker.
      return { w: 104, h: 104, edge: 10, draw: (ctx) => tldrawMark(ctx, 0, 0, 104, c.ink, '#ffffff') }
    case 'cursor': {
      // tldraw's select arrow, black on an accent tile.
      const s = 104
      return {
        w: s,
        h: s,
        edge: 10,
        draw(ctx) {
          ctx.fillStyle = c.accent
          round(ctx, 0, 0, s, s, 22)
          ctx.fill()
          const p = new Path2D(TL_ICONS.select[0].d)
          ctx.save()
          ctx.translate(s / 2 - 34, s / 2 - 34)
          ctx.scale(68 / 30, 68 / 30)
          ctx.fillStyle = c.ink
          ctx.strokeStyle = c.ink
          ctx.lineJoin = 'round'
          ctx.lineWidth = 2
          ctx.fill(p)
          ctx.stroke(p)
          ctx.restore()
        },
      }
    }
    case 'checker':
      return {
        w: 110,
        h: 110,
        edge: 8,
        draw(ctx) {
          ctx.fillStyle = c.stock
          round(ctx, 0, 0, 110, 110, 10)
          ctx.fill()
          checker(ctx, 14, 14, 82, 3, c.ink)
        },
      }
    case 'burst':
      // Dots running out along twelve rays, cut into a flower.
      return {
        w: 128,
        h: 128,
        edge: 14,
        draw(ctx) {
          ctx.fillStyle = c.ink
          ctx.beginPath()
          ctx.arc(64, 64, 3.6, 0, Math.PI * 2)
          ctx.fill()
          for (let r = 0; r < 12; r++) {
            const a = (r / 12) * Math.PI * 2
            for (let d = 1; d <= 5; d++) {
              const dist = 10 + d * 10.5
              ctx.beginPath()
              ctx.arc(64 + Math.cos(a) * dist, 64 + Math.sin(a) * dist, 3.4, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        },
      }
    case 'rings':
      return {
        w: 120,
        h: 120,
        edge: 8,
        draw(ctx) {
          ctx.fillStyle = c.stock
          ctx.beginPath()
          ctx.arc(60, 60, 60, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = c.ink
          ctx.lineWidth = 2.6
          for (let i = 1; i <= 9; i++) {
            ctx.beginPath()
            ctx.arc(60, 60, i * 5.8, 0, Math.PI * 2)
            ctx.stroke()
          }
        },
      }
    case 'flame':
      return {
        w: 92,
        h: 126,
        edge: 13,
        draw(ctx) {
          ctx.fillStyle = c.ink
          ctx.fill(FLAME)
        },
      }
    case 'hand': {
      // tldraw's hand tool on an accent circle.
      return {
        w: 112,
        h: 112,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.accent
          ctx.beginPath()
          ctx.arc(56, 56, 56, 0, Math.PI * 2)
          ctx.fill()
          strokeIcon(ctx, 'hand', 56, 58, 70, c.ink, 2.2, c.stock)
        },
      }
    }
    case 'pencil': {
      // tldraw's draw tool on a black tile, drawn in the accent.
      const s = 104
      return {
        w: s,
        h: s,
        edge: 10,
        draw(ctx) {
          ctx.fillStyle = c.ink
          round(ctx, 0, 0, s, s, 22)
          ctx.fill()
          strokeIcon(ctx, 'draw', s / 2, s / 2, 62, c.accent, 2.4)
        },
      }
    }
  }
}

function strokeIcon(ctx: Ctx, name: 'hand' | 'draw', cx: number, cy: number, size: number, color: string, lw: number, fill?: string) {
  const k = size / 30
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(k, k)
  for (const p of TL_ICONS[name]) {
    const path = new Path2D(p.d)
    if (fill && p.stroke) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (p.fill) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
    if (p.stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = lw
      ctx.lineCap = p.cap ?? 'round'
      ctx.lineJoin = p.join ?? 'round'
      ctx.stroke(path)
    }
  }
  ctx.restore()
}
