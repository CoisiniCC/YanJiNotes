# 手眼标定笔记（Web / Desktop）

Vite + React 文档阅读器，可在浏览器运行，也可打包成 Windows 安装包。

## 网页开发

```bash
cd web
npm install
npm run dev
```

打开：`http://127.0.0.1:3847`

## 桌面版（Electron）

### 开发调试

```bash
npm run dev:desktop
```

### 打包 Windows 桌面版

```bat
cd web
npm install
npm run dist:win
```

在 `web\release\` 生成：

| 文件 | 说明 |
|------|------|
| `手眼标定笔记-*.exe` | NSIS 安装包（可选目录、桌面快捷方式） |
| `手眼标定笔记-*-win-x64.zip` | 免安装压缩包，解压后运行 `手眼标定笔记.exe` |

只要 zip 版：

```bat
npm run dist:win:zip
```

桌面版可离线阅读，不必再为阅读去发布网页。

> NSIS 安装包请在 **Windows** 上执行 `npm run dist:win` 生成最稳妥。