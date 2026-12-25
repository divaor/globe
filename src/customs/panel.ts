// Customs of the world (v0.95.0), Explore → Customs of the world: the subjects by theme, each shown on the map with a tap,
// and a page for every country: what to know first (the laws on top), then what is usual, accepted, frowned upon or against
// the law there, theme by theme, with its sources. The travel guide's Customs tab shows the same page for a city's country.
// "Customs of the past" (v0.97.0): cultures of the past, their ranks, and a life drawn by the real odds (past*.ts).
// "What's normal to me" (v0.96.0): the reader says where they are from, and every page compares (me.ts, mine.ts, compare.ts).
import { ChevronLeft, Compass, HandHeart, Map as MapIcon } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import { englishNote, h, icon } from '../ui/dom';
import { flagEmoji, L, lang, tx } from '../app/i18n';
import { answer, answersOf, answerText, colorOf, countries, despite, COLOR, loadCountry, loadCustoms, subject, two, type Kind } from './data';
import { chosen, customsLayer, hooks, LAYER } from './layer';
import { SUBJECTS, THEMES, type Subject } from './subjects';
import { homeOf, onMine } from './mine';
import { mePage, versus } from './me';
import { ME_LAYER, meHooks, meLayer } from './me-layer';
import { culture, cultures, loadPast, type Culture } from './past';
import { backTo, cultureName, drawn, pastList, pastPage, yearsOf, type PastHooks } from './past-page';
import { PAST_LAYER, pastHooks, pastLayer } from './past-layer';
import { storyRow } from './stories';
import { WORDS } from './words';
import type { I18nText } from '../layers/types';

const SHEET = 'customs';
const KINDS: Record<Kind, I18nText> = {
  law: { en: 'The law', es: 'La ley' }, dont: { en: 'Better not', es: 'Mejor no' }, do: { en: 'Do', es: 'Haz', ctx: 'advice to a visitor: a thing to do' }, odd: { en: 'May surprise you', es: 'Puede sorprenderte' },
};

export class Customs {
  private body: HTMLElement | null = null;
  private iso: string | null = null;
  /** The page "What's normal to me" is showing. */
  private me = false;
  /** Customs of the past: a culture's id, or 'list'. */
  private past: string | null = null;
  private insetSet = false;
  /** The travel guide's tab, to make it again when the reader says where they are from. */
  private guide: { el: HTMLElement; iso: string } | null = null;
  /** Tests read this. */
  get info() { return { open: this.isOpen, country: this.iso, me: this.me, home: homeOf(this.app), subject: this.app.isActive(LAYER) ? chosen(this.app.instance(LAYER)).id : null, countries: countries().length, past: this.past, cultures: cultures().length, drawn: { ...drawn } }; }
  get isOpen() { return !!this.body; }

  constructor(private app: App, private shell: Shell) {
    app.register([customsLayer, meLayer(app), pastLayer(app)]);
    hooks.open = (iso) => void this.open(iso);
    meHooks.open = () => void this.open('me');
    pastHooks.open = (id) => void this.open(id ? `past:${id}` : 'past');
    // Where they are from or an answer changed: the page is made again where it was.
    onMine(() => { if (this.isOpen) this.again(); if (this.guide?.el.isConnected) void this.country(this.guide.el, this.guide.iso); if (app.selection && app.isActive(ME_LAYER)) shell.card.render(); });
    // A country's notes have arrived: its card says them.
    hooks.card = () => { if (app.selection) shell.card.render(); };
    const name = () => L('Customs of the world', 'Costumbres del mundo');
    shell.addMenu({ id: SHEET, icon: HandHeart, label: name, order: 11.7, group: 'explore', onClick: () => void this.open() });
    shell.card.actions.push((id) => {
      if (!this.has(id)) return null;
      const b = h('button', { type: 'button', class: 'pill', 'data-customs': 'country' }, icon(HandHeart, 16), L('Customs', 'Costumbres'));
      b.addEventListener('click', () => void this.open(id));
      return b;
    });
    // While the panel is open, a tap on a country opens its page.
    shell.tapHandlers.unshift((x, y) => {
      if (!this.isOpen || app.mode) return false;
      const id = app.renderer.pickCountry(x, y);
      if (!id || !answersOf(id)) return false;
      this.page(id);
      return true;
    });
    app.on('lang', () => { if (this.isOpen) { shell.sheet.setTitle(name()); this.render(); } });
    app.on('mode', (m) => { if (m && this.isOpen) shell.sheet.close(); });
    document.addEventListener('sheet-resized', () => { if (shell.sheet.isOpen(SHEET)) this.inset(true); });
    shell.search.extra.push((_q, score) => {
      const [lon, lat] = app.renderer.view.center(), out = [];
      const s0 = Math.max(score(name()), score(L('Customs', 'Costumbres')), score(L('Etiquette', 'Etiqueta')), score(L('Manners', 'Modales')));
      if (s0 > 0) out.push({ kind: 'place' as const, lon, lat, label: name(), sub: L('What is usual, frowned upon or against the law, country by country', 'Qué es habitual, mal visto o ilegal, país por país'), icon: '🙏', score: s0 + 8, tag: `🙏 ${L('Section', 'Sección')}`, pick: () => void this.open() });
      const mine = L('What’s normal to me', 'Lo que es normal para mí'), s1 = Math.max(score(mine), ...(WORDS.me ?? '').split('|').map((w) => score(w) - 2));
      if (s1 > 0) out.push({ kind: 'place' as const, lon, lat, label: mine, sub: L('Where daily life would surprise you, by where you are from', 'Dónde te sorprendería la vida diaria, según de dónde eres'), icon: '🧭', score: s1 + 8, tag: `🙏 ${name()}`, pick: () => void this.open('me') });
      const past = L('Customs of the past', 'Costumbres del pasado'), s2 = Math.max(score(past), score(L('Who would you have been?', '¿Quién habrías sido?')), ...(WORDS.past ?? '').split('|').map((w) => score(w) - 2));
      if (s2 > 0) out.push({ kind: 'place' as const, lon, lat, label: past, sub: L('Marriage, childhood, rank and strangers in other times, and who you would have been', 'El matrimonio, la infancia, el rango y los extranjeros en otras épocas, y quién habrías sido'), icon: '⏳', score: s2 + 8, tag: `🙏 ${name()}`, pick: () => void this.open('past') });
      for (const s of SUBJECTS) {
        const v = Math.max(score(s.name.en), score(s.name.es), score(tx(s.name)), ...(WORDS[s.id] ?? '').split('|').map((w) => score(w) - 2));
        if (v > 0) out.push({ kind: 'place' as const, lon, lat, label: tx(s.name), sub: tx(s.what), icon: s.icon, score: v + 4, tag: `🙏 ${name()}`, pick: () => void this.show(s.id) });
      }
      return out.sort((a, b) => b.score - a.score).slice(0, 4);
    });
  }

  /** Whether a country has a page (until the data loads: every sovereign country does). */
  private has(id: string) { return countries().length ? !!answersOf(id) : !!this.app.data.meta[id]?.a2 && !/dependency/i.test(this.app.data.meta[id].type ?? ''); }

  /** Puts a subject on the map. */
  async show(id: string) {
    if (!this.app.isActive(LAYER)) await this.app.activate(LAYER);
    this.app.setOption(LAYER, 'subject', id);
    if (this.isOpen && window.innerWidth < 760) this.shell.sheet.close();
  }

  /** Opens the subjects, a country's page (its code), "What's normal to me" ("me"), the past ("past") or a culture of it ("past:athens"). */
  async open(iso?: string) {
    const body = h('div', { class: 'customs' });
    this.body = body; this.me = iso === 'me'; this.past = iso === 'past' ? 'list' : iso?.startsWith('past:') ? iso.slice(5) : null; this.iso = this.me || this.past ? null : iso ?? null;
    this.shell.openPanel(SHEET, L('Customs of the world', 'Costumbres del mundo'), body, () => { if (this.body === body) { this.body = null; this.inset(false); } });
    body.append(h('p', { class: 'muted' }, L('Loading…', 'Cargando…')));
    requestAnimationFrame(() => this.inset(true));
    try { await loadCustoms(); this.render(); if (this.iso && this.body === body) this.app.flyToCountry(this.iso); } catch { body.replaceChildren(h('p', null, L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'))); }
  }

  private inset(on: boolean) {
    const v = this.app.renderer.view;
    if (on && !this.app.mode) {
      const r = document.querySelector('.sheet:not([hidden])')?.getBoundingClientRect();
      v.insetBottom = r && r.left < 40 && r.top > 80 ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0;
      this.insetSet = true;
    } else if (!on && this.insetSet) { v.insetBottom = 0; this.insetSet = false; }
    this.app.renderer.requestRender();
  }

  private get scroller() { return this.body?.closest('.sheet-body') ?? this.body; }
  private top() { if (this.scroller) this.scroller.scrollTop = 0; }
  private page(iso: string | null) { this.iso = iso; this.me = false; this.past = null; this.render(); this.top(); if (iso) this.app.flyToCountry(iso); }
  private showMe() { if (!this.isOpen) { void this.open('me'); return; } this.iso = null; this.past = null; this.me = true; this.render(); this.top(); }
  /** The map of how different every country is. */
  private async meMap() {
    if (!this.app.isActive(ME_LAYER)) await this.app.activate(ME_LAYER);
    if (this.isOpen && window.innerWidth < 760) this.shell.sheet.close();
  }
  private get to() { return { page: (iso: string) => this.page(iso), me: () => this.showMe(), map: () => void this.meMap() }; }
  private showPast(id: string, now = false) {
    this.iso = null; this.me = false; this.past = id; this.render(undefined, now); this.top();
    const c = culture(id);
    if (c) this.app.flyTo(c.at[0], c.at[1], Math.max(3, Math.min(5, this.app.renderer.view.webZoom)));
  }
  private get toPast(): PastHooks {
    const small = () => { if (this.isOpen && window.innerWidth < 760) this.shell.sheet.close(); };
    return {
      culture: (id, now) => this.showPast(id, now), page: this.to.page, me: this.to.me,
      map: () => void (async () => { if (!this.app.isActive(PAST_LAYER)) await this.app.activate(PAST_LAYER); small(); })(),
      then: (c: Culture) => { this.app.setWhen(Math.round((c.from + c.to) / 2) || 1); this.app.flyTo(c.at[0], c.at[1], 4); small(); },
    };
  }
  /** The same page made again: the scroll and the field being used stay where they were. */
  private again() {
    const el = this.scroller, y = el?.scrollTop ?? 0, on = document.activeElement as HTMLElement | null;
    const key = ['data-own', 'data-about', 'data-customs'].map((k) => (on?.getAttribute(k) ? `[${k}="${on.getAttribute(k)}"]` : null)).find(Boolean);
    this.render(() => { if (el) el.scrollTop = y; if (key) this.body?.querySelector<HTMLElement>(key)?.focus({ preventScroll: true }); });
  }
  private countryName(iso: string) { return this.app.data.name(iso, lang()); }

  private render(then?: () => void, now = false) {
    const body = this.body;
    if (!body) return;
    if (this.past) { void this.renderPast(body, this.past, now).then(then); return; }
    if (this.me) {
      const back = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'back' }, icon(ChevronLeft, 15), L('All the subjects', 'Todos los temas'));
      back.addEventListener('click', () => this.page(null));
      body.replaceChildren(h('div', { class: 'customs-top' }, back), h('h3', { class: 'customs-title' }, `🧭 ${L('What’s normal to me', 'Lo que es normal para mí')}`), mePage(this.app, this.to));
      then?.();
      return;
    }
    if (this.iso) {
      const iso = this.iso, back = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'back' }, icon(ChevronLeft, 15), L('All the subjects', 'Todos los temas'));
      back.addEventListener('click', () => this.page(null));
      const content = h('div', { class: 'customs-page' });
      body.replaceChildren(h('div', { class: 'customs-top' }, back), h('h3', { class: 'customs-title', 'data-customs-country': iso }, `${flagEmoji(this.app.data.meta[iso]?.a2)} ${this.countryName(iso)}`), content);
      void this.country(content, iso).then(then);
      return;
    }
    const pick = h('select', { class: 'select', 'data-customs': 'pick', 'aria-label': L('Choose a country', 'Elige un país') }, h('option', { value: '' }, L('Choose a country…', 'Elige un país…')),
      ...countries().map((c) => [c, this.countryName(c)]).sort((a, b) => a[1].localeCompare(b[1], lang())).map(([c, n]) => h('option', { value: c }, `${flagEmoji(this.app.data.meta[c]?.a2)} ${n}`)));
    pick.addEventListener('change', () => { if (pick.value) this.page(pick.value); });
    const home = homeOf(this.app), meIn = h('button', { type: 'button', class: 'customs-row customs-me-in', 'data-customs': 'me-open' }, h('span', { class: 'customs-ic' }, '🧭'), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, L('What’s normal to me', 'Lo que es normal para mí')),
      h('span', { class: 'customs-note' }, home ? L('Compared with {0}: where daily life would surprise you the least and the most.', 'Comparado con {0}: dónde te sorprendería menos y más la vida diaria.', `${flagEmoji(this.app.data.meta[home]?.a2)} ${this.countryName(home)}`) : L('Say where you are from and see what would be different for you in any country.', 'Di de dónde eres y mira qué sería distinto para ti en cualquier país.'))), icon(Compass, 16));
    meIn.addEventListener('click', () => this.showMe());
    const pastIn = h('button', { type: 'button', class: 'customs-row customs-me-in', 'data-customs': 'past-open' }, h('span', { class: 'customs-ic' }, '⏳'), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, L('Customs of the past', 'Costumbres del pasado')),
      h('span', { class: 'customs-note' }, L('Rome, the Mexica, Edo Japan and many more: marriage, childhood, rank and strangers, and who you would have been.', 'Roma, los mexicas, el Japón de Edo y muchas más: matrimonio, infancia, rango y extranjeros, y quién habrías sido.'))));
    pastIn.addEventListener('click', () => this.showPast('list'));
    body.replaceChildren(
      h('p', null, L('What is normal in one place can surprise, offend or even be a crime in another. Choose a country, or tap one on the map, for what to know there. Or tap a subject to see it across the world.', 'Lo que es normal en un lugar puede sorprender, ofender o hasta ser un delito en otro. Elige un país, o tócalo en el mapa, para saber qué conviene conocer allí. O toca un tema para verlo en todo el mundo.')),
      pick, meIn, pastIn,
      ...THEMES.map((th) => h('section', { class: 'customs-theme' }, h('h3', { class: 'sec-title' }, `${th.icon} ${tx(th.name)}`),
        h('div', { class: 'customs-list' }, ...SUBJECTS.filter((s) => s.theme === th.id).map((s) => {
          const b = h('button', { type: 'button', class: 'customs-row', 'data-subject': s.id }, h('span', { class: 'customs-ic' }, s.icon), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, tx(s.name)), h('span', { class: 'customs-note' }, tx(s.what))), icon(MapIcon, 16));
          b.addEventListener('click', () => void this.show(s.id));
          return b;
        })), storyRow(this.app, th.id))));
    if (this.quiz) body.append(this.quizButton('customwhere', L('Quiz: usual here, forbidden there', 'Concurso: normal aquí, prohibido allá'), '🙅'));
  }

  /** Set by features.ts: starts one of the two quizzes (learn/learn.ts). */
  quiz: ((kind: 'customwhere' | 'customwhose') => void) | null = null;
  private quizButton(kind: 'customwhere' | 'customwhose', label: string, ic: string) {
    const b = h('button', { type: 'button', class: 'btn customs-quiz', 'data-customs': kind }, `${ic} ${label}`);
    b.addEventListener('click', () => { this.shell.sheet.close(); this.quiz?.(kind); });
    return b;
  }

  /** Customs of the past: the list, or a culture's page. */
  private async renderPast(body: HTMLElement, id: string, now: boolean) {
    const here = () => this.body === body && this.past === id;
    try {
      if (!cultures().length) { body.replaceChildren(h('p', { class: 'muted' }, L('Loading…', 'Cargando…'))); await loadPast(); }
      const c = culture(id);
      if (!here()) return;
      if (!c) {
        this.past = 'list';
        body.replaceChildren(backTo(L('All the subjects', 'Todos los temas'), () => this.page(null)), h('h3', { class: 'customs-title' }, `⏳ ${L('Customs of the past', 'Costumbres del pasado')}`), pastList(this.app, this.toPast),
          h('h3', { class: 'sec-title' }, L('How it changed: the stories', 'Cómo cambió: las historias')), storyRow(this.app, 'past'), ...(this.quiz ? [this.quizButton('customwhose', L('Quiz: whose custom was this?', 'Concurso: ¿de quién era esta costumbre?'), '🎎')] : []));
        return;
      }
      const top = [backTo(L('All the cultures', 'Todas las culturas'), () => this.showPast('list')), h('h3', { class: 'customs-title', 'data-customs-culture': c.id }, `${c.icon} ${cultureName(c)}`)];
      if (body.querySelector('[data-customs-culture]')?.getAttribute('data-customs-culture') !== c.id) body.replaceChildren(...top, h('p', { class: 'muted small' }, L('Loading…', 'Cargando…')));
      const parts = await pastPage(this.app, c, this.toPast, now);
      if (here()) body.replaceChildren(...top, ...parts.filter((x): x is HTMLElement => !!x));
    } catch { if (here()) body.replaceChildren(h('p', null, L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'))); }
  }

  /** The travel guide's tab: the page of a city's country. */
  async tab(el: HTMLElement, iso: string) {
    this.guide = { el, iso };
    await loadCustoms().catch(() => {});
    await this.country(el, iso);
  }

  /** A country's page: what to know, then every subject by theme, then who does it differently and the sources. */
  private async country(el: HTMLElement, iso: string) {
    const all = answersOf(iso);
    if (!all) { el.replaceChildren(h('p', { class: 'muted' }, L('We have nothing about its customs yet.', 'Todavía no tenemos nada sobre sus costumbres.'))); return; }
    if (!el.childElementCount) el.replaceChildren(h('p', { class: 'muted small' }, L('Loading…', 'Cargando…')));
    const c = await loadCountry(iso);
    if (!el.isConnected || (el.classList.contains('customs-page') && this.iso !== iso)) return;
    const parts: (HTMLElement | null)[] = [englishNote()];
    if (c?.know.length) {
      parts.push(h('h3', { class: 'sec-title' }, L('Good to know', 'Conviene saber')), h('ul', { class: 'customs-know' }, ...c.know.map(([k, ic, en, es]) =>
        h('li', { class: `customs-know-${k}` }, h('span', { class: 'customs-ic' }, ic), h('span', { class: 'customs-main' }, h('span', { class: 'customs-kind' }, tx(KINDS[k])), h('span', null, two([en, es])))))));
    }
    parts.push(versus(this.app, { id: iso, name: this.countryName(iso), there: all, notes: c?.notes }, this.to));
    parts.push(h('h3', { class: 'sec-title customs-all' }, L('Everything, theme by theme', 'Todo, tema por tema')));
    for (const th of THEMES) {
      const rows = SUBJECTS.filter((s) => s.theme === th.id && all[s.id]).map((s) => this.row(s, iso, c?.notes[s.id]));
      if (rows.length) parts.push(h('h4', { class: 'customs-sub' }, `${th.icon} ${tx(th.name)}`), h('div', { class: 'customs-list' }, ...rows));
    }
    const none = SUBJECTS.filter((s) => !all[s.id]);
    if (none.length) parts.push(h('p', { class: 'muted small' }, L('We found no good source on: {0}.', 'No encontramos una buena fuente sobre: {0}.', none.map((s) => tx(s.name)).join(', '))));
    if (c?.varies) parts.push(h('h3', { class: 'sec-title' }, L('Not everyone, not everywhere', 'No todos, ni en todas partes')), h('p', { 'data-customs': 'varies' }, two(c.varies)));
    const src = Object.values(c?.src ?? {});
    parts.push(h('details', { class: 'customs-src' }, h('summary', null, L('Where this comes from', 'De dónde sale esto')),
      h('p', { class: 'small' }, L('The levels say how most adults in the towns and cities see each thing today. They come from laws, government travel advice, surveys and cultural guides, and they simplify: people differ.', 'Los niveles dicen cómo ve hoy cada cosa la mayoría de los adultos de pueblos y ciudades. Salen de leyes, consejos oficiales de viaje, encuestas y guías culturales, y simplifican: la gente no es toda igual.')),
      src.length ? h('ul', null, ...src.map(([n, url, date]) => h('li', { class: 'small' }, h('a', { href: url, target: '_blank', rel: 'noopener' }, n), ` · ${date}`))) : null));
    parts.push(h('p', { class: 'muted small' }, L('Laws change. Before you travel, check your government’s advice for this country.', 'Las leyes cambian. Antes de viajar, revisa los consejos de tu gobierno para este país.')));
    el.replaceChildren(...parts.filter((x): x is HTMLElement => !!x));
  }

  private row(s: Subject, iso: string, note?: [string, string]): HTMLElement {
    const a = answer(iso, s.id)!, d = despite(a);
    const b = h('button', { type: 'button', class: 'customs-row', 'data-subject': s.id, title: L('See it on the map', 'Verlo en el mapa') }, h('span', { class: 'customs-ic' }, s.icon),
      h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, tx(s.name)),
        h('span', { class: 'customs-level' }, h('i', { style: { background: d ? `repeating-linear-gradient(135deg, ${colorOf(s, a)} 0 4px, ${COLOR[d]} 4px 7px)` : colorOf(s, a) } }), answerText(s, a)),
        note ? h('span', { class: 'customs-note' }, two(note)) : null));
    b.addEventListener('click', () => void this.show(s.id));
    return b;
  }
}
export const subjectName = (id: string) => tx(subject(id).name);
