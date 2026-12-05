import {
  brandOf,
  centredBox,
  clamp,
  cursor,
  ease,
  fitLogo,
  hexToRgb,
  idOf,
  lerp,
  logoAt,
  logoTinted,
  madeWith,
  makeCanvas,
  memo,
  mixHex,
  pageMenu,
  rng,
  seg,
  selection,
  TAU,
  TOOL,
  toolbar,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'
import { LOOP_SECONDS } from '../../lib/types'
import type { PreparedLogo } from '../../lib/logo'

/**
 * "canvas but real canvas": a real tldraw session on a real surface.
 *
 * The logo file is dragged in from another window and dropped on the canvas, the
 * way you'd add an image to tldraw. The canvas is a physical sheet, so the drop
 * leaves an impression. tldraw selects the new shape, the cursor clicks away, and
 * the impression holds. Then the hand tool pans on to a clean stretch of the
 * sheet, which is where the loop starts again.
 *
 * The material is one height map lit by one light: the grain, tldraw's dot grid
 * pressed into it, and the logo's impression all share the same light (from the
 * upper left), so it reads as a surface, not a filter. Material quality from
 * Sakshi's reference (5 Dec): a tone-on-tone deboss in a strong colour, with real
 * grain and a lit lower lip on every letter.
 */
export const emboss: Direction = {
  id: 'emboss',
  title: 'Real canvas: dropped in, pressed in',
  note: 'canvas but real canvas????',
  idea: 'A real tldraw session on a real surface. The logo file is dropped on the canvas and the sheet takes it as an impression. Then the hand tool pans to a clean stretch of the sheet, and the loop starts again.',
  combines: 'Her deboss reference: tone on tone, real grain, one light',
  variants: ['Blind: the canvas in their colour', 'Letterpress: their colours on paper'],
  draw,
}

type Kind = 'leather' | 'paper'

/** Warm uncoated stock for the letterpress variant. */
const PAPER = '#f3efe7'

/** One light for everything, from the upper left and fairly low, so relief reads. */
const L = (() => {
  const v = [-0.5, -0.62, 0.6]
  const n = Math.hypot(v[0], v[1], v[2])
  return { x: v[0] / n, y: v[1] / n, z: v[2] / n }
})()
/** The half vector between the light and the viewer, for a faint sheen. */
const HV = (() => {
  const v = [L.x, L.y, L.z + 1]
  const n = Math.hypot(v[0], v[1], v[2])
  return { x: v[0] / n, y: v[1] / n, z: v[2] / n }
})()

/** The beats, in seconds of the 8-second loop. */
const T = {
  enter: [0, 0.94],
  lower: [0.84, 1.02],
  drop: 1.02,
  away: [1.62, 2.16],
  click: 2.2,
  hand: 6.2,
  grab: 6.42,
  pan: [6.48, 7.9],
  release: 7.24,
  select: 7.4,
  exit: [7.44, 7.84],
} as const

/* ---------------------------------------------------------------- height fields */

/** One box-blur pass along rows or columns; wraps along x when the sheet tiles. */
function blurPass(src: Float32Array, w: number, h: number, r: number, along: 'x' | 'y', wrap: boolean): Float32Array {
  const out = new Float32Array(src.length)
  const n = along === 'x' ? w : h
  const lines = along === 'x' ? h : w
  const stride = along === 'x' ? 1 : w
  const k = 1 / (2 * r + 1)
  const at = (i: number) => (wrap ? ((i % n) + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i)
  for (let l = 0; l < lines; l++) {
    const base = along === 'x' ? l * w : l
    let sum = 0
    for (let i = -r; i <= r; i++) sum += src[base + at(i) * stride]
    for (let i = 0; i < n; i++) {
      out[base + i * stride] = sum * k
      sum += src[base + at(i + r + 1) * stride] - src[base + at(i - r) * stride]
    }
  }
  return out
}

/** Two box passes each way: close enough to a gaussian. */
function blur(src: Float32Array, w: number, h: number, r: number, wrapX: boolean): Float32Array {
  r = Math.max(1, Math.round(r))
  let a = src
  for (let p = 0; p < 2; p++) {
    a = blurPass(a, w, h, r, 'x', wrapX)
    a = blurPass(a, w, h, r, 'y', false)
  }
  return a
}

/** Rescale a field to mean 0, standard deviation 1. */
function standardise(a: Float32Array): Float32Array {
  let m = 0
  for (let i = 0; i < a.length; i++) m += a[i]
  m /= a.length
  let v = 0
  for (let i = 0; i < a.length; i++) v += (a[i] - m) * (a[i] - m)
  const s = Math.sqrt(v / a.length) || 1
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - m) / s
  return a
}

function noiseField(w: number, h: number, seed: number, r: number): Float32Array {
  const rand = rng(seed)
  const a = new Float32Array(w * h)
  for (let i = 0; i < a.length; i++) a[i] = rand()
  return standardise(blur(a, w, h, r, true))
}

/* ---------------------------------------------------------------- the sheet */

/**
 * The sheet, lit. It is exactly one frame wide and tiles along x, so panning by
 * one frame width brings back the same clean stretch: that is the loop.
 */
function sheet(W: number, H: number, u: number, base: string, kind: Kind): HTMLCanvasElement {
  return memo(`real-canvas:sheet:${W}:${H}:${base}:${kind}`, () => {
    const w = W
    const h = H
    const leather = kind === 'leather'
    // Height, in pixels. Pebbles (flattened tops, narrow valleys), a softer
    // unevenness, and a long, slow undulation.
    const fine = noiseField(w, h, 11, leather ? 1.3 * u : 1)
    const mid = noiseField(w, h, 23, 5 * u)
    const low = noiseField(w, h, 37, 42 * u)
    const hf = new Float32Array(w * h)
    const aFine = (leather ? 0.34 : 0.2) * u
    const aMid = (leather ? 0.14 : 0.12) * u
    const aLow = (leather ? 1.3 : 0.5) * u
    for (let i = 0; i < hf.length; i++) hf[i] = Math.tanh(1.1 * fine[i]) * aFine + mid[i] * aMid + low[i] * aLow

    // tldraw's dot grid, pressed into the sheet. The spacing divides the width so the grid tiles.
    const cols = Math.max(1, Math.round(W / (32 * u)))
    const s = W / cols
    const R = 2.5 * u
    const depth = 1.5 * u
    const ri = Math.ceil(R)
    for (let gy = s / 2; gy < h + s; gy += s) {
      for (let c = 0; c < cols; c++) {
        const gx = s / 2 + c * s
        for (let dy = -ri; dy <= ri; dy++) {
          const y = Math.round(gy) + dy
          if (y < 0 || y >= h) continue
          for (let dx = -ri; dx <= ri; dx++) {
            const x = (((Math.round(gx) + dx) % w) + w) % w
            const d = Math.hypot(dx + Math.round(gx) - gx, dy + Math.round(gy) - gy) / R
            if (d >= 1) continue
            const k = 1 - d * d
            hf[y * w + x] -= depth * k * k
          }
        }
      }
    }

    // Light it.
    const [br, bg, bb] = hexToRgb(base)
    const c = makeCanvas(w, h)
    const x = c.getContext('2d', { willReadFrequently: true })!
    const img = x.createImageData(w, h)
    const d = img.data
    const sheen = leather ? 0.1 : 0.02
    for (let y = 0; y < h; y++) {
      const up = (y > 0 ? y - 1 : 0) * w
      const dn = (y < h - 1 ? y + 1 : h - 1) * w
      for (let q = 0; q < w; q++) {
        const i = y * w + q
        const gx = (hf[y * w + (q + 1 === w ? 0 : q + 1)] - hf[y * w + (q === 0 ? w - 1 : q - 1)]) * 0.5
        const gy = (hf[dn + q] - hf[up + q]) * 0.5
        const len = Math.sqrt(gx * gx + gy * gy + 1)
        const nx = -gx / len
        const ny = -gy / len
        const nz = 1 / len
        const shade = clamp((nx * L.x + ny * L.y + nz * L.z) / L.z, 0, 1.7)
        const lit = 0.32 + 0.68 * shade
        const spec = Math.pow(Math.max(0, nx * HV.x + ny * HV.y + nz * HV.z), 40) * sheen * 255
        const o = i * 4
        d[o] = br * lit + spec
        d[o + 1] = bg * lit + spec
        d[o + 2] = bb * lit + spec
        d[o + 3] = 255
      }
    }
    x.putImageData(img, 0, 0)
    return c
  })
}

/** The room's light across the frame: brighter upper left, falling off to the lower right. */
function roomLight(W: number, H: number, kind: Kind): HTMLCanvasElement {
  return memo(`real-canvas:room:${W}:${H}:${kind}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    const k = kind === 'leather' ? 1 : 0.6
    const g = x.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, `rgba(255,255,255,${0.09 * k})`)
    g.addColorStop(0.5, 'rgba(255,255,255,0)')
    g.addColorStop(1, `rgba(0,0,0,${0.16 * k})`)
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
    const v = x.createRadialGradient(W * 0.42, H * 0.4, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62)
    v.addColorStop(0, 'rgba(0,0,0,0)')
    v.addColorStop(1, `rgba(0,0,0,${0.12 * k})`)
    x.fillStyle = v
    x.fillRect(0, 0, W, H)
    return c
  })
}

/* ---------------------------------------------------------------- the impression */

interface Impression {
  pad: number
  /** Floor, walls facing away from the light, and the walls' shadow on the floor (multiply). */
  shade: HTMLCanvasElement
  /** Walls facing the light: the bright lower lip of every letter. */
  light: HTMLCanvasElement
}

/** The logo pressed into the sheet, as two lighting layers drawn over it. */
function impression(logo: PreparedLogo, w: number, h: number, u: number, base: string, kind: Kind): Impression {
  w = Math.round(w)
  h = Math.round(h)
  return memo(`real-canvas:imp:${idOf(logo)}:${w}:${h}:${base}:${kind}`, () => {
    const pad = Math.ceil(14 * u)
    const cw = w + pad * 2
    const ch = h + pad * 2
    const mc = makeCanvas(cw, ch)
    const mx = mc.getContext('2d', { willReadFrequently: true })!
    mx.drawImage(logoTinted(logo, w, h, '#000'), pad, pad)
    const md = mx.getImageData(0, 0, cw, ch).data
    const m = new Float32Array(cw * ch)
    for (let i = 0; i < m.length; i++) m[i] = md[i * 4 + 3] / 255
    // Rounded shoulders: the die's edge is not a knife.
    const soft = blur(m, cw, ch, 0.9 * u, false)
    const depth = (kind === 'leather' ? 3 : 2.4) * u

    // The walls' shadow on the floor: floor points whose up-light neighbour is still the rim.
    const dc = 4 * u
    const l2 = Math.hypot(L.x, L.y)
    const ox = (L.x / l2) * dc
    const oy = (L.y / l2) * dc
    const castRaw = new Float32Array(cw * ch)
    for (let y = 0; y < ch; y++) {
      const sy = Math.round(y + oy)
      for (let q = 0; q < cw; q++) {
        const sq = Math.round(q + ox)
        const above = sy >= 0 && sy < ch && sq >= 0 && sq < cw ? soft[sy * cw + sq] : 0
        castRaw[y * cw + q] = soft[y * cw + q] * (1 - above)
      }
    }
    const cast = blur(castRaw, cw, ch, 1.2 * u, false)

    const floorK = kind === 'leather' ? 0.24 : 0.05
    const shadeTint = hexToRgb(kind === 'leather' ? mixHex(base, '#000000', 0.42) : '#8c8173')
    const lightTint = hexToRgb(kind === 'leather' ? mixHex(base, '#fff7f0', 0.5) : '#ffffff')
    const sc = makeCanvas(cw, ch)
    const lc = makeCanvas(cw, ch)
    const sx = sc.getContext('2d')!
    const lx = lc.getContext('2d')!
    const si = sx.createImageData(cw, ch)
    const li = lx.createImageData(cw, ch)
    for (let y = 0; y < ch; y++) {
      for (let q = 0; q < cw; q++) {
        const i = y * cw + q
        const hl = (dq: number, dy: number) => {
          const yy = clamp(y + dy, 0, ch - 1)
          const qq = clamp(q + dq, 0, cw - 1)
          return -soft[yy * cw + qq] * depth
        }
        const gx = (hl(1, 0) - hl(-1, 0)) * 0.5
        const gy = (hl(0, 1) - hl(0, -1)) * 0.5
        const len = Math.sqrt(gx * gx + gy * gy + 1)
        const delta = (-gx * L.x - gy * L.y + L.z) / len / L.z - 1
        const sa = clamp(Math.max(0, -delta) * 1.1 + cast[i] * 0.6 + soft[i] * floorK)
        const la = clamp(Math.max(0, delta) * 0.95)
        const o = i * 4
        si.data[o] = shadeTint[0]
        si.data[o + 1] = shadeTint[1]
        si.data[o + 2] = shadeTint[2]
        si.data[o + 3] = sa * 255
        li.data[o] = lightTint[0]
        li.data[o + 1] = lightTint[1]
        li.data[o + 2] = lightTint[2]
        li.data[o + 3] = la * 255
      }
    }
    sx.putImageData(si, 0, 0)
    lx.putImageData(li, 0, 0)
    return { pad, shade: sc, light: lc }
  })
}

/* ---------------------------------------------------------------- cursors */

/** macOS's green "copy" badge, shown while a file is dragged over a drop target. */
function copyBadge(ctx: Ctx, x: number, y: number, u: number) {
  ctx.save()
  ctx.translate(x + 17 * u, y + 30 * u)
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 3 * u
  ctx.shadowOffsetY = 1 * u
  ctx.fillStyle = '#2fb24c'
  ctx.beginPath()
  ctx.arc(0, 0, 8.5 * u, 0, TAU)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2 * u
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-4 * u, 0)
  ctx.lineTo(4 * u, 0)
  ctx.moveTo(0, -4 * u)
  ctx.lineTo(0, 4 * u)
  ctx.stroke()
  ctx.restore()
}

/** The hand tool's cursor, open or grabbing. (x, y) is the middle of the palm. */
function handCursor(ctx: Ctx, x: number, y: number, u: number, closed: boolean) {
  const k = u * 1.15
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.translate(-16, -18)
  const shapes = new Path2D()
  const tips = closed ? [11.5, 10.5, 11, 12] : [5, 3, 3.6, 6.4]
  const fx = [9.6, 13.7, 17.8, 21.9]
  fx.forEach((cx, i) => shapes.roundRect(cx - 2.2, tips[i], 4.4, 17 - tips[i], 2.2))
  shapes.roundRect(7.2, 13, 18.2, 15, 6)
  // Thumb.
  if (closed) shapes.roundRect(5.2, 16.5, 6, 4.6, 2.3)
  else {
    const t = new Path2D()
    t.roundRect(-2.2, -6.5, 4.4, 10, 2.2)
    const m = new DOMMatrix().translate(7.2, 19.5).rotate(-48)
    shapes.addPath(t, m)
  }
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 3
  ctx.shadowOffsetY = 1
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.stroke(shapes)
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#ffffff'
  ctx.fill(shapes)
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 0.9
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 3; i++) {
    const sx = (fx[i] + fx[i + 1]) / 2
    ctx.moveTo(sx, Math.max(tips[i], tips[i + 1]) + 2.6)
    ctx.lineTo(sx, closed ? 15 : 14.5)
  }
  ctx.stroke()
  ctx.restore()
}

/* ---------------------------------------------------------------- the frame */

/** A spring for the bite: fast in, a small overshoot as the sheet gives, then rest. */
function bite(dt: number): number {
  if (dt <= 0) return 0
  return 1 - Math.exp(-9 * dt) * Math.cos(14 * dt)
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const t = p * LOOP_SECONDS
  const letterpress = env.variant === 1
  const kind: Kind = letterpress ? 'paper' : 'leather'
  const base = letterpress ? PAPER : brandOf(env.logo, '#1d1d1d')
  const logo = env.logo

  // The camera. The hand tool drags the canvas a full frame to the left, lets go,
  // and it slides on; the sheet tiles every frame width, so the loop closes.
  const panE = ease.inOut(seg(t, T.pan[0], T.pan[1]))
  const pan = Math.round(-W * panE)
  const tile = sheet(W, H, u, base, kind)
  const ox = ((pan % W) + W) % W
  ctx.drawImage(tile, ox, 0)
  if (ox > 0) ctx.drawImage(tile, ox - W, 0)

  let box: Box | null = null
  let grab = { x: 0, y: 0 }
  if (logo) {
    const { w, h } = fitLogo(logo, W, H, 0.38, 0.64, 0.42)
    const b = centredBox(W, H, Math.round(w), Math.round(h), -18 * u)
    box = { x: Math.round(b.x), y: Math.round(b.y), w: b.w, h: b.h }
    grab = { x: box.x + box.w * 0.56, y: box.y + box.h * 0.58 }

    // The impression: present from the drop until the pan carries it off.
    const d = bite(t - T.drop)
    if (d > 0) {
      const imp = impression(logo, box.w, box.h, u, base, kind)
      const ix = box.x + pan
      if (ix + box.w + imp.pad > 0) {
        const a = clamp(d * 0.86)
        if (letterpress) {
          ctx.save()
          ctx.globalCompositeOperation = 'multiply'
          ctx.globalAlpha = clamp(d) * 0.94
          ctx.drawImage(logoAt(logo, box.w, box.h), ix, box.y)
          ctx.restore()
        }
        ctx.save()
        ctx.globalCompositeOperation = 'multiply'
        ctx.globalAlpha = a
        ctx.drawImage(imp.shade, ix - imp.pad, box.y - imp.pad)
        ctx.globalCompositeOperation = 'source-over'
        ctx.drawImage(imp.light, ix - imp.pad, box.y - imp.pad)
        ctx.restore()
      }
    }
  }

  ctx.drawImage(roomLight(W, H, kind), 0, 0)

  // Where the pointer is, and what it looks like.
  const park = { x: W * 0.78, y: H * 0.8 }
  let px = 0
  let py = 0
  let glyph: 'arrow' | 'drag' | 'open' | 'closed' | 'none' = 'none'
  let press = 0
  if (t < T.drop) {
    const e = ease.out(seg(t, T.enter[0], T.enter[1]))
    const from = { x: -(box ? box.w * 0.5 : 0) - 80 * u, y: H * 0.64 }
    px = lerp(from.x, grab.x, e)
    py = lerp(from.y, grab.y, e) - Math.sin(Math.PI * e) * 46 * u
    glyph = 'drag'
  } else if (t < T.hand) {
    const e = ease.inOut(seg(t, T.away[0], T.away[1]))
    px = lerp(grab.x, park.x, e)
    py = lerp(grab.y, park.y, e) + Math.sin(Math.PI * e) * 18 * u
    glyph = 'arrow'
    press = Math.sin(Math.PI * seg(t, T.click, T.click + 0.12))
  } else if (t < T.select) {
    const held = Math.min(t, T.release)
    const e = ease.inOut(seg(held, T.pan[0], T.pan[1]))
    px = park.x - W * e
    py = park.y
    glyph = t >= T.grab && t < T.release ? 'closed' : 'open'
  } else {
    const e0 = ease.inOut(seg(T.release, T.pan[0], T.pan[1]))
    const from = { x: park.x - W * e0, y: park.y }
    const e = ease.inOut(seg(t, T.exit[0], T.exit[1]))
    px = lerp(from.x, -60 * u, e)
    py = lerp(from.y, H * 0.7, e)
    glyph = t < T.exit[1] ? 'arrow' : 'none'
  }

  // The dragged file: the logo itself, see-through, lifted off the canvas. It
  // settles as the button is released, then its colour gives way to the impression.
  if (logo && box) {
    const fade = 1 - ease.out(seg(t, T.drop, T.drop + 0.24))
    if (fade > 0) {
      const lift = 1 - ease.inOut(seg(t, T.lower[0], T.lower[1]))
      const gx = px - (grab.x - box.x)
      const gy = py - (grab.y - box.y)
      ctx.save()
      ctx.globalAlpha = 0.72 * fade
      ctx.shadowColor = `rgba(0,0,0,${0.22 * lift})`
      ctx.shadowBlur = 22 * u * lift
      ctx.shadowOffsetY = 12 * u * lift
      const s = 1 + 0.015 * lift
      ctx.translate(gx + box.w / 2, gy + box.h / 2)
      ctx.scale(s, s)
      ctx.drawImage(logoAt(logo, box.w, box.h), -box.w / 2, -box.h / 2)
      ctx.restore()
    }
    // tldraw selects what was dropped; a click on empty canvas clears it.
    if (t >= T.drop && t < T.click) selection(ctx, box, u)
  }

  // tldraw's interface. It doesn't move: it's the editor, and the canvas moves under it.
  pageMenu(ctx, 16 * u, 16 * u, u)
  toolbar(ctx, W / 2, H - 14 * u, u, t >= T.hand && t < T.select ? TOOL.hand : TOOL.select)
  madeWith(ctx, W - 18 * u, H - 18 * u, u)

  if (glyph === 'drag') {
    cursor(ctx, px, py, u)
    copyBadge(ctx, px, py, u)
  } else if (glyph === 'arrow') cursor(ctx, px, py, u, '#111', undefined, press)
  else if (glyph === 'open' || glyph === 'closed') handCursor(ctx, px, py, u, glyph === 'closed')
}
