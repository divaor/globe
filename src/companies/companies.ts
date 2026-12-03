// Companies of the world (v0.64.0): the lists (public/data/companies) and the words about a company: its sector,
// who owns it, how far it reaches, when it was founded, and its card. The map filter is layers/packs/companies.ts;
// the quizzes are in learn/learn.ts, their questions in logic.ts.
// Two files: companies.json, the world's best known and every company above them, comes first; more.json, each
// country's own best known, follows in the background and joins the same lists (onCompaniesMore says when).
import { loadJSON } from '../data/store';
import { L, Lc, tx, nm as nameIn, fmtCompact, fmtNumber } from '../app/i18n';
import { h } from '../ui/dom';
import type { InfoRow } from '../layers/types';
import { wikiOf, portrait, portraitFile, type CardFn } from '../lives/born';
import { join, emptyData, chainOf, topOf, groupOf, type CoData, type CoFile, type Company, type Own, type Reach } from './logic';

export type { Company, CoData, CoPlace } from './logic';

/** The sectors: icon, colour on the map, name. */
export const SECTOR: Record<string, { icon: string; color: string; name: { en: string; es: string } }> = {
  finance: { icon: '🏦', color: '#2b8a3e', name: { en: 'Banks and finance', es: 'Bancos y finanzas' } },
  tech: { icon: '💻', color: '#1c7ed6', name: { en: 'Technology and telecoms', es: 'Tecnología y telecomunicaciones' } },
  media: { icon: '🎬', color: '#ae3ec9', name: { en: 'Media and entertainment', es: 'Medios y entretenimiento' } },
  vehicles: { icon: '🚗', color: '#f08c00', name: { en: 'Vehicles and aerospace', es: 'Vehículos y aeroespacial' } },
  transport: { icon: '✈️', color: '#1098ad', name: { en: 'Transport and travel', es: 'Transporte y viajes' } },
  energy: { icon: '⛽', color: '#e8590c', name: { en: 'Energy and mining', es: 'Energía y minería' } },
  industry: { icon: '🏭', color: '#9c6644', name: { en: 'Industry and construction', es: 'Industria y construcción' } },
  consumer: { icon: '🛍️', color: '#e64980', name: { en: 'Shops and consumer goods', es: 'Comercio y bienes de consumo' } },
  food: { icon: '🍔', color: '#f2b705', name: { en: 'Food and drink', es: 'Alimentos y bebidas' } },
  health: { icon: '💊', color: '#12b886', name: { en: 'Health and pharma', es: 'Salud y farmacéuticas' } },
  services: { icon: '💼', color: '#5c7cfa', name: { en: 'Business services', es: 'Servicios a empresas' } },
  other: { icon: '🏢', color: '#868e96', name: { en: 'Other', es: 'Otros' } },
};
/** Who owns it. */
export const OWN: Record<Own, { icon: string; color: string; name: { en: string; es: string } }> = {
  listed: { icon: '📈', color: '#1c7ed6', name: { en: 'Listed on a stock exchange', es: 'Cotiza en bolsa' } },
  private: { icon: '🔒', color: '#f08c00', name: { en: 'Privately held', es: 'De capital privado' } },
  state: { icon: '🏛️', color: '#e03131', name: { en: 'State-owned', es: 'Estatal' } },
  coop: { icon: '🤝', color: '#2f9e44', name: { en: 'Co-operative or mutual', es: 'Cooperativa o mutual' } },
  group: { icon: '🧩', color: '#ae3ec9', name: { en: 'Part of a group', es: 'Parte de un grupo' } },
};
/** How far it reaches (an estimate: see scripts/data/companies/README.md). */
export const REACH: Record<Reach, { icon: string; color: string; name: { en: string; es: string } }> = {
  global: { icon: '🌍', color: '#e03131', name: { en: 'Worldwide', es: 'Mundial' } },
  international: { icon: '✈️', color: '#f08c00', name: { en: 'International', es: 'Internacional' } },
  regional: { icon: '🗺️', color: '#f2b705', name: { en: 'Regional (a few countries)', es: 'Regional (unos pocos países)' } },
  national: { icon: '🏳️', color: '#1c7ed6', name: { en: 'National', es: 'Nacional' } },
  local: { icon: '📍', color: '#12b886', name: { en: 'Local', es: 'Local' } },
};
/** When it was founded. */
export const PERIOD: Record<string, { color: string; name: { en: string; es: string } }> = {
  old: { color: '#862e9c', name: { en: 'Before 1800', es: 'Antes de 1800' } },
  '1800s': { color: '#c2255c', name: { en: '1800–1899', es: '1800–1899' } },
  early: { color: '#e8590c', name: { en: '1900–1945', es: '1900–1945' } },
  postwar: { color: '#f2b705', name: { en: '1946–1979', es: '1946–1979' } },
  late: { color: '#12b886', name: { en: '1980–1999', es: '1980–1999' } },
  new: { color: '#1c7ed6', name: { en: 'Since 2000', es: 'Desde 2000' } },
};

export const sectorName = (s: string) => tx((SECTOR[s] ?? SECTOR.other).name);
export const ownName = (o: Own) => tx(OWN[o].name);
export const reachName = (r: Reach) => tx(REACH[r].name);
export const nm = (x: { name: [string, string] }) => nameIn(x.name[0], x.name[1]);
/** "German automobile manufacturer", or its sector when Wikidata says nothing. */
export const what = (c: Company) => { const w = nameIn(c.what[0], c.what[1]); return w ? w.charAt(0).toUpperCase() + w.slice(1) : sectorName(c.sector); };
/** "1886", "about 1700". */
export const foundedText = (c: Company) => (c.founded == null ? '' : c.approx ? L('about {0}', 'hacia {0}', c.founded) : String(c.founded));

let data: Promise<CoData | null> | null = null;
let all: Promise<CoData | null> | null = null;
const joined = new Set<(d: CoData) => void>();
/** The first file: the world's best known and every company above them. The second follows in the background. */
export function loadCompanies(): Promise<CoData | null> {
  data ??= loadJSON<CoFile>('companies/companies.json').then((f) => { const d = emptyData(); join(d, f); return d; }).catch(() => { data = null; return null; });
  return data;
}
/** Both files: each country's own best known join the lists. */
export function loadCompaniesAll(): Promise<CoData | null> {
  all ??= loadCompanies().then(async (d) => {
    if (!d) { all = null; return null; }
    try { join(d, await loadJSON<CoFile>('companies/more.json')); for (const f of joined) f(d); } catch { all = null; }
    return d;
  });
  return all;
}
/** Told when the second file's companies have joined. */
export function onCompaniesMore(f: (d: CoData) => void) { joined.add(f); }

/** A picture of it from Wikidata (P18: its headquarters, a shop, a product), never a logo. */
const LOGO = /logo|wordmark|emblem|icon|\.svg$/i;
export function picture(c: Company): Promise<string | null> {
  return portrait(c.id).then(async (url) => { const f = await portraitFile(c.id); return url && f && !LOGO.test(f) ? url : null; });
}

export interface CompanyLinks {
  /** A country's name in the reader's language. */
  country: (id: string) => string;
  /** Opens another company's card (its owner, a subsidiary). */
  open: (c: Company) => void;
  /** Shows a company and its group on the map (lines to its owners and subsidiaries). */
  focus: (c: Company | null, el: HTMLElement | null) => void;
  /** A line under the picture with its licence and author. */
  credit?: (file: string | null) => HTMLElement | null;
}

/** Owners in a few words: "Government of Norway (67%)". */
const ownerText = (o: { name: [string, string]; share: number | null }) => `${nameIn(o.name[0], o.name[1])}${o.share != null && o.share > 0 && o.share <= 1 ? ` (${fmtNumber(Math.round(o.share * 1000) / 10, o.share * 100 < 10 ? 1 : 0)} %)` : ''}`;

/** A company's card: where it is based, when it was founded, its sector, who owns it and what it owns. */
export function companyCard(card: CardFn, c: Company, x: CompanyLinks) {
  const s = SECTOR[c.sector] ?? SECTOR.other;
  const where = c.place.exact ? `${nm(c.place)}, ${x.country(c.country)}` : x.country(c.country);
  const rows: InfoRow[] = [{ label: L('Based in', 'Con sede en'), value: where, icon: '📍' }];
  if (c.founded != null) rows.push({ label: Lc('a company', 'Founded', 'Fundada'), value: foundedText(c), icon: '🗓️' });
  const ind = nameIn(c.industry[0], c.industry[1]);
  rows.push({ label: L('Sector', 'Sector'), value: ind && ind.toLowerCase() !== sectorName(c.sector).toLowerCase() ? `${sectorName(c.sector)} · ${ind}` : sectorName(c.sector), icon: s.icon });
  const top = topOf(c);
  // Its own owner here (SEAT: part of the Volkswagen Group); the whole chain up to the top is listed under the card.
  const own = c.own === 'group' && c.parent ? L('Part of {0}', 'Parte de {0}', nm(c.parent)) : ownName(c.own);
  rows.push({ label: L('Ownership', 'Propiedad'), value: c.own !== 'group' && c.parent ? `${own} · ${L('part of {0}', 'parte de {0}', nm(c.parent))}` : own, icon: OWN[c.own].icon });
  const others = c.owners.filter((o) => o.id !== c.parentId);
  if (others.length) rows.push({ label: L('Owned by', 'Sus dueños'), value: others.slice(0, 3).map(ownerText).join(' · '), icon: '🔑' });
  rows.push({ label: L('Reach (estimated)', 'Alcance (estimado)'), value: reachName(c.reach), icon: REACH[c.reach].icon });
  if (c.staff) rows.push({ label: L('Employees', 'Empleados'), value: fmtCompact(c.staff), icon: '👥' });
  if (c.subsAll) rows.push({ label: L('Subsidiaries', 'Filiales'), value: c.kids.length ? L('{0} on Wikidata, {1} on the map', '{0} en Wikidata, {1} en el mapa', fmtNumber(c.subsAll), fmtNumber(groupOf(c).length)) : L('{0} on Wikidata', '{0} en Wikidata', fmtNumber(c.subsAll)), icon: '🏢' });

  // Its owners above it and the companies it owns, each a tap away.
  const extra = h('div', { class: 'co-group', 'data-company': c.id });
  const chain = chainOf(c);
  if (chain.length) {
    extra.append(h('div', { class: 'co-sec muted small' }, L('Belongs to', 'Pertenece a')));
    extra.append(list(chain, x, (o) => (o === top && chain.length > 1 ? L('At the top of the group', 'A la cabeza del grupo') : null)));
  }
  if (c.kids.length) {
    const kids = c.kids.slice().sort((a, b) => b.sl - a.sl);
    extra.append(h('div', { class: 'co-sec muted small' }, L('{0, plural, one {Owns # company on the map} other {Owns # companies on the map}}', '{0, plural, one {Es dueña de # empresa del mapa} other {Es dueña de # empresas del mapa}}', kids.length)));
    extra.append(list(kids.slice(0, 12), x, () => null));
    if (kids.length > 12) extra.append(h('p', { class: 'muted small' }, L('…and {0} more.', '…y {0} más.', kids.length - 12)));
  }
  const img = picture(c);
  if (x.credit) void img.then(async (u) => { if (!u) return; const el = x.credit!(await portraitFile(c.id)); if (el) extra.prepend(el); });
  const links = [{ label: 'Wikipedia', href: wikiOf(c.id) }];
  card(s.icon, nm(c), [what(c), foundedText(c)].filter(Boolean).join(' · '), rows, links, [], img, extra);
  x.focus(c, extra);
}

/** Companies as rows to tap: icon, name, where and when. */
export function list(cs: Company[], x: Pick<CompanyLinks, 'open' | 'country'>, note: (c: Company) => string | null = () => null): HTMLElement {
  const el = h('div', { class: 'guide-list co-list' });
  for (const c of cs) {
    const row = h('button', { type: 'button', class: 'guide-item', 'data-co': c.id },
      h('span', { class: 'guide-item-ic' }, (SECTOR[c.sector] ?? SECTOR.other).icon),
      h('span', { class: 'guide-item-text' }, h('span', { class: 'guide-item-title' }, nm(c)),
        h('span', { class: 'guide-item-sub' }, [note(c), x.country(c.country), foundedText(c), sectorName(c.sector)].filter(Boolean).join(' · '))));
    row.addEventListener('click', () => x.open(c));
    el.append(row);
  }
  return el;
}
