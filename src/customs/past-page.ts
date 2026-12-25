// Customs of the past (v0.97.0): the list of cultures, a culture's page (what would surprise you there, who people were and
// how many of each, marriage, childhood, strangers, gender, belief and order) and "Who would you have been?", which draws a
// life by the real odds.
import { ChevronLeft, Dices, Hourglass } from 'lucide';
import type { App } from '../app/app';
import { englishNote, h, icon } from '../ui/dom';
import { fmtNumber, L, lang, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import { lifeOfProfile, loadLife } from '../then/lifepast';
import type { I18nText } from '../layers/types';
import { answerText, colorOf, two, type Answer } from './data';
import { THEMES } from './subjects';
import { PAST_THEME } from './past-subjects';
import { cultures, drawRole, loadCulture, THEN_SUBJECTS, TODAY, type Area, type Aspect, type Culture, type CulturePage, type Role } from './past';
import { versus } from './me';
import { homeOf, mine } from './mine';
import { compare } from './compare';

export interface PastHooks { culture: (id: string, draw?: boolean) => void; page: (iso: string) => void; me: () => void; map: () => void; then: (c: Culture) => void }

export const AREAS: { id: Area; icon: string; name: I18nText }[] = [
  { id: 'near-east', icon: '🏜️', name: { en: 'The Near East and Persia', es: 'Cercano Oriente y Persia' } },
  { id: 'mediterranean', icon: '🏛️', name: { en: 'The Mediterranean', es: 'El Mediterráneo' } },
  { id: 'europe', icon: '🏰', name: { en: 'Europe', es: 'Europa' } },
  { id: 'africa', icon: '🥁', name: { en: 'Africa', es: 'África' } },
  { id: 'south-asia', icon: '🪷', name: { en: 'South and Southeast Asia', es: 'Sur y sudeste de Asia' } },
  { id: 'east-asia', icon: '🏯', name: { en: 'East Asia and the steppe', es: 'Asia oriental y la estepa' } },
  { id: 'americas', icon: '🌽', name: { en: 'The Americas', es: 'América' } },
  { id: 'oceania', icon: '🛶', name: { en: 'Oceania', es: 'Oceanía' } },
];
const ASPECTS: { id: Aspect; icon: string; name: I18nText }[] = [
  { id: 'marriage', icon: '💍', name: { en: 'Marriage', es: 'El matrimonio' } },
  { id: 'childhood', icon: '🧸', name: { en: 'Being a child', es: 'Ser niño' } },
  { id: 'gender', icon: '⚧️', name: { en: 'Women, love and gender', es: 'Las mujeres, el amor y el género' } },
  { id: 'strangers', icon: '🧳', name: { en: 'Being a foreigner', es: 'Ser extranjero' } },
  { id: 'belief', icon: '🔥', name: { en: 'Belief and sacrifice', es: 'Creencias y sacrificios' } },
  { id: 'order', icon: '⚖️', name: { en: 'Rank, law and punishment', es: 'Rango, ley y castigo' } },
];

export const yearsOf = (c: Culture) => L('{0} to {1}', 'De {0} a {1}', dateText(c.from), dateText(c.to));
export const cultureName = (c: Culture) => two(c.n);

/** How much of what a culture took as usual is much the same as for the reader. */
export function likeMe(app: App): { c: Culture; same: number; of: number }[] {
  const me = { ...TODAY, ...mine(app) };
  return cultures().map((c) => { const x = compare(me, c.v, THEN_SUBJECTS); return { c, same: x.same.length, of: x.rows.length }; }).filter((x) => x.of >= 18).sort((a, b) => b.same / b.of - a.same / a.of || b.of - a.of);
}

function row(c: Culture, hooks: PastHooks): HTMLElement {
  const b = h('button', { type: 'button', class: 'customs-row', 'data-culture': c.id }, h('span', { class: 'customs-ic' }, c.icon), h('span', { class: 'customs-main' },
    h('span', { class: 'customs-name' }, cultureName(c)), h('span', { class: 'customs-note' }, `${yearsOf(c)} · ${two(c.pl)}`)));
  b.addEventListener('click', () => hooks.culture(c.id));
  return b;
}

/** The list: a life by chance first, then the cultures by part of the world, the oldest first. */
export function pastList(app: App, hooks: PastHooks): HTMLElement {
  const el = h('div', { class: 'customs-past', 'data-customs': 'past-list' });
  const pick = h('select', { class: 'select', 'data-customs': 'past-pick', 'aria-label': L('Choose a culture', 'Elige una cultura') }, h('option', { value: '' }, L('Choose a culture…', 'Elige una cultura…')),
    ...[...cultures()].sort((a, b) => cultureName(a).localeCompare(cultureName(b), lang())).map((c) => h('option', { value: c.id }, `${c.icon} ${cultureName(c)}`)));
  pick.addEventListener('change', () => { if (pick.value) hooks.culture(pick.value); });
  const any = h('button', { type: 'button', class: 'pill', 'data-customs': 'past-any' }, icon(Dices, 16), L('Who would you have been?', '¿Quién habrías sido?'));
  any.addEventListener('click', () => { const all = cultures(); hooks.culture(all[Math.floor(Math.random() * all.length)].id, true); });
  const map = h('button', { type: 'button', class: 'pill', 'data-customs': 'past-map' }, icon(Hourglass, 16), L('See them on the map', 'Verlas en el mapa'));
  map.addEventListener('click', hooks.map);
  el.append(h('p', null, L('How people lived by custom in {0} cultures of the past: who chose the husband, what became of an unwanted baby, how a foreigner was met, who was born free. Choose one, or let chance give you a life.', 'Cómo vivía la gente según sus costumbres en {0} culturas del pasado: quién elegía al marido, qué pasaba con un bebé no deseado, cómo se recibía a un extranjero, quién nacía libre. Elige una, o deja que el azar te dé una vida.', cultures().length)),
    pick, h('div', { class: 'customs-chips' }, any, map));
  if (homeOf(app)) {
    const all = likeMe(app), chips = (xs: typeof all, k: string) => h('div', { class: 'customs-chips', 'data-past-near': k }, ...xs.map((x) => {
      const b = h('button', { type: 'button', class: 'pill sm', 'data-culture': x.c.id }, `${x.c.icon} ${cultureName(x.c)} ${L('{0} of {1}', '{0} de {1}', x.same, x.of)}`);
      b.addEventListener('click', () => hooks.culture(x.c.id));
      return b;
    }));
    if (all.length > 7) el.append(h('h3', { class: 'sec-title' }, L('Where the least would surprise you', 'Dónde te sorprendería menos')), chips(all.slice(0, 4), 'most'), h('h3', { class: 'sec-title' }, L('Where the most would', 'Dónde te sorprendería más')), chips(all.slice(-4).reverse(), 'least'));
  }
  for (const a of AREAS) {
    const cs = cultures().filter((c) => c.r === a.id);
    if (cs.length) el.append(h('h3', { class: 'sec-title' }, `${a.icon} ${tx(a.name)}`), h('div', { class: 'customs-list' }, ...cs.map((c) => row(c, hooks))));
  }
  return el;
}

const per = (n: number) => L('{0} in 1,000', '{0} de cada 1000', fmtNumber(n));
const KNOWN: Record<Role['born'], () => string | null> = {
  birth: () => null, either: () => null,
  chosen: () => L('Not born to it: chosen or trained.', 'No se nacía en ella: se elegía o se aprendía.'),
  taken: () => L('Not born to it: captured, sold or in debt.', 'No se nacía en ella: por captura, venta o deudas.'),
};
function roleParts(r: Role): (HTMLElement | null)[] {
  const born = KNOWN[r.born]();
  return [r.free ? null : h('p', { class: 'customs-unfree' }, L('Not free', 'Sin libertad')), born ? h('p', { class: 'small muted' }, born) : null, h('p', null, two(r.life)), h('p', null, r.only === 'woman' ? null : h('b', null, `${L('For a woman', 'Para una mujer')}: `), two(r.her))];
}

type Sex = 'any' | 'woman' | 'man';
let sex: Sex = 'any';
/** Tests read the last life drawn. */
export const drawn: { culture: string | null; role: string | null; woman: boolean | null } = { culture: null, role: null, woman: null };

/** "Who would you have been?": a rank by how many were born to each, and a boy's or a girl's life in it. */
function draw(c: Culture, p: CulturePage, now: boolean): HTMLElement {
  const out = h('div', { class: 'customs-life', 'data-customs': 'life', 'aria-live': 'polite' }), go = h('button', { type: 'button', class: 'pill', 'data-customs': 'draw' }, icon(Dices, 16), h('span', null, L('Draw a life', 'Sortear una vida')));
  const roll = () => {
    // A rank only one sex could hold is drawn for that one: no boy was a chosen girl of the Inca.
    const r = drawRole(p.roles.filter((x) => sex === 'any' || !x.only || x.only === sex), Math.random()), woman = r.only ? r.only === 'woman' : sex === 'any' ? Math.random() < 0.5 : sex === 'woman';
    Object.assign(drawn, { culture: c.id, role: r.id, woman });
    const child = lifeOfProfile(c.p[0], Math.round((c.from + c.to) / 2))?.child;
    const parts: (HTMLElement | null)[] = [
      h('p', { class: 'customs-life-as' }, woman ? L('You are born a girl', 'Naces niña') : L('You are born a boy', 'Naces niño')),
      h('p', { class: 'customs-life-role' }, `${r.icon} ${two(r.n)}`),
      h('p', { class: 'small muted' }, `${per(r.per)}${r.free ? '' : ` · ${L('Not free', 'Sin libertad')}`}`),
      KNOWN[r.born]() ? h('p', { class: 'small muted' }, KNOWN[r.born]()!) : null,
      h('p', null, two(woman && r.only !== 'woman' ? r.her : r.life)),
      // A woman's life has the man's of the same rank under it, for they shared a house and a fate.
      !woman ? null : r.only === 'woman' ? h('p', null, two(r.her)) : h('p', { class: 'small' }, h('b', null, `${L('For a man', 'Para un hombre')}: `), two(r.life)),
      child != null ? h('p', { class: 'small muted' }, L('About {0} in 100 children died before the age of 5, so many lives ended before all this.', 'Unos {0} de cada 100 niños morían antes de los 5 años, así que muchas vidas terminaban antes de todo esto.', Math.round(child))) : null,
    ];
    out.replaceChildren(...parts.filter((x): x is HTMLElement => !!x));
    go.lastElementChild!.textContent = L('Draw another life', 'Sortear otra vida');
  };
  go.addEventListener('click', roll);
  const as = (['any', 'woman', 'man'] as Sex[]).map((k) => {
    const b = h('button', { type: 'button', class: `chip${sex === k ? ' on' : ''}`, 'data-sex': k, 'aria-pressed': String(sex === k) }, k === 'any' ? L('Boy or girl by chance', 'Niño o niña al azar') : k === 'woman' ? L('As a woman', 'Como mujer') : L('As a man', 'Como hombre'));
    b.addEventListener('click', () => { sex = k; for (const x of as) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); } roll(); });
    return b;
  });
  void loadLife().then(() => { if (now && out.isConnected) roll(); }, () => { if (now) roll(); });
  return h('section', { class: 'customs-versus customs-draw' }, h('h3', { class: 'sec-title' }, L('Who would you have been?', '¿Quién habrías sido?')),
    h('p', { class: 'small' }, L('Chance decides, by how many people were of each rank. Most lives were not the ones that history tells of.', 'Decide el azar, según cuántas personas había de cada rango. La mayoría de las vidas no fueron las que cuenta la historia.')),
    h('div', { class: 'customs-chips' }, ...as), go, out);
}

/** Who people were: each rank with its share of 1,000 people, and its life when opened. */
function ranks(p: CulturePage): HTMLElement {
  const top = Math.max(...p.roles.map((r) => r.per));
  return h('div', { class: 'customs-roles' }, ...p.roles.map((r) => h('details', { class: 'customs-role', 'data-role': r.id },
    h('summary', null, h('span', { class: 'customs-ic' }, r.icon), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, two(r.n)), h('span', { class: 'customs-bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.max(1, (r.per / top) * 100)}%` } }))), h('b', null, fmtNumber(r.per))),
    h('div', { class: 'customs-role-in' }, ...roleParts(r).filter((x): x is HTMLElement => !!x)))));
}

/** A culture's page. */
export async function pastPage(app: App, c: Culture, hooks: PastHooks, now = false): Promise<(HTMLElement | null)[]> {
  const p = await loadCulture(c.id);
  const map = h('button', { type: 'button', class: 'pill', 'data-customs': 'past-then' }, icon(Hourglass, 16), L('See the world of its time', 'Ver el mundo de su época'));
  map.addEventListener('click', () => hooks.then(c));
  const level = (id: string, a: Answer) => {
    const s = THEN_SUBJECTS.find((x) => x.id === id)!;
    return h('div', { class: 'customs-row customs-still', 'data-subject': id }, h('span', { class: 'customs-ic' }, s.icon), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, tx(s.name)),
      h('span', { class: 'customs-level' }, h('i', { style: { background: colorOf(s, a) } }), answerText(s, a)), p.notes[id] ? h('span', { class: 'customs-note' }, two(p.notes[id])) : null));
  };
  const parts: (HTMLElement | null)[] = [englishNote(), h('p', { class: 'muted small' }, `${yearsOf(c)} · ${two(c.pl)}`), h('p', null, two(c.i)), draw(c, p, now),
    h('h3', { class: 'sec-title' }, L('What may surprise you', 'Lo que puede sorprenderte')), h('ul', { class: 'customs-know' }, ...p.surprise.map((s) => h('li', null, h('span', { class: 'customs-ic' }, '💡'), h('span', null, two(s))))),
    versus(app, { id: c.id, name: cultureName(c), there: c.v, notes: p.notes, subjects: THEN_SUBJECTS, past: true, base: TODAY }, { page: hooks.page, me: hooks.me, map: hooks.map }),
    h('h3', { class: 'sec-title' }, L('Who people were', 'Quién era la gente')), h('p', { class: 'small' }, L('Of every 1,000 people, about how many were of each rank. Tap one to read its life.', 'De cada 1000 personas, cuántas eran más o menos de cada rango. Toca uno para leer su vida.')), ranks(p), h('p', { class: 'muted small', 'data-customs': 'estimate' }, two(p.est)),
    ...ASPECTS.flatMap((a) => (p.aspects[a.id] ? [h('h3', { class: 'sec-title', 'data-aspect': a.id }, `${a.icon} ${tx(a.name)}`), h('p', null, two(p.aspects[a.id]))] : []))];
  const all = h('details', { class: 'customs-same', 'data-customs': 'past-all' }, h('summary', null, L('Everything, theme by theme', 'Todo, tema por tema')));
  for (const th of [...THEMES, PAST_THEME]) {
    const rows = THEN_SUBJECTS.filter((s) => s.theme === th.id && c.v[s.id] != null);
    if (rows.length) all.append(h('h4', { class: 'customs-sub' }, `${th.icon} ${tx(th.name)}`), h('div', { class: 'customs-list' }, ...rows.map((s) => level(s.id, c.v[s.id]))));
  }
  const none = THEN_SUBJECTS.filter((s) => c.v[s.id] == null);
  if (none.length) all.append(h('p', { class: 'muted small' }, L('Not known well enough to say: {0}.', 'No se sabe lo suficiente para decirlo: {0}.', none.map((s) => tx(s.name)).join(', '))));
  parts.push(all, h('div', { class: 'customs-chips' }, map),
    h('details', { class: 'customs-src' }, h('summary', null, L('Where this comes from', 'De dónde sale esto')),
      h('p', { class: 'small' }, L('Written for this app from the books below. What was usual is told by laws, letters, graves, pictures and travellers, who mostly wrote about the rich, about men and about cities. The numbers are orders of magnitude.', 'Escrito para esta app a partir de los libros de abajo. Lo habitual se conoce por leyes, cartas, tumbas, imágenes y viajeros, que casi siempre escribieron sobre los ricos, los hombres y las ciudades. Las cifras son órdenes de magnitud.')),
      h('ul', null, ...p.src.map((s) => h('li', { class: 'small' }, s)))));
  return parts;
}

/** The way back to the list of cultures or of subjects. */
export function backTo(label: string, on: () => void): HTMLElement {
  const b = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'back' }, icon(ChevronLeft, 15), label);
  b.addEventListener('click', on);
  return h('div', { class: 'customs-top' }, b);
}
