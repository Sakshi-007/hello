/**
 * Serves the films (films/, HyperFrames projects made outside the tool) as they are at
 * /film-src/, so the app's /films page can play them in a frame. Vite's own HTML
 * handling would rewrite their pages; HyperFrames needs them untouched.
 */
import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const FILMS = fileURLToPath(new URL('.', import.meta.url))
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
}

/** A Vite plugin: the dev server answers /film-src/<film>/<file> from films/. */
export function filmFiles() {
  return {
    name: 'film-files',
    configureServer(server) {
      server.middlewares.use('/film-src', (req, res, next) => {
        const path = decodeURIComponent((req.url ?? '/').split('?')[0])
        const file = normalize(join(FILMS, path))
        if (!file.startsWith(FILMS)) return next()
        try {
          if (!statSync(file).isFile()) return next()
        } catch {
          return next()
        }
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
        res.setHeader('Cache-Control', 'no-store')
        createReadStream(file).pipe(res)
      })
    },
  }
}
