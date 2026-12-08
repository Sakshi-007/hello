import { openDB, type DBSchema } from 'idb'
import { DATA_SET, databaseOf, takeFresh } from './data-switch'
import { DEFAULT_SETTINGS, type ProjectRecord, type Settings } from './types'

export interface Schema extends DBSchema {
  projects: { key: string; value: ProjectRecord }
  logos: { key: string; value: Blob }
}

// Her videos, or (dev only, C2's break-ui) another set's, filled before anything reads them when it's just been
// picked (data-switch.ts).
const dbPromise = openDB<Schema>(databaseOf(DATA_SET), 1, {
  upgrade(db) {
    db.createObjectStore('projects', { keyPath: 'id' })
    db.createObjectStore('logos')
  },
}).then(async (db) => {
  if (import.meta.env.DEV && DATA_SET !== 'demo' && takeFresh()) await (await import('./worst-data')).fill(db, DATA_SET)
  return db
})

/** Every video, the last edited first, each with its settings filled in (as getProject), so Home can play them. */
export async function listProjects(): Promise<ProjectRecord[]> {
  const db = await dbPromise
  const all = await db.getAll('projects')
  return all.map(filled).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getProject(id: string): Promise<ProjectRecord | undefined> {
  const db = await dbPromise
  const p = await db.get('projects', id)
  return p && filled(p)
}

/**
 * Fill in any settings added after this project was created. `logoScale` (one size for every ratio, which no film
 * read) became `logoSizes` in T7; an older video's is dropped, so it opens at the films' own sizes.
 */
function filled(p: ProjectRecord): ProjectRecord {
  const { logoScale: _, ...settings } = p.settings as typeof p.settings & { logoScale?: number }
  return { ...p, settings: { ...DEFAULT_SETTINGS, ...settings } }
}

/**
 * A new video (N10): New video asks for its name and its logo first, so both are stored together, in one go; if
 * either can't be, neither is. `logo.name` is the file's name, as the editor shows it (a sample's is its own file name,
 * so the films know it's that sample).
 */
export async function createProject(name: string, logo?: { blob: Blob; name: string }): Promise<ProjectRecord> {
  const now = Date.now()
  const project: ProjectRecord = {
    id: crypto.randomUUID(),
    name: name.trim() || 'Untitled',
    createdAt: now,
    updatedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    logoName: logo?.name ?? null,
    thumbnail: null,
  }
  const db = await dbPromise
  const tx = db.transaction(['projects', 'logos'], 'readwrite')
  await tx.objectStore('projects').put(project)
  if (logo) await tx.objectStore('logos').put(logo.blob, project.id)
  await tx.done
  return project
}

export async function updateProject(
  id: string,
  patch: Partial<Omit<ProjectRecord, 'id' | 'settings'>> & { settings?: Settings },
): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction('projects', 'readwrite')
  const existing = await tx.store.get(id)
  if (!existing) return
  await tx.store.put({ ...existing, ...patch, updatedAt: Date.now() })
  await tx.done
}

export async function deleteProject(id: string): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction(['projects', 'logos'], 'readwrite')
  await tx.objectStore('projects').delete(id)
  await tx.objectStore('logos').delete(id)
  await tx.done
}

export async function duplicateProject(id: string): Promise<ProjectRecord | undefined> {
  const db = await dbPromise
  const source = await db.get('projects', id)
  if (!source) return undefined
  const logo = await db.get('logos', id)
  const now = Date.now()
  const copy: ProjectRecord = {
    ...source,
    id: crypto.randomUUID(),
    name: `${source.name} copy`,
    createdAt: now,
    updatedAt: now,
  }
  const tx = db.transaction(['projects', 'logos'], 'readwrite')
  await tx.objectStore('projects').put(copy)
  if (logo) await tx.objectStore('logos').put(logo, copy.id)
  await tx.done
  return copy
}

export async function getLogo(id: string): Promise<Blob | undefined> {
  const db = await dbPromise
  return db.get('logos', id)
}

export async function putLogo(id: string, blob: Blob): Promise<void> {
  const db = await dbPromise
  await db.put('logos', blob, id)
}
