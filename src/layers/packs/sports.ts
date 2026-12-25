// Sports today (v0.73.0): how each sport of Sports through time stands today, country by country
// (public/data/sports-today/<sport>.json, made by scripts/data/sports-today/build-today.mjs from hand-checked files).
// Three views of a sport: how popular it is (a heat map, from "played" to "a national passion"), the national
// leagues (professional, semi-professional or amateur) and membership of the world body. A country's card gives its
// league, when it joined, its national team's best results and a note; Britain's lists England, Scotland, Wales and
// Northern Ireland, which play as nations of their own. The legend says where the sport stands in the world: its world
// body, the Olympics, since when it is professional and its world competitions.
// v0.75.0: a sport played by individuals (boxing, athletics, cycling) says "competition": its countries hold national
// competitions rather than leagues, and the view and the card say so.
import { L, tx } from '../../app/i18n';
import { loadJSON } from '../../data/store';
import { categoricalLayer, type CategoryInfo } from '../choropleth';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { InfoRow, LayerDef, LayerInstance, Legend } from '../types';

type T = { en: string; es: string };
interface League { name: string; es?: string; since?: number; pro?: 'pro' | 'semi' | 'amateur' }
interface Entry { level: 1 | 2 | 3 | 4; league?: League; joined?: number; member?: boolean; associate?: boolean; best?: T; note?: T }
interface Country extends Entry { parts?: (Entry & { name: T })[] }
interface Comp { name: T; first: number; every?: number; holder?: T }
interface SportToday {
  sport: string; asOf: string;
  about: {
    text: T; body?: { name: T; founded?: number; members?: number };
    /** "competition" for a sport played by individuals (boxing, athletics, cycling): a country's `league` is its top national competition. */
    leagueKind?: 'league' | 'competition';
    olympic: { status: 'in' | 'was' | 'coming' | 'demo' | 'no'; since?: number; years?: string; note?: T };
    pro: { since: number | null; note?: T }; players?: T; competitions: Comp[];
  };
  countries: Record<string, Country>;
}

/** The sports, as in scripts/data/sports/_collection.json (the games of old have no "today"). */
const SPORTS: { value: string; icon: string; label: T }[] = [
  { value: 'football', icon: '⚽', label: { en: 'Football (soccer)', es: 'Fútbol' } },
  { value: 'rugby', icon: '🏉', label: { en: 'Rugby union', es: 'Rugby' } },
  { value: 'league', icon: '🏉', label: { en: 'Rugby league', es: 'Rugby league (rugby a 13)' } },
  { value: 'gridiron', icon: '🏈', label: { en: 'American football', es: 'Fútbol americano' } },
  { value: 'canadian', icon: '🏈', label: { en: 'Canadian football', es: 'Fútbol canadiense' } },
  { value: 'aussie', icon: '🏉', label: { en: 'Australian rules football', es: 'Fútbol australiano' } },
  { value: 'gaelic', icon: '☘️', label: { en: 'Gaelic football', es: 'Fútbol gaélico' } },
  { value: 'hurling', icon: '🏑', label: { en: 'Hurling and camogie', es: 'Hurling y camogie' } },
  { value: 'cricket', icon: '🏏', label: { en: 'Cricket', es: 'Críquet' } },
  { value: 'baseball', icon: '⚾', label: { en: 'Baseball and softball', es: 'Béisbol y sóftbol' } },
  { value: 'tennis', icon: '🎾', label: { en: 'Tennis', es: 'Tenis' } },
  { value: 'badminton', icon: '🏸', label: { en: 'Badminton', es: 'Bádminton' } },
  { value: 'tabletennis', icon: '🏓', label: { en: 'Table tennis', es: 'Tenis de mesa' } },
  { value: 'squash', icon: '🎾', label: { en: 'Squash', es: 'Squash' } },
  { value: 'golf', icon: '⛳', label: { en: 'Golf', es: 'Golf' } },
  { value: 'hockey', icon: '🏑', label: { en: 'Field hockey', es: 'Hockey sobre césped' } },
  { value: 'icehockey', icon: '🏒', label: { en: 'Ice hockey', es: 'Hockey sobre hielo' } },
  { value: 'lacrosse', icon: '🥍', label: { en: 'Lacrosse', es: 'Lacrosse' } },
  { value: 'polo', icon: '🐎', label: { en: 'Polo', es: 'Polo' } },
  { value: 'basketball', icon: '🏀', label: { en: 'Basketball', es: 'Básquetbol' } },
  { value: 'volleyball', icon: '🏐', label: { en: 'Volleyball', es: 'Vóleibol' } },
  { value: 'handball', icon: '🤾', label: { en: 'Handball', es: 'Handball' } },
  { value: 'boxing', icon: '🥊', label: { en: 'Boxing', es: 'Boxeo' } },
  { value: 'wrestling', icon: '🤼', label: { en: 'Wrestling', es: 'Lucha' } },
  { value: 'judo', icon: '🥋', label: { en: 'Judo', es: 'Judo' } },
  { value: 'karate', icon: '🥋', label: { en: 'Karate', es: 'Karate' } },
  { value: 'taekwondo', icon: '🥋', label: { en: 'Taekwondo', es: 'Taekwondo' } },
  { value: 'fencing', icon: '🤺', label: { en: 'Fencing', es: 'Esgrima' } },
  { value: 'sumo', icon: '⛩️', label: { en: 'Sumo', es: 'Sumo' } },
  { value: 'athletics', icon: '🏃', label: { en: 'Athletics', es: 'Atletismo' } },
  { value: 'swimming', icon: '🏊', label: { en: 'Swimming', es: 'Natación' } },
  { value: 'gymnastics', icon: '🤸', label: { en: 'Gymnastics', es: 'Gimnasia' } },
  { value: 'cycling', icon: '🚴', label: { en: 'Cycling', es: 'Ciclismo' } },
  { value: 'motorsport', icon: '🏎️', label: { en: 'Motor racing', es: 'Automovilismo y motociclismo' } },
  { value: 'horseracing', icon: '🏇', label: { en: 'Horse racing', es: 'Carreras de caballos' } },
  { value: 'skiing', icon: '⛷️', label: { en: 'Skiing', es: 'Esquí' } },
  { value: 'surfing', icon: '🏄', label: { en: 'Surfing', es: 'Surf' } },
];
const data = new Map<string, SportToday>();
const sportOf = (inst: LayerInstance) => data.get(String(inst.options.sport ?? 'football'));
const view = (inst: LayerInstance) => String(inst.options.show ?? 'level');

const LEVELS: Record<string, CategoryInfo> = {
  4: { en: 'A national passion', es: 'Una pasión nacional', color: '#b2182b' },
  3: { en: 'A major sport', es: 'Un deporte mayor', color: '#e6553a' },
  2: { en: 'Popular, with a national league', es: 'Popular, con liga nacional', color: '#f9a05c' },
  1: { en: 'Played: a small community', es: 'Se juega: una comunidad pequeña', color: '#fdd9a0' },
};
const LEAGUES: Record<string, CategoryInfo> = {
  pro: { en: 'A professional league', es: 'Una liga profesional', color: '#1a9850' },
  semi: { en: 'A semi-professional league', es: 'Una liga semiprofesional', color: '#91cf60' },
  amateur: { en: 'An amateur league', es: 'Una liga amateur', color: '#d9ef8b' },
  league: { en: 'A national league', es: 'Una liga nacional', color: '#9ecae1' },
  none: { en: 'Played, with no national league', es: 'Se juega, sin liga nacional', color: '#d9d9d9' },
};
/** The same, for a sport whose countries hold national competitions rather than leagues (about.leagueKind "competition"). */
const COMPS: Record<string, CategoryInfo> = {
  pro: { en: 'A professional competition', es: 'Una competencia profesional', color: '#1a9850' },
  semi: { en: 'A semi-professional competition', es: 'Una competencia semiprofesional', color: '#91cf60' },
  amateur: { en: 'An amateur competition', es: 'Una competencia amateur', color: '#d9ef8b' },
  league: { en: 'A national competition', es: 'Una competencia nacional', color: '#9ecae1' },
  none: { en: 'Practised, with no national competition', es: 'Se practica, sin competencia nacional', color: '#d9d9d9' },
};
const LEVELS_C: Record<string, CategoryInfo> = { ...LEVELS, 2: { en: 'Popular, with national competitions', es: 'Popular, con competencias nacionales', color: '#f9a05c' } };
const solo = (s?: SportToday) => s?.about.leagueKind === 'competition';
const levelsOf = (s?: SportToday) => (solo(s) ? LEVELS_C : LEVELS);
const leaguesOf = (s?: SportToday) => (solo(s) ? COMPS : LEAGUES);
const MEMBERS: Record<string, CategoryInfo> = {
  full: { en: 'Full member', es: 'Miembro pleno', color: '#2166ac' },
  associate: { en: 'Associate member', es: 'Miembro asociado', color: '#74add1' },
  not: { en: 'Not a member', es: 'No es miembro', color: '#d9d9d9' },
};
const leagueKind = (e: Entry) => (e.league ? e.league.pro ?? 'league' : 'none');
/** Britain's best of its nations: the highest level, the most professional league, a member if one is. */
const RANK: Record<string, number> = { pro: 4, semi: 3, amateur: 2, league: 1, none: 0 };
function valueOf(c: Country, v: string): string {
  const all: Entry[] = [c, ...(c.parts ?? [])];
  if (v === 'league') return all.map(leagueKind).sort((a, b) => RANK[b] - RANK[a])[0];
  if (v === 'member') return all.some((e) => (e.joined || e.member) && !e.associate) ? 'full' : all.some((e) => e.associate) ? 'associate' : 'not';
  return String(Math.max(...all.map((e) => e.level)));
}

const leagueText = (s: SportToday, l: League) => [l.since ? L('{0} (since {1})', '{0} (desde {1})', l.name, l.since) : l.name, l.pro ? tx(leaguesOf(s)[l.pro]) : ''].filter(Boolean).join(' · ');
/** "World body: FIFA (founded 1904, 211 members)". */
function bodyLine(s: SportToday): string {
  const b = s.about.body;
  if (!b) return L('No world body with member nations', 'Sin un organismo mundial con países miembros');
  const more = [b.founded ? L('founded {0}', 'fundado en {0}', b.founded) : '', b.members ? L('{0} members', '{0} miembros', b.members) : ''].filter(Boolean);
  return `${L('World body', 'Organismo mundial')}: ${tx(b.name)}${more.length ? ` (${more.join(', ')})` : ''}`;
}
const olympicText = (o: SportToday['about']['olympic']) =>
  o.status === 'in' ? L('An Olympic sport since {0}', 'Deporte olímpico desde {0}', o.since ?? '')
    : o.status === 'coming' ? L('Coming to the Olympics in {0}', 'Llega a los Juegos Olímpicos en {0}', o.since ?? '')
      : o.status === 'was' ? L('Played at the Olympics in {0}', 'Se jugó en los Juegos Olímpicos en {0}', o.years ?? o.since ?? '')
        : o.status === 'demo' ? L('Shown at the Olympics as a demonstration sport', 'Se mostró en los Juegos Olímpicos como deporte de exhibición')
          : L('Not an Olympic sport', 'No es deporte olímpico');
const proText = (p: SportToday['about']['pro']) => (p.since == null ? L('Amateur: players are not paid', 'Amateur: no se les paga a los jugadores') : L('Professional since {0}', 'Profesional desde {0}', p.since));
const bodyName = (s: SportToday) => (s.about.body ? tx(s.about.body.name) : '');

/** A country's rows: its level, league, membership, best results and note (and Britain's nations, one by one). */
function rowsOf(s: SportToday, c: Country): InfoRow[] {
  const rows: InfoRow[] = [];
  const one = (e: Entry, pre = '') => {
    if (e.league) rows.push({ label: `${pre}${solo(s) ? L('Top competition', 'Competencia principal') : L('League', 'Liga')}`, value: leagueText(s, e.league), icon: '🏟️' });
    if (s.about.body && (e.joined || e.member || e.associate)) rows.push({ label: `${pre}${e.associate ? L('Associate member of {0}', 'Miembro asociado de {0}', bodyName(s)) : L('Member of {0}', 'Miembro de {0}', bodyName(s))}`, value: e.joined ? L('since {0}', 'desde {0}', e.joined) : L('Yes', 'Sí'), icon: '🌐' });
    if (e.best) rows.push({ label: `${pre}${L('Best results', 'Mejores resultados')}`, value: tx(e.best), icon: '🏆' });
    if (e.note) rows.push({ label: `${pre}${L('Note', 'Nota')}`, value: tx(e.note), icon: '📝' });
  };
  rows.push({ label: L('How popular', 'Qué tan popular'), value: tx(levelsOf(s)[valueOf(c, 'level')]), icon: '🔥' });
  one(c);
  for (const p of c.parts ?? []) {
    rows.push({ label: tx(p.name), value: tx(levelsOf(s)[String(p.level)]), icon: '▸' });
    one(p, `${tx(p.name)}: `);
  }
  return rows;
}

const base = categoricalLayer({
  id: 'sports-today', category: 'culture', icon: '🏟️',
  name: { en: 'Sports today', es: 'El deporte hoy' },
  desc: { en: 'Where each sport is most popular, where it has professional leagues, and who belongs to its world body: football, rugby, American football and more.', es: 'Dónde es más popular cada deporte, dónde tiene ligas profesionales y quién pertenece a su organismo mundial: fútbol, rugby, fútbol americano y más.' },
  keywords: 'sports today popular popularity heat map leagues professional amateur olympic world cup football soccer rugby american football australian rules gaelic hurling cricket baseball softball tennis badminton table tennis ping pong squash golf hockey ice hockey lacrosse polo basketball volleyball handball boxing wrestling judo karate taekwondo fencing sumo athletics swimming gymnastics cycling motor racing formula one horse racing skiing surfing deportes hoy popularidad ligas competencias profesional amateur olimpicos mundial futbol criquet beisbol tenis golf hockey basquetbol baloncesto voleibol balonmano boxeo lucha esgrima atletismo natacion gimnasia ciclismo automovilismo hipica esqui surf',
  credit: 'Sports through time: sports today, compiled from governing bodies, leagues and surveys (checked December 2026)',
  options: [
    { id: 'sport', label: { en: 'Sport', es: 'Deporte' }, type: 'select', default: 'football', choices: SPORTS },
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'level', choices: [
      { value: 'level', icon: '🔥', label: { en: 'How popular it is', es: 'Qué tan popular es' } },
      { value: 'league', icon: '🏟️', label: { en: 'Leagues and competitions', es: 'Ligas y competencias' } },
      { value: 'member', icon: '🌐', label: { en: 'Members of the world body', es: 'Miembros del organismo mundial' } },
    ] },
  ],
  async load() {
    if (data.size) return;
    const idx = await loadJSON<{ sports: { id: string }[] }>('sports-today/index.json');
    const all = await Promise.all(idx.sports.map((s) => loadJSON<SportToday>(`sports-today/${s.id}.json`)));
    for (const s of all) data.set(s.sport, s);
  },
  values(inst) {
    const s = sportOf(inst), v = view(inst);
    const out: Record<string, string> = {};
    if (!s || (v === 'member' && !s.about.body)) return out;
    for (const [id, c] of Object.entries(s.countries)) out[id] = valueOf(c, v);
    return out;
  },
  categories: (inst) => (view(inst) === 'league' ? leaguesOf(sportOf(inst)) : view(inst) === 'member' ? MEMBERS : levelsOf(sportOf(inst))),
  order: (inst) => (view(inst) === 'league' ? ['pro', 'semi', 'amateur', 'league', 'none'] : view(inst) === 'member' ? ['full', 'associate', 'not'] : ['4', '3', '2', '1']),
});

export const sportsToday: LayerDef = {
  ...base,
  legend(inst, lang): Legend | null {
    const lg = base.legend!(inst, lang);
    const s = sportOf(inst);
    if (!lg || !s) return lg;
    const sp = SPORTS.find((x) => x.value === s.sport);
    const v = view(inst);
    const first = s.about.competitions[0];
    const facts = [
      bodyLine(s),
      olympicText(s.about.olympic),
      proText(s.about.pro),
      first ? `${tx(first.name)}: ${L('since {0}', 'desde {0}', first.first)}${first.holder ? ` (${tx(first.holder)})` : ''}` : '',
    ].filter(Boolean);
    const title = `${sp?.icon ?? ''} ${sp ? tx(sp.label) : ''} · ${v === 'league' ? (solo(s) ? L('National competitions', 'Competencias nacionales') : L('National leagues', 'Ligas nacionales')) : v === 'member' ? L('Members of {0}', 'Miembros de {0}', bodyName(s) || L('the world body', 'el organismo mundial')) : L('How popular it is', 'Qué tan popular es')}`;
    const note = v === 'member' && !s.about.body ? L('This sport has no world body with member nations.', 'Este deporte no tiene un organismo mundial con países miembros.') : '';
    return { ...lg, title, note: [note, tx(s.about.text), facts.join(' · '), L('Tap a country for its league and best results. As of {0}.', 'Toca un país para ver su liga y sus mejores resultados. Datos de {0}.', s.asOf)].filter(Boolean).join(' ') };
  },
  info(id, inst) {
    const s = sportOf(inst);
    const c = s?.countries[id] ?? (LC.data.meta[id]?.iso ? s?.countries[LC.data.meta[id].iso!] : undefined);
    // The legend names the sport: the card's first rows (all a strip shows) are how popular it is and the league.
    return s && c ? rowsOf(s, c) : null;
  },
};

export default function register(app: App) {
  app.register([sportsToday]);
}
