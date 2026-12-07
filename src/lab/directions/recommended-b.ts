import { clamp, hexToRgb, lerp, roundRect, TL, type Box, type Ctx, type Direction, type Env } from '../kit'
import { aim, at, type Move, type P } from '../hand'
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
 * like a motion-graphics shuffle, common launch-video language; here they move like tldraw, so it
 * feels like someone using the tool, not an animator. Everything else is D's: the mark on black, the
 * black-to-canvas cut, Mei's "Welcome to tldraw", the zoom, three people, the close, 9 s.
 *
 * The tiles are shapes on a tldraw page in dark mode (the black), and two of the three people move
 * them: the left one (crew 0, who makes the left column) and the right one (crew 2). Mei (crew 1)
 * comes in with the welcome once the canvas is made, as in D. After the zoom, crew 0 comes back from
 * the left and crew 2 from the right, where they rode off.
 *
 * Nothing moves on its own: a tile moves only under a cursor, and grows only from a handle. What
 * tldraw shows is tldraw's own (5.x source, read 7 Dec: SelectionForegroundOverlayUtil,
 * SnapIndicatorOverlayUtil, ShapeIndicatorOverlayUtil, BrushOverlayUtil, defaultThemes):
 *   - pressing a shape selects it: its outline and a 1.5 px box in the selection blue, with 8 px
 *     square handles filled with the dark background; the box and the handles hide while it's dragged
 *     or resized, and come back on release;
 *   - while dragging or resizing, a snap: within 8 px of lining up, the shape jumps the rest in one
 *     frame and red lines (hsl 0 76% 60%, 1 px) run through the lined-up corners and centres, with a
 *     small x at each;
 *   - alt resizes from the centre, shift keeps the shape's proportions;
 *   - dragging on empty canvas draws the grey brush, and everything it touches is selected.
 * The liberty (her rule: only cursors get liberty): tldraw shows the box, handles and snap lines only to
 * you; here they follow whoever pressed last. The other person's selection shows as tldraw shows a
 * collaborator's: the outline in their colour.
 *
 * The one moment of wit: their tile was under tldraw's mark all along, exactly, to the pixel; the
 * first drag lifts the mark off it.
 *
 * B1, one by one, each tile straight to its place at full size: the mark is dragged off, the right
 *     pair comes in together, the mark is resized from its corner (its top snaps to the pair's), the
 *     hand is fetched in and locks under it, level with the pair; last, their tile is resized from its
 *     corner (alt, from the centre) into the canvas, its top and bottom snapping to the tiles each side.
 * B2, small, then all at once: the same layout made small (her first frames' 106 px tiles): the mark
 *     is dragged off, the other three come up together; a brush selects everything and one handle
 *     (alt + shift) scales it all up into the bento; last, their tile is resized from its corner into
 *     the canvas, as in B1.
 * In both their tile becomes the canvas last, just as Mei comes in: the bento's people are done by her
 * first step (~2.9 s), so everything from her on is D's, to the millisecond.
 *
 * Feel (her brief): connected (each main action starts as the last one lands, done by whoever is free,
 * so one hand settles as the other sets off), no dead holds, quick moves (Fitts's time at 0.6, people
 * who know the tool), drags that overshoot a few px and settle, snaps that land in one frame. One
 * easing family: hand.ts's minimum-jerk strokes for every move, as in the making.
 */

const LOOP = 9000
/** How quick: Fitts's time times this (hand.ts). The same for everyone, so it reads as one pace. */
const PACE = 0.6
/** On the target before pressing, and button down before the drag moves (quick, as people who know the tool). */
const SETTLE = 60
const HOLD = 50
/** After release, before the hand drifts. */
const AFTER = 40
/** The next main action's move starts this long before the last one lands (its slow last few px). */
const OVERLAP = 80
/** Off the screen, picking a tile up. */
const FETCH = 100
/** tldraw's snap distance, in its own (screen) px. */
const SNAP_PX = 8
const SNAP = 'hsl(0, 76%, 60%)'
const SELECT = 'hsl(214, 84%, 56%)' // tldraw's selectionStroke
const DARK_BG = 'hsl(240, 5%, 6.5%)' // tldraw's dark background: the handles' fill
const BRUSH_FILL = 'hsla(0, 0%, 56%, 0.102)'
const BRUSH_STROKE = 'hsla(0, 0%, 56%, 0.251)'
const TILE = 106
/** A name tag's width, in tldraw px: room enough for a long name, so a cursor that has left leaves no tag behind. */
const TAG = 90

/* ---------------------------------------------------------------- the script */

/** A box by its centre, in plan pixels (1080p, from the screen's centre). */
type Bx = { x: number; y: number; w: number; h: number }
type Boxes = Partial<Record<Id, Bx>>

type Drag = { kind: 'drag'; by: number; ids: Id[]; press: number; move: Move; release: number; from: Boxes; to: Boxes; snap: [boolean, boolean] }
type Resize = { kind: 'resize'; by: number; ids: Id[]; press: number; move: Move; release: number; from: Boxes; to: Boxes; anchor: P; handle: P; centred: boolean; aspect: boolean; snap: [boolean, boolean] }
type Brush = { kind: 'brush'; by: number; ids: Id[]; press: number; move: Move; release: number; start: P }
type Click = { kind: 'click'; by: number; ids: Id[]; press: number; release: number }
type Act = Drag | Resize | Brush | Click

const IDS: Id[] = ['partner', 'mark', 'select', 'build', 'hand']
const sign = (v: number) => (v < 0 ? -1 : 1)
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
const ctr = (b: Bx): P => [b.x, b.y]
const sqb = (c: P, s: number): Bx => ({ x: c[0], y: c[1], w: s, h: s })
/** The corner of a box nearest the screen's centre, and the one farthest. */
const inner = (b: Bx): P => [b.x - (sign(b.x) * b.w) / 2, b.y - (sign(b.y) * b.h) / 2]
const outer = (b: Bx): P => [b.x + (sign(b.x) * b.w) / 2, b.y + (sign(b.y) * b.h) / 2]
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
const scaled = (b: Bx, k: number): Bx => ({ x: b.x / k, y: b.y / k, w: b.w / k, h: b.h / k })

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
  ) {}
  /** Get to `p` (a target `width` wide) and press there, no sooner than `want`: the hand sets off so it
   * arrives just in time (SETTLE before the press), so it's on the move rather than waiting. */
  reach(p: P, width: number, want: number): { press: number; moves: Move[] } {
    if (Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]) < 1) return { press: Math.max(want, this.t + SETTLE), moves: [] }
    const MT = aim(this.pos, p, 0, { width, pace: PACE }).t1
    const press = Math.max(want, this.t + MT + SETTLE)
    const m = aim(this.pos, p, press - SETTLE - MT, { width, pace: PACE })
    this.pos = p
    return { press, moves: [m] }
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
 * The beat, from the mark to their tile as the canvas, as a list of actions on the tiles, in wide
 * coordinates (9:16 turns it a quarter, as D's plan does).
 */
function script(G: PlanB, W: number, H: number, variant: number) {
  const { u, wide, K } = G
  const tp = (p: P): P => (wide ? p : [p[1], p[0]])
  const tb = (b: Bx): Bx => (wide ? b : { x: b.y, y: b.x, w: b.h, h: b.w })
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
  const onScreen = (p: P) => Math.abs(p[0]) < ex + tagW && Math.abs(p[1]) < ey + 20

  const acts: Act[] = []
  // Where every tile is as the script is written (to know what a landing lines up with).
  const now: Boxes = { mark: sqb([0, 0], TILE), partner: sqb([0, 0], TILE) }
  const others = (ids: Id[]) => (Object.keys(now) as Id[]).filter((id) => !ids.includes(id)).map((id) => now[id]!)
  const set = (to: Boxes) => Object.assign(now, to)
  /** When the last main action lands; the next one's press comes so its move starts OVERLAP before. */
  let cue = 0
  const next = () => cue - OVERLAP - HOLD

  const L = new Hand(0, [-(ex + 40 + tagW), 0.55 * ey], 0)
  const R = new Hand(2, [ex + 40, -0.4 * ey], 0)
  const starts: P[] = [L.pos, R.pos]

  /** Take hold of `ids` at `grip` (the hand goes there) and drag them by `d`. */
  const drag = (h: Hand, ids: Id[], grip: P, d: P) => {
    const r = h.reach(grip, TILE, next())
    const from: Boxes = {}
    const to: Boxes = {}
    for (const id of ids) {
      from[id] = { ...now[id]! }
      to[id] = { ...now[id]!, x: now[id]!.x + d[0], y: now[id]!.y + d[1] }
    }
    const snap = lines(boundsOf(ids.map((id) => to[id]!)), others(ids))
    const move = h.dragTo(add(grip, d), TILE, r.press)
    acts.push({ kind: 'drag', by: h.by, ids, press: r.press, move, release: move.t1, from, to, snap })
    h.beat([...r.moves, move], [r.press])
    set(to)
    cue = move.t1
  }
  /**
   * Bring `ids` in from off the screen on `side`, landing as `to`, held at `grip` (where the hand is as
   * they land). If the hand is on the screen it leaves first, on that side, to fetch them.
   */
  const carry = (h: Hand, ids: Id[], to: Boxes, grip: P, side: 'left' | 'right' | 'bottom', slant: number) => {
    const B = boundsOf(ids.map((id) => to[id]!))
    let d: P
    if (side === 'left') {
      const dx = -(Math.max(B.x + B.w / 2, grip[0] + tagW) + ex + 8)
      d = [dx, slant * dx]
    } else if (side === 'right') {
      const dx = ex + 8 - (B.x - B.w / 2)
      d = [dx, slant * dx]
    } else {
      const dy = ey + 8 - (B.y - B.h / 2)
      d = [slant * dy, dy]
    }
    let ready = h.t
    if (onScreen(h.pos)) {
      const exit: P = side === 'left' ? [-(ex + tagW + 30), h.pos[1] + 0.2 * ey] : side === 'right' ? [ex + 30, h.pos[1] + 0.2 * ey] : [h.pos[0], ey + 30]
      const m = aim(h.pos, exit, h.t, { width: 200, pace: PACE })
      h.pos = exit
      h.t = m.t1
      h.beat([m], [])
      ready = m.t1 + FETCH
    }
    h.pos = add(grip, d)
    const press = Math.max(ready, next())
    const from: Boxes = {}
    for (const id of ids) from[id] = { ...to[id]!, x: to[id]!.x + d[0], y: to[id]!.y + d[1] }
    const snap = lines(B, others(ids))
    set(from)
    const move = h.dragTo(grip, Math.min(B.w, B.h), press)
    acts.push({ kind: 'drag', by: h.by, ids, press, move, release: move.t1, from, to, snap })
    h.beat([move], [press])
    set(to)
    cue = move.t1
  }
  /** Click a shape (or the canvas, `ids` empty) at `p`, as soon as the hand is free: a small thing, off the main line. */
  const click = (h: Hand, ids: Id[], p: P, width: number) => {
    const r = h.reach(p, width, 0)
    h.t = r.press + 110 + AFTER
    acts.push({ kind: 'click', by: h.by, ids, press: r.press, release: r.press + 110 })
    h.beat(r.moves, [r.press])
  }
  /** Grab a handle at `handle` and drag it to `to`; `anchor` stays put (the opposite corner, or the centre with
   * alt). `notBefore`: no press before then (a handle that is still moving under someone else's hand). */
  const resize = (h: Hand, ids: Id[], handle: P, to: P, anchor: P, centred: boolean, aspect: boolean, target: Boxes, notBefore = 0) => {
    const r = h.reach(handle, 14, Math.max(next(), notBefore))
    const from: Boxes = {}
    for (const id of ids) from[id] = { ...now[id]! }
    const snap: [boolean, boolean] = [false, false]
    for (const id of ids) {
      const s = lines(target[id]!, others(ids))
      snap[0] ||= s[0]
      snap[1] ||= s[1]
    }
    const move = h.dragTo(to, 40, r.press, -0.05)
    acts.push({ kind: 'resize', by: h.by, ids, press: r.press, move, release: move.t1, from, to: target, anchor, handle, centred, aspect, snap })
    h.beat([...r.moves, move], [r.press])
    set(target)
    cue = move.t1
  }
  /** Drag the brush from `start` to `end` over empty canvas, selecting `ids`. */
  const brush = (h: Hand, ids: Id[], start: P, end: P) => {
    const r = h.reach(start, 60, next())
    const move = h.dragTo(end, 100, r.press, 0.02)
    acts.push({ kind: 'brush', by: h.by, ids, press: r.press, move, release: move.t1, start })
    h.beat([...r.moves, move], [r.press])
    cue = move.t1
  }

  // The left person comes in and lifts the mark off their tile (the wit: it was right under it).
  const g0: P = [-0.17 * TILE, 0.2 * TILE]
  // Their tile is first clicked here, right of its middle, low.
  const pc: P = [0.18 * TILE, 0.22 * TILE]

  if (variant !== 1) {
    // B1. The mark lands small with its inner corner where its full size will have it.
    const m1 = sqb(add(inner(END.mark), [(sign(END.mark.x) * TILE) / 2, (sign(END.mark.y) * TILE) / 2]), TILE)
    drag(L, ['mark'], g0, ctr(m1))
    // The right person brings the right-hand pair in together, as one selection.
    carry(R, ['select', 'build'], { select: END.select, build: END.build }, add(ctr(END.select), [0.1 * t4, 0.14 * t4]), 'right', 0.12)
    // The left person resizes the mark from its outer corner (shift): its top snaps to the pair's.
    // Meanwhile the right person clicks their tile, ready.
    resize(L, ['mark'], outer(m1), outer(END.mark), inner(m1), false, true, { mark: END.mark })
    click(R, ['partner'], pc, TILE)
    // The left person goes for the hand: it comes in from the left and locks under the mark, level with
    // the pair; then they click off, left of it.
    carry(L, ['hand'], { hand: END.hand }, add(ctr(END.hand), [-0.12 * t4, 0.1 * t4]), 'left', -0.1)
    click(L, [], [-sx - t4 / 2 - 36, sy + 0.1 * t4], 40)
    // Last, the right person takes their tile's corner (alt: from the centre) out into the canvas: its
    // top and bottom snap to the tiles on both sides. Then clicks off, just below its corner, in the gutter.
    resize(R, ['partner'], [TILE / 2, TILE / 2], [cl / 2, ch / 2], [0, 0], true, false, { partner: END.partner })
    click(R, [], [cl / 2 + GUT / 2, ch / 2 + GUT + 8], 40)
  } else {
    // B2. The small layout: the bento at 106 px tiles (her first frames'), their tile still a square.
    const k = t4 / TILE
    const SMALL: Record<Id, Bx> = { mark: scaled(END.mark, k), select: scaled(END.select, k), build: scaled(END.build, k), hand: scaled(END.hand, k), partner: sqb([0, 0], TILE) }
    drag(L, ['mark'], g0, ctr(SMALL.mark))
    // The other three come up from below together, one selection, and lock round the mark. The right
    // person then clicks their tile, ready.
    carry(R, ['select', 'build', 'hand'], { select: SMALL.select, build: SMALL.build, hand: SMALL.hand }, add(ctr(SMALL.build), [0.1 * TILE, 0.18 * TILE]), 'bottom', 0.06)
    click(R, ['partner'], [0.24 * TILE, 0.24 * TILE], TILE)
    // The left person brushes over everything, ending on the corner, and scales it all up from that
    // corner's handle (alt + shift: about the middle); then clicks off, just past it.
    const sb = boundsOf(Object.values(SMALL))
    const corner: P = [sb.x + sb.w / 2, sb.y + sb.h / 2]
    const MID: Record<Id, Bx> = { ...END, partner: sqb([0, 0], t4) }
    const eb = boundsOf(Object.values(MID))
    const eCorner: P = [eb.x + eb.w / 2, eb.y + eb.h / 2]
    brush(L, IDS, [sb.x - sb.w / 2 - 30, sb.y - sb.h / 2 - 30], add(corner, [4, 4]))
    resize(L, IDS, corner, eCorner, [0, 0], true, true, MID)
    click(L, [], add(eCorner, [30, 24]), 40)
    // Last, the right person takes their tile's corner (alt) out into the canvas, as soon as the scale
    // has put it there: its top and bottom snap to the tiles on both sides. Then clicks off below it.
    resize(R, ['partner'], [t4 / 2, t4 / 2], [cl / 2, ch / 2], [0, 0], true, false, { partner: END.partner }, cue - 30)
    click(R, [], [cl / 2 - 0.3 * t4, ch / 2 + GUT + 8], 40)
  }

  // Into the screen's orientation.
  const tpm = (m: Move): Move => (wide ? m : { ...m, from: tp(m.from), to: tp(m.to), strokes: m.strokes.map((s) => ({ ...s, d: tp(s.d), bow: -s.bow })) })
  const tpBoxes = (bs: Boxes): Boxes => Object.fromEntries(Object.entries(bs).map(([id, b]) => [id, tb(b!)])) as Boxes
  const sn = (s: [boolean, boolean]): [boolean, boolean] => (wide ? s : [s[1], s[0]])
  const out: Act[] = acts.map((a) => {
    if (a.kind === 'click') return a
    if (a.kind === 'brush') return { ...a, move: tpm(a.move), start: tp(a.start) }
    if (a.kind === 'drag') return { ...a, move: tpm(a.move), from: tpBoxes(a.from), to: tpBoxes(a.to), snap: sn(a.snap) }
    return { ...a, move: tpm(a.move), from: tpBoxes(a.from), to: tpBoxes(a.to), anchor: tp(a.anchor), handle: tp(a.handle), snap: sn(a.snap) }
  })
  const parts = [L, R].map((h, i) => person(h.by, tp(starts[i]), 0, ...h.beats.map((b) => ({ ...b, moves: b.moves.map(tpm) }))))
  return {
    acts: out,
    parts,
    thr,
    cl,
    start: { mark: tb(sqb([0, 0], TILE)), partner: tb(sqb([0, 0], TILE)) } as Boxes,
    /** When the bento is made: the last main action lands. */
    made: cue,
    last: Math.max(L.t, R.t),
  }
}

type Script = ReturnType<typeof script>

/* ---------------------------------------------------------------- the tiles at a moment */

type Live = { boxes: Boxes; snapped: Map<Act, [boolean, boolean]> }

/** Every tile at `ms`: each action in turn, from the boxes it found to the ones it leaves. */
function liveAt(S: Script, ms: number): Live {
  const boxes: Boxes = { ...S.start }
  const snapped = new Map<Act, [boolean, boolean]>()
  for (const a of S.acts) {
    if (a.kind === 'click' || a.kind === 'brush') continue
    // A carried tile is off the screen, out of the picture, until it's picked up out there.
    if (ms < a.press) continue
    if (ms >= a.release) {
      Object.assign(boxes, a.to)
      continue
    }
    Object.assign(boxes, a.from)
    if (ms < a.move.t0) continue
    const d = sub(at(a.move, ms), a.move.from)
    if (a.kind === 'drag') {
      const id0 = a.ids[0]
      const want: P = [a.to[id0]!.x - a.from[id0]!.x, a.to[id0]!.y - a.from[id0]!.y]
      const s: [boolean, boolean] = [a.snap[0] && Math.abs(d[0] - want[0]) < S.thr, a.snap[1] && Math.abs(d[1] - want[1]) < S.thr]
      const dd: P = [s[0] ? want[0] : d[0], s[1] ? want[1] : d[1]]
      for (const id of a.ids) boxes[id] = { ...a.from[id]!, x: a.from[id]!.x + dd[0], y: a.from[id]!.y + dd[1] }
      snapped.set(a, s)
    } else if (a.ids.length === 1) {
      const hnd = add(a.handle, d)
      const id = a.ids[0]
      const goal = a.to[id]!
      const f = a.from[id]!
      let b: Bx
      if (a.centred) b = { x: a.anchor[0], y: a.anchor[1], w: 2 * Math.abs(hnd[0] - a.anchor[0]), h: 2 * Math.abs(hnd[1] - a.anchor[1]) }
      else if (a.aspect) {
        const s = Math.max(Math.abs(hnd[0] - a.anchor[0]) / f.w, Math.abs(hnd[1] - a.anchor[1]) / f.h)
        b = between(a.anchor, [a.anchor[0] + sign(a.handle[0] - a.anchor[0]) * f.w * s, a.anchor[1] + sign(a.handle[1] - a.anchor[1]) * f.h * s])
      } else b = between(a.anchor, hnd)
      // The snap: an edge that will line up jumps there once it's within reach.
      const k = a.centred ? 2 : 1
      const sx = a.snap[0] && Math.abs(b.w - goal.w) / k < S.thr
      const sy = a.snap[1] && Math.abs(b.h - goal.h) / k < S.thr
      if (a.aspect && (sx || sy)) b = { ...goal }
      else {
        if (sx) b = { ...b, x: goal.x, w: goal.w }
        if (sy) b = { ...b, y: goal.y, h: goal.h }
      }
      boxes[id] = b
      snapped.set(a, [sx, sy])
    } else {
      // A selection of several, scaled about the anchor, proportions kept (shift).
      const hnd = add(a.handle, d)
      const s = Math.max(Math.abs(hnd[0] - a.anchor[0]) / Math.abs(a.handle[0] - a.anchor[0]), Math.abs(hnd[1] - a.anchor[1]) / Math.abs(a.handle[1] - a.anchor[1]))
      for (const id of a.ids) {
        const f = a.from[id]!
        boxes[id] = { x: a.anchor[0] + (f.x - a.anchor[0]) * s, y: a.anchor[1] + (f.y - a.anchor[1]) * s, w: f.w * s, h: f.h * s }
      }
      snapped.set(a, [false, false])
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
 * (blue) view; the other person's selection is drawn as tldraw draws a collaborator's, in their colour. */
function feedback(ctx: Ctx, S: Script, live: Live, ms: number, v: View, colours: string[]) {
  const pressed = S.acts.filter((a) => a.press <= ms).sort((a, b) => a.press - b.press)
  if (!pressed.length) return
  const latest = pressed[pressed.length - 1].by
  const vis = (id: Id) => live.boxes[id]
  for (const by of [0, 2]) {
    const mine = pressed.filter((a) => a.by === by)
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
    if (a.kind === 'click') {
      if (a.ids.length) sel(a.ids, true)
      continue
    }
    if (a.kind === 'brush') {
      if (ms < a.release) {
        // The brush, and everything it touches selected as it goes.
        const c = at(a.move, ms)
        if (local) {
          const s = toScreen(v, a.start)
          const e = toScreen(v, c)
          ctx.save()
          ctx.fillStyle = BRUSH_FILL
          ctx.strokeStyle = BRUSH_STROKE
          ctx.lineWidth = v.K
          const r: Box = { x: Math.min(s[0], e[0]), y: Math.min(s[1], e[1]), w: Math.abs(e[0] - s[0]), h: Math.abs(e[1] - s[1]) }
          ctx.fillRect(r.x, r.y, r.w, r.h)
          ctx.strokeRect(r.x, r.y, r.w, r.h)
          ctx.restore()
        }
        const lo: P = [Math.min(a.start[0], c[0]), Math.min(a.start[1], c[1])]
        const hi: P = [Math.max(a.start[0], c[0]), Math.max(a.start[1], c[1])]
        const hit = a.ids.filter((id) => {
          const b = vis(id)
          return !!b && b.x + b.w / 2 > lo[0] && b.x - b.w / 2 < hi[0] && b.y + b.h / 2 > lo[1] && b.y - b.h / 2 < hi[1]
        })
        if (hit.length) sel(hit, false)
      } else sel(a.ids, true)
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

/** The beat's script, by size and variant (it doesn't depend on the moment). */
const scripts = new Map<string, Script>()
function scriptFor(G: PlanB, W: number, H: number, env: Env): Script {
  const key = `${W}x${H}:${env.variant}:${G.K}:${G.canvasW}:${G.canvasH}`
  let s = scripts.get(key)
  if (!s) {
    if (scripts.size > 32) scripts.clear()
    s = script(G, W, H, env.variant)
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
    const Sc = scriptFor(G, W, H, env)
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
    const handBlue = handBlueOf(0)
    for (const id of ['mark', 'select', 'build', 'hand'] as Id[]) if (t[id]) face(ctx, G, id, box(id), 1, handBlue)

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
  return { G, S: script(G, W, H, env.variant) }
}

export const recommendedB: Direction = {
  id: 'rec-b',
  title: 'Recommended B: the tiles moved in tldraw',
  note: 'her brief (7 Dec): Recommended with a new bento beat, the tiles moved by people in tldraw, not animated',
  idea: 'As Recommended (Option D), but the bento is made in tldraw: two people drag the tiles, with tldraw’s selection, handles and snap lines; the mark is lifted off their tile; their tile is resized from a handle into the canvas. Then Mei, the cut, the zoom and three people, as D.',
  variants: ['B1: one by one, straight to their places', 'B2: small, then all scaled up at once'],
  frameName: true,
  seconds: () => LOOP / 1000,
  draw,
}
