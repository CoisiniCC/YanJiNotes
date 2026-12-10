import { inferNotebookKind, type NotesDatabase, type Notebook } from './types'

const STORAGE_KEY = 'yanji.notes.v1'

function migrateNotebook(raw: Notebook & { kind?: Notebook['kind'] }): Notebook {
  return {
    ...raw,
    kind: raw.kind ?? inferNotebookKind(raw.title, raw.description),
  }
}

export function migrateDatabase(raw: unknown): NotesDatabase | null {
  if (!raw || typeof raw !== 'object') return null
  const parsed = raw as {
    version?: number
    notebooks?: Array<Notebook & { kind?: Notebook['kind'] }>
    notes?: NotesDatabase['notes']
  }
  if (!Array.isArray(parsed.notebooks) || !Array.isArray(parsed.notes)) return null
  return {
    version: 2,
    notebooks: parsed.notebooks.map(migrateNotebook),
    notes: parsed.notes,
  }
}

export function loadDatabase(): NotesDatabase | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return migrateDatabase(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveDatabase(db: NotesDatabase) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...db, version: 2 }))
}

export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
}

export function nowIso() {
  return new Date().toISOString()
}
