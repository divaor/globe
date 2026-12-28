// Words that travelled (v0.110.0): the tab with every word's journey, every text through the ages and who took words from
// whom; the page of one journey or one text, whose steps the map follows; and, for a language's page, what it took and gave.
import { ChevronLeft } from 'lucide';
import { h, icon, englishNote, add } from '../ui/dom';
import { L, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import { spread } from '../layers/route';
import { lineOf, stepper, type Stepper } from './steps';
import { setShow, shown } from './trip-map';
import { allTexts, allTrips, anyColor, anyName, cameFrom, given, taken, t5, tripsWith, type Gift, type OldText, type Stop, type TextVersion, type Trip } from './data';

/** A journey's or a text's id, as links write it: "word:sugar", "text:our-father". */
export type WordId = `word:${string}` | `text:${string}`;
export interface WordHost { open(id: WordId): void; back(): void; date(y: number): void; fly(at: [number, number], span: number): void; stop(): void; lang(id: string): void; quiz(): void }
export interface WordPage { el: HTMLElement; id: WordId; first: number; steps: Stepper; count: number; update: (y: number) => void; whole: () => void }

const swatch = (c: string) => h('i', { class: 'rel-sw', style: `background: ${anyColor(c)}` });
const word = (w: string, native?: string) => h('span', { lang: 'und', dir: 'auto' }, native ? `${w} (${native})` : w);

// ---- The tab ----------------------------------------------------------------------------------------------------------

const card = (t: Trip, host: WordHost) => {
  const b = h('button', { type: 'button', class: 'tng-trip', 'data-trip': t.id }, h('b', null, `${t.icon} ${t5(t.name)}`), h('span', { class: 'muted small' }, trail(t)));
  b.addEventListener('click', () => host.open(`word:${t.id}`));
  return b;
};
/** The journey in a line: where it began and where it ended up, or the old word and some of what came of it. */
function trail(t: Trip): string {
  const w = [...new Set(t.stops.map((s) => s.w))];
  if (t.kind === 'heir') return `${w[0]} → ${w.slice(1, 5).join(', ')}${w.length > 5 ? '…' : ''}`;
  return w.length > 4 ? `${w[0]} → ${w[1]} → … → ${w[w.length - 1]}` : w.join(' → ');
}
export function wordsTab(host: WordHost): HTMLElement {
  const list = (kind: Trip['kind']) => h('div', { class: 'tng-trips' }, ...allTrips().filter((t) => t.kind === kind).map((t) => card(t, host)));
  const el = h('div', null, h('p', { class: 'small' }, L('Pick a word and follow it over the map, from mouth to mouth.', 'Elige una palabra y síguela por el mapa, de boca en boca.')));
  add(el, englishNote());
  const any = h('button', { type: 'button', class: 'pill sm primary', 'data-tng': 'any-word' }, `🎲 ${L('Any word', 'Una palabra al azar')}`);
  any.addEventListener('click', () => { const t = allTrips(); host.open(`word:${t[Math.floor(Math.random() * t.length)].id}`); });
  const play = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'word-quiz' }, `🧳 ${L('Where did this word come from?', '¿De dónde vino esta palabra?')}`);
  play.addEventListener('click', () => host.quiz());
  el.append(h('div', { class: 'chip-row' }, any, play),
    h('div', { class: 'sec-title' }, L('One word, many daughters', 'Una palabra, muchas hijas')), h('p', { class: 'muted small' }, L('The same old word, as each language ended up saying it.', 'La misma palabra antigua, como terminó diciéndola cada lengua.')), list('heir'),
    h('div', { class: 'sec-title' }, L('Words that changed hands', 'Palabras que pasaron de mano en mano')), h('p', { class: 'muted small' }, L('Carried by traders, armies, cooks and books from one language to the next.', 'Las llevaron de una lengua a otra comerciantes, ejércitos, cocineros y libros.')), list('loan'),
    h('div', { class: 'sec-title' }, L('One text through the ages', 'Un texto a través de los siglos')),
    h('div', { class: 'tng-trips' }, ...allTexts().map((t) => { const b = h('button', { type: 'button', class: 'tng-trip', 'data-text': t.id }, h('b', null, `${t.icon} ${tx(t.name)}`), h('span', { class: 'muted small' }, L('{0} versions, {1} to {2}', '{0} versiones, de {1} a {2}', t.versions.length, dateText(t.versions[0].y), dateText(t.versions[t.versions.length - 1].y)))); b.addEventListener('click', () => host.open(`text:${t.id}`)); return b; })));
  return el;
}

// ---- One journey, one text --------------------------------------------------------------------------------------------

const said = (t: Trip, i: number): Node[] => {
  const s = t.stops[i], f = cameFrom(t, i), from = f == null ? null : t.stops[f];
  return [
    h('div', { class: 'tng-word' }, h('b', null, word(s.w, s.native)), s.means ? h('span', null, `“${tx(s.means)}”`) : ''),
    h('p', { class: 'muted small' }, swatch(s.lang), `${anyName(s.lang, s.y)} · ${tx(s.place)} · ${dateText(s.y)}`),
    ...(s.x ? [h('p', null, tx(s.x))] : []),
    ...(from ? [h('p', { class: 'muted small' }, s.sure === false ? L('Perhaps from {0} ({1})', 'Quizá de {0} ({1})', from.w, anyName(from.lang, from.y)) : L('From {0} ({1})', 'De {0} ({1})', from.w, anyName(from.lang, from.y)))] : []),
  ];
};
const version = (v: TextVersion): Node[] => [
  h('b', null, swatch(v.lang), v.name ? t5(v.name) : anyName(v.lang, v.y)), h('span', { class: 'muted small' }, ` · ${tx(v.place)} · ${dateText(v.y)}`),
  h('blockquote', { class: 'tng-line' }, lineOf(v.text), v.lat ? h('span', { class: 'small' }, h('i', { lang: 'und' }, v.lat)) : null),
  ...(v.x ? [h('p', null, tx(v.x))] : []),
  h('p', { class: 'muted small' }, tx(v.from)),
];

export function wordPage(it: Trip | OldText, host: WordHost, bar: HTMLElement[]): WordPage {
  const trip = 'stops' in it ? it : null, text = 'versions' in it ? it : null;
  const places = trip ? trip.stops.map((s) => s.at) : text!.versions.map((v) => v.at), all = spread(places);
  const follow = (i: number) => setShow(trip ? { trip, step: i } : { text: text!, step: i });
  const go = (x: { y: number; at: [number, number] }, i: number) => { host.stop(); follow(i); host.date(x.y); host.fly(x.at, 24); };
  const steps = trip
    ? stepper<Stop>({ title: L('Its journey', 'Su recorrido'), every: L('Every stop', 'Todas las paradas'), items: trip.stops, y: (s) => s.y, line: (s) => h('span', null, h('b', null, word(s.w)), ` · ${anyName(s.lang, s.y)}`), body: (_, i) => said(trip, i), go })
    : stepper<TextVersion>({ title: L('Its versions', 'Sus versiones'), every: L('Every version', 'Todas las versiones'), items: text!.versions, y: (v) => v.y, line: (v) => h('span', null, h('b', null, v.name ? t5(v.name) : anyName(v.lang, v.y)), `: ${v.text.length > 60 ? `${v.text.slice(0, 58)}…` : v.text}`), body: (v) => version(v), go });
  const back = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'back' }, icon(ChevronLeft, 15), L('All words', 'Todas las palabras'));
  back.addEventListener('click', () => host.back());
  const whole = () => { const n = places.length - 1; steps.go(n); host.fly(all.at, all.span); };
  const every = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'whole' }, `🗺️ ${trip ? L('The whole journey', 'Todo el viaje') : L('Every version', 'Todas las versiones')}`);
  every.addEventListener('click', () => { host.stop(); whole(); });
  const el = h('div', { 'data-tng-word-page': it.id }, back, h('div', { class: 'tng-title' }, h('b', null, `${it.icon} ${trip ? t5(trip.name) : tx(text!.name)}`)));
  if (trip) el.append(h('p', null, tx(trip.story)));
  else el.append(h('p', null, tx(text!.about)), h('p', { class: 'muted small' }, tx(text!.means)));
  add(el, englishNote());
  el.append(steps.el, h('div', { class: 'chip-row' }, every), ...bar);
  if (trip) {
    const like = [...new Set(trip.stops.map((s) => s.lang))], more = allTrips().filter((t) => t !== trip).map((t) => ({ t, n: t.stops.filter((s) => like.includes(s.lang)).length })).sort((a, b) => b.n - a.n).slice(0, 4);
    el.append(h('div', { class: 'sec-title' }, L('Other words that went that way', 'Otras palabras que hicieron ese camino')), h('div', { class: 'tng-trips' }, ...more.map(({ t }) => card(t, host))));
    el.append(h('p', { class: 'muted small' }, L('A star marks a form that linguists worked out: nobody wrote it down. A date is the first known use, or about when it passed.', 'El asterisco marca una forma reconstruida por los lingüistas: nadie la escribió. La fecha es la del primer uso conocido o, más o menos, la de cuando pasó.')));
  }
  const src = trip ? trip.src : [...new Set(text!.versions.map((v) => v.src))];
  el.append(h('details', { class: 'rel-notes' }, h('summary', null, L('Sources', 'Fuentes')), h('ul', { class: 'rel-src muted small' }, ...src.map((x) => h('li', null, x)))));
  return {
    el, id: trip ? `word:${it.id}` : `text:${it.id}`, first: trip ? trip.stops[0].y : text!.versions[0].y, steps, count: places.length, whole,
    update: (y) => { steps.update(y); if (shown()?.step !== steps.step()) follow(steps.step()); },
  };
}

// ---- On a language's page ---------------------------------------------------------------------------------------------

function gift(g: Gift, other: string): HTMLElement {
  return h('details', { class: 'rel-notes tng-gift', 'data-gift': other },
    h('summary', null, swatch(other), h('b', null, anyName(other, g.y[0])), h('span', { class: 'muted small' }, ` · ${dateText(g.y[0])} – ${dateText(g.y[1])}${g.many ? ` · ${tx(g.many)}` : ''}`)),
    h('p', null, tx(g.how)),
    h('dl', { class: 'rel-list' }, ...g.words.flatMap((w) => [h('dt', null, h('span', { lang: 'und' }, w.w), h('span', { class: 'muted small' }, ' ← ', word(w.of, w.native))), h('dd', null, tx(w.m) === w.w ? '' : tx(w.m), w.x ? h('span', { class: 'muted small' }, `${tx(w.m) === w.w ? '' : ' · '}${tx(w.x)}`) : null)])),
    h('p', { class: 'muted small' }, g.src.join(' · ')));
}
/** What a language took from others and gave them, and the journeys it had a part in. */
export function borrowed(id: string, host: WordHost): HTMLElement[] {
  const t = taken(id), g = given(id), w = tripsWith(id), out: HTMLElement[] = [];
  if (t.length) out.push(h('div', { class: 'sec-title' }, L('Words it took', 'Palabras que tomó')), ...t.map((x) => gift(x, x.from)));
  if (g.length) out.push(h('div', { class: 'sec-title' }, L('Words it gave', 'Palabras que dio')), ...g.map((x) => gift(x, x.to)));
  if (w.length) out.push(h('div', { class: 'sec-title' }, L('Follow one of its words', 'Sigue una de sus palabras')), h('div', { class: 'rel-turns' }, ...w.slice(0, 16).map((x) => { const b = h('button', { type: 'button', class: 'pill sm', 'data-trip': x.id }, `${x.icon} ${t5(x.name)}`); b.addEventListener('click', () => host.open(`word:${x.id}`)); return b; })));
  return out;
}
