/**
 * C2 part three, `break-ui`: which videos Home and the editor read, for trying the tool with the worst data a real
 * marketer could give it. Dev only: a build always reads her own videos.
 *
 * `?data=worst` (or empty, one, many, demo) picks a set and opens the switch (DataSwitch.tsx); both stay through a
 * reload until the switch is closed. Every set but Demo is its own IndexedDB database (worst-data.ts), so her own
 * videos ('logo-loops') are never read or written while another set is on. A set is filled afresh each time it's
 * picked; between picks it keeps what's done to it (a rename, a size added), through reloads, as her own would.
 */
export const DATA_SETS = [
  { id: 'demo', label: 'Demo', note: 'Your own videos.' },
  { id: 'worst', label: 'Worst case', note: 'Ten videos with the hardest names and logos.' },
  { id: 'empty', label: 'Empty', note: 'No videos: the first run.' },
  { id: 'one', label: 'One', note: 'A single video.' },
  { id: 'many', label: '150', note: '150 videos, two years of them.' },
] as const

export type DataSet = (typeof DATA_SETS)[number]['id']

const KEY = 'hello.data'
const known = (v: string | null): v is DataSet => DATA_SETS.some((s) => s.id === v)

const FRESH = 'hello.data.fresh'

function read(): DataSet {
  if (!import.meta.env.DEV) return 'demo'
  const asked = new URLSearchParams(location.search).get('data')
  if (known(asked)) {
    localStorage.setItem(KEY, asked)
    localStorage.setItem(FRESH, '1')
    // Off the address, so a reload keeps what's been done to the set rather than filling it again.
    const url = new URL(location.href)
    url.searchParams.delete('data')
    history.replaceState(history.state, '', url)
  }
  const kept = localStorage.getItem(KEY)
  return known(kept) ? kept : 'demo'
}

/** The set this page load reads (picked once: the database is opened with it). */
export const DATA_SET: DataSet = read()

/** The set was just picked, so it's filled afresh (db.ts asks once, as it opens; an empty set is filled too). */
export function takeFresh(): boolean {
  const fresh = localStorage.getItem(FRESH) !== null
  localStorage.removeItem(FRESH)
  return fresh
}

/** The switch shows from the first `?data` until it's closed. */
export const DATA_SWITCH_ON = import.meta.env.DEV && localStorage.getItem(KEY) !== null

/** The database a set lives in: hers for Demo, its own for the rest. */
export function databaseOf(set: DataSet): string {
  return set === 'demo' ? 'logo-loops' : `logo-loops-${set}`
}

/**
 * Switch to another set (null closes the switch and goes back to her videos). The page loads again, as the database
 * is picked at load; an editor goes back to Home, as its video isn't in the other set.
 */
export function pickDataSet(set: DataSet | null): void {
  if (set) localStorage.setItem(KEY, set)
  else localStorage.removeItem(KEY)
  location.assign(set ? `/?data=${set}` : '/')
}
