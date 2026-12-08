import type { Ctx } from '../kit'
import type { WelcomeArt } from '../making'
import { bakeFor, bakeLater, type Sticker } from '../../stickers/scene'
import { drawSticker, type Baked } from '../../stickers/bake'
import type { Material } from '../../stickers/designs'

/*
 * peel's stickers on the making, shared by both films the tool makes (moved here from Option D, T10). Each is baked
 * in the video's Sticker style: `material`, missing = digital, the films' own.
 */

/** The light every sticker on the making is drawn under. */
export const LIGHT = { band: 0, dir: [0.6, 0.8] as [number, number] }

/**
 * "Welcome to tldraw" on the making: peel's arrow sticker in Shantell Sans (her pick, 6 Dec night: "a good
 * time to add these stickers"). Her frames have it about half as wide as Google's
 * wordmark; it's sized by Google's, not by each logo, so a long logo doesn't get a bigger sticker.
 * Calm (Selection) has it too since T10 (her pick, 7 Dec: it had the older blue badge, which a Sticker style
 * couldn't change).
 */
const WELCOME: Sticker = { id: 'd-welcome', word: 1, design: 'arrow', rot: 0, seed: 111 }
const WELCOME_TEXT = 'Welcome to tldraw'
/** Both of peel's stickers on the making are this wide, of Google's wordmark (her frames: 0.52). */
export const STICK_W = 0.52
/** Turned clockwise a little, as in her frames; Option D's third sticker the other way, so the two balance. */
export const TILT = 0.12

/** Its die-cut's width at scale 1 (the bake pads 3 units round the cut). */
export const cutW = (x: { b: Baked; k: number }) => x.b.w - 6 * x.k
export const cutH = (x: { b: Baked; k: number }) => x.b.h - 6 * x.k

/** The welcome, `s` times its size on the making (STICK_W of Google's wordmark); baked sharper when bigger. */
export const peelWelcome = (s = 1, material: Material = 'digital'): WelcomeArt => (_ctx: Ctx, { z, google, u, draft, later }) => {
  const x = welcomeBake(2 * u * Math.max(1, s), material, draft, later)
  const w = (s * STICK_W * google) / z
  return {
    w,
    h: (w * cutH(x)) / cutW(x),
    tilt: TILT,
    draw: (ctx, cx, cy, k, lift) => {
      const scale = (k * w) / cutW(x)
      drawSticker(ctx, x.b, { x: cx, y: cy, rot: TILT, scale, lift, opacity: 1 }, LIGHT, u * Math.min(1, scale * 2))
    },
  }
}

/**
 * The welcome baked at `k` pixels a unit. In Option D's drop its `s` follows the logo's Size, so each step of the
 * Size slider wanted a new bake, longer than a frame (the slider's jank, 7 Dec). While the slider is held (`draft`)
 * the nearest bake made so far is drawn instead: the smallest at least as sharp, else the sharpest. Let go, and it's
 * baked exactly. (Its shape is the same in every material, so the sizes made are shared by all.)
 */
const welcomeKs: number[] = []
function welcomeBake(k: number, material: Material, draft = false, later = false): { b: Baked; k: number } {
  const nearest = () => welcomeKs.filter((m) => m >= k).sort((a, b) => a - b)[0] ?? Math.max(...welcomeKs)
  if (draft && welcomeKs.length) k = nearest()
  else if (later && welcomeKs.length && !welcomeKs.includes(k)) {
    // The stage, still (C3 finding 4): a new size bakes in the background (with the grid's stickers, shown all at
    // once); till then, the nearest it has.
    const b = bakeLater(WELCOME, WELCOME_TEXT, { face: 'shantell', material }, k)
    if (!b) return welcomeBake(nearest(), material)
  }
  if (!welcomeKs.includes(k)) {
    welcomeKs.push(k)
    if (welcomeKs.length > 24) welcomeKs.shift()
  }
  return { b: bakeFor(WELCOME, WELCOME_TEXT, { face: 'shantell', material }, k), k }
}
