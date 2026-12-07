import { useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import { DOCS, type DocMeta } from './content'
import './index.css'

function resolveDocFromHref(href: string | undefined): DocMeta | null {
  if (!href) return null
  const cleaned = href.split('#')[0].split('?')[0]
  const filename = cleaned.split('/').pop() ?? ''
  if (!filename.endsWith('.md')) return null

  const aliases: Record<string, string> = {
    'README.md': '00-总览.md',
  }
  const target = aliases[filename] ?? filename
  return DOCS.find((doc) => doc.file === target) ?? null
}

function BrandMark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#071B19" />
      <path
        d="M14 40 L32 16 L50 40"
        stroke="#E8F2A0"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="42" r="6" fill="#3DB8A0" />
      <circle cx="32" cy="42" r="2.5" fill="#071B19" />
    </svg>
  )
}

export default function App() {
  const [activeId, setActiveId] = useState(DOCS[0].id)
  const [markdown, setMarkdown] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [navOpen, setNavOpen] = useState(false)

  const activeDoc = useMemo(
    () => DOCS.find((doc) => doc.id === activeId) ?? DOCS[0],
    [activeId],
  )
  const activeIndex = DOCS.findIndex((doc) => doc.id === activeDoc.id)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    fetch(`/content/${encodeURIComponent(activeDoc.file)}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`无法加载 ${activeDoc.file}`)
        }
        return response.text()
      })
      .then((text) => {
        if (!cancelled) {
          setMarkdown(text)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '加载失败')
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [activeDoc])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [activeDoc.id])

  const openDoc = (id: string) => {
    setActiveId(id)
    setNavOpen(false)
  }

  return (
    <div className="app-shell">
      <div
        className={`backdrop${navOpen ? ' show' : ''}`}
        onClick={() => setNavOpen(false)}
      />

      <aside className={`sidebar${navOpen ? ' open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <BrandMark />
            <p className="brand-kicker">Hand-Eye Notes</p>
          </div>
          <h1>手眼标定</h1>
          <p>面向初学者的机器人手眼标定笔记：构型、相机类型与 ArUco 选型。</p>
        </div>

        <ul className="nav-list">
          {DOCS.map((doc, index) => (
            <li key={doc.id}>
              <button
                type="button"
                className={`nav-item${doc.id === activeDoc.id ? ' active' : ''}`}
                onClick={() => openDoc(doc.id)}
              >
                <span className="nav-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="nav-title">{doc.title}</span>
                <span className="nav-subtitle">{doc.subtitle}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="main">
        <div className="topbar">
          <button
            type="button"
            className="menu-btn"
            onClick={() => setNavOpen((open) => !open)}
          >
            目录
          </button>
          <div className="progress-chip">
            {activeIndex + 1} / {DOCS.length}
          </div>
        </div>

        <article className="article-card">
          <header className="article-header">
            <p className="eyebrow">第 {activeIndex + 1} 篇</p>
            <h2>{activeDoc.title}</h2>
            <p>{activeDoc.subtitle}</p>
          </header>

          {loading && <div className="state-block">正在加载文档…</div>}
          {error && <div className="state-block error">{error}</div>}

          {!loading && !error && (
            <div className="markdown">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeSlug]}
                components={{
                  a: ({ href, children, ...props }) => {
                    const linkedDoc = resolveDocFromHref(href)
                    if (linkedDoc) {
                      return (
                        <a
                          href={`#${linkedDoc.id}`}
                          onClick={(event) => {
                            event.preventDefault()
                            openDoc(linkedDoc.id)
                          }}
                          {...props}
                        >
                          {children}
                        </a>
                      )
                    }
                    return (
                      <a href={href} target="_blank" rel="noreferrer" {...props}>
                        {children}
                      </a>
                    )
                  },
                }}
              >
                {markdown}
              </ReactMarkdown>
            </div>
          )}
        </article>

        <div className="pager">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => openDoc(DOCS[activeIndex - 1].id)}
          >
            <span className="label">上一篇</span>
            {activeIndex > 0 ? DOCS[activeIndex - 1].title : '已经是第一篇'}
          </button>
          <button
            type="button"
            className="next"
            disabled={activeIndex >= DOCS.length - 1}
            onClick={() => openDoc(DOCS[activeIndex + 1].id)}
          >
            <span className="label">下一篇</span>
            {activeIndex < DOCS.length - 1
              ? DOCS[activeIndex + 1].title
              : '已经是最后一篇'}
          </button>
        </div>
      </main>
    </div>
  )
}
