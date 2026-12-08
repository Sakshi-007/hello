/**
 * Ideas: the directions Sakshi leads, one at a time (the "quill" session).
 * Same contract as the lab — draw one frame of an 8-second loop onto a 2D canvas —
 * plus switches ("knobs") she can flip while it plays.
 */
import type { PreparedLogo } from '../lib/logo'
import { clamp, type Ctx } from '../lab/kit'

export const LOOP = 8

export interface Knob {
  id: string
  label: string
  options: { id: string; label: string }[]
  /** Several options can be on at once ("add this, add that"); the value joins their ids with `+`. */
  multi?: boolean
}

export type KnobValues = Record<string, string>

export interface IdeaEnv {
  logo: PreparedLogo | null
  name: string
  knobs: KnobValues
}

export interface Idea {
  id: string
  /** Its number across the quill session (ideas 1 and 2 are dropped and off the page). */
  num?: number
  title: string
  /** Sakshi's words, from the board or the session. */
  note: string
  /** What happens, in one or two sentences. */
  summary: string
  knobs: Knob[]
  draw(ctx: Ctx, W: number, H: number, p: number, env: IdeaEnv): void
}

export function knobDefaults(idea: Idea): KnobValues {
  return Object.fromEntries(idea.knobs.map((k) => [k.id, k.multi ? k.options.map((o) => o.id).join('+') : k.options[0].id]))
}

/** The options switched on in a multi knob's value. */
export function multiValue(value: string | undefined): string[] {
  return (value ?? '').split('+').filter(Boolean)
}

/* ---------------------------------------------------------------- human motion */

/**
 * A hand moving from A to B: the minimum-jerk profile (Flash & Hogan, 1985).
 * Speed rises and falls in a smooth bell; 0 – 1 in, 0 – 1 out.
 */
export function minJerk(t: number): number {
  t = clamp(t)
  return t * t * t * (10 - 15 * t + 6 * t * t)
}

/**
 * tldraw's camera slide after a drag: speed × (1 − 0.09) every 60 Hz frame
 * (cameraSlideFriction in tldraw's editor options). As a time constant, in seconds.
 */
export const TLDRAW_GLIDE_TAU = -(1 / 60) / Math.log(1 - 0.09)

/**
 * A pan the way a person throws the canvas, as a fraction (0 – 1) of the whole
 * distance. Two motions: the hand drags along a minimum-jerk curve and lets go
 * just past its peak speed (60% of the way through the planned stroke); then the
 * canvas glides on with tldraw's friction. Solved so the glide lands exactly on
 * 1 at `end`.
 */
export function throwPan(t: number, start: number, stroke: number, end: number, tau = TLDRAW_GLIDE_TAU): number {
  const LET_GO = 0.6
  const atLetGo = minJerk(LET_GO) // 0.68256
  const speedAtLetGo = 30 * LET_GO ** 2 * (1 - LET_GO) ** 2 // 1.728, per unit distance per unit stroke time
  const release = start + stroke * LET_GO
  const glide = (speedAtLetGo / stroke) * tau * (1 - Math.exp(-(end - release) / tau))
  const D = 1 / (atLetGo + glide)
  if (t <= start) return 0
  if (t <= release) return D * minJerk((t - start) / stroke)
  const v = (D * speedAtLetGo) / stroke
  return Math.min(1, D * atLetGo + v * tau * (1 - Math.exp(-(t - release) / tau)))
}

/** When the hand lets go in `throwPan`. */
export function throwRelease(start: number, stroke: number): number {
  return start + stroke * 0.6
}

/** A pointer travelling from a to b between t0 and t1 along a gentle arc, as hands do. */
export function pointerMove(t: number, t0: number, t1: number, a: [number, number], b: [number, number], bend = 0.12): [number, number] {
  const s = minJerk((t - t0) / (t1 - t0))
  const mx = (a[0] + b[0]) / 2
  const my = (a[1] + b[1]) / 2
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const cx = mx - dy * bend
  const cy = my + dx * bend
  const q = 1 - s
  return [q * q * a[0] + 2 * q * s * cx + s * s * b[0], q * q * a[1] + 2 * q * s * cy + s * s * b[1]]
}
