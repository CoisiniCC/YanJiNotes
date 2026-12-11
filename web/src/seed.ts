import { HAND_EYE_DOCS, VISION_DOCS, type DocMeta } from './content'
import { createId, nowIso } from './storage'
import type { Note, Notebook, NotebookKind, NotesDatabase } from './types'

const rawByPath = import.meta.glob(['../../docs/*.md', '!../../docs/启用-github-ship-MCP.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

type NotebookSeed = {
  title: string
  description: string
  kind: NotebookKind
  docs: DocMeta[]
  tag: string
}

const GITHUB_PROBLEM_TITLE = 'GitHub 连接与推送失败'
const GITHUB_PROBLEM_BODY = `## 现象

本机网页已登录 GitHub，\`gh auth login\` 浏览器页也显示 You're all set，但：

- \`gh auth status\` 仍是 You are not logged into any GitHub hosts
- \`git push origin HEAD\` 失败：读不到 Username，或 Connection was reset / 超时
- 终端报错 \`invalid character '<' looking for beginning of value\`（期望 JSON，实际拿到 HTML）

本地提交曾卡在 \`ahead 1\`，内容后来通过 Cursor 的 GitHub MCP（\`push_files\`）分批推到远程。

## 环境

- 仓库：\`CoisiniCC/hand-eye-notes\`
- GitHub CLI：\`D:\\Program Files\\GitHub CLI\\gh.exe\`
- Remote：\`https://github.com/CoisiniCC/hand-eye-notes.git\`
- MCP：\`github-ship\`（GH_TOKEN）与官方 \`github\` 插件
- 本机 Agent 终端访问 \`api.github.com\` 常超时或被重置

## 排查过程

1. 网页登录 ≠ 本机 \`gh\` / \`git\` 凭据；\`~/.config/gh/hosts.yml\` 未生成时 CLI 仍算未登录
2. 设备码网页成功后，\`gh\` 换 token 失败（网络返回 HTML）
3. 对齐 \`github-ship\` 与 \`github\` 的 Token 后，官方 GitHub MCP 可 \`get_me\` 识别 \`CoisiniCC\`
4. 本机 \`git push\` / \`git fetch\` 仍因网络失败；改用 GitHub MCP \`push_files\` 推送成功

## 结论

- 推送优先走可用的 GitHub MCP；本机 Git 需网络恢复后再 \`git fetch\` + \`git reset --hard origin/main\` 对齐
- Token 曾写入本机 MCP 配置，建议在 GitHub 轮换新 Token，且不要把 Token 发到聊天里
- 官方 \`github\` 插件 Token 异常时，对照 \`github-ship\` 的 JSON 同步，并重启 Cursor
`

const NOTEBOOK_SEEDS: NotebookSeed[] = [
  {
    title: '工业视觉学习路线',
    description: '从零到现场：成像、传统算法、测量定位、深度学习边界和三条实战。',
    kind: 'learning',
    docs: VISION_DOCS,
    tag: '工业视觉',
  },
  {
    title: '机器人手眼标定',
    description: '初学手眼标定的系统笔记：构型、2D/3D 相机、ArUco 与实操 FAQ。',
    kind: 'learning',
    docs: HAND_EYE_DOCS,
    tag: '手眼标定',
  },
  {
    title: '项目问题本',
    description: '记录调试坑、报错、临时结论与复盘。',
    kind: 'problem',
    docs: [],
    tag: '问题',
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
      kind: group.kind,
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

    if (group.kind === 'problem') {
      notes.push({
        id: createId('note'),
        notebookId,
        title: GITHUB_PROBLEM_TITLE,
        content: GITHUB_PROBLEM_BODY,
        kind: 'problem',
        tags: ['问题', 'GitHub', '推送'],
        createdAt: notebookStamp,
        updatedAt: notebookStamp,
      })
    }
  }

  return { version: 2, notebooks, notes }
}

export type SeedMergeResult = {
  db: NotesDatabase
  changed: boolean
  focusNotebookId: string | null
  focusNoteId: string | null
}

export async function mergeSeedInto(existing: NotesDatabase): Promise<SeedMergeResult> {
  const seed = await buildSeedDatabase()
  const notebooks = existing.notebooks.map((item) => ({
    ...item,
    kind: item.kind || (item.title.includes('问题') ? ('problem' as const) : ('learning' as const)),
  }))
  const notes = [...existing.notes]
  let changed = notebooks.some((item, index) => item.kind !== existing.notebooks[index]?.kind)
  let focusNotebookId: string | null = null
  let focusNoteId: string | null = null

  for (const seedNotebook of seed.notebooks) {
    const seedNotes = seed.notes.filter((note) => note.notebookId === seedNotebook.id)
    let notebook = notebooks.find((item) => item.title === seedNotebook.title)
    if (!notebook) {
      notebooks.push(seedNotebook)
      notebook = seedNotebook
      changed = true
    } else if (notebook.kind !== seedNotebook.kind) {
      notebook.kind = seedNotebook.kind
      changed = true
    }

    for (const seedNote of seedNotes) {
      const exists = notes.some(
        (note) => note.notebookId === notebook.id && note.title === seedNote.title,
      )
      if (exists) continue
      const added = { ...seedNote, notebookId: notebook.id }
      notes.push(added)
      changed = true
      if (seedNote.title === GITHUB_PROBLEM_TITLE) {
        focusNotebookId = notebook.id
        focusNoteId = added.id
      }
    }
  }

  if (!changed) {
    return { db: existing, changed: false, focusNotebookId: null, focusNoteId: null }
  }

  return {
    db: { version: 2, notebooks, notes },
    changed: true,
    focusNotebookId,
    focusNoteId,
  }
}

export function pickDefaultOpen(db: NotesDatabase): { notebookId: string | null; noteId: string | null } {
  const learning = [...db.notebooks]
    .filter((item) => item.kind === 'learning')
    .sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))

  const preferred =
    learning.find((item) => item.title.includes('学习路线')) ??
    learning[0] ??
    db.notebooks.find((item) => item.kind === 'learning') ??
    db.notebooks[0] ??
    null

  if (!preferred) return { notebookId: null, noteId: null }

  const notes = db.notes.filter((note) => note.notebookId === preferred.id)
  const overview =
    notes.find((note) => /路线总览|总览/.test(note.title)) ??
    [...notes].sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))[0] ??
    null

  return { notebookId: preferred.id, noteId: overview?.id ?? null }
}
