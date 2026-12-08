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
 * Dragged, the fill follows the pointer, but each 10% stop pulls it in as it passes: it lingers by a stop, then hurries
 * across the middle to the next. Let go, it springs onto the nearest stop, a touch past it and back. The stage's logo
 * follows the same pulled size, between stops too, and glides onto the stop as the field lands.
 */

/** How hard a stop pulls: 1 is none (the pointer exactly); 2.5 holds the fill within a quarter stop of it for half the way. */
export const PULL = 2.5

/** A raw size `v` (the pointer's) pulled toward its nearest stop, on a field of stops `step` apart from `min`. */
export function magnet(v: number, min: number, step: number): number {
  const u = (v - min) / step
  const n = Math.round(u)
  const d = u - n
  return min + (n + (Math.sign(d) * Math.pow(Math.abs(2 * d), PULL)) / 2) * step
}

/** While dragged, the fill catches up with the pointer this quickly (so a press on the track doesn't jump it). */
export const DRAG_FOLLOW_MS = 80

/** Let go: the spring onto the stop, for the field (CSS), a little past and back; the stage glides there in the same time. */
export const SNAP_MS = 340
export const SNAP_EASE = 'cubic-bezier(0.34, 1.45, 0.64, 1)'
