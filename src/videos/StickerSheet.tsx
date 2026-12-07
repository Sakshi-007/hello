import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TAU } from '../lab/kit'
import { sheetLight, W } from '../stickers/scene'
import { SegmentedControl } from '../tool/designme'
import { reducedMotion } from '../tool/glide'
import { sheetFor, sheetNow, unhurried, type SheetGroup, type SheetMaterial, type SheetSticker, type SheetView } from './sheets'
import { SHEET_WORDS, STICKER_WORDS } from './words'

/**
 * The sticker sheet on the Videos page (V4; 216:1268, with her switch on top): the stage becomes a page that scrolls,
 * holding the material switch and, under it, the sheet: the stickers drawn live by the sticker code (src/stickers/,
 * baked and lit as /stickers does them, never a copy) with the light sweeping across, so the metal ones catch it. With
 * reduced motion the light stays at the top left, where the stickers were made.
 *
 * Her calls (7 Dec): one phrase ("Build on top"), every sticker for it then the extras, in Shantell Sans, and a switch
 * at the top for the materials rather than all four one after another ("a long list would be a bad idea but also
 * don't want to hide"). A material not seen yet is baked a little in each frame (sheets.ts): the switch moves at once,
 * the last sheet sweeps on, and the new one takes its place when it's ready, about half a second later.
 *
 * Her next note (7 Dec): the groups are named "Text stickers" and "Image stickers", not by the phrase, and the stickers
 * sit in a hairline grid, each in the middle of its cell, as loose they read as a jumble. So the page
 * lays them out itself (the sticker lab's own sheet, scene.ts layoutSheet, packs them in rows): four to a row, each
 * group under a name row like the rail's group headers (48, Semibold 13, 16 in), hairlines in the page's one line
 * colour (--border) between the cells and the groups, none round the outside (the sheet's edge is the frame).
 *
 * Where things go, at 1440 × 900 (a 1120 × 900 stage): the switch 40 from the top at the sheet's left edge, the sheet
 * 24 under it, 880 wide (120 in at each side, as the film), 40 past its end; corners 4 and the paper shadow (y 1 blur 2
 * at 6%, y 4 blur 12 at 4%). Cells 220 × 156. On a smaller stage, the same share.
 *
 * Her ask after that (7 Dec): a fifth choice, Others, with her line on the right, "Other materials that I experimented
 * with but did not choose.", and under it the nine materials she dropped, each a name row like "Text stickers" over
 * one row of four stickers picked at random (sheets.ts), on the same grid. Then (same night) held still: no sweep there.
 *
 * Her ask after that (7 Dec): every sticker can be dragged about, "but not outside the grids", each in its own cell
 * (her words after: "not allowed to go outside of their own grids"). Picked up as in the sticker lab's first canvas
 * (79d8cf7): it lifts (its shadow grows) and grows 3.5%, comes to the front, and settles flat where it's let go. It
 * stays whole inside its own cell, held or not, so it never crosses a hairline. Where it was put is kept while the
 * page is open, across the four materials (the same stickers in another material); Others keeps its own.
 */

const VIEWS: { value: SheetView; label: string }[] = [
  ...(Object.keys(STICKER_WORDS.materials) as SheetMaterial[]).map((value) => ({
    value,
    label: STICKER_WORDS.materials[value],
  })),
  { value: 'others', label: STICKER_WORDS.others.tab },
]

/** One sweep there and back, as on /stickers (StickersPage.tsx): slow, like turning a sticker in your hand. */
const SWEEP_MS = 10000
const TOP = 40
const GAP = 24

/** Four stickers to a row. */
const COLS = 4
/** A group's name row, as the rail's group headers (Rail.tsx: h-12). */
const HEAD_H = 48
/** A cell's height for its width: 480 × 340 in the sheet's own pixels (1920 wide), so 220 × 156 at 880. */
const CELL_RATIO = 340 / 480
/** The least room round a sticker in its cell, in the sheet's own pixels (20 at 880). */
const ROOM = 44
/** Picking a sticker up, as the sticker lab's first canvas did (79d8cf7): it eases up and down in about 70 ms, and
 * grows 3.5% while it's held. */
const LIFT_S = 0.07
const LIFT_GROW = 0.035

interface Cell {
  s: SheetSticker
  /** Its group and place in it, so where it was moved to is kept across the four materials. */
  key: string
  /** The middle of its cell, in CSS pixels. */
  x: number
  y: number
}

interface Grid {
  /** Each group's top, in CSS pixels from the sheet's top, and its rows. */
  groups: { id: string; name: string; y: number; rows: number }[]
  /** Each sticker and its cell. */
  cells: Cell[]
  cellW: number
  cellH: number
  height: number
  /**
   * One scale for every sticker, so they keep their sizes to each other: the largest that leaves every sticker its
   * room in a cell (0.79: the widest is the curved arrow with the words, 494 across, as /stickers makes it).
   */
  scale: number
}

function gridOf(sheet: SheetGroup[], sheetW: number): Grid {
  const cellW = sheetW / COLS
  const cellH = cellW * CELL_RATIO
  const ownW = W / COLS
  const ownH = ownW * CELL_RATIO
  const scale = Math.min(
    1,
    ...sheet.flatMap((g) => g.stickers).map((s) => Math.min((ownW - ROOM * 2) / s.w, (ownH - ROOM * 2) / s.h)),
  )
  const groups: Grid['groups'] = []
  const cells: Grid['cells'] = []
  let y = 0
  for (const { id, name, stickers } of sheet) {
    const rows = Math.ceil(stickers.length / COLS)
    groups.push({ id, name, y, rows })
    const top = y + HEAD_H
    stickers.forEach((s, i) => cells.push({ s, key: `${id}:${i}`, x: ((i % COLS) + 0.5) * cellW, y: top + (Math.floor(i / COLS) + 0.5) * cellH }))
    y = top + rows * cellH
  }
  return { groups, cells, cellW, cellH, height: Math.round(y), scale }
}

/** Where each sticker has been dragged to: how far from the middle of its cell, as a share of the sheet's width, so
 * it keeps its place when the stage is resized. */
type Moves = Map<string, [number, number]>

/**
 * Where a sticker sits, in CSS pixels: its cell's middle, moved as it was dragged, and kept whole inside its own cell,
 * at its held size too (3.5% bigger), so it never crosses the hairlines.
 */
function placeOf(grid: Grid, sheetW: number, c: Cell, moves: Moves, to?: [number, number]): [number, number] {
  const m = moves.get(c.key)
  const [x, y] = to ?? (m ? [c.x + m[0] * sheetW, c.y + m[1] * sheetW] : [c.x, c.y])
  const k = ((grid.scale * sheetW) / W) * (1 + LIFT_GROW)
  const roomX = Math.max(0, grid.cellW / 2 - (c.s.w * k) / 2)
  const roomY = Math.max(0, grid.cellH / 2 - (c.s.h * k) / 2)
  return [Math.min(c.x + roomX, Math.max(c.x - roomX, x)), Math.min(c.y + roomY, Math.max(c.y - roomY, y))]
}

/**
 * The stickers back to front: the ones picked up last on top. Asked for on every frame of the sweep and every pointer
 * move, so kept until the cells or the order change (a pick-up makes a new `front`).
 */
let ordered: { cells: Cell[]; front: string[]; out: Cell[] } | null = null
const inOrder = (cells: Cell[], front: string[]) => {
  if (ordered?.cells === cells && ordered.front === front) return ordered.out
  const at = (c: Cell) => front.indexOf(c.key)
  const out = [...cells].sort((a, b) => at(a) - at(b))
  ordered = { cells, front, out }
  return out
}

/** The sticker under a point, the top one first, by its die-cut's box. */
function stickerAt(grid: Grid, sheetW: number, moves: Moves, front: string[], x: number, y: number): Cell | null {
  const k = (grid.scale * sheetW) / W
  const cells = inOrder(grid.cells, front)
  for (let i = cells.length - 1; i >= 0; i--) {
    const c = cells[i]
    const [cx, cy] = placeOf(grid, sheetW, c, moves)
    if (Math.abs(x - cx) <= (c.s.w * k) / 2 && Math.abs(y - cy) <= (c.s.h * k) / 2) return c
  }
  return null
}

/**
 * Where the stickers were put, and which were picked up last: kept here, not in the sheet, so they're where they were
 * left after a visit to a film (the sheet unmounts then), for as long as the page is open.
 */
const placed: { moves: Moves; front: string[] } = { moves: new Map(), front: [] }

export function StickerSheet({ material, onMaterial }: { material: SheetView; onMaterial: (m: SheetView) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [stageW, setStageW] = useState(0)
  // The stickers on screen, with their material: the last ones stay until the picked ones are baked.
  const [shown, setShown] = useState(() => {
    const sheet = sheetNow(material)
    return sheet && { sheet, material }
  })
  // Where the sweep is, kept across a change of material, so the light carries on from where it was.
  const phase = useRef(0)
  // Dragging (where each sticker was put, and which were picked up last, are `placed`, above): the one held and where
  // on it the pointer took it, how far up each is lifted, and a nudge for the drawing when the sheet is held still.
  const held = useRef<{ key: string; dx: number; dy: number } | null>(null)
  const lifts = useRef(new Map<string, number>())
  const kick = useRef(() => {})

  useEffect(() => {
    let live = true
    sheetFor(material, true)
      .then((sheet) => live && setShown({ sheet, material }))
      // The last stickers stay; picking the material again bakes it again (sheets.ts keeps no failure).
      .catch(() => {})
    return () => {
      live = false
      unhurried(material)
    }
  }, [material])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    // Measured now, before the first paint, as the stage is (Stage.tsx): waiting for the observer's first call drew
    // one frame of bare stage, the switch and the sheet popping in after it.
    setStageW(el.clientWidth)
    const ro = new ResizeObserver(([entry]) => setStageW(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's column: 120 in at each side at 1120 wide, the same share of a smaller stage (Stage.tsx).
  const insetX = Math.min(120, Math.round(stageW * 0.107))
  const sheetW = Math.max(0, Math.floor(stageW - insetX * 2))
  const grid = useMemo(() => (shown && sheetW ? gridOf(shown.sheet, sheetW) : null), [shown, sheetW])
  const still = shown?.material === 'others'

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap || !grid) return
    // Drawn at its size on screen, so the lines land on whole pixels and the stickers stay sharp.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.round(sheetW * dpr)
    const ph = Math.round(grid.height * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    const line = getComputedStyle(canvas).getPropertyValue('--border').trim() || '#ebebeb'
    const lw = Math.max(1, Math.round(dpr))
    const px = (v: number) => Math.round(v * dpr)
    // The stickers are baked in the sheet's own pixels (1920 across): this many device pixels to one of those.
    const k = (dpr * sheetW) / W
    const own = W / sheetW
    const half = grid.cellH / 2
    const lifted = lifts.current

    // Only the stickers on screen are lit again each frame; the rest catch up as they scroll in.
    const view = (): [number, number] => {
      const r = canvas.getBoundingClientRect()
      const s = wrap.getBoundingClientRect()
      return [s.top - r.top, s.bottom - r.top]
    }
    const draw = (at: number, only?: [number, number]) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, pw, ph)
      // The hairlines, on whole device pixels: above each group after the first, under each name, between the rows,
      // and between the columns.
      ctx.fillStyle = line
      for (const g of grid.groups) {
        const top = g.y + HEAD_H
        const bottom = top + g.rows * grid.cellH
        if (g.y > 0) ctx.fillRect(0, px(g.y), pw, lw)
        for (let r = 0; r < g.rows; r++) ctx.fillRect(0, px(top + r * grid.cellH), pw, lw)
        for (let c = 1; c < COLS; c++) ctx.fillRect(px(c * grid.cellW), px(top), lw, px(bottom) - px(top))
      }
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.imageSmoothingQuality = 'high'
      const light = sheetLight(grid.height * own, at)
      for (const c of inOrder(grid.cells, placed.front)) {
        const [x, y] = placeOf(grid, sheetW, c, placed.moves)
        const lift = lifted.get(c.key) ?? 0
        const inView = !only || lift > 0 || (y + half > only[0] && y - half < only[1])
        const pose = { x: x * own, y: y * own, rot: 0, scale: grid.scale * (1 + LIFT_GROW * lift), lift, opacity: 1 }
        c.s.draw(ctx, pose, light, grid.scale, inView)
      }
    }
    // The held sticker eases up, the ones let go ease back down. True while any is still on its way.
    const settle = (dt: number) => {
      const on = held.current?.key
      if (on && !lifted.has(on)) lifted.set(on, 0)
      let moving = false
      for (const [key, v] of lifted) {
        const target = key === on ? 1 : 0
        const nv = v + (target - v) * (1 - Math.exp(-dt / LIFT_S))
        if (Math.abs(nv - target) < 0.002) {
          if (target) lifted.set(key, 1)
          else lifted.delete(key)
        } else {
          lifted.set(key, nv)
          moving = true
        }
      }
      return moving
    }
    // Others is held still (her call, 7 Dec: the sweep added nothing there), lit from the top left, where
    // the stickers were made; so is every sheet with reduced motion. A still sheet is drawn again only while a sticker
    // is dragged or settling.
    const sweeping = !still && !reducedMotion()
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.1, (now - last) / 1000)
      if (sweeping) phase.current += (now - last) / SWEEP_MS
      last = now
      const moving = settle(dt)
      if (sweeping) draw(-Math.cos(phase.current * TAU), view())
      else draw(-1)
      if (sweeping || moving || held.current) raf = requestAnimationFrame(tick)
    }
    kick.current = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    if (sweeping) raf = requestAnimationFrame(tick)
    else draw(-1)
    return () => {
      cancelAnimationFrame(raf)
      kick.current = () => {}
    }
  }, [grid, sheetW, still])

  useEffect(() => {
    // A finger on a sticker drags it, as the mouse does (her ask, 7 Dec night: on an iPad too). Left alone, the
    // browser takes a touch for a scroll and cancels the drag, so a touch that lands on a sticker isn't a scroll; one
    // on the space between them still scrolls the sheet. Plain listeners, not React's: those can't stop a scroll.
    const canvas = canvasRef.current
    if (!canvas || !grid) return
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      const r = canvas.getBoundingClientRect()
      if (stickerAt(grid, sheetW, placed.moves, placed.front, t.clientX - r.left, t.clientY - r.top)) e.preventDefault()
    }
    const onMove = (e: TouchEvent) => held.current && e.preventDefault()
    canvas.addEventListener('touchstart', onStart, { passive: false })
    canvas.addEventListener('touchmove', onMove, { passive: false })
    return () => {
      canvas.removeEventListener('touchstart', onStart)
      canvas.removeEventListener('touchmove', onMove)
    }
  }, [grid, sheetW])

  // The pointer, in CSS pixels from the sheet's top left.
  const pointAt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const hover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!grid) return
    const on = stickerAt(grid, sheetW, placed.moves, placed.front, ...pointAt(e))
    e.currentTarget.style.cursor = on ? 'grab' : ''
  }
  const letGo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!held.current || !e.isPrimary) return
    held.current = null
    kick.current()
    hover(e)
  }

  return (
    <div ref={wrapRef} className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-stage">
      {sheetW > 0 && (
        <div style={{ width: sheetW, marginLeft: insetX, paddingTop: TOP, paddingBottom: TOP }}>
          {/* Over the group names (h3), as the art direction's heading is over its groups; on screen, the rail's card. */}
          <h2 className="sr-only">{SHEET_WORDS['sticker-sheet'].title}</h2>
          <div className="flex items-center justify-between gap-6">
            <SegmentedControl
              as="tabs"
              id="sticker-material"
              label={STICKER_WORDS.switch}
              options={VIEWS}
              value={material}
              onValueChange={onMaterial}
            />
            {material === 'others' && (
              <p className="min-w-0 text-right text-sm text-muted-foreground animate-in fade-in duration-200 motion-reduce:animate-none">
                {STICKER_WORDS.others.note}
              </p>
            )}
          </div>
          <div
            role="tabpanel"
            id="sticker-material-panel"
            aria-labelledby={`sticker-material-${material}`}
            // A stop for the keyboard after the switch (the panel holds nothing else to focus), so the arrow keys can
            // scroll the sheet from there.
            tabIndex={0}
            className="relative overflow-hidden rounded-[4px] bg-[#f9fafb] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.04)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ marginTop: GAP, height: grid?.height }}
          >
            <canvas
              ref={canvasRef}
              className="absolute top-0 left-0 block"
              style={{ width: sheetW, height: grid?.height ?? 0 }}
              onPointerDown={(e) => {
                // One sticker at a time: a second finger doesn't take another.
                if (e.button !== 0 || !e.isPrimary || !grid) return
                const [x, y] = pointAt(e)
                const c = stickerAt(grid, sheetW, placed.moves, placed.front, x, y)
                if (!c) return
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                const [cx, cy] = placeOf(grid, sheetW, c, placed.moves)
                held.current = { key: c.key, dx: x - cx, dy: y - cy }
                placed.front = [...placed.front.filter((k) => k !== c.key), c.key]
                e.currentTarget.style.cursor = 'grabbing'
                kick.current()
              }}
              onPointerMove={(e) => {
                if (!e.isPrimary) return
                const h = held.current
                if (!h || !grid) return hover(e)
                const c = grid.cells.find((it) => it.key === h.key)
                if (!c) return
                const [x, y] = pointAt(e)
                const [px, py] = placeOf(grid, sheetW, c, placed.moves, [x - h.dx, y - h.dy])
                placed.moves.set(c.key, [(px - c.x) / sheetW, (py - c.y) / sheetW])
                kick.current()
              }}
              onPointerUp={letGo}
              onPointerCancel={letGo}
              onLostPointerCapture={letGo}
              role="img"
              aria-label={
                !shown
                  ? undefined
                  : shown.material === 'others'
                    ? STICKER_WORDS.othersSheet
                    : STICKER_WORDS.sheet(STICKER_WORDS.materials[shown.material])
              }
            />
            {grid?.groups.map((g) => (
              <h3 key={g.id} className="absolute left-0 flex h-12 items-center px-4 text-sm font-semibold" style={{ top: g.y }}>
                {g.name}
              </h3>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
