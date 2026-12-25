// Customs of the past (v0.97.0): the cultures (public/data/customs/past.json) and one culture's notes, ranks and lives
// (public/data/customs/past/<id>.json), made by scripts/data/customs/build-past.mjs.
import { loadJSON } from '../data/store';
import type { Answer } from './data';

export { drawRole, THEN_SUBJECTS, thenSubject, TODAY } from './past-rules';

type Two = [string, string];
export type Area = 'near-east' | 'mediterranean' | 'europe' | 'africa' | 'south-asia' | 'east-asia' | 'americas' | 'oceania';
export interface Culture { id: string; icon: string; r: Area; n: Two; pl: Two; i: Two; from: number; to: number; at: [number, number]; /** Its profiles of Life in the past. */ p: string[]; v: Record<string, Answer> }
export type Born = 'birth' | 'chosen' | 'taken' | 'either';
export interface Role { id: string; icon: string; kind: string; per: number; free: boolean; born: Born; /** A rank the other sex could not hold. */ only?: 'woman' | 'man'; n: Two; life: Two; her: Two }
export type Aspect = 'marriage' | 'childhood' | 'strangers' | 'gender' | 'belief' | 'order';
export interface CulturePage { notes: Record<string, Two>; roles: Role[]; est: Two; aspects: Record<Aspect, Two>; surprise: Two[]; src: string[] }

let list: Culture[] = [];
let loading: Promise<Culture[]> | null = null;
export const loadPast = () => (loading ??= loadJSON<Culture[]>('customs/past.json').then((d) => (list = d), (e) => { loading = null; throw e; }));
export const cultures = () => list;
export const culture = (id: string) => list.find((c) => c.id === id);
const pages = new Map<string, Promise<CulturePage>>();
export function loadCulture(id: string): Promise<CulturePage> {
  let p = pages.get(id);
  if (!p) { p = loadJSON<CulturePage>(`customs/past/${id}.json`); p.catch(() => pages.delete(id)); pages.set(id, p); }
  return p;
}

/** The cultures there were in a year (all of them with none), and the one a profile of Life in the past belongs to. */
export const aliveIn = (y: number | null) => (y == null ? list : list.filter((c) => c.from <= y && y <= c.to));
export function cultureOf(profile: string, y: number): Culture | undefined {
  const near = (c: Culture) => (y < c.from ? c.from - y : y > c.to ? y - c.to : 0);
  // A profile can cover many centuries: only a culture of about that time.
  return list.filter((c) => c.p.includes(profile) && near(c) <= 150).sort((a, b) => near(a) - near(b) || a.to - a.from - (b.to - b.from))[0];
}
