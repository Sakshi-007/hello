import {
  centredBox,
  clamp,
  cursor,
  ease,
  fitLogo,
  lerp,
  logoOutline,
  logoTinted,
  memo,
  makeCanvas,
  scratchCanvas,
  seg,
  TAU,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'

/**
 * "hairline on canvas": the canvas as a technical drawing. Cobalt ground, white
 * hairline grid, guides that run out from the logo's edges, dimension tags,
 * selection handles. The logo is constructed, then filled in.
 */
export const blueprint: Direction = {
  id: 'blueprint',
  title: 'Hairline blueprint: the logo is constructed',
  note: 'hairline on canvas',
  idea: 'The canvas as a technical drawing: cobalt ground, white hairline grid, guides running out from the logo’s edges, dimension tags and selection handles. The logo is drawn in outline first, then filled.',
  variants: ['Wireframe', 'Isometric contours', 'Construction geometry'],
  draw,
}

const BLUE = '#2a59f5'
const WHITE = '#ffffff'

function grid(W: number, H: number): HTMLCanvasElement {
  return memo(`bp-grid:${W}:${H}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d')!
    const u = Math.min(W, H) / 1080
    x.fillStyle = BLUE
    x.fillRect(0, 0, W, H)
    const s = 24 * u
    const n0 = Math.ceil(W / 2 / s)
    for (let k = -n0; k <= n0; k++) {
      x.fillStyle = k % 4 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)'
      x.fillRect(W / 2 + k * s, 0, Math.max(1, u), H)
    }
    const m0 = Math.ceil(H / 2 / s)
    for (let k = -m0; k <= m0; k++) {
      x.fillStyle = k % 4 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)'
      x.fillRect(0, H / 2 + k * s, W, Math.max(1, u))
    }
    return c
  })
}

/** A small white tag with blue mono text, like a dimension label. */
function tag(ctx: Ctx, text: string, x: number, y: number, u: number, a: number, align: 'left' | 'center' | 'right' = 'center') {
  if (a <= 0) return
  ctx.save()
  ctx.globalAlpha = a
  ctx.font = `500 ${12 * u}px 'IBM Plex Mono', monospace`
  const w = ctx.measureText(text).width + 12 * u
  const h = 20 * u
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  const k = 0.9 + 0.1 * a
  ctx.translate(left + w / 2, y)
  ctx.scale(k, k)
  ctx.fillStyle = WHITE
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.fillStyle = BLUE
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 0.5 * u)
  ctx.restore()
}

function hline(ctx: Ctx, x0: number, x1: number, y: number, t: number) {
  if (t <= 0) return
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(lerp(x0, x1, t), y)
  ctx.stroke()
}
function vline(ctx: Ctx, x: number, y0: number, y1: number, t: number) {
  if (t <= 0) return
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, lerp(y0, y1, t))
  ctx.stroke()
}

function handles(ctx: Ctx, b: Box, u: number, a: number) {
  if (a <= 0) return
  ctx.save()
  ctx.globalAlpha = a
  const s = 8 * u
  for (const [x, y] of [
    [b.x, b.y],
    [b.x + b.w, b.y],
    [b.x, b.y + b.h],
    [b.x + b.w, b.y + b.h],
    [b.x + b.w / 2, b.y],
    [b.x + b.w / 2, b.y + b.h],
    [b.x, b.y + b.h / 2],
    [b.x + b.w, b.y + b.h / 2],
  ]) {
    ctx.fillStyle = BLUE
    ctx.fillRect(x - s / 2, y - s / 2, s, s)
    ctx.strokeRect(x - s / 2, y - s / 2, s, s)
  }
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  ctx.drawImage(grid(W, H), 0, 0)
  const logo = env.logo
  if (!logo) return
  const v = env.variant
  const { w, h } = fitLogo(logo, W, H, 0.38, 0.62, 0.4)
  const b = centredBox(W, H, w, h)
  const lw = Math.max(1, 1.2 * u)
  ctx.strokeStyle = WHITE
  ctx.lineWidth = lw

  const back = ease.inOut(seg(p, 0.86, 0.98))
  const guides = ease.inOut(seg(p, 0.05, 0.24)) * (1 - back)
  const outline = ease.inOut(seg(p, 0.18, 0.34)) * (1 - back)
  const fill = ease.inOut(seg(p, 0.36, 0.5)) * (1 - back)
  const tags = seg(p, 0.26, 0.4) * (1 - back)

  if (v === 1) {
    drawIso(ctx, W, H, p, env, b, u, back)
    return
  }

  // Guides from the logo's edges to the frame.
  ctx.save()
  ctx.globalAlpha = 0.75
  hline(ctx, b.x, -10, b.y, guides)
  hline(ctx, b.x + b.w, W + 10, b.y, guides)
  hline(ctx, b.x, -10, b.y + b.h, guides)
  hline(ctx, b.x + b.w, W + 10, b.y + b.h, guides)
  vline(ctx, b.x, b.y, -10, guides)
  vline(ctx, b.x, b.y + b.h, H + 10, guides)
  vline(ctx, b.x + b.w, b.y, -10, guides)
  vline(ctx, b.x + b.w, b.y + b.h, H + 10, guides)
  ctx.restore()

  if (v === 2) {
    // Construction geometry: circles on the logo's height, diagonals, a golden rectangle.
    const t = ease.inOut(seg(p, 0.12, 0.36)) * (1 - back)
    ctx.save()
    ctx.globalAlpha = 0.65
    const r = b.h / 2
    for (const [cx, k] of [
      [b.x + r, 1],
      [b.x + b.w - r, 1],
      [b.x + b.w / 2, b.w / b.h / 2],
    ] as const) {
      ctx.beginPath()
      ctx.arc(cx, b.y + r, r * k, -Math.PI / 2, -Math.PI / 2 + TAU * t)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(lerp(b.x, b.x + b.w, t), lerp(b.y, b.y + b.h, t))
    ctx.moveTo(b.x + b.w, b.y)
    ctx.lineTo(lerp(b.x + b.w, b.x, t), lerp(b.y, b.y + b.h, t))
    ctx.stroke()
    ctx.setLineDash([4 * u, 6 * u])
    const gr = b.w / 1.618
    ctx.strokeRect(b.x, b.y - (gr - b.h) / 2, gr * t, gr)
    ctx.restore()
  } else {
    // Wireframe: placeholder frames around, as in a layout.
    ctx.save()
    ctx.globalAlpha = 0.5 * guides
    const fw = W * 0.18
    const fh = H * 0.2
    for (const [fx, fy] of [
      [W * 0.06, H * 0.08],
      [W - W * 0.06 - fw, H - H * 0.08 - fh],
    ]) {
      ctx.strokeRect(fx, fy, fw, fh)
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      ctx.lineTo(fx + fw, fy + fh)
      ctx.moveTo(fx + fw, fy)
      ctx.lineTo(fx, fy + fh)
      ctx.stroke()
    }
    ctx.restore()
    tag(ctx, 'image.png', W * 0.06, H * 0.08 - 16 * u, u, tags, 'left')
    tag(ctx, 'frame 2', W - W * 0.06, H - H * 0.08 + 16 * u, u, tags, 'right')
  }

  // The logo: outline drawn in (revealed left to right), then the fill.
  if (outline > 0) {
    const ol = logoOutline(logo, w, h, WHITE, 1.4 * u)
    const pad = (ol.width - Math.round(w)) / 2
    ctx.save()
    ctx.beginPath()
    ctx.rect(b.x - pad, b.y - pad, (b.w + pad * 2) * outline, b.h + pad * 2)
    ctx.clip()
    ctx.drawImage(ol, b.x - pad, b.y - pad)
    ctx.restore()
  }
  if (fill > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(b.x, b.y, b.w * fill, b.h)
    ctx.clip()
    ctx.drawImage(logoTinted(logo, w, h, WHITE), b.x, b.y)
    ctx.restore()
  }

  ctx.strokeStyle = WHITE
  ctx.lineWidth = lw
  ctx.globalAlpha = tags
  ctx.strokeRect(b.x, b.y, b.w, b.h)
  ctx.globalAlpha = 1
  handles(ctx, b, u, tags)
  tag(ctx, `${Math.round(logo.width)} × ${Math.round(logo.height)}`, b.x + b.w / 2, b.y + b.h + 30 * u, u, tags)
  tag(ctx, `${env.name.toLowerCase()}.svg`, b.x, b.y - 26 * u, u, tags, 'left')
  tag(ctx, 'welcome to tldraw', b.x + b.w, b.y - 26 * u, u, seg(p, 0.5, 0.6) * (1 - back), 'right')

  // A cursor reads off coordinates while it holds.
  const cur = seg(p, 0.55, 0.62) * (1 - seg(p, 0.82, 0.86))
  if (cur > 0) {
    const cx = b.x + b.w + 60 * u + Math.cos(TAU * p) * 30 * u
    const cy = b.y + b.h + 70 * u + Math.sin(TAU * p * 2) * 12 * u
    ctx.save()
    ctx.globalAlpha = cur
    cursor(ctx, cx, cy, u, BLUE)
    ctx.restore()
    tag(ctx, `x ${Math.round(cx / u)}  y ${Math.round(cy / u)}`, cx + 26 * u, cy + 44 * u, u, cur, 'left')
  }
}

/** The logo tilts from flat into an isometric slab, its outline stacked into contours. */
function drawIso(ctx: Ctx, W: number, H: number, p: number, env: Env, b: Box, u: number, back: number) {
  const logo = env.logo!
  const tilt = ease.inOut(seg(p, 0.12, 0.42)) * (1 - back)
  const fill = ease.inOut(seg(p, 0.42, 0.52)) * (1 - back)
  const appear = ease.out(seg(p, 0.03, 0.12)) * (1 - ease.inOut(seg(p, 0.95, 1)))
  const ol = logoOutline(logo, b.w, b.h, WHITE, 1.3 * u)
  const pad = (ol.width - Math.round(b.w)) / 2
  // Flat (top view) → isometric: rotate 45°, squash vertically.
  const rot = lerp(0, -Math.PI / 6, tilt)
  const sy = lerp(1, 0.58, tilt)
  const layers = Math.round(lerp(1, 14, tilt))
  const depth = 7 * u
  const [s, sx] = scratchCanvas('bp-iso', W, H)
  for (let i = layers - 1; i >= 0; i--) {
    sx.save()
    sx.globalAlpha = (i === 0 ? 1 : 0.55 - (i / layers) * 0.35) * appear
    sx.translate(W / 2, H / 2 + i * depth - (layers * depth) / 3)
    sx.scale(1, sy)
    sx.rotate(rot)
    sx.drawImage(ol, -b.w / 2 - pad, -b.h / 2 - pad)
    if (i === 0 && fill > 0) {
      sx.globalAlpha = fill
      sx.drawImage(logoTinted(logo, b.w, b.h, WHITE), -b.w / 2, -b.h / 2)
    }
    sx.restore()
  }
  ctx.drawImage(s, 0, 0)
  tag(ctx, `${env.name.toLowerCase()} · ${layers} layers`, W / 2, H / 2 + b.h * 0.9 + 60 * u, u, clamp(tilt * 2 - 1) * (1 - back))
  tag(ctx, 'welcome to tldraw', W / 2, H - 60 * u, u, seg(p, 0.5, 0.6) * (1 - back))
}
