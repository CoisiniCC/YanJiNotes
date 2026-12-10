import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const webRoot = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  // Relative paths so Electron can load dist/index.html via file://
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 3847,
    strictPort: true,
    fs: {
      allow: [path.resolve(webRoot, '..')],
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 3847,
    strictPort: true,
  },
})
