/**
 * The fonts the films draw with, loaded once for the lab and the tool alike.
 *
 * A canvas doesn't wait for a font: text drawn before it arrives falls back to another one,
 * and a still or an exported frame never redraws to heal it. So nothing draws a film until
 * this has resolved.
 */
import { loadTextures } from '../stickers/bake'

const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@400;600;700&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@600;700&family=Instrument+Serif&family=Archivo+Black&display=block'

/**
 * Every weight FONTS_URL offers. A weight left out loads only when the canvas first asks for it,
 * so that first drawing falls back to another font.
 */
const WANT = [
  ...[400, 600, 700].map((w) => `${w} 20px 'Shantell Sans'`),
  ...[400, 500, 600, 700, 800].map((w) => `${w} 20px Inter`),
  ...[400, 500, 600].map((w) => `${w} 20px 'IBM Plex Mono'`),
  // peel's stickers set their words in IBM Plex Sans (Option D's tiles).
  ...[600, 700].map((w) => `${w} 20px 'IBM Plex Sans'`),
  "20px 'Instrument Serif'",
  "20px 'Archivo Black'",
]

let loading: Promise<void> | null = null

/**
 * Resolves once every film font is ready (or has failed: a missing font mustn't block export). peel's paper and
 * smudge scans come with them (T10): a Paper sticker baked before they arrive gets drawn noise, and stays so.
 */
export function loadFonts(): Promise<void> {
  loading ??= Promise.all([
    sheetLoaded()
      .then(() => Promise.all(WANT.map((f) => document.fonts.load(f).catch(() => null))))
      .then(() => document.fonts.ready),
    loadTextures(),
  ]).then(() => undefined)
  return loading
}

/** Wait for the stylesheet first: before its @font-face rules exist, document.fonts.load resolves at once with nothing loaded. */
function sheetLoaded(): Promise<void> {
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLLinkElement>('link[data-film-fonts]')
    if (existing?.sheet) return resolve()
    const link = existing ?? document.createElement('link')
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
    if (!existing) {
      link.rel = 'stylesheet'
      link.href = FONTS_URL
      link.dataset.filmFonts = '1'
      document.head.appendChild(link)
    }
  })
}
