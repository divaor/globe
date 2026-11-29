// Master the world (v0.58.0): the add-ons' decks, run by master.ts like its own (extra.ts): spaced repetition, Learn,
// Run and Marathon. A deck's cards are its own (`cards`) or made from its items (`generate`: shown an item's sound,
// picture, name, text or quote, the answer is its name, its maker, its country or its era). A card is picked among
// four (its `wrong` answers, else other cards' answers), then, with a country, tapped on the map, then typed (its
// `aka` too). A deck's id is "addon:<pack>:<deck>"; what is known of it is kept in Master's state under that id,
// beside the app's decks. It gives none of the app's badges, has no reminder, and doesn't count toward the daily goal.
import { h } from '../ui/dom';
import { L } from '../app/i18n';
import { clipEl, clipPlaying, playClip, stopClip, type Clip } from '../ui/audio';
import { soundtrack } from '../addons/soundtrack';
import { pickCountry } from '../play/pick';
import type { Addons, Live } from '../addons/addons';
import type { Deck, Item, ItemQuery, MediaRef, Text } from '../addons/format';
import { yearOf } from '../addons/validate';
import { ptx, pfill, pall } from '../addons/text';
import { neighbours, typedRight, type Country } from './decks';
import { shuffle, type PackDeckId } from './srs';
import type { Ctx, ExtraDeck } from './extra';
import { master } from './store';

type Show = 'audio' | 'img' | 'name' | 'text' | 'quote';
type Ask = 'name' | 'by' | 'country' | 'era';

/** An answer, shared by the cards that have it: "a:<its words>", "c:<country>" or "e:<era>". */
interface Answer { label: () => string; names: () => string[] }
interface PCard {
  /** Its key in Master's state: the card's id, or "item:<id>" for one made from an item. */
  id: string;
  q: () => string;
  /** What the question shows beside its words. */
  img?: MediaRef; audio?: MediaRef; quote?: Text;
  answer: string; wrong: string[];
  /** Other names accepted when typed. */
  aka: string[];
  /** Tapped on the map once known. */
  country?: string;
  note?: Text;
  /** A made card: a line on its item once answered (its name, maker, year). */
  about?: () => string;
  /** Its name in lists ("Mastered today: …"). */
  label: () => string;
}
interface Built { cards: PCard[]; byId: Map<string, PCard>; answers: Map<string, Answer>; pool: string[] }

export const packDeckId = (pack: string, deck: string): PackDeckId => `addon:${pack}:${deck}`;
/** The pack and deck of an id (pack and deck ids have no colons). */
export function parsePackDeck(id: string): { pack: string; deck: string } | null {
  const m = /^addon:([^:]+):([^:]+)$/.exec(id);
  return m ? { pack: m[1], deck: m[2] } : null;
}

const first = (t: Text) => (typeof t === 'string' ? t : t.en ?? Object.values(t).find((x) => !!x) ?? '');
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The items a query picks (as the checker reads it: every condition given must hold). */
export function itemsOf(live: Live, q?: ItemQuery): Item[] {
  const items = live.pack.items ?? [];
  if (!q) return items;
  const asList = (v: string | string[] | undefined) => (v == null ? null : Array.isArray(v) ? v : [v]);
  const cat = asList(q.cat), era = asList(q.era);
  const inEra = (x: Item, id: string) => { const e = live.eras.find((r) => r.id === id), y = yearOf(x.date); return !!e && y != null && y >= e.start && y < e.end; };
  return items.filter((x) => (!cat || (!!x.cat && cat.includes(x.cat)))
    && (!era || (!!x.era && era.includes(x.era)) || era.some((e) => inEra(x, e)))
    && (!q.tags || q.tags.every((t) => x.tags?.includes(t))) && (!q.ids || q.ids.includes(x.id))
    && (!q.has || q.has.every((k) => (k === 'at' ? x.at != null || x.place != null : x[k] != null))));
}

/** The question a made card asks when the deck gives no `prompt`. */
function askWords(ask: Ask, show: Show, name: string): string {
  if (show === 'name') {
    if (ask === 'by') return L('Who made “{0}”?', '¿Quién hizo «{0}»?', name);
    if (ask === 'country') return L('Which country is “{0}” from?', '¿De qué país es «{0}»?', name);
    return L('Which era is “{0}” from?', '¿De qué época es «{0}»?', name);
  }
  const listen = show === 'audio';
  switch (ask) {
    case 'name': return listen ? L('Listen: what is it?', 'Escucha: ¿qué es?') : show === 'img' ? L('What is this?', '¿Qué es esto?') : L('Who or what is it?', '¿Quién o qué es?');
    case 'by': return listen ? L('Listen: who made it?', 'Escucha: ¿quién lo hizo?') : show === 'quote' ? L('Who said it?', '¿Quién lo dijo?') : L('Who made it?', '¿Quién lo hizo?');
    case 'country': return listen ? L('Listen: which country is it from?', 'Escucha: ¿de qué país es?') : L('Which country is it from?', '¿De qué país es?');
    default: return listen ? L('Listen: which era is it from?', 'Escucha: ¿de qué época es?') : L('Which era is it from?', '¿De qué época es?');
  }
}

/** A year to read: 1801, or 500 BC. */
function yearText(d: string | undefined): string {
  const y = yearOf(d);
  if (y == null) return '';
  return y < 0 ? L('{0} BC', '{0} a. C.', Math.ceil(-y)) : String(Math.floor(y));
}

/** A deck's cards: its own, then those made from its items. */
function build(x: Ctx, addons: Addons, live: Live, deck: Deck): Built {
  const meta = x.app.data.meta;
  const answers = new Map<string, Answer>();
  const cards: PCard[] = [];
  const textAnswer = (t: Text) => {
    const k = `a:${fold(first(t))}`;
    if (!answers.has(k)) answers.set(k, { label: () => ptx(t), names: () => pall(t) });
    return k;
  };
  for (const c of deck.cards ?? []) {
    const answer = textAnswer(c.answer);
    const wrong = [...new Set((c.wrong ?? []).map(textAnswer))].filter((k) => k !== answer);
    cards.push({ id: c.id, q: () => ptx(c.q), img: c.img, audio: c.audio, answer, wrong, aka: c.aka ?? [], country: c.country && meta[c.country] ? c.country : undefined, note: c.note, label: () => ptx(c.answer) });
  }
  const g = deck.generate;
  if (g) {
    for (const it of itemsOf(live, g.from)) {
      const by = it.by ? live.items.get(it.by) : undefined;
      let answer: string | null = null, country: string | undefined, aka: string[] = [];
      if (g.ask === 'name') { answer = textAnswer(it.name); aka = it.aka ?? []; }
      else if (g.ask === 'by') { if (by) { answer = textAnswer(by.name); aka = by.aka ?? []; } else if (it.by) answer = textAnswer(it.by); }
      else if (g.ask === 'country') {
        const iso = it.country;
        if (iso && meta[iso]) { country = iso; answer = `c:${iso}`; answers.set(answer, { label: () => x.country(iso), names: () => [meta[iso].n, meta[iso].es, meta[iso].sn ?? '', meta[iso].ses ?? ''] }); }
      } else {
        const era = addons.eraOf(live, it);
        if (era) { answer = `e:${era.id}`; if (!answers.has(answer)) answers.set(answer, { label: () => ptx(era.name), names: () => pall(era.name) }); }
      }
      if (!answer) continue;
      // What it shows: the one the deck asks for (items without it are left out), else the best the item has.
      const has = (s: Show) => (s === 'name' ? true : !!it[s]);
      let show: Show | undefined = g.show && !(g.show === 'name' && g.ask === 'name') ? g.show : undefined;
      if (show && !has(show)) continue;
      show ??= (g.ask === 'name' ? (['audio', 'img', 'quote', 'text'] as Show[]) : (['audio', 'img', 'quote', 'name'] as Show[])).find(has);
      if (!show) continue;
      const s = show, ask = g.ask, prompt = g.prompt;
      cards.push({
        id: `item:${it.id}`,
        q: () => (prompt ? pfill(prompt, { name: ptx(it.name), by: addons.byName(live, it) ?? '' }) : askWords(ask, s, ptx(it.name))),
        img: s === 'img' ? it.img : undefined, audio: s === 'audio' ? it.audio : undefined, quote: s === 'quote' ? it.quote : s === 'text' ? it.text : undefined,
        answer, wrong: [], aka, country, note: s === 'text' ? undefined : it.text,
        about: () => [ask !== 'name' ? ptx(it.name) : '', ask !== 'by' ? addons.byName(live, it) ?? '' : '', yearText(it.date)].filter(Boolean).join(' · '),
        label: () => ptx(it.name),
      });
    }
  }
  return { cards, byId: new Map(cards.map((c) => [c.id, c])), answers, pool: [...new Set(cards.map((c) => c.answer))] };
}

/** One deck as Master the world plays it. */
function packDeck(x: Ctx, live: Live, deck: Deck, id: PackDeckId, b: Built, sound: (c: Clip | null) => void): ExtraDeck {
  const card = (qid: string) => b.byId.get(qid);
  const label = (v: string) => (v.startsWith('c:') ? x.country(v.slice(2)) : b.answers.get(v)?.label() ?? v);
  const countries = () => new Map((x.countries()?.countries ?? []).filter((c) => !c.t).map((c) => [c.id, c]));
  const stub = (cid: string, fame: number): Country => ({ id: cid, a2: '', ct: '', fame, pop: fame, cities: [], land: [], near: [], like: [] });
  const deckName = () => ptx(deck.name);
  return {
    id,
    // In the deck's order ("The best known first" keeps it; A to Z sorts by their names).
    async load() { return b.cards.map((c, i) => stub(c.id, b.cards.length - i)); },
    has: (cid) => b.byId.has(cid),
    name: (cid) => card(cid)?.label() ?? cid,
    question(c, step, _allowed, r) {
      const k = card(c.id);
      // Tapped only with a country; else picked again until it is typed.
      const st = step === 'tap' && !k?.country ? 'pick' : step;
      if (!k || st !== 'pick') return { deck: id, id: c.id, step: st, reverse: false };
      let others: string[];
      if (k.wrong.length) others = shuffle(k.wrong, r).slice(0, 3);
      else {
        others = shuffle(b.pool.filter((a) => a !== k.answer), r).slice(0, 3);
        // A country asked with too few others in the deck: its neighbours.
        if (others.length < 3 && k.answer.startsWith('c:')) {
          const all = countries(), home = all.get(k.answer.slice(2));
          if (home) others.push(...neighbours(home, all, 6, r).map((iso) => `c:${iso}`).filter((v) => v !== k.answer && !others.includes(v)).slice(0, 3 - others.length));
        }
      }
      return { deck: id, id: c.id, step: 'pick', reverse: false, options: shuffle([k.answer, ...others], r) };
    },
    prompt: (q) => card(q.id)?.q() ?? '',
    optionLabel: label,
    right: (q) => { const k = card(q.id); return (q.step === 'tap' ? k?.country : k?.answer) ?? ''; },
    isRight: (q, v) => { const k = card(q.id); return !!k && v === (q.step === 'tap' ? k.country : k.answer); },
    visual(q, answered) {
      const k = card(q.id);
      if (!k) return null;
      const box = h('div', { class: 'mw-pack-media' });
      const src = live.media.url(k.img, 480);
      if (src) {
        const img = h('img', { class: 'mw-photo pack-photo', src, alt: ptx(live.media.resolve(k.img)?.alt) || L('A picture', 'Una imagen'), loading: 'eager', 'data-master': 'photo' }) as HTMLImageElement;
        img.addEventListener('error', () => img.classList.add('mw-photo-none'));
        const credit = answered ? live.media.credit(k.img) : '';
        box.append(h('figure', { class: 'mw-photo-fig' }, img, credit ? h('figcaption', { class: 'mw-credit' }, credit) : null));
      }
      if (k.quote) box.append(h('blockquote', { class: 'mw-quote', 'data-master': 'quote' }, `“${ptx(k.quote)}”`));
      const clip = live.media.clip(k.audio);
      // The deck's music (v0.59.0) waits while a card with a sound is unanswered.
      soundtrack.hold(!answered && !!clip);
      if (clip) {
        // (Named after the deck while it asks: the phone's lock screen shows the name.)
        const el = clipEl(clip, { credit: false, title: answered ? ptx(live.media.resolve(k.audio)?.title) || k.label() : deckName() });
        el.dataset.master = 'audio';
        const credit = answered ? live.media.credit(k.audio) : '';
        if (credit) el.append(h('div', { class: 'clip-credit' }, `♪ ${credit}`));
        box.append(el);
      }
      return box.childElementCount ? box : null;
    },
    frame(q) {
      const k = card(q.id);
      if (!k) return;
      // The sound is the question: it plays as the card shows (with Master's sounds on).
      const clip = live.media.clip(k.audio);
      sound(clip);
      if (clip && master().settings.sound) playClip(clip, { from: 'card', title: deckName() });
      if (q.step !== 'tap' || !k.country) return;
      const home = countries().get(k.country), meta = x.app.data.meta;
      const pts = [k.country, ...(home ? [...home.land, ...home.near].slice(0, 6) : [])].map((c) => (meta[c] ? [meta[c].lx, meta[c].ly] as [number, number] : null)).filter((p): p is [number, number] => !!p);
      x.fit(pts, 6);
    },
    draw(rc, q, a) {
      const k = card(q.id);
      if (!a || !k?.country) return;
      rc.fillCountry(k.country, a.ok ? 'rgba(46,204,113,0.45)' : 'rgba(255,196,60,0.42)');
      rc.strokeCountry(k.country, a.ok ? '#2ecc71' : '#ffc83c', 2.2);
      if (!a.ok && q.step === 'tap' && a.given && a.given !== k.country) rc.fillCountry(a.given, 'rgba(255,107,107,0.55)');
    },
    tap: (g) => pickCountry(x.app, g, Object.keys(x.app.data.meta)),
    typed(text, q) {
      const k = card(q.id);
      if (!k) return false;
      if (k.answer.startsWith('c:') && x.matchCountry(text) === k.answer.slice(2)) return true;
      // Its names in every language and its other names, with or without what is in brackets ("Op. 27").
      const names = [...(b.answers.get(k.answer)?.names() ?? []), ...k.aka];
      return typedRight(text, [...names, ...names.map((n) => n.replace(/\s*[([][^)\]]*[)\]]/g, '').trim())].filter((n) => n.length >= 2));
    },
    feedback(q, a) {
      const k = card(q.id);
      if (!k) return '';
      const where = k.country && !k.answer.startsWith('c:') ? ` · ${x.country(k.country)}` : '';
      const right = `${label(k.answer)}${where}`;
      if (a.peek) return `👀 ${right}`;
      if (a.ok) return `✅ ${right}`;
      const given = !a.given || q.step === 'type' ? '' : q.step === 'tap' ? (x.app.data.meta[a.given] ? x.country(a.given) : '') : label(a.given);
      return `❌ ${given ? L('That is {0}. ', 'Ese es {0}. ', given) : ''}${L('It is {0}.', 'Es {0}.', right)}`;
    },
    after(q) {
      const k = card(q.id);
      if (!k) return [];
      const out: HTMLElement[] = [];
      const about = k.about?.();
      if (about) out.push(h('div', { class: 'tool-hint', 'data-master': 'about' }, about));
      const note = ptx(k.note);
      if (note) out.push(h('div', { class: 'mw-note', 'data-master': 'note' }, `ℹ️ ${note}`));
      return out;
    },
    placeholder: () => (b.pool.every((v) => v.startsWith('c:')) ? L('Type the country…', 'Escribe el país…') : L('Type your answer…', 'Escribe tu respuesta…')),
    names: () => [...new Set(b.pool.map(label))],
    // (A card asking a person or a work is tapped by its answer's country.)
    tapHint: () => (b.pool.every((v) => v.startsWith('c:')) ? L('Tap the country on the map.', 'Toca el país en el mapa.') : L('Tap the answer’s country on the map.', 'Toca en el mapa el país de la respuesta.')),
    reveal(q) { const k = card(q.id); if (k?.country) x.app.flyToCountry(k.country, false); },
    noun: () => L('cards', 'tarjetas'),
  };
}

/** The decks of the packs that are on, built when first asked for (again when their pack changes). */
export class PackDecks {
  private cache = new Map<string, { live: Live; def: Deck; deck: ExtraDeck; built: Built }>();
  private clip: Clip | null = null;
  constructor(private x: Ctx, readonly addons: Addons) {}

  list(): { id: PackDeckId; live: Live; deck: Deck }[] {
    return this.addons.packs().flatMap((live) => (live.pack.decks ?? []).map((deck) => ({ id: packDeckId(live.id, deck.id), live, deck })));
  }

  private entry(id: string) {
    const p = parsePackDeck(id);
    const live = p ? this.addons.live.get(p.pack) : undefined;
    const def = live?.pack.decks?.find((d) => d.id === p!.deck);
    if (!live || !def) return null;
    const had = this.cache.get(id);
    if (had?.live === live) return had;
    const built = build(this.x, this.addons, live, def);
    const e = { live, def, built, deck: packDeck(this.x, live, def, id as PackDeckId, built, (c) => this.sound(c)) };
    this.cache.set(id, e);
    return e;
  }
  /** A deck (null: its pack is off or gone, or has no such deck). */
  get(id: string): ExtraDeck | null { return this.entry(id)?.deck ?? null; }
  /** Its pack and its definition (the name, icon and description shown). */
  info(id: string): { live: Live; deck: Deck } | null { const e = this.entry(id); return e ? { live: e.live, deck: e.def } : null; }

  /** How many of a deck's cards are mastered, of how many (its pack's achievements read it). */
  mastered(pack: string, deck: string): { mastered: number; total: number } {
    const id = packDeckId(pack, deck), e = this.entry(id), cards = master().cards[id] ?? {};
    if (!e) return { mastered: Object.values(cards).filter((c) => c?.mastered).length, total: 0 };
    return { mastered: e.built.cards.filter((c) => cards[c.id]?.mastered).length, total: e.built.cards.length };
  }

  /** A card's sound: the one before stops if it is still playing (and still ours). */
  private sound(next: Clip | null) {
    if (this.clip && this.clip !== next && clipPlaying(this.clip)) stopClip();
    this.clip = next;
  }
  /** The game ended: its sound stops. */
  quiet() { this.sound(null); soundtrack.hold(false); }
}
