import { rmSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const releaseDir = resolve(root, 'release')

if (existsSync(releaseDir)) {
  rmSync(releaseDir, { recursive: true, force: true })
  console.log('cleaned web/release')
} else {
  console.log('web/release already empty')
}
