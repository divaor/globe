// Cities of the past (v0.68.0): the data of public/data/cities/ancient.json (written by hand from historians' and
// archaeologists' estimates; scripts/data/cities) and the city's card, shared by the filter (layers/packs/ancient.ts)
// and the Time machine, which names the cities of the date by itself (then/machine.ts).
import { L, Lc, fmtNumber, nm as nameIn } from '../app/i18n';
import { loadJSON } from '../data/store';
import { h } from '../ui/dom';
import type { InfoRow, LayerTapUi } from '../layers/types';
import { dateText, thenYear } from './filters';
import { commons, wikiOf } from '../artguide/data';
import { creditEl } from '../artguide/cards';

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
}
export interface Doc { v: number; count: number; cities: City[] }
/** The year of the first town in the data (Jericho): before it, the filter has nothing to show. */
export const FIRST = -8500;
export const TODAY = ['ruins', 'city', 'village', 'underwater', 'buried', 'lost'] as const;
export const LIVED = '#f2a93b', RUINS = '#a1887f', SEA = '#4fc3f7', LOST = '#bdbdbd';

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
/** The people living there at the date (straight lines between the estimates), or null when no one did. */
export function peopleAt(c: City, y: number): number | null {
  if (stateAt(c, y) !== 'lived') return null;
  const p = c.pop;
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
  const p = c.pop.filter((x) => x[0] <= PAST_END);
  if (p.length === c.pop.length || !p.length) return c.pop;
  return [...p, [PAST_END, Math.round(peopleAt(c, PAST_END) ?? p[p.length - 1][1])]];
}
/** Its height: the most people it had in its past, and when. */
export const peak = (c: City) => pastPop(c).reduce((a, b) => (b[1] > a[1] ? b : a));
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

let doc: Doc | null = null;
let loading: Promise<Doc> | null = null;
/** The cities, once loaded. */
export const cities = (): City[] => doc?.cities ?? [];
export function loadCities(): Promise<Doc> {
  return (loading ??= loadJSON<Doc>('cities/ancient.json').then((d) => (doc = d), (e) => { loading = null; throw e; }));
}
/** The cities lived in at a date, the most people first. */
export function livedAt(y: number): { c: City; n: number }[] {
  const out: { c: City; n: number }[] = [];
  for (const c of cities()) { const n = peopleAt(c, y); if (n != null) out.push({ c, n }); }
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
  const x0 = Math.min(c.from, pop[0][0]), x1 = Math.max(end, pop[pop.length - 1][0]);
  const top = peak(c)[1] || 1;
  const X = (v: number) => P + ((v - x0) / Math.max(1, x1 - x0)) * (W - 2 * P), Y = (n: number) => H - P - (n / top) * (H - 2 * P);
  const pts = [[c.from, 0] as [number, number], ...pop.filter((p) => p[0] > c.from || p === pop[0]), ...(c.to != null ? [[c.to, 0] as [number, number]] : [])];
  if (pts[1] && pts[1][0] === c.from) pts.shift();
  const line = pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const mark = y != null && y >= x0 && y <= x1 ? `<line x1="${X(y).toFixed(1)}" x2="${X(y).toFixed(1)}" y1="${P}" y2="${H - P}" class="city-pop-now" vector-effect="non-scaling-stroke"/>` : '';
  const svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="${X(pts[0][0]).toFixed(1)},${H - P} ${line} ${X(pts[pts.length - 1][0]).toFixed(1)},${H - P}" class="city-pop-area"/><polyline points="${line}" class="city-pop-line" vector-effect="non-scaling-stroke"/>${mark}</svg>`;
  const [py, pn] = peak(c);
  return h('div', { class: 'city-pop' },
    h('div', { class: 'city-pop-title' }, L('People over time (estimates)', 'Habitantes a lo largo del tiempo (estimaciones)')),
    h('div', { class: 'city-pop-chart', html: svg }),
    h('div', { class: 'city-pop-axis' }, h('span', null, about(x0, c.c)), h('span', null, L('Most: about {0} in {1}', 'Máximo: unos {0} en {1}', fmtNumber(pn), dateText(py))), h('span', null, c.to == null ? (cut ? dateText(x1) : L('Today', 'Hoy')) : about(x1, c.c))));
}
/** The city's card at the date the map shows; `go` takes the Time machine to a year (its height). */
export function cityCard(ui: Pick<LayerTapUi, 'card'>, c: City, go?: (y: number) => void) {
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
  if (go && py !== y) links.push({ label: L('See it at its height ({0})', 'Verla en su apogeo ({0})', dateText(py)), onClick: () => go?.(py) });
  if (c.q) links.push({ label: 'Wikipedia', href: wikiOf(c.q) });
  const extra = h('div', null, chart(c, y), creditEl(c.img ?? null) ?? '', h('div', { class: 'city-src' }, L('Estimates from: {0}', 'Estimaciones de: {0}', c.src.join('; '))));
  const sub = [st === 'left' ? L('Ruins', 'Ruinas') : two(c.cu), y == null ? '' : dateText(y)].filter(Boolean).join(' · ');
  ui.card(st === 'left' ? '🏚️' : '🏺', name, sub, rows, links, notes, c.img ? Promise.resolve(commons(c.img, 480)) : undefined, extra);
}

