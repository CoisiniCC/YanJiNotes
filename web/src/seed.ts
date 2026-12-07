import { DOCS } from './content'
import { createId, nowIso } from './storage'
import type { NotesDatabase } from './types'

export async function buildSeedDatabase(): Promise<NotesDatabase> {
  const stamp = nowIso()
  const notebookId = createId('nb')

  const notes = []
  for (const doc of DOCS) {
    const response = await fetch(`./content/${encodeURIComponent(doc.file)}`)
    if (!response.ok) {
      throw new Error(`无法导入种子文档：${doc.file}`)
    }
    const content = await response.text()
    notes.push({
      id: createId('note'),
      notebookId,
      title: doc.title,
      content,
      kind: 'learning' as const,
      tags: ['手眼标定', doc.subtitle],
      createdAt: stamp,
      updatedAt: stamp,
    })
  }

  return {
    version: 1,
    notebooks: [
      {
        id: notebookId,
        title: '机器人手眼标定',
        description: '初学手眼标定的系统笔记：构型、2D/3D 相机、ArUco 与实操 FAQ。',
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: createId('nb'),
        title: '项目问题本',
        description: '记录调试坑、报错、临时结论与复盘。可随时新建主题本。',
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
    notes,
  }
}
