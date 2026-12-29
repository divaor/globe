// Add-ons (v0.58.0): plays a pack's quizzes, daily challenges and guided tours on the map, in a card like Learn's.
// Questions may show a picture or a sound, ask to tap a place on the Earth or another world, put things in order, or
// show the sky or the solar system; tours fly between the Earth, the worlds, the sky and the galaxy with the pack's
// music, its sounds and the voice reading each stop. Only one of these, a Learn quiz or tour, or a map game, is on
// the map at a time.
import { X, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Play, Pause, RotateCcw, Map as MapIcon, Volume2, VolumeX, Music } from 'lucide';
import { geoDistance } from 'd3-geo';
import { h, icon, clear, add, topWhenNew } from '../ui/dom';
import { L, Lc, t, lang, fmtNumber, fileLang, appLocale } from '../app/i18n';
import { clipEl, stopClip, playClip, duckMusic } from '../ui/audio';
import { canSpeak, narrationOn, setNarrationOn, speak, stopSpeaking, sentences } from '../ui/narrator';
import { keepAwake } from '../ui/wake';
import { zoomable } from '../ui/zoom';
import { resultCard } from '../ui/result';
import { tapNear } from '../play/pick';
import { shareText } from '../play/pin';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { RenderSettings } from '../engine/renderer';
import type { Addons, Live } from './addons';
import type { Daily, LonLat, MediaRef, Quiz, Tour, WorldId } from './format';
import { quizRound, dailyRound, radiusOf, seeded, hash, type RQ, type Words } from './questions';
import { packProgress, today } from './progress';
import { openItem } from './cards';
import { customTag } from './tag';
import { ptx } from './text';
import type { ViewShow } from './view';
import { soundtrack, musicWanted, bgWanted, MUSIC_KEY } from './soundtrack';

const quizStars = (s: number, n: number) => (n && s / n >= 0.9 ? 3 : n && s / n >= 0.6 ? 2 : 1);

interface QuizRun {
  live: Live; title: string; icon: string; qs: RQ[]; i: number; score: number; answered: boolean; peek: boolean;
  quiz?: Quiz; daily?: { def: Daily; day: string };
  labels: RenderSettings['labels'] | null;
  fb?: { ok: boolean; text: string };
  done?: boolean;
}
interface TourRun {
  live: Live; tour: Tour; i: number; auto: boolean; fold: boolean; timer: number; after: number; at: number;
  voice: 'off' | 'reading' | 'done';
}

export interface PlayerHost {
  app: App; shell: Shell; addons: Addons; view: ViewShow;
  /** Closes a Learn quiz or tour and a map game before one of these starts. */
  closeOthers: () => Promise<void>;
  countryName: (iso3: string) => string;
}

export class AddonPlayer {
  private card: HTMLElement;
  private quiz: QuizRun | null = null;
  private tour: TourRun | null = null;
  /** The tour's music: one element, looped or played through its list. */
  private music: HTMLAudioElement | null = null;
  private playlist: string[] = [];
  private track = 0;
  private volume = 0.5;
  private sound: HTMLAudioElement | null = null;

  constructor(private p: PlayerHost) {
    this.card = h('section', { class: 'learn-card glass addon-card', hidden: true, 'data-addon-player': '' });
    p.app.root.append(this.card);
    new ResizeObserver(() => this.inset()).observe(this.card);
    // A tap question's answer is a tap on the map (on the Earth or the world shown); while a quiz is on, the map's
    // taps are the quiz's (a country's card would open under the question).
    p.shell.tapHandlers.unshift((_x, _y, g) => {
      const q = this.quiz;
      if (!q || q.done) return false;
      const cur = q.qs[q.i];
      if (cur?.kind === 'tap' && !q.answered && g) this.answerTap(g as LonLat);
      return true;
    });
  }

  get busy() { return !!this.quiz || !!this.tour; }
  /** A quiz is on and its results aren't up yet: no name under the pointer. */
  get asking() { return !!this.quiz && !this.quiz.done; }

  /** The map centres below the card and, on a phone, above the dock and its chips (v0.101.0), as in the app's own
   *  lessons; Time travel's bars set the bottom themselves. */
  private inset() {
    const v = this.p.app.renderer.view;
    if (!this.busy || this.card.hidden) return;
    const r = this.card.getBoundingClientRect();
    v.insetTop = r.height ? Math.round(r.bottom + 8) : 0;
    if (!this.p.app.mode) {
      const tops = matchMedia('(max-width: 720px)').matches ? ['.dock', '.chips', '.legend'].map((x) => document.querySelector<HTMLElement>(x)?.getBoundingClientRect()).filter((b): b is DOMRect => !!b && b.height > 0).map((b) => b.top) : [];
      v.insetBottom = tops.length ? Math.max(0, Math.round(window.innerHeight - Math.min(...tops) + 6)) : 0;
    }
    this.p.app.renderer.requestRender();
  }

  async close() {
    this.stopTourRun();
    await this.stopQuiz();
  }

  private async begin() {
    await this.p.closeOthers();
    await this.close();
    this.p.shell.sheet.close();
    this.p.view.begin();
  }

  private async finishAll() {
    this.card.hidden = true;
    this.card.classList.remove('peek');
    this.p.app.renderer.view.insetTop = 0;
    if (!this.p.app.mode) this.p.app.renderer.view.insetBottom = 0;
    this.p.view.clear();
    stopClip();
    await this.p.view.end();
  }

  private words(): Words {
    return {
      tr: ptx, country: this.p.countryName,
      year: (y) => (y < 0 ? L('{0} BC', '{0} a. C.', -y) : String(y)),
      yes: L('True', 'Verdadero'), no: L('False', 'Falso'),
      earliest: L('Earliest', 'Más antiguo'), latest: L('Latest', 'Más reciente'),
      ask: (ask, show) => {
        const audio = show === 'audio';
        switch (ask) {
          case 'name': return audio ? L('What are you hearing?', '¿Qué estás oyendo?') : show === 'img' ? L('What is this?', '¿Qué es esto?') : L('Which one is it?', '¿Cuál es?');
          case 'by': return audio ? L('Who made what you are hearing?', '¿Quién hizo lo que estás escuchando?') : L('Who made “{name}”?', '¿Quién hizo «{name}»?');
          case 'cat': return audio ? L('What kind is what you are hearing?', '¿De qué tipo es lo que estás escuchando?') : L('What kind is “{name}”?', '¿De qué tipo es «{name}»?');
          case 'era': return audio ? L('Which era is what you are hearing from?', '¿De qué época es lo que estás escuchando?') : L('Which era is “{name}” from?', '¿De qué época es «{name}»?');
          case 'country': return audio ? L('Which country is what you are hearing from?', '¿De qué país es lo que estás escuchando?') : L('Which country is “{name}” from?', '¿De qué país es «{name}»?');
          case 'year': return audio ? L('When is what you are hearing from?', '¿De cuándo es lo que estás escuchando?') : L('When is “{name}” from?', '¿De cuándo es «{name}»?');
          case 'where': return L('Where is “{name}”? Tap it on the map.', '¿Dónde está «{name}»? Tócalo en el mapa.');
          case 'order': return L('Put them in order of time, earliest first.', 'Ordénalos en el tiempo, del más antiguo al más reciente.');
          case 'fact': return L('Which has more {fact}?', '¿Cuál tiene más {fact}?');
          default: return '';
        }
      },
    };
  }

  // ---- quizzes --------------------------------------------------------------------------------------------------

  async startQuiz(live: Live, id: string) {
    const quiz = live.pack.quizzes?.find((q) => q.id === id);
    if (!quiz) return;
    await this.begin();
    const qs = quizRound(live.pack, quiz, this.words(), seeded(hash(`${id}:${Date.now()}:${Math.random()}`)));
    if (!qs.length) { this.p.shell.toast(L('This quiz has no questions to ask.', 'Este concurso no tiene preguntas para hacer.')); await this.finishAll(); return; }
    this.quiz = { live, title: ptx(quiz.name), icon: quiz.icon ?? live.pack.icon ?? '🧩', qs, i: 0, score: 0, answered: false, peek: false, quiz, labels: null };
    soundtrack.play(live, quiz.music, quiz.volume ?? 0.4);
    await this.prepare();
  }

  /** A pack's daily challenge: today's questions, or today's result when played already. */
  async startDaily(live: Live, id: string) {
    const def = live.pack.dailies?.find((d) => d.id === id);
    if (!def) return;
    const day = today();
    const done = packProgress(live.id).dailies[id]?.[day];
    if (done) { this.dailyDone(live, def, done); return; }
    await this.begin();
    const qs = dailyRound(live.pack, def, day, this.words());
    if (!qs.length) { this.p.shell.toast(L('This challenge has no questions to ask.', 'Este reto no tiene preguntas para hacer.')); await this.finishAll(); return; }
    this.quiz = { live, title: ptx(def.name), icon: def.icon ?? '🗓️', qs, i: 0, score: 0, answered: false, peek: false, daily: { def, day }, labels: null };
    soundtrack.play(live, def.music, def.volume ?? 0.4);
    await this.prepare();
  }

  /** The number of a day's challenge (from the day the pack was installed: #1 on the first day). */
  dailyNumber(live: Live, day = today()) {
    const [y, m, d] = day.split('-').map(Number);
    const start = new Date(live.stored.installed); start.setHours(12, 0, 0, 0);
    return Math.max(1, Math.round((new Date(y, m - 1, d, 12).getTime() - start.getTime()) / 864e5) + 1);
  }

  /** Today's line of a pack daily: done or not, its result and share line. */
  dailyLine(live: Live, def: Daily) {
    const day = today(), r = packProgress(live.id).dailies[def.id]?.[day];
    return {
      done: !!r,
      title: `${ptx(def.name)} · ${ptx(live.pack.name)}`,
      desc: r ? `${L('Done', 'Hecho')}: ${r.s}/${r.n}` : ptx(def.desc) || L('{0} questions, new every day', '{0} preguntas, nuevas cada día', def.count ?? 5),
      share: r ? `${def.icon ?? '🗓️'} ${ptx(def.name)}: ${r.s}/${r.n}` : null,
    };
  }

  private dailyDone(live: Live, def: Daily, r: { s: number; n: number }) {
    const body = h('div', { class: 'addons' });
    const share = h('button', { type: 'button', class: 'pill sm primary' }, L('Share', 'Compartir'));
    share.addEventListener('click', () => void shareText(this.p.shell, `${def.icon ?? '🗓️'} ${ptx(def.name)} (${ptx(live.pack.name)}) · ${new Date().toLocaleDateString(appLocale(), { day: 'numeric', month: 'long' })}: ${r.s}/${r.n}\n${location.origin}${location.pathname}`));
    add(body, resultCard({ stars: quizStars(r.s, r.n), score: `${r.s}`, unit: `/ ${r.n}`, headline: ptx(def.name), sub: L('A new challenge tomorrow', 'Mañana hay un reto nuevo'), actions: [share] }));
    this.p.shell.openPanel('addon-daily', ptx(def.name), body);
  }

  /** The map for the question: its view, its world for a tap (names hidden), or the Earth. */
  private async prepare() {
    const q = this.quiz;
    if (!q) return;
    const cur = q.qs[q.i];
    this.p.view.clear();
    this.render();
    const r = this.p.app.renderer;
    // Map names come back between questions; a tap question hides them.
    if (q.labels) { r.settings.labels = { ...q.labels }; q.labels = null; }
    if (cur.view) await this.p.view.show(q.live, cur.view, { quiz: true, ms: 1400 });
    else if (cur.clues) { await this.p.view.show(q.live, { world: cur.world }, { quiz: true }); if (this.quiz === q) this.showClues(q); }
    else if (cur.kind === 'tap' && cur.tap) {
      const w = cur.tap.world;
      if (w !== 'earth') {
        const camera = { lon: Math.random() * 360 - 180, lat: Math.random() * 50 - 25, zoom: 1 };
        await this.p.view.show(q.live, { world: w, at: [camera.lon, camera.lat], zoom: 1, bare: true }, { quiz: true });
      } else await this.p.view.show(q.live, { world: 'earth' }, { quiz: true });
    }
    if (cur.kind === 'tap' && this.quiz === q) {
      q.labels = { ...r.settings.labels };
      r.settings.labels = { ...q.labels, countries: false, capitals: false, cities: false, seas: false };
      if (r.view.current.kind !== 'globe' && (cur.tap?.world ?? 'earth') === 'earth') this.p.app.setProjection('globe');
    }
    r.requestRender();
  }

  private head(title: string, score: string) {
    const q = this.quiz!;
    const label = q.peek ? L('Back to the quiz', 'Volver al concurso') : L('See the map', 'Ver el mapa');
    const peek = h('button', { type: 'button', class: `pill sm quiz-peek${q.peek ? ' on' : ''}`, title: label, 'aria-label': label, 'aria-expanded': String(!q.peek) },
      icon(q.peek ? ChevronDown : MapIcon, 15), q.peek ? L('Quiz', 'Concurso') : L('Map', 'Mapa'));
    peek.addEventListener('click', () => { q.peek = !q.peek; this.render(); });
    const close = h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': t('close') }, icon(X, 16));
    close.addEventListener('click', () => void this.stopQuiz());
    // The quiz's music (v0.59.0), when it has some: the background music's own switch.
    let music: HTMLElement | null = null;
    if (soundtrack.has) {
      const on = bgWanted();
      const label = on ? L('Music off', 'Apagar la música') : L('Music on', 'Encender la música');
      music = h('button', { type: 'button', class: `icon-btn sm addon-music${on ? ' on' : ''}`, title: label, 'aria-label': label, 'aria-pressed': String(on), 'data-addon-music': on ? 'on' : 'off' }, icon(Music, 16));
      music.addEventListener('click', () => { soundtrack.setWanted(!on); this.render(); });
    }
    return h('div', { class: 'tool-head' }, h('strong', null, title), h('span', { class: 'quiz-score' }, score), peek, music, close);
  }

  private media(live: Live, img?: MediaRef, audio?: MediaRef, auto = false): HTMLElement[] {
    const out: HTMLElement[] = [];
    const src = live.media.url(img, 640);
    if (src) out.push(h('div', { class: 'addon-q-img' }, zoomable(h('img', { src, alt: ptx(live.media.resolve(img)?.alt), loading: 'eager' }) as HTMLImageElement)));
    const clip = live.media.clip(audio);
    if (clip) {
      // The sound is the question: no name on the player until the answer.
      out.push(clipEl(clip, { title: L('Listen', 'Escuchar'), credit: false }));
      if (auto) playClip(clip, { volume: 0.85, fadeIn: 300, title: L('Listen', 'Escuchar') });
    }
    return out;
  }

  private render() {
    const q = this.quiz;
    if (!q) return;
    clear(this.card);
    this.card.hidden = false;
    this.card.classList.toggle('peek', q.peek);
    topWhenNew(this.card, `quiz:${q.i}:${q.done ? 'done' : ''}:${q.peek ? 'peek' : ''}`);
    requestAnimationFrame(() => this.inset());
    if (q.done) { soundtrack.hold(false); this.renderResult(); return; }
    const cur = q.qs[q.i];
    add(this.card, this.head(`${q.icon} ${L('Question', 'Pregunta')} ${q.i + 1}/${q.qs.length}`, `⭐ ${q.score}`));
    const fb = q.answered ? q.fb : undefined;
    if (q.peek) {
      if (fb) add(this.card, h('div', { class: `quiz-fb ${fb.ok ? 'ok' : 'bad'}` }, fb.text), h('div', { class: 'tool-actions' }, this.nextBtn()));
      else add(this.card, h('div', { class: 'quiz-peek-q' }, cur.subject ?? cur.q));
      return;
    }
    add(this.card, h('div', { class: 'quiz-kind' }, q.title, ' ', customTag(ptx(q.live.pack.name))));
    add(this.card, h('div', { class: 'quiz-q' }, cur.q));
    if (cur.subject && !cur.q.includes(cur.subject.replace(/^\S+\s/, ''))) add(this.card, h('div', { class: 'quiz-item' }, cur.subject));
    // The quiz's music waits while a question with its own sounds is unanswered (v0.59.0).
    soundtrack.hold(!q.answered && !!(cur.audio || cur.sounds || cur.clues?.some((c) => c.audio)));
    for (const el of this.media(q.live, cur.img, cur.audio, !q.answered && q.i >= 0)) this.card.append(el);
    if (cur.quote) add(this.card, h('blockquote', { class: 'addon-quote' }, cur.quote));
    if (cur.text) add(this.card, h('p', { class: 'small' }, cur.text));
    if (cur.clues) this.renderClues(cur, q.answered);
    if (cur.kind === 'choice' && cur.sounds) this.renderListen(cur, q.answered);
    else if (cur.kind === 'choice') {
      const opts = h('div', { class: 'quiz-opts' });
      for (const o of cur.options ?? []) {
        const b = h('button', { type: 'button', class: 'pill quiz-opt', 'data-addon-opt': o }, o) as HTMLButtonElement;
        if (q.answered) { b.disabled = true; if (o === cur.answer) b.classList.add('ok'); else if (o === cur.given) b.classList.add('bad'); }
        else b.addEventListener('click', () => this.answerChoice(o));
        opts.append(b);
      }
      this.card.append(opts);
    } else if (cur.kind === 'tap') {
      if (!q.answered) {
        const skip = h('button', { type: 'button', class: 'pill sm', 'data-addon-skip': '' }, L('Show me', 'Muéstramelo'));
        skip.addEventListener('click', () => this.answerTap(null));
        add(this.card, h('div', { class: 'tool-hint' }, cur.tap?.country ? L('Tap the country on the map.', 'Toca el país en el mapa.') : L('Tap the place on the map.', 'Toca el lugar en el mapa.')), h('div', { class: 'tool-actions' }, skip));
      }
    } else if (cur.kind === 'order') this.renderOrder(cur, q.answered);
    if (fb) {
      add(this.card, h('div', { class: `quiz-fb ${fb.ok ? 'ok' : 'bad'}`, 'data-addon-fb': fb.ok ? 'ok' : 'bad' }, fb.text));
      if (cur.note) add(this.card, h('p', { class: 'small' }, cur.note));
      const actions = h('div', { class: 'tool-actions' });
      if (cur.item && q.live.items.has(cur.item)) {
        const more = h('button', { type: 'button', class: 'pill sm' }, L('More about it', 'Más sobre esto'));
        more.addEventListener('click', () => openItem(this.p.addons, this.p.shell, q.live, cur.item!, { countryName: this.p.countryName }));
        actions.append(more);
      }
      actions.append(this.nextBtn());
      this.card.append(actions);
    }
  }

  /** The clues on show (v0.101.0): the newest in full, the earlier ones small, and a button for another. */
  private renderClues(cur: RQ, answered: boolean) {
    const q = this.quiz!, all = cur.clues!, seen = answered ? all.length : cur.seen ?? 1;
    const list = h('ol', { class: `addon-clues${answered ? ' done' : ''}`, 'data-addon-clues': `${seen}/${all.length}` });
    all.slice(0, seen).forEach((c, i) => {
      const newest = !answered && i === seen - 1;
      const words = answered && c.label && !c.text.includes(c.label) ? `${c.label}${c.text ? ` · ${c.text}` : ''}` : c.text || (c.at ? L('This place on the map', 'Este lugar del mapa') : '');
      const li = h('li', { class: newest ? 'new' : '' }, h('span', { class: 'addon-clue-n' }, String(i + 1)), h('span', null, words));
      list.append(li);
      if (newest) for (const el of this.media(q.live, c.img, c.audio, cur.heard !== seen)) list.append(el);
    });
    cur.heard = seen;
    this.card.append(list);
    if (answered || seen >= all.length) return;
    const more = h('button', { type: 'button', class: 'pill sm', 'data-addon-clue': '' }, `🔎 ${L('Another clue ({0} left)', 'Otra pista (quedan {0})', all.length - seen)}`);
    more.addEventListener('click', () => { if (q.answered) return; cur.seen = seen + 1; stopClip(200); this.render(); this.showClues(q); });
    this.card.append(h('div', { class: 'tool-actions' }, more));
  }

  /** The places of the clues on show, on the map: numbered, and with their names once answered. */
  private showClues(q: QuizRun) {
    const cur = q.qs[q.i], all = cur.clues ?? [];
    const pts = all.slice(0, q.answered ? all.length : cur.seen ?? 1).map((c, i) => ({ at: c.at, label: q.answered && c.label ? `${i + 1}. ${c.label}` : String(i + 1) })).filter((p): p is { at: LonLat; label: string } => !!p.at);
    // Once the card has its new height, so the places fit in what it leaves free.
    requestAnimationFrame(() => { if (this.quiz !== q || q.qs[q.i] !== cur) return; this.inset(); void this.p.view.clues(q.live, cur.world ?? 'earth', pts, { route: cur.route }); });
  }

  /** A listening question (v0.59.0): each answer is a sound with its own player, named A, B, C… until answered. */
  private renderListen(cur: RQ, answered: boolean) {
    const q = this.quiz!;
    const list = h('div', { class: 'addon-listen' });
    (cur.options ?? []).forEach((o, i) => {
      const letter = String.fromCharCode(65 + i);
      const clip = q.live.media.clip(cur.sounds![o]);
      const pick = h('button', { type: 'button', class: 'pill quiz-opt', 'data-addon-opt': o }, answered ? `${letter} · ${o}` : letter) as HTMLButtonElement;
      if (answered) { pick.disabled = true; if (o === cur.answer) pick.classList.add('ok'); else if (o === cur.given) pick.classList.add('bad'); }
      else pick.addEventListener('click', () => this.answerChoice(o));
      const row = h('div', { class: 'addon-listen-row' }, pick);
      if (clip) {
        const el = clipEl(clip, { title: answered ? o : `${L('Listen', 'Escuchar')} ${letter}`, credit: false });
        if (answered) { const cr = q.live.media.credit(cur.sounds![o]); if (cr) el.append(h('div', { class: 'clip-credit' }, `♪ ${cr}`)); }
        row.append(el);
      }
      list.append(row);
    });
    this.card.append(list);
  }

  private renderOrder(cur: RQ, answered: boolean) {
    const picked = cur.picked ?? [];
    const things = cur.things ?? [];
    const list = h('div', { class: 'addon-order' });
    things.forEach((th, k) => {
      const n = picked.indexOf(k);
      const right = answered ? things.slice().sort((a, b) => a.value - b.value).indexOf(th) : -1;
      const b = h('button', { type: 'button', class: `pill quiz-opt addon-order-opt${n >= 0 ? ' on' : ''}${answered ? (right === n ? ' ok' : ' bad') : ''}`, 'data-addon-order': String(k) },
        h('span', { class: 'addon-order-n' }, n >= 0 ? String(n + 1) : '·'),
        th.img && this.quiz ? h('img', { class: 'addon-order-img', src: this.quiz.live.media.url(th.img, 120) ?? '', alt: '' }) : null, ` ${th.text}`, answered ? h('span', { class: 'muted small' }, ` · ${th.shown}`) : null) as HTMLButtonElement;
      if (!answered) b.addEventListener('click', () => {
        const at = picked.indexOf(k);
        cur.picked = at >= 0 ? picked.filter((x) => x !== k) : [...picked, k];
        if (cur.picked.length === things.length) this.answerOrder(); else this.render();
      });
      else b.disabled = true;
      list.append(b);
    });
    add(this.card, h('div', { class: 'tool-hint' }, `${cur.low ?? ''} → ${cur.high ?? ''}`), list);
  }

  private nextBtn() {
    const q = this.quiz!;
    const b = h('button', { type: 'button', class: 'pill primary sm', 'data-addon-next': '' }, q.i + 1 < q.qs.length ? L('Next', 'Siguiente') : L('See result', 'Ver resultado'));
    b.addEventListener('click', () => void this.next());
    return b;
  }

  private scored(ok: boolean, text: string) {
    const q = this.quiz!;
    const cur = q.qs[q.i];
    q.answered = true;
    cur.ok = ok;
    if (ok) q.score++;
    q.fb = { ok, text };
    stopClip(300);
    if (cur.after) void this.p.view.show(q.live, cur.after, { ms: 1400 });
    else if (cur.clues) this.showClues(q);
    this.render();
  }

  private answerChoice(o: string) {
    const q = this.quiz;
    if (!q || q.answered) return;
    const cur = q.qs[q.i];
    cur.given = o;
    const ok = o === cur.answer;
    const n = cur.clues?.length ?? 0;
    this.scored(ok, ok ? `${L('Correct!', '¡Correcto!')}${n ? ` ${L('With {0} of {1} clues.', 'Con {0} de {1} pistas.', cur.seen ?? 1, n)}` : ''}` : L('It is: {0}.', 'Es: {0}.', cur.answer));
  }

  private answerTap(g: LonLat | null) {
    const q = this.quiz;
    if (!q || q.answered) return;
    const cur = q.qs[q.i], tp = cur.tap!;
    const world = tp.world as WorldId;
    const view = this.p.view;
    view.pinWorld = world; view.lineWorld = world;
    let ok = false;
    if (tp.country && g) ok = tapNear(this.p.app, g, tp.country);
    if (tp.at && g) {
      const km = geoDistance(g, tp.at) * radiusOf(world);
      cur.km = Math.round(km);
      ok ||= km <= tp.km;
      view.line = [g, tp.at];
    }
    if (g) view.pins.push({ at: g, label: '', color: '#4dabf7' });
    if (tp.at) view.pins.push({ at: tp.at, label: tp.label || cur.subject || '', color: ok ? '#20c997' : '#ff6b6b' });
    if (tp.country && !tp.at && world === 'earth') this.p.app.flyToCountry(tp.country, false);
    else if (tp.at) this.p.app.renderer.view.flyTo({ lon: tp.at[0], lat: tp.at[1], zoom: Math.max(2, Math.min(this.p.app.renderer.view.zoom, 6)) }, 1200);
    // The names come out with the answer.
    const r = this.p.app.renderer;
    if (q.labels) { r.settings.labels = { ...q.labels }; q.labels = null; }
    if (world !== 'earth') this.p.app.renderer.requestRender();
    cur.given = g ? (cur.km != null ? L('{0} km away', 'a {0} km', fmtNumber(cur.km)) : '') : L('No answer', 'Sin respuesta');
    const where = tp.label || (tp.country ? this.p.countryName(tp.country) : '');
    this.scored(ok, ok ? `${L('Correct!', '¡Correcto!')}${cur.km != null && cur.km > 0 ? ` ${L('{0} km away', 'a {0} km', fmtNumber(cur.km))}.` : ''}` : g ? `${where ? `${where}. ` : ''}${cur.km != null ? L('You were {0} km away.', 'Estabas a {0} km.', fmtNumber(cur.km)) : L('Not there.', 'No es ahí.')}` : where);
  }

  private answerOrder() {
    const q = this.quiz;
    if (!q || q.answered) return;
    const cur = q.qs[q.i];
    const things = cur.things ?? [];
    const sorted = things.map((x, k) => [x.value, k] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const ok = (cur.picked ?? []).every((k, n) => k === sorted[n]);
    cur.given = (cur.picked ?? []).map((k) => things[k].text).join(' → ');
    this.scored(ok, ok ? L('Correct!', '¡Correcto!') : L('The order: {0}.', 'El orden: {0}.', sorted.map((k) => `${things[k].text} (${things[k].shown})`).join(' → ')));
  }

  private async next() {
    const q = this.quiz;
    if (!q) return;
    if (q.i + 1 < q.qs.length) { q.i++; q.answered = false; q.fb = undefined; await this.prepare(); return; }
    q.done = true;
    const n = q.qs.length;
    if (q.daily) this.p.addons.record(q.live, { kind: 'daily', id: q.daily.def.id, score: q.score, n });
    else if (q.quiz) {
      const best = packProgress(q.live.id).quizzes[q.quiz.id]?.best ?? -1;
      this.p.addons.record(q.live, { kind: 'quiz', id: q.quiz.id, score: q.score, n });
      (q as QuizRun & { newBest?: boolean }).newBest = q.score > best && best >= 0;
    }
    this.p.view.clear();
    this.render();
  }

  private renderResult() {
    const q = this.quiz!;
    const n = q.qs.length;
    add(this.card, this.head(`${q.icon} ${L('Result', 'Resultado')} ${q.score}/${n}`, ''));
    if (q.peek) return;
    const marks = q.qs.map((x) => (x.ok ? '🟩' : '🟥')).join('');
    const done = h('button', { type: 'button', class: 'pill', 'data-addon-done': '' }, Lc('a button: finish', 'Done', 'Terminar'));
    done.addEventListener('click', () => void this.stopQuiz());
    let main: HTMLElement;
    if (q.daily) {
      const d = q.daily;
      main = h('button', { type: 'button', class: 'pill primary', 'data-addon-share': '' }, L('Share', 'Compartir'));
      main.addEventListener('click', () => void shareText(this.p.shell, `${q.icon} ${q.title} (${ptx(q.live.pack.name)}) #${this.dailyNumber(q.live, d.day)}: ${q.score}/${n} ${marks}\n${location.origin}${location.pathname}`));
    } else {
      main = h('button', { type: 'button', class: 'pill primary', 'data-addon-again': '' }, icon(RotateCcw, 16), L('Play again', 'Jugar otra vez'));
      main.addEventListener('click', () => void this.startQuiz(q.live, q.quiz!.id));
    }
    const rows = q.qs.map((x) => ({ mark: (x.ok ? 'ok' : 'miss') as 'ok' | 'miss', name: x.subject ?? x.q, detail: x.kind === 'choice' ? (x.ok ? `${x.answer}${x.clues ? ` · 🔎 ${x.seen ?? 1}/${x.clues.length}` : ''}` : `${x.answer} · ${L('you said', 'dijiste')}: ${x.given}`) : x.kind === 'tap' ? `${x.tap?.label ?? ''}${x.km != null ? ` · ${L('{0} km away', 'a {0} km', fmtNumber(x.km))}` : ''}` : x.given }));
    const headline = q.score >= n * 0.9 ? L('Superb! 🏆', '¡Excelente! 🏆') : q.score >= n * 0.6 ? L('Great job! 🌍', '¡Muy bien! 🌍') : L('Keep exploring! 🧭', '¡Sigue explorando! 🧭');
    add(this.card, resultCard({ stars: quizStars(q.score, n), score: `${q.score}`, unit: `/ ${n}`, headline: q.daily ? marks : headline,
      sub: q.daily ? L('A new challenge tomorrow', 'Mañana hay un reto nuevo') : (q as QuizRun & { newBest?: boolean }).newBest ? L('New personal best!', '¡Nuevo récord personal!') : undefined,
      rows, actions: [done, main] }));
  }

  private async stopQuiz() {
    const q = this.quiz;
    if (!q) return;
    this.quiz = null;
    soundtrack.stop();
    const r = this.p.app.renderer;
    if (q.labels) r.settings.labels = { ...q.labels };
    await this.finishAll();
  }

  // ---- tours ----------------------------------------------------------------------------------------------------

  async startTour(live: Live, id: string) {
    const tour = live.pack.tours?.find((x) => x.id === id);
    if (!tour?.stops.length) return;
    await this.begin();
    this.tour = { live, tour, i: 0, auto: true, fold: false, timer: 0, after: 0, at: 0, voice: 'off' };
    this.volume = tour.volume ?? 0.5;
    this.setMusic(live, tour.music ?? null);
    await this.showStop();
  }

  /** The tour's music: a list of sounds played in turn, round again; null: none. */
  private setMusic(live: Live, m: MediaRef | MediaRef[] | null) {
    const list = (m == null ? [] : Array.isArray(m) ? m : [m]).map((x) => live.media.clip(x)?.src).filter((x): x is string => !!x);
    if (list.join('|') === this.playlist.join('|')) return;
    this.playlist = list;
    this.track = 0;
    this.music?.pause();
    if (!list.length) return;
    this.music ??= (() => {
      const a = new Audio();
      a.preload = 'auto';
      a.addEventListener('ended', () => { if (!this.playlist.length) return; this.track = (this.track + 1) % this.playlist.length; a.src = this.playlist[this.track]; void a.play().catch(() => {}); });
      return a;
    })();
    this.music.loop = list.length === 1;
    this.music.src = list[0];
    this.music.volume = this.volume;
    if (musicWanted()) void this.music.play().catch(() => {});
  }
  /** Quieter while the voice reads or a stop's sound plays. */
  private duck(on: boolean) { if (this.music) this.music.volume = this.volume * (on ? 0.3 : 1); }

  private async showStop() {
    const tr = this.tour;
    if (!tr) return;
    const s = tr.tour.stops[tr.i], i = tr.i;
    tr.voice = 'off';
    clearTimeout(tr.after); clearInterval(tr.timer);
    if (narrationOn()) stopSpeaking();
    if (s.music !== undefined) this.setMusic(tr.live, s.music);
    this.renderTour();
    await this.p.view.show(tr.live, s);
    if (this.tour !== tr || tr.i !== i) return;
    // The stop's own sound, once (the music quieter meanwhile).
    const snd = tr.live.media.clip(s.sound);
    this.sound?.pause();
    if (snd) {
      const a = (this.sound = new Audio(snd.src));
      a.volume = 0.9;
      if (snd.start) a.currentTime = snd.start;
      this.duck(true);
      a.addEventListener('ended', () => this.duck(false));
      a.addEventListener('timeupdate', () => { if (snd.end > snd.start && a.currentTime >= snd.end) { a.pause(); this.duck(false); } });
      void a.play().catch(() => this.duck(false));
    }
    if (i === tr.tour.stops.length - 1) this.p.addons.record(tr.live, { kind: 'tour', id: tr.tour.id });
    this.narrate();
  }

  private stopWords() {
    const tr = this.tour!;
    const s = tr.tour.stops[tr.i];
    const title = ptx(s.title);
    return `${/[.!?…]$/.test(title) ? title : `${title}.`} ${ptx(s.text)}`;
  }

  private narrate() {
    const tr = this.tour;
    if (!tr) return;
    clearTimeout(tr.after);
    if (!narrationOn()) { tr.voice = 'off'; this.armAuto(); return; }
    clearInterval(tr.timer);
    const i = tr.i;
    const s = tr.tour.stops[i];
    const title = ptx(s.title);
    const titleParts = sentences(/[.!?…]$/.test(title) ? title : `${title}.`).length;
    tr.voice = 'reading';
    tr.at = performance.now();
    this.duck(true); duckMusic(true);
    const langs = tr.live.pack.languages ?? ['en'];
    const speakLang = langs.includes(lang()) ? lang() : (langs[0] ?? 'en');
    void speak(this.stopWords(), { lang: fileLang() && !langs.includes(lang()) ? speakLang : speakLang, onSentence: (k) => this.reading(k - titleParts) }).then((done) => {
      this.duck(false); duckMusic(false);
      if (this.tour !== tr || tr.i !== i) return;
      this.reading(-1);
      tr.voice = done ? 'done' : 'off';
      if (done && tr.auto) this.afterVoice();
    });
  }
  private reading(k: number) { this.card.querySelectorAll<HTMLElement>('.tour-s').forEach((el) => el.classList.toggle('reading', Number(el.dataset.s) === k)); }
  private afterVoice() {
    const tr = this.tour;
    if (!tr) return;
    const secs = tr.tour.stops[tr.i].seconds;
    clearTimeout(tr.after);
    tr.after = window.setTimeout(() => { if (this.tour === tr && tr.auto) this.nextStop(); }, Math.max(1500, (secs ?? 6) * 1000 - (performance.now() - tr.at)));
  }
  private armAuto() {
    const tr = this.tour;
    if (!tr) return;
    clearInterval(tr.timer); clearTimeout(tr.after);
    if (!tr.auto) return;
    if (narrationOn()) { if (tr.voice === 'done') this.afterVoice(); else if (tr.voice === 'off') this.narrate(); return; }
    tr.timer = window.setTimeout(() => this.nextStop(), (tr.tour.stops[tr.i].seconds ?? 9) * 1000);
  }
  private nextStop() {
    const tr = this.tour;
    if (!tr) return;
    if (tr.i + 1 < tr.tour.stops.length) { tr.i++; void this.showStop(); }
    else { tr.auto = false; clearTimeout(tr.timer); clearTimeout(tr.after); this.renderTour(); }
  }

  private renderTour() {
    const tr = this.tour;
    if (!tr) return;
    keepAwake('addon-tour', tr.auto || narrationOn());
    const s = tr.tour.stops[tr.i];
    const live = tr.live;
    clear(this.card);
    topWhenNew(this.card, `tour:${tr.i}`);
    const btn = (ic: Parameters<typeof icon>[0], label: string, f: () => void, cls = '', attrs: Record<string, string> = {}) => {
      const b = h('button', { type: 'button', class: `icon-btn sm ${cls}`, title: label, 'aria-label': label, ...attrs }, icon(ic, 16));
      b.addEventListener('click', f);
      return b;
    };
    const prev = btn(ChevronLeft, L('Previous', 'Anterior'), () => { if (tr.i > 0) { tr.i--; void this.showStop(); } });
    const next = btn(ChevronRight, L('Next', 'Siguiente'), () => this.nextStop(), '', { 'data-addon-tour-next': '' });
    const again = !tr.auto && tr.i === tr.tour.stops.length - 1;
    const auto = btn(tr.auto ? Pause : again ? RotateCcw : Play, tr.auto ? L('Pause', 'Pausa') : again ? L('Start again', 'Empezar de nuevo') : Lc('to play a recording or an animation', 'Play', 'Reproducir'), () => {
      if (again) { tr.auto = true; tr.i = 0; void this.showStop(); return; }
      tr.auto = !tr.auto; this.armAuto(); this.renderTour();
    }, 'tour-auto');
    let voice: HTMLElement | null = null;
    if (canSpeak()) {
      const on = narrationOn();
      voice = btn(on ? Volume2 : VolumeX, on ? L('Stop reading aloud', 'Dejar de leer en voz alta') : L('Read aloud', 'Leer en voz alta'), () => {
        setNarrationOn(!narrationOn());
        if (narrationOn()) this.narrate(); else { stopSpeaking(); tr.voice = 'off'; this.duck(false); this.armAuto(); }
        this.renderTour();
      }, `tour-voice${on ? ' on' : ''}`);
    }
    let music: HTMLElement | null = null;
    if (this.playlist.length || tr.tour.music) {
      const on = musicWanted();
      music = btn(Music, on ? L('Music off', 'Apagar la música') : L('Music on', 'Encender la música'), () => {
        try { localStorage.setItem(MUSIC_KEY, on ? '0' : '1'); } catch { /* not kept */ }
        if (on) this.music?.pause(); else void this.music?.play().catch(() => {});
        this.renderTour();
      }, `addon-music${on ? ' on' : ''}`, { 'data-addon-music': on ? 'on' : 'off' });
    }
    const fold = btn(tr.fold ? ChevronDown : ChevronUp, tr.fold ? L('Show the text', 'Mostrar el texto') : L('Hide the text', 'Ocultar el texto'), () => { tr.fold = !tr.fold; this.renderTour(); }, 'tour-fold');
    const close = btn(X, t('close'), () => this.stopTourRun());
    const img = live.media.url(s.img, 720);
    add(this.card,
      h('div', { class: 'tool-head' }, h('strong', null, `${s.icon ?? tr.tour.icon ?? '🧭'} ${ptx(s.title)}`),
        h('span', { class: 'tour-tools' }, prev, h('span', { class: 'small muted' }, `${tr.i + 1}/${tr.tour.stops.length}`), next, auto, voice, music, fold, close)),
      tr.fold ? null : h('div', { class: 'quiz-kind' }, ptx(tr.tour.name), ' ', customTag(ptx(live.pack.name))),
      tr.fold || !img ? null : h('figure', { class: 'addon-fig' }, zoomable(h('img', { src: img, alt: ptx(live.media.resolve(s.img)?.alt) || ptx(s.title) }) as HTMLImageElement),
        s.caption || live.media.credit(s.img) ? h('figcaption', { class: 'muted small' }, [ptx(s.caption), live.media.credit(s.img)].filter(Boolean).join(' · ')) : null),
      tr.fold ? null : h('div', { class: 'tour-text' }, ...sentences(ptx(s.text)).map((x, k) => h('span', { class: 'tour-s', 'data-s': String(k) }, `${x} `))));
    const actions: HTMLElement[] = [];
    if (!tr.fold && s.item && live.items.has(s.item)) {
      const more = h('button', { type: 'button', class: 'pill sm' }, L('More about it', 'Más sobre esto'));
      more.addEventListener('click', () => openItem(this.p.addons, this.p.shell, live, s.item!, { countryName: this.p.countryName }));
      actions.push(more);
    }
    // The tour's quiz (v0.59.0), at its last stop: "Test yourself".
    const quizId = tr.tour.quiz;
    if (!tr.fold && quizId && tr.i === tr.tour.stops.length - 1 && live.pack.quizzes?.some((z) => z.id === quizId)) {
      const test = h('button', { type: 'button', class: 'pill sm primary', 'data-addon-tour-quiz': quizId }, '✅ ', L('Test yourself', 'Ponte a prueba'));
      test.addEventListener('click', () => void this.startQuiz(live, quizId));
      actions.push(test);
    }
    if (actions.length) this.card.append(h('div', { class: 'tool-actions' }, ...actions));
    this.card.classList.toggle('peek', tr.fold);
    this.card.hidden = false;
    requestAnimationFrame(() => this.inset());
  }

  private stopTourRun() {
    const tr = this.tour;
    if (!tr) return;
    this.tour = null;
    clearTimeout(tr.timer); clearTimeout(tr.after);
    if (tr.voice !== 'off') stopSpeaking();
    duckMusic(false);
    this.music?.pause(); this.playlist = [];
    this.sound?.pause(); this.sound = null;
    keepAwake('addon-tour', false);
    void this.finishAll();
  }
}
