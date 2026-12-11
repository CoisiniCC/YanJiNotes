import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { DOCS } from './content'
import { buildSeedDatabase, mergeSeedInto, pickDefaultOpen } from './seed'
import { groupByInitial, indexLettersFromGroups } from './sort'
import { createId, loadDatabase, nowIso, saveDatabase } from './storage'
import {
  NOTEBOOK_KIND_LABEL,
  type Note,
  type NoteKind,
  type Notebook,
  type NotebookKind,
  type NotesDatabase,
} from './types'
import './index.css'

type ViewMode = 'edit' | 'preview' | 'split'

type DialogState =
  | null
  | { type: 'new-notebook'; title: string; description: string; kind: NotebookKind }
  | { type: 'confirm-delete'; noteId: string; title: string }

function markdownFileName(href: string): string | null {
  const raw = href.trim().split(/[?#]/)[0]
  if (!raw) return null
  const name = decodeURIComponent(raw.split('/').pop() ?? '')
  if (!name.toLowerCase().endsWith('.md')) return null
  return name
}

function SidebarToggleIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2.25" />
      {filled ? (
        <path
          d="M4 3.5h2.25v9H4a1.25 1.25 0 0 1-1.25-1.25v-6.5A1.25 1.25 0 0 1 4 3.5z"
          fill="currentColor"
          stroke="none"
        />
      ) : null}
      <line x1="6.25" y1="3" x2="6.25" y2="13" />
    </svg>
  )
}

function BrandMark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#1f6f64" />
      <path
        d="M18 40c8-18 20-24 28-24"
        stroke="#f4f7f6"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="22" cy="42" r="5" fill="#d7efe9" />
      <circle cx="40" cy="28" r="4" fill="#f4f7f6" />
    </svg>
  )
}

function noteKindForShelf(shelf: NotebookKind): NoteKind {
  return shelf === 'problem' ? 'problem' : 'learning'
}

function emptyNote(notebookId: string, kind: NoteKind): Note {
  const stamp = nowIso()
  return {
    id: createId('note'),
    notebookId,
    title: kind === 'problem' ? '新的问题记录' : '未命名笔记',
    content:
      kind === 'problem'
        ? '## 现象\n\n\n## 环境\n\n\n## 排查过程\n\n\n## 结论\n\n'
        : '',
    kind,
    tags: kind === 'problem' ? ['问题'] : [],
    createdAt: stamp,
    updatedAt: stamp,
  }
}

const CN_NUM: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
}

function stageOrder(title: string): number | null {
  const arabic = title.match(/阶段\s*([0-9]+)/)
  if (arabic) return Number(arabic[1])
  const cn = title.match(/阶段\s*([零一二三四五六七八九十]+)/)
  if (!cn) return null
  const token = cn[1]
  if (token.length === 1) return CN_NUM[token] ?? null
  if (token === '十') return 10
  if (token.startsWith('十')) return 10 + (CN_NUM[token.slice(1)] ?? 0)
  if (token.endsWith('十')) return (CN_NUM[token[0]] ?? 0) * 10
  return null
}

function noteSortKey(title: string): [number, number, string] {
  if (title.includes('总览')) return [0, 0, title]
  const stage = stageOrder(title)
  if (stage !== null) return [1, stage, title]
  if (/实战|验收/.test(title)) return [2, 0, title]
  return [3, 0, title]
}

function sortNotes(notes: Note[]) {
  return [...notes].sort((a, b) => {
    const ka = noteSortKey(a.title)
    const kb = noteSortKey(b.title)
    if (ka[0] !== kb[0]) return ka[0] - kb[0]
    if (ka[1] !== kb[1]) return ka[1] - kb[1]
    return ka[2].localeCompare(kb[2], 'zh-CN')
  })
}

function firstNoteInNotebook(db: NotesDatabase, id: string) {
  const notes = sortNotes(db.notes.filter((note) => note.notebookId === id))
  return notes[0] ?? null
}

function formatNoteStamp(value: string) {
  return new Date(value).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
  })
}

export default function App() {
  const [db, setDb] = useState<NotesDatabase | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [notebookId, setNotebookId] = useState<string | null>(null)
  const [noteId, setNoteId] = useState<string | null>(null)
  const [shelf, setShelf] = useState<NotebookKind>('learning')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<ViewMode>('preview')
  const [notebooksOpen, setNotebooksOpen] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [expandedIds, setExpandedIds] = useState<string[]>([])
  const [openTabs, setOpenTabs] = useState<string[]>([])
  const [dialog, setDialog] = useState<DialogState>(null)
  const [activeIndexLetter, setActiveIndexLetter] = useState<string | null>(null)
  const navScrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    const existing = loadDatabase()

    const openDatabase = (data: NotesDatabase) => {
      if (cancelled) return
      setDb(data)
      const picked = pickDefaultOpen(data)
      const nb = data.notebooks.find((item) => item.id === picked.notebookId)
      setShelf(nb?.kind ?? 'learning')
      setNotebookId(picked.notebookId)
      setNoteId(picked.noteId)
      setExpandedIds(picked.notebookId ? [picked.notebookId] : [])
      setOpenTabs(picked.noteId ? [picked.noteId] : [])
      setMode('preview')
    }

    if (existing) {
      mergeSeedInto(existing)
        .then((result) => openDatabase(result.db))
        .catch(() => openDatabase(existing))
    } else {
      buildSeedDatabase()
        .then((seed) => {
          if (cancelled) return
          saveDatabase(seed)
          openDatabase(seed)
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setBootError(error instanceof Error ? error.message : '初始化失败')
          }
        })
    }

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (db) saveDatabase(db)
  }, [db])

  const notebooks = db?.notebooks ?? []
  const shelfNotebooks = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notebooks.filter((item) => {
      if (item.kind !== shelf) return false
      if (!q || !db) return true
      if (item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)) {
        return true
      }
      return db.notes.some(
        (note) =>
          note.notebookId === item.id &&
          (note.title.toLowerCase().includes(q) ||
            note.content.toLowerCase().includes(q) ||
            note.tags.some((tag) => tag.toLowerCase().includes(q))),
      )
    })
  }, [notebooks, shelf, query, db])

  const notebookGroups = useMemo(
    () => groupByInitial(shelfNotebooks, (item) => item.title),
    [shelfNotebooks],
  )
  const indexLetters = useMemo(() => indexLettersFromGroups(notebookGroups), [notebookGroups])
  const activeNotebook = notebooks.find((n) => n.id === notebookId) ?? null
  const activeNote = db?.notes.find((n) => n.id === noteId) ?? null

  const notesByNotebook = useMemo(() => {
    const map = new Map<string, Note[]>()
    if (!db) return map
    const q = query.trim().toLowerCase()
    for (const note of db.notes) {
      if (
        q &&
        !(
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((tag) => tag.toLowerCase().includes(q))
        )
      ) {
        continue
      }
      const list = map.get(note.notebookId) ?? []
      list.push(note)
      map.set(note.notebookId, list)
    }
    for (const [id, list] of map) {
      map.set(id, sortNotes(list))
    }
    return map
  }, [db, query])

  const updateDb = (updater: (prev: NotesDatabase) => NotesDatabase) => {
    setDb((prev) => (prev ? updater(prev) : prev))
  }

  const ensureExpanded = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const rememberTab = (id: string | null) => {
    if (!id) return
    setOpenTabs((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const activateTab = (id: string) => {
    if (!db) return
    const note = db.notes.find((item) => item.id === id)
    if (!note) return
    const notebook = db.notebooks.find((item) => item.id === note.notebookId)
    if (notebook) {
      setShelf(notebook.kind)
      setNotebookId(notebook.id)
      ensureExpanded(notebook.id)
    }
    setNoteId(note.id)
    setMobileNavOpen(false)
  }

  const closeTab = (id: string) => {
    const index = openTabs.indexOf(id)
    if (index < 0) return
    const next = openTabs.filter((tabId) => tabId !== id)
    setOpenTabs(next)
    if (id !== noteId) return
    const fallback = next[index] ?? next[index - 1] ?? null
    if (!fallback) {
      setNoteId(null)
      return
    }
    activateTab(fallback)
  }

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const selectNotebook = (id: string, options?: { toggle?: boolean }) => {
    if (options?.toggle) {
      toggleExpanded(id)
    } else {
      ensureExpanded(id)
    }
    setNotebookId(id)
    setMobileNavOpen(false)
    if (!db) return
    const currentStillVisible =
      noteId &&
      db.notes.some((note) => note.id === noteId && note.notebookId === id)
    if (currentStillVisible) return
    const nextId = firstNoteInNotebook(db, id)?.id ?? null
    setNoteId(nextId)
    rememberTab(nextId)
  }

  const selectNote = (notebook: Notebook, note: Note) => {
    setShelf(notebook.kind)
    setNotebookId(notebook.id)
    setNoteId(note.id)
    rememberTab(note.id)
    ensureExpanded(notebook.id)
    setMobileNavOpen(false)
    setMode('preview')
  }

  const switchShelf = (next: NotebookKind) => {
    setShelf(next)
    setQuery('')
    if (!db) return
    const list = db.notebooks
      .filter((item) => item.kind === next)
      .sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
    const first = list[0]
    if (!first) {
      setNotebookId(null)
      setNoteId(null)
      setExpandedIds([])
      return
    }
    const nextId = firstNoteInNotebook(db, first.id)?.id ?? null
    setNotebookId(first.id)
    setExpandedIds([first.id])
    setNoteId(nextId)
    rememberTab(nextId)
  }

  const jumpToLetter = (letter: string) => {
    const node = navScrollRef.current?.querySelector(`[data-letter="${letter}"]`)
    if (node instanceof HTMLElement) {
      node.scrollIntoView({ block: 'start', behavior: 'smooth' })
      setActiveIndexLetter(letter)
    }
  }

  const openNewNotebookDialog = () => {
    setDialog({
      type: 'new-notebook',
      title: '',
      description: '',
      kind: shelf,
    })
  }

  const submitNewNotebook = () => {
    if (!dialog || dialog.type !== 'new-notebook' || !db) return
    const title = dialog.title.trim()
    if (!title) return
    const stamp = nowIso()
    const notebook: Notebook = {
      id: createId('nb'),
      title,
      description: dialog.description.trim() || NOTEBOOK_KIND_LABEL[dialog.kind],
      kind: dialog.kind,
      createdAt: stamp,
      updatedAt: stamp,
    }
    updateDb((prev) => ({
      ...prev,
      notebooks: [notebook, ...prev.notebooks],
    }))
    setShelf(dialog.kind)
    setNotebookId(notebook.id)
    setNoteId(null)
    setExpandedIds([notebook.id])
    setNotebooksOpen(true)
    setDialog(null)
  }

  const createNote = () => {
    if (!notebookId) return
    const note = emptyNote(notebookId, noteKindForShelf(shelf))
    updateDb((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
      notebooks: prev.notebooks.map((nb) =>
        nb.id === notebookId ? { ...nb, updatedAt: note.updatedAt } : nb,
      ),
    }))
    ensureExpanded(notebookId)
    setNoteId(note.id)
    rememberTab(note.id)
    setMode('edit')
  }

  const patchNote = (patch: Partial<Note>) => {
    if (!activeNote) return
    const updatedAt = nowIso()
    updateDb((prev) => ({
      ...prev,
      notes: prev.notes.map((note) =>
        note.id === activeNote.id ? { ...note, ...patch, updatedAt } : note,
      ),
      notebooks: prev.notebooks.map((nb) =>
        nb.id === activeNote.notebookId ? { ...nb, updatedAt } : nb,
      ),
    }))
  }

  const deleteNote = () => {
    if (!activeNote) return
    setDialog({
      type: 'confirm-delete',
      noteId: activeNote.id,
      title: activeNote.title || '未命名笔记',
    })
  }

  const confirmDeleteNote = () => {
    if (!dialog || dialog.type !== 'confirm-delete' || !db) return
    const currentId = dialog.noteId
    const target = db.notes.find((note) => note.id === currentId)
    if (!target) {
      setDialog(null)
      return
    }
    const currentNotebook = target.notebookId
    updateDb((prev) => ({
      ...prev,
      notes: prev.notes.filter((note) => note.id !== currentId),
    }))
    const next = sortNotes(
      db.notes.filter((note) => note.notebookId === currentNotebook && note.id !== currentId),
    )[0]
    setOpenTabs((prev) => prev.filter((id) => id !== currentId))
    setNoteId(next?.id ?? null)
    rememberTab(next?.id ?? null)
    setDialog(null)
  }

  const exportActiveNote = () => {
    if (!activeNote) return
    const blob = new Blob([`# ${activeNote.title}\n\n${activeNote.content}`], {
      type: 'text/markdown;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeNote.title || 'note'}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const openLinkedNote = (href: string) => {
    if (!db) return false
    const file = markdownFileName(href)
    if (!file) return false
    const meta = DOCS.find((doc) => doc.file === file)
    if (!meta) return false
    const matches = db.notes.filter((note) => note.title === meta.title)
    const note =
      matches.find((item) => item.notebookId === notebookId) ?? matches[0] ?? null
    if (!note) return false
    const notebook = db.notebooks.find((item) => item.id === note.notebookId)
    if (!notebook) return false
    selectNote(notebook, note)
    setNotebooksOpen(true)
    return true
  }

  const handleMarkdownLinkClick = (event: MouseEvent<HTMLAnchorElement>, href?: string) => {
    if (!href) return
    if (openLinkedNote(href)) {
      event.preventDefault()
      return
    }
    if (/^https?:\/\//i.test(href)) {
      event.preventDefault()
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    event.preventDefault()
  }

  if (bootError) {
    return (
      <div className="boot-screen">
        <h1>研迹</h1>
        <p className="error">{bootError}</p>
      </div>
    )
  }

  if (!db) {
    return (
      <div className="boot-screen">
        <BrandMark />
        <h1>研迹</h1>
        <p>正在准备你的笔记本…</p>
      </div>
    )
  }

  const shellClass = ['app-shell', notebooksOpen ? '' : 'notebooks-collapsed']
    .filter(Boolean)
    .join(' ')

  return (
    <div className={shellClass}>
      {notebooksOpen || mobileNavOpen ? (
      <aside className={`sidebar${mobileNavOpen ? ' open' : ''}`}>
          <>
            <div className="brand">
              <div className="brand-mark">
                <BrandMark />
                <div className="brand-text">
                  <h1>研迹</h1>
                  <span className="brand-sub">YanJiNotes</span>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn desktop-collapse-btn"
                onClick={() => setNotebooksOpen(false)}
                aria-label="收起笔记本"
              >
                <SidebarToggleIcon filled />
              </button>
            </div>

            <div className="shelf-tabs" role="tablist" aria-label="本子类型">
              {(['learning', 'problem'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={shelf === key}
                  className={`shelf-tab${shelf === key ? ' active' : ''}`}
                  onClick={() => switchShelf(key)}
                >
                  {NOTEBOOK_KIND_LABEL[key]}
                </button>
              ))}
            </div>

            <input
              className="sidebar-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索本子 / 笔记"
            />

            <div className="sidebar-actions-row">
              <button type="button" className="text-add" onClick={openNewNotebookDialog}>
                + 新建{NOTEBOOK_KIND_LABEL[shelf]}
              </button>
              {notebookId && (
                <button type="button" className="text-add" onClick={createNote}>
                  + 笔记
                </button>
              )}
            </div>

            <div className="nav-scroll-wrap">
              <div className="nav-scroll" ref={navScrollRef}>
                {notebookGroups.length === 0 ? (
                  <p className="empty-hint sidebar-empty">还没有{NOTEBOOK_KIND_LABEL[shelf]}。</p>
                ) : (
                  notebookGroups.map((group) => (
                    <section key={group.letter} className="letter-section" data-letter={group.letter}>
                      <div className="letter-header">{group.letter}</div>
                      <ul className="nav-list" aria-label={`${group.letter} 组`}>
                        {group.items.map((nb) => {
                          const expanded = expandedIds.includes(nb.id)
                          const childNotes = notesByNotebook.get(nb.id) ?? []
                          return (
                            <li key={nb.id} className="notebook-block">
                              <div
                                className={`notebook-row${nb.id === notebookId ? ' active' : ''}`}
                              >
                                <button
                                  type="button"
                                  className="expand-btn"
                                  aria-label={expanded ? '收起笔记' : '展开笔记'}
                                  aria-expanded={expanded}
                                  onClick={() => toggleExpanded(nb.id)}
                                >
                                  {expanded ? '▾' : '▸'}
                                </button>
                                <button
                                  type="button"
                                  className="nav-item notebook-title-btn"
                                  title={nb.description}
                                  onClick={() => selectNotebook(nb.id)}
                                >
                                  <span className="nav-title">{nb.title}</span>
                                  <span className="nav-count">{childNotes.length}</span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn add-in-notebook"
                                  title="在本子里新建笔记"
                                  aria-label={`在「${nb.title}」新建笔记`}
                                  onClick={() => {
                                    selectNotebook(nb.id)
                                    const note = emptyNote(nb.id, noteKindForShelf(nb.kind))
                                    updateDb((prev) => ({
                                      ...prev,
                                      notes: [note, ...prev.notes],
                                      notebooks: prev.notebooks.map((item) =>
                                        item.id === nb.id
                                          ? { ...item, updatedAt: note.updatedAt }
                                          : item,
                                      ),
                                    }))
                                    ensureExpanded(nb.id)
                                    setNoteId(note.id)
                                    rememberTab(note.id)
                                    setMode('edit')
                                  }}
                                >
                                  +
                                </button>
                              </div>
                              {expanded && (
                                <ul className="nested-notes">
                                  {childNotes.length === 0 ? (
                                    <li className="nested-empty">暂无笔记</li>
                                  ) : (
                                    childNotes.map((note) => (
                                      <li key={note.id}>
                                        <button
                                          type="button"
                                          className={`nested-note${note.id === noteId ? ' active' : ''}`}
                                          onClick={() => selectNote(nb, note)}
                                        >
                                          <span className="nested-dot" aria-hidden="true" />
                                          <span className="nested-title">
                                            {note.title || '未命名笔记'}
                                          </span>
                                          <span className="nested-meta">
                                            {formatNoteStamp(note.updatedAt)}
                                          </span>
                                        </button>
                                      </li>
                                    ))
                                  )}
                                </ul>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))
                )}
              </div>

              {indexLetters.length > 0 && (
                <div className="letter-index" aria-label="首字母索引">
                  {indexLetters.map((letter) => (
                    <button
                      key={letter}
                      type="button"
                      className={`letter-index-btn${activeIndexLetter === letter ? ' active' : ''}`}
                      onClick={() => jumpToLetter(letter)}
                      onPointerEnter={() => jumpToLetter(letter)}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
      </aside>
      ) : null}

      <div
        className={`backdrop${mobileNavOpen ? ' show' : ''}`}
        onClick={() => setMobileNavOpen(false)}
      />

      <main className="editor-panel">
        <div className="editor-mobile-bar mobile-only">
          <button
            type="button"
            className="ghost-btn"
            onClick={() => {
              setNotebooksOpen(true)
              setMobileNavOpen(true)
            }}
          >
            本子
          </button>
          <span className="editor-mobile-title">
            {activeNotebook?.title ?? NOTEBOOK_KIND_LABEL[shelf]}
          </span>
        </div>

        <div className="tab-bar" role="tablist" aria-label="已打开的笔记">
          {!notebooksOpen && (
            <button
              type="button"
              className="icon-btn desktop-only sidebar-reopen"
              onClick={() => setNotebooksOpen(true)}
              aria-label="展开笔记本"
            >
              <SidebarToggleIcon />
            </button>
          )}
          {openTabs.map((tabId) => {
            const note = db.notes.find((item) => item.id === tabId)
            if (!note) return null
            const title = note.title || '未命名笔记'
            return (
              <div
                key={tabId}
                role="tab"
                aria-selected={tabId === noteId}
                className={`tab${tabId === noteId ? ' active' : ''}`}
              >
                <button type="button" className="tab-open" onClick={() => activateTab(tabId)}>
                  <span className="tab-title">{title}</span>
                </button>
                <button
                  type="button"
                  className="tab-close"
                  aria-label={`关闭「${title}」标签页`}
                  onClick={() => closeTab(tabId)}
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>
        <div className="content-path">
          <nav className="breadcrumb" aria-label="笔记路径">
            {activeNote ? (
              <>
                <span className="breadcrumb-item">{activeNotebook?.title ?? ''}</span>
                <span className="breadcrumb-sep" aria-hidden="true">
                  /
                </span>
                <span className="breadcrumb-current">{activeNote.title || '未命名笔记'}</span>
              </>
            ) : (
              <span className="breadcrumb-current">{activeNotebook?.title || '研迹'}</span>
            )}
          </nav>
        </div>

        {!activeNote ? (
          <div className="empty-editor">
            <h2>{activeNotebook ? '展开本子写一篇' : '从一本学习本开始'}</h2>
            <p>
              {shelf === 'problem'
                ? '问题本里直接展开笔记记录排查过程。'
                : '学习本点开即可展开笔记，不再需要中间列表。'}
            </p>
            <div className="chip-row">
              {activeNotebook ? (
                <button type="button" className="primary-btn" onClick={createNote}>
                  新建笔记
                </button>
              ) : (
                <button type="button" className="primary-btn" onClick={openNewNotebookDialog}>
                  新建{NOTEBOOK_KIND_LABEL[shelf]}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="editor-toolbar">
              <div className="toolbar-left">
                <input
                  className="tags-input"
                  value={activeNote.tags.join(', ')}
                  onChange={(e) =>
                    patchNote({
                      tags: e.target.value
                        .split(',')
                        .map((tag) => tag.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="标签，用逗号分隔"
                />
              </div>
              <div className="toolbar-right">
                {(['edit', 'split', 'preview'] as ViewMode[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip${mode === item ? ' active' : ''}`}
                    onClick={() => setMode(item)}
                  >
                    {item === 'edit' ? '编辑' : item === 'split' ? '分栏' : '预览'}
                  </button>
                ))}
                <button type="button" className="ghost-btn" onClick={exportActiveNote}>
                  导出
                </button>
                <button type="button" className="danger-btn" onClick={deleteNote}>
                  删除
                </button>
              </div>
            </div>

            <input
              className="title-input"
              value={activeNote.title}
              onChange={(e) => patchNote({ title: e.target.value })}
              placeholder="笔记标题"
            />

            <div className={`editor-body mode-${mode}`}>
              {(mode === 'edit' || mode === 'split') && (
                <div className="pane">
                  {mode === 'split' && <div className="pane-label">编辑（Markdown 原文）</div>}
                  <textarea
                    className="md-input"
                    value={activeNote.content}
                    onChange={(e) => patchNote({ content: e.target.value })}
                    placeholder="支持 Markdown。问题记录可写清现象、环境、排查与结论。"
                    spellCheck={false}
                  />
                </div>
              )}
              {(mode === 'preview' || mode === 'split') && (
                <div className="pane">
                  {mode === 'split' && <div className="pane-label">预览（渲染结果）</div>}
                  <div className="markdown preview-pane">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ href, children, ...props }) => (
                          <a
                            {...props}
                            href={href}
                            onClick={(event) => handleMarkdownLinkClick(event, href)}
                          >
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {activeNote.content || '_暂无内容_'}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {dialog && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onClick={() => setDialog(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDialog(null)
          }}
        >
          <div
            className="dialog-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            {dialog.type === 'new-notebook' ? (
              <>
                <h2 id="dialog-title">新建{NOTEBOOK_KIND_LABEL[dialog.kind]}</h2>
                <p className="dialog-copy">学习本放路线与专题；问题本放排查与复盘。</p>
                <label className="dialog-field">
                  <span>类型</span>
                  <select
                    value={dialog.kind}
                    onChange={(e) =>
                      setDialog({ ...dialog, kind: e.target.value as NotebookKind })
                    }
                  >
                    <option value="learning">学习本</option>
                    <option value="problem">问题本</option>
                  </select>
                </label>
                <label className="dialog-field">
                  <span>名称</span>
                  <input
                    autoFocus
                    value={dialog.title}
                    onChange={(e) => setDialog({ ...dialog, title: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitNewNotebook()
                    }}
                    placeholder={dialog.kind === 'problem' ? '例如：标定现场问题' : '例如：相机标定'}
                  />
                </label>
                <label className="dialog-field">
                  <span>简介</span>
                  <input
                    value={dialog.description}
                    onChange={(e) => setDialog({ ...dialog, description: e.target.value })}
                    placeholder="可选，写一两句用途"
                  />
                </label>
                <div className="dialog-actions">
                  <button type="button" className="ghost-btn" onClick={() => setDialog(null)}>
                    取消
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={submitNewNotebook}
                    disabled={!dialog.title.trim()}
                  >
                    创建
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id="dialog-title">删除笔记</h2>
                <p className="dialog-copy">确定删除「{dialog.title}」？此操作不可撤销。</p>
                <div className="dialog-actions">
                  <button type="button" className="ghost-btn" onClick={() => setDialog(null)}>
                    取消
                  </button>
                  <button type="button" className="danger-btn" onClick={confirmDeleteNote}>
                    删除
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
