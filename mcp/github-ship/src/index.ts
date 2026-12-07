#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  checkAuth,
  createAndPush,
  createRepository,
  pushDirectory,
} from './github.js'

function text(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
      },
    ],
  }
}

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  }
}

const server = new McpServer({
  name: 'github-ship',
  version: '1.0.0',
})

server.tool(
  'check_auth',
  'Check whether GH_TOKEN/GITHUB_TOKEN is available and which GitHub login it authenticates as. Never returns the token value.',
  {},
  async () => {
    try {
      return text(await checkAuth())
    } catch (error) {
      return errorText(error)
    }
  },
)

server.tool(
  'create_repository',
  'Create a GitHub repository for the authenticated user (or org) using GH_TOKEN. Requires a classic PAT with repo scope to create user-owned repos.',
  {
    name: z.string().min(1).describe('Repository name, e.g. hand-eye-notes-lab'),
    description: z.string().optional().describe('Optional repository description'),
    private: z
      .boolean()
      .optional()
      .describe('Create as private repo (default true)'),
    org: z
      .string()
      .optional()
      .describe('Optional organization login; omit to create under the user'),
  },
  async (args) => {
    try {
      const created = await createRepository(args)
      return text(created)
    } catch (error) {
      return errorText(error)
    }
  },
)

server.tool(
  'push_directory',
  'Push a local directory into an existing GitHub repository on the given branch. Replaces branch history when force=true.',
  {
    sourceDir: z
      .string()
      .min(1)
      .describe('Absolute or relative path to the local project directory'),
    owner: z.string().min(1).describe('GitHub owner/login'),
    repo: z.string().min(1).describe('Repository name'),
    branch: z.string().optional().describe('Target branch (default main)'),
    commitMessage: z.string().optional().describe('Commit message'),
    force: z
      .boolean()
      .optional()
      .describe('Force push (default false). Use only for empty/replace flows.'),
  },
  async (args) => {
    try {
      const pushed = await pushDirectory(args)
      return text(pushed)
    } catch (error) {
      return errorText(error)
    }
  },
)

server.tool(
  'create_and_push',
  'Create a GitHub repository and push a local directory in one step. This matches the Cloud Agent workflow: PAT create + initial push.',
  {
    sourceDir: z
      .string()
      .min(1)
      .describe('Local directory to ship (exclude node_modules/dist yourself if needed)'),
    name: z.string().min(1).describe('New repository name'),
    description: z.string().optional().describe('Repository description'),
    private: z.boolean().optional().describe('Private repo (default true)'),
    org: z.string().optional().describe('Optional organization login'),
    branch: z.string().optional().describe('Branch to push (default main)'),
    commitMessage: z.string().optional().describe('Initial commit message'),
    force: z.boolean().optional().describe('Force push after create (usually false)'),
  },
  async (args) => {
    try {
      const result = await createAndPush(args)
      return text(result)
    } catch (error) {
      return errorText(error)
    }
  },
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('github-ship MCP server running on stdio')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
