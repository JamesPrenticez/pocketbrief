import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

const src = (p: string) => path.resolve(import.meta.dirname, 'src', p)

// /api goes to the .NET server, so no CORS needed in dev.
// Aliases mirror dice-magic so ui-kit files stay byte-identical; keep in sync with tsconfig.app.json "paths".
export default defineConfig({
  plugins: [react(), svgr()],
  resolve: {
    alias: {
      '@ui-kit': src('ui-kit'),
      '@game-utils': src('ui-kit/utils'),
      '@icons': src('ui-kit/icons'),
    },
  },
  server: { port: 3000, proxy: { '/api': 'http://localhost:5000' } },
})


