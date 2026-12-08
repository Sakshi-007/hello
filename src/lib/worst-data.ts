import type { IDBPDatabase } from 'idb'
import type { DataSet } from './data-switch'
import type { Schema } from './db'
import { FILMS } from './films'
import { SAMPLE_LOGOS } from './samples'
import { CURSOR_NAME_MAX, DEFAULT_SETTINGS, type ProjectRecord, type Settings } from './types'
import { FRAME_NAME_MAX } from './sticker-style'

/**
 * C2 part three, `break-ui`: the videos each data set holds (data-switch.ts). Dev only: db.ts imports this only when
 * a set other than her own is on, so a build never has it.
 *
 * Worst case is what a real marketer could hand the tool, kept inside the tool's own limits (a name 80, Use case 28,
 * a cursor 20; every name made up): the longest name the field takes, a one-letter one, a name with no space to break at, Japanese,
 * Arabic, an emoji first, Vietnamese marks; a very wide logo, a very tall one, a tiny PNG, a white one, one on its own
 * coloured box, one in four colours, a hairline one, an SVG with no size, none at all, and a stored file that's broken.
 * Each failure is spread over a different video, as real data has them.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

interface Video {
  name: string
  ago: number
  logo: { blob: Blob; name: string } | null
  settings?: Partial<Settings>
}

/* ---------------------------------------------------------------- the logos */

const svg = (body: string, w: number, h: number, size = true) =>
  new Blob(
    [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${size ? ` width="${w}" height="${h}"` : ''}>${body}</svg>`],
    { type: 'image/svg+xml' },
  )

async function png(w: number, h: number, draw: (ctx: OffscreenCanvasRenderingContext2D) => void): Promise<Blob> {
  const c = new OffscreenCanvas(w, h)
  draw(c.getContext('2d')!)
  return c.convertToBlob({ type: 'image/png' })
}

/** A horizontal lockup, mark and a long name: about 12 to 1. */
const WIDE = svg(
  `<rect x="0" y="10" width="80" height="80" rx="18" fill="#0f766e"/>` +
    `<path d="M24 68V32l32 36V32" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<text x="104" y="73" font-family="Helvetica, Arial, sans-serif" font-size="62" font-weight="700" fill="#0f766e">Northwind Industries Holdings</text>`,
  1180,
  100,
)

/** A stacked crest: a shield over three lines, about 1 to 3. */
const TALL = svg(
  `<path d="M100 0 190 36v150c0 90-50 130-90 150C60 316 10 276 10 186V36Z" fill="#7c2d12"/>` +
    `<text x="100" y="412" text-anchor="middle" font-family="Georgia, serif" font-size="58" font-weight="700" fill="#7c2d12">ST.</text>` +
    `<text x="100" y="470" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="700" fill="#7c2d12">ALDEN</text>` +
    `<text x="100" y="520" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#7c2d12">EST. 1877</text>`,
  200,
  540,
)

/** White, for dark backgrounds: what a brand kit's "logo-white.svg" is. */
const WHITE = svg(
  `<circle cx="40" cy="40" r="34" fill="#fff"/>` +
    `<text x="96" y="58" font-family="Helvetica, Arial, sans-serif" font-size="48" font-weight="700" fill="#fff">Lumen</text>`,
  260,
  80,
)

/** Four brand colours. */
const FOUR = svg(
  `<circle cx="28" cy="28" r="22" fill="#ea4335"/><circle cx="76" cy="28" r="22" fill="#fbbc05"/>` +
    `<circle cx="28" cy="76" r="22" fill="#34a853"/><circle cx="76" cy="76" r="22" fill="#4285f4"/>` +
    `<text x="122" y="70" font-family="Helvetica, Arial, sans-serif" font-size="46" font-weight="700" fill="#202124">Quadrant</text>`,
  350,
  104,
)

/** Line art drawn with a 1.5 px pen. */
const HAIRLINE = svg(
  `<g fill="none" stroke="#111" stroke-width="1.5"><circle cx="50" cy="50" r="40"/><path d="M20 50h60M50 20v60M28 28l44 44M72 28 28 72"/></g>` +
    `<text x="112" y="64" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="200" fill="#111" letter-spacing="6">THIN AIR</text>`,
  420,
  100,
)

/** An SVG with a viewBox but no width or height, as Illustrator often saves one. */
const NO_SIZE = svg(
  `<rect x="0" y="0" width="60" height="60" rx="12" fill="#e11d48"/>` +
    `<text x="78" y="46" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="700" fill="#e11d48">Paperclip</text>`,
  300,
  60,
  false,
)

/** A stored copy that isn't an image any more: a download that saved the server's error page under the logo's name. */
const BROKEN = new Blob(['<html><body>403 Forbidden</body></html>'], { type: 'image/png' })

async function worst(): Promise<Video[]> {
  /** A 48 × 16 PNG, saved from a website's header. */
  const tiny = await png(48, 16, (ctx) => {
    ctx.font = 'bold 13px Helvetica, Arial, sans-serif'
    ctx.fillStyle = '#111'
    ctx.textBaseline = 'middle'
    ctx.fillText('acme', 4, 9)
  })
  /** An app icon: a 512 square, its colour edge to edge, no transparent pixel. */
  const appIcon = await png(512, 512, (ctx) => {
    ctx.fillStyle = '#6d28d9'
    ctx.fillRect(0, 0, 512, 512)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(256, 210, 96, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(160, 340, 192, 48)
  })

  const name80 = 'Northwind Industries Holdings — enterprise launch, LinkedIn + YouTube (final v3)'
  return [
    {
      name: name80.slice(0, 80),
      ago: 10_000,
      logo: { blob: WIDE, name: 'Northwind_Industries_Holdings_Logo_Horizontal_FullColour_RGB_2027_final_v3.svg' },
      settings: {
        frameName: 'Supply chain whiteboarding'.slice(0, FRAME_NAME_MAX),
        cursorNames: ['Aleksandra Kowalczyk', 'Maximilian Schröder', 'Bartholomew Fitz'].map((n) => n.slice(0, CURSOR_NAME_MAX)),
        sizes: ['landscape', 'square', 'vertical', 'classic', 'portrait', 'tall', 'cinema'],
        formats: ['landscape', 'square', 'vertical', 'classic', 'portrait', 'tall', 'cinema'],
        previewFormat: 'cinema',
        stickerPicks: { select: 'doodle', hand: 'cursors', build: 'plan' },
        logoSizes: { '16:9': 1.3, '1:1': 1.3, '9:16': 1.3, '4:3': 1.3, '4:5': 1.3, '2:3': 1.3, '21:9': 1.3 },
      },
    },
    {
      name: 'X',
      ago: 1 * MINUTE + 5_000,
      logo: { blob: TALL, name: 'crest.svg' },
      settings: {
        cursorNames: ['Jo', 'Al', 'Bo'],
        sizes: ['vertical'],
        formats: ['vertical'],
        previewFormat: 'vertical',
        logoSizes: { '9:16': 0.5 },
      },
    },
    {
      name: 'Wiśniewska-Kowalczyk_Q1_Enterprise_Rollout_2027_LinkedIn_Banner',
      ago: 59 * MINUTE,
      logo: { blob: tiny, name: 'logo.png' },
      settings: { sizes: ['cinema', 'tall'], formats: ['cinema', 'tall'], previewFormat: 'cinema' },
    },
    {
      name: '株式会社ミライノート 導入のお知らせ',
      ago: 23 * HOUR,
      logo: { blob: WHITE, name: 'ロゴ_横組み_白抜き.svg' },
      settings: { film: FILMS[1].id, frameName: 'ブレインストーミング', cursorNames: ['田中 美咲', '佐藤', 'Lee'] },
    },
    {
      name: 'شركة الاتصالات — إطلاق الشراكة',
      ago: 2 * DAY,
      logo: { blob: appIcon, name: 'app-icon-512.png' },
      settings: { frameName: 'لوحة الأفكار', cursorNames: ['مريم', 'Omar', 'Sara'] },
    },
    {
      name: '🚀 Rocket launch',
      ago: 21 * DAY,
      logo: { blob: FOUR, name: 'quadrant-logo-colour.svg' },
      settings: { cursorNames: ['🦄 Kai', 'Zoë', 'Ana'], frameName: '🗺️ Roadmaps' },
    },
    {
      name: 'Công ty Ánh Sáng Mới — Ra mắt',
      ago: 365 * DAY,
      logo: { blob: HAIRLINE, name: 'thin-air-line.svg' },
      settings: { film: FILMS[1].id, frameName: 'Bảng ý tưởng', cursorNames: ['Nguyễn Ánh', 'Trần', 'Lê'] },
    },
    { name: 'Untitled', ago: 400 * DAY, logo: { blob: NO_SIZE, name: 'paperclip.svg' } },
    { name: 'Untitled', ago: 700 * DAY, logo: null },
    { name: 'Acme', ago: 720 * DAY, logo: { blob: BROKEN, name: 'acme-logo.png' } },
  ]
}

/* ---------------------------------------------------------------- One and 150 */

async function samples(): Promise<{ blob: Blob; name: string; customer: string }[]> {
  return Promise.all(
    SAMPLE_LOGOS.map(async (s) => ({ blob: await (await fetch(s.url)).blob(), name: s.fileName, customer: s.name })),
  )
}

async function one(): Promise<Video[]> {
  const replit = (await samples()).find((s) => s.name === 'replit.svg')!
  return [{ name: 'Replit', ago: 3 * HOUR, logo: replit }]
}

/** Two years of a marketer's videos: each customer a few times over (a launch, a size for Stories, a copy). */
async function many(): Promise<Video[]> {
  const logos = await samples()
  const ways = ['', ' — Stories', ' launch', ' (LinkedIn)', ' copy', ' v2', ' — webinar', ' — 2nd try', ' recap']
  return Array.from({ length: 150 }, (_, i) => {
    const l = logos[i % logos.length]
    const way = ways[Math.floor(i / logos.length) % ways.length]
    return { name: l.customer + way, ago: Math.round(i * ((730 * DAY) / 150) + ((i * 7919) % 97) * MINUTE), logo: l }
  })
}

/* ---------------------------------------------------------------- filling the database */

/** Empty the set's database and fill it with its videos, as if they had been made in the tool. */
export async function fill(db: IDBPDatabase<Schema>, set: DataSet): Promise<void> {
  const videos = set === 'worst' ? await worst() : set === 'one' ? await one() : set === 'many' ? await many() : []
  const now = Date.now()
  // Everything is ready before the transaction opens: it would close while waiting for anything else.
  const tx = db.transaction(['projects', 'logos'], 'readwrite')
  const puts: Promise<unknown>[] = [tx.objectStore('projects').clear(), tx.objectStore('logos').clear()]
  videos.forEach((v, i) => {
    const id = `${set}-${i + 1}`
    const at = now - v.ago
    const record: ProjectRecord = {
      id,
      name: v.name,
      createdAt: at - DAY,
      updatedAt: at,
      settings: { ...DEFAULT_SETTINGS, ...v.settings },
      logoName: v.logo?.name ?? null,
      thumbnail: null,
    }
    puts.push(tx.objectStore('projects').put(record))
    if (v.logo) puts.push(tx.objectStore('logos').put(v.logo.blob, id))
  })
  await Promise.all([...puts, tx.done])
}
