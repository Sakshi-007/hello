/**
 * How a person moves a mouse: for any pointer in the lab that stands for a human.
 *
 * What the research says (summarised in the journey log, 5 Dec, night):
 *
 * - An aimed move is two moves, not one easing. A fast ballistic stroke covers most
 *   of the way, then a smaller, slower correction lands on the target (Woodworth
 *   1899; Meyer et al. 1988, the "optimised submovement" model). The first stroke
 *   usually falls a little short and a little to one side.
 * - Each stroke is smooth from rest to rest: the minimum-jerk profile (Flash & Hogan
 *   1985). The correction starts before the first stroke has quite stopped, so the
 *   speed rises fast, peaks early and tails off long (Flash & Henis 1991).
 * - How long it takes follows Fitts's law, MT = a + b·log2(D/W + 1): far or small
 *   targets take longer. Dragging is slower and less precise than pointing
 *   (MacKenzie, Sellen & Buxton 1991). Their mouse fits, rounded, are used below.
 * - A mouse is swung from the wrist and elbow, so a straight intention traces a
 *   gentle arc.
 * - People settle on a target before they press (about 100 ms), and a click holds
 *   the button down for about 100 ms.
 *
 * The other session (quill) uses the same minimum-jerk stroke for its pans.
 */

export type P = [number, number]

/** One stroke of the hand: `d` covered between `at` and `at + dur`, bowed sideways by `bow`. */
interface Stroke {
  at: number
  dur: number
  d: P
  bow: number
}

export interface Move {
  from: P
  to: P
  t0: number
  /** When the hand is still again, on the target. */
  t1: number
  strokes: Stroke[]
}

/** Minimum jerk: a hand from rest to rest (Flash & Hogan 1985). */
export const minJerk = (t: number) => {
  t = Math.min(1, Math.max(0, t))
  return t * t * t * (10 + t * (-15 + 6 * t))
}

/** Fitts's law, in ms, for a mouse: pointing or dragging (MacKenzie, Sellen & Buxton 1991, rounded). */
export function fitts(D: number, W: number, drag = false): number {
  const id = Math.log2(D / Math.max(1, W) + 1)
  return drag ? 135 + 250 * id : Math.max(180, -100 + 225 * id)
}

export interface AimOptions {
  /** The target's size along the move, in the same pixels as the points. */
  width: number
  drag?: boolean
  /** How far the first stroke falls short, as a fraction of the way (negative overshoots). */
  short?: number
  /** Sideways miss of the first stroke, as a fraction of the way (the correction takes it out). */
  side?: number
  /** The wrist's arc: sideways bow of the first stroke, as a fraction of its length. */
  bow?: number
  /** Stretch or squeeze Fitts's time: a person in a hurry, or taking care. */
  pace?: number
}

/** A person aiming the pointer from `from` to `to`, starting at `t0` (ms). */
export function aim(from: P, to: P, t0: number, o: AimOptions): Move {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const D = Math.hypot(dx, dy)
  const { short = 0.06, side = 0.015, bow = 0.06, drag = false, pace = 1 } = o
  const MT = fitts(D, o.width, drag) * pace
  // First stroke: most of the way, a little short and to one side.
  const k = 1 - short
  const first: P = [dx * k - dy * side, dy * k + dx * side]
  // The correction: starts while the first stroke is still slowing, lands on the target.
  const fix: P = [dx - first[0], dy - first[1]]
  const T1 = MT * 0.8
  const fixAt = t0 + MT * 0.68
  return {
    from,
    to,
    t0,
    t1: t0 + MT,
    strokes: [
      { at: t0, dur: T1, d: first, bow },
      { at: fixAt, dur: t0 + MT - fixAt, d: fix, bow: 0 },
    ],
  }
}

/** Where the pointer is at `ms` on a move (before it: at the start; after it: on the target). */
export function at(m: Move, ms: number): P {
  let x = m.from[0]
  let y = m.from[1]
  for (const s of m.strokes) {
    const k = minJerk((ms - s.at) / s.dur)
    x += s.d[0] * k
    y += s.d[1] * k
    if (s.bow) {
      const h = s.bow * 4 * k * (1 - k)
      x += -s.d[1] * h
      y += s.d[0] * h
    }
  }
  return [x, y]
}

/** A resting hand is never perfectly still: a few pixels of drift, coming in after `since`. */
export function drift(ms: number, since: number, i: number, S: number): P {
  const k = Math.min(1, Math.max(0, (ms - since) / 400))
  const ph = (ms / 1000) * (0.55 + i * 0.13) + i * 2.1
  return [k * Math.sin(ph) * 3 * S, k * Math.cos(ph * 0.8) * 2.2 * S]
}

/** A click: the cursor's dip, 0 → 1 → 0 over the ~110 ms the button is down. */
export const press = (ms: number, at: number) => {
  const t = (ms - at) / 110
  return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t)
}
