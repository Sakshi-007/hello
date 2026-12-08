import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { FILMS } from '../lib/films'
import { loadFonts } from '../lib/fonts'
import type { PreparedLogo } from '../lib/logo'
import type { Scene } from '../lib/render'
import { sampleCustomer } from '../lib/samples'
import { DEFAULT_SETTINGS } from '../lib/types'
import { ToolScope } from '../tool/ToolScope'
import { SwitchBadge } from './SwitchBadge'
import { ArtDirection } from './ArtDirection'
import { cardOf, RAIL_FILMS, tabOf, type Tab } from './cards'
import { DesktopOnly, PAGE_MIN_W, useDesktop } from './DesktopOnly'
import { LogoSwitcher } from './LogoSwitcher'
import { preparedSample, warmInks } from './logos'
import { Rail } from './Rail'
import { Stage } from './Stage'
import { sheetFor, type SheetView } from './sheets'
import { StickerSheet } from './StickerSheet'
import { FILM_WORDS, LOAD_FAILED, PAGE_TITLE, SAVED_WORDS } from './words'
import './videos.css'

/**
 * The Videos page, at /videos: the link Sakshi sends tldraw ("Videos · the logo switcher", 238:1167). No top bar: the
 * grey stage on the left with the picked film, and the 320 rail docked on the right, as in the editor. Built in the
 * tasks of docs/videos-build-plan.md: V1, the frame and the film; V2, the logo switcher; V3, the rail's cards (Rail);
 * V4, the sticker sheet (StickerSheet); V5, the art direction (ArtDirection).
 *
 * It opens on Selected, with Recommended picked and the Google sample (Sakshi, 7 Dec: no choices in the address).
 * No click sound (her call, 7 Dec night: not worth its first-press freeze).
 */

/** The sample every link opens on. */
const OPENING_LOGO = 'google.svg'

/** The logo the saved videos were made with (not-chosen/README in sakshi-assets: Google's sample). */
const SAVED_LOGO = 'google.svg'

/**
 * Dev only, for checking a card beside the Figma: `?film=snap` (any card's id, `art-direction` too) opens on that card,
 * in its tab. Never in the built site, which always opens on Recommended.
 */
const DEV_CARD = import.meta.env.DEV ? new URLSearchParams(location.search).get('film') : null

/** The page, or on a phone, her message in its place (DesktopOnly.tsx). */
export function VideosPage() {
  usePageHead()
  return useDesktop() ? <VideosOnDesktop /> : <DesktopOnly />
}

/**
 * The page's name in the tab, "Project Hello" (her name for the videos side, 7 Dec), and a noindex, so search
 * engines skip it (her hand-in plan: the page is unlisted, never linked from the README). Both are this page's
 * only: the tool and the lab keep index.html's title and stay indexable; leaving puts them back.
 */
function usePageHead() {
  useEffect(() => {
    const before = document.title
    document.title = PAGE_TITLE
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.append(robots)
    return () => {
      document.title = before
      robots.remove()
    }
  }, [])
}

function VideosOnDesktop() {
  // The picked card, one across both tabs: it's what the stage shows.
  const [picked, setPicked] = useState(() => (DEV_CARD && cardOf(DEV_CARD) ? DEV_CARD : FILMS[0].id))
  const [tab, setTab] = useState<Tab>(() => tabOf(picked))
  const [sizeId, setSizeId] = useState('landscape')
  // The logo on screen, with the sample it's from: its name gives the film the customer's colour and use, so the two
  // change together (a new pick's name never meets the last pick's logo).
  const [shown, setShown] = useState<{ logo: PreparedLogo; fileName: string } | null>(null)
  // The sample picked in the logo switcher: it stays when the film or the tab changes.
  const [logoName, setLogoName] = useState(OPENING_LOGO)
  // Whether the opening logo (or the fonts) couldn't be had: the stage then says so, with a reload (LoadFailed).
  const [failed, setFailed] = useState(false)
  // The sticker sheet's material: it stays when you go to a film and come back, as the logo does.
  const [material, setMaterial] = useState<SheetView>('digital')

  // The logo, prepared, and the films' fonts before the first frame: a canvas doesn't wait for a font, and stickers
  // are baked once, so a sticker drawn before its font came stays wrong. A new pick keeps the last logo on screen
  // until it's ready, so the film never goes blank.
  // A pick that fails goes back to the logo on screen, so the switcher never names a logo the film isn't showing, and
  // picking it again tries again (preparedSample keeps no failure). Only a failure before any logo shows LoadFailed.
  const lastShown = useRef<string | null>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([preparedSample(logoName), loadFonts()])
      .then(([prepared]) => {
        if (cancelled) return
        lastShown.current = logoName
        setShown((s) => (s?.fileName === logoName && s.logo === prepared ? s : { logo: prepared, fileName: logoName }))
      })
      .catch((e: Error) => {
        if (cancelled) return
        if (lastShown.current) setLogoName(lastShown.current)
        else {
          console.error(e)
          setFailed(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [logoName])

  // Once the first film is up, the menu's 18 logos are drawn in the page's quiet moments, ready when it opens, and the
  // sticker sheet's stickers are baked, so it opens at once too (in its first material only: sheets.ts).
  const ready = shown !== null
  useEffect(() => (ready ? warmInks() : undefined), [ready])
  useEffect(() => {
    // A failure here waits: the sheet bakes it again when it's opened.
    if (ready) sheetFor('digital').catch(() => {})
  }, [ready])

  // One scene per film, made again only when the logo changes: the stage and the rail's cards share them, and a
  // card's still is drawn again only when its scene changes (FilmLoop).
  const scenes = useMemo(() => {
    if (!shown) return null
    const name = sampleCustomer(shown.fileName) ?? 'Google'
    const of = new Map<string, Scene>(
      RAIL_FILMS.map((f) => [f.id, { settings: { ...DEFAULT_SETTINGS, film: f.id }, logo: shown.logo, name }]),
    )
    return (filmId: string) => of.get(filmId)!
  }, [shown])

  const card = cardOf(picked)!

  return (
    <ToolScope>
      {/* A computer's window under 1024 wide, or zoomed in, keeps the page at 1024 and scrolls sideways (DesktopOnly.tsx).
          The scroll is this wrapper's, so a sideways scrollbar never pushes the page into scrolling down too. */}
      <div className="h-dvh overflow-x-auto overflow-y-hidden">
        <main className="flex h-full" style={{ minWidth: PAGE_MIN_W }}>
          {/* The page's name, for a screen reader's list of headings; on screen it's the tab's title. */}
          <h1 className="sr-only">{PAGE_TITLE}</h1>
          {/* One stage for films and saved videos, so going from one to the other keeps it in place. */}
          {card.kind === 'saved' ? (
            <Stage
              source={{ kind: 'saved', id: card.id, video: card.video, seconds: card.seconds }}
              words={FILM_WORDS[card.id] ?? { title: card.name, text: '' }}
              sizeId={sizeId}
              onSize={setSizeId}
              still={card.from}
              logoSwitcher={<LogoSwitcher value={SAVED_LOGO} onChange={() => {}} locked={SAVED_WORDS.locked} />}
            />
          ) : scenes && card.kind === 'film' ? (
            <Stage
              source={{ kind: 'film', film: card.film, scene: scenes(card.film.id) }}
              words={FILM_WORDS[card.film.id] ?? { title: card.name, text: '' }}
              sizeId={sizeId}
              onSize={setSizeId}
              still={card.from}
              logoSwitcher={<LogoSwitcher value={logoName} onChange={setLogoName} />}
            />
          ) : card.id === 'sticker-sheet' ? (
            <StickerSheet material={material} onMaterial={setMaterial} />
          ) : card.id === 'art-direction' ? (
            <ArtDirection />
          ) : (
            <div className="grid min-w-0 flex-1 place-items-center bg-stage px-6">{failed && <LoadFailed />}</div>
          )}

          <Rail tab={tab} onTab={setTab} picked={picked} onPick={setPicked} sceneOf={scenes} />
        </main>
      </div>
      <SwitchBadge on="videos" />
    </ToolScope>
  )
}

/**
 * When the first logo or the fonts can't be had (rare: a dropped connection), the stage says so and offers a reload
 * (her ask, 8 Dec: an empty state with a reload button), in place of the loader's bare "The Google sample could not
 * be loaded.". Laid out as her desktop-only message: a title over its text (Semibold 16 on 24, Regular 13 on 20),
 * centred on the stage's grey, then the editor's main button, 16 under. Read out as it appears.
 */
function LoadFailed() {
  const { title, text, button } = LOAD_FAILED
  return (
    <div role="alert" className="max-w-[340px]">
      <h2 className="text-base leading-6 font-semibold">{title}</h2>
      <p className="mt-1 leading-5">{text}</p>
      <Button className="mt-4" onClick={() => location.reload()}>
        {button}
      </Button>
    </div>
  )
}
