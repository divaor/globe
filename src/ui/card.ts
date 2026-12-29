// Country card: flag, name, key facts and the values of every active filter. With a filter on, a
// tapped country first gets a compact strip (flag, name, the filters' values) so you can tap from
// country to country with the map in view; the flag or name opens the full panel.
import { X, Navigation, ExternalLink, ChevronUp, ChevronDown } from 'lucide';
import { h, icon, clear, add } from './dom';
import { t, tx, fmtCompact, fmtMoney, flagEmoji, subregion, L, dataLang, nm, wikiSearch } from '../app/i18n';
import type { App } from '../app/app';
import type { InfoRow } from '../layers/types';
import { dataUrl } from '../data/store';
import { zoomable } from './zoom';

export type CardLink = { label: string; href?: string; onClick?: () => void };
/** A card on screen (showCustom), to change where it stands: what is being dragged in it keeps hold of the finger. */
export interface CardHandle { readonly shown: boolean; set: (sub: string, links: CardLink[]) => void }
/** Opens a card, with what showCustom takes: a tap's or a search hit's `card`. */
export type ShowCard = (...a: Parameters<CountryCard['showCustom']>) => void;

/**
 * Opens a card whose content depends on the Time machine's date through `open`, and draws it again at each new date.
 * `map`: it tells something of the date's border map (who ruled), which may still have to load.
 */
export function datedCard(open: ShowCard, draw: (show: ShowCard) => void, map = false) {
  const card = window.atlas?.shell.card;
  if (!card) { draw(open); return; }
  let show = open;
  card.dated(() => { draw(show); show = (...a) => card.showAgain(...a); return true; }, map);
}

export class CountryCard {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private pickRows: { title: string; rows: InfoRow[] }[] = [];
  extraRows: ((id: string) => InfoRow[] | null)[] = [];
  /** Set by the country-facts pack: newer population and GDP figures than Natural Earth's. */
  factsProvider = false;
  /** Extra buttons from tools (compare, visited...). */
  actions: ((id: string) => HTMLElement | null)[] = [];
  /** The full panel was asked for (from the compact strip); a new country starts compact again. */
  private expanded = false;
  /** How to draw the open card again at another date (dated), until another card takes its place. */
  private again: { draw: () => boolean; map: boolean } | null = null;
  private drawing = false;
  /** The open card's picture, kept when the card is drawn again: loading it anew would make it blink. */
  private picture: { el: HTMLElement; img: HTMLImageElement } | null = null;

  constructor(private app: App, root: HTMLElement) {
    this.body = h('div', { class: 'card-body' });
    const close = h('button', { type: 'button', class: 'icon-btn card-close', title: t('close'), 'aria-label': t('close') }, icon(X, 18));
    // Hidden here too: in Time travel nothing is selected, so deselecting alone left the card open.
    close.addEventListener('click', () => { this.hide(); app.select(null); });
    this.el = h('aside', { class: 'country-card glass', hidden: true, 'aria-live': 'polite' }, close, this.body);
    root.append(this.el);
    app.on('select', () => { this.expanded = false; if (!this.drawing) this.again = null; this.render(); });
    app.on('layers', () => this.render());
    app.on('lang', () => this.render());
  }

  setPicks(p: { title: string; rows: InfoRow[] }[]) { this.pickRows = p; }

  hide() {
    // A clip started from the card goes on (music, an animal's call): the small player in the top bar stops it.
    if (!this.drawing) this.again = null;
    this.el.hidden = true;
    this.setCompact(false);
  }

  private setCompact(on: boolean) {
    this.el.classList.toggle('compact', on);
    document.documentElement.classList.toggle('has-cc', on && !this.el.hidden);
    if (on) requestAnimationFrame(() => document.documentElement.style.setProperty('--cc-h', `${this.el.offsetHeight}px`));
  }

  /**
   * A card that depends on the Time machine's date (v0.88.2): `draw` opens it (false: there is nothing to show), and is
   * called again at each new date while the card is open (then/machine.ts). `map`: it needs the date's border map.
   */
  dated(draw: () => boolean, map: boolean): boolean {
    this.picture = null;
    this.again = this.paint(draw) ? { draw, map } : null;
    return !!this.again;
  }
  /** Whether the open card tells something of the date's border map. */
  get ofMap(): boolean { return !!this.again?.map; }
  /** Draws a card of the date again, scrolled where it was; false when the open card is not one. */
  redraw(): boolean {
    if (!this.again) return false;
    const top = this.el.scrollTop;
    // Said once, when it opened: the time bar says the dates as they go by.
    this.el.setAttribute('aria-live', 'off');
    this.paint(this.again.draw);
    this.el.scrollTop = top;
    return true;
  }
  /** Shows a card in place of the one drawn at the date before (which may have been today's country). */
  showAgain(...a: Parameters<CountryCard['showCustom']>) {
    if (this.app.selection) this.app.select(null);
    this.showCustom(...a);
  }
  private paint(draw: () => boolean): boolean {
    this.drawing = true;
    try { return draw(); } finally { this.drawing = false; }
  }
  /** Another card takes the place of the open one. */
  private fresh() {
    if (this.drawing) return;
    this.again = this.picture = null;
    this.el.setAttribute('aria-live', 'polite');
  }

  /** Shows arbitrary content (historical polities, battles, quiz feedback...) in the card; `notes` are paragraphs under the rows. */
  showCustom(iconText: string, title: string, sub: string, rows: InfoRow[], links: CardLink[] = [], notes: string[] = [], image?: Promise<string | null>, extra?: HTMLElement | null): CardHandle {
    this.fresh();
    clear(this.body);
    // A picture (from Wikipedia) appears on top once it has loaded, if the card is still open.
    if (!image) this.picture = null;
    else {
      if (!this.picture) {
        const img = h('img', { class: 'card-img', alt: '', hidden: true }) as HTMLImageElement;
        img.addEventListener('load', () => { img.hidden = false; });
        this.picture = { img, el: zoomable(img) };
      }
      const { img } = this.picture;
      void image.then((src) => { if (src && img.isConnected && img.getAttribute('src') !== src) img.src = src; });
    }
    const subEl = h('div', { class: 'card-sub' }, sub), actions = h('div', { class: 'card-actions' });
    let labels = '';
    const fill = (list: CardLink[]) => {
      const now = list.map((l) => l.label).join('\n');
      actions.hidden = !list.length;
      if (now === labels) return;
      labels = now;
      actions.replaceChildren(...list.map((l) => {
        const el = l.href ? h('a', { class: 'pill', href: l.href, target: '_blank', rel: 'noopener' }, icon(ExternalLink, 16), l.label)
          : h('button', { type: 'button', class: 'pill' }, l.label);
        if (l.onClick) el.addEventListener('click', l.onClick);
        return el;
      }));
    };
    fill(links);
    add(this.body,
      this.picture?.el ?? null,
      h('div', { class: 'card-head' }, h('span', { class: 'flag-emoji' }, iconText), h('div', null, h('div', { class: 'card-title' }, title), subEl)),
      rowsEl(rows),
      extra ?? null,
      ...notes.map((n) => h('p', { class: 'card-note' }, n)),
      actions);
    this.el.hidden = false;
    this.setCompact(false);
    const card = this.el;
    return {
      get shown() { return subEl.isConnected && !card.hidden; },
      set(text, list) { if (subEl.textContent !== text) subEl.textContent = text; fill(list); },
    };
  }

  render() {
    if (this.app.mode) return;
    const id = this.app.selection;
    if (!id) { this.hide(); return; }
    const m = this.app.data.meta[id];
    if (!m) { this.hide(); return; }
    clear(this.body);
    const name = nm(m.n, m.es);
    const flagCode = (m.a2 || '').toLowerCase();
    const flag = flagCode
      ? h('img', { class: 'flag', src: dataUrl(`../flags/${flagCode}.svg`), alt: '', width: 48, height: 36, onerror: (e: Event) => { (e.target as HTMLElement).replaceWith(h('span', { class: 'flag-emoji' }, flagEmoji(m.a2))); } })
      : h('span', { class: 'flag-emoji' }, '🏳️');

    // The active filters' values for this country (top filter first) and what lies under the tap.
    const filterInfo: InfoRow[] = [];
    for (const inst of [...this.app.layers].reverse()) {
      if (!inst.ready || !inst.def.info) continue;
      const r = inst.def.info(id, inst, this.app.lang);
      if (!r?.length) continue;
      for (const row of r) filterInfo.push({ ...row, icon: row.icon ?? inst.def.icon });
    }
    const pickInfo = this.pickRows.flatMap((p) => p.rows);
    // Political map alone has nothing filter-specific to show: the full panel stays the default then.
    const filterOn = this.app.layers.some((l) => l.ready && !l.def.hidden && l.def.id !== 'political' && (l.def.info || l.def.pick));
    if (filterOn && !this.expanded && filterInfo.length + pickInfo.length > 0) {
      this.renderCompact(name, flag, [...pickInfo, ...filterInfo]);
      return;
    }

    const capital = this.app.data.cities.find((c) => c.country === id && c.capital === 2 && !(c.flags & 4));
    const rows: InfoRow[] = [];
    if (capital) rows.push({ label: t('capital'), value: nm(capital.name, capital.es), icon: '🏛️' });
    if (m.pop && !this.factsProvider) rows.push({ label: t('population'), value: fmtCompact(m.pop), icon: '👥' });
    if (m.gdp && m.pop && !this.factsProvider) rows.push({ label: t('gdpPerCapita'), value: fmtMoney((m.gdp * 1e6) / m.pop), icon: '💰' });
    rows.push({ label: t('continent'), value: t(`cont.${m.ct}`), icon: '🌍' });
    if (m.type && /dependency|indeterminate|disputed|lease/i.test(m.type) && m.sov && m.sov !== m.n) rows.push({ label: t('sovereign'), value: m.sov, icon: '🔗' });
    for (const fn of this.extraRows) { const r = fn(id); if (r) rows.push(...r); }

    const shown = new Set(filterInfo.map((r) => r.label));
    const keep = rows.filter((r) => !shown.has(r.label));
    rows.length = 0; rows.push(...keep);

    const wiki = wikiSearch(name);
    const fly = h('button', { type: 'button', class: 'pill' }, icon(Navigation, 16), t('flyTo'));
    fly.addEventListener('click', () => this.app.flyToCountry(id));
    const actions = h('div', { class: 'card-actions' }, fly,
      h('a', { class: 'pill', href: wiki, target: '_blank', rel: 'noopener' }, icon(ExternalLink, 16), t('wikipedia')));
    for (const a of this.actions) { const el = a(id); if (el) actions.append(el); }
    let less: HTMLElement | null = null;
    if (filterOn) {
      less = h('button', { type: 'button', class: 'icon-btn card-less', title: t('showLess'), 'aria-label': t('showLess') }, icon(ChevronDown, 18));
      less.addEventListener('click', () => { this.expanded = false; this.render(); });
    }

    add(this.body,
      less,
      h('div', { class: 'card-head' }, flag, h('div', null, h('div', { class: 'card-title' }, name), h('div', { class: 'card-sub' }, `${t(`cont.${m.ct}`)} · ${subregion(m.sr)}`))),
      filterInfo.length ? rowsEl(filterInfo, 'filter-rows') : null,
      pickInfo.length ? rowsEl(pickInfo, 'pick-rows') : null,
      rowsEl(rows),
      actions,
    );
    this.el.hidden = false;
    this.setCompact(false);
  }

  /** One strip: flag and name (both open the full panel) with up to three filter values. */
  private renderCompact(name: string, flag: HTMLElement, rows: InfoRow[]) {
    this.showStrip(flag, name, rows, () => { this.expanded = true; this.render(); });
  }

  /** A strip at the bottom: its sign and title, up to three rows; a tap on any of them calls `open` (the full card). */
  showStrip(lead: HTMLElement, name: string, rows: InfoRow[], open: () => void) {
    this.fresh();
    clear(this.body);
    const label = `${t('showAll')}: ${name}`;
    const flagBtn = h('button', { type: 'button', class: 'cc-flag', title: label, 'aria-label': label }, lead);
    flagBtn.addEventListener('click', open);
    const title = h('button', { type: 'button', class: 'cc-title', title: label }, name);
    title.addEventListener('click', open);
    const more = h('button', { type: 'button', class: 'icon-btn cc-more', title: label, 'aria-label': label }, icon(ChevronUp, 18));
    more.addEventListener('click', open);
    add(this.body,
      flagBtn,
      h('div', { class: 'cc-main' }, title,
        rows.slice(0, 3).map((r) => h('div', { class: 'cc-row' },
          h('span', { class: 'cc-label' }, `${r.icon ? r.icon + ' ' : ''}${r.label}`),
          h('span', { class: 'cc-value' }, r.value)))),
      more);
    this.el.hidden = false;
    this.setCompact(true);
  }
}

/**
 * A row of a card (v0.113.0): a short value at the end of its label's line; one that doesn't fit there goes under the
 * label, across the card (main.css does that); a sentence reads as text, not in bold.
 */
function rowEl(r: InfoRow): HTMLElement {
  return h('div', { class: 'row' }, h('span', { class: 'row-icon' }, r.icon ?? '•'), h('span', { class: 'row-label' }, r.label),
    h('span', { class: `row-value${r.value.length > 40 ? ' text' : ''}` }, r.value), ...(r.more ?? []).map((x) => h('span', { class: 'row-more' }, x)));
}
/** The rows of a card, with a line between them when some take more than one. */
function rowsEl(rows: InfoRow[], cls = ''): HTMLElement {
  const tall = rows.some((r) => r.more?.length || r.label.length + r.value.length > 40);
  return h('div', { class: `rows${cls ? ` ${cls}` : ''}${tall ? ' lined' : ''}` }, rows.map(rowEl));
}

export { tx };
