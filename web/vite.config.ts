import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths so Electron can load dist/index.html via file://
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 3847,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 3847,
    strictPort: true,
  },
})
