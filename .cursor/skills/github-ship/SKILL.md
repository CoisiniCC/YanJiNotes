---
name: github-ship
description: Create a GitHub repository and/or push a local directory using GH_TOKEN. Use when the user asks to create a GitHub repo, push a project to GitHub, or run github-ship MCP tools.
---

# github-ship

Use this when the `github-ship` MCP server is unavailable in the current session.

## Prerequisites

- Environment secret or shell env `GH_TOKEN` / `GITHUB_TOKEN` (classic PAT with `repo`)
- Working directory contains `mcp/github-ship`

## Setup once

```bash
cd mcp/github-ship
npm install
```

On Windows you can also run `mcp/github-ship/scripts/setup-windows.bat`.

Enable in Cursor Desktop: **Customize → MCPs → enable `github-ship`**.  
Cloud Agents cannot remotely toggle that switch. See `docs/启用-github-ship-MCP.md`.

## Operations

Prefer calling the MCP tools when present:

- `check_auth`
- `create_repository`
- `push_directory`
- `create_and_push`

If MCP is not connected, run the same logic via Node:

```bash
cd mcp/github-ship
node --import tsx -e "
import { checkAuth, createAndPush } from './src/github.ts'
console.log(await checkAuth())
"
```

For a full ship:

```bash
cd mcp/github-ship
npx tsx -e "
import { createAndPush } from './src/github.ts'
const result = await createAndPush({
  sourceDir: process.argv[1],
  name: process.argv[2],
  description: process.argv[3] || '',
  private: true,
})
console.log(JSON.stringify(result, null, 2))
" "/ABS/PATH/TO/PROJECT" "new-repo-name" "optional description"
```

Never print token values.
