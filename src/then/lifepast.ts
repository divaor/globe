// Life in the past (v0.69.0): how people lived in each polity of the Time machine's border maps (life expectancy,
// income, food, government, languages, beliefs, women's lives), compared with home today, and where one would have
// wanted to live. Hand-written profiles (public/data/lifepast/past.json, scripts/data/lifepast/) for the past; from 1800 the
// numbers come from Gapminder by today's countries under each polity (public/data/lifepast/countries.json), and today
// they are today's countries'.
import { loadJSON } from '../data/store';
import { L, Lc, fmtNumber, lang } from '../app/i18n';
import { LC } from '../layers/context';
import { dateText } from './filters';
import { thisYear } from './when';
import type { InfoRow } from '../layers/types';

type Two = [string, string?];
export interface Vals {
  life?: number; adult?: number; child?: number; gdp?: number; literacy?: number; height?: number; unfree?: number; war?: number; pop?: number;
  gov?: string; govText?: Two; food?: string; foodText?: Two; family?: string; langs?: Two[]; beliefs?: Two; women?: Two; daily?: Two;
}
/** `where` (v0.76.0): boxes that limit a name to part of the world, for a map's name that covers far-apart places (the
 *  "Hunters-gatherers" of 8,000 BC are both Madagascar and Sardinia). */
export interface Profile { id: string; n: Two; names?: string[]; areas?: [number, number, number, number][]; where?: [number, number, number, number][]; from: number; to: number; base: Vals; e: (Vals & { f: number })[]; src: string[] }
interface PastData { p: Profile[] }
interface CountryData {
  years: number[]; lex: Record<string, (number | null)[]>; gdp: Record<string, (number | null)[]>; child: Record<string, (number | null)[]>;
  regime: Record<string, (number | null)[]>; w: Record<string, Record<string, [string, number][]>>;
}
interface Facts { data: Record<string, { life_expectancy?: number; literacy_pct?: number; height_male_cm?: number; languages?: string[]; language_family?: string; government_type?: string }> }

let past: PastData | null = null, countries: CountryData | null = null, facts: Facts | null = null;
let byName = new Map<string, Profile[]>();
let loading: Promise<void> | null = null;

/** Loads the profiles, the countries' numbers and today's facts (once). */
export function loadLife(): Promise<void> {
  return (loading ??= Promise.all([
    loadJSON<PastData>('lifepast/past.json'), loadJSON<CountryData>('lifepast/countries.json'), loadJSON<Facts>('attributes/countries.json').catch(() => null),
  ]).then(([p, c, f]) => {
    past = p; countries = c; facts = f;
    byName = new Map();
    for (const pr of p.p) for (const n of pr.names ?? []) { if (!byName.has(n)) byName.set(n, []); byName.get(n)!.push(pr); }
    LC.notify?.(); LC.requestRender();
  }, (e) => { loading = null; throw e; }));
}
export const lifeReady = () => !!past && !!countries;
/** A profile's own values at a year, once loaded (Customs of the past: how many children lived). */
export function lifeOfProfile(id: string, y: number): Vals | null { const p = past?.p.find((x) => x.id === id); return p ? valuesAt(p, Math.min(p.to, Math.max(p.from, y))) : null; }
/** Whether a name's profiles hold only part of the world (`where`), so a polity of that name is looked at part by part. */
export const namePartly = (name: string) => (byName.get(name) ?? []).some((p) => !!p.where);

const inBox = (lp: [number, number], b: [number, number, number, number]) => lp[0] >= b[0] && lp[0] <= b[2] && lp[1] >= b[1] && lp[1] <= b[3];
/** The profile of a polity on the map of `mapYear`: by its name (where its profile has boxes, only inside them), else
 *  the smallest box its label point is in. */
export function profileOf(name: string, lp: [number, number], mapYear: number): Profile | null {
  for (const p of byName.get(name) ?? []) if (p.from <= mapYear && mapYear <= p.to && (!p.where || p.where.some((b) => inBox(lp, b)))) return p;
  let best: Profile | null = null, bestA = Infinity;
  for (const p of past?.p ?? []) {
    if (!p.areas || p.from > mapYear || mapYear > p.to) continue;
    for (const b of p.areas) {
      if (lp[0] < b[0] || lp[0] > b[2] || lp[1] < b[1] || lp[1] > b[3]) continue;
      const a = (b[2] - b[0]) * (b[3] - b[1]);
      if (a < bestA) { bestA = a; best = p; }
    }
  }
  return best;
}
/** A profile's values at a date: its base, and the era in force (the date kept within its years). */
export function valuesAt(p: Profile, y: number): Vals {
  const d = Math.max(p.from, Math.min(p.to, y));
  let era: Vals | null = null;
  for (const e of p.e) if (e.f <= d) era = e;
  const { f: _f, ...v } = (era ?? {}) as Vals & { f?: number };
  return { ...p.base, ...v };
}

// ---- Today's countries' numbers (from 1800) ------------------------------------------------------------------------
/** A country's value of a series at a year (between the five-yearly points; the last one after them). */
function seriesAt(s: Record<string, (number | null)[]> | undefined, iso: string, y: number): number | null {
  const v = s?.[iso], ys = countries?.years;
  if (!v || !ys || y < ys[0]) return null;
  const i = Math.min(ys.length - 1, Math.floor((y - ys[0]) / (ys[1] - ys[0])));
  const a = v[i], b = v[i + 1];
  if (a == null) return null;
  if (b == null || i + 1 >= ys.length) return a;
  return a + (b - a) * Math.max(0, Math.min(1, (y - ys[i]) / (ys[i + 1] - ys[i])));
}
const REG_AT = (iso: string, y: number): number | null => {
  const v = countries?.regime[iso], ys = countries?.years;
  if (!v || !ys || y < ys[0]) return null;
  return v[Math.min(ys.length - 1, Math.floor((y - ys[0]) / (ys[1] - ys[0])))] ?? null;
};
export interface DataVals { life?: number; gdp?: number; child?: number; regime?: number }
/** A polity's numbers at a date from today's countries under it (maps from 1800), weighted by their people. */
export function polityData(mapYear: number, name: string, y: number): DataVals | null {
  const w = countries?.w[mapYear]?.[name];
  if (!w?.length || y < 1800) return null;
  const mean = (s: Record<string, (number | null)[]>) => {
    let t = 0, k = 0;
    for (const [iso, share] of w) { const v = seriesAt(s, iso, y); if (v != null) { t += v * share; k += share; } }
    return k >= 0.5 ? t / k : undefined;
  };
  // The regime of the country with most of its people.
  let regime: number | undefined;
  for (const [iso] of w) { const r = REG_AT(iso, y); if (r != null) { regime = r; break; } }
  const out: DataVals = { life: mean(countries!.lex), gdp: mean(countries!.gdp), child: mean(countries!.child), regime };
  return out.life != null || out.gdp != null ? out : null;
}

/** Everything about a polity at a date: the profile's values, with the data's numbers over them from 1800. */
export interface LifeThen { p: Profile | null; v: Vals; data: DataVals | null; regime?: number }
export function lifeOf(name: string, lp: [number, number], mapYear: number, y: number): LifeThen | null {
  const p = profileOf(name, lp, mapYear);
  const data = polityData(mapYear, name, y);
  if (!p && !data) return null;
  const v: Vals = p ? valuesAt(p, y) : {};
  if (data) {
    if (data.life != null) v.life = Math.round(data.life);
    if (data.gdp != null) v.gdp = data.gdp;
    if (data.child != null) v.child = data.child;
  }
  return { p, v, data, regime: data?.regime };
}

/** Today's country: its numbers now (the last year of the data) and its facts. */
export function todayOf(iso: string): Vals & { regime?: number; govNow?: string; langCodes?: string[] } | null {
  if (!countries) return null;
  const y = thisYear(), f = facts?.data[iso];
  const life = seriesAt(countries.lex, iso, y) ?? f?.life_expectancy ?? null, gdp = seriesAt(countries.gdp, iso, y);
  if (life == null && gdp == null) return null;
  return {
    life: life == null ? undefined : Math.round(life * 10) / 10, gdp: gdp ?? undefined, child: seriesAt(countries.child, iso, y) ?? undefined,
    literacy: f?.literacy_pct, height: f?.height_male_cm, unfree: 0, war: 0, family: f?.language_family,
    regime: REG_AT(iso, y) ?? undefined, govNow: f?.government_type, langCodes: f?.languages,
  };
}

// ---- Where one would have wanted to live ---------------------------------------------------------------------------
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** What a missing value is taken as, for the score: the time's usual. */
function usual(k: 'literacy' | 'unfree' | 'war', y: number): number {
  if (k === 'literacy') return y < 1500 ? 5 : y < 1800 ? 12 : y < 1900 ? 30 : y < 1950 ? 55 : 80;
  if (k === 'unfree') return y < 1850 ? 10 : 0;
  return 1;
}
/**
 * A good-life score, 0–100: life expectancy 35%, income 30%, freedom (not enslaved or a serf) 15%, reading 10%, peace
 * 10%. Life from 20 to 85 years; income on a log scale from $700 to $80,000 a year (2017 dollars).
 */
export function scoreOf(v: Vals, y: number): number | null {
  if (v.life == null || v.gdp == null) return null;
  const Lf = clamp((v.life - 20) / 65), G = clamp(Math.log(v.gdp / 700) / Math.log(80000 / 700));
  const R = (v.literacy ?? usual('literacy', y)) / 100, F = 1 - (v.unfree ?? usual('unfree', y)) / 100, P = 1 - (v.war ?? usual('war', y)) / 3;
  return Math.round(100 * (0.35 * Lf + 0.3 * G + 0.1 * R + 0.15 * F + 0.1 * P));
}

// ---- Words -------------------------------------------------------------------------------------------------------
export const two = (t: Two | undefined): string => (!t ? '' : lang() === 'es' && t[1] ? t[1] : t[0]);
export const GOV: Record<string, string> = {
  band: '#7fb069', chiefdom: '#b5c85a', 'city-states': '#4ea8de', kingdom: '#e09f3e', empire: '#b23a48', theocracy: '#a37fd6', feudal: '#8d6e63',
  republic: '#3fb8a5', democracy: '#2f7f73', nomads: '#f4a259', colony: '#9aa5b1', dictatorship: '#5c4d7d',
  'regime-0': '#6d597a', 'regime-1': '#c06c84', 'regime-2': '#5fa8d3', 'regime-3': '#1d7874',
};
export function govName(k: string): string {
  switch (k) {
    case 'band': return L('Bands of families, no rulers', 'Grupos de familias, sin gobernantes');
    case 'chiefdom': return L('Chiefs and tribes', 'Jefes y tribus');
    case 'city-states': return L('City-states', 'Ciudades-estado');
    case 'kingdom': return L('A kingdom', 'Un reino');
    case 'empire': return L('An empire', 'Un imperio');
    case 'theocracy': return L('Ruled by priests or religious law', 'Gobernado por sacerdotes o la ley religiosa');
    case 'feudal': return L('Lords and vassals', 'Señores y vasallos');
    case 'republic': return L('A republic: only some could vote', 'Una república: solo algunos votaban');
    case 'democracy': return L('A democracy', 'Una democracia');
    case 'nomads': return L('Nomad tribes under a khan', 'Tribus nómadas bajo un kan');
    case 'colony': return L('A colony, ruled from overseas', 'Una colonia, gobernada desde ultramar');
    case 'dictatorship': return L('A dictatorship or one party', 'Una dictadura o un partido único');
    case 'regime-0': return L('No real elections', 'Sin elecciones reales');
    case 'regime-1': return L('Elections, but not free or fair', 'Elecciones, pero no libres ni justas');
    case 'regime-2': return L('Free elections', 'Elecciones libres');
    case 'regime-3': return L('Free elections and strong rights', 'Elecciones libres y derechos firmes');
    default: return k;
  }
}
export const FOOD: Record<string, string> = {
  wheat: '#e0b44c', rice: '#7cc576', millet: '#c98d4a', maize: '#f2d23c', roots: '#9b6a43', herding: '#d46a6a', fish: '#4fa3d9', foraging: '#6b8e4e', mixed: '#b07cc6',
};
export function foodName(k: string): string {
  switch (k) {
    case 'wheat': return L('Wheat and barley', 'Trigo y cebada');
    case 'rice': return L('Rice', 'Arroz');
    case 'millet': return L('Millet and sorghum', 'Mijo y sorgo');
    case 'maize': return L('Maize, beans and squash', 'Maíz, frijoles y calabaza');
    case 'roots': return L('Potatoes, cassava, yams, taro', 'Papas, yuca, ñame, taro');
    case 'herding': return L('Meat and milk of herds', 'Carne y leche de los rebaños');
    case 'fish': return L('Fish and sea mammals', 'Pescado y mamíferos marinos');
    case 'foraging': return L('Wild plants and game', 'Plantas silvestres y caza');
    case 'mixed': return L('A varied diet, with meat and sugar', 'Una dieta variada, con carne y azúcar');
    default: return k;
  }
}
export const FAMILY: Record<string, string> = {
  'indo-european': '#e07a5f', uralic: '#6a994e', turkic: '#9d4edd', mongolic: '#c77dff', tungusic: '#b5838d', 'afro-asiatic': '#f2cc8f', kartvelian: '#9a8c98',
  'sino-tibetan': '#e63946', austroasiatic: '#2ec4b6', 'kra-dai': '#80cbc4', austronesian: '#3d8bd9', dravidian: '#ff9f1c', japonic: '#ff6f91', koreanic: '#ffca3a',
  'niger-congo': '#81b29a', 'nilo-saharan': '#8ac926', khoisan: '#bc6c25', australian: '#dda15e', 'eskimo-aleut': '#a9d6e5', 'na-dene': '#90be6d', algic: '#43aa8b',
  iroquoian: '#577590', siouan: '#f9844a', 'uto-aztecan': '#f94144', mayan: '#f3722c', 'oto-manguean': '#f8961e', chibchan: '#4d908e', quechuan: '#277da1',
  aymaran: '#90e0ef', arawakan: '#52b788', cariban: '#b7e4c7', tupian: '#95d5b2', isolate: '#adb5bd', other: '#ced4da',
};
export function familyName(k: string): string {
  switch (k) {
    case 'indo-european': return Lc('language family', 'Indo-European', 'Indoeuropeas');
    case 'uralic': return Lc('language family', 'Uralic', 'Urálicas');
    case 'turkic': return Lc('language family', 'Turkic', 'Túrquicas');
    case 'mongolic': return Lc('language family', 'Mongolic', 'Mongólicas');
    case 'tungusic': return Lc('language family', 'Tungusic', 'Tungúsicas');
    case 'afro-asiatic': return Lc('language family', 'Afro-Asiatic', 'Afroasiáticas');
    case 'kartvelian': return Lc('language family', 'Kartvelian', 'Kartvelianas');
    case 'sino-tibetan': return Lc('language family', 'Sino-Tibetan', 'Sinotibetanas');
    case 'austroasiatic': return Lc('language family', 'Austroasiatic', 'Austroasiáticas');
    case 'kra-dai': return Lc('language family', 'Kra-Dai', 'Kra-dai');
    case 'austronesian': return Lc('language family', 'Austronesian', 'Austronesias');
    case 'dravidian': return Lc('language family', 'Dravidian', 'Drávidas');
    case 'japonic': return Lc('language family', 'Japonic', 'Japónicas');
    case 'koreanic': return Lc('language family', 'Korean', 'Coreano');
    case 'niger-congo': return Lc('language family', 'Niger-Congo', 'Níger-Congo');
    case 'nilo-saharan': return Lc('language family', 'Nilo-Saharan', 'Nilo-saharianas');
    case 'khoisan': return Lc('language family', 'Khoisan, with clicks', 'Joisanas, con chasquidos');
    case 'australian': return Lc('language family', 'Australian Aboriginal', 'Aborígenes australianas');
    case 'eskimo-aleut': return Lc('language family', 'Eskimo-Aleut', 'Esquimo-aleutianas');
    case 'na-dene': return Lc('language family', 'Na-Dene', 'Na-dené');
    case 'algic': return Lc('language family', 'Algic', 'Álgicas');
    case 'iroquoian': return Lc('language family', 'Iroquoian', 'Iroquesas');
    case 'siouan': return Lc('language family', 'Siouan', 'Siux');
    case 'uto-aztecan': return Lc('language family', 'Uto-Aztecan', 'Yutoaztecas');
    case 'mayan': return Lc('language family', 'Mayan', 'Mayas');
    case 'oto-manguean': return Lc('language family', 'Oto-Manguean', 'Otomangues');
    case 'chibchan': return Lc('language family', 'Chibchan', 'Chibchas');
    case 'quechuan': return Lc('language family', 'Quechuan', 'Quechuas');
    case 'aymaran': return Lc('language family', 'Aymaran', 'Aimaras');
    case 'arawakan': return Lc('language family', 'Arawakan', 'Arahuacas');
    case 'cariban': return Lc('language family', 'Cariban', 'Caribes');
    case 'tupian': return Lc('language family', 'Tupian', 'Tupíes');
    case 'isolate': return Lc('language family', 'A language on its own', 'Una lengua aislada');
    default: return L('Other families', 'Otras familias');
  }
}

/** Income per person, as said: "$1,700 a year". */
export const money = (v: number) => L('${0} a year', '{0} US$ al año', fmtNumber(Math.round(v / (v >= 10000 ? 1000 : 100)) * (v >= 10000 ? 1000 : 100)));
/** A part of something in words: "about a tenth", "about half", "about 3 times". */
function times(a: number, b: number): string {
  const r = a / b;
  if (r >= 1.5) return L('about {0} times as much', 'unas {0} veces más', fmtNumber(Math.round(r * (r < 10 ? 2 : 1)) / (r < 10 ? 2 : 1)));
  if (r >= 0.8) return L('about the same', 'más o menos lo mismo');
  if (r >= 0.4) return L('about half', 'cerca de la mitad');
  return L('about 1/{0}', 'cerca de 1/{0}', fmtNumber(Math.round(1 / r)));
}

/** The rows of a polity's life card at a date, against home today (`home`, its name). */
export function lifeRows(t: LifeThen, y: number, home: { name: string; v: ReturnType<typeof todayOf> } | null): InfoRow[] {
  const v = t.v, h = home?.v ?? null, rows: InfoRow[] = [];
  /** The same at home today, on a line of its own under the value. */
  const vs = (now: string) => (home ? [L('{0} today: {1}', '{0} hoy: {1}', home.name, now)] : []);
  if (v.life != null) {
    rows.push({ icon: '❤️', label: L('Life expectancy at birth', 'Esperanza de vida al nacer'), value: L('About {0} years', 'Unos {0} años', Math.round(v.life)),
      more: [...(v.adult != null && y < 1900 ? [L('Those who reached 15 lived to about {0}', 'Quien llegaba a los 15 vivía hasta unos {0}', v.adult)] : []),
        ...(h?.life != null ? vs(L('{0} years', '{0} años', Math.round(h.life))) : [])] });
  }
  if (v.child != null) rows.push({ icon: '👶', label: L('Children dying before 5', 'Niños que morían antes de los 5'), value: L('About {0} in 100', 'Unos {0} de cada 100', Math.round(v.child)), more: h?.child != null ? vs(fmtNumber(h.child, h.child < 10 ? 1 : 0)) : [] });
  if (v.gdp != null) rows.push({ icon: '💰', label: L('Income per person', 'Ingreso por persona'), value: money(v.gdp), more: h?.gdp != null ? vs(`${money(h.gdp)} (${times(v.gdp, h.gdp)})`) : [] });
  if (v.foodText || v.food) rows.push({ icon: '🍞', label: L('What people ate', 'Qué se comía'), value: v.foodText ? two(v.foodText) : foodName(v.food!) });
  const gov = v.govText ? two(v.govText) : v.gov ? govName(v.gov) : t.regime != null ? govName(`regime-${t.regime}`) : '';
  if (gov) rows.push({ icon: '🏛️', label: L('Government', 'Gobierno'), value: gov });
  if (v.langs?.length) rows.push({ icon: '🗣️', label: L('Languages', 'Idiomas'), value: `${v.langs.map(two).join(', ')}${v.family ? ` (${familyName(v.family)})` : ''}` });
  if (v.beliefs) rows.push({ icon: '🙏', label: L('Beliefs', 'Creencias'), value: two(v.beliefs) });
  if (v.literacy != null) rows.push({ icon: '📖', label: L('Could read', 'Sabían leer'), value: L('About {0}%', 'Cerca del {0} %', Math.round(v.literacy)), more: h?.literacy != null ? vs(`${Math.round(h.literacy)} %`) : [] });
  if (v.unfree != null && v.unfree >= 3) rows.push({ icon: '⛓️', label: L('Enslaved or serfs', 'Esclavos o siervos'), value: L('About {0}% of the people', 'Cerca del {0} % de la gente', Math.round(v.unfree)) });
  if (v.height != null) rows.push({ icon: '📏', label: L('Height of men', 'Estatura de los hombres'), value: L('About {0} cm', 'Unos {0} cm', Math.round(v.height)), more: h?.height != null ? vs(`${Math.round(h.height)} cm`) : [] });
  if (v.women) rows.push({ icon: '👩', label: L('Women', 'Las mujeres'), value: two(v.women) });
  if (v.pop != null && !t.data) rows.push({ icon: '👥', label: L('People', 'Personas'), value: L('About {0} (an estimate)', 'Unos {0} (una estimación)', fmtNumber(roundTwo(v.pop))) });
  return rows;
}
const roundTwo = (n: number) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; };

/** Where the card's numbers come from. */
export function sourcesOf(t: LifeThen, y: number): string {
  const parts: string[] = [];
  if (t.p && (!t.data || y < 1800)) parts.push(...t.p.src);
  if (t.data) parts.push(L('Gapminder (life expectancy, income, children), {0}', 'Gapminder (esperanza de vida, ingreso, niños), {0}', dateText(y)));
  return parts.join('; ');
}
