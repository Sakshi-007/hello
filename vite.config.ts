import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { filmFiles } from './films/serve.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss(), filmFiles()],
  resolve: {
    // "@/..." = src/... (shadcn's components import through it); Vite reads "/src" from the project root.
    alias: { '@': '/src' },
  },
})
