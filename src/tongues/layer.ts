// The filter "Languages through time" (v0.108.0): what each zone spoke at the Time machine's date: at home (the main
// language, striped with a second one that a quarter or more spoke), at court or in writing; one language's part of the
// people; and, over the map, the languages' names or one everyday word as each place said it.
import { geoArea, geoCentroid, geoContains } from 'd3-geo';
import type { Geometry, MultiPolygon, Polygon } from 'geojson';
import { L } from '../app/i18n';
import { LC } from '../layers/context';
import { stripes } from '../layers/stripes';
import { dateText } from '../then/filters';
import { bboxOf, fixWinding, type Shape } from '../data/store';
import type { LayerDef, LayerInstance, Legend, LegendItem, RenderCtx } from '../layers/types';
import {
  FIRST, branchColor, branchName, branchOf, byBranch, byLanguage, dialectIn, heardAt, homeAt, isIsles, langColor, langName, lifeOf, lived, loadTongues, mapName, parts, percent, ranked, ready, rolled, saidAt, shapeOf, stepAt, wordList, yearNow, zoneAt, zones, zoneShapes, type View,
} from './data';

import { drawShow, showLabels, showLegend, shown, tapShow, tripCells } from './trip-map';

export const LAYER = 'tongues';
/** What the section adds to the filter (panel.ts). */
export const hooks: { open: (lang?: string) => void; place: (id: string) => void; mark: () => string | null; step: (i: number) => void } = { open: () => {}, place: () => {}, mark: () => null, step: () => {} };

export const viewOf = (inst: LayerInstance): View => (['court', 'written'].includes(String(inst.options.view)) ? (inst.options.view as View) : 'home');
/** The language a page or the search asked for. */
export const pickedOf = (inst: LayerInstance): string | null => (inst.options.pick ? String(inst.options.pick) : null);
/** The one language the map shows: the one asked for, while it lived. Before it was born, and at home once nobody spoke it
 * any more, the map shows what people spoke instead. */
export const onlyOf = (inst: LayerInstance): string | null => {
  const id = pickedOf(inst);
  if (!id) return null;
  const [a, b] = lifeOf(id), y = yearNow();
  return y < a || (b != null && y > b && viewOf(inst) === 'home') ? null : id;
};
const byBranches = (inst: LayerInstance) => inst.options.by === 'branch' && !onlyOf(inst);
const wordOf = (inst: LayerInstance) => { const w = String(inst.options.word ?? ''); return wordList().some((x) => x.id === w) ? w : null; };

// ---- What each zone shows at a date --------------------------------------------------------------------------------
/** The main one, a second one worth stripes, and how many spoke the main one (-1: nobody lived there; -2: nothing known or written). */
interface Cell { c: string; also: string | null; v: number }
let cache: { key: string; cells: Map<string, Cell> } = { key: '', cells: new Map() };
/** A second language shows as stripes from this part of the people. */
const ALSO = 25;

export function cellsAt(y: number, view: View, only: string | null, branches: boolean): Map<string, Cell> {
  const key = `${y}|${view}|${only}|${branches}|${zones().length}`;
  if (cache.key === key) return cache.cells;
  const cells = new Map<string, Cell>();
  for (const z of zones()) {
    const m = homeAt(z.id, y);
    if (!lived(m)) { cells.set(z.id, { c: '', also: null, v: -1 }); continue; }
    if (view === 'home') {
      if (only) { const v = byLanguage(m)[only] ?? 0; cells.set(z.id, { c: v >= 1 ? only : '', also: null, v: v >= 1 ? v : 0 }); continue; }
      const r = ranked(branches ? byBranch(m) : byLanguage(m));
      cells.set(z.id, { c: r[0][0], also: r[1] && r[1][1] >= ALSO ? r[1][0] : null, v: r[0][1] });
      continue;
    }
    const l = [...new Set(stepAt(z.id, view, y).map((c) => (branches ? branchOf(c) : rolled(c))))];
    if (only) { const i = l.indexOf(only); cells.set(z.id, { c: i < 0 ? '' : only, also: null, v: i < 0 ? 0 : i ? 40 : 100 }); continue; }
    cells.set(z.id, l.length ? { c: l[0], also: l[1] ?? null, v: 100 } : { c: '', also: null, v: -2 });
  }
  cache = { key, cells };
  return cells;
}
export const cellsOf = (inst: LayerInstance, y: number) => cellsAt(y, viewOf(inst), onlyOf(inst), byBranches(inst));

// ---- Colours --------------------------------------------------------------------------------------------------------
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const STEPS = [1, 10, 30, 60, 85];
/** One language's part of the people: its own colour, from pale to full. */
function shareColor(c: string, v: number): string {
  const i = STEPS.filter((s) => v >= s).length;
  return mixed('#f3efe6', langColor(c), [0.1, 0.24, 0.42, 0.62, 0.82, 1][i]);
}
const NONE = '#c9c6bf', EMPTY = '#ece9e1', SILENT = '#d9d4c8';
/** Land this map doesn't tell yet. */
const BEYOND = '#8a8f98';
const colorOf = (x: Cell, inst: LayerInstance) => (shown() && 'trip' in shown()! ? (x.c ? langColor(x.c) : EMPTY) : x.v === -1 ? EMPTY : x.v === -2 ? SILENT : !x.c ? NONE : onlyOf(inst) ? shareColor(x.c, x.v) : byBranches(inst) ? branchColor(x.c) : langColor(x.c));
const nameOf = (c: string, inst: LayerInstance, y: number) => (byBranches(inst) ? branchName(c) : langName(c, y, viewOf(inst) === 'home'));

// ---- Drawing --------------------------------------------------------------------------------------------------------
type Any = { feature: unknown; bbox: Shape['bbox'] };
const areas = new Map<string, number>();
export const areaOf = (id: string) => { let a = areas.get(id); if (a == null) areas.set(id, (a = geoArea(shapeOf(id)!.feature as never))); return a; };
/** The parts of the globe the zones are in: a country's land beyond them (Réunion) stays as it was. */
let frames: { n: number; g: MultiPolygon } | null = null;
function frame(): MultiPolygon {
  if (frames?.n === parts().length) return frames.g;
  const coordinates = parts().map(({ box: [w, s, to, n] }) => {
    const e = to < w ? to + 360 : to;
    const ring: [number, number][] = [], X = Math.ceil((e - w) / 3.5), Y = Math.ceil((n - s) / 5.5);
    for (let i = 0; i < X; i++) ring.push([w + ((e - w) * i) / X, n]);
    for (let i = 0; i < Y; i++) ring.push([e, n - ((n - s) * i) / Y]);
    for (let i = 0; i < X; i++) ring.push([e - ((e - w) * i) / X, s]);
    for (let i = 0; i <= Y; i++) ring.push([w, s + ((n - s) * i) / Y]);
    const g = { type: 'Polygon', coordinates: [ring] } as Polygon;
    fixWinding(g);
    return g.coordinates;
  });
  return (frames = { n: parts().length, g: { type: 'MultiPolygon', coordinates } }).g;
}
/** The countries whose every zone is here, with their largest one: painted first, so no sliver shows at the coast. */
const WHOLE: Record<string, string> = {};
let counted = 0;
function wholes(): Record<string, string> {
  if (counted !== zones().length && (counted = zones().length)) for (const z of zones()) {
    const c = COUNTRY[z.id.slice(0, 2)];
    if (c && (!WHOLE[c] || areaOf(z.id) > areaOf(WHOLE[c]))) WHOLE[c] = z.id;
  }
  return WHOLE;
}
const COUNTRY: Record<string, string> = {
  es: 'ESP', pt: 'PRT', ad: 'AND', fr: 'FRA', be: 'BEL', lu: 'LUX', nl: 'NLD', it: 'ITA', mt: 'MLT', tn: 'TUN', dz: 'DZA', ly: 'LBY', ma: 'MAR', de: 'DEU', at: 'AUT', ch: 'CHE', li: 'LIE', cz: 'CZE',
  dk: 'DNK', se: 'SWE', no: 'NOR', is: 'ISL', fo: 'FRO', fi: 'FIN', ee: 'EST', lv: 'LVA', lt: 'LTU', gb: 'GBR', ie: 'IRL', im: 'IMN', pl: 'POL', sk: 'SVK', hu: 'HUN', ro: 'ROU', md: 'MDA', si: 'SVN', hr: 'HRV', ba: 'BIH', rs: 'SRB', me: 'MNE', xk: 'XKX', mk: 'MKD', al: 'ALB', gr: 'GRC', bg: 'BGR',
  us: 'USA', bm: 'BMU', ca: 'CAN', gl: 'GRL', pm: 'SPM', mx: 'MEX', gt: 'GTM', bz: 'BLZ', hn: 'HND', sv: 'SLV', ni: 'NIC', cr: 'CRI', pa: 'PAN', cu: 'CUB', do: 'DOM', ht: 'HTI', jm: 'JAM', pr: 'PRI', tt: 'TTO', bs: 'BHS', bb: 'BRB', lc: 'LCA',
  vc: 'VCT', gd: 'GRD', ag: 'ATG', dm: 'DMA', kn: 'KNA', aw: 'ABW', cw: 'CUW', gy: 'GUY', sr: 'SUR', co: 'COL', ve: 'VEN', ec: 'ECU', pe: 'PER', bo: 'BOL', br: 'BRA', cl: 'CHL', ar: 'ARG', py: 'PRY', uy: 'URY', fk: 'FLK',
  ua: 'UKR', by: 'BLR', ru: 'RUS',
  eg: 'EGY', sd: 'SDN', ss: 'SSD', et: 'ETH', er: 'ERI', dj: 'DJI', so: 'SOM', ke: 'KEN', ug: 'UGA', rw: 'RWA', bi: 'BDI', tz: 'TZA', mg: 'MDG', km: 'COM', mu: 'MUS', sn: 'SEN', gm: 'GMB', gw: 'GNB', gn: 'GIN', sl: 'SLE', lr: 'LBR', ci: 'CIV', cv: 'CPV',
  za: 'ZAF', ls: 'LSO', sz: 'SWZ', na: 'NAM', bw: 'BWA', zw: 'ZWE', zm: 'ZMB', mw: 'MWI', mz: 'MOZ', cf: 'CAF', ga: 'GAB', cg: 'COG', cd: 'COD', ao: 'AGO', eh: 'ESH', mr: 'MRT', ml: 'MLI', bf: 'BFA', ne: 'NER', td: 'TCD', gh: 'GHA', tg: 'TGO', bj: 'BEN', ng: 'NGA', cm: 'CMR', gq: 'GNQ', st: 'STP',
  tr: 'TUR', cy: 'CYP', ge: 'GEO', am: 'ARM', az: 'AZE', sy: 'SYR', lb: 'LBN', il: 'ISR', ps: 'PSE', jo: 'JOR', iq: 'IRQ', kw: 'KWT', bh: 'BHR', sa: 'SAU', qa: 'QAT', ae: 'ARE', om: 'OMN', ye: 'YEM',
  cn: 'CHN', tw: 'TWN', mn: 'MNG', kp: 'PRK', kr: 'KOR', jp: 'JPN', vn: 'VNM', la: 'LAO', kh: 'KHM', th: 'THA', mm: 'MMR', my: 'MYS', sg: 'SGP', bn: 'BRN', id: 'IDN', tl: 'TLS', ph: 'PHL',
  au: 'AUS', cx: 'IOA', cc: 'IOA', nf: 'NFK', pg: 'PNG', sb: 'SLB', vu: 'VUT', nc: 'NCL', fj: 'FJI', nz: 'NZL', to: 'TON', ws: 'WSM', as: 'ASM', tv: 'TUV', wf: 'WLF', nu: 'NIU', ck: 'COK', pf: 'PYF', pn: 'PCN', ki: 'KIR', nr: 'NRU', mh: 'MHL', fm: 'FSM', pw: 'PLW', gu: 'GUM', mp: 'MNP',
  ir: 'IRN', af: 'AFG', kz: 'KAZ', kg: 'KGZ', uz: 'UZB', tm: 'TKM', tj: 'TJK', pk: 'PAK', in: 'IND', np: 'NPL', bt: 'BTN', bd: 'BGD', lk: 'LKA', mv: 'MDV',
};

function drawFill(rc: RenderCtx, inst: LayerInstance) {
  const y = yearNow(rc.when);
  if (!ready() || y < FIRST) return;
  // A word's journey: only the lands of the languages it had reached by then keep their colour.
  const word = shown(), had = word && 'trip' in word ? tripCells(y) : null;
  const cells = had ? new Map<string, Cell>(zones().map((z) => [z.id, { c: had.get(z.id) ?? '', also: null, v: had.has(z.id) ? 100 : 0 }])) : cellsOf(inst, y), { ctx, path } = rc, parts = new Map<string, Any[]>(), also = new Map<string, Any[]>(), under = new Map<string, string[]>();
  const put = <T,>(m: Map<string, T[]>, k: string, v: T) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  rc.fillCountries(rc.level.byId.keys(), BEYOND);
  ctx.save();
  ctx.beginPath(); path(frame() as never); ctx.clip();
  for (const [c, id] of Object.entries(wholes())) put(under, colorOf(cells.get(id)!, inst), c);
  for (const [c, ids] of under) rc.fillCountries(ids, c);
  ctx.restore();
  for (const s of rc.visibleShapes(zoneShapes())) {
    const x = cells.get(s.id);
    if (!x) continue;
    put(parts, colorOf(x, inst), s);
    if (x.also) put(also, byBranches(inst) ? branchColor(x.also) : langColor(x.also), s);
  }
  const fill = (list: Any[], style: string | CanvasPattern) => { ctx.beginPath(); for (const s of list) path(s.feature as never); ctx.fillStyle = style; ctx.fill(); };
  for (const [c, list] of parts) fill(list, c);
  const scale = ctx.getTransform().a || 1;
  for (const [c, list] of also) { const p = stripes(ctx, c, scale); if (p) fill(list, p); }
  // Islands too small to see from here: a dot in their colour.
  for (const [id, x] of cells) {
    if ((had && !had.has(id)) || !isDot(id, rc)) continue;
    const at = middle(id), p = rc.project(at[0], at[1]);
    if (!p) continue;
    ctx.beginPath(); ctx.arc(p[0], p[1], dotSize(rc), 0, 2 * Math.PI);
    ctx.fillStyle = colorOf(x, inst); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
  }
}
/** Whether a zone of small islands is drawn as a dot: while it would be under some 8 pixels wide. */
const isDot = (id: string, rc: RenderCtx) => isIsles(id) && !!shapeOf(id) && Math.sqrt(areaOf(id)) * rc.view.pxPerRadian < 8;
const dotSize = (rc: RenderCtx) => Math.max(2, Math.min(4.5, 1.6 + rc.webZoom * 0.8));

/** The zone the section or the card tells about. */
function drawOverlay(rc: RenderCtx) {
  if (shown()) { drawShow(rc); return; }
  const id = hooks.mark(), s = id ? shapeOf(id) : null;
  if (!s || yearNow(rc.when) < FIRST) return;
  const { ctx, path } = rc, dot = isDot(s.id, rc) ? rc.project(...middle(s.id)) : null;
  if (dot) for (const [w, c] of [[4.5, 'rgba(10,16,30,0.7)'], [2, '#ffd43b']] as const) { ctx.beginPath(); ctx.arc(dot[0], dot[1], dotSize(rc) + 2.5, 0, 2 * Math.PI); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
  else for (const [w, c] of [[4.5, 'rgba(10,16,30,0.7)'], [2, '#ffd43b']] as const) { ctx.beginPath(); path(s.feature as never); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.strokeStyle = c; ctx.stroke(); }
}

function labels(rc: RenderCtx, inst: LayerInstance) {
  if (shown()) { showLabels(rc); return; }
  const y = yearNow(rc.when);
  if (!ready() || y < FIRST) return;
  const cells = cellsOf(inst, y), only = onlyOf(inst), word = byBranches(inst) ? null : wordOf(inst), k = rc.view.pxPerRadian;
  const spots: { id: string; text: string; sub?: string; x: number; y: number; px: number; isle?: boolean }[] = [];
  for (const [id, x] of cells) {
    if (!x.c || !shapeOf(id)) continue;
    // A group of islands gets its name from some way out, under its dot, where there is room.
    const wide = Math.sqrt(areaOf(id)) * k, isle = wide < 40 && isIsles(id) && rc.webZoom >= 1.7, px = isle ? Math.max(27, wide) : wide;
    if (px < 6) continue;
    let text = '', sub: string | undefined;
    if (word) {
      const said = saidAt(x.c, y);
      if (!said?.w[word]) continue;
      text = `${said.now && y < 1700 ? '≈ ' : ''}${said.w[word]}`;
      if (said.lat?.[word]) sub = said.lat[word];
    } else if (only) text = percent(x.v);
    else {
      // Close by, the dialect's own name.
      const d = viewOf(inst) === 'home' && !byBranches(inst) && rc.webZoom >= 4.6 ? dialectIn(homeAt(id, y), x.c) : null;
      text = d ? mapName(d) : byBranches(inst) ? branchName(x.c) : mapName(x.c, y, viewOf(inst) === 'home');
    }
    const at = middle(id), p = rc.project(at[0], at[1]);
    if (p) spots.push({ id, text, sub, x: p[0], y: p[1] + (isle && wide < 8 ? 6 + dotSize(rc) : 0), px, isle });
  }
  spots.sort((a, b) => b.px - a.px);
  // One name for the neighbours that share it, as big as they are together, in the biggest one's place.
  const done: typeof spots = [], apart = word ? 95 : 150;
  for (const s of spots) {
    const near = only ? undefined : done.find((d) => d.text === s.text && Math.hypot(d.x - s.x, d.y - s.y) < apart);
    if (near) near.px = Math.hypot(near.px, s.px);
    else done.push({ ...s });
  }
  for (const s of done) {
    if (s.px < 26 || (s.px < 40 && !word && !s.isle && s.text.length * 5.6 > s.px * 3)) continue;
    rc.labels.add({ text: s.text, sub: s.sub, x: s.x, y: s.y, priority: 640 + Math.min(200, s.px), size: Math.max(10, Math.min(word ? 15 : 13, 9 + s.px / 60)), weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
  }
}
const middles = new Map<string, [number, number]>();
/** A zone's own middle: the centre of its biggest piece's box where it lands on it, or the piece's centroid. */
export function middle(id: string): [number, number] {
  let m = middles.get(id);
  if (m) return m;
  const g = (shapeOf(id)!.feature as unknown as { geometry: Geometry }).geometry;
  const pieces = (g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []).map((coordinates) => ({ type: 'Polygon', coordinates }) as Polygon);
  const big = pieces.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a)), c = geoCentroid(big), b = bboxOf(big);
  m = geoContains(big, c) ? c : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  middles.set(id, m);
  return m;
}

// ---- The legend -----------------------------------------------------------------------------------------------------
export const viewTitle = (v: View, when: string): string =>
  v === 'court' ? L('Spoken at court, {0}', 'Hablado en la corte, {0}', when) : v === 'written' ? L('Written, {0}', 'Escrito, {0}', when) : L('Spoken at home, {0}', 'Hablado en casa, {0}', when);

function legend(inst: LayerInstance): Legend {
  const y = yearNow(), when = dateText(LC.when()), title = L('Languages through time', 'Las lenguas en el tiempo'), view = viewOf(inst), only = onlyOf(inst);
  const open = { icon: '🗣️', label: title, primary: true, onClick: () => hooks.open(only ?? undefined) };
  const w = showLegend(when);
  if (w) return w;
  if (!ready()) return { kind: 'html', html: '', title, note: L('Loading…', 'Cargando…') };
  if (y < FIRST) return { kind: 'html', html: '', title, note: L('This map starts in 500 BC: before then hardly anyone here wrote down what they spoke.', 'Este mapa empieza en 500 a. C.: antes, casi nadie aquí escribió lo que hablaba.') };
  if (only) {
    const names = [L('Under {0}%', 'Menos del {0} %', STEPS[1]), ...STEPS.slice(1).map((s, i, a) => (i === a.length - 1 ? L('{0}% or more', '{0} % o más', s) : L('{0}–{1}%', '{0}–{1} %', s, a[i + 1])))];
    const items: LegendItem[] = view === 'home' ? names.map((label, i) => ({ color: shareColor(only, STEPS[i]), label })) : [{ color: shareColor(only, 100), label: L('The main one', 'La principal') }, { color: shareColor(only, 40), label: L('One of several', 'Una de varias') }];
    return {
      kind: 'categories', title: `${langName(only, y)} · ${viewTitle(view, when)}`, items: [...items, { color: NONE, label: L('Hardly anyone', 'Casi nadie') }],
      actions: [open, { icon: '🗺️', label: L('Show all languages', 'Mostrar todas las lenguas'), onClick: () => window.atlas?.app.setOption(LAYER, 'pick', '') }],
    };
  }
  const by = byBranches(inst), cells = [...cellsOf(inst, y).values()];
  let codes: string[];
  if (by) codes = [...new Set(cells.flatMap((x) => [x.c, x.also ?? '']).filter(Boolean))];
  else codes = [...heardAt(y, view)].filter(([, n]) => n.main).sort((a, b) => b[1].main - a[1].main).map(([c]) => c);
  const items: LegendItem[] = codes.slice(0, 16).map((c) => ({ color: by ? branchColor(c) : langColor(c), label: nameOf(c, inst, y) }));
  if (cells.some((x) => x.also)) items.push({ color: '#9aa4b2', shape: 'hatch', label: view === 'home' ? L('Stripes: a second one, spoken by a quarter or more', 'Rayas: una segunda, hablada por una cuarta parte o más') : L('Stripes: a second one', 'Rayas: una segunda') });
  if (cells.some((x) => x.v === -2)) items.push({ color: SILENT, label: view === 'court' ? L('No court we know of', 'Sin corte conocida') : L('Nothing written that we know of', 'Nada escrito, que se sepa') });
  if (cells.some((x) => x.v === -1)) items.push({ color: EMPTY, label: L('Nobody lived there yet', 'Todavía no vivía nadie') });
  items.push({ color: BEYOND, label: L('Not on this map yet', 'Todavía no está en este mapa') });
  return {
    kind: 'categories', title: viewTitle(view, when), items,
    note: y < 1850 && view === 'home' ? L('Estimates by zone. Languages never had sharp borders. Tap a place for its history.', 'Estimaciones por zona. Las lenguas nunca tuvieron fronteras nítidas. Toca un lugar para ver su historia.') : L('Tap a place for the history of its languages.', 'Toca un lugar para ver la historia de sus lenguas.'),
    actions: [open],
  };
}

const islets = new Map<string, [number, number][]>();
/** The middle of each island of a zone. */
function isletsOf(id: string): [number, number][] {
  let l = islets.get(id);
  if (!l) {
    const g = (shapeOf(id)!.feature as unknown as { geometry: Geometry }).geometry;
    islets.set(id, (l = (g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []).map((coordinates) => geoCentroid({ type: 'Polygon', coordinates } as Polygon))));
  }
  return l;
}
/** The group of small islands within a fingertip of a tap in the sea. */
function isleNear(lon: number, lat: number): string | null {
  const v = window.atlas!.app.renderer.view, p = v.project(lon, lat);
  let best: string | null = null, d = 22;
  if (p) for (const z of zones()) if (isIsles(z.id) && shapeOf(z.id)) for (const at of isletsOf(z.id)) { const q = v.project(...at), e = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 99; if (e < d) { d = e; best = z.id; } }
  return best;
}

/** A tap on the map: the zone there. */
export function tapZone(lon: number, lat: number): boolean {
  if (shown()) {
    const v = window.atlas!.app.renderer.view, p = v.project(lon, lat), i = p ? tapShow((x, y) => v.project(x, y), p[0], p[1]) : null;
    if (i != null) hooks.step(i);
    return true;
  }
  if (!ready() || yearNow() < FIRST) return false;
  const id = zoneAt(lon, lat) ?? isleNear(lon, lat);
  if (id) hooks.place(id);
  return !!id;
}

export const tonguesLayer: LayerDef = {
  id: LAYER, category: 'people', icon: '🗣️', kind: 'fill', defaultOpacity: 0.94,
  name: { en: 'Languages through time', es: 'Las lenguas en el tiempo' },
  desc: { en: 'What people spoke around the world at any date from 500 BC to today: at home, at court and in writing. Latin turning into Spanish, French, Italian and Romanian, Sanskrit’s daughters across India, Chinese and its sisters, the voyagers who carried one family of languages from Madagascar to Easter Island, the first languages of the Americas and Australia, and the ones that vanished. Go back in time, or tap a place.', es: 'Lo que la gente hablaba en todo el mundo en cualquier fecha, desde 500 a. C. hasta hoy: en casa, en la corte y por escrito. El latín que se vuelve español, francés, italiano y rumano, las hijas del sánscrito por toda la India, el chino y sus lenguas hermanas, los navegantes que llevaron una misma familia de lenguas de Madagascar a la isla de Pascua, las primeras lenguas de América y Australia y las que desaparecieron. Vuelve atrás en el tiempo o toca un lugar.' },
  keywords: 'language languages indigenous native american nahuatl quechua maya guarani latin romance germanic celtic slavic turkic iranian indian dravidian sanskrit hindi urdu persian bengali tamil russian arabic bantu old english old norse french spanish german italian dialect dialects history of languages linguistics extinct dead languages court gothic gaulish lengua lenguas indígenas originarias idioma idiomas latín romances germánicas eslavas túrquicas iranias drávidas sánscrito hindi urdu persa bengalí tamil ruso árabe bantúes dialecto dialectos historia de las lenguas lingüística extintas muertas corte',
  credit: 'Written for Mundora from the work of historians of the languages; zones from Natural Earth’s provinces (public domain) and, in some countries, OCHA’s district lines (CC BY-IGO)',
  then: { what: { en: 'The languages of the date', es: 'Las lenguas de la fecha' }, from: FIRST },
  options: [
    { id: 'view', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'home', choices: [
      { value: 'home', icon: '🏠', label: { en: 'Spoken at home', es: 'Hablado en casa' } },
      { value: 'court', icon: '👑', label: { en: 'Spoken at court', es: 'Hablado en la corte' } },
      { value: 'written', icon: '🖋️', label: { en: 'Written', es: 'Escrito' } },
    ] },
    { id: 'by', label: { en: 'Colour by', es: 'Colorear por' }, type: 'select', default: 'lang', choices: [
      { value: 'lang', label: { en: 'Each language', es: 'Cada lengua' } },
      { value: 'branch', label: { en: 'Family of languages', es: 'Familia de lenguas' } },
    ] },
    { id: 'word', label: { en: 'Names on the map', es: 'Nombres en el mapa' }, type: 'select', default: '', choices: [
      { value: '', icon: '🔤', label: { en: 'The languages’ names', es: 'Los nombres de las lenguas' } },
      ...WORDS().map((w) => ({ value: w.v, icon: w.i, label: w.l, group: { en: 'A word, as each place said it', es: 'Una palabra, como la decía cada lugar' } })),
    ] },
    { id: 'states', label: { en: 'Names of the countries and kingdoms too', es: 'También los nombres de los países y reinos' }, type: 'toggle', default: false },
  ],
  quietNames: (inst) => !!shown() || inst.options.states !== true,
  onlyOwnNames: () => !!shown(),
  async load() { await loadTongues(); },
  onOptionsChanged() { LC.requestRender(); },
  onWhen() { LC.requestRender(); },
  drawFill, drawOverlay, labels, legend,
  tap: (lon, lat, _inst, ui) => !window.atlas?.then.hasCityAt(ui.x, ui.y) && tapZone(lon, lat),
};
function WORDS() {
  return [
    { v: 'mother', i: '👩', l: { en: 'Mother', es: 'Madre' } }, { v: 'water', i: '💧', l: { en: 'Water', es: 'Agua' } }, { v: 'fire', i: '🔥', l: { en: 'Fire', es: 'Fuego' } }, { v: 'night', i: '🌙', l: { en: 'Night', es: 'Noche' } },
    { v: 'sun', i: '☀️', l: { en: 'Sun', es: 'Sol' } }, { v: 'hand', i: '✋', l: { en: 'Hand', es: 'Mano' } }, { v: 'heart', i: '❤️', l: { en: 'Heart', es: 'Corazón' } }, { v: 'milk', i: '🥛', l: { en: 'Milk', es: 'Leche' } },
    { v: 'fish', i: '🐟', l: { en: 'A fish', es: 'Un pez' } }, { v: 'house', i: '🏠', l: { en: 'House', es: 'Casa' } }, { v: 'three', i: '3️⃣', l: { en: 'Three', es: 'Tres' } }, { v: 'good', i: '👍', l: { en: 'Good', es: 'Bueno' } },
  ];
}
