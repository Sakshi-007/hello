import type { SVGProps } from 'react'

/**
 * The tool's icons, copied path for path from the Figma ("Final final handoff", its icon/… layers), at the size
 * and stroke the Figma draws them. They are Lucide's shapes (ISC licence, lucide.dev), as the Figma has them, so
 * not designme's: its chevrons match, but its check, upload, warning and reset are drawn differently.
 * Each one takes its colour from the text around it (currentColor).
 */

type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>

function icon(size: number, strokeWidth: number, paths: string[], fill = false) {
  return function Icon(props: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        fill={fill ? 'currentColor' : 'none'}
        stroke={fill ? 'none' : 'currentColor'}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    )
  }
}

/** A shut group's chevron, and the Export sheet's close. 16, #737373 in the Figma. */
export const ChevronDown = icon(16, 1, ['M4 6L8 10L12 6'])
/** An open group's chevron, and the Export button's. */
export const ChevronUp = icon(16, 1, ['M12 10L8 6L4 10'])
/** A ticked checkbox: 12, white on ink. */
export const Check = icon(12, 1.25, ['M10 3L4.5 8.5L2 6'])
/** A size made, in the export dialog (N21, 383:1228): Lucide's check at 14, ink. */
export const Tick = icon(14, 1.16667, ['M11.6667 3.5L5.25 9.91667L2.33333 7'])
/** tldraw's close, the export dialog's ×: 16, stroke 1, #404040 (382:1357). */
export const Close = icon(16, 1, ['M12 4L4 12', 'M4 4L12 12'])
/** Export, and each size's Download in the export dialog. 14. */
export const Download = icon(14, 0.875, [
  'M7 8.75V1.75',
  'M12.25 8.75V11.0833C12.25 11.3928 12.1271 11.6895 11.9083 11.9083C11.6895 12.1271 11.3928 12.25 11.0833 12.25H2.91667C2.60725 12.25 2.3105 12.1271 2.09171 11.9083C1.87292 11.6895 1.75 11.3928 1.75 11.0833V8.75',
  'M4.08333 5.83333L7 8.75L9.91667 5.83333',
])
/** Replace (the logo). 14. */
export const Upload = icon(14, 0.875, [
  'M12.25 8.75V11.0833C12.25 11.3928 12.1271 11.6895 11.9083 11.9083C11.6895 12.1271 11.3928 12.25 11.0833 12.25H2.91667C2.60725 12.25 2.3105 12.1271 2.09171 11.9083C1.87292 11.6895 1.75 11.3928 1.75 11.0833V8.75',
  'M9.91666 4.66667L7 1.75L4.08333 4.66667',
  'M7 1.75V8.75',
])
/** Reset (a group back to its default). 14. */
export const Reset = icon(14, 1.02667, [
  'M2.33333 7C2.3331 8.07967 2.70724 9.12602 3.39201 9.96076C4.07677 10.7955 5.02979 11.367 6.08867 11.5778C7.14756 11.7887 8.24679 11.6258 9.19907 11.117C10.1513 10.6083 10.8978 9.78505 11.3111 8.78764C11.7245 7.79023 11.7792 6.68035 11.466 5.64711C11.1527 4.61388 10.4909 3.72122 9.59331 3.12124C8.69569 2.52125 7.61781 2.25107 6.54332 2.35673C5.46884 2.46238 4.46422 2.93734 3.70067 3.70067L2.33333 4.9M5.13333 4.9H2.33333V2.1',
])
/** The warning's triangle. 16, #c96a00. */
export const Alert = icon(16, 1, [
  'M14.4867 12L9.15333 2.66667C9.03704 2.46147 8.8684 2.29079 8.66462 2.17205C8.46083 2.0533 8.22919 1.99074 7.99333 1.99074C7.75747 1.99074 7.52584 2.0533 7.32205 2.17205C7.11826 2.29079 6.94962 2.46147 6.83333 2.66667L1.5 12C1.38245 12.2036 1.32082 12.4346 1.32134 12.6697C1.32186 12.9047 1.38452 13.1355 1.50296 13.3385C1.62141 13.5416 1.79143 13.7097 1.9958 13.8259C2.20016 13.942 2.4316 14.0021 2.66667 14H13.3333C13.5673 13.9998 13.797 13.938 13.9995 13.8209C14.202 13.7037 14.3701 13.5354 14.487 13.3327C14.6039 13.1301 14.6654 12.9003 14.6653 12.6663C14.6652 12.4324 14.6036 12.2026 14.4867 12Z',
  'M8 6V8.66667',
  'M8 11.3333H8.00667',
])
/** Recommended's badge: a filled star, 10, white on an ink square. */
export const Star = icon(
  10,
  0,
  ['M5 1.04167L6.20833 3.5L8.91667 3.875L6.95833 5.79167L7.41667 8.5L5 7.20833L2.58333 8.5L3.04167 5.79167L1.08333 3.875L3.79167 3.5L5 1.04167Z'],
  true,
)

/** The top bar's back (to Home). 16, ink. */
export const ChevronLeft = icon(16, 1, ['M10 4L6 8L10 12'])
/** The player's pause. 16, ink. */
export const Pause = icon(16, 1, ['M5.33333 3.33333V12.6667M10.6667 3.33333V12.6667'])
/** The player's play, once paused. Not in the Figma: Lucide's play at 16, stroke 1, like the pause. */
export const Play = icon(16, 1, ['M4 2L13.3333 8L4 14V2Z'])
/** A sticker's badge on the film (N9c, the sticker handoff's A1, 353:1169): the swap mark. 20, stroke 1.5, ink. */
export const Swap = icon(20, 1.5, ['M6 8H14L11.5 5.5M14 12H6L8.5 14.5'])

/** More sizes (N14, 232:1191): the "+" beside the size switch. 16, stroke 1, #404040. */
export const Plus = icon(16, 1, ['M8 3.33333V12.6667M3.33333 8H12.6667'])

export const Minus = icon(16, 1, ['M3.33333 8H12.6667'])
/** Takes a size off the switch (N14, 232:1359): the × a size shows under the pointer. 14, stroke 1, #404040. */
export const Remove = icon(14, 1, ['M4 4L10 10M10 4L4 10'])

/* Home and New video (N10, 204:1164 and 205:1164). */

/** Home's search field. 16, #737373. */
export const Search = icon(16, 1, [
  'M12 7.33C12 9.90917 9.90917 12 7.33 12C4.75083 12 2.66 9.90917 2.66 7.33C2.66 4.75083 4.75083 2.66 7.33 2.66C9.90917 2.66 12 4.75083 12 7.33Z',
  'M13.33 13.33L10.73 10.73',
])
/** The New video card (named apart from N14's 16 px Plus). 24, stroke 1.5, ink. */
export const PlusLarge = icon(24, 1.5, ['M12 5V19M5 12H19'])
/** A video card's menu (Rename, Delete). 16, three dots, #737373. */
export const More = icon(
  16,
  0,
  [
    'M3.5 9.1C4.10751 9.1 4.6 8.60751 4.6 8C4.6 7.39249 4.10751 6.9 3.5 6.9C2.89249 6.9 2.4 7.39249 2.4 8C2.4 8.60751 2.89249 9.1 3.5 9.1Z',
    'M8 9.1C8.60751 9.1 9.1 8.60751 9.1 8C9.1 7.39249 8.60751 6.9 8 6.9C7.39249 6.9 6.9 7.39249 6.9 8C6.9 8.60751 7.39249 9.1 8 9.1Z',
    'M12.5 9.1C13.1075 9.1 13.6 8.60751 13.6 8C13.6 7.39249 13.1075 6.9 12.5 6.9C11.8925 6.9 11.4 7.39249 11.4 8C11.4 8.60751 11.8925 9.1 12.5 9.1Z',
  ],
  true,
)
/** New video's drop zone. 20, stroke 1.25, #404040. */
export const UploadLarge = icon(20, 1.25, [
  'M17.5 12.5V15.83C17.5 16.28 17.32 16.7 17.01 17.01C16.7 17.32 16.28 17.5 15.83 17.5H4.17C3.73 17.5 3.3 17.32 2.99 17.01C2.68 16.7 2.5 16.28 2.5 15.83V12.5',
  'M14.17 6.67L10 2.5L5.83 6.67',
  'M10 2.5V12.5',
])
/** New video's drop zone when a file can't be used. 20, stroke 1.25, #c96a00. */
export const AlertLarge = icon(20, 1.25, [
  'M18.1125 15L11.4375 3.3375C11.3 3.075 11.0875 2.8625 10.8375 2.7125C10.575 2.5625 10.2875 2.4875 9.9875 2.4875C9.7 2.4875 9.4125 2.5625 9.15 2.7125C8.9 2.8625 8.6875 3.075 8.5375 3.3375L1.875 15C1.725 15.25 1.65 15.55 1.65 15.8375C1.65 16.1375 1.7375 16.425 1.875 16.675C2.025 16.925 2.2375 17.1375 2.5 17.2875C2.75 17.425 3.0375 17.5 3.3375 17.5H16.6625C16.9625 17.5 17.25 17.425 17.5 17.275C17.75 17.125 17.9625 16.925 18.1125 16.6625C18.25 16.4125 18.3375 16.125 18.3375 15.8375C18.3375 15.5375 18.25 15.25 18.1125 15Z',
  'M10 7.5V10.8375',
  'M10 14.1625H10.0125',
])
