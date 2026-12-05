import {
  brandOf,
  centredBox,
  clamp,
  drawCover,
  ease,
  fitLogo,
  hexToRgb,
  idOf,
  lerp,
  logoTinted,
  makeCanvas,
  memo,
  paperTexture,
  rng,
  seg,
  spacedText,
  TAU,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'

/**
 * "human / handmade but technical": a two-colour risograph. Two drums pass, one
 * ink each, slightly out of register; the inks are translucent so they
 * overprint. The customer's brand colour is matched to the nearest real riso ink.
 */
export const riso: Direction = {
  id: 'riso',
  title: 'Riso print: two inks, two passes',
  note: 'human / handmade but technical',
  idea: 'A two-colour risograph printed in front of you. One pass per ink, slightly out of register, with grain and overprint where the inks cross. The brand colour is matched to the nearest real riso ink.',
  combines: 'Riso pink + blue, the Wave poster, the halftone hand',
  variants: ['Fluo pink + blue, photo', 'Brand ink + blue, photo', 'Big “hello” type'],
  draw,
}

/** A selection of real riso inks. */
const INKS: Record<string, string> = {
  'Fluorescent Pink': '#ff48b0',
  Blue: '#0078bf',
  'Medium Blue': '#3255a4',
  Red: '#ff665e',
  'Bright Red': '#f15060',
  Yellow: '#ffe800',
  Sunflower: '#ffb511',
  Orange: '#ff6c2f',
  Teal: '#00838a',
  Green: '#00a95c',
  Purple: '#765ba7',
  Violet: '#9d7ad2',
  Black: '#1a1a1a',
}

function nearestInk(hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  let best = INKS.Black
  let bd = Infinity
  for (const ink of Object.values(INKS)) {
    const [r2, g2, b2] = hexToRgb(ink)
    const d = (r - r2) ** 2 * 0.3 + (g - g2) ** 2 * 0.59 + (b - b2) ** 2 * 0.11
    if (d < bd) {
      bd = d
      best = ink
    }
  }
  return best
}

function inks(env: Env): [string, string] {
  if (env.variant === 0) return [INKS['Fluorescent Pink'], INKS.Blue]
  const a = nearestInk(brandOf(env.logo, INKS['Fluorescent Pink']))
  const b = a === INKS.Blue || a === INKS['Medium Blue'] || a === INKS.Teal ? INKS['Fluorescent Pink'] : INKS.Blue
  return [a, b]
}

/** Uneven ink: mostly solid, with speckled voids and slight banding. */
function inkTexture(W: number, H: number, seed: number): HTMLCanvasElement {
  return memo(`riso-tex:${W}:${H}:${seed}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d', { willReadFrequently: true })!
    const img = x.createImageData(W, H)
    const r = rng(seed)
    for (let y = 0; y < H; y++) {
      const band = 0.92 + 0.08 * Math.sin(y * 0.013 + seed)
      for (let q = 0; q < W; q++) {
        const o = (y * W + q) * 4
        const v = r()
        const a = v < 0.06 ? 0.25 + r() * 0.3 : (0.84 + r() * 0.16) * band
        img.data[o + 3] = a * 255
      }
    }
    x.putImageData(img, 0, 0)
    return c
  })
}

function regMark(x: Ctx, cx: number, cy: number, u: number) {
  x.lineWidth = 1.6 * u
  x.beginPath()
  x.arc(cx, cy, 12 * u, 0, TAU)
  x.moveTo(cx - 20 * u, cy)
  x.lineTo(cx + 20 * u, cy)
  x.moveTo(cx, cy - 20 * u)
  x.lineTo(cx, cy + 20 * u)
  x.stroke()
}

function logoBox(W: number, H: number, env: Env): Box {
  if (!env.logo) return centredBox(W, H, 0, 0)
  const { w, h } = fitLogo(env.logo, W, H, env.variant === 2 ? 0.34 : 0.4, 0.64, 0.42)
  return centredBox(W, H, w, h)
}

/** One plate (what one drum prints), already in its ink and texture. */
function plate(W: number, H: number, env: Env, which: 'A' | 'B', ink: string): HTMLCanvasElement {
  return memo(`riso-plate:${W}:${H}:${idOf(env.logo)}:${env.variant}:${which}:${ink}:${idOf(env.photo)}`, () => {
    const u = Math.min(W, H) / 1080
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    x.fillStyle = '#000'
    x.strokeStyle = '#000'
    const L = logoBox(W, H, env)
    const m = 46 * u
    if (which === 'B') {
      if (env.variant === 2 || !env.photo) {
        // Giant type, cropped by the sheet.
        const size = H * 0.78
        x.font = `${size}px 'Archivo Black', Impact, sans-serif`
        x.textBaseline = 'alphabetic'
        x.textAlign = 'center'
        spacedText(x, 'hello', W / 2, H / 2 + size * 0.36, -size * 0.04)
        x.textAlign = 'left'
      } else {
        // Halftone of the photo, at a riso-ish screen angle.
        const s = 11 * u
        const cols = Math.ceil(W / s) + 4
        const rows = Math.ceil(H / s) + 4
        const sm = makeCanvas(cols, rows)
        const sx = sm.getContext('2d', { willReadFrequently: true })!
        drawCover(sx, env.photo, { x: 0, y: 0, w: cols, h: rows }, 1.1, 0.5, 0.4)
        const d = sx.getImageData(0, 0, cols, rows).data
        x.save()
        x.beginPath()
        for (let r = 0; r < rows; r++) {
          for (let q = 0; q < cols; q++) {
            const o = (r * cols + q) * 4
            const l = (0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]) / 255
            const rad = s * 0.6 * Math.sqrt(clamp(1 - l * 1.1))
            if (rad < 0.5 * u) continue
            const px = (q - 2) * s + (r % 2 ? s / 2 : 0)
            const py = (r - 2) * s
            x.moveTo(px + rad, py)
            x.arc(px, py, rad, 0, TAU)
          }
        }
        x.fill()
        x.restore()
        // A clean panel knocked out of the photo for the logo to sit in.
        if (env.logo) {
          x.globalCompositeOperation = 'destination-out'
          x.fillRect(L.x - 70 * u, L.y - 60 * u, L.w + 140 * u, L.h + 120 * u)
          x.globalCompositeOperation = 'source-over'
        }
      }
      regMark(x, m, m, u)
      regMark(x, W - m, H - m, u)
    } else {
      if (env.logo) x.drawImage(logoTinted(env.logo, L.w, L.h, '#000'), L.x, L.y)
      if (env.logo && env.variant !== 2 && env.photo) {
        // A frame of ink around the panel.
        x.lineWidth = 3 * u
        x.strokeRect(L.x - 70 * u, L.y - 60 * u, L.w + 140 * u, L.h + 120 * u)
      }
      x.font = `500 ${15 * u}px 'IBM Plex Mono', monospace`
      x.textBaseline = 'alphabetic'
      spacedText(x, `TLDRAW WELCOMES ${env.name.toUpperCase()}`, m + 40 * u, m + 6 * u, 2.5 * u)
      const right = 'RISO · 2 COLOUR · NO. 001'
      x.textAlign = 'right'
      spacedText(x, right, W - m - 40 * u, H - m + 6 * u, 2.5 * u)
      x.textAlign = 'left'
      regMark(x, W - m, m, u)
      regMark(x, m, H - m, u)
    }
    // Texture, then colour.
    x.globalCompositeOperation = 'destination-in'
    x.drawImage(inkTexture(W, H, which === 'A' ? 3 : 8), 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = ink
    x.fillRect(0, 0, W, H)
    return c
  })
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const paper = paperTexture(W, H, '#f5f0e6', 31, 0.9)
  const [inkA, inkB] = inks(env)
  const passB = ease.inOut(seg(p, 0.06, 0.24))
  const passA = ease.inOut(seg(p, 0.26, 0.44))
  const out = ease.inOut(seg(p, 0.86, 0.98))

  // The fresh sheet underneath, for the loop.
  ctx.drawImage(paper, 0, 0)
  ctx.save()
  ctx.translate(0, -out * H * 1.04)
  if (out > 0) {
    ctx.shadowColor = 'rgba(40,30,10,0.25)'
    ctx.shadowBlur = 30 * u
    ctx.shadowOffsetY = 12 * u
    ctx.fillStyle = '#f5f0e6'
    ctx.fillRect(0, 0, W, H)
    ctx.shadowColor = 'transparent'
  }
  ctx.drawImage(paper, 0, 0)

  // Each drum prints top to bottom as the sheet runs through.
  const printPlate = (img: HTMLCanvasElement, t: number, dx: number, dy: number) => {
    if (t <= 0) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, H * t)
    ctx.clip()
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(img, dx, dy)
    ctx.restore()
  }
  const r = rng(env.seed)
  const settle = ease.out(seg(p, 0.3, 0.5))
  // Out of register, settling close but never perfect.
  const jitter = Math.sin(TAU * p * 3) * 0.6 * u
  const dxA = lerp((10 + r() * 14) * u, (2 + r() * 2) * u, settle) + jitter
  const dyA = lerp(-(8 + r() * 10) * u, -(1 + r() * 2) * u, settle)
  printPlate(plate(W, H, env, 'B', inkB), passB, 0, 0)
  printPlate(plate(W, H, env, 'A', inkA), passA, dxA, dyA)
  ctx.restore()
}
