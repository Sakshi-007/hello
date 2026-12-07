import { useEffect, useState } from 'react'
import { KitParts } from './KitParts'
import { ToolScope } from './ToolScope'

/**
 * /kit (dev only): the tool's parts, set beside the Figma's values. T1 added the type and the colours;
 * T2 the parts in their states (KitParts.tsx).
 */

/** The panel's type, from the Figma's notes ("The system, for building it", 188:2229). */
const TYPE = [
  { role: 'Group name', text: 'Stickers', cls: 'text-sm font-semibold text-foreground', sf: [13, 600, '#0a0a0a'] },
  { role: 'Label', text: 'What they’re building', cls: 'text-xs font-normal text-muted-foreground', sf: [12, 400, '#737373'] },
  { role: 'Value', text: 'imagining shared experiences', cls: 'text-sm font-normal text-foreground', sf: [13, 400, '#0a0a0a'] },
  { role: 'Shut value', text: 'deutsche-t…o-mono.svg', cls: 'text-sm font-normal text-muted-foreground', sf: [13, 400, '#737373'] },
  { role: 'Header action', text: 'Reset', cls: 'text-xs font-medium text-quiet', sf: [12, 500, '#404040'] },
  { role: 'Selected card', text: 'Recommended', cls: 'text-sm font-medium text-foreground', sf: [13, 500, '#0a0a0a'] },
] as const

const SF = "'SF Pro Rounded', ui-rounded"
const SAMPLE = 'Style Logo Size Replace Stickers Cursors Max Mei Jonas Export 3 videos 2.2 / 9.0 s'

const COLOURS = [
  ['Ink', 'bg-foreground', '#0a0a0a', 'text, the main button'],
  ['Quiet', 'bg-quiet', '#404040', 'header actions'],
  ['Muted', 'bg-muted-foreground', '#737373', 'labels, shut values'],
  ['Hint', 'bg-hint', '#a3a3a3', 'a shortcut in a tooltip'],
  ['Checkbox off', 'bg-check-off', '#e5e5e5', 'an unticked checkbox'],
  ['Focused', 'bg-field-focus', '#e6e6e6', 'a focused field'],
  ['Line', 'bg-border', '#ebebeb', 'the only line, between groups'],
  ['Field', 'bg-field', '#f2f2f2', 'fields and tracks'],
  ['Panel', 'bg-background', '#ffffff', 'the panel'],
  ['Warning', 'bg-warning', '#fdf1dc', 'the warning’s fill'],
  ['Warning icon', 'bg-warning-icon', '#c96a00', ''],
  ['Warning words', 'bg-warning-foreground', '#6b3f00', ''],
] as const

/** Which fonts this browser really drew, and how wide the sample came out in each. */
function useFontCheck() {
  const [check, setCheck] = useState<string>('checking…')
  useEffect(() => {
    document.fonts.load("410 13px 'Google Sans Flex'").then(() => {
      const ctx = document.createElement('canvas').getContext('2d')!
      const width = (font: string) => {
        ctx.font = font
        return ctx.measureText(SAMPLE).width
      }
      const ours = width("410 13px 'Google Sans Flex'")
      // Unknown families fall back to monospace here, so equal widths mean SF Pro Rounded is missing.
      const sf = width("400 13px 'SF Pro Rounded', monospace")
      const fallback = width('400 13px monospace')
      const hasOurs = document.fonts.check("410 13px 'Google Sans Flex'")
      const hasSf = Math.abs(sf - fallback) > 0.5
      setCheck(
        `${hasOurs ? 'Google Sans Flex loaded' : 'Google Sans Flex NOT loaded'} · ` +
          (hasSf
            ? `SF Pro Rounded found here: the sample is ${ours.toFixed(1)} px in ours vs ${sf.toFixed(1)} px (${((ours / sf - 1) * 100).toFixed(1)}%)`
            : 'SF Pro Rounded isn’t on this machine, so its column shows a stand-in'),
      )
    })
  }, [])
  return check
}

export function KitPage() {
  const check = useFontCheck()
  return (
    <ToolScope>
      <main className="mx-auto flex max-w-[960px] flex-col gap-12 px-6 py-12">
        <header className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold">Kit</h1>
          <p className="text-sm text-muted-foreground">
            The tool’s parts, type and colours, beside the Figma’s (“Final final handoff” and its notes, “The system, for
            building it”).
          </p>
        </header>

        <KitParts />

        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-6">
            <h2 className="text-sm font-semibold">Type: SF Pro Rounded (the Figma) beside the tool’s Google Sans Flex</h2>
            <p className="text-xs text-muted-foreground">{check}</p>
          </div>
          <div className="grid grid-cols-[160px_1fr_1fr] gap-x-6 text-xs text-muted-foreground">
            <span />
            <span>SF Pro Rounded (Safari, Figma)</span>
            <span>Google Sans Flex, tuned (every browser)</span>
          </div>
          {TYPE.map((t) => (
            <div key={t.role} className="grid grid-cols-[160px_1fr_1fr] items-center gap-x-6 border-t py-3">
              <span className="text-xs text-muted-foreground">
                {t.role} · {t.sf[0]} {t.sf[1] === 400 ? 'Regular' : t.sf[1] === 500 ? 'Medium' : 'Semibold'}
              </span>
              <span style={{ fontFamily: SF, fontSize: t.sf[0], fontWeight: t.sf[1], color: t.sf[2] }}>{t.text}</span>
              <span className={t.cls}>{t.text}</span>
            </div>
          ))}
          <div className="grid grid-cols-[160px_1fr_1fr] items-center gap-x-6 border-t py-3">
            <span className="text-xs text-muted-foreground">Main button · 13 Semibold</span>
            <span>
              <span
                className="inline-flex h-9 items-center rounded px-4"
                style={{ fontFamily: SF, fontSize: 13, fontWeight: 600, background: '#0a0a0a', color: '#fff' }}
              >
                Export 3 videos
              </span>
            </span>
            <span>
              <span className="inline-flex h-9 items-center rounded bg-primary px-4 text-sm font-semibold text-primary-foreground">
                Export 3 videos
              </span>
            </span>
          </div>
          <div className="grid grid-cols-[160px_1fr_1fr] items-center gap-x-6 border-t py-3">
            <span className="text-xs text-muted-foreground">A line, 13 Regular</span>
            {/* 400 said outright: SF Pro Rounded's files are static, and 410 would pick its Medium. */}
            <span style={{ fontFamily: SF, fontSize: 13, fontWeight: 400 }}>{SAMPLE}</span>
            <span className="text-sm">{SAMPLE}</span>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-semibold">Colours · corners 4 · no strokes</h2>
          <div className="grid grid-cols-4 gap-4">
            {COLOURS.map(([name, cls, hex, use]) => (
              <div key={name} className="flex flex-col gap-2">
                <div className={`h-16 rounded ${cls} ${hex === '#ffffff' ? 'shadow-[inset_0_0_0_1px_#ebebeb]' : ''}`} />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{name}</span>
                  <span className="text-xs text-muted-foreground">
                    {hex}
                    {use ? ` · ${use}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </ToolScope>
  )
}
