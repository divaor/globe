// What's normal to me (v0.96.0): the comparison on a country's (or a past culture's) page, and the page where the reader
// says where they are from, corrects the answers that are not theirs and sees where they would be least and most surprised.
import { Map as MapIcon, RotateCcw, Trash2 } from 'lucide';
import type { App } from '../app/app';
import { h, icon } from '../ui/dom';
import { flagEmoji, L, lang, tx } from '../app/i18n';
import { answersOf, answerText, colorOf, countries, levelName, subject, two, type Answer } from './data';
import { SUBJECTS, THEMES, type Level, type Subject } from './subjects';
import { compare, plain, type Comparison, type Mine, type Row } from './compare';
import { ABOUT, chosenHome, forget, homeOf, isAbout, mine, ownAnswers, setAbout, setHome, setOwn, touching } from './mine';

export interface Place { id: string; name: string; there: Record<string, Answer>; notes?: Record<string, [string, string]>; subjects?: Subject[]; past?: boolean; /** What is normal today wherever one is from, for subjects no country's answers have. */ base?: Mine }
interface Hooks { page: (iso: string) => void; me: () => void; map: () => void }

const LEVEL_ORDER: Level[] = ['u', 'a', 'f', 'x'];
const flagOf = (app: App, iso: string) => flagEmoji(app.data.meta[iso]?.a2);
const nameOf = (app: App, iso: string) => app.data.name(iso, lang());
const themeName = (id: string) => { const t = THEMES.find((x) => x.id === id); return t ? tx(t.name) : L('Only in the past', 'Solo en el pasado'); };
const themeIcon = (id: string) => THEMES.find((x) => x.id === id)?.icon ?? '⏳';

/** A list of countries to choose from. */
export function countryPick(app: App, value: string | null, first: string, on: (iso: string) => void, attr: Record<string, string> = {}): HTMLSelectElement {
  const el = h('select', { class: 'select', ...attr }, h('option', { value: '' }, first),
    ...countries().map((c) => [c, nameOf(app, c)]).sort((a, b) => a[1].localeCompare(b[1], lang())).map(([c, n]) => h('option', { value: c }, `${flagOf(app, c)} ${n}`)));
  el.value = value ?? '';
  el.addEventListener('change', () => { if (el.value) on(el.value); });
  return el;
}

function rowOf(r: Row, p: Place): HTMLElement {
  const mark = (a: Answer) => h('i', { style: { background: colorOf(r.s, a) } });
  return h('li', { class: 'customs-row', 'data-vs': r.s.id, 'data-kind': r.kind }, h('span', { class: 'customs-ic' }, r.s.icon), h('span', { class: 'customs-main' },
    h('span', { class: 'customs-name' }, tx(r.s.name)),
    h('span', { class: 'customs-vs' }, h('span', { class: 'customs-level' }, mark(r.mine), L('You: {0}', 'Tú: {0}', answerText(r.s, r.mine))), h('span', { class: 'customs-level' }, mark(r.there), p.past ? L('Then: {0}', 'Entonces: {0}', answerText(r.s, r.there)) : L('There: {0}', 'Allí: {0}', answerText(r.s, r.there)))),
    p.notes?.[r.s.id] ? h('span', { class: 'customs-note' }, two(p.notes[r.s.id])) : null));
}
const list = (title: string, rows: Row[], p: Place, cls = '') => (rows.length ? [h('h4', { class: `customs-sub ${cls}` }, title), h('ul', { class: 'customs-list' }, ...rows.map((r) => rowOf(r, p)))] : []);

/** In how many things a place is much the same as home, theme by theme: counted, never one percentage. */
function fitTable(c: Comparison): HTMLElement {
  return h('ul', { class: 'customs-fit' }, ...c.fit.map((f) => h('li', { 'data-fit': f.theme }, h('span', null, `${themeIcon(f.theme)} ${themeName(f.theme)}`),
    h('span', { class: 'customs-dots', 'aria-hidden': 'true' }, ...Array.from({ length: f.of }, (_, i) => h('i', { class: i < f.same ? 'on' : '' }))), h('b', null, L('{0} of {1}', '{0} de {1}', f.same, f.of)))));
}

/** The comparison on a place's page. */
export function versus(app: App, p: Place, hooks: Hooks): HTMLElement {
  const home = homeOf(app), el = h('section', { class: 'customs-versus', 'data-customs': 'versus' });
  const change = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'me' }, L('Change what is normal to you', 'Cambiar lo que es normal para ti'));
  change.addEventListener('click', hooks.me);
  el.append(h('h3', { class: 'sec-title' }, p.past ? L('What would surprise you there', 'Qué te sorprendería allí') : L('For someone like you', 'Para alguien como tú')));
  if (!home) {
    el.append(h('p', null, L('Tell the app where you are from, to see what would be different for you.', 'Dile a la app de dónde eres para ver qué sería distinto para ti.')), countryPick(app, null, L('I am from…', 'Soy de…'), setHome, { 'data-customs': 'home', 'aria-label': L('Where you are from', 'De dónde eres') }));
    return el;
  }
  if (home === p.id) { el.append(h('p', null, L('You are from here, so this is what the app takes as normal to you. Not all of it will be.', 'Eres de aquí, así que esto es lo que la app toma como normal para ti. No todo lo será.')), change); return el; }
  const c = compare({ ...p.base, ...mine(app) }, p.there, p.subjects), mark = touching(), hit = [...c.law, ...c.stop, ...c.rows.filter((r) => r.kind === 'same' && (r.there[0] === 'x' || r.there[0] === 'f'))].filter((r) => mark.has(r.s.id));
  const rest = (rows: Row[]) => rows.filter((r) => !hit.includes(r));
  el.append(
    h('p', { 'data-customs': 'sum' }, `${L('Compared with {0}: much the same in {1} of {2} things.', 'Comparado con {0}: casi igual en {1} de {2} cosas.', `${flagOf(app, home)} ${nameOf(app, home)}`, c.same.length, c.rows.length)}${c.most ? ` ${L('The most different: {0}.', 'Lo más distinto: {0}.', themeName(c.most.theme).toLocaleLowerCase(lang()))}` : ''}`),
    fitTable(c),
    ...list(L('⚠️ This touches you', '⚠️ Esto te toca'), hit, p, 'customs-hit'),
    ...list(p.past ? L('Normal to you, a crime there', 'Normal para ti, un delito allí') : L('Normal to you, against the law there', 'Normal para ti, prohibido por ley allí'), rest(c.law), p),
    ...list(L('Normal to you, frowned upon there', 'Normal para ti, mal visto allí'), rest(c.stop), p),
    ...list(L('Normal there, not to you', 'Normal allí, no para ti'), rest(c.meet), p),
    ...list(L('Done another way', 'Se hace de otra manera'), c.way, p));
  const same = c.same.filter((r) => !hit.includes(r));
  if (same.length) el.append(h('details', { class: 'customs-same' }, h('summary', null, L('Much the same as for you: {0}', 'Casi igual que para ti: {0}', same.length)), h('p', { class: 'small' }, same.map((r) => `${r.s.icon} ${tx(r.s.name)}`).join(' · '))));
  el.append(change);
  return el;
}

/** Countries from the most to the least like what is normal to the reader; those with few answers are left out. */
export function nearest(app: App): { iso: string; same: number; of: number }[] {
  const me = mine(app), home = homeOf(app);
  return countries().filter((c) => c !== home).map((iso) => { const c = compare(me, answersOf(iso)!); return { iso, same: c.same.length, of: c.rows.length }; })
    .filter((x) => x.of >= 24).sort((a, b) => b.same / b.of - a.same / a.of || b.of - a.of);
}

/** The page "What's normal to me". */
export function mePage(app: App, hooks: Hooks): HTMLElement {
  const home = homeOf(app), own = ownAnswers(), me = mine(app);
  const el = h('div', { class: 'customs-me' });
  el.append(h('p', null, L('Say where you are from, and every page tells what would be different for you there: what you do that is frowned upon or against the law, and what people do that is not done where you come from.', 'Di de dónde eres, y cada página cuenta qué sería distinto para ti allí: qué haces que esté mal visto o prohibido, y qué hace la gente que no se hace de donde vienes.')),
    h('label', { class: 'customs-label' }, L('Where you are from', 'De dónde eres'), countryPick(app, home, L('I am from…', 'Soy de…'), setHome, { 'data-customs': 'home' })));
  if (!home) return el;
  if (!chosenHome()) el.append(h('p', { class: 'muted small' }, L('This is a guess from your device. Choose another if it is wrong.', 'Es una suposición según tu dispositivo. Elige otro si no es así.')));

  const all = nearest(app), chips = (xs: typeof all, k: string) => h('div', { class: 'customs-chips', 'data-near': k }, ...xs.map((x) => {
    const b = h('button', { type: 'button', class: 'pill sm', 'data-iso': x.iso }, `${flagOf(app, x.iso)} ${nameOf(app, x.iso)} ${L('{0} of {1}', '{0} de {1}', x.same, x.of)}`);
    b.addEventListener('click', () => hooks.page(x.iso));
    return b;
  }));
  const map = h('button', { type: 'button', class: 'pill', 'data-customs': 'me-map' }, icon(MapIcon, 16), L('See it on the map', 'Verlo en el mapa'));
  map.addEventListener('click', hooks.map);
  el.append(h('h3', { class: 'sec-title' }, L('Where the least would surprise you', 'Dónde te sorprendería menos')), chips(all.slice(0, 8), 'most'),
    h('h3', { class: 'sec-title' }, L('Where the most would', 'Dónde te sorprendería más')), chips(all.slice(-8).reverse(), 'least'), map,
    h('p', { class: 'muted small' }, L('Out of the subjects we know there. Different is not better or worse, and people differ inside every country.', 'De los temas que conocemos allí. Distinto no es mejor ni peor, y dentro de cada país la gente es diversa.')));

  el.append(h('h3', { class: 'sec-title' }, L('About you, if you like', 'Sobre ti, si quieres')),
    h('p', { class: 'small' }, L('What you mark is put first where it matters. It is not saved or sent anywhere: the app forgets it when you close it.', 'Lo que marques sale primero donde importa. No se guarda ni se envía a ningún lado: la app lo olvida cuando la cierras.')),
    h('div', { class: 'customs-chips' }, ...ABOUT.map((x) => {
      const b = h('button', { type: 'button', class: `chip${isAbout(x.id) ? ' on' : ''}`, 'data-about': x.id, 'aria-pressed': String(isAbout(x.id)) }, `${x.icon} ${tx(x.name)}`);
      b.addEventListener('click', () => setAbout(x.id, !isAbout(x.id)));
      return b;
    })));

  const given = answersOf(home) ?? {};
  el.append(h('h3', { class: 'sec-title' }, L('What is normal to you', 'Lo que es normal para ti')),
    h('p', { class: 'small' }, L('These are the usual answers in {0}. Change the ones that are not yours; they stay on this device.', 'Estas son las respuestas habituales en {0}. Cambia las que no sean las tuyas; se quedan en este dispositivo.', nameOf(app, home))));
  for (const th of THEMES) {
    const rows = SUBJECTS.filter((s) => s.theme === th.id && me[s.id] != null).map((s) => {
      const now = me[s.id], base = given[s.id] ?? null, was = base == null ? null : Array.isArray(base) ? base[0] : plain(base) as string;
      // Common at home against the law: neither "allowed" nor just "forbidden", so it has a line of its own.
      const despite = !s.choices && typeof was === 'string' && was.length > 1 ? [h('option', { value: was }, answerText(s, was))] : [];
      const pick = h('select', { class: 'select sm', 'data-own': s.id, 'aria-label': tx(s.name) }, ...(s.choices ? Object.entries(s.choices).map(([k, v]) => h('option', { value: k }, `${v.icon} ${tx(v)}`)) : [...despite, ...LEVEL_ORDER.map((l) => h('option', { value: l }, levelName(s, l)))]));
      pick.value = Array.isArray(now) ? now[0] : now;
      pick.addEventListener('change', () => setOwn(s.id, pick.value === was ? null : s.choices ? [pick.value] : pick.value));
      const undo = own[s.id] != null ? h('button', { type: 'button', class: 'pill sm', title: L('Back to the usual answer', 'Volver a la respuesta habitual'), 'aria-label': L('Back to the usual answer', 'Volver a la respuesta habitual') }, icon(RotateCcw, 14)) : null;
      undo?.addEventListener('click', () => setOwn(s.id, null));
      return h('div', { class: `customs-own${undo ? ' changed' : ''}` }, h('span', null, `${s.icon} ${tx(s.name)}`), pick, undo);
    });
    if (rows.length) el.append(h('h4', { class: 'customs-sub' }, `${th.icon} ${tx(th.name)}`), ...rows);
  }
  const clear = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'forget' }, icon(Trash2, 14), L('Forget all this', 'Olvidar todo esto'));
  clear.addEventListener('click', forget);
  el.append(clear);
  return el;
}
export const subjectOf = subject;
