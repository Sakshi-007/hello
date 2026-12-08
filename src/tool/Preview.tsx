import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { filmOf, filmSeconds } from '../lib/films'
import { LOGO_SIZE_STEP, SAFE_AREA_ON, sizeForFrame, type Ratio } from '../lib/logo-size'
import { drawLogoGuides, logoWidthAt, renderFrame, type Scene } from '../lib/render'
import { slotOf } from '../lib/slots'
import { getFormat, type Format } from '../lib/types'
import { ALL_SIZES, shownSize } from '../lib/sizes'
import { SizeSwitch } from './SizeSwitch'
import { frameNameEditing, takeFrameDrawn, type FrameDrawn } from '../lab/tl-shapes'
import { takeCursorsDrawn, type Env } from '../lab/kit'
import { POP_MS, takeSlotsDrawn, type SlotDrawn } from '../lab/directions/option-d'
import { pickOf, slotById, slotsOf, type StickerPicks } from '../lib/sticker-slots'
import { stickerStyleOf } from '../lib/sticker-style'
import { onBakesReady } from '../stickers/scene'
import { SPOT_PAD, StickerDock, StickerSpots } from './StickerSpots'
import { popLab } from './pop-lab'
import { cubicBezier, DETENT_MS, easeOut, glideEase, reducedMotion } from './glide'
import { PILL_H, PILL_W, Player } from './Player'
import type { Mark } from './Marks'
import { Zoom } from './Zoom'
import { canFullScreen, ExitFullScreen, FullScreenButton, useFullScreen } from './FullScreen'
import './stage-tools.css'

/**
 * The editor's stage ("Final final handoff"): the grey that fills the window left of the panel, with the
 * size switch, the film and the player stacked in its middle. It owns playback, so the panel doesn't re-render
 * every frame.
 *
 * Where things go, measured from the Figma at 1440 × 900 (a 1120 × 844 stage) and kept as rules:
 * - the film is 880 × 495 at 16:9, 120 in from each side, so it fills the stage less 120 at the sides and leaves
 *   106 above the switch and 107 below the player. On a smaller window both shrink with it.
 * - the switch, 24, the film, 24, the player: one group, centred top to bottom (106 above it, 107 below).
 * - the film's box is as tall as the tallest size gets, so the switch and the player never move when you change
 *   size. At 1440 × 900 every size is 495 tall; on a narrower window 16:9 is held by the width, so it sits in the
 *   middle of that box with more room above and below.
 * - the player is 530 wide whatever the size (so it doesn't jump either), and narrows only when the stage is
 *   narrower than that and the film's margins.
 * - N24, her ask: Zoom in and Zoom out scale the film up from there, never down. At the most, the film meets the
 *   stage's sides, or the switch and the player come within 24 of its top and bottom, whichever is first. A zoom step
 *   and a size switch glide; a window resized lands at once.
 * - Undo, Redo, Zoom out and Zoom in sit together in the stage's top right corner, 24 in (her second note on N24), so
 *   they never move under the pointer. Where the switch would reach them (a narrow stage, zoomed all the way in), the
 *   switch stops 24 under them instead.
 * - Full screen (her ask, 8 Dec) is the corner's last button: the film's own box goes full screen (FullScreen.tsx), so
 *   it's the same canvas and clock, drawn as big as the screen holds the size shown.
 */

/** The ratio the stage shows, which the Size row edits (T7). */
export function previewRatio(previewFormat: string, sizes?: readonly string[]): Ratio {
  return getFormat(shownSize(previewFormat, sizes)).ratio as Ratio
}

const SWITCH_H = 32
const GAP = 24

/*
 * N24: three stops of the way from today's fit (0) to the most the stage holds (1). A fraction, so it holds across
 * sizes: all the way in on 16:9 is all the way in on 9:16. Three, as the whole range is only about 1.15 to 1.4 times.
 */
const ZOOM_STOPS = [0, 0.5, 1]
/** The screen's, not the video's: kept for next time, for every video. */
const ZOOM_KEY = 'hello.zoom'
/** All the way in, the switch and the player this far from the stage's top and bottom: the group's own gap. */
const EDGE = GAP
/** A zoom step or a size switch glides this long, on the Size's curve. */
const STAGE_GLIDE_MS = 360

/*
 * How a size switch moves the film (N24): drawn at each shape between, as a browser window resized, one picture all
 * the way. Its layout changes part way (16:9's three tiles across become 9:16's two near square). There was a fade too,
 * each layout at its landed size dissolving into the other: her note (8 Dec) found it showed everything twice on the
 * way (two frames, two logos, two sets of cursors), so it went (Hello 473d67f has it).
 */
/** The browser lets the film go full screen: its button is in the tools' corner. */
const FULL_SCREEN = canFullScreen()
/** The tools' corner (stage-tools.css): two pairs of 32 squares, 4 apart in a pair and 8 between, and Full screen 8 on. */
const TOOLS_W = 4 * 32 + 2 * 4 + 8 + (FULL_SCREEN ? 8 + 32 : 0)
const TOOLS_H = 32
/** The size switch's track: 60 a size and 2 in at each end, centred; its "+" hangs 8 off its right (size-switch.css). */
const switchRight = (stageW: number, sizes: number) => stageW / 2 + (sizes * 60 + 4) / 2 + 8 + 32

function storedZoom(): number {
  try {
    const n = Number(localStorage.getItem(ZOOM_KEY))
    return Number.isInteger(n) && n >= 0 && n < ZOOM_STOPS.length ? n : 0
  } catch {
    return 0
  }
}

/** The film's box (w × h) and the box every size fits in (as tall as the tallest gets). */
interface StageRect {
  w: number
  h: number
  boxH: number
}

/** A glide of the stage under way: from where, to where, since when, and from which size (a size switch). */
interface StageGlide {
  from: StageRect
  to: StageRect
  t0: number
  /** The size the film set off from. A zoom caught mid-switch keeps the switch's: the film is still a shape between. */
  fromFormat: Format
  raf: number
  /** Mid-switch, the logo's on-screen width (CSS pixels) as last drawn. */
  logoW?: number
  /** A switch caught mid-way: the logo's width carries on from where that one had it. */
  fromLogoW?: number
  /**
   * The logo's width at both ends, measured once (a layout each) and again only if what it's measured from changes
   * mid-switch: the Sizes at the ends, the scene's settings, logo and name.
   */
  ends?: { of: unknown[]; from: number | null; to: number | null }
}

/**
 * The film's box as shown (N24): it glides to `to` when the zoom changes, from wherever it is, and lands at once on a
 * size switch, when only the stage's own size changed (a window resized) or with reduced motion. The glide is
 * handed back too, for the frame loop: mid-switch it draws the film at each shape between.
 */
function useStageGlide(to: StageRect, key: string, format: Format) {
  const [shown, setShown] = useState(to)
  const now = useRef(to)
  const glide = useRef<StageGlide | null>(null)
  const last = useRef({ key, format })
  useLayoutEffect(() => {
    const was = last.current
    last.current = { key, format }
    const g = glide.current
    if (g) cancelAnimationFrame(g.raf)
    glide.current = null
    const from = now.current
    if (from.w === to.w && from.h === to.h && from.boxH === to.boxH) return
    // A size switch is an instant cut (her call, 8 Dec): drawn at each shape between, the films lay out differently
    // by size, so parts of the picture jumped on the way. A zoom step still glides: it only scales the picture.
    if (was.key === key || was.format.id !== format.id || reducedMotion() || !from.w || !from.h) {
      now.current = to
      setShown(to)
      return
    }
    const t0 = performance.now()
    const step = (t: number) => {
      const k = glideEase(Math.min(1, (t - t0) / STAGE_GLIDE_MS))
      const r = {
        w: Math.round(from.w + (to.w - from.w) * k),
        h: Math.round(from.h + (to.h - from.h) * k),
        boxH: Math.round(from.boxH + (to.boxH - from.boxH) * k),
      }
      now.current = r
      setShown(r)
      if (k < 1 && glide.current) glide.current.raf = requestAnimationFrame(step)
      else glide.current = null
    }
    // Caught mid-way (her ask, 8 Dec: nothing stuck), it carries on from what was shown, whatever caught it.
    const fromFormat = g && format.id === was.format.id ? g.fromFormat : was.format
    glide.current = { from, to, t0, fromFormat, fromLogoW: g?.logoW, raf: requestAnimationFrame(step) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.w, to.h, to.boxH, key])
  useEffect(() => () => cancelAnimationFrame(glide.current?.raf ?? 0), [])
  return [shown, glide] as const
}

/** What the editor can ask of the stage. */
export interface PreviewHandle {
  /** Pause on this moment (seconds): a group's slot (src/lib/slots.ts), so an edit is seen as it's made. */
  jump: (seconds: number) => void
}

/** The panel's four groups that have a mark on the track (N12), by the names the panel shows. */
const MARKED: [id: string, name: string][] = [
  ['logo', 'Logo'],
  ['frame-name', 'Use case'],
  ['stickers', 'Stickers'],
  ['cursors', 'Cursors'],
]

/** Dev only: `?t=2.2` opens the film paused at 2.2 s, to set beside the Figma's still (Option D at 2.2 s). */
const START_AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('t')) || null : null

/** The safe area's fade, in seconds, in as Logo opens and out on play (150 ms: as long as the Size knob's halo takes). */
const GRID_FADE = 0.15
/**
 * Paused with nothing moving, the stage stops drawing (C3 finding 5, her call, 8 Dec: it drew the still film every
 * frame, as busy paused as playing). It draws again on any change: a render (a setting, the time, its size), focus or
 * a caret moving in the panel, a font arriving. It rests only after this many frames with nothing new, as some of what
 * a frame draws waits on the frame before (where the film drew a cursor's tag or the frame's name, for the zoom).
 */
const SETTLE_FRAMES = 3
/** Eased out, as the halo's transition is (ease, close enough at this length). */
const easeGrid = (g: number) => 1 - (1 - g) * (1 - g)
/*
 * N6: typing in Use case zooms the film onto the frame's name, and draws tldraw's own renaming look on it (her Notion,
 * Polish, "Frame name edit"): letters appear as they're typed, a selection highlighted as in the field. No caret on
 * the film (her call, 7 Dec, late night): a blinking caret there says "type here", and the film isn't where you type;
 * the field is. Enter, Escape or a click outside fades it and zooms back out, still paused. Preview only: the export
 * never draws it.
 *
 * The zoom is the stage's, a loupe on the picture, not tldraw's camera inside the film: the film is drawn bigger and
 * cropped, so its lines and type stay crisp at any zoom. Its scale moves evenly (in log space), about the one point
 * that stays put between the whole picture and the name's view, so it reads as one straight push in.
 */
/*
 * How close: the film's tldraw at its own size, its 12px name 12px on the stage, so it reads like typing in tldraw; the
 * frame runs off the view. Her pick (7 Dec, night), over the whole frame filling the view with the name smaller.
 */
const NAME_ZOOM_MIN = 1.5
const NAME_ZOOM_MAX = 6
/** In and out, ms: long enough to follow where it went, and out a little quicker (done is done). */
const NAME_IN_MS = 520
const NAME_OUT_MS = 420
/** A camera's ease: a soft start and a long settle, nothing linear. */
const nameEase = cubicBezier(0.3, 0, 0, 1)
/** The editing look fades in and out over this, seconds. */
const NAME_LOOK_FADE = 0.15
/** Where the name's box sits in the zoomed view: this far in from its left and top (of the view), with the frame below. */
const NAME_AT = { x: 0.1, y: 0.24 }
/** The longest name, in ems of Inter at 12px (28 characters, about 0.6 em each), so a full name fits the view. */
const NAME_MAX_EM = 28 * 0.6 + 1

/*
 * The same zoom for a cursor's name (her ask, 7 Dec, late night): clicking someone's name in Cursors zooms in just a
 * little, their name tag at the middle of the view (as near as the picture's edges allow: the view never leaves the
 * picture). Clicking another name, the view glides across to theirs, still in. Out the same ways as Use case.
 */
const CURSOR_ZOOM = 1.5
/** From one name to another while in, ms: as long as going in. */
const NAME_PAN_MS = NAME_IN_MS

/** Paused on this moment of the film (a group's slot); null = no moment, so never. */
const pausedOn = (at: number | null, playing: boolean, time: number) =>
  at !== null && !playing && Math.abs(time - at) < 1e-3

/** Paused on the logo's slot while the logo is being edited: where its handles (and the grid) belong. */
const onSlot = (l: { handlesAt: number | null; playing: boolean; time: number }) =>
  pausedOn(l.handlesAt, l.playing, l.time)

/*
 * The Cursors look (her note, 7 Dec, late night): every slot has something on the film that answers its group (the
 * logo's selection, Use case's zoom, the stickers' badge), and Cursors had nothing. So while Cursors is open and the
 * film is paused on its slot, the cursors grow a little, about their tips, and a dotted ring in each person's own
 * colour (her pick, over tldraw's blue and ink) opens out round the cursor and its tag together, a gap out, following
 * their shape, the dots creeping round slowly. Play, a scrub away
 * or shutting the group takes it back. Drawn by the film itself (kit.ts CursorLift), the stage only says how far in.
 */
/** In, and back out a little quicker, ms. */
const LIFT_IN_MS = 380
const LIFT_OUT_MS = 260
/** Grows out with a long settle, nothing overshooting: the tool's ease-out. */
const liftEase = easeOut
/*
 * A sticker row open in Stickers (N9a, the handoff §3 and §6): paused on the stickers' slot (2.0 s), every other tile
 * goes under black at 60%, 200 ms with CSS's `ease`, and back out the same way. Another row opened while dimmed, the
 * light moves across over the same 200 ms. The film draws it (option-d.ts dimOthers); the stage says how far in.
 */
const DIM_MS = 200
const dimEase = cubicBezier(0.25, 0.1, 0.25, 1)
/** Paused on the stickers' slot with a sticker row open. */
const onStickerSlot = (l: { dimAt: number | null; playing: boolean; time: number }) =>
  pausedOn(l.dimAt, l.playing, l.time)

/** Paused on the cursors' slot while Cursors is being edited. */
const onCursorSlot = (l: { liftAt: number | null; playing: boolean; time: number }) =>
  pausedOn(l.liftAt, l.playing, l.time)


export function Preview({
  scene,
  undoRedo,
  previewFormat,
  onPreviewFormat,
  sizes,
  onAddSize,
  onRemoveSize,
  frozen = false,
  sizeHeld = false,
  sizeDrag = null,
  onDropFile,
  handle,
  editing = null,
  glideMs = 0,
  onPlay,
  openGroup = '',
  onMark,
  openSticker = null,
  stickerDocked = false,
  onStickerOpen,
  onStickerPick,
}: {
  scene: Scene
  /** Undo and Redo (the editor's history), put with Zoom in the stage's top right corner. */
  undoRedo?: ReactNode
  /** A format id; one the switch doesn't have shows as its first. */
  previewFormat: string
  onPreviewFormat: (id: string) => void
  /** The video's sizes, the switch's (N14), in its order. */
  sizes: string[]
  /** The "+" menu added one, or a size's × took it away. */
  onAddSize: (id: string) => void
  onRemoveSize: (id: string) => void
  /** Stop drawing (while exporting: the export draws the same film, and they'd share its scratch canvases). */
  frozen?: boolean
  /** The logo's Size slider is held (T8, back 8 Dec): the room's dashed grid shows with the handles while it is. */
  sizeHeld?: boolean
  /** The Size field dragged (magnetic stops, glide.ts): the logo at this size, between stops too, till it's let go. */
  sizeDrag?: number | null
  onDropFile: (file: File) => void
  /** Lets the editor jump the film to a group's slot. */
  handle?: Ref<PreviewHandle>
  /**
   * The group being edited, or null; it's on the film's box as `data-editing`. While it's the logo (T7), the logo's
   * handles show on the film as long as it's paused on the logo's slot: scrubbing away or playing hides them.
   */
  editing?: string | null
  /** How long the logo takes to glide to a new Size (N2): the length the Size field's fill glides in, so they land
   * together. 0 lands at once. */
  glideMs?: number
  /** Play was pressed (the button or Space): the editor hides every handle, and the film plays on from where it is. */
  onPlay?: () => void
  /** The panel's open group, or '': its mark on the track shows open (N12). */
  openGroup?: string
  /** A mark on the track was clicked: open its group, as the panel does (the film jumps to its slot and pauses). */
  onMark?: (id: string) => void
  /** The sticker slot whose row is open in Stickers, or null (N9a): paused on its moment, the other tiles dim. */
  openSticker?: string | null
  /** That row was opened from the film (N9c): its shelf docks on the film too. */
  stickerDocked?: boolean
  /** A sticker on the film was clicked (its slot), or its docked shelf shut (null): Esc, a click on the film. */
  onStickerOpen?: (slot: string | null) => void
  /** A pick on the docked shelf. */
  onStickerPick?: (slot: string, item: string) => void
}) {
  // The one picked if the video has it (N14), else its first (an older video's 4:5 shows as 16:9).
  const sizeId = shownSize(previewFormat, sizes)
  const format = getFormat(sizeId)
  const logo = scene.logo
  const seconds = filmSeconds(filmOf(scene.settings.film))
  const wrapRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playedRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [playing, setPlaying] = useState(START_AT === null)
  const [time, setTime] = useState(START_AT ?? 0)
  const [dragOver, setDragOver] = useState(false)
  const marks: Mark[] = MARKED.flatMap(([id, name]) => {
    const slot = slotOf(scene.settings.film, id)
    return slot ? [{ id, at: slot.at, name }] : []
  })

  // Latest values for the animation loop without restarting it.
  const live = useRef({ scene, format, seconds, time: START_AT ?? 0, playing: START_AT === null, frozen, scrubbing: false, handlesAt: null as number | null, sizeHeld, sizeDrag, grid: 0, dirty: true, glideMs, naming: null as Naming | null, cursorsAt: new Map<string, [number, number]>(), liftAt: null as number | null, lift: 0, dimAt: null as number | null, openSticker, stickersAt: null as number | null, docked: false })
  live.current.scene = scene
  live.current.glideMs = glideMs
  live.current.sizeHeld = sizeHeld
  live.current.sizeDrag = sizeDrag
  live.current.handlesAt = editing === 'logo' ? (slotOf(scene.settings.film, 'logo')?.at ?? null) : null
  live.current.liftAt = editing === 'cursors' ? (slotOf(scene.settings.film, 'cursors')?.at ?? null) : null
  live.current.dimAt = openSticker ? (slotOf(scene.settings.film, 'stickers')?.at ?? null) : null
  live.current.openSticker = openSticker
  // The film's stickers that can change (N9c): from their moment until the zoom, paused, they answer on the film.
  const filmSlots = slotsOf(filmOf(scene.settings.film).id)
  const stickersAt = filmSlots.length ? (slotOf(scene.settings.film, 'stickers')?.at ?? null) : null
  live.current.stickersAt = stickersAt
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing
  live.current.frozen = frozen
  // Anything a render changes, the stage draws (it rests paused, below).
  live.current.dirty = true
  const onPlayRef = useRef(onPlay)
  onPlayRef.current = onPlay
  const onStickerOpenRef = useRef(onStickerOpen)
  onStickerOpenRef.current = onStickerOpen

  // The open sticker's shelf docks on the film while it's paused on the stickers' moment (a scrub away hides it).
  const dockSlot =
    stickerDocked && openSticker && pausedOn(stickersAt, playing, time)
      ? (slotById(openSticker) ?? null)
      : null
  live.current.docked = dockSlot !== null
  const dockId = useId()
  const spots = useRef(new Map<string, HTMLButtonElement>())

  const changePlaying = (on: boolean) => {
    // At once for the loop too, so a pause stops on the frame it was asked on, not the next one.
    live.current.playing = on
    setPlaying(on)
    if (on) onPlayRef.current?.()
  }

  // The last tenth the time can show (the film loops to 0 before its own end), as the player clamps it.
  useImperativeHandle(handle, () => ({
    jump: (seconds) => {
      const t = Math.min(Math.max(0, seconds), Math.floor(live.current.seconds * 10 - 1e-6) / 10)
      live.current.time = t
      live.current.playing = false
      setTime(t)
      setPlaying(false)
    },
  }))

  // A new film starts from its beginning (not the first one: it may open at ?t=).
  const filmId = scene.settings.film
  const firstFilm = useRef(filmId)
  useEffect(() => {
    if (filmId === firstFilm.current) return
    firstFilm.current = ''
    live.current.time = 0
    setTime(0)
  }, [filmId])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) => {
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's box: 120 in at the sides and 213 split above and below at 1120 × 844 (so 16:9 is exactly 880 × 495
  // and every other size is 495 tall too), the same share of a smaller stage.
  const insetX = Math.min(120, Math.round(box.w * 0.107))
  const insetY = Math.min(106.5, box.h * 0.126)
  const availW = Math.max(0, box.w - insetX * 2)
  const availH = Math.max(0, box.h - insetY * 2 - SWITCH_H - PILL_H - GAP * 2)
  const fitOf = (f: { width: number; height: number }) => Math.min(availW / f.width, availH / f.height)
  // N24: zoomed, each size a part of the way from that to the most it can be: the stage's width, or its height less
  // the switch, the player and their gaps, EDGE in from the top and bottom.
  const [zoom, setZoomStop] = useState(storedZoom)
  const setZoom = (i: number) => {
    setZoomStop(i)
    try {
      localStorage.setItem(ZOOM_KEY, String(i))
    } catch {
      // Not kept, then; it still zooms.
    }
  }
  // The tools' corner takes the top EDGE too where the switch would reach it: the switch then stops a gap under it.
  const toolsRow = switchRight(box.w, sizes.length) + GAP > box.w - EDGE - TOOLS_W ? TOOLS_H + GAP : 0
  const roomH = Math.max(0, box.h - EDGE * 2 - toolsRow - SWITCH_H - PILL_H - GAP * 2)
  const scaleOf = (f: { width: number; height: number }) => {
    const least = fitOf(f)
    const most = Math.max(least, Math.min(box.w / f.width, roomH / f.height))
    return least + (most - least) * ZOOM_STOPS[zoom]
  }
  const [shown, glideRef] = useStageGlide(
    {
      w: Math.round(format.width * scaleOf(format)),
      h: Math.round(format.height * scaleOf(format)),
      // Over all seven sizes, not only the video's: adding or taking one away never moves the film's box either.
      boxH: Math.max(...ALL_SIZES.map(({ id }) => Math.round(getFormat(id).height * scaleOf(getFormat(id))))),
    },
    `${sizeId} ${zoom}`,
    format,
  )
  // Full screen, the film is as big as the screen holds it, at once (the browser's own move covers the change).
  const filmRef = useRef<HTMLDivElement>(null)
  const full = useFullScreen(filmRef)
  const fullScale = full ? Math.min(full.w / format.width, full.h / format.height) : 0
  const cssW = full ? Math.floor(format.width * fullScale) : shown.w
  const cssH = full ? Math.floor(format.height * fullScale) : shown.h
  // In, it plays (you go there to watch it), from where it is, as Play does. The focus leaves the button (full screen
  // hides it) for the exit button in there (C4); it comes back on the way out. Not while an export holds the film.
  const focusBack = useRef<HTMLElement | null>(null)
  const toggleFull = () => {
    const el = filmRef.current
    if (!el || live.current.frozen) return
    if (document.fullscreenElement) return void document.exitFullscreen().catch(() => {})
    const was = document.activeElement
    focusBack.current = was instanceof HTMLElement && was !== document.body ? was : null
    focusBack.current?.blur()
    el.requestFullscreen()
      .then(() => changePlaying(true))
      .catch(() => {
        // Refused (the browser's call): the focus goes back where it was, not left on the page (C4).
        focusBack.current?.focus({ preventScroll: true })
        focusBack.current = null
      })
  }
  const toggleFullRef = useRef(toggleFull)
  toggleFullRef.current = toggleFull
  const wasFull = useRef(false)
  useEffect(() => {
    if (full) wasFull.current = true
    else if (wasFull.current) {
      wasFull.current = false
      if (focusBack.current?.isConnected) focusBack.current.focus({ preventScroll: true })
      focusBack.current = null
    }
  }, [full])
  // An export opened over it (its dialog is drawn outside the film): out first.
  useEffect(() => {
    if (frozen && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [frozen])
  // The film's size as the page shows it (React's last commit), for the frame loop. Its own copy of cssW can lag a
  // frame behind the page mid-glide, and mid-switch that drew the picture into a box of another shape (measured 8 Dec,
  // as painted: a frame squeezed now and then, and nine frames up to 16% off with Zoom pressed mid-switch).
  const filmCss = useRef({ w: cssW, h: cssH })
  useLayoutEffect(() => {
    filmCss.current = { w: cssW, h: cssH }
  }, [cssW, cssH])
  const boxH = shown.boxH
  const filmTop = Math.floor((boxH - cssH) / 2)
  const groupH = SWITCH_H + GAP + boxH + GAP + PILL_H
  const pillW = Math.min(PILL_W, Math.floor(box.w - insetX * 2))
  const top = Math.max(0, Math.floor((box.h - groupH) / 2), Math.min(EDGE + toolsRow, Math.floor(box.h - EDGE - groupH)))

  // The logo's Size glides to the stop picked (N2), as the Size field's fill does: from wherever it is now, so a new
  // stop mid-glide carries on from there, as a CSS transition would. Another ratio or film lands at once.
  const glide = useRef<{ key: string; from: number; to: number; t0: number; ms: number } | null>(null)
  const sizeNow = (now: number): number | undefined => {
    const { scene, format } = live.current
    const to = sizeForFrame(scene.settings.logoSizes, format.width, format.height)
    const key = `${scene.settings.film} ${format.width}x${format.height}`
    // Dragged, the size the field shows (its stop, leaning toward the pointer: glide.ts magnet): a lean at once, a snap
    // to the next stop gliding across in the field's time; let go, it glides from there to the stop.
    const drag = live.current.sizeDrag
    if (drag !== null) {
      const g0 = glide.current
      const here = g0 && g0.key === key ? at(g0, now) : drag
      if (!g0 || g0.key !== key || g0.to !== drag) {
        const snap = Math.abs(drag - here) > LOGO_SIZE_STEP / 2 && !reducedMotion()
        glide.current = { key, from: here, to: drag, t0: now, ms: snap ? DETENT_MS : 0 }
      }
      return at(glide.current!, now)
    }
    let g = glide.current
    if (!g || g.key !== key) g = glide.current = { key, from: to, to, t0: now, ms: 0 }
    else if (g.to !== to) {
      const ms = reducedMotion() ? 0 : live.current.glideMs
      g = glide.current = { key, from: at(g, now), to, t0: now, ms }
    }
    return now - g.t0 < g.ms ? at(g, now) : undefined
  }
  const at = (g: { from: number; to: number; t0: number; ms: number }, now: number) =>
    g.ms > 0 ? g.from + (g.to - g.from) * glideEase(Math.min(1, (now - g.t0) / g.ms)) : g.to

  // ── Stickers (N9a): the dim round an open row, and Pop + Press on a new pick ──
  const dimRef = useRef({ from: 0, to: 0, t0: 0, slot: null as string | null, prev: null as string | null, moved: 0 })
  const dimNow = (now: number): Env['stickerDim'] => {
    const l = live.current
    const d = dimRef.current
    const at = () => d.from + (d.to - d.from) * dimEase(Math.min(1, (now - d.t0) / DIM_MS))
    const open = onStickerSlot(l) ? l.openSticker : null
    const want = open ? 1 : 0
    if (want !== d.to) Object.assign(d, { from: at(), to: want, t0: now })
    if (open && open !== d.slot) {
      // From nothing, the open one is lit at once; from another, the light moves across.
      d.prev = d.slot && at() > 0 ? d.slot : null
      d.moved = now
      d.slot = open
    }
    const v = at()
    if (v <= 0 || !d.slot) return undefined
    const p = d.prev ? dimEase(Math.min(1, (now - d.moved) / DIM_MS)) : 1
    if (p >= 1) d.prev = null
    return d.prev ? { slot: d.slot, v, prev: d.prev, p } : { slot: d.slot, v }
  }

  // A pick that changes (the panel's shelf, Reset) arrives with Pop + Press: from the sticker it replaces, POP_MS long.
  // Another film starts clean, nothing arriving.
  const swapRef = useRef({ film: '', picks: undefined as StickerPicks | undefined, on: {} as Record<string, { from: string | null; t0: number }> })
  const swapsNow = (now: number): Env['stickerSwaps'] => {
    const { film: id, stickerPicks } = live.current.scene.settings
    const film = filmOf(id).id
    const sw = swapRef.current
    if (sw.film !== film) Object.assign(sw, { film, picks: stickerPicks, on: {} })
    else if (sw.picks !== stickerPicks) {
      for (const s of slotsOf(film)) {
        const was = pickOf(s, sw.picks)?.id ?? null
        if ((pickOf(s, stickerPicks)?.id ?? null) !== was) sw.on[s.id] = { from: was, t0: now }
      }
      sw.picks = stickerPicks
    }
    let out: Env['stickerSwaps']
    for (const [slot, x] of Object.entries(sw.on)) {
      const ms = now - x.t0
      if (ms >= POP_MS) delete sw.on[slot]
      else (out ??= {})[slot] = { from: x.from, ms: Math.max(0, ms) }
    }
    // Dev: the shadow tuner's pop, played through or held still (pop-lab.ts).
    if (import.meta.env.DEV && popLab.slot) {
      const ms = popLab.hold ?? (now - popLab.t0) / popLab.slow
      if (ms < POP_MS) (out ??= {})[popLab.slot] = { from: popLab.from, ms: Math.max(0, ms) }
      else popLab.slot = null
    }
    return out
  }

  // ── Stickers on the film (N9c): each sticker's spot and badge where the film drew it ──
  // Paused on the grid (from the stickers' moment until the zoom; not mid-scrub, not zoomed onto a name), the spots
  // answer; the badges show unless a shelf is open or a sticker is arriving. Out of React: they follow the film.
  const placeSpots = (drawn: Map<string, SlotDrawn>, zoomed: boolean, pw: number) => {
    const l = live.current
    const k = filmCss.current.w / pw
    const onGrid =
      !l.playing && !l.scrubbing && !l.frozen && !zoomed && l.stickersAt !== null && l.time >= l.stickersAt - 1e-3
    const badges = onGrid && !l.openSticker && Object.keys(swapRef.current.on).length === 0 && !popLab.slot
    for (const [slot, el] of spots.current) {
      const d = onGrid ? drawn.get(slot) : undefined
      if (el.hidden !== !d) el.hidden = !d
      if (!d) continue
      el.style.left = `${(d.x - d.w / 2) * k - SPOT_PAD}px`
      el.style.top = `${(d.y - d.h / 2) * k - SPOT_PAD}px`
      el.style.width = `${d.w * k + 2 * SPOT_PAD}px`
      el.style.height = `${d.h * k + 2 * SPOT_PAD}px`
      const badge = el.firstElementChild as HTMLElement | null
      if (badge && badge.hidden !== !badges) badge.hidden = !badges
    }
  }

  // ── The Use case zoom (N6), and a cursor's name ──
  // Each frame: is the Use case field focused (on the film's slot, paused)? Then zoom in on where the film drew its
  // frame, and draw tldraw's renaming look there. Or a cursor's name (in Cursors)? Then zoom in a little on where the
  // film drew that person's tag. The view follows its target while in, glides to a new one, and stays as it was going
  // back out.
  const nameView = (now: number, pw: number, ph: number): { s: number; o: [number, number]; moving: boolean; settled: boolean } => {
    const l = live.current
    const el = document.activeElement
    const field = el instanceof HTMLInputElement && el.dataset.filmText === 'frame-name' && !l.playing ? el : null
    // A person in Cursors: focus anywhere in their row (the name, the chip, a colour), or their colours open (a click
    // on a colour may not focus it). The palette shuts on a press or focus anywhere else, and the zoom goes with it.
    const row = l.playing
      ? null
      : ((el instanceof Element ? el.closest<HTMLElement>('[data-film-cursor]') : null) ??
        document.querySelector<HTMLElement>('[data-film-cursor][data-open]'))
    const who = row?.dataset.filmCursor?.toLowerCase()
    const rowKey = row ? `cursor ${row.dataset.filmRow}` : ''
    let n = l.naming
    if (!n) n = l.naming = { v: 0, from: 0, to: 0, t0: now, ms: 0, view: null, key: '', pan: null, base: null, look: 0, lookAt: now, text: '', hint: false, caret: null }
    // The field's text and selection, kept after it's left so the look can fade out as it was.
    if (field) {
      const caret: [number, number] = [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length]
      n.hint = field.value === ''
      n.text = n.hint ? (n.base?.name ?? '') : field.value
      n.caret = caret
    } else n.caret = null
    // Where to: the frame's name, or the person's tag, while its field is focused and the film shows it; else out.
    // Focusing jumps the film to its slot, so the first frame may still be the one before (the scale is still about
    // 1 there, so the change doesn't show).
    const tag = who ? l.cursorsAt.get(who) : undefined
    const target = field && n.base ? { key: 'frame', view: viewFor(n.base, pw, ph) } : tag ? { key: rowKey, view: cursorView(tag, pw, ph) } : null
    // A colour just picked: the row says the new one at once, the film draws it from the next frame. Hold the view
    // till then, rather than start back out.
    const holding = !target && row !== null && n.key === rowKey && n.to === 1
    const want = target || holding ? 1 : 0
    const v = n.ms > 0 ? n.from + (n.to - n.from) * nameEase(Math.min(1, (now - n.t0) / n.ms)) : n.to
    if (target) {
      // A new target while in: glide from the view on show to it. Otherwise follow it.
      if (target.key !== n.key && n.view && v > 0 && !reducedMotion()) n.pan = { from: n.view, t0: now }
      n.key = target.key
      const p = n.pan ? Math.min(1, (now - n.pan.t0) / NAME_PAN_MS) : 1
      n.view = n.pan && p < 1 ? mixView(n.pan.from, target.view, nameEase(p)) : target.view
      if (p >= 1) n.pan = null
    }
    if (want !== n.to) {
      const ms = reducedMotion() ? 0 : want === 1 ? NAME_IN_MS : NAME_OUT_MS
      Object.assign(n, { from: v, to: want, t0: now, ms })
    }
    n.v = n.ms > 0 ? n.from + (n.to - n.from) * nameEase(Math.min(1, (now - n.t0) / n.ms)) : n.to
    // The renaming look, Use case's only: in with the zoom, out as it starts back (they overlap, never wait).
    const look = field && n.base ? 1 : 0
    const dt = Math.max(0, (now - n.lookAt) / 1000)
    n.lookAt = now
    n.look = reducedMotion() ? look : look ? Math.min(1, n.look + dt / NAME_LOOK_FADE) : Math.max(0, n.look - dt / NAME_LOOK_FADE)
    // Settled: the zoom landed (in or out), no pan, the look in or out. Else the stage keeps drawing.
    const settled = now - n.t0 >= n.ms && n.pan === null && n.look === look
    if (!n.view || n.v <= 0) return { s: 1, o: [0, 0], moving: false, settled }
    const s = Math.pow(n.view.z, n.v)
    const k = 1 - 1 / s
    return { s, o: [n.view.f[0] * k, n.view.f[1] * k], moving: n.v < 1 || n.pan !== null, settled }
  }

  /** A view on a cursor's name: a little closer, the tag's middle at the view's (the view kept inside the picture). */
  const cursorView = (tag: [number, number], pw: number, ph: number): View => {
    const z = CURSOR_ZOOM
    const ox = Math.max(0, Math.min(pw - pw / z, tag[0] - (0.5 * pw) / z))
    const oy = Math.max(0, Math.min(ph - ph / z, tag[1] - (0.5 * ph) / z))
    const k = 1 - 1 / z
    return { z, f: [ox / k, oy / k] }
  }

  /** The view onto the frame's name: how close, and the point that stays put (the picture's pixels, unzoomed). */
  const viewFor = (b: FrameBase, pw: number, ph: number): View => {
    // Twelve pixels of the film's tldraw are 12 CSS pixels on the stage, and the longest name fits.
    let z = 1 / (b.ui * (filmCss.current.w / pw))
    z = Math.min(z, (0.8 * pw) / ((NAME_MAX_EM * 12 + 12) * b.ui))
    z = Math.max(NAME_ZOOM_MIN, Math.min(NAME_ZOOM_MAX, z))
    // The name's box at NAME_AT in the view, the view kept inside the picture.
    const ox = Math.max(0, Math.min(pw - pw / z, b.box[0] - NAME_AT.x * (pw / z)))
    const oy = Math.max(0, Math.min(ph - ph / z, b.box[1] - NAME_AT.y * (ph / z)))
    const k = 1 - 1 / z
    return { z, f: [ox / k, oy / k] as [number, number] }
  }

  /** The frame as the stage last saw it, unzoomed; and tldraw's renaming look over it, where it's drawn now. */
  const nameLook = (ctx: CanvasRenderingContext2D, drawn: FrameDrawn | null, v: { s: number; o: [number, number] }) => {
    const n = live.current.naming
    if (!n) return
    if (drawn) {
      // Back to the unzoomed picture: undo the crop, then the size.
      const m = new DOMMatrix().scaleSelf(1 / v.s, 1 / v.s).translateSelf(v.o[0] * v.s, v.o[1] * v.s).multiplySelf(drawn.m)
      const tl = m.transformPoint({ x: drawn.x - 7 * drawn.ui, y: drawn.y - 28 * drawn.ui })
      n.base = { box: [tl.x, tl.y], ui: drawn.ui * Math.hypot(m.a, m.b), name: drawn.name.trim() || 'Frame' }
    } else if (n.v <= 0) n.base = null
    if (!drawn || n.look <= 0) return
    frameNameEditing(ctx, drawn, { text: n.text, hint: n.hint, caret: n.caret, caretOn: false, alpha: nameEase(n.look) })
  }

  /** Draws the stage's frame; true when nothing in it is moving, so the next one can be the same. */
  const draw = (now = performance.now()): boolean => {
    const canvas = canvasRef.current
    const css = filmCss.current
    if (!canvas || !css.w || !css.h) return true
    const { format, time, seconds, grid } = live.current
    // Mid-glide, the logo between two stops: drawn quick (Env.draft), as while the field is held, so no frame waits on
    // a bake; it bakes exactly once it lands.
    // A zoom step or a size switch gliding (N24): drawn quick, as mid-glide. A switch draws each shape between, the
    // logo's Size between the two sizes' own (a shape between has no Size of its own).
    const stage = glideRef.current
    const shaping = stage !== null && stage.fromFormat.id !== format.id
    const shapeP = stage ? glideEase(Math.min(1, (now - stage.t0) / STAGE_GLIDE_MS)) : 1
    const logoSizes = live.current.scene.settings.logoSizes
    let shapeSize: number | undefined
    if (shaping) {
      // The logo's on-screen width glides straight from the old size's to the new one's. Left to the film, a shape
      // between lays the logo out at its own share, which can be well under both ends' (the films size it from half
      // the screen's width once it's wider than tall, so 4:5 to 21:9 dropped to about two thirds as it passed square,
      // her Roam at 8 s): so the Size between is scaled to the width wanted.
      const a = sizeForFrame(logoSizes, stage.fromFormat.width, stage.fromFormat.height)
      const b = sizeForFrame(logoSizes, format.width, format.height)
      shapeSize = a + (b - a) * shapeP
      // Laid out quick (draft): laying the stickers out sharp at every shape between took about 100 ms a frame.
      const base = live.current.scene
      const cssWidth = (r: { w: number; h: number }, size: number) => {
        const w = logoWidthAt({ ...base, liveSize: size, draft: true }, r.w * 2, r.h * 2)
        return w === null ? null : w / 2
      }
      const of = [a, b, base.settings, base.logo, base.name]
      if (!stage.ends || of.some((v, i) => v !== stage.ends!.of[i])) {
        stage.ends = { of, from: stage.fromLogoW ?? cssWidth(stage.from, a), to: cssWidth(stage.to, b) }
      }
      const { from, to } = stage.ends
      const here = cssWidth(css, shapeSize)
      if (from !== null && to !== null && here) {
        stage.logoW = from + (to - from) * shapeP
        shapeSize *= stage.logoW / here
      }
    }
    const sizing = sizeNow(now)
    const liveSize = sizing ?? shapeSize
    const { lift } = live.current
    const stickerDim = dimNow(now)
    const stickerSwaps = swapsNow(now)
    const scene: Scene = {
      ...live.current.scene,
      // A sticker at a new size bakes in the background, the nearest bake drawn till they're all made (C3 finding 4).
      stickersLater: true,
      ...(liveSize === undefined ? {} : { liveSize, draft: true }),
      ...(stage ? { draft: true } : {}),
      ...(lift > 0 ? { cursorLift: { v: liftEase(lift), t: now / 1000 } } : {}),
      ...(stickerDim ? { stickerDim } : {}),
      ...(stickerSwaps ? { stickerSwaps, reduceMotion: reducedMotion() } : {}),
    }
    // Drawn at exactly the box the page shows, pixel for pixel: the films size everything from the frame's short side,
    // so this is the exported frame at the screen's size. Not capped at the export's width any more, and the height not
    // worked out from the width (her report, 8 Dec: 1:1 and 4:3 soft at every zoom step): the width capped, the closest
    // zoom and full screen stretched 16:9, 1:1 and 4:3 by 15% or more; the height worked out on its own came out a
    // pixel or two off the box's, so the browser resampled every row. Exports render on their own, untouched.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.round(css.w * dpr)
    const ph = Math.round(css.h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const n = nameView(now, pw, ph)
    takeFrameDrawn()
    takeCursorsDrawn()
    takeSlotsDrawn()
    if (n.s === 1) renderFrame(ctx, pw, ph, time / seconds, scene)
    else {
      // Bigger and cropped: crisp at any zoom. Moving, it's drawn quick (as mid-glide). Landed, the logo bakes once at
      // this size, sharp; the stickers stay on their nearest bake (baking them this big took seconds, measured).
      ctx.setTransform(1, 0, 0, 1, -n.o[0] * n.s, -n.o[1] * n.s)
      renderFrame(ctx, pw * n.s, ph * n.s, time / seconds, n.moving ? { ...scene, draft: true } : { ...scene, stickersDraft: true })
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }
    const drawn = takeFrameDrawn()
    nameLook(ctx, drawn, n)
    // The named cursors' tags as the stage last saw them, unzoomed (for a cursor's name zoom).
    const tags = takeCursorsDrawn()
    live.current.cursorsAt = new Map([...tags].map(([c, p]) => [c, [p[0] / n.s + n.o[0], p[1] / n.s + n.o[1]]]))
    placeSpots(takeSlotsDrawn(), n.s !== 1, pw)
    const handles = onSlot(live.current)
    if (handles || grid > 0) drawLogoGuides(ctx, pw, ph, scene, { handles, grid: easeGrid(grid) })
    // The track fills every frame, not only when the time's tenth changes, so it moves smoothly.
    if (playedRef.current) playedRef.current.style.transform = `scaleX(${time / seconds})`
    // Still: no glide (the stage's, the logo's Size), the Cursors look out (its dots creep round while it's in), the
    // grid in or out, no dim moving, no sticker arriving, the name zoom landed.
    const dimMoving = stickerDim !== undefined && (stickerDim.v < 1 || stickerDim.prev !== undefined)
    const popping = import.meta.env.DEV && popLab.slot !== null
    return !stage && sizing === undefined && lift <= 0 && (grid <= 0 || grid >= 1) && !dimMoving && !stickerSwaps && n.settled && !popping
  }

  // The loop always draws with this render's draw, so it never restarts: it used to restart whenever the film's size
  // changed, every frame of a glide, and each restart dropped the time since the last frame, so a playing film ran at
  // about 60% speed through a size switch (C3).
  const drawRef = useRef(draw)
  drawRef.current = draw

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastReported = -1
    // Resting (SETTLE_FRAMES): how many frames in a row drew nothing moving, and what the last one saw outside React.
    let still = 0
    let saw: unknown[] = []
    const fontsIn = () => (live.current.dirty = true)
    document.fonts.addEventListener('loadingdone', fontsIn)
    // The stickers baked in the background are in: draw them, sharp.
    const offBakes = onBakesReady(() => (live.current.dirty = true))
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      if (live.current.frozen) {
        raf = requestAnimationFrame(tick)
        return
      }
      if (live.current.playing && !live.current.scrubbing) {
        live.current.time = (live.current.time + dt) % live.current.seconds
      }
      // The safe area (N18): in with the handles, as soon as Logo opens on its slot; out on play or a scrub away. Parked
      // (lib/logo-size.ts), it's T8's rule again (her ask, 8 Dec, late night): the frame's room, in only while Size is
      // held on the logo's slot, out as it's let go (or play is pressed: the editor lets go of it).
      const gridTo = onSlot(live.current) && (SAFE_AREA_ON || live.current.sizeHeld) ? 1 : 0
      const g = live.current.grid
      live.current.grid = gridTo > g ? Math.min(1, g + dt / GRID_FADE) : Math.max(0, g - dt / GRID_FADE)
      // The Cursors look: in while Cursors is open on its slot, out otherwise.
      const liftTo = onCursorSlot(live.current) ? 1 : 0
      const lv = live.current.lift
      live.current.lift = reducedMotion()
        ? liftTo
        : liftTo > lv
          ? Math.min(1, lv + (dt * 1000) / LIFT_IN_MS)
          : Math.max(0, lv - (dt * 1000) / LIFT_OUT_MS)
      // What the frame reads outside React: focus, the name field's text and caret, a person's colours open, the screen.
      const l = live.current
      const el = document.activeElement
      const field = el instanceof HTMLInputElement ? el : null
      const sees = [el, field?.value, field?.selectionStart, field?.selectionEnd, document.querySelector('[data-film-cursor][data-open]'), window.devicePixelRatio, l.time, l.grid, l.lift]
      const changed = sees.some((v, i) => v !== saw[i])
      saw = sees
      if (l.dirty || changed || l.playing || l.scrubbing) {
        // Back from a rest, the renaming look fades from now, not from the frame it last drew.
        if (still >= SETTLE_FRAMES && l.naming) l.naming.lookAt = now
        still = 0
      }
      l.dirty = false
      if (still < SETTLE_FRAMES) still = drawRef.current(now) ? still + 1 : 0
      const tenth = Math.floor(live.current.time * 10)
      if (tenth !== lastReported) {
        lastReported = tenth
        setTime(live.current.time)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      document.fonts.removeEventListener('loadingdone', fontsIn)
      offBakes()
    }
  }, [])

  useEffect(() => {
    // Space plays and pauses, except where Space means something already: typing in a field, or pressing a
    // focused button (the pause button presses itself; a group's header opens).
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      // Esc shuts the docked shelf (N9c), focus back on its sticker. Not from the panel: its rows have their own Esc.
      if (e.key === 'Escape' && live.current.docked && !target.closest('aside')) {
        const slot = live.current.openSticker
        e.preventDefault()
        onStickerOpenRef.current?.(null)
        if (slot) spots.current.get(slot)?.focus()
        return
      }
      // Full screen, Tab stays on the exit button, the only thing in it to reach (C4): the page behind is still in
      // the tab order, drawn under the film.
      if (e.key === 'Tab' && document.fullscreenElement) {
        e.preventDefault()
        document.fullscreenElement.querySelector<HTMLElement>('.fs-tools button')?.focus({ preventScroll: true })
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // F, full screen in and out (as in a video player): only from the stage (the film, the player, the sizes, the
      // tools above), or with nothing focused (the page, the video's name). Not from the panel: a one-letter key
      // works only where its control is (C4, her call B; WCAG 2.1.4). Never in a field, a menu or a dialog.
      if (e.code === 'KeyF' && !e.shiftKey) {
        const onPage = target === document.body || target.tagName === 'H1'
        if (!onPage && !wrapRef.current?.contains(target)) return
        if (/INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable) return
        if (target.closest('[role="menu"], [role="dialog"]')) return
        e.preventDefault()
        if (!e.repeat) toggleFullRef.current()
        return
      }
      if (e.code !== 'Space') return
      // Full screen's exit button has the focus there (C4), but Space still plays and pauses, as it does in there.
      const inFull = !!document.fullscreenElement?.contains(target)
      if (!inFull && (/INPUT|TEXTAREA|SELECT|BUTTON/.test(target.tagName) || target.isContentEditable)) return
      // A menu's item (the "+" menu, N14): Space picks it.
      if (target.closest('[role="menu"]')) return
      e.preventDefault()
      if (!e.repeat) changePlaying(!live.current.playing)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    // The stage is the page's main part, as Home's list is; the panel beside it is its aside (C4).
    <main
      ref={wrapRef}
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-stage"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const file = e.dataTransfer.files[0]
        if (file) onDropFile(file)
      }}
    >
      {/* First in the page, though placed in the corner (stage-tools.css), so Tab reaches them in the order they're
          seen: top right, then the size switch below (C2 finding 7). */}
      <div className="stage-tools">
        {undoRedo}
        <Zoom
          canIn={zoom < ZOOM_STOPS.length - 1}
          canOut={zoom > 0}
          off={frozen}
          onIn={() => setZoom(Math.min(ZOOM_STOPS.length - 1, zoom + 1))}
          onOut={() => setZoom(Math.max(0, zoom - 1))}
        />
        {FULL_SCREEN && <FullScreenButton off={frozen} onClick={toggleFull} />}
      </div>

      <div className="flex flex-col items-center gap-6" style={{ paddingTop: top }}>
        <SizeSwitch sizes={sizes} value={sizeId} onValueChange={onPreviewFormat} onAdd={onAddSize} onRemove={onRemoveSize} />

        <div
          ref={filmRef}
          data-editing={editing ?? undefined}
          className={`stage-film relative self-start shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_48px_-12px_rgba(0,0,0,0.28)] ${dragOver ? 'outline-2 outline-offset-4 outline-foreground' : ''}`}
          // Centred on a whole pixel, so the film is never drawn half a pixel off (blurred).
          style={{
            width: cssW,
            height: cssH,
            marginLeft: Math.floor((box.w - cssW) / 2),
            marginTop: filmTop,
            marginBottom: boxH - cssH - filmTop,
          }}
          // N7, her call (7 Dec, late night): a click anywhere on the film plays and pauses it, as the button does,
          // and that's all. On the press, so a pause stops on the frame pressed. While the frame's name or a cursor's
          // is being typed (the zoom), the first click only leaves the field and zooms back out, as a click outside a
          // name being edited does in tldraw; the next one plays. Not while an export holds the film.
          onPointerDown={(e) => {
            if (e.button !== 0 || live.current.frozen) return
            // A sticker's shelf docked (N9c): the click only shuts it, as a click out of a name being typed does.
            if (!live.current.playing && live.current.docked) {
              onStickerOpenRef.current?.(null)
              return
            }
            if (!live.current.playing && live.current.naming?.to === 1) return
            changePlaying(!live.current.playing)
          }}
        >
          <canvas ref={canvasRef} className="block" style={{ width: cssW, height: cssH }} />
          {full && <ExitFullScreen onClick={toggleFull} />}
          {/* Full screen is the video as it exports: nothing to pick on it. */}
          {!full && filmSlots.length > 0 && (
            <StickerSpots
              slots={filmSlots}
              picks={scene.settings.stickerPicks}
              open={openSticker}
              docked={dockSlot !== null}
              dockId={dockId}
              onOpen={(slot) => onStickerOpen?.(slot)}
              onSpot={(slot, el) => (el ? spots.current.set(slot, el) : spots.current.delete(slot))}
            />
          )}
          {!full && dockSlot && (
            <StickerDock
              id={dockId}
              slot={dockSlot}
              picks={scene.settings.stickerPicks}
              material={stickerStyleOf(scene.settings.stickerStyle).material}
              onPick={(slot, item) => onStickerPick?.(slot, item)}
            />
          )}
          {!full && !logo && (
            <div className="absolute inset-0 grid place-items-center">
              <p className="rounded bg-background px-3 py-2 text-center">
                Drop a logo here
                <span className="block text-xs text-muted-foreground">SVG, or a PNG with a see-through background</span>
              </p>
            </div>
          )}
        </div>

        <Player
          seconds={seconds}
          time={time}
          playing={playing}
          onPlayingChange={changePlaying}
          onSeek={(t) => {
            live.current.time = t
            setTime(t)
          }}
          onScrubbing={(on) => {
            live.current.scrubbing = on
          }}
          playedRef={playedRef}
          width={pillW}
          marks={marks}
          openGroup={openGroup}
          onMark={onMark}
        />
      </div>

    </main>
  )
}

/** A zoomed view: how close, and the point that stays put (the picture's pixels, unzoomed). */
interface View {
  z: number
  f: [number, number]
}

/** Between two views: the scale evenly (in log space), the offset straight across. */
function mixView(a: View, b: View, t: number): View {
  const z = a.z * Math.pow(b.z / a.z, t)
  const k = 1 - 1 / z
  const o = (v: View, i: 0 | 1) => v.f[i] * (1 - 1 / v.z)
  return { z, f: [(o(a, 0) + (o(b, 0) - o(a, 0)) * t) / k, (o(a, 1) + (o(b, 1) - o(a, 1)) * t) / k] }
}

/** The frame's name as the stage last saw it, unzoomed: its box's top left and tldraw's pixel, in the picture's pixels. */
interface FrameBase {
  box: [number, number]
  ui: number
  /** What the film shows (its own, when the field is empty). */
  name: string
}

/** The Use case zoom's state (N6). */
interface Naming {
  /** How far in, 0 to 1 (eased), and the move it's on. */
  v: number
  from: number
  to: number
  t0: number
  ms: number
  /** Where it zooms to: following its target while in, kept going out. */
  view: View | null
  /** What it's on ('frame', or 'cursor ' and the person's colour), and a glide from one to another while in. */
  key: string
  pan: { from: View; t0: number } | null
  base: FrameBase | null
  /** The editing look's fade, 0 to 1. */
  look: number
  lookAt: number
  text: string
  hint: boolean
  /** The field's selection (start, end): highlighted on the film when it's a range. */
  caret: [number, number] | null
}
