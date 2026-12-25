// The search box's own list of places (v0.89.0): mountains and ranges, deserts, islands, seas, rivers, lakes, capes,
// waterfalls, regions people call by a name (England, Catalonia, the Middle East) and famous buildings, in the five
// languages and by their other names ("Ayers Rock"). Before, only what a filter showed could be found, and none of
// these were. Data: public/data/search/places.json (scripts/data/search/build-places.mjs), asked for when the search
// opens. Choosing one flies there, rings it (its outline, where the app has one) and opens a small card.
import { loadJSON } from '../data/store';
import { L, Lc, dataLang, lang, nm, fmtNumber, wikiSearch, type Lang } from '../app/i18n';
import { ring } from '../ui/ring';
import { fold } from '../ui/match';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { InfoRow } from '../layers/types';
import type { Hit } from '../ui/search';

type Row = [lon: number, lat: number, kind: number, span: number, rank: number, countries: string, size: number, en: string, es: string | 0, pt: string | 0, fr: string | 0, de: string | 0, aka: string, ref: string];
export interface Place { lon: number; lat: number; kind: string; span: number; rank: number; countries: string[]; size: number; n: Record<Lang, string>; /** Its other names: those the card shows, and with them those it is only found by (~: the same in another language). */ aka: string[]; found: string[]; whole: string[]; ref: string }

let places: Place[] | null = null;
let asked: Promise<void> | null = null;

const KIND = (): Record<string, [icon: string, name: string]> => ({
  peak: ['⛰️', L('Mountain', 'Montaña')], volcano: ['🌋', L('Volcano', 'Volcán')], range: ['🏔️', L('Mountain range', 'Cordillera')], desert: ['🏜️', L('Desert', 'Desierto')],
  plateau: ['🟫', L('Plateau', 'Meseta')], plain: ['🌾', L('Plain', 'Llanura')], basin: ['🥣', L('Basin', 'Cuenca')], peninsula: ['📍', L('Peninsula', 'Península')], isthmus: ['📍', L('Isthmus', 'Istmo')],
  coast: ['🏖️', L('Coast', 'Costa')], region: ['🧭', L('Region', 'Región')], 'country-part': ['🧭', L('Region', 'Región')], continent: ['🌍', L('Continent', 'Continente')], island: ['🏝️', L('Island', 'Isla')], islands: ['🏝️', L('Islands', 'Islas')],
  ocean: ['🌊', L('Ocean', 'Océano')], sea: ['🌊', L('Sea', 'Mar')], gulf: ['🌊', L('Gulf', 'Golfo')], bay: ['🌊', L('Bay', 'Bahía')], strait: ['🌊', L('Strait', 'Estrecho')], river: ['🏞️', L('River', 'Río')], canal: ['🚢', Lc('a waterway', 'Canal', 'Canal')],
  lake: ['💧', L('Lake', 'Lago')], reservoir: ['💧', L('Reservoir', 'Embalse')], falls: ['💦', L('Waterfall', 'Cascada')], cape: ['📍', Lc('a point of land in the sea', 'Cape', 'Cabo')], delta: ['🔱', L('Delta', 'Delta')], valley: ['🏞️', L('Valley', 'Valle')],
  wetland: ['🦆', L('Wetlands', 'Humedales')], depression: ['⬇️', L('Depression', 'Depresión')], pass: ['⛰️', L('Mountain pass', 'Paso de montaña')], reef: ['🪸', L('Reef', 'Arrecife')], pole: ['🧭', Lc('North or South', 'Pole', 'Polo')], fjord: ['🌊', L('Fjord', 'Fiordo')],
  building: ['🏛️', L('Building or monument', 'Edificio o monumento')], district: ['🏙️', L('Part of a city', 'Parte de una ciudad')],
});

/** What a river, a lake or a mountain is also called with its kind before or after it ("Amazon River", "Everest"). */
function whole(kind: string, n: Record<Lang, string>): string[] {
  if (kind === 'river') return [`${n.en} River`, `River ${n.en}`, `Río ${n.es}`, `Rio ${n.pt}`, `Fleuve ${n.fr}`];
  if (kind === 'peak' || kind === 'volcano') return [...new Set(Object.values(n).map((x) => x.replace(/^(Mount|Monte|Mont|Volcán|Vulcão|Volcan|Pico|Cerro|Nevado)( del?)? /, '')))].filter((x) => !Object.values(n).includes(x));
  // "Pacific", "Mediterranean": without what it is.
  if (kind === 'ocean' || kind === 'sea') return [n.en.replace(/ (Ocean|Sea)$/, ''), n.es.replace(/^(Océano|Mar) (de(l| la)? )?/, ''), n.pt.replace(/^(Oceano|Mar) (d[aeo] )?/, ''), n.fr.replace(/^(Océan|Mer) (d(e|u|es) )?/, '')].filter((x) => x.length > 5);
  return [];
}

export function loadPlaces(): Promise<void> {
  asked ??= loadJSON<{ kinds: string[]; rows: Row[] }>('search/places.json').then((d) => {
    places = d.rows.map(([lon, lat, kind, span, rank, countries, size, en, es, pt, fr, de, aka, ref]) => {
      const n = { en, es: es || en, pt: pt || en, fr: fr || en, de: de || en }, names = aka ? aka.split('|') : [];
      return { lon, lat, kind: d.kinds[kind], span, rank, countries: countries ? countries.split(',') : [], size, n, aka: names.filter((a) => a[0] !== '~'), found: names.map((a) => a.replace('~', '')), whole: whole(d.kinds[kind], n), ref };
    });
  }).catch(() => { asked = null; });
  return asked;
}

/** The better known first: a sea before a brook of the same name, a famous peak before a village. */
const FAME = [15, 13, 10, 7, 4, 1, -2, -6];
const bonus = (p: Place) => FAME[Math.min(7, Math.max(0, p.rank))] - (p.kind === 'river' && p.rank > 4 ? 8 : 0);

/** The web-map zoom to land at for what is a point: close enough to tell it apart. */
const CLOSE: Record<string, number> = { peak: 8.5, volcano: 8.5, pass: 8.5, building: 13, district: 12, falls: 11 };

const nameOf = (p: Place) => p.n[lang()] ?? p.n.en;
const cname = (app: App, id: string) => { const m = app.data.meta[id]; return m ? nm(m.n, m.es) : id; };

function openCard(app: App, shell: Shell, p: Place) {
  const [icon, kind] = KIND()[p.kind];
  const rows: InfoRow[] = [];
  if (p.countries.length) rows.push({ icon: '📍', label: p.countries.length > 1 ? L('Countries', 'Países') : L('Country', 'País'), value: p.countries.map((c) => cname(app, c)).join(', ') });
  if (p.size && ['peak', 'volcano', 'pass', 'depression'].includes(p.kind)) rows.push({ icon: '📏', label: L('Height', 'Altura'), value: `${fmtNumber(p.size)} m` });
  if (p.aka.length) rows.push({ icon: '🏷️', label: p.aka.length > 1 ? L('Other names', 'Otros nombres') : L('Other name', 'Otro nombre'), value: p.aka.join(', ') });
  const wiki = { label: 'Wikipedia', href: /^Q\d+$/.test(p.ref) ? `https://www.wikidata.org/wiki/Special:GoToLinkedPage/${lang()}wiki/${p.ref}` : wikiSearch(p.kind === 'river' && lang() === 'en' && !/River|Río/.test(p.n.en) ? `${p.n.en} River` : nameOf(p)) };
  app.select(null);
  shell.card.showCustom(icon, nameOf(p), kind, rows, [wiki]);
}

/** A famous structure's text and its story; a building's architect and picture. */
async function openBuilding(app: App, shell: Shell, p: Place) {
  if (/^Q\d+$/.test(p.ref)) {
    const [{ loadArch }, { buildingCard }] = await Promise.all([import('../artguide/data'), import('../artguide/cards')]);
    const b = (await loadArch())?.buildings.find((x) => x.id === p.ref);
    if (!b) { openCard(app, shell, p); return; }
    app.select(null);
    buildingCard((...a) => { shell.card.showCustom(...a); }, b, null, null);
    return;
  }
  interface Item { id: string; name: { en: string; es: string }; icon: string; date: string; place: { en: string; es: string }; text: { en: string; es: string }; story: string; step: number }
  const d = await loadJSON<{ items: Item[] }>('structures/items.json').catch(() => null);
  const x = d?.items.find((i) => i.id === p.ref);
  if (!x) { openCard(app, shell, p); return; }
  const l = dataLang();
  app.select(null);
  shell.card.showCustom(x.icon, nameOf(p), nm(x.place.en, x.place.es), p.aka.length ? [{ icon: '🏷️', label: p.aka.length > 1 ? L('Other names', 'Otros nombres') : L('Other name', 'Otro nombre'), value: p.aka.join(', ') }] : [],
    [{ label: L('Open its story', 'Abrir su historia'), onClick: () => { shell.card.hide(); app.emit('open-story', 'structures', x.story, x.step); } }, { label: 'Wikipedia', href: wikiSearch(nameOf(p)) }], [x.text[l]]);
}

export function openPlace(app: App, shell: Shell, p: Place) {
  const v = app.renderer.view, close = CLOSE[p.kind];
  if (p.kind === 'building') void openBuilding(app, shell, p); else openCard(app, shell, p);
  if (close) app.flyTo(p.lon, p.lat, Math.min(v.maxZoom, v.zoom * Math.pow(2, close - v.webZoom) * (v.current.kind === 'flat' ? 0.8 : 1)));
  else shell.frame(p.lon, p.lat, Math.max(0.6, p.span * 1.15));
  const at = () => v.project(p.lon, p.lat);
  if (close || ['cape', 'lake', 'reservoir', 'river', 'canal', 'strait'].includes(p.kind)) ring(app, { at, ms: 6000 });
  else {
    // Its outline, where the landforms have one; the middle of a sea or a region that has no exact edge is ringed.
    void import('../layers/landforms').then((m) => m.landformShape(p.n.en.replace(/’/g, "'"), p.lon, p.lat)).catch(() => null).then((shape) => ring(app, shape ? { shape: shape as never, ms: 6000 } : { at, ms: 6000 }));
  }
}

/** The places that match, the best known first. */
export function searchPlaces(app: App, shell: Shell, q: string, score: (name: string) => number, scoreMt: (name: string) => number): Hit[] {
  if (!places) { void loadPlaces().then(() => shell.search.refresh()); return []; }
  const l = lang(), kinds = KIND(), out: (Hit & { p: Place })[] = [], typed = fold(q).trim();
  for (const p of places) {
    const sc = p.kind === 'peak' || p.kind === 'volcano' ? scoreMt : score;
    let s = Math.max(sc(p.n.en), sc(p.n.es), l === 'en' || l === 'es' ? 0 : sc(p.n[l]));
    // A sea without its "Sea" counts a little less: Tasmania is first the island.
    for (const w of p.whole) s = Math.max(s, sc(w) - (p.kind === 'sea' ? 8 : 0));
    const own = s;
    let also: string | undefined;
    for (const a of p.found) { const x = a.length <= 3 ? (fold(a) === typed ? 100 : 0) : sc(a); if (x > s && x >= 45) { s = x; also = a; } }
    // Far-fetched matches only for what is well known.
    if (s < 45 || (s < 60 && p.rank > 3)) continue;
    const [icon, kind] = kinds[p.kind];
    const where = p.countries.length > 3 ? '' : p.countries.map((c) => cname(app, c)).join(', ');
    out.push({ kind: 'place', lon: p.lon, lat: p.lat, label: nameOf(p), sub: [kind, p.size ? `${fmtNumber(p.size)} m` : '', where].filter(Boolean).join(' · '),
      icon, score: s + bonus(p), also: also && own < 60 ? { name: also, how: 'same' } : undefined, pick: () => openPlace(app, shell, p), p });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 9).map(({ p: _p, ...x }) => x);
}
