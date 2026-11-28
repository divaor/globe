// Map tiles (v0.57.0). Zoomed in, the moving map's picture is a grid of tiles, as online maps do, in place of one
// close-up of the area around the view (v0.55.0): squares of a longitude/latitude grid (level z: 2^(z+1) columns and
// 2^z rows, 180/2^z degrees a side), each painted once at the screen's sharpness and kept. The GPU draws the block of
// tiles around the view from one atlas texture (gl.ts, detail mode 4); a small index texture says, for each tile of
// the block, which slot of the atlas holds it, or that none does yet, and there the world texture under it shows
// (softer, never the sea's colour). A tile keeps its slot while it stays near the view, so a move only puts the new
// tiles in. A missing tile first gets a stand-in, the quarter of its parent or its four children if they are kept,
// and is painted a tile at a time: one between frames while the map moves, as many as fit in the page's idle time
// when it stops (with the tiles around the view, for the next move). So painting never holds up a frame for long,
// and nothing is painted twice.
import type { GLRaster, RasterDetail } from './gl';

export const TILE = 256;
const MAX_Z = 12;

/** Paints tile (z, x, y) into a TILE × TILE canvas. */
export type TilePainter = (canvas: HTMLCanvasElement, z: number, x: number, y: number) => void;

export interface TileBlock { z: number; x0: number; y0: number; nx: number; ny: number }

/** What the screen shows, in degrees: west to east (east may pass 180, unwrapped from the middle) and south to north. */
export interface ScreenBox { w: number; e: number; s: number; n: number }

interface Kept { img: HTMLCanvasElement; lod: string; used: number }
/** A tile in the atlas: its slot, and whether it is the tile itself at the level of detail wanted (not a stand-in). */
interface Resident { slot: number; exact: boolean }

/** The level whose tiles have about the screen's sharpness for `pxPerRadian` (CSS px) at `dpr` device pixels each. */
export function tileLevel(pxPerRadian: number, dpr: number): number {
  return Math.max(0, Math.min(MAX_Z, Math.ceil(Math.log2((pxPerRadian * dpr * Math.PI) / (TILE * 1.15)))));
}

/** The tiles of level z covering a box of the world, with a margin of `pad` tiles. Null when they are more than `max`. */
export function blockFor(z: number, box: ScreenBox, pad: number, max: number): TileBlock | null {
  const D = 180 / 2 ** z, NX = 2 ** (z + 1), NY = 2 ** z;
  const latN = Math.min(90, box.n), latS = Math.max(-90, box.s);
  let x0 = Math.floor((box.w + 180) / D) - pad, x1 = Math.floor((box.e + 180) / D) + pad;
  if (x1 - x0 + 1 >= NX) { x0 = 0; x1 = NX - 1; }
  const y0 = Math.max(0, Math.floor((90 - latN) / D) - pad), y1 = Math.min(NY - 1, Math.floor((90 - latS) / D) + pad);
  const nx = x1 - x0 + 1, ny = y1 - y0 + 1;
  return nx * ny <= max ? { z, x0, y0, nx, ny } : null;
}

export class MapTiles {
  private tex: WebGLTexture | null = null;
  private indexTex: WebGLTexture | null = null;
  /** The atlas's columns and rows of slots. */
  private cols: number; private rows: number;
  private block: TileBlock | null = null;
  /** The tiles in the atlas, by key, and which tile each slot holds (with when it was last on screen). */
  private resident = new Map<string, Resident>();
  private slotKey: (string | null)[];
  private slotUsed: number[];
  /** The block's index: for each of its tiles, its slot (red) and whether it holds a picture (green). */
  private index = new Uint8Array(0);
  private indexDirty = true;
  private kept = new Map<string, Kept>();
  private content = '';
  /** The level of detail the block's tiles are wanted with. */
  private lod = '';
  private stamp = 0;
  private scratch: HTMLCanvasElement;
  private painter: HTMLCanvasElement;

  constructor(private gl: GLRaster, private maxKept: number, small: boolean) {
    // 256 slots of 256 (4096 × 4096, 64 MB): a tall phone's screen over high latitudes takes about 200 tiles of its
    // sharpness, since a tile there is narrow on the ground; 64 (2048 × 2048) on a phone with little memory.
    this.cols = small ? 8 : 16;
    this.rows = small ? 8 : 16;
    this.slotKey = new Array(this.cols * this.rows).fill(null);
    this.slotUsed = new Array(this.cols * this.rows).fill(0);
    this.scratch = document.createElement('canvas');
    this.scratch.width = this.scratch.height = TILE;
    this.painter = document.createElement('canvas');
    this.painter.width = this.painter.height = TILE;
    // A canvas the browser had to give up comes back blank: nothing painted in it before then can be trusted.
    this.painter.addEventListener('contextlost', () => this.reset());
  }

  get slotCount() { return this.cols * this.rows; }

  /** Forgets every tile (the GPU or a canvas was lost, or the map changed). */
  reset() {
    this.kept.clear();
    this.block = null;
    this.resident.clear();
    this.slotKey.fill(null);
    this.slotUsed.fill(0);
    this.indexDirty = true;
    if (!this.gl.lost) { this.gl.free(this.tex); this.gl.free(this.indexTex); }
    this.tex = this.indexTex = null;
  }

  /** What the tiles show: when it changes, the tiles kept are of no more use. */
  setContent(key: string) {
    if (key === this.content) return;
    this.content = key;
    this.reset();
  }

  /** The block shown now. */
  get current(): TileBlock | null { return this.block; }

  private keyOf(z: number, x: number, y: number) { return `${z}/${x}/${y}`; }
  private wrapX(z: number, x: number) { const n = 2 ** (z + 1); return ((x % n) + n) % n; }

  /** A slot for a tile: a free one, or the one longest off the block. */
  private slotFor(key: string): number {
    const r = this.resident.get(key);
    if (r) return r.slot;
    let best = -1;
    for (let s = 0; s < this.slotKey.length; s++) {
      if (this.slotKey[s] === null) { best = s; break; }
      if (this.slotUsed[s] < this.stamp && (best < 0 || this.slotUsed[s] < this.slotUsed[best])) best = s;
    }
    if (best < 0) best = 0;
    const old = this.slotKey[best];
    if (old) this.resident.delete(old);
    this.slotKey[best] = key;
    this.resident.set(key, { slot: best, exact: false });
    return best;
  }

  private place(key: string, img: TexImageSource, exact: boolean) {
    if (this.gl.lost) return;
    if (!this.tex) this.tex = this.gl.atlas(this.cols * TILE, this.rows * TILE);
    const s = this.slotFor(key);
    this.gl.put(this.tex, (s % this.cols) * TILE, Math.floor(s / this.cols) * TILE, img);
    this.resident.get(key)!.exact = exact;
    this.slotUsed[s] = this.stamp;
    this.indexDirty = true;
  }

  /**
   * Shows `b`: the tiles already in the atlas stay in their slots, the kept ones go in, a missing one gets a stand-in
   * (its parent's quarter, or its four children), and the rest stay empty (the world texture shows there). `lod(z)` is
   * the level of detail a tile of level z is painted with now: one kept with another is used, and painted again.
   */
  show(b: TileBlock, lod: (z: number) => string) {
    const same = this.block && this.block.z === b.z && this.block.x0 === b.x0 && this.block.y0 === b.y0 && this.block.nx === b.nx && this.block.ny === b.ny;
    const want = lod(b.z);
    if (same && want === this.lod) return;
    this.lod = want;
    this.block = b;
    this.stamp++;
    this.indexDirty = true;
    // First the tiles already in the atlas (so that none of them is given up for a new one), then the rest.
    const missing: { x: number; y: number; key: string }[] = [];
    for (const t of this.tilesOf(b)) {
      const r = this.resident.get(t.key), k = this.kept.get(t.key);
      if (!r) { missing.push(t); continue; }
      this.slotUsed[r.slot] = this.stamp;
      if (k) { k.used = this.stamp; r.exact = r.exact && k.lod === want; }
    }
    for (const t of missing) {
      const k = this.kept.get(t.key);
      if (k) { k.used = this.stamp; this.place(t.key, k.img, k.lod === want); continue; }
      this.standIn(t.key, b.z, t.x, t.y);
    }
  }

  /** A stand-in for a missing tile: the quarter of its parent, or its four children, scaled. */
  private standIn(key: string, z: number, x: number, y: number) {
    const g = this.scratch.getContext('2d')!;
    const parent = z > 0 ? this.kept.get(this.keyOf(z - 1, x >> 1, y >> 1)) : undefined;
    if (parent) {
      g.clearRect(0, 0, TILE, TILE);
      g.imageSmoothingEnabled = true;
      g.drawImage(parent.img, (x & 1) * (TILE / 2), (y & 1) * (TILE / 2), TILE / 2, TILE / 2, 0, 0, TILE, TILE);
      this.place(key, this.scratch, false);
      return;
    }
    const kids = [0, 1, 2, 3].map((q) => this.kept.get(this.keyOf(z + 1, 2 * x + (q & 1), 2 * y + (q >> 1))));
    if (kids.every(Boolean)) {
      g.clearRect(0, 0, TILE, TILE);
      kids.forEach((k, q) => g.drawImage(k!.img, (q & 1) * (TILE / 2), (q >> 1) * (TILE / 2), TILE / 2, TILE / 2));
      this.place(key, this.scratch, false);
    }
  }

  /** The block's tiles: their position in it, their tile numbers and key. */
  private *tilesOf(b: TileBlock) {
    for (let j = 0; j < b.ny; j++) for (let i = 0; i < b.nx; i++) {
      const x = this.wrapX(b.z, b.x0 + i), y = b.y0 + j;
      yield { i, j, x, y, key: this.keyOf(b.z, x, y) };
    }
  }

  /**
   * The tiles still to paint, nearest the view's middle first; `visible(z, x, y)` says whether one is on screen (under
   * 1: those come first, the block's margin after).
   */
  todo(visible: (z: number, x: number, y: number) => number): { x: number; y: number; d: number }[] {
    const b = this.block;
    if (!b) return [];
    const out: { x: number; y: number; d: number }[] = [];
    for (const t of this.tilesOf(b)) if (!this.resident.get(t.key)?.exact) out.push({ x: t.x, y: t.y, d: visible(b.z, t.x, t.y) });
    return out.sort((p, q) => p.d - q.d);
  }

  /** Whether every tile on screen holds a picture (the tile or a stand-in). */
  covers(visible: (z: number, x: number, y: number) => number): boolean {
    const b = this.block;
    if (!b) return false;
    for (const t of this.tilesOf(b)) if (!this.resident.has(t.key) && visible(b.z, t.x, t.y) < 1) return false;
    return true;
  }

  /** Paints tile (x, y) of the block's level, keeps it and puts it in the atlas. */
  paint(t: { x: number; y: number }, painter: TilePainter, lod: string) {
    const b = this.block;
    if (!b || this.gl.lost) return;
    painter(this.painter, b.z, t.x, t.y);
    const key = this.keyOf(b.z, t.x, t.y);
    this.place(key, this.painter, lod === this.lod);
    // A copy to keep (the canvas is painted again for the next tile).
    const copy = document.createElement('canvas');
    copy.width = copy.height = TILE;
    copy.getContext('2d')!.drawImage(this.painter, 0, 0);
    this.kept.set(key, { img: copy, lod, used: this.stamp });
    if (this.kept.size > this.maxKept) {
      // Forget the least recently used.
      const old = [...this.kept.entries()].sort((p, q) => p[1].used - q[1].used).slice(0, this.kept.size - this.maxKept);
      for (const [k] of old) this.kept.delete(k);
    }
  }

  /** The block as a detail over the world texture (gl.ts mode 4), or null when nothing is in it. */
  detail(): RasterDetail | null {
    const b = this.block;
    if (!b || !this.tex || this.gl.lost) return null;
    if (this.indexDirty) {
      const n = b.nx * b.ny;
      if (this.index.length !== n * 4) this.index = new Uint8Array(n * 4);
      let any = false;
      for (const t of this.tilesOf(b)) {
        const r = this.resident.get(t.key), o = (t.j * b.nx + t.i) * 4;
        this.index[o] = r ? r.slot & 255 : 0;
        this.index[o + 1] = r ? 255 : 0;
        this.index[o + 2] = r ? r.slot >> 8 : 0;
        this.index[o + 3] = 255;
        if (r) any = true;
      }
      this.indexTex = this.gl.dataTexture(b.nx, b.ny, this.index, this.indexTex);
      this.indexDirty = false;
      if (!any) return null;
    }
    return { tex: this.tex, mode: 4, geo: true, n: 2 ** (b.z + 1), x0: b.x0, y0: b.y0, nx: b.nx, ny: b.ny, zf: 0, index: this.indexTex!, slots: [this.cols, this.rows] };
  }

  /** For the tests: the tiles kept, the block, and its tiles in the atlas (exact: the tiles themselves). */
  stats() {
    const b = this.block;
    let filled = 0, exact = 0;
    if (b) for (const t of this.tilesOf(b)) { const r = this.resident.get(t.key); if (r) { filled++; if (r.exact) exact++; } }
    return { kept: this.kept.size, block: b, filled, exact };
  }
}
