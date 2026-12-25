// Religions through history (v0.88.0), Explore → Religions through history: the world by religion at any date, with a
// slider and a player through 5,000 years, which religion had the most followers, what each place followed and when it
// changed, and a page about each religion (page.ts). The map is the filter "Religions through time" (layer.ts), at the
// Time machine's date: while the panel is open its slider takes the place of the Time machine's bar.
import { BookHeart, ChevronLeft, ChevronRight, Pause, Play } from 'lucide';
import { geoDistance, geoInterpolate } from 'd3-geo';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { TimeMachine } from '../then/machine';
import type { CardHandle, CardLink } from '../ui/card';
import { h, icon, segmented, englishNote, add } from '../ui/dom';
import { L, Lc, tx } from '../app/i18n';
import { dateText, dateTitle } from '../then/filters';
import type { RenderCtx } from '../layers/types';
import { PAGES } from './names';
import { LAYER, hooks, religionsLayer, rankingAt, showing, tapPlace } from './layer';
import { areas, indexOf, type Areas } from './chart';
import { religionPage, type Page } from './page';
import {
  byFamily, closeTo, codeColor, codeName, famCode, family, FIRST, LAST, leaders, loadPage, loadReligions, manyPeople, mixAt, pair, peopleIn, peopleText, percent, placeName, profileRef, profiles, ranked, ready, settled, spanText, worldAt, yearNow, years, type Mix, type Profile, type ProfileRef,
} from './data';

const SHEET = 'religions';
type Tab = 'time' | 'pages';
const TICK = 300;
/** A place's religions at the date (the rows, the chart, when the main one changed): `update` moves them to a new date. */
interface PlaceView { id: string; parts: () => HTMLElement[]; update: () => void }

export class Religions {
  private body: HTMLElement | null = null;
  private tab: Tab = 'time';
  private page: { p: Profile; ui: Page } | null = null;
  private place: string | null = null;
  private step: number | null = null;
  private timer = 0;
  private insetSet = false;
  private ui: { date?: HTMLElement; range?: HTMLInputElement; play?: HTMLElement; lead?: HTMLElement; rank?: HTMLElement; chart?: Areas; place?: HTMLElement; placeView?: PlaceView; spans?: HTMLElement } = {};
  /** The place's card over the map, while it is open: it follows the date. */
  private placeCard: { view: PlaceView; handle: CardHandle } | null = null;
  /** Tests read this. */
  get info() {
    const y = yearNow(), r = ready() ? rankingAt(y).filter(([c]) => !family(c).many && !family(c).none) : [];
    return { open: this.isOpen, tab: this.tab, page: this.page?.p.id ?? null, place: this.place, step: this.step, playing: !!this.timer, year: y, top: r.slice(0, 3).map(([c, v]) => ({ c, name: codeName(c), millions: v })),
      mix: this.place && ready() ? ranked(byFamily(mixAt(this.place, y) ?? {})) : null };
  }

  constructor(private app: App, private shell: Shell, private then: TimeMachine, private story: (id: string) => void) {
    app.register([religionsLayer]);
    hooks.open = (page) => void this.open(page);
    hooks.place = (id) => { if (this.isOpen) this.setPlace(id); else this.card(id); };
    shell.addMenu({ id: SHEET, icon: BookHeart, label: () => L('Religions through history', 'Religiones en la historia'), order: 11.5, group: 'explore', onClick: () => void this.open() });
    // While the panel is open a tap on the map is a place to look at.
    shell.tapHandlers.unshift((_x, _y, g) => this.isOpen && !app.mode && !!g && app.isActive(LAYER) && tapPlace(g[0], g[1]));
    app.renderer.overlays.add((rc) => this.arrow(rc));
    app.on('when', () => { this.followCard(); this.update(); });
    app.on('lang', () => { if (this.isOpen) { shell.sheet.setTitle(L('Religions through history', 'Religiones en la historia')); this.render(); } });
    app.on('mode', (m) => { if (m) { this.stop(); this.close(); } });
    document.addEventListener('sheet-resized', () => { if (this.shell.sheet.isOpen(SHEET)) this.inset(true); });
    shell.search.extra.push((_q, score) => {
      const [lon, lat] = this.app.renderer.view.center(), out = [];
      const s0 = Math.max(...[L('Religions through history', 'Religiones en la historia'), L('Religions', 'Religiones'), L('Sacred books', 'Libros sagrados')].map(score));
      if (s0 > 0) out.push({ kind: 'place' as const, lon, lat, label: L('Religions through history', 'Religiones en la historia'), sub: L('The world by religion at any date, and a page about each', 'El mundo por religión en cualquier fecha, y una página sobre cada una'), icon: '🛐', score: s0 + 8, tag: `🛐 ${L('Religions', 'Religiones')}`, pick: () => void this.open() });
      for (const p of PAGES) {
        const s = Math.max(score(p.name.en), score(p.name.es), score(tx(p.name)));
        if (s > 0) out.push({ kind: 'place' as const, lon, lat, label: tx(p.name), sub: L('How it began, its books, people and branches', 'Cómo empezó, sus libros, personas y ramas'), icon: p.icon, score: s + 6, tag: `🛐 ${L('Religions', 'Religiones')}`, pick: () => void this.open(p.id) });
      }
      return out;
    });
  }

  get isOpen() { return !!this.body; }

  // ---- Opening and closing -------------------------------------------------------------------------------------------

  /** Opens the section, or a religion's page. */
  async open(page?: string) {
    const body = h('div', { class: 'religions' });
    this.body = body;
    if (page === undefined) { this.page = null; this.step = null; }
    // The panel has its own slider: the Time machine's bar steps aside, and comes back with the date when it closes.
    this.then.close();
    this.shell.openPanel(SHEET, L('Religions through history', 'Religiones en la historia'), body, () => {
      if (this.body !== body) return;
      this.body = null;
      this.stop();
      this.step = null;
      this.inset(false);
      if (this.app.when != null && !this.app.mode) this.then.open();
      this.app.emit('legend');
    });
    body.append(h('p', { class: 'muted' }, L('Loading…', 'Cargando…')));
    requestAnimationFrame(() => this.inset(true));
    try {
      await loadReligions();
      if (!this.app.isActive(LAYER)) await this.app.activate(LAYER);
      if (page) await this.setPage(page); else this.render();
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

  private show(v: string) { if (this.app.isActive(LAYER)) this.app.setOption(LAYER, 'show', v); }
  private shown() { const i = this.app.instance(LAYER); return i ? showing(i) : 'main'; }
  private fly(at: [number, number], zoom = 3) { const v = this.app.renderer.view; v.flyTo({ lon: at[0], lat: at[1], zoom: Math.min(v.maxZoom, zoom) }, 1400); }

  // ---- The date --------------------------------------------------------------------------------------------------------

  /** To a date of the data: the last one is today. */
  private date(y: number | null) { this.app.setWhen(y == null || y >= LAST ? null : Math.max(FIRST, y)); }
  private stop() { if (this.timer) { clearInterval(this.timer); this.timer = 0; this.playLook(); } }
  /** Plays the dates to today, from the one shown (or from `from`, when at the end). */
  private play(from = FIRST) {
    if (this.timer) { this.stop(); return; }
    const Y = years();
    let i = this.app.when == null ? Math.ceil(indexOf(Math.max(FIRST, from))) : Math.ceil(indexOf(yearNow()));
    this.date(Y[i]);
    this.timer = window.setInterval(() => {
      if (document.hidden) return;
      i++;
      if (i >= Y.length - 1) { this.stop(); this.date(null); return; }
      this.date(Y[i]);
    }, TICK);
    this.playLook();
  }
  private playLook() {
    const on = !!this.timer;
    this.ui.play?.replaceChildren(icon(on ? Pause : Play, 15), on ? L('Pause', 'Pausa') : Lc('to play a recording or an animation', 'Play', 'Reproducir'));
    this.page?.ui.playing();
  }

  // ---- What the panel shows --------------------------------------------------------------------------------------------

  private async setPage(id: string) {
    const p = await loadPage(id);
    if (!this.body) return;
    this.stop();
    this.page = { p, ui: religionPage(p, {
      back: () => { this.page = null; this.step = null; this.tab = 'pages'; this.show('main'); this.render(); },
      open: (x) => void this.setPage(x),
      date: (y) => { this.stop(); this.date(y); },
      fly: (at, z) => this.fly(at, z),
      step: (i) => this.go(i),
      play: () => { this.step = null; this.page?.ui.step(null); this.play(p.began.y); },
      playing: () => !!this.timer,
      story: (x) => { this.close(); this.story(x); },
      branches: () => { this.show('branch'); },
    }) };
    this.step = null;
    // The map: where this religion was, at a date when it was followed.
    const c = p.codes[0] ? famCode(p.codes[0]) : null;
    if (c) {
      this.show(`of:${c}`);
      if ((worldAt(yearNow()).by[c] ?? 0) <= 0) this.date(this.peak(c));
    } else this.show('main');
    this.render();
    // Turns the globe when where it began is out of sight.
    if (geoDistance(this.app.renderer.view.center(), p.began.at) > 0.75) this.app.renderer.view.flyTo({ lon: p.began.at[0], lat: p.began.at[1] }, 1400);
  }
  /** The date when a religion had its largest part of the world. */
  private peak(c: string): number {
    let best = FIRST, top = -1;
    for (const y of years()) { const w = worldAt(y), v = (w.by[c] ?? 0) / (w.all || 1); if (v > top) { top = v; best = y; } }
    return best;
  }
  /** A step of how a religion grew: its date, its place, and the way there. */
  private go(i: number) {
    const g = this.page?.p.grew[i];
    if (!g) return;
    this.stop();
    this.step = i;
    this.page!.ui.step(i);
    if (g.y >= FIRST) this.date(g.y);
    const at = g.from ? (geoInterpolate(g.from, g.at)(0.5) as [number, number]) : g.at;
    this.fly(at, 2.4);
  }
  private arrow(rc: RenderCtx) {
    const g = this.step == null ? null : this.page?.p.grew[this.step];
    if (!g || !this.isOpen || this.app.mode) return;
    const { ctx } = rc, to = rc.project(g.at[0], g.at[1]);
    const line = (w: number, color: string) => {
      if (!g.from) return;
      const f = geoInterpolate(g.from, g.at);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= 60; k++) { const q = f(k / 60) as [number, number], p = rc.project(q[0], q[1]); if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; }
      ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.stroke();
    };
    line(6, 'rgba(10,16,30,0.75)'); line(3, '#ffd43b');
    if (!to) return;
    ctx.beginPath(); ctx.arc(to[0], to[1], 8, 0, Math.PI * 2); ctx.fillStyle = '#ffd43b'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,16,30,0.9)'; ctx.stroke();
    rc.labels.add({ text: tx(g.t), sub: dateText(g.y), x: to[0], y: to[1] - 32, priority: 2000, size: 12.5, weight: 800, color: rc.theme.label, halo: rc.theme.labelHalo });
  }

  private render() {
    const body = this.body;
    if (!body || !ready()) return;
    this.ui = {};
    if (this.page) body.replaceChildren(this.page.ui.el);
    else {
      const tabs = segmented<Tab>(this.tab, [{ value: 'time', label: L('Through time', 'En el tiempo') }, { value: 'pages', label: L('The religions', 'Las religiones') }], (v) => { this.tab = v; this.render(); });
      body.replaceChildren(tabs, this.tab === 'time' ? this.timeTab() : this.pagesTab());
    }
    if (body.parentElement) body.parentElement.scrollTop = 0;
    this.playLook();
    this.update();
    requestAnimationFrame(() => this.inset(true));
  }

  // ---- Through time ----------------------------------------------------------------------------------------------------

  private timeTab(): HTMLElement {
    const u = this.ui, Y = years();
    u.date = h('div', { class: 'rel-date', 'data-rel': 'date' });
    const nav = (d: number, label: string, ic: typeof Play) => { const b = h('button', { type: 'button', class: 'icon-btn sm', 'data-rel': d < 0 ? 'earlier' : 'later', 'aria-label': label }, icon(ic, 18)); b.addEventListener('click', () => { this.stop(); const i = indexOf(yearNow()); this.date(Y[Math.max(0, Math.min(Y.length - 1, d < 0 ? Math.ceil(i) - 1 : Math.floor(i) + 1))]); }); return b; };
    u.play = h('button', { type: 'button', class: 'pill sm primary', 'data-rel': 'play' });
    u.play.addEventListener('click', () => this.play());
    const today = h('button', { type: 'button', class: 'pill sm', 'data-rel': 'today' }, L('Today', 'Hoy'));
    today.addEventListener('click', () => { this.stop(); this.date(null); });
    u.range = h('input', { type: 'range', class: 'slider rel-range', min: '0', max: String(Y.length - 1), step: '1', 'data-rel': 'range', 'aria-label': L('Date', 'Fecha') }) as HTMLInputElement;
    u.range.addEventListener('input', () => { this.stop(); this.date(Y[Number(u.range!.value)]); });
    const quick = h('div', { class: 'chip-row' }, ...[-500, 100, 400, 750, 1300, 1600, 1900].map((y) => { const b = h('button', { type: 'button', class: 'pill sm', 'data-rel-year': String(y) }, dateText(y)); b.addEventListener('click', () => { this.stop(); this.date(y); }); return b; }));
    u.lead = h('p', { class: 'rel-lead', 'data-rel': 'lead' });
    const pick = segmented(this.shown() === 'branch' ? 'branch' : 'main', [{ value: 'main', label: L('By religion', 'Por religión') }, { value: 'branch', label: L('By branch', 'Por rama') }], (v) => { this.show(v); this.update(); });
    pick.setAttribute('data-rel', 'by');
    if (this.shown().startsWith('of:')) this.show('main');
    u.place = h('div', { class: 'rel-place', 'data-rel': 'place' });
    u.rank = h('div', { class: 'rel-rank', 'data-rel': 'rank' });
    // Each religion's part of the world at every date.
    const mixes: Mix[] = Y.map((y) => { const w = worldAt(y).by, all = Object.values(w).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(w).map(([c, v]) => [c, (v / all) * 100])); });
    u.chart = areas(mixes, L('Each religion’s part of the world’s people through time', 'La parte de la población mundial de cada religión a lo largo del tiempo'), (y) => { this.stop(); this.date(y); });
    u.spans = h('div', { class: 'rel-spans', 'data-rel': 'spans' });
    for (const s of leaders()) {
      const mid = s.to === LAST ? null : Y[Math.round((indexOf(s.from) + indexOf(s.to)) / 2)];
      const b = h('button', { type: 'button', class: 'rel-span', 'data-from': String(s.from), 'data-to': String(s.to) },
        h('span', { class: 'rel-span-y' }, s.to === LAST ? `${dateText(s.from)} – ${L('today', 'hoy')}` : spanText(s.from, s.to)),
        h('span', { class: 'rel-span-who' }, ...s.who.map((c) => h('span', null, h('i', { class: 'rel-sw', style: `background: ${codeColor(c)}` }), `${family(c).icon} ${codeName(c)}`))));
      b.addEventListener('click', () => { this.stop(); this.date(mid); });
      u.spans.append(b);
    }
    return h('div', null,
      h('div', { class: 'rel-when' }, u.date, h('div', { class: 'rel-btns' }, nav(-1, L('Earlier', 'Antes'), ChevronLeft), u.play, nav(1, L('Later', 'Después'), ChevronRight), today)),
      u.range, quick, u.lead, pick, u.place,
      h('div', { class: 'sec-title' }, L('Followers at this date', 'Seguidores en esta fecha')), u.rank,
      h('div', { class: 'sec-title' }, L('The whole world through time', 'El mundo entero a lo largo del tiempo')), u.chart.el,
      h('p', { class: 'muted small' }, L('Part of all people, in per cent. Drag along it to go to a date. The last centuries have more room than the first ones.', 'Parte de toda la gente, en porcentaje. Arrastra para ir a una fecha. Los últimos siglos tienen más espacio que los primeros.')),
      h('div', { class: 'sec-title' }, L('The largest religion, age by age', 'La religión más grande, época por época')),
      h('p', { class: 'muted small' }, L('Two or three together: too close to call. The thousands of local religions are left out: together they had more people than any other until about 1500, but they were never one religion.', 'Dos o tres juntas: demasiado parejas para saberlo. Los miles de religiones locales quedan fuera: juntas reunían a más gente que cualquier otra hasta hacia 1500, pero nunca fueron una sola religión.')),
      u.spans,
      this.notes());
  }

  private notes(): HTMLElement {
    const p = (t: string) => h('p', null, t);
    return h('details', { class: 'rel-notes small' }, h('summary', null, L('How sure are these numbers?', '¿Qué tan seguras son estas cifras?')),
      p(L('Nobody counted believers before about 1850. The figures before then are estimates made for Mundora from historians’ books: what part of the people of each place followed what, times how many lived there. They give the shape of the story, not exact counts.', 'Nadie contaba creyentes antes de 1850, más o menos. Las cifras anteriores son estimaciones hechas para Mundora a partir de libros de historiadores: qué parte de la gente de cada lugar seguía qué, por cuánta gente vivía allí. Dan la forma de la historia, no recuentos exactos.')),
      p(L('Many people followed more than one: in China ancestors, Daoist gods and the Buddha together; in Japan Shinto and Buddhism. Each person is counted once, under the one that shaped most of their life.', 'Mucha gente seguía más de una: en China, los antepasados, los dioses taoístas y Buda a la vez; en Japón, el sintoísmo y el budismo. Cada persona se cuenta una vez, en la que más marcaba su vida.')),
      p(L('For 2010 and 2020 the figures are the Pew Research Center’s, by the religion people say is theirs. It counts about nine in ten Chinese people as having no religion, though many of them honour their ancestors or visit temples.', 'Para 2010 y 2020 las cifras son del Pew Research Center, según la religión que cada persona dice tener. Cuenta a unos nueve de cada diez chinos como personas sin religión, aunque muchos honran a sus antepasados o van a templos.')),
      p(L('The map uses today’s borders and provinces at every date, because the people are counted by them.', 'El mapa usa las fronteras y provincias de hoy en todas las fechas, porque la población se cuenta según ellas.')));
  }

  /** What moves with the date. */
  private update() {
    if (!this.body || !ready()) return;
    const y = yearNow(), u = this.ui;
    this.page?.ui.update(Math.max(FIRST, y));
    if (!u.date) return;
    const early = y < FIRST;
    u.date.textContent = this.app.when == null ? L('Today', 'Hoy') : dateTitle(y);
    if (u.range) { u.range.value = String(Math.round(indexOf(y))); u.range.setAttribute('aria-valuetext', dateText(this.app.when)); }
    u.chart?.at(y);
    const yy = Math.max(FIRST, y), rank = rankingAt(yy);
    const real = rank.filter(([c]) => { const f = family(c); return !f.many && !f.none; }), top = real[0];
    const close = real.filter(([, v]) => v >= top[1] * closeTo(yy)), now = this.app.when == null, names = close.map(([c]) => codeName(c)).join(' / ');
    u.lead!.textContent = early ? L('These maps start in 3000 BC.', 'Estos mapas empiezan en 3000 a. C.')
      : close.length > 1 ? L('The largest in {0}: {1}. Too close to call.', 'Las más grandes en {0}: {1}. Demasiado parejas para saberlo.', dateText(yy), names)
      : now ? L('The largest today: {0}, {1}, {2} of everyone.', 'La más grande hoy: {0}, {1}, el {2} de toda la gente.', names, peopleText(top[1]), percent(top[2]))
      : L('The largest in {0}: {1}, {2}, {3} of everyone.', 'La más grande en {0}: {1}, {2}, el {3} de toda la gente.', dateText(yy), names, peopleText(top[1]), percent(top[2]));
    const branch = this.shown() === 'branch';
    const list = branch ? rankingAt(yy, true) : rank;
    const max = Math.max(...list.map(([, v]) => v), 0.001);
    const row = ([c, v, pc]: [string, number, number]) => {
      const f = family(c), page = f.profile && profileRef(f.profile);
      const b = h(page ? 'button' : 'div', { ...(page ? { type: 'button' } : {}), class: 'rel-row', 'data-rel-row': c },
        h('span', { class: 'rel-row-n' }, `${f.icon} ${codeName(c, branch)}`), h('span', { class: 'rel-row-v' }, `${manyPeople(v)} · ${percent(pc)}`),
        h('span', { class: 'rel-bar' }, h('i', { style: `width: ${Math.max(0.6, (v / max) * 100).toFixed(1)}%; background: ${codeColor(c, branch)}` })));
      if (page) b.addEventListener('click', () => void this.setPage(f.profile!));
      return b;
    };
    const many = list.filter(([c]) => family(c).many), none = list.filter(([c]) => family(c).none), rest = list.filter(([c]) => !family(c).many && !family(c).none);
    const small = rest.slice(12), kids: HTMLElement[] = rest.slice(0, 12).map(row);
    if (small.length) kids.push(h('details', { class: 'rel-more', open: this.more }, h('summary', { onclick: () => { this.more = !this.more; } }, L('{0} smaller ones', '{0} más pequeñas', small.length)), ...small.map(row)));
    if (many.length) kids.push(h('div', { class: 'rel-sub' }, L('Not one religion but thousands of local ones', 'No una religión, sino miles de religiones locales')), ...many.map(row));
    if (none.length) kids.push(h('div', { class: 'rel-sub' }, L('No religion', 'Sin religión')), ...none.map(row));
    u.rank!.replaceChildren(...kids);
    this.placeBox();
  }
  private more = false;

  // ---- A place ---------------------------------------------------------------------------------------------------------

  private setPlace(id: string) {
    this.place = id;
    if (this.page || this.tab !== 'time') { this.card(id); return; }
    this.placeBox(true);
    this.ui.place?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  private placeBox(fresh = false) {
    const box = this.ui.place;
    if (!box) return;
    if (!this.place) { this.ui.placeView = undefined; box.replaceChildren(h('p', { class: 'muted small' }, L('Tap a place on the map to see what its people followed, and when that changed.', 'Toca un lugar del mapa para ver qué seguía su gente y cuándo cambió.'))); return; }
    if (!fresh && this.ui.placeView?.id === this.place) { this.ui.placeView.update(); return; }
    const id = this.place, view = this.placeView(id), people = h('span', { class: 'muted small' });
    this.ui.placeView = { ...view, update: () => { people.textContent = this.peopleText(id); view.update(); } };
    box.replaceChildren(h('div', { class: 'rel-place-head' }, h('b', null, `📍 ${placeName(id)}`), people), ...view.parts());
    this.ui.placeView.update();
  }
  /** Only the rows are made again for a new date: the chart stays where it is, for the finger dragging along it. Their room
   * grows with them but does not shrink, or the chart would go up and down as religions come and go. */
  private placeView(id: string): PlaceView {
    const chart = this.placeAreas(id), turns = this.turns(id);
    let rows = this.placeRows(id);
    return {
      id, parts: () => [rows, chart.el, turns],
      update: () => {
        const next = this.placeRows(id), room = rows.offsetHeight;
        if (room) next.style.minHeight = `${room}px`;
        rows.replaceWith(next);
        rows = next;
        chart.at(Math.max(FIRST, yearNow()));
      },
    };
  }
  private peopleText(id: string): string {
    const y = yearNow(), n = y < FIRST ? 0 : peopleIn(id, y);
    return n < 1 ? '' : peopleText(n / 1e6);
  }
  /** What the people of a place followed at the date, with the branches of each. */
  private placeRows(id: string): HTMLElement {
    const y = yearNow(), m = mixAt(id, y);
    if (y < FIRST) return h('p', { class: 'small' }, L('These maps start in 3000 BC.', 'Estos mapas empiezan en 3000 a. C.'));
    if (!settled(m)) return h('p', { class: 'small' }, L('Nobody lived here yet, as far as is known.', 'Que se sepa, aquí todavía no vivía nadie.'));
    return h('div', { class: 'rel-rank' }, ...ranked(byFamily(m)).filter(([, v]) => v >= 0.05).slice(0, 8).map(([c, v]) => {
      const br = ranked(m).filter(([k]) => famCode(k) === c), f = family(c);
      return h('div', { class: 'rel-row' }, h('span', { class: 'rel-row-n' }, `${f.icon} ${codeName(c)}`), h('span', { class: 'rel-row-v' }, percent(v)),
        h('span', { class: 'rel-bar' }, h('i', { style: `width: ${Math.max(0.6, v).toFixed(1)}%; background: ${codeColor(c)}` })),
        br.some(([k]) => k !== c) ? h('span', { class: 'rel-row-b muted small' }, br.filter(([, w]) => w >= 0.05).map(([k, w]) => `${codeName(k, true)} ${percent(w)}`).join(' · ')) : null);
    }));
  }
  private placeAreas(id: string): Areas {
    return areas(years().map((y) => { const m = mixAt(id, y); return settled(m) ? byFamily(m) : {}; }), L('The religions of {0} through time', 'Las religiones de {0} a lo largo del tiempo', placeName(id)), (y) => { this.stop(); this.date(y); });
  }
  /** When a place's main religion changed. */
  private turns(id: string): HTMLElement {
    const out: { from: number; c: string }[] = [];
    for (const y of years()) {
      const m = mixAt(id, y);
      if (!settled(m)) continue;
      const c = ranked(byFamily(m))[0][0];
      if (out[out.length - 1]?.c !== c) out.push({ from: y, c });
    }
    const box = h('div', { class: 'rel-turns' });
    out.forEach((t, i) => {
      const b = h('button', { type: 'button', class: 'rel-turn', 'data-turn': t.c }, h('i', { class: 'rel-sw', style: `background: ${codeColor(t.c)}` }), pair(i || t.from > FIRST ? L('from {0}', 'desde {0}', dateText(t.from)) : L('at first', 'al principio'), codeName(t.c)));
      b.addEventListener('click', () => { this.stop(); this.date(t.from); });
      box.append(b);
    });
    return box;
  }

  /** A place's card, when the panel is closed (or shows a page). It follows the date while it is open. */
  private card(id: string) {
    const view = this.placeView(id), extra = h('div', { class: 'religions rel-card', 'data-rel': 'card', 'aria-live': 'off' }, ...view.parts());
    this.placeCard = { view, handle: this.shell.card.showCustom('🛐', placeName(id), this.cardSub(id), [], this.cardLinks(id), [], undefined, extra) };
    view.update();
  }
  private followCard() {
    const c = this.placeCard;
    if (!c) return;
    if (!c.handle.shown) { this.placeCard = null; return; }
    c.view.update();
    c.handle.set(this.cardSub(c.view.id), this.cardLinks(c.view.id));
  }
  private cardSub(id: string): string {
    return [L('Religion, {0}', 'Religión, {0}', dateText(this.app.when)), this.peopleText(id)].filter(Boolean).join(' · ');
  }
  private cardLinks(id: string): CardLink[] {
    const iso = id.slice(0, 3), m = mixAt(id, yearNow());
    const top = settled(m) ? ranked(byFamily(m))[0] : undefined, pg = top && family(top[0]).profile;
    const links: CardLink[] = [];
    if (top && pg && this.page?.p.id !== pg) links.push({ label: `${family(top[0]).icon} ${L('About: {0}', 'Más sobre: {0}', codeName(top[0]))}`, onClick: () => void this.open(pg) });
    if (this.app.when == null) links.push({ label: L('The country’s card', 'La ficha del país'), onClick: () => this.app.select(iso) });
    return links;
  }

  // ---- The religions ---------------------------------------------------------------------------------------------------

  private pagesTab(): HTMLElement {
    const item = (p: ProfileRef): HTMLElement => {
      const b = h('button', { type: 'button', class: 'rel-tie', 'data-rel-open': p.id, style: `--rel: ${p.codes[0] ? codeColor(famCode(p.codes[0])) : '#8b8b86'}` },
        h('span', { class: 'rel-emblem sm' }, p.icon),
        h('span', null, h('b', null, tx(p.name)), h('span', { class: 'muted small' }, [p.kind === 'many' ? '' : p.y < FIRST ? tx(p.place) : `${dateText(p.y)}, ${tx(p.place)}`, p.people ? L('{0} today', '{0} hoy', peopleText(p.people)) : ''].filter(Boolean).join(' · ')), h('span', { class: 'small' }, tx(p.short))));
      b.addEventListener('click', () => void this.setPage(p.id));
      return b;
    };
    const all = profiles(), bySize = (a: ProfileRef, b: ProfileRef) => (b.people ?? 0) - (a.people ?? 0) || a.y - b.y;
    const group = (title: string, list: ProfileRef[], note?: string): HTMLElement[] => (list.length ? [h('div', { class: 'sec-title' }, title), ...(note ? [h('p', { class: 'muted small' }, note)] : []), ...list.map(item)] : []);
    const el = h('div', null, h('p', { class: 'small' }, L('Each page tells how a religion began, what it teaches, its sacred books and who wrote them, its people, its branches, and how it grew on the map.', 'Cada página cuenta cómo empezó una religión, qué enseña, sus libros sagrados y quién los escribió, sus personas, sus ramas y cómo creció en el mapa.')));
    add(el, englishNote());
    el.append(
      ...group(L('Living religions', 'Religiones vivas'), all.filter((p) => p.kind === 'living').sort(bySize)),
      ...group(L('Thousands of local religions', 'Miles de religiones locales'), all.filter((p) => p.kind === 'many').sort(bySize), L('Each people had its own. A page each for what they share.', 'Cada pueblo tenía la suya. Una página para lo que comparten.')),
      ...group(L('Religions of the past', 'Religiones del pasado'), all.filter((p) => p.kind === 'ancient').sort((a, b) => a.y - b.y)),
    );
    return el;
  }
}
