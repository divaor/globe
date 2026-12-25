// Customs of the world (v0.95.0), Explore → Customs of the world: the subjects by theme, each shown on the map with a tap,
// and a page for every country: what to know first (the laws on top), then what is usual, accepted, frowned upon or against
// the law there, theme by theme, with its sources. The travel guide's Customs tab shows the same page for a city's country.
import { ChevronLeft, HandHeart, Map as MapIcon } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import { englishNote, h, icon } from '../ui/dom';
import { flagEmoji, L, lang, tx } from '../app/i18n';
import { answer, answersOf, answerText, colorOf, countries, despite, COLOR, loadCountry, loadCustoms, subject, two, type Kind } from './data';
import { chosen, customsLayer, hooks, LAYER } from './layer';
import { SUBJECTS, THEMES, type Subject } from './subjects';
import { WORDS } from './words';
import type { I18nText } from '../layers/types';

const SHEET = 'customs';
const KINDS: Record<Kind, I18nText> = {
  law: { en: 'The law', es: 'La ley' }, dont: { en: 'Better not', es: 'Mejor no' }, do: { en: 'Do', es: 'Haz', ctx: 'advice to a visitor: a thing to do' }, odd: { en: 'May surprise you', es: 'Puede sorprenderte' },
};

export class Customs {
  private body: HTMLElement | null = null;
  private iso: string | null = null;
  private insetSet = false;
  /** Tests read this. */
  get info() { return { open: this.isOpen, country: this.iso, subject: this.app.isActive(LAYER) ? chosen(this.app.instance(LAYER)).id : null, countries: countries().length }; }
  get isOpen() { return !!this.body; }

  constructor(private app: App, private shell: Shell) {
    app.register([customsLayer]);
    hooks.open = (iso) => void this.open(iso);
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

  async open(iso?: string) {
    const body = h('div', { class: 'customs' });
    this.body = body; this.iso = iso ?? null;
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

  private page(iso: string | null) { this.iso = iso; this.render(); if (this.body) (this.body.closest('.sheet-body') ?? this.body).scrollTop = 0; if (iso) this.app.flyToCountry(iso); }
  private countryName(iso: string) { return this.app.data.name(iso, lang()); }

  private render() {
    const body = this.body;
    if (!body) return;
    if (this.iso) {
      const iso = this.iso, back = h('button', { type: 'button', class: 'pill sm', 'data-customs': 'back' }, icon(ChevronLeft, 15), L('All the subjects', 'Todos los temas'));
      back.addEventListener('click', () => this.page(null));
      const content = h('div', { class: 'customs-page' });
      body.replaceChildren(h('div', { class: 'customs-top' }, back), h('h3', { class: 'customs-title', 'data-customs-country': iso }, `${flagEmoji(this.app.data.meta[iso]?.a2)} ${this.countryName(iso)}`), content);
      void this.country(content, iso);
      return;
    }
    const pick = h('select', { class: 'select', 'data-customs': 'pick', 'aria-label': L('Choose a country', 'Elige un país') }, h('option', { value: '' }, L('Choose a country…', 'Elige un país…')),
      ...countries().map((c) => [c, this.countryName(c)]).sort((a, b) => a[1].localeCompare(b[1], lang())).map(([c, n]) => h('option', { value: c }, `${flagEmoji(this.app.data.meta[c]?.a2)} ${n}`)));
    pick.addEventListener('change', () => { if (pick.value) this.page(pick.value); });
    body.replaceChildren(
      h('p', null, L('What is normal in one place can surprise, offend or even be a crime in another. Choose a country, or tap one on the map, for what to know there. Or tap a subject to see it across the world.', 'Lo que es normal en un lugar puede sorprender, ofender o hasta ser un delito en otro. Elige un país, o tócalo en el mapa, para saber qué conviene conocer allí. O toca un tema para verlo en todo el mundo.')),
      pick,
      ...THEMES.map((th) => h('section', { class: 'customs-theme' }, h('h3', { class: 'sec-title' }, `${th.icon} ${tx(th.name)}`),
        h('div', { class: 'customs-list' }, ...SUBJECTS.filter((s) => s.theme === th.id).map((s) => {
          const b = h('button', { type: 'button', class: 'customs-row', 'data-subject': s.id }, h('span', { class: 'customs-ic' }, s.icon), h('span', { class: 'customs-main' }, h('span', { class: 'customs-name' }, tx(s.name)), h('span', { class: 'customs-note' }, tx(s.what))), icon(MapIcon, 16));
          b.addEventListener('click', () => void this.show(s.id));
          return b;
        })))));
  }

  /** The travel guide's tab: the page of a city's country. */
  async tab(el: HTMLElement, iso: string) {
    await loadCustoms().catch(() => {});
    await this.country(el, iso);
  }

  /** A country's page: what to know, then every subject by theme, then who does it differently and the sources. */
  private async country(el: HTMLElement, iso: string) {
    const all = answersOf(iso);
    if (!all) { el.replaceChildren(h('p', { class: 'muted' }, L('We have nothing about its customs yet.', 'Todavía no tenemos nada sobre sus costumbres.'))); return; }
    el.replaceChildren(h('p', { class: 'muted small' }, L('Loading…', 'Cargando…')));
    const c = await loadCountry(iso);
    if (!el.isConnected || (el.classList.contains('customs-page') && this.iso !== iso)) return;
    const parts: (HTMLElement | null)[] = [englishNote()];
    if (c?.know.length) {
      parts.push(h('h3', { class: 'sec-title' }, L('Good to know', 'Conviene saber')), h('ul', { class: 'customs-know' }, ...c.know.map(([k, ic, en, es]) =>
        h('li', { class: `customs-know-${k}` }, h('span', { class: 'customs-ic' }, ic), h('span', { class: 'customs-main' }, h('span', { class: 'customs-kind' }, tx(KINDS[k])), h('span', null, two([en, es])))))));
    }
    for (const th of THEMES) {
      const rows = SUBJECTS.filter((s) => s.theme === th.id && all[s.id]).map((s) => this.row(s, iso, c?.notes[s.id]));
      if (rows.length) parts.push(h('h3', { class: 'sec-title' }, `${th.icon} ${tx(th.name)}`), h('div', { class: 'customs-list' }, ...rows));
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
