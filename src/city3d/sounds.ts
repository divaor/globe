// The recordings the streets of AD 79 are heard with (sound.ts), in data/city3d/sounds/: each one CC0 or in the public
// domain, cut and evened out for this by scripts/data/city3d/sounds.mjs; who made them and where they are from is in
// data/city3d/SOURCES.md. Without any the view has no sound button.
import type { Loop, Once } from './hear';

export interface SoundFile { file: string; /** how loud it is played, to sit with the others */ gain: number; /** of what sounds once: where each take starts, and how long it is (s) */ takes?: [number, number][] }

// (No recordings yet of hooves, hammers, sparrows, the wind, steps and a dog near by: those stay silent. How
// loud each one is was set by ear, 2026-12-22.)
export const SOUNDS: Partial<Record<Loop | Once, SoundFile>> = {
  crowd: { file: 'crowd.mp3', gain: 1 },
  fountain: { file: 'fountain.mp3', gain: 0.55 },
  cart: { file: 'cart.mp3', gain: 1 },
  mill: { file: 'mill.mp3', gain: 1.4 },
  children: { file: 'children.mp3', gain: 1.3 },
  crickets: { file: 'crickets.mp3', gain: 0.9 },
  bray: { file: 'bray.mp3', gain: 0.8 },
  cock: { file: 'cock.mp3', gain: 0.9 },
};
