// The breeds atlas (v0.77.0; horses and pack animals v0.78.0; farm animals v0.79.0; pets v0.80.0): what the breeds filters, their quizzes and the Pin it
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
/** The groups of cattle breeds (v0.79.0), with the zebu, the yak and the water buffalo. */
export const CATTLE_GROUPS: BreedGroup[] = [
  { value: 'dairy', icon: '🥛', color: '#29b6f6', label: { en: 'Dairy cattle', es: 'Vacas lecheras' } },
  { value: 'beef', icon: '🥩', color: '#c62828', label: { en: 'Beef cattle', es: 'Ganado de carne' } },
  { value: 'dual', icon: '🌾', color: '#8d6e63', label: { en: 'Dual-purpose and draught cattle', es: 'Ganado de doble propósito y de tiro' } },
  { value: 'heritage', icon: '🏔️', color: '#43a047', label: { en: 'Hill, island and heritage cattle', es: 'Ganado de montaña, de islas y razas antiguas' } },
  { value: 'fighting', icon: '🐂', color: '#212121', label: { en: 'Fighting and festival cattle', es: 'Toros de lidia y de fiesta' } },
  { value: 'criollo', icon: '🤠', color: '#fbc02d', label: { en: 'Criollo cattle and longhorns', es: 'Ganado criollo y cuernilargo' } },
  { value: 'zebu', icon: '🐄', color: '#ef6c00', label: { en: 'Zebu, the humped cattle', es: 'Cebúes, el ganado con giba' } },
  { value: 'sanga', icon: '🌍', color: '#7b1fa2', label: { en: 'African cattle', es: 'Ganado africano' } },
  { value: 'yak', icon: '❄️', color: '#5c6bc0', label: { en: 'Yaks', es: 'Yaks' } },
  { value: 'buffalo', icon: '🐃', color: '#455a64', label: { en: 'Water buffalo', es: 'Búfalos de agua' } },
  { value: 'wild', icon: '🦬', color: '#9e9d24', label: { en: 'Tamed wild cattle and the aurochs', es: 'Bovinos salvajes amansados y el uro' } },
];
/** The groups of sheep and goat breeds (v0.79.0). */
export const SHEEP_GROUPS: BreedGroup[] = [
  { value: 'finewool', icon: '🧶', color: '#fbc02d', label: { en: 'Merinos and fine-wool sheep', es: 'Merinos y ovejas de lana fina' } },
  { value: 'longwool', icon: '〰️', color: '#ec407a', label: { en: 'Longwool sheep', es: 'Ovejas de lana larga' } },
  { value: 'meat', icon: '🍖', color: '#c62828', label: { en: 'Meat and Down sheep', es: 'Ovejas de carne' } },
  { value: 'hill', icon: '🏔️', color: '#43a047', label: { en: 'Hill and mountain sheep', es: 'Ovejas de montaña' } },
  { value: 'primitive', icon: '🏝️', color: '#8d6e63', label: { en: 'Primitive and island sheep', es: 'Ovejas primitivas y de islas' } },
  { value: 'fattail', icon: '🏜️', color: '#ef6c00', label: { en: 'Fat-tailed sheep', es: 'Ovejas de cola gorda' } },
  { value: 'dairysheep', icon: '🧀', color: '#29b6f6', label: { en: 'Dairy sheep', es: 'Ovejas lecheras' } },
  { value: 'hair', icon: '☀️', color: '#9e9d24', label: { en: 'Hair sheep', es: 'Ovejas de pelo' } },
  { value: 'dairygoat', icon: '🥛', color: '#5c6bc0', label: { en: 'Dairy goats', es: 'Cabras lecheras' } },
  { value: 'meatgoat', icon: '🐐', color: '#7b1fa2', label: { en: 'Meat and village goats', es: 'Cabras de carne y de aldea' } },
  { value: 'fibregoat', icon: '🪡', color: '#78909c', label: { en: 'Mohair and cashmere goats', es: 'Cabras de mohair y de cachemira' } },
];
/** The groups of pig and poultry breeds (v0.79.0). */
export const FARMYARD_GROUPS: BreedGroup[] = [
  { value: 'pig', icon: '🐖', color: '#ec407a', label: { en: 'Pigs for pork and bacon', es: 'Cerdos de carne' } },
  { value: 'heritagepig', icon: '🌳', color: '#8d6e63', label: { en: 'Lard, forest and heritage pigs', es: 'Cerdos de manteca, de bosque y razas antiguas' } },
  { value: 'layer', icon: '🥚', color: '#fbc02d', label: { en: 'Laying hens', es: 'Gallinas ponedoras' } },
  { value: 'table', icon: '🍗', color: '#ef6c00', label: { en: 'Table and dual-purpose chickens', es: 'Pollos de carne y de doble propósito' } },
  { value: 'gamefowl', icon: '🐓', color: '#c62828', label: { en: 'Game fowl and long-crowers', es: 'Gallos de pelea y de canto largo' } },
  { value: 'fancy', icon: '🎀', color: '#7b1fa2', label: { en: 'Ornamental chickens and bantams', es: 'Gallinas ornamentales y enanas' } },
  { value: 'duck', icon: '🦆', color: '#43a047', label: { en: 'Ducks', es: 'Patos' } },
  { value: 'goose', icon: '🪿', color: '#29b6f6', label: { en: 'Geese', es: 'Gansos' } },
  { value: 'turkey', icon: '🦃', color: '#5c6bc0', label: { en: 'Turkeys', es: 'Pavos' } },
  { value: 'otherbird', icon: '🐦', color: '#78909c', label: { en: 'Guinea fowl and quail', es: 'Gallinas de Guinea y codornices' } },
];
/** The groups of cat breeds (v0.80.0). */
export const CAT_GROUPS: BreedGroup[] = [
  { value: 'wild', icon: '🐾', color: '#9e9d24', label: { en: 'Wildcats and the first house cats', es: 'Gatos monteses y los primeros gatos domésticos' } },
  { value: 'natural', icon: '🌍', color: '#43a047', label: { en: 'Natural breeds of a land', es: 'Razas naturales de una tierra' } },
  { value: 'longhair', icon: '🦁', color: '#fbc02d', label: { en: 'Longhaired cats', es: 'Gatos de pelo largo' } },
  { value: 'shorthair', icon: '🐈', color: '#5c6bc0', label: { en: 'Shorthaired cats', es: 'Gatos de pelo corto' } },
  { value: 'oriental', icon: '🏯', color: '#ec407a', label: { en: 'Siamese and Oriental cats', es: 'Gatos siameses y orientales' } },
  { value: 'mutation', icon: '➰', color: '#7b1fa2', label: { en: 'Curly, hairless, folded and tailless cats', es: 'Gatos rizados, sin pelo, de orejas plegadas y sin cola' } },
  { value: 'hybrid', icon: '🐆', color: '#ef6c00', label: { en: 'Wild hybrids and spotted cats', es: 'Híbridos con felinos salvajes y gatos moteados' } },
];
/** The groups of rabbit and small-pet breeds (v0.80.0): rabbits, guinea pigs, the small rodents and ferrets. */
export const SMALLPET_GROUPS: BreedGroup[] = [
  { value: 'rabbit', icon: '🐇', color: '#8d6e63', label: { en: 'Meat, fur and wool rabbits', es: 'Conejos de carne, de piel y de lana' } },
  { value: 'fancyrabbit', icon: '🎀', color: '#ec407a', label: { en: 'Fancy and dwarf rabbits', es: 'Conejos de exposición y enanos' } },
  { value: 'lop', icon: '👂', color: '#fbc02d', label: { en: 'Lop rabbits', es: 'Conejos belier' } },
  { value: 'cavy', icon: '🐹', color: '#ef6c00', label: { en: 'Guinea pigs', es: 'Cuyes' } },
  { value: 'rodent', icon: '🐭', color: '#5c6bc0', label: { en: 'Hamsters, rats, mice, gerbils and chinchillas', es: 'Hámsteres, ratas, ratones, jerbos y chinchillas' } },
  { value: 'ferret', icon: '🦦', color: '#455a64', label: { en: 'Ferrets, and foxes and mink of the fur farms', es: 'Hurones, y zorros y visones de las granjas peleteras' } },
];
/** The groups of pigeon and cage-bird breeds (v0.80.0). */
export const BIRD_GROUPS: BreedGroup[] = [
  { value: 'homer', icon: '🕊️', color: '#29b6f6', label: { en: 'Homing, racing and carrier pigeons', es: 'Palomas mensajeras, de carreras y carriers' } },
  { value: 'tumbler', icon: '🌀', color: '#5c6bc0', label: { en: 'Tumblers, rollers and highflyers', es: 'Palomas volteadoras, rodadoras y de alto vuelo' } },
  { value: 'pouter', icon: '🎈', color: '#ec407a', label: { en: 'Pouters and croppers', es: 'Palomas buchonas' } },
  { value: 'fancypigeon', icon: '🎀', color: '#7b1fa2', label: { en: 'Fancy pigeons: fantails, owls, frills and Jacobins', es: 'Palomas de fantasía: colipavas, lechuzas, rizadas y capuchinas' } },
  { value: 'utility', icon: '🍽️', color: '#8d6e63', label: { en: 'Utility pigeons, bred for the table', es: 'Palomas de carne' } },
  { value: 'canary', icon: '🐤', color: '#fdd835', label: { en: 'Canaries', es: 'Canarios' } },
  { value: 'cagebird', icon: '🦜', color: '#43a047', label: { en: 'Budgerigars, finches and other cage birds', es: 'Periquitos, pinzones y otras aves de jaula' } },
];
/** The groups of fish breeds and varieties (v0.80.0). */
export const FISH_GROUPS: BreedGroup[] = [
  { value: 'goldfish', icon: '🐟', color: '#fb8c00', label: { en: 'Common and single-tailed goldfish', es: 'Peces dorados comunes y de cola simple' } },
  { value: 'fancygoldfish', icon: '🐠', color: '#e53935', label: { en: 'Fancy goldfish', es: 'Peces dorados de fantasía' } },
  { value: 'koi', icon: '🎏', color: '#ec407a', label: { en: 'Koi', es: 'Koi' } },
  { value: 'food', icon: '🍽️', color: '#8d6e63', label: { en: 'Carp and other farmed fish', es: 'Carpas y otros peces de criadero' } },
  { value: 'aquarium', icon: '🫧', color: '#29b6f6', label: { en: 'Fighting fish, guppies and other aquarium fish', es: 'Peces luchadores, guppys y otros peces de acuario' } },
];
/** Each atlas's groups. */
export const BREED_GROUPS: Record<string, BreedGroup[]> = { dog: DOG_GROUPS, horse: HORSE_GROUPS, pack: PACK_GROUPS, cattle: CATTLE_GROUPS, sheep: SHEEP_GROUPS, farmyard: FARMYARD_GROUPS, cat: CAT_GROUPS, smallpet: SMALLPET_GROUPS, bird: BIRD_GROUPS, fish: FISH_GROUPS };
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
