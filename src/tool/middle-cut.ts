/**
 * Cuts a value that's too long in the middle, so both ends stay readable: "deutsche-telekom-logo-mono.svg" becomes
 * "deutsche-t…o-mono.svg" in the panel's 160 px column ("Final final handoff", 188:2047). The start says what it is,
 * the end keeps a file's type and the last name in a list.
 *
 * Widths are measured in the real font (the panel's Google Sans Flex, at the element's own size and weight), not
 * guessed from a character count, so the cut fills the column as closely as the letters allow.
 */

const ELLIPSIS = '…'

/** What a person sees as one character: "é" and "👩🏽‍💻" are never split. */
const segmenter = 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
function characters(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text)
}

/**
 * The text as it fits `width`, cut in the middle if it has to be. Keeps as many characters as fit, half from each
 * end (the end gets the odd one), and drops a space either side of the "…".
 */
export function middleCut(text: string, width: number, measure: (text: string) => number): string {
  if (!(width > 0) || measure(text) <= width) return text
  const chars = characters(text)
  const keep = (n: number) => {
    const head = chars.slice(0, Math.floor(n / 2)).join('').trimEnd()
    const tail = chars.slice(chars.length - Math.ceil(n / 2)).join('').trimStart()
    return head + ELLIPSIS + tail
  }
  // The most characters that still fit (widths grow with every character kept).
  let lo = 0
  let hi = chars.length - 1
  while (lo < hi) {
    const n = Math.ceil((lo + hi) / 2)
    if (measure(keep(n)) <= width) lo = n
    else hi = n - 1
  }
  return keep(lo)
}

let canvas: CanvasRenderingContext2D | null = null

/** Measures text the way `el` draws it: its font style, weight, size, family and letter spacing. */
export function measurerFor(el: Element): (text: string) => number {
  const css = getComputedStyle(el)
  const font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
  const spacing = parseFloat(css.letterSpacing) || 0
  canvas ??= document.createElement('canvas').getContext('2d')!
  const ctx = canvas
  return (text) => {
    ctx.font = font
    return ctx.measureText(text).width + spacing * characters(text).length
  }
}

/* Widths change once the web font has loaded: anything cut before then is cut again. */
let fontsVersion = 0
const listeners = new Set<() => void>()
function fontsChanged() {
  fontsVersion++
  for (const l of listeners) l()
}
document.fonts?.addEventListener('loadingdone', fontsChanged)
document.fonts?.ready.then(fontsChanged)

export function subscribeFonts(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const getFontsVersion = () => fontsVersion
