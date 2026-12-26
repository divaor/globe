// Add-ons (v0.58.0): a round of a pack's quiz or daily challenge: its own questions and questions made from its items
// (format.ts Generate), mixed and cut to the round's length, ready to show. No DOM and no app state: the words and
// names come in as functions, so Node can check it (scripts/test/addons.mjs).
import type { Daily, Era, Generate, Item, ItemQuery, LonLat, MediaRef, Pack, Question, Quiz, Text, View, WorldId } from './format';
import { yearOf } from './validate';

/** A question of a round, its texts in the reader's language. */
export interface RQ {
  kind: 'choice' | 'tap' | 'order';
  q: string;
  /** What the question shows: a picture, a sound, a quote or a text, and an item's icon and name ("Moonlight Sonata"). */
  img?: MediaRef; audio?: MediaRef; quote?: string; text?: string; subject?: string;
  /** Choice: the answers to pick from and the right one. */
  options?: string[]; answer?: string;
  /** Listen (v0.59.0): each answer's sound; the answers are named A, B, C… until the question is answered. */
  sounds?: Record<string, MediaRef>;
  /** Clue by clue (v0.101.0): the clues in order, how many are on show, and where their places are. */
  clues?: { text: string; at?: LonLat; label: string; img?: MediaRef; audio?: MediaRef }[]; seen?: number; heard?: number; world?: WorldId; route?: boolean;
  /** Tap: where (on which world), how near counts, or a country. */
  tap?: { at?: LonLat; world: WorldId; km: number; country?: string; label: string };
  /** Order: the things in the order shown; `low` and `high` name the ends. */
  things?: { text: string; value: number; shown: string; img?: MediaRef }[]; low?: string; high?: string;
  view?: View; after?: View;
  note?: string; item?: string;
  /** Which quiz it came from (a daily mixes them). */
  from?: string;
  /** Once answered: right or not, what was given, how far (tap), the order given. */
  ok?: boolean; given?: string; km?: number; picked?: number[];
}

/** What the builder needs from the app: texts in the reader's language, country names, default words. */
export interface Words {
  tr: (t: Text | undefined) => string;
  country: (iso3: string) => string;
  /** A year as the app writes it ("1685", "500 BC"). */
  year: (y: number) => string;
  yes: string; no: string;
  /** Default questions by what is asked and shown; `{name}` is the item's name, `{fact}` the fact. */
  ask: (ask: string, show: string) => string;
  earliest: string; latest: string;
}

/** A seeded random source (mulberry32) and a hash for seeds. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (s: string) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); } return x >>> 0; };

/** The items a query picks (format.ts ItemQuery): all conditions given must hold. */
export function pickItems(pack: Pack, q: ItemQuery | undefined): Item[] {
  const items = pack.items ?? [];
  if (!q) return items;
  const list = (v: string | string[] | undefined) => (v == null ? null : Array.isArray(v) ? v : [v]);
  const cat = list(q.cat), era = list(q.era);
  return items.filter((x) => (!cat || (x.cat != null && cat.includes(x.cat)))
    && (!era || era.some((e) => eraOf(pack, x)?.id === e))
    && (!q.tags || q.tags.every((t) => x.tags?.includes(t)))
    && (!q.ids || q.ids.includes(x.id))
    && (!q.has || q.has.every((h) => (h === 'at' ? x.at != null || x.place != null : h === 'era' ? !!eraOf(pack, x) : x[h as keyof Item] != null))));
}

/** An item's era: the one it names, or the one its date falls in. */
export function eraOf(pack: Pack, it: Item): Era | null {
  if (it.era) return pack.eras?.find((e) => e.id === it.era) ?? null;
  const y = yearOf(it.date);
  return y == null ? null : pack.eras?.find((e) => y >= e.start && y < e.end) ?? null;
}

/** Four years to choose from: the right one and three plausible others (as Learn's "When?"). */
export function yearOptions(y: number, rand: () => number): number[] {
  const age = Math.max(60, 2026 - y);
  const step = age > 3000 ? 500 : age > 1000 ? 100 : age > 300 ? 50 : age > 120 ? 10 : 5;
  const opts = new Set([y]);
  for (let guard = 0; opts.size < 4 && guard < 200; guard++) {
    const f = (0.15 + rand() * 0.65) * (rand() < 0.5 ? -1 : 1);
    let o = Math.round((y + f * age) / step) * step;
    if (o > 2025) o = 2025 - step * (1 + Math.floor(rand() * 3));
    if (o === 0) o = -1;
    if ([...opts].every((x) => Math.abs(x - o) >= step)) opts.add(o);
  }
  return [...opts].sort((a, b) => a - b);
}

export function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Earth's radius, and the worlds' (km): "within 500 km" on the Earth is as near, in degrees, on a world. */
const RADIUS: Record<string, number> = { earth: 6371, sun: 695700, mercury: 2439.4, venus: 6051.8, moon: 1737.4, mars: 3389.5, ceres: 469.7, vesta: 262.7, jupiter: 69911, io: 1821.6, europa: 1560.8, ganymede: 2634.1, callisto: 2410.3, saturn: 58232, titan: 2574.7, enceladus: 252.1, uranus: 25362, neptune: 24622, triton: 1353.4, pluto: 1188.3, charon: 606 };
export const radiusOf = (w: string) => RADIUS[w] ?? 6371;
/** The default nearness of a tap question: 500 km on the Earth, the same share of the world elsewhere. */
export const defaultKm = (w: string) => Math.round(500 * (radiusOf(w) / 6371));

/** One hand-written question, ready. */
function fromQuestion(pack: Pack, x: Question, quiz: Quiz | null, w: Words, rand: () => number): RQ | null {
  const base = { q: w.tr(x.q), img: x.img, audio: x.audio, view: x.view, after: x.after, note: x.note ? w.tr(x.note) : undefined, item: x.item, from: quiz?.id };
  const type = x.type ?? 'choice';
  if (type === 'choice') {
    const c = x as Extract<Question, { answer: Text; wrong: Text[] }>;
    const answer = w.tr(c.answer);
    return { ...base, kind: 'choice', options: shuffle([answer, ...c.wrong.map((t) => w.tr(t))], rand), answer };
  }
  if (type === 'listen') {
    const l = x as Extract<Question, { type: 'listen' }>;
    const all = [l.answer, ...l.wrong];
    const sounds: Record<string, MediaRef> = {};
    for (const c of all) sounds[w.tr(c.text)] = c.audio;
    const answer = w.tr(l.answer.text);
    return { ...base, kind: 'choice', options: shuffle(Object.keys(sounds), rand), answer, sounds };
  }
  if (type === 'clues') {
    const c = x as Extract<Question, { type: 'clues' }>;
    const answer = w.tr(c.answer);
    const clues = c.clues.map((k) => {
      const pl = k.place ? pack.places?.find((p) => p.id === k.place) : null;
      return { text: k.text ? w.tr(k.text) : '', at: k.at ?? pl?.at, label: k.label ? w.tr(k.label) : pl ? w.tr(pl.name) : '', img: k.img, audio: k.audio };
    });
    return { ...base, kind: 'choice', options: shuffle([answer, ...c.wrong.map((t) => w.tr(t))], rand), answer, clues, seen: 1, route: c.route !== false, world: (c.world ?? quiz?.world ?? 'earth') as WorldId };
  }
  if (type === 'truefalse') {
    const t = x as Extract<Question, { type: 'truefalse' }>;
    return { ...base, kind: 'choice', options: [w.yes, w.no], answer: t.answer ? w.yes : w.no };
  }
  if (type === 'year') {
    const y = x as Extract<Question, { type: 'year' }>;
    const opts = y.options ?? yearOptions(y.year, rand);
    return { ...base, kind: 'choice', options: opts.slice().sort((a, b) => a - b).map(w.year), answer: w.year(y.year) };
  }
  if (type === 'tap') {
    const t = x as Extract<Question, { type: 'tap' }>;
    const pl = t.place ? pack.places?.find((p) => p.id === t.place) : null;
    const world = (t.world ?? pl?.world ?? quiz?.world ?? 'earth') as WorldId;
    const at = t.at ?? pl?.at;
    return { ...base, kind: 'tap', tap: { at, world, km: t.km ?? defaultKm(world), country: t.country, label: pl ? w.tr(pl.name) : t.country ? w.country(t.country) : '' } };
  }
  if (type === 'order') {
    const o = x as Extract<Question, { type: 'order' }>;
    const things = shuffle(o.things.map((t) => ({ text: w.tr(t.text), value: t.value, shown: String(t.value), img: t.img })), rand);
    return { ...base, kind: 'order', things, low: o.low ? w.tr(o.low) : w.earliest, high: o.high ? w.tr(o.high) : w.latest };
  }
  return null;
}

/** Questions made from items by one generator: up to `n`, each item once. */
export function generated(pack: Pack, g: Generate, n: number, w: Words, rand: () => number, from?: string): RQ[] {
  const ask = g.ask;
  const all = pickItems(pack, g.from);
  const byName = (it: Item) => { if (!it.by) return null; const b = pack.items?.find((x) => x.id === it.by); return b ? w.tr(b.name) : it.by; };
  const value = (it: Item): string | null => {
    if (ask === 'name') return w.tr(it.name);
    if (ask === 'by') return byName(it);
    if (ask === 'cat') { const c = pack.categories?.find((x) => x.id === it.cat); return c ? w.tr(c.name) : null; }
    if (ask === 'era') { const e = eraOf(pack, it); return e ? w.tr(e.name) : null; }
    if (ask === 'country') return it.country ? w.country(it.country) : null;
    return null;
  };
  const show = (it: Item) => g.show ?? (it.audio ? 'audio' : it.img ? 'img' : it.quote ? 'quote' : it.text && ask === 'name' ? 'text' : 'name');
  const shown = (it: Item, s: string): Partial<RQ> => {
    const name = w.tr(it.name);
    // The item's name is shown unless it is what is asked.
    const subject = ask === 'name' ? undefined : `${it.icon ? `${it.icon} ` : ''}${name}`;
    if (s === 'audio') return { audio: it.audio, subject };
    if (s === 'img') return { img: it.img, subject };
    if (s === 'quote') return { quote: w.tr(it.quote), subject };
    if (s === 'text') return { text: w.tr(it.text), subject };
    return { subject };
  };
  const words = (it: Item, s: string, extra: Record<string, string> = {}) => {
    const t = g.prompt ? w.tr(g.prompt) : w.ask(ask.startsWith('fact:') ? 'fact' : ask, s);
    const vals: Record<string, string> = { name: w.tr(it.name), by: byName(it) ?? '', ...extra };
    return t.replace(/\{(\w+)\}/g, (m, k: string) => vals[k] ?? m);
  };
  const out: RQ[] = [];
  const base = (it: Item): Partial<RQ> => ({ item: it.id, from });
  if (ask === 'order') {
    const dated = all.filter((x) => yearOf(x.date) != null);
    for (let k = 0; k < n && dated.length >= 4; k++) {
      const four: Item[] = [];
      for (const it of shuffle(dated, rand)) { const y = yearOf(it.date)!; if (four.every((f) => Math.abs(yearOf(f.date)! - y) >= 1)) four.push(it); if (four.length === 4) break; }
      if (four.length < 4) break;
      out.push({ kind: 'order', q: g.prompt ? w.tr(g.prompt) : w.ask('order', 'name'), from, low: w.earliest, high: w.latest,
        things: four.map((it) => ({ text: `${it.icon ? `${it.icon} ` : ''}${w.tr(it.name)}`, value: yearOf(it.date)!, shown: w.year(Math.floor(yearOf(it.date)!)), img: it.img })) });
    }
    return out;
  }
  if (ask.startsWith('fact:')) {
    const key = ask.slice(5);
    const num = all.filter((x) => typeof x.facts?.[key] === 'number');
    const label = g.label ? w.tr(g.label) : key;
    for (let k = 0; k < n && num.length >= 2; k++) {
      const [a, b] = shuffle(num, rand);
      const va = a.facts![key] as number, vb = b.facts![key] as number;
      if (va === vb) continue;
      const hi = va > vb ? a : b;
      out.push({ kind: 'choice', q: words(a, 'name', { fact: label }), options: [w.tr(a.name), w.tr(b.name)], answer: w.tr(hi.name), from,
        note: `${w.tr(a.name)}: ${va} · ${w.tr(b.name)}: ${vb}` });
    }
    return out;
  }
  if (ask === 'year') {
    for (const it of shuffle(all.filter((x) => yearOf(x.date) != null), rand).slice(0, n)) {
      const y = Math.floor(yearOf(it.date)!), s = show(it);
      out.push({ ...base(it), kind: 'choice', q: words(it, s), ...shown(it, s), options: yearOptions(y, rand).map(w.year), answer: w.year(y) });
    }
    return out;
  }
  if (ask === 'where') {
    for (const it of shuffle(all.filter((x) => x.at != null || x.place != null), rand).slice(0, n)) {
      const pl = it.place ? pack.places?.find((p) => p.id === it.place) : null;
      const world = (it.world ?? pl?.world ?? 'earth') as WorldId;
      const s = g.show ?? (it.img ? 'img' : 'name');
      out.push({ ...base(it), kind: 'tap', q: words(it, s), ...shown(it, s), subject: `${it.icon ? `${it.icon} ` : ''}${w.tr(it.name)}`,
        tap: { at: it.at ?? pl?.at, world, km: g.km ?? defaultKm(world), label: w.tr(it.name) } });
    }
    return out;
  }
  // name, by, cat, era, country: four answers, the wrong ones from other items (of its category first).
  const fit = all.filter((x) => value(x) != null && (show(x) !== 'audio' || x.audio) && (show(x) !== 'img' || x.img));
  const answersOf = (pool: Item[]) => [...new Set(pool.map(value).filter((v): v is string => !!v))];
  for (const it of shuffle(fit, rand).slice(0, n)) {
    const right = value(it)!;
    const same = answersOf(all.filter((x) => x.cat === it.cat && x !== it)).filter((v) => v !== right);
    const other = answersOf(all.filter((x) => x !== it)).filter((v) => v !== right && !same.includes(v));
    const wrong = [...shuffle(same, rand), ...shuffle(other, rand)].slice(0, 3);
    if (!wrong.length) continue;
    const s = show(it);
    out.push({ ...base(it), kind: 'choice', q: words(it, s), ...shown(it, s), options: shuffle([right, ...wrong], rand), answer: right });
  }
  return out;
}

/** A round of a quiz: `count` questions (default 10), its own and made from items, mixed (or in order). */
export function quizRound(pack: Pack, quiz: Quiz, w: Words, rand: () => number): RQ[] {
  const n = Math.max(1, quiz.count ?? 10);
  const given = quiz.order === 'given';
  const hand = (given ? quiz.questions ?? [] : shuffle(quiz.questions ?? [], rand)).map((x) => fromQuestion(pack, x, quiz, w, rand)).filter((x): x is RQ => !!x);
  const gens = quiz.generate ?? [];
  if (!gens.length) return hand.slice(0, n);
  // Generators with a count give that many; the quiz's own questions and the other generators take turns for the rest.
  const made = gens.map((g) => generated(pack, g, g.count ?? n, w, rand, quiz.id));
  const out: RQ[] = [];
  gens.forEach((g, i) => { if (g.count != null) out.push(...made[i]); });
  const streams = [hand, ...made.filter((_, i) => gens[i].count == null)].filter((x) => x.length);
  for (let k = 0; out.length < n && streams.some((x) => x.length > k); k++) for (const x of streams) if (x[k] && out.length < n) out.push(x[k]);
  const cut = out.slice(0, n);
  return given ? [...hand.filter((x) => cut.includes(x)), ...cut.filter((x) => !hand.includes(x))] : shuffle(cut, rand);
}

/** A day's questions of a pack's daily challenge: the same for everyone that day. */
export function dailyRound(pack: Pack, d: Daily, day: string, w: Words): RQ[] {
  const rand = seeded(hash(`${pack.id}:${d.id}:${day}`));
  const quizzes = (d.quizzes?.length ? (pack.quizzes ?? []).filter((q) => d.quizzes!.includes(q.id)) : pack.quizzes ?? []);
  const n = Math.max(1, d.count ?? 5);
  // A few from each quiz in turn, then made from items.
  const pools = quizzes.map((q) => quizRound(pack, { ...q, count: n }, w, rand));
  const extra = (d.generate ?? []).map((g) => generated(pack, g, g.count ?? n, w, rand, d.id));
  const all = [...pools, ...extra].filter((p) => p.length);
  const out: RQ[] = [];
  for (let k = 0; out.length < n && all.some((p) => p.length > k); k++) for (const p of shuffle(all, rand)) { if (p[k] && out.length < n) out.push(p[k]); }
  return out;
}
