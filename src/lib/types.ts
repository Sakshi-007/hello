import type { LogoSizes } from './logo-size'
import type { StickerPicks } from './sticker-slots'
import type { StickerStyle } from './sticker-style'

/** A film's usual loop; one can be longer (films.ts filmSeconds). */
export const LOOP_SECONDS = 8
export const FPS = 30

/** The most a cursor's name takes (N3). The film's tag shows what fits in tldraw's 120 and ends in "…" (kit.ts
 * tagText); this only stops a paste of a paragraph. */
export const CURSOR_NAME_MAX = 20

export type CaptionSize = 'small' | 'medium' | 'large'

export interface Settings {
  /** Which film (films.ts FILMS, by id). */
  film: string
  /** What the customer uses tldraw for, as typed: the frame's name in the film. Empty = the known one for a sample, else "Frame". */
  frameName: string
  /** The logo's Size, per ratio, as a share of the film's own (logo-size.ts); a ratio not in it is at its start. */
  logoSizes: LogoSizes
  /** What every sticker in both films is made of (sticker-style.ts). */
  stickerStyle: StickerStyle
  /** The stickers picked for the slots that can change (N9a, sticker-slots.ts): slot id → shelf item id. A slot not in
   * it shows its start. (Until N9a, Recommended's "Build on top" took typed words, `stickerText`: gone, words come only
   * as ready-made stickers now.) */
  stickerPicks: StickerPicks
  /** The three cursors' names, as typed (N3), in the crew's order (split.ts crew). An empty one is the film's own. */
  cursorNames: string[]
  /** The three cursors' colours, as picked (N4): ids from the seven (notes.ts CURSOR_COLOURS), in the crew's order. An
   * empty one is the film's own. */
  cursorColours: string[]
  /** Background colours are picked automatically from the logo. */
  bgColor: string
  bgColor2: string
  accentColor: string
  captionText: string
  captionSize: CaptionSize
  formats: string[]
  /** The sizes the switch shows (N14), in the order they were added: format ids, from lib/sizes.ts ALL_SIZES. */
  sizes: string[]
  previewFormat: string
}

export interface Format {
  id: string
  label: string
  ratio: string
  width: number
  height: number
  use: string
}

export const FORMATS: Format[] = [
  { id: 'square', label: 'Square', ratio: '1:1', width: 1080, height: 1080, use: 'Instagram, LinkedIn, X feed' },
  { id: 'portrait', label: 'Portrait', ratio: '4:5', width: 1080, height: 1350, use: 'Instagram & LinkedIn feed' },
  { id: 'vertical', label: 'Vertical', ratio: '9:16', width: 1080, height: 1920, use: 'Stories, Reels, TikTok, Shorts' },
  { id: 'landscape', label: 'Landscape', ratio: '16:9', width: 1920, height: 1080, use: 'YouTube, X, LinkedIn' },
  { id: 'landscape-hd', label: 'Landscape (small)', ratio: '16:9', width: 1280, height: 720, use: 'Smaller file for quick sharing' },
  { id: 'link', label: 'Link post', ratio: '1.91:1', width: 1200, height: 628, use: 'LinkedIn & Facebook link posts' },
  { id: 'classic', label: 'Classic', ratio: '4:3', width: 1440, height: 1080, use: 'Slides, web embeds' },
  // N14's "+": 2:3 and 21:9 join 4:5 (above). 21:9 is exact at 2520 × 1080 (2560 × 1080 is 64:27).
  { id: 'tall', label: 'Tall', ratio: '2:3', width: 1080, height: 1620, use: 'Pinterest pins' },
  { id: 'cinema', label: 'Cinema', ratio: '21:9', width: 2520, height: 1080, use: 'Banners, ultra-wide screens' },
]

export function getFormat(id: string): Format {
  return FORMATS.find((f) => f.id === id) ?? FORMATS[0]
}

export interface Palette {
  name: string
  /** Background colours are picked automatically from the logo. */
  bgColor: string
  bgColor2: string
  accentColor: string
}

export const DEFAULT_SETTINGS: Settings = {
  film: 'figma-d', // Recommended (films.ts FILMS[0])
  frameName: '',
  logoSizes: {},
  stickerStyle: 'digital',
  stickerPicks: {},
  cursorNames: ['', '', ''],
  cursorColours: ['', '', ''],
  bgColor: '#f7f7f5',
  bgColor2: '#e6e6e1',
  accentColor: '#3a3a3c',
  captionText: '',
  captionSize: 'medium',
  formats: ['square', 'vertical', 'landscape'],
  sizes: ['landscape', 'square', 'vertical', 'classic'], // lib/sizes.ts START_SIZES
  previewFormat: 'landscape', // the size switch's first, 16:9, as the Figma's editor opens
}

export interface ProjectRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  settings: Settings
  logoName: string | null
  thumbnail: Blob | null
}
