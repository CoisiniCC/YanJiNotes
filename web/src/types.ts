export type NoteKind = 'learning' | 'problem' | 'general'

export type Notebook = {
  id: string
  title: string
  description: string
  createdAt: string
  updatedAt: string
}

export type Note = {
  id: string
  notebookId: string
  title: string
  content: string
  kind: NoteKind
  tags: string[]
  createdAt: string
  updatedAt: string
}

export type NotesDatabase = {
  version: 1
  notebooks: Notebook[]
  notes: Note[]
}

export const KIND_LABEL: Record<NoteKind, string> = {
  learning: '学习',
  problem: '问题',
  general: '随记',
}
