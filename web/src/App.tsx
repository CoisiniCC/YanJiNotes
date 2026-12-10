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

export default function App() {
  const [db, setDb] = useState<NotesDatabase | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [notebookId, setNotebookId] = useState<string | null>(null)
  const [noteId, setNoteId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | NoteKind>('all')
  const [mode, setMode] = useState<ViewMode>('preview')
  const [notebooksOpen, setNotebooksOpen] = useState(true)
  const [listOpen, setListOpen] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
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
        setMode('preview')
        return
      }
      const firstNotebook = data.notebooks[0]?.id ?? null
      setNotebookId(firstNotebook)
      const firstNote = data.notes.find((note) => note.notebookId === firstNotebook)
      setNoteId(firstNote?.id ?? null)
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
  const activeNotebook = notebooks.find((n) => n.id === notebookId) ?? null

  const visibleNotes = useMemo(() => {
    if (!db || !notebookId) return []
    const q = query.trim().toLowerCase()
    return db.notes
      .filter((note) => note.notebookId === notebookId)
      .filter((note) => (kindFilter === 'all' ? true : note.kind === kindFilter))
      .filter((note) => {
        if (!q) return true
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((tag) => tag.toLowerCase().includes(q))
        )
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [db, notebookId, query, kindFilter])

  const activeNote = db?.notes.find((n) => n.id === noteId) ?? null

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

  const selectNotebook = (id: string) => {
    setNotebookId(id)
    setMobileNavOpen(false)
    if (!db) return
    const first = db.notes
      .filter((n) => n.notebookId === id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
    setNoteId(first?.id ?? null)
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
    setListOpen(true)
    setNotebooksOpen(true)
    setDialog(null)
  }

  const createNote = (kind: NoteKind) => {
    if (!notebookId) return
    const note = emptyNote(notebookId, kind)
    updateDb((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
      notebooks: prev.notebooks.map((nb) =>
        nb.id === notebookId ? { ...nb, updatedAt: note.updatedAt } : nb,
      ),
    }))
    setNoteId(note.id)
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
    const next = db.notes
      .filter((note) => note.notebookId === currentNotebook && note.id !== currentId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
    setNoteId(next?.id ?? null)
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
    setNoteId(note.id)
    setListOpen(true)
    setNotebooksOpen(true)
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

  const shellClass = [
    'app-shell',
    notebooksOpen ? '' : 'notebooks-collapsed',
    listOpen ? '' : 'list-collapsed',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={shellClass}>
      <aside className={`sidebar${mobileNavOpen ? ' open' : ''}${notebooksOpen ? '' : ' collapsed'}`}>
        {notebooksOpen ? (
          <>
            <div className="brand">
              <div className="brand-mark">
                <BrandMark />
                <h1>研迹</h1>
              </div>
              <button
                type="button"
                className="icon-btn desktop-collapse-btn"
                onClick={() => setNotebooksOpen(false)}
                aria-label="收起笔记本"
              >
                ‹
              </button>
            </div>

            <button type="button" className="text-add" onClick={openNewNotebookDialog}>
              + 新建笔记本
            </button>

            <div className="section-label">拖动排序</div>
            <ul className="nav-list" aria-label="笔记本">
              {notebooks.map((nb, index) => {
                const count = db.notes.filter((n) => n.notebookId === nb.id).length
                const dropBefore = draggingNotebookId !== null && dropIndex === index
                const dropAfter =
                  draggingNotebookId !== null &&
                  dropIndex === notebooks.length &&
                  index === notebooks.length - 1
                return (
                  <li
                    key={nb.id}
                    data-notebook-id={nb.id}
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
                      className={`nav-item${nb.id === notebookId ? ' active' : ''}`}
                      title={nb.description}
                      onClick={() => {
                        selectNotebook(nb.id)
                        setMobileNavOpen(false)
                      }}
                    >
                      <span className="nav-title">{nb.title}</span>
                      <span className="nav-count">{count}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <div className="collapse-rail" aria-label="笔记本栏已收起">
            <button
              type="button"
              className="rail-btn"
              title="展开笔记本"
              onClick={() => setNotebooksOpen(true)}
            >
              <span className="rail-icon" aria-hidden="true">
                本
              </span>
              <span className="rail-text">展开本子</span>
            </button>
          </div>
        )}
      </aside>

      <div
        className={`backdrop${mobileNavOpen ? ' show' : ''}`}
        onClick={() => setMobileNavOpen(false)}
      />

      <section className={`note-list-panel${listOpen ? '' : ' collapsed'}`}>
        {listOpen ? (
          <>
            <div className="panel-header">
              <button
                type="button"
                className="ghost-btn mobile-only"
                onClick={() => {
                  setNotebooksOpen(true)
                  setMobileNavOpen(true)
                }}
              >
                本子
              </button>
              <h2>{activeNotebook?.title ?? '笔记'}</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setListOpen(false)}
                aria-label="收起列表"
              >
                ‹
              </button>
            </div>

            <div className="filters">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题 / 正文 / 标签"
              />
              <div className="chip-row">
                {(['all', 'learning', 'problem', 'general'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`chip${kindFilter === key ? ' active' : ''}`}
                    onClick={() => setKindFilter(key)}
                  >
                    {key === 'all' ? '全部' : KIND_LABEL[key]}
                  </button>
                ))}
              </div>
              <div className="chip-row quiet-actions">
                <button type="button" className="text-add" onClick={() => createNote('learning')}>
                  + 学习
                </button>
                <button type="button" className="text-add" onClick={() => createNote('problem')}>
                  + 问题
                </button>
                <button type="button" className="text-add" onClick={() => createNote('general')}>
                  + 随记
                </button>
              </div>
            </div>

            <ul className="note-list">
              {visibleNotes.length === 0 && (
                <li className="empty-hint">这个本子还没有匹配的笔记，先新建一篇吧。</li>
              )}
              {visibleNotes.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    className={`note-item${note.id === noteId ? ' active' : ''}`}
                    onClick={() => setNoteId(note.id)}
                  >
                    <span className={`kind-pill kind-${note.kind}`}>{KIND_LABEL[note.kind]}</span>
                    <span className="note-item-title">{note.title || '未命名笔记'}</span>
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
          </>
        ) : (
          <div className="collapse-rail light" aria-label="笔记列表已收起">
            <button
              type="button"
              className="rail-btn"
              title="展开笔记列表"
              onClick={() => setListOpen(true)}
            >
              <span className="rail-icon" aria-hidden="true">
                列
              </span>
              <span className="rail-text">展开列表</span>
            </button>
          </div>
        )}
      </section>

      <main className="editor-panel">
        {!activeNote ? (
          <div className="empty-editor">
            <h2>从一篇笔记开始</h2>
            <p>把手眼标定、其他学习主题，以及项目里踩过的坑都记进来。</p>
            <div className="chip-row">
              <button type="button" className="primary-btn" onClick={() => createNote('learning')}>
                写学习笔记
              </button>
              <button type="button" className="soft-btn" onClick={() => createNote('problem')}>
                记一个问题
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="editor-toolbar">
              <div className="toolbar-left">
                {(!notebooksOpen || !listOpen) && (
                  <div className="chip-row reopen-row">
                    {!notebooksOpen && (
                      <button
                        type="button"
                        className="soft-btn desktop-only"
                        onClick={() => setNotebooksOpen(true)}
                      >
                        展开本子
                      </button>
                    )}
                    {!listOpen && (
                      <button type="button" className="soft-btn" onClick={() => setListOpen(true)}>
                        展开列表
                      </button>
                    )}
                  </div>
                )}
                <select
                  value={activeNote.kind}
                  onChange={(e) => patchNote({ kind: e.target.value as NoteKind })}
                >
                  <option value="learning">学习</option>
                  <option value="problem">问题</option>
                  <option value="general">随记</option>
                </select>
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
