// The stories in the search box (v0.90.0): the stories and collections of Time travel by name ("World War II", "WW2"),
// the famous subjects told in one of their steps ("French Revolution", "Berlin Wall"), and the battles, works, events
// and people in them ("Waterloo", "Magna Carta"). Data: public/data/search/stories.json (scripts/data/search/
// build-topics.mjs, from the stories, and topics.mjs, by hand), asked for when the search opens. Choosing one opens the
// story at its step, paused; a battle or a work, with its card.
import { loadJSON } from '../data/store';
import { L, lang, t, tx, fileLang } from '../app/i18n';
import { fmtWhen, fmtYears, storyKind, STORY_KINDS, type StoryKind } from '../modes/stories';
import { matcher } from '../ui/match';
import { aliasScore } from './aliases';
import type { App } from '../app/app';
import type { Hit } from '../ui/search';

type StoryRow = [kind: StoryKind, id: string, icon: string, en: string, es: string | 0, start: string, end: string, aka: string];
type TopicRow = [story: number, step: number, icon: string, date: string, en: string, es: string | 0, pt: string | 0, fr: string | 0, de: string | 0, aka: string];
type ItemRow = [story: number, step: number, icon: string | 0, date: string, person: 0 | 1, en: string, es: string | 0];
interface Data { stories: StoryRow[]; topics: TopicRow[]; items: ItemRow[] }

let data: Data | null = null;
let asked: Promise<void> | null = null;
export function loadStories(): Promise<void> {
  asked ??= loadJSON<Data>('search/stories.json').then((d) => { data = d; }).catch(() => { asked = null; });
  return asked;
}

/** Other names of the collections themselves, and of the two timelines. */
const OTHER: Record<string, string> = {
  history: 'Historical maps|Old maps|Historical borders|History|Mapas históricos|Mapas antiguos|Fronteras históricas|Historia|História|Histoire|Cartes historiques|Geschichte|Historische Karten|Historische Grenzen',
  deeptime: 'Continental drift|History of the Earth|Geological time|Deriva continental|Historia de la Tierra|História da Terra|Dérive des continents|Histoire de la Terre|Kontinentaldrift|Erdgeschichte',
  pangea: 'Pangea|Pangaea|Pangée|Pangäa|Gondwana|Laurasia|Supercontinent|Supercontinente',
  wars: 'Wars|Battles|Guerras|Batallas|Batalhas|Guerres|Batailles|Kriege|Schlachten', music: 'Music|Música|Musique|Musik', books: 'Books|Literature|Libros|Literatura|Livros|Livres|Littérature|Bücher|Literatur', art: 'Art|Arte|Kunst|Art history|Historia del arte',
  plagues: 'Diseases|Epidemics|Pandemics|Enfermedades|Epidemias|Pandemias|Doenças|Maladies|Épidémies|Krankheiten|Seuchen', disasters: 'Disasters|Desastres|Catástrofes|Catastrophes|Katastrophen|Naturkatastrophen', journeys: 'Explorers|Trade routes|Exploradores|Rutas comerciales|Rotas comerciais|Explorateurs|Entdecker|Handelsrouten',
  beliefs: 'Beliefs|Creencias|Crenças|Croyances|Glaube', writing: 'Writing|Escritura|Escrita|Écriture|Schrift', people: 'Civilizations|Civilisations|Civilizaciones|Civilizações|Zivilisationen', lives: 'Biographies|Biografías|Biografias|Biographien|Lives of famous people|Vidas de famosos', space: 'Space|Espacio|Espaço|Espace|Weltraum|Weltall', food: 'Food|Comida|Alimentos|Nourriture|Essen',
};

const ARTICLE = /^(?:the|el|la|los|las|o|a|os|as|le|les|der|die|das) |^l’/i;

/** "Battle of Waterloo", "Sitio de Zaragoza": what is typed is the place. */
const BATTLE = /^(?:battle|siege|fall|sack|bombing|attack) (?:of|on) (?:the )?|^(?:batalla|sitio|asedio|toma|caída|saqueo|bombardeo|ataque) (?:de los |de las |de la |del |de |a )|^(?:batalha|cerco|queda) (?:dos |das |do |da |de )|^(?:bataille|siège|chute|prise) (?:des |du |de la |de l’|de |d’)|^(?:schlacht|belagerung|fall) (?:von |bei |um |am |an der |auf dem )/i;

export function searchStories(app: App, q: string, score: (name: string) => number): Hit[] {
  if (q.trim().length < 2) return [];
  // (`score` also reads a name's translation; another name is matched as it is written.)
  const l = lang(), files = fileLang(), plain = matcher(q);
  /** The name, or the name without its article ("The Renaissance"): the better match. */
  const one = (n: string) => { const s = score(n), bare = n.replace(ARTICLE, ''); return s === 100 || bare === n ? s : Math.max(s, score(bare)); };
  const names = (en: string, es: string | 0, own?: string) => Math.max(one(en), es ? one(es) : 0, files && own && own !== en ? one(own) : 0);
  /** Another name: whole or its start; its middle counts for little ("Mexico" in "Conquest of Mexico"). */
  const others = (aka: string) => {
    let best = 0, name = '';
    if (aka) for (const a of aka.split('|')) { let s = aliasScore(a, q, plain); if (s < 80) s = s >= 60 ? 60 : 0; if (s > best) { best = s; name = a; } }
    return { best, name };
  };
  const tagOf = (k: StoryKind) => `${storyKind(k).icon} ${t(`${k}Title`)}`;
  const main: Hit[] = [], more: Hit[] = [];

  // The collections, Borders through time and Deep time: their lists.
  const modes: [string, string, string][] = [['history', '🏛️', t('historyTitle')], ['deeptime', '⏳', L('Deep time', 'El tiempo profundo')], ['pangea', '🌋', t('pangeaTitle')], ...STORY_KINDS.map((k): [string, string, string] => [k, storyKind(k).icon, t(`${k}Title`)])];
  for (const [id, icon, label] of modes) {
    const own = one(label), a = others(OTHER[id] ?? ''), s = Math.max(own, a.best);
    if (s < 60) continue;
    main.push({ kind: 'place', lon: 0, lat: 0, label, icon, score: s + (s === 100 ? 6 : 8), sub: id === 'history' ? t('historyDesc') : id === 'deeptime' || id === 'pangea' ? t('pangeaDesc') : t(`${id}Desc`), tag: `🕰️ ${t('timeTravel')}`,
      also: a.best > own ? { name: a.name, how: 'same' } : undefined, pick: () => app.emit('open-mode', id) });
  }

  if (!data) return main;
  const open = (row: StoryRow, step: number, item?: string) => () => app.emit('open-story', row[0], row[1], step, undefined, item);
  for (const row of data.stories) {
    const [kind, , icon, en, es, start, end, aka] = row;
    // (A life has its own search; it is here for the subjects told in it.)
    if (kind === 'lives') continue;
    const label = tx({ en, es: es || en }), own = names(en, es, label), a = others(aka), s = Math.max(own, a.best);
    if (s < 60) continue;
    main.push({ kind: 'place', lon: 0, lat: 0, label, icon, score: s + 4, sub: `${start ? `${fmtYears(start, end)} · ` : ''}${L('Story', 'Historia')}`, tag: tagOf(kind),
      also: a.best > own ? { name: a.name, how: 'same' } : undefined, pick: open(row, 0) });
  }
  for (const [at, step, icon, date, en, es, pt, fr, de, aka] of data.topics) {
    const row = data.stories[at], label = { en, es: es || en, pt: pt || en, fr: fr || en, de: de || en }[l] ?? en;
    const own = names(en, es, label), a = others(aka), s = Math.max(own, a.best);
    if (s < 60) continue;
    main.push({ kind: 'place', lon: 0, lat: 0, label, icon, score: s + 5, sub: `${date ? `${fmtWhen(date)} · ` : ''}${L('In the story: {0}', 'En la historia: {0}', tx({ en: row[3], es: row[4] || row[3] }))}`, tag: tagOf(row[0]),
      also: a.best > own ? { name: a.name, how: 'same' } : undefined, pick: open(row, step) });
  }
  if (q.trim().length >= 3) for (const [at, step, icon, date, person, en, es] of data.items) {
    const own = files ? tx({ en, es: es || en }) : '';
    let s = names(en, es, own);
    const place = icon === '⚔️' && s < 90 ? Math.max(...[en, es || '', own].map((n) => (BATTLE.test(n) ? score(n.replace(BATTLE, '')) : 0))) : 0;
    if (place === 100) s = 98;
    if (s < 60) continue;
    const row = data.stories[at];
    more.push({ kind: 'place', lon: 0, lat: 0, label: tx({ en, es: es || en }), icon: icon || row[2], score: s - (person ? 14 : s === 100 ? 0 : 8), sub: `${date ? `${fmtWhen(date)} · ` : ''}${L('In the story: {0}', 'En la historia: {0}', tx({ en: row[3], es: row[4] || row[3] }))}`, tag: tagOf(row[0]), pick: open(row, step, en) });
  }
  const best = (list: Hit[], n: number) => list.sort((a, b) => b.score - a.score).slice(0, n);
  return [...best(main, 6), ...best(more, 5)];
}
