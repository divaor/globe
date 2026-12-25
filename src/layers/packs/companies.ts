// Companies of the world (v0.64.0): where more than 10,000 companies are based, from Wikidata (public/data/companies):
// the world's best known first, each country's own after them, in the background. A dot is a town with companies
// based there, coloured by its best-known company's sector (or who owns it, how far it reaches, when it was founded)
// and bigger the more companies; a tap lists them. A company's card draws lines to the companies that own it and to
// those it owns.
import { fmtCompact, L, lower, tx } from '../../app/i18n';
import { h } from '../../ui/dom';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { Shell } from '../../ui/shell';
import type { LayerDef, LayerHit, LayerInstance, LayerTapUi, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { loadCompanies, loadCompaniesAll, onCompaniesMore, companyCard, list, nm, what, foundedText, sectorName, SECTOR, OWN, REACH, PERIOD, type CoData, type CoPlace, type Company, type CompanyLinks } from '../../companies/companies';
import { SECTORS, OWNS, REACHES, PERIODS, periodOf, chainOf, groupOf, type Own, type Reach } from '../../companies/logic';
import { creditEl } from '../../artguide/cards';
import { regionAt, regionType, regionName } from '../../engine/regions';
import { begunBy, dateText, thenKey, thenYear } from '../../then/filters';

let APP: App | null = null;
let SHELL: Shell | null = null;
let data: CoData | null = null;
/** The company whose card is open: lines to its owners and subsidiaries while the card shows it. */
let focus: { c: Company; el: HTMLElement } | null = null;

/** What the cards link to. */
export function companyLinks(): CompanyLinks {
  return {
    country: (id) => APP?.data.name(id, APP.lang) ?? id,
    open: (c) => { SHELL?.sheet.close(); openCompany(c); },
    focus: (c, el) => { focus = c && el ? { c, el } : null; LC.requestRender(); },
    credit: creditEl,
  };
}
/** A company's card, on the map: the globe turns to it. */
export function openCompany(c: Company) {
  if (!SHELL) return;
  void companyCard((...a) => SHELL!.card.showCustom(...a), c, companyLinks());
  APP?.flyTo(c.place.at[0], c.place.at[1], Math.max(3, Math.min(APP.renderer.view.zoom, 6)));
}

const colourOf = (c: Company, by: string): string =>
  by === 'own' ? OWN[c.own].color : by === 'reach' ? REACH[c.reach].color : by === 'founded' ? (PERIOD[periodOf(c.founded) ?? ''] ?? { color: '#868e96' }).color : (SECTOR[c.sector] ?? SECTOR.other).color;

let memo: { key: string; places: Map<CoPlace, Company[]>; dots: Dot[] } | null = null;
/** The places on the map with the filter's options: each with its companies, the best known first. */
function shown(inst: LayerInstance): Map<CoPlace, Company[]> {
  const sector = String(inst.options.sector ?? 'all'), own = String(inst.options.own ?? 'all'), reach = String(inst.options.reach ?? 'all');
  // At a past date (the Time machine): the companies founded by then.
  const when = thenYear();
  const key = `${sector}|${own}|${reach}|${data?.version ?? 0}|${thenKey(when)}`;
  if (memo?.key === key) return memo.places;
  const places = new Map<CoPlace, Company[]>();
  for (const c of data?.companies ?? []) {
    if (sector !== 'all' && c.sector !== sector) continue;
    if (own !== 'all' && c.own !== own) continue;
    if (reach !== 'all' && c.reach !== reach) continue;
    if (!begunBy(c.founded, when)) continue;
    (places.get(c.place) ?? places.set(c.place, []).get(c.place)!).push(c);
  }
  memo = { key, places, dots: [...places] };
  return places;
}
/** Zoomed out, only the places of the very best known; more as the map comes closer. */
const least = (z: number) => (z < 1.8 ? 70 : z < 2.6 ? 50 : z < 3.6 ? 35 : z < 4.8 ? 22 : z < 6 ? 12 : 0);
const radius = (n: number, z: number) => Math.min(13, (2.6 + Math.sqrt(n) * 1.3) * Math.min(1.5, 0.85 + z * 0.07));
const APART = 9;
type Dot = [CoPlace, Company[]];
function dots(rc: RenderCtx, inst: LayerInstance): Placed<Dot>[] {
  const min = least(rc.webZoom);
  shown(inst);
  return crowdOf<Dot>(inst, APART).place(rc, () => memo!.dots.filter((d) => d[1][0].sl >= min),
    (d) => d[0].at, (d) => radius(d[1].length, rc.webZoom), (d) => 1 + d[1][0].sl, memo!.key);
}

/** Lines from the open card's company to the companies that own it (solid) and those it owns (dashed). */
function drawGroup(rc: RenderCtx) {
  if (!focus || !focus.el.isConnected || focus.el.closest('[hidden]')) return;
  const c = focus.c, { ctx } = rc;
  const line = (a: Company, b: Company, up: boolean) => {
    if (a.place === b.place) return;
    ctx.beginPath(); rc.path({ type: 'LineString', coordinates: [a.place.at, b.place.at] } as never);
    ctx.setLineDash(up ? [] : [5, 4]); ctx.lineWidth = up ? 2.4 : 1.6; ctx.strokeStyle = up ? '#e03131' : '#1c7ed6'; ctx.stroke();
  };
  ctx.save();
  ctx.globalAlpha *= 0.85;
  let prev = c;
  for (const p of chainOf(c)) { line(prev, p, true); prev = p; }
  const seen = new Set<Company>();
  const down = (x: Company, depth: number) => { for (const k of x.kids) if (!seen.has(k) && seen.size < 300) { seen.add(k); line(x, k, false); if (depth < 3) down(k, depth + 1); } };
  down(c, 0);
  ctx.setLineDash([]);
  // A ring round the company itself.
  const p = rc.project(c.place.at[0], c.place.at[1]);
  if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = rc.theme.label; ctx.stroke(); }
  ctx.restore();
}

const allChoice = (en: string, es: string) => ({ value: 'all', label: { en, es } });
export const companiesLayer: LayerDef = {
  id: 'companies', category: 'culture', icon: '🏢', kind: 'overlay', stackOrder: 4,
  name: { en: 'Companies of the world', es: 'Empresas del mundo' },
  desc: { en: 'Where more than 10,000 companies are based, the world’s best known and each country’s own: when they were founded, what they do, who owns them (listed, private, state-owned, co-operative) and what they own. Tap a place for its companies.', es: 'Dónde tienen su sede más de 10 000 empresas, las más conocidas del mundo y las de cada país: cuándo se fundaron, a qué se dedican, de quién son (en bolsa, privadas, estatales, cooperativas) y qué empresas tienen. Toca un lugar para ver sus empresas.' },
  keywords: 'company companies business brand corporation firm headquarters founded owner subsidiary parent listed stock state owned private multinational empresa empresas negocio marca corporacion sede fundada dueño filial matriz bolsa estatal privada multinacional',
  credit: 'Wikidata (CC0)',
  then: { what: { en: 'The companies founded by then', es: 'Las empresas fundadas hasta entonces' }, from: 500 },
  options: [
    { id: 'color', label: { en: 'Colour by', es: 'Colorear por' }, type: 'select', default: 'sector', choices: [
      { value: 'sector', label: { en: 'Sector', es: 'Sector' } }, { value: 'own', label: { en: 'Who owns it', es: 'De quién es' } },
      { value: 'reach', label: { en: 'How far it reaches', es: 'Hasta dónde llega' } }, { value: 'founded', label: { en: 'When it was founded', es: 'Cuándo se fundó' } }] },
    { id: 'sector', label: { en: 'Sector', es: 'Sector' }, type: 'select', default: 'all', choices: [allChoice('Every sector', 'Todos los sectores'), ...SECTORS.map((value) => ({ value, label: SECTOR[value].name, icon: SECTOR[value].icon }))] },
    { id: 'own', label: { en: 'Who owns it', es: 'De quién es' }, type: 'select', default: 'all', choices: [allChoice('Anyone', 'Cualquiera'), ...OWNS.map((value) => ({ value, label: OWN[value].name, icon: OWN[value].icon }))] },
    { id: 'reach', label: { en: 'Reach', es: 'Alcance' }, type: 'select', default: 'all', choices: [allChoice('Any reach', 'Cualquier alcance'), ...REACHES.map((value) => ({ value, label: REACH[value].name, icon: REACH[value].icon }))] },
  ],
  async load() { data ??= await loadCompanies(); void loadCompaniesAll(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    if (!data) return;
    const { ctx } = rc;
    const by = String(inst.options.color ?? 'sector');
    const colour = (d: Dot) => colourOf(d[1][0], by);
    const list = dots(rc, inst);
    crowdOf<Dot>(inst, APART).leaders(rc, colour);
    const alpha = ctx.globalAlpha;
    for (const p of list) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = colour(p.it); ctx.globalAlpha = alpha * 0.88; ctx.fill();
      ctx.globalAlpha = alpha; ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
    }
    drawGroup(rc);
  },
  labels(rc, inst) {
    if (!data || rc.webZoom < 1.6) return;
    const crowd = crowdOf<Dot>(inst, APART);
    for (const p of dots(rc, inst)) {
      const [pl, cs] = p.it;
      crowd.name(rc, p, { text: nm(cs[0]), sub: cs.length > 1 ? `${nm(pl)} +${cs.length - 1}` : nm(pl), priority: 300 + Math.min(400, cs[0].sl * 3), size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  legend(inst) {
    const places = shown(inst);
    const by = String(inst.options.color ?? 'sector');
    const n = new Map<string, number>();
    let total = 0;
    for (const cs of places.values()) for (const c of cs) {
      const k = by === 'own' ? c.own : by === 'reach' ? c.reach : by === 'founded' ? periodOf(c.founded) ?? '?' : c.sector;
      n.set(k, (n.get(k) ?? 0) + 1); total++;
    }
    const items = by === 'own' ? OWNS.map((k) => [k, OWN[k as Own].color, `${OWN[k as Own].icon} ${tx(OWN[k as Own].name)}`])
      : by === 'reach' ? REACHES.map((k) => [k, REACH[k as Reach].color, `${REACH[k as Reach].icon} ${tx(REACH[k as Reach].name)}`])
        : by === 'founded' ? PERIODS.map(([k]) => [k, PERIOD[k].color, tx(PERIOD[k].name)])
          : SECTORS.map((k) => [k, SECTOR[k].color, `${SECTOR[k].icon} ${sectorName(k)}`]);
    const note = by === 'reach'
      ? L('How far a company reaches is an estimate from Wikidata: the countries it works in and those of its subsidiaries. A dot is a town, in the colour of its best-known company; bigger, more companies.', 'El alcance de una empresa es una estimación a partir de Wikidata: los países donde trabaja y los de sus filiales. Un punto es una ciudad, del color de su empresa más conocida; más grande, más empresas.')
      : by === 'own' ? L('Listed: its shares are traded on a stock exchange. State-owned: a state or a government owns most of it, or a state-owned company does. Part of a group: another company owns it. A dot is a town, in the colour of its best-known company.', 'En bolsa: sus acciones se compran y venden en una bolsa de valores. Estatal: un Estado o un gobierno es su dueño principal, o lo es una empresa estatal. Parte de un grupo: otra empresa es su dueña. Un punto es una ciudad, del color de su empresa más conocida.')
        : L('A dot is a town, in the colour of its best-known company; bigger, more companies. Zoom in for more, and tap one for its companies. The world’s best known and each country’s own, from Wikidata.', 'Un punto es una ciudad, del color de su empresa más conocida; más grande, más empresas. Acerca el mapa para ver más, y toca una para ver sus empresas. Las más conocidas del mundo y las de cada país, según Wikidata.');
    return {
      kind: 'categories', title: thenYear() == null ? L('{0} companies', '{0} empresas', fmtCompact(total)) : L('{0} companies founded by {1}', '{0} empresas fundadas hasta {1}', fmtCompact(total), dateText(thenYear())),
      items: items.filter(([k]) => n.get(k)).map(([k, color, label]) => ({ color, label: `${label} (${fmtCompact(n.get(k)!)})`, shape: 'dot' as const })),
      note,
    };
  },
  tap(_lon, _lat, inst, ui: LayerTapUi) {
    if (!data) return false;
    const hit = crowdOf<Dot>(inst, APART).pick(ui);
    if (!hit) return false;
    openPlace(hit[0], hit[1], ui);
    return true;
  },
  // The search box finds the companies ("Toyota", "banco santander") and the towns they are based in.
  searchHint: { en: 'companies based there', es: 'empresas con sede allí' },
  async searchLoad() { data ??= await loadCompaniesAll(); },
  search(match, inst) {
    if (!data) return [];
    const out: LayerHit[] = [];
    for (const c of data.companies) {
      const s = Math.max(match(c.name[0]), match(c.name[1]));
      if (s <= 0) continue;
      out.push({
        label: nm(c), sub: [what(c), foundedText(c), nm(c.place)].filter(Boolean).join(' · '), icon: (SECTOR[c.sector] ?? SECTOR.other).icon,
        lon: c.place.at[0], lat: c.place.at[1], score: s + Math.min(12, c.sl / 8), wz: 8, dot: c.place,
        // Shown whatever the filter's options.
        prepare: (i) => { for (const k of ['sector', 'own', 'reach']) if (i.options[k] !== 'all' && i.options[k] !== (k === 'sector' ? c.sector : k === 'own' ? c.own : c.reach)) APP?.setOption(i.def.id, k, 'all'); },
        open: (ui) => void companyCard(ui.card, c, companyLinks()),
      });
    }
    const places = shown(inst);
    for (const [pl, cs] of places) {
      const s = Math.max(match(pl.name[0]), match(pl.name[1]));
      if (s < 60 || cs.length < 2) continue;
      out.push({
        label: nm(pl), sub: L('{0, plural, one {# company} other {# companies}}: {1}', '{0, plural, one {# empresa} other {# empresas}}: {1}', cs.length, `${cs.slice(0, 2).map(nm).join(', ')}${cs.length > 2 ? '…' : ''}`),
        icon: '🏢', lon: pl.at[0], lat: pl.at[1], score: s - 4 + Math.min(10, cs.length), wz: 8, dot: pl,
        open: (ui) => openPlace(pl, cs, ui),
      });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 10);
  },
};

/** A place's companies: one company's card, or the list of them. */
function openPlace(pl: CoPlace, cs: Company[], ui: LayerTapUi) {
  const x = companyLinks();
  if (cs.length === 1) { companyCard(ui.card, cs[0], x); return; }
  const rg = regionAt(pl.at[0], pl.at[1]);
  const where = [rg ? `${regionName(rg)}${regionType(rg) ? ` (${lower(regionType(rg)!)})` : ''}` : null, x.country(pl.country)].filter(Boolean).join(', ');
  const body = h('div', { class: 'guide co-panel', 'data-place': pl.name[0] },
    where ? h('p', { class: 'born-where' }, `📍 ${where}`) : null,
    h('p', { class: 'muted small' }, pl.exact ? L('{0} companies based here, the best known first. Tap one for its card.', '{0} empresas con sede aquí, las más conocidas primero. Toca una para ver su ficha.', cs.length)
      : L('{0} companies of this country whose town Wikidata does not give, the best known first.', '{0} empresas de este país cuya ciudad no da Wikidata, las más conocidas primero.', cs.length)),
    list(cs.slice(0, 200), x));
  if (cs.length > 200) body.append(h('p', { class: 'muted small' }, L('…and {0} more.', '…y {0} más.', cs.length - 200)));
  setTimeout(() => SHELL?.openPanel('companies', `🏢 ${nm(pl)}`, body), 0);
}

/** How many companies a group holds in the lists (for the Today panel and tests). */
export const groupSize = (c: Company) => groupOf(c).length;

export default function register(app: App, shell: Shell) {
  APP = app; SHELL = shell;
  onCompaniesMore((d) => { data = d; memo = null; LC.requestRender(); LC.notify?.(); });
  app.register([companiesLayer]);
}
