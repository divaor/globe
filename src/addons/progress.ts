// Add-ons (v0.58.0): what the reader did with each pack (quiz rounds, tours and stories followed to the end, countries
// found, dailies, worlds visited, cards opened) and the pack's achievements earned. Kept in localStorage
// ('atlas-addons:progress': in the backup, and in the apps' own copy of the data), by pack id, so removing a pack and
// installing it again keeps what was earned.
import type { Achievement, Condition, Pack, WorldId } from './format';
import { pickItems } from './questions';

export interface PackProgress {
  quizzes: Record<string, { plays: number; best: number; n: number; perfect: number; scores: number[] }>;
  tours: Record<string, number>;
  stories: Record<string, number>;
  /** Fill sets: country → stars (0 when shown). */
  fills: Record<string, Record<string, number>>;
  /** Dailies: day → right of n. */
  dailies: Record<string, Record<string, { s: number; n: number }>>;
  worlds: string[];
  /** Cards opened: points filter id (or "items") → ids. */
  seen: Record<string, string[]>;
  plays: number;
  /** Achievements earned (id, or id#tier) → day. */
  badges: Record<string, string>;
}
type All = Record<string, PackProgress>;

const KEY = 'atlas-addons:progress';
const fresh = (): PackProgress => ({ quizzes: {}, tours: {}, stories: {}, fills: {}, dailies: {}, worlds: [], seen: {}, plays: 0, badges: {} });
let cache: All | null = null;
function all(): All {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') as All; } catch { cache = {}; }
  if (!cache || typeof cache !== 'object') cache = {};
  return cache;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(all())); } catch { /* full or private: not kept */ } }
export function packProgress(id: string): PackProgress {
  const a = all();
  a[id] = { ...fresh(), ...(a[id] ?? {}) };
  return a[id];
}
/** The day's key, local time (as the app's dailies). */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** What a pack's achievements read that is kept elsewhere: Master's mastered cards of a pack deck. */
export const probes: { deck: (pack: string, deck: string) => { mastered: number; total: number } } = { deck: () => ({ mastered: 0, total: 0 }) };

export type Event =
  | { kind: 'quiz'; id: string; score: number; n: number }
  | { kind: 'tour'; id: string }
  | { kind: 'story'; id: string }
  | { kind: 'fill'; id: string; country: string; stars: number }
  | { kind: 'daily'; id: string; score: number; n: number }
  | { kind: 'world'; id: WorldId | string }
  | { kind: 'seen'; set: string; id: string }
  | { kind: 'deck' };

/** Records what the reader did; returns the achievements it earned (to show). */
export function record(pack: Pack, e: Event): Earned[] {
  const p = packProgress(pack.id);
  switch (e.kind) {
    case 'quiz': {
      const q = (p.quizzes[e.id] ??= { plays: 0, best: 0, n: e.n, perfect: 0, scores: [] });
      q.plays++; q.best = Math.max(q.best, e.score); q.n = e.n;
      if (e.n && e.score === e.n) q.perfect++;
      q.scores = [...q.scores, e.score].slice(-50);
      p.plays++;
      break;
    }
    case 'tour': p.tours[e.id] = (p.tours[e.id] ?? 0) + 1; p.plays++; break;
    case 'story': p.stories[e.id] = (p.stories[e.id] ?? 0) + 1; p.plays++; break;
    case 'fill': { const f = (p.fills[e.id] ??= {}); f[e.country] = Math.max(f[e.country] ?? 0, e.stars); break; }
    case 'daily': { const d = (p.dailies[e.id] ??= {}); if (!d[today()]) { d[today()] = { s: e.score, n: e.n }; p.plays++; } break; }
    case 'world': if (e.id !== 'earth' && !p.worlds.includes(e.id)) p.worlds.push(e.id); break;
    case 'seen': { const s = (p.seen[e.set] ??= []); if (!s.includes(e.id)) s.push(e.id); break; }
    case 'deck': break;
  }
  save();
  return award(pack);
}

/** An achievement earned: its definition and tier (0 without tiers). */
export interface Earned { a: Achievement; tier: number }

/** Days with a daily played, and the streak up to today (or yesterday). */
function dailyDays(p: PackProgress): { days: number; streak: number } {
  const days = new Set<string>();
  for (const d of Object.values(p.dailies)) for (const k of Object.keys(d)) days.add(k);
  let streak = 0;
  const t = new Date();
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!days.has(key(t))) t.setDate(t.getDate() - 1);
  while (days.has(key(t))) { streak++; t.setDate(t.getDate() - 1); }
  return { days: days.size, streak };
}

/** How far a condition is: what is had and what is needed (have ≥ goal: met). */
export function measure(pack: Pack, c: Condition, p = packProgress(pack.id), goalOverride?: number): { have: number; goal: number } {
  const g = (n: number) => goalOverride ?? n;
  const ids = (v: 'all' | string[], list: { id: string }[] | undefined) => (v === 'all' ? (list ?? []).map((x) => x.id) : v);
  if ('quiz' in c) {
    const score = c.score ?? 0;
    const rounds = (s: number[], n: number) => s.filter((x) => (c.perfect ? x === n && n > 0 : x >= score)).length;
    const qs = c.quiz === 'any' ? Object.values(p.quizzes) : p.quizzes[c.quiz] ? [p.quizzes[c.quiz]] : [];
    const have = qs.reduce((n, q) => n + rounds(q.scores, q.n), 0);
    return { have, goal: g(c.times ?? 1) };
  }
  if ('quizzes' in c) {
    const list = ids(c.quizzes, pack.quizzes);
    return { have: list.filter((id) => (p.quizzes[id]?.best ?? -1) >= (c.score ?? 0) && (p.quizzes[id]?.plays ?? 0) > 0).length, goal: list.length };
  }
  if ('tour' in c) return { have: c.tour === 'any' ? Object.values(p.tours).reduce((a, b) => a + b, 0) : p.tours[c.tour] ?? 0, goal: g(c.times ?? 1) };
  if ('tours' in c) { const list = ids(c.tours, pack.tours); return { have: list.filter((id) => p.tours[id]).length, goal: list.length }; }
  if ('story' in c) return { have: c.story === 'any' ? Object.values(p.stories).reduce((a, b) => a + b, 0) : p.stories[c.story] ?? 0, goal: 1 };
  if ('stories' in c) { const list = ids(c.stories, pack.stories); return { have: list.filter((id) => p.stories[id]).length, goal: list.length }; }
  if ('fill' in c) {
    const set = pack.fills?.find((f) => f.id === c.fill);
    const want = new Set(set?.targets.map((t) => t.country) ?? []);
    const got = p.fills[c.fill] ?? {};
    return { have: [...want].filter((k) => (got[k] ?? -1) >= (c.stars ?? 1)).length, goal: want.size };
  }
  if ('deck' in c) { const d = probes.deck(pack.id, c.deck); return { have: d.mastered, goal: g(c.mastered === 'all' || c.mastered == null ? Math.max(1, d.total) : c.mastered) }; }
  if ('daily' in c) return { have: dailyDays(p).days, goal: g(c.daily) };
  if ('streak' in c) return { have: dailyDays(p).streak, goal: g(c.streak) };
  if ('worlds' in c) return Array.isArray(c.worlds) ? { have: c.worlds.filter((w) => w === 'earth' || p.worlds.includes(w)).length, goal: c.worlds.length } : { have: p.worlds.length, goal: g(c.worlds) };
  if ('seen' in c) {
    const have = (p.seen[c.seen] ?? []).length;
    if (c.count === 'all') {
      const f = pack.filters?.find((x) => x.id === c.seen);
      // A points filter's pins: its own points, and the items it picks (on its world, with a place) not pinned already.
      const pinned = new Set((f?.points ?? []).map((pt) => pt.item).filter(Boolean));
      const world = f?.world ?? 'earth';
      const picked = f?.items ? pickItems(pack, f.items).filter((it) => (it.at || it.place) && !pinned.has(it.id) && (it.world ?? (it.place ? pack.places?.find((pl) => pl.id === it.place)?.world : null) ?? 'earth') === world).length : 0;
      return { have, goal: Math.max(1, c.seen === 'items' ? pack.items?.length ?? 0 : (f?.points?.length ?? 0) + picked) };
    }
    return { have, goal: g(c.count ?? 1) };
  }
  if ('plays' in c) return { have: p.plays, goal: g(c.plays) };
  if ('all' in c) { const ms = c.all.map((x) => measure(pack, x, p)); return { have: ms.filter((m) => m.have >= m.goal).length, goal: ms.length }; }
  if ('any' in c) { const ms = c.any.map((x) => measure(pack, x, p)); return { have: ms.some((m) => m.have >= m.goal) ? 1 : 0, goal: 1 }; }
  if ('achievements' in c) {
    const list = c.achievements === 'all' ? (pack.achievements ?? []).filter((a) => !('achievements' in a.when)).map((a) => a.id) : c.achievements;
    return { have: list.filter((id) => Object.keys(p.badges).some((k) => k === id || k.startsWith(`${id}#`))).length, goal: list.length };
  }
  return { have: 0, goal: 1 };
}

/** The badges' keys: id, or id#tier for tiers (from 1). */
export const badgeKey = (a: Achievement, tier: number) => (tier ? `${a.id}#${tier}` : a.id);

/** Gives every achievement now met; returns the new ones. */
export function award(pack: Pack): Earned[] {
  const p = packProgress(pack.id);
  const out: Earned[] = [];
  // Twice: an achievement for the others counts the ones earned in the first pass.
  for (let pass = 0; pass < 2; pass++) {
    for (const a of pack.achievements ?? []) {
      const tiers = a.tiers?.length ? a.tiers : [0];
      tiers.forEach((goal, k) => {
        const key = badgeKey(a, a.tiers?.length ? k + 1 : 0);
        if (p.badges[key]) return;
        const m = measure(pack, a.when, p, goal || undefined);
        if (m.goal > 0 && m.have >= m.goal) { p.badges[key] = today(); out.push({ a, tier: a.tiers?.length ? k + 1 : 0 }); }
      });
    }
  }
  if (out.length) save();
  return out;
}

/** The pack's progress forgotten (from its card in the add-ons panel). */
export function resetProgress(id: string) { delete all()[id]; save(); }
