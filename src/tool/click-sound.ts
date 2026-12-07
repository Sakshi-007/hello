import { useEffect } from 'react'

/**
 * The click: one short sound each time a control is pressed (her ask, 7 Dec: "on every click inside the
 * editor"). Later the same day she took it off the editor (overkill there) and kept it for /videos only: the Videos
 * page mounts useClickSound(). The tuner stays parked.
 *
 * The sound: she likes Buzz (bencho.dev/sounds/buzz: warm, about 24 ms at 344 Hz, a clean tone with no noise),
 * but a Bencho sound needs Bencho Pro to use. So the sounds here are from UI SFX (uisfx.com, by Romain Simon;
 * audio CC0, public/sounds/uisfx/LICENSE-AUDIO.txt): the five closest to Buzz, measured (length to -30 dB,
 * strongest frequency, how warm, how noisy) across its 864 one-shots. Zen's "press" is the closest: an almost
 * pure 316 Hz tone, warm, no noise, but twice as long. So the default lifts it 1.5 semitones (to about 344 Hz)
 * and fades it out by 24 ms. She tunes it by ear with the dev-only tuner (ClickTuner, parked with it); her
 * numbers then become CLICK_DEFAULT.
 *
 * What counts as a click: pressing a button, a link, a tab, a card, a tile, a checkbox or the player's track,
 * with the pointer (on press, not release, so it lands with the finger) or the keyboard (Enter or Space on a
 * control, and Space for play and pause). Not typing, not clicking into a text field, not dragging, not a
 * disabled control, and not a press on empty space, where nothing happens.
 */

export type ClickSound = { id: string; label: string; /** its strongest frequency, measured */ hz: number }

export const CLICK_SOUNDS: ClickSound[] = [
  { id: 'zen-press', label: 'Zen · press', hz: 316 },
  { id: 'zen-release', label: 'Zen · release', hz: 352 },
  { id: 'cinematic-typing', label: 'Cinematic · typing', hz: 375 },
  { id: 'zen-focus', label: 'Zen · focus', hz: 410 },
  { id: 'soft-typing', label: 'Soft · typing', hz: 492 },
]

export type ClickTuning = {
  sound: string
  /** In semitones: + is higher (and, as on a record, a little shorter). */
  pitch: number
  /** In ms: where the fade-out ends. 0 = the whole sound. */
  length: number
  /** 0 to 1. */
  volume: number
}

export const CLICK_DEFAULT: ClickTuning = { sound: 'zen-press', pitch: 1.5, length: 24, volume: 0.5 }

/** The frequency a tuning plays at, from the sound's measured one. */
export function tunedHz(t: ClickTuning): number {
  const s = CLICK_SOUNDS.find((c) => c.id === t.sound) ?? CLICK_SOUNDS[0]
  return s.hz * 2 ** (t.pitch / 12)
}

/* ------------------------------------------------------------------ tuning (dev: kept between reloads) */

const KEY = 'hello.clickTuning'
let tuning: ClickTuning = CLICK_DEFAULT
if (import.meta.env.DEV) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved && CLICK_SOUNDS.some((c) => c.id === saved.sound)) tuning = { ...CLICK_DEFAULT, ...saved }
  } catch {
    // keeps the default
  }
}

/** For the tuner: every sound ready, so the first press of each is heard. */
export function loadAllClickSounds() {
  for (const s of CLICK_SOUNDS) void load(s.id)
}

export function getClickTuning(): ClickTuning {
  return tuning
}

export function setClickTuning(t: ClickTuning) {
  tuning = t
  void load(t.sound)
  if (import.meta.env.DEV) localStorage.setItem(KEY, JSON.stringify(t))
}

/* ------------------------------------------------------------------ the sound */

let ctx: AudioContext | null = null
const buffers = new Map<string, AudioBuffer>()
const loading = new Map<string, Promise<void>>()

/**
 * Gets a sound ready (once). Decoded in an offline context, so nothing asks to play before a gesture. MP3s
 * start with a few ms of encoder silence: trimmed, or every click would land late.
 */
function load(id: string): Promise<void> {
  let p = loading.get(id)
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/sounds/uisfx/${id}.mp3`)
        if (!res.ok) return
        const decoded = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await res.arrayBuffer())
        buffers.set(id, trimStart(decoded))
      } catch {
        // stays silent rather than breaking a press
      }
    })()
    loading.set(id, p)
  }
  return p
}

function trimStart(buf: AudioBuffer): AudioBuffer {
  const x = buf.getChannelData(0)
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]))
  let start = 0
  while (start < x.length && Math.abs(x[start]) < peak * 0.003) start++
  start = Math.max(0, start - Math.round(buf.sampleRate * 0.0005))
  if (start === 0) return buf
  const out = new AudioBuffer({ length: x.length - start, numberOfChannels: 1, sampleRate: buf.sampleRate })
  out.copyToChannel(x.subarray(start), 0)
  return out
}

/** Plays it. The audio context starts on the first press (browsers only allow sound after a gesture). */
export function playClick(t: ClickTuning = tuning) {
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  if (ctx.state === 'suspended') void ctx.resume()
  const buf = buffers.get(t.sound)
  if (!buf) return void load(t.sound).then(() => buffers.has(t.sound) && playClick(t)) // first press, still loading
  const rate = 2 ** (t.pitch / 12)
  const src = new AudioBufferSourceNode(ctx, { buffer: buf, playbackRate: rate })
  const gain = new GainNode(ctx, { gain: t.volume })
  const now = ctx.currentTime
  const whole = buf.duration / rate
  const end = t.length > 0 ? Math.min(t.length / 1000, whole) : whole
  src.connect(gain).connect(ctx.destination)
  src.start(now)
  if (end < whole) {
    const fade = Math.min(0.008, end / 2)
    gain.gain.setValueAtTime(t.volume, now)
    gain.gain.setValueAtTime(t.volume, now + end - fade)
    gain.gain.linearRampToValueAtTime(0, now + end)
    src.stop(now + end + 0.002) // after start(): stopping a sound that hasn't started throws
  }
}

/* ------------------------------------------------------------------ what counts as a click */

const CONTROL = [
  'button',
  'a[href]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  ...['button', 'radio', 'tab', 'checkbox', 'switch', 'slider', 'option', 'menuitem', 'menuitemradio', 'menuitemcheckbox'].map(
    (r) => `[role="${r}"]`,
  ),
].join(', ')

function isTextField(el: HTMLElement): boolean {
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true
  return el.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|reset|file)$/.test((el as HTMLInputElement).type)
}

function controlOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  if (target.closest('[data-own-click]')) return null // plays its own (the tuner)
  const el = target.closest<HTMLElement>(CONTROL)
  if (!el) return null
  if (el.matches(':disabled') || el.closest('[aria-disabled="true"], [data-disabled]')) return null
  return el
}

/**
 * What Space does away from a control, as the page that listens for it decides (the Videos page's Stage: play and
 * pause), so the click follows the listener's own rule, and only while it's mounted.
 */
let spacePlays: ((target: HTMLElement) => boolean) | null = null

/** Space does something wherever `plays` says, until the returned call. */
export function listenForSpace(plays: (target: HTMLElement) => boolean): () => void {
  spacePlays = plays
  return () => {
    if (spacePlays === plays) spacePlays = null
  }
}

/** Mount once on a page (/videos, later): every press of a control on that page clicks. */
export function useClickSound() {
  useEffect(() => {
    void load(tuning.sound)
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (controlOf(e.target)) playClick()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code !== 'Space' && e.key !== 'Enter') return
      const target = e.target as HTMLElement
      if (isTextField(target) || target.closest('[data-own-click]')) return
      const control = controlOf(target)
      if (e.code === 'Space') {
        // A focused control presses; anywhere else, only where the page listening for Space says it does something
        // (listenForSpace: the Videos page's Stage, play and pause). On the sticker sheet or the art direction it
        // only scrolls, so no click.
        if (control || spacePlays?.(target)) playClick()
        return
      }
      if (control && control.getAttribute('role') !== 'slider') playClick()
    }
    // A touch press isn't a gesture that may start sound until it lifts: let the lift start it.
    const onPointerUp = () => {
      if (ctx?.state === 'suspended') void ctx.resume()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('pointerup', onPointerUp, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('pointerup', onPointerUp, true)
    }
  }, [])
}
