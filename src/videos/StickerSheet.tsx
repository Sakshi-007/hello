import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { sheetLight, W } from '../stickers/scene'
import { SegmentedControl } from '../tool/designme'
import { sheetFor, sheetNow, type SheetGroup, type SheetMaterial, type SheetSticker, type SheetView } from './sheets'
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
 *
 * Her ask after that (7 Dec): a fifth choice, Others, with her line on the right, "Other materials that I experimented
 * with but did not choose.", and under it the nine materials she dropped, each a name row like "Text stickers" over
 * one row of four stickers picked at random (sheets.ts). Same grid, same light.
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
const TAU = Math.PI * 2
const TOP = 40
const GAP = 24
/** The most time a frame spends lighting stickers again, in ms. */
const RELIGHT_MS = 7

/** Four stickers to a row. */
const COLS = 4
/** A group's name row, as the rail's group headers (Rail.tsx: h-12). */
const HEAD_H = 48
/** A cell's height for its width: 480 × 340 in the sheet's own pixels (1920 wide), so 220 × 156 at 880. */
const CELL_RATIO = 340 / 480
/** The least room round a sticker in its cell, in the sheet's own pixels (20 at 880). */
const ROOM = 44

interface Grid {
  /** Each group's top, in CSS pixels from the sheet's top, and its rows. */
  groups: { id: string; name: string; y: number; rows: number }[]
  /** Each sticker and the middle of its cell, in CSS pixels. */
  cells: { s: SheetSticker; x: number; y: number }[]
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
    stickers.forEach((s, i) => cells.push({ s, x: ((i % COLS) + 0.5) * cellW, y: top + (Math.floor(i / COLS) + 0.5) * cellH }))
    y = top + rows * cellH
  }
  return { groups, cells, cellW, cellH, height: Math.round(y), scale }
}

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

  useEffect(() => {
    let live = true
    void sheetFor(material, true).then((sheet) => live && setShown({ sheet, material }))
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
  const grid = useMemo(() => (shown && sheetW ? gridOf(shown.sheet, sheetW) : null), [shown, sheetW])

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

    // Only the stickers on screen are lit again each frame; the rest catch up as they scroll in. And only as many as
    // fit in RELIGHT_MS, taken in turn: the four materials always fit, so every sticker in view is lit each frame; the
    // materials not chosen can cost more than a frame (five of them work their light out afresh each time), so some
    // keep the last light for a frame or two while the sweep holds 60 fps. Each sticker's last cost is the estimate.
    const cost = new Map<SheetSticker, number>()
    let turn = 0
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
      const n = grid.cells.length
      const lit = new Set<number>()
      let spent = 0
      for (let j = 0; j < n && spent < RELIGHT_MS; j++) {
        const i = (turn + j) % n
        const c = grid.cells[i]
        if (only && !(c.y + half > only[0] && c.y - half < only[1])) continue
        lit.add(i)
        spent += cost.get(c.s) ?? 0
        turn = (i + 1) % n
      }
      grid.cells.forEach((c, i) => {
        const pose = { x: c.x * own, y: c.y * own, rot: 0, scale: grid.scale, lift: 0, opacity: 1 }
        if (!lit.has(i)) return c.s.draw(ctx, pose, light, grid.scale, false)
        const t0 = performance.now()
        c.s.draw(ctx, pose, light, grid.scale, true)
        cost.set(c.s, performance.now() - t0)
      })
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
