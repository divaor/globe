// Master the world (v0.34.0): learn every capital, flag and country for good. Three decks (capitals, flags,
// countries) and three ways to play them: Learn (spaced repetition: the countries due today and a few new ones),
// Run (three hearts, a combo, a power-up every 10 in a row) and Marathon (the whole deck; a miss starts it over).
// Each question is asked on the globe: the country outlined with the rest dimmed, four of its cities as dots with
// no names, flags among their look-alikes, a country to find on a map with no names. Every answer counts toward the
// daily goal (20), whose streak is the Daily challenge's too; Your world (world.ts) paints what you know. Add-ons'
// decks (v0.58.0, marked Custom) are played the same way (packs.ts), apart from the goal and the badges.
import { Earth, Share2, Send, SkipForward, Pause, Play, Map as MapIcon, ChevronRight, ChevronLeft } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { RenderCtx } from '../layers/types';
import { resultCard } from '../ui/result';
import { h, icon, clear, toggle, segmented } from '../ui/dom';
import { suggest } from '../ui/suggest';
import { fmtNumber, dataLang, tx, nm, lang } from '../app/i18n';
import { dataUrl } from '../data/store';
import { L, type PlayHost, type HostGame } from '../play/host';
import { loadJSON } from '../data/store';
import { loadRegions, type Region } from '../learn/regions';
import { WITH_FACTS, type StatesData } from '../fill/states-logic';
import { shareText } from '../play/pin';
import { countryIndex, type CountryIndex } from '../mydata/parse';
import { recordMaster, recordFeat, dayKey, onReset, type Badge } from '../learn/progress';
import { DECKS, ALL_DECKS, WORLD_DECKS, ORDERS, isPackDeck, addDays, grade, step as stepOf, ordered, learnQueue, requeue, rng, shuffle, newRun, runAnswer, multiplier, marathonList, SKIP_AFTER, type DeckId, type WorldDeck, type Order, type Run, type Power, type Level } from './srs';
import { inScope, question, flagNote, neighbours, typedRight, capDeck, stateDeck, statesIn, SCOPES, type Country, type DeckData, type Question, type Scope, type Place } from './decks';
import { soundtrack } from '../addons/soundtrack';
import { master, saveMaster, resetMaster, ensureDeck, GOAL, type Speed } from './store';
import { loadDeck, levelOf, LEVEL_COLORS } from './data';
import { yourWorldLayer, refreshYourWorld, WORLD_ID } from './world';
import { appLocale, flagEmoji } from '../app/i18n';
import { pickCountry } from '../play/pick';
import { bell } from '../today/reminders';
import { isNative } from '../native/platform';
import { isExtra, outlinesDeck, citiesDeck, landmarksDeck, natureDeck, type ExtraDeck, type ExtraId, type Ctx } from './extra';
import { PackDecks, packDeckId } from './packs';
import type { Addons, Live } from '../addons/addons';
import { probes } from '../addons/progress';
import { customTag, groupHead } from '../addons/tag';
import { ptx } from '../addons/text';
import { fold, mundoraFold, packFold } from '../ui/fold';

type Mode = 'learn' | 'run' | 'marathon';
type Done = 'end' | 'empty' | 'over' | 'miss' | 'won';

const DECK_TEXT: Record<DeckId, { icon: string; en: string; es: string }> = {
  capitals: { icon: '🏛️', en: 'Capitals', es: 'Capitales' },
  flags: { icon: '🏳️', en: 'Flags', es: 'Banderas' },
  countries: { icon: '🗺️', en: 'Countries', es: 'Países' },
  states: { icon: '📍', en: 'State capitals', es: 'Capitales de estados' },
  // v0.39.0
  outlines: { icon: '🖼️', en: 'Outlines', es: 'Siluetas' },
  cities: { icon: '🏙️', en: 'Big cities', es: 'Grandes ciudades' },
  landmarks: { icon: '🏰', en: 'Landmarks', es: 'Maravillas' },
  nature: { icon: '🏞️', en: 'Rivers, mountains and seas', es: 'Ríos, montañas y mares' },
};
/** What each deck asks, in a line, in the list of decks (v0.63.0). */
const DECK_DESC: Record<DeckId, { en: string; es: string }> = {
  capitals: { en: 'The capital of every country', es: 'La capital de cada país' },
  flags: { en: 'The flag of every country', es: 'La bandera de cada país' },
  countries: { en: 'Every country on the map', es: 'Cada país en el mapa' },
  states: { en: 'The capitals of states and provinces in twelve countries', es: 'Las capitales de estados y provincias de doce países' },
  outlines: { en: 'Countries by their shape alone', es: 'Los países solo por su silueta' },
  cities: { en: 'The best-known cities on a map with no names', es: 'Las ciudades más conocidas en un mapa sin nombres' },
  landmarks: { en: 'World Heritage sites from a picture', es: 'Sitios del Patrimonio de la Humanidad a partir de una imagen' },
  nature: { en: 'Rivers, lakes, mountains, deserts, oceans and seas', es: 'Ríos, lagos, montañas, desiertos, océanos y mares' },
};
const MODE_TEXT: Record<Mode, { icon: string; en: string; es: string }> = {
  learn: { icon: '📚', en: 'Learn', es: 'Aprender' },
  run: { icon: '❤️', en: 'Run', es: 'Racha' },
  marathon: { icon: '🏃', en: 'Marathon', es: 'Maratón' },
};
const SCOPE_TEXT: Record<Scope, { en: string; es: string }> = {
  world: { en: 'World', es: 'Mundo' }, EU: { en: 'Europe', es: 'Europa' }, AS: { en: 'Asia', es: 'Asia' }, AF: { en: 'Africa', es: 'África' },
  NA: { en: 'North and Central America', es: 'Norte y Centroamérica' }, SA: { en: 'South America', es: 'América del Sur' }, OC: { en: 'Oceania', es: 'Oceanía' },
};
const ORDER_TEXT: Record<Order, { en: string; es: string }> = {
  balanced: { en: 'Balanced: the best known first, a lesser known every fourth', es: 'Equilibrado: los más conocidos primero, uno menos conocido cada cuatro' },
  known: { en: 'The best known first', es: 'Los más conocidos primero' },
  people: { en: 'The most people first', es: 'Los más poblados primero' },
  continent: { en: 'Continent by continent', es: 'Continente por continente' },
  fixed: { en: 'A to Z', es: 'De la A a la Z' },
  random: { en: 'Random', es: 'Al azar' },
};
const SPEED_TEXT: Record<Speed, { en: string; es: string }> = { fast: { en: 'Fast', es: 'Rápido' }, normal: { en: 'Normal', es: 'Normal' }, slow: { en: 'Slow', es: 'Lento' } };
/** How long the answer stays before the next question: right, and missed (a tap moves on sooner). */
const SPEED_MS: Record<Speed, { ok: number; bad: number }> = { fast: { ok: 1500, bad: 4000 }, normal: { ok: 2500, bad: 5000 }, slow: { ok: 4000, bad: 8000 } };
const LEVEL_TEXT: Record<Level, { en: string; es: string }> = { new: { en: 'to meet', es: 'por conocer' }, learning: { en: 'learning', es: 'aprendiendo' }, known: { en: 'known', es: 'conocidos' }, mastered: { en: 'mastered', es: 'dominados' } };
const POWER_TEXT: Record<Power, { icon: string; en: string; es: string }> = {
  half: { icon: '✂️', en: 'Fifty-fifty', es: 'Cincuenta y cincuenta' },
  heart: { icon: '❤️', en: 'A heart', es: 'Un corazón' },
  peek: { icon: '👀', en: 'Peek', es: 'Espiar' },
};

interface Answer {
  ok: boolean; at: number;
  /** What was picked, tapped or typed: an option's value, a country id, the typed text. */
  given?: string;
  /** Seen with a power-up: not graded, the combo kept. */
  peek?: boolean;
  /** A run's points for it and the power-up it won. */
  gained?: number; power?: Power | null;
  /** The country was just mastered, or relearned (a comeback). */
  mastered?: boolean; comeback?: boolean;
}
interface Session {
  /** The region: a continent (or 'world'); for State capitals, a country or 'all'. */
  mode: Mode; deck: DeckId; scope: string;
  allowed: Map<string, Country>; order: string[];
  queue: string[]; i: number; again: Record<string, number>;
  q: Question | null; hidden: string[]; ans: Answer | null;
  run: Run | null; count: number;
  stats: { asked: number; right: number; mastered: string[] };
  done: Done | null; fold: boolean; paused: boolean; held: boolean;
  timer: number; due: number; left: number; total: number;
  r: () => number;
  /** Asked the other way round always or never (the tests), instead of now and then. */
  rev: boolean | null;
}

export class Master implements HostGame {
  private s: Session | null = null;
  private data: DeckData | null = null;
  /** The State capitals deck (v0.38.1), its cards by id, and each country's states (names and outlines). */
  private sdeck: Country[] | null = null;
  private sById = new Map<string, Country>();
  private regionsOf = new Map<string, Region[]>();
  /** The four decks of v0.39.0 (extra.ts) and their cards once loaded. */
  private extras = new Map<ExtraId, ExtraDeck>();
  private xcards = new Map<string, Country[]>();
  private idx: CountryIndex | null = null;
  private others = new Map<string, string[]>();
  private ac: AudioContext | null = null;
  private bar: HTMLElement | null = null;
  /** Opens the Learn menu's Quiz panel (main.ts), from the panel's link. */
  openQuiz: (() => void) | null = null;
  /** The add-ons' decks (v0.58.0, set by usePacks), and the panel on screen (redrawn when a pack is turned on or off). */
  private packs: PackDecks | null = null;
  private ctx: Ctx;
  private panelOn: { root: HTMLElement; draw: () => void } | null = null;

  constructor(private app: App, private shell: Shell, private host: PlayHost) {
    app.register([yourWorldLayer()]);
    shell.addMenu({ id: 'master', icon: Earth, label: () => L('Master the world', 'Domina el mundo'), order: 28, group: 'learn', onClick: () => void this.openPanel() });
    onReset.push(() => { resetMaster(); refreshYourWorld(app); });
    // Press and hold the card to keep the answer on screen.
    const card = host.card;
    card.addEventListener('pointerdown', (e) => {
      const s = this.s;
      if (this.host.current !== this || !s?.ans || s.done || (e.target as HTMLElement).closest('button, input, a')) return;
      s.held = true; this.pause();
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) card.addEventListener(ev, () => { const s = this.s; if (s?.held) { s.held = false; this.resume(); } });
    document.addEventListener('keydown', (e) => this.key(e));
    const ctx = this.ctx = {
      app, countries: () => this.data, country: (id: string) => this.cname(id),
      matchCountry: (text: string) => this.idx?.match(text) ?? null,
      fit: (pts: [number, number][], max?: number) => this.fit(pts, max),
    };
    for (const d of [outlinesDeck(ctx), citiesDeck(ctx), landmarksDeck(ctx), natureDeck(ctx)]) this.extras.set(d.id as ExtraId, d);
  }
  /** A deck of v0.39.0, or an add-on's (null for the others, and for an add-on's that is off or gone). */
  private ext(deck: DeckId): ExtraDeck | null { return isExtra(deck) ? this.extras.get(deck)! : isPackDeck(deck) ? this.packs?.get(deck) ?? null : null; }

  // ---- Add-ons' decks (v0.58.0)
  /** Lists the enabled packs' decks in the panel, opens them from a pack's page, gives their pack's achievements the
   *  cards mastered, and puts them away when their pack is turned off or removed. */
  usePacks(addons: Addons) {
    const packs = this.packs = new PackDecks(this.ctx, addons);
    addons.open.deck = (live, id) => void this.openPack(live, id);
    probes.deck = (pack, deck) => packs.mastered(pack, deck);
    let lives = new Map(addons.live);
    addons.onChange(() => {
      // A pack changed (off, removed, updated): its cards are made again, and a game of one of its decks ends.
      const gone = [...lives].filter(([id, l]) => addons.live.get(id) !== l).map(([id]) => id);
      lives = new Map(addons.live);
      for (const k of [...this.xcards.keys()]) if (isPackDeck(k)) this.xcards.delete(k);
      const s = this.s;
      if (s && isPackDeck(s.deck) && gone.some((id) => s.deck.startsWith(`addon:${id}:`))) void this.stop();
      if (this.panelOn?.root.isConnected) void this.loadExtra(this.deckOf()).then(() => this.panelOn?.draw());
    });
  }
  /** An add-on's deck, chosen in the panel. */
  async openPack(live: Live, id: string) {
    master().settings.deck = packDeckId(live.id, id);
    saveMaster();
    this.page = 'deck';
    await this.openPanel();
  }
  /** The deck chosen, or Capitals while the add-on of the one chosen is off (the choice is kept for when it is back). */
  private deckOf(): DeckId {
    const d = master().settings.deck;
    return isPackDeck(d) && !this.ext(d) ? 'capitals' : d;
  }
  /** A deck's icon and name (an add-on's from its pack). */
  private deckText(deck: DeckId): { icon: string; name: string; pack?: string } {
    const p = isPackDeck(deck) ? this.packs?.info(deck) : null;
    if (p) return { icon: p.deck.icon ?? p.live.pack.icon ?? '🧩', name: ptx(p.deck.name), pack: ptx(p.live.pack.name) };
    const t = DECK_TEXT[deck] ?? DECK_TEXT.capitals;
    return { icon: t.icon, name: this.nm(t) };
  }
  /** Big cities or Landmarks in hard mode (v0.39.1): every city of a million or more, every World Heritage site. */
  private hardOf(deck: DeckId) { return (deck === 'cities' || deck === 'landmarks') && !!master().settings.hard?.[deck]; }
  private xkey(deck: DeckId) { return this.hardOf(deck) ? `${deck}+hard` : deck; }
  /** Its cards (the countries' deck first: Outlines and Landmarks need it), in hard mode the wider set. */
  private async loadExtra(deck: DeckId): Promise<Country[] | null> {
    await this.load();
    const x = this.ext(deck);
    if (!x) return null;
    const key = this.xkey(deck);
    const got = this.xcards.get(key) ?? (await x.load(this.hardOf(deck)));
    if (got) this.xcards.set(key, got);
    return got;
  }

  // ---- Data
  private async load(): Promise<DeckData | null> {
    this.data ??= await loadDeck();
    this.idx ??= countryIndex(this.app.data.meta as never);
    return this.data;
  }
  /** A country's name, or a state's ("MEX|MX-JAL": Jalisco); an add-on deck's card's, given the deck. */
  private name(id: string, deck?: DeckId) {
    if (deck && isPackDeck(deck)) return this.ext(deck)?.name(id) ?? id;
    if (id.includes('|')) { const r = this.region(id); return r ? nm(r.n, r.es) : id.split('|')[1]; }
    // A big city, a landmark, a river or sea (v0.39.0).
    for (const k of ['cities', 'landmarks', 'nature'] as ExtraId[]) { const d = this.extras.get(k)!; if (d.has(id)) return d.name(id); }
    return this.app.data.name(id, dataLang());
  }
  private region(id: string): Region | undefined { const [a3, sid] = id.split('|'); return this.regionsOf.get(a3)?.find((r) => r.id === sid); }
  /** The State capitals deck: the twelve countries' facts, once. */
  private async loadStates(): Promise<Country[] | null> {
    if (!this.sdeck) {
      const d = await loadJSON<{ countries: StatesData }>('states/states.json').catch(() => null);
      if (!d) return null;
      this.sdeck = stateDeck(d.countries);
      this.sById = new Map(this.sdeck.map((c) => [c.id, c]));
    }
    return this.sdeck;
  }
  /** The states' names and outlines, for the countries asked. */
  private async loadShapes(a3s: string[]) {
    await Promise.all(a3s.map(async (a3) => { if (!this.regionsOf.has(a3)) { try { this.regionsOf.set(a3, await loadRegions(a3)); } catch { /* offline: asked again next time */ } } }));
  }
  /** A deck's cards in a region: a continent or the world; for State capitals, a country or 'all'. */
  private list(deck: DeckId, scope: string): Country[] {
    if (deck === 'states') return statesIn(this.sdeck ?? [], scope === 'world' ? 'all' : scope);
    // Outlines: the countries (and territories with that setting); the others, their cards of a continent.
    if (deck === 'outlines') return this.data ? inScope(this.data, 'countries', scope as Scope, master().settings.territories) : [];
    // An add-on's deck: all its cards, whatever the region.
    if (isPackDeck(deck)) return this.xcards.get(deck) ?? [];
    if (isExtra(deck)) return (this.xcards.get(this.xkey(deck)) ?? []).filter((c) => scope === 'world' || c.ct === scope);
    return this.data ? inScope(this.data, deck, scope as Scope, master().settings.territories) : [];
  }
  /** The region a deck is played in (the settings keep one for the countries' decks and one for State capitals). */
  private scopeOf(deck: DeckId) { const set = master().settings; return deck === 'states' ? set.sscope : set.scope; }
  /** What a deck's cards are: countries, or states. */
  private noun(deck: DeckId) { return deck === 'states' ? L('states', 'estados') : this.ext(deck)?.noun() ?? L('countries', 'países'); }
  /** A country's name (short enough for a progress row: the United States). */
  private cname(a3: string) { return a3 === 'USA' ? L('United States', 'Estados Unidos') : this.app.data.name(a3, dataLang()); }
  private nm(p: { en: string; es: string }) { return tx(p); }
  private today() { return dayKey(); }

  /** Today (v0.37.0): today's answers toward the goal (every deck counts), the cards due, the streak. */
  todayGoal(): { n: number; goal: number; due: number; streak: number } {
    const st = master(), today = this.today();
    const n = st.goal.day === today ? Math.min(st.goal.n, GOAL) : 0;
    let due = 0;
    // (Not the add-ons' decks: they don't count toward the goal, and a pack turned off would leave them due for ever.)
    for (const [deck, cards] of Object.entries(st.cards)) if (!isPackDeck(deck)) for (const c of Object.values(cards ?? {})) if (c && c.seen > 0 && c.due <= today) due++;
    const streak = st.days.streak && st.days.last >= addDays(today, -1) ? st.days.streak : 0;
    return { n, goal: GOAL, due, streak };
  }
  /** A deck's reminder (v0.37.1): practised today (a card answered right today), and its words for a day. */
  deckToday(deck: DeckId): boolean {
    const today = this.today();
    return Object.values(master().cards[deck] ?? {}).some((c) => c?.days?.includes(today));
  }
  deckName(deck: DeckId) { return this.nm(DECK_TEXT[deck]); }
  deckIcon(deck: DeckId) { return DECK_TEXT[deck].icon; }
  deckWords(deck: DeckId, day: string): { t: string; b: string } {
    let due = 0, seen = 0;
    for (const c of Object.values(master().cards[deck] ?? {})) { if (!c || c.seen <= 0) continue; seen++; if (c.due <= day) due++; }
    const name = this.deckName(deck);
    const lower = lang() === 'de' ? name : name.toLocaleLowerCase(appLocale()); // German writes its nouns with a capital
    const fem = deck !== 'countries' && deck !== 'nature'; // las capitales, las banderas, las siluetas, las ciudades; los países
    return {
      t: `${DECK_TEXT[deck].icon} ${L('Master the world', 'Domina el mundo')}: ${name}`,
      b: due ? L('{0} {1} to review today', '{0} {1} por repasar hoy', due, lower)
        : seen ? L('A few new {0} today, toward your goal of {1}', '{2, select, f {Unas cuantas {0} nuevas} other {Unos cuantos {0} nuevos}} hoy, para tu meta de {1}', lower, GOAL, fem ? 'f' : 'm')
          : L('Start learning the {0}: a few each day', 'Empieza a aprender {1, select, f {las {0}: unas cuantas} other {los {0}: unos cuantos}} cada día', lower, fem ? 'f' : 'm'),
    };
  }
  private country(id: string) { return this.s?.allowed.get(id) ?? this.data?.countries.find((c) => c.id === id) ?? this.sById.get(id); }

  /** What the tests read. */
  get info() {
    const s = this.s;
    if (!s) return null;
    const q = s.q;
    return {
      mode: s.mode, deck: s.deck, hard: this.hardOf(s.deck), scope: s.scope, i: s.i, n: s.queue.length, done: s.done, paused: s.paused,
      q: q ? { id: q.id, step: q.step, reverse: q.reverse, options: q.options ?? null, cands: q.cands ?? null, order: q.order ?? null, places: q.places?.map((p) => ({ en: p.en, es: p.es, at: p.at })) ?? null } : null,
      right: q ? this.rightValue(q) : null, hidden: [...s.hidden],
      answered: !!s.ans, ok: s.ans?.ok ?? null, run: s.run ? { ...s.run } : null, count: s.count, stats: { ...s.stats },
      goal: { ...master().goal }, card: q ? master().cards[s.deck][q.id] ?? null : null,
    };
  }

  // ---- Starting and stopping
  /** Starts a mode on the deck and region in the settings (or those given). */
  async start(mode: Mode, o: { deck?: DeckId; scope?: string; more?: boolean; reverse?: boolean } = {}) {
    const st = master(), set = st.settings;
    if (o.deck) set.deck = o.deck;
    if (o.scope) { if (set.deck === 'states') set.sscope = o.scope; else set.scope = o.scope as Scope; }
    saveMaster();
    const deck = this.deckOf(), scope = this.scopeOf(deck);
    ensureDeck(deck);
    const data = await this.load();
    const sdeck = deck === 'states' ? await this.loadStates() : null;
    const xd = this.ext(deck);
    const xdeck = xd ? await this.loadExtra(deck) : null;
    if (!data || (deck === 'states' && !sdeck) || (xd && !xdeck)) { this.shell.toast(L('Master the world needs its data; check your connection.', 'Domina el mundo necesita sus datos; revisa tu conexión.')); return; }
    if (deck === 'states') await this.loadShapes(scope === 'all' ? WITH_FACTS : [scope]);
    const list = this.list(deck, scope);
    const allowed = new Map(list.map((c) => [c.id, c]));
    const r = rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    const order = ordered(list.map((c) => ({ id: c.id, name: this.name(c.id, deck), ct: c.ct, fame: c.fame, pop: c.pop })), set.order, Math.floor(Date.now() / 864e5));
    const cards = st.cards[deck];
    let queue: string[];
    if (mode === 'learn') {
      queue = learnQueue(order, cards, this.today()).queue;
      // Nothing due and nothing new: the shakiest ones (the soonest due) to practise.
      if (!queue.length && o.more) queue = order.filter((id) => cards[id]?.seen).sort((a, b) => cards[a]!.due.localeCompare(cards[b]!.due)).slice(0, 10);
    } else if (mode === 'run') queue = shuffle(order, r);
    else queue = marathonList(order, st.marathon[deck].inRow);
    // A game already on: its timer and run end here.
    this.clearTimer();
    if (this.s?.run && !this.s.done) this.endRun();
    // (Rivers, mountains and seas: the seas' names hidden too.)
    await this.host.enter(this, this.ext(deck)?.hide?.seas ? { labels: { seas: false } } : {});
    // State and province names would give countries away (Alaska, Ontario).
    const r0 = this.app.renderer;
    if (this.regions == null) { this.regions = r0.regionLabels; r0.regionLabels = false; }
    this.s = {
      mode, deck, scope, allowed, order, queue, i: 0, again: {}, q: null, hidden: [], ans: null,
      run: mode === 'run' ? newRun() : null, count: 0, stats: { asked: 0, right: 0, mastered: [] },
      done: queue.length ? null : 'empty', fold: false, paused: false, held: false, timer: 0, due: 0, left: 0, total: 0, r, rev: o.reverse ?? null,
    };
    // An add-on's deck plays its music (v0.59.0) while it is studied.
    const pk = isPackDeck(deck) ? this.packs?.info(deck) : null;
    if (pk) soundtrack.play(pk.live, pk.deck.music, pk.deck.volume ?? 0.35); else soundtrack.stop();
    if (queue.length) this.ask(); else this.render();
  }

  async stop() {
    const s = this.s;
    if (!s) return;
    this.clearTimer();
    if (s.run && !s.done) this.endRun();
    this.packs?.quiet();
    soundtrack.stop();
    this.s = null;
    this.card.classList.remove('mw-card', 'mw-paused');
    this.putRegions();
    await this.host.leave(this);
  }
  drop() { this.clearTimer(); if (this.s?.run && !this.s.done) this.endRun(); this.packs?.quiet(); soundtrack.stop(); this.s = null; this.card.classList.remove('mw-card', 'mw-paused'); this.putRegions(); }
  /** The state names as they were before the game. */
  private regions: boolean | null = null;
  private putRegions() { if (this.regions != null) { this.app.renderer.regionLabels = this.regions; this.regions = null; } }

  // ---- Asking
  private ask() {
    const s = this.s!;
    const id = s.queue[s.i];
    const c = s.allowed.get(id)!;
    const set = master().settings;
    const card = master().cards[s.deck][id];
    let st = stepOf(card, set.typing);
    const x = this.ext(s.deck);
    if (x) {
      s.q = x.question(c, st, s.allowed, s.r);
      s.ans = null; s.hidden = [];
      x.frame(s.q);
      this.render();
      this.app.renderer.requestRender();
      return;
    }
    // Four dots too close together to tap apart (a city-state): picked from the list instead.
    if (capDeck(s.deck) && st === 'tap' && spread([c.cap!.at, ...c.cities.map((x) => x.at)]) < 0.25) st = 'pick';
    const known = (card?.days.length ?? 0) >= 1;
    let reverse = false;
    if (capDeck(s.deck) && known && st !== 'type') reverse = s.r() < 0.3;
    if (s.deck === 'flags' && st === 'tap') reverse = s.r() < 0.35;
    if (s.rev != null && ((capDeck(s.deck) && known && st !== 'type') || (s.deck === 'flags' && st === 'tap'))) reverse = s.rev;
    s.q = question(s.deck, c, st, reverse, s.allowed, s.r);
    s.ans = null; s.hidden = [];
    this.frame();
    this.render();
    this.app.renderer.requestRender();
  }

  /** Moves the globe to the question. */
  private frame() {
    const s = this.s!, q = s.q!, c = s.allowed.get(q.id)!;
    const meta = this.app.data.meta;
    const at = (id: string): [number, number] | null => (meta[id] ? [meta[id].lx, meta[id].ly] : null);
    if (s.deck === 'states') {
      // The state with its dots (its whole outline in view); asked the other way round, the capital among the states
      // to pick from.
      const r = this.region(q.id);
      const box: [number, number][] = r ? [r.core[0], r.core[1]] : [];
      if (!q.reverse) { this.fit([c.cap!.at, ...c.cities.map((x) => x.at), ...box], 40); return; }
      this.fit([c.cap!.at, ...(q.options ?? []).map((id) => this.region(id)?.at ?? this.sById.get(id)?.cap?.at).filter((x): x is [number, number] => !!x)], 12);
      return;
    }
    if (s.deck === 'capitals' && !q.reverse) { this.fit([c.cap!.at, ...c.cities.map((x) => x.at)]); return; }
    if (s.deck === 'capitals') { this.fit([c.cap!.at, ...(q.options ?? []).map(at).filter((x): x is [number, number] => !!x)], 8); return; }
    if (s.deck === 'flags' && q.reverse) return;
    if (s.deck === 'countries' && q.step === 'tap') {
      const near = [...c.land, ...c.near].slice(0, 4).map(at).filter((x): x is [number, number] => !!x);
      this.fit([at(q.id)!, ...near], 8);
      return;
    }
    this.app.flyToCountry(q.id, false);
  }

  /** The keyboard opened or closed (v0.43.3): the question's place is framed again in the free map area. */
  refit() { const s = this.s; if (s?.q && !s.ans && !s.done && !s.fold) this.frame(); }

  /** Flies to show some points together, closer than the host's fit allows (a city-state's four places). */
  private fit(points: [number, number][], max = 60) {
    if (!points.length) return;
    let x = 0, y = 0, z = 0;
    for (const [a, b] of points) { const p = (a * Math.PI) / 180, t = (b * Math.PI) / 180; x += Math.cos(t) * Math.cos(p); y += Math.cos(t) * Math.sin(p); z += Math.sin(t); }
    const lon = (Math.atan2(y, x) * 180) / Math.PI, lat = (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;
    const span = spread(points);
    let zoom = Math.max(1.05, Math.min(max, 140 / Math.max(0.35, span * 1.7)));
    if (this.app.renderer.view.current.kind === 'flat') zoom = Math.max(1, zoom * 0.7);
    if (window.innerWidth < 600) zoom *= 0.85;
    zoom = Math.max(1.05, Math.min(zoom, this.app.renderer.view.fitZoom(span * 1.2, span * 1.2)));
    this.app.renderer.view.flyTo({ lon, lat, zoom });
  }

  /** The value of the right answer: the capital's place (index 0) or the country. */
  private rightValue(q: Question): string { const x = this.ext(q.deck); return x ? x.right(q) : capDeck(q.deck) && !q.reverse ? '0' : q.id; }
  /** The options as values, in the order shown (for the keys 1 to 4). */
  private optionValues(): string[] {
    const q = this.s?.q;
    if (!q) return [];
    if (capDeck(q.deck) && !q.reverse) return q.step === 'pick' ? q.order!.map(String).filter((v) => !this.s!.hidden.includes(v)) : [];
    if (this.ext(q.deck)) return q.step === 'pick' ? (q.options ?? []).filter((v) => !this.s!.hidden.includes(v)) : [];
    if (q.step === 'type' || (q.deck === 'countries' && q.step === 'tap')) return [];
    return (q.options ?? []).filter((v) => !this.s!.hidden.includes(v));
  }

  // ---- Answering
  /** An option picked (a place's index for a capital, else a country). */
  choose(value: string) {
    const s = this.s;
    if (!s?.q || s.ans || s.done) return;
    const x = this.ext(s.q.deck);
    this.settle(x ? x.isRight(s.q, value) : value === this.rightValue(s.q), value);
  }

  /** A typed answer. */
  typeAnswer(text: string) {
    const s = this.s;
    if (!s?.q || s.ans || s.done || !text.trim()) return;
    const q = s.q, c = s.allowed.get(q.id)!;
    let ok: boolean;
    const x = this.ext(q.deck);
    if (x) ok = x.typed(text, q);
    else if (capDeck(q.deck)) ok = typedRight(text, [c.cap!.en, c.cap!.es, ...(c.alt ?? [])]);
    else { const m = this.idx!.match(text); ok = m === q.id || typedRight(text, [this.app.data.meta[q.id]?.n ?? '', this.app.data.meta[q.id]?.es ?? '']); }
    this.settle(ok, text.trim());
  }

  /** "Show me": counts as a miss. */
  giveUp() { const s = this.s; if (s?.q && !s.ans && !s.done) this.settle(false, ''); }

  tap(g: [number, number] | null): boolean {
    const s = this.s;
    if (!s || this.host.current !== this) return false;
    if (s.done) return true;
    if (s.ans) { this.next(); return true; }
    const q = s.q;
    if (!q || !g) return true;
    // v0.39.0: a big city's dot, a river, a country tapped.
    const x = this.ext(q.deck);
    if (x) {
      if (q.step !== 'tap') return true;
      const v = x.tap(g, q);
      if (v) this.settle(x.isRight(q, v), v);
      return true;
    }
    const view = this.app.renderer.view;
    const tp = view.project(g[0], g[1]);
    if (capDeck(q.deck) && !q.reverse && q.step !== 'type' && tp) {
      // The nearest dot within reach of the finger.
      let best = -1, bd = 34;
      q.places!.forEach((p, i) => {
        if (s.hidden.includes(String(i))) return;
        const pp = view.project(p.at[0], p.at[1]);
        const d = pp ? Math.hypot(pp[0] - tp[0], pp[1] - tp[1]) : Infinity;
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) this.choose(String(best));
      return true;
    }
    if (q.deck === 'countries' && q.step === 'tap') {
      // A tiny country near the tap first (Vatican City in Rome, an island in the ocean), then the one under it.
      const id = pickCountry(this.app, g, s.allowed.keys());
      if (id) this.settle(id === q.id, id);
      return true;
    }
    return true;
  }

  /** Uses a power-up won in a run. */
  usePower(p: Power) {
    const s = this.s;
    if (!s?.q || !s.run || s.ans || s.done) return;
    const k = s.run.powers.indexOf(p);
    if (k < 0) return;
    if (p === 'half') {
      const right = this.rightValue(s.q);
      const wrong = (capDeck(s.q.deck) && !s.q.reverse ? s.q.order!.map(String) : s.q.options ?? []).filter((v) => v !== right && !s.hidden.includes(v));
      if (wrong.length < 2) return;
      s.hidden.push(...shuffle(wrong, s.r).slice(0, 2));
      s.run.powers.splice(k, 1);
      this.render();
      this.app.renderer.requestRender();
      return;
    }
    if (p === 'peek') {
      s.run.powers.splice(k, 1);
      s.ans = { ok: true, at: performance.now(), peek: true };
      this.afterAnswer(true);
    }
  }

  /** Grades an answer, counts it, and shows it. */
  private settle(ok: boolean, given: string) {
    const s = this.s!, q = s.q!, st = master();
    const today = this.today();
    const g = grade(st.cards[s.deck][q.id], ok, today);
    st.cards[s.deck][q.id] = g.card;
    const ans: Answer = { ok, at: performance.now(), given, mastered: g.mastered, comeback: g.comeback };
    s.stats.asked++;
    if (ok) s.stats.right++;
    if (g.mastered) s.stats.mastered.push(q.id);
    const badges: Badge[] = [];
    // (An add-on's deck gives none of the app's badges, and doesn't count toward the goal.)
    const pack = isPackDeck(s.deck);
    if (g.comeback && !pack) { st.comebacks++; badges.push(...recordMaster({ days: st.days.best, comebacks: st.comebacks })); }
    if (g.mastered && !pack) badges.push(...this.feats(s.deck, q.id));
    if (ok && s.deck === 'flags') badges.push(...this.pairs(q));
    // The mode's own count.
    if (s.mode === 'learn' && !ok && (s.again[q.id] ?? 0) < 2) { s.queue = requeue(s.queue, s.i, q.id); s.again[q.id] = (s.again[q.id] ?? 0) + 1; }
    if (s.run) { const r = runAnswer(s.run, ok, s.r); s.run = r.run; ans.gained = r.gained; ans.power = r.power; }
    if (s.mode === 'marathon') {
      const m = st.marathon[s.deck];
      m.inRow[q.id] = ok ? (m.inRow[q.id] ?? 0) + 1 : 0;
      if (ok) s.count++;
      m.record = Math.max(m.record, s.count);
    }
    if (!pack) badges.push(...this.tally());
    saveMaster();
    refreshYourWorld(this.app);
    // Its pack's achievements look again (cards mastered).
    if (pack) { const live = this.packs?.info(s.deck)?.live; if (live) this.packs!.addons.record(live, { kind: 'deck' }); }
    s.ans = ans;
    this.sound(g.mastered ? 'star' : ok ? 'ok' : 'bad');
    if (badges.length) this.shell.toast(`${badges[0].icon} ${L('New badge', 'Nueva insignia')}: ${tx(badges[0])}`, 4000);
    this.afterAnswer(ok);
  }

  private afterAnswer(ok: boolean) {
    const s = this.s!, q = s.q!;
    // The country asked from its flag, or its capital, is shown once it is known.
    if (q.deck === 'flags' && q.reverse) this.app.flyToCountry(q.id, false);
    this.ext(q.deck)?.reveal(q);
    const ms = SPEED_MS[master().settings.speed];
    this.schedule(ok ? ms.ok : ms.bad);
    this.render();
    this.app.renderer.requestRender();
  }

  /** Today's answers toward the daily goal; reaching it keeps the streak (the Daily challenge's too). */
  private tally(): Badge[] {
    const st = master(), today = this.today();
    if (st.goal.day !== today) st.goal = { day: today, n: 0 };
    st.goal.n++;
    if (st.goal.n !== GOAL) return [];
    if (st.days.last !== today) {
      st.days.streak = st.days.last === addDays(today, -1) ? st.days.streak + 1 : 1;
      st.days.last = today;
      st.days.best = Math.max(st.days.best, st.days.streak);
    }
    setTimeout(() => this.shell.toast(`🎯 ${L('Daily goal reached: {0} answers', 'Meta diaria cumplida: {0} respuestas', GOAL)} · 🔥 ${st.days.streak}`, 3500), 600);
    return recordMaster({ days: st.days.best, comebacks: st.comebacks, goalToday: true });
  }

  /** Badges for a deck's continent, or all of it, mastered. */
  private feats(deck: DeckId, id: string): Badge[] {
    if (isPackDeck(deck)) return [];
    const cards = master().cards[deck];
    const m = (c: Country) => !!cards[c.id]?.mastered;
    const got: Badge[] = [];
    if (isExtra(deck)) {
      // v0.39.0: the whole deck mastered; v0.39.1, in hard mode, its wider set too (and the normal deck within it).
      const every = this.list(deck, 'world'), x = this.ext(deck)!;
      const normal = this.hardOf(deck) ? every.filter((c) => x.isCore?.(c.id) ?? true) : every;
      if (normal.length && normal.every(m)) got.push(...recordFeat(`master-${deck}-all`));
      if (this.hardOf(deck) && every.length && every.every(m)) got.push(...recordFeat(`master-${deck}-hard`));
      return got;
    }
    if (deck === 'states') {
      // A country's state capitals, then all twelve countries'.
      const every = this.sdeck ?? [], a3 = id.split('|')[0], mine = every.filter((c) => c.ct === a3);
      if (mine.length && mine.every(m)) got.push(...recordFeat(`master-states-${a3}`));
      if (every.length && every.every(m)) got.push(...recordFeat('master-states-all'));
      return got;
    }
    const data = this.data!;
    const all = inScope(data, deck, 'world', false);
    if (deck === 'capitals') {
      const ct = data.countries.find((c) => c.id === id)?.ct;
      if (ct && all.filter((c) => c.ct === ct).every(m)) got.push(...recordFeat(`master-cap-${ct}`));
      if (all.every(m)) got.push(...recordFeat('master-cap-all'));
    }
    if (deck === 'countries' && all.every(m)) got.push(...recordFeat('master-neighbours'));
    return got;
  }

  /** Look-alike flags told apart: the right flag picked with its look-alike among the options. */
  private pairs(q: Question): Badge[] {
    const st = master(), data = this.data!;
    for (const o of q.options ?? []) {
      if (o === q.id || !flagNote(data, o, q.id)) continue;
      const key = o < q.id ? `${o}|${q.id}` : `${q.id}|${o}`;
      if (!st.pairs.includes(key)) st.pairs.push(key);
    }
    const territory = new Set(data.countries.filter((c) => c.t).map((c) => c.id));
    const all = Object.keys(data.flagNotes).filter((k) => k.split('|').every((x) => !territory.has(x)));
    return all.every((k) => st.pairs.includes(k)) ? recordFeat('master-flags') : [];
  }

  // ---- Moving on
  private schedule(ms: number) {
    const s = this.s!;
    this.clearTimer();
    s.total = ms; s.left = ms; s.paused = false;
    s.due = performance.now() + ms;
    s.timer = window.setTimeout(() => this.next(), ms);
  }
  private clearTimer() { const s = this.s; if (s?.timer) { clearTimeout(s.timer); s.timer = 0; } }
  pause() {
    const s = this.s;
    if (!s?.ans || s.paused || s.done) return;
    s.left = Math.max(0, s.due - performance.now());
    this.clearTimer();
    s.paused = true;
    this.syncBar();
    this.card.classList.add('mw-paused');
  }
  resume() {
    const s = this.s;
    if (!s?.ans || !s.paused || s.done) return;
    s.paused = false;
    s.due = performance.now() + s.left;
    s.timer = window.setTimeout(() => this.next(), s.left);
    this.syncBar();
    this.card.classList.remove('mw-paused');
  }
  private get card() { return this.host.card; }

  /** The bar that empties until the next question. */
  private syncBar() {
    const s = this.s, b = this.bar;
    if (!s || !b) return;
    const fill = b.firstElementChild as HTMLElement;
    const frac = s.total ? (s.paused ? s.left : Math.max(0, s.due - performance.now())) / s.total : 0;
    fill.style.transition = 'none';
    fill.style.width = `${(frac * 100).toFixed(1)}%`;
    if (s.paused) return;
    void fill.offsetWidth;
    fill.style.transition = `width ${Math.max(0, s.due - performance.now())}ms linear`;
    fill.style.width = '0%';
  }

  next() {
    const s = this.s;
    if (!s || !s.ans || s.done) return;
    this.clearTimer();
    this.card.classList.remove('mw-paused');
    if (s.run && s.run.hearts <= 0) { this.finish('over'); return; }
    if (s.mode === 'marathon' && !s.ans.ok) { this.finish('miss'); return; }
    s.i++;
    if (s.i >= s.queue.length) {
      if (s.mode === 'run') { s.queue = shuffle(s.order, s.r); s.i = 0; }
      else { this.finish(s.mode === 'learn' ? 'end' : 'won'); return; }
    }
    this.ask();
  }

  private endRun() {
    const s = this.s!, st = master();
    if (!s.run) return;
    const r = st.runs[s.deck];
    r.best = Math.max(r.best, s.run.score);
    r.combo = Math.max(r.combo, s.run.best);
    saveMaster();
  }

  private finish(how: Done) {
    const s = this.s!, st = master();
    s.done = how;
    s.ans = null;
    if (s.run) this.endRun();
    if (how === 'won') {
      const m = st.marathon[s.deck];
      m.record = Math.max(m.record, s.count);
      m.won = (m.won ?? 0) + 1;
      saveMaster();
      if (s.scope === 'world' && !isPackDeck(s.deck)) { const b = recordFeat('master-marathon'); if (b.length) this.shell.toast(`${b[0].icon} ${L('New badge', 'Nueva insignia')}: ${tx(b[0])}`, 4000); }
    }
    this.sound(how === 'won' || how === 'end' ? 'star' : 'bad');
    this.render();
    this.app.renderer.requestRender();
  }

  // ---- Sounds and buzz
  private sound(kind: 'ok' | 'bad' | 'star') {
    if (!master().settings.sound) return;
    // (The apps tap the phone for every answer themselves: src/native/haptics.ts.)
    if (kind === 'bad' && !isNative()) { try { navigator.vibrate?.(90); } catch { /* no buzz here */ } }
    try {
      this.ac ??= new AudioContext();
      const ac = this.ac, t0 = ac.currentTime;
      const notes = kind === 'ok' ? [660, 880] : kind === 'star' ? [660, 880, 1320] : [220, 196];
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.09;
        o.type = kind === 'bad' ? 'triangle' : 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + 0.22);
      });
    } catch { /* no sound here */ }
  }

  private key(e: KeyboardEvent) {
    const s = this.s;
    if (!s || this.host.current !== this || s.fold || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (s.ans && !s.done && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.next(); return; }
    const n = Number(e.key);
    if (!s.ans && !s.done && n >= 1 && n <= 4) { const v = this.optionValues()[n - 1]; if (v != null) { e.preventDefault(); this.choose(v); } }
  }

  // ---- The card
  render() {
    const s = this.s;
    clear(this.card);
    this.bar = null;
    if (!s) return;
    const dt = this.deckText(s.deck), mt = MODE_TEXT[s.mode];
    const title = `${dt.icon} ${dt.name}${this.hardOf(s.deck) ? ` · ${L('Hard', 'Difícil')}` : ''} · ${this.nm(mt)}`;
    this.card.classList.add('mw-card');
    const head = this.host.head(title, { fold: s.fold, onFold: () => { s.fold = !s.fold; this.render(); }, onClose: () => void this.stop() });
    if (dt.pack) head.querySelector('strong')?.append(' ', customTag(dt.pack));
    this.card.append(head);
    if (s.done) { this.renderDone(); return; }
    const q = s.q!, c = s.allowed.get(q.id)!;
    this.card.append(this.status());
    this.card.append(h('div', { class: 'quiz-q', 'data-master': 'question' }, this.prompt(q, c)));
    if (s.fold) return;
    if (q.deck === 'flags' && q.reverse) this.card.append(h('img', { class: 'quiz-flag mw-flag-big', src: this.flag(q.id), alt: L('A flag', 'Una bandera') }));
    // v0.39.0: an outline, a landmark's picture.
    const xv = this.ext(q.deck)?.visual(q, !!s.ans);
    if (xv) this.card.append(xv);
    if (s.ans) { this.renderAnswer(q, c); return; }
    const opts = this.optionValues();
    if (q.step === 'type') {
      const xt = this.ext(q.deck);
      const input = h('input', { type: 'text', class: 'names-input', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', 'aria-label': L('Your answer', 'Tu respuesta'), placeholder: xt ? xt.placeholder() : capDeck(q.deck) ? L('Type the capital…', 'Escribe la capital…') : L('Type the country…', 'Escribe el país…'), 'data-master': 'type' }) as HTMLInputElement;
      const go = h('button', { type: 'button', class: 'pill sm primary', 'data-master': 'check' }, icon(Send, 15), L('Check', 'Comprobar'));
      go.addEventListener('click', () => this.typeAnswer(input.value));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.typeAnswer(input.value); });
      // The names that match what is typed, to tap (v0.72.2; not for capitals, which would give them away).
      const names = capDeck(q.deck) ? [] : xt ? xt.names(s.allowed) : [...s.allowed.keys()].map((k) => this.name(k));
      this.card.append(input, suggest(input, names, (n) => this.typeAnswer(n)), h('div', { class: 'hop-actions' }, go, this.showMe()));
      setTimeout(() => input.focus(), 60);
    } else if (opts.length) {
      const grid = h('div', { class: `quiz-opts${q.deck === 'flags' && !q.reverse ? ' mw-flags' : ''}` });
      opts.forEach((v, n) => {
        const b = h('button', { type: 'button', class: 'pill quiz-opt', 'data-master': 'opt', 'data-value': v, 'aria-keyshortcuts': String(n + 1) }) as HTMLButtonElement;
        if (q.deck === 'flags' && !q.reverse) { b.append(h('img', { class: 'mw-flag', src: this.flag(v), alt: '' })); b.setAttribute('aria-label', `${L('Flag', 'Bandera')} ${n + 1}`); }
        else b.append(this.optionLabel(q, v));
        b.addEventListener('click', () => this.choose(v));
        grid.append(b);
      });
      this.card.append(grid);
    } else {
      this.card.append(h('div', { class: 'tool-hint' }, this.ext(q.deck)?.tapHint() ?? (capDeck(q.deck) ? L('Tap its dot on the map.', 'Toca su punto en el mapa.') : L('Tap it on the map.', 'Tócalo en el mapa.'))), h('div', { class: 'hop-actions' }, this.showMe()));
    }
    if (s.run?.powers.length) this.card.append(this.powers());
  }

  private showMe() {
    const b = h('button', { type: 'button', class: 'pill sm', 'data-master': 'giveup' }, icon(SkipForward, 15), L('Show me', 'Muéstramelo'));
    b.addEventListener('click', () => this.giveUp());
    return b;
  }

  private powers() {
    const s = this.s!, q = s.q!;
    const row = h('div', { class: 'mw-powers' });
    const counts = new Map<Power, number>();
    for (const p of s.run!.powers) counts.set(p, (counts.get(p) ?? 0) + 1);
    for (const [p, n] of counts) {
      // (Fifty-fifty needs options to halve.)
      const usable = p !== 'half' || (q.step !== 'type' && !(q.deck === 'countries' && q.step === 'tap') && !(this.ext(q.deck) && q.step !== 'pick'));
      const b = h('button', { type: 'button', class: 'pill sm', 'data-power': p, disabled: !usable }, `${POWER_TEXT[p].icon} ${this.nm(POWER_TEXT[p])}${n > 1 ? ` ×${n}` : ''}`) as HTMLButtonElement;
      b.addEventListener('click', () => this.usePower(p));
      row.append(b);
    }
    return row;
  }

  private status(): HTMLElement {
    const s = this.s!, st = master();
    const goal = st.goal.day === this.today() ? st.goal.n : 0;
    const bits: string[] = [];
    if (s.mode === 'learn') bits.push(`${Math.min(s.i + 1, s.queue.length)}/${s.queue.length}`);
    if (s.run) bits.push(`${'❤️'.repeat(Math.max(0, s.run.hearts))}${'🤍'.repeat(Math.max(0, 3 - s.run.hearts))}`, `⭐ ${fmtNumber(s.run.score)}`, ...(s.run.combo >= 2 ? [`🔥 ${s.run.combo} ×${multiplier(s.run.combo)}`] : []));
    if (s.mode === 'marathon') bits.push(L('{0} in a row of {1}', '{0} seguidos de {1}', s.count, s.queue.length), `🏆 ${st.marathon[s.deck].record}`);
    if (!isPackDeck(s.deck)) bits.push(`🎯 ${Math.min(goal, GOAL)}/${GOAL}`);
    return h('div', { class: 'hop-stats mw-status', 'data-master': 'status' }, bits.join(' · '));
  }

  private prompt(q: Question, c: Country): string {
    const x = this.ext(q.deck);
    if (x) return x.prompt(q);
    const n = this.name(q.id);
    if (capDeck(q.deck) && q.reverse) return L('{0} is the capital of…', '{0} es la capital de…', this.nm(c.cap!));
    if (capDeck(q.deck)) return q.step === 'tap' ? L('Tap the capital of {0}', 'Toca la capital de {0}', n) : q.step === 'type' ? L('Type the capital of {0}', 'Escribe la capital de {0}', n) : L('What is the capital of {0}?', '¿Cuál es la capital de {0}?', n);
    if (q.deck === 'flags') return q.reverse ? (q.step === 'type' ? L('Whose flag is this? Type the country.', '¿De quién es esta bandera? Escribe el país.') : L('Whose flag is this?', '¿De quién es esta bandera?')) : L('Which is the flag of {0}?', '¿Cuál es la bandera de {0}?', n);
    return q.step === 'tap' ? L('Tap {0}', 'Toca {0}', n) : q.step === 'type' ? L('Which country is this? Type its name.', '¿Qué país es este? Escribe su nombre.') : L('Which country is this?', '¿Qué país es este?');
  }

  private optionLabel(q: Question, v: string): string {
    const x = this.ext(q.deck);
    if (x) return x.optionLabel(v);
    if (capDeck(q.deck) && !q.reverse) return this.nm(q.places![Number(v)]);
    return this.name(v);
  }
  private flag(id: string) { const a2 = this.country(id)?.a2 ?? this.app.data.meta[id]?.a2 ?? ''; return dataUrl(`../flags/${a2.toLowerCase()}.svg`); }

  /** The answer: right or not, what it was, the note, the two look-alike flags, and the bar to the next. */
  private renderAnswer(q: Question, c: Country) {
    const s = this.s!, a = s.ans!;
    const n = this.name(q.id);
    // The options as they were, the right one and the one picked marked.
    const xa = this.ext(q.deck);
    const opts = q.step === 'type' ? [] : xa ? (q.step === 'pick' ? q.options ?? [] : []) : capDeck(q.deck) && !q.reverse ? (q.step === 'pick' ? q.order!.map(String) : []) : q.deck === 'countries' && q.step === 'tap' ? [] : q.options ?? [];
    if (opts.length) {
      const grid = h('div', { class: `quiz-opts${q.deck === 'flags' && !q.reverse ? ' mw-flags' : ''}` });
      for (const v of opts) {
        const b = h('button', { type: 'button', class: 'pill quiz-opt', disabled: true, 'data-value': v }) as HTMLButtonElement;
        if (q.deck === 'flags' && !q.reverse) b.append(h('img', { class: 'mw-flag', src: this.flag(v), alt: '' }), h('span', { class: 'mw-flag-name' }, this.name(v)));
        else b.append(this.optionLabel(q, v));
        if (xa ? xa.isRight(q, v) : v === this.rightValue(q)) b.classList.add('ok'); else if (v === a.given) b.classList.add('bad');
        if (s.hidden.includes(v)) b.classList.add('mw-gone');
        grid.append(b);
      }
      this.card.append(grid);
    }
    let text: string;
    const cap = c.cap ? this.nm(c.cap) : '';
    if (xa) text = `${xa.feedback(q, a)}${q.step === 'type' && a.given && !a.ok ? ` ${L('You wrote “{0}”.', 'Escribiste «{0}».', a.given)}` : ''}`;
    else if (a.peek) text = `👀 ${capDeck(q.deck) ? L('{0}, the capital of {1}.', '{0}, la capital de {1}.', cap, n) : n}`;
    else if (capDeck(q.deck)) text = a.ok ? `✅ ${L('{0} · the capital of {1}', '{0} · la capital de {1}', cap, n)}` : `❌ ${q.reverse ? L('It is the capital of {0}.', 'Es la capital de {0}.', n) : L('It is {0}.', 'Es {0}.', cap)}${q.step === 'type' && a.given ? ` ${L('You wrote “{0}”.', 'Escribiste «{0}».', a.given)}` : ''}`;
    else if (q.deck === 'flags') text = a.ok ? `✅ ${L('The flag of {0}', 'La bandera de {0}', n)}` : `❌ ${!q.reverse && a.given ? L('That is the flag of {0}.', 'Esa es la bandera de {0}.', this.name(a.given)) : L('It is the flag of {0}.', 'Es la bandera de {0}.', n)}`;
    else text = a.ok ? `✅ ${n}` : `❌ ${q.step === 'tap' && a.given ? L('That is {0}. {1} is outlined.', 'Ese es {0}. {1} está marcado.', this.name(a.given), n) : L('It is {0}.', 'Es {0}.', n)}`;
    const extra: string[] = [];
    if (a.mastered) extra.push(a.comeback ? L('🔄 Back again: mastered once more!', '🔄 ¡De vuelta: dominado otra vez!') : L('⭐ Mastered: right on three different days.', '⭐ Dominado: bien en tres días distintos.'));
    if (a.gained) extra.push(`+${a.gained}${a.power ? ` · ${POWER_TEXT[a.power].icon} ${this.nm(POWER_TEXT[a.power])}!` : ''}`);
    this.card.append(h('div', { class: `quiz-fb ${a.ok ? 'ok' : 'bad'}`, 'data-master': 'feedback' }, text), ...extra.map((x) => h('div', { class: 'hop-stats' }, x)));
    if (xa) this.card.append(...xa.after(q, a));
    // What there is to know: the biggest of the four cities, the other seat of government.
    if (capDeck(q.deck)) {
      const places = [c.cap!, ...c.cities];
      const big = places.reduce((x, y) => ((y.pop ?? 0) > (x.pop ?? 0) ? y : x));
      // (Only when all four are counted: a town of the State capitals deck may have no sure count.)
      const line = !q.reverse && places.every((p) => p.pop) ? (big === c.cap ? L('It is also the biggest of the four.', 'También es la más grande de las cuatro.') : L('{0} is the biggest of the four.', '{0} es la más grande de las cuatro.', this.nm(big))) : '';
      if (line) this.card.append(h('div', { class: 'tool-hint' }, line));
      if (c.note) this.card.append(h('div', { class: 'mw-note', 'data-master': 'note' }, `ℹ️ ${this.nm(c.note)}`));
    }
    // Two flags that look alike: side by side, with how to tell them apart.
    if (q.deck === 'flags') {
      const other = !a.ok && a.given && a.given !== q.id && this.country(a.given) ? a.given : a.ok ? (q.options ?? []).find((o) => o !== q.id && !!flagNote(this.data!, o, q.id)) : undefined;
      if (other) {
        const note = flagNote(this.data!, q.id, other);
        this.card.append(h('div', { class: 'mw-pair', 'data-master': 'pair' },
          h('figure', null, h('img', { src: this.flag(q.id), alt: '' }), h('figcaption', null, n)),
          h('figure', null, h('img', { src: this.flag(other), alt: '' }), h('figcaption', null, this.name(other)))),
          ...(note ? [h('div', { class: 'mw-note' }, `💡 ${this.nm(note)}`)] : []));
      }
    }
    // The bar to the next question; press and hold the card to keep it.
    this.bar = h('div', { class: 'mw-bar', 'aria-hidden': 'true' }, h('span'));
    const next = h('button', { type: 'button', class: 'pill sm primary', 'data-master': 'next' }, L('Next', 'Siguiente'), icon(ChevronRight, 15));
    next.addEventListener('click', () => this.next());
    const hold = h('button', { type: 'button', class: 'pill sm', 'data-master': 'pause', 'aria-label': s.paused ? L('Go on', 'Continuar') : L('Pause', 'Pausa') }, icon(s.paused ? Play : Pause, 15));
    hold.addEventListener('click', () => { if (s.paused) this.resume(); else this.pause(); this.render(); });
    this.card.append(this.bar, h('div', { class: 'hop-actions' }, next, hold), h('div', { class: 'mw-hold' }, L('Press and hold the card to pause.', 'Mantén pulsada la tarjeta para pausar.')));
    requestAnimationFrame(() => this.syncBar());
  }

  /** How a session ended: what was learned, what comes next. */
  private renderDone() {
    const s = this.s!, st = master();
    const deckName = this.deckText(s.deck).name, pack = isPackDeck(s.deck);
    const actions = h('div', { class: 'result-actions' });
    const add = (label: string, fn: () => void, primary = false, attr = '') => {
      const b = h('button', { type: 'button', class: `pill${primary ? ' primary' : ''}`, 'data-master': attr }, label);
      b.addEventListener('click', fn);
      actions.append(b);
    };
    const lines: string[] = [];
    let head = '';
    if (s.done === 'empty') {
      head = L('Nothing due today 🎉', 'Nada pendiente hoy 🎉');
      lines.push(pack
        ? L('Every card you have met is resting until its next day. Come back tomorrow, or practise the shakiest ones now.', 'Cada tarjeta que has visto descansa hasta su próximo día. Vuelve mañana o practica ahora las menos seguras.')
        : s.deck === 'states'
        ? L('Every state you have met is resting until its next day. Come back tomorrow, or practise the shakiest ones now.', 'Cada estado que has visto descansa hasta su próximo día. Vuelve mañana o practica ahora los menos seguros.')
        : L('Every country you have met is resting until its next day. Come back tomorrow, or practise the shakiest ones now.', 'Cada país que has visto descansa hasta su próximo día. Vuelve mañana o practica ahora los menos seguros.'));
      add(L('Practise', 'Practicar'), () => void this.start('learn', { more: true }), true, 'more');
    } else if (s.done === 'end') {
      head = L('Done: {0} of {1} right', 'Hecho: {0} de {1} bien', s.stats.right, s.stats.asked);
      const tomorrow = addDays(this.today(), 1);
      const dueTomorrow = Object.values(st.cards[s.deck]).filter((c) => c && c.seen && c.due <= tomorrow).length;
      if (s.stats.mastered.length) lines.push(`⭐ ${L('Mastered today: {0}', 'Dominados hoy: {0}', s.stats.mastered.map((id) => this.name(id, s.deck)).join(', '))}`);
      lines.push(L('{0} will be back tomorrow.', '{0} volverán mañana.', dueTomorrow));
      add(L('Five more', 'Cinco más'), () => void this.start('learn', { more: true }), true, 'more');
    } else if (s.done === 'over') {
      head = L('Out of hearts: {0} points', 'Sin corazones: {0} puntos', fmtNumber(s.run!.score));
      lines.push(L('Best combo {0} · {1} questions · your best run {2}', 'Mejor combo {0} · {1} preguntas · tu mejor racha {2}', s.run!.best, s.run!.asked, fmtNumber(st.runs[s.deck].best)));
      add(L('Play again', 'Jugar otra vez'), () => void this.start('run'), true, 'again');
    } else if (s.done === 'miss') {
      head = L('{0} in a row: back to the start', '{0} seguidos: vuelta al principio', s.count);
      lines.push(L('Your record: {0} of {1}. {2, select, states {States} other {Countries}} right {3} times in a row are skipped next time.', 'Tu récord: {0} de {1}. Los {4} acertados {3} veces seguidas se saltan la próxima vez.', st.marathon[s.deck].record, s.queue.length, s.deck, SKIP_AFTER, this.noun(s.deck)));
      add(L('Start over', 'Empezar de nuevo'), () => void this.start('marathon'), true, 'again');
    } else {
      head = L('The whole deck, no mistake! 🏆', '¡El mazo entero, sin un error! 🏆');
      lines.push(L('{0} in a row.', '{0} seguidos.', s.count));
      add(L('Play again', 'Jugar otra vez'), () => void this.start('marathon'), true, 'again');
    }
    const goal = st.goal.day === this.today() ? st.goal.n : 0;
    const res = resultCard({ stars: s.done === 'end' && s.stats.asked ? (s.stats.right / s.stats.asked >= 0.9 ? 3 : s.stats.right / s.stats.asked >= 0.6 ? 2 : 1) : undefined,
      headline: head, sub: `${pack ? '' : `🎯 ${Math.min(goal, GOAL)}/${GOAL} ${L('today', 'hoy')}${st.days.streak && st.days.last >= addDays(this.today(), -1) ? ` · 🔥 ${st.days.streak}` : ''} · `}${deckName}: ${this.counts(s.deck, s.deck === 'states' ? 'all' : 'world').mastered} ${L('mastered', 'dominados')}`, extra: lines.map((x) => h('div', { class: 'tool-hint' }, x)) });
    res.querySelector('.result-headline')?.setAttribute('data-master', 'done');
    this.card.append(res);
    add(L('Share', 'Compartir'), () => void (pack ? this.sharePack(s.deck) : this.share()), false, 'share');
    const wd = s.deck;
    if ((WORLD_DECKS as DeckId[]).includes(wd)) add(L('Your world', 'Tu mundo'), () => void this.showWorld(wd as WorldDeck), false, 'world');
    add(L('Menu', 'Menú'), () => { void this.stop(); void this.openPanel(); }, false, 'menu');
    res.append(actions);
  }

  // ---- The globe
  draw(rc: RenderCtx) {
    const s = this.s;
    if (!s || !s.q || s.done) return;
    const q = s.q, c = s.allowed.get(q.id)!, a = s.ans;
    const { ctx } = rc;
    if (q.deck === 'states') { this.drawState(rc, q, a); this.drawPlaces(rc, q, c, a); return; }
    const xd = this.ext(q.deck);
    if (xd) { xd.draw(rc, q, a); return; }
    const focus = (q.deck === 'capitals' && !q.reverse) || (q.deck === 'flags' && !q.reverse) || (q.deck === 'countries' && q.step !== 'tap') || !!a;
    if (focus) {
      rc.fillCountries(this.othersOf(q.id), rc.theme.dark ? 'rgba(4,8,16,0.55)' : 'rgba(255,255,255,0.6)');
      rc.fillCountry(q.id, a ? (a.ok ? 'rgba(46,204,113,0.5)' : 'rgba(255,196,60,0.45)') : 'rgba(255,214,90,0.42)');
      rc.strokeCountry(q.id, a && a.ok ? '#2ecc71' : '#ffc83c', 2.4);
      // A country too small to see: a ring around it.
      const shape = this.app.data.best('50m').byId.get(q.id) ?? this.app.data.best('110m').byId.get(q.id);
      const m = this.app.data.meta[q.id];
      if (m && (!shape || Math.max(shape.bbox[2] - shape.bbox[0], shape.bbox[3] - shape.bbox[1]) < 1.2)) {
        const p = rc.project(m.lx, m.ly);
        if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 16, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffc83c'; ctx.stroke(); }
      }
    }
    if (q.deck === 'countries' && q.step === 'tap' && a && !a.ok && a.given && a.given !== q.id) rc.fillCountry(a.given, 'rgba(255,107,107,0.55)');
    if (q.deck === 'capitals') this.drawPlaces(rc, q, c, a);
  }

  /** A state asked (v0.38.1): the rest of the world dimmed, its country's states outlined, it in gold (green once right);
   *  asked the other way round, outlined once answered, the state picked by mistake in red. */
  private drawState(rc: RenderCtx, q: Question, a: Answer | null) {
    const { ctx, path } = rc, dark = rc.theme.dark;
    const [a3, sid] = q.id.split('|');
    const list = this.regionsOf.get(a3) ?? [];
    rc.fillCountries(this.othersOf(a3), dark ? 'rgba(4,8,16,0.55)' : 'rgba(255,255,255,0.6)');
    const focus = !q.reverse || !!a;
    const wrong = a && !a.ok && a.given?.includes('|') ? a.given.split('|')[1] : null;
    const me = list.find((r) => r.id === sid), bad = wrong ? list.find((r) => r.id === wrong) : undefined;
    if (me && focus) { ctx.beginPath(); path(me.f as never); ctx.fillStyle = a ? (a.ok ? 'rgba(46,204,113,0.5)' : 'rgba(255,196,60,0.45)') : 'rgba(255,214,90,0.42)'; ctx.fill(); }
    if (bad) { ctx.beginPath(); path(bad.f as never); ctx.fillStyle = 'rgba(255,107,107,0.55)'; ctx.fill(); }
    ctx.beginPath();
    for (const r of list) path(r.f as never);
    ctx.strokeStyle = dark ? 'rgba(235,240,248,0.55)' : 'rgba(70,58,44,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (me && focus) { ctx.beginPath(); path(me.f as never); ctx.strokeStyle = a && a.ok ? '#2ecc71' : '#ffc83c'; ctx.lineWidth = 2.4; ctx.stroke(); }
    // Once answered, the states' names (the capital's is by its star).
    for (const [r, pr] of [[me, 2900], [bad, 2800]] as [Region | undefined, number][]) {
      if (!a || !r) continue;
      const p = rc.project(r.at[0], r.at[1]);
      if (p) rc.labels.add({ text: nm(r.n, r.es), x: p[0], y: p[1] + 18, priority: pr, size: 13, weight: 800, color: '#fff', halo: 'rgba(0,0,0,0.85)' });
    }
  }

  /** The four cities as dots with no names; once answered, their names, and the capital's star and ring. */
  private drawPlaces(rc: RenderCtx, q: Question, c: Country, a: Answer | null) {
    const s = this.s!, { ctx } = rc;
    const places: { p: Place; i: number }[] = q.reverse ? [{ p: c.cap!, i: 0 }] : q.places!.map((p, i) => ({ p, i })).filter(({ i }) => !s.hidden.includes(String(i)));
    for (const { p, i } of places) {
      const pt = rc.project(p.at[0], p.at[1]);
      if (!pt) continue;
      const isCap = i === 0;
      if (a && isCap) {
        // The capital: a pulsing ring and a gold star.
        const t = (rc.now - a.at) / 1000;
        const pulse = 10 + 6 * (0.5 + 0.5 * Math.sin(t * 5));
        ctx.beginPath(); ctx.arc(pt[0], pt[1], pulse, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,211,77,0.85)'; ctx.stroke();
        star(ctx, pt[0], pt[1], 9);
        if (t < 6) requestAnimationFrame(() => this.app.renderer.requestRender());
      } else {
        const picked = a && a.given === String(i) && !a.ok;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 6.5, 0, Math.PI * 2);
        ctx.fillStyle = picked ? '#ff6b6b' : q.reverse ? '#ffd34d' : '#ffffff'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,20,35,0.9)'; ctx.stroke();
      }
      if (a) rc.labels.add({ text: this.nm(p), x: pt[0] + 13, y: pt[1], align: 'left', priority: isCap ? 3200 : 3000, size: isCap ? 14 : 12, weight: isCap ? 800 : 650, color: isCap ? '#ffd34d' : '#fff', halo: 'rgba(0,0,0,0.85)' });
    }
  }

  private othersOf(id: string): string[] {
    let o = this.others.get(id);
    if (!o) { o = Object.keys(this.app.data.meta).filter((k) => k !== id); this.others.set(id, o); }
    return o;
  }

  // ---- Progress
  /** How many countries of a deck, in a region, are at each level. */
  counts(deck: DeckId, scope: string): Record<Level, number> & { total: number } {
    const list = this.list(deck, scope);
    const out = { new: 0, learning: 0, known: 0, mastered: 0, total: list.length };
    for (const c of list) out[levelOf(deck, c.id)]++;
    return out;
  }

  private levelBar(c: Record<Level, number> & { total: number }) {
    const seg = (l: Level) => h('span', { class: `mw-seg mw-${l}`, style: `width:${c.total ? (100 * c[l]) / c.total : 0}%` });
    return h('div', { class: 'mw-levels', role: 'img', 'aria-label': (['mastered', 'known', 'learning', 'new'] as Level[]).map((l) => `${c[l]} ${tx(LEVEL_TEXT[l])}`).join(', ') }, seg('mastered'), seg('known'), seg('learning'));
  }

  /** Turns Your world on, showing a deck. */
  async showWorld(deck: WorldDeck | 'all') {
    if (this.s) await this.stop();
    this.shell.sheet.close();
    if (!this.app.layers.some((l) => l.def.id === WORLD_ID)) await this.app.activate(WORLD_ID, { options: { deck } });
    else this.app.setOption(WORLD_ID, 'deck', deck);
    this.app.resetView();
  }

  // ---- The panel (v0.63.0: two pages)
  // The decks to choose from: Mundora's, and each add-on pack's in a group of its own that folds. Then the chosen deck's
  // page, in the order it is used: what to practise (a region, a country), the ways to play, the progress, and the
  // settings folded away. Before, all eight decks, the add-ons' decks and every option were one long page, and the
  // options under the add-ons' decks were not always the deck's.
  /** The page shown: the decks the first time, then the deck last chosen. */
  private page: 'decks' | 'deck' | null = null;

  async openPanel() {
    const data = await this.load();
    // An add-on's deck chosen: its pack, read from the device's storage at the start.
    if (isPackDeck(master().settings.deck)) await this.packs?.addons.whenReady();
    this.page ??= Object.values(master().cards).some((cs) => Object.values(cs ?? {}).some((c) => c?.seen)) ? 'deck' : 'decks';
    if (this.page === 'deck') await this.prepare(this.deckOf());
    if (!data) { this.shell.toast(L('Master the world needs its data; check your connection.', 'Domina el mundo necesita sus datos; revisa tu conexión.')); return; }
    const root = h('div', { class: 'mw-panel' });
    const draw = () => { clear(root); root.dataset.page = this.page ?? 'decks'; root.append(...(this.page === 'decks' ? this.deckList(draw) : this.deckPage(draw))); };
    draw();
    this.panelOn = { root, draw };
    this.shell.openPanel('master', L('Master the world', 'Domina el mundo'), root);
    this.warmFlags();
  }

  /** What a deck's page needs first: State capitals' counts (their names and outlines wait for a game), a newer
   *  deck's or an add-on's cards. */
  private async prepare(deck: DeckId) {
    if (deck === 'states') await this.loadStates();
    if (isExtra(deck) || isPackDeck(deck)) await this.loadExtra(deck);
  }
  /** Goes to a page of the panel, at its top. */
  private goTo(page: 'decks' | 'deck', redraw: () => void) {
    this.page = page;
    redraw();
    const body = this.panelOn?.root.closest('.sheet-body');
    if (body) body.scrollTop = 0;
  }
  /** A deck chosen in the list: its page. */
  private pickDeck(deck: DeckId, redraw: () => void) {
    master().settings.deck = deck;
    saveMaster();
    void this.prepare(deck).then(() => this.goTo('deck', redraw));
  }

  private warmed = false;
  /** Fetches every flag of the deck once, a few at a time, so the flags deck works offline (the flags are kept once
   *  fetched). */
  private warmFlags() {
    if (this.warmed || !this.data || !navigator.onLine) return;
    this.warmed = true;
    const urls = this.data.countries.map((c) => this.flag(c.id));
    const go = async () => { for (let u = urls.shift(); u; u = urls.shift()) { try { await fetch(u); } catch { /* offline: later */ } } };
    setTimeout(() => { for (let k = 0; k < 3; k++) void go(); }, 3000);
  }

  /** Today: the goal ring and the streak (every deck counts). */
  private todayRow(): HTMLElement {
    const st = master(), today = this.today();
    const n = st.goal.day === today ? Math.min(st.goal.n, GOAL) : 0;
    const live = st.days.last >= addDays(today, -1) ? st.days.streak : 0;
    const ring = h('span', { class: 'mw-ring', 'aria-hidden': 'true' });
    const C = 2 * Math.PI * 22;
    ring.innerHTML = `<svg viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="22" fill="none" stroke="var(--line-strong)" stroke-width="6"/><circle cx="26" cy="26" r="22" fill="none" stroke="${n >= GOAL ? '#27ae60' : 'var(--accent)'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${((C * n) / GOAL).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 26 26)"/></svg><b>${n >= GOAL ? '✓' : n}</b>`;
    return h('div', { class: 'mw-today', 'data-master': 'today' }, ring,
      h('div', { class: 'mw-today-text' },
        h('strong', null, n >= GOAL ? L('Daily goal reached 🎯', 'Meta diaria cumplida 🎯') : L('Today: {0} of {1} answers', 'Hoy: {0} de {1} respuestas', n, GOAL)),
        h('span', null, live ? `🔥 ${L('{0, plural, one {# day} other {# days}} in a row', '{0, plural, one {# día seguido} other {# días seguidos}}', live)}${st.days.best > live ? ` · ${L('best', 'récord')} ${st.days.best}` : ''}` : L('Reach the goal to start a streak (it keeps the Daily challenge’s too).', 'Cumple la meta para empezar una racha (también cuenta para el Reto del día).'))));
  }

  /** One deck in the list: its icon, name and what it asks, how far along it is; the deck chosen is marked. */
  private deckCard(id: DeckId, ic: string, name: string, lines: string[], tag: HTMLElement | null, redraw: () => void, attrs: Record<string, string>): HTMLElement {
    const on = id === this.deckOf();
    const b = h('button', { type: 'button', class: `mode-card mw-deck-card${on ? ' on' : ''}`, 'aria-pressed': String(on), ...attrs },
      h('span', { class: 'mode-icon' }, ic),
      h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, name, tag), ...lines.filter(Boolean).map((l) => h('span', { class: 'mode-desc' }, l))),
      icon(ChevronRight, 18, 'ic mw-deck-go'));
    b.addEventListener('click', () => this.pickDeck(id, redraw));
    return b;
  }
  /** How far along one of Mundora's decks is: mastered, and due today (once begun). */
  private begun(deck: DeckId): string {
    const cards = master().cards[deck] ?? {}, today = this.today();
    let seen = 0, done = 0, due = 0;
    for (const [id, c] of Object.entries(cards)) {
      if (!c?.seen) continue;
      seen++;
      if (levelOf(deck, id) === 'mastered') done++;
      if (c.due <= today) due++;
    }
    if (!seen) return '';
    return [L('{0} mastered', '{0} dominados', done), due ? L('{0} due today', '{0} para hoy', due) : ''].filter(Boolean).join(' · ');
  }

  /** The first page: the decks. */
  private deckList(redraw: () => void): HTMLElement[] {
    const out: HTMLElement[] = [this.todayRow()];
    const mine = h('div', { class: 'mode-list', 'data-master': 'decks' },
      ...ALL_DECKS.map((d) => { const t = DECK_TEXT[d]; return this.deckCard(d, t.icon, this.nm(t), [tx(DECK_DESC[d]), this.begun(d)], null, redraw, { 'data-master-deck': d }); }));
    const packs = this.packGroups(redraw);
    if (packs.length) out.push(mundoraFold('master', [mine], L('{0, plural, one {# deck} other {# decks}}', '{0, plural, one {# mazo} other {# mazos}}', ALL_DECKS.length)), ...packs);
    else out.push(h('h3', { class: 'sec-title' }, L('Choose a deck', 'Elige un mazo')), mine);
    // Share, and the other quizzes.
    const share = h('button', { type: 'button', class: 'pill sm', 'data-master': 'share' }, icon(Share2, 15), L('Share your progress', 'Compartir tu progreso'));
    share.addEventListener('click', () => void this.share());
    const quiz = h('button', { type: 'button', class: 'pill sm' }, icon(MapIcon, 15), L('More quizzes', 'Más concursos'));
    quiz.addEventListener('click', () => this.openQuiz?.());
    out.push(h('div', { class: 'hop-actions mw-foot' }, share, ...(this.openQuiz ? [quiz] : [])));
    return out;
  }

  /** The add-ons' decks (v0.58.0): each pack's in a group of its own (v0.63.0), with its pack's icon, name and Custom
   *  mark, each deck with its cards mastered. The pack of the deck chosen starts open. */
  private packGroups(redraw: () => void): HTMLElement[] {
    const byPack = new Map<string, { live: Live; decks: ReturnType<PackDecks['list']> }>();
    for (const p of this.packs?.list() ?? []) {
      // (A deck none of whose items has what it shows has nothing to play.)
      if (!this.packs!.mastered(p.live.id, p.deck.id).total) continue;
      const e = byPack.get(p.live.id) ?? { live: p.live, decks: [] };
      e.decks.push(p);
      byPack.set(p.live.id, e);
    }
    const cur = this.deckOf();
    return [...byPack.values()].map(({ live, decks }) => {
      const body: HTMLElement[] = [];
      let last = '';
      for (const p of decks) {
        // A group's heading (v0.59.0) where the pack's decks change group.
        const g = ptx(p.deck.group);
        if (g && g !== last) body.push(groupHead(g));
        last = g;
        const n = this.packs!.mastered(live.id, p.deck.id);
        body.push(this.deckCard(p.id, p.deck.icon ?? live.pack.icon ?? '🧩', ptx(p.deck.name), [ptx(p.deck.desc), L('{0} of {1} mastered', '{0} de {1} dominadas', n.mastered, n.total)], null, redraw, { 'data-master-pack': p.id }));
      }
      const name = ptx(live.pack.name);
      return packFold('master', { id: live.id, name, icon: live.pack.icon }, byPack.size, [h('div', { class: 'mode-list mw-packs', 'data-master': 'packs' }, ...body)],
        L('{0, plural, one {# deck} other {# decks}}', '{0, plural, one {# mazo} other {# mazos}}', decks.length), { open: decks.some((p) => p.id === cur) });
    });
  }

  /** The second page: the deck chosen, in the order it is used. */
  private deckPage(redraw: () => void): HTMLElement[] {
    const st = master(), set = st.settings, deck = this.deckOf(), today = this.today();
    const pack = isPackDeck(deck), states = deck === 'states', world = (WORLD_DECKS as DeckId[]).includes(deck);
    if (pack) ensureDeck(deck);
    const save = () => { saveMaster(); redraw(); };
    const out: HTMLElement[] = [];
    // The way back to the decks, and the deck: its name and what it asks.
    const back = h('button', { type: 'button', class: 'pill sm mw-back', 'data-master': 'all-decks' }, icon(ChevronLeft, 16), L('All decks', 'Todos los mazos'));
    back.addEventListener('click', () => this.goTo('decks', redraw));
    const t = this.deckText(deck);
    out.push(back, h('h3', { class: 'mw-deck-title', 'data-master': 'deck-title' }, h('span', { class: 'mw-deck-icon', 'aria-hidden': 'true' }, t.icon), h('span', null, t.name), pack ? customTag(t.pack) : null));
    if (states) out.push(h('p', { class: 'tool-hint', 'data-master': 'states-hint' }, L('The capitals of the states, provinces and regions of twelve countries, one country at a time or all together.', 'Las capitales de los estados, provincias y regiones de doce países, de uno en uno o todos juntos.')));
    // v0.39.0: what each new deck asks.
    const XHINT: Partial<Record<DeckId, { en: string; es: string }>> = {
      outlines: { en: 'A country\'s shape alone: which country? Then find it on a map with no names.', es: 'La silueta de un país, sola: ¿cuál es? Luego encuéntralo en un mapa sin nombres.' },
      cities: { en: 'The 250 best-known cities on a map with no names: which city is this dot? Then tap it among its neighbours.', es: 'Las 250 ciudades más conocidas en un mapa sin nombres: ¿qué ciudad es este punto? Luego tócala entre sus vecinas.' },
      landmarks: { en: '300 World Heritage sites, each with its picture: in which country is it?', es: '300 sitios del Patrimonio de la Humanidad, cada uno con su imagen: ¿en qué país está?' },
      nature: { en: 'The best-known rivers, lakes, mountain ranges, deserts, peaks, oceans and seas, drawn on the map: which is it?', es: 'Los ríos, lagos, cordilleras, desiertos, montañas, océanos y mares más conocidos, dibujados en el mapa: ¿cuál es?' },
    };
    const xh = pack ? ptx(this.packs?.info(deck)?.deck.desc) : tx(XHINT[deck]);
    if (xh) out.push(h('p', { class: 'tool-hint', 'data-master': 'deck-hint' }, xh));

    // What to practise: the region (for State capitals, the country), the harder set, the territories.
    const practise: HTMLElement[] = [];
    if (states) {
      const sel = h('select', { class: 'select mw-select', 'aria-label': L('Country', 'País'), 'data-master': 'sscope' }) as HTMLSelectElement;
      sel.append(h('option', { value: 'all', selected: set.sscope === 'all' }, L('All twelve countries', 'Los doce países')));
      for (const a3 of WITH_FACTS) sel.append(h('option', { value: a3, selected: set.sscope === a3 }, `${flagEmoji(this.app.data.meta[a3]?.a2)} ${this.cname(a3)}`));
      sel.addEventListener('change', () => { set.sscope = sel.value; save(); });
      practise.push(h('label', { class: 'mw-field' }, h('span', null, L('Country', 'País')), sel));
    } else if (!pack) {
      const chips = h('div', { class: 'chip-row', 'data-master': 'scope' });
      for (const sc of SCOPES) {
        const b = h('button', { type: 'button', class: `chip${set.scope === sc ? ' on' : ''}`, 'data-scope': sc }, tx(SCOPE_TEXT[sc]));
        b.addEventListener('click', () => { set.scope = sc; save(); });
        chips.append(b);
      }
      practise.push(h('div', { class: 'mw-field' }, h('span', null, L('Region', 'Región')), chips));
    }
    // v0.39.1: hard mode, the wider set (the cards are the same: what is known stays known).
    if (deck === 'cities' || deck === 'landmarks') {
      const label = deck === 'cities'
        ? L('Hard: every city of a million people or more', 'Difícil: todas las ciudades de un millón de habitantes o más')
        : L('Hard: every World Heritage site with a picture', 'Difícil: todos los sitios del Patrimonio de la Humanidad con imagen');
      practise.push(h('div', { class: 'mw-row', 'data-master': 'hard' }, toggle(this.hardOf(deck), (v) => { set.hard = { ...set.hard, [deck]: v }; saveMaster(); void this.loadExtra(deck).then(redraw); }, label)));
    }
    if (world || deck === 'outlines') practise.push(h('div', { class: 'mw-row', 'data-master': 'territories' }, toggle(set.territories, (v) => { set.territories = v; save(); }, L('Add territories (Greenland, Puerto Rico, Hong Kong…)', 'Añadir territorios (Groenlandia, Puerto Rico, Hong Kong…)'))));
    if (practise.length) out.push(h('h3', { class: 'sec-title' }, L('What to practise', 'Qué practicar')), ...practise);

    // The ways to play.
    const ids = this.list(deck, this.scopeOf(deck)).map((c) => c.id);
    const lq = learnQueue(ids, st.cards[deck], today);
    const mode = (m: Mode, desc: string) => {
      const b = h('button', { type: 'button', class: 'mode-card', 'data-master': `mode-${m}` }, h('span', { class: 'mode-icon' }, MODE_TEXT[m].icon),
        h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, this.nm(MODE_TEXT[m])), h('span', { class: 'mode-desc' }, desc)));
      b.addEventListener('click', () => void this.start(m));
      return b;
    };
    const mar = st.marathon[deck];
    const left = marathonList(ids, mar.inRow).length;
    out.push(h('h3', { class: 'sec-title' }, L('Play', 'Jugar')), h('div', { class: 'mode-list' },
      mode('learn', lq.queue.length ? L('{0} due today · {1} new. Each comes back just before you would forget it; right on 3 different days and it is mastered.', '{0} para hoy · {1} nuevos. Cada uno vuelve justo antes de que lo olvides; bien en 3 días distintos y queda dominado.', lq.due.length, lq.fresh.length) : L('Nothing due today: practise the shakiest ones.', 'Nada para hoy: practica los menos seguros.')),
      mode('run', L('Three hearts, a combo, a power-up every 10 in a row · best {0}', 'Tres corazones, un combo y un poder cada 10 seguidos · récord {0}', fmtNumber(st.runs[deck].best))),
      mode('marathon', `${L('All {0} in a row; a miss starts over · record {1}', 'Los {0} seguidos; un error y vuelta a empezar · récord {1}', left, mar.record)}${left < ids.length ? ` · ${L('{0} skipped (right {1} times running)', '{0} saltados (bien {1} veces seguidas)', ids.length - left, SKIP_AFTER)}` : ''}`)));

    // The progress: today's goal, the deck's, each continent's (for State capitals, each country's); Your world.
    const all = this.counts(deck, states ? 'all' : 'world');
    out.push(h('h3', { class: 'sec-title' }, L('Your progress', 'Tu progreso')), this.todayRow(),
      h('div', { class: 'mw-progress', 'data-master': 'progress' }, this.levelBar(all),
        h('div', { class: 'mw-legend' }, ...(['mastered', 'known', 'learning', 'new'] as Level[]).map((l) => h('span', null, h('i', { class: `mw-dot mw-${l}` }), `${all[l]} ${tx(LEVEL_TEXT[l])}`)))));
    const conts = h('div', { class: 'mw-conts' });
    // (An add-on's cards have no continent.)
    const rows: [string, string][] = pack ? [] : states ? WITH_FACTS.map((a3) => [a3, this.cname(a3)]) : SCOPES.filter((x) => x !== 'world').map((sc) => [sc, tx(SCOPE_TEXT[sc])]);
    for (const [sc, label] of rows) {
      const c = this.counts(deck, sc);
      if (!c.total) continue;
      conts.append(h('div', { class: 'mw-cont', 'data-scope': sc }, h('span', { class: 'mw-cont-name' }, label), this.levelBar(c), h('span', { class: 'mw-cont-n' }, `${c.mastered}/${c.total}`)));
    }
    if (conts.childElementCount) out.push(conts);
    // Your world (the decks of countries): each country coloured on the map.
    if (world) {
      const on = this.app.layers.some((l) => l.def.id === WORLD_ID);
      out.push(h('div', { class: 'mw-row', 'data-master': 'your-world' }, toggle(on, (v) => { if (v) void this.showWorld(deck as WorldDeck); else { this.app.deactivate(WORLD_ID); redraw(); } }, L('Your world: each country coloured by how well you know it', 'Tu mundo: cada país coloreado según lo bien que lo conoces'))));
    }

    // The settings, folded away: the order new cards come in, the pace, typing, sounds, the deck's reminder.
    const order = h('select', { class: 'select mw-select', 'aria-label': L('Order', 'Orden'), 'data-master': 'order' }) as HTMLSelectElement;
    for (const o of ORDERS) order.append(h('option', { value: o, selected: set.order === o }, states && o === 'continent' ? L('Country by country', 'País por país') : tx(ORDER_TEXT[o])));
    order.addEventListener('change', () => { set.order = order.value as Order; save(); });
    const other = (isExtra(deck) && deck !== 'outlines') || pack;
    // Its reminder (v0.37.1): one switch per deck.
    const rb = pack ? null : bell(`master:${deck}`);
    out.push(fold({ id: 'master:settings', icon: '⚙️', title: L('Settings', 'Ajustes'), sub: L('Order, pace, typing, sounds and reminder', 'Orden, ritmo, escritura, sonidos y recordatorio'), open: false, body: [
      h('label', { class: 'mw-field' }, h('span', null, states ? L('New states come in this order', 'Los estados nuevos llegan en este orden') : other ? L('New cards come in this order', 'Las tarjetas nuevas llegan en este orden') : L('New countries come in this order', 'Los países nuevos llegan en este orden')), order),
      h('div', { class: 'mw-field' }, h('span', null, L('Pace after an answer', 'Ritmo tras responder')), segmented(set.speed, (['fast', 'normal', 'slow'] as Speed[]).map((v) => ({ value: v, label: tx(SPEED_TEXT[v]) })), (v) => { set.speed = v; saveMaster(); })),
      h('div', { class: 'mw-row' }, toggle(set.typing, (v) => { set.typing = v; saveMaster(); }, states ? L('Type the answer once a state is well known', 'Escribir la respuesta cuando un estado ya se conoce bien') : other ? L('Type the answer once it is well known', 'Escribir la respuesta cuando ya se conoce bien') : L('Type the answer once a country is well known', 'Escribir la respuesta cuando un país ya se conoce bien'))),
      h('div', { class: 'mw-row' }, toggle(set.sound, (v) => { set.sound = v; saveMaster(); }, L('Sounds and buzz', 'Sonidos y vibración'))),
      rb,
    ] }));

    // Share, and the other quizzes; where the deck comes from.
    const share = h('button', { type: 'button', class: 'pill sm', 'data-master': 'share' }, icon(Share2, 15), L('Share your progress', 'Compartir tu progreso'));
    share.addEventListener('click', () => void (pack ? this.sharePack(deck) : this.share()));
    const quiz = h('button', { type: 'button', class: 'pill sm' }, icon(MapIcon, 15), L('More quizzes', 'Más concursos'));
    quiz.addEventListener('click', () => this.openQuiz?.());
    out.push(h('div', { class: 'hop-actions mw-foot' }, share, ...(this.openQuiz ? [quiz] : [])),
      h('p', { class: 'tool-hint' }, pack
        ? L('A deck of the add-on “{0}”. Its answers don’t count toward the daily goal.', 'Un mazo del complemento «{0}». Sus respuestas no cuentan para la meta diaria.', this.deckText(deck).pack ?? '')
        : isExtra(deck) && deck !== 'outlines'
        ? tx(({ cities: { en: 'The travel guide\'s cities, the best known by how many Wikipedias write about them, a share for each continent.', es: 'Las ciudades de la guía de viaje, las más conocidas según cuántas Wikipedias escriben de ellas, una parte para cada continente.' }, landmarks: { en: 'UNESCO\'s World Heritage List, the best known with a picture (Wikimedia Commons; each picture\'s author and licence are shown with the answer).', es: 'La lista del Patrimonio de la Humanidad de la UNESCO, los más conocidos con imagen (Wikimedia Commons; con la respuesta se muestran el autor y la licencia de cada imagen).' }, nature: { en: 'Rivers, lakes, ranges, deserts and peaks from Natural Earth; oceans, seas, gulfs, bays, straits and channels from its marine areas.', es: 'Ríos, lagos, cordilleras, desiertos y montañas de Natural Earth; océanos, mares, golfos, bahías, estrechos y canales de sus áreas marinas.' } })[deck as 'cities' | 'landmarks' | 'nature'])
        : states
        ? L('Mexico, the United States, Brazil, Argentina, Colombia, Chile, Peru, Spain, Canada, Australia, Germany and India. A state that is a city of its own (Mexico City, Berlin…) has no capital to ask; where a capital is shared or moves with the seasons, it is explained.', 'México, Estados Unidos, Brasil, Argentina, Colombia, Chile, Perú, España, Canadá, Australia, Alemania y la India. Un estado que es una ciudad en sí mismo (Ciudad de México, Berlín…) no tiene capital que preguntar; si una capital se comparte o cambia con las estaciones, se explica.')
        : L('The 193 UN members plus Vatican City and Palestine. Where a country has two seats of government, the official capital is the answer and the other is explained.', 'Los 193 miembros de la ONU más Ciudad del Vaticano y Palestina. Si un país tiene dos sedes de gobierno, la respuesta es la capital oficial y se explica la otra.')));
    return out;
  }

  // ---- Sharing
  /** An add-on's deck: its progress in words (the picture is the app's decks'). */
  private async sharePack(deck: DeckId) {
    const t = this.deckText(deck), c = this.counts(deck, 'world');
    await shareText(this.shell, `🌍 ${L('Master the world', 'Domina el mundo')}\n${t.icon} ${t.name} (${t.pack ?? ''}): ${c.mastered}/${c.total} ${bar(c)}\n${location.origin}${location.pathname}`);
  }

  /** A picture of your progress (or its words, where pictures can't be shared). */
  async share() {
    await this.load();
    const st = master();
    // The three decks of the world, and State capitals once begun.
    // The three decks of the world, and the others once begun.
    const begun = (d: DeckId) => Object.values(st.cards[d] ?? {}).some((c) => c?.seen);
    if (begun('states')) await this.loadStates();
    const more = ALL_DECKS.filter((d) => !(DECKS as DeckId[]).includes(d) && begun(d));
    for (const d of more) if (isExtra(d)) await this.loadExtra(d);
    const rows = [...(DECKS as DeckId[]), ...more].map((d) => ({ d, c: this.counts(d, d === 'states' ? 'all' : 'world') }));
    const live = st.days.last >= addDays(this.today(), -1) ? st.days.streak : 0;
    const text = `🌍 ${L('Master the world', 'Domina el mundo')}\n${rows.map(({ d, c }) => `${DECK_TEXT[d].icon} ${this.nm(DECK_TEXT[d])}: ${c.mastered}/${c.total} ${bar(c)}`).join('\n')}${live ? `\n🔥 ${L('{0, plural, one {# day} other {# days}} in a row', '{0, plural, one {# día seguido} other {# días seguidos}}', live)}` : ''}\n${location.origin}${location.pathname}`;
    const blob = await this.picture(rows, live).catch(() => null);
    const file = blob ? new File([blob], 'master-the-world.png', { type: 'image/png' }) : null;
    try {
      if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    await shareText(this.shell, text);
  }

  private async picture(rows: { d: DeckId; c: Record<Level, number> & { total: number } }[], live: number): Promise<Blob | null> {
    const W = 1080, H = 1080;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    if (!g) return null;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1d33'); bg.addColorStop(1, '#14425f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    g.font = '800 72px system-ui, sans-serif';
    g.fillText(`🌍 ${L('Master the world', 'Domina el mundo')}`, 80, 170);
    g.font = '500 34px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillText(new Date().toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric' }), 80, 230);
    // Up to eight rows between the date and the streak.
    const gap = Math.min(190, 600 / rows.length), big = Math.round(Math.min(46, gap * 0.42)), bh = Math.round(Math.min(34, gap * 0.22));
    rows.forEach(({ d, c }, i) => {
      const y = 320 + big + i * gap;
      g.fillStyle = '#fff'; g.font = `700 ${big}px system-ui, sans-serif`;
      g.fillText(`${DECK_TEXT[d].icon} ${this.nm(DECK_TEXT[d])}`, 80, y);
      g.font = `600 ${Math.round(big * 0.87)}px system-ui, sans-serif`; g.textAlign = 'right';
      g.fillText(`${c.mastered} / ${c.total}`, W - 80, y); g.textAlign = 'left';
      const x0 = 80, w = W - 160, by = y + Math.round(big * 0.55);
      g.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(g, x0, by, w, bh, bh / 2); g.fill();
      let x = x0;
      for (const l of ['mastered', 'known', 'learning'] as Level[]) {
        const ww = c.total ? (w * c[l]) / c.total : 0;
        if (ww <= 0) continue;
        g.save(); roundRect(g, x0, by, w, bh, bh / 2); g.clip();
        g.fillStyle = LEVEL_COLORS[l]; g.fillRect(x, by, ww, bh); g.restore();
        x += ww;
      }
    });
    g.fillStyle = '#fff'; g.font = '700 44px system-ui, sans-serif';
    if (live) g.fillText(`🔥 ${L('{0, plural, one {# day} other {# days}} in a row', '{0, plural, one {# día seguido} other {# días seguidos}}', live)}`, 80, 960);
    g.font = '500 30px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.7)'; g.textAlign = 'right';
    g.fillText('Mundora', W - 80, 1010);
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }

  // ---- Other games' answers (Fill the map, v0.35.0)
  /** An answer from another game: toward the daily goal, and graded in a deck when it asks what a deck does. */
  async external(deck: DeckId | null, id: string, ok: boolean): Promise<Badge[]> {
    await this.load();
    if (deck === 'states') await this.loadStates();
    const st = master(), badges: Badge[] = [];
    if (deck && (deck === 'states' ? this.sById.has(id) : this.data?.countries.some((c) => c.id === id))) {
      const g = grade(st.cards[deck][id], ok, this.today());
      st.cards[deck][id] = g.card;
      if (g.comeback) { st.comebacks++; badges.push(...recordMaster({ days: st.days.best, comebacks: st.comebacks })); }
      if (g.mastered) badges.push(...this.feats(deck, id));
    }
    badges.push(...this.tally());
    saveMaster();
    refreshYourWorld(this.app);
    return badges;
  }

  // ---- The Daily challenge's review question (learn.ts)
  /** One capital due for review today, with three neighbours' capitals to pick from; null when none is due. */
  async reviewQuestion(r: () => number = Math.random): Promise<{ id: string; options: string[] } | null> {
    const data = await this.load();
    if (!data) return null;
    const st = master(), today = this.today();
    const list = inScope(data, 'capitals', 'world', st.settings.territories);
    const due = list.filter((c) => { const k = st.cards.capitals[c.id]; return !!k?.seen && k.due <= today; });
    if (!due.length) return null;
    const c = due.sort((a, b) => st.cards.capitals[a.id]!.due.localeCompare(st.cards.capitals[b.id]!.due))[0];
    const allowed = new Map(list.map((x) => [x.id, x]));
    return { id: c.id, options: shuffle([c.id, ...neighbours(c, allowed, 3, r)], r) };
  }
  /** The review question answered: graded into Master the world. */
  review(id: string, ok: boolean) {
    const st = master();
    const g = grade(st.cards.capitals[id], ok, this.today());
    st.cards.capitals[id] = g.card;
    if (g.comeback) { st.comebacks++; recordMaster({ days: st.days.best, comebacks: st.comebacks }); }
    const badges = [...(g.mastered && this.data ? this.feats('capitals', id) : []), ...this.tally()];
    saveMaster();
    refreshYourWorld(this.app);
    return badges;
  }
}

/** How far apart some points are, in degrees (the largest gap). */
function spread(points: [number, number][]): number {
  let m = 0;
  for (const a of points) for (const b of points) {
    const r = Math.PI / 180;
    const s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
    m = Math.max(m, (2 * Math.asin(Math.min(1, Math.sqrt(s))) * 180) / Math.PI);
  }
  return m;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd34d'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#5a3d00'; ctx.stroke();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Ten squares: mastered, known, learning, still to meet. */
function bar(c: Record<Level, number> & { total: number }): string {
  if (!c.total) return '';
  const k = (n: number) => Math.round((10 * n) / c.total);
  const m = k(c.mastered), kn = k(c.known), le = Math.min(10 - m - kn, k(c.learning));
  return '🟩'.repeat(m) + '🟨'.repeat(kn) + '🟧'.repeat(Math.max(0, le)) + '⬜'.repeat(Math.max(0, 10 - m - kn - Math.max(0, le)));
}

