import { brandOf, type Env } from './kit'

/*
 * The real brand colour of each sample logo, looked up (5 Dec, late night), for directions
 * where the logo is one colour and the brand's colour has to come from somewhere else.
 *
 * Why a table: many sample files don't carry the brand's colour. Runway, Walter P Moore,
 * Luma, Lovart, Canary and Colab use currentColor (black); GenioLearn has no fill; Roam is a
 * black PNG; Snaptrude and Aries are white-only files, made for dark backgrounds. And for
 * multicolour logos (Google, Baidu, Honeycomb) one colour has to be picked: the primary.
 *
 * null = a black brand (its logo is one colour and the brand has no colour of its own).
 * Sources: the brand's own logo files and site, fetched 5 Dec.
 */
const BRANDS: Record<string, string | null> = {
  aries: '#16d178', // aries.com: the logo is one colour; the site's one accent is this green (my call)
  baidu: '#2319dc', // the paw in the logo file: Baidu blue, the brand's primary (the wordmark is red)
  blackrock: null, // black
  canary: null, // canary-app.jp: black bird and wordmark, black and grey site
  'colab software': null, // colabsoftware.com: black and white logo
  endless: null, // endless.app: black keycap logo
  geniolearn: '#bf72fd', // genio.co: black logo, its icon is a pink → violet → blue gradient; violet (my call)
  google: '#4285f4', // Google blue, the first of its four
  honeycomb: '#0298ec', // honeycomb.io: the logo's blue hexagon, also its site's link colour
  lovart: null, // lovart.ai: black
  luma: null, // lumalabs.ai: black
  playground: null, // playground.com: black
  replit: '#ff3c00', // the logo file's orange
  roam: null, // Roam Research's icon with its word, as roamresearch.com's header sets it (sample-logos/roam.png)
  'roam research': null, // black
  runway: null, // runwayml.com: black, theme colour #0c0c0c
  snaptrude: '#0a57fe', // snaptrude.com: logo black and white (no red, then or now); its accent blue since 2023 (my call)
  tooning: '#ff2778', // tooning.io: the pink of its face icon
  'walter p moore': '#ea1c2d', // walterpmoore.com "Full Color Logo": red triangles with grey ones, navy type
}

/** The brand's colour: from the table for a sample logo, else the logo's own; null = black. */
export function brandColour(env: Pick<Env, 'logo' | 'name'>): string | null {
  const key = env.name.toLowerCase()
  if (key in BRANDS) return BRANDS[key]
  return brandOf(env.logo, '') || null
}
