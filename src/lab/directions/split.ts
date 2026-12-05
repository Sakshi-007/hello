import { drawGrain, ease, fitLogo, logoAt, scratchCanvas, seg, tldrawMark, type Box, type Ctx, type Direction, type Env } from '../kit'
import { builderPhoto } from './builder'
import { cyanotype } from './cyanotype'
import { pattern } from './pattern'
import { riso } from './riso'

/**
 * Sakshi's split screen: half the frame is plain white and belongs to the
 * customer's logo; the other half belongs to tldraw, and carries whatever art
 * direction tldraw chooses. The partner's half never changes, so the system
 * stays safe; tldraw's half is where the character lives, and it can rotate.
 */
export const split: Direction = {
  id: 'split',
  title: 'Split screen: their half, our half',
  note: 'split-pattern screen (from your voice note)',
  idea: 'Half the frame is plain white and belongs to the customer’s logo. The other half belongs to tldraw and carries any art direction: the builder photo, a cyanotype, a riso print, the pattern wall. Their half never changes; ours can change for every campaign.',
  combines: 'Each variant borrows another direction for tldraw’s half',
  variants: ['Builder photo', 'Cyanotype', 'Riso', 'Pattern wall'],
  draw,
}

function art(ctx: Ctx, w: number, h: number, p: number, env: Env) {
  const u = Math.min(w, h) / 1080
  const bare = { ...env, logo: null }
  switch (env.variant) {
    case 0:
      builderPhoto(ctx, { x: 0, y: 0, w, h }, u, p, bare, 'phosphor', 0.4)
      drawGrain(ctx, w, h, p, 0.1)
      break
    case 1:
      cyanotype.draw(ctx, w, h, p, { ...bare, variant: 0 })
      break
    case 2:
      riso.draw(ctx, w, h, p, { ...bare, variant: 0 })
      break
    default:
      pattern.draw(ctx, w, h, p, { ...bare, variant: 0 })
  }
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const land = W >= H
  const mine: Box = land ? { x: 0, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 }
  const ours: Box = land ? { x: W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: H / 2, w: W, h: H / 2 }
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  // tldraw's half slides open from the far edge, and closes at the end.
  const open = ease.inOut(seg(p, 0.02, 0.14)) * (1 - ease.inOut(seg(p, 0.88, 0.98)))
  if (open > 0) {
    const [c, x] = scratchCanvas('split-art', ours.w, ours.h)
    art(x, ours.w, ours.h, p, env)
    ctx.save()
    ctx.beginPath()
    if (land) ctx.rect(W - ours.w * open, 0, ours.w * open, H)
    else ctx.rect(0, H - ours.h * open, W, ours.h * open)
    ctx.clip()
    ctx.drawImage(c, ours.x, ours.y)
    ctx.restore()
  }

  // The customer's half: their logo, crisp, with room to breathe.
  if (env.logo) {
    const { w, h } = fitLogo(env.logo, mine.w, mine.h, land ? 0.5 : 0.46, 0.7, 0.32)
    const show = ease.out(seg(p, 0.14, 0.3)) * (1 - ease.inOut(seg(p, 0.84, 0.92)))
    const x = mine.x + (mine.w - w) / 2
    const y = mine.y + (mine.h - h) / 2 - 16 * u
    ctx.save()
    ctx.globalAlpha = show
    ctx.filter = show < 1 ? `blur(${(1 - show) * 10 * u}px)` : 'none'
    ctx.drawImage(logoAt(env.logo, w, h), x, y + (1 - show) * 14 * u)
    ctx.restore()
    const cap = ease.out(seg(p, 0.3, 0.4)) * (1 - ease.inOut(seg(p, 0.84, 0.9)))
    if (cap > 0) {
      ctx.save()
      ctx.globalAlpha = cap
      ctx.font = `500 ${17 * u}px Inter, sans-serif`
      const text = 'now building with tldraw'
      const tw = ctx.measureText(text).width + 26 * u
      const tx = mine.x + (mine.w - tw) / 2
      const ty = y + h + 64 * u
      tldrawMark(ctx, tx, ty - 9 * u, 18 * u)
      ctx.fillStyle = '#6f6f6b'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, tx + 26 * u, ty + 0.5 * u)
      ctx.restore()
    }
  }
}
