// Languages through time (v0.108.0), Explore → Languages through time: what people spoke around the world at any
// date from 500 BC, at home, at court and in writing, with a slider and a player; what any place spoke and who lived there; and each language on the map, with its words and a line written in it at each of its ages. The map is the
// filter "Languages through time" (layer.ts), at the Time machine's date: while the panel is open its slider takes the place
// of the Time machine's bar.
import { ChevronLeft, ChevronRight, MessagesSquare, Pause, Play } from 'lucide';
import { geoDistance } from 'd3-geo';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { TimeMachine } from '../then/machine';
import type { CardHandle } from '../ui/card';
import { h, icon, segmented, englishNote, add } from '../ui/dom';
import { areaChart, pair, type Areas, type Scale } from '../ui/areas';
import { L, Lc, tx } from '../app/i18n';
import { loadJSON } from '../data/store';
import { spread } from '../data/spread';
import { dateText, dateTitle } from '../then/filters';
import { searchTongues } from './search';
import { LAYER, areaOf, hooks, middle, pickedOf, tapZone, tonguesLayer, viewOf } from './layer';
import { article, type Article } from './page';
import { lineOf } from './steps';
import { family, familyTree, treeView, treeViews, type Tree } from './tree';
import { setShow } from './trip-map';
import { borrowed, wordPage, wordsTab, type WordHost, type WordId, type WordPage } from './words';
import {
  FIRST, LAST, branches, byLanguage, dialectIn, heardAt, homeAt, isDialect, langColor, langName, hasPage, language, languages, branchName, branchColor, lifeOf, lived, loadNotes, loadPage, loadTongues, loadTrips, textOf, tripOf, notesOf, percent, ranked, ready, rolled, saidAt, saidIn, stepAt, t5, wordList, yearNow, zone, zoneName, zones, type Said, type T2, type View, grown, partAt, partInView, partOfZone, parts,
} from './data';
import { look, partName } from './parts';

const SHEET = 'tongues';
type Tab = 'time' | 'langs' | 'tree' | 'words';
/** Years between two steps of the slider, and of the player. */
const STEP = 10, LEAP = 20, TICK = 260;
/** The dates a place's chart is drawn at. */
const YEARS = Array.from({ length: Math.floor((LAST - FIRST) / 20) + 1 }, (_, i) => FIRST + i * 20);
const SCALE: Scale = { years: YEARS, ticks: [FIRST, LAST, 1000, 1, 1500, 500], last: LAST };
/** How far apart two places are, in degrees. */
const apart = (a: [number, number], b: [number, number]) => (geoDistance(a, b) * 180) / Math.PI;
interface Moment { y: number; part?: string; at: [number, number]; zoom?: number; view?: View; icon: string; t: T2; x: T2 }
/** What a place spoke at the date: `update` moves it to a new one. */
interface PlaceView { id: string; parts: () => HTMLElement[]; update: () => void }

export class Tongues {
  private body: HTMLElement | null = null;
  private tab: Tab = 'time';
  private lang: string | null = null;
  /** The word's journey or the old text being read. */
  private word: WordId | null = null;
  private wordAt: WordPage | null = null;
  private place: string | null = null;
  /** The part of the world the date's moments and languages are told for. */
  private part = 'europe';
  /** Which family's tree is shown. */
  private half = 'italic';
  private article: Article | null = null;
  private kin: Tree | null = null;
  private moments: Moment[] = [];
  private timer = 0;
  private insetSet = false;
  private ui: { date?: HTMLElement; range?: HTMLInputElement; play?: HTMLElement; now?: HTMLElement; heard?: HTMLElement; place?: HTMLElement; view?: PlaceView; page?: () => void; seg?: HTMLElement } = {};
  /** The place's card over the map, while it is open: it follows the date. */
  private card: { view: PlaceView; handle: CardHandle } | null = null;
  /** Tests read this. */
  get info() {
    const y = yearNow(), id = this.place;
    return { open: this.isOpen, tab: this.tab, lang: this.lang, word: this.word, step: this.wordAt?.steps.step() ?? this.article?.step() ?? null, place: id, playing: !!this.timer, year: y, card: this.card?.handle.shown ? this.card.view.id : null,
      home: id && ready() ? ranked(byLanguage(homeAt(id, y))) : null, court: id && ready() ? stepAt(id, 'court', y) : null, written: id && ready() ? stepAt(id, 'written', y) : null };
  }

  /** Starts the words quiz (features.ts). */
  quiz: (() => void) | null = null;

  constructor(private app: App, private shell: Shell, private then: TimeMachine) {
    app.register([tonguesLayer]);
    grown.then = () => this.update();
    hooks.open = (l) => void this.open(l);
    hooks.place = (id) => { if (this.isOpen) this.setPlace(id); else this.showCard(id); };
    hooks.step = (i) => this.wordAt?.steps.go(i);
    hooks.mark = () => (this.isOpen ? this.place : this.card?.handle.shown ? this.card.view.id : null);
    shell.addMenu({ id: SHEET, icon: MessagesSquare, label: () => L('Languages through time', 'Las lenguas en el tiempo'), order: 11.6, group: 'explore', onClick: () => void this.open() });
    // While the panel is open a tap on the map is a place to look at.
    shell.tapHandlers.unshift((_x, _y, g) => this.isOpen && !app.mode && !!g && app.isActive(LAYER) && tapZone(g[0], g[1]));
    app.on('when', () => { this.followCard(); this.update(); });
    app.on('lang', () => { if (this.isOpen) { shell.sheet.setTitle(L('Languages through time', 'Las lenguas en el tiempo')); this.render(); } });
    app.on('mode', (m) => { if (m) { this.stop(); this.close(); } });
    document.addEventListener('sheet-resized', () => { if (this.shell.sheet.isOpen(SHEET)) this.inset(true); });
    shell.search.extra.push((_q, score) => {
      const [lon, lat] = app.renderer.view.center(), name = L('Languages through time', 'Las lenguas en el tiempo');
      const s0 = Math.max(...[name, L('History of languages', 'Historia de las lenguas'), L('Dead languages', 'Lenguas muertas'), L('Dialects', 'Dialectos')].map(score));
      return [
        ...(s0 > 0 ? [{ kind: 'place' as const, lon, lat, label: name, sub: L('What people spoke at any date: at home, at court and in writing', 'Lo que se hablaba en cualquier fecha: en casa, en la corte y por escrito'), icon: '🗣️', score: s0 + 8, pick: () => void this.open() }] : []),
        ...([['italic', L('Romance languages', 'Lenguas romances'), L('Latin', 'Latín')], ['germanic', L('Germanic languages', 'Lenguas germánicas'), ''], ['slavic', L('Slavic languages', 'Lenguas eslavas'), ''], ['afroasiatic', L('Semitic languages', 'Lenguas semíticas'), ''], ['bantu', L('Bantu languages', 'Lenguas bantúes'), ''], ['indo-iranian', L('Iranian and Indo-Aryan languages', 'Lenguas iranias e indoarias'), L('Sanskrit', 'Sánscrito')], ['dravidian', L('Dravidian languages', 'Lenguas drávidas'), ''], ['turkic', L('Turkic languages', 'Lenguas túrquicas'), ''], ['sino-tibetan', L('Chinese and Tibeto-Burman languages', 'Lenguas chinas y tibetano-birmanas'), L('Chinese', 'Chino')], ['austronesian', L('Austronesian languages', 'Lenguas austronesias'), L('Malay', 'Malayo')]] as const).flatMap(([b, n, m]) => {
          const v = Math.max(score(n), score(L('Family tree of the languages', 'Árbol de las lenguas')) - 2, m ? score(m) - 20 : 0);
          return v >= 45 ? [{ kind: 'place' as const, lon, lat, label: n, sub: L('Their family tree, growing with the date', 'Su árbol familiar, que crece con la fecha'), icon: '🌳', score: v + 6, tag: `🗣️ ${name}`, pick: () => void this.open(`tree:${b}`) }] : [];
        }),
        ...searchTongues(app, score),
      ];
    });
  }

  get isOpen() { return !!this.body; }

  // ---- Opening and closing -------------------------------------------------------------------------------------------

  /** Opens the section, or a language ("english", "english@1100": at that date), a place ("in:gb-kent") or a family's tree ("tree:germanic"). */
  async open(what?: string) {
    const body = h('div', { class: 'tongues religions' });
    this.body = body;
    this.lang = null;
    this.leaveWord();
    // The panel has its own slider: the Time machine's bar steps aside, and comes back with the date when it closes.
    this.then.close();
    this.shell.openPanel(SHEET, L('Languages through time', 'Las lenguas en el tiempo'), body, () => {
      if (this.body !== body) return;
      this.body = null;
      this.stop();
      this.inset(false);
      this.leaveWord();
      if (this.app.isActive(LAYER) && this.shownLang()) this.option('pick', '');
      if (this.app.when != null && !this.app.mode) this.then.open();
      this.app.emit('legend');
    });
    body.append(h('p', { class: 'muted' }, L('Loading…', 'Cargando…')));
    requestAnimationFrame(() => this.inset(true));
    try {
      const [, m] = await Promise.all([loadTongues(!!what), this.moments.length ? null : loadJSON<Moment[]>('tongues/moments.json')]);
      if (m) this.moments = m;
      if (!this.app.isActive(LAYER)) await this.app.activate(LAYER);
      if (this.body !== body) return;
      const [id, y] = (what ?? '').split('@');
      if (id.startsWith('word:') || id.startsWith('text:')) { await loadTrips(); if (this.body !== body) return; this.tab = 'words'; if (tripOf(id.slice(5)) || textOf(id.slice(5))) { this.setWord(id as WordId, y ? Number(y) : undefined); return; } }
      if (id.startsWith('tree:')) { this.tab = 'tree'; this.half = treeView(id.slice(5)).id; this.option('pick', ''); if (y) this.date(Number(y)); else if (this.app.when != null && this.app.when < FIRST) this.date(FIRST); this.render(); return; }
      if (id.startsWith('in:') && zone(id.slice(3))) { this.place = id.slice(3); this.part = partOfZone(this.place); if (y) this.date(Number(y)); this.render(); this.ui.place?.scrollIntoView({ block: 'start' }); this.fly(middle(this.place), 5); return; }
      if (id && language(rolled(id))) this.setLang(rolled(id), y ? Number(y) : undefined);
      else {
        this.option('pick', '');
        this.part = partInView();
        // The first time, a date when the map has the most to show; one the reader chose stays.
        if (this.app.when == null) this.date(look(this.part).first); else if (this.app.when < FIRST) this.date(FIRST);
        this.render();
        const v = this.app.renderer.view, c = v.center();
        if (partAt(c[0], c[1]) !== this.part || v.zoom < 2.6) this.flyPart();
      }
    } catch { if (this.body === body) body.replaceChildren(h('p', null, L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'))); }
  }
  close() { if (this.body) this.shell.sheet.close(); }

  private inset(on: boolean) {
    const v = this.app.renderer.view;
    if (on && !this.app.mode) {
      const r = document.querySelector('.sheet:not([hidden])')?.getBoundingClientRect();
      v.insetBottom = r && r.left < 40 && r.top > 80 ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0;
      this.insetSet = true;
    } else if (!on && this.insetSet) { v.insetBottom = 0; this.insetSet = false; }
    this.app.renderer.requestRender();
  }

  private option(id: string, v: string) { if (this.app.isActive(LAYER) && String(this.app.instance(LAYER)!.options[id] ?? '') !== v) this.app.setOption(LAYER, id, v); }
  private view(): View { const i = this.app.instance(LAYER); return i ? viewOf(i) : 'home'; }
  private shownLang() { const i = this.app.instance(LAYER); return i ? pickedOf(i) : null; }
  private fly(at: [number, number], zoom: number) { const v = this.app.renderer.view; v.flyTo({ lon: at[0], lat: at[1], zoom: Math.min(v.maxZoom, zoom) }, 1400); }

  private flyPart() { const l = look(this.part); this.fly(l.at, l.zoom); }
  private moment(): Moment[] { return this.moments.filter((m) => (m.part ?? 'europe') === this.part); }

  // ---- The date --------------------------------------------------------------------------------------------------------

  /** A word's journey may begin before the map of the languages does. */
  private date(y: number | null) { this.app.setWhen(y == null || y >= LAST ? null : this.word ? y : Math.max(FIRST, y)); }
  private stop() { if (this.timer) { clearInterval(this.timer); this.timer = 0; this.playLook(); } }
  /** Plays from the date shown to today; from the start (a language's own first date) when it is today already. */
  private play() {
    if (this.timer) { this.stop(); return; }
    if (this.wordAt) { this.playWord(this.wordAt); return; }
    let y = this.app.when == null ? (this.lang ? lifeOf(this.lang)[0] : FIRST) : yearNow();
    this.date(y);
    this.timer = window.setInterval(() => {
      if (document.hidden) return;
      y += LEAP;
      if (y >= LAST) { this.stop(); this.date(null); return; }
      this.date(y);
    }, TICK);
    this.playLook();
  }
  /** From the first stop to the last, a few seconds at each; then all of it. */
  private playWord(w: WordPage) {
    let i = w.steps.step() >= w.count - 1 ? 0 : w.steps.step() + 1;
    const next = () => {
      if (this.wordAt !== w) { this.stop(); return; }
      if (document.hidden) return;
      const id = this.timer;
      this.timer = 0;
      if (i >= w.count) { clearInterval(id); w.whole(); this.playLook(); return; }
      w.steps.go(i++);
      this.timer = id;
      this.playLook();
    };
    this.timer = window.setInterval(next, 3000);
    next();
  }
  private playLook() {
    const on = !!this.timer;
    this.ui.play?.replaceChildren(icon(on ? Pause : Play, 15), on ? L('Pause', 'Pausa') : Lc('to play a recording or an animation', 'Play', 'Reproducir'));
  }

  // ---- What the panel shows --------------------------------------------------------------------------------------------

  private setLang(id: string, y?: number) {
    this.leaveWord();
    this.stop();
    this.lang = id;
    this.option('pick', id);
    const [a, b] = lifeOf(id), now = yearNow();
    if (y != null) this.date(y);
    // At a date when it was spoken: the one shown, or the middle of its life.
    else if (now < a || (b != null && now > b)) this.date(b != null ? Math.round((a + b) / 20) * 10 : Math.min(LAST, a + 100));
    this.render();
    const r = this.reach(id);
    if (r) this.fly([r.lon, r.lat], this.closer(r.span * 1.15, 2.6));
  }

  /** Opens a word's journey or a text through the ages: all of it on the map, or as far as a date. */
  private setWord(id: WordId, y?: number) {
    this.stop();
    this.word = id;
    this.lang = null;
    this.place = null;
    this.option('pick', ''); this.option('view', 'home');
    this.render();
    if (y != null) { this.date(y); this.wordAt?.update(y); } else this.wordAt?.whole();
  }
  private leaveWord() { if (this.word) this.stop(); this.word = this.wordAt = null; setShow(null); }
  private get wordHost(): WordHost {
    return {
      open: (id) => this.setWord(id), back: () => { this.leaveWord(); this.tab = 'words'; if (yearNow() < FIRST) this.date(FIRST); this.render(); }, stop: () => this.stop(), date: (y) => this.date(y), lang: (id) => this.setLang(id), quiz: () => { this.close(); this.quiz?.(); },
      fly: (at, span) => { const v = this.app.renderer.view; this.fly(at, Math.max(1.3, v.fitZoom(span * 0.8, span * 0.5, 0.9))); },
    };
  }

  private render() {
    const body = this.body;
    if (!body || !ready()) return;
    this.ui = {};
    this.article = this.kin = this.wordAt = null;
    const bar = this.dateBar();
    const it = this.word ? (this.word.startsWith('word:') ? tripOf : textOf)(this.word.slice(5)) : null;
    if (it) { this.wordAt = wordPage(it, this.wordHost, bar); body.replaceChildren(this.wordAt.el); }
    else if (this.lang) body.replaceChildren(this.langPage(this.lang, bar));
    else {
      const tabs = segmented<Tab>(this.tab, [{ value: 'time', label: L('Through time', 'En el tiempo') }, { value: 'langs', label: L('The languages', 'Las lenguas') }, { value: 'tree', label: L('Family tree', 'Árbol familiar') }, { value: 'words', label: L('Words', 'Palabras') }], (v) => { this.tab = v; this.render(); });
      body.replaceChildren(tabs, this.tab === 'time' ? this.timeTab(bar) : this.tab === 'tree' ? this.treeTab(bar) : this.tab === 'words' ? this.wordsSlot() : this.langsTab());
    }
    if (body.parentElement) body.parentElement.scrollTop = 0;
    this.playLook();
    this.update();
    requestAnimationFrame(() => this.inset(true));
  }

  private dateBar(): HTMLElement[] {
    const u = this.ui;
    u.date = h('div', { class: 'rel-date', 'data-tng': 'date' });
    const nav = (d: number, label: string, ic: typeof Play) => {
      const b = h('button', { type: 'button', class: 'icon-btn sm', 'data-tng': d < 0 ? 'earlier' : 'later', 'aria-label': label }, icon(ic, 18));
      b.addEventListener('click', () => { this.stop(); this.date(Math.max(FIRST, Math.min(LAST, (d < 0 ? Math.ceil(yearNow() / STEP) - 1 : Math.floor(yearNow() / STEP) + 1) * STEP))); });
      return b;
    };
    u.play = h('button', { type: 'button', class: 'pill sm primary', 'data-tng': 'play' });
    u.play.addEventListener('click', () => this.play());
    const today = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'today' }, L('Today', 'Hoy'));
    today.addEventListener('click', () => { this.stop(); this.date(null); });
    u.range = h('input', { type: 'range', class: 'slider rel-range', min: String(FIRST), max: String(LAST), step: String(STEP), 'data-tng': 'range', 'aria-label': L('Date', 'Fecha') }) as HTMLInputElement;
    u.range.addEventListener('input', () => { this.stop(); this.date(Number(u.range!.value)); });
    const quick = h('div', { class: 'chip-row' }, ...look(this.part).dates.map((y) => { const b = h('button', { type: 'button', class: 'pill sm', 'data-tng-year': String(y) }, dateText(y)); b.addEventListener('click', () => { this.stop(); this.date(y); }); return b; }));
    return [h('div', { class: 'rel-when' }, u.date, h('div', { class: 'rel-btns' }, nav(-1, L('Earlier', 'Antes'), ChevronLeft), u.play, nav(1, L('Later', 'Después'), ChevronRight), today)), u.range, quick];
  }
  private views(): HTMLElement {
    const seg = segmented<View>(this.view(), [{ value: 'home', label: `🏠 ${L('At home', 'En casa')}` }, { value: 'court', label: `👑 ${L('At court', 'En la corte')}` }, { value: 'written', label: `🖋️ ${L('In writing', 'Por escrito')}` }], (v) => { this.option('view', v); this.update(); });
    seg.setAttribute('data-tng', 'view');
    return seg;
  }

  // ---- Through time ----------------------------------------------------------------------------------------------------

  private timeTab(bar: HTMLElement[]): HTMLElement {
    const u = this.ui;
    u.now = h('div', { class: 'tng-now', 'data-tng': 'now' });
    u.place = h('div', { class: 'rel-place', 'data-tng': 'place' });
    u.heard = h('div', { 'data-tng': 'heard' });
    // A word instead of the languages' names, over the whole map.
    const word = String(this.app.instance(LAYER)?.options.word ?? ''), names = h('button', { type: 'button', class: `pill sm${word ? '' : ' on'}`, 'data-tng-word': '' }, L('Names', 'Nombres'));
    const chips = h('div', { class: 'chip-row tng-words', 'data-tng': 'words' }, names, ...wordList().map((w) => h('button', { type: 'button', class: `pill sm${word === w.id ? ' on' : ''}`, 'data-tng-word': w.id }, t5(w.name))));
    chips.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tng-word]');
      if (!b) return;
      chips.querySelectorAll('.pill').forEach((x) => x.classList.toggle('on', x === b));
      this.option('word', b.dataset.tngWord!);
    });
    const trips = h('div', { class: 'tng-moments', 'data-tng': 'moments' }, ...this.moment().map((m) => {
      const b = h('button', { type: 'button', class: 'rel-span', 'data-moment': String(m.y) }, h('span', { class: 'rel-span-y' }, dateText(m.y)), h('span', { class: 'rel-span-who' }, `${m.icon} ${tx(m.t)}`));
      b.addEventListener('click', () => this.visit(m));
      return b;
    }));
    const where = parts().length < 2 ? null : h('div', { class: 'chip-row tng-parts', 'data-tng': 'part', role: 'group', 'aria-label': L('Part of the world', 'Parte del mundo') }, ...parts().map((p) => {
      const on = p.id === this.part, b = h('button', { type: 'button', class: `pill sm${on ? ' on' : ''}`, 'aria-pressed': String(on) }, partName(p.id));
      b.addEventListener('click', () => { if (this.part === p.id) { this.flyPart(); return; } this.part = p.id; this.stop(); this.place = null; this.flyPart(); this.render(); });
      return b;
    }));
    // One row that slides: the part in view is brought into sight.
    if (where) requestAnimationFrame(() => { const on = where.querySelector<HTMLElement>('.on'); if (on) where.scrollLeft = Math.max(0, on.offsetLeft - where.offsetLeft - 48); });
    return h('div', null, where, ...bar, this.views(), u.now, u.place,
      h('div', { class: 'sec-title' }, L('On the map', 'En el mapa')), h('p', { class: 'muted small' }, L('Show the languages’ names, or one word as each place said it.', 'Muestra los nombres de las lenguas o una palabra como la decía cada lugar.')), chips,
      h('div', { class: 'sec-title' }, L('Languages at this date', 'Lenguas en esta fecha')), u.heard,
      h('div', { class: 'sec-title' }, L('Moments to visit', 'Momentos para visitar')), trips,
      this.notes());
  }

  private visit(m: Moment) {
    this.stop();
    if (m.view) this.option('view', m.view);
    this.date(m.y);
    this.fly(m.at, m.zoom ?? 4.4);
    this.render();
  }

  private notes(): HTMLElement {
    const p = (t: string) => h('p', null, t);
    return h('details', { class: 'rel-notes small' }, h('summary', null, L('How sure is this map?', '¿Qué tan seguro es este mapa?')),
      p(L('Nobody asked people what they spoke at home before about 1850. For earlier dates the shares are estimates made for Mundora from what historians of the languages conclude, out of place names, inscriptions, laws and letters. They give the shape of the story, not exact counts.', 'Nadie preguntaba a la gente qué hablaba en casa antes de 1850, más o menos. Para fechas anteriores, las partes son estimaciones hechas para Mundora a partir de lo que concluyen los historiadores de las lenguas, con nombres de lugares, inscripciones, leyes y cartas. Dan la forma de la historia, no cifras exactas.')),
      p(L('Languages that very few people speak are not listed: they are counted with the main one. So in today’s big cities, where people speak hundreds of languages, the main one looks somewhat bigger than it is.', 'Las lenguas que habla muy poca gente no aparecen: se cuentan con la principal. Por eso, en las grandes ciudades de hoy, donde se hablan cientos de lenguas, la principal parece algo mayor de lo que es.')),
      p(L('Languages never had sharp borders: one village understood the next, all the way from Lisbon to Naples. The zones are made of today’s provinces, cut where a well-known language line ran.', 'Las lenguas nunca tuvieron fronteras nítidas: un pueblo entendía al siguiente, desde Lisboa hasta Nápoles. Las zonas están hechas de las provincias de hoy, cortadas donde pasaba una línea lingüística conocida.')),
      ...(this.part === 'americas' ? [
        p(L('In the Americas, only the Maya and a few of their neighbours wrote down their languages before 1492. For the rest, the map before then follows what linguists work out from today’s languages, what archaeologists find and what each people tells of its own past. Where no one can tell, it says “A language nobody wrote down”.', 'En América, solo los mayas y unos pocos vecinos escribieron sus lenguas antes de 1492. Para las demás, el mapa anterior a esa fecha sigue lo que los lingüistas deducen de las lenguas de hoy, lo que encuentran los arqueólogos y lo que cada pueblo cuenta de su pasado. Donde nadie puede saberlo, dice “Una lengua que nadie escribió”.')),
        p(L('A colour here often stands for a family of many languages, not for one: there were more than a thousand. The newcomers’ epidemics, wars and forced labour killed most people within a few generations, and nobody counted them. The shares follow those who were left.', 'Aquí un color suele ser una familia de muchas lenguas, no una sola: había más de mil. Las epidemias, las guerras y el trabajo forzado que trajeron los recién llegados mataron a la mayoría de la gente en pocas generaciones, y nadie los contó. Las partes son las de quienes quedaron.')),
      ] : this.part === 'africa' ? [
        p(L('Egypt, the Middle East and Ethiopia have written witnesses for most of these 2,500 years. South of the Sahara most languages were first written down between 800 and 1900. Before that the map follows what linguists work out from today’s languages, what archaeologists find, and the history that griots, court historians and families have handed down.', 'Egipto, Medio Oriente y Etiopía tienen testimonios escritos de casi todos estos 2500 años. Al sur del Sahara, la mayoría de las lenguas se escribió por primera vez entre 800 y 1900. Antes de eso, el mapa sigue lo que los lingüistas deducen de las lenguas de hoy, lo que encuentran los arqueólogos y la historia que han transmitido los griots, los historiadores de las cortes y las familias.')),
        p(L('A colour here often stands for a group of sister languages, not for one: Africa alone has some 2,000. Many people speak three or four every day, one at home, another at the market and another at school. The map shows the one of the home.', 'Aquí un color suele ser un grupo de lenguas hermanas, no una sola: solo en África hay unas 2000. Mucha gente habla tres o cuatro cada día: una en casa, otra en el mercado y otra en la escuela. El mapa muestra la de casa.')),
      ] : this.part === 'asia' ? [
        p(L('Persia and India have written witnesses for most of these 2,500 years, but they wrote in the languages of kings, priests and monks. What farmers and herders spoke comes from place names, loanwords and travellers. Siberia’s languages were first written down after 1700. Where no one can tell, the map says “A language nobody wrote down”.', 'Persia y la India tienen testimonios escritos de casi todos estos 2500 años, pero en las lenguas de reyes, sacerdotes y monjes. Lo que hablaban campesinos y pastores se sabe por los nombres de lugares, los préstamos y los viajeros. Las lenguas de Siberia se escribieron por primera vez después de 1700. Donde nadie puede saberlo, el mapa dice “Una lengua que nadie escribió”.')),
        p(L('“Prakrit” stands here for the everyday speech of the north of India until about 1000, which already differed from region to region. A colour often stands for a group of sister languages, and where one ends and the next begins is argued to this day: census takers have counted the same speech as Hindi, as a dialect or as a language of its own.', 'Aquí “prácrito” es el habla cotidiana del norte de la India hasta cerca del año 1000, que ya variaba de una región a otra. Un color suele ser un grupo de lenguas hermanas, y todavía se discute dónde termina una y empieza la otra: los censos han contado la misma habla como hindi, como dialecto o como lengua propia.')),
      ] : this.part === 'fareast' ? [
        p(L('China has written witnesses for all of these 2,500 years, but its letters show words, not sounds: how they were said is worked out from rhymes, loanwords and today’s languages. Korea, Japan, Vietnam and Tibet have texts from about 400 to 800 on, and the kingdoms of Southeast Asia stones from about the same time. For the hills and most islands the first word lists are younger than 1500.', 'China tiene testimonios escritos de todos estos 2500 años, pero sus letras muestran palabras, no sonidos: cómo se pronunciaban se deduce de las rimas, los préstamos y las lenguas de hoy. Corea, Japón, Vietnam y el Tíbet tienen textos desde 400 a 800, más o menos, y los reinos del Sudeste Asiático, piedras de la misma época. De las montañas y la mayoría de las islas, las primeras listas de palabras son posteriores a 1500.')),
        p(L('Mandarin, Cantonese, Hokkien and their sisters are often called dialects of one Chinese language. People who speak only one can’t follow another, so the map shows each with its own colour, and “Chinese” for the time before they parted. This describes how people talk, not borders. A colour in the hills often stands for a group of sister languages.', 'Al mandarín, el cantonés, el hokkien y sus hermanas se les suele llamar dialectos de una sola lengua china. Quien solo habla una no entiende otra, así que el mapa le da a cada una su color y dice “chino” para la época anterior a su separación. Esto describe cómo habla la gente, no las fronteras. En las montañas, un color suele ser un grupo de lenguas hermanas.')),
      ] : this.part === 'pacific' ? [
        p(L('Nobody wrote these languages down before about 1520, and most only after 1770. For earlier times the map follows what linguists work out from today’s languages, what archaeologists find, and what each people tells of its own past. Islands stay empty until the date the first canoes probably came; for some of them that date is still argued about.', 'Nadie escribió estas lenguas antes de 1520, más o menos, y la mayoría solo después de 1770. Para épocas anteriores, el mapa sigue lo que los lingüistas deducen de las lenguas de hoy, lo que encuentran los arqueólogos y lo que cada pueblo cuenta de su pasado. Las islas quedan vacías hasta la fecha en que quizá llegaron las primeras canoas; en algunas todavía se discute cuál fue.')),
        p(L('New Guinea alone has about a thousand languages and Australia had more than 250, so a colour here nearly always stands for a group of them. In Australia, disease, killings and children taken from their families silenced many. Their peoples are still there, and some are bringing their languages back from old recordings and notebooks.', 'Solo Nueva Guinea tiene unas mil lenguas y Australia tenía más de 250, así que aquí un color es casi siempre un grupo de ellas. En Australia, las enfermedades, las matanzas y los niños quitados a sus familias callaron muchas. Sus pueblos siguen ahí, y algunos recuperan su lengua con viejas grabaciones y cuadernos.')),
      ] : [
        p(L('No one went to bed speaking Latin and woke up speaking Spanish. The map changes the name around 750, but people only noticed that their speech and the Latin of the books had become two languages between about 800 and 1200.', 'Nadie se acostó hablando latín y se despertó hablando español. El mapa cambia el nombre hacia 750, pero la gente solo notó que su habla y el latín de los libros ya eran dos lenguas entre 800 y 1200, más o menos.'))
      ]),
      p(L('Words with a star (*) were never found in a text: linguists worked them out by comparing the languages that came after.', 'Las palabras con asterisco (*) nunca se encontraron en un texto: los lingüistas las dedujeron al comparar las lenguas que vinieron después.')));
  }

  /** What moves with the date. */
  private update() {
    if (!this.body || !ready()) return;
    const y = yearNow(), u = this.ui;
    if (u.date) u.date.textContent = this.app.when == null ? L('Today', 'Hoy') : dateTitle(y);
    if (u.range) { u.range.value = String(y); u.range.setAttribute('aria-valuetext', dateText(this.app.when)); }
    u.page?.();
    this.article?.update(y);
    this.kin?.update(y);
    this.wordAt?.update(y);
    if (u.now) this.nowText(u.now, y);
    if (u.heard) this.heardList(u.heard, y);
    this.placeBox();
  }

  /** What was going on around the date: the last of the moments before it. */
  private nowText(el: HTMLElement, y: number) {
    const m = [...this.moment()].reverse().find((x) => x.y <= y), key = `${this.part}${m?.y}`;
    if (el.dataset.y === key) return;
    el.dataset.y = key;
    if (!m) { el.replaceChildren(h('p', null, L('This map starts in 500 BC.', 'Este mapa empieza en 500 a. C.'))); return; }
    const go = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'go' }, L('See it on the map', 'Verlo en el mapa'));
    go.addEventListener('click', () => this.visit(m));
    el.replaceChildren(h('b', null, `${m.icon} ${tx(m.t)}`), h('span', { class: 'muted small' }, ` · ${dateText(m.y)}`), h('p', null, tx(m.x)), go);
  }

  /** The languages of the date, by family, the widest first: each opens its page. */
  private heardList(el: HTMLElement, y: number) {
    const heard = heardAt(y, this.view(), this.part), out: HTMLElement[] = [];
    for (const b of branches()) {
      const l = [...heard].filter(([c]) => language(c)?.branch === b.id).sort((p, q) => q[1].all - p[1].all);
      if (!l.length) continue;
      out.push(h('div', { class: 'tng-branch' }, h('span', { class: 'small tng-branch-n' }, h('i', { class: 'rel-sw', style: `background: ${branchColor(b.id)}` }), branchName(b.id)), h('div', { class: 'rel-turns' }, ...l.map(([c]) => this.langChip(c, y)))));
    }
    el.replaceChildren(...(out.length ? out : [h('p', { class: 'muted small' }, L('Nothing that we know of.', 'Nada, que se sepa.'))]));
  }
  private langChip(c: string, y?: number, text?: string, home = true): HTMLElement {
    const b = h('button', { type: 'button', class: 'rel-turn', 'data-lang': c }, h('i', { class: 'rel-sw', style: `background: ${langColor(c)}` }), text ?? langName(c, y, home));
    b.addEventListener('click', () => { if (this.isOpen) this.setLang(rolled(c)); else void this.open(`${rolled(c)}@${yearNow()}`); });
    return b;
  }

  // ---- A place ---------------------------------------------------------------------------------------------------------

  /** Where a language is at the date: the places where a good part speak it at home, or some do, or only courts and writers. */
  private reach(id: string) {
    const y = yearNow(), said = zones().map((z) => [z.id, byLanguage(homeAt(z.id, y))[id] ?? 0] as const), at = (min: number) => said.filter(([, v]) => v >= min).map(([z]) => z);
    const list = [at(20), at(2), zones().filter((z) => [...stepAt(z.id, 'court', y), ...stepAt(z.id, 'written', y)].map(rolled).includes(id)).map((z) => z.id)].find((l) => l.length) ?? [];
    return spread(list.map((z) => { const m = middle(z); return { lon: m[0], lat: m[1], area: areaOf(z) }; }));
  }
  /** The zoom that shows so many degrees, no wider than `least` and never so close that the neighbours are lost. */
  private closer(span: number, least: number) { const v = this.app.renderer.view; return Math.max(least, Math.min(9, v.fitZoom(span, span, 0.9))); }

  private setPlace(id: string) {
    this.place = id;
    this.app.renderer.requestRender();
    if (!this.ui.place) { this.showCard(id); return; }
    // A place in the other part of the world brings that part's moments and languages.
    if (partOfZone(id) !== this.part) { this.part = partOfZone(id); this.render(); }
    this.placeBox(true);
    this.ui.place.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  private placeBox(fresh = false) {
    const box = this.ui.place;
    if (!box) return;
    if (!this.place) { this.ui.view = undefined; if (!box.firstChild) box.replaceChildren(h('p', { class: 'muted small' }, `👆 ${L('Tap a place on the map: who lived there, what they spoke, and the words you would have heard.', 'Toca un lugar del mapa: quién vivía allí, qué hablaba y las palabras que habrías oído.')}`)); return; }
    if (!fresh && this.ui.view?.id === this.place) { this.ui.view.update(); return; }
    this.ui.view = this.placeView(this.place);
    box.replaceChildren(h('div', { class: 'rel-place-head' }, h('b', null, `📍 ${zoneName(this.place)}`)), ...this.ui.view.parts());
    this.ui.view.update();
  }

  /** What a zone spoke, who lived there, its words and its history. Only what the date changes is made again: the chart
   * stays where it is, for the finger dragging along it. */
  private placeView(id: string): PlaceView {
    const spoke = h('div', { class: 'tng-spoke' }), who = h('div', { class: 'tng-who', 'data-tng': 'who' }), said = h('div', { class: 'tng-said', 'data-tng': 'said' });
    const chart = this.placeChart(id), all = this.history(id);
    let key = '';
    const view: PlaceView = {
      id, parts: () => [spoke, who, said, h('div', { class: 'tng-sub' }, L('At home through the ages', 'En casa a través de los siglos')), chart.el, all],
      update: () => {
        const y = Math.max(FIRST, yearNow());
        const room = spoke.offsetHeight;
        spoke.replaceChildren(...this.spokeRows(id, y));
        if (room) spoke.style.minHeight = `${Math.max(room, parseFloat(spoke.style.minHeight) || 0)}px`;
        chart.at(y);
        const notes = notesOf(id), i = notes.reduce((a, n, k) => (n[0] <= y ? k : a), 0), m = homeAt(id, y), main = lived(m) ? ranked(byLanguage(m))[0][0] : '', st = main ? saidAt(main, y) : null;
        const k2 = `${notes.length}|${i}|${main}|${st?.y}|${y < 1700}`;
        if (k2 === key) return;
        key = k2;
        if (!notes.length) who.replaceChildren(h('p', { class: 'muted small' }, L('Loading…', 'Cargando…')));
        else who.replaceChildren(h('div', { class: 'tng-sub' }, L('Who lived here', 'Quién vivía aquí')), h('p', null, tx(notes[i][1])), h('span', { class: 'muted small' }, notes[i][0] <= FIRST ? L('around {0}', 'hacia {0}', dateText(FIRST)) : L('from {0}', 'desde {0}', dateText(notes[i][0]))));
        said.replaceChildren(...(main && st ? [h('div', { class: 'tng-sub' }, L('What you would have heard: {0}', 'Lo que habrías oído: {0}', langName(main, y))), ...this.saidBox(st)] : []));
        all.querySelectorAll('[data-note]').forEach((b, k) => b.classList.toggle('on', k === i));
      },
    };
    if (!notesOf(id).length) void loadNotes(id).then(() => { this.fillHistory(all, id); view.update(); }, () => who.replaceChildren(h('p', { class: 'muted small' }, L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'))));
    return view;
  }
  private spokeRows(id: string, y: number): HTMLElement[] {
    const m = homeAt(id, y);
    if (!lived(m)) return [h('p', { class: 'small' }, L('Nobody lived here yet, as far as is known.', 'Que se sepa, aquí todavía no vivía nadie.'))];
    const list = (l: string[]) => (l.length ? h('div', { class: 'rel-turns' }, ...l.map((c) => this.langChip(c, y, undefined, false))) : h('span', { class: 'muted small' }, L('Nothing that we know of', 'Nada, que se sepa')));
    return [
      h('div', { class: 'tng-sub' }, `🏠 ${L('At home', 'En casa')}`),
      h('div', { class: 'rel-rank', 'data-tng': 'home' }, ...ranked(byLanguage(m)).slice(0, 6).map(([c, v]) => {
        const d = dialectIn(m, c), b = h('button', { type: 'button', class: 'rel-row', 'data-lang': c }, h('span', { class: 'rel-row-n' }, langName(c, y)), h('span', { class: 'rel-row-v' }, percent(v)),
          h('span', { class: 'rel-bar' }, h('i', { style: `width: ${Math.max(0.6, v).toFixed(1)}%; background: ${langColor(c)}` })), d ? h('span', { class: 'rel-row-b muted small' }, langName(d)) : null);
        b.addEventListener('click', () => { if (this.isOpen) this.setLang(c); else void this.open(`${c}@${yearNow()}`); });
        return b;
      })),
      h('div', { class: 'tng-two' }, h('div', { 'data-tng': 'court' }, h('div', { class: 'tng-sub' }, `👑 ${L('At court', 'En la corte')}`), list(stepAt(id, 'court', y))), h('div', { 'data-tng': 'written' }, h('div', { class: 'tng-sub' }, `🖋️ ${L('In writing', 'Por escrito')}`), list(stepAt(id, 'written', y)))),
    ];
  }
  /** The twelve words of a language at a stage, and a line of it. */
  private saidBox(st: Said): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (st.line) out.push(h('blockquote', { class: 'tng-line' }, lineOf(st.line.text), st.line.lat ? h('span', { class: 'muted small' }, st.line.lat) : null, h('span', null, `“${tx(st.line.means)}”`), h('span', { class: 'muted small' }, tx(st.line.from))));
    const w = wordList().filter((x) => st.w[x.id]);
    if (w.length) out.push(h('div', { class: 'tng-grid' }, ...w.map((x) => h('div', null, h('b', null, st.w[x.id], st.lat?.[x.id] ? h('small', null, ` ${st.lat[x.id]}`) : null), h('span', { class: 'muted small' }, t5(x.name))))));
    if (st.note) out.push(h('p', { class: 'muted small' }, tx(st.note)));
    if (st.now && w.length && yearNow() < 1700) out.push(h('p', { class: 'muted small' }, L('These are the words as they are said now: nobody wrote down how they sounded then.', 'Estas son las palabras como se dicen ahora: nadie anotó cómo sonaban entonces.')));
    if (st.sure === 'rebuilt' && w.length) out.push(h('p', { class: 'muted small' }, L('Not found in any text: worked out by linguists.', 'No aparecen en ningún texto: las dedujeron los lingüistas.')));
    return out;
  }
  private placeChart(id: string): Areas {
    const mix = YEARS.map((y) => { const m = homeAt(id, y); return lived(m) ? byLanguage(m) : {}; });
    const first = new Map<string, number>();
    mix.forEach((m, i) => { for (const c of Object.keys(m)) if (!first.has(c)) first.set(c, i); });
    // The oldest at the bottom.
    const order = [...first].sort((a, b) => a[1] - b[1]).map(([c]) => c);
    return areaChart({ scale: SCALE, mix, order, name: (c) => langName(c), color: langColor, other: L('Other languages', 'Otras lenguas'), percent, label: L('The languages of {0} through time', 'Las lenguas de {0} a lo largo del tiempo', zoneName(id)), pick: (y) => { this.stop(); this.date(y); } });
  }
  /** Everything told about a place, in order: each note takes the map to its date. */
  private history(id: string): HTMLElement {
    const el = h('details', { class: 'rel-notes tng-history', 'data-tng': 'history' }, h('summary', null, L('Its whole history, step by step', 'Toda su historia, paso a paso')));
    this.fillHistory(el, id);
    return el;
  }
  private fillHistory(el: HTMLElement, id: string) {
    el.append(...notesOf(id).map(([y, t]) => {
      const b = h('button', { type: 'button', class: 'tng-note', 'data-note': String(y) }, h('span', { class: 'rel-span-y' }, dateText(y)), h('span', null, tx(t)));
      b.addEventListener('click', () => { this.stop(); this.date(y); });
      return b;
    }));
  }

  /** A place's card, when the panel is closed (or shows a language). It follows the date while it is open. */
  private showCard(id: string) {
    const view = this.placeView(id), extra = h('div', { class: 'tongues religions rel-card', 'data-tng': 'card', 'aria-live': 'off' }, ...view.parts());
    this.card = { view, handle: this.shell.card.showCustom('🗣️', zoneName(id), this.cardSub(), [], this.cardLinks(id), [], undefined, extra) };
    view.update();
    this.app.renderer.requestRender();
  }
  private followCard() {
    const c = this.card;
    if (!c) return;
    if (!c.handle.shown) { this.card = null; return; }
    c.view.update();
    c.handle.set(this.cardSub(), this.cardLinks(c.view.id));
  }
  private cardSub() { return L('Languages, {0}', 'Lenguas, {0}', dateText(this.app.when)); }
  private cardLinks(id: string) { return this.isOpen ? [] : [{ label: `🗣️ ${L('Explore its languages', 'Explorar sus lenguas')}`, onClick: () => void this.open(`in:${id}@${yearNow()}`) }]; }

  // ---- The languages ---------------------------------------------------------------------------------------------------

  private span(id: string): string {
    const l = language(id)!, from = l.from <= FIRST ? L('before {0}', 'antes de {0}', dateText(FIRST)) : dateText(l.from);
    return l.to != null ? `${from} – ${dateText(l.to)}` : L('from {0} to today', 'desde {0} hasta hoy', from);
  }
  private langsTab(): HTMLElement {
    const el = h('div', null, h('p', { class: 'small' }, L('Tap a language to see where it was spoken at any date, how it sounded in each of its ages, and which words changed.', 'Toca una lengua para ver dónde se hablaba en cualquier fecha, cómo sonaba en cada una de sus épocas y qué palabras cambiaron.')));
    add(el, englishNote());
    for (const b of branches()) {
      const l = languages().filter((x) => x.branch === b.id && x.id !== 'unknown').sort((p, q) => Number(p.to != null) - Number(q.to != null) || p.from - q.from);
      el.append(h('div', { class: 'sec-title' }, h('i', { class: 'rel-sw', style: `background: ${b.color}` }), t5(b.name)), h('div', { class: 'tng-langs' }, ...l.map((x) => {
        const k = h('button', { type: 'button', class: 'tng-lang', 'data-lang': x.id, style: `--rel: ${x.color}` }, h('b', null, t5(x.name)), h('span', { class: 'muted small' }, this.span(x.id)));
        k.addEventListener('click', () => this.setLang(x.id));
        return k;
      })));
    }
    return el;
  }

  private langPage(id: string, bar: HTMLElement[]): HTMLElement {
    const l = language(id)!, back = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'back' }, icon(ChevronLeft, 15), L('All languages', 'Todas las lenguas'));
    back.addEventListener('click', () => { this.stop(); this.lang = null; this.option('pick', ''); this.render(); });
    const where = h('p', { 'data-tng': 'where' }), stages = saidIn(id), box = h('div', { class: 'tng-said', 'data-tng': 'said' }), title = h('div', { class: 'tng-title' }, h('i', { class: 'rel-sw', style: `background: ${l.color}` }), h('b', null, t5(l.name)));
    let shown: Said | null | undefined;
    this.ui.page = () => {
      const y = yearNow(), n = { home: 0, court: 0, written: 0 };
      for (const z of zones()) {
        if ((byLanguage(homeAt(z.id, y))[id] ?? 0) >= 2) n.home++;
        if (stepAt(z.id, 'court', y).some((c) => rolled(c) === id)) n.court++;
        if (stepAt(z.id, 'written', y).some((c) => rolled(c) === id)) n.written++;
      }
      where.textContent = `${dateText(this.app.when)} · ${[
        `🏠 ${L('{0, plural, =0 {at home nowhere} one {at home in # zone} other {at home in # zones}}', '{0, plural, =0 {en casa, en ningún lugar} one {en casa en # zona} other {en casa en # zonas}}', n.home)}`,
        ...(n.court ? [`👑 ${L('{0, plural, one {at court in #} other {at court in #}}', '{0, plural, one {en la corte en #} other {en la corte en #}}', n.court)}`] : []),
        ...(n.written ? [`🖋️ ${L('{0, plural, one {written in #} other {written in #}}', '{0, plural, one {escrita en #} other {escrita en #}}', n.written)}`] : []),
      ].join(' · ')}`;
      const st = saidAt(id, y);
      if (st === shown) return;
      shown = st;
      box.replaceChildren(...(st ? [h('div', { class: 'sec-title' }, L('How it sounded: {0}', 'Cómo sonaba: {0}', langName(id, Math.max(st.y, l.stages?.[0]?.y ?? st.y)))), ...this.saidBox(st)] : [h('p', { class: 'muted small' }, L('No words of it are left that we can show.', 'No quedan palabras suyas que podamos mostrar.'))]));
    };
    const dialects = [...new Set(zones().flatMap((z) => z.home.flatMap(([, m]) => Object.keys(m))))].filter((c) => isDialect(c) && rolled(c) === id);
    const ages = l.stages?.length ? h('div', { class: 'rel-turns', 'data-tng': 'stages' }, ...l.stages.map((s) => { const b = h('button', { type: 'button', class: 'rel-turn', 'data-stage': String(s.y) }, pair(s.y <= FIRST ? L('at first', 'al principio') : L('from {0}', 'desde {0}', dateText(s.y)), t5(s.name))); b.addEventListener('click', () => { this.stop(); this.date(Math.max(FIRST, s.y)); }); return b; })) : null;
    const el = h('div', { 'data-tng-page': id }, back, title, h('p', { class: 'muted small' }, `${branchName(l.branch)} · ${this.span(id)}`));
    const words: HTMLElement[] = [box], forms = dialects.length ? [h('div', { class: 'sec-title' }, L('Its forms on this map', 'Sus formas en este mapa')), h('p', { class: 'small' }, dialects.map((d) => langName(d)).join(' · '))] : [];
    if (stages.length > 1) words.push(h('div', { class: 'sec-title' }, L('The same words through the ages', 'Las mismas palabras a través de los siglos')), this.wordTable(id, stages));
    const map = h('div', null, ...bar, this.views(), where);
    add(map, ages);
    // What it took from others and gave them, once the file is here.
    const lent = h('div', { class: 'tng-article', 'data-tng': 'lent' });
    words.push(lent);
    loadTrips().then(() => lent.replaceChildren(...borrowed(id, this.wordHost)), () => {});
    if (!hasPage(id)) { el.append(this.kinOf(id), map, ...words, ...forms); return el; }
    // The page's own texts come from its file; the map and the words are here meanwhile.
    const intro = h('p', { class: 'muted' }, L('Loading…', 'Cargando…')), slot = h('div', { hidden: true }), rest = h('div', { class: 'tng-article' }, ...words);
    el.append(intro, this.kinOf(id), slot, map, rest);
    loadPage(id).then((p) => {
      if (this.lang !== id || !el.isConnected) return;
      const a = this.article = article(p, {
        go: (s) => { this.stop(); if (s.view) this.setView(s.view); this.date(s.y); const r = this.reach(id); this.fly(s.at, this.closer(r ? 2 * apart(s.at, [r.lon, r.lat]) + r.span : 180, s.zoom ?? 4.6)); },
        date: (y) => { this.stop(); this.date(y); },
      });
      intro.className = ''; intro.textContent = tx(p.intro);
      slot.replaceWith(a.journey);
      rest.replaceChildren(...a.parts([...words, ...forms]));
      a.update(yearNow());
      requestAnimationFrame(() => this.inset(true));
    }, () => { if (el.isConnected) intro.textContent = L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'); });
    return el;
  }
  /** The view chosen, on the map and on its buttons. */
  private setView(v: View) {
    this.option('view', v);
    const seg = this.body?.querySelector('[data-tng="view"]');
    if (seg) seg.replaceWith(this.views());
  }
  /** What a language grew out of, its sisters and its daughters: each opens its page. */
  private kinOf(id: string): HTMLElement {
    const f = family(id), row = (label: string, ids: string[]) => (ids.length ? h('div', { class: 'tng-kin' }, h('span', { class: 'muted small' }, label), h('div', { class: 'rel-turns' }, ...ids.map((x) => this.langChip(x)))) : null), el = h('div', { 'data-tng': 'kin' });
    add(el, row(L('It grew out of', 'Nació de'), f.mothers), row(L('Its nearest sisters', 'Sus hermanas más cercanas'), f.sisters), row(L('From it came', 'De ella nacieron'), f.daughters));
    return el;
  }

  // ---- The family tree -------------------------------------------------------------------------------------------------

  private wordsSlot(): HTMLElement {
    const el = h('div', null, h('p', { class: 'muted' }, L('Loading…', 'Cargando…')));
    loadTrips().then(() => { if (el.isConnected || !this.body) el.replaceChildren(wordsTab(this.wordHost)); }, () => el.replaceChildren(h('p', null, L('It could not load. Check the connection and try again.', 'No se pudo cargar. Revisa la conexión e inténtalo de nuevo.'))));
    return el;
  }
  private treeTab(bar: HTMLElement[]): HTMLElement {
    const slot = h('div'), draw = () => { this.kin = familyTree(this.half, (id) => this.setLang(id)); slot.replaceChildren(this.kin.el); this.kin.update(yearNow()); };
    const half = h('div', { class: 'chip-row', 'data-tng': 'half', role: 'group', 'aria-label': L('Family', 'Familia') }, ...treeViews().map((v) => {
      const b = h('button', { type: 'button', class: 'pill sm', 'data-view': v.id }, t5(v.name));
      b.addEventListener('click', () => { this.half = v.id; mark(); draw(); });
      return b;
    }));
    const mark = () => half.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => { const on = b.dataset.view === this.half; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    mark();
    draw();
    return h('div', null, h('p', { class: 'small' }, L('Each line runs from when a language parted from its mother to when it was last spoken. Move the date, or press Play, and the tree grows; tap a language to follow it.', 'Cada línea va desde que una lengua se separó de su madre hasta que se dejó de hablar. Mueve la fecha o toca Reproducir y el árbol crece; toca una lengua para seguirla.')),
      ...bar, half, slot, h('p', { class: 'muted small' }, L('A tree is a simplification: languages part little by little, and neighbours keep borrowing from each other.', 'Un árbol simplifica: las lenguas se separan poco a poco y las vecinas siguen prestándose palabras.')));
  }
  private wordTable(id: string, stages: Said[]): HTMLElement {
    const rows = wordList().filter((w) => stages.some((s) => s.w[w.id]));
    return h('div', { class: 'tng-scroll' }, h('table', { class: 'tng-table', 'data-tng': 'table' },
      h('thead', null, h('tr', null, h('th', null, ''), ...stages.map((s) => h('th', null, langName(id, s.y))))),
      h('tbody', null, ...rows.map((w) => h('tr', null, h('th', null, t5(w.name)), ...stages.map((s) => h('td', null, s.w[w.id] ?? '–')))))));
  }
}
