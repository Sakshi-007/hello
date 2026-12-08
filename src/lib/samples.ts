const urls = import.meta.glob<string>('../../sample-logos/*.{svg,png}', {
  query: '?url',
  import: 'default',
  eager: true,
})

export interface SampleLogo {
  name: string
  fileName: string
  url: string
}

/** Names the file can't spell: written as the brands write them (and as src/lab/brands.ts does). */
const SPELLED: Record<string, string> = { blackrock: 'BlackRock', geniolearn: 'GenioLearn' }

function displayName(fileName: string): string {
  const base = fileName.replace(/\.\w+$/, '')
  if (base in SPELLED) return SPELLED[base]
  return base
    .split('-')
    .map((word) => (word === 'ai' ? 'AI' : word[0].toUpperCase() + word.slice(1)))
    .join(' ')
}

// Sakshi, 6 Dec: for now we always use wordmarks. tldraw's Roam Research sample is the icon
// alone, so it's left out of the list (the file stays); roam.png is its icon with its word.
const ICON_ONLY = new Set(['roam-research.png'])

export const SAMPLE_LOGOS: SampleLogo[] = Object.entries(urls)
  .map(([path, url]) => {
    const fileName = path.slice(path.lastIndexOf('/') + 1)
    return { name: displayName(fileName), fileName, url }
  })
  .filter((s) => !ICON_ONLY.has(s.fileName))
  .sort((a, b) => a.name.localeCompare(b.name))

export async function loadSampleLogo(sample: SampleLogo): Promise<File> {
  const response = await fetch(sample.url)
  if (!response.ok) throw new Error(`The ${sample.name} sample could not be loaded.`)
  const blob = await response.blob()
  return new File([blob], sample.fileName, { type: blob.type })
}

/**
 * The customer's name for a sample logo's file, as the films use it (no " AI": "Tooning AI" →
 * "Tooning"), so a sample finds its brand colour and its tldraw use. null = not a sample.
 */
export function sampleCustomer(fileName: string | null): string | null {
  const sample = SAMPLE_LOGOS.find((s) => s.fileName === fileName)
  return sample ? sample.name.replace(/ AI$/, '') : null
}

/** The customer's name for the film: a sample's own name, else the video's name (usually the customer's). The editor
 * and Home's cards both use it. */
export function customerOf(videoName: string, logoName: string | null): string {
  return sampleCustomer(logoName) ?? (videoName.trim() || 'Untitled')
}

/** Where an arrow, Home or End moves in a grid of sample tiles `cols` across (0 to `last`): left and right by one,
 * up and down by a row (staying put at an edge), Home and End to the ends. null = not a key the grid uses. The
 * editor's Samples, the Videos page's LogoSwitcher and New video's samples all move this way. */
export function gridMove(key: string, i: number, last: number, cols: number): number | null {
  return key === 'ArrowRight' ? Math.min(last, i + 1)
    : key === 'ArrowLeft' ? Math.max(0, i - 1)
    : key === 'ArrowDown' ? (i + cols <= last ? i + cols : i)
    : key === 'ArrowUp' ? (i - cols >= 0 ? i - cols : i)
    : key === 'Home' ? 0
    : key === 'End' ? last
    : null
}
