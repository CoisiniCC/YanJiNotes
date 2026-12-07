import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export type AuthStatus = {
  ok: boolean
  tokenPresent: boolean
  tokenName: 'GH_TOKEN' | 'GITHUB_TOKEN' | null
  login: string | null
  error?: string
}

export type CreateRepoInput = {
  name: string
  description?: string
  private?: boolean
  org?: string
}

export type CreateRepoResult = {
  full_name: string
  html_url: string
  clone_url: string
  private: boolean
  default_branch: string
}

export type PushDirectoryInput = {
  sourceDir: string
  owner: string
  repo: string
  branch?: string
  commitMessage?: string
  force?: boolean
}

function getToken(): { name: 'GH_TOKEN' | 'GITHUB_TOKEN'; value: string } | null {
  if (process.env.GH_TOKEN?.trim()) {
    return { name: 'GH_TOKEN', value: process.env.GH_TOKEN.trim() }
  }
  if (process.env.GITHUB_TOKEN?.trim()) {
    return { name: 'GITHUB_TOKEN', value: process.env.GITHUB_TOKEN.trim() }
  }
  return null
}

function requireToken(): string {
  const token = getToken()
  if (!token) {
    throw new Error(
      'Missing GH_TOKEN or GITHUB_TOKEN. Add a classic PAT with `repo` scope to Cursor Cloud Agent Secrets (name must be GH_TOKEN).',
    )
  }
  return token.value
}

async function githubApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = requireToken()
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'github-ship-mcp',
      ...(init.headers ?? {}),
    },
  })

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = { message: text }
    }
  }

  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body &&
      'message' in body &&
      typeof (body as { message: unknown }).message === 'string'
        ? (body as { message: string }).message
        : `GitHub API ${response.status}`
    throw new Error(message)
  }

  return body as T
}

export async function checkAuth(): Promise<AuthStatus> {
  const token = getToken()
  if (!token) {
    return {
      ok: false,
      tokenPresent: false,
      tokenName: null,
      login: null,
      error: 'GH_TOKEN / GITHUB_TOKEN not set',
    }
  }

  try {
    const user = await githubApi<{ login: string }>('/user')
    return {
      ok: true,
      tokenPresent: true,
      tokenName: token.name,
      login: user.login,
    }
  } catch (error) {
    return {
      ok: false,
      tokenPresent: true,
      tokenName: token.name,
      login: null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function createRepository(
  input: CreateRepoInput,
): Promise<CreateRepoResult> {
  const payload = {
    name: input.name,
    description: input.description ?? '',
    private: input.private ?? true,
    auto_init: false,
  }

  const path = input.org
    ? `/orgs/${encodeURIComponent(input.org)}/repos`
    : '/user/repos'

  const repo = await githubApi<{
    full_name: string
    html_url: string
    clone_url: string
    private: boolean
    default_branch: string
  }>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  return {
    full_name: repo.full_name,
    html_url: repo.html_url,
    clone_url: repo.clone_url,
    private: repo.private,
    default_branch: repo.default_branch || 'main',
  }
}

async function runGit(cwd: string, args: string[], env: NodeJS.ProcessEnv) {
  await execFileAsync('git', args, {
    cwd,
    env,
    maxBuffer: 20 * 1024 * 1024,
  })
}

function authenticatedCloneUrl(owner: string, repo: string, token: string) {
  // x-access-token form works for both classic and fine-grained PATs.
  return `https://x-access-token:${token}@github.com/${owner}/${repo}.git`
}

export async function pushDirectory(
  input: PushDirectoryInput,
): Promise<{
  html_url: string
  branch: string
  commit: string
  remote: string
}> {
  const sourceDir = resolve(input.sourceDir)
  if (!existsSync(sourceDir)) {
    throw new Error(`sourceDir does not exist: ${sourceDir}`)
  }

  const token = requireToken()
  const branch = input.branch ?? 'main'
  const commitMessage =
    input.commitMessage ?? 'Ship project via github-ship MCP'
  const work = await mkdtemp(join(tmpdir(), 'github-ship-'))

  try {
    // Copy source into a clean worktree without nesting .git from source.
    await execFileAsync(
      'bash',
      [
        '-lc',
        `shopt -s dotglob nullglob && mkdir -p "$2" && for item in "$1"/*; do base=$(basename "$item"); if [ "$base" = ".git" ]; then continue; fi; cp -a "$item" "$2/"; done`,
        'copy',
        sourceDir,
        work,
      ],
      { maxBuffer: 20 * 1024 * 1024 },
    )

    const gitEnv = {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      // Avoid signing requirements in agent VMs unless already configured.
      GIT_CONFIG_COUNT: '0',
    }

    await runGit(work, ['init'], gitEnv)
    await runGit(work, ['checkout', '-B', branch], gitEnv)
    await runGit(work, ['add', '-A'], gitEnv)

    // Allow empty? Prefer failing if nothing to commit after add.
    const status = await execFileAsync('git', ['status', '--porcelain'], {
      cwd: work,
      env: gitEnv,
    })
    if (!status.stdout.trim()) {
      throw new Error('Nothing to commit: source directory produced an empty tree')
    }

    await runGit(
      work,
      [
        '-c',
        'user.name=github-ship-mcp',
        '-c',
        'user.email=github-ship-mcp@local',
        'commit',
        '-m',
        commitMessage,
      ],
      gitEnv,
    )

    const remoteUrl = authenticatedCloneUrl(input.owner, input.repo, token)
    await runGit(work, ['remote', 'add', 'origin', remoteUrl], gitEnv)

    const pushArgs = ['push', '-u', 'origin', `HEAD:${branch}`]
    if (input.force) {
      pushArgs.splice(1, 0, '--force')
    }
    await runGit(work, pushArgs, gitEnv)

    const rev = await execFileAsync('git', ['rev-parse', 'HEAD'], {
      cwd: work,
      env: gitEnv,
    })

    return {
      html_url: `https://github.com/${input.owner}/${input.repo}`,
      branch,
      commit: rev.stdout.trim(),
      remote: `https://github.com/${input.owner}/${input.repo}.git`,
    }
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

export async function createAndPush(input: {
  sourceDir: string
  name: string
  description?: string
  private?: boolean
  org?: string
  branch?: string
  commitMessage?: string
  force?: boolean
}) {
  const created = await createRepository({
    name: input.name,
    description: input.description,
    private: input.private,
    org: input.org,
  })

  const [owner, repo] = created.full_name.split('/')
  const pushed = await pushDirectory({
    sourceDir: input.sourceDir,
    owner,
    repo,
    branch: input.branch ?? created.default_branch ?? 'main',
    commitMessage: input.commitMessage,
    force: input.force,
  })

  return { created, pushed }
}

export async function writeExampleMcpConfig(targetPath: string) {
  const abs = resolve(targetPath)
  await mkdir(resolve(abs, '..'), { recursive: true })
  const config = {
    mcpServers: {
      'github-ship': {
        command: 'npx',
        args: ['tsx', resolve(process.cwd(), 'src/index.ts')],
        env: {
          GH_TOKEN: '${GH_TOKEN}',
        },
      },
    },
  }
  await writeFile(abs, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
  return abs
}
