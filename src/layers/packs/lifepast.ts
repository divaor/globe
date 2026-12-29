// Life in the past (v0.69.0): go back in time and see how people lived in each place on the map of the date: where
// you would have wanted to live, life expectancy, income, what people ate, who ruled and what languages they spoke.
// Tap a place for its card, compared with home today. Today it shows today's countries the same way.
import { L, fmtNumber, nm, wikiSearch } from '../../app/i18n';
import { LC } from '../context';
import { h } from '../../ui/dom';
import { hereCountry, regionCountry, locateCountry } from '../../app/here';
import { dateText, placeCards, thenKey, thenYear } from '../../then/filters';
import {
  loadLife, lifeReady, lifeOf, todayOf, scoreOf, lifeRows, sourcesOf, two, govName, foodName, familyName, money,
  GOV, FOOD, FAMILY, type LifeThen, profileOf, namePartly,
} from '../../then/lifepast';
import { geoArea, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson';
import { bboxOf } from '../../data/store';
import { cultureOf, loadPast } from '../../customs/past';
import { pastHooks } from '../../customs/past-layer';
import type { App } from '../../app/app';
import type { HShape } from '../../modes/history';
import type { LayerDef, LayerInstance, Legend, LegendItem, RenderCtx } from '../types';

let APP: App | null = null;
const show = (inst: LayerInstance) => String(inst.options.show ?? 'score');
const tm = () => window.atlas?.then ?? null;

// ---- Colours -----------------------------------------------------------------------------------------------------
const RDYLGN = ['#d73027', '#f46d43', '#fdae61', '#fee08b', '#ffffbf', '#d9ef8b', '#a6d96a', '#66bd63', '#1a9850'];
const VIRIDIS = ['#440154', '#472d7b', '#3b528b', '#2c728e', '#21918c', '#28ae80', '#5ec962', '#addc30', '#fde725'];
const LIFE_BREAKS = [25, 30, 35, 40, 50, 60, 70, 80];
const GDP_BREAKS = [1000, 1500, 2000, 3000, 5000, 10000, 20000, 40000];
const classOf = (v: number, breaks: number[]) => { let i = 0; while (i < breaks.length && v >= breaks[i]) i++; return i; };
/** A score's colour among the date's scores, worst red to best green. */
const scoreColour = (s: number, lo: number, hi: number) => RDYLGN[Math.round(((s - lo) / Math.max(1, hi - lo)) * (RDYLGN.length - 1))];

// ---- The places of the date, worked out once per date -------------------------------------------------------------
/** `src`: the map's polity; `s` is the polity itself, or the parts of it that one profile holds (v0.76.0). */
interface Place { s: HShape; src: HShape; name: string; t: LifeThen | null; score: number | null }

/**
 * A polity of the map split by profile (v0.76.0): where a name's profiles hold only part of the world (`where`), each
 * part of a polity of that name is matched on its own, and parts held by different profiles become places of their
 * own (on the maps of 10,000 to 3000 BC, "Hunters-gatherers" is both Madagascar and Sardinia).
 */
function partsOf(s: HShape, n: string, mapYear: number): HShape[] {
  const g = s.feature.geometry;
  if (g.type !== 'MultiPolygon' || !namePartly(n)) return [s];
  const groups = new Map<string, Position[][][]>();
  for (const c of g.coordinates) {
    const lp = geoCentroid({ type: 'Polygon', coordinates: c } as never) as [number, number];
    const k = profileOf(n, lp, mapYear)?.id ?? '';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(c);
  }
  if (groups.size < 2) return [s];
  return [...groups.values()].map((cs) => {
    const feature = { type: 'Feature', properties: s.feature.properties, geometry: cs.length > 1 ? { type: 'MultiPolygon', coordinates: cs } : { type: 'Polygon', coordinates: cs[0] } } as Feature<Polygon | MultiPolygon, typeof s.feature.properties>;
    let best = cs[0], bestA = -1;
    for (const c of cs) { const a = geoArea({ type: 'Polygon', coordinates: c } as never); if (a > bestA) { bestA = a; best = c; } }
    return { ...s, feature, bbox: bboxOf(feature), area: geoArea(feature as never), lp: geoCentroid({ type: 'Polygon', coordinates: best } as never) as [number, number] } as HShape;
  });
}
let cache: { key: string; places: Place[]; lo: number; hi: number } | null = null;
function placesNow(): { places: Place[]; lo: number; hi: number; mapYear: number } | null {
  const pm = tm()?.polities(), y = thenYear();
  if (!pm || y == null || !lifeReady()) return null;
  const key = `${pm.year}|${thenKey()}|${pm.shapes.length}`;
  if (cache?.key !== key) {
    const places: Place[] = [];
    for (const s of pm.shapes) {
      const n = s.feature.properties.n;
      if (!n) continue;
      for (const part of partsOf(s, n, pm.year)) {
        const t = lifeOf(n, part.lp, pm.year, y);
        places.push({ s: part, src: s, name: tm()!.polityLabel(s), t, score: t ? scoreOf(t.v, y) : null });
      }
    }
    const sc = places.map((p) => p.score).filter((x): x is number => x != null);
    cache = { key, places, lo: sc.length ? Math.min(...sc) : 0, hi: sc.length ? Math.max(...sc) : 100 };
  }
  return { ...cache, mapYear: pm.year };
}
/** The best places of the date, by score. */
const ranked = (places: Place[]) => places.filter((p) => p.score != null).sort((a, b) => b.score! - a.score! || b.s.area - a.s.area);

/** The colour of a place (or of today's country) for the measure shown. */
function colourOf(m: string, t: LifeThen | null, score: number | null, lo: number, hi: number): string | null {
  if (!t) return null;
  const v = t.v;
  switch (m) {
    case 'score': return score == null ? null : scoreColour(score, lo, hi);
    case 'life': return v.life == null ? null : RDYLGN[classOf(v.life, LIFE_BREAKS)];
    case 'gdp': return v.gdp == null ? null : VIRIDIS[classOf(v.gdp, GDP_BREAKS)];
    case 'food': return v.food ? FOOD[v.food] ?? null : null;
    case 'gov': return v.gov ? GOV[v.gov] ?? null : t.regime != null ? GOV[`regime-${t.regime}`] : null;
    case 'langs': return v.family ? FAMILY[v.family] ?? FAMILY.other : null;
    default: return null;
  }
}

// ---- Today -------------------------------------------------------------------------------------------------------
function todayLife(iso: string): LifeThen | null {
  const v = todayOf(iso);
  if (!v) return null;
  return { p: null, v: { ...v, gov: undefined }, data: { life: v.life, gdp: v.gdp, child: v.child, regime: v.regime }, regime: v.regime };
}
let todayCache: { key: string; by: Map<string, { t: LifeThen; score: number | null }>; lo: number; hi: number } | null = null;
function todayAll() {
  if (!lifeReady()) return null;
  const ids = Object.keys(LC.data.meta);
  if (todayCache?.key !== String(ids.length)) {
    const by = new Map<string, { t: LifeThen; score: number | null }>();
    for (const iso of ids) { const t = todayLife(iso); if (t) by.set(iso, { t, score: scoreOf(t.v, new Date().getFullYear()) }); }
    const sc = [...by.values()].map((x) => x.score).filter((x): x is number => x != null);
    todayCache = { key: String(ids.length), by, lo: Math.min(...sc), hi: Math.max(...sc) };
  }
  return todayCache;
}

// ---- Home --------------------------------------------------------------------------------------------------------
function home(): { iso: string; name: string; v: ReturnType<typeof todayOf> } | null {
  const iso = hereCountry() ?? (APP ? regionCountry(APP) : null);
  const m = iso ? LC.data.meta[iso] : null;
  if (!iso || !m) return null;
  return { iso, name: nm(m.n, m.es), v: todayOf(iso) };
}

// ---- The card ----------------------------------------------------------------------------------------------------
/** The place of the date's map under a point, when something is known of life there. */
function placeUnder(lon: number, lat: number): { p: Place; places: Place[] } | null {
  const hit = tm()?.polityHit(lon, lat), now = hit && placesNow();
  if (!hit || !now) return null;
  const mine = now.places.filter((x) => x.src === hit);
  const p = mine.length > 1 ? mine.find((x) => geoContains(x.s.feature as never, [lon, lat])) ?? mine[0] : mine[0];
  return p?.t ? { p, places: now.places } : null;
}
/** The Time machine's cards ask for ours first: with the filter on, a place's card tells how life was there then. */
placeCards.push((lon, lat) => {
  const y = thenYear(), at = y != null && APP?.instance('life-past')?.ready ? placeUnder(lon, lat) : null;
  if (!at) return false;
  placeCard(at.p, y!, at.places);
  return true;
});
/** A point inside a place, as near its middle as there is one (the middle of a crescent, or of a ring, is not in it). */
function pointIn(p: Place): [number, number] | null {
  const inside = (at: [number, number]) => geoContains(p.s.feature as never, at) && placeUnder(at[0], at[1])?.p === p;
  if (inside(p.s.lp)) return p.s.lp;
  const [w, s, e0, n] = p.s.bbox, e = e0 < w ? e0 + 360 : e0, N = 14, grid: { at: [number, number]; d: number }[] = [];
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const lon = w + ((e - w) * i) / N, at: [number, number] = [lon > 180 ? lon - 360 : lon, s + ((n - s) * j) / N];
    grid.push({ at, d: geoDistance(at, p.s.lp) });
  }
  return grid.sort((a, b) => a.d - b.d).find((g) => inside(g.at))?.at ?? null;
}

function placeCard(p: Place, y: number, all: Place[]) {
  const shell = window.atlas?.shell;
  if (!shell || !p.t) return;
  const t = p.t, me = home();
  const rows = lifeRows(t, y, me);
  if (p.score != null) {
    const list = ranked(all), at = list.indexOf(p) + 1;
    const mine = me?.v ? scoreOf(me.v, new Date().getFullYear()) : null;
    rows.unshift({ icon: '🏠', label: L('Would you want to live here?', '¿Querrías vivir aquí?'),
      value: L('{0} out of 100', '{0} de 100', p.score), more: [L('Number {0} of {1} places in {2}', 'El número {0} de {1} lugares en {2}', at, list.length, dateText(y)),
        ...(mine != null && me ? [L('{0} today: {1}', '{0} hoy: {1}', me.name, mine)] : [])] });
  }
  const notes = t.v.daily ? [two(t.v.daily)] : [];
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  if (!hereCountry() && navigator.geolocation && APP) {
    links.push({ label: `📍 ${L('Compare with where I am', 'Comparar con dónde estoy')}`, onClick: () => { void locateCountry(APP!, true).then(() => { if (!shell.card.redraw()) placeCard(p, y, all); }); } });
  }
  // The customs of a culture of about that time, when we have them (Customs of the past).
  const c = t.p ? cultureOf(t.p.id, y) : undefined;
  if (c) links.push({ label: `${c.icon} ${L('Its customs, and who you would have been', 'Sus costumbres, y quién habrías sido')}`, onClick: () => pastHooks.open(c.id) });
  links.push({ label: 'Wikipedia', href: wikiSearch(t.p ? two(t.p.n) : p.name) });
  const src = sourcesOf(t, y);
  const extra = h('div', null, h('div', { class: 'city-src' }, L('Rough estimates. Sources: {0}', 'Estimaciones aproximadas. Fuentes: {0}', src)),
    h('div', { class: 'city-src' }, L('The score weighs life expectancy (35%), income (30%), freedom from slavery and serfdom (15%), reading (10%) and peace (10%).', 'La puntuación pondera la esperanza de vida (35 %), el ingreso (30 %), la libertad frente a la esclavitud y la servidumbre (15 %), la lectura (10 %) y la paz (10 %).')));
  const sub = [t.p && two(t.p.n) !== p.name ? two(t.p.n) : '', L('Life in {0}', 'La vida en {0}', dateText(y))].filter(Boolean).join(' · ');
  shell.card.showCustom('🧺', p.name, sub, rows, links, notes, undefined, extra);
}

/** Flies to a place of the date and opens its card. */
function goTo(p: Place, y: number, all: Place[]) {
  const span = Math.sqrt(p.s.area) * 57.3;
  APP?.flyTo(p.s.lp[0], p.s.lp[1], Math.max(1, Math.min(7, 60 / Math.max(5, span))));
  // Its card stays with the place at other dates, as one opened by a tap does.
  const at = pointIn(p);
  if (!at || !tm()?.openPlace(at[0], at[1])) placeCard(p, y, all);
}

// ---- The filter --------------------------------------------------------------------------------------------------
const MEASURES = [
  { value: 'score', icon: '🏠', label: { en: 'Where I would want to live', es: 'Dónde querría vivir' } },
  { value: 'life', icon: '❤️', label: { en: 'Life expectancy', es: 'Esperanza de vida' } },
  { value: 'gdp', icon: '💰', label: { en: 'Standard of living', es: 'Nivel de vida' } },
  { value: 'food', icon: '🍞', label: { en: 'What people ate', es: 'Qué se comía' } },
  { value: 'gov', icon: '🏛️', label: { en: 'Government', es: 'Gobierno' } },
  { value: 'langs', icon: '🗣️', label: { en: 'Languages', es: 'Idiomas' } },
];

export const lifePast: LayerDef = {
  id: 'life-past', category: 'people', icon: '🧺', kind: 'fill',
  name: { en: 'Life in the past', es: 'La vida en el pasado' },
  desc: { en: 'Go back in time and see how people lived: where you would have wanted to live, life expectancy, income, what people ate, who ruled and what languages they spoke, compared with home today.', es: 'Retrocede en el tiempo y mira cómo vivía la gente: dónde habrías querido vivir, la esperanza de vida, el ingreso, qué se comía, quién gobernaba y qué lenguas se hablaban, comparado con tu país hoy.' },
  keywords: 'life past history standard of living life expectancy food diet government languages ancient medieval where to live vida pasado historia nivel de vida esperanza comida dieta gobierno lenguas idiomas antiguo medieval donde vivir',
  credit: 'Written for Mundora from historians’ estimates (Maddison Project and others); Gapminder (CC BY 4.0); V-Dem’s Regimes of the World through Our World in Data (CC BY-SA 4.0)',
  then: { what: { en: 'How people lived in each place of the date’s map', es: 'Cómo vivía la gente en cada lugar del mapa de la fecha' }, from: -10000 },
  options: [{ id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'score', choices: MEASURES }],
  async load() { await Promise.all([loadLife(), loadPast().catch(() => { /* its cards go without the link */ })]); },
  onOptionsChanged() { LC.requestRender(); },
  onWhen() { LC.requestRender(); },
  drawFill(rc: RenderCtx, inst) {
    if (!lifeReady()) return;
    const m = show(inst), { ctx, path } = rc;
    const groups = new Map<string, HShape[] | string[]>();
    if (rc.when == null) {
      const all = todayAll();
      if (!all) return;
      const by = new Map<string, string[]>();
      for (const [iso, x] of all.by) {
        const c = m === 'langs' ? (x.t.v.family ? FAMILY[x.t.v.family] ?? FAMILY.other : null) : m === 'gov' ? (x.t.regime != null ? GOV[`regime-${x.t.regime}`] : null) : colourOf(m, x.t, x.score, all.lo, all.hi);
        if (!c) continue;
        if (!by.has(c)) by.set(c, []);
        by.get(c)!.push(iso);
      }
      for (const [c, ids] of by) {
        ctx.beginPath();
        for (const iso of ids) { const s = rc.level.byId.get(iso); if (s) path(s.feature as never); }
        ctx.fillStyle = c; ctx.fill();
      }
      return;
    }
    const now = placesNow();
    if (!now) return;
    for (const p of now.places) {
      const c = colourOf(m, p.t, p.score, now.lo, now.hi);
      if (!c) continue;
      if (!groups.has(c)) groups.set(c, []);
      (groups.get(c) as HShape[]).push(p.s);
    }
    ctx.save();
    ctx.globalAlpha *= 0.92;
    for (const [c, list] of groups) {
      ctx.beginPath();
      for (const s of rc.visibleShapes(list as HShape[])) path(s.feature as never);
      ctx.fillStyle = c; ctx.fill();
    }
    ctx.restore();
  },
  labels(rc, inst) {
    const m = show(inst);
    if (rc.when == null || !['score', 'life', 'gdp'].includes(m) || rc.webZoom < 2.3) return;
    const now = placesNow();
    if (!now) return;
    const pxr = rc.view.pxPerRadian;
    for (const p of now.places) {
      const v = p.t?.v;
      if (!v) continue;
      const px = Math.sqrt(p.s.area) * pxr;
      if (px < 60) continue;
      const text = m === 'score' ? (p.score == null ? '' : `🏠 ${p.score}`) : m === 'life' ? (v.life == null ? '' : `❤️ ${L('{0} yrs', '{0} años', Math.round(v.life))}`) : v.gdp == null ? '' : `💰 $${fmtNumber(Math.round(v.gdp / 100) * 100)}`;
      if (!text) continue;
      const pt = rc.project(p.s.lp[0], p.s.lp[1]);
      if (!pt) continue;
      rc.labels.add({ text, x: pt[0], y: pt[1] + 15, priority: 300 + Math.min(300, px / 2), size: 10, weight: 650, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  legend(inst): Legend | null {
    const m = show(inst), y = thenYear();
    if (!lifeReady()) return { kind: 'html', html: '', title: L('Life in the past', 'La vida en el pasado'), note: L('Loading…', 'Cargando…') };
    const me = home();
    const meNow = me?.v ?? null;
    const go = (yy: number) => () => APP?.setWhen(yy);
    if (y == null) {
      const actions = [
        { icon: '🏛️', label: dateText(-500), onClick: go(-500) },
        { icon: '🏰', label: dateText(1200), onClick: go(1200) },
        { icon: '⚙️', label: dateText(1850), onClick: go(1850) },
      ];
      const note = L('Today, by country. Go back in time to see how people lived then, and where you would have wanted to live.', 'Hoy, por país. Retrocede en el tiempo para ver cómo vivía la gente entonces y dónde habrías querido vivir.');
      if (m === 'food') return { kind: 'html', html: '', title: L('What people ate', 'Qué se comía'), note: L('Go back in time to see what people ate in each place.', 'Retrocede en el tiempo para ver qué se comía en cada lugar.'), actions };
      return { ...legendFor(m, y, null, meNow, me?.name ?? null), note, actions };
    }
    const now = placesNow();
    if (!now) return { kind: 'html', html: '', title: dateText(y), note: L('This filter shows the places of the border maps, from 10,000 BC.', 'Este filtro muestra los lugares de los mapas de fronteras, desde el 10 000 a. C.') };
    const lg = legendFor(m, y, now.places, meNow, me?.name ?? null);
    if (m === 'score') {
      const top = ranked(now.places).slice(0, 3);
      lg.actions = top.map((p, i) => ({ icon: ['🥇', '🥈', '🥉'][i], label: `${p.name} · ${p.score}`, onClick: () => goTo(p, y, now.places) }));
    }
    return lg;
  },
  tap(lon, lat, _inst, ui) {
    if (thenYear() == null || !lifeReady() || tm()?.hasCityAt(ui.x, ui.y) || !placeUnder(lon, lat)) return false;
    return tm()!.openPlace(lon, lat);
  },
};

/** The legend of a measure at a date (or today, `places` null). */
function legendFor(m: string, y: number | null, places: Place[] | null, meNow: ReturnType<typeof todayOf>, meName: string | null): Legend {
  const when = y == null ? L('today', 'hoy') : dateText(y);
  const vals = places ? places.map((p) => p.t).filter((t): t is LifeThen => !!t) : [...(todayAll()?.by.values() ?? [])].map((x) => x.t);
  const homeSays = (s: string) => (meName ? L('{0} today: {1}.', '{0} hoy: {1}.', meName, s) : '');
  const cats = (keys: string[], colours: Record<string, string>, name: (k: string) => string): LegendItem[] => {
    const n = new Map<string, number>();
    for (const k of keys) n.set(k, (n.get(k) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => ({ color: colours[k] ?? colours.other ?? '#ccc', label: name(k) }));
  };
  switch (m) {
    case 'score': {
      const mine = meNow ? scoreOf(meNow, new Date().getFullYear()) : null;
      return { kind: 'categories', title: y == null ? L('Where life is best today', 'Dónde se vive mejor hoy') : L('Where you would want to live in {0}', 'Dónde querrías vivir en {0}', when),
        items: [{ color: RDYLGN[8], label: L('The best places then', 'Los mejores lugares entonces') }, { color: RDYLGN[4], label: L('In between', 'En medio') }, { color: RDYLGN[0], label: L('The hardest places then', 'Los lugares más duros entonces') }],
        note: [L('Life expectancy, income, freedom, reading and peace together, out of 100. Tap a place to compare it with home.', 'La esperanza de vida, el ingreso, la libertad, la lectura y la paz juntas, sobre 100. Toca un lugar para compararlo con tu país.'), mine != null ? homeSays(String(mine)) : ''].filter(Boolean).join(' ') };
    }
    case 'life': {
      const labels = ['< 25', '25–30', '30–35', '35–40', '40–50', '50–60', '60–70', '70–80', '80+'];
      const present = new Set(vals.map((t) => (t.v.life == null ? -1 : classOf(t.v.life, LIFE_BREAKS))));
      return { kind: 'categories', title: L('Life expectancy at birth, {0}', 'Esperanza de vida al nacer, {0}', when),
        items: labels.map((l, i) => ({ color: RDYLGN[i], label: L('{0} years', '{0} años', l) })).filter((_, i) => present.has(i)),
        note: [y != null && y < 1850 ? L('Most of the gap with today is children: many died before 5. Those who grew up often lived into their 50s or 60s.', 'Casi toda la diferencia con hoy son los niños: muchos morían antes de los 5. Quienes crecían solían vivir hasta los 50 o 60.') : '', meNow?.life != null ? homeSays(L('{0} years', '{0} años', Math.round(meNow.life))) : ''].filter(Boolean).join(' ') };
    }
    case 'gdp': {
      const labels = ['< $1,000', '$1,000–1,500', '$1,500–2,000', '$2,000–3,000', '$3,000–5,000', '$5,000–10,000', '$10,000–20,000', '$20,000–40,000', '$40,000+'];
      const present = new Set(vals.map((t) => (t.v.gdp == null ? -1 : classOf(t.v.gdp, GDP_BREAKS))));
      return { kind: 'categories', title: L('Income per person, {0}', 'Ingreso por persona, {0}', when),
        items: labels.map((l, i) => ({ color: VIRIDIS[i], label: l })).filter((_, i) => present.has(i)),
        note: [L('A year, in 2017 dollars with prices adjusted. Bare survival is about $900.', 'Al año, en dólares de 2017 ajustados por precios. Sobrevivir apenas cuesta unos 900 dólares.'), meNow?.gdp != null ? homeSays(money(meNow.gdp)) : ''].filter(Boolean).join(' ') };
    }
    case 'food':
      return { kind: 'categories', title: L('What people ate in {0}', 'Qué se comía en {0}', when), items: cats(vals.map((t) => t.v.food).filter((x): x is string => !!x), FOOD, foodName),
        note: L('The main food of most people. Tap a place for what was on the table.', 'El alimento principal de la mayoría. Toca un lugar para ver qué había en la mesa.') };
    case 'gov':
      return { kind: 'categories', title: L('Government, {0}', 'Gobierno, {0}', when),
        items: cats(vals.map((t) => t.v.gov ?? (t.regime != null ? `regime-${t.regime}` : '')).filter(Boolean), GOV, govName),
        note: y == null || y >= 1800 ? L('From 1800, elections and rights by Regimes of the World (V-Dem), for places without a written history here.', 'Desde 1800, elecciones y derechos según Regimes of the World (V-Dem), para los lugares sin una historia escrita aquí.') : L('Tap a place for who ruled and how.', 'Toca un lugar para ver quién gobernaba y cómo.') };
    default:
      return { kind: 'categories', title: L('Language families, {0}', 'Familias de lenguas, {0}', when), items: cats(vals.map((t) => t.v.family).filter((x): x is string => !!x), FAMILY, familyName),
        note: L('The family of the language most people spoke. Tap a place for the languages themselves.', 'La familia de la lengua que hablaba la mayoría. Toca un lugar para ver las lenguas.') };
  }
}

export default function register(app: App) {
  APP = app;
  app.register([lifePast]);
}
