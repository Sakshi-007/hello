import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { hexToRgb } from '../lib/color'
import { getLogo, getProject, putLogo, updateProject } from '../lib/db'
import { canExportVideo, renderThumbnail } from '../lib/export'
import { loadFonts } from '../lib/fonts'
import { tldrawUse } from '../lab/brands'
import { crew } from '../lab/directions/split'
import { filmOf } from '../lib/films'
import { useHistory, type Moment } from '../lib/history'
import { UndoRedo } from './UndoRedo'
import { addSize, removeSize, sizesOf } from '../lib/sizes'
import {
  isAcceptedFile,
  LogoFileError,
  logoPalettes,
  logoProblemText,
  NEUTRAL_PALETTES,
  lowContrastShare,
  prepareLogo,
  type LogoProblem,
  type PreparedLogo,
} from '../lib/logo'
import { envFor, logoStretch, type Scene } from '../lib/render'
import { sampleCustomer } from '../lib/samples'
import { focusHeading } from '../lib/utils'
import { LOGO_SIZE, sizeChanged, sizeOf, withSize } from '../lib/logo-size'
import { slotOf } from '../lib/slots'
import { slotsOf } from '../lib/sticker-slots'
import type { Palette, ProjectRecord, Settings } from '../lib/types'
import { GLIDE_MS, reducedMotion } from './glide'
import { ExportDialog } from './ExportDialog'
import { ChevronLeft } from './icons'
import { Panel, type LogoNote } from './Panel'
import { ShadowTuner, shadowTunerShown } from './ShadowTuner'
import { Preview, previewRatio, type PreviewHandle } from './Preview'
import { ToolScope } from './ToolScope'
import { SwitchBadge } from '../videos/SwitchBadge'

/**
 * The editor ("Final final handoff", 188:2110): the top bar (back, the video's name), the stage with the film
 * playing (src/tool/Preview.tsx) and the panel docked on the right (src/tool/Panel.tsx). T3 of the plan
 * (docs/tool-build-plan.md). The old sidebar it replaces is in git history (before T3).
 */

type SaveState = 'saved' | 'saving' | 'error'

/** How long after the Size slider is let go the films bake exactly: the knob's ring takes 150 ms to shrink back. */
const SETTLE_MS = 250

/**
 * A PNG drawn more than this many times its own pixels, in the largest export, looks blurry (N8): the Logo group says
 * so. Half again is about where a sharp black edge starts to look soft in a 1080 video.
 */
const STRETCH_BLURRY = 1.5

export function Editor() {
  const { id } = useParams<{ id: string }>()
  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<PreparedLogo | null>(null)
  const [logoName, setLogoName] = useState<string | null>(null)
  // The logo's file as stored, kept with it so Undo can put a replaced logo back (src/lib/history.ts).
  const [logoFile, setLogoFile] = useState<Blob | null>(null)
  // Why the latest file couldn't be the logo (N8), and when: a new one opens the Logo group even if it says the same.
  const [logoError, setLogoError] = useState<{ text: string; at: number } | null>(null)
  const failLogo = useCallback((problem: LogoProblem, fileName = '') => {
    setLogoError({ text: logoProblemText(problem, fileName), at: performance.now() })
  }, [])
  const [, setSaveState] = useState<SaveState>('saved')
  // The Size slider is held: the films draw quick frames (Scene.draft) and nothing is saved until it's let go. Let go,
  // they bake exactly once the knob's ring has shrunk back (SETTLE_MS), so that bake's pause lands while nothing moves.
  // `held` is the hold itself (T8): the knob's halo, gone the moment it's let go, or when play
  // is pressed mid-drag (her pick, 7 Dec: play wins, as everywhere; to confirm with her once all is built).
  const [sizing, setSizing] = useState(false)
  const [held, setHeld] = useState(false)
  const letGo = useRef(0)
  const holdSize = useCallback((on: boolean) => {
    clearTimeout(letGo.current)
    setHeld(on)
    if (on) setSizing(true)
    else letGo.current = window.setTimeout(() => setSizing(false), SETTLE_MS)
  }, [])
  useEffect(() => () => clearTimeout(letGo.current), [])
  // Opened (from Home's card, New video, or the address), the focus starts on the video's name, so a screen reader
  // says where it is; it was left on the page, which says nothing (C4). Not if something has it already.
  const loaded = project !== null
  useEffect(() => {
    if (loaded && (!document.activeElement || document.activeElement === document.body)) focusHeading()
  }, [loaded])
  // The tab says which video this is, "Replit · project hello" (C4, her call C; WCAG 2.4.2), and goes back to
  // index.html's "project hello" on the way out. Nothing until the video has loaded, so an untitled one isn't flashed.
  const title = loaded ? `${name.trim() || 'Untitled'} · project hello` : null
  useEffect(() => {
    if (!title) return
    const before = document.title
    document.title = title
    return () => void (document.title = before)
  }, [title])
  // How long the latest Size change glides (N2): the field's fill and the stage's logo both take it.
  const [glideMs, setGlideMs] = useState(GLIDE_MS)
  // The export dialog is up (N21): the video plays in it, so the stage behind stops meanwhile.
  const [exportOpen, setExportOpen] = useState(false)

  // ── Editing (T7a) ──
  // Opening a group, or focusing one of its controls, pauses the film on that group's slot (src/lib/slots.ts), so
  // the edit is seen as it's made. Play hides every handle (editing goes back to null) and plays on from there; the
  // group stays open. Shutting the group hides them too, and leaves the film where it is.
  const preview = useRef<PreviewHandle>(null)
  const [editing, setEditing] = useState<string | null>(null)
  // The panel's open group (N8, N12): the panel opens and shuts it, a mark on the player's track opens it too. `at`
  // changes on every opening, even of the group already open (a click on its mark), so Use case can take the focus.
  const [opened, setOpened] = useState({ group: '', at: 0 })
  const openGroup = opened.group
  const setOpenGroup = (group: string) => setOpened({ group, at: performance.now() })
  const filmId = settings ? filmOf(settings.film).id : null
  // The sticker slot whose row is open in Stickers (N9a): one at a time. Only while Stickers is open and the slot is in
  // the picked film; shutting the group, or another film, shuts it.
  const [stickerRow, setStickerRow] = useState<string | null>(null)
  const openSticker =
    openGroup === 'stickers' && filmId && slotsOf(filmId).some((s) => s.id === stickerRow) ? stickerRow : null
  useEffect(() => {
    if (openGroup !== 'stickers') setStickerRow(null)
  }, [openGroup])
  useEffect(() => setStickerRow(null), [filmId])
  // N9c: a row opened from a sticker on the film docks its shelf there too (her live page: from the panel, it doesn't).
  const [stickerDocked, setStickerDocked] = useState(false)
  // Dev: the Pop + Press shadow tuner (`?shadow`), to set the lifted shadow by eye.
  const [shadowTuner, setShadowTuner] = useState(shadowTunerShown)
  const openStickerRow = (slot: string | null, fromFilm: boolean) => {
    setStickerRow(slot)
    setStickerDocked(fromFilm)
  }
  const jumpTo = (film: string | null, group: string | null) => {
    const slot = film && group ? slotOf(film, group) : undefined
    if (slot) preview.current?.jump(slot.at)
  }
  const edit = (group: string | null) => {
    // A file that couldn't be used is old news once Logo shuts, while the logo already in carries on. With no logo
    // (the stored one couldn't be opened) it stays, as there's still something to do.
    if (group !== 'logo' && logo) setLogoError(null)
    setEditing(group)
    jumpTo(filmId, group)
  }
  // Another film picked while editing: land on the same group's slot in it (the stage starts a new film from 0
  // first, as its own effect runs before this one).
  useEffect(() => {
    jumpTo(filmId, editing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId])

  // ── Load ──
  useEffect(() => {
    if (!id) return
    let cancelled = false
    ;(async () => {
      const p = await getProject(id)
      if (cancelled) return
      if (!p) {
        setNotFound(true)
        return
      }
      // Prepare the logo before showing anything, so colours are derived in one pass. The films' fonts too: a canvas
      // doesn't wait for a font, and stickers are baked once, so a sticker drawn before its font came stays wrong.
      const fonts = loadFonts()
      let prepared: PreparedLogo | null = null
      const blob = await getLogo(id)
      if (blob) {
        try {
          prepared = await prepareLogo(blob)
        } catch {
          failLogo('stored')
        }
      }
      await fonts
      if (cancelled) return
      setProject(p)
      setLogo(prepared)
      setLogoFile(prepared && blob ? blob : null)
      setSettings(prepared ? withLogoColors(p.settings, prepared) : p.settings)
      setName(p.name)
      setLogoName(p.logoName)
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  // ── Autosave ──
  // Only save after a real change, so opening a video doesn't bump its "edited" time.
  const [logoVersion, setLogoVersion] = useState(0)
  const lastSaved = useRef<string | null>(null)
  useEffect(() => {
    if (!id || !settings || sizing) return
    const key = JSON.stringify([settings, name, logoName, logoVersion])
    if (lastSaved.current === null) lastSaved.current = key
    if (lastSaved.current === key) return
    lastSaved.current = key
    setSaveState('saving')
    const save = async () => {
      pendingSave.current = null
      try {
        const thumbnail = await renderThumbnail({ settings, logo, name: customerOf(name, logoName) })
        await updateProject(id, { settings, name: name.trim() || 'Untitled', logoName, thumbnail })
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    }
    pendingSave.current = save
    const t = setTimeout(save, 600)
    return () => clearTimeout(t)
  }, [id, settings, name, logo, logoName, logoVersion, sizing])

  // Flush an unsaved change when leaving the editor.
  const pendingSave = useRef<(() => void) | null>(null)
  useEffect(() => () => pendingSave.current?.(), [])

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((s) => (s ? { ...s, [key]: value } : s))
  }, [])

  // ── Undo and Redo (N13) ──
  // Every change to the video is a step (src/lib/history.ts); a Size drag is one, taken when it's let go.
  // The step is taken when the hold itself ends (`held`), not the bake's settle after it, so Undo works at once.
  const moment = useMemo<Moment | null>(
    () => (settings ? { settings, logo, logoName, logoFile } : null),
    [settings, logo, logoName, logoFile],
  )
  // Each logo file taken in, and each Undo or Redo of one: only the latest lands, whichever finishes first.
  const logoTurn = useRef(0)
  const history = useHistory({
    id,
    now: moment,
    hold: held,
    apply: useCallback(
      (m: Moment, from: Moment) => {
        setSettings(m.settings)
        if (m.logo === from.logo) return
        logoTurn.current++
        setLogo(m.logo)
        setLogoName(m.logoName)
        setLogoFile(m.logoFile)
        setLogoVersion((v) => v + 1)
        setLogoError(null)
        if (id && m.logoFile) putLogo(id, m.logoFile).catch(() => failLogo('save', m.logoName ?? ''))
      },
      [id, failLogo],
    ),
  })

  // A sample comes as its download (`from` a promise, `sampleName` its file's name), so a file dropped while it loads
  // still wins.
  const handleFile = useCallback(
    async (from: File | Promise<File>, sampleName = '') => {
      if (!id) return
      const turn = ++logoTurn.current
      let file: File
      try {
        file = await from
      } catch {
        if (turn === logoTurn.current) failLogo('download', sampleName)
        return
      }
      if (turn !== logoTurn.current) return
      // N8: a file that can't be the logo leaves the one already in, and the Logo group says why, naming the file.
      if (!isAcceptedFile(file)) return failLogo('type', file.name)
      let prepared: PreparedLogo
      try {
        prepared = await prepareLogo(file)
      } catch (e) {
        if (turn === logoTurn.current) failLogo(e instanceof LogoFileError ? e.problem : 'broken', file.name)
        return
      }
      // A later file (or an Undo) came in meanwhile: that one is the logo.
      if (turn !== logoTurn.current) return
      try {
        await putLogo(id, file)
      } catch {
        if (turn === logoTurn.current) failLogo('save', file.name)
        return
      }
      if (turn !== logoTurn.current) return
      setLogoError(null)
      setLogo(prepared)
      setLogoName(file.name)
      setLogoFile(file)
      setLogoVersion((v) => v + 1)
      setSettings((s) => (s ? withLogoColors(s, prepared) : s))
    },
    [id, failLogo],
  )

  // How far the largest export stretches a PNG logo (N8), for the Logo group's "may look blurry": Export makes the
  // video's sizes (N23), so those are the ones measured. Measured when the logo, the film or a Size changes; not
  // while Size is held (the last measure stands until it's let go).
  const stretchWas = useRef(0)
  const stretch = useMemo(() => {
    if (!settings || !logo || sizing) return stretchWas.current
    const scene: Scene = { settings, logo, name: customerOf(name, logoName) }
    return (stretchWas.current = logoStretch(scene, sizesOf(settings.sizes)))
    // Only what moves the logo: not every setting (a cursor's name doesn't).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logo, settings?.film, settings?.logoSizes, settings?.frameName, settings?.sizes, name, logoName, sizing])

  if (notFound) {
    return (
      <ToolScope>
        <div className="grid h-dvh place-items-center">
          <div className="flex flex-col items-center gap-3">
            <p>This video doesn’t exist.</p>
            <Button asChild>
              <Link to="/">Back to all videos</Link>
            </Button>
          </div>
        </div>
      </ToolScope>
    )
  }
  if (!project || !settings) return null

  const customer = customerOf(name, logoName)
  const scene: Scene = { settings, logo, name: customer, draft: sizing }
  // The people the film shows when nothing is typed or picked (N3, N4): their own names, seeded from the customer's,
  // and colours.
  const ownCrew = crew({ ...envFor(scene, filmOf(settings.film).variant), names: undefined, colours: undefined })
  // Size edits the ratio the stage shows (T7): switching the stage's size switches which one the slider moves.
  const ratio = previewRatio(settings.previewFormat, settings.sizes)
  // The Logo group's one amber note, the most telling first (N8): the box the films will draw, then blur, then T8's.
  const logoNote: LogoNote | null = !logo
    ? null
    : logo.onBox
      ? 'box'
      : stretch > STRETCH_BLURRY
        ? 'small'
        : logo.backgroundRemoved
          ? 'removed'
          : logo.liveText
            ? 'text'
            : null
  const setLogoSize = (v: number, ms: number) => {
    setGlideMs(reducedMotion() ? 0 : ms)
    update('logoSizes', withSize(settings.logoSizes, ratio, v))
  }

  return (
    <ToolScope>
      <div className="flex h-dvh flex-col">
        <header className="flex h-14 shrink-0 items-center bg-background pr-5 pl-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <Button variant="icon" asChild className="size-8 text-foreground">
              <Link to="/" aria-label="Back to all videos">
                <ChevronLeft />
              </Link>
            </Button>
            <h1 className="truncate text-title font-medium">{name.trim() || 'Untitled'}</h1>
          </div>
        </header>
        <div className="flex min-h-0 flex-1">
          <Preview
            scene={scene}
            previewFormat={settings.previewFormat}
            onPreviewFormat={(id) => update('previewFormat', id)}
            sizes={sizesOf(settings.sizes)}
            onAddSize={(size) => setSettings((s) => s && addSize(s, size))}
            onRemoveSize={(size) => setSettings((s) => s && removeSize(s, size))}
            onDropFile={handleFile}
            handle={preview}
            undoRedo={
              <UndoRedo
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                onUndo={history.undo}
                onRedo={history.redo}
              />
            }
            editing={editing}
            glideMs={glideMs}
            frozen={exportOpen}
            onPlay={() => {
              setEditing(null)
              if (held) holdSize(false)
              // Play shuts a shelf docked on the film, and its row with it (N9c).
              if (stickerDocked && openSticker) setStickerRow(null)
            }}
            openGroup={openGroup}
            openSticker={openSticker}
            stickerDocked={stickerDocked && openSticker !== null}
            onStickerOpen={(slot) => {
              // A sticker on the film (N9c): Stickers opens with its row, the film holds at the stickers' moment, and
              // its shelf docks. null: the docked shelf shuts (a click on the film, Esc, the same sticker again).
              if (!slot) return setStickerRow(null)
              setOpenGroup('stickers')
              openStickerRow(slot, true)
              edit('stickers')
            }}
            onStickerPick={(slot, item) => update('stickerPicks', { ...settings.stickerPicks, [slot]: item })}
            onMark={(group) => {
              // As the panel opens it: the group opens, the film jumps to its slot and pauses.
              setOpenGroup(group)
              edit(group)
            }}
          />
          {shadowTuner && (
            <ShadowTuner
              picks={settings.stickerPicks}
              onShow={() => jumpTo(filmId, 'stickers')}
              onClose={() => setShadowTuner(false)}
            />
          )}
          <Panel
            onFilm={(id) => update('film', id)}
            logo={logo}
            logoName={logoName}
            logoError={logoError?.text ?? null}
            logoErrorAt={logoError?.at ?? 0}
            logoNote={logoNote}
            onLogoFile={handleFile}
            sizeRatio={ratio}
            logoSize={sizeOf(settings.logoSizes, ratio)}
            onLogoSize={setLogoSize}
            onLogoSizeHeld={holdSize}
            logoSizeHeld={held}
            logoSizeGlide={glideMs}
            logoChanged={sizeChanged(settings.logoSizes, ratio)}
            onLogoReset={() => setLogoSize(LOGO_SIZE[ratio].start, GLIDE_MS)}
            frameName={settings.frameName}
            frameNameShown={tldrawUse(customer) || 'Frame'}
            onFrameName={(v) => update('frameName', v)}
            stickerStyle={settings.stickerStyle}
            onStickerStyle={(v) => update('stickerStyle', v)}
            stickerPicks={settings.stickerPicks}
            onStickerPicks={(v) => update('stickerPicks', v)}
            openSticker={openSticker}
            onOpenSticker={(slot) => openStickerRow(slot, false)}
            scene={scene}
            cursorNames={settings.cursorNames}
            cursorCrew={ownCrew}
            onCursorNames={(v) => update('cursorNames', v)}
            cursorColours={settings.cursorColours}
            onCursorColours={(v) => update('cursorColours', v)}
            onEdit={edit}
            openGroup={openGroup}
            openedAt={opened.at}
            onOpenGroup={setOpenGroup}
            onExport={() => setExportOpen(true)}
            exportBlocked={!canExportVideo() ? 'browser' : !logo ? 'logo' : null}
          />
        </div>
      </div>
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        projectName={name.trim() || customer}
        // Each ratio at its own Size (the films read it per frame); never the quick frames of a held slider.
        scene={{ ...scene, draft: false }}
        previewFormat={settings.previewFormat}
      />
      <SwitchBadge on="tool" />
    </ToolScope>
  )
}

/**
 * Background colours always come from the logo. Takes the first logo-derived palette
 * the logo stays clearly visible on (e.g. a white logo gets a dark background).
 */
function withLogoColors(settings: Settings, logo: PreparedLogo): Settings {
  const candidates = [...logoPalettes(logo), ...NEUTRAL_PALETTES]
  const readable = (p: Palette) =>
    Math.max(lowContrastShare(logo, hexToRgb(p.bgColor)), lowContrastShare(logo, hexToRgb(p.bgColor2))) < 0.2
  const palette = candidates.find(readable) ?? candidates[0]
  return { ...settings, bgColor: palette.bgColor, bgColor2: palette.bgColor2, accentColor: palette.accentColor }
}

/** The customer's name for the film: a sample's own name, else the video's name (usually the customer's). */
function customerOf(videoName: string, logoName: string | null): string {
  return sampleCustomer(logoName) ?? (videoName.trim() || 'Untitled')
}
