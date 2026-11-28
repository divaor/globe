// The map's vector content (land, filter colours, legend highlight, lakes, borders and coasts)
// painted once into a plate carrée (equirectangular) canvas. Uploaded as a WebGL texture, the GPU
// can then reproject it at any projection every frame, which is far cheaper than projecting and
// filling thousands of polygons on the CPU. The renderer uses it while the map moves and goes back
// to sharp vectors as soon as it stops. With data grids (rainfall, imagery...) in the stack it is
// painted in two parts, one under the grids (land) and one over them (lakes, borders...).
// Zoomed in, the whole world at that sharpness would not fit on the GPU: the map is painted as tiles (v0.57.0, see
// tiles.ts), squares of a longitude/latitude grid at the screen's own sharpness, with the map's line widths, stripes,
// and states and provinces. A tile draws only what reaches it, straight from the shapes' degrees (no projection to
// run point by point: it is a plain scaling), and the few shapes that wrap round a pole or across the date line with
// d3 as before.
import { geoEquirectangular, geoPath } from 'd3-geo';
import type { BaseLevel, Line, Shape } from '../data/store';
import type { LayerInstance, RenderCtx } from '../layers/types';
import type { Theme } from '../app/theme';

export interface WorldPaint {
  level: BaseLevel;
  layers: LayerInstance[]; // the fill layers to paint, bottom to top
  rc: RenderCtx; // passed to countryColor (theme, zoom...)
  theme: Theme;
  landBase: boolean; // draw plain land under the filters
  top: boolean; // the legend highlight, lakes, coasts and borders (what goes over data grids)
  lakeFill: string | null; // null: lake shores only (over satellite imagery)
  highlight: Set<string> | null;
  lakes: Shape[];
  /** One tile of the map (v0.57.0); the whole world when absent. */
  tile?: TileArea;
}

/** The square of the world a tile holds, and how it is drawn (see tiles.ts). */
export interface TileArea {
  /** Its west and north edges and its side (degrees). */
  lon0: number; lat1: number; deg: number;
  /** The map's own pixels per radian at the tile's level (CSS px), and picture pixels per map pixel. */
  pxPerRadian: number; k: number;
  webZoom: number;
  /** The still map's border width at that level (CSS px). */
  borderWidth: number;
  /** States and provinces (solid, as the moving map draws them); null when they are not shown. */
  regions: { lines: Line[]; style: string } | null;
}

type Pos = number[];
/** A ring's (or line's) extent in degrees, and whether it jumps across the date line (or round a pole). */
interface RingBox { w: number; s: number; e: number; n: number; wraps: boolean }
const ringBoxes = new WeakMap<Pos[], RingBox>();
function ringBox(r: Pos[]): RingBox {
  let b = ringBoxes.get(r);
  if (b) return b;
  let w = 180, e = -180, s = 90, n = -90, wraps = false;
  for (let i = 0; i < r.length; i++) {
    const x = r[i][0], y = r[i][1];
    if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y;
    if (i && Math.abs(x - r[i - 1][0]) > 180) wraps = true;
  }
  b = { w, s, e, n, wraps };
  ringBoxes.set(r, b);
  return b;
}

/** Whether a shape's box (degrees, west > east across the date line) reaches a box. */
function boxesMeet(b: Shape['bbox'], w: number, s: number, e: number, n: number): boolean {
  if (b[3] < s || b[1] > n) return false;
  return b[0] <= b[2] ? b[2] >= w && b[0] <= e : e >= b[0] || w <= b[2];
}

/** Paints the world into `canvas` (2:1, e.g. 4096×2048). */
export function paintWorld(canvas: HTMLCanvasElement, o: WorldPaint) {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  try { paint(ctx, W, H, o); } finally { ctx.restore(); }
}

function paint(ctx: CanvasRenderingContext2D, W: number, H: number, o: WorldPaint) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const a = o.tile;
  // A tile draws in the map's own pixels (k picture pixels each), so widths, stripes and dashes match the map's.
  if (a) ctx.setTransform(a.k, 0, 0, a.k, 0, 0);
  const proj = a
    ? geoEquirectangular().rotate([-(a.lon0 + a.deg / 2), 0]).scale(a.pxPerRadian).translate([W / a.k / 2, (a.lat1 * Math.PI / 180) * a.pxPerRadian])
      .clipExtent([[-8, -8], [W / a.k + 8, H / a.k + 8]]).precision(0.3)
    : geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.3);
  const d3path = geoPath(proj, ctx);
  // A tile's box with room for line widths (degrees), and its map pixels per degree.
  const ppd = a ? (a.pxPerRadian * Math.PI) / 180 : 0;
  const m = a ? 10 / ppd : 0;
  const bw = a ? a.lon0 - m : -180, be = a ? a.lon0 + a.deg + m : 180, bs = a ? a.lat1 - a.deg - m : -90, bn = a ? a.lat1 + m : 90;
  /** A ring or line, straight from its degrees; false when it needs d3 (it wraps). */
  const ring = (r: Pos[], close: boolean): boolean => {
    const b = ringBox(r);
    if (b.wraps) return false;
    if (b.e < bw || b.w > be || b.n < bs || b.s > bn) return true;
    const x0 = a!.lon0, y0 = a!.lat1;
    ctx.moveTo((r[0][0] - x0) * ppd, (y0 - r[0][1]) * ppd);
    for (let i = 1; i < r.length; i++) ctx.lineTo((r[i][0] - x0) * ppd, (y0 - r[i][1]) * ppd);
    if (close) ctx.closePath();
    return true;
  };
  const rings = (rs: Pos[][], close: boolean) => rs.every((r) => ringBox(r).wraps === false) && (rs.forEach((r) => ring(r, close)), true);
  type G = { type: string; coordinates?: unknown; geometry?: G; geometries?: G[]; features?: G[] };
  /** The tile's path: a shape's rings as they are, or with d3 when one of them wraps. */
  const fast = (g: G | null | undefined): void => {
    if (!g) return;
    switch (g.type) {
      case 'Feature': fast(g.geometry); return;
      case 'FeatureCollection': g.features!.forEach(fast); return;
      case 'GeometryCollection': g.geometries!.forEach(fast); return;
      case 'Polygon': if (!rings(g.coordinates as Pos[][], true)) d3path(g as never); return;
      case 'MultiPolygon': for (const p of g.coordinates as Pos[][][]) if (!rings(p, true)) d3path({ type: 'Polygon', coordinates: p } as never); return;
      case 'LineString': if (!ring(g.coordinates as Pos[], false)) d3path(g as never); return;
      case 'MultiLineString': if (!rings(g.coordinates as Pos[][], false)) d3path(g as never); return;
      default: d3path(g as never);
    }
  };
  const path = (a ? Object.assign((g: unknown) => fast(g as G), d3path) : d3path) as typeof d3path;
  // A tile only draws what reaches it.
  const near = <T extends { bbox: Shape['bbox'] }>(xs: T[]): T[] => (a ? xs.filter((x) => boxesMeet(x.bbox, bw, bs, be, bn)) : xs);
  const fill = (shapes: Shape[], style: string) => {
    ctx.beginPath();
    for (const s of shapes) path(s.feature as never);
    ctx.fillStyle = style;
    ctx.fill();
  };
  const th = o.theme;
  const countries = near(o.level.countries);
  if (o.landBase) fill(countries, th.land);
  // A view-independent context for filters that draw their own fills (layer.bakeable).
  const flat: RenderCtx = {
    ...o.rc, ctx, path, lod: o.level.lod, level: o.level, moving: false, webZoom: a ? a.webZoom : 3,
    visibleShapes: (shapes) => near(shapes), visibleLines: (lines) => near(lines),
    project: (lon, lat) => proj([lon, lat]) as [number, number] | null,
    fillCountry: (id, color) => { const s = o.level.byId.get(id); if (!s) return; ctx.beginPath(); path(s.feature as never); ctx.fillStyle = color; ctx.fill(); },
    fillCountries: (ids, color) => { ctx.beginPath(); for (const id of ids) { const s = o.level.byId.get(id); if (s) path(s.feature as never); } ctx.fillStyle = color; ctx.fill(); },
    strokeCountry: (id, color, width) => { const s = o.level.byId.get(id); if (!s) return; ctx.beginPath(); path(s.feature as never); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); },
  };
  for (const l of o.layers) {
    if (l.def.drawFill) {
      ctx.save(); ctx.globalAlpha = l.opacity; l.def.drawFill(flat, l); ctx.restore();
      continue;
    }
    if (!l.def.countryColor) continue;
    const groups = new Map<string, Shape[]>();
    for (const s of countries) {
      const c = l.def.countryColor(s.id, l, o.rc);
      if (!c) continue;
      let g = groups.get(c);
      if (!g) groups.set(c, (g = []));
      g.push(s);
    }
    ctx.globalAlpha = l.opacity;
    for (const [color, list] of groups) fill(list, color);
    ctx.globalAlpha = 1;
  }
  if (!o.top) return;
  if (o.highlight && o.highlight.size) fill(countries.filter((s) => !o.highlight!.has(s.id)), th.dark ? 'rgba(4,10,24,0.62)' : 'rgba(255,255,255,0.65)');
  const lakes = near(o.lakes);
  if (lakes.length) {
    ctx.beginPath();
    for (const s of lakes) path(s.feature as never);
    if (o.lakeFill) { ctx.fillStyle = o.lakeFill; ctx.fill(); }
    ctx.lineWidth = a ? 0.5 : 0.8; ctx.strokeStyle = th.coast; ctx.stroke();
  }
  // The still map's widths in a tile; in the whole world, a pixel or a little more.
  const lw = a ? a.borderWidth * 0.9 : Math.max(1, W / 3600), bdw = a ? a.borderWidth : lw * 1.1;
  ctx.beginPath();
  for (const l of near(o.level.coast)) path(l.geometry);
  ctx.strokeStyle = th.coast; ctx.lineWidth = lw; ctx.stroke();
  ctx.beginPath();
  for (const l of near(o.level.borders)) path(l.geometry);
  ctx.strokeStyle = th.border; ctx.lineWidth = bdw; ctx.stroke();
  // States and provinces, solid as the moving map has always drawn them (Renderer.makeCtx): thin dashes fade away at
  // the moving map's sharpness.
  if (a?.regions) {
    ctx.save();
    ctx.beginPath();
    for (const l of near(a.regions.lines)) path(l.geometry);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = a.regions.style; ctx.lineWidth = Math.max(0.7, a.borderWidth * 0.9); ctx.stroke();
    ctx.restore();
  }
}
