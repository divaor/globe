// What's normal to me (v0.96.0): how what is normal to someone compares with a country today or a culture of the past. No
// screen and no storage here, so that scripts/test/customs.mjs can check it with Node.
import { SUBJECTS, THEMES, type Level, type Subject } from './subjects';
import type { Answer } from './data';

/** What is normal to someone: a level for each subject, and how they greet. */
export type Mine = Record<string, Answer>;
/**
 * same: much the same as for you. law: normal to you and against the law there. stop: normal to you and frowned upon there.
 * meet: usual there, and not done (or forbidden) where you are from. way: another way of doing it (greetings).
 */
export type Kind = 'same' | 'law' | 'stop' | 'meet' | 'way';
export interface Row { s: Subject; mine: Answer; there: Answer; kind: Kind; /** The law forbids it there, but it is common or tolerated. */ soft: boolean; /** How far apart, 0 to 3. */ gap: number }
export interface Fit { theme: string; same: number; of: number }
export interface Comparison { rows: Row[]; law: Row[]; stop: Row[]; meet: Row[]; way: Row[]; same: Row[]; fit: Fit[]; /** The theme with the smallest part the same, when something in it differs. */ most: Fit | null }

const N: Record<Level, number> = { u: 3, a: 2, f: 1, x: 0 };
/** What people do, whatever the law says: "xu" is usual, "xa" accepted. */
export const lived = (a: Answer): Level => (typeof a !== 'string' ? 'u' : a[0] === 'x' && (a[1] === 'u' || a[1] === 'a') ? a[1] : (a[0] as Level));
const ok = (l: Level) => l === 'u' || l === 'a';
/** Subjects that are normal to someone only where many people do it: that the law allows a few to own a gun does not make
 *  it normal to the rest, nor a risk to them where it is forbidden. */
const ONLY_USUAL = new Set(['gun']);
const forbidden = (a: Answer) => typeof a === 'string' && a[0] === 'x';
/** An answer without the mark that it varies inside the country. */
export const plain = (a: Answer): Answer => (typeof a === 'string' ? a.replace('~', '') : a);

/** Someone's own answers: those of where they are from, with the ones they corrected. What is common there against the law stays so. */
export function mineOf(home: Record<string, Answer> | undefined, own: Mine = {}): Mine {
  const out: Mine = {};
  for (const [k, a] of Object.entries(home ?? {})) out[k] = plain(a);
  return { ...out, ...own };
}

export function compareOne(s: Subject, mine: Answer, there: Answer): Row {
  if (Array.isArray(mine) || Array.isArray(there)) {
    const a = [mine].flat(), b = [there].flat(), same = a[0] === b[0];
    return { s, mine, there, kind: same ? 'same' : 'way', soft: false, gap: same ? 0 : b.includes(a[0]) ? 1 : 2 };
  }
  const only = ONLY_USUAL.has(s.id), normal = (l: Level) => (only ? l === 'u' : ok(l));
  const m = lived(mine), t = lived(there), law = forbidden(there) && normal(m) && !(forbidden(mine) && ok(t)), gap = Math.abs(N[m] - (law ? N.x : N[t]));
  const kind: Kind = law ? 'law' : normal(m) === normal(t) || (only && normal(m) && ok(t)) ? 'same' : normal(m) ? 'stop' : 'meet';
  return { s, mine, there, kind, soft: law && ok(t), gap };
}

/** Every subject both have an answer for. `subjects`: today's 34, or those of the past too. */
export function compare(mine: Mine, there: Record<string, Answer>, subjects: Subject[] = SUBJECTS): Comparison {
  const rows = subjects.filter((s) => mine[s.id] != null && there[s.id] != null).map((s) => compareOne(s, mine[s.id], there[s.id]));
  const of = (k: Kind) => rows.filter((r) => r.kind === k).sort((a, b) => Number(a.soft) - Number(b.soft) || b.gap - a.gap);
  const themes = [...new Set([...THEMES.map((t) => t.id), ...subjects.map((s) => s.theme)])];
  const fit = themes.map((theme) => { const r = rows.filter((x) => x.s.theme === theme); return { theme, same: r.filter((x) => x.kind === 'same').length, of: r.length }; }).filter((f) => f.of > 0);
  const most = [...fit].filter((f) => f.same < f.of && f.of > 2).sort((a, b) => a.same / a.of - b.same / b.of)[0] ?? null;
  return { rows, law: of('law'), stop: of('stop'), meet: of('meet'), way: of('way'), same: of('same'), fit, most };
}
