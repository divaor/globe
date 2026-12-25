// Painting world pictures pixel by pixel for raster filters: colours as ImageData words, ramps along colour stops,
// and a canvas filled cell by cell.

/** An ABGR word (ImageData's byte order on little-endian machines) from "#rrggbb" and an alpha 0–255. */
export const abgr = (hex: string, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

/** Along colour stops [value, "#rrggbb"], as an ABGR word. */
export function ramp(stops: [number, string][], v: number, a: number): number {
  if (v <= stops[0][0]) return abgr(stops[0][1], a);
  for (let i = 1; i < stops.length; i++) {
    if (v > stops[i][0]) continue;
    const [v0, c0] = stops[i - 1], [v1, c1] = stops[i], t = (v - v0) / (v1 - v0 || 1);
    const x = parseInt(c0.slice(1), 16), y = parseInt(c1.slice(1), 16);
    const c = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
    return ((a << 24) | (c(0) << 16) | (c(8) << 8) | c(16)) >>> 0;
  }
  return abgr(stops[stops.length - 1][1], a);
}

/** A canvas of w × h cells, each the colour the function gives (null: transparent). */
export function canvasOf(w: number, h: number, colour: (i: number) => number | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h), px = new Uint32Array(img.data.buffer);
  for (let i = 0; i < w * h; i++) { const v = colour(i); if (v != null) px[i] = v; }
  g.putImageData(img, 0, 0);
  return c;
}
