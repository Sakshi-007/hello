import type { Direction } from '../kit'
import { split } from './split'

/**
 * Pull it in, as its own film in the lab's Final group (task 1b, 6 Dec).
 *
 * It is the split screen's variant 4, "Pull it in: outro", drawn by the same code
 * (split.ts → split-pull.ts), so it looks and moves exactly as it does there. The split
 * screen keeps all its variants under Explorations, this one included, so nothing moves
 * away from where Sakshi has seen it.
 *
 * Next for it (tasks 3a–3c): its middle is rebuilt on the shared making scene that Snap
 * open uses (a real tldraw frame round the logo, the sticker on its corner, the black
 * logo), keeping the divider-pull intro and the fling outro.
 */
const OUTRO = split.variants.indexOf('Pull it in: outro')

export const pull: Direction = {
  id: 'pull',
  title: 'Pull it in: their logo comes into tldraw',
  note: 'her split-screen idea (5 Dec, night), with the outro she picked from the motion review (6 Dec)',
  idea: 'A pointer reaches out of tldraw’s window, grabs their logo and pulls it in; the window grows with the pull until it fills the screen and people join. The puller draws a rectangle round the logo and a sticker says welcome. Then one of them throws the canvas off with the hand tool, and your pointer drags the split-view divider back to the middle, where the loop starts.',
  variants: ['Pull it in: outro'],
  draw: (ctx, W, H, p, env) => split.draw(ctx, W, H, p, { ...env, variant: OUTRO }),
}
