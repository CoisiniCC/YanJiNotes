import { HAND_EYE_DOCS, VISION_DOCS, type DocMeta } from './content'
import { createId, nowIso } from './storage'
import type { Note, Notebook, NotesDatabase } from './types'

const rawByPath = import.meta.glob(['../../docs/*.md', '!../../docs/启用-github-ship-MCP.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

type NotebookSeed = {
  title: string
  description: string
  docs: DocMeta[]
  tag: string
}

const NOTEBOOK_SEEDS: NotebookSeed[] = [
  {
    title: '机器人手眼标定',
    description: '初学手眼标定的系统笔记：构型、2D/3D 相机、ArUco 与实操 FAQ。',
    docs: HAND_EYE_DOCS,
    tag: '手眼标定',
  },
  {
    title: '工业视觉学习路线',
    description: '从零到现场：成像、传统算法、测量定位、深度学习边界和三条实战。',
    docs: VISION_DOCS,
    tag: '工业视觉',
  },
]

function docBody(file: string) {
  const entry = Object.entries(rawByPath).find(([path]) => path.endsWith(`/${file}`))
  if (!entry) {
    throw new Error(`缺少文档：${file}`)
  }
  return entry[1]
}

export async function buildSeedDatabase(): Promise<NotesDatabase> {
  const notebooks: Notebook[] = []
  const notes: Note[] = []

  for (const group of NOTEBOOK_SEEDS) {
    const notebookId = createId('nb')
    const notebookStamp = nowIso()
    notebooks.push({
      id: notebookId,
      title: group.title,
      description: group.description,
      createdAt: notebookStamp,
      updatedAt: notebookStamp,
    })

    const base = Date.now()
    group.docs.forEach((doc, index) => {
      const stamp = new Date(base - index * 1000).toISOString()
      notes.push({
        id: createId('note'),
        notebookId,
        title: doc.title,
        content: docBody(doc.file),
        kind: 'learning',
        tags: [group.tag, doc.subtitle],
        createdAt: stamp,
        updatedAt: stamp,
      })
    })
  }

  const emptyStamp = nowIso()
  notebooks.push({
    id: createId('nb'),
    title: '项目问题本',
    description: '记录调试坑、报错、临时结论与复盘。可随时新建主题本。',
    createdAt: emptyStamp,
    updatedAt: emptyStamp,
  })

  return { version: 1, notebooks, notes }
}

export type SeedMergeResult = {
  db: NotesDatabase
  changed: boolean
  focusNotebookId: string | null
  focusNoteId: string | null
}

export async function mergeSeedInto(existing: NotesDatabase): Promise<SeedMergeResult> {
  const seed = await buildSeedDatabase()
  const notebooks = [...existing.notebooks]
  const notes = [...existing.notes]
  let changed = false
  let focusNotebookId: string | null = null
  let focusNoteId: string | null = null

  for (const seedNotebook of seed.notebooks) {
    const seedNotes = seed.notes.filter((note) => note.notebookId === seedNotebook.id)
    if (seedNotes.length === 0) continue

    let notebook = notebooks.find((item) => item.title === seedNotebook.title)
    if (!notebook) {
      notebooks.push(seedNotebook)
      notebook = seedNotebook
      changed = true
      focusNotebookId = seedNotebook.id
    }

    for (const seedNote of seedNotes) {
      const exists = notes.some(
        (note) => note.notebookId === notebook.id && note.title === seedNote.title,
      )
      if (exists) continue
      const added = { ...seedNote, notebookId: notebook.id }
      notes.push(added)
      changed = true
      if (focusNotebookId === notebook.id && !focusNoteId) {
        focusNoteId = added.id
      }
    }
  }

  if (!changed) {
    return { db: existing, changed: false, focusNotebookId: null, focusNoteId: null }
  }

  return {
    db: { ...existing, notebooks, notes },
    changed: true,
    focusNotebookId,
    focusNoteId,
  }
}
