import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { DOCS } from './content'
import { buildSeedDatabase, mergeSeedInto } from './seed'
import { createId, loadDatabase, nowIso, saveDatabase } from './storage'
import { KIND_LABEL, type Note, type NoteKind, type Notebook, type NotesDatabase } from './types'
import './index.css'

type ViewMode = 'edit' | 'preview' | 'split'

type DialogState =
  | null
  | { type: 'new-notebook'; title: string; description: string }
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

function emptyNote(notebookId: string, kind: NoteKind = 'general'): Note {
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

function matchesQuery(note: Note, q: string): boolean {
  if (!q) return true
  return (
    note.title.toLowerCase().includes(q) ||
    note.content.toLowerCase().includes(q) ||
    note.tags.some((tag) => tag.toLowerCase().includes(q))
  )
}

export default function App() {
  const [db, setDb] = useState<NotesDatabase | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [notebookId, setNotebookId] = useState<string | null>(null)
  const [noteId, setNoteId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | NoteKind>('all')
  const [mode, setMode] = useState<ViewMode>('preview')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [collapsedWhileFilter, setCollapsedWhileFilter] = useState<Set<string>>(new Set())
  const [openTabs, setOpenTabs] = useState<string[]>([])
  const [dialog, setDialog] = useState<DialogState>(null)
  const [draggingNotebookId, setDraggingNotebookId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const dropIndexRef = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const existing = loadDatabase()

    const openDatabase = (
      data: NotesDatabase,
      notebookIdToOpen: string | null,
      noteIdToOpen: string | null,
    ) => {
      if (cancelled) return
      setDb(data)
      if (notebookIdToOpen) {
        setNotebookId(notebookIdToOpen)
        setNoteId(noteIdToOpen)
        setOpenTabs(noteIdToOpen ? [noteIdToOpen] : [])
        setExpandedIds(new Set([notebookIdToOpen]))
        setMode('preview')
        return
      }
      const firstNotebook = data.notebooks[0]?.id ?? null
      setNotebookId(firstNotebook)
      setExpandedIds(firstNotebook ? new Set([firstNotebook]) : new Set())
      const firstNote = data.notes.find((note) => note.notebookId === firstNotebook)
      setNoteId(firstNote?.id ?? null)
      setOpenTabs(firstNote ? [firstNote.id] : [])
    }

    if (existing) {
      mergeSeedInto(existing)
        .then((result) => {
          openDatabase(
            result.db,
            result.changed ? result.focusNotebookId : null,
            result.changed ? result.focusNoteId : null,
          )
        })
        .catch(() => {
          openDatabase(existing, null, null)
        })
    } else {
      buildSeedDatabase()
        .then((seed) => {
          if (cancelled) return
          saveDatabase(seed)
          openDatabase(seed, null, null)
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
  const activeNote = db?.notes.find((n) => n.id === noteId) ?? null
  const activeNotebook = notebooks.find((nb) => nb.id === activeNote?.notebookId) ?? null

  const q = query.trim().toLowerCase()
  const filterActive = q.length > 0 || kindFilter !== 'all'

  const notesForNotebook = useMemo(() => {
    return (nbId: string) => {
      if (!db) return []
      return db.notes
        .filter((note) => note.notebookId === nbId)
        .filter((note) => (kindFilter === 'all' ? true : note.kind === kindFilter))
        .filter((note) => matchesQuery(note, q))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    }
  }, [db, kindFilter, q])

  const matchedNotebookIds = useMemo(() => {
    if (!db || !filterActive) return new Set<string>()
    const ids = new Set<string>()
    db.notes.forEach((note) => {
      if (kindFilter !== 'all' && note.kind !== kindFilter) return
      if (!matchesQuery(note, q)) return
      ids.add(note.notebookId)
    })
    return ids
  }, [db, filterActive, kindFilter, q])

  const resetFilterCollapse = () => setCollapsedWhileFilter(new Set())

  const isExpanded = (id: string) => {
    if (collapsedWhileFilter.has(id)) return false
    if (expandedIds.has(id)) return true
    return filterActive && matchedNotebookIds.has(id)
  }

  const expandNotebook = (id: string) => {
    setExpandedIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
    setCollapsedWhileFilter((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const openTab = (id: string) => {
    setOpenTabs((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setNoteId(id)
  }

  const closeTab = (id: string) => {
    setOpenTabs((prev) => {
      const index = prev.indexOf(id)
      if (index < 0) return prev
      const next = prev.filter((tabId) => tabId !== id)
      if (id === noteId) {
        const fallback = next[index] ?? next[index - 1] ?? null
        setNoteId(fallback)
      }
      return next
    })
  }

  const updateDb = (updater: (prev: NotesDatabase) => NotesDatabase) => {
    setDb((prev) => (prev ? updater(prev) : prev))
  }

  const moveNotebook = (id: string, toIndex: number) => {
    updateDb((prev) => {
      const from = prev.notebooks.findIndex((item) => item.id === id)
      if (from < 0 || toIndex < 0 || toIndex > prev.notebooks.length) return prev
      const next = [...prev.notebooks]
      const [item] = next.splice(from, 1)
      const insertAt = Math.max(0, Math.min(toIndex > from ? toIndex - 1 : toIndex, next.length))
      next.splice(insertAt, 0, item)
      if (next.every((notebook, index) => notebook.id === prev.notebooks[index]?.id)) return prev
      return { ...prev, notebooks: next }
    })
  }

  const notebookDropIndex = (clientY: number) => {
    const rows = [...document.querySelectorAll<HTMLElement>('[data-notebook-id]')]
    for (let index = 0; index < rows.length; index += 1) {
      const rect = rows[index].getBoundingClientRect()
      if (clientY < rect.top + rect.height / 2) return index
    }
    return rows.length
  }

  const beginNotebookDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0) return
    event.currentTarget.focus()
    event.preventDefault()
    const startY = event.clientY
    let dragging = false
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.abs(ev.clientY - startY) < 4) return
      dragging = true
      const index = notebookDropIndex(ev.clientY)
      dropIndexRef.current = index
      setDraggingNotebookId(id)
      setDropIndex(index)
      document.body.classList.add('is-sorting')
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      document.body.classList.remove('is-sorting')
      if (dragging && dropIndexRef.current !== null) moveNotebook(id, dropIndexRef.current)
      dropIndexRef.current = null
      setDraggingNotebookId(null)
      setDropIndex(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
  }

  const toggleNotebook = (id: string) => {
    setNotebookId(id)
    const expanded = isExpanded(id)
    if (expanded) {
      setExpandedIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
      if (filterActive && matchedNotebookIds.has(id)) {
        setCollapsedWhileFilter((prev) => {
          const next = new Set(prev)
          next.add(id)
          return next
        })
      }
      return
    }
    expandNotebook(id)
  }

  const openNewNotebookDialog = () => {
    setDialog({ type: 'new-notebook', title: '新主题', description: '自定义主题笔记本' })
  }

  const submitNewNotebook = () => {
    if (!dialog || dialog.type !== 'new-notebook' || !db) return
    const title = dialog.title.trim()
    if (!title) return
    const stamp = nowIso()
    const notebook: Notebook = {
      id: createId('nb'),
      title,
      description: dialog.description.trim() || '自定义主题笔记本',
      createdAt: stamp,
      updatedAt: stamp,
    }
    updateDb((prev) => ({
      ...prev,
      notebooks: [notebook, ...prev.notebooks],
    }))
    setNotebookId(notebook.id)
    setNoteId(null)
    setExpandedIds((prev) => new Set(prev).add(notebook.id))
    setSidebarOpen(true)
    setDialog(null)
  }

  const createNote = (targetNotebookId: string, kind: NoteKind) => {
    if (!targetNotebookId) return
    const note = emptyNote(targetNotebookId, kind)
    updateDb((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
      notebooks: prev.notebooks.map((nb) =>
        nb.id === targetNotebookId ? { ...nb, updatedAt: note.updatedAt } : nb,
      ),
    }))
    setNotebookId(targetNotebookId)
    openTab(note.id)
    setExpandedIds((prev) => new Set(prev).add(targetNotebookId))
    setMode('edit')
    setMobileSidebarOpen(false)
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
    updateDb((prev) => ({
      ...prev,
      notes: prev.notes.filter((note) => note.id !== currentId),
    }))
    closeTab(currentId)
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
    setNotebookId(note.notebookId)
    openTab(note.id)
    setExpandedIds((prev) => new Set(prev).add(note.notebookId))
    setSidebarOpen(true)
    setMobileSidebarOpen(false)
    setMode('preview')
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
    // Relative / unknown links must not navigate the whole app away.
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

  const shellClass = ['app-shell', sidebarOpen ? '' : 'sidebar-collapsed'].filter(Boolean).join(' ')
  const showSidebarContent = sidebarOpen || mobileSidebarOpen
  const defaultTargetNotebookId = notebookId ?? notebooks[0]?.id ?? null

  const toolbarRight = activeNote ? (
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
  ) : null

  return (
    <div className={shellClass}>
      <aside className={`sidebar${mobileSidebarOpen ? ' open' : ''}${sidebarOpen ? '' : ' collapsed'}`}>
        {showSidebarContent ? (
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
                onClick={() => setSidebarOpen(false)}
                aria-label="收起侧栏"
              >
                <SidebarToggleIcon filled />
              </button>
            </div>

            <div className="sidebar-filters">
              <div className="search-field">
                <span className="search-icon" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    resetFilterCollapse()
                  }}
                  placeholder="搜索任意关键字"
                />
              </div>
              <div className="chip-row">
                {(['all', 'learning', 'problem', 'general'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`chip${kindFilter === key ? ' active' : ''}`}
                    onClick={() => {
                      setKindFilter(key)
                      resetFilterCollapse()
                    }}
                  >
                    {key === 'all' ? '全部' : KIND_LABEL[key]}
                  </button>
                ))}
              </div>
            </div>

            <div className="sidebar-actions">
              <button type="button" className="text-add sidebar-new" onClick={openNewNotebookDialog}>
                + 新建笔记本
              </button>
              <button
                type="button"
                className="text-add sidebar-new-note"
                disabled={!defaultTargetNotebookId}
                onClick={() => defaultTargetNotebookId && createNote(defaultTargetNotebookId, 'general')}
              >
                + 新建笔记
              </button>
            </div>

            <div className="tree" aria-label="笔记本与笔记">
              {notebooks.length === 0 && (
                <p className="empty-hint">还没有笔记本，先新建一个吧。</p>
              )}
              {notebooks.map((nb, index) => {
                const expanded = isExpanded(nb.id)
                const notes = notesForNotebook(nb.id)
                const dropBefore = draggingNotebookId !== null && dropIndex === index
                const dropAfter =
                  draggingNotebookId !== null &&
                  dropIndex === notebooks.length &&
                  index === notebooks.length - 1
                return (
                  <div key={nb.id} className="tree-group" data-notebook-id={nb.id}>
                    <div
                      className={[
                        'nav-row',
                        nb.id === draggingNotebookId ? 'dragging' : '',
                        dropBefore ? 'drop-before' : '',
                        dropAfter ? 'drop-after' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <button
                        type="button"
                        className="drag-handle"
                        aria-label={`拖动「${nb.title}」调整顺序`}
                        title="拖动排序，或用上下方向键"
                        onPointerDown={(event) => beginNotebookDrag(event, nb.id)}
                        onKeyDown={(event) => {
                          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                          event.preventDefault()
                          const delta = event.key === 'ArrowUp' ? -1 : 1
                          const current = notebooks.findIndex((item) => item.id === nb.id)
                          if (current < 0) return
                          if (delta < 0 && current === 0) return
                          if (delta > 0 && current === notebooks.length - 1) return
                          moveNotebook(nb.id, delta < 0 ? current - 1 : current + 2)
                        }}
                      >
                        <span aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={[
                          'tree-notebook',
                          nb.id === notebookId ? 'current' : '',
                          expanded ? 'expanded' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        title={nb.description}
                        aria-expanded={expanded}
                        onClick={() => toggleNotebook(nb.id)}
                      >
                        <span className="disclosure" aria-hidden="true" />
                        <span className="tree-notebook-title">{nb.title}</span>
                        <span className="tree-notebook-count">{notes.length}</span>
                      </button>
                    </div>

                    {expanded && (
                      <div className="tree-children">
                        <div className="chip-row quiet-actions tree-quick-add">
                          <button
                            type="button"
                            className="text-add"
                            onClick={() => createNote(nb.id, 'learning')}
                          >
                            + 学习
                          </button>
                          <button
                            type="button"
                            className="text-add"
                            onClick={() => createNote(nb.id, 'problem')}
                          >
                            + 问题
                          </button>
                          <button
                            type="button"
                            className="text-add"
                            onClick={() => createNote(nb.id, 'general')}
                          >
                            + 随记
                          </button>
                        </div>
                        {notes.length === 0 ? (
                          <p className="empty-hint">没有匹配的笔记</p>
                        ) : (
                          <ul className="tree-notes">
                            {notes.map((note) => (
                              <li key={note.id}>
                                <button
                                  type="button"
                                  className={`note-item tree-note${note.id === noteId ? ' active' : ''}`}
                                  onClick={() => {
                                    openTab(note.id)
                                    setNotebookId(nb.id)
                                    expandNotebook(nb.id)
                                    setMobileSidebarOpen(false)
                                  }}
                                >
                                  <span className={`kind-pill kind-${note.kind}`}>
                                    {KIND_LABEL[note.kind]}
                                  </span>
                                  <span className="note-item-title">
                                    {note.title || '未命名笔记'}
                                  </span>
                                  <span className="note-item-meta">
                                    {new Date(note.updatedAt).toLocaleString('zh-CN', {
                                      month: 'numeric',
                                      day: 'numeric',
                                    })}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="collapse-rail" aria-label="侧栏已收起">
            <button
              type="button"
              className="icon-btn"
              aria-label="展开侧栏"
              onClick={() => setSidebarOpen(true)}
            >
              <SidebarToggleIcon />
            </button>
          </div>
        )}
      </aside>

      <div
        className={`backdrop${mobileSidebarOpen ? ' show' : ''}`}
        onClick={() => setMobileSidebarOpen(false)}
      />

      <main className="content-panel">
        {openTabs.length > 0 && (
          <div className="tab-bar" role="tablist" aria-label="已打开的笔记">
            {openTabs.map((tabId) => {
              const note = db.notes.find((n) => n.id === tabId)
              if (!note) return null
              return (
                <div
                  key={tabId}
                  role="tab"
                  aria-selected={tabId === noteId}
                  className={`tab${tabId === noteId ? ' active' : ''}`}
                >
                  <button type="button" className="tab-open" onClick={() => openTab(tabId)}>
                    <span className={`kind-pill kind-${note.kind}`}>{KIND_LABEL[note.kind]}</span>
                    <span className="tab-title">{note.title || '未命名笔记'}</span>
                  </button>
                  <button
                    type="button"
                    className="tab-close"
                    aria-label={`关闭「${note.title || '未命名笔记'}」标签页`}
                    onClick={(e) => {
                      e.stopPropagation()
                      closeTab(tabId)
                    }}
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
        )}
        <div className="content-path">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="打开侧栏"
          >
            ☰
          </button>
          {activeNote ? (
            <nav className="breadcrumb" aria-label="笔记路径">
              <span className="breadcrumb-item">{activeNotebook?.title ?? ''}</span>
              <span className="breadcrumb-sep" aria-hidden="true">
                /
              </span>
              <span className="breadcrumb-current">{activeNote.title || '未命名笔记'}</span>
            </nav>
          ) : (
            <nav className="breadcrumb" aria-label="笔记路径">
              <span className="breadcrumb-current">研迹</span>
            </nav>
          )}
          {toolbarRight}
        </div>

        {!activeNote ? (
          <div className="empty-editor">
            <h2>从一篇笔记开始</h2>
            <p>把手眼标定、其他学习主题，以及项目里踩过的坑都记进来。</p>
            <div className="chip-row">
              <button
                type="button"
                className="primary-btn"
                disabled={!defaultTargetNotebookId}
                onClick={() => defaultTargetNotebookId && createNote(defaultTargetNotebookId, 'learning')}
              >
                写学习笔记
              </button>
              <button
                type="button"
                className="soft-btn"
                disabled={!defaultTargetNotebookId}
                onClick={() => defaultTargetNotebookId && createNote(defaultTargetNotebookId, 'problem')}
              >
                记一个问题
              </button>
            </div>
          </div>
        ) : (
          <>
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
                <h2 id="dialog-title">新建笔记本</h2>
                <p className="dialog-copy">给本子起个名字，方便以后按主题归类笔记。</p>
                <label className="dialog-field">
                  <span>名称</span>
                  <input
                    autoFocus
                    value={dialog.title}
                    onChange={(e) =>
                      setDialog({ ...dialog, title: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitNewNotebook()
                    }}
                    placeholder="例如：相机标定"
                  />
                </label>
                <label className="dialog-field">
                  <span>简介</span>
                  <input
                    value={dialog.description}
                    onChange={(e) =>
                      setDialog({ ...dialog, description: e.target.value })
                    }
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
                <p className="dialog-copy">
                  确定删除「{dialog.title}」？此操作不可撤销。
                </p>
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
