// Cities of the past (v0.68.0): the data of public/data/cities/ancient.json (written by hand from historians' and
// archaeologists' estimates; scripts/data/cities) and the city's card, shared by the filter (layers/packs/ancient.ts)
// and the Time machine, which names the cities of the date by itself (then/machine.ts). With them, at past dates,
// today's big cities that already existed then (v0.69.0, public/data/cities/modern.json): New York in 1815, with its
// name of the time (New Amsterdam before 1664) and its people then, from censuses and estimates.
import { L, Lc, fmtNumber, nm as nameIn } from '../app/i18n';
import { loadJSON } from '../data/store';
import { h } from '../ui/dom';
import type { InfoRow, LayerTapUi } from '../layers/types';
import { dateText, thenYear } from './filters';
import { datedCard } from '../ui/card';
import { commons, wikiOf } from '../artguide/data';
import { creditEl } from '../artguide/cards';
import { city3dOf } from '../city3d/cities';

export type Two = [string, string | 0];
/** A city as ancient.json has it (scripts/data/cities/build-cities.mjs). */
export interface City {
  id: string; n: Two; at: [number, number]; from: number; to: number | null; c?: 1; today: number;
  cu: Two; t: Two; pop: [number, number][];
  /** Monuments: [English, Spanish, built, destroyed, rough]. */
  s: [string, string | 0, number, number | null, 0 | 1][];
  /** Events: [year, English, Spanish, rough]. */
  e: [number, string, string | 0, 0 | 1][];
  /** Names of the time: [from, to, English, Spanish]. */
  names?: [number, number | null, string, string | 0][];
  tn?: Two; whs?: number; wn?: Two; area?: [number, number, 0 | 1]; q?: string; img?: string; src: string[];
  /** One of today's big cities (v0.69.0): its people today (its urban area), its country, and for each `pop` point
   * whether it is an estimate (1) or a census (0). */
  m?: { today: number; country: string; pk: (0 | 1)[] };
}
export interface Doc { v: number; count: number; cities: City[] }
/** The year of the first town in the data (Jericho): before it, the filter has nothing to show. */
export const FIRST = -8500;
export const TODAY = ['ruins', 'city', 'village', 'underwater', 'buried', 'lost'] as const;
export const LIVED = '#f2a93b', RUINS = '#a1887f', SEA = '#4fc3f7', LOST = '#bdbdbd';
/** Today's cities at a past date (v0.69.0). */
export const MODERN = '#4db6ac';

export const two = (t: Two) => nameIn(t[0], t[1] || t[0]);
/** The city's name at the date: its name of the time, else the name it is known by. */
export function nameAt(c: City, y: number | null): string {
  if (y != null) for (const n of c.names ?? []) if (n[0] <= y && (n[1] == null || y <= n[1])) return nameIn(n[2], n[3] || n[2]);
  return two(c.n);
}
/** What the city was at the date: not there yet, lived in, or left. Today: lived in or left. */
export type State = 'future' | 'lived' | 'left';
export function stateAt(c: City, y: number | null): State {
  if (y == null) return c.to == null ? 'lived' : 'left';
  if (y < c.from) return 'future';
  return c.to != null && y > c.to ? 'left' : 'lived';
}
/** The people living there at the date (straight lines between the estimates), or null when no one did. One of
 * today's cities before its first count: 0, not known. */
export function peopleAt(c: City, y: number): number | null {
  if (stateAt(c, y) !== 'lived') return null;
  const p = c.pop;
  if (c.m && (!p.length || y < p[0][0])) return 0;
  if (y <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][0]) { const [y0, n0] = p[i - 1], [y1, n1] = p[i]; return n0 + ((n1 - n0) * (y - y0)) / (y1 - y0); }
  }
  return p[p.length - 1][1];
}
/** The year the app's story of a city still lived in stops: its past, not its modern growth (Tenochtitlan is not
 * Mexico City's nine million). */
const PAST_END = 1800;
/** The estimates of the city's past: all of them for a city left; up to 1800 for one still lived in. */
export function pastPop(c: City): [number, number][] {
  if (c.m) return c.pop;
  const p = c.pop.filter((x) => x[0] <= PAST_END);
  if (p.length === c.pop.length || !p.length) return c.pop;
  return [...p, [PAST_END, Math.round(peopleAt(c, PAST_END) ?? p[p.length - 1][1])]];
}
/** Its height: the most people it had in its past, and when. */
export const peak = (c: City): [number, number] => (c.pop.length ? pastPop(c).reduce((a, b) => (b[1] > a[1] ? b : a)) : [c.from, 0]);
/** An estimate as shown: the figure written down at its year, else two significant digits. */
export function roundPeople(c: City, y: number, n: number): number {
  const at = c.pop.find((p) => p[0] === y);
  if (at) return at[1];
  if (n < 100) return Math.round(n / 10) * 10;
  const k = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / k) * k;
}
export const about = (y: number, rough?: unknown) => (rough ? Lc('a year', 'about {0}', 'hacia {0}', dateText(y)) : dateText(y));
/** A dot's radius for so many people: 1,000 small, 1,000,000 large. */
export const radiusOf = (n: number, z: number) => Math.max(3, Math.min(16, 2 + 3 * (Math.log10(Math.max(100, n)) - 2.6))) * Math.min(1.5, 0.85 + z * 0.06);

/** public/data/cities/modern.json: one row a city (scripts/data/cities/build-modern.mjs). */
type ModernRow = [name: string, es: string | null, lon: number, lat: number, from: number, rough: 0 | 1, minZoom: number, country: string,
  q: string | null, names: [number | null, number, string, string | null][] | null, pop: [number, number, 0 | 1][] | null, began: [string, string] | null, today: number];
interface ModernDoc { v: number; sources: string[]; rows: ModernRow[] }
/** A row as a city of the past: its old names one after the other, from its beginning. */
function modernCity(r: ModernRow, src: string[]): City {
  const [name, es, lon, lat, from, rough, , country, q, names, pop, began, today] = r;
  let start = from;
  const nm: City['names'] = (names ?? []).map(([f, t, en, e]) => { const n: [number, number, string, string | 0] = [f ?? start, t, en, e || 0]; start = t + 1; return n; });
  return { id: `m-${country}-${name}`, n: [name, es || 0], at: [lon, lat], from, to: null, ...(rough ? { c: 1 as const } : {}), today: 1,
    cu: ['', 0], t: began ? [began[0], began[1]] : ['', 0], pop: (pop ?? []).map((p) => [p[0], p[1]]), s: [], e: [],
    ...(nm.length ? { names: nm } : {}), ...(q ? { q } : {}), src, m: { today, country, pk: (pop ?? []).map((p) => p[2]) } };
}

let doc: Doc | null = null;
let modern: City[] = [];
let loading: Promise<Doc> | null = null;
/** The cities of the past, once loaded. */
export const cities = (): City[] => doc?.cities ?? [];
/** Today's big cities, for past dates. */
export const modernCities = (): City[] => modern;
export function loadCities(): Promise<Doc> {
  return (loading ??= Promise.all([
    loadJSON<Doc>('cities/ancient.json'),
    loadJSON<ModernDoc>('cities/modern.json').catch(() => null),
  ]).then(([d, m]) => {
    modern = m ? m.rows.map((r) => modernCity(r, m.sources)) : [];
    return (doc = d);
  }, (e) => { loading = null; throw e; }));
}
/** The cities lived in at a date, the most people first: those of the past and today's that already existed. */
export function livedAt(y: number): { c: City; n: number }[] {
  const out: { c: City; n: number }[] = [];
  for (const c of cities()) { const n = peopleAt(c, y); if (n != null) out.push({ c, n }); }
  for (const c of modern) { const n = peopleAt(c, y); if (n != null) out.push({ c, n }); }
  return out.sort((a, b) => b.n - a.n);
}

// ---- The card -----------------------------------------------------------------------------------------------------------
export function todayText(c: City): string {
  const tn = c.tn ? two(c.tn) : null;
  switch (TODAY[c.today]) {
    case 'ruins': return tn ? L('Ruins, by {0}', 'Ruinas, junto a {0}', tn) : L('Ruins', 'Ruinas');
    case 'city': return tn ? L('{0}, a city still', '{0}, todavía una ciudad', tn) : L('Still a city', 'Todavía una ciudad');
    case 'village': return tn ? L('{0}, a village or small town', '{0}, un pueblo o una pequeña ciudad', tn) : L('A village or small town on the site', 'Un pueblo o una pequeña ciudad en el lugar');
    case 'underwater': return tn ? L('Under the sea, off {0}', 'Bajo el mar, frente a {0}', tn) : L('Under the sea', 'Bajo el mar');
    case 'buried': return tn ? L('Under {0}', 'Bajo {0}', tn) : L('Under a later town', 'Bajo una ciudad posterior');
    default: return L('Lost: where it stood isn’t known for sure', 'Perdida: no se sabe con certeza dónde estaba');
  }
}
/** How many people lived there over time, with the date shown marked. */
function chart(c: City, y: number | null): HTMLElement {
  const W = 280, H = 64, P = 4;
  const pop = pastPop(c), cut = pop !== c.pop;
  const end = c.to ?? pop[pop.length - 1][0];
  // One of today's cities first counted long after it began (an old Chinese town counted from 1900): from its first count.
  const from = c.m && pop[0][0] - c.from > 150 ? pop[0][0] : c.from;
  const x0 = Math.min(from, pop[0][0]), x1 = Math.max(end, pop[pop.length - 1][0]);
  const top = peak(c)[1] || 1;
  const X = (v: number) => P + ((v - x0) / Math.max(1, x1 - x0)) * (W - 2 * P), Y = (n: number) => H - P - (n / top) * (H - 2 * P);
  const pts = [...(from === c.from ? [[c.from, 0] as [number, number]] : []), ...pop.filter((p) => p[0] > from || p === pop[0]), ...(c.to != null ? [[c.to, 0] as [number, number]] : [])];
  if (from === c.from && pts[1] && pts[1][0] === c.from) pts.shift();
  const line = pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const mark = y != null && y >= x0 && y <= x1 ? `<line x1="${X(y).toFixed(1)}" x2="${X(y).toFixed(1)}" y1="${P}" y2="${H - P}" class="city-pop-now" vector-effect="non-scaling-stroke"/>` : '';
  const svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="${X(pts[0][0]).toFixed(1)},${H - P} ${line} ${X(pts[pts.length - 1][0]).toFixed(1)},${H - P}" class="city-pop-area"/><polyline points="${line}" class="city-pop-line" vector-effect="non-scaling-stroke"/>${mark}</svg>`;
  const [py, pn] = peak(c);
  return h('div', { class: 'city-pop' },
    h('div', { class: 'city-pop-title' }, c.m ? L('People over time (counts and estimates)', 'Habitantes a lo largo del tiempo (censos y estimaciones)') : L('People over time (estimates)', 'Habitantes a lo largo del tiempo (estimaciones)')),
    h('div', { class: 'city-pop-chart', html: svg }),
    h('div', { class: 'city-pop-axis' }, h('span', null, from === c.from ? about(x0, c.c) : dateText(x0)), h('span', null, L('Most: about {0} in {1}', 'Máximo: unos {0} en {1}', fmtNumber(pn), dateText(py))), h('span', null, c.to == null ? (cut ? dateText(x1) : L('Today', 'Hoy')) : about(x1, c.c))));
}
/** How many people one of today's cities had at the date, in words: a census of that year, an estimate, between
 * two counts, or not known yet (with its first count). */
function modernPeople(c: City, y: number): string {
  const n = peopleAt(c, y) ?? 0, p = c.pop, k = c.m!.pk;
  if (!n) return p.length ? L('Not counted yet: a small town (first count: {0} in {1})', 'Aún sin contar: un pueblo (primer conteo: {0} en {1})', fmtNumber(p[0][1]), dateText(p[0][0]))
    : L('Not known: a small town', 'No se sabe: un pueblo');
  const i = p.findIndex((x) => x[0] === y);
  if (i >= 0) return k[i] ? L('About {0} (an estimate)', 'Unos {0} (una estimación)', fmtNumber(p[i][1])) : L('{0} (the census of {1})', '{0} (el censo de {1})', fmtNumber(p[i][1]), dateText(y));
  const j = p.findIndex((x) => x[0] > y);
  if (j > 0) return L('About {0} (between the counts of {1} and {2})', 'Unos {0} (entre los conteos de {1} y {2})', fmtNumber(roundPeople(c, y, n)), dateText(p[j - 1][0]), dateText(p[j][0]));
  return L('About {0} (the count of {1})', 'Unos {0} (el conteo de {1})', fmtNumber(roundPeople(c, y, n)), dateText(p[p.length - 1][0]));
}
/** The card of one of today's cities at a past date: its name then, its people then, who ruled it, how it began. */
type CardUi = Pick<LayerTapUi, 'card'>;
function modernCard(ui: CardUi, c: City) {
  const y = thenYear(), st = stateAt(c, y), rows: InfoRow[] = [], m = c.m!;
  const name = nameAt(c, y), now = two(c.n);
  if (y != null && st === 'future') rows.push({ icon: '🌱', label: L('Then', 'Entonces'), value: L('Not founded yet: it began {0}', 'Aún no fundada: comenzó {0}', about(c.from, c.c)) });
  else if (y != null) {
    rows.push({ icon: '👥', label: L('People then', 'Habitantes entonces'), value: modernPeople(c, y) });
    const ruler = window.atlas?.then?.polityAt(c.at[0], c.at[1]);
    if (ruler) rows.push({ icon: '👑', label: L('Ruled by', 'Gobernada por'), value: ruler });
  }
  rows.push({ icon: '📅', label: L('A town from', 'Ciudad desde'), value: about(c.from, c.c) });
  if (c.names?.length) rows.push({ icon: '🏷️', label: L('Its names', 'Sus nombres'), value: [...c.names.map((n) => `${nameIn(n[2], n[3] || n[2])} (${L('until {0}', 'hasta {0}', dateText(n[1]))})`), now].join(' → ') });
  const then = y != null ? peopleAt(c, y) ?? 0 : 0;
  rows.push({ icon: '🏙️', label: L('Today', 'Hoy'), value: then >= 100 && m.today / then >= 1.5
    ? L('{0}: about {1} people in its urban area, {2} times as many', '{0}: unos {1} habitantes en su área urbana, {2} veces más', now, fmtNumber(m.today), fmtNumber(Math.round(m.today / then)))
    : L('{0}: about {1} people in its urban area', '{0}: unos {1} habitantes en su área urbana', now, fmtNumber(m.today)) });
  const notes = c.t[0] ? [two(c.t)] : [];
  const links: { label: string; href?: string }[] = c.q ? [{ label: 'Wikipedia', href: wikiOf(c.q) }] : [];
  const extra = h('div', null, c.pop.length > 1 ? chart(c, y) : '', h('div', { class: 'city-src' }, L('Censuses from Wikidata; estimates from: {0}', 'Censos de Wikidata; estimaciones de: {0}', c.src.join('; '))));
  const sub = [name !== now ? L('Today {0}', 'Hoy {0}', now) : L('Today’s city', 'Ciudad de hoy'), y == null ? '' : dateText(y)].filter(Boolean).join(' · ');
  ui.card('🏙️', name, sub, rows, links, notes, undefined, extra);
}

/** The city's card at the date the map shows, drawn again as the date changes; `go` takes the Time machine to a year
 * (its height). */
export function cityCard(ui: CardUi, c: City, go?: (y: number) => void) {
  datedCard(ui.card, (card) => drawCity({ card }, c, go), true);
}
function drawCity(ui: CardUi, c: City, go?: (y: number) => void) {
  if (c.m) return modernCard(ui, c);
  const y = thenYear(), st = stateAt(c, y), rows: InfoRow[] = [];
  const name = nameAt(c, y);
  if (y != null) {
    if (st === 'future') rows.push({ icon: '🌱', label: L('Then', 'Entonces'), value: L('Not founded yet: it began {0}', 'Aún no fundada: comenzó {0}', about(c.from, c.c)) });
    else if (st === 'left') rows.push({ icon: '🏚️', label: L('Then', 'Entonces'), value: L('Ruins: left {0}', 'Ruinas: abandonada {0}', about(c.to!, c.c)) });
    else {
      const n = peopleAt(c, y) ?? 0;
      rows.push({ icon: '👥', label: L('People then', 'Habitantes entonces'), value: L('About {0} (an estimate)', 'Unos {0} (una estimación)', fmtNumber(roundPeople(c, y, n))) });
      const ruler = window.atlas?.then?.polityAt(c.at[0], c.at[1]);
      if (ruler) rows.push({ icon: '👑', label: L('Ruled by', 'Gobernada por'), value: ruler });
    }
    if (st !== 'future') {
      const stood = c.s.filter((s) => s[2] <= y && (s[3] == null || s[3] >= y)), gone = c.s.filter((s) => s[3] != null && s[3] < y);
      if (stood.length) rows.push({ icon: '🏛️', label: L('Standing then', 'En pie entonces'), value: stood.map((s) => two([s[0], s[1]])).join(' · ') });
      if (gone.length) rows.push({ icon: '💥', label: L('Already gone', 'Ya desaparecido'), value: gone.map((s) => `${two([s[0], s[1]])} (${about(s[3]!, s[4])})`).join(' · ') });
    }
    const later = c.s.filter((s) => s[2] > y);
    if (later.length) rows.push({ icon: '🏗️', label: L('Not built yet', 'Aún sin construir'), value: later.map((s) => `${two([s[0], s[1]])} (${about(s[2], s[4])})`).join(' · ') });
  } else {
    rows.push({ icon: '🏛️', label: L('Known for', 'Conocida por'), value: c.s.map((s) => `${two([s[0], s[1]])} (${about(s[2], s[4])})`).join(' · ') });
  }
  const [py, pn] = peak(c);
  rows.push({ icon: '📈', label: L('At its height', 'En su apogeo'), value: L('About {0} people in {1}', 'Unos {0} habitantes en {1}', fmtNumber(pn), dateText(py)) });
  if (c.area) rows.push({ icon: '📐', label: L('Size', 'Tamaño'), value: L('{0} in {1}', '{0} en {1}', c.area[0] >= 100 ? `${fmtNumber(Math.round(c.area[0]) / 100, c.area[0] < 1000 ? 1 : 0)} km²` : `${fmtNumber(c.area[0])} ha`, about(c.area[1], c.area[2])) });
  rows.push({ icon: '📅', label: L('A town from', 'Ciudad desde'), value: c.to == null ? about(c.from, c.c) : `${about(c.from, c.c)} – ${about(c.to, c.c)}` });
  rows.push({ icon: '🧱', label: L('Built by', 'Construida por'), value: two(c.cu) });
  rows.push({ icon: '📍', label: L('Today', 'Hoy'), value: todayText(c) });
  if (c.wn) rows.push({ icon: '🌍', label: L('World Heritage', 'Patrimonio de la Humanidad'), value: two(c.wn) });
  // At a date, its last two moments by then and the next one; today, all of them.
  const ev = (e: City['e'][number]) => `${about(e[0], e[3])}: ${two([e[1], e[2]])}`;
  const notes = [two(c.t)];
  if (y == null) notes.push(...c.e.map(ev));
  else {
    const before = c.e.filter((e) => e[0] <= y), next = c.e.find((e) => e[0] > y);
    notes.push(...before.slice(-2).map(ev));
    if (next) notes.push(L('Later: {0}', 'Después: {0}', ev(next)));
  }
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  const in3d = city3dOf(c.id);
  if (in3d) links.push({ label: in3d.sketch ? L('🏛️ See it from the air in 3D (preview)', '🏛️ Verla desde el aire en 3D (avance)') : L('🏛️ Walk through it in 3D (preview)', '🏛️ Recórrela en 3D (avance)'), onClick: () => void window.atlas?.city3d.open(c.id) });
  if (go && py !== y) links.push({ label: L('See it at its height ({0})', 'Verla en su apogeo ({0})', dateText(py)), onClick: () => go(py) });
  if (c.q) links.push({ label: 'Wikipedia', href: wikiOf(c.q) });
  const extra = h('div', null, chart(c, y), creditEl(c.img ?? null) ?? '', h('div', { class: 'city-src' }, L('Estimates from: {0}', 'Estimaciones de: {0}', c.src.join('; '))));
  const sub = [st === 'left' ? L('Ruins', 'Ruinas') : two(c.cu), y == null ? '' : dateText(y)].filter(Boolean).join(' · ');
  ui.card(st === 'left' ? '🏚️' : '🏺', name, sub, rows, links, notes, c.img ? Promise.resolve(commons(c.img, 480)) : undefined, extra);
}

