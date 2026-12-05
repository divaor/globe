// The sky above (v0.71.0): three filters for the air.
// - Thin air: the land coloured by how much oxygen a breath holds there, from NOAA's ETOPO 2022 heights (the same grid
//   as Into the deep) and the US Standard Atmosphere 1976; the highest towns and peaks.
// - Aurora now: NOAA's Space Weather Prediction Center OVATION model, the chance of an aurora overhead for the next
//   half hour or so on a 1° grid (https://services.swpc.noaa.gov/json/ovation_aurora_latest.json), with the edge where it
//   is overhead and the line from where it shows low on the horizon; the Kp index of the past three hours.
// - The ozone layer: NASA GIBS's daily total ozone (OMPS on Suomi NPP, OMI on Aura), read back into Dobson units
//   through the picture's own colour map, so a tap gives the number and the hole stands out.
import { geoDistance } from 'd3-geo';
import type { App } from '../../app/app';
import type { LayerDef, LayerInstance } from '../types';
import type { RasterTexture } from '../../engine/gl';
import { fmtNumber, appLocale } from '../../app/i18n';
import { L } from '../../play/host';
import { LC } from '../context';
import { outside } from '../../data/outside';
import { loadDepths, heightAt, depths } from '../../ocean/depth';
import { oxygenShare, boilC, canLive, heightText } from '../../air/model';
import { subsolarPoint } from '../sun';

let GL: import('../../engine/gl').GLRaster | null = null;

/** An ABGR word (ImageData's byte order on little-endian machines) from "#rrggbb" and an alpha 0–255. */
const abgr = (hex: string, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
/** Along colour stops [value, "#rrggbb"], as an ABGR word. */
function ramp(stops: [number, string][], v: number, a: number): number {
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
function canvasOf(w: number, h: number, colour: (i: number) => number | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h), px = new Uint32Array(img.data.buffer);
  for (let i = 0; i < w * h; i++) { const v = colour(i); if (v != null) px[i] = v; }
  g.putImageData(img, 0, 0);
  return c;
}
const pct = (s: number) => `${fmtNumber(s * 100, s < 0.1 ? 1 : 0)} %`;
const where = (lon: number, lat: number) => `${fmtNumber(Math.abs(lat), 1)}°${lat >= 0 ? 'N' : 'S'}, ${fmtNumber(Math.abs(lon), 1)}°${lon >= 0 ? 'E' : L('W', 'O')}`;

async function fetchText(url: string, ms = 20000): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await outside(url, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
}

// ---- Thin air ------------------------------------------------------------------------------------------------------
interface Band { top: number; color: string; a: number; name: () => string }
const BANDS: Band[] = [
  { top: 1.5, color: '#b2f2bb', a: 70, name: () => L('Like the sea shore', 'Como en la costa') },
  { top: 2.5, color: '#ffe066', a: 200, name: () => L('You feel it on the stairs', 'Se nota al subir escaleras') },
  { top: 3.5, color: '#ffa94d', a: 215, name: () => L('High: altitude sickness is common at first', 'Alto: el mal de altura es común al principio') },
  { top: 5.3, color: '#f03e3e', a: 225, name: () => L('Very high: only people adapted over generations live here', 'Muy alto: solo vive gente adaptada durante generaciones') },
  { top: 8, color: '#a61e4d', a: 235, name: () => L('Too high to live', 'Demasiado alto para vivir') },
  { top: 99, color: '#4a0d33', a: 240, name: () => L('The death zone', 'La zona de la muerte') },
];
const bandOf = (km: number) => BANDS.find((b) => km < b.top) ?? BANDS[BANDS.length - 1];

/** The highest towns, and some peaks: [name, lon, lat, metres, peak]. */
const HIGH: [() => string, number, number, number, boolean][] = [
  [() => 'La Rinconada', -69.445, -14.631, 5100, false],
  [() => 'Potosí', -65.753, -19.589, 4090, false],
  [() => 'Lhasa', 91.11, 29.65, 3656, false],
  [() => 'La Paz', -68.15, -16.5, 3640, false],
  [() => 'Cusco', -71.967, -13.532, 3399, false],
  [() => 'Quito', -78.467, -0.18, 2850, false],
  [() => 'Bogotá', -74.072, 4.711, 2640, false],
  [() => L('Addis Ababa', 'Adís Abeba'), 38.747, 9.03, 2355, false],
  [() => L('Mexico City', 'Ciudad de México'), -99.133, 19.433, 2240, false],
  [() => L('Mount Everest', 'Monte Everest'), 86.925, 27.988, 8849, true],
  [() => 'Aconcagua', -70.011, -32.653, 6961, true],
  [() => 'Denali', -151.007, 63.069, 6190, true],
  [() => 'Kilimanjaro', 37.355, -3.068, 5895, true],
  [() => 'Mont Blanc', 6.865, 45.833, 4806, true],
];

let thinTex: RasterTexture | null = null;
const thinAir: LayerDef = {
  id: 'thin-air', category: 'earth', icon: '🫁', kind: 'raster', defaultOpacity: 0.85, stackOrder: 2,
  name: { en: 'Thin air: oxygen up high', es: 'Aire fino: el oxígeno en las alturas' },
  desc: { en: 'The land coloured by how much oxygen a breath holds there, from the sea shore to the death zone; where people live high up and where no one can. Tap the land for its height, its oxygen and where water boils.', es: 'La tierra coloreada según cuánto oxígeno hay en una respiración, de la costa a la zona de la muerte; dónde vive gente en las alturas y dónde nadie puede. Toca la tierra para ver su altura, su oxígeno y a qué temperatura hierve el agua.' },
  keywords: 'thin air oxygen altitude height mountains altitude sickness death zone breathe aire fino oxigeno altitud altura montañas mal de altura soroche zona de la muerte respirar',
  credit: 'Computed from NOAA ETOPO 2022 heights and the US Standard Atmosphere 1976',
  async load(ctx) { if (!ctx.gl) throw new Error('WebGL2 is needed for this filter'); GL = ctx.gl; await loadDepths(); },
  raster(_rc, inst) {
    if (!depths || !GL) return null;
    if (!thinTex) {
      const d = depths, cols = BANDS.map((b) => abgr(b.color, b.a));
      thinTex = GL.upload(canvasOf(d.w, d.h, (i) => (d.mean[i] < 0 ? null : cols[BANDS.indexOf(bandOf(d.mean[i] / 1000))])), null);
    }
    return [{ texture: thinTex, opacity: inst.opacity }];
  },
  drawOverlay(rc) {
    const { ctx } = rc;
    for (const [, lon, lat, , peak] of HIGH) {
      const p = rc.project(lon, lat);
      if (!p) continue;
      ctx.beginPath();
      if (peak) { ctx.moveTo(p[0], p[1] - 6); ctx.lineTo(p[0] + 5, p[1] + 3); ctx.lineTo(p[0] - 5, p[1] + 3); ctx.closePath(); }
      else ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#5f0f40'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
    }
  },
  labels(rc) {
    for (const [name, lon, lat, m, peak] of HIGH) {
      const p = rc.project(lon, lat);
      if (!p) continue;
      rc.labels.add({ text: name(), sub: `${fmtNumber(m)} m · ${L('{0} of the oxygen', '{0} del oxígeno', pct(oxygenShare(m / 1000)))}`, x: p[0], y: p[1], gap: 7, priority: peak ? 820 : 800 + m / 1000, size: 11, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  tap(lon, lat, _inst, ui) {
    if (!depths) return false;
    const c = heightAt(depths, lon, lat);
    if (c.mean < 0) return false;
    const km = c.mean / 1000, boil = boilC(km);
    ui.card('🫁', L('About {0} above the sea', 'A unos {0} sobre el mar', heightText(km)), where(lon, lat), [
      { label: L('Oxygen in a breath', 'Oxígeno en una respiración'), value: L('{0} of the sea shore’s', '{0} del de la costa', pct(oxygenShare(km))), icon: '🫁' },
      { label: L('Water boils at', 'El agua hierve a'), value: boil == null ? '—' : `${fmtNumber(Math.round(boil))} °C`, icon: '💧' },
      { label: L('Here', 'Aquí'), value: bandOf(km).name(), icon: '⛰️' },
    ], [{ label: L('🎈 Climb from here', '🎈 Subir desde aquí'), onClick: () => void window.atlas?.air.climbAt(lon, lat) }],
    [canLive(km).text, L('Heights are averages over squares about 25 km wide, so peaks read lower than they are.', 'Las alturas son promedios de cuadros de unos 25 km de lado, así que las cumbres aparecen más bajas de lo que son.')]);
    return true;
  },
  legend() {
    let lo = 0;
    const n = (s: number) => fmtNumber(s * 100, 0);
    const items = BANDS.map((b) => {
      const range = b.top > 50 ? L('{0} and up', '{0} o más', heightText(lo)) : lo === 0 ? L('Up to {0}', 'Hasta {0}', heightText(b.top)) : `${heightText(lo)}–${heightText(b.top)}`;
      const o2 = b.top > 50 ? L('{0} or less', '{0} o menos', `${n(oxygenShare(lo))} %`) : `${n(oxygenShare(b.top))}–${n(oxygenShare(lo))} %`;
      lo = b.top;
      return { color: b.color, label: `${range} · 🫁 ${o2} · ${b.name()}` };
    });
    return { kind: 'categories', title: L('Oxygen in a breath, compared with the sea shore', 'Oxígeno en una respiración, comparado con la costa'), items,
      note: L('The air has a fifth oxygen at any height, but up high it is thinner, so each breath holds less.', 'El aire tiene una quinta parte de oxígeno a cualquier altura, pero arriba es más ligero, así que cada respiración trae menos.'),
      actions: [{ label: L('Climb from the middle of the map', 'Subir desde el centro del mapa'), icon: '🎈', onClick: () => { const v = window.atlas?.app.renderer.view; if (v) void window.atlas?.air.climbAt(v.lon, v.lat); } }] };
  },
};

// ---- Aurora now --------------------------------------------------------------------------------------------------
interface Ovation { 'Observation Time': string; 'Forecast Time': string; coordinates: [number, number, number][] }
/** The OVATION grid: 360 longitudes (0–359° E) by 181 latitudes (−90…90), the chance in % of an aurora overhead. */
interface AuroraGrid { p: Float32Array; observed: string; forecast: string }
const auroraAt = (g: AuroraGrid, lon: number, lat: number) => {
  const x = (((lon % 360) + 360) % 360), y = Math.max(-90, Math.min(90, lat)) + 90;
  const x0 = Math.floor(x), y0 = Math.min(179, Math.floor(y)), fx = x - x0, fy = y - y0, x1 = (x0 + 1) % 360;
  const v = (i: number, j: number) => g.p[i * 181 + j];
  return (v(x0, y0) * (1 - fx) + v(x1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x1, y0 + 1) * fx) * fy;
};
/** Where the aurora's edge is, for each longitude and side: the latitude nearest the Equator with a 10 % chance. */
function auroraEdges(g: AuroraGrid): { north: (number | null)[]; south: (number | null)[] } {
  const north: (number | null)[] = [], south: (number | null)[] = [];
  for (let lon = 0; lon < 360; lon++) {
    let n: number | null = null, s: number | null = null;
    for (let lat = 30; lat <= 88 && n == null; lat++) if (g.p[lon * 181 + lat + 90] >= 10) n = lat;
    for (let lat = -30; lat >= -88 && s == null; lat--) if (g.p[lon * 181 + lat + 90] >= 10) s = lat;
    north.push(n); south.push(s);
  }
  // A little smoothing: the mean of the five longitudes around, where all have an edge.
  const smooth = (a: (number | null)[]) => a.map((v, i) => {
    if (v == null) return null;
    let t = 0, k = 0;
    for (let d = -2; d <= 2; d++) { const w = a[(i + d + 360) % 360]; if (w != null) { t += w; k++; } }
    return t / k;
  });
  return { north: smooth(north), south: smooth(south) };
}
/** How far from the aurora's edge it can still be seen, low on the horizon: about 900 km. */
const HORIZON_DEG = 8;
const AURORA_STOPS: [number, string][] = [[4, '#2b8a3e'], [20, '#51cf66'], [50, '#c0eb75'], [70, '#ffd43b'], [90, '#ff6b6b']];

/** The sun's height in degrees at a place now (below −12°: dark enough for the aurora). */
const sunHeight = (lon: number, lat: number) => 90 - (geoDistance([lon, lat], subsolarPoint(new Date())) * 180) / Math.PI;

const ago = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return L('{0} min ago', 'hace {0} min', m);
  return L('{0} h ago', 'hace {0} h', Math.round(m / 60));
};

const aurora: LayerDef = {
  id: 'aurora', category: 'live', icon: '🌌', kind: 'raster', defaultOpacity: 0.9, stackOrder: 6,
  name: { en: 'Aurora now', es: 'Auroras ahora' },
  desc: { en: 'Where the northern and southern lights are glowing now and for the next half hour: overhead inside the oval, low on the horizon a little further out. With the Kp index of the magnetic storm. From NOAA’s Space Weather Prediction Center.', es: 'Dónde brillan ahora las auroras boreales y australes y en la próxima media hora: encima dentro del óvalo, bajas en el horizonte un poco más afuera. Con el índice Kp de la tormenta magnética. Del Centro de Predicción del Clima Espacial de la NOAA.' },
  keywords: 'aurora borealis australis northern southern lights kp geomagnetic storm space weather auroras boreales australes tormenta geomagnetica clima espacial',
  credit: 'NOAA Space Weather Prediction Center (OVATION aurora model, Kp index)',
  async load(ctx, inst) {
    if (!ctx.gl) throw new Error('WebGL2 is needed for this filter');
    GL = ctx.gl;
    const run = async () => {
      try {
        const [j, kp] = await Promise.all([
          fetchText('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json').then((t) => JSON.parse(t) as Ovation),
          fetchText('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json').then((t) => JSON.parse(t) as unknown[]).catch(() => null),
        ]);
        const p = new Float32Array(360 * 181);
        for (const [lon, lat, v] of j.coordinates) if (lon >= 0 && lon < 360 && lat >= -90 && lat <= 90) p[lon * 181 + lat + 90] = v;
        const g: AuroraGrid = { p, observed: j['Observation Time'], forecast: j['Forecast Time'] };
        inst.state.grid = g;
        inst.state.edges = auroraEdges(g);
        // Kp: the last row, as objects ({time_tag, Kp}) or, in the older form, rows under a header.
        const last = kp?.[kp.length - 1] as Record<string, unknown> | unknown[] | undefined;
        const k = Array.isArray(last) ? Number(last[1]) : last ? Number(last.Kp ?? last.kp_index) : NaN;
        inst.state.kp = Number.isFinite(k) ? k : null;
        inst.state.kpAt = Array.isArray(last) ? String(last[0]) : last ? String(last.time_tag ?? '') : '';
        // The glow, at 0.5°, smoothed between the grid's points.
        const W = 720, H = 360;
        const canvas = canvasOf(W, H, (i) => {
          const lon = -180 + ((i % W) + 0.5) / 2, lat = 90 - (Math.floor(i / W) + 0.5) / 2;
          const v = auroraAt(g, lon, lat);
          return v < 4 ? null : ramp(AURORA_STOPS, v, Math.round(Math.min(1, v / 25) * 215));
        });
        inst.state.tex = GL!.upload(canvas, inst.state.tex as RasterTexture | null);
        inst.state.error = undefined;
        inst.state.updated = Date.now();
      } catch (e) {
        inst.state.error = (e as Error).name === 'AbortError' ? 'timeout' : String((e as Error).message ?? e);
      }
      LC.requestRender();
      LC.notify?.();
    };
    await run();
    if (!inst.state.grid) throw new Error(String(inst.state.error ?? 'no data'));
    // NOAA runs the model every few minutes; every 10 minutes is plenty (the file is about 1 MB).
    inst.state.timer = window.setInterval(() => { if (!document.hidden) void run(); }, 10 * 60_000);
  },
  onDeactivate(inst) { window.clearInterval(inst.state.timer as number); },
  raster(_rc, inst) {
    const tex = inst.state.tex as RasterTexture | undefined;
    return tex ? [{ texture: tex, opacity: inst.opacity }] : null;
  },
  drawOverlay(rc, inst) {
    const e = inst.state.edges as ReturnType<typeof auroraEdges> | undefined;
    if (!e) return;
    const { ctx, path } = rc;
    const lines = (a: (number | null)[], shift: number) => {
      const out: [number, number][][] = [];
      let cur: [number, number][] = [];
      for (let i = 0; i <= 360; i++) {
        const v = a[i % 360];
        if (v == null) { if (cur.length > 1) out.push(cur); cur = []; continue; }
        cur.push([i > 180 ? i - 360 : i === 180 ? 180 : i, v + shift]);
        if (i === 180) { if (cur.length > 1) out.push(cur); cur = [[-180, v + shift]]; }
      }
      if (cur.length > 1) out.push(cur);
      return out;
    };
    const draw = (a: (number | null)[], shift: number, dash: number[], alpha: number) => {
      ctx.beginPath();
      path({ type: 'MultiLineString', coordinates: lines(a, shift) });
      ctx.setLineDash(dash); ctx.lineWidth = 2; ctx.strokeStyle = `rgba(105,219,124,${alpha})`; ctx.stroke(); ctx.setLineDash([]);
    };
    draw(e.north, 0, [], 0.95); draw(e.south, 0, [], 0.95);
    draw(e.north, -HORIZON_DEG, [6, 5], 0.8); draw(e.south, HORIZON_DEG, [6, 5], 0.8);
  },
  labels(rc, inst) {
    const e = inst.state.edges as ReturnType<typeof auroraEdges> | undefined;
    if (!e) return;
    // On each line, the point nearest the middle of the map.
    const c = rc.center[0], i = Math.round(((c % 360) + 360) % 360) % 360;
    for (const [a, sign] of [[e.north, 1], [e.south, -1]] as const) {
      let k = -1;
      for (let d = 0; d < 180 && k < 0; d++) for (const j of [(i + d) % 360, (i - d + 360) % 360]) if (k < 0 && a[j] != null) k = j;
      if (k < 0) continue;
      const lon = k > 180 ? k - 360 : k, lat = a[k]!;
      const p = rc.project(lon, lat), q = rc.project(lon, lat - sign * HORIZON_DEG);
      if (p) rc.labels.add({ text: L('Aurora overhead', 'Aurora encima'), x: p[0], y: p[1], gap: 4, priority: 760, size: 11, weight: 700, color: '#8ce99a', halo: 'rgba(0,0,0,0.8)' });
      if (q) rc.labels.add({ text: L('Low on the horizon', 'Baja en el horizonte'), x: q[0], y: q[1], gap: 4, priority: 750, size: 10, weight: 600, color: '#8ce99a', halo: 'rgba(0,0,0,0.8)' });
    }
  },
  tap(lon, lat, inst, ui) {
    const g = inst.state.grid as AuroraGrid | undefined, e = inst.state.edges as ReturnType<typeof auroraEdges> | undefined;
    if (!g || !e) return false;
    const v = auroraAt(g, lon, lat);
    const k = Math.round(((lon % 360) + 360) % 360) % 360, edge = lat >= 0 ? e.north[k] : e.south[k];
    const horizon = edge != null && (lat >= 0 ? lat >= edge - HORIZON_DEG : lat <= edge + HORIZON_DEG);
    if (v < 2 && !horizon) return false;
    const sun = sunHeight(lon, lat), kp = inst.state.kp as number | null;
    const title = v >= 10 ? L('Aurora overhead: {0} chance', 'Aurora encima: {0} de probabilidad', `${fmtNumber(Math.round(v))} %`)
      : horizon ? L('Aurora low on the horizon', 'Aurora baja en el horizonte') : L('A faint chance of aurora', 'Una pequeña probabilidad de aurora');
    ui.card('🌌', title, where(lon, lat), [
      { label: L('Chance overhead now', 'Probabilidad encima ahora'), value: `${fmtNumber(Math.round(v))} %`, icon: '🟢' },
      ...(horizon && v < 10 ? [{ label: L('Look', 'Mira'), value: lat >= 0 ? L('Low in the north', 'Bajo, hacia el norte') : L('Low in the south', 'Bajo, hacia el sur'), icon: '🧭' }] : []),
      { label: L('The sky here now', 'El cielo aquí ahora'), value: sun < -12 ? L('Dark: good to see it', 'Oscuro: bueno para verla') : sun < 0 ? L('Twilight: only a bright one shows', 'Crepúsculo: solo se ve si es brillante') : L('Daylight: too bright to see it', 'De día: demasiada luz para verla'), icon: sun < -12 ? '🌑' : sun < 0 ? '🌆' : '☀️' },
      ...(kp != null ? [{ label: L('Kp index', 'Índice Kp'), value: `${fmtNumber(kp, 1)} / 9`, icon: '🧲' }] : []),
    ], [{ label: L('🔭 Tonight’s sky here', '🔭 El cielo de esta noche aquí'), onClick: () => void window.atlas?.tonight.open({ lon, lat }) }],
    [L('Clouds hide it, and city lights wash it out: the darker and clearer the sky, the better.', 'Las nubes la tapan y las luces de la ciudad la apagan: cuanto más oscuro y despejado el cielo, mejor.')]);
    return true;
  },
  legend(inst) {
    const kp = inst.state.kp as number | null | undefined, g = inst.state.grid as AuroraGrid | undefined;
    const err = inst.state.error as string | undefined, at = inst.state.updated as number | undefined;
    const storm = kp == null ? '' : kp >= 5 ? L('a magnetic storm: the aurora reaches further from the poles', 'una tormenta magnética: la aurora llega más lejos de los polos') : kp >= 4 ? L('active', 'activo') : L('quiet', 'tranquilo');
    const status = err ? L('Live data unavailable ({0}). Retrying…', 'Datos en vivo no disponibles ({0}). Reintentando…', err)
      : g && at ? L('NOAA’s forecast for {0}, updated {1}', 'Pronóstico de la NOAA para las {0}, actualizado {1}', new Date(g.forecast).toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' }), ago(Date.now() - at)) : L('Loading live data…', 'Cargando datos en vivo…');
    return {
      kind: 'categories',
      title: kp != null ? `${L('Aurora now', 'Auroras ahora')} · Kp ${fmtNumber(kp, 1)}${storm ? ` (${storm})` : ''}` : L('Aurora now', 'Auroras ahora'),
      items: [
        { color: '#51cf66', label: L('Faint: a low chance', 'Tenue: poca probabilidad') },
        { color: '#c0eb75', label: L('Likely', 'Probable') },
        { color: '#ff6b6b', label: L('Very likely and bright', 'Muy probable y brillante') },
        { color: '#69db7c', shape: 'line', label: L('Its edge: overhead from here to the pole', 'Su borde: encima de aquí hacia el polo') },
        { color: '#69db7c', shape: 'dash', label: L('Seen low on the horizon from here, on a dark clear night', 'Se ve baja en el horizonte desde aquí, en una noche oscura y despejada') },
      ],
      note: `${status}. ${L('Kp, from 0 to 9, says how shaken the Earth’s magnetic field is.', 'El Kp, de 0 a 9, dice cuánto se agita el campo magnético de la Tierra.')}`,
      actions: [{ label: L('Show day and night', 'Mostrar el día y la noche'), icon: '🌗', onClick: () => window.atlas?.app.activate('daynight') }],
    };
  },
};

// ---- The ozone layer ---------------------------------------------------------------------------------------------
/**
 * The daily total ozone pictures, best first; they share one colour map. Suomi NPP's ended on 2 November 2026. (Aura's
 * other one, OMI DOAS, has false stripes of high ozone along the rows its instrument can no longer read well.)
 */
const OZONE = [
  { layer: 'OMPS_Ozone_Total_Column', sat: 'Suomi NPP (OMPS)' },
  { layer: 'OMI_Ozone_TOMS_Total_Column', sat: 'Aura (OMI)' },
];
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
/** The days a picture has, as [first, last] ranges, from GIBS's description of the layer's time domain. */
async function ozoneDays(layer: string): Promise<[string, string][]> {
  const now = Date.now();
  const xml = await fetchText(`https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/${layer}/default/2km/all/${day(now - 420 * 86400_000)}--${day(now)}.xml`);
  const dom = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1] ?? '';
  return dom.split(',').map((r) => r.split('/')).filter((r) => r.length >= 2).map((r) => [r[0].slice(0, 10), r[1].slice(0, 10)] as [string, string]);
}
/** Colour → Dobson units, from the layer's colour map (each colour stands for a 2.5 DU step). */
async function ozoneColours(): Promise<{ rgb: number[]; du: number[] }> {
  const xml = await fetchText('https://gibs.earthdata.nasa.gov/colormaps/v1.3/OMPS_Ozone_Total_Column.xml');
  const rgb: number[] = [], du: number[] = [];
  for (const m of xml.matchAll(/<ColorMapEntry rgb="(\d+),(\d+),(\d+)"[^>]*?\svalue="\[([^,]+),([^)\]]+)[)\]]"/g)) {
    const lo = parseFloat(m[4]), hi = parseFloat(m[5]);
    const v = Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : Number.isFinite(lo) ? lo : hi;
    if (!Number.isFinite(v)) continue;
    rgb.push((+m[1] << 16) | (+m[2] << 8) | +m[3]); du.push(v);
  }
  if (rgb.length < 20) throw new Error('No colour map');
  return { rgb, du };
}
interface OzoneGrid { w: number; h: number; du: Float32Array; date: string; from: string; sat: string }
const OZ_W = 1440, OZ_H = 720;
/** One day's picture read back into Dobson units (NaN where nothing was measured). */
async function ozoneDay(layer: string, date: string, cm: { rgb: number[]; du: number[] }): Promise<Float32Array> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=${OZ_W}&HEIGHT=${OZ_H}&FORMAT=image/png&TIME=${date}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = OZ_W; c.height = OZ_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, OZ_W, OZ_H);
  const px = g.getImageData(0, 0, OZ_W, OZ_H).data;
  const exact = new Map<number, number>();
  cm.rgb.forEach((k, i) => exact.set(k, cm.du[i]));
  const du = new Float32Array(OZ_W * OZ_H);
  for (let i = 0; i < OZ_W * OZ_H; i++) {
    if (px[i * 4 + 3] < 128) { du[i] = NaN; continue; }
    const r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2], key = (r << 16) | (gg << 8) | b;
    let v = exact.get(key);
    if (v == null) {
      // A blended colour (at an edge): the nearest one in the map.
      let best = Infinity;
      for (let j = 0; j < cm.rgb.length; j++) {
        const k = cm.rgb[j], d = (((k >> 16) & 255) - r) ** 2 + (((k >> 8) & 255) - gg) ** 2 + ((k & 255) - b) ** 2;
        if (d < best) { best = d; v = cm.du[j]; }
      }
      exact.set(key, v!);
    }
    du[i] = v!;
  }
  return du;
}
/** Share of the map between 60° S and 60° N (always some daylight) with no measurement: the gaps between passes. */
function gapShare(du: Float32Array): number {
  let gaps = 0, n = 0;
  for (let y = OZ_H / 6; y < (OZ_H * 5) / 6; y++) for (let x = 0; x < OZ_W; x++) { n++; if (!Number.isFinite(du[y * OZ_W + x])) gaps++; }
  return gaps / n;
}
/**
 * A day's ozone; where the satellite left gaps between its passes (Aura's OMI has stripes it can no longer see), the
 * days just before fill them, up to three: the ozone changes little from one day to the next.
 */
async function ozoneGrid(layer: string, sat: string, date: string, ranges: [string, string][], cm: { rgb: number[]; du: number[] }): Promise<OzoneGrid> {
  const du = await ozoneDay(layer, date, cm);
  if (gapShare(du) > 0.97) throw new Error('No ozone picture for that day');
  let from = date;
  for (let back = 1; back <= 3 && gapShare(du) > 0.01; back++) {
    const d = day(Date.parse(`${date}T12:00:00Z`) - back * 86400_000);
    if (!ranges.some(([a, b]) => a <= d && d <= b)) break;
    const older = await ozoneDay(layer, d, cm).catch(() => null);
    if (!older) break;
    for (let i = 0; i < du.length; i++) if (!Number.isFinite(du[i]) && Number.isFinite(older[i])) du[i] = older[i];
    from = d;
  }
  return { w: OZ_W, h: OZ_H, du, date, from, sat };
}
/** Not measured: grey, so it is not read as a colour of the scale. */
const OZ_NONE = abgr('#868e96', 120);
const OZONE_STOPS: [number, string][] = [[100, '#3b0a57'], [219.9, '#d6336c'], [220, '#ff922b'], [300, '#fff3bf'], [400, '#74c0fc'], [500, '#1c3f94']];
/** The legend's bar, even in Dobson units from 100 to 500 (so 300 sits in the middle). */
const OZONE_LEGEND = Array.from({ length: 21 }, (_, i) => { const w = ramp(OZONE_STOPS, 100 + i * 20, 255); return `#${[w & 255, (w >> 8) & 255, (w >> 16) & 255].map((x) => x.toString(16).padStart(2, '0')).join('')}`; });
const ozoneWord = (du: number) => (du < 220 ? L('The ozone hole', 'El agujero de ozono') : du < 275 ? L('Thin', 'Delgada') : du <= 350 ? L('Normal', 'Normal') : L('Thick', 'Gruesa'));

const ozone: LayerDef = {
  id: 'ozone', category: 'climate', icon: '🛡️', kind: 'raster', defaultOpacity: 0.85,
  name: { en: 'The ozone layer', es: 'La capa de ozono' },
  desc: { en: 'How much ozone the air holds above each place, the shield against the Sun’s ultraviolet light, measured by satellite each day; where it is thin, and the hole over Antarctica each southern spring. Tap for the Dobson units.', es: 'Cuánto ozono tiene el aire sobre cada lugar, el escudo contra la luz ultravioleta del Sol, medido por satélite cada día; dónde es delgada, y el agujero sobre la Antártida cada primavera austral. Toca para ver las unidades Dobson.' },
  keywords: 'ozone layer hole uv ultraviolet dobson antarctica cfc montreal capa de ozono agujero ultravioleta antartida',
  credit: 'NASA EOSDIS GIBS: daily total ozone from OMPS (Suomi NPP) and OMI (Aura)',
  options: [{ id: 'when', label: { en: 'Day', es: 'Día' }, type: 'select', default: 'latest', choices: [
    { value: 'latest', label: { en: 'The latest day measured', es: 'El último día medido' } },
    { value: 'hole', label: { en: 'The hole at its biggest (1 October)', es: 'El agujero en su máximo (1 de octubre)' } },
  ] }],
  async load(ctx, inst) {
    if (!ctx.gl) throw new Error('WebGL2 is needed for this filter');
    GL = ctx.gl;
    await ozoneLoad(inst);
  },
  onOptionsChanged(inst) {
    void ozoneLoad(inst).catch((e) => { inst.state.error = String((e as Error).message ?? e); }).finally(() => { LC.requestRender(); LC.notify?.(); });
  },
  raster(_rc, inst) {
    const tex = inst.state.tex as RasterTexture | undefined;
    return tex ? [{ texture: tex, opacity: inst.opacity }] : null;
  },
  tap(lon, lat, inst, ui) {
    const g = inst.state.grid as OzoneGrid | undefined;
    if (!g) return false;
    const x = Math.min(g.w - 1, Math.max(0, Math.floor(((lon + 180) / 360) * g.w))), y = Math.min(g.h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * g.h)));
    const du = g.du[y * g.w + x];
    const notes = [L('Ozone stops most of the Sun’s ultraviolet light, which burns skin and harms eyes and plants. Where it is thin, more of it reaches the ground.', 'El ozono detiene casi toda la luz ultravioleta del Sol, que quema la piel y daña los ojos y las plantas. Donde es delgada, llega más al suelo.')];
    if (lat < -40 || du < 220) notes.push(L('Each southern spring, from September to November, gases from old sprays and fridges (CFCs) eat the ozone over Antarctica. They were banned in 1987 (the Montreal Protocol) and the hole is slowly healing: it should close by about 2066.', 'Cada primavera austral, de septiembre a noviembre, gases de viejos aerosoles y neveras (CFC) se comen el ozono sobre la Antártida. Se prohibieron en 1987 (el Protocolo de Montreal) y el agujero se va cerrando: debería cerrarse hacia 2066.'));
    if (!Number.isFinite(du)) {
      ui.card('🛡️', L('No measurement here that day', 'No hay medida aquí ese día'), `${where(lon, lat)} · ${g.date}`, [], [], [L('The instrument reads sunlight scattered by the air, so it cannot measure where the Sun is too low, as in the polar night.', 'El instrumento lee la luz del Sol dispersada por el aire, así que no puede medir donde el Sol está demasiado bajo, como en la noche polar.'), ...notes.slice(1)]);
      return true;
    }
    ui.card('🛡️', L('{0} Dobson units', '{0} unidades Dobson', fmtNumber(Math.round(du))), `${where(lon, lat)} · ${g.from === g.date ? g.date : `${g.from} – ${g.date}`}`, [
      { label: L('The ozone here', 'El ozono aquí'), value: ozoneWord(du), icon: du < 220 ? '🕳️' : '🛡️' },
      { label: L('Squeezed to the pressure at the ground', 'Apretado a la presión del suelo'), value: L('{0} mm thick', '{0} mm de grosor', fmtNumber(du / 100, 1)), icon: '📏' },
      { label: L('Measured by', 'Medido por'), value: g.sat, icon: '🛰️' },
    ], [], notes);
    return true;
  },
  legend(inst) {
    const g = inst.state.grid as OzoneGrid | undefined, err = inst.state.error as string | undefined;
    return {
      kind: 'gradient', title: g ? `${L('The ozone layer', 'La capa de ozono')} · ${g.from === g.date ? g.date : `${g.from} – ${g.date}`}` : L('The ozone layer', 'La capa de ozono'),
      stops: OZONE_LEGEND, min: '100', mid: '300', max: L('500 Dobson units', '500 unidades Dobson'),
      note: `${err ? `${L('Live data unavailable ({0}). Retrying…', 'Datos en vivo no disponibles ({0}). Reintentando…', err)} ` : ''}${L('About 300 is normal: a layer 3 mm thick if squeezed to the pressure at the ground. Under 220 (purple and red) is the ozone hole. Grey: not measured, where the Sun is too low.', 'Unos 300 es lo normal: una capa de 3 mm si se apretara a la presión del suelo. Por debajo de 220 (morado y rojo) es el agujero de ozono. Gris: sin medir, donde el Sol está demasiado bajo.')}${g ? ` ${L('Measured by {0}.', 'Medido por {0}.', g.sat)}` : ''}`,
    };
  },
};

let ozoneMap: Promise<{ rgb: number[]; du: number[] }> | null = null;
async function ozoneLoad(inst: LayerInstance) {
  const want = String(inst.options.when ?? 'latest');
  const cm = await (ozoneMap ??= ozoneColours().catch((e) => { ozoneMap = null; throw e; }));
  const ranges = await Promise.all(OZONE.map((o) => ozoneDays(o.layer).catch(() => [] as [string, string][])));
  const last = ranges.map((r) => r.reduce((m, x) => (x[1] > m ? x[1] : m), ''));
  let pick = -1, date = '';
  if (want === 'hole') {
    // 1 October of the latest year that has it measured.
    const newest = last.reduce((m, x) => (x > m ? x : m), '');
    const y = Number(newest.slice(0, 4)), target = `${newest >= `${y}-10-01` ? y : y - 1}-10-01`;
    pick = ranges.findIndex((r) => r.some(([a, b]) => a <= target && target <= b));
    date = target;
  }
  if (pick < 0) {
    pick = last.reduce((bi, x, i) => (x > (last[bi] ?? '') ? i : bi), 0);
    date = last[pick];
  }
  if (!date) throw new Error('No ozone pictures found');
  const key = `${OZONE[pick].layer}/${date}`;
  if (inst.state.key === key && inst.state.tex) return;
  const g = await ozoneGrid(OZONE[pick].layer, OZONE[pick].sat, date, ranges[pick], cm);
  const canvas = canvasOf(g.w, g.h, (i) => (Number.isFinite(g.du[i]) ? ramp(OZONE_STOPS, g.du[i], 225) : OZ_NONE));
  inst.state.tex = GL!.upload(canvas, inst.state.tex as RasterTexture | null);
  inst.state.grid = g;
  inst.state.key = key;
  inst.state.error = undefined;
}

export default function register(app: App) {
  app.register([thinAir, aurora, ozone]);
}
