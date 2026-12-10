# 研迹 · 学习与项目笔记

这是一个可扩展的笔记软件仓库：

- **研迹 App**（`web/`）：多笔记本、学习笔记、问题记录、本地保存，可打包 Windows 桌面版
- **手眼标定资料**（`docs/`）：作为初始种子内容导入 App
- **github-ship MCP**（`mcp/github-ship`）：用 `GH_TOKEN` 创建 GitHub 仓库并推送

在线预览（发布后）：https://hand-eye-notes.apps.grok.bot/

---

## 快速开始（笔记软件）

```bash
cd web
npm install
npm run dev
```

打开 `http://127.0.0.1:3847`

首次启动会自动导入「机器人手眼标定」和「工业视觉学习路线」。已经在用的本地笔记不会被覆盖，下次打开会补上还没有的那本。你也可以：

- 新建其他主题笔记本
- 用「问题记录」记下项目踩坑
- 导出单篇 Markdown

### Windows 桌面安装包

```bat
cd web
npm install
npm run dist:win
```

产物在 `web\release\`。每次打包会先清空该目录；安装包会在安装开始时静默清理旧版本，并提供 `uninstall.exe`。

---

## 文档原文

| 文档 | 内容 |
|------|------|
| [docs/01-基础概念.md](docs/01-基础概念.md) | 坐标系、变换、AX=XB |
| [docs/02-眼在手上.md](docs/02-眼在手上.md) | Eye-in-Hand |
| [docs/03-眼在手外.md](docs/03-眼在手外.md) | Eye-to-Hand |
| [docs/04-2D相机手眼标定.md](docs/04-2D相机手眼标定.md) | 2D 相机流程 |
| [docs/05-3D相机手眼标定.md](docs/05-3D相机手眼标定.md) | 3D / RGB-D |
| [docs/06-标定板与ArUco选型.md](docs/06-标定板与ArUco选型.md) | 标定板与字典 |
| [docs/07-实操流程与常见问题.md](docs/07-实操流程与常见问题.md) | 实操与 FAQ |
| [docs/v00-工业视觉路线总览.md](docs/v00-工业视觉路线总览.md) | 从零到工业现场的学习路线 |

---

## GitHub Ship MCP

见 [mcp/github-ship/README.md](mcp/github-ship/README.md) 与 [docs/启用-github-ship-MCP.md](docs/启用-github-ship-MCP.md)。
