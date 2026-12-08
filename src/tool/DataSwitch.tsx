import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { DATA_SET, DATA_SETS, DATA_SWITCH_ON, pickDataSet } from '../lib/data-switch'

/**
 * C2 part three, `break-ui`: the switch between data sets (data-switch.ts), on Home and in the editor. Dev only, and
 * only after `?data=…`; × closes it and goes back to her own videos. Plain chrome, not part of the tool, in the corner
 * the earlier switches used. Picking a set loads the page again with it.
 */
export function DataSwitch() {
  const { pathname } = useLocation()
  if (!DATA_SWITCH_ON || !(pathname === '/' || pathname.startsWith('/p/'))) return null
  const now = DATA_SETS.find((s) => s.id === DATA_SET)!
  return createPortal(
    <div
      // Never takes the focus or closes a sheet that's open: a press here is for the switch only.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed bottom-4 left-4 z-[100] flex w-80 flex-col gap-2 rounded bg-background p-3 text-xs text-foreground shadow-popover"
    >
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Data (break-ui)</p>
        <button type="button" onClick={() => pickDataSet(null)} className="text-muted-foreground">
          Close
        </button>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Data">
        {DATA_SETS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={s.id === DATA_SET}
            onClick={() => s.id !== DATA_SET && pickDataSet(s.id)}
            className="h-7 flex-1 rounded px-1 whitespace-nowrap aria-checked:bg-field aria-checked:font-medium"
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground">{now.note}</p>
    </div>,
    document.body,
  )
}
