// Fairy and folk tales (v0.107.0): what a tale of the map is, its kinds, the ideas tales share and how old their oldest record
// is. Used by the map filter (layers/packs/tales.ts) and tested by scripts/test/tales.mjs; no imports, so Node can run it.
export type Two = [string, string];
/** A telling that was written down, printed or recorded: its year, where, by whom, and what is different in it. */
export interface TaleVersion {
  y: number; at: [number, number]; p: Two; c: string; by: Two; wh: Two;
  /** The earlier version it comes from (its place in the list), and whether that is documented or only argued. */ f?: number; s?: 'known' | 'maybe';
}
export interface Tale {
  id: string; /** Its name in en, es, pt, fr, de. */ n: string[]; i: string; k: string; m: string[]; /** Its number in the folklorists' catalogue. */ ty?: string;
  at: [number, number]; c: string[]; p: Two; pe: Two; /** Its oldest record (the first version's year). */ y: number; /** Told before that: since when, and how we know. */ t?: number; th?: Two;
  st: Two; be: Two; me: Two; td: Two; v: TaleVersion[]; w: Two; a?: [string[], string[]]; src: string[];
}
export interface Choice { value: string; icon: string; label: { en: string; es: string } }

/** What kind of tale it is. */
export const TALE_KINDS: Choice[] = [
  { value: 'magic', icon: '✨', label: { en: 'Magic and wonder', es: 'Magia y maravillas' } },
  { value: 'dark', icon: '🌲', label: { en: 'Ogres, witches and dark woods', es: 'Ogros, brujas y bosques oscuros' } },
  { value: 'animal', icon: '🐇', label: { en: 'Animals that talk', es: 'Animales que hablan' } },
  { value: 'clever', icon: '😏', label: { en: 'Clever folk and fools', es: 'Listos y tontos' } },
  { value: 'lesson', icon: '🦉', label: { en: 'Told to teach', es: 'Para enseñar' } },
  { value: 'little', icon: '🧸', label: { en: 'For the little ones', es: 'Para los más pequeños' } },
  { value: 'author', icon: '✍️', label: { en: 'First written by an author we know', es: 'Escritos primero por un autor que conocemos' } },
];
/** Ideas that tales of many peoples share. */
export const TALE_IDEAS: Choice[] = [
  { value: 'stepmother', icon: '👸', label: { en: 'The unloved child', es: 'La hija a la que no quieren' } },
  { value: 'animal-spouse', icon: '🐸', label: { en: 'Married to an animal', es: 'Casados con un animal' } },
  { value: 'small-hero', icon: '🐁', label: { en: 'The small one wins', es: 'Gana el pequeño' } },
  { value: 'helper', icon: '🪄', label: { en: 'A magic helper or gift', es: 'Un ayudante o un regalo mágico' } },
  { value: 'promise', icon: '🤝', label: { en: 'A promise or a bargain', es: 'Una promesa o un trato' } },
  { value: 'forbidden', icon: '🗝️', label: { en: 'The forbidden door', es: 'La puerta prohibida' } },
  { value: 'sleep', icon: '😴', label: { en: 'A long sleep, or back from the dead', es: 'Un largo sueño, o volver de la muerte' } },
  { value: 'lost-children', icon: '🍞', label: { en: 'Children lost or left behind', es: 'Niños perdidos o abandonados' } },
  { value: 'eaten', icon: '🐺', label: { en: 'Swallowed, or nearly', es: 'Tragados, o casi' } },
  { value: 'greed', icon: '💰', label: { en: 'Greed gets its due', es: 'La codicia castigada' } },
  { value: 'kindness', icon: '💛', label: { en: 'Kindness repaid', es: 'La bondad premiada' } },
  { value: 'test', icon: '🧩', label: { en: 'Tasks and riddles', es: 'Pruebas y acertijos' } },
  { value: 'disguise', icon: '🎭', label: { en: 'Somebody in disguise', es: 'Alguien disfrazado' } },
  { value: 'race', icon: '🏁', label: { en: 'A race or a wager', es: 'Una carrera o una apuesta' } },
  { value: 'escape', icon: '🏃', label: { en: 'The great escape', es: 'La gran huida' } },
  { value: 'foolish', icon: '🤪', label: { en: 'The luck of fools', es: 'La suerte de los tontos' } },
];
/** The ring of a tale's sign: the older its oldest record, the darker (one hue, checked on light and dark maps). */
export const TALE_AGES: { until: number; color: string; /** For a number on it. */ ink: string; label: { en: string; es: string } }[] = [
  { until: 999, color: '#7a2fae', ink: '#ffffff', label: { en: 'Written down before the year 1000', es: 'Escrito antes del año 1000' } },
  { until: 1699, color: '#9550c6', ink: '#ffffff', label: { en: '1000 to 1699', es: 'De 1000 a 1699' } },
  { until: 1849, color: '#b073db', ink: '#1c0b2b', label: { en: '1700 to 1849', es: 'De 1700 a 1849' } },
  { until: Infinity, color: '#cb97ee', ink: '#1c0b2b', label: { en: 'Since 1850', es: 'Desde 1850' } },
];
export const ageOf = (y: number) => TALE_AGES.find((a) => y <= a.until)!;

/**
 * "The same idea in other tales" on a tale's card: up to `most` others that share an idea and are at home elsewhere, one per
 * country; those that share the most first, then the ones the reader is likeliest to know nothing of (few versions).
 */
export function kinTales(t: Tale, all: Tale[], most = 6): { idea: string; t: Tale }[] {
  const seen = new Set(t.c), out: { idea: string; t: Tale }[] = [];
  const shared = (x: Tale) => x.m.filter((m) => t.m.includes(m));
  for (const x of all.filter((x) => x.id !== t.id && !x.c.some((c) => t.c.includes(c)) && shared(x).length).sort((a, b) => shared(b).length - shared(a).length || a.v.length - b.v.length || a.y - b.y)) {
    if (seen.has(x.c[0]) || out.length >= most) continue;
    seen.add(x.c[0]); out.push({ idea: shared(x)[0], t: x });
  }
  return out;
}
/** The versions known by a date (all of them today). */
export const versionsBy = (t: Tale, y: number | null) => t.v.filter((v) => y == null || v.y <= y);
