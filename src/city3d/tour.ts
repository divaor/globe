// A guided tour of the 3D city (Phase 5, docs/pompeii-3d-plan.md): the camera goes from stop to stop, on foot where the next one
// is near and over the roofs where it is not, and a panel tells what is there. At a stop one is free to look round, walk
// about and tap things; the arrow goes on from wherever that led. Where the stops are is in tour-stops.ts, what is told at them
// in tour-texts.ts.
import { ChevronLeft, ChevronRight, Volume2, VolumeX, X } from 'lucide';
import { h, icon } from '../ui/dom';
import { L, lang } from '../app/i18n';
import { canSpeak, narrationOn, setNarrationOn, speak, stopSpeaking } from '../ui/narrator';
import { keepAwake } from '../ui/wake';
import { tourName } from './cities';
import type { TourPlan } from './tour-stops';
import { stopText } from './tour-texts';
import type { City3DView } from './viewer';

export class Tour {
  readonly panel: HTMLElement;
  /** The stop one is at, or on the way to. */
  at = -1;
  private readonly title = h('h3', null);
  private readonly count = h('div', { class: 'muted small' });
  private readonly text = h('p', { class: 'c3d-now' });
  private readonly dots = h('div', { class: 'c3d-dots', 'aria-hidden': 'true' });
  private readonly back: HTMLButtonElement;
  private readonly on: HTMLButtonElement;
  private readonly voice: HTMLButtonElement;

  constructor(private readonly view: City3DView, readonly plan: TourPlan, stop: () => void) {
    const button = (label: string, cls: string, f: () => void, ...inside: (Node | string)[]) => { const b = h('button', { type: 'button', class: cls, 'aria-label': label, title: label }, ...inside) as HTMLButtonElement; b.addEventListener('click', f); return b; };
    this.back = button(L('The stop before', 'La parada anterior'), 'icon-btn', () => this.to(this.at - 1), icon(ChevronLeft, 18));
    this.on = h('button', { type: 'button', class: 'c3d-out c3d-next' }) as HTMLButtonElement;
    this.on.addEventListener('click', () => { if (this.at < plan.stops.length - 1) this.to(this.at + 1); else stop(); });
    this.voice = button('', 'icon-btn', () => { setNarrationOn(!narrationOn()); this.read(); });
    this.dots.replaceChildren(...plan.stops.map(() => h('i', null)));
    this.panel = h('div', { class: 'c3d-card c3d-life c3d-tour glass', role: 'region', 'aria-label': tourName(plan.id) },
      h('div', { class: 'c3d-card-head' }, h('div', null, this.title, this.count),
        h('div', { class: 'c3d-row' }, canSpeak() ? this.voice : null, button(L('End the tour', 'Terminar la visita'), 'icon-btn c3d-card-x', stop, icon(X, 18)))),
      h('div', { 'aria-live': 'polite' }, this.text),
      h('div', { class: 'c3d-row c3d-life-nav' }, this.back, this.dots, this.on));
  }

  to(i: number) {
    const { stops, id } = this.plan, s = stops[i];
    if (!s) return;
    this.at = i;
    const { title, text } = stopText(id, s.id), last = i === stops.length - 1;
    this.title.textContent = title;
    this.count.textContent = `${tourName(id)} · ${i + 1}/${stops.length}`;
    this.text.textContent = text;
    this.panel.scrollTop = 0;
    [...this.dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    this.back.disabled = !i;
    this.on.replaceChildren(last ? L('End the tour', 'Terminar la visita') : L('Next stop', 'Siguiente'), ...(last ? [] : [icon(ChevronRight, 16)]));
    this.view.visit(s);
    this.read();
  }

  /** Reads the stop aloud, if that is on. */
  private read() {
    const on = narrationOn(), label = on ? L('Stop reading aloud', 'Dejar de leer en voz alta') : L('Read aloud', 'Leer en voz alta'), s = stopText(this.plan.id, this.plan.stops[this.at].id);
    this.voice.replaceChildren(icon(on ? Volume2 : VolumeX, 18));
    this.voice.setAttribute('aria-label', label); this.voice.title = label;
    this.voice.setAttribute('aria-pressed', String(on));
    keepAwake('city-tour', on);
    if (on) void speak(`${s.title}. ${s.text}`, { lang: lang(), whole: true }); else stopSpeaking();
  }

  close() { stopSpeaking(); keepAwake('city-tour', false); this.panel.remove(); }
}
