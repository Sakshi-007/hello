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
  google: '#ea4335', // Google red, one of its four (Sakshi, 7 Dec: not the blue, beside the blue hand tile; green tried and dropped)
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

/*
 * What each sample customer uses tldraw for: the name its frame shows in Snap open (Sakshi,
 * 6 Dec: instead of "Frame", the frame says what they'll use tldraw for; marketing knows it
 * from the deal, so the tool asks for it). Looked up 6 Dec; NEVER invented: a sample with no
 * public source is left out, and its frame keeps tldraw's own default name, "Frame".
 *
 * Sources:
 *   aries       aries.com/infinite ("Aries Infinite | The infinite trading desk"), linked from
 *               tldraw's README; case study tldraw.dev/blog (Nov 2026, "an infinite trading terminal")
 *   canary      tldraw.dev/blog/canary (Nov 2026): a floor plan editor in CANARY Cloud
 *   endless     tldraw.dev/blog/endless (Oct 2026): "its AI creative workspace"
 *   geniolearn  tldraw's welcome post (mas.to/@tldraw/115748283613803074, 19 Dec 2025):
 *               "visual note-taking in their Genio Notes app"
 *   google      tldraw's README (5.7.0) lists "Google Stitch" (stitch.withgoogle.com)
 *   honeycomb   tldraw.dev/blog/honeycomb (Dec 2026): "Canvas, built on the tldraw SDK"
 *   luma        tldraw's README (5.7.0) links lumalabs.ai/dream-machine
 *   replit      tldraw's README links docs.replit.com/replitai/canvas: "the canvas, the
 *               infinite surface where Replit Design displays your frames"
 *   snaptrude   tldraw's welcome post (mas.to/@tldraw/115748236206437175, 19 Dec 2025):
 *               "uses tldraw to power its present mode"
 * No public source found (6 Dec): Baidu, BlackRock (its welcome post doesn't say), CoLab,
 * Lovart (only second-hand), Playground (welcomed, product not named), Roam, Runway (listed,
 * product not named), Tooning, Walter P Moore (welcomed, product not named).
 */
const USES: Record<string, string> = {
  aries: 'Aries Infinite',
  canary: 'Floor plan editor',
  endless: 'Creative workspace',
  geniolearn: 'Genio Notes',
  google: 'Stitch',
  honeycomb: 'Canvas',
  luma: 'Dream Machine',
  replit: 'Replit Design',
  snaptrude: 'Present mode',
}

/** What the customer uses tldraw for, if it's known; '' = not known (the frame reads "Frame"). */
export function tldrawUse(name: string): string {
  return USES[name.toLowerCase()] ?? ''
}
