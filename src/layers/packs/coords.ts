// Latitude and longitude (v0.70.0): the grid of the Earth on every projection, labelled at the map's edges and finer as
// it zooms in (every 30° to every 0.01°), the Equator, the tropics, the polar circles, Greenwich's meridian and the
// 180th, and a cross at the map's centre with its coordinates. Or the UTM grid instead: its 6° zones and 8° bands
// with their names (31U, 30T), Norway's and Svalbard's odd zones included. The legend copies the centre's
// coordinates or opens the point tool there.
import { L, fmtNumber } from '../../app/i18n';
import type { App } from '../../app/app';
import type { LayerDef, LayerInstance, RenderCtx } from '../types';
import { LC } from '../context';
import { fmtDecimal, fmtSigned, utmBand } from '../../tools/coords';

const TROPIC = 23.436, POLAR = 66.564;
const SPECIAL: { lat?: number; lon?: number; colour: string; name: () => string }[] = [
  { lat: 0, colour: '#ff6b6b', name: () => L('Equator', 'Ecuador') },
  { lat: TROPIC, colour: '#ffa94d', name: () => L('Tropic of Cancer', 'Trópico de Cáncer') },
  { lat: -TROPIC, colour: '#ffa94d', name: () => L('Tropic of Capricorn', 'Trópico de Capricornio') },
  { lat: POLAR, colour: '#66d9e8', name: () => L('Arctic Circle', 'Círculo polar ártico') },
  { lat: -POLAR, colour: '#66d9e8', name: () => L('Antarctic Circle', 'Círculo polar antártico') },
  { lon: 0, colour: '#69db7c', name: () => L('Prime meridian (Greenwich)', 'Meridiano de Greenwich') },
  { lon: 180, colour: '#b197fc', name: () => L('180th meridian', 'Meridiano 180') },
];
const STEPS = [30, 15, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.02, 0.01];

const opt = (inst: LayerInstance) => ({ grid: String(inst.options.grid ?? 'degrees'), lines: inst.options.lines !== false, centre: inst.options.centre !== false });

/** Lines this far apart in degrees make cells of at least ~70 px. */
function step(rc: RenderCtx): number {
  const pxPerDeg = (rc.view.pxPerRadian * Math.PI) / 180;
  let best = STEPS[0];
  for (const s of STEPS) { if (s * pxPerDeg >= 70) best = s; else break; }
  return best;
}

/** The part of the Earth on screen, roughly: [lonMin, lonMax, latMin, latMax] (longitudes may pass ±180). */
function visible(rc: RenderCtx, pad: number): [number, number, number, number] {
  const v = rc.view, w = v.w, top = v.mapTop, hh = v.mapH;
  const c = v.invert(w / 2, v.midY) ?? [v.lon, v.lat];
  let lo = Infinity, hi = -Infinity, la = Infinity, ha = -Infinity, misses = 0;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const p = v.invert((w * i) / 8, top + (hh * j) / 8);
    if (!p) { misses++; continue; }
    let lon = p[0];
    while (lon - c[0] > 180) lon -= 360;
    while (lon - c[0] < -180) lon += 360;
    lo = Math.min(lo, lon); hi = Math.max(hi, lon); la = Math.min(la, p[1]); ha = Math.max(ha, p[1]);
  }
  // The globe's edge or a pole on screen: the whole width.
  if (misses || ha > 80 || la < -80 || hi - lo > 300) return [-180, 180, Math.max(-90, la - pad), Math.min(90, ha + pad)];
  return [lo - pad, hi + pad, Math.max(-90, la - pad), Math.min(90, ha + pad)];
}

const deg = (v: number, s: number, pos: string, neg: string) => {
  const d = s >= 1 ? 0 : s >= 0.1 ? 1 : 2;
  const a = Math.abs(v);
  return a < 1e-9 ? '0°' : `${fmtNumber(a, d)}° ${v > 0 ? pos : neg}`;
};
const latText = (v: number, s: number) => deg(v, s, L('N', 'N'), L('S', 'S'));
const lonText = (v: number, s: number) => {
  const x = ((((v + 180) % 360) + 360) % 360) - 180;
  return Math.abs(Math.abs(x) - 180) < 1e-9 ? '180°' : deg(x, s, L('E', 'E'), L('W', 'O'));
};

/** A parallel from lon0 to lon1, as a line dense enough to curve. */
const parallel = (lat: number, lon0: number, lon1: number): [number, number][] => {
  const n = Math.max(2, Math.ceil((lon1 - lon0) / 1.5)), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push([lon0 + ((lon1 - lon0) * i) / n, lat]);
  return out;
};
const meridian = (lon: number, lat0: number, lat1: number): [number, number][] => {
  const n = Math.max(2, Math.ceil((lat1 - lat0) / 10)), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push([lon, lat0 + ((lat1 - lat0) * i) / n]);
  return out;
};

/** Where a line meets the map's top edge (meridians) or left edge (parallels), for its label. */
function edgePoint(rc: RenderCtx, pts: [number, number][], side: 'top' | 'left'): [number, number] | null {
  const v = rc.view, top = v.mapTop + 16, bottom = v.mapTop + v.mapH - 16;
  let best: [number, number] | null = null;
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k;
    const lon = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, lat = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
    const s = rc.project(lon, lat);
    if (!s || s[0] < 24 || s[0] > v.w - 24 || s[1] < top || s[1] > bottom) continue;
    if (!best || (side === 'top' ? s[1] < best[1] : s[0] < best[0])) best = s;
  }
  return best;
}

function line(rc: RenderCtx, pts: [number, number][]) {
  rc.ctx.beginPath();
  rc.path({ type: 'LineString', coordinates: pts } as never);
}

/** UTM's zone edges (6° of longitude; Norway's 32V and Svalbard's 31X–37X are wider) between latitudes. */
function utmEdges(): { lon: number; lat0: number; lat1: number }[] {
  const out: { lon: number; lat0: number; lat1: number }[] = [];
  for (let lon = -180; lon < 180; lon += 6) {
    for (let b = 0; b < 20; b++) {
      const lat0 = -80 + b * 8, lat1 = b === 19 ? 84 : lat0 + 8;
      if (lat0 === 56 && lon === 6) { out.push({ lon: 3, lat0, lat1 }); continue; } // 32V starts at 3° E
      if (lat0 === 72 && lon > 0 && lon < 42) continue; // Svalbard: 31X 0–9°, 33X 9–21°, 35X 21–33°, 37X 33–42°
      out.push({ lon, lat0, lat1 });
    }
  }
  for (const lon of [9, 21, 33]) out.push({ lon, lat0: 72, lat1: 84 });
  return out;
}
const EDGES = utmEdges();

export const coordsLayer: LayerDef = {
  id: 'coords', category: 'earth', icon: '🌐', kind: 'overlay', stackOrder: 9,
  name: { en: 'Latitude and longitude', es: 'Latitud y longitud' },
  desc: { en: 'The grid of the Earth on any projection, finer as you zoom in, with the Equator, the tropics and the polar circles, the coordinates of the map’s centre, and the UTM grid.', es: 'La cuadrícula de la Tierra en cualquier proyección, más fina al acercarte, con el ecuador, los trópicos y los círculos polares, las coordenadas del centro del mapa y la cuadrícula UTM.' },
  keywords: 'latitude longitude coordinates grid graticule degrees equator tropic meridian greenwich utm mgrs zone latitud longitud coordenadas cuadricula grados ecuador tropico meridiano zona',
  credit: 'Computed from the WGS84 ellipsoid; UTM zones after the US National Geospatial-Intelligence Agency’s definition',
  then: { what: { en: 'The same grid: it does not change with time', es: 'La misma cuadrícula: no cambia con el tiempo' }, from: null },
  options: [
    { id: 'grid', label: { en: 'Grid', es: 'Cuadrícula' }, type: 'select', default: 'degrees', choices: [
      { value: 'degrees', label: { en: 'Degrees', es: 'Grados' }, icon: '🌐' },
      { value: 'utm', label: { en: 'UTM zones', es: 'Zonas UTM' }, icon: '🗺️' },
      { value: 'none', label: { en: 'Only the special lines', es: 'Solo las líneas especiales' }, icon: '〰️' },
    ] },
    { id: 'lines', label: { en: 'Equator, tropics, polar circles', es: 'Ecuador, trópicos, círculos polares' }, type: 'toggle', default: true },
    { id: 'centre', label: { en: 'Coordinates of the centre', es: 'Coordenadas del centro' }, type: 'toggle', default: true },
  ],
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const o = opt(inst), { ctx } = rc, dark = rc.theme.dark;
    const grid = dark ? 'rgba(220,235,255,0.32)' : 'rgba(30,60,100,0.30)';
    if (o.grid === 'degrees') {
      const s = step(rc), [lo, hi, la, ha] = visible(rc, s);
      ctx.strokeStyle = grid; ctx.lineWidth = 1;
      for (let lon = Math.ceil(lo / s) * s; lon <= hi + 1e-9; lon += s) line(rc, meridian(lon, Math.max(-90, la), Math.min(90, ha))), ctx.stroke();
      for (let lat = Math.ceil(la / s) * s; lat <= ha + 1e-9; lat += s) if (Math.abs(lat) < 90) line(rc, parallel(lat, lo, hi)), ctx.stroke();
    } else if (o.grid === 'utm') {
      ctx.strokeStyle = dark ? 'rgba(255,212,59,0.5)' : 'rgba(160,110,0,0.5)'; ctx.lineWidth = 1.2;
      for (const e of EDGES) line(rc, meridian(e.lon, e.lat0, e.lat1)), ctx.stroke();
      for (let b = 0; b <= 20; b++) { const lat = b === 20 ? 84 : -80 + b * 8; line(rc, parallel(lat, -180, 180)); ctx.stroke(); }
    }
    if (o.lines) for (const sp of SPECIAL) {
      line(rc, sp.lat != null ? parallel(sp.lat, -180, 180) : meridian(sp.lon!, -90, 90));
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = sp.colour; ctx.lineWidth = 1.8; ctx.setLineDash(sp.lat === 0 || sp.lon === 0 ? [] : [7, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (o.centre) {
      const x = rc.view.w / 2, y = rc.view.midY;
      ctx.strokeStyle = dark ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 12); ctx.stroke();
      ctx.strokeStyle = dark ? '#fff' : '#1b1b1b'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  },
  labels(rc, inst) {
    const o = opt(inst), col = rc.theme.label, halo = rc.theme.labelHalo;
    if (o.grid === 'degrees') {
      const s = step(rc), [lo, hi, la, ha] = visible(rc, s);
      for (let lon = Math.ceil(lo / s) * s; lon <= hi + 1e-9; lon += s) {
        const p = edgePoint(rc, meridian(lon, Math.max(-89, la), Math.min(89, ha)), 'top');
        if (p) rc.labels.add({ text: lonText(lon, s), x: p[0], y: p[1], priority: 900, size: 10, weight: 700, color: col, halo });
      }
      for (let lat = Math.ceil(la / s) * s; lat <= ha + 1e-9; lat += s) {
        if (Math.abs(lat) >= 90) continue;
        const p = edgePoint(rc, parallel(lat, lo, hi), 'left');
        if (p) { const text = latText(lat, s); rc.labels.add({ text, x: p[0] + 4 + text.length * 3, y: p[1], priority: 900, size: 10, weight: 700, color: col, halo }); }
      }
    } else if (o.grid === 'utm') {
      // Each cell gets its name when it is big enough to hold it; otherwise the zones' numbers run along the top
      // and the bands' letters down the left, as on a paper map.
      const pxPerDeg = (rc.view.pxPerRadian * Math.PI) / 180;
      if (pxPerDeg * 6 >= 56) for (let b = 0; b < 20; b++) {
        const lat0 = -80 + b * 8, lat = b === 19 ? 78 : lat0 + 4;
        for (let z = 1; z <= 60; z++) {
          let w = (z - 1) * 6 - 180, e = w + 6;
          if (lat0 === 56 && z === 31) e = 3; if (lat0 === 56 && z === 32) w = 3;
          if (lat0 === 72) { if (z === 32 || z === 34 || z === 36) continue; if (z === 31) e = 9; if (z === 33) { w = 9; e = 21; } if (z === 35) { w = 21; e = 33; } if (z === 37) { w = 33; e = 42; } }
          const p = rc.project((w + e) / 2, lat), a = rc.project(w, lat), c = rc.project(e, lat);
          if (p && a && c && Math.hypot(c[0] - a[0], c[1] - a[1]) >= 40) rc.labels.add({ text: `${z}${utmBand(lat)}`, x: p[0], y: p[1], priority: 800, size: 11, weight: 800, color: col, halo });
        }
      } else if (pxPerDeg * 6 >= 16) {
        const [lo, hi] = visible(rc, 6);
        for (let z = 1; z <= 60; z++) {
          const p = edgePoint(rc, meridian((z - 1) * 6 - 177, -80, 84), 'top');
          if (p) rc.labels.add({ text: String(z), x: p[0], y: p[1], priority: 800, size: 11, weight: 800, color: col, halo });
        }
        for (let b = 0; b < 20; b++) {
          const lat = b === 19 ? 78 : -76 + b * 8, p = edgePoint(rc, parallel(lat, lo, hi), 'left');
          if (p) rc.labels.add({ text: utmBand(lat), x: p[0] + 8, y: p[1], priority: 800, size: 11, weight: 800, color: col, halo });
        }
      }
    }
    if (o.lines && rc.webZoom >= 1.2) for (const sp of SPECIAL) {
      const p = sp.lat != null ? edgePoint(rc, parallel(sp.lat, -180, 180), 'left') : edgePoint(rc, meridian(sp.lon!, -85, 85), 'top');
      if (p) rc.labels.add({ text: sp.name(), x: p[0] + (sp.lat != null ? 60 : 0), y: p[1] + (sp.lat != null ? -9 : 14), priority: 1000, size: 11, weight: 700, color: sp.colour, halo: 'rgba(0,0,0,0.8)', italic: true });
    }
    if (o.centre) {
      const v = rc.view, c = v.invert(v.w / 2, v.midY);
      if (c) rc.labels.add({ text: fmtDecimal([c[1], c[0]], rc.webZoom >= 10 ? 5 : rc.webZoom >= 6 ? 4 : 2), x: v.w / 2, y: v.midY + 24, priority: 5000, size: 12, weight: 800, color: rc.theme.dark ? '#fff' : '#1b1b1b', halo });
    }
  },
  legend(inst) {
    const o = opt(inst);
    const centre = () => { const v = window.atlas?.app.renderer.view; if (!v) return null; const c = v.invert(v.w / 2, v.midY); return c ? [c[1], c[0]] as [number, number] : null; };
    return {
      kind: 'categories', title: L('Latitude and longitude', 'Latitud y longitud'),
      items: o.lines ? [
        { color: '#ff6b6b', label: L('Equator: 0°', 'Ecuador: 0°') },
        { color: '#ffa94d', label: L('Tropics: 23.4° N and S, where the sun can be straight overhead', 'Trópicos: 23,4° N y S, donde el sol puede estar justo encima') },
        { color: '#66d9e8', label: L('Polar circles: 66.6° N and S, with days without night', 'Círculos polares: 66,6° N y S, con días sin noche') },
        { color: '#69db7c', label: L('Greenwich: 0° of longitude', 'Greenwich: 0° de longitud') },
        { color: '#b197fc', label: L('180°: the date line runs near it', '180°: la línea de cambio de fecha pasa cerca') },
      ] : [],
      note: o.grid === 'utm'
        ? L('UTM divides the Earth into 60 zones 6° wide, each with its own flat map in metres, and bands 8° high, lettered C to X. Search for a UTM or MGRS reference to find it.', 'UTM divide la Tierra en 60 zonas de 6° de ancho, cada una con su propio mapa plano en metros, y bandas de 8° de alto, con letras de la C a la X. Busca una referencia UTM o MGRS para encontrarla.')
        : L('Latitude: north or south of the Equator, 0° to 90°. Longitude: east or west of Greenwich, 0° to 180°. A degree of latitude is about 111 km; the lines get closer as you zoom in. Paste coordinates in the search to find them.', 'Latitud: al norte o al sur del ecuador, de 0° a 90°. Longitud: al este o al oeste de Greenwich, de 0° a 180°. Un grado de latitud mide unos 111 km; las líneas se acercan al hacer zoom. Pega unas coordenadas en la búsqueda para encontrarlas.'),
      actions: [
        { label: L('Copy the centre’s coordinates', 'Copiar las coordenadas del centro'), icon: '📋', onClick: () => {
          const c = centre();
          if (!c) return;
          const text = fmtSigned(c);
          void navigator.clipboard.writeText(text).then(() => window.atlas?.shell.toast(L('Copied: {0}', 'Copiado: {0}', text)), () => prompt(L('Copy it:', 'Cópialo:'), text));
        } },
        { label: L('A point here and its other side', 'Un punto aquí y su otro lado'), icon: '📍', onClick: () => { const c = centre(); if (c) window.atlas?.tools.openPoint(c[1], c[0]); } },
      ],
    };
  },
};

export default function register(app: App) {
  app.register([coordsLayer]);
}

