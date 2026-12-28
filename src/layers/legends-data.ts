// Myths and legends (v0.103.0): what a story is, its themes, what can lie behind it and the ideas that many peoples share.
// Used by the map filter (layers/packs/legends.ts) and tested by scripts/test/legends.mjs; no imports, so Node can run it.
export type Two = [string, string];
export type Behind = 'event' | 'person' | 'place' | 'seen' | 'idea' | 'invented' | 'unknown';
export type Sure = 'certain' | 'likely' | 'debated';
export interface Legend {
  id: string; /** Its name in en, es, pt, fr, de. */ n: string[]; i: string; k: string; m: string[]; at: [number, number]; c: string[];
  p: Two; pe: Two; se: Two; /** The oldest record, and what it is. */ y: number; fi: Two; /** Told earlier than that: since when, and who says so. */ t?: number; th?: Two;
  st: Two; me: Two; b: Behind; s?: Sure; bt: Two; td: Two; /** Whose faith it belongs to, and what it is to them. */ sa?: [Two, Two];
  /** A folk creature (v0.106.0): what sort of being, what it looks like, and how people kept it away or friendly. */ cr?: string; lo?: Two; wa?: Two;
  w: Two; a?: [string[], string[]]; src: string[];
}
export interface Choice { value: string; icon: string; label: { en: string; es: string } }

/** What a story is about. */
export const LEGEND_KINDS: Choice[] = [
  { value: 'creation', icon: '🌅', label: { en: 'How the world and people began', es: 'Cómo empezaron el mundo y la gente' } },
  { value: 'nature', icon: '🌋', label: { en: 'Why the world is as it is', es: 'Por qué el mundo es como es' } },
  { value: 'flood', icon: '🌊', label: { en: 'Floods and the end of the world', es: 'Diluvios y el fin del mundo' } },
  { value: 'hero', icon: '⚔️', label: { en: 'Heroes and quests', es: 'Héroes y hazañas' } },
  { value: 'monster', icon: '🐉', label: { en: 'Monsters and strange beasts', es: 'Monstruos y bestias extrañas' } },
  { value: 'trickster', icon: '🦊', label: { en: 'Tricksters', es: 'Embaucadores' } },
  { value: 'place', icon: '🏝️', label: { en: 'Lost cities and lands', es: 'Ciudades y tierras perdidas' } },
  { value: 'founding', icon: '🏰', label: { en: 'How a people or a city began', es: 'Cómo nació un pueblo o una ciudad' } },
  { value: 'ghost', icon: '👻', label: { en: 'Ghosts and spirits', es: 'Fantasmas y espíritus' } },
  { value: 'love', icon: '💔', label: { en: 'Love and loss', es: 'Amor y pérdida' } },
];
/** What sort of being a folk creature is (v0.106.0): what a reader would look for it under. */
export const CREATURE_KINDS: Choice[] = [
  { value: 'little', icon: '🧝', label: { en: 'Little people and house spirits', es: 'Gente pequeña y espíritus de la casa' } },
  { value: 'wild', icon: '🌲', label: { en: 'Keepers of the forest, the mountain and the mine', es: 'Guardianes del bosque, la montaña y la mina' } },
  { value: 'water', icon: '🧜', label: { en: 'In rivers, lakes and the sea', es: 'De los ríos, los lagos y el mar' } },
  { value: 'shape', icon: '🎭', label: { en: 'Those who change shape', es: 'Los que cambian de forma' } },
  { value: 'night', icon: '🦇', label: { en: 'Blood drinkers and terrors of the night', es: 'Bebedores de sangre y terrores de la noche' } },
  { value: 'dead', icon: '👻', label: { en: 'The restless dead', es: 'Muertos sin descanso' } },
  { value: 'giant', icon: '👹', label: { en: 'Giants and ogres', es: 'Gigantes y ogros' } },
  { value: 'beast', icon: '🐉', label: { en: 'Dragons and fabulous beasts', es: 'Dragones y bestias fabulosas' } },
  { value: 'child', icon: '🧸', label: { en: 'Told to frighten children', es: 'Para asustar a los niños' } },
  { value: 'modern', icon: '📸', label: { en: 'Legends of our own time', es: 'Leyendas de nuestro tiempo' } },
];
/** The colours of what lies behind a story: something real, something seen, an idea, an invention, nobody knows. */
const REAL = '#c62828', SEEN = '#ea7200', IDEA = '#1e88e5', MADE = '#00897b', UNKNOWN = '#78909c';
/** What lies behind a story: its colour on the map. */
export const LEGEND_BEHIND: (Choice & { color: string })[] = [
  { value: 'event', icon: '💥', color: REAL, label: { en: 'Something that happened', es: 'Algo que pasó' } },
  { value: 'person', icon: '🧑', color: REAL, label: { en: 'Somebody who lived', es: 'Alguien que vivió' } },
  { value: 'place', icon: '📍', color: REAL, label: { en: 'A real place', es: 'Un lugar real' } },
  { value: 'seen', icon: '👀', color: SEEN, label: { en: 'Something people saw', es: 'Algo que la gente vio' } },
  { value: 'idea', icon: '💭', color: IDEA, label: { en: 'An idea, not an event', es: 'Una idea, no un hecho' } },
  { value: 'invented', icon: '✍️', color: MADE, label: { en: 'Made up by somebody we know of', es: 'Inventado por alguien que conocemos' } },
  { value: 'unknown', icon: '❓', color: UNKNOWN, label: { en: 'Nobody knows', es: 'Nadie lo sabe' } },
];
/** How sure the link is between a story and what lies behind it. */
export const SURE: Record<Sure, { en: string; es: string }> = {
  certain: { en: 'certain', es: 'seguro' },
  likely: { en: 'likely', es: 'probable' },
  debated: { en: 'debated', es: 'en discusión' },
};
/** Ideas that stories of many peoples share. */
export const LEGEND_MOTIFS: Choice[] = [
  { value: 'flood', icon: '🌊', label: { en: 'A great flood', es: 'Un gran diluvio' } },
  { value: 'end', icon: '☄️', label: { en: 'The end of the world', es: 'El fin del mundo' } },
  { value: 'body', icon: '🫀', label: { en: 'A world made from a body', es: 'Un mundo hecho de un cuerpo' } },
  { value: 'clay', icon: '🏺', label: { en: 'People made of clay, maize or wood', es: 'Gente hecha de barro, maíz o madera' } },
  { value: 'ancestor', icon: '🐺', label: { en: 'An animal ancestor', es: 'Un antepasado animal' } },
  { value: 'twins', icon: '👯', label: { en: 'Twins', es: 'Gemelos' } },
  { value: 'fire', icon: '🔥', label: { en: 'Fire or light stolen', es: 'El fuego o la luz robados' } },
  { value: 'sun', icon: '☀️', label: { en: 'The Sun lost, found or caught', es: 'El Sol perdido, hallado o atrapado' } },
  { value: 'stars', icon: '✨', label: { en: 'Stories of the stars', es: 'Historias de las estrellas' } },
  { value: 'thunder', icon: '⚡', label: { en: 'The one who makes thunder', es: 'Quien hace el trueno' } },
  { value: 'death', icon: '🥀', label: { en: 'Why people die', es: 'Por qué morimos' } },
  { value: 'underworld', icon: '🕳️', label: { en: 'A journey to the land of the dead', es: 'Un viaje al país de los muertos' } },
  { value: 'trickster', icon: '🦊', label: { en: 'The trickster', es: 'El embaucador' } },
  { value: 'serpent', icon: '🐉', label: { en: 'Dragons and great serpents', es: 'Dragones y grandes serpientes' } },
  { value: 'slayer', icon: '🗡️', label: { en: 'The hero who kills the monster', es: 'El héroe que mata al monstruo' } },
  { value: 'giants', icon: '🦶', label: { en: 'Giants', es: 'Gigantes' } },
  { value: 'wildman', icon: '🦍', label: { en: 'The wild man of the woods', es: 'El hombre salvaje del bosque' } },
  { value: 'shape', icon: '🎭', label: { en: 'Those who change shape', es: 'Los que cambian de forma' } },
  { value: 'water', icon: '🧜', label: { en: 'Spirits of the water', es: 'Espíritus del agua' } },
  { value: 'weeping', icon: '😢', label: { en: 'The woman who weeps', es: 'La mujer que llora' } },
  { value: 'lovers', icon: '💔', label: { en: 'Lovers kept apart', es: 'Amantes separados' } },
  { value: 'stone', icon: '🗿', label: { en: 'Turned to stone', es: 'Convertidos en piedra' } },
  { value: 'sacrifice', icon: '🧱', label: { en: 'A life for a wall, a town or a harvest', es: 'Una vida por un muro, un pueblo o una cosecha' } },
  { value: 'drowned', icon: '🏝️', label: { en: 'A drowned city or land', es: 'Una ciudad o tierra hundida' } },
  { value: 'gold', icon: '🪙', label: { en: 'Lands of gold and plenty', es: 'Tierras de oro y abundancia' } },
  { value: 'sleeper', icon: '👑', label: { en: 'The king who will return', es: 'El rey que volverá' } },
];

/** The best of a story's other names for what was typed: those it also goes by, and what the other languages of the app call
 *  it (Aschenputtel finds Cinderella in English too). */
export function otherName(l: { n: string[]; a?: string[][] }, match: (name: string) => number): readonly [string, number] | undefined {
  return [...new Set([...(l.a?.[0] ?? []), ...(l.a?.[1] ?? []), ...l.n])].map((n) => [n, match(n) - 2] as const).sort((a, b) => b[1] - a[1])[0];
}

/** The stories of other peoples that share an idea with this one: the rarer idea first, the farther the better spread. */
export function kin(l: Legend, all: Legend[], most = 6): { idea: string; l: Legend }[] {
  const out: { idea: string; l: Legend }[] = [], used = new Set([l.id]);
  const by = l.m.map((m) => ({ m, list: all.filter((x) => x.id !== l.id && x.m.includes(m) && !x.c.some((c) => l.c.includes(c))) })).sort((a, b) => a.list.length - b.list.length);
  for (const { m, list } of by) {
    // One from each country first, those whose first record is oldest leading.
    const seen = new Set<string>();
    let n = 0;
    for (const x of list) {
      if (used.has(x.id) || seen.has(x.c[0]) || n >= Math.ceil(most / by.length) || out.length >= most) continue;
      seen.add(x.c[0]); used.add(x.id); out.push({ idea: m, l: x }); n++;
    }
  }
  return out;
}

/** The creatures of other countries most like this one: of the same sort, sharing the most ideas, the oldest first; one from each country. */
export function kinCreatures(l: Legend, all: Legend[], most = 6): Legend[] {
  const shared = (x: Legend) => x.m.filter((m) => l.m.includes(m)).length, seen = new Set(l.c), out: Legend[] = [];
  for (const x of all.filter((x) => x.cr && x.cr === l.cr && x.id !== l.id && !x.c.some((c) => l.c.includes(c))).sort((a, b) => shared(b) - shared(a) || a.y - b.y)) {
    if (seen.has(x.c[0]) || out.length >= most) continue;
    seen.add(x.c[0]); out.push(x);
  }
  return out;
}
