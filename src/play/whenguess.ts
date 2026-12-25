// Guess the date (v0.67.0): the globe at a hidden date, with its borders (or, deep in time, its continents) and no
// names; which of four dates is it? 1,000 points for the right one, 250 for the one next to it in time; the names of
// the time cost 400. Four rounds of history, one from each era, then one of deep time. A daily round, the same for
// everyone. The Time machine draws the Earth of the date and keeps the date out of sight (then/machine.ts `secret`).
import { Share2, RotateCcw, Tags } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { TimeMachine } from '../then/machine';
import { resultCard } from '../ui/result';
import { h, icon, clear } from '../ui/dom';
import { fmtNumber, tx } from '../app/i18n';
import { stops, stopAt } from '../then/when';
import { dateText, dateTitle } from '../then/filters';
import { seeded } from './route';
import { starText } from './score';
import { WHEN_ROUNDS, WHEN_ERAS, whenChoices, historyApart, deepApart, whenPoints, whenStars, sample } from './logic';
import { saveRun, loadRun, endRun } from './runs';
import { recordGame, type Badge } from '../learn/progress';
import { shareText } from './pin';
import { L, type PlayHost, type HostGame } from './host';

interface Round { y: number; deep: boolean; choices: number[]; pick: number | null; names: boolean; view: [number, number, number] }
/** Today's round as far as it went: the points so far, and each round's answer and whether the names were shown. */
interface WhenRun { pts: number[]; rounds: [number | null, boolean][] }
interface State { day?: string; rounds: Round[]; i: number; pts: number[]; done: { score: number; stars: 1 | 2 | 3; badges: Badge[] } | null; fold: boolean }

/** Where the globe looks in each era's rounds: where the borders of the time tell most. */
const VIEWS: [number, number, number][][] = [
  [[35, 32, 1.6], [60, 32, 1.4]],
  [[30, 40, 1.3], [70, 35, 1.3], [15, 42, 1.5]],
  [[10, 45, 1.4], [-60, 10, 1.2], [60, 30, 1.3]],
  [[15, 40, 1.3], [20, 5, 1.3], [100, 25, 1.3], [-70, 0, 1.2]],
];

export class GuessTheDate implements HostGame {
  private st: State | null = null;
  /** The date on the globe before the game, put back after it. */
  private before: number | null = null;
  back: (() => void) | null = null;
  constructor(private app: App, private shell: Shell, private host: PlayHost) {}
  private get card() { return this.host.card; }
  private get then(): TimeMachine | null { return window.atlas?.then ?? null; }
  get info() {
    const s = this.st;
    return s ? { i: s.i, pts: [...s.pts], done: s.done ? { score: s.done.score, stars: s.done.stars } : null, round: s.rounds[s.i] ? { y: s.rounds[s.i].y, deep: s.rounds[s.i].deep, choices: [...s.rounds[s.i].choices], pick: s.rounds[s.i].pick, names: s.rounds[s.i].names } : null } : null;
  }

  async start(o: { day?: string } = {}) {
    const then = this.then;
    const years = then ? await then.borderYears().catch(() => [] as number[]) : [];
    const hist = years.filter((y) => y >= -3000 && y <= 2000);
    if (!then || hist.length < 20) { this.shell.toast(L('This game needs its maps; check your connection.', 'Este juego necesita sus mapas; revisa tu conexión.')); return; }
    const rand = seeded(o.day ? `when:${o.day}` : `${Date.now()}:${Math.random()}`);
    const rounds: Round[] = [];
    WHEN_ERAS.forEach(([a, b], k) => {
      const era = hist.filter((y) => y >= a && y <= b);
      for (const y of sample(rand, era, era.length)) {
        const choices = whenChoices(rand, hist, y, historyApart);
        if (!choices) continue;
        rounds.push({ y, deep: false, choices, pick: null, names: false, view: VIEWS[k][Math.floor(rand() * VIEWS[k].length)] });
        break;
      }
    });
    // The history rounds in no particular order, then deep time.
    const order = sample(rand, rounds, rounds.length);
    const deep = stops().filter((s) => s.ago != null && s.ago >= 30e6 && s.ago <= 700e6).map((s) => s.y);
    for (const y of sample(rand, deep, deep.length)) {
      const choices = whenChoices(rand, deep, y, deepApart);
      if (choices) { order.push({ y, deep: true, choices, pick: null, names: false, view: [Math.round(rand() * 120 - 30), 0, 1] }); break; }
    }
    if (order.length < WHEN_ROUNDS) { this.shell.toast(L('This game needs its maps; check your connection.', 'Este juego necesita sus mapas; revisa tu conexión.')); return; }
    if (!this.host.current || this.host.current !== this) this.before = this.app.when;
    await this.host.enter(this, { labels: { seas: true } });
    // The date of the game stays out of the address and the saved state (app.ts Lent).
    this.app.lend(this, { when: { y: this.before } });
    this.st = { day: o.day, rounds: order.slice(0, WHEN_ROUNDS), i: 0, pts: [], done: null, fold: false };
    // Today's round left mid-way: the answers given stay.
    const run = o.day ? loadRun<WhenRun>('when', o.day) : null;
    const s = this.st;
    if (run && run.rounds.length === s.rounds.length) {
      run.rounds.forEach(([pick, names], k) => { s.rounds[k].pick = pick; s.rounds[k].names = names; });
      s.pts = run.pts;
      const open = s.rounds.findIndex((r) => r.pick == null);
      s.i = open >= 0 ? open : s.rounds.length - 1;
      if (open < 0) { this.show(); this.next(); return; }
    }
    this.show();
  }

  private keep() {
    const s = this.st;
    if (s?.day && !s.done) saveRun('when', s.day, { pts: s.pts, rounds: s.rounds.map((r) => [r.pick, r.names]) } satisfies WhenRun);
  }

  /** The round's date on the globe, hidden until it is answered. */
  private show() {
    const s = this.st, r = s?.rounds[s.i], then = this.then;
    if (!s || !r || !then) return;
    then.hide({ names: r.names || r.pick != null });
    this.app.setWhen(r.y);
    this.refit();
    this.render();
  }

  refit() {
    const r = this.st?.rounds[this.st.i];
    if (r) this.app.renderer.view.flyTo({ lon: r.view[0], lat: r.view[1], zoom: r.view[2] });
  }

  /** The globe as it was before the game: its date, shown again. */
  private restore() {
    const then = this.then;
    then?.hide(null);
    this.app.giveBack(this);
    this.app.setWhen(this.before);
    if (this.before != null && then && !then.isOpen) then.open();
  }

  async stop() { if (!this.st) return; this.st = null; this.restore(); await this.host.leave(this); }
  drop() { if (!this.st) return; this.st = null; this.restore(); }
  /** Taps on the map are the game's while it plays (a place's card would tell the date). */
  tap(): boolean { return !!this.st && !this.st.done; }
  draw() { /* The Time machine draws the Earth of the date. */ }

  names() {
    const s = this.st, r = s?.rounds[s.i];
    if (!s || !r || r.pick != null || r.names) return;
    r.names = true;
    this.keep();
    this.then?.hide({ names: true });
    this.render();
  }

  guess(k: number) {
    const s = this.st, r = s?.rounds[s.i];
    if (!s || !r || r.pick != null) return;
    r.pick = k;
    const off = Math.abs(k - r.choices.indexOf(r.y));
    s.pts.push(whenPoints(off, r.names));
    this.keep();
    this.then?.hide({ names: true });
    this.render();
  }

  next() {
    const s = this.st;
    if (!s || s.rounds[s.i].pick == null) return;
    if (s.i + 1 < s.rounds.length) { s.i++; this.show(); return; }
    const score = s.pts.reduce((a, b) => a + b, 0);
    const stars = whenStars(score);
    const feats = s.rounds.every((r) => r.pick != null && r.choices[r.pick] === r.y && !r.names) ? ['when-all'] : [];
    if (s.day) endRun('when');
    const badges = recordGame('when', { score, stars, feats, day: s.day });
    s.done = { score, stars, badges };
    this.render();
    if (badges.length) this.shell.toast(`${badges[0].icon} ${L('New badge', 'Nueva insignia')}: ${tx(badges[0])}`, 4000);
  }

  /** What the date was: its name among the stops, or the border map's year. */
  private what(r: Round): string {
    const stop = stopAt(r.y);
    if (stop) return tx(stop);
    const label = !r.deep ? this.then?.borderLabel(r.y) : null;
    return label ? L('Borders as of {0}', 'Fronteras de {0}', label) : '';
  }

  render() {
    const s = this.st;
    clear(this.card);
    if (!s) return;
    const title = `🕰️ ${s.day ? L('Daily Guess the date', 'Adivina la fecha del día') : L('Guess the date', 'Adivina la fecha')} · ${s.done ? L('Result', 'Resultado') : `${s.i + 1}/${s.rounds.length}`}`;
    this.card.append(this.host.head(title, { fold: s.fold, onFold: () => { s.fold = !s.fold; this.render(); }, onClose: () => void this.stop() }));
    const total = s.pts.reduce((a, b) => a + b, 0);
    const mark = (r: Round): 'ok' | 'near' | 'miss' => { const off = r.pick == null ? 9 : Math.abs(r.pick - r.choices.indexOf(r.y)); return off === 0 ? 'ok' : off === 1 ? 'near' : 'miss'; };
    if (s.done) {
      const res = resultCard({ stars: s.done.stars, score: fmtNumber(s.done.score), unit: L('points', 'puntos'), sub: L('Out of {0}', 'De {0}', fmtNumber(1000 * WHEN_ROUNDS)),
        rows: s.rounds.map((r, i) => ({ icon: r.deep ? '🌋' : '🗺️', name: dateTitle(r.y), value: fmtNumber(s.pts[i] ?? 0), mark: mark(r), detail: this.what(r) })) });
      this.card.append(res);
      const share = h('button', { type: 'button', class: 'pill', 'data-game': 'share' }, icon(Share2, 16), L('Share', 'Compartir'));
      share.addEventListener('click', () => void shareText(this.shell, `🕰️ ${L('Guess the date', 'Adivina la fecha')}${s.day ? ` ${s.day}` : ''} ${starText(s.done!.stars)} ${fmtNumber(s.done!.score)}\n${s.rounds.map((r) => ({ ok: r.names ? '🟨' : '🟩', near: '🟧', miss: '🟥' })[mark(r)]).join('')}`));
      const again = h('button', { type: 'button', class: 'pill primary', 'data-game': 'again' }, icon(RotateCcw, 16), s.day ? L('More games', 'Más juegos') : L('Play again', 'Jugar otra vez'));
      again.addEventListener('click', () => { if (s.day) { void this.stop(); this.back?.(); } else void this.start(); });
      res.append(h('div', { class: 'result-actions' }, share, again));
      return;
    }
    const r = s.rounds[s.i];
    const answered = r.pick != null;
    this.card.append(h('div', { class: 'quiz-q' }, answered ? dateTitle(r.y) : r.deep ? L('When were the continents like this?', '¿Cuándo estaban así los continentes?') : L('When were the borders like this?', '¿Cuándo eran así las fronteras?')));
    if (s.fold) return;
    if (!answered) {
      this.card.append(h('div', { class: 'tool-hint' }, r.deep ? L('Turn the globe: where are the continents?', 'Gira el globo: ¿dónde están los continentes?') : L('Turn the globe and look at the borders, then pick a date.', 'Gira el globo y mira las fronteras; luego elige una fecha.')));
      const opts = h('div', { class: 'quiz-opts' }, ...r.choices.map((y, k) => {
        const b = h('button', { type: 'button', class: 'pill quiz-opt', 'data-when': String(y) }, dateTitle(y));
        b.addEventListener('click', () => this.guess(k));
        return b;
      }));
      const names = h('button', { type: 'button', class: `pill sm${r.names ? ' on' : ''}`, 'data-game': 'names' }, icon(Tags, 15), r.names ? L('Names shown', 'Nombres visibles') : L('Show the names (−400)', 'Mostrar los nombres (−400)'));
      names.disabled = r.names;
      names.addEventListener('click', () => this.names());
      this.card.append(opts, h('div', { class: 'hop-actions' }, names), h('div', { class: 'hop-stats' }, `${L('Score', 'Puntos')}: ${fmtNumber(total)}`));
      return;
    }
    const off = Math.abs(r.pick! - r.choices.indexOf(r.y));
    const pts = s.pts[s.i] ?? 0;
    this.card.append(h('div', { class: `quiz-fb ${off === 0 ? 'ok' : 'bad'}` },
      off === 0 ? L('Right: {0} points.', '¡Correcto! {0} puntos.', fmtNumber(pts)) : off === 1 ? L('Close: it was {0}. {1} points.', 'Cerca: era {0}. {1} puntos.', dateText(r.y), fmtNumber(pts)) : L('It was {0}.', 'Era {0}.', dateText(r.y))));
    const what = this.what(r);
    if (what) this.card.append(h('div', { class: 'hop-stats' }, what));
    const next = h('button', { type: 'button', class: 'pill sm primary', 'data-game': 'next' }, s.i + 1 < s.rounds.length ? L('Next date', 'Siguiente fecha') : L('See the result', 'Ver el resultado'));
    next.addEventListener('click', () => this.next());
    this.card.append(h('div', { class: 'hop-actions' }, next), h('div', { class: 'hop-stats' }, `${L('Score', 'Puntos')}: ${fmtNumber(total)}`));
  }
}
