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
import { roomOf } from './tenants';
import type { City3DView } from './viewer';

/** How long before someone gets to a stop the arrows take you along (s). */
const LEAD = 20;
/** Where the camera may stand, as turns from right behind them, best first: on their way, where they stay, at a door. */
const WALKING = [0.35, -0.35, 0, 0.9, -0.9], STAYING = [2.15, -2.15, 1.45, -1.45, 2.8, -2.8, 0.75, -0.75, 0], INDOORS = [0.3, -0.3, 0, 0.8, -0.8], PAST = [0.6, -0.6, 0.95, -0.95, 0.3, -0.3, 1.45, -1.45];
/** Nearer than this (m) to a wall or a door the view counts as blocked; how near will do where nothing better is to be had;
 *  so many ways round them are tried for a clear one; how long before they get there a wall is seen coming (s). */
const TIGHT = 1.2, LEAST = 0.9, ROUND = 16, AHEAD = 0.4;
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
  /** How long until a blocked view may be left for another (s); how long ago a finger last turned the camera (s). */
  private held = 0; private touched = 9;
  /** Which way it looks while they go through a door, whichever way they turn there. */
  private pinned: number | null = null; private quick = 0;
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
  /** Their room upstairs, for those who have one: where they are in it. */
  private readonly flat: ReturnType<typeof roomOf>;

  constructor(private readonly view: City3DView, readonly soul: Soul, stop: () => void) {
    const life = soul.life && lifeText(soul.life.id);
    this.flat = soul.life ? roomOf(soul.life.id) : null;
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
    this.view.setClock(far < 14 ? stays[i].from + 2 / 3600 : Math.max(stays[i - 1].till + 1 / 3600, stays[i].from - LEAD / 3600));
  }
  /** The first stop of their day. */
  begin() { if (this.told.length) this.to(this.told[0]); }

  /** They are somewhere else all at once: so is the camera, before the people are given their places. */
  land() {
    const p = this.where(), at = this.view.onFoot;
    at.set(p.x, p.y ?? at.y, p.z);
    this.landed = true; this.turned = 0; this.at = -1; this.pinned = null; this.looked = 0;
    this.view.moved();
  }

  /** A finger turns the camera round them, or brings it nearer. */
  drag(dx: number, dy: number) { this.touched = 0; this.turned = turn(this.turned + dx); this.pitch = Math.max(-1.1, Math.min(0.35, this.pitch + dy)); }
  zoom(k: number) { this.far = Math.max(1.7, Math.min(12, this.far * k)); }

  /** In their room, while their day has them indoors there. */
  private upstairs(i: number, hour: number) { return this.soul.stays[i].do === 'in' ? this.flat?.(hour) ?? null : null; }
  /** Where someone is now: their body's own place, else where their day has them. */
  private where() {
    const p = placeOf(this.view.day!, this.soul, this.view.clock), w = this.view.crowd?.body(this.soul), st = this.soul.stays[p.i], r = this.upstairs(p.i, this.view.clock);
    if (r) return { x: r.x, y: r.y, z: r.z, yaw: r.yaw!, i: p.i, walking: r.go > 0, indoors: false, tall: r.clip === 'lie' ? 0.35 : r.clip === 'sit' || r.clip === 'eat' || r.clip === 'write' ? 1.15 : 1.5 };
    // (Someone with a body may still be a step behind the clock, held up by a cart.)
    return w ? { x: w.x, y: w.y, z: w.z, yaw: w.yaw, i: p.i, walking: w.clip === 'walk' || w.clip === 'carry' || w.clip === 'hold', indoors: false, tall: 1.5 * w.scale }
      : { x: p.x, y: null, z: p.z, yaw: p.yaw, i: p.i, walking: p.walking, indoors: !p.walking && st.do === 'in', tall: 1.5 };
  }

  /** How much of the room it wants the camera has in a direction from a place (0 to 1), a hand's breadth off the wall. */
  private room(at: THREE.Vector3, yaw: number, pitch = this.pitch) { return Math.max(0, Math.min(this.far, this.view.clearance(at, this.away(yaw, pitch), this.far + 0.4) - 0.3)) / this.far; }
  /** Whether the camera can turn to there from where it is without going through a wall. */
  private free(to: number) {
    const by = turn(to - this.yaw), n = Math.floor(Math.abs(by) / 0.4);
    for (let i = 1; i <= n; i++) if (this.room(this.head, this.yaw + (by * i) / (n + 1)) * this.far < TIGHT) return false;
    return true;
  }
  /** The best of some places round them for the camera: with a clear view, the first ones rather. */
  private best(offs: number[], yaw: number) {
    let best = offs[0], most = -Infinity;
    offs.forEach((o, k) => {
      const to = yaw + Math.PI + o;
      let clear = this.room(this.head, to, -0.15) - k * 0.045;
      if (clear > most && !this.landed && !this.free(to)) clear -= 0.5;
      if (clear > most) { most = clear; best = o; }
    });
    return best;
  }
  /** Where they will be in so many seconds. */
  private soon(t: number) { const hour = this.view.clock + t / 3600, d = placeOf(this.view.day!, this.soul, hour), p = this.upstairs(d.i, hour) ?? d; return new THREE.Vector3(p.x, this.head.y, p.z); }
  /** The clearest way round them, wherever they face, for when something is in the way: near the one it has rather, and clear
   *  over their next steps as well, as they are often just going through a door. */
  private clearest(yaw: number, walking: boolean) {
    const soon = walking ? [AHEAD, 2 * AHEAD, 3.5 * AHEAD].map((t) => this.soon(t)) : [];
    let best: number | null = null, most = -Infinity;
    for (let i = 0; i < ROUND; i++) {
      const by = ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * 2 * Math.PI) / ROUND, a = yaw + by, clear = this.room(this.head, a);
      if (clear * this.far < Math.min(LEAST, this.far * 0.6)) continue;
      const v = clear + soon.reduce((n, at) => n + Math.min(0.6, this.room(at, a)), 0) - 0.35 * Math.abs(by) - (Math.abs(by) > 1 ? 0.6 : 0);
      if (v > most) { most = v; best = a; }
    }
    return best;
  }
  /** From them to a camera that is turned so. */
  private away(yaw: number, pitch: number) { return this.dir.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); }

  /** Places the camera; gives back which way it looks. */
  step(dt: number, camera: THREE.PerspectiveCamera): number {
    const { view } = this, p = this.where(), now = this.landed, y = p.y ?? view.groundUnder(p.x, p.z);
    view.onFoot.set(p.x, y, p.z);
    if (p.i !== this.at || p.walking !== this.walking) { this.at = p.i; this.walking = p.walking; if (this.pinned === null) this.looked = 0; this.tell(p.walking); }
    // The eye is on their head, with a little give, so that steps and kerbs do not shake it.
    const tall = p.indoors ? 1.7 : p.tall, k = now ? 1 : Math.min(1, dt * 7);
    this.head.set(p.x, now ? y + tall : this.head.y + (y + tall - this.head.y) * k, p.z);
    this.looked -= dt;
    if (this.looked <= 0) { this.looked = p.walking ? 0.9 : 2.5; this.pinned = null; this.off = this.best(p.indoors ? INDOORS : p.walking ? WALKING : this.soul.stays[p.i].past ? PAST : STAYING, p.yaw); }
    const want = this.pinned ?? p.yaw + Math.PI + this.off, tight = Math.min(TIGHT, this.far * 0.7);
    this.quick -= dt; this.held -= dt; this.touched += dt;
    this.yaw = now ? want : this.yaw + turn(want - this.yaw) * Math.min(1, dt * (this.quick > 0 ? 7 : 1.8));
    let yaw = this.yaw + this.turned, free = this.room(this.head, yaw) * this.far;
    // Something is in the way or will be in a moment, as when they go through a door and the camera would go through the wall
    // beside it: a little round them while there is time, else at once to where they can be seen. (Not while a finger turns
    // it: that may look at a wall.)
    if (!now && this.held <= 0 && this.touched > 1.5 && (free < tight || (p.walking && this.room(this.soon(AHEAD), yaw) * this.far < tight))) {
      const to = this.clearest(yaw, p.walking), by = to === null ? 0 : Math.abs(turn(to - yaw));
      this.held = 0.2;
      if (to !== null && by > 0.05) {
        this.yaw = yaw; this.turned = 0; this.pinned = to; this.looked = 2.4;
        if (free >= tight && by < 1 && this.free(to)) this.quick = 0.5;
        else { this.yaw = yaw = to; this.dist = free = this.room(this.head, yaw) * this.far; }
      }
    }
    const d = Math.max(0.5, Math.min(this.far, free));
    this.dist = now || d < this.dist ? d : this.dist + (d - this.dist) * Math.min(1, dt * 2);
    camera.position.copy(this.head).addScaledVector(this.away(yaw, this.pitch), this.dist);
    if ((this.measured -= dt) <= 0) { this.measured = 0.4; this.below = this.view.roomAbove(this.panel, camera.fov); }
    camera.rotation.set(this.pitch - this.below, yaw, 0, 'YXZ');
    // (Someone indoors is waited for in the street: the eye is used to the light there.)
    if (p.indoors) view.onFoot.set(camera.position.x, y, camera.position.z);
    this.landed = false;
    return yaw;
  }

  private tell(walking: boolean) {
    const { soul } = this, st = soul.stays[this.at], stop = st.stop && soul.life ? lifeText(soul.life.id)?.stops[st.stop] : undefined;
    this.title.textContent = stop ? `${clockOf(this.view.hourOf(st.from))} · ${stop.title}` : nowLine(st, walking);
    this.text.textContent = stop?.text ?? '';
    this.text.hidden = !stop;
    const k = this.told.indexOf(this.at);
    [...this.dots.children].forEach((d, i) => d.classList.toggle('on', i === k));
    this.back.disabled = k <= 0; this.on.disabled = k === this.told.length - 1;
  }
}
