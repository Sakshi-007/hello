import { useEffect, useState } from 'react'
import { BEHIND_THE_SCENES, FILMS } from '../lib/films'
import { loadFonts } from '../lib/fonts'
import { prepareLogo, type PreparedLogo } from '../lib/logo'
import { loadSampleLogo, SAMPLE_LOGOS, sampleCustomer } from '../lib/samples'
import { DEFAULT_SETTINGS } from '../lib/types'
import { SegmentedControl } from '../tool/designme'
import { ToolScope } from '../tool/ToolScope'
import { Stage } from './Stage'
import { FILM_WORDS, TABS } from './words'
import './videos.css'

/**
 * The Videos page, at /videos: the link Sakshi sends tldraw ("Videos · the logo switcher", 238:1167). No top bar: the
 * grey stage on the left with the picked film, and the 320 rail docked on the right, as in the editor. Built in the
 * tasks of docs/videos-build-plan.md; this is V1, the frame and the film. The rail's cards come in V3, the logo
 * switcher in V2.
 *
 * It opens on Selected, with Recommended picked and the Google sample (Sakshi, 7 Dec: no choices in the address).
 */

/** Every film the page can play: the two the tool makes, then the three she didn't choose. */
const ALL_FILMS = [...FILMS, ...BEHIND_THE_SCENES]

/** The sample every link opens on. */
const OPENING_LOGO = 'google.svg'

/**
 * Dev only, for checking each film beside the Figma until the cards come (V3): `?film=snap` opens on that film.
 * Never in the built site, which always opens on Recommended.
 */
const DEV_FILM = import.meta.env.DEV ? new URLSearchParams(location.search).get('film') : null

type Tab = keyof typeof TABS

export function VideosPage() {
  const [tab, setTab] = useState<Tab>('selected')
  const [filmId] = useState(() => ALL_FILMS.find((f) => f.id === DEV_FILM)?.id ?? FILMS[0].id)
  const [sizeId, setSizeId] = useState('landscape')
  const [logo, setLogo] = useState<PreparedLogo | null>(null)
  const [logoName] = useState(OPENING_LOGO)
  const [error, setError] = useState<string | null>(null)

  // The logo, prepared, and the films' fonts before the first frame: a canvas doesn't wait for a font, and stickers
  // are baked once, so a sticker drawn before its font came stays wrong.
  useEffect(() => {
    const sample = SAMPLE_LOGOS.find((s) => s.fileName === logoName)
    if (!sample) return
    let cancelled = false
    Promise.all([loadSampleLogo(sample).then(prepareLogo), loadFonts()])
      .then(([prepared]) => {
        if (!cancelled) setLogo(prepared)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [logoName])

  const film = ALL_FILMS.find((f) => f.id === filmId) ?? FILMS[0]
  const words = FILM_WORDS[film.id] ?? { title: film.label, text: '' }
  const name = sampleCustomer(logoName) ?? 'Google'

  return (
    <ToolScope>
      <main className="flex h-dvh">
        {logo ? (
          <Stage
            film={film}
            scene={{ settings: { ...DEFAULT_SETTINGS, film: film.id }, logo, name }}
            words={words}
            sizeId={sizeId}
            onSize={setSizeId}
          />
        ) : (
          <div className="grid min-w-0 flex-1 place-items-center bg-stage">
            {error && <p className="text-muted-foreground">{error}</p>}
          </div>
        )}

        <aside className="flex w-80 shrink-0 flex-col bg-background" aria-label="Videos">
          <div className="shrink-0 px-4 py-3">
            <SegmentedControl
              id="vid-rail"
              className="vid-tabs"
              label="Videos"
              options={[
                { value: 'selected' as const, label: TABS.selected },
                { value: 'behind' as const, label: TABS.behind },
              ]}
              value={tab}
              onValueChange={setTab}
            />
          </div>
          <div className="h-px shrink-0 bg-border" />
          {/* The cards come in V3; the body scrolls under the tabs. */}
          <div
            id="vid-rail-panel"
            role="tabpanel"
            aria-labelledby={`vid-rail-${tab}`}
            className="min-h-0 flex-1 overflow-y-auto"
          />
        </aside>
      </main>
    </ToolScope>
  )
}
