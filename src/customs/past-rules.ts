// Customs of the past (v0.97.0): what needs no data file, so that the tests can load it: the subjects the past is told by,
// today's view of what only the past allowed, and the draw of "Who would you have been?".
import { SUBJECTS, type Subject } from './subjects';
import { NOT_THEN, PAST_SUBJECTS } from './past-subjects';
import type { Mine } from './compare';

/** The subjects the past is told by: today's that make sense there, and those only the past knew as usual somewhere. */
export const THEN_SUBJECTS: Subject[] = [...SUBJECTS.filter((s) => !NOT_THEN.includes(s.id)), ...PAST_SUBJECTS];
export const thenSubject = (id: string) => THEN_SUBJECTS.find((s) => s.id === id);
/** How today sees what only the past allowed: the same for everyone, wherever they are from. */
export const TODAY: Mine = Object.fromEntries(PAST_SUBJECTS.map((s) => [s.id, s.home]));

/** The rank a number from 0 to 1 falls on, by how many of 1,000 people were of each. */
export function drawRole<T extends { per: number }>(roles: T[], r: number): T {
  let n = r * roles.reduce((s, x) => s + x.per, 0);
  for (const x of roles) { n -= x.per; if (n < 0) return x; }
  return roles[roles.length - 1];
}
