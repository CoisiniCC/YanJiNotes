import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { DOCS } from './content'
import { buildSeedDatabase } from './seed'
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
      <rect width="64" height="64" rx="14" fill="#071B19" />
      <path
        d="M18 40c8-18 20-24 28-24"
        stroke="#E8F2A0"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="22" cy="42" r="5" fill="#3DB8A0" />
      <circle cx="40" cy="28" r="4" fill="#E8F2A0" />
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

  useEffect(() => {
    let cancelled = false
    const existing = loadDatabase()
    if (existing) {
      setDb(existing)
      setNotebookId(existing.notebooks[0]?.id ?? null)
      const firstNote = existing.notes.find((n) => n.notebookId === existing.notebooks[0]?.id)
      setNoteId(firstNote?.id ?? null)
      return
    }

    buildSeedDatabase()
      .then((seed) => {
        if (cancelled) return
        saveDatabase(seed)
        setDb(seed)
        setNotebookId(seed.notebooks[0]?.id ?? null)
        setNoteId(seed.notes[0]?.id ?? null)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setBootError(error instanceof Error ? error.message : '初始化失败')
        }
      })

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
                <div>
                  <p className="brand-kicker">Study & Project Notes</p>
                  <h1>研迹</h1>
                </div>
              </div>
              <p className="brand-copy">学习笔记、项目问题、主题资料，都收在本地笔记本里。</p>
            </div>

            <div className="sidebar-actions">
              <button type="button" className="primary-btn" onClick={openNewNotebookDialog}>
                新建笔记本
              </button>
              <button
                type="button"
                className="ghost-btn desktop-collapse-btn"
                onClick={() => setNotebooksOpen(false)}
              >
                收起本子
              </button>
            </div>

            <div className="section-label">笔记本</div>
            <ul className="nav-list">
              {notebooks.map((nb) => {
                const count = db.notes.filter((n) => n.notebookId === nb.id).length
                return (
                  <li key={nb.id}>
                    <button
                      type="button"
                      className={`nav-item${nb.id === notebookId ? ' active' : ''}`}
                      onClick={() => {
                        selectNotebook(nb.id)
                        setMobileNavOpen(false)
                      }}
                    >
                      <span className="nav-title">{nb.title}</span>
                      <span className="nav-subtitle">
                        {count} 篇 · {nb.description}
                      </span>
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
              <div>
                <p className="eyebrow">{activeNotebook?.title ?? '未选择'}</p>
                <h2>笔记列表</h2>
              </div>
              <button type="button" className="ghost-btn" onClick={() => setListOpen(false)}>
                收起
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
              <div className="chip-row">
                <button type="button" className="soft-btn" onClick={() => createNote('learning')}>
                  + 学习笔记
                </button>
                <button type="button" className="soft-btn" onClick={() => createNote('problem')}>
                  + 问题记录
                </button>
                <button type="button" className="soft-btn" onClick={() => createNote('general')}>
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
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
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
