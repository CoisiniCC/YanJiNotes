export type NoteKind = 'learning' | 'problem' | 'general'
export type NotebookKind = 'learning' | 'problem'

export type Notebook = {
  id: string
  title: string
  description: string
  kind: NotebookKind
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
  version: 2
  notebooks: Notebook[]
  notes: Note[]
}

export const KIND_LABEL: Record<NoteKind, string> = {
  learning: '学习',
  problem: '问题',
  general: '随记',
}

export const NOTEBOOK_KIND_LABEL: Record<NotebookKind, string> = {
  learning: '学习本',
  problem: '问题本',
}

export function inferNotebookKind(title: string, description = ''): NotebookKind {
  const text = `${title} ${description}`
  return /问题|排障|bug|故障|复盘/i.test(text) ? 'problem' : 'learning'
}
