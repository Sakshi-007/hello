import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { drawSticker, type Baked } from '../stickers/bake'
import { sheetLight, W } from '../stickers/scene'
import { SegmentedControl } from '../tool/designme'
import { sheetFor, sheetNow, type SheetMaterial, type SheetStickers } from './sheets'
import { STICKER_WORDS } from './words'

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
 */

const MATERIALS = (Object.keys(STICKER_WORDS.materials) as SheetMaterial[]).map((value) => ({
  value,
  label: STICKER_WORDS.materials[value],
}))

/** One sweep there and back, as on /stickers (StickersPage.tsx): slow, like turning a sticker in your hand. */
const SWEEP_MS = 10000
const TAU = Math.PI * 2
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

type GroupId = keyof SheetStickers
const GROUPS: GroupId[] = ['text', 'image']

interface Grid {
  /** Each group's top, in CSS pixels from the sheet's top, and its rows. */
  groups: { id: GroupId; y: number; rows: number }[]
  /** Each sticker and the middle of its cell, in CSS pixels. */
  cells: { b: Baked; x: number; y: number }[]
  cellW: number
  cellH: number
  height: number
  /**
   * One scale for every sticker, so they keep their sizes to each other: the largest that leaves every sticker its
   * room in a cell (0.79: the widest is the curved arrow with the words, 494 across, as /stickers makes it).
   */
  scale: number
}

/** A sticker's die-cut, across and down, in the sheet's own pixels (the bake pads it for the shadows). */
const cutOf = (b: Baked) => [b.w - 2 * b.shadows[0].pad, b.h - 2 * b.shadows[0].pad]

function gridOf(stickers: SheetStickers, sheetW: number): Grid {
  const cellW = sheetW / COLS
  const cellH = cellW * CELL_RATIO
  const ownW = W / COLS
  const ownH = ownW * CELL_RATIO
  const scale = Math.min(
    1,
    ...GROUPS.flatMap((id) => stickers[id]).map((b) => {
      const [w, h] = cutOf(b)
      return Math.min((ownW - ROOM * 2) / w, (ownH - ROOM * 2) / h)
    }),
  )
  const groups: Grid['groups'] = []
  const cells: Grid['cells'] = []
  let y = 0
  for (const id of GROUPS) {
    const list = stickers[id]
    const rows = Math.ceil(list.length / COLS)
    groups.push({ id, y, rows })
    const top = y + HEAD_H
    list.forEach((b, i) => cells.push({ b, x: ((i % COLS) + 0.5) * cellW, y: top + (Math.floor(i / COLS) + 0.5) * cellH }))
    y = top + rows * cellH
  }
  return { groups, cells, cellW, cellH, height: Math.round(y), scale }
}

export function StickerSheet({ material, onMaterial }: { material: SheetMaterial; onMaterial: (m: SheetMaterial) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [stageW, setStageW] = useState(0)
  // The stickers on screen, with their material: the last ones stay until the picked ones are baked.
  const [shown, setShown] = useState(() => {
    const stickers = sheetNow(material)
    return stickers && { stickers, material }
  })
  // Where the sweep is, kept across a change of material, so the light carries on from where it was.
  const phase = useRef(0)

  useEffect(() => {
    let live = true
    void sheetFor(material, true).then((stickers) => live && setShown({ stickers, material }))
    return () => {
      live = false
    }
  }, [material])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) => setStageW(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's column: 120 in at each side at 1120 wide, the same share of a smaller stage (Stage.tsx).
  const insetX = Math.min(120, Math.round(stageW * 0.107))
  const sheetW = Math.max(0, Math.floor(stageW - insetX * 2))
  const grid = useMemo(() => (shown && sheetW ? gridOf(shown.stickers, sheetW) : null), [shown, sheetW])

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
      for (const c of grid.cells) {
        const inView = !only || (c.y + half > only[0] && c.y - half < only[1])
        const pose = { x: c.x * own, y: c.y * own, rot: 0, scale: grid.scale, lift: 0, opacity: 1 }
        drawSticker(ctx, c.b, pose, light, grid.scale, inView)
      }
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(-1)
      return
    }
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      phase.current += (now - last) / SWEEP_MS
      last = now
      draw(-Math.cos(phase.current * TAU), view())
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [grid, sheetW])

  return (
    <div ref={wrapRef} className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-stage">
      {sheetW > 0 && (
        <div style={{ width: sheetW, marginLeft: insetX, paddingTop: TOP, paddingBottom: TOP }}>
          <SegmentedControl
            as="tabs"
            id="sticker-material"
            label={STICKER_WORDS.switch}
            options={MATERIALS}
            value={material}
            onValueChange={onMaterial}
          />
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
              role="img"
              aria-label={shown ? STICKER_WORDS.sheet(STICKER_WORDS.materials[shown.material]) : undefined}
            />
            {grid?.groups.map((g) => (
              <h3 key={g.id} className="absolute left-0 flex h-12 items-center px-4 text-sm font-semibold" style={{ top: g.y }}>
                {STICKER_WORDS.groups[g.id]}
              </h3>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
