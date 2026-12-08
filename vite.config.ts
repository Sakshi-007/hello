import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { filmFiles } from './films/serve.mjs'

/**
 * The build's 404.html: the app itself, so an address it doesn't have gets its "This page doesn't exist" (main.tsx)
 * with a 404, from Vercel (vercel.json sends only Home, Videos and a video to index.html).
 */
function notFoundPage(): Plugin {
  return {
    name: 'not-found-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), filmFiles(), notFoundPage()],
  resolve: {
    // "@/..." = src/... (shadcn's components import through it); Vite reads "/src" from the project root.
    alias: { '@': '/src' },
  },
})
