import { useEffect } from 'react'

/**
 * The editor's click: one short sound each time a control is pressed (her ask, 7 Dec: "on every click inside
 * the editor"). Her pick is Buzz from bencho.dev/sounds/buzz. Using a Bencho sound in a project needs Bencho
 * Pro (its download is a WAV), so until that file is here the editor plays a stand-in of our own, made below.
 * To use Buzz: put the WAV at public/sounds/buzz.wav and set FILE to '/sounds/buzz.wav'.
 *
 * What counts as a click: pressing a button, a link, a tab, a card, a tile, a checkbox or the player's track,
 * with the pointer (on press, not release, so it lands with the finger) or the keyboard (Enter or Space on a
 * control, and Space for play and pause). Not typing, not clicking into a text field, not dragging, not a
 * disabled control, and not a press on empty space, where nothing happens.
 */

/** The sound's file, served from public/. null = the stand-in. */
const FILE: string | null = null
/** How loud, 0 to 1. The file plays at its own level; the stand-in is made quiet enough already. */
const GAIN = 1

const CONTROL = [
  'button',
  'a[href]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  ...['button', 'radio', 'tab', 'checkbox', 'switch', 'slider', 'option', 'menuitem', 'menuitemradio', 'menuitemcheckbox'].map(
    (r) => `[role="${r}"]`,
  ),
].join(', ')

let ctx: AudioContext | null = null
let sound: AudioBuffer | null = null
let loading: Promise<void> | null = null

/** Gets the sound ready (once). Decoded in an offline context so nothing asks to play before a gesture. */
function load(): Promise<void> {
  loading ??= (async () => {
    if (FILE) {
      try {
        const res = await fetch(FILE)
        if (res.ok) {
          sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await res.arrayBuffer())
          return
        }
      } catch {
        // falls through to the stand-in
      }
    }
    sound = standIn(48000)
  })()
  return loading
}

/**
 * The stand-in: a short, soft tick (a sine that drops from 1500 to 1100 Hz in 10 ms, a faint overtone, a
 * 0.6 ms rise and a 5 ms fall, 30 ms in all). Ours, not a copy of Buzz: it only stands in until the file is here.
 */
function standIn(rate: number): AudioBuffer {
  const n = Math.round(rate * 0.03)
  const buf = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: rate })
  const y = buf.getChannelData(0)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const f = 1100 + 400 * Math.exp(-t / 0.004)
    phase += (2 * Math.PI * f) / rate
    const rise = Math.min(1, t / 0.0006)
    const fall = Math.exp(-t / 0.005)
    const tail = Math.min(1, (n - i) / (rate * 0.002))
    y[i] = 0.3 * rise * fall * tail * (Math.sin(phase) + 0.18 * Math.sin(2.01 * phase))
  }
  return buf
}

/** Plays it. The audio context starts on the first press (browsers only allow sound after a gesture). */
function play() {
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  if (ctx.state === 'suspended') void ctx.resume()
  if (!sound) return void load()
  const src = new AudioBufferSourceNode(ctx, { buffer: sound })
  if (GAIN === 1) src.connect(ctx.destination)
  else src.connect(new GainNode(ctx, { gain: GAIN })).connect(ctx.destination)
  src.start()
}

function isTextField(el: HTMLElement): boolean {
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true
  return el.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|reset|file)$/.test((el as HTMLInputElement).type)
}

function controlOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  const el = target.closest<HTMLElement>(CONTROL)
  if (!el) return null
  if (el.matches(':disabled') || el.closest('[aria-disabled="true"], [data-disabled]')) return null
  return el
}

/** Mount once on a page (the editor): every press of a control on that page clicks. */
export function useClickSound() {
  useEffect(() => {
    void load()
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (controlOf(e.target)) play()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code !== 'Space' && e.key !== 'Enter') return
      const target = e.target as HTMLElement
      if (isTextField(target)) return
      if (e.code === 'Space') return play() // a control presses, or anywhere else Space plays and pauses (Preview)
      const control = controlOf(target)
      if (control && control.getAttribute('role') !== 'slider') play()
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
