// The Time machine's dates (v0.65.0): one date for the whole app, from the Earth's first days to today. No page or
// language needed here (scripts/test/then.mjs tests it in Node).
//
// A date is a historical year: 1492, -500 for 500 BC (there is no year 0), and fractions for the deep past, where a
// year is just a step on the way (66 million years ago is the year 2026 − 66,000,000). `null` everywhere means today.

/** This year (the end of the bar). */
export const thisYear = () => new Date().getFullYear();

/** A historical year as an astronomical one (1 BC is 0, 2 BC is −1), for counting years between dates. */
export const astro = (y: number) => (y > 0 ? y : y + 1);
/** And back (0 is 1 BC). */
export const fromAstro = (a: number) => (a > 0 ? a : a - 1);

/** Years before `now` (0 for this year and the future). */
export function agoOf(y: number, now = thisYear()): number { return Math.max(0, now - astro(y)); }
/** The year a number of years before `now`. */
export function yearOfAgo(a: number, now = thisYear()): number { return fromAstro(now - a); }
/** Millions of years ago. */
export const maOf = (y: number, now = thisYear()) => agoOf(y, now) / 1e6;
export const yearOfMa = (ma: number, now = thisYear()) => yearOfAgo(ma * 1e6, now);

/** The age of the Earth, in years. */
export const EARTH_AGO = 4.54e9;
/** The oldest date of the bar. */
export const OLDEST = () => yearOfAgo(EARTH_AGO);

/**
 * Which picture of the Earth a date gets:
 * - `history`: the borders of the time (from 10,000 BC);
 * - `ice`: today's land with the sea level and ice of the time (to 2.6 million years ago, the start of the ice ages);
 * - `deep`: the moving continents and Deep time's look of the planet (before that, to the Earth's first days).
 */
export type Age = 'history' | 'ice' | 'deep';
export const HISTORY_FROM = -10000;
export const ICE_AGO = 2.6e6;
export function ageOf(y: number, now = thisYear()): Age {
  if (y >= HISTORY_FROM) return 'history';
  return agoOf(y, now) <= ICE_AGO + 1 ? 'ice' : 'deep';
}

// ---- The bar's scale: recent centuries get room, the deep past is squeezed ------------------------------------------

/** [position on the bar 0–1, years ago], oldest first; between two knots the bar is even in log(years ago + 1). */
const KNOTS: [number, number][] = [
  [0, 4.54e9], [0.06, 2.5e9], [0.12, 1e9], [0.17, 541e6], [0.22, 252e6], [0.27, 66e6], [0.31, 23e6], [0.35, 2.6e6],
  [0.40, 300e3], [0.45, 50e3], [0.50, 12e3], [0.56, 5000], [0.63, 2000], [0.72, 1000], [0.80, 500], [0.87, 200], [0.93, 60], [1, 0],
];
const lg = (a: number) => Math.log10(a + 1);

/** Where a number of years ago sits on the bar (0 the Earth's first days, 1 today). */
export function posOfAgo(a: number): number {
  if (a >= KNOTS[0][1]) return 0;
  if (a <= 0) return 1;
  for (let i = 1; i < KNOTS.length; i++) {
    const [p0, a0] = KNOTS[i - 1], [p1, a1] = KNOTS[i];
    if (a >= a1) return p0 + ((lg(a0) - lg(a)) / (lg(a0) - lg(a1))) * (p1 - p0);
  }
  return 1;
}
/** How many years ago a place on the bar is. */
export function agoOfPos(p: number): number {
  if (p <= 0) return KNOTS[0][1];
  if (p >= 1) return 0;
  for (let i = 1; i < KNOTS.length; i++) {
    const [p0, a0] = KNOTS[i - 1], [p1, a1] = KNOTS[i];
    if (p <= p1) { const l = lg(a0) + ((p - p0) / (p1 - p0)) * (lg(a1) - lg(a0)); return Math.max(0, 10 ** l - 1); }
  }
  return 0;
}
export const posOf = (y: number | null, now = thisYear()) => (y == null ? 1 : posOfAgo(agoOf(y, now)));

/**
 * A round date near a place on the bar: whole years in history, round thousands, then millions (so the label does not
 * flicker through 1,492.37 while dragging).
 */
export function yearAtPos(p: number, now = thisYear()): number | null {
  const a = agoOfPos(p);
  if (a < 0.5) return null;
  const y = yearOfAgo(a, now);
  if (y >= -10000) { const r = Math.round(y); return r === 0 ? -1 : r >= now ? null : r; }
  return yearOfAgo(roundAgo(a), now);
}
/** Years ago rounded to what the label shows. */
export function roundAgo(a: number): number {
  const step = a < 50e3 ? 100 : a < 1e6 ? 1000 : a < 10e6 ? 10e3 : a < 100e6 ? 100e3 : a < 1e9 ? 1e6 : 10e6;
  return Math.max(step, Math.round(a / step) * step);
}

// ---- Stops: the important dates ---------------------------------------------------------------------------------------

export interface Stop {
  /** The year (negative: BC; the deep past: the year that many years ago). */
  y: number;
  /** Years ago, for stops given that way (exact whatever this year is). */
  ago?: number;
  /** What it is ("Columbus reaches the Americas"). */
  en: string; es: string;
}
const ya = (ago: number): Pick<Stop, 'y' | 'ago'> => ({ y: NaN, ago });
/** Oldest first. History stops are on the years of the border maps, so each one shows real borders. */
const STOP_LIST: Stop[] = [
  { ...ya(4.54e9), en: 'The Earth forms', es: 'Se forma la Tierra' },
  { ...ya(4.4e9), en: 'The first oceans', es: 'Los primeros océanos' },
  { ...ya(3.5e9), en: 'The first life', es: 'La primera vida' },
  { ...ya(2.4e9), en: 'Oxygen fills the air', es: 'El oxígeno llena el aire' },
  { ...ya(1e9), en: 'Rodinia, a supercontinent', es: 'Rodinia, un supercontinente' },
  { ...ya(650e6), en: 'Snowball Earth', es: 'La Tierra bola de nieve' },
  { ...ya(520e6), en: 'The Cambrian explosion', es: 'La explosión cámbrica' },
  { ...ya(445e6), en: 'The first mass extinction', es: 'La primera extinción masiva' },
  { ...ya(375e6), en: 'Fish walk onto land', es: 'Los peces salen a tierra' },
  { ...ya(300e6), en: 'The coal forests', es: 'Los bosques del carbón' },
  { ...ya(252e6), en: 'The Great Dying', es: 'La Gran Mortandad' },
  { ...ya(201e6), en: 'Pangea starts to split', es: 'Pangea empieza a dividirse' },
  { ...ya(150e6), en: 'The first birds', es: 'Las primeras aves' },
  { ...ya(100e6), en: 'Dinosaurs everywhere', es: 'Dinosaurios por todas partes' },
  { ...ya(66e6), en: 'The asteroid', es: 'El asteroide' },
  { ...ya(56e6), en: 'The hottest world', es: 'El mundo más caluroso' },
  { ...ya(34e6), en: 'Antarctica freezes', es: 'La Antártida se congela' },
  { ...ya(7e6), en: 'Our line splits from the chimpanzees', es: 'Nuestro linaje se separa de los chimpancés' },
  { ...ya(2.6e6), en: 'The ice ages begin', es: 'Empiezan las glaciaciones' },
  { ...ya(300e3), en: 'The first Homo sapiens', es: 'Los primeros Homo sapiens' },
  { y: -123000, en: 'A warm time between ice ages', es: 'Un período cálido entre glaciaciones' },
  { ...ya(70e3), en: 'Out of Africa', es: 'La salida de África' },
  { ...ya(40e3), en: 'The last Neanderthals, cave art', es: 'Los últimos neandertales, el arte rupestre' },
  { ...ya(21e3), en: 'The coldest point of the last ice age', es: 'El momento más frío de la última glaciación' },
  { y: -10000, en: 'The end of the ice age', es: 'El fin de la glaciación' },
  { y: -8000, en: 'The first farmers', es: 'Los primeros agricultores' },
  { y: -5000, en: 'Villages and copper', es: 'Aldeas y cobre' },
  { y: -3000, en: 'The first cities and writing', es: 'Las primeras ciudades y la escritura' },
  { y: -2000, en: 'Bronze Age kingdoms', es: 'Los reinos de la Edad del Bronce' },
  { y: -1500, en: 'Egypt’s New Kingdom', es: 'El Imperio Nuevo de Egipto' },
  { y: -1000, en: 'The Iron Age', es: 'La Edad del Hierro' },
  { y: -500, en: 'Persia, Greece and China’s states', es: 'Persia, Grecia y los estados de China' },
  { y: -323, en: 'Alexander’s empire', es: 'El imperio de Alejandro' },
  { y: -1, en: 'The year 1', es: 'El año 1' },
  { y: 100, en: 'Rome at its largest', es: 'Roma en su máxima extensión' },
  { y: 400, en: 'Rome splits in two', es: 'Roma se divide en dos' },
  { y: 600, en: 'After Rome', es: 'Después de Roma' },
  { y: 800, en: 'Charlemagne', es: 'Carlomagno' },
  { y: 1000, en: 'The year 1000', es: 'El año 1000' },
  { y: 1100, en: 'The Crusades', es: 'Las Cruzadas' },
  { y: 1279, en: 'The Mongol Empire at its largest', es: 'El Imperio mongol en su máxima extensión' },
  { y: 1400, en: 'After the Black Death', es: 'Después de la peste negra' },
  { y: 1492, en: 'Columbus reaches the Americas', es: 'Colón llega a América' },
  { y: 1530, en: 'Empires across the oceans', es: 'Imperios a través de los océanos' },
  { y: 1650, en: 'After the Thirty Years’ War', es: 'Después de la guerra de los Treinta Años' },
  { y: 1700, en: 'The age of kings', es: 'La época de los reyes' },
  { y: 1783, en: 'The age of revolutions', es: 'La era de las revoluciones' },
  { y: 1815, en: 'The Congress of Vienna', es: 'El Congreso de Viena' },
  { y: 1880, en: 'The age of empires', es: 'La era de los imperios' },
  { y: 1914, en: 'On the eve of the First World War', es: 'En vísperas de la Primera Guerra Mundial' },
  { y: 1945, en: 'The end of the Second World War', es: 'El fin de la Segunda Guerra Mundial' },
  { y: 1960, en: 'The end of the empires', es: 'El fin de los imperios' },
  { y: 1994, en: 'After the Cold War', es: 'Después de la Guerra Fría' },
  { y: 2000, en: 'A new millennium', es: 'Un nuevo milenio' },
];

/** The stops for this year, oldest first (years-ago stops get their year). */
export function stops(now = thisYear()): Stop[] {
  return STOP_LIST.map((s) => (s.ago != null ? { ...s, y: yearOfAgo(s.ago, now) } : s));
}

/** The stop a date is on (within a hair), or null. */
export function stopAt(y: number | null, now = thisYear()): Stop | null {
  if (y == null) return null;
  const a = agoOf(y, now);
  return stops(now).find((s) => Math.abs(agoOf(s.y, now) - a) <= Math.max(0.5, a * 1e-4)) ?? null;
}

/** The next stop towards today (`dir` 1) or the past (−1) from a date (today: null); null past the ends. */
export function nextStop(y: number | null, dir: 1 | -1, now = thisYear()): number | null | undefined {
  const all = stops(now);
  const a = y == null ? 0 : agoOf(y, now);
  const near = (s: Stop) => Math.abs(agoOf(s.y, now) - a) <= Math.max(0.5, a * 1e-4);
  if (dir === 1) {
    const s = all.find((x) => agoOf(x.y, now) < a && !near(x));
    return s ? s.y : y == null ? undefined : null;
  }
  for (let i = all.length - 1; i >= 0; i--) if (agoOf(all[i].y, now) > a && !near(all[i])) return all[i].y;
  return undefined;
}

/** The bands under the bar, oldest first: [from, to] in years ago. */
export const BANDS: { from: number; to: number; en: string; es: string; color: string }[] = [
  { from: 4.54e9, to: 541e6, en: 'Precambrian', es: 'Precámbrico', color: '#7a4b8c' },
  { from: 541e6, to: 252e6, en: 'Paleozoic', es: 'Paleozoico', color: '#4b7a8c' },
  { from: 252e6, to: 66e6, en: 'Mesozoic', es: 'Mesozoico', color: '#5b8c4b' },
  { from: 66e6, to: 2.6e6, en: 'Cenozoic', es: 'Cenozoico', color: '#8c7a4b' },
  { from: 2.6e6, to: 12e3, en: 'Ice ages', es: 'Glaciaciones', color: '#4b6e8c' },
  { from: 12e3, to: 5000, en: 'Prehistory', es: 'Prehistoria', color: '#5b4a8b' },
  { from: 5000, to: 1526, en: 'Ancient', es: 'Antigüedad', color: '#8b5a2b' },
  { from: 1526, to: 526, en: 'Middle Ages', es: 'Edad Media', color: '#2b6f8b' },
  { from: 526, to: 226, en: 'Early modern', es: 'Edad Moderna', color: '#2b8b5a' },
  { from: 226, to: 0, en: 'Modern', es: 'Edad Contemporánea', color: '#8b2b4f' },
];

// ---- Reading and writing dates ------------------------------------------------------------------------------------------

/** How a date is said: a year (AD or BC), or so many years ago (thousands, millions, billions). */
export type DateParts =
  | { k: 'today' }
  | { k: 'ad'; n: number }
  | { k: 'bc'; n: number }
  | { k: 'ka'; n: number }
  | { k: 'ma'; n: number }
  | { k: 'ga'; n: number };
export function partsOf(y: number | null, now = thisYear()): DateParts {
  if (y == null) return { k: 'today' };
  if (y >= HISTORY_FROM) return y > 0 ? { k: 'ad', n: Math.round(y) } : { k: 'bc', n: Math.round(-y) };
  const a = agoOf(y, now);
  if (a < 1e6) return { k: 'ka', n: Math.round(a / 1000) * 1000 };
  if (a < 1e9) return { k: 'ma', n: a < 10e6 ? Math.round(a / 1e5) / 10 : Math.round(a / 1e6) };
  return { k: 'ga', n: Math.round(a / 1e7) / 100 };
}

/** The date in a link: the year ("1492", "-500"), or "21ka", "66ma", "2.4ga" for the far past. */
export function toParam(y: number | null, now = thisYear()): string | null {
  if (y == null) return null;
  const p = partsOf(y, now);
  if (p.k === 'ad') return String(p.n);
  if (p.k === 'bc') return String(-p.n);
  if (p.k === 'ka') return `${p.n / 1000}ka`;
  if (p.k === 'ma') return `${p.n}ma`;
  if (p.k === 'ga') return `${p.n}ga`;
  return null;
}

/**
 * A date from a link or from what someone typed: "1492", "-500", "500 BC", "500 a. C.", "AD 800", "21000 years ago",
 * "21 ka", "66 Ma", "66 million years ago", "2.4 billion", "2.4 Ga", "hace 66 millones de años". Null for today,
 * undefined when it cannot be read.
 */
export function parseWhen(s: string, now = thisYear()): number | null | undefined {
  let t = s.trim().toLowerCase().replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');
  if (!t) return undefined;
  if (/^(today|now|hoy|ahora|aujourd['’]hui|heute|hoje)$/.test(t)) return null;
  // "hace 66 millones de años", "il y a 21 000 ans", "vor 66 Millionen Jahren", "há 66 milhões de anos".
  let before = false;
  t = t.replace(/^(hace|il y a|vor|há)\s+/, () => { before = true; return ''; });
  // Thousands separators (21,000 · 21.000 · 21 000), then a decimal comma (2,4).
  t = t.replace(/(\d)[ ,.’'](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2');
  const ad = t.match(/^(?:ad|a\.? ?d\.?)\s*(\d+)$/);
  if (ad) return Number(ad[1]) === 0 ? undefined : clampYear(Number(ad[1]), now);
  const m = t.match(/^([-−])?\s*(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!m) return undefined;
  const neg = !!m[1], n = Number(m[2]);
  if (!isFinite(n)) return undefined;
  const rest = m[3].trim();
  const ago = before || /\b(ago|atrás|atras|vor|il y a|bp)\b/.test(rest) || /^(ya|bp)$/.test(rest);
  if (/^(ga|gya|g\.a\.|b|bn|billions?|mil millones|bilhões|bilhão|milliards?|mrd\.?|milliarden?)\b/.test(rest) || /\b(billion|mil millones|bilh|milliard)/.test(rest)) return yearOfAgo(Math.min(EARTH_AGO, n * 1e9), now);
  if (/^(ma|mya|m\.a\.|m|millions?|millones|milhões|mio\.?|millionen)\b/.test(rest) || /\b(million|millones|milh|millionen)/.test(rest)) return yearOfAgo(Math.min(EARTH_AGO, n * 1e6), now);
  if (/^(ka|kya|k|thousand|mil|mille|tausend)\b/.test(rest) || /\b(thousand|tausend)\b/.test(rest)) return yearOfAgo(n * 1e3, now);
  if (ago) return yearOfAgo(Math.min(EARTH_AGO, n), now);
  if (neg || /^(bc|bce|a\.? ?c\.?|a\.? ?n\.? ?e\.?|av\.? ?j\.?-?c\.?|v\.? ?chr\.?)$/.test(rest)) return n === 0 ? undefined : clampYear(-n, now);
  if (rest === '' || /^(ad|ce|d\.? ?c\.?|n\.? ?chr\.?|apr\.? ?j\.?-?c\.?|e\.? ?c\.?)$/.test(rest)) return n === 0 ? undefined : clampYear(n, now);
  return undefined;
}
function clampYear(y: number, now: number): number | null {
  if (y >= now) return null;
  return Math.max(OLDEST(), y);
}

/** A date from a link ("1492", "-500", "21ka", "66ma", "2.4ga"); undefined when there is none or it is not one. */
export function fromParam(v: string | null | undefined, now = thisYear()): number | null | undefined {
  if (!v) return undefined;
  const m = v.trim().toLowerCase().match(/^(-?\d+(?:\.\d+)?)(ka|ma|ga)?$/);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (!m[2]) return n === 0 ? undefined : clampYear(Math.round(n), now);
  return yearOfAgo(Math.min(EARTH_AGO, n * (m[2] === 'ka' ? 1e3 : m[2] === 'ma' ? 1e6 : 1e9)), now);
}

/**
 * Rounds a date for what a filter caches by it (a crowd of dots, a colour table): the year in history, coarser further
 * back (the filters' data does not change within that).
 */
export function bucketOf(y: number | null, now = thisYear()): string {
  if (y == null) return 'now';
  if (y >= HISTORY_FROM) return String(Math.round(y));
  return String(roundAgo(agoOf(y, now)));
}
