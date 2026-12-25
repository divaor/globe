// Cards for a work of art and a building (v0.27.0), shown by the map filters, the trails and the travel guide: the
// picture from Wikimedia Commons with its licence and author (read live from Commons), what it is, where it is now,
// and links to its Wikipedia article and to the guide of its city.
import { recordSeen } from '../learn/progress';
import { h } from '../ui/dom';
import { lang, fmtCompact, L, tx } from '../app/i18n';
import type { InfoRow } from '../layers/types';
import { nm, yearText, commons, commonsPage, commonsCredit, wikiOf, kindIcon, KINDS, museumPlace, workWhy, buildingPlace, type Work, type Building, type Museum } from './data';
import { planLink } from '../guide/plan';
import { LC } from '../layers/context';
import { datedCard } from '../ui/card';
import { loadJourneys, journeysLoaded, journeyOf, journeyEl, whereAt, whereText, beginning, placeOf, setFocus, stepYear, probably, type Journey } from './journeys';

export type CardFn = (icon: string, title: string, sub: string, rows: InfoRow[], links?: { label: string; href?: string; onClick?: () => void }[], notes?: string[], image?: Promise<string | null>, extra?: HTMLElement | null) => void;

/** A line under a picture: its licence and author, once Commons answers. */
export function creditEl(file: string | null): HTMLElement | null {
  if (!file) return null;
  const p = h('p', { class: 'card-note art-credit', 'data-credit': file }, h('a', { href: commonsPage(file), target: '_blank', rel: 'noopener' }, L('Picture: Wikimedia Commons', 'Imagen: Wikimedia Commons')));
  void commonsCredit(file).then((c) => {
    if (!c || !p.isConnected) return;
    p.firstChild!.textContent = L('Picture: {0}{1} · Wikimedia Commons', 'Imagen: {0}{1} · Wikimedia Commons', c.licence, c.author ? ` · ${c.author}` : '');
  });
  return p;
}

/** When it was made: from its journey when written by hand (Wikidata's year is at times that of a lost original, or
 * wrong: the Last Judgment as 1600), else Wikidata's. */
function madeYear(w: Work, j: Journey | null): string {
  const m = j?.hand ? j.steps[0] : null;
  return m?.what === 'made' && m.y != null ? stepYear(m) : yearText(w.year);
}

/** A work's card: what it is, where it is now, and its journey; at a date, where it was then, and it follows the date. */
export function workCard(card: CardFn, w: Work, cityName: string | null, openCity: ((city: string) => void) | null, showOnMap?: () => void) {
  // Each masterpiece opened counts once for the Curator badge.
  const got = recordSeen('works', w.id);
  if (got.length) window.atlas?.shell.toast(`${got[0].icon} ${L('New badge: {0}', 'Nueva insignia: {0}', tx(got[0]))}`, 4000);
  let extra: HTMLElement | null = null;
  datedCard(card, (show) => { extra = drawWork(show, w, cityName, openCity, showOnMap); });
  if (!journeysLoaded()) void loadJourneys().then((all) => { if (all.has(w.id) && extra?.isConnected) window.atlas?.shell.card.redraw(); });
}
function drawWork(card: CardFn, w: Work, cityName: string | null, openCity: ((city: string) => void) | null, showOnMap?: () => void): HTMLElement {
  const kind = KINDS.find((k) => k[0] === w.kind)?.[1];
  // Its journey (v0.67.0): drawn on the map while the card is open; the card opens again once it is loaded.
  const j = journeyOf(w.id);
  const when = LC.when();
  const rows: InfoRow[] = [];
  if (w.artist) rows.push({ label: L('By', 'De'), value: nm(w.artist), icon: '🧑‍🎨' });
  const b = beginning(j);
  if (b) rows.push({ label: b.found ? L('Found at', 'Hallada en') : L('Made in', 'Hecha en'), value: `${placeOf(b.step)}${probably(b.step)} · ${b.year}`, icon: b.found ? '🔎' : '🎨' });
  else if (w.year != null) rows.push({ label: L('Made', 'Hecha'), value: yearText(w.year), icon: '📅' });
  if (when != null) { const t = whereText(whereAt(w, j, when), when); if (t) rows.push({ label: L('Then', 'Entonces'), value: t, icon: '🕰️' }); }
  rows.push({ label: L('Now in', 'Hoy en'), value: `${nm(w.museum)}${cityName ? `, ${cityName}` : ''}`, icon: '🏛️' });
  if (kind) rows.push({ label: L('Kind', 'Tipo'), value: tx(kind), icon: kindIcon(w.kind) });
  const links: { label: string; href?: string; onClick?: () => void }[] = [{ label: 'Wikipedia', href: wikiOf(w.id) }];
  if (showOnMap) links.unshift({ label: L('Show on the map', 'Ver en el mapa'), onClick: showOnMap });
  // ☆: its museum into the trip, with this work as the reason to go.
  links.push(planLink(museumPlace(w.museum), workWhy(w)));
  if (openCity) links.push({ label: L('The city’s art guide', 'Guía de arte de la ciudad'), onClick: () => openCity(w.museum.city) });
  const extra = h('div', { class: 'art-work-extra' }, journeyEl(w, j, when, (at) => window.atlas?.app.flyTo(at[0], at[1], Math.max(4, window.atlas.app.renderer.view.zoom))), creditEl(w.img));
  card(kindIcon(w.kind), nm(w), [w.artist ? nm(w.artist) : '', madeYear(w, j)].filter(Boolean).join(' · '), rows, links, [], w.img ? Promise.resolve(commons(w.img, 480)) : undefined, extra);
  setFocus(j ? { kind: 'work', w, el: extra } : null);
  return extra;
}

export function museumCard(card: CardFn, m: Museum, works: Work[], cityName: string | null, openCity: ((city: string) => void) | null, showOnMap?: () => void, openWork?: (w: Work) => void) {
  const rows: InfoRow[] = [];
  if (cityName) rows.push({ label: L('City', 'Ciudad'), value: cityName, icon: '📍' });
  if (m.visitors) rows.push({ label: L('Visitors', 'Visitantes'), value: L('{0} a year', '{0} al año', fmtCompact(m.visitors)), icon: '👥' });
  rows.push({ label: L('Best-known works here', 'Obras más conocidas aquí'), value: String(works.length), icon: '🖼️' });
  const links: { label: string; href?: string; onClick?: () => void }[] = [{ label: 'Wikipedia', href: wikiOf(m.id) }];
  if (showOnMap) links.unshift({ label: L('Show on the map', 'Ver en el mapa'), onClick: showOnMap });
  links.push(planLink(museumPlace(m)));
  if (m.web) links.push({ label: L('Official site', 'Sitio oficial'), href: m.web });
  if (openCity) links.push({ label: L('The city’s art guide', 'Guía de arte de la ciudad'), onClick: () => openCity(m.city) });
  const img = works.find((w) => w.img)?.img ?? null;
  // Its works (v0.67.0): a tap opens one, with its journey; the map draws where each came from.
  const extra = h('div', { class: 'art-museum-extra' }, worksList(works.slice(0, 12), openWork, (w) => {
    const b = beginning(journeyOf(w.id));
    return !b ? '' : b.found ? L('found at {0}, {1}', 'hallada en {0}, {1}', placeOf(b.step), b.year) : L('made in {0}, {1}', 'hecha en {0}, {1}', placeOf(b.step), b.year);
  }), creditEl(img));
  card('🏛️', nm(m), cityName ?? '', rows, links, [], img ? Promise.resolve(commons(img, 480)) : undefined, extra);
  setFocus({ kind: 'museum', m, works, el: extra });
  if (!journeysLoaded()) void loadJourneys().then(() => { if (extra.isConnected) museumCard(card, m, works, cityName, openCity, showOnMap, openWork); });
}

/** A list of works, each a button that opens its card (or plain lines with nowhere to open). */
export function worksList(works: Work[], open: ((w: Work) => void) | undefined, sub: (w: Work) => string): HTMLElement {
  const list = h('div', { class: 'art-works-list' });
  if (works.length) list.append(h('h4', { class: 'art-journey-title' }, L('Among them', 'Entre ellas')));
  for (const w of works) {
    const line = [w.artist ? nm(w.artist) : '', sub(w)].filter(Boolean).join(' · ');
    const b = h(open ? 'button' : 'div', { ...(open ? { type: 'button' } : {}), class: 'art-works-item', 'data-work': w.id },
      h('span', { class: 'art-works-icon', 'aria-hidden': 'true' }, kindIcon(w.kind)), h('span', { class: 'art-works-text' }, h('b', {}, nm(w)), line ? h('small', {}, line) : null));
    if (open) b.addEventListener('click', () => open(w));
    list.append(b);
  }
  return list;
}

export function buildingCard(card: CardFn, b: Building, cityName: string | null, openCity: ((city: string) => void) | null, showOnMap?: () => void) {
  const rows: InfoRow[] = [];
  if (b.architects.length) rows.push({ label: b.architects.length > 1 ? L('Architects', 'Arquitectos') : L('Architect', 'Arquitecto'), value: b.architects.map(nm).join(', '), icon: '📐' });
  if (b.style) rows.push({ label: L('Style', 'Estilo'), value: nm(b.style), icon: '🏛️' });
  if (b.year != null) rows.push({ label: L('Built', 'Construido'), value: yearText(b.year), icon: '📅' });
  if (cityName) rows.push({ label: L('City', 'Ciudad'), value: cityName, icon: '📍' });
  const links: { label: string; href?: string; onClick?: () => void }[] = [{ label: 'Wikipedia', href: wikiOf(b.id) }];
  if (showOnMap) links.unshift({ label: L('Show on the map', 'Ver en el mapa'), onClick: showOnMap });
  links.push(planLink(buildingPlace(b)));
  if (openCity && b.city) links.push({ label: L('The city’s guide', 'Guía de la ciudad'), onClick: () => openCity(b.city!) });
  card('🏛️', nm(b), [b.style ? nm(b.style) : '', yearText(b.year)].filter(Boolean).join(' · '), rows, links, [], b.img ? Promise.resolve(commons(b.img, 480)) : undefined, creditEl(b.img));
}
