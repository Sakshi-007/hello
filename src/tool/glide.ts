/**
 * How the logo's Size moves to a stop (N2, the design polish's "Motion, all in one place"): the Size field's fill and
 * edge, and the stage's logo, glide together. The field glides in CSS, the stage in its own frame loop; both read the
 * curve and the lengths from here, so they land together.
 */

/** While the field is held (a press, a drag, a key held down): quick, so the fill keeps up with the pointer. */
export const GLIDE_HELD_MS = 90
/** A single key press, or Reset: long enough to see the logo grow or shrink. */
export const GLIDE_MS = 220

/** The curve, for CSS. */
export const GLIDE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

/** The same curve for the stage's frame loop: t (0 to 1, time) to how far along (0 to 1). */
export const glideEase = cubicBezier(0.2, 0.8, 0.2, 1)

/**
 * The tool's ease-out (tool.css): the marks, the palette, the swatch's flood, the cursors' lift. Long settle, nothing
 * overshooting. For CSS and the Web Animations API.
 */
export const EASE_OUT = 'cubic-bezier(0.2, 0, 0, 1)'

/** The same curve for a frame loop. */
export const easeOut = cubicBezier(0.2, 0, 0, 1)

// One list, read many times a frame: its `matches` follows the setting live.
const reduceQuery = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null

/** Reduced motion: no glides, the size lands at once. */
export function reducedMotion(): boolean {
  return reduceQuery?.matches ?? false
}

/** CSS's cubic-bezier() as a function: x is found by Newton's method, falling back to halving. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t
  const slope = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) + 6 * (b - a) * (1 - t) * t + 3 * (1 - b) * t * t
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const dx = at(x1, x2, t) - x
      if (Math.abs(dx) < 1e-6) return at(y1, y2, t)
      const d = slope(x1, x2, t)
      if (Math.abs(d) < 1e-6) break
      t = Math.min(1, Math.max(0, t - dx / d))
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = at(x1, x2, t)
      if (Math.abs(v - x) < 1e-6) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return at(y1, y2, t)
  }
}

/*
 * The Size field's magnetic stops (her ask and pick, 8 Dec, late night: "can it glide better, like a magnetic pull").
 * First take: a soft pull ((2d)^2.5), which she found too weak: "I can stop between two checkpoints", and it should feel
 * "difficult to move", "snapping into places, like check marks". Now detents: dragged, the fill stays on its stop and
 * only leans a little toward the pointer (LEAN), as if held there; past halfway it snaps to the next stop, a touch past
 * and back (DETENT). It never rests between two. Let go, it settles on the stop. The stage's logo does the same: leans
 * with it, and glides across each snap in the same time.
 */

/** How far the fill leans toward the pointer while a stop holds it: a fifth of the way (about 5 px at most). */
export const LEAN = 0.2

/** A raw size `v` (the pointer's) as the field shows it: its nearest stop, leaning LEAN of the way toward `v`. */
export function magnet(v: number, min: number, step: number): number {
  const n = Math.round((v - min) / step)
  const at = min + n * step
  return at + (v - at) * LEAN
}

/** Dragged, a snap to the next stop: the fill and the stage's logo cross in this, the fill a touch past and back. */
export const DETENT_MS = 170
export const DETENT_EASE = 'cubic-bezier(0.34, 1.6, 0.64, 1)'

/** Let go: the spring onto the stop, for the field (CSS), a little past and back; the stage glides there in the same time. */
export const SNAP_MS = 340
export const SNAP_EASE = 'cubic-bezier(0.34, 1.45, 0.64, 1)'
