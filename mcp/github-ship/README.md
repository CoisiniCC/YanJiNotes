# github-ship MCP

把「用 PAT 新建 GitHub 仓库 + 推送本地目录」封装成 Cursor 可用的 MCP。

## 工具

| Tool | 作用 |
|------|------|
| `check_auth` | 检查 `GH_TOKEN` / `GITHUB_TOKEN` 是否可用，返回登录名（不返回 token） |
| `create_repository` | 新建仓库（用户或组织） |
| `push_directory` | 把本地目录推到已有仓库 |
| `create_and_push` | 一步：建仓 + 推送（推荐） |

## 前置条件

1. Node.js 20+
2. 本机已安装 `git`
3. Cursor Cloud Agent / 本机环境变量中有 **`GH_TOKEN`**
   - 推荐 classic PAT，勾选 **`repo`**
   - 名称必须是 `GH_TOKEN` 或 `GITHUB_TOKEN`

## 本地安装

```bash
cd mcp/github-ship
npm install
```

## 接入 Cursor

在项目根或用户 MCP 配置中加入：

```json
{
  "mcpServers": {
    "github-ship": {
      "command": "npx",
      "args": ["tsx", "/ABS/PATH/TO/mcp/github-ship/src/index.ts"],
      "env": {
        "GH_TOKEN": "从环境注入，不要写死在文件里"
      }
    }
  }
}
```

仓库内也提供了示例：`.cursor/mcp.json.example`。

Cloud Agent 场景：把 `GH_TOKEN` 加到环境 Secrets 后，MCP 进程会继承该变量。

## 调用示例

### 检查登录

```text
check_auth
```

### 建仓并推送

```text
create_and_push
  sourceDir: /path/to/project
  name: my-new-repo
  description: demo
  private: true
```

### 只推到已有仓库

```text
push_directory
  sourceDir: /path/to/project
  owner: CoisiniCC
  repo: hand-eye-notes
  branch: main
```

## 安全

- 工具返回值中**永不包含** token
- 不要把 PAT 写进 `mcp.json`、README 或聊天
- 推送使用临时工作目录，结束后删除

## 与 Cursor GitHub App 的区别

| 能力 | GitHub App 安装令牌 | `GH_TOKEN`（本 MCP） |
|------|---------------------|----------------------|
| 推已有已授权仓库 | 通常可以 | 可以 |
| 新建用户仓库 | 通常不行 | classic `repo` PAT 可以 |
