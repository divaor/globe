/** Diagonal stripes in a colour, drawn at device resolution: a second answer over a fill (another language, another
 *  religion widely found there). */
const patterns = new Map<string, CanvasPattern | null>();
export function stripes(ctx: CanvasRenderingContext2D, colour: string, scale: number): CanvasPattern | null {
  const key = `${colour}@${scale}`;
  if (patterns.has(key)) return patterns.get(key)!;
  const n = Math.max(4, Math.round(8 * scale));
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.strokeStyle = colour;
  g.lineWidth = Math.max(1.5, 2.6 * scale);
  g.beginPath();
  for (const o of [-n, 0, n]) { g.moveTo(o, n); g.lineTo(o + n, 0); }
  g.stroke();
  const p = ctx.createPattern(c, 'repeat');
  p?.setTransform(new DOMMatrix().scale(1 / scale));
  patterns.set(key, p);
  return p;
}
