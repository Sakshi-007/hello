import {
  centredBox,
  clamp,
  cursor,
  ease,
  fitLogo,
  lerp,
  logoAt,
  logoCoverage,
  mixHex,
  rng,
  roundRect,
  seg,
  TL,
  tldrawCanvas,
  type Ctx,
  type Direction,
  type Env,
} from '../kit'

/**
 * "fun and colorful": tldraw's sticky notes. They slap onto the canvas in a heap
 * over the logo, then peel away in a sweep to reveal it. Or they arrange
 * themselves into the logo. In the last variant, two cursors meet for a high five.
 */
export const notes: Direction = {
  id: 'notes',
  title: 'Sticky notes: slapped on, peeled off',
  note: 'fun and colorful',
  idea: 'tldraw’s sticky notes slap onto the canvas in a heap, then peel away in one sweep to reveal the logo underneath. Or they line up to form the logo. The last variant ends with two cursors, “tldraw” and the customer, meeting for a high five.',
  combines: 'Sagmeister’s sticky-note wall, the cursor high five',
  variants: ['Notes reveal the logo', 'Notes form the logo', 'Reveal + cursor high five'],
  draw,
}

const NOTE_COLOURS = ['#fdd866', '#ffb3a8', '#a8d4ff', '#b5e3a8', '#efc2fa', '#ffc68a']
const WORDS = ['hi!', 'ship it', 'v2', 'yes', 'wow', '→', 'idea', 'hello', '✓', 'go!']

interface Note {
  x: number
  y: number
  size: number
  rot: number
  color: string
  word: string | null
  arrive: number
  leave: number
  side: number
}

function layout(W: number, H: number, env: Env, form: boolean): { notes: Note[]; box: { x: number; y: number; w: number; h: number } } {
  const u = Math.min(W, H) / 1080
  const logo = env.logo!
  const { w, h } = fitLogo(logo, W, H, 0.42, 0.66, 0.42)
  const box = centredBox(W, H, w, h)
  const r = rng(env.seed + (form ? 99 : 0))
  const out: Note[] = []
  if (form) {
    const N = clamp(h / 4.2, 34 * u, 120 * u)
    const cols = Math.round(w / N)
    const rows = Math.round(h / N)
    const cv = logoCoverage(logo, cols, rows)
    for (let q = 0; q < cols; q++) {
      for (let j = 0; j < rows; j++) {
        const i = j * cols + q
        if (cv.a[i] < 0.38) continue
        out.push({
          x: box.x + (q + 0.5) * (w / cols),
          y: box.y + (j + 0.5) * (h / rows),
          size: N * 0.92,
          rot: (r() - 0.5) * 0.12,
          color: mixHex(cv.color[i], '#ffffff', 0.18),
          word: null,
          arrive: 0.05 + (q / cols) * 0.2 + r() * 0.06,
          leave: 0.86 + r() * 0.06,
          side: r() < 0.5 ? -1 : 1,
        })
      }
    }
  } else {
    const N = clamp(Math.max(h * 0.62, 120 * u), 110 * u, 190 * u)
    const pad = N * 0.4
    const cols = Math.ceil((w + pad * 2) / (N * 0.82))
    const rows = Math.ceil((h + pad * 2) / (N * 0.82))
    const sx = (w + pad * 2) / cols
    const sy = (h + pad * 2) / rows
    for (let j = 0; j < rows; j++) {
      for (let q = 0; q < cols; q++) {
        const fx = box.x - pad + (q + 0.5) * sx + (r() - 0.5) * N * 0.16
        const fy = box.y - pad + (j + 0.5) * sy + (r() - 0.5) * N * 0.16
        out.push({
          x: fx,
          y: fy,
          size: N,
          rot: (r() - 0.5) * 0.16,
          color: NOTE_COLOURS[Math.floor(r() * NOTE_COLOURS.length)],
          word: r() < 0.3 ? WORDS[Math.floor(r() * WORDS.length)] : null,
          arrive: 0.04 + r() * 0.24,
          // Peel away in a sweep, left to right.
          leave: 0.42 + ((fx - box.x + pad) / (w + pad * 2)) * 0.14 + r() * 0.03,
          side: r() < 0.5 ? -1 : 1,
        })
      }
    }
  }
  return { notes: out, box }
}

function drawNote(ctx: Ctx, n: Note, u: number, lift: number, alpha: number, scale: number, dx: number, dy: number, rot: number) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(n.x + dx, n.y + dy)
  ctx.rotate(n.rot + rot)
  ctx.scale(scale, scale)
  const s = n.size
  ctx.shadowColor = `rgba(0,0,0,${0.12 + lift * 0.18})`
  ctx.shadowBlur = (6 + lift * 26) * u
  ctx.shadowOffsetY = (3 + lift * 18) * u
  ctx.fillStyle = n.color
  roundRect(ctx, -s / 2, -s / 2, s, s, 5 * u)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  // A slight curl at the bottom edge.
  const g = ctx.createLinearGradient(0, s * 0.3, 0, s / 2)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.06)')
  ctx.fillStyle = g
  ctx.fillRect(-s / 2, s * 0.3, s, s * 0.2)
  if (n.word) {
    ctx.fillStyle = '#1d1d1d'
    ctx.font = `600 ${s * 0.2}px 'Shantell Sans', cursive`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(n.word, 0, 0)
  }
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const u = Math.min(W, H) / 1080
  tldrawCanvas(ctx, W, H, u)
  if (!env.logo) return
  const v = env.variant
  const form = v === 1
  const { notes, box } = layout(W, H, env, form)

  if (!form) {
    const show = seg(p, 0.3, 0.33) * (1 - ease.inOut(seg(p, 0.88, 0.96)))
    ctx.save()
    ctx.globalAlpha = show
    ctx.drawImage(logoAt(env.logo, box.w, box.h), box.x, box.y)
    ctx.restore()
  }

  for (const n of notes) {
    const a = seg(p, n.arrive, n.arrive + 0.06)
    if (a <= 0) continue
    const l = seg(p, n.leave, n.leave + 0.1)
    if (l >= 1) continue
    const k = ease.outBack(a)
    const scale = lerp(1.3, 1, k) + ease.in(l) * 0.06
    const drop = ease.in(l)
    const side = n.side
    drawNote(ctx, n, u, (1 - a) * 0.8 + l, clamp(a * 3) * (1 - ease.in(seg(l, 0.5, 1))), scale, side * drop * 60 * u, drop * drop * 420 * u, side * drop * 0.5)
  }

  // One note stays: the welcome.
  if (!form) {
    const t = ease.outBack(seg(p, 0.58, 0.64)) * (1 - ease.inOut(seg(p, 0.9, 0.96)))
    if (t > 0) {
      const n: Note = {
        x: box.x + box.w + 40 * u,
        y: box.y - 50 * u,
        size: 150 * u,
        rot: 0.08,
        color: '#fdd866',
        word: null,
        arrive: 0,
        leave: 1,
        side: 1,
      }
      drawNote(ctx, n, u, 1 - t, clamp(t * 2), lerp(1.3, 1, t), 0, 0, 0)
      ctx.save()
      ctx.globalAlpha = clamp(t * 2)
      ctx.translate(n.x, n.y)
      ctx.rotate(0.08)
      ctx.fillStyle = '#1d1d1d'
      ctx.font = `600 ${25 * u}px 'Shantell Sans', cursive`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('welcome,', 0, -16 * u)
      ctx.fillText(`${env.name.toLowerCase()}!`, 0, 18 * u)
      ctx.restore()
    }
  }

  if (v === 2) {
    // Two cursors fly in from opposite sides and meet above the logo.
    const meetX = box.x + box.w / 2
    const meetY = box.y - 90 * u
    const go = ease.inOut(seg(p, 0.62, 0.72))
    const back = ease.inOut(seg(p, 0.8, 0.9))
    const hit = seg(p, 0.72, 0.78)
    const press = Math.sin(Math.PI * hit)
    for (const [side, name, col] of [
      [-1, 'tldraw', TL.blue],
      [1, env.name.toLowerCase(), TL.orange],
    ] as const) {
      const x = lerp(side < 0 ? -60 * u : W + 60 * u, meetX + side * 18 * u, go)
      const y = lerp(H * 0.2, meetY, go)
      const bx = lerp(x, side < 0 ? -60 * u : W + 60 * u, back)
      const by = lerp(y, H * 0.15, back)
      if (go > 0 && back < 1) cursor(ctx, bx, by, u, col, name, press)
    }
    if (hit > 0 && hit < 1) {
      ctx.save()
      ctx.strokeStyle = '#1d1d1d'
      ctx.lineWidth = 3.5 * u
      ctx.lineCap = 'round'
      ctx.globalAlpha = 1 - hit
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.42
        const r0 = (24 + hit * 24) * u
        const r1 = (42 + hit * 34) * u
        ctx.beginPath()
        ctx.moveTo(meetX + Math.cos(a) * r0, meetY + Math.sin(a) * r0)
        ctx.lineTo(meetX + Math.cos(a) * r1, meetY + Math.sin(a) * r1)
        ctx.stroke()
      }
      ctx.restore()
    }
  }
}
