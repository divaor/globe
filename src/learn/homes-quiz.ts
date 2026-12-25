// The two quizzes of Homes of the world (v0.94.0): where a home is from, and what it was built to face. No texts here:
// the words are in learn.ts; this file is checked with Node (scripts/test/homes.mjs).

/** What the quizzes need of a home of public/data/homes/homes.json (layers/packs/homes.ts has them all). */
export interface QuizHome { id: string; n: [string, string]; m: string; c: string[]; s: string; a: string[]; p: [string, string]; wa: [string, string]; ro: [string, string] }

/** Peoples and places in a home's name that say its country, besides the country's own names and the words of its place. */
const GIVEAWAY = /egypt|egipc|iceland|island[eé]s|finn|finland|norweg|noruega|dutch|holand|half-timber|entramad|english|ingl[eé]s|irish|irland|albani|alban[eé]s|swahili|suaj|tibet|balin|bal[ií]|malta|malt[eé]s|bhutan|but[aá]n|turk|turc|greek|grieg|thai|tailand|malay|malay[oa]|palestin|cypr|chipr|moldov|moldav|leban|liban|kiribat|spanish|espa[nñ]ol|french|franc[eé]s|japan|jap[oó]n|chin[ao]|chinese|indian|korea|corea|soviet|sovi[eé]t|mauriti|maurici|cairo|cairo|hong|navajo|black forest|selva negra|basque|vasc|alpine|alpin|nordic|n[oó]rdic|pacific|pac[ií]fic|balkan|balc[aá]n|roma\b|tsev|missouri|vienn|vien[aeé]|damasc|nubi|sherpa|kanak|maya|norse|n[oó]rdic|uyghur|uigur|zulu|ladakh|faro[eé]|fero[eé]|quinta|puna|amazon|coober|kaiping|nairobi|addis|ad[ií]s|sindh|kinshasa|sahar|andes|suburb|\bindia\b|aleman/i;
/** Homes whose name could be said of a home in many other countries (a condo tower, a log cabin): not asked where they are from. */
const ANYWHERE = /^(city (row|apartment)|condo tower|mobile home|hollow-block|log cabin|coral stone|water village|tin house|shack|self-built|adobe house|highlands round|camp shelter|social-housing|iglu|dar$|rancho|shophouse)/i;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Whether a home's name (in either language) says where it is from, or could be from too many places. */
export function saysWhere(h: QuizHome, countryNames: string[]): boolean {
  if (h.n.some((x) => GIVEAWAY.test(x)) || ANYWHERE.test(h.n[0])) return true;
  const names = plain(h.n.join(' ')).split(/[^a-z]+/);
  const words = plain([...h.p, ...countryNames].join(' ')).split(/[^a-z]+/).filter((w) => w.length > 4);
  return words.some((w) => names.some((x) => x.length > 4 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5)))));
}

const mix = <T,>(a: T[], rnd: () => number): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** One of each material in turn, so a round is not ten wooden houses. */
function varied(homes: QuizHome[], n: number, rnd: () => number): QuizHome[] {
  const by = new Map<string, QuizHome[]>();
  for (const h of mix(homes, rnd)) by.set(h.m, [...(by.get(h.m) ?? []), h]);
  const out: QuizHome[] = [];
  while (out.length < n && [...by.values()].some((l) => l.length)) for (const l of mix([...by.values()], rnd)) if (l.length && out.length < n) out.push(l.shift()!);
  return mix(out, rnd);
}

/** Where is this home from?: homes still lived in whose name does not say it; the wrong countries are ones where it is not built, near ones first. */
export function homeFromQs(homes: QuizHome[], n: number, rnd: () => number, near: (iso: string) => string[], names: (iso: string) => string[]): { id: string; answer: string; options: string[] }[] {
  const all = [...new Set(homes.flatMap((h) => h.c))];
  return varied(homes.filter((h) => h.s !== 'past' && !saysWhere(h, names(h.c[0]))), n, rnd).map((h) => {
    const not = (x: string) => !h.c.includes(x);
    const close = mix(near(h.c[0]).filter((x) => not(x) && all.includes(x)), rnd).slice(0, 1);
    const far = mix(all.filter((x) => not(x) && !close.includes(x)), rnd).slice(0, 3 - close.length);
    return { id: h.id, answer: h.c[0], options: mix([h.c[0], ...close, ...far], rnd) };
  });
}

/** What was it built for?: the first problem a home solves, against three it does not claim to. "Little room or money" and
 *  "many families" are the last to be offered as wrong ones: they could be said of many homes. */
export function homeWhyQs(homes: QuizHome[], n: number, rnd: () => number, answers: string[]): { id: string; answer: string; options: string[] }[] {
  const SOFT = ['little', 'many'];
  return varied(homes.filter((h) => !SOFT.includes(h.a[0])), n, rnd).map((h) => {
    // Rain and floods, cold and snow, rain and wind go together: a home that answers one is asked about the other
    // only when nothing else is left.
    const kin: Record<string, string[]> = { cold: ['snow'], snow: ['cold'], rain: ['flood', 'wind'], flood: ['rain'], wind: ['rain'] };
    const no = new Set([...h.a, ...h.a.flatMap((x) => kin[x] ?? []), ...SOFT]);
    const wrong = [...mix(answers.filter((x) => !no.has(x)), rnd), ...mix(answers.filter((x) => no.has(x) && !h.a.includes(x)), rnd)].slice(0, 3);
    return { id: h.id, answer: h.a[0], options: mix([h.a[0], ...wrong], rnd) };
  });
}
