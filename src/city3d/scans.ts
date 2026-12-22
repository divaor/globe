// The scanned surfaces' pictures (Look 2, docs/pompeii-3d-plan.md): two texture arrays, one with each surface's own
// light and dark (`colour`), one with its slopes and how rough it is (`relief`), made by
// scripts/data/city3d/textures.mjs from Poly Haven's CC0 scans. One array for all of them, so that a material can draw
// a wall's plaster and the rubble behind it, and the town still takes one drawing for each material and tile.
// Every device opens the town with the small pictures (512 px, 2 MB); computers then get the 1024 px ones in the
// background and put them in place of the small ones, on the same nodes, with no new shaders.
import * as THREE from 'three';
import { texture } from 'three/tsl';
import { dataUrl } from '../data/store';
import SCANS from './scans.json';

export const LAYERS = SCANS.layers as { name: string; size: number[] }[];
export const RANGE = SCANS.range;

type Kind = 'colour' | 'relief';

/** An array of square RGBA pictures, repeating and with its smaller copies. */
function array(kind: Kind, data: Uint8Array, size: number, anisotropy: number) {
  const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, size, size, LAYERS.length);
  t.format = THREE.RGBAFormat;
  t.colorSpace = kind === 'colour' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** What stands in for the pictures if they can't be had: every surface plain, in the colour rules' own colours. */
function plain(kind: Kind) {
  const d = new Uint8Array(LAYERS.length * 4);
  LAYERS.forEach((l, i) => {
    // Half of `range` is 1, the scans' average (188 in sRGB is half the light); the weather's patterns at their middle
    // and rubble its own middling colour are half that; relief level, and as rough as most of them.
    const c = kind === 'colour' ? (l.name === 'weather' || l.name === 'rubble' ? [137, 137, 137] : [188, 188, 188]) : l.name === 'weather' ? [128, 0, 0] : [128, 128, 210];
    d.set([...c, 255], i * 4);
  });
  return array(kind, d, 1, 1);
}

/** A strip of layers, read into one block of RGBA. */
async function read(kind: Kind, size: number): Promise<Uint8Array> {
  const r = await fetch(dataUrl(`city3d/scans/${kind}-${size}.jpg`));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  // As numbers, not as colours to be corrected for the screen.
  const strip = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (strip.width !== size || strip.height !== size * LAYERS.length) throw new Error(`${kind}-${size}: ${strip.width}×${strip.height}`);
  const out = new Uint8Array(size * size * 4 * LAYERS.length);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  for (let i = 0; i < LAYERS.length; i++) {
    g.drawImage(strip, 0, i * size, size, size, 0, 0, size, size);
    out.set(g.getImageData(0, 0, size, size).data, i * size * size * 4);
    // The big ones a layer at a time, so that the view keeps moving.
    if (size > 512) await new Promise((ok) => setTimeout(ok, 0));
  }
  strip.close();
  return out;
}

export class Scans {
  readonly colour = texture(plain('colour'));
  readonly relief = texture(plain('relief'));
  /** The size in use: 0 before any has come. */
  size = 0;
  private gone = false;

  /** Puts the pictures of a size in place; false if they could not be had (the surfaces stay as they were). */
  async load(size: 512 | 1024, anisotropy: number): Promise<boolean> {
    try {
      const [c, r] = await Promise.all([read('colour', size), read('relief', size)]);
      if (this.gone) return false;
      const old = [this.colour.value, this.relief.value];
      this.colour.value = array('colour', c, size, anisotropy);
      this.relief.value = array('relief', r, size, anisotropy);
      this.size = size;
      // The graphics card may still be drawing with the old ones.
      setTimeout(() => old.forEach((t) => t.dispose()), 1000);
      return true;
    } catch {
      return false;
    }
  }

  dispose() {
    this.gone = true;
    this.colour.value.dispose();
    this.relief.value.dispose();
  }
}
