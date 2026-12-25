// What's normal to me (v0.96.0): where the reader is from and the answers they corrected, kept on this device; and what they
// say about themselves, which is never written anywhere: it is forgotten when the app closes.
import { hereCountry, regionCountry } from '../app/here';
import type { App } from '../app/app';
import { answersOf, type Answer } from './data';
import { compare, mineOf, type Comparison, type Mine } from './compare';
import type { I18nText } from '../layers/types';

const KEY = 'atlas-globe:customs-me';
interface Saved { home: string | null; own: Mine }
let state: Saved | null = null;
function saved(): Saved {
  if (!state) { try { state = { home: null, own: {}, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved> }; } catch { state = { home: null, own: {} }; } }
  return state;
}
function keep() {
  try { if (!saved().home && !Object.keys(saved().own).length) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: kept for this visit */ }
}
const heard = new Set<() => void>();
/** Called when an answer changes. */
export const onMine = (fn: () => void) => { heard.add(fn); return () => heard.delete(fn); };
const tell = () => { for (const fn of heard) fn(); };

/** The country the reader said they are from. */
export const chosenHome = (): string | null => saved().home;
/** Theirs, or the one the device is in, or its region: only a guess until they say. */
export const homeOf = (app: App): string | null => [saved().home, hereCountry(), regionCountry(app)].find((c) => c && answersOf(c)) ?? null;
export function setHome(iso: string | null) { saved().home = iso; keep(); tell(); }
export const ownAnswers = (): Mine => saved().own;
export function setOwn(id: string, a: Answer | null) { if (a == null) delete saved().own[id]; else saved().own[id] = a; keep(); tell(); }
export function forget() { state = { home: null, own: {} }; about.clear(); keep(); tell(); }

export const mine = (app: App): Mine => mineOf(answersOf(homeOf(app) ?? ''), saved().own);
export const against = (app: App, there: Record<string, Answer>): Comparison => compare(mine(app), there);

/** What someone may be or do, and the subjects that touch it. In memory only. */
export const ABOUT: { id: string; icon: string; name: I18nText; on: string[] }[] = [
  { id: 'woman', icon: '👩', name: { en: 'I am a woman', es: 'Soy mujer' }, on: ['womanfree', 'hair', 'shoulders'] },
  { id: 'gay', icon: '🏳️‍🌈', name: { en: 'My partner is of my own sex', es: 'Mi pareja es de mi mismo sexo' }, on: ['gay'] },
  { id: 'gender', icon: '⚧️', name: { en: 'I am trans or non-binary', es: 'Soy trans o no binario' }, on: ['gender'] },
  { id: 'cohabit', icon: '🏡', name: { en: 'I live with a partner, unmarried', es: 'Vivo en pareja, sin matrimonio' }, on: ['cohabit'] },
  { id: 'faith', icon: '💭', name: { en: 'I have no religion', es: 'No tengo religión' }, on: ['faith'] },
  { id: 'alcohol', icon: '🍺', name: { en: 'I drink alcohol', es: 'Bebo alcohol' }, on: ['alcohol'] },
  { id: 'cannabis', icon: '🌿', name: { en: 'I smoke cannabis', es: 'Fumo cannabis' }, on: ['cannabis'] },
  { id: 'gun', icon: '🎯', name: { en: 'I own a gun', es: 'Tengo un arma de fuego' }, on: ['gun'] },
  { id: 'dog', icon: '🐕', name: { en: 'I have a dog', es: 'Tengo perro' }, on: ['dog'] },
  { id: 'left', icon: '🤚', name: { en: 'I am left-handed', es: 'Soy zurdo o zurda' }, on: ['left'] },
];
const about = new Set<string>();
export const isAbout = (id: string) => about.has(id);
export function setAbout(id: string, on: boolean) { if (on) about.add(id); else about.delete(id); tell(); }
/** The subjects that touch the reader, by what they said. */
export const touching = () => new Set(ABOUT.filter((x) => about.has(x.id)).flatMap((x) => x.on));
