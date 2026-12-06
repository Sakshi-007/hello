import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { filmFiles } from './films/serve.mjs'

export default defineConfig({
  plugins: [react(), filmFiles()],
})
