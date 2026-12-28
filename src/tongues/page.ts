// A language's page (v0.109.0, scripts/data/tongues/pages/): its journey, one step at a time, each moving the map to its
// date and place; what was spoken before it, how it began, the court, how its sounds changed, its writings, its forms and
// where it stands today. Read from its own file when the page is opened.
import { h, englishNote, add } from '../ui/dom';
import { L, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import { lineOf, stepper } from './steps';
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
  const steps = stepper({
    title: L('Follow it', 'Síguela'), every: L('Every step', 'Todos los pasos'), items: p.steps, y: (s) => s.y, line: (s) => `${s.icon} ${tx(s.t)}`, go: (s) => host.go(s),
    body: (s) => [h('b', null, `${s.icon} ${tx(s.t)}`), h('span', { class: 'muted small' }, ` · ${dateText(s.y)}`), h('p', null, tx(s.x))],
  });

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
        w.line ? h('blockquote', { class: 'tng-line' }, lineOf(w.line.text), h('span', { class: 'small' }, tx(w.line.means))) : null));
    }));
    if (p.dialects.length) sec('dialects', L('Its forms', 'Sus formas'), h('dl', { class: 'rel-list' }, ...p.dialects.flatMap((d) => [h('dt', null, tx(d.n)), h('dd', null, tx(d.x))])));
    sec('today', L('Today', 'Hoy'), para(p.today));
    if (p.sources.length) sec('sources', L('Sources and further reading', 'Fuentes y lecturas'), h('ul', { class: 'rel-src muted small' }, ...p.sources.map((x) => h('li', null, x))));
    const box = h('div', null);
    add(box, englishNote(), jump);
    return [box, ...out];
  };

  return { journey: steps.el, parts, step: steps.step, update: steps.update };
}
