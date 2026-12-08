import type { Plugin } from 'vite'

/** A Vite plugin: the dev server answers /film-src/<film>/<file> from films/. */
export function filmFiles(): Plugin
