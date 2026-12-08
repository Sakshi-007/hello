import { useCallback, useEffect, useId, useMemo, useRef, useState, type FocusEvent, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { DropdownMenu } from 'radix-ui'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { deleteProject, getLogo, listProjects, updateProject } from '../lib/db'
import { FILMS } from '../lib/films'
import { loadFonts } from '../lib/fonts'
import { prepareLogo, shrinkLogo, type PreparedLogo } from '../lib/logo'
import type { Scene } from '../lib/render'
import { sampleCustomer } from '../lib/samples'
import { focusHeading } from '../lib/utils'
import type { ProjectRecord } from '../lib/types'
import { Tip } from '../tool/designme'
import { FilmLoop } from '../tool/FilmLoop'
import { More, Plus, PlusLarge, Search } from '../tool/icons'
import { ToolScope } from '../tool/ToolScope'
import { SwitchBadge } from '../videos/SwitchBadge'
import { FirstRun } from './FirstRun'
import { InkLogo, Sheet, SheetFooter, Spinner, TldrawMark, useReducedMotion, type InkFit } from './home-parts'
import { NAME_MAX, NewVideoDialog, warmSamples } from './NewVideoDialog'

/**
 * Home (N10; Figma 204:1164 to 204:1371): where marketing opens their old videos and starts a new one. A 56 top bar
 * with the tool's name in the middle, then "Your videos" and how many, a search field, and the cards, four across at
 * 1440: New video first, then each video, the last edited first. Each card is the customer's logo in black on the grey,
 * its name and when it was last edited, and a ⋯ menu (Rename, Delete). The pointer on a card (or the keyboard's focus)
 * plays its video in the thumbnail. The first run, with no videos yet, is the film page instead (FirstRun.tsx, her
 * pick of 410:1164, every situation in 415:1164).
 *
 * Her notes (Notion, "Views in the tool"): style and ratio don't matter on a card; no download, no copy link, no
 * Duplicate (every ratio lives in one video). The calls in the Figma's notes (208:1343) are built as drawn.
 *
 * N26 (her ask, 8 Dec, seeing 150 videos; her pick B of the mock-ups): a switch right of the search shows the videos
 * as the grid of cards or as a list, by date (VideoList, below). The pick is kept for next time.
 */
export function Dashboard() {
  const [projects, setProjects] = useState<ProjectRecord[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<ProjectRecord | null>(null)
  const [query, setQuery] = useState('')
  const [fontsReady, setFontsReady] = useState(false)
  const [view, setView] = useState<View>(storedView)
  const pickView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // Not kept, then; it still switches.
    }
  }

  const refresh = useCallback(() => {
    listProjects().then(setProjects)
  }, [])
  useEffect(refresh, [refresh])
  // Back from the editor (its Back link has gone), the focus starts on the page's heading, as the editor's does (C4).
  const listed = projects !== null
  useEffect(() => {
    if (listed && (!document.activeElement || document.activeElement === document.body)) focusHeading()
  }, [listed])
  // The films' fonts before any card plays: a canvas doesn't wait for a font, and a sticker baked without its font
  // stays wrong. And New video's sample logos, drawn while the page is idle, so they're there when it opens.
  useEffect(() => {
    let alive = true
    loadFonts().then(() => alive && setFontsReady(true))
    const stop = warmSamples()
    return () => {
      alive = false
      stop()
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!projects || !q) return projects
    return projects.filter((p) => p.name.toLowerCase().includes(q))
  }, [projects, query])

  const any = projects !== null && projects.length > 0
  const noMatch = !!query.trim() && filtered?.length === 0

  return (
    <ToolScope>
      <div className="flex min-h-dvh flex-col bg-background">
        {/* Her top bar (her pick C of 422:1164, 8 Dec): tldraw's mark and the tool's name, "project hello", on the
            left, 24 in, as the editor's top bar has its back arrow and the video's name; on the grid it lines up
            with "Your videos". */}
        <header className="flex h-14 items-center gap-2 px-6">
          <TldrawMark />
          <span className="text-title font-medium">project hello</span>
        </header>

        {projects !== null && !any && (
          // The film page sits in the middle of the screen, whatever its size (her note, 8 Dec): centred in the room
          // under the top bar, with as much again kept free at the foot, so it's centred on the whole screen.
          <main className="flex flex-1 flex-col justify-center pb-14">
            <FirstRun paused={creating} fontsReady={fontsReady} onNew={() => setCreating(true)} />
          </main>
        )}
        {any && (
          <main className="flex flex-col gap-6 p-6">
            <div className="flex h-9 items-center justify-between gap-4">
              <h1 className="flex items-center gap-2 text-sm font-semibold">
                Your videos
                <span className="font-normal text-muted-foreground">{projects.length}</span>
              </h1>
              <div className="flex items-center gap-2">
                <div className="relative w-60">
                  <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    aria-label="Search videos"
                    aria-describedby={noMatch ? 'no-match' : undefined}
                    placeholder="Search"
                    className="pl-9"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {/* Her comment on 415:1574: a search with no match says so by the search box, under it, so the
                      videos don't move. The status line is always there, empty until nothing matches: a live region
                      that arrives with its words is often not read out (C2 finding 8). */}
                  <p
                    id="no-match"
                    role="status"
                    // A query with no space or hyphen breaks anywhere, rather than running off the window (C2 break-ui, finding 9).
                    className="absolute top-full right-0 mt-2 text-xs [overflow-wrap:anywhere] text-muted-foreground"
                  >
                    {noMatch && `No videos match “${query.trim()}”.`}
                  </p>
                </div>
                <ViewSwitch view={view} onChange={pickView} />
              </div>
            </div>

            {view === 'grid' ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-4 gap-y-6">
                <NewCard onClick={() => setCreating(true)} />
                {filtered!.map((p) => (
                  <VideoCard key={p.id} project={p} fontsReady={fontsReady} onChange={refresh} onDelete={() => setDeleting(p)} />
                ))}
              </div>
            ) : (
              <VideoList videos={filtered!} onNew={() => setCreating(true)} onChange={refresh} onDelete={setDeleting} />
            )}
          </main>
        )}
      </div>

      <NewVideoDialog open={creating} onClose={() => setCreating(false)} />
      <DeleteSheet
        project={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleting(null)
          refresh()
        }}
      />
      <SwitchBadge on="tool" />
    </ToolScope>
  )
}

/* ---------------------------------------------------------------- grid or list (N26) */

type View = 'grid' | 'list'

/** The screen's, not a video's: kept for next time, as the stage's zoom is (Preview.tsx, ZOOM_KEY). Grid at first. */
const VIEW_KEY = 'hello.home.view'

function storedView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

/** Lucide's layout-grid (ISC licence, lucide.dev), 16, its line 1.75 on Lucide's 24 (N26's B). */
function GridIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  )
}

/** Lucide's list (ISC licence, lucide.dev), as GridIcon. */
function ListIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13" />
    </svg>
  )
}

const VIEWS: { id: View; label: string; Icon: typeof GridIcon }[] = [
  { id: 'grid', label: 'Grid', Icon: GridIcon },
  { id: 'list', label: 'List', Icon: ListIcon },
]

/**
 * Grid or list (N26, her pick B), right of the search: the size switch's track (grey, 2 in, corners 4) holding two 32
 * squares, Grid then List. The one that's on is the size switch's knob, white with its 1 px soft shadow, its icon in
 * ink; the other is see-through, its icon #737373, and under the pointer it takes the size switch's hover: the darker
 * grey and ink. Each says its name in the tool's tooltip; a screen reader hears a group, "View", of two buttons, one
 * pressed. The pick shows at once: nothing slides.
 */
function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div role="group" aria-label="View" className="flex gap-0.5 rounded bg-field p-0.5">
      {VIEWS.map(({ id, label, Icon }) => {
        const on = view === id
        return (
          <Tip key={id} label={label} side="bottom">
            <button
              type="button"
              aria-label={label}
              aria-pressed={on}
              onClick={() => onChange(id)}
              className={cn(
                'grid size-8 place-items-center rounded-[3px] transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                on
                  ? 'bg-background text-foreground shadow-[0_1px_1.5px_rgb(0_0_0/0.1)]'
                  : 'text-muted-foreground hover:bg-field-focus hover:text-foreground',
              )}
            >
              <Icon />
            </button>
          </Tip>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- the list (N26) */

/**
 * The list (N26, her pick B: by date, with bigger rows): a row for each video, the last edited first as on the grid,
 * under a heading for when: Today, Yesterday, Previous 7 days, then each month with its year. Each heading says how
 * many are under it, and stays at the top of the window while its rows go by under it. New video is the first row.
 * A search leaves only the rows that match; a heading left with none goes.
 */
function VideoList({
  videos,
  onNew,
  onChange,
  onDelete,
}: {
  videos: ProjectRecord[]
  onNew: () => void
  onChange: () => void
  onDelete: (project: ProjectRecord) => void
}) {
  const groups = useMemo(() => byDate(videos), [videos])
  // A row renamed from the keyboard, until the list is drawn again (VideoRow). Its rows' effects run before this one,
  // so a row that came back in another group has taken it by then; if none did, it's let go here.
  const refocus = useRef<string | null>(null)
  useEffect(() => {
    refocus.current = null
  }, [videos])
  return (
    <div className="flex flex-col">
      <NewRow onClick={onNew} />
      {groups.map((g) => (
        <DateGroup key={g.label} label={g.label} count={g.videos.length}>
          {g.videos.map((p) => (
            <VideoRow key={p.id} project={p} refocus={refocus} onChange={onChange} onDelete={() => onDelete(p)} />
          ))}
        </DateGroup>
      ))}
    </div>
  )
}

/**
 * A group and its heading: 12/16 semibold ink, the count after it in grey, 20 above and 8 below, 8 in as the rows'
 * insides are. The heading sticks to the top of the window, white behind it, until its group has gone by.
 */
function DateGroup({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col">
      <h2 id={id} className="sticky top-0 z-10 flex gap-2 bg-background px-2 pt-5 pb-2 text-xs font-semibold">
        {label}
        <span className="font-normal text-muted-foreground">{count}</span>
      </h2>
      {children}
    </section>
  )
}

/**
 * A row: 70 tall, 8 in at each side, corners 4; the thumbnail (96), the name, when it was edited, and the ⋯'s 28, 16
 * apart. Under the pointer it turns grey. A focused row goes no higher than under its group's heading (44).
 */
const ROW = 'grid h-[70px] scroll-mt-11 grid-cols-[96px_minmax(0,1fr)_auto_28px] items-center gap-x-4 rounded px-2'
const ROW_FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring'

/**
 * New video, the list's first row: its thumbnail the New video card's dashed box (1 px #c4c4c4) with a 16 +, then
 * "New video"; under the pointer the row turns grey as the others do.
 */
function NewRow({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn(ROW, ROW_FOCUS, 'text-left transition-colors duration-150 hover:bg-muted')}>
      <span className="grid h-[54px] place-items-center rounded border border-dashed border-size-stop">
        <Plus />
      </span>
      <span className="text-sm font-semibold">New video</span>
    </button>
  )
}

/** A row's thumbnail: 96 × 54, corners 4, the cards' grey. */
const ROW_THUMB = { w: 96, h: 54 }

/** Its logo, in black: as big as it goes inside 62% × 46% of the thumbnail (N26's B). */
const ROW_FIT: InkFit = { scale: 10, maxW: 0.62, maxH: 0.46 }

/**
 * A video's row: its thumbnail (the logo, as the cards show it before they play), its name (cut at the end, whole in
 * a tooltip) and when it was last edited, as the cards say it. Its ⋯ is the cards' menu, 8 from the right, showing
 * under the pointer, on the keyboard's focus and while its menu is open (always, on a screen with no pointer). Rename
 * turns the name into the field, its counter where the date was.
 *
 * Rename done from the keyboard hands the focus back to the row's ⋯, as a card's does (C4; `data-card` is what the
 * field looks for). A new name moves the video to the top of Today, and a row that changes group is a new row there:
 * it takes the focus back as it comes (`refocus`).
 */
function VideoRow({
  project,
  refocus,
  onChange,
  onDelete,
}: {
  project: ProjectRecord
  refocus: { current: string | null }
  onChange: () => void
  onDelete: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  const read = useLogo(project.id, useSeen(thumb))
  const [renaming, setRenaming] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    if (refocus.current !== project.id) return
    refocus.current = null
    box.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus({ preventScroll: true })
  }, [refocus, project.id])

  const picture = (
    <div ref={thumb} className="relative h-[54px] overflow-hidden rounded bg-field">
      {read && read !== 'broken' && <InkLogo logo={read} width={ROW_THUMB.w} height={ROW_THUMB.h} fit={ROW_FIT} />}
      {(read === null || read === 'broken') && (
        <span className="absolute inset-0 grid place-items-center px-2 text-center text-xs text-muted-foreground">
          {read === 'broken' ? 'Logo couldn’t be opened' : 'No logo yet'}
        </span>
      )}
    </div>
  )

  return (
    <div ref={box} data-card className="group/row relative" data-open={menuOpen || undefined}>
      {renaming ? (
        <div className={cn(ROW, 'grid-cols-[96px_minmax(0,1fr)_28px]')}>
          {picture}
          <RenameField
            beside
            name={project.name}
            onDone={async (name, byKeyboard) => {
              setRenaming(false)
              if (name && name !== project.name) {
                if (byKeyboard) refocus.current = project.id
                await updateProject(project.id, { name })
                onChange()
              }
            }}
          />
        </div>
      ) : (
        <Link
          to={`/p/${project.id}`}
          className={cn(ROW, ROW_FOCUS, 'transition-colors duration-150 group-hover/row:bg-muted group-data-[open]/row:bg-muted')}
        >
          {picture}
          <CardName name={project.name} />
          <span className="text-xs whitespace-nowrap text-muted-foreground">{edited(project.updatedAt)}</span>
        </Link>
      )}
      <CardMenu
        name={project.name}
        onRename={() => setRenaming(true)}
        onDelete={onDelete}
        onOpenChange={setMenuOpen}
        className="top-1/2 right-2 bottom-auto -translate-y-1/2 scroll-mt-11 opacity-0 group-hover/row:opacity-100 hover:bg-field-hover hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
      />
    </div>
  )
}

/**
 * The list's groups: the videos (the last edited first) under Today, Yesterday, Previous 7 days (the five days before
 * those), then each month with its year, in the browser's words for it ("November 2026"), as the cards' dates are.
 */
function byDate(videos: ProjectRecord[], now = new Date()): { label: string; videos: ProjectRecord[] }[] {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()]
  // Midnights, from the calendar, so a day is a day across a clock change.
  const today = new Date(y, m, d).getTime()
  const yesterday = new Date(y, m, d - 1).getTime()
  const week = new Date(y, m, d - 6).getTime()
  const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
  const groups: { label: string; videos: ProjectRecord[] }[] = []
  for (const v of videos) {
    const t = v.updatedAt
    const label = t >= today ? 'Today' : t >= yesterday ? 'Yesterday' : t >= week ? 'Previous 7 days' : month.format(t)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.videos.push(v)
    else groups.push({ label, videos: [v] })
  }
  return groups
}

/* ---------------------------------------------------------------- the cards */

/** A card's picture: the grey, corners 4, 16:9 (336 × 189 at 1440); a focused card has the tool's ring, 2 px
 * #a3a3a3, 2 out. */
const SHAPE = 'relative aspect-video overflow-hidden rounded transition-colors duration-150'
const THUMB = cn(SHAPE, 'bg-field')
const RING = 'group-focus-visible/card:ring-2 group-focus-visible/card:ring-ring group-focus-visible/card:ring-offset-2'

/**
 * The first card: a + and "New video" under it (204:1178). Unlike the videos it's not grey but the page's white,
 * edged with a 1 px dashed line (her note on 418:1200), #c4c4c4, the lightest grey a dash still reads in; under the
 * pointer it takes the cards' grey.
 */
function NewCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group/card flex flex-col gap-3 text-left focus-visible:outline-hidden">
      <div
        className={cn(
          SHAPE,
          RING,
          'grid place-items-center border border-dashed border-size-stop bg-background group-hover/card:bg-field',
        )}
      >
        <PlusLarge />
      </div>
      <span className="text-sm font-semibold">New video</span>
    </button>
  )
}

/**
 * The customer's logo on a card, in black, sized by area with the films' own rule, as the editor's Logo tile: set so
 * Google is the Figma's (204:1199: fitted in 144 × 40 on the 336 × 189 picture, so 118 × 40); a square mark stops at
 * 30% of the height, a very wide one at 60% of the width.
 */
const CARD_FIT: InkFit = { scale: Math.sqrt((118 * 40) / 0.9) / 189, maxW: 0.6, maxH: 0.3 }

/**
 * Where each film plays from on a card: the moment the editor's Style card rests on (Panel.tsx, STYLES), so the
 * customer's logo is there at once.
 */
const PLAYS_FROM: Record<string, number> = { [FILMS[0].id]: 0.42, [FILMS[1].id]: 0.73 }

function VideoCard({
  project,
  fontsReady,
  onChange,
  onDelete,
}: {
  project: ProjectRecord
  fontsReady: boolean
  onChange: () => void
  onDelete: () => void
}) {
  const thumb = useRef<HTMLDivElement>(null)
  const seen = useSeen(thumb)
  const read = useLogo(project.id, seen)
  // A stored logo that can't be opened isn't "No logo yet" (C2 break-ui, finding 3). New video can't make one; only
  // storage going wrong could.
  const broken = read === 'broken'
  const logo = broken ? null : read
  const measured = useSize(thumb)
  const size = measured && measured.w > 0 && measured.h > 0 ? measured : null
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const reduced = useReducedMotion()

  // The video plays while the pointer is on the card, or the keyboard's focus (her note). Once it has played, its
  // film stays mounted, so it fades back out over the logo (200 ms) rather than cutting.
  const canPlay = !!logo && fontsReady && !reduced && !!size
  const playing = canPlay && (hovered || focused)
  const [played, setPlayed] = useState(false)
  useEffect(() => {
    if (playing) setPlayed(true)
  }, [playing])

  const scene = useMemo<Scene | null>(
    () =>
      logo ? { settings: project.settings, logo, name: sampleCustomer(project.logoName) ?? (project.name.trim() || 'Untitled') } : null,
    [logo, project.settings, project.logoName, project.name],
  )

  return (
    <div data-card className="relative flex min-w-0 flex-col gap-3">
      <Link
        to={`/p/${project.id}`}
        className="group/card flex flex-col gap-3 focus-visible:outline-hidden"
        onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={(e: FocusEvent<HTMLAnchorElement>) => setFocused(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
      >
        <div ref={thumb} className={cn(THUMB, RING)}>
          {logo && size && <InkLogo logo={logo} width={size.w} height={size.h} fit={CARD_FIT} />}
          {logo === null && (
            <span className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
              {broken ? 'Logo couldn’t be opened' : 'No logo yet'}
            </span>
          )}
          {scene && size && played && (
            <div className={cn('absolute inset-0 transition-opacity duration-200', playing ? 'opacity-100' : 'opacity-0')}>
              <FilmLoop
                scene={scene}
                from={PLAYS_FROM[project.settings.film] ?? 0}
                playing={playing}
                width={size.w}
                height={size.h}
                crop={1}
              />
            </div>
          )}
        </div>
        {!renaming && (
          <div className="flex min-w-0 flex-col gap-1 pr-9">
            <CardName name={project.name} />
            <span className="text-xs text-muted-foreground">Edited {edited(project.updatedAt)}</span>
          </div>
        )}
      </Link>
      {renaming && (
        <RenameField
          name={project.name}
          onDone={async (name) => {
            setRenaming(false)
            if (name && name !== project.name) {
              await updateProject(project.id, { name })
              onChange()
            }
          }}
        />
      )}
      <CardMenu name={project.name} onRename={() => setRenaming(true)} onDelete={onDelete} />
    </div>
  )
}

/**
 * The card's ⋯ (204:1192): always there, in quiet grey, 28 square at the end of the name's row; pressed (its menu
 * open), #e6e6e6. Its menu (204:1440): 160 wide, white, under the ⋯ and flush with its right edge, Rename and Delete,
 * both in ink (the editor has no red); the one under the pointer or the arrows #f2f2f2. A list's row places its ⋯
 * and shows it in its own way (`className`).
 */
function CardMenu({
  name,
  onRename,
  onDelete,
  onOpenChange,
  className,
}: {
  name: string
  onRename: () => void
  onDelete: () => void
  onOpenChange?: (open: boolean) => void
  className?: string
}) {
  // Rename moves the focus into the name's field: the menu mustn't take it back to the ⋯ as it shuts.
  const keepFocus = useRef(false)
  const item = 'flex h-9 cursor-default items-center rounded-[3px] px-3 text-sm focus-visible:outline-hidden select-none data-highlighted:bg-muted'
  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger
        aria-label={`More for ${name}`}
        className={cn(
          'absolute right-0 bottom-[5px] grid size-7 place-items-center rounded text-muted-foreground focus-visible:outline-hidden hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-field-focus',
          className,
        )}
      >
        <More />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          onCloseAutoFocus={(e) => {
            if (keepFocus.current) e.preventDefault()
            keepFocus.current = false
          }}
          className="z-50 flex w-40 flex-col rounded bg-popover p-1 text-popover-foreground shadow-popover focus-visible:outline-hidden"
        >
          <DropdownMenu.Item
            className={item}
            onSelect={() => {
              keepFocus.current = true
              onRename()
            }}
          >
            Rename
          </DropdownMenu.Item>
          <DropdownMenu.Item className={item} onSelect={onDelete}>
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * Rename (not drawn: a first take, to show her): the card's name becomes the tool's field, its words selected. Return
 * or a click away keeps the new name, Esc keeps the old one; an empty name keeps the old one too. In a list's row
 * (`beside`), its counter stands beside it, where the date was.
 */
function RenameField({
  name,
  onDone,
  beside = false,
}: {
  name: string
  /** The new name (null: keep the old one), and whether Return or Esc ended it. */
  onDone: (name: string | null, byKeyboard: boolean) => void
  beside?: boolean
}) {
  const done = useRef(false)
  const [length, setLength] = useState(name.length)
  const finish = (value: string | null, byKeyboard = false) => {
    if (done.current) return
    done.current = true
    onDone(value?.trim() || null, byKeyboard)
  }
  return (
    <div className={beside ? 'flex min-w-0 items-center gap-4' : 'relative pr-9'}>
      <Input
        aria-label="Video name"
        aria-description={`${length} of ${NAME_MAX} characters`}
        defaultValue={name}
        maxLength={NAME_MAX}
        onChange={(e) => setLength(e.currentTarget.value.length)}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== 'Escape') return
          // Done from the keyboard: the focus goes back to the card's ⋯ (or the list row's), where Rename came from,
          // rather than to the page as the field goes (C4). A click away keeps it where the click put it.
          const more = e.currentTarget.closest('[data-card]')?.querySelector<HTMLElement>('[aria-haspopup="menu"]')
          finish(e.key === 'Enter' ? e.currentTarget.value : null, true)
          more?.focus({ preventScroll: true })
        }}
        onBlur={(e) => finish(e.currentTarget.value)}
        className="font-semibold"
      />
      {/* Its counter, under it at its right end (C2 break-ui, finding 10; her pick C): there's no label line to put it
          on, as New video has. It sits in the gap under the card, so nothing moves while it's there. A row has no
          gap under it: there it takes the date's place, in the date's grey. */}
      <span
        aria-hidden="true"
        className={cn(
          'text-xs whitespace-nowrap text-muted-foreground tabular-nums',
          beside ? 'shrink-0' : 'absolute top-full right-9 mt-1',
        )}
      >
        {length} / {NAME_MAX}
      </span>
    </div>
  )
}

/**
 * Delete's question (D1 of 397:1164, her pick): the New video sheet's shell, 400 wide. The title asks, with the video's
 * name; one line (13, grey) says what it means; the foot holds Cancel (grey) and Delete video (red), on the right.
 * While it goes: a spinner and "Deleting…". If it can't: the panel's red line says so and the button says Try again.
 * The focus starts on the sheet itself, so nothing is ringed until Tab, and Return doesn't delete by accident.
 */
function DeleteSheet({
  project,
  onClose,
  onDeleted,
}: {
  project: ProjectRecord | null
  onClose: () => void
  onDeleted: () => void
}) {
  // Kept while the sheet goes, so its title doesn't empty as it fades.
  const shown = useRef(project)
  if (project) shown.current = project
  const p = shown.current
  return (
    <Sheet
      open={project !== null}
      onClose={onClose}
      title={`Delete “${p?.name ?? ''}”?`}
      width={400}
      // A question before something that can't be undone: an alert dialog, which says its line as it opens (C4).
      contentProps={{ role: 'alertdialog', 'aria-describedby': 'delete-what' }}
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        ;(e.currentTarget as HTMLElement | null)?.focus()
      }}
    >
      {/* The sheet's inside mounts with each opening (Radix), so each starts afresh; it stays while the sheet fades. */}
      {p && <DeleteBody project={p} onClose={onClose} onDeleted={onDeleted} />}
    </Sheet>
  )
}

function DeleteBody({
  project,
  onClose,
  onDeleted,
}: {
  project: ProjectRecord
  onClose: () => void
  onDeleted: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const remove = async () => {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await deleteProject(project.id)
      onDeleted()
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }
  return (
    <>
      <div className="flex flex-col gap-2 px-4 pb-6">
        <p id="delete-what" className="text-sm text-muted-foreground">
          The video and its logo go for good. This can’t be undone.
        </p>
        {failed && (
          <p role="alert" className="text-xs text-destructive">
            It couldn’t be deleted. Try again.
          </p>
        )}
      </div>
      <SheetFooter>
        <Button onClick={onClose} className="bg-secondary px-3.5 text-secondary-foreground hover:bg-field-hover">
          Cancel
        </Button>
        <Button
          onClick={remove}
          aria-busy={busy || undefined}
          className="bg-destructive px-3.5 text-white hover:bg-destructive/85"
        >
          {busy ? (
            <>
              <Spinner />
              Deleting…
            </>
          ) : failed ? (
            'Try again'
          ) : (
            'Delete video'
          )}
        </Button>
      </SheetFooter>
    </>
  )
}

/* ---------------------------------------------------------------- helpers */

/**
 * The long side a card keeps of its logo: its film at the widest card (about 370 across, at 2x) and Lite's closer
 * crop (1.6x) never asks for more of a 12 to 1 wordmark.
 */
const CARD_LOGO = 1024

/**
 * A video's logo, prepared once for its card when the card first comes near the screen (`go`): undefined until then
 * and while it's read; null if it has none; "broken" if its stored file can't be opened. It's read at full size, so
 * its measures are the editor's, then only a card-size copy is kept (shrinkLogo; C2 break-ui, finding 8).
 */
function useLogo(id: string, go: boolean): PreparedLogo | null | 'broken' | undefined {
  const [logo, setLogo] = useState<PreparedLogo | null | 'broken' | undefined>(undefined)
  useEffect(() => {
    if (!go) return
    let alive = true
    getLogo(id)
      .then((blob) => (blob ? prepareLogo(blob).then((l) => shrinkLogo(l, CARD_LOGO)) : null))
      .then(
        (l) => alive && setLogo(l),
        () => alive && setLogo('broken'),
      )
    return () => {
      alive = false
    }
  }, [id, go])
  return logo
}

/**
 * Whether an element has come within a screen of the window (and stays true): with 150 videos only the cards near the
 * screen read their logos (C2 break-ui, finding 8).
 */
function useSeen(ref: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: '100% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, seen])
  return seen
}

/**
 * A card's name, on one line. Cut with "…", it shows whole in the tool's tooltip under the pointer (C2 break-ui,
 * finding 7: an 80-character name was cut at about 40 with nothing to show the rest). A screen reader has it whole
 * already: the card's link reads all of it.
 */
function CardName({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setCut(el.scrollWidth > el.clientWidth + 0.5)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [name])
  // dir="auto" (N26): a name in Arabic reads right to left and is cut at its own end; it still starts at the left,
  // where every other name does.
  return (
    <Tip label={name} off={!cut} side="bottom">
      <span ref={ref} dir="auto" className="truncate text-left text-sm font-semibold">
        {name}
      </span>
    </Tip>
  )
}

/** An element's size in CSS pixels, kept up to date (the cards grow and shrink with the window). */
function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } | null {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth
      const h = el.clientHeight
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/** "just now", "5m ago", "3h ago", then the date: "Dec 5, 2026" (204:1191…). */
function edited(ts: number): string {
  const diff = Date.now() - ts
  const minute = 60_000
  if (diff < minute) return 'just now'
  if (diff < 60 * minute) return `${Math.floor(diff / minute)}m ago`
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))}h ago`
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
