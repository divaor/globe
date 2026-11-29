// Add-ons (v0.58.0): an item's card (a person, a work, a place of a pack): its picture, dates, era, maker, place,
// words, quote, sound, facts and links, marked Custom. Quizzes, tours, search and Today open it.
import { h, add } from '../ui/dom';
import { L, Lc, appLocale, fmtNumber } from '../app/i18n';
import { clipEl } from '../ui/audio';
import { zoomable } from '../ui/zoom';
import type { Shell } from '../ui/shell';
import type { Addons, Live } from './addons';
import type { Item } from './format';
import { customTag } from './tag';
import { ptx } from './text';

/** A date as the reader writes it: "21 March 1685", "1685", "500 BC". */
export function fmtDate(d: string | undefined): string {
  if (!d) return '';
  const neg = d.startsWith('-');
  const [y, m, day] = (neg ? d.slice(1) : d).split('-').map(Number);
  if (neg) return L('{0} BC', '{0} a. C.', y);
  if (m && day) return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  if (m) return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(appLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return String(y);
}
/** "1685–1750", or the one date. */
export const fmtSpan = (a?: string, b?: string) => (a && b ? `${fmtDate(a)} – ${fmtDate(b)}` : fmtDate(a ?? b));

/** The card's body. */
export function itemEl(addons: Addons, live: Live, it: Item, countryName?: (iso3: string) => string): HTMLElement {
  const name = ptx(it.name);
  const cat = it.cat ? live.cats.get(it.cat) : null;
  const era = addons.eraOf(live, it);
  const by = addons.byName(live, it);
  const pl = it.place ? live.places.get(it.place) : null;
  const img = live.media.url(it.img, 640);
  const clip = live.media.clip(it.audio);
  const facts = Object.entries(it.facts ?? {});
  const wiki = it.wiki ? ptx(it.wiki) : '';
  const lines = [
    fmtSpan(it.date, it.end),
    [cat ? `${cat.icon ?? ''} ${ptx(cat.name)}`.trim() : '', era ? ptx(era.name) : ''].filter(Boolean).join(' · '),
    by ? L('By {0}', 'De {0}', by) : '',
    [pl ? ptx(pl.name) : '', it.country && countryName ? countryName(it.country) : ''].filter(Boolean).join(', '),
  ].filter(Boolean);
  const box = h('div', { class: 'addon-item', 'data-addon-item': it.id });
  add(box,
    h('div', { class: 'addons-head' }, h('span', { class: 'addons-icon big' }, it.icon ?? cat?.icon ?? '📌'),
      h('div', { class: 'addons-title' }, h('strong', null, name, ' ', customTag(addons.name(live))), ...lines.map((l) => h('span', { class: 'muted small' }, l)))),
    img ? h('figure', { class: 'addon-fig' }, zoomable(h('img', { src: img, alt: ptx(live.media.resolve(it.img)?.alt) || name, loading: 'lazy' }) as HTMLImageElement),
      live.media.credit(it.img) ? h('figcaption', { class: 'muted small' }, live.media.credit(it.img)) : null) : null,
    clip ? clipEl(clip, { title: ptx(live.media.resolve(it.audio)?.title) || name, credit: true }) : null,
    it.text ? h('p', null, ptx(it.text)) : null,
    it.quote ? h('blockquote', { class: 'addon-quote' }, ptx(it.quote)) : null,
    it.details ? h('p', { class: 'small' }, ptx(it.details)) : null,
    facts.length ? h('dl', { class: 'addon-facts' }, ...facts.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, typeof v === 'number' ? fmtNumber(v) : v)])) : null,
    it.link || wiki ? h('p', { class: 'small addon-links' },
      it.link ? h('a', { href: it.link, target: '_blank', rel: 'noopener' }, Lc('a link to a page about it', 'Read more', 'Leer más')) : null,
      it.link && wiki ? ' · ' : null,
      wiki ? h('a', { href: `https://${typeof it.wiki === 'object' && (it.wiki as Record<string, string>)[appLocale().slice(0, 2)] ? appLocale().slice(0, 2) : 'en'}.wikipedia.org/wiki/${encodeURIComponent(wiki.replace(/ /g, '_'))}`, target: '_blank', rel: 'noopener' }, 'Wikipedia') : null) : null);
  return box;
}

/** Opens an item's card in a panel (with a button to see it on the map, when it has a place). */
export function openItem(addons: Addons, shell: Shell, live: Live, id: string, o: { countryName?: (iso3: string) => string; fly?: (it: Item) => void } = {}) {
  const it = live.items.get(id);
  if (!it) return;
  const body = itemEl(addons, live, it, o.countryName);
  if (o.fly && (it.at || it.place)) {
    const go = h('button', { type: 'button', class: 'pill sm', 'data-addon-fly': '' }, L('See it on the map', 'Verlo en el mapa'));
    go.addEventListener('click', () => { shell.sheet.close(); o.fly!(it); });
    body.append(h('div', { class: 'tool-actions' }, go));
  }
  addons.record(live, { kind: 'seen', set: 'items', id });
  shell.openPanel('addon-item', ptx(it.name), body);
}
