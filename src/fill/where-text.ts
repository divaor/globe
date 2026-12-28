// Where is it from? (Fill the map, v0.86.0): the words of the game — each category's name and question, what kind of
// thing is asked ("a dog breed", "a mosque"), its name in the reader's language, the clue shown after the first miss
// and what is said once it is answered.
import { L, Lc, lang, nm, tx } from '../app/i18n';
import { yearText } from '../artguide/data';
import { CREATURE_KINDS } from '../layers/legends-data';
import { TALE_KINDS } from '../layers/tales-data';
import type { WCat, WItem, WLevel, WList } from './where-logic';

export const WCAT_TEXT: Record<WCat, { icon: string; name: () => string }> = {
  breeds: { icon: '🐾', name: () => L('Animal breeds', 'Razas de animales') },
  art: { icon: '🎨', name: () => L('Paintings and art', 'Pinturas y arte') },
  books: { icon: '📚', name: () => L('Books', 'Libros') },
  music: { icon: '🎵', name: () => L('Music', 'Música') },
  people: { icon: '👤', name: () => L('Famous people', 'Personas famosas') },
  inventions: { icon: '💡', name: () => L('Inventions and discoveries', 'Inventos y descubrimientos') },
  buildings: { icon: '🏛️', name: () => L('Famous buildings', 'Edificios famosos') },
  dishes: { icon: '🍲', name: () => L('Dishes', 'Platos') },
  legends: { icon: '🐉', name: () => L('Myths and legends', 'Mitos y leyendas') },
  creatures: { icon: '👹', name: () => L('Folk creatures', 'Criaturas del folclore') },
  tales: { icon: '📖', name: () => L('Fairy and folk tales', 'Cuentos de hadas y populares') },
  mixed: { icon: '🎲', name: () => L('A bit of everything', 'Un poco de todo') },
};
export const levelName = (l: WLevel) => (l === 'easy' ? L('Easy', 'Fácil') : L('Hard', 'Difícil'));
export const levelDesc = (l: WLevel) => (l === 'easy'
  ? L('Each country’s best-known one', 'Lo más conocido de cada país')
  : L('Something less known, for the countries that have one', 'Algo menos conocido, en los países que lo tienen'));

/** The question for a thing of a list. */
export function wherePrompt(cat: WList): string {
  switch (cat) {
    case 'breeds': return L('Where does this breed come from?', '¿De dónde es esta raza?');
    case 'art': return L('Where is this work of art from?', '¿De dónde es esta obra de arte?');
    case 'books': return L('Where is this book from?', '¿De dónde es este libro?');
    case 'music': return L('Where is this music from?', '¿De dónde es esta música?');
    case 'people': return L('Where was this person born?', '¿Dónde nació esta persona?');
    case 'inventions': return L('Where was this invented or discovered?', '¿Dónde se inventó o se descubrió?');
    case 'buildings': return L('Which country is this in?', '¿En qué país está?');
    case 'dishes': return L('Where is this dish from?', '¿De dónde es este plato?');
    case 'legends': return L('Where is this story from?', '¿De dónde es esta historia?');
    case 'creatures': return L('Where is this creature from?', '¿De dónde es esta criatura?');
    case 'tales': return L('Where is this tale from?', '¿De dónde es este cuento?');
  }
}

/** Each kind: its icon and what it is called. */
const KIND: Record<WList, Record<string, [string, () => string]>> = {
  breeds: {
    dog: ['🐕', () => L('Dog breed', 'Raza de perro')], cat: ['🐈', () => L('Cat breed', 'Raza de gato')], horse: ['🐎', () => L('Horse breed', 'Raza de caballo')],
    cattle: ['🐄', () => L('Cattle breed', 'Raza de ganado')], buffalo: ['🐃', () => L('Buffalo breed', 'Raza de búfalo')], yak: ['🐂', () => L('Yak breed', 'Raza de yak')],
    sheep: ['🐑', () => L('Sheep breed', 'Raza de oveja')], goat: ['🐐', () => L('Goat breed', 'Raza de cabra')], pig: ['🐖', () => L('Pig breed', 'Raza de cerdo')],
    chicken: ['🐓', () => L('Chicken breed', 'Raza de gallina')], duck: ['🦆', () => L('Duck breed', 'Raza de pato')], goose: ['🪿', () => L('Goose breed', 'Raza de ganso')],
    turkey: ['🦃', () => L('Turkey breed', 'Raza de pavo')], fish: ['🐟', () => L('Fish breed', 'Variedad de pez')], canary: ['🐤', () => L('Canary breed', 'Raza de canario')],
    pigeon: ['🕊️', () => L('Pigeon breed', 'Raza de paloma')], bird: ['🐦', () => L('Bird breed', 'Raza de ave')], donkey: ['🫏', () => L('Donkey breed', 'Raza de burro')],
    camel: ['🐪', () => L('Camel breed', 'Raza de camello')], reindeer: ['🦌', () => L('Reindeer breed', 'Raza de reno')], llama: ['🦙', () => L('Llama breed', 'Raza de llama')],
    alpaca: ['🦙', () => L('Alpaca breed', 'Raza de alpaca')], hybrid: ['🐴', () => L('A cross of two kinds of animal', 'Un cruce de dos clases de animal')],
    rabbit: ['🐇', () => L('Rabbit breed', 'Raza de conejo')], cavy: ['🐹', () => L('Guinea pig breed', 'Raza de cobayo')], rodent: ['🐭', () => L('Rodent breed', 'Raza de roedor')],
    ferret: ['🦦', () => L('Ferret breed', 'Raza de hurón')],
  },
  art: {
    painting: ['🖼️', () => L('Painting', 'Pintura')], sculpture: ['🗿', () => L('Sculpture', 'Escultura')], mural: ['🎨', () => L('Mural', 'Mural')],
    fresco: ['🎨', () => L('Fresco', 'Fresco')], print: ['🖼️', () => Lc('a picture printed from a carved block or plate', 'Print', 'Grabado')], mosaic: ['🧩', () => L('Mosaic', 'Mosaico')],
    tapestry: ['🧵', () => L('Tapestry', 'Tapiz')], carving: ['🪵', () => L('Carving', 'Talla')],
  },
  books: {
    novel: ['📖', () => L('Novel', 'Novela')], epic: ['📜', () => L('Epic', 'Epopeya')], poetry: ['✒️', () => L('Poetry', 'Poesía')], play: ['🎭', () => Lc('a play for the theatre', 'Play', 'Obra de teatro')],
    stories: ['📚', () => L('Short stories', 'Cuentos')], tales: ['📚', () => L('Folk tales', 'Cuentos populares')], children: ['🧸', () => L('Children’s book', 'Libro infantil')],
    comic: ['💬', () => L('Comic', 'Historieta')], memoir: ['📔', () => L('Memoir', 'Memorias')], essay: ['📝', () => L('Essay', 'Ensayo')],
  },
  music: {
    genre: ['🎶', () => L('Kind of music', 'Género musical')], dance: ['💃', () => L('Dance', 'Baile')], song: ['🎤', () => L('Song', 'Canción')],
    piece: ['🎼', () => L('Musical work', 'Obra musical')], opera: ['🎭', () => L('Opera', 'Ópera')], instrument: ['🎻', () => L('Instrument', 'Instrumento')],
  },
  people: {
    leaders: ['👑', () => L('Politics and public life', 'Política y vida pública')], science: ['🔬', () => L('Science', 'Ciencia')], letters: ['✍️', () => L('Literature', 'Literatura')],
    arts: ['🎨', () => L('Art and architecture', 'Arte y arquitectura')], music: ['🎵', () => L('Music', 'Música')], screen: ['🎬', () => L('Film and stage', 'Cine y teatro')],
    sport: ['🏅', () => L('Sport', 'Deporte')], thought: ['💭', () => L('Thought and religion', 'Pensamiento y religión')], explore: ['🧭', () => L('Exploration', 'Exploración')],
    other: ['👤', () => ''],
  },
  inventions: { invention: ['💡', () => L('Invention', 'Invento')], discovery: ['🔬', () => L('Discovery', 'Descubrimiento')] },
  buildings: {
    tower: ['🗼', () => L('Tower', 'Torre')], cathedral: ['⛪', () => L('Cathedral', 'Catedral')], church: ['⛪', () => L('Church', 'Iglesia')], mosque: ['🕌', () => L('Mosque', 'Mezquita')],
    temple: ['🛕', () => L('Temple', 'Templo')], palace: ['🏰', () => L('Palace', 'Palacio')], castle: ['🏰', () => L('Castle', 'Castillo')], fortress: ['🏯', () => L('Fortress', 'Fortaleza')],
    mausoleum: ['🏛️', () => L('Mausoleum', 'Mausoleo')], monument: ['🗽', () => L('Monument', 'Monumento')], statue: ['🗿', () => L('Statue', 'Estatua')], bridge: ['🌉', () => L('Bridge', 'Puente')],
    stadium: ['🏟️', () => L('Stadium', 'Estadio')], theatre: ['🎭', () => L('Theatre', 'Teatro')], skyscraper: ['🏙️', () => L('Skyscraper', 'Rascacielos')], ruins: ['🏛️', () => L('Ruins', 'Ruinas')],
    pyramid: ['🔺', () => L('Pyramid', 'Pirámide')], wall: ['🧱', () => L('Wall', 'Muralla')], monastery: ['🛐', () => L('Monastery', 'Monasterio')], dam: ['🌊', () => L('Dam', 'Presa')],
    square: ['⛲', () => L('Square', 'Plaza')], house: ['🏠', () => L('House', 'Casa')], museum: ['🏛️', () => L('Museum', 'Museo')], library: ['📚', () => L('Library', 'Biblioteca')],
    station: ['🚉', () => L('Station', 'Estación')], market: ['🛒', () => L('Market', 'Mercado')], gate: ['⛩️', () => L('Gate', 'Puerta')], 'old-town': ['🏘️', () => L('Old town', 'Casco antiguo')],
  },
  dishes: {
    dish: ['🍲', () => L('Dish', 'Plato')], soup: ['🥣', () => L('Soup', 'Sopa')], stew: ['🍲', () => L('Stew', 'Guiso')], dessert: ['🍰', () => L('Dessert', 'Postre')],
    bread: ['🍞', () => L('Bread', 'Pan')], snack: ['🥟', () => L('Snack', 'Bocado')], sauce: ['🥫', () => L('Sauce', 'Salsa')], cheese: ['🧀', () => L('Cheese', 'Queso')],
    salad: ['🥗', () => L('Salad', 'Ensalada')], drink: ['🥤', () => L('Drink', 'Bebida')],
  },
  legends: {
    creation: ['🌅', () => L('Creation story', 'Relato de la creación')], nature: ['🌋', () => L('Why the world is as it is', 'Por qué el mundo es como es')],
    flood: ['🌊', () => L('A flood or the end of a world', 'Un diluvio o el fin de un mundo')], hero: ['⚔️', () => L('A hero’s story', 'Historia de héroes')],
    monster: ['🐉', () => L('A monster or strange beast', 'Un monstruo o una bestia extraña')], trickster: ['🦊', () => L('A trickster’s tale', 'Cuento de un embaucador')],
    place: ['🏝️', () => L('A lost city or land', 'Una ciudad o una tierra perdida')], founding: ['🏰', () => L('How a people or a city began', 'Cómo nació un pueblo o una ciudad')],
    ghost: ['👻', () => L('A ghost or spirit', 'Un fantasma o espíritu')], love: ['💔', () => L('Love and loss', 'Amor y pérdida')],
    sacred: ['🕯️', () => L('A sacred story', 'Una historia sagrada')],
  },
  creatures: Object.fromEntries(CREATURE_KINDS.map((k) => [k.value, [k.icon, () => tx(k.label)]])),
  tales: Object.fromEntries(TALE_KINDS.map((k) => [k.value, [k.icon, () => tx(k.label)]])),
};
const kindOf = (it: WItem) => KIND[it.cat ?? 'art']?.[it.k];
export const kindIcon = (it: WItem) => it.e ?? kindOf(it)?.[0] ?? WCAT_TEXT[it.cat ?? 'mixed'].icon;
export const kindName = (it: WItem) => kindOf(it)?.[1]() ?? '';

/** Its name in the reader's language. */
export function whereName(it: WItem): string {
  const l = lang();
  if (l === 'es') return it.n.es || it.n.en;
  if (l === 'pt' || l === 'fr' || l === 'de') return it.n[l] || nm(it.n.en);
  return it.n.en;
}

/** A person's years ("1564–1616", "born 1961"). */
function lifeYears(it: WItem): string {
  if (it.y == null) return '';
  return it.d != null ? `${yearText(it.y)}–${yearText(it.d)}` : L('born {0}', 'nació en {0}', yearText(it.y));
}

/** What is said after the first miss: who made it and when, and its clue (or the person's years). */
export function whereClues(it: WItem): string[] {
  if (it.cat === 'people') { const y = lifeYears(it); return y ? [y] : []; }
  // A creature: what it looks like (in English and Spanish, like the app's other notes), or else its oldest record.
  if (it.cat === 'creatures' && it.lo) return [tx(it.lo)];
  if (it.cat === 'legends' || it.cat === 'creatures' || it.cat === 'tales') return it.y != null ? [L('Oldest record: {0}', 'Registro más antiguo: {0}', yearText(it.y))] : [];
  const out: string[] = [];
  const when = it.y != null && it.cat !== 'breeds' ? yearText(it.y) : '';
  if (it.by) out.push(when ? L('By {0}, {1}', 'De {0}, {1}', it.by, when) : L('By {0}', 'De {0}', it.by));
  else if (when) out.push(it.cat === 'buildings' ? L('Finished in {0}', 'Terminado en {0}', when) : when);
  const cl = it.cl?.[lang()];
  if (cl) out.push(cl);
  return out;
}

/** What is said once it is answered: where a person was born, and its note. */
export function whereAfter(it: WItem): string[] {
  const out: string[] = [];
  if (it.cat === 'people' && it.at) out.push(Lc('where one person was born', 'Born in {0}', 'Nació en {0}', nm(it.at[0], it.at[1])));
  // (Written in English and Spanish, like the app's other notes; another language reads the English.)
  const t = it.no ? tx(it.no) : '';
  if (t) out.push(t.charAt(0).toUpperCase() + t.slice(1));
  return out;
}
