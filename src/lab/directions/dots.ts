import {
  centredBox,
  clamp,
  ease,
  fitLogo,
  idOf,
  logoAt,
  logoCoverage,
  madeWith,
  memo,
  mixHex,
  seg,
  smooth,
  TAU,
  TL,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'

/**
 * "moving dots": tldraw's own dot grid is the material. A ripple runs out from the
 * middle; dots inside the logo swell and take its colours, dots outside are
 * nudged and settle. The logo is made of the canvas itself.
 */
export const dots: Direction = {
  id: 'dots',
  title: 'Moving dots: the grid becomes the logo',
  note: 'moving dots, ltdraw cutouts in there',
  idea: 'tldraw’s dot grid, nothing else. A ripple runs out from the middle: dots inside the logo swell and take its colours, dots outside get nudged and settle back.',
  variants: ['Brand colours', 'All ink', 'Dots, then the crisp logo'],
  draw,
}

interface Field {
  xs: Float32Array
  ys: Float32Array
  cov: Float32Array
  col: string[]
  dist: Float32Array
  maxDist: number
  s: number
}

function field(W: number, H: number, logoKey: number, build: () => Field): Field {
  return memo(`dots:${W}:${H}:${logoKey}`, build)
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  ctx.fillStyle = TL.canvas
  ctx.fillRect(0, 0, W, H)
  const logo = env.logo
  const v = env.variant
  const s = 15 * u
  const cx = W / 2
  const cy = H / 2

  const f = field(W, H, idOf(logo), () => {
    const cols = Math.ceil(W / s) + 1
    const rows = Math.ceil(H / s) + 1
    const n = cols * rows
    const xs = new Float32Array(n)
    const ys = new Float32Array(n)
    const cov = new Float32Array(n)
    const dist = new Float32Array(n)
    const col: string[] = new Array(n).fill(TL.black)
    const ox = (W - (cols - 1) * s) / 2
    const oy = (H - (rows - 1) * s) / 2
    let box = { x: 0, y: 0, w: 0, h: 0 }
    let cv: ReturnType<typeof logoCoverage> | null = null
    if (logo) {
      const { w, h } = fitLogo(logo, W, H, 0.5, 0.78, 0.5)
      box = centredBox(W, H, w, h)
      cv = logoCoverage(logo, Math.round(w / s), Math.round(h / s))
    }
    let maxDist = 0
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const i = r * cols + q
        const x = ox + q * s
        const y = oy + r * s
        xs[i] = x
        ys[i] = y
        const d = Math.hypot(x - cx, (y - cy) * 1.15)
        dist[i] = d
        maxDist = Math.max(maxDist, d)
        if (cv) {
          const gx = Math.floor(((x - box.x) / box.w) * cv.cols)
          const gy = Math.floor(((y - box.y) / box.h) * cv.rows)
          if (gx >= 0 && gy >= 0 && gx < cv.cols && gy < cv.rows) {
            cov[i] = cv.a[gy * cv.cols + gx]
            col[i] = cv.color[gy * cv.cols + gx]
          }
        }
      }
    }
    return { xs, ys, cov, col, dist, maxDist, s }
  })

  // Ripple out, hold, ripple back in.
  const outT = ease.inOut(seg(p, 0.08, 0.42))
  const inT = ease.inOut(seg(p, 0.84, 0.99))
  const front = outT * (f.maxDist + 200 * u) - inT * (f.maxDist + 200 * u)
  const band = 160 * u
  const r0 = 1.35 * u
  const rMax = s * 0.56
  const crisp = v === 2 ? ease.inOut(seg(p, 0.5, 0.62)) * (1 - ease.inOut(seg(p, 0.8, 0.88))) : 0

  // Group by colour so each colour is one path (fast).
  const paths = new Map<string, Path2D>()
  const add = (c: string, x: number, y: number, r: number) => {
    let path = paths.get(c)
    if (!path) {
      path = new Path2D()
      paths.set(c, path)
    }
    path.moveTo(x + r, y)
    path.arc(x, y, r, 0, TAU)
  }
  const grey = '#d0d3d8'
  for (let i = 0; i < f.xs.length; i++) {
    const d = f.dist[i]
    // How far the wave has passed this dot: 0 before, 1 well after.
    const t = smooth(clamp((front - d) / band + 0.5))
    const pulse = Math.exp(-Math.pow((front - d) / (band * 0.6), 2)) * (front > 0 ? 1 : 0)
    const c = f.cov[i] * (1 - crisp)
    let x = f.xs[i]
    let y = f.ys[i]
    if (pulse > 0.01) {
      const ang = Math.atan2(y - cy, x - cx)
      const push = pulse * 7 * u * (1 - c)
      x += Math.cos(ang) * push
      y += Math.sin(ang) * push
    }
    const r = r0 + (rMax * Math.sqrt(c) - r0) * t + pulse * 1.2 * u * (1 - c)
    let colour = grey
    if (c > 0.1 && t > 0.02) {
      const target = v === 1 ? TL.black : f.col[i]
      colour = t > 0.9 ? target : mixHex(grey, target, Math.round(t * 6) / 6)
    }
    add(colour, x, y, Math.max(0.6 * u, r))
  }
  for (const [c, path] of paths) {
    ctx.fillStyle = c
    ctx.fill(path)
  }

  if (logo && crisp > 0) {
    const { w, h } = fitLogo(logo, W, H, 0.5, 0.78, 0.5)
    const b = centredBox(W, H, w, h)
    ctx.save()
    ctx.globalAlpha = crisp
    ctx.drawImage(logoAt(logo, w, h), b.x, b.y)
    ctx.restore()
  }

  madeWith(ctx, W - 18 * u, H - 18 * u, u, ease.out(seg(p, 0.35, 0.45)) * (1 - seg(p, 0.86, 0.92)))
}
