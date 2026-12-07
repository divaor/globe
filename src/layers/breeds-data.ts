// The breeds atlas (v0.77.0; horses and pack animals v0.78.0): what the breeds filters, their quizzes and the Pin it
// packs share. The data is public/data/breeds-atlas/<animal>.json, made by scripts/data/breeds-atlas/build-atlas.mjs
// (its README has the long names of the fields).
import { L, fmtNumber, tx } from '../app/i18n';
import { loadJSON } from '../data/store';

/** A breed as build-atlas.mjs writes it. */
export interface Breed {
  id: string; n: [string, string]; t: string; at: [number, number]; c: string; y: number; s: 'common' | 'rare' | 'vulnerable' | 'lost' | 'revived';
  wp: number; p: [string, string]; f: [string, string]; tx: [string, string]; ch: [string, string]; w: [string, string];
  /** Its Wikidata item, and its picture on Wikimedia Commons (a file name). */
  q?: string; i?: string;
  wh?: [string, string]; l?: number; k?: [string[], string[]]; pa?: string[]; an?: [string, string];
  m?: [number, string, string][]; fci?: number; akc?: string;
}
export interface Atlas { animal: string; regions: { file: string; name: { en: string; es: string } }[]; breeds: Breed[] }
export interface BreedGroup { value: string; icon: string; color: string; label: { en: string; es: string } }

/** The groups of dog breeds (scripts/data/breeds-atlas/README.md). */
export const DOG_GROUPS: BreedGroup[] = [
  { value: 'herding', icon: '🐑', color: '#43a047', label: { en: 'Sheepdogs and cattle dogs', es: 'Perros pastores y boyeros' } },
  { value: 'guardian', icon: '🛡️', color: '#8d6e63', label: { en: 'Mastiffs and guardians', es: 'Mastines y guardianes' } },
  { value: 'pinscher', icon: '🐀', color: '#78909c', label: { en: 'Pinschers and schnauzers', es: 'Pinschers y schnauzers' } },
  { value: 'terrier', icon: '🦊', color: '#ef6c00', label: { en: 'Terriers', es: 'Terriers' } },
  { value: 'spitz', icon: '❄️', color: '#29b6f6', label: { en: 'Spitz and sled dogs', es: 'Spitz y perros de trineo' } },
  { value: 'scenthound', icon: '👃', color: '#c62828', label: { en: 'Scent hounds and dachshunds', es: 'Sabuesos y teckels' } },
  { value: 'pointer', icon: '🎯', color: '#7b1fa2', label: { en: 'Pointers and setters', es: 'Perros de muestra' } },
  { value: 'retriever', icon: '🦆', color: '#fbc02d', label: { en: 'Retrievers, spaniels and water dogs', es: 'Cobradores, spaniels y perros de agua' } },
  { value: 'companion', icon: '🛋️', color: '#ec407a', label: { en: 'Companion and toy dogs', es: 'Perros de compañía' } },
  { value: 'sighthound', icon: '💨', color: '#5c6bc0', label: { en: 'Sighthounds', es: 'Lebreles' } },
  { value: 'landrace', icon: '🏘️', color: '#9e9d24', label: { en: 'Village dogs and landraces', es: 'Perros de aldea y razas locales' } },
];
/** The groups of horse and pony breeds (v0.78.0). */
export const HORSE_GROUPS: BreedGroup[] = [
  { value: 'oriental', icon: '🏜️', color: '#ef6c00', label: { en: 'Arabians and desert horses', es: 'Árabes y caballos del desierto' } },
  { value: 'racing', icon: '🏇', color: '#c62828', label: { en: 'Thoroughbreds and racehorses', es: 'Pura sangre y caballos de carreras' } },
  { value: 'warmblood', icon: '🏆', color: '#5c6bc0', label: { en: 'Warmbloods and sport horses', es: 'Caballos de sangre caliente y de deporte' } },
  { value: 'baroque', icon: '👑', color: '#7b1fa2', label: { en: 'Iberian and baroque horses', es: 'Caballos ibéricos y barrocos' } },
  { value: 'draught', icon: '🌾', color: '#8d6e63', label: { en: 'Draught horses', es: 'Caballos de tiro' } },
  { value: 'pony', icon: '🐴', color: '#ec407a', label: { en: 'Ponies', es: 'Ponis' } },
  { value: 'gaited', icon: '🎵', color: '#00897b', label: { en: 'Gaited and saddle horses', es: 'Caballos de paso y de silla' } },
  { value: 'stock', icon: '🤠', color: '#fbc02d', label: { en: 'Ranch and stock horses', es: 'Caballos de rancho y de trabajo con ganado' } },
  { value: 'native', icon: '🏔️', color: '#43a047', label: { en: 'Steppe and native horses', es: 'Caballos de la estepa y razas locales' } },
  { value: 'feral', icon: '🌿', color: '#78909c', label: { en: 'Wild and feral horses', es: 'Caballos salvajes y cimarrones' } },
];
/** The groups of the pack animals' breeds (v0.78.0): donkeys and mules, camels, llamas and alpacas, reindeer. */
export const PACK_GROUPS: BreedGroup[] = [
  { value: 'donkey', icon: '🫏', color: '#8d6e63', label: { en: 'Donkeys', es: 'Burros' } },
  { value: 'hybrid', icon: '🔀', color: '#78909c', label: { en: 'Mules and other crosses', es: 'Mulas y otros cruces' } },
  { value: 'dromedary', icon: '🐪', color: '#ef6c00', label: { en: 'Dromedaries (one hump)', es: 'Dromedarios (una joroba)' } },
  { value: 'bactrian', icon: '🐫', color: '#c62828', label: { en: 'Bactrian camels (two humps)', es: 'Camellos bactrianos (dos jorobas)' } },
  { value: 'llama', icon: '🦙', color: '#43a047', label: { en: 'Llamas', es: 'Llamas' } },
  { value: 'alpaca', icon: '🧶', color: '#ec407a', label: { en: 'Alpacas', es: 'Alpacas' } },
  { value: 'reindeer', icon: '🦌', color: '#29b6f6', label: { en: 'Reindeer', es: 'Renos' } },
];
/** Each atlas's groups. */
export const BREED_GROUPS: Record<string, BreedGroup[]> = { dog: DOG_GROUPS, horse: HORSE_GROUPS, pack: PACK_GROUPS };
export const groupOf = (b: Breed, groups = DOG_GROUPS) => groups.find((g) => g.value === b.t) ?? groups[groups.length - 1];

export const BREED_STATUS: Record<Breed['s'], { en: string; es: string }> = {
  common: { en: 'Common', es: 'Común' },
  rare: { en: 'Rare', es: 'Escasa' },
  vulnerable: { en: 'Vulnerable: few born each year', es: 'Vulnerable: nacen pocos cada año' },
  lost: { en: 'Lost', es: 'Desaparecida' },
  revived: { en: 'Saved from dying out', es: 'Salvada de desaparecer' },
};

export const pick2 = (v: [string, string]) => tx({ en: v[0], es: v[1] });
export const breedName = (b: Breed) => pick2(b.n);
/** A year as a breed's dates read: "1873", "AD 800", "3000 BC". */
export function breedYear(y: number): string {
  if (y < 0) return L('{0} BC', '{0} a. C.', fmtNumber(-y));
  if (y < 1000) return L('AD {0}', '{0} d. C.', y);
  return String(y);
}
/** When a breed took shape: its span ("1870s–1910s"), else its year. */
export const breedWhen = (b: Breed) => (b.wh ? pick2(b.wh) : breedYear(b.y));
/** Its picture on Wikimedia Commons, `w` pixels wide. */
export const breedPicture = (b: Breed, w = 480) => (b.i ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(b.i.replace(/ /g, '_'))}?width=${w}` : null);

const atlases = new Map<string, Promise<Atlas>>();
/** An animal's atlas, loaded once. */
export function loadAtlas(animal: string): Promise<Atlas> {
  let p = atlases.get(animal);
  if (!p) { p = loadJSON<Atlas>(`breeds-atlas/${animal}.json`); atlases.set(animal, p); p.catch(() => atlases.delete(animal)); }
  return p;
}
