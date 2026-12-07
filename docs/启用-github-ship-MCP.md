# 启用 github-ship MCP（本机 Cursor）

仓库配置已经写好了：`.cursor/mcp.json`。  
**启用开关只能在你电脑的 Cursor 里点**（云端 Agent 无法远程代点，这是安全限制）。

## 一次性准备

在项目根目录打开终端：

```bat
cd mcp\github-ship
npm install
```

或双击运行：

`mcp\github-ship\scripts\setup-windows.bat`

确认已安装 Node.js 20+。

## 在 Cursor 里打开开关（新界面）

不要只找旧的 `Settings → MCP`，新版更常见路径是：

1. 确认打开的是仓库**根目录** `hand-eye-notes`（能看到 `.cursor` 和 `mcp` 两个文件夹）
2. 看左侧边栏，点 **Customize / 自定义**（有的版本在右侧或顶部）
3. 进入 **MCPs**
4. 列表里找 **`github-ship`**
5. 打开开关，弹出权限时点 **Approve / Allow / 信任**

### 备用入口

- `Ctrl + Shift + J` 打开 Cursor Settings，搜索 `MCP`
- 或命令面板 `Ctrl + Shift + P`，搜索 `MCP`

## 本机还需要 GH_TOKEN

云端 Secrets 不会自动同步到你的 Windows Cursor。本机建仓/推送需要：

1. 打开 Windows 环境变量，新增用户变量：
   - 名称：`GH_TOKEN`
   - 值：你的 GitHub classic PAT（勾选了 `repo`）
2. **完全退出并重启 Cursor**

## 启用成功的标志

- MCP 列表里 `github-ship` 为已连接/绿色
- 和 Agent 对话时可调用：`check_auth` / `create_and_push`
