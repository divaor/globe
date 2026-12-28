// One step at a time: a language's journey, a word's, a text through the ages. The step shown is the last one at or before
// the date; the arrows, the list and "See it on the map" ask for one, and the map goes with it.
import { ChevronLeft, ChevronRight } from 'lucide';
import { h, icon } from '../ui/dom';
import { L } from '../app/i18n';
import { dateText } from '../then/filters';

export interface Stepper { el: HTMLElement; update: (y: number) => void; step: () => number; go: (i: number) => void }
export interface StepperOf<T> {
  title: string; every: string; items: T[];
  y: (x: T) => number;
  /** In the list: its line. Above: what the step says. */
  line: (x: T) => Node | string; body: (x: T, i: number) => (Node | null)[];
  go: (x: T, i: number) => void;
}

export function stepper<T>(o: StepperOf<T>): Stepper {
  const { items } = o;
  const btn = (d: number, label: string, ic: typeof ChevronLeft) => h('button', { type: 'button', class: 'icon-btn sm', 'data-tng': d < 0 ? 'step-prev' : 'step-next', 'aria-label': label }, icon(ic, 18)) as HTMLButtonElement;
  const prev = btn(-1, L('The step before', 'El paso anterior'), ChevronLeft), next = btn(1, L('The next step', 'El paso siguiente'), ChevronRight);
  const count = h('span', { class: 'muted small' }), text = h('div', { class: 'tng-step', 'data-tng': 'step', 'aria-live': 'polite' }), see = h('button', { type: 'button', class: 'pill sm', 'data-tng': 'step-go' }, L('See it on the map', 'Verlo en el mapa'));
  const dots = h('div', { class: 'tng-dots', 'aria-hidden': 'true' }, ...items.map(() => h('i')));
  let at = -1, asked = -1;
  const go = (i: number) => { asked = Math.max(0, Math.min(items.length - 1, i)); o.go(items[asked], asked); update(o.y(items[asked])); };
  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  see.addEventListener('click', () => go(Math.max(0, at)));
  const all = items.map((s, i) => {
    const b = h('button', { type: 'button', class: 'tng-note', 'data-step': String(i) }, h('span', { class: 'rel-span-y' }, dateText(o.y(s))), h('span', null, o.line(s)));
    b.addEventListener('click', () => { go(i); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    return b;
  });
  const el = h('section', { class: 'tng-journey', 'data-tng': 'journey' },
    h('div', { class: 'tng-journey-h' }, h('b', null, o.title), count, h('span', { class: 'rel-steps-arrows' }, prev, next)),
    dots, text, see,
    h('details', { class: 'rel-notes' }, h('summary', null, o.every), ...all));
  function update(y: number) {
    let i = items.reduce((a, s, k) => (o.y(s) <= y ? k : a), 0);
    // Two steps can have one date: the one asked for stays.
    if (asked >= 0 && o.y(items[asked]) === y) i = asked; else asked = -1;
    if (i === at) return;
    at = i;
    count.textContent = L('{0} of {1}', '{0} de {1}', i + 1, items.length);
    text.replaceChildren(...o.body(items[i], i).filter((x): x is Node => !!x));
    prev.disabled = i === 0;
    next.disabled = i === items.length - 1;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i));
    all.forEach((b, k) => b.classList.toggle('on', k === i));
  }
  return { el, update, step: () => at, go };
}
/** A line of old text: upright where the script has no italics. */
export const lineOf = (text: string) => h('span', { class: `tng-line-t${/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(text) ? '' : ' plain'}`, lang: 'und', dir: 'auto' }, text);
