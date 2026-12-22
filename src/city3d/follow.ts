// Following someone of AD 79 through their day (Phase 3, step 4, docs/pompeii-3d-plan.md): the camera goes along a few steps
// behind them, round them where they stop, and a panel tells what they are doing. The four of lives.ts have a story for each
// stop; anyone else in the street can be followed too, by a tap. The day is the clock's (day.ts), so the arrows go to the
// next stop by turning the clock to shortly before they get there, and the slider works as ever.
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, X } from 'lucide';
import { h, icon } from '../ui/dom';
import { L } from '../app/i18n';
import { placeOf } from './crowd';
import type { Soul } from './day';
import { nowLine, roleName, statusName } from './folk-cards';
import { lifeText } from './life-texts';
import type { City3DView } from './viewer';

/** How long before someone gets to a stop the arrows take you along (s). */
const LEAD = 20;
/** Where the camera may stand, as turns from right behind them, best first: on their way, where they stay, at a door. */
const WALKING = [0.35, -0.35, 0, 0.9, -0.9], STAYING = [2.15, -2.15, 1.45, -1.45, 2.8, -2.8, 0.75, -0.75, 0], INDOORS = [0.3, -0.3, 0, 0.8, -0.8], PAST = [0.6, -0.6, 0.95, -0.95, 0.3, -0.3, 1.45, -1.45];
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clockOf = (hour: number) => { const m = Math.round(hour * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

export class Follow {
  readonly panel: HTMLElement;
  /** Which of their stays they are at, or on the way to. */
  at = -1;
  private walking = false;
  /** The camera: which way it looks, how far off it is; and what a finger has added to that. */
  private yaw = 0; private off = 0.35; private dist = 3.4; private far = 3.4;
  private turned = 0; private pitch = -0.2;
  private landed = true; private looked = 0;
  /** How far the camera looks below them, so that they stand in the part of the screen above the panel (radians). */
  private below = 0; private measured = 0;
  private readonly head = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly title = h('strong', null);
  private readonly text = h('p', { class: 'c3d-now' });
  private readonly dots = h('div', { class: 'c3d-dots', 'aria-hidden': 'true' });
  private readonly back: HTMLButtonElement;
  private readonly on: HTMLButtonElement;
  /** The stays that are told about, in order. */
  private readonly told: number[];

  constructor(private readonly view: City3DView, readonly soul: Soul, stop: () => void) {
    const life = soul.life && lifeText(soul.life.id);
    this.told = soul.stays.flatMap((s, i) => (i && (!soul.life || s.stop) ? [i] : []));
    const button = (label: string, i: typeof X, f: () => void, cls = 'icon-btn') => { const b = h('button', { type: 'button', class: cls, 'aria-label': label, title: label }, icon(i, 18)) as HTMLButtonElement; b.addEventListener('click', f); return b; };
    this.back = button(L('The stop before', 'La parada anterior'), ChevronLeft, () => this.go(-1));
    this.on = button(L('The next stop', 'La parada siguiente'), ChevronRight, () => this.go(1));
    this.dots.replaceChildren(...this.told.map(() => h('i', null)));
    this.panel = h('div', { class: 'c3d-card c3d-life glass', role: 'region', 'aria-label': L('Following someone', 'Siguiendo a alguien') },
      h('div', { class: 'c3d-card-head' }, h('div', null, h('h3', null, life?.name ?? roleName(soul.role, soul)), h('div', { class: 'muted small' }, L('{0} · an invented person', '{0} · persona inventada', life?.who ?? statusName(soul.status)))),
        button(L('Stop following', 'Dejar de seguir'), X, stop, 'icon-btn c3d-card-x')),
      h('div', { 'aria-live': 'polite' }, h('p', { class: 'c3d-now c3d-life-title' }, this.title), this.text),
      h('div', { class: 'c3d-row c3d-life-nav' }, this.back, this.dots, this.on));
  }

  /** To the stop before or after the one they are at or on the way to. */
  go(by: number) {
    const k = this.told.findIndex((i) => i >= this.at), to = this.told[Math.max(0, Math.min(this.told.length - 1, (k < 0 ? this.told.length : k) + by))];
    if (to !== undefined) this.to(to);
  }
  /** To shortly before they get to a stay; or just there, if they only come from the door. */
  to(i: number) {
    const { stays } = this.soul, way = this.view.day!.way(this.soul, i);
    let far = 0;
    for (let k = 1; k < way.length; k++) far += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
    this.view.setHour(far < 14 ? stays[i].from + 2 / 3600 : Math.max(stays[i - 1].till + 1 / 3600, stays[i].from - LEAD / 3600));
  }
  /** The first stop of their day. */
  begin() { if (this.told.length) this.to(this.told[0]); }

  /** They are somewhere else all at once: so is the camera, before the people are given their places. */
  land() {
    const p = placeOf(this.view.day!, this.soul, this.view.clock), at = this.view.onFoot;
    at.set(p.x, at.y, p.z);
    this.landed = true; this.turned = 0; this.at = -1;
    this.view.moved();
  }

  /** A finger turns the camera round them, or brings it nearer. */
  drag(dx: number, dy: number) { this.turned = turn(this.turned + dx); this.pitch = Math.max(-1.1, Math.min(0.35, this.pitch + dy)); }
  zoom(k: number) { this.far = Math.max(1.7, Math.min(12, this.far * k)); }

  /** Where someone is now: their body's own place, else where their day has them. */
  private where() {
    const p = placeOf(this.view.day!, this.soul, this.view.clock), w = this.view.crowd?.body(this.soul), st = this.soul.stays[p.i];
    // (Someone with a body may still be a step behind the clock, held up by a cart.)
    return w ? { x: w.x, y: w.y, z: w.z, yaw: w.yaw, i: p.i, walking: w.clip === 'walk' || w.clip === 'carry' || w.clip === 'hold', indoors: false, tall: 1.5 * w.scale }
      : { x: p.x, y: null, z: p.z, yaw: p.yaw, i: p.i, walking: p.walking, indoors: !p.walking && st.do === 'in', tall: 1.5 };
  }

  /** The best of some places round them for the camera: with a clear view, the first ones rather. */
  private best(offs: number[], yaw: number) {
    let best = offs[0], most = -Infinity;
    offs.forEach((o, k) => {
      const clear = Math.min(this.far, this.view.clearance(this.head, this.away(yaw + Math.PI + o, -0.15), this.far + 0.3) - 0.25) / this.far - k * 0.045;
      if (clear > most) { most = clear; best = o; }
    });
    return best;
  }
  /** From them to a camera that is turned so. */
  private away(yaw: number, pitch: number) { return this.dir.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); }

  /** Places the camera; gives back which way it looks. */
  step(dt: number, camera: THREE.PerspectiveCamera): number {
    const { view } = this, p = this.where(), now = this.landed, y = p.y ?? view.groundUnder(p.x, p.z);
    view.onFoot.set(p.x, y, p.z);
    if (p.i !== this.at || p.walking !== this.walking) { this.at = p.i; this.walking = p.walking; this.looked = 0; this.tell(p.walking); }
    // The eye is on their head, with a little give, so that steps and kerbs do not shake it.
    const tall = p.indoors ? 1.7 : p.tall, k = now ? 1 : Math.min(1, dt * 7);
    this.head.set(p.x, now ? y + tall : this.head.y + (y + tall - this.head.y) * k, p.z);
    this.looked -= dt;
    if (this.looked <= 0) { this.looked = p.walking ? 0.9 : 2.5; this.off = this.best(p.indoors ? INDOORS : p.walking ? WALKING : this.soul.stays[p.i].past ? PAST : STAYING, p.yaw); }
    const want = p.yaw + Math.PI + this.off;
    this.yaw = now ? want : this.yaw + turn(want - this.yaw) * Math.min(1, dt * 1.8);
    const yaw = this.yaw + this.turned, free = view.clearance(this.head, this.away(yaw, this.pitch), this.far + 0.4) - 0.3, d = Math.max(0.7, Math.min(this.far, free));
    this.dist = now || d < this.dist ? d : this.dist + (d - this.dist) * Math.min(1, dt * 2);
    camera.position.copy(this.head).addScaledVector(this.away(yaw, this.pitch), this.dist);
    if ((this.measured -= dt) <= 0) { this.measured = 0.4; this.below = this.view.roomAbove(this.panel, camera); }
    camera.rotation.set(this.pitch - this.below, yaw, 0, 'YXZ');
    // (Someone indoors is waited for in the street: the eye is used to the light there.)
    if (p.indoors) view.onFoot.set(camera.position.x, y, camera.position.z);
    this.landed = false;
    return yaw;
  }

  private tell(walking: boolean) {
    const { soul } = this, st = soul.stays[this.at], stop = st.stop && soul.life ? lifeText(soul.life.id)?.stops[st.stop] : undefined;
    this.title.textContent = stop ? `${clockOf(st.from)} · ${stop.title}` : nowLine(st, walking);
    this.text.textContent = stop?.text ?? '';
    this.text.hidden = !stop;
    const k = this.told.indexOf(this.at);
    [...this.dots.children].forEach((d, i) => d.classList.toggle('on', i === k));
    this.back.disabled = k <= 0; this.on.disabled = k === this.told.length - 1;
  }
}
