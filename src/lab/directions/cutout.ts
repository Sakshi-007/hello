import {
  brandOf,
  centredBox,
  clamp,
  cursor,
  ease,
  fitLogo,
  idOf,
  lerp,
  logoCoverage,
  logoOutline,
  logoTinted,
  memo,
  mixHex,
  rng,
  roundRect,
  scratchCanvas,
  seg,
  strokePath,
  TAU,
  TL_COLOURS,
  tldrawCanvas,
  type Ctx,
  type Direction,
  type Env,
  type Pt,
} from '../kit'

/**
 * "tldraw cutouts in there": the logo is a window. Through it you see a busy
 * tldraw canvas (notes, arrows, scribbles, cursors) drifting past. It opens on
 * the canvas full screen, and pulls back until the canvas is only visible
 * inside the customer's logo.
 */
export const cutout: Direction = {
  id: 'cutout',
  title: 'Cutout: a tldraw canvas inside the logo',
  note: 'moving dots, ltdraw cutouts in there',
  idea: 'Opens inside a busy tldraw canvas: notes, arrows, scribbles, other people’s cursors. The camera pulls back and the canvas turns out to be inside the customer’s logo.',
  variants: ['On black', 'On the brand colour', 'On paper'],
  // Was one of the final three (5 Dec); Sakshi swapped it for her "Snap open" on 6 Dec. Still playable.
  draw,
}

interface Shape {
  kind: 'note' | 'geo' | 'scribble' | 'arrow' | 'text'
  x: number
  y: number
  w: number
  h: number
  color: string
  path?: Path2D
  text?: string
  rot: number
}

const WORDS = ['ship it', 'v2?', 'hello!', 'flows', 'agents', 'ideas', 'todo', 'yes!!', 'map', 'draft', 'try this', 'wip']

function wobblyPoly(pts: [number, number][], r: () => number, closed = true): Pt[] {
  const out: Pt[] = []
  const all = closed ? [...pts, pts[0], pts[1]] : pts
  for (let i = 0; i < all.length - 1; i++) {
    const [x0, y0] = all[i]
    const [x1, y1] = all[i + 1]
    const n = 8
    for (let k = 0; k < n; k++) {
      const t = k / n
      out.push([lerp(x0, x1, t) + (r() - 0.5) * 2.5, lerp(y0, y1, t) + (r() - 0.5) * 2.5])
    }
  }
  return out
}

/** A world of tldraw shapes, in 1080-units, seeded by the customer's name. */
function world(seed: number): Shape[] {
  return memo(`cut-world:${seed}`, () => {
    const r = rng(seed)
    const shapes: Shape[] = []
    const placed: { x: number; y: number; w: number; h: number }[] = []
    const free = (x: number, y: number, w: number, h: number) =>
      placed.every((b) => x + w + 18 < b.x || b.x + b.w + 18 < x || y + h + 18 < b.y || b.y + b.h + 18 < y)
    const WW = 3400
    const WH = 2000
    let tries = 0
    while (shapes.length < 170 && tries++ < 8000) {
      const k = r()
      const kind: Shape['kind'] = k < 0.32 ? 'note' : k < 0.62 ? 'geo' : k < 0.8 ? 'scribble' : k < 0.9 ? 'text' : 'arrow'
      const w = kind === 'note' ? 200 : kind === 'text' ? 220 : 140 + r() * 220
      const h = kind === 'note' ? 200 : kind === 'text' ? 60 : 110 + r() * 160
      const x = r() * WW - WW / 2
      const y = r() * WH - WH / 2
      if (!free(x, y, w, h)) continue
      placed.push({ x, y, w, h })
      const color = TL_COLOURS[Math.floor(r() * TL_COLOURS.length)]
      const s: Shape = { kind, x, y, w, h, color, rot: (r() - 0.5) * 0.08 }
      if (kind === 'geo') {
        const g = r()
        let pts: [number, number][]
        if (g < 0.4) pts = [[0, 0], [w, 0], [w, h], [0, h]]
        else if (g < 0.7) pts = Array.from({ length: 24 }, (_, i) => [w / 2 + (Math.cos((i / 24) * TAU) * w) / 2, h / 2 + (Math.sin((i / 24) * TAU) * h) / 2])
        else if (g < 0.85) pts = [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]
        else pts = [[w / 2, 0], [w, h], [0, h]]
        s.path = strokePath(wobblyPoly(pts, r), 5, { thinning: 0.15, taper: 0, simulate: false })
      } else if (kind === 'scribble') {
        const pts: Pt[] = []
        let px = 0
        let py = h / 2
        for (let i = 0; i < 40; i++) {
          px += w / 40
          py = h / 2 + Math.sin(i * 0.7 + r() * 0.6) * h * 0.35
          pts.push([px, py])
        }
        s.path = strokePath(pts, 7, { thinning: 0.5 })
      } else if (kind === 'arrow') {
        const pts: Pt[] = []
        const bend = (r() - 0.5) * h
        for (let i = 0; i <= 30; i++) {
          const t = i / 30
          pts.push([t * w, h / 2 + Math.sin(t * Math.PI) * bend])
        }
        const end = pts[pts.length - 1] as [number, number]
        const head: Pt[] = [[end[0] - 22, end[1] - 14], end, [end[0] - 22, end[1] + 14]]
        const p = strokePath(pts, 5, { thinning: 0.1, taper: 0 })
        p.addPath(strokePath(head, 5, { thinning: 0.1, taper: 0 }))
        s.path = p
      } else {
        s.text = WORDS[Math.floor(r() * WORDS.length)]
      }
      shapes.push(s)
    }
    return shapes
  })
}

function drawWorld(ctx: Ctx, W: number, H: number, u: number, camX: number, camY: number, zoom: number, p: number, seed: number) {
  const k = u * zoom
  tldrawCanvas(ctx, W, H, k, -camX * k + W / 2, -camY * k + H / 2, 34)
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.scale(k, k)
  ctx.translate(-camX, -camY)
  const vw = W / k / 2 + 300
  const vh = H / k / 2 + 300
  for (const s of world(seed)) {
    if (s.x > camX + vw || s.x + s.w < camX - vw || s.y > camY + vh || s.y + s.h < camY - vh) continue
    ctx.save()
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2)
    ctx.rotate(s.rot)
    ctx.translate(-s.w / 2, -s.h / 2)
    if (s.kind === 'note') {
      ctx.shadowColor = 'rgba(0,0,0,0.14)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 3
      ctx.fillStyle = mixHex(s.color, '#ffffff', 0.45)
      roundRect(ctx, 0, 0, s.w, s.h, 6)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.fillStyle = '#1d1d1d'
      ctx.font = `600 30px 'Shantell Sans', cursive`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(s.text ?? WORDS[(Math.abs(Math.floor(s.x)) >> 3) % WORDS.length], s.w / 2, s.h / 2)
    } else if (s.kind === 'text') {
      ctx.fillStyle = s.color
      ctx.font = `600 44px 'Shantell Sans', cursive`
      ctx.textBaseline = 'middle'
      ctx.fillText(s.text!, 0, s.h / 2)
    } else if (s.path) {
      ctx.fillStyle = s.color
      ctx.fill(s.path)
    }
    ctx.restore()
  }
  ctx.restore()

  // Collaborators' cursors, wandering.
  const names = ['mitja', 'lu', 'steve', 'orion']
  names.forEach((n, i) => {
    const a = TAU * p + i * 1.7
    const wx = camX + Math.cos(a * (i % 2 ? 1 : -1) + i) * (260 + i * 90)
    const wy = camY + Math.sin(a + i * 0.6) * (180 + i * 50)
    const sx = W / 2 + (wx - camX) * k
    const sy = H / 2 + (wy - camY) * k
    cursor(ctx, sx, sy, Math.max(k, 0.85 * u), TL_COLOURS[(i * 3 + 1) % TL_COLOURS.length], n)
  })
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const v = env.variant
  const logo = env.logo
  const field = v === 0 ? '#0c0c0d' : v === 1 ? brandOf(logo, '#1d1d1d') : '#efebe2'

  // The camera drifts across the canvas the whole time (a closed loop, so it repeats).
  const camX = Math.cos(TAU * p) * 520
  const camY = Math.sin(TAU * p) * 220
  const [scene, sx] = scratchCanvas('cut-scene', W, H)
  // Opening: close on the canvas. Pulled back: a touch smaller.
  const open = ease.inOut(seg(p, 0.1, 0.42)) * (1 - ease.inOut(seg(p, 0.84, 0.99)))
  drawWorld(sx, W, H, u, camX, camY, lerp(1.1, 0.42, open), p, env.seed)

  if (!logo) {
    ctx.drawImage(scene, 0, 0)
    return
  }

  const { w, h } = fitLogo(logo, W, H, 0.56, 0.84, 0.62)
  const b = centredBox(W, H, w, h)
  // Zoom about the most solid part of the logo, so it opens filled with canvas.
  const anchor = memo(`cut-anchor:${idOf(logo)}`, () => {
    const cv = logoCoverage(logo, 48, Math.max(4, Math.round((48 * logo.height) / logo.width)))
    let best = 0
    let bi = 0
    for (let r = 1; r < cv.rows - 1; r++) {
      for (let q = 1; q < cv.cols - 1; q++) {
        let s = 0
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += cv.a[(r + j) * cv.cols + q + i]
        if (s > best) {
          best = s
          bi = r * cv.cols + q
        }
      }
    }
    return { ax: ((bi % cv.cols) + 0.5) / cv.cols, ay: (Math.floor(bi / cv.cols) + 0.5) / cv.rows }
  })
  const zMax = Math.max(W, H) / Math.min(w / 8, h / 2.2)
  const z = Math.exp(lerp(Math.log(zMax), 0, open))
  const px = lerp(W / 2, b.x + anchor.ax * b.w, open)
  const py = lerp(H / 2, b.y + anchor.ay * b.h, open)
  const bx = px - anchor.ax * b.w * z
  const by = py - anchor.ay * b.h * z

  ctx.fillStyle = field
  ctx.fillRect(0, 0, W, H)
  // Keep the canvas only where the logo is.
  sx.globalCompositeOperation = 'destination-in'
  sx.imageSmoothingQuality = 'high'
  sx.drawImage(logoTinted(logo, w, h, '#000'), bx, by, b.w * z, b.h * z)
  sx.globalCompositeOperation = 'source-over'
  ctx.drawImage(scene, 0, 0)
  if (v === 2) {
    // On paper, white canvas needs a hairline edge to read as a window.
    const ol = logoOutline(logo, w, h, '#1d1d1d', 1.6 * u)
    const pad = (ol.width - Math.round(w)) / 2
    ctx.drawImage(ol, bx - pad * z, by - pad * z, ol.width * z, ol.height * z)
  }

  // Sign-off, once pulled back.
  const so = clamp(open * 2 - 1)
  if (so > 0) {
    ctx.save()
    ctx.globalAlpha = so
    ctx.fillStyle = v === 2 ? '#1d1d1d' : '#ffffff'
    ctx.font = `500 ${18 * u}px Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`${env.name} is building with tldraw`, W / 2, H - 46 * u)
    ctx.restore()
  }
}

