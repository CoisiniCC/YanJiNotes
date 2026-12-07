import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const child = spawn('npx', ['tsx', 'src/index.ts'], {
  cwd: root,
  stdio: ['pipe', 'pipe', 'pipe'],
  env: process.env,
})

let stderr = ''
child.stderr.on('data', (chunk) => {
  stderr += chunk.toString()
})

const timer = setTimeout(() => {
  child.kill('SIGTERM')
}, 4000)

child.on('exit', (code, signal) => {
  clearTimeout(timer)
  const ready = stderr.includes('github-ship MCP server running on stdio')
  if (ready) {
    console.log('smoke-check: ok (server started on stdio)')
    process.exit(0)
  }
  console.error('smoke-check: failed')
  console.error(stderr || `(exit code=${code}, signal=${signal})`)
  process.exit(1)
})
