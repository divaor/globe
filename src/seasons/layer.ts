// The Seasons filter (v0.81.0): the globe on any day of the year. It colours each half of the world by its season
// (paler where the year barely changes), or by how much more or less sunshine a place gets than over its year, or by
// how much warmer or colder its month is than its year (1991–2020); it darkens the night for that day, with the Sun
// beside the globe or at the day's real time; and it draws the equator, the tropics, the polar circles and the line
// where the Sun stands overhead. Its legend plays the year. How the seasons work (panel.ts) drives it.
import { geoCircle } from 'd3-geo';
import { L, fmtNumber, appLocale } from '../app/i18n';
import { loadGrid, type GridSample } from '../layers/rasterdata';
import type { LayerDef, LayerInstance, Legend, RenderCtx, InfoRow, LegendPlayer } from '../layers/types';
import type { RasterTexture } from '../engine/gl';
import { model, sunNow, dayOfYear, realTilt, changed, type Show } from './model';
import { sunshine, yearTable, seasonOf, dayLength, noonHeight, declination, sunYear, julianOf, msOf, TILT, type Season } from './sun';

const W = 360, H = 180;
export const SEASON_COLOR: Record<Season, [number, number, number]> = {
  spring: [92, 184, 92], summer: [240, 160, 32], autumn: [196, 96, 42], winter: [74, 143, 216],
};
const WARM: [number, number, number] = [214, 72, 34], COLD: [number, number, number] = [46, 98, 204];
/** The colour of "no change": a paper grey on the light map, a slate on the dark one. Everything is mixed from it and
 *  drawn nearly opaque, so the political map's own colours don't show through and read as seasons. */
const NEUTRAL = { light: [232, 228, 218] as [number, number, number], dark: [52, 60, 76] as [number, number, number] };
const ALPHA = 0.86;
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (c: [number, number, number]) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** A temperature in whole degrees (never “−0”). */
export const deg0 = (t: number) => fmtNumber(Math.round(t) || 0, 0);

export const seasonName = (s: Season, cap = true) => {
  const n = { spring: L('spring', 'primavera'), summer: L('summer', 'verano'), autumn: L('autumn', 'otoño'), winter: L('winter', 'invierno') }[s];
  return cap ? n.charAt(0).toUpperCase() + n.slice(1) : n;
};

// ---- the monthly temperatures (1991–2020), upsampled once to the texture's 1° pixels -----------------------------

interface Temps { /** 12 months × H × W, °C. */ t: Float32Array; /** The year's mean, H × W. */ mean: Float32Array; grid: GridSample }
let temps: Temps | null = null;
let tempsLoading: Promise<Temps> | null = null;
const T_MIN = -64, T_MAX = 44;

export function loadTemps(): Promise<Temps> {
  if (temps) return Promise.resolve(temps);
  tempsLoading ??= loadGrid('seasons-temp.png').then((g) => {
    // The grid: 144 × 73 a month, pixel centres every 2.5° from −180 and from 90 (poles included).
    const val = (m: number, x: number, y: number) => T_MIN + ((g.data[(m * 73 + y) * 144 + ((x % 144) + 144) % 144] - 1) / 254) * (T_MAX - T_MIN);
    const t = new Float32Array(12 * W * H), mean = new Float32Array(W * H);
    for (let j = 0; j < H; j++) {
      // Row j's latitude is 90 − (j + 0.5): (90 − lat) / 2.5 rows down the grid.
      const gy = (j + 0.5) / 2.5, y0 = Math.min(71, Math.floor(gy)), fy = Math.min(1, gy - y0);
      for (let i = 0; i < W; i++) {
        const gx = (i + 0.5) / 2.5, x0 = Math.floor(gx), fx = gx - x0;
        let sum = 0;
        for (let m = 0; m < 12; m++) {
          const v = (1 - fy) * ((1 - fx) * val(m, x0, y0) + fx * val(m, x0 + 1, y0)) + fy * ((1 - fx) * val(m, x0, y0 + 1) + fx * val(m, x0 + 1, y0 + 1));
          t[(m * H + j) * W + i] = v; sum += v;
        }
        mean[j * W + i] = sum / 12;
      }
    }
    temps = { t, mean, grid: g };
    return temps;
  });
  return tempsLoading;
}

/** A place's twelve monthly means (°C), from the native grid (bilinear), or null before the data is in. */
export function monthsAt(lon: number, lat: number): number[] | null {
  if (!temps) return null;
  const i = (lon + 180) / 360 * W - 0.5, j = (90 - lat) / 180 * H - 0.5;
  const i0 = Math.floor(i), j0 = Math.max(0, Math.min(H - 2, Math.floor(j))), fi = i - i0, fj = Math.max(0, Math.min(1, j - j0));
  const at = (m: number, x: number, y: number) => temps!.t[(m * H + y) * W + (((x % W) + W) % W)];
  return Array.from({ length: 12 }, (_, m) => (1 - fj) * ((1 - fi) * at(m, i0, j0) + fi * at(m, i0 + 1, j0)) + fj * ((1 - fi) * at(m, i0, j0 + 1) + fi * at(m, i0 + 1, j0 + 1)));
}

/** Where the moment falls between the monthly means (each at mid-month): the month before, and how far on. */
function monthPos(): { m0: number; f: number } {
  const { day, days } = dayOfYear();
  const m = (day / days) * 12 - 0.5;
  const m0 = Math.floor(m);
  return { m0: ((m0 % 12) + 12) % 12, f: m - m0 };
}

/** The temperature this day of the year at a place, against its year's mean (°C), or null. */
export function tempNow(lon: number, lat: number): { t: number; mean: number; months: number[] } | null {
  const months = monthsAt(lon, lat);
  if (!months) return null;
  const { m0, f } = monthPos();
  const t = (1 - f) * months[m0] + f * months[(m0 + 1) % 12];
  return { t, mean: months.reduce((a, b) => a + b, 0) / 12, months };
}

// ---- the texture --------------------------------------------------------------------------------------------------

/** What the globe shows: the temperatures need the real tilt (with another, the sunshine stands in). */
export const shown = (): Show => (model.show === 'temp' && !realTilt() ? 'sun' : model.show);

function paint(img: ImageData, dark: boolean) {
  const px = img.data;
  const base = dark ? NEUTRAL.dark : NEUTRAL.light;
  const show = shown();
  const y = sunYear(model.jd);
  const dec = declination(y.L, model.tilt);
  const table = yearTable(model.tilt, H);
  if (show === 'temp' && temps) {
    const { m0, f } = monthPos(), m1 = (m0 + 1) % 12;
    const t = temps.t, mean = temps.mean;
    for (let k = 0; k < W * H; k++) {
      const v = (1 - f) * t[m0 * W * H + k] + f * t[m1 * W * H + k] - mean[k];
      put(px, k, v / 18, base);
    }
    return;
  }
  for (let j = 0; j < H; j++) {
    const lat = 90 - (j + 0.5);
    if (show === 'sun') {
      const x = (sunshine(lat, dec, y.r) - table[j * 2]) / 320;
      for (let i = 0; i < W; i++) put(px, j * W + i, x, base);
      continue;
    }
    // The season of the half of the world, paler where the sunshine changes little over the year.
    const rgb = mix(base, SEASON_COLOR[seasonOf(y.L, lat)], 0.12 + 0.88 * Math.min(1, table[j * 2 + 1] / 470));
    for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 4;
      px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = Math.round(ALPHA * 255);
    }
  }
}

/** Warm for more (x > 0), cold for less, the neutral grey for no change; x is clamped to ±1. */
function put(px: Uint8ClampedArray, k: number, x: number, base: [number, number, number]) {
  const o = k * 4;
  const c = mix(base, x >= 0 ? WARM : COLD, Math.pow(Math.min(1, Math.abs(x)), 0.8));
  px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = Math.round(ALPHA * 255);
}

interface State { canvas: HTMLCanvasElement; img: ImageData; tex: RasterTexture | null; key: string; gl: import('../engine/gl').GLRaster | null }

function texKey(dark: boolean) {
  const show = shown();
  const { day } = dayOfYear();
  // The seasons change only at an equinox or a solstice; the rest every few hours of the year.
  const when = show === 'seasons' ? Math.floor(sunYear(model.jd).L / 90) : Math.round(day * 4);
  return `${show}|${when}|${model.tilt.toFixed(2)}|${show === 'temp' && temps ? 1 : 0}|${dark ? 1 : 0}`;
}

// ---- drawn over the globe -----------------------------------------------------------------------------------------

const circle = geoCircle().precision(2);
const parallel = (lat: number) => ({ type: 'LineString' as const, coordinates: Array.from({ length: 145 }, (_, i) => [-180 + i * 2.5, lat]) });

function drawOver(rc: RenderCtx) {
  const { ctx, path } = rc;
  const sun = sunNow(rc.center[0]);
  const anti: [number, number] = [sun.lon + 180 > 180 ? sun.lon - 180 : sun.lon + 180, -sun.dec];
  // The night of that day, with twilight.
  ctx.fillStyle = rc.theme.dark ? 'rgba(2,6,22,0.34)' : 'rgba(8,16,48,0.24)';
  for (const r of [90, 87, 84]) { ctx.beginPath(); path(circle.center(anti).radius(r)()); ctx.fill(); }
  // The lines of the tilt: the equator, the tropics (the Sun overhead at most this far from it) and the polar circles
  // (a whole day of sun or of night at least once a year beyond them).
  const t = model.tilt;
  const line = (lat: number, color: string, dash: number[], w: number) => {
    ctx.beginPath(); path(parallel(lat)); ctx.strokeStyle = color; ctx.setLineDash(dash); ctx.lineWidth = w; ctx.stroke();
  };
  const halo = rc.theme.labelHalo;
  line(0, rc.theme.dark ? 'rgba(255,255,255,0.55)' : 'rgba(30,40,60,0.55)', [], 1.2);
  if (t > 0.3) {
    for (const s of [1, -1]) line(s * t, 'rgba(232,140,30,0.9)', [6, 4], 1.4);
    if (t < 89.7) for (const s of [1, -1]) line(s * (90 - t), 'rgba(70,140,230,0.9)', [6, 4], 1.4);
  }
  // Where the Sun stands overhead on that day.
  line(sun.dec, 'rgba(255,205,40,0.95)', [2, 3], 2);
  ctx.setLineDash([]);
  const lon0 = rc.center[0] + 28;
  const deg = (v: number) => `${fmtNumber(Math.abs(v), 1)}°`;
  const name = (lat: number, text: string, color: string, pr: number) => {
    const p = rc.project(lon0, lat);
    if (p) rc.labels.add({ text, x: p[0], y: p[1] - 7, priority: pr, size: 11, weight: 700, color, halo, align: 'left' });
  };
  name(0, L('Equator', 'Ecuador'), rc.theme.dark ? '#e8eef8' : '#28324a', 1010);
  if (t > 0.3) {
    const real = realTilt();
    name(t, real ? L('Tropic of Cancer', 'Trópico de Cáncer') : L('Tropic, {0} N', 'Trópico, {0} N', deg(t)), '#e8901e', 1000);
    name(-t, real ? L('Tropic of Capricorn', 'Trópico de Capricornio') : L('Tropic, {0} S', 'Trópico, {0} S', deg(t)), '#e8901e', 1000);
    if (t < 89.7) {
      name(90 - t, real ? L('Arctic Circle', 'Círculo polar ártico') : L('Polar circle, {0} N', 'Círculo polar, {0} N', deg(90 - t)), '#4a90e6', 990);
      name(t - 90, real ? L('Antarctic Circle', 'Círculo polar antártico') : L('Polar circle, {0} S', 'Círculo polar, {0} S', deg(90 - t)), '#4a90e6', 990);
    }
  }
  // The Sun overhead: its line's name, and a little sun where it stands (when that side is in view).
  const ps = rc.project(sun.lon, sun.dec);
  const pl = rc.project(lon0 - 50, sun.dec);
  if (pl) rc.labels.add({ text: L('Sun overhead: {0} {1}', 'Sol en el cénit: {0} {1}', deg(sun.dec), sun.dec >= 0 ? L('N', 'N') : L('S', 'S')), x: pl[0], y: pl[1] + 9, priority: 1050, size: 11, weight: 750, color: '#c88a00', halo, align: 'left' });
  if (ps) {
    const g = ctx.createRadialGradient(ps[0], ps[1], 0, ps[0], ps[1], 22);
    g.addColorStop(0, 'rgba(255,244,190,1)'); g.addColorStop(0.4, 'rgba(255,212,80,0.75)'); g.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ps[0], ps[1], 22, 0, Math.PI * 2); ctx.fill();
  }
  // Midnight sun and polar night, and (seasons) each half's season.
  if (Math.abs(sun.dec) > 0.8) {
    const day = sun.dec > 0 ? 1 : -1;
    const at = (lat: number, text: string, color: string) => { const p = rc.project(rc.center[0], lat); if (p) rc.labels.add({ text, x: p[0], y: p[1], priority: 980, size: 11.5, weight: 750, color, halo }); };
    at(day * 82, L('Midnight sun', 'Sol de medianoche'), '#d89a00');
    at(-day * 82, L('Polar night', 'Noche polar'), rc.theme.dark ? '#9fb7ff' : '#33457a');
  }
  // The place on the card.
  const pl0 = model.place ? rc.project(model.place.lon, model.place.lat) : null;
  if (pl0 && model.place) {
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#e8590c';
    ctx.beginPath(); ctx.arc(pl0[0], pl0[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    rc.labels.add({ text: model.place.label.replace(/ \(.*\)$/, ''), x: pl0[0], y: pl0[1], priority: 1100, size: 12, weight: 750, color: rc.theme.dark ? '#ffffff' : '#1d2433', halo, gap: 10 });
  }
  if (shown() === 'seasons') {
    const L0 = sun.L;
    for (const lat of [45, -45]) {
      const p = rc.project(rc.center[0] - 25, lat);
      const s = seasonOf(L0, lat);
      if (p) rc.labels.add({ text: seasonName(s).toUpperCase(), x: p[0], y: p[1], priority: 1020, size: 14, weight: 800, caps: true, color: hex(SEASON_COLOR[s].map((v) => Math.round(v * 0.75)) as [number, number, number]), halo });
    }
    const p = rc.project(rc.center[0] - 25, 0);
    if (p && t > 3) rc.labels.add({ text: L('Hardly any change', 'Casi sin cambios'), x: p[0], y: p[1] + 14, priority: 970, size: 11, weight: 650, italic: true, color: rc.theme.dark ? '#cfd8e6' : '#3a4558', halo });
  }
}

/** The Sun beside the globe (the books' picture), behind it on the background, with its light coming in. */
export function drawSunBeside(bg: CanvasRenderingContext2D, g: { w: number; h: number; cx: number; cy: number; R: number; lon: number; lat: number }) {
  const sun = sunNow(g.lon);
  const RAD = Math.PI / 180;
  const l = (sun.lon - g.lon) * RAD, p = sun.dec * RAD, p0 = g.lat * RAD;
  // The Sun's direction in the view: right, up, and towards the reader.
  const x = Math.cos(p) * Math.sin(l);
  const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
  const z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
  const flat = Math.hypot(x, y);
  if (flat < 0.25 || z > 0.6) return; // in front of the globe: the little sun on it says where
  const ux = x / flat, uy = -y / flat;
  const dist = g.R + Math.min(140, Math.max(70, g.R * 0.45));
  const sx = g.cx + ux * dist, sy = g.cy + uy * dist;
  const r = Math.max(16, Math.min(34, g.R * 0.12));
  // The light: a fan of rays towards the globe.
  bg.save();
  bg.strokeStyle = 'rgba(255,214,90,0.35)'; bg.lineWidth = 1.5;
  const px = -uy, py = ux; // across the light
  for (let k = -3; k <= 3; k++) {
    const off = (k / 3) * g.R * 0.8;
    bg.beginPath();
    bg.moveTo(sx + px * off * 0.35, sy + py * off * 0.35);
    bg.lineTo(g.cx + ux * g.R * 0.2 + px * off, g.cy + uy * g.R * 0.2 + py * off);
    bg.stroke();
  }
  const gr = bg.createRadialGradient(sx, sy, 0, sx, sy, r * 2.4);
  gr.addColorStop(0, 'rgba(255,248,210,1)'); gr.addColorStop(0.35, 'rgba(255,214,90,0.95)'); gr.addColorStop(0.42, 'rgba(255,190,60,0.45)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
  bg.fillStyle = gr; bg.beginPath(); bg.arc(sx, sy, r * 2.4, 0, Math.PI * 2); bg.fill();
  bg.restore();
}

// ---- the filter ---------------------------------------------------------------------------------------------------

/** Set by the panel: opens How the seasons work (at a place). */
export const hooks = { open: null as null | ((at?: { lon: number; lat: number }) => void), isOpen: () => false };

const fmtDay = (jd: number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(appLocale(), { ...o, timeZone: 'UTC' }).format(new Date(msOf(jd)));
export { fmtDay };

/** The year's player (the legend's and the panel's): a day of the year a second, or more. */
export const play = { on: false, speed: 7 };
export const SPEEDS = [1, 3, 7, 15, 30.44];
export function setDay(day: number) {
  const { year } = dayOfYear();
  model.jd = julianOf(Date.UTC(year, 0, 1)) + Math.max(0, day);
  model.live = false;
  changed();
}

export const seasonsLayer: LayerDef = {
  id: 'seasons', category: 'climate', icon: '🌍', kind: 'raster', defaultOpacity: 0.9, stackOrder: 5,
  name: { en: 'Seasons', es: 'Estaciones' },
  desc: { en: 'The seasons on any day of the year, and why: the tilted Earth, the tropics, the polar circles and the Sun overhead.', es: 'Las estaciones en cualquier día del año, y por qué: la Tierra inclinada, los trópicos, los círculos polares y el sol en el cénit.' },
  keywords: 'seasons season summer winter spring autumn fall solstice equinox tilt axis tropics midnight sun polar night estaciones verano invierno primavera otono solsticio equinoccio inclinacion eje tropicos',
  credit: 'Worked out on the device; temperatures: NCEP/NCAR Reanalysis 1, 1991–2020 monthly means (NOAA PSL)',
  options: [{ id: 'show', type: 'select', label: { en: 'Colour by', es: 'Colorear por' }, default: 'seasons', choices: [
    { value: 'seasons', label: { en: 'The season', es: 'La estación' } },
    { value: 'sun', label: { en: 'Sunshine against the year', es: 'Sol frente al año' } },
    { value: 'temp', label: { en: 'Temperature against the year', es: 'Temperatura frente al año' } },
  ] }],
  animated: () => play.on,
  async load(ctx, inst) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const c2 = canvas.getContext('2d')!;
    inst.state.s = { canvas, img: c2.createImageData(W, H), tex: null, key: '', gl: ctx.gl } satisfies State;
    model.show = (String(inst.options.show) as Show) || 'seasons';
    const redraw = () => ctx.requestRender();
    model.listeners.add(redraw);
    inst.state.off = () => model.listeners.delete(redraw);
    if (model.show === 'temp') await loadTemps();
    else void loadTemps().then(() => { if (model.show === 'temp') ctx.requestRender(); });
  },
  onOptionsChanged(inst) {
    model.show = String(inst.options.show) as Show;
    if (model.show === 'temp') void loadTemps().then(() => changed());
    changed();
  },
  onDeactivate(inst) { (inst.state.off as (() => void) | undefined)?.(); play.on = false; },
  raster(rc, inst) {
    const s = inst.state.s as State | undefined;
    if (!s?.gl) return null;
    const key = texKey(rc.theme.dark);
    if (key !== s.key || !s.tex) {
      s.key = key;
      s.img.data.fill(0);
      paint(s.img, rc.theme.dark);
      s.canvas.getContext('2d')!.putImageData(s.img, 0, 0);
      s.tex = s.gl.upload(s.canvas, s.tex);
    }
    return [{ texture: s.tex, opacity: inst.opacity, mode: 0 }];
  },
  drawOverlay(rc) { drawOver(rc); },
  drawFx(_rc, _inst, dt) {
    if (!play.on) return;
    model.jd += (Math.min(100, dt) / 1000) * play.speed;
    model.live = false;
    changed();
  },
  legend(inst): Legend {
    const sun = sunYear(model.jd);
    const { day, days } = dayOfYear();
    const player: LegendPlayer = {
      min: 0, max: Math.floor(days) - 1, value: Math.floor(day), playing: play.on, speeds: SPEEDS, speed: play.speed,
      label: (v) => fmtDay(julianOf(Date.UTC(dayOfYear().year, 0, 1)) + v, { day: 'numeric', month: 'short' }),
      speedLabel: (v) => v === 1 ? L('1 day a second', '1 día por segundo') : v > 30 ? L('1 month a second', '1 mes por segundo') : L('{0} days a second', '{0} días por segundo', v),
      onToggle: () => { play.on = !play.on; changed(); }, onSeek: (v) => setDay(v), onSpeed: (v) => { play.speed = v; },
    };
    const actions = hooks.isOpen() ? undefined : [{ label: L('How the seasons work', 'Cómo funcionan las estaciones'), onClick: () => hooks.open?.(), primary: true }];
    const title = fmtDay(model.jd);
    const show = shown();
    if (show === 'sun') return { kind: 'gradient', title, stops: [hex(COLD), hex(NEUTRAL.light), hex(WARM)], min: L('Less sun', 'Menos sol'), mid: L('As usual', 'Como de costumbre'), max: L('More sun', 'Más sol'), note: L('A day’s sunshine against the place’s yearly average. Near the equator it hardly changes; near the poles it swings from none to more than at the equator.', 'El sol de un día frente a la media anual del lugar. Cerca del ecuador apenas cambia; cerca de los polos pasa de nada a más que en el ecuador.'), actions, player };
    if (show === 'temp') return { kind: 'gradient', title, stops: [hex(COLD), hex(NEUTRAL.light), hex(WARM)], min: '−18 °C', mid: '0', max: '+18 °C', note: L('This time of year against the year’s average (1991–2020). Small near the equator and over the sea; huge in the middle of the big continents.', 'Esta época del año frente a la media del año (1991–2020). Poco cerca del ecuador y sobre el mar; muchísimo en el centro de los grandes continentes.'), actions, player };
    const n = seasonOf(sun.L, 1), s = seasonOf(sun.L, -1);
    void inst;
    return {
      kind: 'categories', title, actions, player,
      note: model.show === 'temp' && !realTilt()
        ? L('The temperatures are the real Earth’s: with another tilt, the sunshine is shown.', 'Las temperaturas son las de la Tierra real: con otra inclinación se muestra el sol.')
        : L('By the sky: from equinox to solstice. Paler where the year barely changes.', 'Según el cielo: de equinoccio a solsticio. Más pálido donde el año apenas cambia.'),
      items: [
        { color: hex(SEASON_COLOR[n]), label: L('North: {0}', 'Norte: {0}', seasonName(n, false)), shape: 'square' },
        { color: hex(SEASON_COLOR[s]), label: L('South: {0}', 'Sur: {0}', seasonName(s, false)), shape: 'square' },
        { color: '#e8901e', label: L('Tropics: the Sun overhead some days', 'Trópicos: el sol en el cénit algunos días'), shape: 'dash' },
        { color: '#4a90e6', label: L('Polar circles: a day without night', 'Círculos polares: un día sin noche'), shape: 'dash' },
        { color: '#ffcd28', label: L('Sun overhead today', 'Sol en el cénit hoy'), shape: 'dash' },
      ],
    };
  },
  pick(lon, lat): InfoRow[] {
    const sun = sunYear(model.jd);
    const dec = declination(sun.L, model.tilt);
    const rows: InfoRow[] = [
      { label: L('Season', 'Estación'), value: seasonName(seasonOf(sun.L, lat)), icon: '🌍' },
      { label: L('Daylight', 'Luz del día'), value: hours(dayLength(lat, dec)), icon: '☀️' },
      { label: L('Noon Sun', 'Sol del mediodía'), value: `${fmtNumber(Math.max(0, noonHeight(lat, dec)), 0)}°`, icon: '📐' },
    ];
    const tn = realTilt() ? tempNow(lon, lat) : null;
    if (tn) rows.push({ label: L('This time of year', 'En esta época'), value: `${deg0(tn.t)}\u00a0°C (${L('year', 'año')} ${deg0(tn.mean)}\u00a0°C)`, icon: '🌡️' });
    return rows;
  },
};

/** Hours and minutes ("14 h 32 min"), or "24 h" / "0 h". */
export function hours(h: number): string {
  if (h >= 23.99) return L('24 h (the Sun never sets)', '24 h (el sol no se pone)');
  if (h <= 0.01) return L('0 h (the Sun never rises)', '0 h (el sol no sale)');
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return mm === 60 ? `${hh + 1} h` : `${hh} h ${String(mm).padStart(2, '0')} min`;
}

export { TILT };
export type { LayerInstance };
