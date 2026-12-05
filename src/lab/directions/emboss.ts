import {
  brandOf,
  centredBox,
  clamp,
  cursor,
  drawInk,
  ease,
  fitLogo,
  inkArrow,
  lerp,
  logoAt,
  logoTinted,
  loopAround,
  madeWith,
  memo,
  pageMenu,
  paperTexture,
  scratchCanvas,
  seg,
  TAU,
  TOOL,
  toolbar,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'
import type { PreparedLogo } from '../../lib/logo'

/**
 * "canvas but real canvas": tldraw's interface floats over a real sheet of cotton
 * paper. A click presses the customer's logo up out of the paper (a blind
 * emboss); a raking light catches its edges. tldraw's dot grid is debossed too.
 */
export const emboss: Direction = {
  id: 'emboss',
  title: 'Real canvas: the logo is embossed',
  note: 'canvas but real canvas????',
  idea: 'tldraw’s toolbar and page menu over real cotton paper. One click and the logo rises out of the sheet as a blind emboss, with light raking across it.',
  combines: 'Variant 3 adds tldraw ink doodles (the Prada pin)',
  variants: ['Blind (no ink)', 'Pressed with the brand colour', 'Plus ink doodles'],
  draw,
}

const PAPER = '#f1ede4'

function background(W: number, H: number, u: number): HTMLCanvasElement {
  return memo(`emboss-bg:${W}:${H}`, () => {
    const c = paperTexture(W, H, PAPER, 11, 0.9)
    const out = document.createElement('canvas')
    out.width = W
    out.height = H
    const x = out.getContext('2d')!
    x.drawImage(c, 0, 0)
    // tldraw's dot grid, pressed into the paper: a dark pit with a lit lower edge.
    const s = 34 * u
    for (let y = s / 2; y < H; y += s) {
      for (let q = s / 2; q < W; q += s) {
        x.fillStyle = 'rgba(80,62,40,0.16)'
        x.beginPath()
        x.arc(q, y, 1.5 * u, 0, TAU)
        x.fill()
        x.fillStyle = 'rgba(255,255,255,0.7)'
        x.beginPath()
        x.arc(q + 0.7 * u, y + 0.8 * u, 1.2 * u, 0, TAU)
        x.fill()
      }
    }
    // Soft vignette, as if lit from the upper left.
    const g = x.createRadialGradient(W * 0.35, H * 0.3, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.8)
    g.addColorStop(0, 'rgba(255,255,255,0.10)')
    g.addColorStop(1, 'rgba(70,50,20,0.10)')
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
    return out
  })
}

/**
 * A raised (embossed) logo: paper-coloured, with a lit upper-left rim, a shaded
 * lower-right rim and a soft cast shadow. `d` is the depth, 0 – 1.
 */
export function embossLogo(
  ctx: Ctx,
  logo: PreparedLogo,
  b: Box,
  d: number,
  u: number,
  paper: HTMLCanvasElement,
  light: number,
  ink: 'none' | 'brand',
  inkAmount = 1,
) {
  if (d <= 0.001 && (ink === 'none' || inkAmount <= 0)) return
  const pad = Math.ceil(14 * u)
  const w = Math.round(b.w)
  const h = Math.round(b.h)
  const x0 = Math.round(b.x) - pad
  const y0 = Math.round(b.y) - pad
  const cw = w + pad * 2
  const chh = h + pad * 2
  const mask = logoTinted(logo, w, h, '#000')

  // 1. The raised shape, made of the same paper.
  const [face, fx] = scratchCanvas('emb-face', cw, chh)
  fx.drawImage(mask, pad, pad)
  fx.globalCompositeOperation = 'source-in'
  fx.drawImage(paper, -x0, -y0)
  if (ink === 'brand' && inkAmount > 0) {
    // Letterpress ink sits on the raised face, slightly uneven.
    fx.globalCompositeOperation = 'source-atop'
    fx.globalAlpha = 0.9 * inkAmount
    fx.drawImage(logoAt(logo, w, h), pad, pad)
    fx.globalAlpha = 1
    fx.globalCompositeOperation = 'multiply'
    fx.drawImage(paper, -x0, -y0)
    fx.globalCompositeOperation = 'destination-in'
    fx.drawImage(mask, pad, pad)
  }

  // 2. Cast shadow, down and to the right of the light.
  ctx.save()
  ctx.shadowColor = `rgba(60,42,20,${0.3 * d})`
  ctx.shadowBlur = 9 * u * d
  ctx.shadowOffsetX = 2.5 * u * d
  ctx.shadowOffsetY = 3.5 * u * d
  ctx.drawImage(face, x0, y0)
  ctx.restore()

  if (d <= 0.001) return
  const k = 2.6 * u * d
  // 3. Lit rim (upper left) and shaded rim (lower right), blurred, kept inside the shape.
  const [rim, rx] = scratchCanvas('emb-rim', cw, chh)
  const [tmp, tx] = scratchCanvas('emb-tmp', cw, chh)
  tx.drawImage(mask, pad, pad)
  tx.globalCompositeOperation = 'destination-out'
  tx.drawImage(mask, pad + k, pad + k)
  tx.globalCompositeOperation = 'source-in'
  // The light rakes across: the lit rim is brightest near the light band.
  const g = tx.createLinearGradient(0, 0, cw, 0)
  const lx = clamp(light, -0.5, 1.5)
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    const near = Math.exp(-Math.pow((t - lx) * 3.2, 2))
    g.addColorStop(t, `rgba(255,253,248,${0.55 + 0.45 * near})`)
  }
  tx.fillStyle = g
  tx.fillRect(0, 0, cw, chh)
  rx.filter = `blur(${0.7 * u}px)`
  rx.drawImage(tmp, 0, 0)

  const [tmp2, t2] = scratchCanvas('emb-tmp2', cw, chh)
  t2.drawImage(mask, pad, pad)
  t2.globalCompositeOperation = 'destination-out'
  t2.drawImage(mask, pad - k, pad - k)
  t2.globalCompositeOperation = 'source-in'
  t2.fillStyle = 'rgba(92,66,34,0.42)'
  t2.fillRect(0, 0, cw, chh)
  rx.drawImage(tmp2, 0, 0)
  rx.filter = 'none'
  rx.globalCompositeOperation = 'destination-in'
  rx.drawImage(mask, pad, pad)
  ctx.save()
  ctx.globalAlpha = clamp(d * 1.4)
  ctx.drawImage(rim, x0, y0)
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const bg = background(W, H, u)
  ctx.drawImage(bg, 0, 0)

  const v = env.variant
  const logo = env.logo
  // Timeline: cursor arrives → click → press → hold with drifting light → sink back.
  const press = ease.inOut(seg(p, 0.16, 0.4)) * (1 - ease.inOut(seg(p, 0.88, 0.99)))
  const light = lerp(-0.4, 1.4, ease.inOutSine(seg(p, 0.14, 0.6))) + Math.sin(TAU * seg(p, 0.6, 1)) * 0.08
  const inkIn = v === 1 ? ease.inOut(seg(p, 0.3, 0.46)) * (1 - ease.inOut(seg(p, 0.88, 0.99))) : 0

  let box: Box | null = null
  if (logo) {
    const { w, h } = fitLogo(logo, W, H, 0.34, 0.66, 0.4)
    box = centredBox(W, H, w, h, -10 * u)
    embossLogo(ctx, logo, box, press, u, bg, light, v === 1 ? 'brand' : 'none', inkIn)
  }

  // Ink doodles: a loop around the logo and a note, drawn with tldraw's pen.
  let penAt: [number, number] | null = null
  if (v === 2 && box) {
    const inkCol = brandOf(logo, '#e03131')
    const fade = 1 - ease.inOut(seg(p, 0.86, 0.95))
    ctx.save()
    ctx.globalAlpha = fade
    const loop = loopAround(box.x + box.w / 2, box.y + box.h / 2, box.w * 0.62, box.h * 0.95 + 40 * u, env.seed)
    const t1 = ease.inOut(seg(p, 0.44, 0.6))
    drawInk(ctx, loop, t1, 9 * u, inkCol)
    if (t1 > 0 && t1 < 1) penAt = loop[Math.min(loop.length - 1, Math.round((loop.length - 1) * t1))] as [number, number]
    const ax = box.x + box.w * 0.92
    const ay = box.y + box.h + 120 * u
    const t2 = ease.inOut(seg(p, 0.6, 0.7))
    inkArrow(ctx, [ax + 210 * u, ay + 30 * u], [ax + 60 * u, ay + 40 * u], [ax + 10 * u, ay - 50 * u], t2, 7 * u, inkCol)
    const t3 = seg(p, 0.66, 0.78)
    if (t3 > 0) {
      const word = 'welcome!'
      const n = Math.ceil(word.length * t3)
      ctx.fillStyle = inkCol
      ctx.font = `600 ${40 * u}px 'Shantell Sans', cursive`
      ctx.textBaseline = 'middle'
      ctx.save()
      ctx.translate(ax + 222 * u, ay + 36 * u)
      ctx.rotate(-0.05)
      ctx.fillText(word.slice(0, n), 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }

  // tldraw's interface: the page menu, the toolbar, the badge.
  const chromeIn = ease.out(seg(p, 0.02, 0.1)) * (1 - ease.inOut(seg(p, 0.93, 1)))
  pageMenu(ctx, 16 * u, 16 * u, u, chromeIn)
  const tool = v === 2 && p > 0.42 && p < 0.8 ? TOOL.draw : TOOL.select
  toolbar(ctx, W / 2, H - 14 * u, u, tool, chromeIn)
  madeWith(ctx, W - 18 * u, H - 18 * u, u, chromeIn)

  // The cursor walks in, clicks the middle of the sheet, and leaves.
  if (box) {
    const cx0 = W * 0.86
    const cy0 = H * 0.92
    const tx = box.x + box.w * 0.55
    const ty = box.y + box.h * 0.6
    const arrive = ease.inOut(seg(p, 0.04, 0.15))
    const leave = ease.inOut(seg(p, 0.3, 0.42))
    let cx = lerp(cx0, tx, arrive)
    let cy = lerp(cy0, ty, arrive)
    cx = lerp(cx, W * 0.72, leave)
    cy = lerp(cy, H * 0.78, leave)
    const click = Math.sin(Math.PI * seg(p, 0.15, 0.19))
    const visible = 1 - seg(p, 0.42, 0.46)
    if (penAt) {
      cursor(ctx, penAt[0], penAt[1] - 30 * u, u, '#111')
    } else if (visible > 0 && p > 0.03) {
      ctx.save()
      ctx.globalAlpha = visible
      cursor(ctx, cx, cy, u, '#111', undefined, click)
      ctx.restore()
    }
  }
}
