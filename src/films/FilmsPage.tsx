import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SAMPLE_LOGOS } from '../lib/samples'
import '../lab/lab.css'
import '../ideas/ideas.css'
import './films.css'

/**
 * Films: Sakshi's ideas made as videos outside the tool, in HyperFrames (films/, one
 * project each), shown here the way the lab shows its loops: the film big, a bar to
 * pick the logo and play or scrub. Each film is a HyperFrames page with one paused
 * GSAP timeline; this page plays it by seeking that timeline every frame.
 *
 * Her plan (6 Dec 2026): make the videos free of the tool's constraints, get them
 * right, and only then work out how they fit the tool.
 */

interface Film {
  id: string
  /** Its idea's number in the quill session. */
  num: number
  title: string
  /** Sakshi's words. */
  note: string
  summary: string
  w: number
  h: number
  length: number
}

const FILMS: Film[] = [
  {
    id: 'canvas',
    num: 2,
    title: 'A canvas full of their work',
    note: 'What if even that black screen has handles inside it?',
    summary:
      'tldraw.com in a browser, its whole top bar there. Their logo, “Welcome to tldraw” under it, on a canvas of skeleton cards. tldraw’s hand drags the canvas away and it closes into a selected picture on tldraw’s black: handles, the picture’s toolbar, the style panel, the cards the same size. It glides on to the next welcome and opens again. One drag, 4 s on the welcome, 8 s in all; the last frame is the first.',
    w: 1920,
    h: 1080,
    length: 8,
  },
]

const STEP = 1 / 60
const keyOf = (fileName: string) => fileName.replace(/\.\w+$/, '')

interface Timeline {
  time(t: number): unknown
}
type FilmWindow = Window & { __timelines?: Record<string, Timeline> }

export function FilmsPage() {
  const q = new URLSearchParams(location.search)
  const [filmId, setFilmId] = useState(FILMS.some((f) => f.id === q.get('film')) ? q.get('film')! : FILMS[0].id)
  const [logo, setLogo] = useState(SAMPLE_LOGOS.some((s) => keyOf(s.fileName) === q.get('logo')) ? q.get('logo')! : 'honeycomb')
  const film = FILMS.find((f) => f.id === filmId)!

  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(0)
  const [ready, setReady] = useState(false)
  const timeRef = useRef(0)
  const tlRef = useRef<Timeline | null>(null)
  const frame = useRef<HTMLIFrameElement>(null)

  // Keep the address in step, so a link opens the same film and logo.
  useEffect(() => {
    const p = new URLSearchParams()
    if (filmId !== FILMS[0].id) p.set('film', filmId)
    if (logo !== 'honeycomb') p.set('logo', logo)
    const s = p.toString()
    history.replaceState(null, '', s ? `?${s}` : location.pathname)
  }, [filmId, logo])

  const seek = (t: number) => {
    const L = film.length
    timeRef.current = ((t % L) + L) % L
    tlRef.current?.time(timeRef.current)
    setTime(timeRef.current)
  }

  // A film is ready once its timeline is registered and its fonts and pictures are in.
  const onLoad = () => {
    const win = frame.current?.contentWindow as FilmWindow | null
    if (!win) return
    let tries = 0
    const wait = async () => {
      const tl = win.__timelines?.main
      if (!tl) {
        if (tries++ < 200) setTimeout(wait, 25)
        return
      }
      const doc = win.document
      await doc.fonts.ready
      await Promise.all([...doc.images].map((img) => img.decode().catch(() => undefined)))
      tlRef.current = tl
      tl.time(timeRef.current)
      setReady(true)
    }
    wait()
  }

  useEffect(() => {
    setReady(false)
    tlRef.current = null
  }, [filmId, logo])

  // Play: move the film's clock on with the page's, round the loop.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      if (last && tlRef.current) seek(timeRef.current + Math.min(0.1, (now - last) / 1000))
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, filmId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((x) => !x)
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault()
        setPlaying(false)
        seek(timeRef.current + (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 : STEP))
      } else if (e.key === '0') {
        seek(0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [film])

  // The film at its own size, scaled down to fit the stage.
  const stage = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.5)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => setScale(Math.min((el.clientWidth - 48) / film.w, (el.clientHeight - 48) / film.h))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [film])

  const src = `/film-src/${film.id}/index.html?logo=${encodeURIComponent(logo)}`

  return (
    <div className="lab ideas films">
      <aside className="lab-side">
        <header className="lab-head">
          <h1>Hello films</h1>
          <p>Sakshi’s ideas as films, made in HyperFrames outside the tool. Space pause · ←→ one frame (⇧ one second) · 0 back to the start</p>
        </header>
        <ol className="lab-list">
          {FILMS.map((f) => (
            <li key={f.id}>
              <button className={f.id === film.id ? 'on' : ''} onClick={() => setFilmId(f.id)}>
                <span className="num">{String(f.num).padStart(2, '0')}</span>
                <span className="txt">
                  <span className="title">{f.title}</span>
                  <span className="note">“{f.note}”</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <main className="lab-main">
        <div className="lab-bar">
          <label>
            Logo
            <select value={logo} onChange={(e) => setLogo(e.target.value)}>
              {SAMPLE_LOGOS.map((s) => (
                <option key={s.fileName} value={keyOf(s.fileName)}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <span className="films-size">16:9</span>
          <div className="lab-time">
            <button className="play" onClick={() => setPlaying((x) => !x)} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <input
              type="range"
              aria-label="Time"
              min={0}
              max={Math.round(film.length / STEP) - 1}
              value={Math.round(time / STEP)}
              onChange={(e) => {
                setPlaying(false)
                seek(Number(e.target.value) * STEP)
              }}
            />
            <span className="sec">{time.toFixed(2)}s</span>
          </div>
        </div>

        <div className="lab-stage" ref={stage}>
          <div className="films-frame" style={{ width: film.w * scale, height: film.h * scale }}>
            <iframe
              key={src}
              ref={frame}
              src={src}
              title={film.title}
              onLoad={onLoad}
              style={{ width: film.w, height: film.h, transform: `scale(${scale})`, opacity: ready ? 1 : 0 }}
            />
          </div>
        </div>

        <section className="lab-info">
          <p className="idea">{film.summary}</p>
        </section>
      </main>
    </div>
  )
}
