import type { Direction } from '../kit'

/**
 * Empty slots in the lab's Final group for Sakshi's own options from Figma (task 1c, 6 Dec). Option D
 * has been built (task 5, option-d.ts); her other option still waits here.
 *
 * They hold the place of the four films she plans (Snap open, Pull it in, and these two), so the
 * Final list shows what's still to come. Each draws a still card saying what will go there; nothing
 * about the options themselves is guessed. Each is replaced by its real film once she says her
 * Figma frame is ready (tasks 4 to 6).
 */
function slot(id: string, title: string, note: string, idea: string): Direction {
  return {
    id,
    title,
    note,
    idea,
    variants: ['To come'],
    draw(ctx, W, H) {
      const m = Math.min(W, H)
      ctx.fillStyle = '#f4f4f4'
      ctx.fillRect(0, 0, W, H)

      const pad = 0.08 * m
      ctx.setLineDash([0.012 * m, 0.01 * m])
      ctx.lineWidth = Math.max(1, 0.002 * m)
      ctx.strokeStyle = '#b4b4b4'
      ctx.strokeRect(pad, pad, W - 2 * pad, H - 2 * pad)
      ctx.setLineDash([])

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#3a3a3a'
      ctx.font = `600 ${0.04 * m}px Inter, system-ui, sans-serif`
      ctx.fillText(title.replace(/ \(to come\)$/, ''), W / 2, H / 2 - 0.03 * m, W - 3 * pad)
      ctx.fillStyle = '#8a8a8a'
      ctx.font = `400 ${0.028 * m}px Inter, system-ui, sans-serif`
      ctx.fillText('To come, from Sakshi’s Figma', W / 2, H / 2 + 0.035 * m, W - 3 * pad)
    },
  }
}

export const figmaOther = slot(
  'figma-other',
  'Figma option 2 (to come)',
  'her Figma option (6 Dec), not built yet',
  'A minimal option of hers from Figma, on the same making scene. Built once her Figma frame is ready.'
)
