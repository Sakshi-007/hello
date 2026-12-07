import { hash, type Env } from '../lab/kit'
import { selectionBox } from '../lab/tl-shapes'
import { filmOf, type Film } from './films'
import { sizeForFrame } from './logo-size'
import type { PreparedLogo } from './logo'
import type { Settings } from './types'

/** Everything a frame is made from. */
export interface Scene {
  settings: Settings
  logo: PreparedLogo | null
  /**
   * The customer's name. It seeds anything generative in the film, and for a sample logo it
   * finds that brand's colour and what they use tldraw for (lab/brands.ts).
   */
  name: string
}

/** The tool's scene as the lab's films read it (the same shape the lab builds from its own controls). */
export function envFor(scene: Scene, variant: number): Env {
  const frame = scene.settings.frameName.trim()
  return {
    logo: scene.logo,
    name: scene.name,
    seed: hash(scene.name),
    variant,
    // Option D's photo was replaced by the hand sticker (7 Dec); no final film uses one.
    photo: null,
    // Empty = what the customer is known to use tldraw for (a sample), else tldraw's own "Frame".
    frame: frame || undefined,
  }
}

/**
 * Draws one frame of the project's film, W × H pixels, with nothing scaled: the films size
 * everything from the frame's short side, so a frame looks the same at every output size.
 *
 * @param phase 0 – 1, position within the loop (whatever the film's length)
 * @param film which film to draw: the scene's own by default. The Videos page passes the films the tool doesn't
 *   offer (films.ts BEHIND_THE_SCENES), which `filmOf` would turn into Recommended.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  phase: number,
  scene: Scene,
  film: Film = filmOf(scene.settings.film),
) {
  const p = ((phase % 1) + 1) % 1
  ctx.save()
  film.direction.draw(ctx, W, H, p, envAt(scene, W, H, film))
  ctx.restore()
}

/** The scene as a frame W × H reads it: the logo at its Size for that ratio (T7), so the preview, the Style cards and
 * every export each draw their own ratio's. `film` as in renderFrame: the scene's own unless one is passed, so a film
 * the tool doesn't offer keeps its own variant. */
function envAt(scene: Scene, W: number, H: number, film: Film = filmOf(scene.settings.film)): Env {
  return { ...envFor(scene, film.variant), logoSize: sizeForFrame(scene.settings.logoSizes, W, H) }
}

/**
 * The logo's handles (T7): tldraw's own selection (its blue box, white corner squares, at the film's interface scale)
 * round their logo where the film has it at the logo's slot. The preview draws them over the frame while the Logo
 * group is being edited; an export never does.
 */
export function drawLogoHandles(ctx: CanvasRenderingContext2D, W: number, H: number, scene: Scene) {
  const at = filmOf(scene.settings.film).direction.logoBox?.(ctx, W, H, envAt(scene, W, H))
  if (!at) return
  ctx.save()
  selectionBox(ctx, at.box.x, at.box.y, at.box.w, at.box.h, at.ui)
  ctx.restore()
}
