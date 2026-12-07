import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawSheet, W, type Sheet, type SheetItem } from '../stickers/scene'
import { SegmentedControl } from '../tool/designme'
import { sheetFor, sheetNow, type SheetMaterial } from './sheets'
import { STICKER_WORDS } from './words'

/**
 * The sticker sheet on the Videos page (V4; 216:1268, with her switch on top): the stage becomes a page that scrolls,
 * holding the material switch and, under it, the sheet, drawn live by the sticker code (src/stickers/, as /stickers
 * draws it, never a copy) with the light sweeping across, so the shiny ones catch it. With reduced motion the light
 * stays at the top left, where the stickers were made.
 *
 * Her calls (7 Dec): one phrase ("Build on top"), every sticker for it then the extras, in Shantell Sans, and a switch
 * at the top for the materials rather than all four one after another ("a long list would be a bad idea but also
 * don't want to hide"). A material not seen yet is baked a little in each frame (sheets.ts): the switch moves at once,
 * the last sheet sweeps on, and the new one takes its place when it's ready, about half a second later.
 *
 * Where things go, at 1440 × 900 (a 1120 × 900 stage): the switch 40 from the top at the sheet's left edge, the sheet
 * 24 under it, 880 wide (120 in at each side, as the film), 40 past its end; corners 4 and the paper shadow (y 1 blur 2
 * at 6%, y 4 blur 12 at 4%). On a smaller stage, the same share.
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

const flat = (it: SheetItem) => ({ x: it.x, y: it.y, rot: 0, scale: 1, lift: 0, opacity: 1 })

export function StickerSheet({ material, onMaterial }: { material: SheetMaterial; onMaterial: (m: SheetMaterial) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [stageW, setStageW] = useState(0)
  // The sheet on screen, with its material: the last one stays until the picked one is baked.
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

  const sheet: Sheet | null = shown?.sheet ?? null

  // The film's column: 120 in at each side at 1120 wide, the same share of a smaller stage (Stage.tsx).
  const insetX = Math.min(120, Math.round(stageW * 0.107))
  const sheetW = Math.max(0, stageW - insetX * 2)
  const sheetH = sheet ? Math.round((sheet.height * sheetW) / W) : 0

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap || !sheet || !sheetW) return
    // Drawn at its size on screen (the sheet is laid out 1920 wide, and scaled down as it's drawn), so it stays sharp
    // and each frame is no bigger than it needs to be.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.round(sheetW * dpr)
    const ph = Math.round((sheet.height * pw) / W)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    const k = pw / W
    // Only the stickers on screen are lit again each frame; the rest catch up as they scroll in.
    const view = (): [number, number] => {
      const r = canvas.getBoundingClientRect()
      const s = wrap.getBoundingClientRect()
      const toSheet = W / r.width
      return [(s.top - r.top) * toSheet - 40, (s.bottom - r.top) * toSheet + 40]
    }
    const draw = (at: number, only?: [number, number]) => {
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.imageSmoothingQuality = 'high'
      drawSheet(ctx, sheet, flat, at, only)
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
  }, [sheet, sheetW])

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
            className="overflow-hidden rounded-[4px] bg-[#f9fafb] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.04)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ marginTop: GAP, height: sheetH || undefined }}
          >
            <canvas
              ref={canvasRef}
              className="block"
              style={{ width: sheetW, height: sheetH }}
              role="img"
              aria-label={shown ? STICKER_WORDS.sheet(STICKER_WORDS.materials[shown.material]) : undefined}
            />
          </div>
        </div>
      )}
    </div>
  )
}
