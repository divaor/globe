// The filter "Religions through time" (v0.88.0): the religion most people followed in each place at the Time machine's
// date (or its branch, or one religion's part of the people), striped where a second one had many followers too; a dot
// where each religion began; a ranking by followers in the legend, and a card for any place.
import { geoArea, geoCentroid, geoContains } from 'd3-geo';
import type { Geometry, Polygon } from 'geojson';
import { L, tx } from '../app/i18n';
import { LC } from '../layers/context';
import { stripes } from '../layers/stripes';
import { dateText } from '../then/filters';
import { bboxOf, type Shape } from '../data/store';
import type { LayerDef, LayerInstance, Legend, LegendItem, RenderCtx } from '../layers/types';
import { FAITHS } from './names';
import {
  loadReligions, ready, yearNow, allPlaces, isUnit, placesOf, mixAt, byFamily, ranked, settled, codeColor, codeName, family, famCode,
  profiles, worldAt, unitShapes, shapeOfUnit, placeAt, manyPeople, peopleText, percent, FIRST, type Mix,
} from './data';

export const LAYER = 'religions';
/** What the section adds to the filter (panel.ts). */
export const hooks: { open: (page?: string) => void; place: (id: string, lon: number, lat: number) => void } = { open: () => {}, place: () => {} };

export const showing = (inst: LayerInstance): string => String(inst.options.show ?? 'main');
/** One religion's part of the people: its code, or null when the map shows the main one. */
export const onlyOf = (show: string): string | null => (show.startsWith('of:') ? show.slice(3) : null);

// ---- What each place shows at a date --------------------------------------------------------------------------------
interface Cell { c: string; also: string | null; v: number }
let cache: { key: string; cells: Map<string, Cell> } = { key: '', cells: new Map() };
/** A second religion shows as stripes from this part of the people. */
const ALSO = 25;

export function cellsAt(y: number, show: string): Map<string, Cell> {
  const key = `${y}|${show}`;
  if (cache.key === key) return cache.cells;
  const cells = new Map<string, Cell>(), only = onlyOf(show);
  for (const id of allPlaces()) {
    const m = mixAt(id, y);
    if (!m) continue;
    if (!settled(m)) { cells.set(id, { c: '', also: null, v: -1 }); continue; } // nobody lived there yet
    const f = byFamily(m);
    if (only) { const v = f[only] ?? 0; if (v >= 0.05) cells.set(id, { c: only, also: null, v }); else cells.set(id, { c: '', also: null, v: 0 }); continue; }
    const r = ranked(show === 'branch' ? m : f);
    cells.set(id, { c: r[0][0], also: r[1] && r[1][1] >= ALSO ? r[1][0] : null, v: r[0][1] });
  }
  cache = { key, cells };
  return cells;
}

// ---- Colours --------------------------------------------------------------------------------------------------------
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const STEPS = [1, 5, 20, 50, 80];
/** One religion's part of the people: its own colour, from pale to dark. */
export function shareColor(c: string, v: number): string {
  const col = codeColor(c), i = STEPS.filter((s) => v >= s).length;
  const pale = '#f3efe6', deep = mixed(col, '#101010', 0.45);
  return [mixed(pale, col, 0.12), mixed(pale, col, 0.3), mixed(pale, col, 0.52), mixed(pale, col, 0.76), col, deep][i];
}
const NONE = '#c9c6bf', EMPTY = '#ece9e1';
const colorOf = (x: Cell, show: string) => (x.v < 0 ? EMPTY : onlyOf(show) ? (x.c ? shareColor(x.c, x.v) : NONE) : codeColor(x.c, show === 'branch'));

// ---- Drawing --------------------------------------------------------------------------------------------------------
type Any = { feature: unknown; bbox: Shape['bbox'] };
const areas = new Map<string, number>();
const areaOf = (id: string, s: { feature: unknown }) => { let a = areas.get(id); if (a == null) areas.set(id, (a = geoArea(s.feature as never))); return a; };

function drawFill(rc: RenderCtx, inst: LayerInstance) {
  if (!ready()) return;
  const show = showing(inst), y = yearNow(rc.when), { ctx, path } = rc;
  if (y < FIRST) return;
  const cells = cellsAt(y, show);
  const whole = new Map<string, string[]>(), parts = new Map<string, Any[]>(), also = new Map<string, Any[]>();
  const put = <T,>(m: Map<string, T[]>, k: string, v: T) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  const split = new Set(unitShapes().map((u) => u.id.slice(0, 3)));
  for (const s of rc.visibleShapes(rc.level.countries)) {
    if (!split.has(s.id)) {
      const x = cells.get(s.id);
      if (!x) continue;
      put(whole, colorOf(x, show), s.id);
      if (x.also) put(also, codeColor(x.also, show === 'branch'), s);
      continue;
    }
    // A country in regions: all of it in its largest region's colour first, so that no sliver of land shows between
    // the regions' simpler shapes and its own coast.
    let big: Cell | null = null, a = -1;
    for (const id of placesOf(s.id)) { const x = cells.get(id), u = shapeOfUnit(id); if (x && u) { const b = areaOf(id, u); if (b > a) { a = b; big = x; } } }
    if (big) put(whole, colorOf(big, show), s.id);
  }
  for (const u of rc.visibleShapes(unitShapes())) {
    const x = cells.get(u.id);
    if (!x) continue;
    put(parts, colorOf(x, show), u);
    if (x.also) put(also, codeColor(x.also, show === 'branch'), u);
  }
  for (const [c, ids] of whole) rc.fillCountries(ids, c);
  const fill = (list: Any[], style: string | CanvasPattern) => { ctx.beginPath(); for (const s of list) path(s.feature as never); ctx.fillStyle = style; ctx.fill(); };
  for (const [c, list] of parts) fill(list, c);
  const scale = ctx.getTransform().a || 1;
  for (const [c, list] of also) { const p = stripes(ctx, c, scale); if (p) fill(list, p); }
}

/** Where each religion began, once it has: those with followers at the date. */
export function origins(y: number) {
  const w = worldAt(y).by;
  return profiles().filter((p) => p.y <= y && p.kind !== 'many' && p.codes.length && !family(p.codes[0]).many && p.codes.some((c) => (w[famCode(c)] ?? 0) > 0));
}

function labels(rc: RenderCtx, inst: LayerInstance) {
  if (!ready()) return;
  const show = showing(inst), y = yearNow(rc.when), only = onlyOf(show);
  if (y < FIRST) return;
  const cells = cellsAt(y, show), k = rc.view.pxPerRadian;
  // A religion's name over its biggest places, not again close by.
  const spots: { id: string; x: number; y: number; px: number }[] = [];
  for (const [id, x] of cells) {
    if (!x.c || (only && x.v < 1)) continue;
    const m = LC.data.meta[id], u = shapeOfUnit(id);
    const s = u ?? rc.level.byId.get(id);
    if (!s) continue;
    const px = Math.sqrt(areaOf(id, s)) * k;
    if (px < 34) continue;
    const at = isUnit(id) ? middle(id) : m ? [m.lx, m.ly] : null;
    const p = at && rc.project(at[0], at[1]);
    if (p) spots.push({ id, x: p[0], y: p[1], px });
  }
  spots.sort((a, b) => b.px - a.px);
  const done: { c: string; x: number; y: number }[] = [];
  for (const s of spots) {
    const x = cells.get(s.id)!;
    if (!only && done.some((d) => d.c === x.c && Math.hypot(d.x - s.x, d.y - s.y) < 170)) continue;
    done.push({ c: x.c, x: s.x, y: s.y });
    const text = only ? percent(x.v) : `${family(x.c).icon} ${codeName(x.c, show === 'branch')}`;
    rc.labels.add({ text, x: s.x, y: s.y + 13, priority: 620 + Math.min(200, s.px), size: Math.max(10, Math.min(13, 9 + s.px / 70)), weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
  }
}
const middles = new Map<string, [number, number]>();
/** A region's own middle: the centre of its biggest piece's box, which lands on it for all of them. */
function middle(id: string): [number, number] {
  let m = middles.get(id);
  if (m) return m;
  const g = (shapeOfUnit(id)!.feature as unknown as { geometry: Geometry }).geometry;
  const pieces = (g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []).map((coordinates) => ({ type: 'Polygon', coordinates }) as Polygon);
  const big = pieces.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a)), b = bboxOf(big);
  const lon = (b[0] + b[2] + (b[0] > b[2] ? 360 : 0)) / 2;
  m = [lon > 180 ? lon - 360 : lon, (b[1] + b[3]) / 2];
  if (!geoContains(big, m)) m = geoCentroid(big);
  middles.set(id, m);
  return m;
}

function drawOverlay(rc: RenderCtx, inst: LayerInstance) {
  if (!ready() || inst.options.origins === false) return;
  const y = yearNow(rc.when), only = onlyOf(showing(inst)), { ctx } = rc, r = only ? 6 : Math.max(2.4, Math.min(6, rc.webZoom * 1.7));
  for (const p of origins(y)) {
    if (only && !p.codes.some((c) => famCode(c) === only)) continue;
    const at = rc.project(p.at[0], p.at[1]);
    if (!at) continue;
    ctx.beginPath(); ctx.arc(at[0], at[1], r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = r / 2; ctx.strokeStyle = codeColor(p.codes[0]); ctx.stroke();
    ctx.beginPath(); ctx.arc(at[0], at[1], r * 1.3, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(15,20,30,0.75)'; ctx.stroke();
    if (rc.webZoom >= 3 || only) rc.labels.add({ text: tx(p.name), sub: L('began here', 'empezó aquí'), x: at[0] + 11, y: at[1], priority: only ? 900 : 560, size: 11, weight: 750, color: rc.theme.label, halo: rc.theme.labelHalo });
  }
}

// ---- The legend -----------------------------------------------------------------------------------------------------
/** The followers of a date, most first: [code, millions, per cent of everybody]. */
export function rankingAt(y: number, branch = false): [string, number, number][] {
  const w = worldAt(y, branch);
  const all = Object.values(w.by).reduce((a, b) => a + b, 0) || 1;
  return ranked(w.by as Mix).map(([c, v]) => [c, v, (v / all) * 100]);
}

function legend(inst: LayerInstance): Legend {
  const show = showing(inst), y = yearNow(), only = onlyOf(show), when = dateText(LC.when());
  const open = { icon: '🛐', label: L('Religions through history', 'Religiones en la historia'), primary: true, onClick: () => hooks.open() };
  if (!ready()) return { kind: 'html', html: '', title: tx(religionsLayer.name), note: L('Loading…', 'Cargando…') };
  if (y < FIRST) return { kind: 'html', html: '', title: tx(religionsLayer.name), note: L('This filter starts in 3000 BC. Of what people believed before there is only what they left: graves, figures, painted caves.', 'Este filtro empieza en 3000 a. C. De lo que la gente creía antes solo queda lo que dejaron: tumbas, figuras, cuevas pintadas.'), actions: [open] };
  if (only) {
    const v = worldAt(y).by[only] ?? 0, p = family(only).profile;
    const names = [L('Under {0}%', 'Menos del {0} %', STEPS[0]), ...STEPS.map((s, i) => (i === STEPS.length - 1 ? L('{0}% or more', '{0} % o más', s) : L('{0}–{1}%', '{0}–{1} %', s, STEPS[i + 1])))];
    return {
      kind: 'categories', title: L('{0}: part of the people, {1}', '{0}: parte de la población, {1}', codeName(only), when),
      items: [...names.map((label, i) => ({ color: shareColor(only, i ? STEPS[i - 1] : 0.5), label })), { color: NONE, label: L('Almost nobody', 'Casi nadie') }],
      note: v > 0 ? L('In the world: {0}.', 'En el mundo: {0}.', peopleText(v)) : L('Nobody followed it then.', 'Nadie la seguía entonces.'),
      actions: [{ icon: '📖', label: L('About it', 'Más sobre ella'), primary: true, onClick: () => hooks.open(p) }],
    };
  }
  const branch = show === 'branch', all = [...cellsAt(y, show).values()], seen = new Set(all.flatMap((x) => (x.also ? [x.c, x.also] : [x.c])));
  const items: LegendItem[] = rankingAt(y, branch).filter(([c]) => seen.has(c)).slice(0, 14)
    .map(([c, v]) => ({ color: codeColor(c, branch), label: `${family(c).icon} ${codeName(c, branch)} · ${manyPeople(v)}` }));
  items.push({ color: '#9aa4b2', shape: 'hatch', label: L('Stripes: a second one, followed by a quarter or more', 'Rayas: una segunda, seguida por una cuarta parte o más') });
  if (all.some((x) => x.v < 0)) items.push({ color: EMPTY, label: L('Nobody lived there yet', 'Todavía no vivía nadie') });
  return {
    kind: 'categories', title: branch ? L('Main branch of religion, {0}', 'Rama religiosa principal, {0}', when) : L('Main religion, {0}', 'Religión principal, {0}', when), items,
    note: L('Followers in the world, most first. Estimates, on today’s borders and provinces. Tap a place for its religions.', 'Seguidores en el mundo, de más a menos. Son estimaciones, sobre las fronteras y provincias de hoy. Toca un lugar para ver sus religiones.'),
    actions: [open],
  };
}

/** A tap on the map: the place there, when the data has it. */
export function tapPlace(lon: number, lat: number): boolean {
  if (!ready() || yearNow() < FIRST) return false;
  const id = placeAt(window.atlas?.app.renderer.countryAt(lon, lat) ?? null, lon, lat);
  if (id) hooks.place(id, lon, lat);
  return !!id;
}

export const religionsLayer: LayerDef = {
  id: LAYER, category: 'people', icon: '🛐', kind: 'fill', bakeable: true, defaultOpacity: 0.94,
  name: { en: 'Religions through time', es: 'Religiones a lo largo del tiempo' },
  desc: { en: 'The world by religion at any date from 3000 BC to today: which one most people followed in each place, how each spread and shrank, where it began and which had the most followers. Go back in time, or tap a place.', es: 'El mundo por religión en cualquier fecha, de 3000 a. C. a hoy: cuál seguía la mayoría en cada lugar, cómo creció y se redujo cada una, dónde empezó y cuál tenía más seguidores. Retrocede en el tiempo o toca un lugar.' },
  keywords: 'religion religions faith belief god gods christianity islam hinduism buddhism judaism history followers spread catholic protestant orthodox sunni shia denominations religión religiones fe creencia dios dioses cristianismo islam hinduismo budismo judaísmo historia seguidores expansión católicos protestantes ortodoxos suníes chiíes denominaciones',
  credit: 'Written for Mundora from historians’ estimates; 2010 and 2020: Pew Research Center through Our World in Data (CC BY 4.0). People: HYDE, Gapminder, the UN and the Maddison Project (CC BY 4.0)',
  then: { what: { en: 'The religions of the date', es: 'Las religiones de la fecha' }, from: FIRST },
  options: [
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'main', choices: [
      { value: 'main', icon: '🛐', label: { en: 'Main religion', es: 'Religión principal' } },
      { value: 'branch', icon: '🌿', label: { en: 'Main branch (Catholic, Sunni…)', es: 'Rama principal (católicos, suníes…)' } },
      ...FAITHS.filter((f) => f.c !== 'oth').map((f) => ({ value: `of:${f.c}`, icon: f.icon, label: f.name, group: { en: 'One religion: its part of the people', es: 'Una religión: su parte de la población' } })),
    ] },
    { id: 'origins', label: { en: 'Where each began', es: 'Dónde empezó cada una' }, type: 'toggle', default: true },
  ],
  async load() { await loadReligions(); },
  onOptionsChanged() { LC.requestRender(); },
  onWhen() { LC.requestRender(); },
  drawFill, drawOverlay, labels, legend,
  // A city's own mark comes first, except while the panel is open, which asks for a place (panel.ts).
  tap: (lon, lat, _inst, ui) => !window.atlas?.then.hasCityAt(ui.x, ui.y) && tapPlace(lon, lat),
};
