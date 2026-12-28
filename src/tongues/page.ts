// A language's page (v0.109.0, scripts/data/tongues/pages/): its journey, one step at a time, each moving the map to its
// date and place; what was spoken before it, how it began, the court, how its sounds changed, its writings, its forms and
// where it stands today. Read from its own file when the page is opened.
import { ChevronLeft, ChevronRight } from 'lucide';
import { h, icon, englishNote, add } from '../ui/dom';
import { L, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import type { LangPage, T2 } from './data';

export type Step = LangPage['steps'][number];
/** `go`: the reader asked for that step, so the map goes with it. */
export interface PageHost { go(s: Step): void; date(y: number): void }
export interface Article {
  /** The journey, for the top of the page. */
  journey: HTMLElement;
  /** Everything else to read, with the buttons that jump to each part; `words` goes between the sounds and the writings. */
  parts: (words: HTMLElement[]) => HTMLElement[];
  update: (y: number) => void;
  /** The step shown: the last one at or before the date. */
  step: () => number;
}

/** A word as it is written, and what it means or where it comes from. */
const form = (w: string, note?: T2) => h('span', null, h('span', { lang: 'und' }, w), note ? h('span', { class: 'muted small' }, ` (${tx(note)})`) : null);
export function article(p: LangPage, host: PageHost): Article {
  const para = (t: T2) => h('p', null, tx(t));
  // ---- The journey ----
  const btn = (d: number, label: string, ic: typeof ChevronLeft) => h('button', { type: 'button', class: 'icon-btn sm', 'data-tng': d < 0 ? 'step-prev' : 'step-next', 'aria-label': label }, icon(ic, 18));
  const prev = btn(-1, L('The step before', 'El paso anterior'), ChevronLeft), next = btn(1, L('The next step', 'El paso siguiente'), ChevronRight);
  const count = h('span', { class: 'muted small' }), text = h('div', { class: 'tng-step', 'data-tng': 'step', 'aria-live': 'polite' }), see = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'step-go' }, L('See it on the map', 'Verlo en el mapa'));
  const dots = h('div', { class: 'tng-dots', 'aria-hidden': 'true' }, ...p.steps.map(() => h('i')));
  let at = -1, asked = -1;
  const go = (i: number) => { asked = Math.max(0, Math.min(p.steps.length - 1, i)); host.go(p.steps[asked]); };
  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  see.addEventListener('click', () => go(Math.max(0, at)));
  const all = p.steps.map((s, i) => {
    const b = h('button', { type: 'button', class: 'tng-note', 'data-step': String(i) }, h('span', { class: 'rel-span-y' }, dateText(s.y)), h('span', null, `${s.icon} ${tx(s.t)}`));
    b.addEventListener('click', () => { go(i); journey.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    return b;
  });
  const journey = h('section', { class: 'tng-journey', 'data-tng': 'journey' },
    h('div', { class: 'tng-journey-h' }, h('b', null, L('Follow it', 'Síguela')), count, h('span', { class: 'rel-steps-arrows' }, prev, next)),
    dots, text, see,
    h('details', { class: 'rel-notes' }, h('summary', null, L('Every step', 'Todos los pasos')), ...all));

  // ---- What there is to read ----
  const parts = (words: HTMLElement[]): HTMLElement[] => {
    const jump = h('nav', { class: 'chip-row rel-jump', 'aria-label': L('On this page', 'En esta página') }), out: HTMLElement[] = [];
    const sec = (id: string, title: string, ...kids: (Node | null)[]) => {
      const body = kids.filter((k): k is Node => !!k);
      if (!body.length) return;
      const el = h('section', { class: 'rel-sec', 'data-tng-sec': id }, h('h3', null, title), ...body);
      if (id !== 'sources') { const c = h('button', { type: 'button', class: 'pill sm', 'data-jump': id }, title); c.addEventListener('click', () => el.scrollIntoView({ block: 'start', behavior: 'smooth' })); jump.append(c); }
      out.push(el);
    };
    sec('before', L('What people spoke before', 'Qué se hablaba antes'), para(p.before));
    sec('began', L('How it began', 'Cómo empezó'), para(p.began));
    sec('court', L('Kings, courts and books', 'Reyes, cortes y libros'), para(p.court));
    if (p.changes.length) sec('changes', L('How its sounds changed', 'Cómo cambiaron sus sonidos'), h('div', { class: 'tng-changes' }, ...p.changes.map((c) => h('div', null, h('b', null, form(c.a, c.an), h('span', { class: 'muted' }, ' → '), form(c.b, c.bn)), h('p', { class: 'small' }, tx(c.x))))));
    sec('words', L('Its words', 'Sus palabras'), ...words);
    if (p.works.length) sec('works', L('The writings that made it', 'Los escritos que la formaron'), ...p.works.map((w) => {
      const y = h('button', { type: 'button', class: 'rel-span-y tng-work-y', 'data-work': String(w.y), 'aria-label': L('The map in {0}', 'El mapa en {0}', dateText(w.y)) }, dateText(w.y));
      y.addEventListener('click', () => host.date(w.y));
      return h('article', { class: 'tng-work' }, y, h('div', null, h('b', null, tx(w.t)), w.by ? h('span', { class: 'muted small' }, tx(w.by)) : null, para(w.x),
        w.line ? h('blockquote', { class: 'tng-line' }, h('span', { class: `tng-line-t${/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(w.line.text) ? '' : ' plain'}`, lang: 'und', dir: 'auto' }, w.line.text), h('span', { class: 'small' }, tx(w.line.means))) : null));
    }));
    if (p.dialects.length) sec('dialects', L('Its forms', 'Sus formas'), h('dl', { class: 'rel-list' }, ...p.dialects.flatMap((d) => [h('dt', null, tx(d.n)), h('dd', null, tx(d.x))])));
    sec('today', L('Today', 'Hoy'), para(p.today));
    if (p.sources.length) sec('sources', L('Sources and further reading', 'Fuentes y lecturas'), h('ul', { class: 'rel-src muted small' }, ...p.sources.map((x) => h('li', null, x))));
    const box = h('div', null);
    add(box, englishNote(), jump);
    return [box, ...out];
  };

  return {
    journey, parts, step: () => at,
    update(y) {
      let i = p.steps.reduce((a, s, k) => (s.y <= y ? k : a), 0);
      // Two steps can fall within one step of the slider: the one asked for stays.
      if (asked >= 0 && p.steps[asked].y === y) i = asked; else asked = -1;
      if (i === at) return;
      at = i;
      const s = p.steps[i];
      count.textContent = L('{0} of {1}', '{0} de {1}', i + 1, p.steps.length);
      text.replaceChildren(h('b', null, `${s.icon} ${tx(s.t)}`), h('span', { class: 'muted small' }, ` · ${dateText(s.y)}`), h('p', null, tx(s.x)));
      (prev as HTMLButtonElement).disabled = i === 0;
      (next as HTMLButtonElement).disabled = i === p.steps.length - 1;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i));
      all.forEach((b, k) => b.classList.toggle('on', k === i));
    },
  };
}
