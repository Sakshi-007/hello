import { readableOn, withAlpha } from './color'
import type { PreparedLogo } from './logo'
import type { CaptionSize, Settings } from './types'

/**
 * Draws a single frame of the loop: a softly drifting glow in the logo's colours,
 * with the logo gently floating in the middle.
 *
 * Everything is expressed relative to the frame's short side so that a composition
 * looks the same at every output size. Every animation completes a whole number of
 * cycles in one loop, so frame 0 and the last frame always join seamlessly.
 *
 * @param phase 0 – 1, position within the loop
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  phase: number,
  s: Settings,
  logo: PreparedLogo | null,
) {
  const p = ((phase % 1) + 1) % 1
  ctx.save()
  drawBackground(ctx, W, H, p, s)
  drawContent(ctx, W, H, p, s, logo)
  ctx.restore()
}

const TAU = Math.PI * 2
/** Float cycles per loop. Whole numbers keep the loop seamless. */
const CYCLES = 2
/** Float amount: vertical travel (fraction of short side) and tilt (degrees). */
const FLOAT_TRAVEL = 0.017
const FLOAT_TILT = 1.5

const CAPTION_SIZES: Record<CaptionSize, number> = { small: 0.034, medium: 0.046, large: 0.06 }
const FONT_STACK = `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, p: number, s: Settings) {
  const maxSide = Math.max(W, H)
  const a = TAU * p

  ctx.fillStyle = s.bgColor
  ctx.fillRect(0, 0, W, H)

  const glow = (cx: number, cy: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, withAlpha(color, alpha))
    g.addColorStop(1, withAlpha(color, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  glow(W / 2 + Math.cos(a) * W * 0.18, H / 2 + Math.sin(a) * H * 0.14, maxSide * 0.75, s.bgColor2, 1)
  glow(W / 2 - Math.cos(a) * W * 0.22, H / 2 - Math.sin(a) * H * 0.18, maxSide * 0.5, s.accentColor, 0.18)
}

function drawContent(ctx: CanvasRenderingContext2D, W: number, H: number, p: number, s: Settings, logo: PreparedLogo | null) {
  const minSide = Math.min(W, H)
  const caption = s.captionText.trim()
  const dy = -Math.sin(TAU * CYCLES * p) * FLOAT_TRAVEL * minSide
  const rotate = (Math.sin(TAU * CYCLES * p + Math.PI / 3) * FLOAT_TILT * Math.PI) / 180

  // Caption sizing: shrink to fit the frame width rather than overflow.
  let fontSize = 0
  if (caption) {
    fontSize = minSide * CAPTION_SIZES[s.captionSize]
    ctx.font = `600 ${fontSize}px ${FONT_STACK}`
    const measured = ctx.measureText(caption).width
    if (measured > W * 0.86) fontSize *= (W * 0.86) / measured
  }

  // Logo sizing: normalise by area so wordmarks and square marks carry similar visual weight.
  let logoW = 0
  let logoH = 0
  if (logo) {
    const aspect = logo.width / logo.height
    const target = Math.pow(s.logoScale * minSide, 2) * 0.9
    logoH = Math.sqrt(target / aspect)
    logoW = logoH * aspect
    const k = Math.min(1, (W * 0.82) / logoW, (H * (caption ? 0.5 : 0.62)) / logoH)
    logoW *= k
    logoH *= k
  }

  const gap = caption && logo ? Math.max(fontSize * 1.2, minSide * 0.04) : 0
  const total = logoH + gap + (caption ? fontSize : 0)
  const top = (H - total) / 2
  const cx = W / 2

  if (logo) {
    ctx.save()
    ctx.translate(cx, top + logoH / 2 + dy)
    ctx.rotate(rotate)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(logo.image, -logoW / 2, -logoH / 2, logoW, logoH)
    ctx.restore()
  }

  if (caption) {
    ctx.save()
    ctx.font = `600 ${fontSize}px ${FONT_STACK}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillStyle = readableOn(s.bgColor)
    const y = logo ? top + logoH + gap : H / 2 - fontSize / 2
    ctx.fillText(caption, cx, y + dy * 0.6)
    ctx.restore()
  }
}
