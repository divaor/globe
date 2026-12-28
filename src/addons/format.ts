// Add-ons (v0.58.0; music and groups v0.59.0): the format of a content pack. A pack is one JSON object (addon.json), alone or in a .zip with
// its media files beside it. Everything a pack adds is marked "Custom" in the app. docs/ADDONS.md explains every
// field with examples; docs/addon.schema.json is the same format as a JSON Schema; scripts/addons/check.mjs checks a
// pack with the same rules as the app (src/addons/validate.ts).
//
// This file has no imports: Node's checker bundles it with the validator.

/** The version of this format. A pack says which one it was written for (`"mundora": 1`). */
export const FORMAT = 1;

/** The languages the app speaks. */
export const LANGS = ['en', 'es', 'pt', 'fr', 'de'] as const;
export type LangCode = (typeof LANGS)[number];

/**
 * A text: one string (the same in every language), or the text in each language the pack has
 * (`{"en": "The Baroque", "es": "El Barroco"}`). A reader whose language is missing sees the English, or else the
 * first language given.
 */
export type Text = string | Partial<Record<LangCode, string>>;

/** A point: [longitude, latitude] in degrees (east and north positive), on the Earth or on the world named beside it. */
export type LonLat = [number, number];

/** The worlds a view, a place or a filter can be on ('earth' is the default). */
export const WORLD_IDS = ['earth', 'sun', 'mercury', 'venus', 'moon', 'mars', 'ceres', 'vesta', 'jupiter', 'io', 'europa', 'ganymede', 'callisto', 'saturn', 'titan', 'enceladus', 'uranus', 'neptune', 'triton', 'pluto', 'charon'] as const;
export type WorldId = (typeof WORLD_IDS)[number];
/** The bodies the solar-system view can follow from the Sun. */
export const FOLLOW_IDS = ['mercury', 'venus', 'earth', 'mars', 'vesta', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;
/** How fast time runs in the solar-system view. */
export const SPEED_IDS = ['hour', 'day', 'week', 'month', 'year', 'decade'] as const;

/**
 * A picture or a sound. A string is one of:
 * - `"media/aria.mp3"`: a file inside the pack's .zip (any folder; letters, digits, - _ . / only);
 * - `"@aria"`: an entry of the pack's `media` table (to give its credit once and use it many times);
 * - `"https://…"`: a file on the web (it must allow other sites to load it; Wikimedia Commons and GitHub do);
 * - `"commons:Johann Sebastian Bach.jpg"`: a file on Wikimedia Commons by its name (audio plays its MP3 copy);
 * - `"data:audio/mpeg;base64,…"`: the file itself, for a pack of one JSON file (keep these small).
 */
export type MediaRef = string | Media;
export interface Media {
  src: string;
  /** Who made it (shown in the credit), and its licence ("CC BY-SA 4.0", "Public domain", "CC0"…). */
  by?: string; license?: string;
  /** A page about the file (its Commons page, the source). */
  page?: string;
  /** Sounds: the seconds to play (`end` 0 or left out: to the end). */
  start?: number; end?: number;
  /** Pictures: a description for screen readers. */
  alt?: Text;
  /** Sounds: the name the player shows ("Aria, Goldberg Variations"). */
  title?: Text;
}

/** A group for items, points and stories, with its icon and colour (the legend's). */
export interface Category { id: string; name: Text; icon?: string; color?: string }

/** A period of time with a name (the Baroque, 1600–1750): items fall in it by their date, or say it with `era`. */
export interface Era { id: string; name: Text; start: number; end: number; icon?: string; color?: string; text?: Text }

/** A named spot, used by id in views, moves, pins and questions. */
export interface Place {
  id: string; name: Text; at: LonLat;
  /** The world it is on (default the Earth). */
  world?: WorldId;
  /** How close the camera comes, 0.5 to 400: on a phone 1 is the whole globe, 4 a continent, 16 a country, 40 a region, 400 a city (v0.100.0; 40 before). */
  zoom?: number;
  icon?: string; text?: Text; img?: MediaRef;
}

/**
 * A thing of the pack's world: a person, a work, a building, an event. Items are the pack's catalogue: quizzes,
 * decks and filters can be made from them (`generate`), stories and views show them as pins with cards, search
 * finds them, and Today shows those born or made on its day.
 */
export interface Item {
  id: string; name: Text;
  /** Its category (an id of `categories`) and tags (free words to choose items by). */
  cat?: string; tags?: string[];
  icon?: string;
  /** Where it is or happened (or a place's id), on which world, and its country (ISO 3166-1 alpha-3, "AUT"). */
  at?: LonLat; place?: string; world?: WorldId; country?: string;
  /**
   * When: "1685-03-21", "1685-03", "1685", "-500" (500 BC); `end` for a span (a life, a reign). A person's
   * `date` is their birth and `end` their death.
   */
  date?: string; end?: string;
  /** Its era (an id of `eras`), when its date does not say it (or to say it differently). */
  era?: string;
  /** Who made it: another item's id (the composer of a work) or a name. */
  by?: string;
  text?: Text; details?: Text; quote?: Text;
  img?: MediaRef; audio?: MediaRef;
  /** A page to read more (any https address), and its Wikipedia article's title in each language. */
  link?: string; wiki?: Text;
  /** Facts for its card ("Symphonies": 9); numbers can be asked in quizzes (`ask: "fact:symphonies"`). */
  facts?: Record<string, string | number>;
  /** Other names accepted when the answer is typed (Master decks): "Mozart" for Wolfgang Amadeus Mozart. */
  aka?: string[];
}

/** Which items: by category, tag, era or id, or those that have a field. All given conditions must hold. */
export interface ItemQuery {
  cat?: string | string[]; tags?: string[]; era?: string | string[]; ids?: string[];
  has?: ('audio' | 'img' | 'at' | 'date' | 'by' | 'era' | 'country' | 'text' | 'quote')[];
}

/**
 * Questions made from items, as many as asked, new ones each round.
 * `ask` is what the player answers:
 * - `name`: the item's name (shown its sound, picture, quote or text);
 * - `by`: who made it; `cat`: its category; `era`: its era; `country`: its country (four flags and names);
 * - `year`: the year of its date (four years); `where`: tap where it is on the map (on its world);
 * - `order`: put four items in the order of their dates;
 * - `fact:<key>`: which of two items has the higher number for that fact.
 * `show` is what the question shows: `audio`, `img`, `name`, `text` or `quote` (default: the best the item has).
 */
export interface Generate {
  from?: ItemQuery;
  ask: 'name' | 'by' | 'cat' | 'era' | 'country' | 'year' | 'where' | 'order' | `fact:${string}`;
  show?: 'audio' | 'img' | 'name' | 'text' | 'quote';
  /** The question's words; `{name}` is the item's name, `{by}` its maker, `{fact}` the fact's label. */
  prompt?: Text;
  /** How many questions of this kind in a round (default: as many as the round has room for). */
  count?: number;
  /** `where`: within how many km the answer is right (default 500 on the Earth; on a world, scaled to its size). */
  km?: number;
  /** `fact:` questions: the fact's label in the question ("symphonies"). */
  label?: Text;
}

/**
 * What the screen shows: a place on the Earth or another world, the solar system, the sky or the galaxy, with
 * filters, shaded countries, pins and a route. Tours' stops are views; so are quiz questions' `view` and stories'
 * cameras. Give one of `solar`, `space`, `sky` or `galaxy` for those views; otherwise it is the globe.
 */
export interface View {
  /** The world shown (default the Earth). */
  world?: WorldId;
  /** Where the camera looks, and how close (or a place's id, which gives both). */
  at?: LonLat; zoom?: number; place?: string;
  /** Another world's map: its photo or its heights in colour (the Moon and Mars). */
  map?: 'photo' | 'elev';
  /** Earth: the filters shown (the app's filter ids, e.g. "relief", "volcanoes", or this pack's own filter ids). */
  filters?: string[];
  /** Earth: countries shaded (ISO 3166-1 alpha-3), in `color` (default the pack's colour). */
  highlight?: string[]; color?: string;
  /** Pins: places' ids or points, with a label. */
  pins?: (string | { at: LonLat; label?: Text; icon?: string })[];
  /** A line through points or places' ids, drawn along the shortest way. */
  route?: (LonLat | string)[];
  /** Worlds: no names or landing sites (a quiz on what a place is). */
  bare?: boolean;
  /** The solar system seen from above on a date ("1969-07-20"), how far out, and days a second if it plays. */
  solar?: { date?: string; scale?: 'inner' | 'planets' | 'outer'; speed?: number };
  /** The solar system around a world in 3D: the camera follows `follow` from the Sun, or rides along `body`. */
  space?: { body?: WorldId; follow?: (typeof FOLLOW_IDS)[number]; lock?: 'free' | 'orbit' | 'planet' | 'sun' | 'ride'; speed?: (typeof SPEED_IDS)[number]; zoom?: number };
  /**
   * The night sky: looking at a constellation (IAU abbreviation, "Ori"), a star (Hipparcos number "32349", or its
   * name in `star`: "Sirius"), a deep-sky object ("M42") or a body ("moon", "mars"); from a place at a time
   * ("1610-01-07T22:00:00Z"), with a field of view in degrees. `focus` draws one constellation alone; `bare` hides names.
   */
  sky?: { target?: string; star?: string; place?: LonLat; time?: string; fov?: number; frame?: 'horizon' | 'celestial'; ra?: number; dec?: number; focus?: string; bare?: boolean };
  /** Our galaxy: a scale ("nearby", "neighbourhood", "galaxy", "local") or an object ("M31", "sgr-a"). */
  galaxy?: string;
  /** A step of one of this pack's stories (from 1). */
  story?: { id: string; step?: number };
}

// ---- Quizzes -------------------------------------------------------------------------------------

interface QuestionBase {
  /** The question. */
  q: Text;
  /** A picture or a sound with the question (a "guess the music" clip). */
  img?: MediaRef; audio?: MediaRef;
  /** What the screen shows while asking (another world, the sky…), and after the answer. */
  view?: View; after?: View;
  /** A word after the answer (why, a fact), and an item whose card it links to. */
  note?: Text; item?: string;
}
/** Pick the right answer among 2 to 6. */
export interface ChoiceQuestion extends QuestionBase { type?: 'choice'; answer: Text; wrong: Text[] }
/** True or false. */
export interface TrueFalseQuestion extends QuestionBase { type: 'truefalse'; answer: boolean }
/**
 * Tap the place on the map (on the world of the question): right within `km` of `at` (or of the place), or
 * anywhere in `country` (ISO 3166-1 alpha-3). The map's names are hidden while it asks.
 */
export interface TapQuestion extends QuestionBase { type: 'tap'; at?: LonLat; place?: string; world?: WorldId; km?: number; country?: string }
/** Which year: four to choose from (or the ones given). */
export interface YearQuestion extends QuestionBase { type: 'year'; year: number; options?: number[] }
/** Put 3 to 6 things in order of their `value` (a year, a size…), lowest first. */
export interface OrderQuestion extends QuestionBase { type: 'order'; things: { text: Text; value: number; img?: MediaRef }[]; low?: Text; high?: Text }
/** A sound to pick in a listening question, with its words (shown once answered). */
export interface SoundChoice { text: Text; audio: MediaRef }
/**
 * Listen and pick (v0.59.0): 2 to 4 sounds side by side, named A, B, C, D until the answer ("Which of these is
 * Baroque?", "Which one is by Haydn?"). `answer` is the right one, `wrong` the others (1 to 3).
 */
export interface ListenQuestion extends QuestionBase { type: 'listen'; answer: SoundChoice; wrong: SoundChoice[] }
/**
 * One clue of a clue-by-clue question: words, a picture, a sound and/or a place on the map. The place gets a numbered
 * pin; its `label` (or the named place's name) shows only after the answer.
 */
export interface Clue { text?: Text; at?: LonLat; place?: string; label?: Text; img?: MediaRef; audio?: MediaRef }
/**
 * Clue by clue (v0.101.0): 2 to 10 clues shown one at a time, in their order; the reader answers whenever they know
 * ("Guess the film by its journey"). Clues with a place are joined on the map by a line, a journey drawn as it goes
 * (`route: false`: pins only). `world`: where the places are (default the quiz's, or the Earth).
 */
export interface CluesQuestion extends QuestionBase { type: 'clues'; clues: Clue[]; answer: Text; wrong: Text[]; route?: boolean; world?: WorldId }
export type Question = ChoiceQuestion | TrueFalseQuestion | TapQuestion | YearQuestion | OrderQuestion | ListenQuestion | CluesQuestion;

/** A quiz in Learn → Quiz (marked Custom): its own questions, questions made from items, or both. */
export interface Quiz {
  id: string; name: Text; desc?: Text; icon?: string;
  /** Questions in a round (default 10; all of them when fewer). */
  count?: number;
  /** "given": its questions in their order; "shuffle" (default): a new mix each round. */
  order?: 'shuffle' | 'given';
  questions?: Question[];
  generate?: Generate[];
  /** The world its tap questions are on, when they don't say (default the Earth). */
  world?: WorldId;
  /**
   * Background music while it is played (v0.59.0): one sound (looped) or a list played in turn; it waits while a
   * question's, target's or card's own sound plays. `volume` 0 to 1.
   */
  music?: MediaRef | MediaRef[];
  volume?: number;
  /** A heading it is listed under, among the pack's others (v0.59.0): "Listening", "Baroque". */
  group?: Text;
}

// ---- Fill the map, Master the world ---------------------------------------------------------------

/** One country to find in a Fill the map set: what is asked, with clues and a picture or sound. */
export interface FillTarget {
  /** The country to tap (ISO 3166-1 alpha-3). */
  country: string;
  /** What is asked ("Frédéric Chopin"), or an item's id (its name, picture and sound). */
  name?: Text; item?: string;
  img?: MediaRef; audio?: MediaRef;
  /** Clues shown after each miss, hardest first. */
  clues?: Text[];
  note?: Text;
}
/** A Fill the map set (in Fill the map, marked Custom): tap each country asked; found ones colour the map. */
export interface Fill {
  id: string; name: Text; desc?: Text; icon?: string;
  /** The question's words; `{name}` is what is asked (default "Where is {name}?"… in the reader's language). */
  prompt?: Text;
  targets: FillTarget[];
  /**
   * Background music while it is played (v0.59.0): one sound (looped) or a list played in turn; it waits while a
   * question's, target's or card's own sound plays. `volume` 0 to 1.
   */
  music?: MediaRef | MediaRef[];
  volume?: number;
  /** A heading it is listed under, among the pack's others (v0.59.0): "Listening", "Baroque". */
  group?: Text;
}

/** A card of a Master deck: a question and its answer, picked among others, then typed. */
export interface Card {
  id: string;
  /** The question, and a picture or sound with it. */
  q: Text; img?: MediaRef; audio?: MediaRef;
  answer: Text;
  /** Wrong answers to pick from (default: other cards' answers). */
  wrong?: Text[];
  /** Other spellings accepted when typed. */
  aka?: string[];
  /** A country for the answer: once known, the card is answered by tapping it on the map. */
  country?: string;
  note?: Text;
}
/** A deck in Master the world (marked Custom), learnt with spaced repetition: its cards, or cards made from items. */
export interface Deck {
  id: string; name: Text; desc?: Text; icon?: string;
  cards?: Card[];
  /** Cards made from items: shown their `show`, the answer is their `ask` ("name", "by", "country" or "era"). */
  generate?: { from?: ItemQuery; show?: 'audio' | 'img' | 'name' | 'text' | 'quote'; ask: 'name' | 'by' | 'country' | 'era'; prompt?: Text };
  /**
   * Background music while it is played (v0.59.0): one sound (looped) or a list played in turn; it waits while a
   * question's, target's or card's own sound plays. `volume` 0 to 1.
   */
  music?: MediaRef | MediaRef[];
  volume?: number;
  /** A heading it is listed under, among the pack's others (v0.59.0): "Listening", "Baroque". */
  group?: Text;
}

// ---- Tours and stories ----------------------------------------------------------------------------

/** A stop of a tour: a view, its title and words, and what plays. */
export interface Stop extends View {
  title: Text; text: Text; icon?: string;
  img?: MediaRef; caption?: Text;
  /** A sound played once at this stop (a fanfare, a bird, a clip of the work). */
  sound?: MediaRef;
  /** The tour's music from this stop on (null: silence). */
  music?: MediaRef | MediaRef[] | null;
  /** Seconds before the next stop when it plays by itself (default 9, or the time the voice reads). */
  seconds?: number;
  /** An item whose card the stop links to. */
  item?: string;
}
/** A guided tour (Learn → Guided tours, marked Custom): stops on the Earth, other worlds, the sky, with music. */
export interface Tour {
  id: string; name: Text; desc?: Text; icon?: string;
  /** The tour's music: one sound, or several played in turn; it loops, and goes quieter while the voice reads. */
  music?: MediaRef | MediaRef[];
  /** The music's loudness, 0 to 1 (default 0.5). */
  volume?: number;
  /** A quiz of this pack offered at the last stop, "Test yourself" (v0.59.0). */
  quiz?: string;
  stops: Stop[];
  /** A heading it is listed under, among the pack's others (v0.59.0): "Lessons: forms", "Biographies". */
  group?: Text;
}

/**
 * An area of a story's side: a country (ISO alpha-3), several, or shapes: GeoJSON (a geometry, feature or
 * collection, inline or a file of the pack), a circle (km around a point) or a polygon ([lon, lat] corners).
 * A list joins them.
 */
export type Area = string | AreaShape | (string | AreaShape)[];
export interface AreaShape { countries?: string[]; geojson?: unknown; circle?: { at: LonLat; km: number }; poly?: LonLat[] }
/** A movement drawn on the map as the step plays: an army, a voyage, a tour, a rover. */
export interface Move {
  /** Its side (colour), or its own colour. */
  side?: string; color?: string;
  /** The way, through points or places' ids (at least two). */
  path: (LonLat | string)[];
  /** How it went: by land, sea (dashed), air or space (arcs). */
  by?: 'land' | 'sea' | 'air' | 'space';
  label?: Text; icon?: string;
}
/** Something that happened at a place during a step (a premiere, a battle, a meeting): a marker with a card. */
export interface StoryEvent { at?: LonLat; place?: string; date?: string; title: Text; text?: Text; icon?: string; img?: MediaRef; audio?: MediaRef }
export interface StoryStep {
  /** When ("1781", "1791-12-05"). */
  date: string;
  title: Text; text: Text; details?: Text;
  /** The camera: a place, or a point and zoom (and the world, for a step on another world). */
  at?: LonLat; zoom?: number; place?: string; world?: WorldId;
  /** Each side's area at this step (null: gone); a side not given keeps its last area. */
  areas?: Record<string, Area | null>;
  moves?: Move[];
  events?: StoryEvent[];
  /** Items shown as pins with cards (their ids). */
  show?: string[];
  img?: MediaRef;
  /** A sound for this step (played with music on, like the stories' own). */
  audio?: MediaRef;
}
/** A side of a story: a power, a movement, a school, with its colour. */
export interface Side { id: string; name: Text; color: string }
/** A story in Time travel (in its Custom collection): steps through time with areas, movements and pins. */
export interface Story {
  id: string; name: Text; summary?: Text; icon?: string;
  /** Its span ("1600", "1750"). */
  start: string; end: string;
  sides?: Side[];
  /** The first camera (default: the first step's). */
  at?: LonLat; zoom?: number; world?: WorldId;
  steps: StoryStep[];
  /** A heading it is listed under, among the pack's others (v0.59.0): "Lessons: forms", "Biographies". */
  group?: Text;
  /** Keep the moves of earlier steps on the map, a journey's route so far (v0.100.0); otherwise each fades at the next step. */
  trail?: boolean;
}

// ---- Filters --------------------------------------------------------------------------------------

/** A point of a points filter: a pin with a card. */
export interface Point {
  id?: string; name: Text; at?: LonLat; place?: string;
  cat?: string; icon?: string; text?: Text; date?: string; img?: MediaRef; audio?: MediaRef; link?: string;
  /** An item it shows (its card). */
  item?: string;
}
/**
 * A filter (in the filters panel, under Add-ons, marked Custom; on another world, in that world's bar):
 * - `points`: pins with cards (its `points`, and/or items chosen with `items`), coloured by category;
 * - `countries`: each country coloured by its value (numbers on a scale, or categories);
 * - `areas` and `lines`: GeoJSON shapes coloured by a property (categories or numbers).
 */
export interface Filter {
  id: string; name: Text; desc?: Text; icon?: string;
  type: 'points' | 'countries' | 'areas' | 'lines';
  /** The world it is on (default the Earth). `countries` is Earth only. */
  world?: WorldId;
  points?: Point[];
  items?: ItemQuery;
  /** `countries`: the value of each country (ISO alpha-3 → a number, or a category's id). */
  values?: Record<string, number | string>;
  /** Numbers: their unit ("concerts"), the colours from low to high (2 to 7 #rrggbb), and the scale. */
  unit?: Text; colors?: string[]; scale?: 'linear' | 'log' | 'quantile';
  /** `areas`, `lines`: a GeoJSON FeatureCollection (inline or a .geojson/.json file of the pack). */
  geojson?: unknown;
  /** `areas`, `lines`: the feature property that colours them (a category's id, or a number), and the one naming them. */
  colorBy?: string; nameBy?: string;
  /** Categories used by this filter (default the pack's `categories`). */
  categories?: Category[];
  /** Where the data comes from (shown in its card). */
  credit?: Text;
}

// ---- Daily, achievements --------------------------------------------------------------------------

/** A daily challenge (in Today, marked Custom): the same questions for everyone on a day, a streak, a share line. */
export interface Daily {
  id: string; name: Text; desc?: Text; icon?: string;
  /** Questions a day (default 5). */
  count?: number;
  /** The quizzes whose questions it draws from (default all of the pack's), and more made from items. */
  quizzes?: string[];
  generate?: Generate[];
  /**
   * Background music while it is played (v0.59.0): one sound (looped) or a list played in turn; it waits while a
   * question's, target's or card's own sound plays. `volume` 0 to 1.
   */
  music?: MediaRef | MediaRef[];
  volume?: number;
  /** A heading it is listed under, among the pack's others (v0.59.0): "Listening", "Baroque". */
  group?: Text;
}

/**
 * When an achievement is earned. Numbers count up (and give tiers):
 * - `{"quiz": "eras", "score": 8}`: a round of that quiz ("any": any quiz) with at least 8 right
 *   (`"perfect": true`: all right); `"times": 5`: five such rounds;
 * - `{"quizzes": "all", "score": 7}`: every quiz (or those listed) once with at least 7 right;
 * - `{"tour": "vienna"}`, `{"tours": "all"}`: followed to the last stop;
 * - `{"story": "baroque"}`, `{"stories": "all"}`: read to the last step;
 * - `{"fill": "homelands"}`: every country of the set found (`"stars": 3`: all with three stars);
 * - `{"deck": "works", "mastered": 20}`: cards mastered (`"all"`: the whole deck);
 * - `{"daily": 7}`: days of the pack's daily challenges played; `{"streak": 5}`: days in a row;
 * - `{"worlds": ["moon", "mars"]}`: worlds visited in this pack's tours, stories and quizzes (or how many);
 * - `{"seen": "landings", "count": 10}`: cards of a points filter (or `"items"`) opened (`"all"`: every one);
 * - `{"plays": 20}`: quizzes, tours, stories and dailies of the pack finished;
 * - `{"all": [ … ]}`, `{"any": [ … ]}`: several conditions; `{"achievements": "all"}`: the pack's others.
 */
export type Condition =
  | { quiz: string; score?: number; perfect?: boolean; times?: number }
  | { quizzes: 'all' | string[]; score?: number }
  | { tour: string; times?: number } | { tours: 'all' | string[] }
  | { story: string } | { stories: 'all' | string[] }
  | { fill: string; stars?: number }
  | { deck: string; mastered?: number | 'all' }
  | { daily: number } | { streak: number }
  | { worlds: WorldId[] | number }
  | { seen: string; count?: number | 'all' }
  | { plays: number }
  | { all: Condition[] } | { any: Condition[] }
  | { achievements: 'all' | string[] };
/** An achievement (in Your progress, under the pack's name, marked Custom). */
export interface Achievement {
  id: string; name: Text; icon: string;
  /** How to earn it, as the reader sees it before it is earned. */
  how: Text;
  when: Condition;
  /**
   * Tiers for a condition that counts (plays, daily, streak, times, mastered, seen count, worlds count): one
   * achievement per goal, "I", "II", "III" after its name ("tiers": [5, 25, 100]).
   */
  tiers?: number[];
  /** Hidden until earned (its name shows as "?"). */
  secret?: boolean;
}

// ---- The pack -------------------------------------------------------------------------------------

/** A content pack. Only `mundora`, `id`, `version` and `name` are required; every list is optional. */
export interface Pack {
  /** The format version: 1. */
  mundora: number;
  /** Lower-case letters, digits and dashes, 2 to 40 ("classical-music"); unique: a pack with the same id replaces it. */
  id: string;
  /** "1.0.0": raise it with each release, so readers are offered the update. */
  version: string;
  name: Text; description?: Text;
  author?: string; homepage?: string;
  /** The licence of the pack's own texts ("CC BY 4.0"); each media file has its own. */
  license?: string;
  icon?: string; color?: string;
  /** The languages its texts are written in (default ["en"]). */
  languages?: LangCode[];
  /** Where its latest version is (an https address of its .json or .zip), for "Check for updates" and share links. */
  update?: string;
  media?: Record<string, MediaRef>;
  categories?: Category[];
  eras?: Era[];
  places?: Place[];
  items?: Item[];
  quizzes?: Quiz[];
  fills?: Fill[];
  decks?: Deck[];
  tours?: Tour[];
  stories?: Story[];
  filters?: Filter[];
  dailies?: Daily[];
  achievements?: Achievement[];
}

/** The lists of a pack, with their names in the add-ons panel. */
export const CONTENT_KEYS = ['quizzes', 'fills', 'decks', 'tours', 'stories', 'filters', 'dailies', 'achievements', 'items', 'places'] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];
