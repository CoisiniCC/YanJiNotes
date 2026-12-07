#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const entry = resolve(root, 'src/index.ts')
const tsxCli = resolve(root, 'node_modules/tsx/dist/cli.mjs')

if (!existsSync(entry)) {
  console.error(`github-ship entry not found: ${entry}`)
  process.exit(1)
}

const args = existsSync(tsxCli)
  ? [tsxCli, entry]
  : ['--import', 'tsx', entry]

const child = spawn(process.execPath, args, {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
})

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  process.exit(code ?? 1)
})
