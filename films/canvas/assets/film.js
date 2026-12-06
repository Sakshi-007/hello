/**
 * "A canvas full of their work": builds the canvas (skeleton cards on a clean grid,
 * the welcome in a clearing) and the one paused timeline HyperFrames seeks.
 *
 * Ported from idea 2's last round on the /ideas page (src/ideas/canvasful.ts and
 * fakeui.ts, rounds 3 and 4), with its lessons: generic skeleton cards, never a
 * company's own screens; no floor plans; comment words that fit their card; a mask,
 * never a zoom. New: one drag instead of two, so less moves ("too busy, too much
 * movement"), and the cards hold still inside.
 *
 * Everything on screen is a function of the timeline's time: no clocks, no random.
 */
;(function () {
  'use strict'

  /* ---------------------------------------------------------------- inputs */

  const LOGOS = window.FILM_LOGOS
  const declared = (window.__hyperframes && window.__hyperframes.getVariables && window.__hyperframes.getVariables()) || {}
  const query = new URLSearchParams(location.search)
  const pick = (id) => query.get(id) || declared[id] || ''
  const key = LOGOS[pick('logo')] ? pick('logo') : 'honeycomb'
  const LOGO = LOGOS[key]
  const COMPANY = pick('company') || LOGO.name
  const BRAND = pick('accent') || LOGO.colour

  /* ---------------------------------------------------------------- the frame */

  /** The page: tldraw.com below the browser strip, 1920 x 1030. */
  const W = 1920
  const H = 1030
  /** The canvas closed into a selected picture (her frame: 80% wide, between tldraw's top bar and its toolbar). */
  const WIN = { x: 192, y: 137, w: 1536, h: 771 }

  /* ---------------------------------------------------------------- colour */

  const hexToRgb = (hex) => {
    const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const rgbToHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
  const mix = (a, b, t) => {
    const ca = hexToRgb(a)
    const cb = hexToRgb(b)
    return rgbToHex(ca.map((v, i) => v + (cb[i] - v) * t))
  }
  const lum = (hex) => {
    const ch = hexToRgb(hex).map((x) => {
      const s = x / 255
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
  }
  const contrast = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }

  /** The one accent, darkened until it reads on white (a white logo gives grey), and its tints. */
  let accent = BRAND
  for (let i = 0; i < 8 && contrast(accent, '#ffffff') < 3; i++) accent = mix(accent, '#000000', 0.18)
  const L = {
    accent,
    tint: mix(accent, '#ffffff', 0.9),
    tint2: mix(accent, '#ffffff', 0.72),
    deep: mix(accent, '#0b0b0d', 0.62),
  }
  /** Where words would be: titles a little darker than the lines of text. */
  const TITLE = '#d9dce1'
  const LINE = '#eaecef'
  const SOFT = '#f4f5f7'
  const TL = {
    black: '#1d1d1d',
    grey: '#9fa8b2',
    lightViolet: '#e085f4',
    violet: '#ae3ec9',
    blue: '#4465e9',
    lightBlue: '#4ba1f1',
    yellow: '#f1ac4b',
    orange: '#e16919',
    green: '#099268',
    lightGreen: '#4cb05e',
    lightRed: '#f87777',
    red: '#e03131',
  }

  /* ---------------------------------------------------------------- svg kit */

  const f = (n) => Math.round(n * 100) / 100
  let uid = 0
  function rect(x, y, w, h, r, fill, extra = '') {
    if (w <= 0 || h <= 0) return ''
    r = Math.max(0, Math.min(r, w / 2, h / 2))
    return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}" fill="${fill}"${extra}/>`
  }
  const bar = (x, y, w, h = 7, fill = LINE) => (w > 0 ? rect(x, y, w, h, h / 2, fill) : '')
  const dot = (x, y, r, fill) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>`

  /** Lines of text filling a column, from y down to `bottom`; widths from a fixed pattern. */
  function lines(x, y, w, bottom, seed = 0, pitch = 15) {
    const P = [1, 0.93, 0.97, 0.62, 0, 1, 0.88, 0.95, 0.48, 0, 0.96, 1, 0.71]
    let s = ''
    for (let i = 0; y + 7 <= bottom; i++, y += pitch) {
      const k = P[(i + seed) % P.length]
      if (k) s += bar(x, y, w * k)
    }
    return s
  }

  /** A picture, as skeletons draw one: a tinted block with a sun and two hills. */
  function picture(x, y, w, h, r) {
    const g = Math.min(w, h) * 0.3
    const cx = x + w / 2
    const cy = y + h / 2
    const pts = [
      [cx - g * 0.55, cy + g * 0.36],
      [cx - g * 0.16, cy - g * 0.12],
      [cx + g * 0.1, cy + g * 0.16],
      [cx + g * 0.24, cy + g * 0.02],
      [cx + g * 0.55, cy + g * 0.36],
    ]
    return (
      rect(x, y, w, h, r, L.tint) +
      dot(cx + g * 0.3, cy - g * 0.28, g * 0.13, L.tint2) +
      `<polygon points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="${L.tint2}" stroke="${L.tint2}" stroke-width="${f(g * 0.06)}" stroke-linejoin="round"/>`
    )
  }

  /** A smooth line through points (Catmull-Rom as cubic Béziers). */
  function smooth(pts) {
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[Math.min(pts.length - 1, i + 2)]
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
    }
    return d
  }

  /* ---------------------------------------------------------------- the cards */

  const PAD = 18
  const CARDS = {
    images: [
      ['picture', 'plain', [[2, 2], [1, 1], [1, 2]]],
      ['video', 'clip', [[2, 1]]],
      ['screen', 'phone', [[1, 2]]],
      ['picture', 'caption', [[1, 2], [1, 1]]],
      ['screen', 'web', [[2, 1]]],
      ['slides', 'deck', [[2, 1]]],
    ],
    text: [
      ['chat', 'ask', [[1, 2], [1, 1]]],
      ['doc', 'note', [[1, 1], [1, 2]]],
      ['doc', 'article', [[1, 2], [1, 1]]],
      ['chat', 'picture', [[1, 2]]],
      ['tasks', 'list', [[1, 1], [1, 2]]],
    ],
    graphs: [
      ['chart', 'line', [[2, 1], [1, 1]]],
      ['chart', 'bars', [[1, 1], [2, 1]]],
      ['chart', 'donut', [[1, 1]]],
      ['flow', 'nodes', [[2, 1], [2, 2]]],
      ['table', 'rows', [[2, 1], [2, 2]]],
    ],
  }
  /** Images, text and graphs, alternating. */
  const DECK = []
  for (let i = 0; i < 6; i++) for (const k of ['images', 'text', 'graphs']) if (CARDS[k][i]) DECK.push({ kind: CARDS[k][i][0], variant: CARDS[k][i][1], spans: CARDS[k][i][2] })

  /** Generic words that fit the card they're left on. */
  const WORDS = {
    picture: 'love this',
    video: 'love this one',
    screen: 'ship it',
    slides: 'looks great',
    chat: 'nice prompt',
    doc: 'v2 next week?',
    tasks: 'on it',
    chart: 'nice jump here',
    flow: 'add a step here?',
    table: 'numbers look right',
  }
  const COMMENTS = [
    ['Maya', '2m', TL.violet],
    ['Sam', '6m', TL.green],
    ['Jo', '1h', TL.blue],
  ]

  const DRAW = {
    picture(w, h, v) {
      if (v === 'caption') {
        const ph = h - 58
        return picture(8, 8, w - 16, ph - 8, 9) + bar(14, ph + 14, w * 0.58, 8, TITLE) + bar(14, ph + 30, w * 0.38)
      }
      return picture(8, 8, w - 16, h - 16, 9)
    },
    video(w, h) {
      const r = Math.min(w, h) * 0.13
      const cy = h / 2 - 8
      const done = 0.35
      const x0 = PAD + 6
      const x1 = w - PAD - 6
      const y = h - 28
      return (
        rect(8, 8, w - 16, h - 16, 9, L.deep) +
        dot(w / 2, cy, r, 'rgba(255,255,255,0.94)') +
        `<polygon points="${f(w / 2 - r * 0.3)},${f(cy - r * 0.42)} ${f(w / 2 + r * 0.48)},${f(cy)} ${f(w / 2 - r * 0.3)},${f(cy + r * 0.42)}" fill="${L.deep}"/>` +
        rect(x0, y - 2, x1 - x0, 4, 2, 'rgba(255,255,255,0.26)') +
        rect(x0, y - 2, (x1 - x0) * done, 4, 2, '#ffffff') +
        dot(x0 + (x1 - x0) * done, y, 5, '#ffffff')
      )
    },
    screen(w, h, v) {
      if (v === 'web') {
        let s = `<path d="M0 28V14A14 14 0 0 1 14 0H${f(w - 14)}A14 14 0 0 1 ${f(w)} 14V28Z" fill="${SOFT}"/>`
        for (let i = 0; i < 3; i++) s += dot(16 + i * 12, 14, 3.5, TITLE)
        s += rect(w / 2 - w * 0.18, 7, w * 0.36, 14, 7, '#ffffff')
        const top = 28
        const half = w * 0.46
        const x = PAD + 4
        s += bar(x, top + 18, 26, 7, TITLE)
        for (let i = 0; i < 3; i++) s += bar(w - PAD - 4 - (3 - i) * 34 + 6, top + 18, 24, 6)
        const y0 = top + Math.max(46, (h - top) * 0.3)
        s += bar(x, y0, half - 20, 14, TITLE) + bar(x, y0 + 22, (half - 20) * 0.7, 14, TITLE)
        s += bar(x, y0 + 48, (half - 20) * 0.9) + bar(x, y0 + 61, (half - 20) * 0.62)
        if (y0 + 82 + 26 < h) s += rect(x, y0 + 80, 76, 26, 13, L.accent)
        return s + picture(half + 10, top + 42, w - half - 10 - PAD, h - top - 42 - PAD, 10)
      }
      const p = 16
      let s = bar(p + 4, 14, 22, 6, TITLE) + bar(w - p - 28, 14, 24, 6, TITLE)
      s += dot(p + 12, 48, 12, L.tint2) + bar(p + 32, 40, w * 0.4, 9, TITLE) + bar(p + 32, 54, w * 0.26, 6)
      const py = 74
      const ph = Math.min(h * 0.3, w * 0.75)
      s += picture(p, py, w - 2 * p, ph, 12)
      let y = py + ph + 22
      const bottom = h - 98
      for (let i = 0; y + 30 <= bottom; i++, y += 46) {
        s += dot(p + 15, y + 12, 15, i === 0 ? L.tint2 : SOFT)
        s += bar(p + 40, y + 3, (w - 2 * p - 40) * (i % 2 ? 0.7 : 0.86), 8, TITLE)
        s += bar(p + 40, y + 17, (w - 2 * p - 40) * (i % 2 ? 0.5 : 0.62))
      }
      s += rect(p, h - 92, w - 2 * p, 36, 18, L.accent) + bar(w / 2 - 30, h - 77, 60, 6, 'rgba(255,255,255,0.7)')
      for (let i = 0; i < 4; i++) s += dot(p + ((w - 2 * p) * (i + 0.5)) / 4, h - 28, 6, i === 0 ? L.accent : TITLE)
      return s
    },
    chat(w, h, v) {
      const ih = 38
      const iy = h - PAD + 4 - ih
      const sx = w - 12 - ih / 2
      const sy = iy + ih / 2
      let s = rect(12, iy, w - 24, ih, ih / 2, SOFT) + rect(28, iy + 12, 2, ih - 24, 1, L.accent)
      s += dot(sx, sy, ih / 2 - 5, L.accent)
      s += `<path d="M${f(sx)} ${f(sy + 6)}V${f(sy - 6)}M${f(sx - 5)} ${f(sy - 1)}L${f(sx)} ${f(sy - 6)}L${f(sx + 5)} ${f(sy - 1)}" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
      // The thread, from the bottom up, as chats are: the answer, then the question.
      const id = `c${uid++}`
      let t = ''
      let y = iy - 16
      const answer = (pic) => {
        const bw = w - 2 * PAD - 26
        const hgt = pic ? 98 : 0
        const top = y - (3 * 14 + hgt)
        for (let i = 0; i < 3; i++) t += bar(PAD + 26, top + i * 14 + (pic ? hgt : 0), bw * [0.95, 1, 0.6][i])
        if (pic) t += picture(PAD + 26, top, Math.min(bw, 150), hgt - 12, 9)
        t += dot(PAD + 9, top + 4, 9, L.tint2)
        y = top - 18
      }
      const question = (k) => {
        const bw = (w - 2 * PAD) * k
        const bh = 42
        t += rect(w - PAD - bw, y - bh, bw, bh, 14, L.tint)
        t += bar(w - PAD - bw + 14, y - bh + 13, bw - 28, 6, L.tint2) + bar(w - PAD - bw + 14, y - bh + 25, (bw - 28) * 0.6, 6, L.tint2)
        y -= bh + 18
      }
      if (v === 'picture') {
        answer(true)
        question(0.7)
        answer(false)
        question(0.55)
      } else {
        answer(false)
        question(0.72)
        answer(false)
        question(0.5)
      }
      return s + `<clipPath id="${id}"><rect width="${f(w)}" height="${f(iy - 6)}"/></clipPath><g clip-path="url(#${id})">${t}</g>`
    },
    doc(w, h, v) {
      let s = ''
      let y = PAD
      if (v === 'article') {
        const ph = Math.min(h * 0.36, 150)
        s += picture(8, 8, w - 16, ph, 9)
        y = ph + 26
      } else {
        s += rect(PAD, y, 40, 14, 7, L.tint)
        y += 26
      }
      s += bar(PAD, y, (w - 2 * PAD) * 0.72, 11, TITLE) + bar(PAD, y + 17, (w - 2 * PAD) * 0.45, 11, TITLE)
      return s + lines(PAD, y + 44, w - 2 * PAD, h - PAD, v === 'article' ? 5 : 0)
    },
    chart(w, h, v) {
      let s = bar(PAD, PAD + 2, 54) + bar(PAD, PAD + 16, 84, 14, TITLE)
      if (v === 'donut') {
        const top = PAD + 44
        const r = Math.min((h - top - PAD) / 2, w * 0.24)
        const cx = PAD + r
        const cy = top + (h - top - PAD) / 2
        const parts = [
          [0.52, L.accent],
          [0.3, L.tint2],
          [0.18, LINE],
        ]
        let a = -Math.PI / 2
        const R = r * 0.82
        for (const [k, col] of parts) {
          const a0 = a + 0.03
          const a1 = a + k * Math.PI * 2 - 0.03
          const large = a1 - a0 > Math.PI ? 1 : 0
          s += `<path d="M${f(cx + R * Math.cos(a0))} ${f(cy + R * Math.sin(a0))}A${f(R)} ${f(R)} 0 ${large} 1 ${f(cx + R * Math.cos(a1))} ${f(cy + R * Math.sin(a1))}" stroke="${col}" stroke-width="${f(r * 0.34)}" fill="none"/>`
          a += k * Math.PI * 2
        }
        const lx = cx + r + 22
        const lw = w - PAD - lx
        parts.forEach(([, col], i) => {
          const y = cy - 22 + i * 22
          s += dot(lx + 5, y, 5, col) + bar(lx + 16, y - 3.5, lw - 16 - (i === 1 ? 14 : 0))
        })
        return s
      }
      const x0 = PAD
      const x1 = w - PAD
      const y0 = PAD + 50
      const y1 = h - PAD - 4
      for (let i = 0; i <= 2; i++) {
        const y = y1 - ((y1 - y0) * i) / 2
        s += rect(x0, y - 0.5, x1 - x0, 1, 0, i === 0 ? TITLE : SOFT)
      }
      if (v === 'bars') {
        const BARS = [0.42, 0.58, 0.5, 0.72, 0.64, 0.8, 0.56, 0.9, 0.7, 0.62, 0.84, 0.76]
        const n = w > 360 ? 12 : 7
        const gap = (x1 - x0) / n
        const bw = gap * 0.56
        for (let i = 0; i < n; i++) {
          const bh = (y1 - y0) * BARS[i] * 0.92
          s += rect(x0 + i * gap + (gap - bw) / 2, y1 - bh, bw, bh, Math.min(4, bw / 2), i === n - 2 ? L.accent : L.tint2)
        }
        return s
      }
      const SERIES = [0.32, 0.4, 0.36, 0.5, 0.46, 0.58, 0.54, 0.66, 0.62, 0.74, 0.7, 0.84]
      const n = w > 360 ? 12 : 8
      const pts = []
      for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / (n - 1), y1 - (y1 - y0) * SERIES[i + 12 - n] * 0.95])
      const line = smooth(pts)
      s += `<path d="${line}L${f(x1)} ${f(y1)}L${f(x0)} ${f(y1)}Z" fill="${L.tint}"/>`
      s += `<path d="${line}" stroke="${L.accent}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`
      // The hover point, resting on the line.
      const fi = 0.62 * (n - 1)
      const i = Math.floor(fi)
      const k = fi - i
      const hx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k
      const hy = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k * k * (3 - 2 * k))
      s += rect(hx - 0.5, y0, 1, y1 - y0, 0, TITLE) + dot(hx, hy, 6, '#ffffff')
      s += `<circle cx="${f(hx)}" cy="${f(hy)}" r="5" stroke="${L.accent}" stroke-width="2.5" fill="none"/>`
      return s
    },
    tasks(w, h) {
      let s = bar(PAD, PAD + 2, w * 0.42, 11, TITLE) + rect(w - PAD - 28, PAD, 28, 15, 7.5, L.tint)
      const DONE = [true, true, false, true, false, false, true, false]
      const WS = [0.86, 0.64, 0.92, 0.55, 0.78, 0.7, 0.6, 0.84]
      for (let i = 0, y = PAD + 40; y + 18 <= h - PAD + 4; i++, y += 34) {
        const done = DONE[i % DONE.length]
        const x = PAD + 9
        const cy = y + 9
        const r = 9
        if (done) {
          s += dot(x, cy, r, L.accent)
          s += `<path d="M${f(x - r * 0.42)} ${f(cy + r * 0.02)}L${f(x - r * 0.1)} ${f(cy + r * 0.34)}L${f(x + r * 0.45)} ${f(cy - r * 0.3)}" stroke="#fff" stroke-width="${f(r * 0.22)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
        } else {
          s += `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(r - 0.75)}" stroke="${TITLE}" stroke-width="1.5" fill="none"/>`
        }
        s += bar(PAD + 28, y + 5, (w - 2 * PAD - 28) * WS[i % WS.length], 8, done ? LINE : TITLE)
        if (i > 0) s += rect(PAD + 28, y - 8.5, w - 2 * PAD - 28, 1, 0, SOFT)
      }
      return s
    },
    slides(w, h) {
      const face = (x, y, sw, sh, full) => {
        let s = rect(x, y, sw, sh, Math.max(3, sw * 0.02), SOFT)
        const p = sw * 0.07
        if (!full) return s + bar(x + p, y + p, sw * 0.4, Math.max(3, sh * 0.1), TITLE) + rect(x + sw * 0.55, y + p, sw * 0.45 - p, sh - 2 * p, 3, L.tint2)
        const th = sh * 0.085
        s += bar(x + p, y + p, sw * 0.36, th, TITLE) + bar(x + p, y + p + th * 1.5, sw * 0.24, th, TITLE)
        for (let i = 0; i < 3; i++) s += bar(x + p, y + p + th * 3.6 + i * sh * 0.075, sw * [0.34, 0.3, 0.22][i], Math.max(4, sh * 0.03))
        return s + picture(x + sw * 0.52, y + p, sw * 0.48 - p, sh - 2 * p, 6)
      }
      const ih = h - 16
      let sw = ih * (16 / 9)
      const room = w - 16 - sw - 8
      const tw = Math.min(room, ((ih - 12) / 3) * (16 / 9))
      let s = ''
      if (tw >= 70) {
        const th = tw * (9 / 16)
        for (let i = 0; i < 3; i++) {
          const ty = 8 + i * (th + 6)
          s += face(8, ty, tw, th, false)
          if (i === 0) s += rect(7, ty - 1, tw + 2, th + 2, 4, 'none', ` stroke="${L.accent}" stroke-width="2"`)
        }
        return s + face(w - 8 - sw, 8, sw, ih, true)
      }
      sw = w - 16
      s += face(8, 8, sw, Math.min(ih - 16, sw * (9 / 16)), true)
      for (let i = 0; i < 4; i++) s += dot(w / 2 - 18 + i * 12, h - 14, 3, i === 0 ? L.accent : TITLE)
      return s
    },
    flow(w, h) {
      const nw = Math.min(w * 0.22, 120)
      const nh = Math.min(h * 0.2, 46)
      const m = PAD + 4
      const N = [
        [m, h / 2 - nh / 2],
        [w / 2 - nw / 2, h * 0.27 - nh / 2],
        [w / 2 - nw / 2, h * 0.73 - nh / 2],
        [w - m - nw, h / 2 - nh / 2],
      ]
      let s = ''
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
      ]) {
        const x0 = N[a][0] + nw
        const y0 = N[a][1] + nh / 2
        const x1 = N[b][0] - 6
        const y1 = N[b][1] + nh / 2
        const mx = (x0 + x1) / 2
        s += `<path d="M${f(x0)} ${f(y0)}C${f(mx)} ${f(y0)} ${f(mx)} ${f(y1)} ${f(x1)} ${f(y1)}" stroke="#bcc1c8" stroke-width="1.5" stroke-linecap="round" fill="none"/>`
        s += `<polygon points="${f(x1 + 6)},${f(y1)} ${f(x1 - 1)},${f(y1 - 4.5)} ${f(x1 - 1)},${f(y1 + 4.5)}" fill="#bcc1c8"/>`
      }
      N.forEach(([x, y], i) => {
        const out = i === 3
        s += rect(x, y, nw, nh, 9, out ? L.tint : '#ffffff')
        s += rect(x + 0.75, y + 0.75, nw - 1.5, nh - 1.5, 9, 'none', ` stroke="${out ? L.accent : TITLE}" stroke-width="1.5"`)
        s += dot(x + 14, y + nh / 2, 5, out ? L.accent : L.tint2) + bar(x + 26, y + nh / 2 - 3.5, nw - 40, 7, out ? L.tint2 : TITLE)
      })
      return s
    },
    table(w, h) {
      let s = bar(PAD, PAD + 2, 90, 11, TITLE)
      const x0 = PAD
      const x1 = w - PAD
      const cols = w > 360 ? [0.36, 0.22, 0.2, 0.22] : [0.5, 0.25, 0.25]
      const xs = cols.map((_, i) => x0 + cols.slice(0, i).reduce((a, b) => a + b, 0) * (x1 - x0))
      const hy = PAD + 30
      s += rect(x0 - 6, hy, x1 - x0 + 12, 24, 6, SOFT)
      xs.forEach((x, i) => (s += bar(x + (i === 0 ? 4 : 0), hy + 8.5, (x1 - x0) * cols[i] * 0.45, 7, TITLE)))
      const STATUS = [true, false, true, true, false, true, false, true]
      for (let r = 0, y = hy + 34; y + 20 <= h - PAD + 4; r++, y += 30) {
        if (r > 0) s += rect(x0, y - 7, x1 - x0, 1, 0, SOFT)
        s += dot(x0 + 12, y + 8, 7, r % 3 === 0 ? L.tint2 : SOFT)
        s += bar(x0 + 26, y + 4.5, (x1 - x0) * cols[0] * [0.62, 0.5, 0.7, 0.45][r % 4], 7, TITLE)
        for (let c = 1; c < cols.length - 1; c++) s += bar(xs[c], y + 4.5, (x1 - x0) * cols[c] * [0.6, 0.45, 0.7][(r + c) % 3])
        const on = STATUS[r % STATUS.length]
        s += rect(xs[xs.length - 1], y + 1, Math.min(56, (x1 - x0) * cols[cols.length - 1] * 0.8), 14, 7, on ? L.tint : SOFT)
      }
      return s
    },
  }

  function cardHtml(it, x, y) {
    const radius = it.kind === 'screen' && it.variant === 'phone' ? 24 : 14
    return `<div class="card" style="left:${x}px;top:${y}px;width:${it.w}px;height:${it.h}px;border-radius:${radius}px"><svg width="${it.w}" height="${it.h}" viewBox="0 0 ${it.w} ${it.h}">${DRAW[it.kind](it.w, it.h, it.variant)}</svg></div>`
  }

  function commentHtml(it, x, y) {
    const [who, when, colour] = COMMENTS[it.comment % COMMENTS.length]
    const px = f(x + it.w * 0.86)
    const py = f(y + Math.min(it.h * 0.22, 70))
    let s = `<div class="pin" style="left:${px}px;top:${py}px"><b style="background:${colour}">${who[0]}</b></div>`
    if (it.open) s += `<div class="preview" style="left:${px}px;top:${py}px;--who:${colour}"><p>${who}<em>${when}</em></p><q>${WORDS[it.kind]}</q></div>`
    return s
  }

  /* ---------------------------------------------------------------- the grid */

  /** Square modules, cards one gutter apart, plus marks every half module. */
  const MOD = 300
  const GUTTER = 60
  /**
   * The canvas repeats along two vectors (in modules). The camera travels P in one
   * loop, so the next welcome is P away: right and down, close to the frame's diagonal,
   * out of sight from the first. Q is square to it and far, so no other welcome shows.
   */
  const P = [6, 3]
  const Q = [-4, 8]
  const DET = P[0] * Q[1] - P[1] * Q[0]
  const canon = (i, j) => {
    const a = Math.floor((i * Q[1] - j * Q[0]) / DET)
    const b = Math.floor((P[0] * j - P[1] * i) / DET)
    return [i - a * P[0] - b * Q[0], j - a * P[1] - b * Q[1]]
  }
  const cellKey = (i, j) => canon(i, j).join(',')
  /** How far apart two cells are on the repeating canvas, in modules. */
  const apart = (di, dj) => {
    let best = Infinity
    for (let m = -2; m <= 2; m++) for (let n = -2; n <= 2; n++) best = Math.min(best, Math.hypot(di + m * P[0] + n * Q[0], dj + m * P[1] + n * Q[1]))
    return best
  }

  // The welcome: the logo big, "Welcome to tldraw" centred under it, smaller.
  const aspect = LOGO.w / LOGO.h
  const lw = Math.min(W * 0.34, H * 0.2 * aspect)
  const lh = lw / aspect
  const font = Math.round(Math.min(H, W * 1.2) * 0.042)
  const gap = font * 1.05
  const lockH = lh + gap + font * 0.75
  const lockW = Math.max(lw, font * 8.6)
  // Its clearing, a few modules round it, so the cards peek in.
  const cw = Math.max(Math.ceil((lockW + 160) / MOD), Math.floor((W * 0.63) / MOD))
  const ch = Math.max(Math.ceil((lockH + 90) / MOD), Math.floor((H * 0.58) / MOD))
  const X0 = (-cw * MOD) / 2
  const Y0 = (-ch * MOD) / 2

  // A small seeded generator, so the canvas is the same on every render.
  let seed = 20261206
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const used = new Set()
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) used.add(cellKey(i, j))
  const fits = (i, j, sw, sh) => {
    for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) if (used.has(cellKey(i + a, j + b))) return false
    return true
  }
  const placed = []
  const best = (i, j) => {
    const far = (c) => placed.reduce((d, p) => (p.card === c ? Math.min(d, apart(i - p.i, j - p.j)) : d), Infinity)
    const count = (c) => placed.filter((p) => p.card === c).length
    return DECK.map((c, n) => [c, Math.min(4, far(c)) * 1000 - count(c) * 10 - n * 0.01])
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c)
  }
  // One big card (four modules) for about every fifteen, so something leads.
  const maxBig = Math.max(1, Math.round((DET - cw * ch) / 15))
  let bigs = 0
  const items = []
  // Visit each cell of the repeating tile once, row by row.
  for (let j = Math.min(0, P[1], Q[1]); j <= Math.max(P[1], Q[1], P[1] + Q[1]); j++) {
    for (let i = Math.min(0, P[0], Q[0]); i <= Math.max(P[0], Q[0], P[0] + Q[0]); i++) {
      const [ci, cj] = canon(i, j)
      if (ci !== i || cj !== j || used.has(cellKey(i, j))) continue
      let hit = null
      for (const card of best(i, j)) {
        for (const [sw, sh] of card.spans) {
          const big = sw * sh > 2
          if (big && (bigs >= maxBig || rnd() < 0.4)) continue
          if (!fits(i, j, sw, sh)) continue
          hit = [card, sw, sh]
          if (big) bigs++
          break
        }
        if (hit) break
      }
      if (!hit) continue
      const [card, sw, sh] = hit
      for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) used.add(cellKey(i + a, j + b))
      placed.push({ i, j, card })
      const n = items.length
      const comment = n % 5 === 2 ? Math.floor(n / 5) % 3 : -1
      items.push({
        x: X0 + i * MOD + GUTTER / 2,
        y: Y0 + j * MOD + GUTTER / 2,
        w: sw * MOD - GUTTER,
        h: sh * MOD - GUTTER,
        kind: card.kind,
        variant: card.variant,
        comment,
        open: comment >= 0 && n % 10 === 2,
      })
    }
  }

  /* ---------------------------------------------------------------- the world */

  // The camera travels P (content moves right and down). Everything it can see on the way:
  const TRAVEL = [P[0] * MOD, P[1] * MOD]
  const M = 80
  const R = { x0: -TRAVEL[0] - W / 2 - M, x1: W / 2 + M, y0: -TRAVEL[1] - H / 2 - M, y1: H / 2 + M }
  const meets = (x, y, w, h) => x < R.x1 && x + w > R.x0 && y < R.y1 && y + h > R.y0
  const offsets = []
  for (let m = -3; m <= 3; m++) for (let n = -3; n <= 3; n++) offsets.push([(m * P[0] + n * Q[0]) * MOD, (m * P[1] + n * Q[1]) * MOD])

  const ox = R.x0
  const oy = R.y0
  let cards = ''
  let notes = ''
  let lockups = ''
  for (const [dx, dy] of offsets) {
    for (const it of items) {
      const x = it.x + dx
      const y = it.y + dy
      if (!meets(x, y, it.w + (it.open ? 340 : 40), it.h)) continue
      cards += cardHtml(it, f(x - ox), f(y - oy))
      if (it.comment >= 0) notes += commentHtml(it, x - ox, y - oy)
    }
    if (meets(dx - lockW / 2, dy - lockH / 2, lockW, lockH)) {
      lockups +=
        `<div class="lockup" style="left:${f(dx - ox - 450)}px;top:${f(dy - oy - lockH / 2)}px;width:900px">` +
        `<img src="assets/logos/${key}.png" alt="" style="width:${f(lw)}px;height:${f(lh)}px" />` +
        `<span style="font-size:${font}px;margin-top:${f(gap - font * 0.05)}px">Welcome to tldraw</span></div>`
    }
  }
  // tldraw's plus marks where the gutters cross, every half module, in the canvas's own ink.
  const half = MOD / 2
  const mark = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${half}" height="${half}"><path d="M${half / 2 - 7} ${half / 2}h14M${half / 2} ${half / 2 - 7}v14" stroke="rgba(29,29,29,0.16)" stroke-width="1.5"/></svg>`,
  )
  const bx = (((-ox - half / 2) % half) + half) % half
  const by = (((-oy - half / 2) % half) + half) % half
  const world = document.getElementById('world')
  world.style.width = `${R.x1 - R.x0}px`
  world.style.height = `${R.y1 - R.y0}px`
  world.innerHTML =
    `<div class="marks" style="left:0;top:0;width:${R.x1 - R.x0}px;height:${R.y1 - R.y0}px;background-image:url('data:image/svg+xml,${mark}');background-position:${f(bx)}px ${f(by)}px"></div>` +
    cards +
    lockups +
    notes

  document.getElementById('tl-title').textContent = COMPANY

  /* ---------------------------------------------------------------- the style panel */

  {
    const sp = document.getElementById('stylepanel')
    const col = (i) => 20 + i * 36
    const COLOURS = [TL.black, TL.grey, TL.lightViolet, TL.violet, TL.blue, TL.lightBlue, TL.yellow, TL.orange, TL.green, TL.lightGreen, TL.lightRed, TL.red]
    let s = ''
    COLOURS.forEach((c, i) => {
      const x = col(i % 4)
      const y = 20 + Math.floor(i / 4) * 36
      if (i === 0) s += `<div class="hint" style="left:${x}px;top:${y}px"></div>`
      s += `<i class="tl-icon sw" style="--src:url('assets/tldraw/color.svg');left:${x}px;top:${y}px;color:${c}"></i>`
    })
    // Opacity: a 3px track, its range in the selection blue, an 18px thumb with a 2px ring.
    s += `<div style="position:absolute;left:12px;top:132.5px;width:124px;height:3px;border-radius:1.5px;background:hsl(214,84%,56%)"></div>`
    s += `<div style="position:absolute;left:118px;top:124px;width:18px;height:18px;border-radius:50%;background:var(--tl-panel);box-shadow:inset 0 0 0 2px var(--tl-text-1)"></div>`
    s += `<div style="position:absolute;left:0;top:156px;width:148px;height:1px;background:hsl(0,0%,91%)"></div>`
    const rows = [
      [['fill-none', 'fill-semi', 'fill-solid', 'fill-pattern'], 0],
      [['dash-draw', 'dash-dashed', 'dash-dotted', 'dash-solid'], 0],
      [['size-small', 'size-medium', 'size-large', 'size-extra-large'], 1],
    ]
    rows.forEach(([icons, on], r) =>
      icons.forEach((icon, i) => {
        const x = col(i)
        const y = 184 + r * 40
        if (i === on) s += `<div class="hint" style="left:${x}px;top:${y}px"></div>`
        s += `<i class="tl-icon sw" style="--src:url('assets/tldraw/${icon}.svg');left:${x}px;top:${y}px;color:var(--tl-text-1)"></i>`
      }),
    )
    sp.innerHTML = s
  }

  /* ---------------------------------------------------------------- the motion */

  /**
   * One drag, 2 s to 6 s: tldraw's hand pulls the canvas for 0.7 s, speeding up, lets
   * go at full speed, and the canvas glides on and slows to a stop at the next
   * welcome. Speed is continuous where the hand lets go.
   */
  const T = 4
  const T1 = 0.7
  const S = T - T1
  const K = 2.5
  const N = 2
  const X1 = N / S / (K / T1 + N / S)
  const handEase = (u) => (K - 2) * u * u * u + (3 - K) * u * u
  const dragEase = (p) => {
    const t = p * T
    if (t <= T1) return X1 * handEase(t / T1)
    return X1 + (1 - X1) * (1 - Math.pow(1 - (t - T1) / S, N))
  }
  const D = Math.hypot(TRAVEL[0], TRAVEL[1])
  const dir = [TRAVEL[0] / D, TRAVEL[1] / D]

  const tl = gsap.timeline({ paused: true })

  // The canvas: world (0, 0), the welcome, at the page's centre; then P further on.
  const wx = W / 2 + ox
  const wy = H / 2 + oy
  tl.fromTo('#world', { x: wx, y: wy }, { x: wx + TRAVEL[0], y: wy + TRAVEL[1], duration: T, ease: dragEase }, 2)

  // The mask closes as the drag starts and opens as the next welcome glides in.
  const OPEN = 'inset(0px 0px 0px 0px)'
  const SHUT = `inset(${WIN.y}px ${W - WIN.x - WIN.w}px ${H - WIN.y - WIN.h}px ${WIN.x}px)`
  tl.fromTo('#win', { clipPath: OPEN }, { clipPath: SHUT, duration: 0.9, ease: 'power2.inOut' }, 2.0)
  tl.to('#win', { clipPath: OPEN, duration: 1.0, ease: 'power2.inOut' }, 4.9)

  // Shut, it's a selected picture: tldraw's handles, its image toolbar, its style panel;
  // delete and duplicate wake up. tldraw shows these at once, so they only blink in.
  const picked = ['#sel-g', '#imgbar', '#stylepanel', '#tray .live']
  tl.fromTo(picked, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, 2.86)
  tl.to(picked, { opacity: 0, duration: 0.08, ease: 'none' }, 4.84)
  // The zoom and the badge belong to the open canvas.
  tl.fromTo(['#zoom', '#badge'], { opacity: 1 }, { opacity: 0, duration: 0.35, ease: 'power1.out' }, 2.0)
  tl.to(['#zoom', '#badge'], { opacity: 1, duration: 0.35, ease: 'power1.in' }, 5.55)

  // The hand: comes in from the left, grabs, pulls with the canvas, lets go, rests
  // inside the window while the canvas glides, and leaves once the window is open.
  const grab = [600, 560]
  const pull = X1 * D
  const letGo = [grab[0] + dir[0] * pull, grab[1] + dir[1] * pull]
  const v1 = (K * pull) / T1
  const follow = (v1 * 0.35) / 4
  const rest = [letGo[0] + dir[0] * follow, letGo[1] + dir[1] * follow]
  tl.fromTo('#hand', { x: -70, y: 560 }, { x: grab[0], y: grab[1], duration: 0.6, ease: 'power2.out' }, 1.35)
  tl.set('#hand-open', { opacity: 0 }, 1.97)
  tl.set('#hand-closed', { opacity: 1 }, 1.97)
  tl.to('#hand', { x: letGo[0], y: letGo[1], duration: T1, ease: handEase }, 2.0)
  tl.set('#hand-open', { opacity: 1 }, 2.0 + T1)
  tl.set('#hand-closed', { opacity: 0 }, 2.0 + T1)
  tl.to('#hand', { x: rest[0], y: rest[1], duration: 0.35, ease: 'power4.out' }, 2.0 + T1)
  tl.to('#hand', { x: rest[0] + 560, y: H + 90, duration: 0.6, ease: 'power2.in' }, 5.95)

  // Hold to the end, so the timeline is the film's 8 s.
  tl.set({}, {}, 8)

  // Stills outside HyperFrames: ?t=<seconds> opens the film at that moment.
  if (query.get('t')) tl.time(Number(query.get('t')))

  window.__timelines = window.__timelines || {}
  window.__timelines['main'] = tl
})()
