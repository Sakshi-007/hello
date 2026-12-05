import {
  clamp,
  drawCover,
  drawGrain,
  ease,
  fitLogo,
  logoAt,
  logoTinted,
  roundRect,
  seg,
  tldrawCanvas,
  toolbar,
  type Box,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'

/**
 * "the builder vibe": a messy, flash-lit workbench of old machines (Sakshi's
 * reference from her own site). The orange CRT is ours: on it, someone types
 * `npm install tldraw`, then the customer's logo comes up on the screen.
 *
 * The photo is a stand-in until a generated one replaces it; the screen's
 * position in the photo is all the code needs to know.
 */
export const builder: Direction = {
  id: 'builder',
  title: 'Builder vibe: it comes up on the CRT',
  note: 'the builder vibe',
  idea: 'A flash-lit workbench of old machines, the messy-builder feeling. On the orange CRT someone types npm install tldraw, then the customer’s logo comes up on screen. The photo is a stand-in; a generated one replaces it later.',
  variants: ['Phosphor terminal', 'tldraw on the CRT, true colours'],
  draw,
}

/** Where the orange CRT's glass sits in the stand-in photo, as fractions of the image. */
export const CRT = { x: 0.221, y: 0.315, w: 0.278, h: 0.13, r: 0.018 }

export function photoGrade(ctx: Ctx, b: Box) {
  // Direct flash: hot centre, falling off at the edges.
  const g = ctx.createRadialGradient(b.x + b.w * 0.48, b.y + b.h * 0.42, 0, b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * 0.75)
  g.addColorStop(0, 'rgba(255,240,220,0.06)')
  g.addColorStop(0.6, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = g
  ctx.fillRect(b.x, b.y, b.w, b.h)
}

/** Our content on the CRT's glass: `t` is the screen's own timeline, 0 – 1. */
export function crtScreen(ctx: Ctx, glass: Box, u: number, p: number, env: Env, mode: 'phosphor' | 'canvas') {
  const r = glass.w * 0.05
  ctx.save()
  roundRect(ctx, glass.x, glass.y, glass.w, glass.h, r)
  ctx.clip()
  const type = (text: string, t: number) => text.slice(0, Math.round(text.length * clamp(t)))
  const blink = Math.floor(p * 16) % 2 === 0

  if (mode === 'phosphor') {
    const g = ctx.createRadialGradient(glass.x + glass.w / 2, glass.y + glass.h / 2, 0, glass.x + glass.w / 2, glass.y + glass.h / 2, glass.w * 0.7)
    g.addColorStop(0, '#ffb867')
    g.addColorStop(1, '#ee8f2f')
    ctx.fillStyle = g
    ctx.fillRect(glass.x, glass.y, glass.w, glass.h)
    const fs = glass.h * 0.075
    ctx.font = `500 ${fs}px 'IBM Plex Mono', monospace`
    ctx.fillStyle = '#7a2e00'
    ctx.textBaseline = 'top'
    const lx = glass.x + glass.w * 0.07
    let ly = glass.y + glass.h * 0.09
    const lines: string[] = []
    lines.push(type('$ npm install tldraw', seg(p, 0.06, 0.2)))
    if (p > 0.22) lines.push('added 1 package in 2s')
    if (p > 0.26) lines.push(type(`$ hello --to ${env.name.toLowerCase().replace(/\s+/g, '-')}`, seg(p, 0.26, 0.36)))
    const showLogo = ease.out(seg(p, 0.4, 0.46)) * (1 - seg(p, 0.9, 0.95))
    ctx.globalAlpha = 1 - showLogo
    for (const l of lines) {
      ctx.fillText(l, lx, ly)
      ly += fs * 1.45
    }
    if (blink && showLogo < 0.5) ctx.fillRect(lx + ctx.measureText(lines[lines.length - 1] ?? '').width + fs * 0.2, ly - fs * 1.4, fs * 0.55, fs)
    ctx.globalAlpha = 1
    if (!env.logo && showLogo > 0) {
      ctx.globalAlpha = showLogo
      ctx.font = `600 ${glass.h * 0.17}px 'IBM Plex Mono', monospace`
      ctx.textAlign = 'center'
      ctx.fillStyle = '#6b2600'
      ctx.shadowColor = 'rgba(255,200,120,0.9)'
      ctx.shadowBlur = 10 * u
      ctx.fillText('hello,', glass.x + glass.w / 2, glass.y + glass.h * 0.26)
      ctx.fillText(`${env.name.toLowerCase()}${blink ? '_' : ' '}`, glass.x + glass.w / 2, glass.y + glass.h * 0.5)
      ctx.shadowColor = 'transparent'
      ctx.textAlign = 'left'
      ctx.globalAlpha = 1
    }
    if (env.logo && showLogo > 0) {
      const { w, h } = fitLogo(env.logo, glass.w, glass.h, 0.62, 0.72, 0.42)
      ctx.globalAlpha = showLogo
      ctx.shadowColor = 'rgba(255,200,120,0.9)'
      ctx.shadowBlur = 10 * u
      ctx.drawImage(logoTinted(env.logo, w, h, '#6b2600'), glass.x + (glass.w - w) / 2, glass.y + (glass.h - h) / 2 - glass.h * 0.04)
      ctx.shadowColor = 'transparent'
      ctx.font = `500 ${fs * 0.85}px 'IBM Plex Mono', monospace`
      ctx.textAlign = 'center'
      ctx.fillStyle = '#7a2e00'
      ctx.fillText(`welcome to tldraw${blink ? '_' : ' '}`, glass.x + glass.w / 2, glass.y + glass.h * 0.78)
      ctx.textAlign = 'left'
      ctx.globalAlpha = 1
    }
  } else {
    // tldraw itself on the CRT: its canvas, the logo in true colours, its toolbar.
    const k = glass.w / 1100
    ctx.save()
    ctx.translate(glass.x, glass.y)
    tldrawCanvas(ctx, glass.w, glass.h, k * 1.6)
    if (env.logo) {
      const show = ease.out(seg(p, 0.2, 0.3)) * (1 - seg(p, 0.9, 0.95))
      const { w, h } = fitLogo(env.logo, glass.w, glass.h, 0.55, 0.7, 0.4)
      ctx.globalAlpha = show
      ctx.drawImage(logoAt(env.logo, w, h), (glass.w - w) / 2, (glass.h - h) / 2 - glass.h * 0.05)
      ctx.globalAlpha = 1
    }
    toolbar(ctx, glass.w / 2, glass.h - 10 * k, k * 1.5, 0)
    ctx.restore()
    // Phosphor tint so it belongs to the old screen.
    ctx.fillStyle = 'rgba(255,170,90,0.18)'
    ctx.fillRect(glass.x, glass.y, glass.w, glass.h)
  }
  // Scanlines, curvature shading and a little bloom.
  ctx.fillStyle = 'rgba(0,0,0,0.07)'
  for (let y = glass.y; y < glass.y + glass.h; y += Math.max(2, 3 * u)) ctx.fillRect(glass.x, y, glass.w, Math.max(1, u))
  const v = ctx.createRadialGradient(glass.x + glass.w / 2, glass.y + glass.h / 2, glass.w * 0.25, glass.x + glass.w / 2, glass.y + glass.h / 2, glass.w * 0.75)
  v.addColorStop(0, 'rgba(255,255,255,0.05)')
  v.addColorStop(1, 'rgba(60,20,0,0.35)')
  ctx.fillStyle = v
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h)
  ctx.restore()
}

/** Draw the photo with its CRT overlay into a box; returns the glass rectangle. */
export function builderPhoto(ctx: Ctx, b: Box, u: number, p: number, env: Env, mode: 'phosphor' | 'canvas', focusY = 0.36): Box | null {
  const img = env.photo
  if (!img) {
    ctx.fillStyle = '#1b1a18'
    ctx.fillRect(b.x, b.y, b.w, b.h)
    ctx.fillStyle = '#8a8680'
    ctx.font = `500 ${16 * u}px 'IBM Plex Mono', monospace`
    ctx.textAlign = 'center'
    ctx.fillText('stand-in photo not found (public/lab-local/builder-standin.jpg)', b.x + b.w / 2, b.y + b.h / 2)
    ctx.textAlign = 'left'
    return null
  }
  // A slow push-in that returns, so the loop is seamless.
  const zoom = 1.04 + 0.05 * Math.pow(Math.sin(Math.PI * p), 2)
  ctx.save()
  ctx.filter = 'contrast(1.12) saturate(1.08)'
  const { x, y, s } = drawCover(ctx, img, b, zoom, 0.5, focusY)
  ctx.restore()
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  const glass = { x: x + CRT.x * iw * s, y: y + CRT.y * ih * s, w: CRT.w * iw * s, h: CRT.h * ih * s }
  ctx.save()
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
  crtScreen(ctx, glass, u, p, env, mode)
  // The screen lights the room a little.
  const glow = ctx.createRadialGradient(glass.x + glass.w / 2, glass.y + glass.h / 2, glass.w * 0.3, glass.x + glass.w / 2, glass.y + glass.h / 2, glass.w * 1.3)
  glow.addColorStop(0, 'rgba(255,150,60,0.10)')
  glow.addColorStop(1, 'rgba(255,150,60,0)')
  ctx.globalCompositeOperation = 'screen'
  ctx.fillStyle = glow
  ctx.fillRect(b.x, b.y, b.w, b.h)
  ctx.globalCompositeOperation = 'source-over'
  photoGrade(ctx, b)
  ctx.restore()
  return glass
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const b = { x: 0, y: 0, w: W, h: H }
  // Landscape crops tight on the CRT; tall formats show more of the bench.
  const focusY = W > H ? 0.37 : 0.42
  builderPhoto(ctx, b, u, p, env, env.variant === 0 ? 'phosphor' : 'canvas', focusY)
  drawGrain(ctx, W, H, p, 0.1)
  // Fade from and to black at the loop point, like a cut.
  const fade = 1 - ease.out(seg(p, 0, 0.04)) * (1 - ease.in(seg(p, 0.96, 1)))
  if (fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${fade})`
    ctx.fillRect(0, 0, W, H)
  }
}
