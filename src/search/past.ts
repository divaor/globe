// Countries, empires and civilisations that no longer exist, in the search box (v0.90.0): the Soviet Union, Yugoslavia,
// the Ottoman Empire, the Incas. By their names in the five languages and by the ones people use (USSR, Byzantium,
// Genghis Khan). Data: public/data/search/past.json (scripts/data/search/build-past.mjs, written by hand), asked for
// when the search opens. Choosing one opens Borders through time at the old map it is largest on, flies there,
// outlines it and says when it existed, its capital and which countries are there now; one that is on none of the 54
// maps shows the countries, or the states, of today in its place.
import { loadJSON } from '../data/store';
import { L, lang, nm, fileLang, fmtNumber, wikiSearch, type Lang } from '../app/i18n';
import { ring } from '../ui/ring';
import { fold, matcher } from '../ui/match';
import { fmtYears } from '../modes/stories';
import { loadRegions } from '../engine/regions';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { InfoRow } from '../layers/types';
import type { HistoryMode } from '../modes/history';
import type { Hit } from '../ui/search';

type Row = [id: string, kind: string, from: number, to: number, capital: string, capitalEs: string | 0, en: string, es: string | 0, pt: string | 0, fr: string | 0, de: string | 0, aka: string, map: number, keys: string, today: string, regions: string, lon: number, lat: number, span: number];
export interface PastState {
  id: string; /** A civilisation or people, rather than one state. */ people: boolean;
  from: number; to: number; capital: [string, string] | null; n: Record<Lang, string>; aka: string[];
  /** The old map it is on, and its names there (0: on none). */ map: number; keys: string[];
  today: string[]; regions: string; lon: number; lat: number; span: number;
}

let states: PastState[] | null = null;
/** Capitals the names files do not have: in Portuguese, French and German. */
let capitals: Record<string, string[]> = {};
let asked: Promise<void> | null = null;

export function loadPast(): Promise<void> {
  asked ??= loadJSON<{ rows: Row[]; capitals?: Record<string, string[]> }>('search/past.json').then((d) => {
    capitals = d.capitals ?? {};
    states = d.rows.map(([id, kind, from, to, cen, ces, en, es, pt, fr, de, aka, map, keys, today, regions, lon, lat, span]) => ({
      id, people: kind.includes('c'), from, to, capital: cen ? [cen, ces || cen] : null, n: { en, es: es || en, pt: pt || en, fr: fr || en, de: de || en },
      aka: aka ? aka.split('|') : [], map, keys: keys ? keys.split('|') : [], today: today ? today.split(',') : [], regions, lon, lat, span,
    }));
  }).catch(() => { asked = null; });
  return asked;
}

const nameOf = (p: PastState) => p.n[lang()] ?? p.n.en;
const years = (p: PastState) => fmtYears(String(p.from), String(p.to));

/** "Vienna, Budapest": each city by its name in the reader's language. */
function capital(p: PastState): string {
  if (!p.capital) return '';
  const [en, es] = p.capital;
  if (!fileLang()) return lang() === 'es' ? es : en;
  const i = ['pt', 'fr', 'de'].indexOf(lang());
  return en.replace(/[^,()]+/g, (x) => { const b = x.trim(); return b ? x.replace(b, capitals[b]?.[i] ?? nm(b)) : x; });
}

function card(app: App, shell: Shell, p: PastState, on: { map: string; area: number } | null) {
  const cname = (id: string) => { const m = app.data.meta[id]; return m ? nm(m.n, m.es) : id; };
  const shown = p.today.length > 9 ? 7 : p.today.length, rest = p.today.length - shown;
  const names = p.today.slice(0, shown).map(cname).join(', ');
  const caps = capital(p);
  const rows: InfoRow[] = [
    { icon: '📅', label: L('Years', 'Años'), value: years(p) },
    ...(caps ? [{ icon: '🏛️', label: caps.includes(', ') ? L('Capitals', 'Capitales') : L('Capital', 'Capital'), value: caps }] : []),
    ...(names ? [{ icon: '📍', label: L('There today', 'Hoy allí'), value: rest ? L('{0} and {1} more', '{0} y {1} más', names, rest) : names }] : []),
    ...(on ? [{ icon: '📐', label: L('Area on this map', 'Superficie en este mapa'), value: `${fmtNumber(on.area)} km²` }, { icon: '🗺️', label: L('Map shown', 'Mapa mostrado'), value: on.map }] : []),
  ];
  const note = on ? L('Move the dates below to see its borders change.', 'Mueve las fechas de abajo para ver cambiar sus fronteras.')
    : p.regions ? L('None of the old maps of the app shows it: the outline is today’s regions there.', 'Ningún mapa antiguo de la app lo muestra: el contorno es el de las regiones de hoy.')
      : L('None of the old maps of the app shows it: the outline is today’s countries there.', 'Ningún mapa antiguo de la app lo muestra: el contorno es el de los países de hoy.');
  shell.card.showCustom('🏛️', nameOf(p), p.people ? L('Civilisation of the past', 'Civilización del pasado') : L('No longer exists', 'Ya no existe'), rows, [{ label: 'Wikipedia', href: wikiSearch(nameOf(p).replace(/ \([\d–]+\)$/, '')) }], [note]);
}

const collection = (features: unknown[]) => ({ type: 'FeatureCollection', features }) as never;

export function openPast(app: App, shell: Shell, p: PastState) {
  const fly = () => shell.frame(p.lon, p.lat, Math.max(1.5, p.span * 1.2));
  if (p.map) {
    app.emit('open-borders', p.map, (h: HistoryMode) => {
      const land = h.landsOf(p.map, p.keys);
      const km2 = land.reduce((a, s) => a + s.area, 0) * 6371 * 6371, round = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, km2))) - 1);
      card(app, shell, p, { map: h.mapLabel(p.map), area: Math.round(km2 / round) * round });
      fly();
      if (land.length) ring(app, { shape: collection(land.map((s) => s.feature)), ms: 7000 });
    });
    return;
  }
  void (async () => {
    await shell.leaveMode();
    app.select(null);
    card(app, shell, p, null);
    fly();
    let shapes: unknown[] = [];
    if (p.regions) {
      const [c, list] = p.regions.split(':'), want = new Set(list.split(','));
      shapes = (await loadRegions().catch(() => null))?.regions.filter((r) => r.country === c && want.has(r.name)).map((r) => r.shape.feature) ?? [];
    }
    if (!shapes.length) { const level = app.data.best('50m'); shapes = p.today.flatMap((id) => { const s = level.byId.get(id); return s ? [s.feature] : []; }); }
    ring(app, { shape: collection(shapes), ms: 7000 });
  })();
}

/** Those that match, the best first. */
export function searchPast(app: App, shell: Shell, q: string, score: (name: string) => number): Hit[] {
  if (!states) { void loadPast().then(() => shell.search.refresh()); return []; }
  const l = lang(), typed = fold(q).trim(), plain = matcher(q), out: Hit[] = [];
  for (const p of states) {
    const own = Math.max(score(p.n.en), score(p.n.es), l === 'en' || l === 'es' ? 0 : score(p.n[l]));
    let s = own, also: string | undefined;
    // Short names (GDR, HRE) only whole.
    for (const a of p.aka) { const x = a.length <= 4 ? (fold(a) === typed ? 100 : 0) : plain(a); if (x > s && x >= 60) { s = x; also = a; } }
    if (s < 60) continue;
    out.push({
      kind: 'place', lon: p.lon, lat: p.lat, label: nameOf(p), icon: '🏛️', score: s + (s === 100 ? 8 : 3),
      sub: `${years(p)} · ${p.people ? L('Civilisation of the past', 'Civilización del pasado') : L('No longer exists', 'Ya no existe')}`,
      also: also && own < 60 ? { name: also, how: 'same' } : undefined, pick: () => openPast(app, shell, p),
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}
