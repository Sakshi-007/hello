/**
 * Bakes the sample logos into every film's assets/logos/: a trimmed black PNG per logo
 * and logos.js (name, shape and colour of each), from films/bake-logos.html.
 *
 * Usage, with the app's dev server running on 5174 (npx vite --port 5174):
 *   node films/bake-logos.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile = join(tmpdir(), `bake-logos-${process.pid}`)
const html = execFileSync(
  chrome,
  ['--headless=new', `--user-data-dir=${profile}`, '--virtual-time-budget=30000', '--dump-dom', 'http://localhost:5174/films/bake-logos.html'],
  { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
)
rmSync(profile, { recursive: true, force: true })
const json = html.match(/<pre id="out">([\s\S]*?)<\/pre>/)?.[1]
if (!json || json === 'working') throw new Error('The bake page did not finish.')
const logos = JSON.parse(json.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'))

const films = readdirSync(here, { withFileTypes: true }).filter((d) => d.isDirectory())
for (const film of films) {
  const dir = join(here, film.name, 'assets', 'logos')
  mkdirSync(dir, { recursive: true })
  const table = {}
  for (const l of logos) {
    writeFileSync(join(dir, `${l.key}.png`), Buffer.from(l.png.split(',')[1], 'base64'))
    table[l.key] = { name: l.name, w: l.w, h: l.h, colour: l.colour }
  }
  writeFileSync(
    join(dir, 'logos.js'),
    `// The sample logos, baked by films/bake-logos.mjs: name, trimmed size (px) and colour.\nwindow.FILM_LOGOS = ${JSON.stringify(table, null, 2)}\n`,
  )
  console.log(`${film.name}: ${logos.length} logos`)
}
