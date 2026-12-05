import {
  centredBox,
  clamp,
  drawCover,
  ease,
  fbm,
  fitLogo,
  idOf,
  lerp,
  logoTinted,
  makeCanvas,
  memo,
  paperTexture,
  rng,
  scratchCanvas,
  seg,
  smooth,
  spacedText,
  strokePath,
  TAU,
  type Box,
  type Ctx,
  type Direction,
  type Env,
  type Pt,
} from '../kit'

/**
 * "human / handmade but technical": a cyanotype, made the real way. The sheet is
 * coated (yellow-green), objects are laid on it (the customer's logo cut from
 * card, and tldraw's tools as a photogram), the sun exposes it, the objects lift,
 * and a wash sweeps across turning it Prussian blue. The logo is left razor
 * sharp in white; white hairlines and type are drawn on last.
 */
export const cyanotype: Direction = {
  id: 'cyanotype',
  title: 'Cyanotype: exposed, then washed',
  note: 'human / handmade but technical',
  idea: 'A real cyanotype process in eight seconds. Objects are laid on yellow-green coated paper: the logo cut from card, plus tldraw’s tools (pencil, cursor, sticky note). The sun exposes the sheet, the objects lift, and a wash turns it Prussian blue. The logo stays razor sharp in white, with hairlines and type on top.',
  combines: 'Hairline on canvas (the white construction lines); halftone photo in variant 2',
  variants: ['tldraw tools photogram', 'Halftone photo', 'Logo only'],
  draw,
}

const UNEXPOSED = '#cdd08b'
const EXPOSED = '#5e7176'

interface Geo {
  coat: Box
  logo: Box
  tape: Box
}

function geometry(W: number, H: number, env: Env): Geo {
  const u = Math.min(W, H) / 1080
  const mx = Math.max(60 * u, W * 0.06)
  const my = Math.max(60 * u, H * 0.08)
  const coat = { x: mx, y: my, w: W - mx * 2, h: H - my * 2 }
  let logo = centredBox(W, H, 0, 0)
  if (env.logo) {
    const { w, h } = fitLogo(env.logo, W, H, 0.36, 0.6, 0.4)
    logo = centredBox(W, H, w, h)
  }
  const tp = 56 * u
  const tape = { x: logo.x - tp * 1.6, y: logo.y - tp, w: logo.w + tp * 3.2, h: logo.h + tp * 2 }
  return { coat, logo, tape }
}

/** The brushed coating: a rectangle whose edges are dry-brush strokes. */
function coatMask(W: number, H: number, c: Box, seed: number): HTMLCanvasElement {
  return memo(`cy-coat:${W}:${H}:${seed}`, () => {
    const k = 2
    const w = Math.ceil(W / k)
    const h = Math.ceil(H / k)
    const cv = makeCanvas(w, h)
    const x = cv.getContext('2d', { willReadFrequently: true })!
    const img = x.createImageData(w, h)
    const n = fbm(seed, 3)
    const u = Math.min(W, H) / 1080
    const amp = 46 * u
    for (let y = 0; y < h; y++) {
      for (let q = 0; q < w; q++) {
        const px = q * k
        const py = y * k
        const dx = Math.min(px - c.x, c.x + c.w - px)
        const dy = Math.min(py - c.y, c.y + c.h - py)
        // Horizontal brush: streaks run along x, so edges on the left and right are bristly.
        const streak = n(px / (420 * u), py / (16 * u)) * 0.7 + n(px / (900 * u), py / (60 * u)) * 0.3
        const rough = n(px / (60 * u), py / (60 * u))
        const d = Math.min(dx + (streak - 0.5) * amp * 2, dy + (rough - 0.5) * amp * 0.8)
        const a = smooth(clamp(d / (5 * u) + 0.5))
        img.data[(y * w + q) * 4 + 3] = a * 255
      }
    }
    x.putImageData(img, 0, 0)
    const out = makeCanvas(W, H)
    out.getContext('2d')!.drawImage(cv, 0, 0, W, H)
    return out
  })
}

/** Prussian blue with brush streaks and mottling. */
function blueField(W: number, H: number, seed: number): HTMLCanvasElement {
  return memo(`cy-blue:${W}:${H}:${seed}`, () => {
    const k = 2
    const w = Math.ceil(W / k)
    const h = Math.ceil(H / k)
    const cv = makeCanvas(w, h)
    const x = cv.getContext('2d', { willReadFrequently: true })!
    const img = x.createImageData(w, h)
    const n = fbm(seed + 3, 4)
    const u = Math.min(W, H) / 1080
    const deep = [12, 44, 104]
    const light = [36, 92, 172]
    for (let y = 0; y < h; y++) {
      for (let q = 0; q < w; q++) {
        const px = q * k
        const py = y * k
        const t = clamp(n(px / (700 * u), py / (40 * u)) * 0.35 + n(px / (160 * u), py / (160 * u)) * 0.75 - 0.22)
        const o = (y * w + q) * 4
        img.data[o] = lerp(deep[0], light[0], t)
        img.data[o + 1] = lerp(deep[1], light[1], t)
        img.data[o + 2] = lerp(deep[2], light[2], t)
        img.data[o + 3] = 255
      }
    }
    x.putImageData(img, 0, 0)
    const out = makeCanvas(W, H)
    out.getContext('2d')!.drawImage(cv, 0, 0, W, H)
    return out
  })
}

/** tldraw's tools as photogram objects: paths in page space. */
function tools(W: number, H: number, g: Geo, seed: number): { path: Path2D; blur: number }[] {
  const u = Math.min(W, H) / 1080
  const r = rng(seed)
  const out: { path: Path2D; blur: number }[] = []
  const place = (build: (p: Path2D) => void, x: number, y: number, rot: number, blur: number) => {
    const local = new Path2D()
    build(local)
    const m = new DOMMatrix().translateSelf(x, y).rotateSelf((rot * 180) / Math.PI).scaleSelf(u, u)
    const p = new Path2D()
    p.addPath(local, m)
    out.push({ path: p, blur })
  }
  const c = g.coat
  // Pencil: hexagonal body, ferrule, cone.
  place(
    (p) => {
      p.rect(-330, -22, 520, 44)
      p.rect(190, -24, 46, 48)
      p.moveTo(-330, -22)
      p.lineTo(-420, 0)
      p.lineTo(-330, 22)
      p.closePath()
    },
    c.x + c.w * 0.2 + (r() - 0.5) * 40 * u,
    c.y + c.h * 0.84,
    -0.18 + (r() - 0.5) * 0.1,
    5,
  )
  // A giant cursor.
  place(
    (p) => {
      p.moveTo(0, 0)
      p.lineTo(0, 26)
      p.lineTo(6.5, 20)
      p.lineTo(11, 30)
      p.lineTo(15.5, 28)
      p.lineTo(11, 18.5)
      p.lineTo(19.5, 18.5)
      p.closePath()
      const k = new Path2D()
      k.addPath(p, new DOMMatrix().scaleSelf(9, 9))
      p.addPath(k)
    },
    c.x + c.w * 0.83,
    c.y + c.h * 0.05,
    0.12 + (r() - 0.5) * 0.2,
    7,
  )
  // A sticky note, half off the coating.
  place((p) => p.rect(-115, -115, 230, 230), c.x + c.w * 0.04, c.y + c.h * 0.12, 0.2 + r() * 0.2, 9)
  // A hand-drawn tldraw arrow.
  const pts: Pt[] = []
  for (let i = 0; i <= 30; i++) {
    const t = i / 30
    pts.push([t * 360, Math.sin(t * Math.PI) * -110])
  }
  const arrow = strokePath(pts, 26, { thinning: 0.2, taper: 0 })
  arrow.addPath(strokePath([[300, -60], [360, 0], [282, 22]], 26, { thinning: 0.2, taper: 0 }))
  place((p) => p.addPath(arrow), c.x + c.w * 0.74, c.y + c.h * 0.86, -0.35 + (r() - 0.5) * 0.2, 4)
  return out
}

/** White where the coating was shaded: soft for tools (not in contact), razor sharp for the logo. */
function shadeMask(W: number, H: number, g: Geo, env: Env): HTMLCanvasElement {
  return memo(`cy-shade:${W}:${H}:${idOf(env.logo)}:${env.variant}:${env.seed}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    const u = Math.min(W, H) / 1080
    x.fillStyle = '#fff'
    if (env.variant === 0) {
      for (const t of tools(W, H, g, env.seed)) {
        x.filter = `blur(${t.blur * u}px)`
        x.globalAlpha = 0.92
        x.fill(t.path)
      }
      x.filter = 'none'
      x.globalAlpha = 1
    }
    if (env.logo) x.drawImage(logoTinted(env.logo, g.logo.w, g.logo.h, '#fff'), g.logo.x, g.logo.y)
    return c
  })
}

/** The finished, washed print: blue, with paper showing where light didn't reach. */
function washed(W: number, H: number, g: Geo, env: Env): HTMLCanvasElement {
  return memo(`cy-washed:${W}:${H}:${idOf(env.logo)}:${env.variant}:${env.seed}:${idOf(env.photo)}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    x.drawImage(blueField(W, H, env.seed), 0, 0)
    const u = Math.min(W, H) / 1080
    if (env.variant === 1 && env.photo) {
      // Halftone of the photo: pale dots, bigger where the photo is bright.
      const s = 9 * u
      const cols = Math.ceil(g.coat.w / s)
      const rows = Math.ceil(g.coat.h / s)
      const sm = makeCanvas(cols, rows)
      const sx = sm.getContext('2d', { willReadFrequently: true })!
      drawCover(sx, env.photo, { x: 0, y: 0, w: cols, h: rows }, 1.05, 0.5, 0.42)
      const d = sx.getImageData(0, 0, cols, rows).data
      x.fillStyle = 'rgba(236,243,250,0.9)'
      x.beginPath()
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const o = (r * cols + q) * 4
          const l = (0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]) / 255
          const rad = s * 0.62 * Math.pow(l, 1.3)
          if (rad < 0.4 * u) continue
          const px = g.coat.x + q * s + (r % 2 ? s / 2 : 0)
          const py = g.coat.y + r * s
          x.moveTo(px + rad, py)
          x.arc(px, py, rad, 0, TAU)
        }
      }
      x.fill()
      // The masking tape kept a clean blue panel for the logo.
      x.save()
      x.beginPath()
      x.rect(g.tape.x, g.tape.y, g.tape.w, g.tape.h)
      x.clip()
      x.drawImage(blueField(W, H, env.seed), 0, 0)
      x.restore()
    }
    x.globalCompositeOperation = 'destination-out'
    x.drawImage(shadeMask(W, H, g, env), 0, 0)
    return c
  })
}

function darkObjects(W: number, H: number, g: Geo, env: Env): HTMLCanvasElement {
  return memo(`cy-obj:${W}:${H}:${idOf(env.logo)}:${env.variant}:${env.seed}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    x.fillStyle = '#1c1b19'
    if (env.variant === 0) for (const t of tools(W, H, g, env.seed)) x.fill(t.path)
    if (env.logo) x.drawImage(logoTinted(env.logo, g.logo.w, g.logo.h, '#1c1b19'), g.logo.x, g.logo.y)
    if (env.variant === 1) {
      x.globalAlpha = 0.9
      x.fillStyle = '#d9c79a'
      x.fillRect(g.tape.x, g.tape.y, g.tape.w, 14 * (Math.min(W, H) / 1080))
    }
    return c
  })
}

function hairlines(ctx: Ctx, W: number, H: number, g: Geo, t: number, env: Env) {
  if (t <= 0) return
  const u = Math.min(W, H) / 1080
  ctx.save()
  ctx.strokeStyle = 'rgba(240,246,252,0.85)'
  ctx.fillStyle = 'rgba(240,246,252,0.92)'
  ctx.lineWidth = Math.max(1, 1.1 * u)
  const L = g.logo
  const c = g.coat
  const ins = 34 * u
  const grow = ease.inOut(clamp(t * 1.4))
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(lerp(x0, x1, grow), lerp(y0, y1, grow))
    ctx.stroke()
  }
  // Construction lines from the logo's edges out to the coating.
  if (env.logo) line(L.x - 18 * u, L.y, c.x + ins, L.y)
  if (env.logo) {
    line(L.x + L.w + 18 * u, L.y + L.h, c.x + c.w - ins, L.y + L.h)
    line(L.x, L.y - 18 * u, L.x, c.y + ins)
    line(L.x + L.w, L.y + L.h + 18 * u, L.x + L.w, c.y + c.h - ins)
  }
  // Registration mark.
  const rx = c.x + ins + 26 * u
  const ry = c.y + ins + 26 * u
  ctx.globalAlpha = clamp(t * 2)
  ctx.beginPath()
  ctx.arc(rx, ry, 14 * u, 0, TAU)
  ctx.moveTo(rx - 24 * u, ry)
  ctx.lineTo(rx + 24 * u, ry)
  ctx.moveTo(rx, ry - 24 * u)
  ctx.lineTo(rx, ry + 24 * u)
  ctx.stroke()
  // Type.
  const ty = clamp((t - 0.3) * 2)
  if (ty > 0) {
    ctx.globalAlpha = ty
    ctx.font = `500 ${13 * u}px 'IBM Plex Mono', monospace`
    ctx.textBaseline = 'alphabetic'
    spacedText(ctx, `TLDRAW × ${env.name.toUpperCase()}`, rx + 40 * u, ry + 5 * u, 2.4 * u)
    const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '.')
    const right = `CYANOTYPE · 12 MIN · ${date}`
    const w = ctx.measureText(right).width + right.length * 2.4 * u
    spacedText(ctx, right, c.x + c.w - ins - w, c.y + c.h - ins, 2.4 * u)
    if (env.logo) spacedText(ctx, 'FIG. 1', L.x, L.y + L.h + 40 * u, 2.4 * u)
  }
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const g = geometry(W, H, env)
  const paper = paperTexture(W, H, '#f2eee4', 21, 1.2)
  ctx.drawImage(paper, 0, 0)
  const mask = coatMask(W, H, g.coat, env.seed % 97)

  const layIn = ease.out(seg(p, 0.03, 0.12))
  const expose = ease.inOut(seg(p, 0.12, 0.34))
  const lift = ease.inOut(seg(p, 0.32, 0.4))
  const wash = ease.inOut(seg(p, 0.38, 0.56))
  const lines = seg(p, 0.55, 0.7)
  const reset = ease.inOut(seg(p, 0.86, 0.99))

  // The coating, as the light and the water change it.
  const [coat, cx] = scratchCanvas('cy-coat', W, H)
  cx.fillStyle = UNEXPOSED
  cx.fillRect(0, 0, W, H)
  if (expose > 0) {
    const [ex, exx] = scratchCanvas('cy-exp', W, H)
    exx.fillStyle = EXPOSED
    exx.fillRect(0, 0, W, H)
    exx.globalCompositeOperation = 'destination-out'
    exx.drawImage(shadeMask(W, H, g, env), 0, 0)
    cx.globalAlpha = expose
    cx.drawImage(ex, 0, 0)
    cx.globalAlpha = 1
  }
  if (wash > 0) {
    // A wavy wet front sweeps left to right.
    const front = lerp(-0.15 * W, 1.15 * W, wash)
    const path = new Path2D()
    path.moveTo(-10, -10)
    const steps = 40
    for (let i = 0; i <= steps; i++) {
      const y = (i / steps) * (H + 20) - 10
      const x = front + Math.sin(y / (70 * u) + p * 20) * 26 * u + Math.sin(y / (23 * u)) * 9 * u
      path.lineTo(x, y)
    }
    path.lineTo(-10, H + 10)
    path.closePath()
    cx.save()
    cx.clip(path)
    cx.clearRect(0, 0, W, H)
    cx.drawImage(washed(W, H, g, env), 0, 0)
    cx.restore()
    if (wash < 1) {
      // The wet edge catches the light.
      const gr = cx.createLinearGradient(front - 120 * u, 0, front + 10 * u, 0)
      gr.addColorStop(0, 'rgba(255,255,255,0)')
      gr.addColorStop(0.85, 'rgba(255,255,255,0.28)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      cx.globalCompositeOperation = 'source-atop'
      cx.fillStyle = gr
      cx.fillRect(front - 120 * u, 0, 140 * u, H)
      cx.globalCompositeOperation = 'source-over'
    }
  }
  // The paper's tooth shows through the coating.
  cx.globalCompositeOperation = 'multiply'
  cx.globalAlpha = 0.7
  cx.drawImage(paper, 0, 0)
  cx.globalAlpha = 1
  cx.globalCompositeOperation = 'destination-in'
  cx.drawImage(mask, 0, 0)
  cx.globalCompositeOperation = 'source-over'
  ctx.drawImage(coat, 0, 0)

  // The objects on the sheet: laid down, then lifted off before the wash.
  const present = layIn * (1 - lift)
  if (present > 0.001) {
    ctx.save()
    ctx.globalAlpha = present
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = (6 + lift * 30) * u
    ctx.shadowOffsetY = (4 + lift * 24) * u
    const k = 1 + lift * 0.03 + (1 - layIn) * 0.04
    ctx.translate(W / 2, H / 2)
    ctx.scale(k, k)
    ctx.translate(-W / 2, -H / 2 - lift * 20 * u)
    ctx.drawImage(darkObjects(W, H, g, env), 0, 0)
    ctx.restore()
  }

  hairlines(ctx, W, H, g, lines * (1 - reset), env)

  // Back to a fresh coated sheet for the loop.
  if (reset > 0) {
    ctx.save()
    ctx.globalAlpha = reset
    ctx.drawImage(paper, 0, 0)
    const [fresh, fx] = scratchCanvas('cy-fresh', W, H)
    fx.fillStyle = UNEXPOSED
    fx.fillRect(0, 0, W, H)
    fx.globalCompositeOperation = 'destination-in'
    fx.drawImage(mask, 0, 0)
    ctx.drawImage(fresh, 0, 0)
    ctx.restore()
  }
}
