/**
 * Dev only: the shadow tuner's hand on Pop + Press (ShadowTuner.tsx). While `slot` is set, the stage plays a pop on
 * that slot (from `t0`, `slow` times slower) or holds it at `hold` ms, whatever the picks, so the lifted shadow can be
 * watched and judged by eye. Nothing sets it outside the dev server.
 */
export const popLab = {
  slot: null as string | null,
  /** The sticker it replaces (shrinking out over the first 120 ms). */
  from: null as string | null,
  t0: 0,
  slow: 1,
  /** Held at this moment of the pop, ms; null plays it through once. */
  hold: null as number | null,
}
