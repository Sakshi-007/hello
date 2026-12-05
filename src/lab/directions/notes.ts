import { clamp, cursor, lerp, logoAt, madeWith, pageMenu, rng, roundRect, selection, TL, toolbar, TOOL, uiScale, type Ctx, type Direction, type Env } from '../kit'
import { codePanel, inWindow, roomId, stageBack, stageLayout, stageUI } from '../stage'

/**
 * "fun and colorful", rebuilt as one idea: a welcome wall.
 *
 * The customer's logo file is dragged onto a tldraw canvas and dropped. Three
 * people join; each puts a sticky note down under it and types a welcome. They
 * step aside, just below their notes, and the wall holds. Then the canvas pans on to
 * a clean stretch, ready for the next customer, which is also the loop.
 *
 * Everything is tldraw's own vocabulary at tldraw's own values (see
 * taste/tldraw): 200-unit notes 10 apart with the seeded note shadow, the draw
 * font at 400, collaborator cursors with name tags, a 70% outline in each
 * person's colour around the note they have selected.
 */
export const notes: Direction = {
  id: 'notes',
  title: 'Welcome wall: the logo lands, people leave notes',
  note: 'fun and colorful',
  idea: 'The customer’s logo file is dropped on a tldraw canvas. Three people join, each puts a sticky note under it and types a welcome, then steps aside. It holds, then the canvas pans on to a clean stretch for the next customer.',
  combines: 'multiplayer cursors, sticky notes',
  // 6 Dec: tldraw.dev's own stage (her screenshots): a black box, the interface over the canvas's edges, and the code that makes it.
  variants: ['Welcome wall', 'Black box', 'Code → canvas'],
  shortlisted: true, // Sakshi, 5 Dec night: promising, to be improved
  draw,
}

/* ------------------------------------------------------------ tldraw values */

export const NOTE = 200 // note side, canvas units
const GAP = 10 // tldraw's adjacentShapeMargin: the gap clone handles leave
const PAD = 16 // LABEL_PADDING
const LABEL = 32 // note label size xl: 16 × 2
const LEADING = 1.35
export const DEFAULT_NOTE = '#FCE19C' // the yellow every tldraw note starts as
// The other note fills of tldraw's light theme, by hue (yellow #FED49A left out: too close to the default).
export const NOTE_FILLS = ['#FC8282', '#FAA475', '#98D08A', '#6FC896', '#9BC4FD', '#8AA3FF', '#DFB0F9', '#DB91FD', '#F7A5A1']
// tldraw's 12 collaborator colours (USER_COLORS).
export const PEOPLE = ['#FF802B', '#EC5E41', '#F2555A', '#F04F88', '#E34BA9', '#BD54C6', '#9D5BD2', '#7B66DC', '#02B1CC', '#11B3A3', '#39B178', '#55B467']
export const NAMES = ['Ana', 'Kofi', 'Mei', 'Jonas', 'Priya', 'Teo', 'Sam', 'Lena', 'Ravi', 'Noor', 'Ines', 'Max']

/* ------------------------------------------------------------ motion values */

/** CSS-style cubic-bezier timing function. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s
  const by = (s: number) => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s
  return (t: number) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let lo = 0
    let hi = 1
    let s = t
    for (let i = 0; i < 24; i++) {
      const x = bx(s)
      if (Math.abs(x - t) < 1e-5) break
      if (x < t) lo = s
      else hi = s
      s = (lo + hi) / 2
    }
    return by(s)
  }
}
// The animate skill's strong curves: arrivals ease out, moves on screen ease in-out. No ease-in anywhere.
export const OUT = bezier(0.23, 1, 0.32, 1)
export const MOVE = bezier(0.77, 0, 0.175, 1)

const LOOP = 8000 // ms
const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)
const pressAt = (ms: number, at: number) => Math.sin(Math.PI * win(ms, at, 110))

/*
 * Timeline (ms). Lead: the logo. Support: the three people and their notes,
 * each a cause → effect chain (click → note → typing). Static: tldraw's UI.
 *   100   your cursor drags the file in from the bottom right
 *   800   drop: the logo appears selected (opacity + 0.97 → 1, 300 OUT)
 *  1350   click on empty canvas: deselected; your cursor leaves
 *  1250 / 1600 / 1830   three people set off (gaps shrink: 350, 230)
 *  +800  each clicks, the note is there at once and its lift settles (360 OUT); typing starts
 *         150 later, and they step aside to just below their note as it types
 *  ~3500 – 7000   the wall holds; cursors breathe a few pixels, like people do
 *  7000  the canvas pans one frame left (750 MOVE), carrying everything
 *  7750  empty canvas = the first frame
 */
// After the drop: the three people set off (the full-frame wall drops at 800).
const STARTS_AFTER = [450, 800, 1030]
const TRAVEL = 800
const PAN = 7000
const PAN_DUR = 750

/* ------------------------------------------------------------------ layout */

export interface Person {
  color: string
  name: string
  fill: string
  text: string
  lift: number
  from: [number, number] // screen px
  rest: [number, number] // offset from the note centre, canvas units
  bend: number
}

function people(env: Env, W: number, H: number, noteY: number): Person[] {
  const r = rng(env.seed + 7)
  const k = Math.floor(r() * PEOPLE.length)
  const f = Math.floor(r() * NOTE_FILLS.length)
  const names = [...NAMES].sort(() => r() - 0.5)
  const texts = ['welcome!', `hi ${env.name} 👋`, 'so glad you’re here']
  const froms: [number, number][] = [
    [-60, noteY + H * 0.18],
    [W * 0.62, H + 60],
    [W + 60, noteY - H * 0.1],
  ]
  // Just below their own note, so a name tag never covers a word or crosses a note's edge.
  const rests: [number, number][] = [
    [-42, 120],
    [-26, 134],
    [-56, 116],
  ]
  return [0, 1, 2].map((i) => ({
    color: PEOPLE[(k + i * 4) % PEOPLE.length],
    name: names[i],
    fill: i === 0 ? DEFAULT_NOTE : NOTE_FILLS[(f + (i - 1) * 4) % NOTE_FILLS.length],
    text: texts[i],
    lift: r() + 0.5,
    from: froms[i],
    rest: rests[i],
    bend: i === 1 ? -0.18 : 0.16,
  }))
}

/* --------------------------------------------------------------- drawing */

/** One CSS box-shadow layer, drawn the way the browser does (blur radius = 2σ, spread grows the shape). */
function boxShadow(ctx: Ctx, x: number, y: number, w: number, h: number, ox: number, oy: number, blur: number, spread: number, color: string) {
  const off = 20000
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = blur
  ctx.shadowOffsetX = ox + off
  ctx.shadowOffsetY = oy
  ctx.fillStyle = '#000'
  ctx.fillRect(x - spread - off, y - spread, w + spread * 2, h + spread * 2)
  ctx.restore()
}

/** Wrap and size a note label like tldraw: greedy lines; a word too wide shrinks the whole label. */
function label(ctx: Ctx, full: string, shown: string, z: number) {
  const inner = (NOTE - PAD * 2) * z
  let size = LABEL * z
  ctx.font = `400 ${size}px 'Shantell Sans', sans-serif`
  for (const word of full.split(' ')) {
    const w = ctx.measureText(word).width
    if (w > inner) size *= inner / w
  }
  ctx.font = `400 ${size}px 'Shantell Sans', sans-serif`
  const lines: string[] = []
  let line = ''
  for (const word of shown.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > inner) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return { lines, size }
}

export function drawNote(ctx: Ctx, cx: number, cy: number, z: number, p: Person, shown: string, land: number, alpha: number) {
  // Landing: it arrives a touch big with more lift, and settles onto the canvas.
  const s = lerp(1.03, 1, land)
  const lift = p.lift + (1 - land) * 1.6
  const side = NOTE * z * s
  const x = cx - side / 2
  const y = cy - side / 2
  const k = z * s
  ctx.save()
  ctx.globalAlpha *= alpha
  // tldraw's getNoteShadow at rotation 0.
  boxShadow(ctx, x, y, side, side, 0, Math.max(0, 5 - lift) * k, 5 * k, -5 * k, 'rgba(15,23,31,0.6)')
  boxShadow(ctx, x, y, side, side, 0, (4 + lift * 7) * k, (6 + lift * 7) * k, -(4 + lift * 6) * k, `rgba(15,23,31,${(0.3 + lift * 0.1).toFixed(2)})`)
  ctx.fillStyle = p.fill
  roundRect(ctx, x, y, side, side, 1 * k)
  ctx.fill()
  // The inset band along the top edge (0 48 10 -10 inset): a faint shade over the first ~38 units.
  const g = ctx.createLinearGradient(0, y, 0, y + 48 * k)
  g.addColorStop(0, 'rgba(15,23,44,0.024)')
  g.addColorStop(33 / 48, 'rgba(15,23,44,0.024)')
  g.addColorStop(43 / 48, 'rgba(15,23,44,0)')
  g.addColorStop(1, 'rgba(15,23,44,0)')
  ctx.fillStyle = g
  ctx.fillRect(x, y, side, 48 * k)
  if (shown) {
    const { lines, size } = label(ctx, p.text, shown, k)
    const lh = size * LEADING
    ctx.fillStyle = '#000000'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const top = cy - (lines.length * lh) / 2 + lh / 2
    lines.forEach((l, i) => ctx.fillText(l, cx, top + i * lh))
  }
  ctx.restore()
}

/** A point along a gentle arc from a to b (quadratic, bowed sideways by `bend`). */
function arc(a: [number, number], b: [number, number], bend: number, t: number): [number, number] {
  const mx = (a[0] + b[0]) / 2
  const my = (a[1] + b[1]) / 2
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const c: [number, number] = [mx - dy * bend, my + dx * bend]
  const q = 1 - t
  return [q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]]
}

interface Fit {
  /** Cursor and selection scale. */
  S: number
  /** Where the logo, notes and people may go, in window pixels (the people's names hang below). */
  x0: number
  x1: number
  top: number
  bottom: number
  /** The logo arrives here (ms). */
  drop: number
  /** Your cursor drags the file in. Without it the logo is simply there at `drop`, as a shared room loads. */
  you: boolean
}

/** The wall itself, on a tldraw canvas `W` x `H` (the frame, or a stage's window). */
function wall(ctx: Ctx, W: number, H: number, ms: number, env: Env, fit: Fit) {
  const { S, top, bottom, drop: DROP, you } = fit
  const DESELECT = DROP + 550
  const STARTS = STARTS_AFTER.map((t) => DROP + t)
  ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
  ctx.fillRect(0, 0, W, H)

  if (env.logo) {
    const logo = env.logo
    const a = logo.width / logo.height
    let lw = Math.min(620, Math.sqrt(90000 * a))
    let lh = lw / a
    if (lh > 260) {
      lh = 260
      lw = lh * a
    }
    const rowW = NOTE * 3 + GAP * 2
    const between = 52
    const compH = lh + between + NOTE
    // Fit the logo, the notes and the people resting under them (40 units + a name tag).
    const z = Math.min((fit.x1 - fit.x0) / rowW, ((bottom - top) * 0.92 - 42 * S) / (compH + 40))
    const panX = -MOVE(win(ms, PAN, PAN_DUR)) * (W + rowW * z)
    const cx = (fit.x0 + fit.x1) / 2 + panX
    const cy = (top + bottom) / 2 - (40 * z + 42 * S) / 2
    const X = (x: number) => cx + x * z
    const Y = (y: number) => cy + y * z

    const logoBox = { x: X(-lw / 2), y: Y(-compH / 2), w: lw * z, h: lh * z }
    const noteCY = Y(-compH / 2 + lh + between + NOTE / 2)
    const noteCX = (i: number) => X(-rowW / 2 + NOTE / 2 + i * (NOTE + GAP))
    const ppl = people(env, W, H, noteCY)

    // The logo: appears at the drop, selected; a click on empty canvas clears it.
    const shown = win(ms, DROP, 300)
    if (shown > 0) {
      const k = OUT(shown)
      const s = lerp(0.97, 1, k)
      const ox = logoBox.x + logoBox.w / 2
      const oy = logoBox.y + logoBox.h / 2
      ctx.save()
      ctx.globalAlpha = k
      ctx.translate(ox, oy)
      ctx.scale(s, s)
      ctx.drawImage(logoAt(logo, logoBox.w, logoBox.h), -logoBox.w / 2, -logoBox.h / 2, logoBox.w, logoBox.h)
      ctx.restore()
      if (you && ms < DESELECT + 30) selection(ctx, logoBox, S)
    }

    // The notes, under the people's cursors.
    const state = ppl.map((person, i) => {
      const arrive = STARTS[i] + TRAVEL
      const landAt = arrive + 60
      const typeAt = landAt + 150
      const chars = [...person.text]
      const typed = Math.floor(clamp((ms - typeAt) / 42, 0, chars.length) / 2) * 2
      const n = ms >= typeAt + chars.length * 42 ? chars.length : typed
      return { arrive, landAt, typeAt, text: chars.slice(0, n).join('') }
    })
    ppl.forEach((person, i) => {
      const st = state[i]
      const land = win(ms, st.landAt, 360)
      if (ms < st.landAt) return
      // Like tldraw, the note is there, opaque, the moment the click lands (a fade would let
      // its own shadow show through the paper); only its lift settles.
      drawNote(ctx, noteCX(i), noteCY, z, person, st.text, OUT(land), 1)
      // Their selection, as everyone else sees it: 1.5px at 70% in their colour.
      const side = NOTE * z
      ctx.save()
      ctx.globalAlpha = 0.7
      ctx.strokeStyle = person.color
      ctx.lineWidth = 1.5 * S
      ctx.strokeRect(noteCX(i) - side / 2, noteCY - side / 2, side, side)
      ctx.restore()
    })

    // The people.
    ppl.forEach((person, i) => {
      const st = state[i]
      const t0 = STARTS[i]
      if (ms < t0) return
      const target: [number, number] = [noteCX(i), noteCY]
      const rest: [number, number] = [noteCX(i) + person.rest[0] * z, noteCY + person.rest[1] * z]
      let pt: [number, number]
      if (ms < st.typeAt) pt = arc([person.from[0] + panX, person.from[1]], target, person.bend, MOVE(win(ms, t0, TRAVEL)))
      else pt = arc(target, rest, 0.1, MOVE(win(ms, st.typeAt, 520)))
      // Once settled, a hand on a mouse is never perfectly still.
      const idle = win(ms, st.typeAt + 520, 400)
      const ph = (ms / 1000) * (0.55 + i * 0.13) + i * 2.1
      pt = [pt[0] + idle * Math.sin(ph) * 3 * S, pt[1] + idle * Math.cos(ph * 0.8) * 2.2 * S]
      cursor(ctx, pt[0], pt[1], S, person.color, person.name, pressAt(ms, st.arrive))
    })

    // You: drag the file in, drop it, click away, leave.
    if (you && ms < DROP + 1500) {
      // tldraw centres a dropped image on the pointer.
      const drop: [number, number] = [logoBox.x + logoBox.w / 2, logoBox.y + logoBox.h / 2]
      const away: [number, number] = [logoBox.x + logoBox.w + 70 * S, logoBox.y + logoBox.h + 30 * S]
      const enter: [number, number] = [W + 40 * S, H * 0.82]
      const exit: [number, number] = [W + 40 * S, H + 40 * S]
      let pt: [number, number]
      if (ms < DROP) pt = arc(enter, drop, 0.14, MOVE(win(ms, 100, DROP - 100)))
      else if (ms < DESELECT) pt = arc(drop, away, 0.1, MOVE(win(ms, DROP + 80, 420)))
      else pt = arc(away, exit, -0.1, MOVE(win(ms, DESELECT + 160, 700)))
      if (ms < DROP) {
        // The drag image the system draws: the file, small and see-through, under the pointer.
        const gw = Math.min(150 * S, 110 * S * Math.sqrt(a))
        const gh = gw / a
        ctx.save()
        ctx.globalAlpha = 0.55
        ctx.drawImage(logoAt(logo, gw, gh), pt[0] - gw / 2, pt[1] - gh / 2, gw, gh)
        ctx.restore()
      }
      cursor(ctx, pt[0], pt[1], S, '#000000', undefined, pressAt(ms, DESELECT) + pressAt(ms, DROP - 60))
    }
  }

}

/* The stage variants' clock (ms). In "Code → canvas" the customer's name is typed into the
   room id at a person's pace (about 115 ms a key, faster for long names), the save lands
   150 ms later, and the room loads: the logo is there. Everything after keeps the wall's own
   spacing. At the pan the name is double-clicked and deleted, so the code is back to an empty
   room when the loop starts again. */
const TYPE_AT = 250
const RUN = 1100
const SELECT_AT = PAN + 60
const DELETE_AT = PAN + 330

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * LOOP
  const u = Math.min(W, H) / 1080
  if (env.variant === 0) {
    // tldraw's interface at 200% in 9:16 (170% where height is short), so names and tools read on a phone.
    const S = (W < H ? 2 : 1.7) * u
    const ui = uiScale(W, S) // tldraw's interface, at its desktop size so the badge sits beside the toolbar
    // Between the page menu and the toolbar's quick-actions tray.
    const x = W * (W < H ? 0.06 : 0.1)
    wall(ctx, W, H, ms, env, { S, x0: x, x1: W - x, top: 76 * ui, bottom: H - (8 + 48 + 42 + 16) * ui, drop: 800, you: true })
    // tldraw's interface. It never moves.
    pageMenu(ctx, 12 * ui, 12 * ui, ui)
    toolbar(ctx, W / 2, H - 8 * ui, ui, TOOL.select)
    madeWith(ctx, W, H, ui)
    return
  }

  const code = env.variant === 2
  const st = stageLayout(W, H, code)
  stageBack(ctx, W, H, st)
  const { win: w, ui, panel } = st
  // Keep the wall clear of the style panel: below it at full width, or beside it at full height,
  // whichever lets it be bigger.
  const edge = 28 * ui
  const pw = w.x + w.w - panel.x + edge
  const tray = (19 + 42 + 16) * ui
  const below = { x0: edge, x1: w.w - edge, top: panel.y + panel.h - w.y + edge, bottom: w.h - tray }
  const beside = { x0: pw, x1: w.w - pw, top: 24 * ui, bottom: w.h - tray }
  const room = (b: typeof below) => Math.min((b.x1 - b.x0) / 620, ((b.bottom - b.top) * 0.92 - 42 * ui) / 552)
  const area = room(below) > room(beside) ? below : beside
  const done = inWindow(ctx, W, H, st)
  wall(ctx, w.w, w.h, ms, env, { S: ui, ...area, drop: code ? RUN : 800, you: !code })
  done()
  stageUI(ctx, st, TOOL.select)
  if (code && st.code) {
    const name = roomId(env.name)
    const per = Math.min(115, (RUN - 150 - TYPE_AT) / name.length)
    const n = ms >= DELETE_AT ? 0 : clamp(Math.floor((ms - TYPE_AT) / per) + 1, 0, name.length)
    const typing = ms >= TYPE_AT && ms < TYPE_AT + per * (name.length + 1)
    const blink = Math.floor(ms / 500) % 2 === 0
    codePanel(ctx, st.code, u, {
      typed: name.slice(0, n),
      selected: ms >= SELECT_AT && ms < DELETE_AT,
      caret: typing || blink,
    })
  }
}
