import { clamp, hexToRgb, lerp, roundRect, TL, type Box, type Ctx, type Direction, type Env } from '../kit'
import { aim, at, minJerk, type Move, type P } from '../hand'
import { brandColour } from '../brands'
import { opticalShift } from '../../lib/logo'
import { drawPlayer, person, type Beat, type Player } from '../making'
import { crew } from './split'
import { logoOne } from './split-pull'
import { crossing, drawer, semicolonPath, spring } from './snap'
import {
  BLACK,
  chrome,
  closeOf,
  DARK,
  face,
  GUT,
  handBlueOf,
  inHand,
  making,
  OPEN,
  plan,
  pushAt,
  RC,
  rr,
  smoothA,
  tileBox,
  WHITE,
  type Id,
  type Plan,
  type St,
} from './option-d'

/*
 * Recommended B (Sakshi's brief, 7 Dec): Recommended (Option D) with a new bento beat. D's tiles move
 * like a motion-graphics shuffle, common launch-video language; here they're shapes on a tldraw page in
 * dark mode (the black), moved by people, so it feels like someone using the tool, not an animator.
 * Everything else is D's: the mark on black, the black-to-canvas cut, Mei's "Welcome to tldraw", the
 * zoom, three people, the close, 9 s.
 *
 * Her revision (7 Dec, night): the first B1 did too much (five moves and three clicks in under 3 s, two people
 * at once, Mei coming in before their tile had landed); a viewer in a feed sees it once. Now: the grid
 * forms, slowly, then two moves, one person at a time, and nothing else moving while they do:
 *
 *   0.1 s  the grid forms out of the mark (her pick, 7 Dec night, of three ways in): the mark grows to a tile's
 *          size and Select, Build on top and the hand slide out from behind it to three corners of the
 *          bento, one motion (a beat between tiles, as D's cascade). The fourth corner, top left, is empty.
 *   ~0.75  the left person (crew 0) comes in, takes the mark and drags it into the empty corner: it snaps
 *          on both axes (tldraw's red lines). Their tile was under it all along (the one moment of wit).
 *   ~1.45  as the mark lands, the right person (crew 2) comes in, clicks their tile by its corner (the blue
 *          selection moves to it) and pulls that corner out, alt (from the centre), into the canvas: its
 *          top and bottom snap to the tiles each side. Then a click off, past the corner: the page is clear.
 *   then   Mei brings "Welcome to tldraw" onto the canvas, as in D, once their tile is still.
 *
 * Cut from the first B1: the pair and the hand carried in (now the grid forms on its own), the mark's
 * resize (it grows as the grid forms), and the left person's clicks (their selection goes as the right
 * person picks their tile: one selection on screen at a time, as if they pressed Esc).
 *
 * What tldraw shows is tldraw's own (5.x source, read 7 Dec: SelectionForegroundOverlayUtil,
 * SnapIndicatorOverlayUtil, ShapeIndicatorOverlayUtil, defaultThemes):
 *   - pressing a shape selects it: its outline and a 1.5 px box in the selection blue, with 8 px
 *     square handles filled with the dark background; the box and the handles hide while it's dragged
 *     or resized, and come back on release;
 *   - while dragging or resizing, a snap: within 8 px of lining up, the shape jumps the rest in one
 *     frame and red lines (hsl 0 76% 60%, 1 px) run through the lined-up corners and centres, with a
 *     small x at each;
 *   - a shape has to be selected before its handles can be grabbed; alt resizes from the centre.
 * The liberty (her rule: only cursors get liberty): tldraw shows the box, handles and snap lines only to
 * you; here they follow whoever pressed last.
 *
 * Feel: connected (each person sets off as the last move lands), no dead holds, drags that overshoot a
 * few px and settle, snaps that land in one frame. One easing family: hand.ts's two minimum-jerk strokes
 * (a long one a little past, a short one back) for every move, the grid's included.
 */

const LOOP = 9000
/** How quick a hand gets somewhere: Fitts's time times this (hand.ts), people who know the tool. */
const PACE = 0.6
/** On the target before pressing, and button down before the drag moves. */
const SETTLE = 60
const HOLD = 50
/** After release, before the hand drifts. */
const AFTER = 40
/** tldraw's snap distance, in its own (screen) px. */
const SNAP_PX = 8
const SNAP = 'hsl(0, 76%, 60%)'
const SELECT = 'hsl(214, 84%, 56%)' // tldraw's selectionStroke
const DARK_BG = 'hsl(240, 5%, 6.5%)' // tldraw's dark background: the handles' fill
const TILE = 106
/** A name tag's width, in tldraw px: room enough for a long name, so a cursor off the screen leaves no tag showing. */
const TAG = 90

/** The grid forming: it sets off as the mark lands (the seam), each tile slides out this long, the
 * tiles a beat apart (D's cascade, so it reads as one motion), a little past their place and back. */
const GRID0 = 100
const GRID_T = 650
const GRID_LAG: Record<string, number> = { mark: 0, select: 20, build: 40, hand: 60 }
const GRID_OVER = 0.03
/** The grid has formed once the last tile is this far through its slide (the rest is under half a pixel). */
const FORMED = 0.95

/** A tile's way out of the mark, 0 → 1, as a hand drags (hand.ts): one stroke a little past, a short one back. */
const slide = (t: number) => minJerk(t / 0.8) * (1 + GRID_OVER) - minJerk((t - 0.68) / 0.32) * GRID_OVER

/* ---------------------------------------------------------------- the script */

/** A box by its centre, in plan pixels (1080p, from the screen's centre). */
type Bx = { x: number; y: number; w: number; h: number }
type Boxes = Partial<Record<Id, Bx>>

type Drag = { kind: 'drag'; by: number; ids: Id[]; press: number; move: Move; release: number; from: Boxes; to: Boxes; snap: [boolean, boolean] }
type Resize = { kind: 'resize'; by: number; ids: Id[]; press: number; move: Move; release: number; from: Boxes; to: Boxes; anchor: P; handle: P; centred: boolean; snap: [boolean, boolean] }
type Click = { kind: 'click'; by: number; ids: Id[]; press: number; release: number }
/** Esc: their selection goes, and nothing on screen moves for it. */
type Esc = { kind: 'esc'; by: number; ids: Id[]; press: number }
type Act = Drag | Resize | Click | Esc

/** The grid forming out of the mark: every tile from `from` to `to`, starting at `t0` (+ its lag), `dur` long. */
type Grid = { t0: number; dur: number; from: Boxes; to: Boxes }

const IDS: Id[] = ['partner', 'mark', 'select', 'build', 'hand']
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
const ctr = (b: Bx): P => [b.x, b.y]
const sqb = (c: P, s: number): Bx => ({ x: c[0], y: c[1], w: s, h: s })
const mix = (a: Bx, b: Bx, k: number): Bx => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) })
/** A box between two corners. */
const between = (a: P, b: P): Bx => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) })
/** Snap points: the four corners and the centre (tldraw's, for a rectangle or a selection's bounds). */
const pointsOf = (b: Bx): P[] => [
  [b.x - b.w / 2, b.y - b.h / 2],
  [b.x + b.w / 2, b.y - b.h / 2],
  [b.x - b.w / 2, b.y + b.h / 2],
  [b.x + b.w / 2, b.y + b.h / 2],
  [b.x, b.y],
]

/** The bounds of several boxes. */
function boundsOf(bs: Bx[]): Bx {
  const l = Math.min(...bs.map((b) => b.x - b.w / 2))
  const t = Math.min(...bs.map((b) => b.y - b.h / 2))
  const r = Math.max(...bs.map((b) => b.x + b.w / 2))
  const d = Math.max(...bs.map((b) => b.y + b.h / 2))
  return between([l, t], [r, d])
}

/** Whether a box, where it lands, lines up with any of `others` on each axis (so tldraw would snap it there). */
function lines(b: Bx, others: Bx[]): [boolean, boolean] {
  const mine = pointsOf(b)
  const theirs = others.flatMap(pointsOf)
  const on = (i: 0 | 1) => mine.some((p) => theirs.some((q) => Math.abs(p[i] - q[i]) < 0.01))
  return [on(0), on(1)]
}

/** Someone at work: where their hand is, when it's free, and their beats so far. */
class Hand {
  beats: Beat[] = []
  constructor(
    public by: number,
    public pos: P,
    public t: number,
    /** Whether a pointer there can be seen (its name tag included). */
    public seen: (p: P) => boolean,
  ) {}
  /** Set off for `p` (a target `width` wide) once free and no sooner than `setOff`, and press there. With
   * `appear`, from off the screen: they set off so as to come into view at `appear`, not before (the part
   * of the way off the screen takes no screen time). */
  reach(p: P, width: number, setOff: number, appear?: number): { press: number; moves: Move[] } {
    let t0 = Math.max(this.t, setOff)
    if (Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]) < 1) return { press: t0 + SETTLE, moves: [] }
    if (appear !== undefined) {
      const dry = aim(this.pos, p, 0, { width, pace: PACE })
      let off = 0
      while (off < dry.t1 && !this.seen(at(dry, off))) off += 2
      t0 = Math.max(this.t, appear - off)
    }
    const m = aim(this.pos, p, t0, { width, pace: PACE })
    this.pos = p
    return { press: m.t1 + SETTLE, moves: [m] }
  }
  /** With the button down since `press`, drag to `to`, overshooting a little (`short` < 0) and settling. */
  dragTo(to: P, width: number, press: number, short = -0.04): Move {
    const m = aim(this.pos, to, press + HOLD, { width, drag: true, short, side: 0.012, bow: 0.05, pace: PACE })
    this.pos = to
    this.t = m.t1 + AFTER
    return m
  }
  beat(moves: Move[], presses: number[]) {
    const begins = Math.min(...moves.map((m) => m.t0), ...presses)
    this.beats.push({ begins, moves, presses, rests: this.t })
  }
}

/**
 * The beat, from the mark to their tile as the canvas: the grid forming, then the people's actions on
 * the tiles, in wide coordinates (9:16 turns it a quarter, as D's plan does).
 */
function script(G: PlanB, W: number, H: number) {
  const { u, wide, K, turn } = G
  // Turned a quarter (`turn` 1), or mid-switch to or from 9:16 a share of the way (D's plan, Env.between).
  const tp = (p: P): P => (turn <= 0 ? p : turn >= 1 ? [p[1], p[0]] : [lerp(p[0], p[1], turn), lerp(p[1], p[0], turn)])
  const tb = (b: Bx): Bx =>
    turn <= 0 ? b : turn >= 1 ? { x: b.y, y: b.x, w: b.h, h: b.w } : { x: lerp(b.x, b.y, turn), y: lerp(b.y, b.x, turn), w: lerp(b.w, b.h, turn), h: lerp(b.h, b.w, turn) }
  // D's last layout (her frame 5), wide: their tile as the canvas in the middle, two tiles each side.
  const cl = (wide ? G.canvasW : G.canvasH) / u
  const ch = (wide ? G.canvasH : G.canvasW) / u
  const t4 = (ch - GUT) / 2
  const sx = cl / 2 + GUT + t4 / 2
  const sy = t4 / 2 + GUT / 2
  const END: Record<Id, Bx> = {
    mark: sqb([-sx, -sy], t4),
    select: sqb([sx, -sy], t4),
    build: sqb([sx, sy], t4),
    hand: sqb([-sx, sy], t4),
    partner: { x: 0, y: 0, w: cl, h: ch },
  }
  // The screen's half extents, wide; a name tag's width; tldraw's snap distance (all in plan px).
  const ex = (wide ? W : H) / (2 * u)
  const ey = (wide ? H : W) / (2 * u)
  const tagW = (TAG * K) / u
  const thr = (SNAP_PX * K) / u

  // 1. The grid forms out of the mark: it grows to a tile's size where it is, and the other three slide
  // out from behind it (a little smaller than it, so none shows round it before it moves) to their
  // corners. The top-left corner is left for the mark.
  const out = sqb([0, 0], 0.9 * TILE)
  const grid: Grid = {
    t0: GRID0,
    dur: GRID_T,
    from: { mark: sqb([0, 0], TILE), select: out, build: out, hand: out },
    to: { mark: sqb([0, 0], t4), select: END.select, build: END.build, hand: END.hand },
  }
  const formed = GRID0 + Math.max(...Object.values(GRID_LAG)) + FORMED * GRID_T

  const acts: Act[] = []
  const now: Boxes = { partner: sqb([0, 0], TILE), ...grid.to }
  const others = (ids: Id[]) => (Object.keys(now) as Id[]).filter((id) => !ids.includes(id)).map((id) => now[id]!)
  // Off the screen at first, a way off (their mouse is elsewhere), so they come in already on the move:
  // the left person from above (9:16: from the left), the right one from below (9:16: the right).
  const seen = (p: P) => Math.abs(p[0]) < ex + tagW && Math.abs(p[1]) < ey + tagW
  const L = new Hand(0, [-0.25 * ex, -(ey + 400)], 0, seen)
  const R = new Hand(2, [0.06 * ex, ey + 350], 0, seen)
  const starts: P[] = [L.pos, R.pos]

  // 2. The left person takes the mark and drags it into the empty corner: it lines up with Select's top
  // and the hand's left, so it snaps on both axes. Their tile was right under it. They hold it low on the
  // left on the screen (9:16 too: the plan is turned), so where they let go and rest, they and their
  // name tag are clear of the semicolon and of the tiles beside it.
  const g0: P = tp([-0.36 * t4, 0.27 * t4])
  const r1 = L.reach(g0, t4, 0, formed)
  const m1 = L.dragTo(add(g0, ctr(END.mark)), t4, r1.press)
  acts.push({ kind: 'drag', by: 0, ids: ['mark'], press: r1.press, move: m1, release: m1.t1, from: { mark: { ...now.mark! } }, to: { mark: END.mark }, snap: lines(END.mark, others(['mark'])) })
  L.beat([...r1.moves, m1], [r1.press])
  now.mark = END.mark

  // 3. As it lands, the right person comes into view: clicks their tile just inside its bottom-right corner
  // (tldraw needs a shape selected before its handles can be grabbed), and the left person's selection
  // goes as theirs comes; then, the handle now under their pointer, pulls the corner out, alt (from the
  // centre), into the canvas. It lines up top and bottom with the tiles each side, so it snaps on y.
  const pc: P = [TILE / 2 - 6, TILE / 2 - 6]
  const pick = R.reach(pc, TILE, 0, m1.t1)
  R.t = pick.press + 110
  acts.push({ kind: 'click', by: 2, ids: ['partner'], press: pick.press, release: pick.press + 110 })
  acts.push({ kind: 'esc', by: 0, ids: [], press: pick.press })
  R.beat(pick.moves, [pick.press])
  const corner: P = [TILE / 2, TILE / 2]
  const grab = { press: R.t + 40, moves: [] as Move[] }
  const m2 = R.dragTo(add(pc, sub([cl / 2, ch / 2], corner)), 40, grab.press, -0.05)
  acts.push({ kind: 'resize', by: 2, ids: ['partner'], press: grab.press, move: m2, release: m2.t1, from: { partner: { ...now.partner! } }, to: { partner: END.partner }, anchor: [0, 0], handle: corner, centred: true, snap: lines(END.partner, others(['partner'])) })
  R.beat([...grab.moves, m2], [grab.press])
  now.partner = END.partner

  // 4. And clicks off, straight from the release, just past the corner, in the gutter (empty canvas, no
  // aiming to speak of): nothing selected when Mei comes in.
  R.t = m2.t1
  const off = R.reach([cl / 2 + GUT / 2, ch / 2 + GUT / 2 + 4], 40, R.t)
  off.press -= 20
  R.t = off.press + 110 + AFTER
  acts.push({ kind: 'click', by: 2, ids: [], press: off.press, release: off.press + 110 })
  R.beat(off.moves, [off.press])

  // Into the screen's orientation.
  const tpm = (m: Move): Move => (turn <= 0 ? m : { ...m, from: tp(m.from), to: tp(m.to), strokes: m.strokes.map((s) => ({ ...s, d: tp(s.d), bow: lerp(s.bow, -s.bow, turn) })) })
  // Their tile as the canvas stays the screen's shape, turned or not (it becomes the window).
  const tpBoxes = (bs: Boxes): Boxes => Object.fromEntries(Object.entries(bs).map(([id, b]) => [id, id === 'partner' && b!.x === 0 && b!.y === 0 && b!.w === cl && b!.h === ch ? { x: 0, y: 0, w: G.canvasW / u, h: G.canvasH / u } : tb(b!)])) as Boxes
  const sn = (s: [boolean, boolean]): [boolean, boolean] => (turn < 0.5 ? s : [s[1], s[0]])
  const acted: Act[] = acts.map((a) => {
    if (a.kind === 'click' || a.kind === 'esc') return a
    if (a.kind === 'drag') return { ...a, move: tpm(a.move), from: tpBoxes(a.from), to: tpBoxes(a.to), snap: sn(a.snap) }
    return { ...a, move: tpm(a.move), from: tpBoxes(a.from), to: tpBoxes(a.to), anchor: tp(a.anchor), handle: tp(a.handle), snap: sn(a.snap) }
  })
  const parts = [L, R].map((h, i) => person(h.by, tp(starts[i]), 0, ...h.beats.map((b) => ({ ...b, moves: b.moves.map(tpm) }))))
  return {
    acts: acted,
    parts,
    thr,
    cl,
    grid: { ...grid, from: tpBoxes(grid.from), to: tpBoxes(grid.to) },
    start: { mark: tb(sqb([0, 0], TILE)), partner: tb(sqb([0, 0], TILE)) } as Boxes,
    /** When the grid has formed and the first person comes into view. */
    formed,
    /** When their tile is the canvas, still (the resize's last few px settled). */
    settled: m2.t1,
    /** When nothing is selected any more (the click off). */
    clear: off.press,
  }
}

type Script = ReturnType<typeof script>

/* ---------------------------------------------------------------- the tiles at a moment */

type Live = { boxes: Boxes; snapped: Map<Act, [boolean, boolean]> }

/** Every tile at `ms`: the grid forming, then each action in turn, from the boxes it found to the ones it leaves. */
function liveAt(S: Script, ms: number): Live {
  const boxes: Boxes = { ...S.start }
  const g = S.grid
  for (const id of Object.keys(g.to) as Id[]) {
    const k = (ms - g.t0 - (GRID_LAG[id] ?? 0)) / g.dur
    // A tile not out yet is behind the mark, not drawn (the mark, landing from the last loop, is a touch smaller).
    if (k <= 0 && id !== 'mark') continue
    boxes[id] = mix(g.from[id]!, g.to[id]!, slide(clamp(k)))
  }
  const snapped = new Map<Act, [boolean, boolean]>()
  for (const a of S.acts) {
    if (a.kind === 'click' || a.kind === 'esc') continue
    if (ms < a.press) continue
    if (ms >= a.release) {
      Object.assign(boxes, a.to)
      continue
    }
    Object.assign(boxes, a.from)
    if (ms < a.move.t0) continue
    const d = sub(at(a.move, ms), a.move.from)
    const id = a.ids[0]
    if (a.kind === 'drag') {
      const want: P = [a.to[id]!.x - a.from[id]!.x, a.to[id]!.y - a.from[id]!.y]
      const s: [boolean, boolean] = [a.snap[0] && Math.abs(d[0] - want[0]) < S.thr, a.snap[1] && Math.abs(d[1] - want[1]) < S.thr]
      const dd: P = [s[0] ? want[0] : d[0], s[1] ? want[1] : d[1]]
      boxes[id] = { ...a.from[id]!, x: a.from[id]!.x + dd[0], y: a.from[id]!.y + dd[1] }
      snapped.set(a, s)
    } else {
      const hnd = add(a.handle, d)
      const goal = a.to[id]!
      let b: Bx = a.centred ? { x: a.anchor[0], y: a.anchor[1], w: 2 * Math.abs(hnd[0] - a.anchor[0]), h: 2 * Math.abs(hnd[1] - a.anchor[1]) } : between(a.anchor, hnd)
      // The snap: an edge that will line up jumps there once it's within reach.
      const k = a.centred ? 2 : 1
      const sx = a.snap[0] && Math.abs(b.w - goal.w) / k < S.thr
      const sy = a.snap[1] && Math.abs(b.h - goal.h) / k < S.thr
      if (sx) b = { ...b, x: goal.x, w: goal.w }
      if (sy) b = { ...b, y: goal.y, h: goal.h }
      boxes[id] = b
      snapped.set(a, [sx, sy])
    }
  }
  return { boxes, snapped }
}

/* ---------------------------------------------------------------- tldraw's feedback */

type View = { C: P; z: number; K: number }
const toScreen = (v: View, p: P): P => [v.C[0] + p[0] * v.z, v.C[1] + p[1] * v.z]
const boxScreen = (v: View, b: Bx): Box => ({ x: v.C[0] + (b.x - b.w / 2) * v.z, y: v.C[1] + (b.y - b.h / 2) * v.z, w: b.w * v.z, h: b.h * v.z })

/** tldraw's selection box (1.5 px, the selection blue) and, at rest, its four 8 px corner handles (dark mode). */
function selectionBox(ctx: Ctx, b: Box, K: number, handles: boolean) {
  ctx.save()
  ctx.strokeStyle = SELECT
  ctx.lineWidth = 1.5 * K
  ctx.strokeRect(b.x, b.y, b.w, b.h)
  if (handles) {
    const hs = 8 * K
    for (const [px, py] of [
      [b.x, b.y],
      [b.x + b.w, b.y],
      [b.x, b.y + b.h],
      [b.x + b.w, b.y + b.h],
    ]) {
      ctx.fillStyle = DARK_BG
      ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs)
      ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs)
    }
  }
  ctx.restore()
}

/** A shape's indicator: its outline (here a tile's rounded square), 1.5 px. */
function indicator(ctx: Ctx, b: Box, r: number, color: string, K: number, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * K
  ctx.beginPath()
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.max(0, r))
  ctx.stroke()
  ctx.restore()
}

/** tldraw's snap lines: through every point lined up with the moving selection's bounds, an x at each (SnapIndicatorOverlayUtil). */
function snapLines(ctx: Ctx, v: View, moving: Bx, others: Bx[], on: [boolean, boolean]) {
  const mine = pointsOf(moving)
  const theirs = others.flatMap(pointsOf)
  const l = 2.5 * v.K
  ctx.save()
  ctx.strokeStyle = SNAP
  ctx.lineWidth = v.K
  for (const axis of [0, 1] as const) {
    if (!on[axis]) continue
    const values = new Set<number>()
    for (const p of mine) if (theirs.some((q) => Math.abs(p[axis] - q[axis]) < 0.01)) values.add(Math.round(p[axis] * 100) / 100)
    for (const val of values) {
      const pts = [...mine, ...theirs].filter((p) => Math.abs(p[axis] - val) < 0.01).map((p) => toScreen(v, p))
      const o = axis === 0 ? 1 : 0
      const lo = pts.reduce((a, p) => (p[o] < a[o] ? p : a))
      const hi = pts.reduce((a, p) => (p[o] > a[o] ? p : a))
      ctx.beginPath()
      ctx.moveTo(lo[0], lo[1])
      ctx.lineTo(hi[0], hi[1])
      for (const [x, y] of pts) {
        ctx.moveTo(x - l, y - l)
        ctx.lineTo(x + l, y + l)
        ctx.moveTo(x - l, y + l)
        ctx.lineTo(x + l, y - l)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
}

const rOf = (id: Id, b: Bx, cl: number) => (id === 'partner' ? lerp(8, 20, clamp((b.w - TILE) / (cl - TILE))) : (8 / TILE) * Math.min(b.w, b.h))

/** Everyone's selection and what tldraw shows for it, at `ms`: whoever pressed last gets tldraw's own
 * (blue) view; anyone else's selection is drawn as tldraw draws a collaborator's, in their colour. */
function feedback(ctx: Ctx, S: Script, live: Live, ms: number, v: View, colours: string[]) {
  const done = S.acts.filter((a) => a.press <= ms).sort((a, b) => a.press - b.press)
  const pressed = done.filter((a) => a.kind !== 'esc')
  if (!pressed.length) return
  const latest = pressed[pressed.length - 1].by
  const vis = (id: Id) => live.boxes[id]
  for (const by of [0, 2]) {
    const mine = done.filter((a) => a.by === by)
    if (!mine.length) continue
    const a = mine[mine.length - 1]
    const local = by === latest
    const sel = (ids: Id[], handles: boolean) => {
      const bs = ids.map(vis).filter((b): b is Bx => !!b)
      if (!bs.length) return
      for (const id of ids) {
        const b = vis(id)
        if (b) indicator(ctx, boxScreen(v, b), rOf(id, b, S.cl) * v.z, local ? SELECT : colours[by], v.K, local ? 1 : 0.7)
      }
      if (local) selectionBox(ctx, boxScreen(v, boundsOf(bs)), v.K, handles)
    }
    // A click selects what's under it (nothing: a click off); Esc selects nothing.
    if (a.kind === 'click' || a.kind === 'esc') {
      if (a.ids.length) sel(a.ids, true)
      continue
    }
    // A drag or a resize: the box and handles while pressing and at rest; while it moves, only the
    // snap lines (yours alone), or a collaborator's outline.
    if (ms < a.move.t0 || ms >= a.release) sel(a.ids, true)
    else if (!local) sel(a.ids, false)
    else {
      const on = live.snapped.get(a) ?? [false, false]
      if (on[0] || on[1]) {
        const moving = boundsOf(a.ids.map(vis).filter((b): b is Bx => !!b))
        const rest = IDS.filter((id) => !a.ids.includes(id)).map(vis).filter((b): b is Bx => !!b)
        snapLines(ctx, v, moving, rest, on)
      }
    }
  }
}

/* ---------------------------------------------------------------- drawing */

/** Their wordmark on their tile before the cut, as D draws it, its place following the tile's size:
 * centred and fitted while it's a square (`e` 0), at the canvas's spot for it once it's the canvas (1).
 * `cT`: the canvas's zoom in the tile at the canvas's size; smaller tiles show it smaller, by width. */
function wordmark(ctx: Ctx, G: PlanB, env: Env, b: Box & { r: number }, e: number, cT: number, P: number, brand: string) {
  if (!env.logo) return
  const { L } = G
  const r = L.lw / L.lh
  const fw = Math.min(0.72 * b.w, 0.36 * b.h * r)
  const fit: Box = { x: b.x + b.w / 2 - fw / 2, y: b.y + b.h / 2 - fw / r / 2 + opticalShift(env.logo, fw / r), w: fw, h: fw / r }
  const k = cT * (b.w / (G.canvasW * P))
  const mw = L.lw * k
  const mh = L.lh * k
  const mx = b.x + b.w / 2 + (L.logo.x + L.lw / 2 - G.F[0]) * k
  const my = b.y + b.h / 2 + (L.logo.y + L.lh / 2 - G.F[1]) * k
  const g: Box = { x: lerp(fit.x, mx - mw / 2, e), y: lerp(fit.y, my - mh / 2, e), w: lerp(fit.w, mw, e), h: lerp(fit.h, mh, e) }
  const [cr, cg, cb] = hexToRgb(brand)
  const light = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255 > 0.62
  ctx.save()
  rr(ctx, b, b.r)
  ctx.clip()
  ctx.drawImage(logoOne(env.logo, L.lw, L.lh, light ? BLACK : WHITE), g.x, g.y, g.w, g.h)
  ctx.restore()
}

/** D's plan, and the cursors' size on screen (K): the size they are on Mei's canvas in the drop on
 * Google's logo, so the bento's people and Mei read as the same size, and the same on every logo. */
function planB(ctx: Ctx, W: number, H: number, env: Env) {
  const G = plan(ctx, W, H, env)
  return { ...G, K: G.S * G.cG }
}
type PlanB = Plan & { K: number }

/** The beat's script, by size (it doesn't depend on the moment). */
const scripts = new Map<string, Script>()
function scriptFor(G: PlanB, W: number, H: number): Script {
  const key = `${W}x${H}:${G.K}:${G.canvasW}:${G.canvasH}:${G.turn}`
  let s = scripts.get(key)
  if (!s) {
    if (scripts.size > 32) scripts.clear()
    s = script(G, W, H)
    scripts.set(key, s)
  }
  return s
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * LOOP
  const CLOSE = closeOf(0)
  const G = planB(ctx, W, H, env)
  const { u, C, L } = G
  const brand = brandColour(env) ?? DARK
  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, W, H)

  // The close's last overshoot, carried into the start of the next loop: the mark lands.
  const T = 106 * u
  const sTail = spring(ms + crossing(RC), RC)
  const tail = Math.pow(T / W, sTail - 1)

  if (ms < CLOSE) {
    const ZOOM = G.ZOOM
    const s = spring(ms - ZOOM, OPEN)
    const P = pushAt(ms, ZOOM)
    const P4 = pushAt(ZOOM, ZOOM)
    const Zf = W / (P4 * G.canvasW)
    const Z = Math.pow(Zf, s)
    const Sc = scriptFor(G, W, H)
    const live = liveAt(Sc, ms)
    const v: View = { C, z: u * P * Z, K: G.K * P }
    const t: Partial<Record<Id, St>> = {}
    for (const id of IDS) {
      const b = live.boxes[id]
      if (b) t[id] = { x: b.x, y: b.y, w: b.w, h: b.h, r: rOf(id, b, Sc.cl), a: 1 }
    }
    t.mark = { ...t.mark!, w: t.mark!.w * tail, h: t.mark!.h * tail, r: t.mark!.r * tail }
    const box = (id: Id) => tileBox(G, t[id]!, P, Z)

    // Their tile: right under the mark until the mark is lifted (drawn only once it moves, so its edge
    // never shows round the mark's), then in their colour with their wordmark, the canvas from the cut on.
    const lifted = ms >= (Sc.acts[0] as Drag).move.t0
    const pb = box('partner')
    pb.r = lerp(t.partner!.r * u * P, 0, s)
    if (lifted) {
      const isCanvas = ms >= G.CUT
      ctx.save()
      rr(ctx, pb, pb.r)
      ctx.fillStyle = isCanvas ? TL.canvas : brand
      ctx.fill()
      ctx.restore()
      const cT = G.c0 * P
      if (!isCanvas) {
        wordmark(ctx, G, env, pb, clamp((t.partner!.w - TILE) / (Sc.cl - TILE)), cT, P, brand)
        inHand(ctx, G, ms, pb, pb.r, cT * (pb.w / (G.canvasW * P)), G.F)
      } else {
        const c = cT * Math.pow(1 / cT, s)
        const Fs: P = [lerp(G.F[0], C[0], s), lerp(G.F[1], C[1], s)]
        making(ctx, G, ms, env, pb, pb.r, c, Fs, 1)
      }
    }
    // The mark over the tiles that come out from behind it.
    const handBlue = handBlueOf(0)
    for (const id of ['select', 'build', 'hand', 'mark'] as Id[]) if (t[id]) face(ctx, G, id, box(id), 1, handBlue)

    // tldraw's feedback and the two people, until the zoom has taken them off.
    if (s < 1) {
      const who = crew(env)
      feedback(ctx, Sc, live, ms, v, who.map((w) => w.color))
      ctx.save()
      ctx.translate(C[0], C[1])
      ctx.scale(v.z, v.z)
      const players: Player[] = [
        { part: Sc.parts[0], who: who[0] },
        { part: Sc.parts[1], who: who[2] },
      ]
      for (const pl of players) drawPlayer(ctx, pl, ms, v.K / v.z)
      ctx.restore()
    }

    // The interface comes in on the window's edges over the zoom's second half; the toolbar comes up as it lands.
    if (s > 0) {
      const k = L.uf * Math.min(pb.w / W, pb.h / H)
      const dockUp = G.ZOOM + crossing(OPEN) - 20
      const below = pb.y + pb.h + (48 + 42 + 12) * L.ud
      const dockY = lerp(below, pb.y + pb.h - 8 * L.ud * (k / L.uf), drawer((ms - dockUp) / 450))
      chrome(ctx, G, pb, k, dockY, clamp((s - 0.45) / 0.4))
    }
    return
  }

  // The close, as D's: the window snaps down onto the mark and whitens into it as it lands.
  const s = spring(ms - CLOSE, RC)
  const w = W * Math.pow(T / W, s)
  const h = H * Math.pow(T / H, s)
  const wb: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
  const r = (8 / 106) * Math.min(w, h) * clamp(s)
  ctx.save()
  rr(ctx, wb, r)
  ctx.fillStyle = TL.canvas
  ctx.fill()
  ctx.restore()
  const c = Math.max(w / W, h / H)
  making(ctx, G, ms, env, wb, r, c, C, 1)
  const k = L.uf * c
  chrome(ctx, G, wb, k, wb.y + wb.h - 8 * L.ud * c, 1 - clamp((ms - CLOSE) / 120))
  const white = smoothA(clamp((s - 0.15) / 0.35))
  if (white > 0) {
    ctx.save()
    ctx.globalAlpha = white
    rr(ctx, wb, r)
    ctx.fillStyle = WHITE
    ctx.fill()
    ctx.fillStyle = BLACK
    ctx.fill(semicolonPath(C[0], C[1], Math.min(w, h) * 0.61))
    ctx.restore()
  }
}

/** For probes: the beat's actions and timings at a size. */
export function bentoOf(ctx: Ctx, W: number, H: number, env: Env) {
  const G = planB(ctx, W, H, env)
  const S = script(G, W, H)
  return { G, S, live: (ms: number) => liveAt(S, ms) }
}

export const recommendedB: Direction = {
  id: 'rec-b',
  title: 'Recommended B: the tiles moved in tldraw',
  note: 'her brief (7 Dec) and revision (7 Dec, night): Recommended with the bento made in tldraw; the grid forms, then two moves, one at a time',
  idea: 'As Recommended (Option D), but the bento is made in tldraw: the grid comes out of the mark, one person drags the mark into the empty corner (their tile was under it), the other pulls their tile out from its corner into the canvas, with tldraw’s selection, handles and snap lines. Then Mei, the cut, the zoom and three people, as D.',
  variants: ['B1: the grid forms, then two moves'],
  frameName: true,
  seconds: () => LOOP / 1000,
  draw,
}
