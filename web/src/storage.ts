import type { NotesDatabase } from './types'

const STORAGE_KEY = 'yanji.notes.v1'

export function loadDatabase(): NotesDatabase | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as NotesDatabase
    if (parsed?.version !== 1 || !Array.isArray(parsed.notebooks) || !Array.isArray(parsed.notes)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function saveDatabase(db: NotesDatabase) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
}

export function nowIso() {
  return new Date().toISOString()
}
