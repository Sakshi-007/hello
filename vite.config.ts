import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/..." = src/... (shadcn's components import through it); Vite reads "/src" from the project root.
    alias: { '@': '/src' },
  },
})
