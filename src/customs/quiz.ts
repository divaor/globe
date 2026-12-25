// The two quizzes of Customs of the world (v0.98.0): in which country is this usual, or against the law, or how do people
// greet; and which people of the past had this custom. No texts here: the words are in learn.ts and the questions in the
// customs data; this file is checked with Node (scripts/test/customs.mjs).
type Answer = string | string[];
type Two = [string, string];

/** Not asked in a game: what a law does to people because of who they are, and harm to children. The map and the pages
 *  tell it; a score does not go with it. */
export const NOT_ASKED = ['gay', 'gender', 'womanfree', 'young', 'childwork', 'smack', 'polygamy'];
/** "Against the law" is also the third level here (with a fine). */
const NO_USUAL = ['cannabis'];

export type Ask = 'usual' | 'law' | 'greet';
export interface WhereQ { subject: string; ask: Ask; /** The way of greeting. */ way?: string; answer: string; options: string[] }

const mix = <T,>(a: T[], rnd: () => number): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Usual here, forbidden there: one country where it is so, and three where it is clearly not. Only plain answers are used
 *  (nothing that varies inside a country, or that the law forbids and people do), so there is one right answer.
 *  `ok`: the countries that may be asked about (the better-known ones). */
export function whereQs(data: Record<string, Record<string, Answer>>, subjects: string[], n: number, rnd: () => number, ok: (iso: string) => boolean): WhereQ[] {
  const isos = Object.keys(data).filter(ok), out: WhereQ[] = [];
  const at = (s: string, l: string[]) => isos.filter((k) => typeof data[k][s] === 'string' && l.includes(data[k][s] as string));
  const used = new Set<string>();
  const add = (q: Omit<WhereQ, 'answer' | 'options'>, yes: string[], no: string[]) => {
    const a = mix(yes, rnd).find((k) => !used.has(k)); const w = mix(no, rnd).slice(0, 3);
    if (!a || w.length < 3) return false;
    used.add(a); out.push({ ...q, answer: a, options: mix([a, ...w], rnd) }); return true;
  };
  const list = mix(subjects.filter((s) => s !== 'greeting' && !NOT_ASKED.includes(s)), rnd);
  let greet = Math.min(2, Math.round(n / 5)), turn = rnd() < 0.5;
  const ways = mix(['bow', 'palms', 'kiss', 'nose', 'heart'], rnd);
  for (const w of ways) {
    if (!greet) break;
    // People there greet so before anything else; in the others it is not one of the ways at all.
    const has = isos.filter((k) => Array.isArray(data[k].greeting)), first = has.filter((k) => data[k].greeting[0] === w);
    if (first.length && add({ subject: 'greeting', ask: 'greet', way: w }, first, has.filter((k) => !data[k].greeting.includes(w)))) greet--;
  }
  for (const s of list) {
    if (out.length >= n) break;
    const law = () => add({ subject: s, ask: 'law' }, at(s, ['x']), at(s, ['u', 'a']));
    const usual = () => !NO_USUAL.includes(s) && add({ subject: s, ask: 'usual' }, at(s, ['u']), at(s, ['f', 'x']));
    if (turn ? law() || usual() : usual() || law()) turn = !turn;
  }
  return mix(out.slice(0, n), rnd);
}

/** Customs of several peoples: none of them is a wrong answer where another is the right one. */
const SHARED = [
  ['mapuche', 'lakota', 'zulu'], // a man and his mother-in-law avoid each other
  ['athens', 'chola', 'florence'], // offices filled by lot
  ['edo', 'ming', 'tang', 'han'], // the toilets' contents sold to the farmers
  ['visayas', 'heian', 'majapahit'], // blackened teeth
  ['kongo', 'asante', 'haudenosaunee', 'cahokia', 'taino'], // the mother's family
  ['tibet', 'aksum-ethiopia', 'mali'], // blocks of tea or salt as money
  ['igbo', 'benin'], // a week of four market days
  ['babylon', 'judah', 'assyria', 'maya', 'san'], // the dead kept at home
];
/** Too grave for a game. */
const GRAVE = /kill|sacrific|rape|burn(t|ed)|castrat|behead|execut|suicide|slave|enslav|skull|corpse|dead bod|drown|strangl|whip|flog|abandon|unwanted|exposed|die[ds]?\b|death|sold away|to freedom|woke up|\bsold for debt/i;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COMMON = new Set(['early', 'class', 'south', 'north', 'weste', 'easte', 'centr', 'ancie', 'today', 'imper', 'empir', 'reino', 'kingd', 'among', 'perio', 'valle', 'puebl', 'peopl', 'great', 'ciuda', 'coast', 'costa', 'antig', 'islan', 'islas']);
const stems = (t: string[]) => new Set(plain(t.join(' ')).split(/[^a-z]+/).filter((w) => w.length > 4).map((w) => w.slice(0, 5)).filter((w) => !COMMON.has(w)));
export interface Past { id: string; r: string; n: Two; pl: Two; from: number; to: number }
/** Whether a custom can be asked about: nothing grave, and no word of the people's name or place in it. */
export function askable(c: Past, line: Two): boolean {
  if (GRAVE.test(line[0])) return false;
  const name = stems([...c.n, ...c.pl]);
  return ![...stems(line)].some((w) => name.has(w));
}

/** Whose custom was this?: one custom of a people of the past; the wrong answers are one people of its part of the world,
 *  or of its time, and two others. */
export function whoseQs(all: Past[], lines: { c: string; line: Two }[], n: number, rnd: () => number): { c: string; line: Two; options: string[] }[] {
  const by = new Map(all.map((c) => [c.id, c])), out: { c: string; line: Two; options: string[] }[] = [], used = new Set<string>();
  for (const { c, line } of mix(lines, rnd)) {
    const me = by.get(c);
    if (out.length >= n || !me || used.has(c) || !askable(me, line)) continue;
    const no = new Set([c, ...SHARED.filter((g) => g.includes(c)).flat()]);
    const rest = mix(all.filter((x) => !no.has(x.id)), rnd);
    const near = rest.filter((x) => x.r === me.r || Math.abs(x.from - me.from) < 200).slice(0, 1);
    const far = rest.filter((x) => !near.includes(x) && x.r !== me.r).slice(0, 3 - near.length);
    if (near.length + far.length < 3) continue;
    used.add(c); out.push({ c, line, options: mix([c, ...near.map((x) => x.id), ...far.map((x) => x.id)], rnd) });
  }
  return out;
}
