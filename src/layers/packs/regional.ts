// Regional languages: first-level regions (provinces, states) coloured by the language spoken there,
// so languages without national status show on the map: Catalan, Basque, Cantonese, Maya, Quechua...
// Countries with no regional entries are coloured by their main language. Data:
// public/data/attributes/regional-languages.json (see SOURCES.md), regions from base/admin1.json.
// Every language can be found by the search box (v0.89.0), by its everyday names too ("Tagalog", "Farsi"): the map then
// shows where that one is spoken (the option `pick`), and a card says who speaks it.
import { stripes } from '../stripes';
import { geoArea, geoBounds, geoContains } from 'd3-geo';
import { mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { MultiLineString } from 'geojson';
import { loadJSON, shapesFrom, chunkLines, type Shape, type Line } from '../../data/store';
import { spread } from '../../data/spread';
import { oklch } from '../../engine/colors';
import { lang, L, tx, nm, appLocale, fileLang, fmtCompactLong, fmtNumber, Lc, wikiSearch } from '../../app/i18n';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { InfoRow, LayerDef, LayerHit, LegendItem, RenderCtx } from '../types';

interface LangInfo { en: string; es: string; family?: string; speakers?: number }
interface RLData {
  source?: string; license?: string; languages: Record<string, LangInfo>; regions: Record<string, string[]>;
  notes?: Record<string, string>; countryNotes?: Record<string, string>;
}
interface AP { n: string; es?: string; a: string; lx: number; ly: number }
// first: the language most people speak at home; also: a regional language also widely spoken (stripes).
type Region = Shape<AP> & { langs: string[]; first: string; also: string | null; area: number };

let D: RLData = { languages: {}, regions: {} };
let regions: Region[] = [];
const byCountry = new Set<string>(); // countries drawn region by region
const mainOf: Record<string, string> = {}; // country id -> main language code
const officialOf: Record<string, string[]> = {}; // country id -> its official languages, the main one first
let names: Record<string, { en: string; es: string; family?: string }> = {};
const peopleOf: Record<string, number> = {}; // country id -> its people
let families: Record<string, { en: string; es: string }> = {};
let APP: App | null = null;
let edges: Line[] = []; // borders between regions shown in different languages
let anchors: { code: string; lon: number; lat: number; area: number }[] = [];
const areaOf = new Map<string, number>(); // language -> area shown (legend order)

const pickOf = (inst: { options: Record<string, string | boolean> }) => (inst.options.pick ? new Set(String(inst.options.pick).split(',')) : null);
const nameOf = (code: string) => {
  const n = D.languages[code] ?? names[code];
  if (!n) return code;
  const s = tx(n);
  // In a language read from files, the phone's own name for one that has no translation of ours.
  if (!fileLang() || s !== n.en || s.includes('(')) return s;
  try { const own = new Intl.DisplayNames([appLocale()], { type: 'language', fallback: 'none' }).of(code); return own ? own.charAt(0).toLocaleUpperCase(appLocale()) + own.slice(1) : s; } catch { return s; }
};
/** The one language the map shows, when the search asked for it (not a playlist's several). */
const oneOf = (inst: { options: Record<string, string | boolean> }) => { const p = pickOf(inst); return p?.size === 1 ? [...p][0] : null; };
const colours = new Map<string, string>();
// Hand-picked hues for the most widespread languages and their usual neighbours, so that languages
// sharing a border get clearly different colours (Spanish / Portuguese / Catalan / Basque / Galician,
// English / French in Canada, Mandarin / Cantonese / Min / Wu...). Others get a hue from their code.
const HUES: Record<string, number> = {
  eng: 350, spa: 45, por: 140, fra: 255, rus: 15, ara: 88, zho: 290, deu: 200, ita: 170, hin: 25,
  cat: 325, eus: 185, glg: 105, yue: 345, nan: 190, wuu: 125, hak: 65, bod: 225, uig: 160, mon: 215,
  yua: 280, quc: 300, que: 230, aym: 120, grn: 175, nah: 320, kaz: 60, tur: 0, fas: 110, urd: 300,
  ben: 160, tam: 330, tel: 195, ind: 270, jav: 20, sun: 150, swa: 75, amh: 300, hau: 230, yor: 330,
};
/** A stable colour per language (the same language has the same colour in every country). */
function colourOf(code: string) {
  let c = colours.get(code);
  if (!c) {
    let h = 2166136261;
    for (const ch of code) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    c = HUES[code] !== undefined
      ? oklch(0.7, 0.14, HUES[code])
      : oklch(0.64 + ((h >>> 9) % 4) * 0.04, 0.11 + ((h >>> 13) % 3) * 0.02, h % 360);
    colours.set(code, c);
  }
  return c;
}
/** A regional language also widely spoken in a region (not its first, not the national language). */
const alsoLang = (langs: string[], main: string | undefined) => langs.slice(1).find((l) => l !== main && l !== langs[0]) ?? null;

async function load() {
  if (regions.length) return;
  const [rl, facts, topo] = await Promise.all([
    loadJSON<RLData>('attributes/regional-languages.json'),
    loadJSON<{ fields: Record<string, { categories?: Record<string, { en: string; es: string }> }>; data: Record<string, Record<string, unknown>> }>('attributes/countries.json'),
    loadJSON<Topology>('base/admin1.json'),
  ]);
  D = rl;
  names = facts.fields.languages?.categories ?? {};
  families = facts.fields.language_family?.categories ?? {};
  for (const [id, d] of Object.entries(facts.data)) {
    const l = d.languages as string[] | undefined;
    peopleOf[id] = Number(d.population) || 0;
    if (l?.[0]) { mainOf[id] = l[0]; officialOf[id] = l; }
  }
  for (const [id, m] of Object.entries(LC.data.meta)) if (!mainOf[id] && m.iso && mainOf[m.iso]) { mainOf[id] = mainOf[m.iso]; officialOf[id] = officialOf[m.iso]; }
  for (const key of Object.keys(D.regions)) byCountry.add(key.split('|')[0]);
  const langsOf = (p: AP): string[] => D.regions[`${p.a}|${p.n}`] ?? (mainOf[p.a] ? [mainOf[p.a]] : []);
  regions = shapesFrom<AP>(topo, 'admin1').filter((s) => byCountry.has(s.feature.properties.a)).map((s) => {
    const langs = langsOf(s.feature.properties);
    const main = mainOf[s.feature.properties.a];
    return { ...s, langs, first: langs[0] ?? main ?? '', also: alsoLang(langs, main), area: geoArea(s.feature as never) };
  });
  // Dashed lines where the language most people speak changes between neighbouring regions.
  const obj = topo.objects.admin1 as GeometryCollection;
  const firstOf = (g: unknown) => {
    const p = (g as { properties?: AP }).properties;
    return p && byCountry.has(p.a) ? langsOf(p)[0] ?? null : null;
  };
  edges = chunkLines(mesh(topo, obj, (a, b) => a !== b && firstOf(a) !== null && firstOf(b) !== null && firstOf(a) !== firstOf(b)) as MultiLineString);
  // One name per regional language and country: at its largest region where it is spoken most,
  // else where it is also widely spoken.
  const best = new Map<string, Region>();
  const total = new Map<string, number>();
  for (const r of regions) {
    areaOf.set(r.first, (areaOf.get(r.first) ?? 0) + r.area);
    const main = mainOf[r.feature.properties.a];
    for (const [code, rank] of [[r.first, 0], [r.also, 1]] as const) {
      if (!code || code === main) continue;
      const k = `${r.feature.properties.a}|${code}`;
      total.set(k, (total.get(k) ?? 0) + r.area);
      const cur = best.get(k);
      const curRank = cur ? (cur.first === code ? 0 : 1) : 2;
      if (rank < curRank || (rank === curRank && cur!.area < r.area)) best.set(k, r);
    }
  }
  anchors = [...best].map(([k, r]) => ({ code: k.split('|')[1], lon: r.feature.properties.lx, lat: r.feature.properties.ly, area: total.get(k)! }));
  for (const s of LC.data.best('110m').countries) {
    if (byCountry.has(s.id) || !mainOf[s.id]) continue;
    areaOf.set(mainOf[s.id], (areaOf.get(mainOf[s.id]) ?? 0) + geoArea(s.feature as never));
  }
}

/** Where a language is spoken: the countries and regions where it is the main one, and those where it is another. */
interface Where { main: string[]; more: string[]; regions: Region[]; moreRegions: Region[]; lon: number; lat: number; span: number }
const wheres = new Map<string, Where | null>();
function whereOf(code: string): Where | null {
  if (wheres.has(code)) return wheres.get(code)!;
  const w: Where = { main: [], more: [], regions: [], moreRegions: [], lon: 0, lat: 0, span: 0 };
  const listed = new Set<string>(); // countries whose regions say where
  for (const r of regions) {
    if (r.first === code) w.regions.push(r); else if (r.langs.includes(code)) w.moreRegions.push(r); else continue;
    listed.add(r.feature.properties.a);
  }
  for (const id of Object.keys(LC.data.meta)) {
    if (!byCountry.has(id) && mainOf[id] === code) w.main.push(id);
    else if (!listed.has(id) && officialOf[id]?.includes(code)) w.more.push(id);
  }
  // The middle of where it is the main language (else of where it is spoken), and how far that reaches.
  const at = (m: string[], r: Region[]) => [
    ...m.map((id) => { const s = LC.data.best('50m').byId.get(id), c = LC.data.meta[id]; return { lon: c.lx, lat: c.ly, area: s ? geoArea(s.feature as never) : 1e-6 }; }),
    ...r.map((x) => ({ lon: x.feature.properties.lx, lat: x.feature.properties.ly, area: x.area }))];
  w.regions.sort((a, b) => b.area - a.area);
  w.moreRegions.sort((a, b) => b.area - a.area);
  const mid = spread(at(w.main, w.regions)) ?? spread(at(w.more, w.moreRegions));
  if (!mid) { wheres.set(code, null); return null; }
  Object.assign(w, mid);
  // All over the world (English): from the country with the most people who speak it as theirs.
  if (mid.span === 180) { const c = LC.data.meta[countriesOf(w, code)[0]]; if (c) { w.lon = c.lx; w.lat = c.ly; } }
  wheres.set(code, w);
  return w;
}
/** The countries of a language: those where it is the main one first, each group the most peopled first. */
function countriesOf(w: Where, code: string): string[] {
  const all = [...new Set([...w.main, ...w.regions.map((r) => r.feature.properties.a), ...w.more, ...w.moreRegions.map((r) => r.feature.properties.a)])];
  return all.sort((a, b) => Number(mainOf[b] === code) - Number(mainOf[a] === code) || (peopleOf[b] ?? 0) - (peopleOf[a] ?? 0));
}
const countryName = (id: string) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; };
const familyOf = (code: string) => { const f = D.languages[code]?.family ?? names[code]?.family; return f && families[f] ? tx(families[f]) : null; };

/** Who speaks a language, and where. */
function languageRows(code: string, w: Where, also?: string): InfoRow[] {
  const rows: InfoRow[] = [], list = countriesOf(w, code), said = D.languages[code]?.speakers;
  const some = (xs: string[], n: number) => (xs.length > n ? L('{0} and {1} more', '{0} y {1} más', xs.slice(0, n).join(', '), xs.length - n) : xs.join(', '));
  if (also && !nameOf(code).toLowerCase().includes(also.toLowerCase())) rows.push({ icon: '🏷️', label: L('Other name', 'Otro nombre'), value: also });
  if (said) rows.push({ icon: '🗣️', label: L('First language of', 'Lengua materna de'), value: said >= 1 ? L('about {0} people', 'unos {0} de personas', fmtCompactLong(said * 1e6)) : Lc('fewer than a million', 'about {0} people', 'unas {0} personas', fmtNumber(said * 1e6)) });
  rows.push({ icon: '📍', label: list.length > 1 ? L('Countries', 'Países') : L('Country', 'País'), value: some(list.map(countryName), 8) });
  const byArea = [...w.regions, ...w.moreRegions].filter((r) => mainOf[r.feature.properties.a] !== code);
  if (byArea.length) rows.push({ icon: '🗺️', label: L('Regions', 'Regiones'), value: some([...new Set(byArea.map((r) => nm(r.feature.properties.n, r.feature.properties.es)))], 8) });
  const fam = familyOf(code);
  if (fam) rows.push({ icon: '🌳', label: L('Family', 'Familia'), value: fam });
  return rows;
}

function regionAt(lon: number, lat: number): Region | null {
  for (const r of regions) {
    const [[w, s], [e, n]] = geoBounds(r.feature as never);
    if (lat < s || lat > n || (w <= e ? lon < w || lon > e : lon < w && lon > e)) continue;
    if (geoContains(r.feature as never, [lon, lat])) return r;
  }
  return null;
}

const regional: LayerDef = {
  id: 'regional-languages', category: 'culture', icon: '💬', kind: 'fill', bakeable: true,
  name: { en: 'Regional languages', es: 'Lenguas regionales' },
  desc: {
    en: 'Languages by region, not by country: Catalan, Basque, Cantonese, Maya, Quechua, Kurdish, Tamil, Javanese and many more, where they are spoken.',
    es: 'Lenguas por región, no por país: catalán, euskera, cantonés, maya, quechua, kurdo, tamil, javanés y muchas más, donde se hablan.',
  },
  keywords: 'regional languages minority dialect catalan basque galician cantonese maya quechua lenguas regionales minoritarias catalan euskera gallego cantones',
  credit: 'Regional languages compiled from Wikipedia and national census figures (CC BY-SA 4.0); regions: Natural Earth and OCHA (CC BY-IGO)',
  load: async () => { await load(); },
  drawFill(rc: RenderCtx, inst) {
    const { ctx, path } = rc;
    // A view of its own (an ambient playlist's) lights up a few languages (codes, comma-separated); the rest dimmed.
    const pick = pickOf(inst);
    const groups = new Map<string, Shape<unknown>[]>();
    const add = (key: string, s: Shape<unknown>) => {
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(s);
    };
    for (const s of rc.visibleShapes(rc.level.countries)) {
      if (byCountry.has(s.id)) continue; // drawn region by region below
      const m = mainOf[s.id];
      if (m) add(pick && !pick.has(m) ? '' : m, s);
    }
    const visible = rc.visibleShapes(regions);
    // One language (the search's): full where it is the main one, stripes where it is another of theirs.
    const one = oneOf(inst), where = one ? whereOf(one) : null, more = new Set(where?.more), striped: Shape<unknown>[] = [];
    if (where) for (const s of rc.visibleShapes(rc.level.countries)) if (more.has(s.id) && !byCountry.has(s.id)) striped.push(s);
    for (const r of visible) {
      if (!pick) { if (r.first) add(r.first, r); continue; }
      const lit = r.langs.find((c) => pick.has(c));
      if (one && r.first !== one && (lit || more.has(r.feature.properties.a))) { striped.push(r); add('', r); } else add(lit ?? '', r);
    }
    for (const [code, list] of groups) {
      ctx.beginPath();
      for (const s of list) path(s.feature as never);
      ctx.fillStyle = code ? colourOf(code) : rc.theme.dark ? 'rgba(62,72,88,0.75)' : 'rgba(196,201,209,0.8)';
      ctx.fill();
    }
    if (striped.length) {
      const pat = stripes(ctx, colourOf(one!), ctx.getTransform().a || 1);
      ctx.beginPath();
      for (const s of striped) path(s.feature as never);
      if (pat) { ctx.fillStyle = pat; ctx.fill(); }
    }
    if (pick) return;
    // Stripes: another language widely spoken there (Catalan in Barcelona, Maya in Yucatán...).
    const also = new Map<string, Shape<unknown>[]>();
    for (const r of visible) if (r.also) { let g = also.get(r.also); if (!g) also.set(r.also, (g = [])); g.push(r); }
    const scale = ctx.getTransform().a || 1;
    for (const [code, list] of also) {
      const pat = stripes(ctx, colourOf(code), scale);
      if (!pat) continue;
      ctx.beginPath();
      for (const s of list) path(s.feature as never);
      ctx.fillStyle = pat;
      ctx.fill();
    }
    ctx.beginPath();
    for (const l of rc.visibleLines(edges)) path(l.geometry);
    ctx.setLineDash([3, 2]);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = rc.theme.dark ? 'rgba(255,255,255,0.6)' : 'rgba(20,20,30,0.5)';
    ctx.stroke();
    ctx.setLineDash([]);
  },
  labels(rc: RenderCtx, inst) {
    const k = rc.view.pxPerRadian;
    const pick = pickOf(inst);
    for (const a of anchors) {
      if (pick && !pick.has(a.code)) continue;
      const px = Math.sqrt(a.area) * k; // rough on-screen size of the language's area
      if (px < 16) continue;
      const p = rc.project(a.lon, a.lat);
      if (!p) continue;
      rc.labels.add({
        text: nameOf(a.code), x: p[0], y: p[1], priority: 950 + Math.min(200, px / 3),
        size: Math.max(10, Math.min(15, 9 + px / 45)), weight: 700, italic: true, color: rc.theme.label, halo: rc.theme.labelHalo,
      });
    }
  },
  legend(inst) {
    const one = oneOf(inst), w = one ? whereOf(one) : null;
    if (one && w) {
      const some: LegendItem[] = [];
      if (w.main.length || w.regions.length) some.push({ color: colourOf(one), label: L('The main language there', 'La lengua principal allí') });
      if (w.more.length || w.moreRegions.length) some.push({ color: colourOf(one), label: L('Official or spoken there, but not the main language', 'Oficial o hablada allí, pero no la principal'), shape: 'hatch' });
      return { kind: 'categories', title: L('{0}: where it is spoken', '{0}: dónde se habla', nameOf(one)), items: some,
        actions: [{ icon: '💬', label: L('Show all languages', 'Mostrar todas las lenguas'), onClick: () => APP?.setOption('regional-languages', 'pick', '') }] };
    }
    const regionalCodes = new Set(anchors.map((a) => a.code));
    const codes = [...areaOf.keys()].sort((a, b) => Number(regionalCodes.has(b)) - Number(regionalCodes.has(a)) || areaOf.get(b)! - areaOf.get(a)!);
    const items: LegendItem[] = codes.slice(0, 15).map((c) => ({ color: colourOf(c), label: nameOf(c) }));
    items.push({ color: '#9aa4b2', label: L('Stripes: another language widely spoken there', 'Rayas: otra lengua muy hablada allí'), shape: 'hatch' });
    return {
      kind: 'categories', title: L('Language of each region', 'Lengua de cada región'), items,
      note: L('Colour: the language most people speak at home in each region; stripes: another regional language widely spoken there. Tap a region to see its languages.', 'Color: la lengua que más se habla en casa en cada región; rayas: otra lengua regional muy hablada. Toca una región para ver sus lenguas.'),
    };
  },
  pick(lon, lat) {
    const r = regionAt(lon, lat);
    if (!r) return null;
    const p = r.feature.properties;
    const note = D.notes?.[`${p.a}|${p.n}`];
    return [
      { icon: '📍', label: L('Region', 'Región'), value: nm(p.n, p.es) },
      { icon: '💬', label: L('Languages (most spoken first)', 'Lenguas (la más hablada primero)'), value: r.langs.map(nameOf).join(', ') },
      ...(note ? [{ icon: '📝', label: L('Note', 'Nota'), value: note }] : []),
    ];
  },
  info(id) {
    if (!byCountry.has(id)) return mainOf[id] ? [{ label: L('Main language', 'Lengua principal'), value: nameOf(mainOf[id]) }] : null;
    const counts = new Map<string, number>();
    for (const r of regions) {
      if (r.feature.properties.a !== id) continue;
      for (const c of [r.first, r.also]) if (c && c !== mainOf[id]) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    const list = [...counts].sort((a, b) => b[1] - a[1]).map(([c]) => nameOf(c));
    const rows: InfoRow[] = [{ label: L('Regional languages', 'Lenguas regionales'), value: list.length ? list.join(', ') : L('None', 'Ninguna') }];
    const note = D.countryNotes?.[id];
    if (note) rows.push({ label: L('Note', 'Nota'), value: note });
    return rows;
  },
};

regional.searchHint = { en: 'languages', es: 'lenguas' };
regional.searchLoad = load;
// "Tagalog language", "idioma tagalo": the name is what counts.
regional.searchDrop = /^(the |el |la |a |le |die )?(idioma|lengua|língua|langue|sprache)\s+|\s+(language|sprache)$/i;
regional.search = (match) => {
  const out: LayerHit[] = [];
  for (const code of new Set([...Object.keys(D.languages), ...Object.keys(names)])) {
    const n = D.languages[code] ?? names[code];
    const also = match.also?.('lang', code);
    const s = Math.max(match(n.en), match(n.es), fileLang() ? match(nameOf(code)) : 0), by = also && also.score > s ? also : undefined;
    if (Math.max(s, by?.score ?? 0) < 45) continue;
    const w = whereOf(code);
    if (!w) continue;
    const list = countriesOf(w, code), said = D.languages[code]?.speakers ?? 0;
    out.push({
      label: nameOf(code), icon: '💬', lon: w.lon, lat: w.lat, span: w.span, also: by?.name,
      sub: `${L('Language', 'Idioma')} · ${list.length > 3 ? L('{0, plural, one {# country} other {# countries}}', '{0, plural, one {# país} other {# países}}', list.length) : list.map(countryName).join(', ')}`,
      score: Math.max(s, by?.score ?? 0) + Math.min(12, 4 * Math.log10(1 + said)) + (w.main.length || w.regions.length ? 4 : 0),
      prepare: () => APP?.setOption('regional-languages', 'pick', code),
      open: (ui) => ui.card('💬', nameOf(code), L('Language', 'Idioma'), languageRows(code, w, by?.name), [{ label: 'Wikipedia', href: wikiSearch(lang() === 'en' ? `${nameOf(code)} language` : nameOf(code)) }]),
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 6);
};

export default function register(app: App) {
  APP = app;
  app.register([regional]);
}
