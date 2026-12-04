// The night sky (v0.21.0): the real stars behind the globe, lined up for the moment and the side of the Earth you look
// at; and a sky view from any place and time, with the 88 constellations, the Milky Way, the Sun, the Moon and the
// planets. Drag to look around, pinch to zoom, tap anything for its card.
import { X, Play, Pause, LocateFixed } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { wikiThumb } from '../modes/stories';
import { SkyGL } from './skygl';
import { julian, gmst, precession, mul, transpose, vec, dot, cross, norm, radec, horizon, altAz, solarSystem, moon, RAD, type V3, type M3 } from './astro';
import { loadSky, loadStars, tr, L, starName, starDesig, constellationAt, centreOf, spanOf, MONTHS, OBJECT_TYPES, type SkyData, type Star, type Constellation, type SkyObject } from './data';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Space } from '../space/space';
import type { InfoRow } from '../layers/types';
import type { Hit } from '../ui/search';
import { appLocale, dataLang, wikiHref } from '../app/i18n';
import { loadScope, loadFaint, nameOf, catalogueOf, sizeOf, kindOf, iconOf, type ScopeData, type Deep, type Faint } from './scope-data';
import { myScope, telescope } from './scope-store';
import { finderSpec, trueField, NELM, fmtRA, fmtDec } from './scope-astro';
import { startAim, onAim } from './scope-point';

type Frame = 'horizon' | 'celestial';
interface Place { lon: number; lat: number; label: string }
const SPEEDS: { s: number; label: { en: string; es: string } }[] = [
  { s: 60, label: { en: '1 min/s', es: '1 min/s' } },
  { s: 600, label: { en: '10 min/s', es: '10 min/s' } },
  { s: 3600, label: { en: '1 hour/s', es: '1 hora/s' } },
  { s: 86400, label: { en: '1 day/s', es: '1 día/s' } },
];
const PLANET_LOOK: Record<string, { color: string; name: { en: string; es: string } }> = {
  mercury: { color: '#cfc6bd', name: { en: 'Mercury', es: 'Mercurio' } },
  venus: { color: '#fff3d6', name: { en: 'Venus', es: 'Venus' } },
  mars: { color: '#ff9a6b', name: { en: 'Mars', es: 'Marte' } },
  jupiter: { color: '#ffe2b8', name: { en: 'Jupiter', es: 'Júpiter' } },
  saturn: { color: '#ffe7a8', name: { en: 'Saturn', es: 'Saturno' } },
  uranus: { color: '#b5f0f5', name: { en: 'Uranus', es: 'Urano' } },
  neptune: { color: '#9db6ff', name: { en: 'Neptune', es: 'Neptuno' } },
};
const COMPASS = [
  { en: 'north', es: 'el norte' }, { en: 'north-east', es: 'el noreste' }, { en: 'east', es: 'el este' }, { en: 'south-east', es: 'el sureste' },
  { en: 'south', es: 'el sur' }, { en: 'south-west', es: 'el suroeste' }, { en: 'west', es: 'el oeste' }, { en: 'north-west', es: 'el noroeste' },
];
const CARDINAL = [{ en: 'N', es: 'N' }, { en: 'NE', es: 'NE' }, { en: 'E', es: 'E' }, { en: 'SE', es: 'SE' }, { en: 'S', es: 'S' }, { en: 'SW', es: 'SO' }, { en: 'W', es: 'O' }, { en: 'NW', es: 'NO' }];
const fmtLat = (v: number) => `${Math.abs(v).toFixed(1)}° ${v >= 0 ? 'N' : 'S'}`;
const fmtLon = (v: number) => `${Math.abs(v).toFixed(1)}° ${v >= 0 ? 'E' : L('W', 'O')}`;
const num = (v: number, d = 0) => v.toLocaleString(appLocale(), { maximumFractionDigits: d });

/** What a tap found. */
type Pick = { kind: 'star'; star: Star } | { kind: 'object'; obj: SkyObject } | { kind: 'body'; id: string } | { kind: 'con'; con: Constellation };

export interface SkyShow {
  /** Seen from a place (horizon) or the whole sky with north up (celestial). */
  frame?: Frame;
  place?: { lon: number; lat: number; label?: string };
  /** A moment (ISO date-time or Julian Day); now if left out. */
  time?: string | number;
  /** Where to look: a constellation, star (HIP), object id or body id; or a direction. */
  target?: string;
  look?: { az: number; alt: number };
  center?: { ra: number; dec: number };
  fov?: number;
  /** A quiz: no names, one constellation drawn. */
  bare?: boolean;
  focus?: string | null;
  /** Where the sky was opened from (an element's card): a button in the header goes back there. */
  back?: { label: string; go: () => void };
  /** Something moving across the sky that no catalogue holds (an asteroid passing close): its path is drawn. */
  track?: SkyTrack | null;
}

/** A moving thing's path (v0.61.0): seen from a place at a moment, its direction (J2000 unit vector) and distance (km),
 *  between two moments (Julian Days), `mid` the moment it moves fastest (its closest approach). */
export interface SkyTrack { id: string; name: string; from: number; to: number; mid: number; at(jd: number, lon: number, lat: number): { dir: V3; km: number } }

export class Sky {
  private gl = SkyGL.get();
  private data: SkyData | null = null;
  private el: HTMLElement | null = null;
  private ui: { canvas: HTMLCanvasElement; place: HTMLElement; time: HTMLElement; play: HTMLButtonElement; input: HTMLInputElement; speeds: HTMLElement; chips: HTMLElement; backBtn: HTMLElement; readout: HTMLElement } | null = null;
  /** Where the sky was opened from, to go back there (kept until the sky closes). */
  private back: SkyShow['back'] | null = null;
  private raf = 0;
  private last = 0;
  // The moment and the place.
  private jd = julian(new Date());
  private live = true;
  private playing = false;
  private speed = 1;
  private place: Place = { lon: 0, lat: 0, label: '' };
  // The view.
  private frame: Frame = 'horizon';
  private az = 180; private alt = 35;
  private ra0 = 0; private dec0 = 0;
  private fov = 110;
  // What is drawn.
  opts = { lines: true, bounds: false, names: true, mw: true, daylight: true, ground: true, circles: false, real: false };
  /** Your sky (v0.60.0, set by Tonight's sky): the faintest star overhead and how bright the sky is at a place and
   *  moment (the towns' glow, the Moon, twilight), to show the sky as it will look there ("My sky"). */
  skyLight: ((jd: number, lon: number, lat: number) => { nelm: number; bright: number; moon: number } | null) | null = null;
  /** The telescope companion's catalogue (v0.60.0): the deep-sky objects drawn when zoomed in, and the stars to
   *  magnitude 8 below 25°; the phone steering the view. */
  private deep: ScopeData | null = null;
  private faint: Faint[] | null = null;
  private faintLoading = false;
  private cardIds: Set<string> | null = null;
  private offAim: (() => void) | null = null;
  private follow = false;
  bare = false;
  focus: string | null = null;
  private picked: Pick | null = null;
  private track: SkyTrack | null = null;
  private spots: { pick: Pick; x: number; y: number; r: number }[] = [];
  /** For tests: what is drawn. */
  info = { backdrop: 0, open: false, frames: 0, limit: 0, jd: 0, frame: 'horizon' as Frame, lat: 0, lon: 0, stars: 0, visible: [] as string[], sunAlt: 0, focus: null as string | null,
    /** The stars behind the globe: the way the camera looks among them (J2000), and whether the view around the globe
     *  set it (v0.54.0). */
    back: null as null | { fwd: number[]; up: number[]; around: boolean },
    /** A track drawn (v0.61.0): whose, how many stretches of it, and where the thing is now on the screen. */
    track: null as null | { id: string; segs: number; ticks: number; on: boolean; x: number; y: number; km: number } };

  constructor(private app: App, private shell: Shell, private space: Space) {
    space.openSky = () => this.open();
    space.closers.push({ owner: this, close: () => this.close() });
    shell.search.extra.push((_q, score) => this.searchHits(score));
    // The real stars behind the globe.
    if (this.gl) {
      this.gl.onReady = () => { app.renderer.requestRender(); this.dirty(); };
      app.renderer.backdrop = (bg, w, h, gy) => this.backdrop(bg, w, h, gy);
      // The backdrop needs only the stars (the rest loads with the sky view or a search).
      void loadStars().then((stars) => { if (this.starsSet) return; this.gl!.setStars(stars); this.starsSet = true; void this.gl!.loadMilkyWay(2); app.renderer.requestRender(); }).catch(() => {});
    }
  }

  get isOpen() { return !!this.el; }
  private starsSet = false;

  async load(): Promise<SkyData | null> {
    if (this.data) return this.data;
    try {
      const d = await loadSky();
      if (!this.data) {
        this.data = d;
        if (!this.starsSet) { this.gl?.setStars(d.stars); this.starsSet = true; }
        void this.gl?.loadMilkyWay(2);
        this.app.renderer.requestRender();
      }
      return this.data;
    } catch { return null; }
  }

  // ---- behind the globe -------------------------------------------------------------------------

  /** Draws the stars and the Milky Way behind the globe as they are now, seen from above the point the globe faces. */
  private backdrop(bg: CanvasRenderingContext2D, w: number, h: number, gy: number): boolean {
    const gl = this.gl, v = this.app.renderer.view;
    if (!gl || !this.starsSet || v.current.kind !== 'globe' || v.morphing) return false;
    const jd = julian(new Date());
    // The camera in space from the view around the globe (v0.54.0): the world shown, at the moment shown, locked or
    // riding along (J2000, so no precession). Without it, the Earth as it is now.
    const cam = this.space.skyCamera?.() ?? null;
    if (cam) {
      gl.render({
        w, h, dpr: Math.min(1.5, devicePixelRatio || 1), proj: 'gnomonic', scale: cam.scale ?? Math.max(w, h) * 0.85, cx: w / 2, cy: gy - (cam.lift ?? 0),
        right: cam.right, up: cam.up, fwd: cam.fwd, prec: [1, 0, 0, 0, 1, 0, 0, 0, 1], mw: 0.6, stars: 0.95, magLimit: 6.2,
      });
      bg.drawImage(gl.canvas, 0, 0, w, h);
      this.info.backdrop++;
      this.info.back = { fwd: cam.fwd, up: cam.up, around: true };
      return true;
    }
    const a = (v.lon + gmst(jd)) * RAD, f = v.lat * RAD;
    const c: V3 = [Math.cos(f) * Math.cos(a), Math.cos(f) * Math.sin(a), Math.sin(f)];
    gl.render({
      w, h, dpr: Math.min(1.5, devicePixelRatio || 1), proj: 'gnomonic', scale: Math.max(w, h) * 0.85, cx: w / 2, cy: gy,
      right: [-Math.sin(a), Math.cos(a), 0], up: [-Math.sin(f) * Math.cos(a), -Math.sin(f) * Math.sin(a), Math.cos(f)], fwd: [-c[0], -c[1], -c[2]],
      prec: precession(jd), mw: 0.6, stars: 0.95, magLimit: 6.2,
    });
    bg.drawImage(gl.canvas, 0, 0, w, h);
    this.info.backdrop++;
    return true;
  }

  // ---- the sky view -------------------------------------------------------------------------------

  /** Opens the sky from where the globe looks, now. */
  open(show: SkyShow = {}) {
    void this.show(show);
  }

  async show(s: SkyShow) {
    if (!this.gl) return;
    const first = !this.el;
    if (first) {
      this.space.closeOverlays(this);
      this.build();
    }
    const d = await this.load();
    if (!d || !this.el) return;
    if (Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1) > 1400) void this.gl.loadMilkyWay(4);
    // The moment.
    if (s.time != null) { this.jd = typeof s.time === 'number' ? s.time : julian(new Date(s.time)); this.live = false; }
    else if (first) { this.jd = julian(new Date()); this.live = true; }
    // The place: given, else where the globe looks.
    if (s.place) this.setPlace(s.place.lon, s.place.lat, s.place.label);
    else if (first) { const [lon, lat] = this.app.renderer.view.center(); this.setPlace(lon, lat); }
    this.frame = s.frame ?? (s.center ? 'celestial' : first ? 'horizon' : this.frame);
    this.bare = !!s.bare;
    if (s.back) this.back = s.back; else if (first) this.back = null;
    if (s.track !== undefined) this.track = s.track; else if (first) this.track = null;
    if (!this.track) this.info.track = null;
    if (this.ui) { this.ui.backBtn.hidden = !this.back; this.ui.backBtn.textContent = this.back ? `← ${this.back.label}` : ''; }
    this.focus = s.focus ?? null;
    if (s.fov) this.fov = s.fov;
    else if (first) this.fov = innerWidth < 600 ? 95 : 110;
    if (s.center) { this.ra0 = s.center.ra; this.dec0 = s.center.dec; }
    if (s.look) { this.az = s.look.az; this.alt = s.look.alt; }
    // At first look south (the zodiac from the north; the Southern Cross and the Magellanic Clouds from the south), high
    // enough that the horizon sits near the bottom of the view.
    else if (first && !s.target) { this.az = 180; this.alt = this.startAlt(); }
    // The deep-sky catalogue: for a target that is not one of the cards (NGC 891), and for zooming in.
    if (s.target && !this.resolve(d, s.target)) await this.loadDeep();
    else void this.loadDeep();
    if (s.target) this.lookAt(s.target, !s.fov);
    // A target is ringed and named (not in a quiz, which hides the names).
    this.picked = s.target && !s.bare ? this.resolve(d, s.target) : null;
    this.renderFoot();
    this.dirty();
  }

  private async loadDeep(): Promise<void> {
    if (this.deep) return;
    try { this.deep = await loadScope(); this.cardIds = new Set(this.deep.sky.objects.map((o) => o.id)); this.dirty(); } catch { /* the cards only */ }
  }

  /** A deep-sky object as the sky view's cards know them (its own card where it has one). */
  private asObject(o: Deep): SkyObject {
    return o.card ?? { id: o.id, name: { en: nameOf(o), es: nameOf(o) }, type: o.t === 'double' ? 'star' : o.t, con: o.con, ra: o.ra, dec: o.dec, mag: o.mag, v: o.v };
  }

  /** Follow the phone (v0.60.0): the view turns as the phone's back turns. */
  private async toggleFollow() {
    if (this.follow) { this.offAim?.(); this.offAim = null; this.follow = false; this.renderFoot(); return; }
    if (!(await startAim())) { this.shell.toast(L('This device can’t tell which way it points (or the permission was refused).', 'Este dispositivo no puede saber hacia dónde apunta (o se negó el permiso).'), 3500); return; }
    this.follow = true; this.frame = 'horizon';
    this.offAim = onAim((a) => { if (!this.follow) return; this.az = a.az; this.alt = Math.max(-30, Math.min(89.5, a.alt)); this.dirty(); });
    this.renderFoot();
  }

  /** The altitude to look at so that the horizon is a little above the bottom of the view. */
  private startAlt(): number {
    if (!this.el) return 35;
    const { cy, S, bottom } = this.layout();
    const below = 2 * Math.atan((bottom - cy) / (2 * S)) / RAD;
    return Math.max(25, Math.min(60, below - 6));
  }

  private build() {
    const canvas = h('canvas', { class: 'orr-canvas sky-canvas' }) as HTMLCanvasElement;
    const place = h('button', { type: 'button', class: 'sky-place', 'aria-label': L('Use my location', 'Usar mi ubicación') });
    place.addEventListener('click', () => this.locate());
    const time = h('div', { class: 'orr-date sky-time' });
    const close = h('button', { type: 'button', class: 'icon-btn orr-close sky-close', 'aria-label': L('Close the sky', 'Cerrar el cielo') }, icon(X, 20));
    close.addEventListener('click', () => this.close());
    const play = h('button', { type: 'button', class: 'tb-play orr-play', 'aria-label': 'Play' }) as HTMLButtonElement;
    play.addEventListener('click', () => { this.playing = !this.playing; this.live = false; this.renderFoot(); this.dirty(); });
    const input = h('input', { type: 'datetime-local', class: 'orr-input sky-input', 'aria-label': L('Date and time', 'Fecha y hora') }) as HTMLInputElement;
    input.addEventListener('change', () => {
      const t = new Date(input.value);
      if (isNaN(t.getTime())) return;
      this.jd = julian(t); this.live = false; this.playing = false; this.renderFoot(); this.dirty();
    });
    const now = h('button', { type: 'button', class: 'chip sky-now' }, L('Now', 'Ahora'));
    now.addEventListener('click', () => { this.jd = julian(new Date()); this.live = true; this.playing = false; this.renderFoot(); this.dirty(); });
    const here = h('button', { type: 'button', class: 'icon-btn sm sky-locate', 'aria-label': L('Use my location', 'Usar mi ubicación') }, icon(LocateFixed, 18));
    here.addEventListener('click', () => this.locate());
    const speeds = h('div', { class: 'chip-row orr-speeds sky-speeds' });
    const chips = h('div', { class: 'chip-row sky-chips' });
    // What the middle of the view points at (v0.60.0), with the telescope's circles on.
    const readout = h('div', { class: 'sky-readout small', 'data-sky': 'readout', hidden: true });
    // Back to where the sky was opened from (an element's card in the periodic table).
    const backBtn = h('button', { type: 'button', class: 'pill sm sky-back', hidden: true });
    backBtn.addEventListener('click', () => this.back?.go());
    const el = h('div', { class: 'orr sky', role: 'dialog', 'aria-label': L('The night sky', 'El cielo nocturno') }, canvas,
      h('div', { class: 'orr-head glass' }, backBtn, h('strong', null, `✨ ${L('The sky', 'El cielo')}`), h('div', { class: 'sky-where' }, place, time), close),
      h('div', { class: 'orr-foot glass' },
        h('div', { class: 'orr-row' }, play, input, now, here),
        speeds, chips, readout,
        h('div', { class: 'muted small' }, L('Drag to look around · pinch or scroll to zoom · tap a star, a constellation or a planet.', 'Arrastra para mirar alrededor · pellizca o usa la rueda para acercar · toca una estrella, una constelación o un planeta.'))));
    this.el = el;
    this.ui = { canvas, place, time, play, input, speeds, chips, backBtn, readout };
    document.documentElement.classList.add('orrery-open');
    this.app.root.append(el);
    this.bind(canvas);
    this.info.open = true;
  }

  close() {
    if (!this.el) return;
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.el.remove(); this.el = null; this.ui = null;
    this.playing = false; this.bare = false; this.focus = null; this.track = null; this.info.track = null;
    this.offAim?.(); this.offAim = null; this.follow = false;
    this.info.open = false;
    document.documentElement.classList.remove('orrery-open');
    window.removeEventListener('keydown', this.onKey);
    this.shell.card.hide();
  }

  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') this.close(); };

  private setPlace(lon: number, lat: number, label?: string) {
    const name = label ?? (() => { const id = this.app.renderer.countryAt(lon, lat); return id ? this.app.data.name(id, this.app.lang) : ''; })();
    this.place = { lon, lat, label: name };
  }

  private locate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => {
      this.setPlace(p.coords.longitude, p.coords.latitude, L('Your location', 'Tu ubicación'));
      this.frame = 'horizon';
      this.renderFoot(); this.dirty();
    }, () => { /* refused or unavailable: keep the place */ }, { maximumAge: 600000, timeout: 15000 });
  }

  private renderFoot() {
    const ui = this.ui;
    if (!ui) return;
    clear(ui.play); ui.play.append(icon(this.playing ? Pause : Play, 22));
    ui.play.setAttribute('aria-label', this.playing ? 'Pause' : 'Play');
    clear(ui.speeds);
    SPEEDS.forEach((s, k) => {
      const b = h('button', { type: 'button', class: `chip${this.speed === k ? ' on' : ''}`, 'data-speed': String(k) }, tr(s.label));
      b.addEventListener('click', () => { this.speed = k; this.playing = true; this.live = false; this.renderFoot(); this.dirty(); });
      ui.speeds.append(b);
    });
    clear(ui.chips);
    const chip = (key: string, label: string, on: boolean, act: () => void) => {
      const b = h('button', { type: 'button', class: `chip${on ? ' on' : ''}`, 'data-sky': key }, label);
      b.addEventListener('click', () => { act(); this.renderFoot(); this.dirty(); });
      ui.chips.append(b);
    };
    const opt = (k: keyof Sky['opts'], label: string) => chip(k, label, this.opts[k], () => { this.opts[k] = !this.opts[k]; });
    chip('north', L('Northern sky', 'Cielo del norte'), this.frame === 'horizon' && this.place.lat >= 20 && this.place.label === L('Northern sky', 'Cielo del norte'),
      () => { this.setPlace(this.place.lon, 40, L('Northern sky', 'Cielo del norte')); this.frame = 'horizon'; this.az = 180; this.alt = 35; });
    chip('south', L('Southern sky', 'Cielo del sur'), this.frame === 'horizon' && this.place.label === L('Southern sky', 'Cielo del sur'),
      () => { this.setPlace(this.place.lon, -30, L('Southern sky', 'Cielo del sur')); this.frame = 'horizon'; this.az = 180; this.alt = 45; });
    if (!this.bare) {
      opt('lines', L('Figures', 'Figuras'));
      opt('names', L('Names', 'Nombres'));
      opt('bounds', L('Borders', 'Límites'));
    }
    opt('mw', L('Milky Way', 'Vía Láctea'));
    if (this.frame === 'horizon') { opt('ground', L('Ground', 'Suelo')); opt('daylight', L('Daylight', 'Luz del día')); }
    if (!this.bare) {
      opt('circles', L('Telescope circles', 'Círculos del telescopio'));
      if (this.frame === 'horizon' && this.skyLight) opt('real', L('My sky', 'Mi cielo'));
      const f = h('button', { type: 'button', class: `chip${this.follow ? ' on' : ''}`, 'data-sky': 'follow' }, `📱 ${L('Follow my phone', 'Seguir mi teléfono')}`);
      f.addEventListener('click', () => void this.toggleFollow());
      ui.chips.append(f);
    }
    // Tonight's sky (v0.49.0): the Moon and the planets from this place tonight, in words and pictures.
    if (this.space.openTonight && !this.back) {
      const b = h('button', { type: 'button', class: 'chip', 'data-sky': 'tonight' }, `🌙 ${L('Tonight’s sky', 'El cielo de esta noche')}`);
      b.addEventListener('click', () => { const p = this.place; this.close(); void window.atlas?.tonight.open({ lon: p.lon, lat: p.lat, jd: this.jd }); });
      ui.chips.append(b);
    }
    else chip('horizon', L('From a place', 'Desde un lugar'), false, () => { this.frame = 'horizon'; });
    this.info.frame = this.frame;
  }

  // ---- the moment's geometry ------------------------------------------------------------------------

  private geo() {
    const jd = this.jd;
    const P = precession(jd);
    const hz = horizon(jd, this.place.lon, this.place.lat);
    let f: V3, u: V3;
    if (this.frame === 'horizon') {
      const a = this.az * RAD, e = this.alt * RAD;
      const [N, E, Z] = [hz.north, hz.east, hz.zenith];
      f = [0, 1, 2].map((i) => Math.cos(e) * Math.cos(a) * N[i] + Math.cos(e) * Math.sin(a) * E[i] + Math.sin(e) * Z[i]) as V3;
      u = [0, 1, 2].map((i) => -Math.sin(e) * Math.cos(a) * N[i] - Math.sin(e) * Math.sin(a) * E[i] + Math.cos(e) * Z[i]) as V3;
    } else {
      f = mul(P, vec(this.ra0, this.dec0));
      const pole: V3 = [0, 0, 1];
      const k = dot(pole, f);
      u = Math.abs(k) > 0.999 ? norm(cross(f, [1, 0, 0])) : norm([pole[0] - k * f[0], pole[1] - k * f[1], pole[2] - k * f[2]]);
    }
    const r = cross(f, u);
    const ss = solarSystem(jd).map((b) => ({ ...b, eq: mul(P, b.eq) }));
    const sun = ss[0].eq;
    const mo = moon(jd);
    return { jd, P, Pt: transpose(P) as M3, hz, f, u, r, ss, sun, mo, sunAlt: altAz(sun, hz)[0] };
  }

  /** Turns the view to a constellation, star, object or body. */
  lookAt(target: string, fit = true) {
    const d = this.data;
    if (!d) return;
    const g = this.geo();
    let v: V3 | null = null, span = 0;
    const con = d.cons.find((c) => c.id === target);
    if (con) { v = mul(g.P, centreOf(con)); span = spanOf(con); }
    const star = !v && /^\d+$/.test(target) ? d.byHip.get(Number(target)) : null;
    if (star) v = mul(g.P, star.v);
    const obj = !v ? d.objects.find((o) => o.id === target) : null;
    if (obj?.v) v = mul(g.P, obj.v);
    const dp = !v ? this.deep?.byId.get(target) : null;
    if (dp) { v = mul(g.P, dp.v); span = Math.max(1.2, ((dp.sz?.[0] ?? 6) / 60) * 3); }
    if (!v && target === 'moon') v = g.mo.eqDate;
    if (!v) v = g.ss.find((b) => b.id === target)?.eq ?? null;
    const tk = !v && this.track?.id === target ? this.track : null;
    if (tk) {
      // A track: where it is now, the view wide enough for the way it moves in an hour either side.
      const at = (jd: number) => tk.at(Math.max(tk.from, Math.min(tk.to, jd)), this.place.lon, this.place.lat).dir;
      v = mul(g.P, at(this.jd));
      span = Math.acos(Math.max(-1, Math.min(1, dot(at(this.jd - 1 / 24), at(this.jd + 1 / 24))))) / RAD;
    }
    if (!v) return;
    if (this.frame === 'horizon') {
      const [alt, az] = altAz(v, g.hz);
      this.az = az; this.alt = Math.max(-5, Math.min(85, alt));
    } else { const [a, dd] = radec(mul(g.Pt, v)); this.ra0 = a; this.dec0 = dd; }
    if (fit) this.fov = dp ? Math.max(1.5, Math.min(30, span * 2)) : tk ? Math.max(40, Math.min(110, span * 2.5)) : Math.max(30, Math.min(120, span ? span * 1.6 : 50));
  }

  // ---- drawing ----------------------------------------------------------------------------------------

  private dirty() { if (!this.raf && this.el) this.raf = requestAnimationFrame((t) => this.frameStep(t)); }

  private frameStep(t: number) {
    this.raf = 0;
    if (!this.el || !this.ui) return;
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0;
    this.last = t;
    if (this.playing) this.jd += (SPEEDS[this.speed].s * dt) / 86400;
    else if (this.live) this.jd = julian(new Date());
    this.draw();
    if (this.playing || this.live) this.dirty(); else this.last = 0;
  }

  private layout() {
    const c = this.ui!.canvas;
    const W = c.clientWidth, H = c.clientHeight;
    const head = this.el!.querySelector('.orr-head')!.getBoundingClientRect(), foot = this.el!.querySelector('.orr-foot')!.getBoundingClientRect();
    const tourCard = document.querySelector<HTMLElement>('.learn-card:not([hidden])')?.getBoundingClientRect();
    const top = Math.max(head.bottom, tourCard && tourCard.height ? tourCard.bottom : 0) + 4, bottom = foot.top - 4;
    const cx = W / 2, cy = (top + bottom) / 2;
    const S = (Math.min(W, Math.max(200, bottom - top)) / 2) / (2 * Math.tan((this.fov * RAD) / 4));
    return { W, H, cx, cy, S, top, bottom };
  }

  private draw() {
    const ui = this.ui!, d = this.data, gl = this.gl;
    if (!d || !gl) return;
    const { W, H, cx, cy, S } = this.layout();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const c = ui.canvas;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const ctx = c.getContext('2d')!;
    const g = this.geo();
    const ground = this.frame === 'horizon' && this.opts.ground;
    const sunAlt = this.frame === 'horizon' && this.opts.daylight ? g.sunAlt : -90;
    let magLimit = Math.min(6.5, 5.6 + Math.log2(110 / this.fov) * 0.6);
    // My sky: as many stars as the sky there lets through, and its glow over them.
    const real = this.opts.real && this.frame === 'horizon' && this.skyLight ? this.skyLight(this.jd, this.place.lon, this.place.lat) : null;
    if (real) magLimit = Math.max(1, magLimit - Math.max(0, 6.6 - real.nelm));
    this.info.limit = Math.round(magLimit * 10) / 10;
    gl.render({
      w: W, h: H, dpr, proj: 'stereo', scale: S, cx, cy, right: g.r, up: g.u, fwd: g.f, prec: g.P,
      zenith: this.frame === 'horizon' && (ground || this.opts.daylight) ? g.hz.zenith : null, sun: g.sun, sunAlt,
      // (The Milky Way's picture fades when zoomed in: below 10° its pixels would show.)
      mw: this.opts.mw ? 0.9 * Math.min(1, Math.max(0, (this.fov - 4) / 8)) * (real ? Math.min(1, Math.max(0, (real.nelm - 4.8) / 1.5)) : 1) : 0, stars: 1, magLimit,
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(gl.canvas, 0, 0);
    if (real && real.bright > 1.3) {
      // The sky's own light: orange from the towns, grey-blue from the Moon.
      const m = Math.min(1, real.moon / real.bright);
      ctx.fillStyle = `rgba(${Math.round(255 - 95 * m)},${Math.round(165 + 10 * m)},${Math.round(95 + 120 * m)},${Math.min(0.42, Math.log10(real.bright) * 0.2).toFixed(3)})`;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Projection of an equatorial-of-date direction.
    const up = (v: V3) => !ground || dot(v, g.hz.zenith) > -0.002;
    const P = (v: V3): [number, number] | null => {
      const z = dot(v, g.f);
      if (z < -0.6) return null;
      const k = 2 / (1 + z);
      return [cx + k * dot(v, g.r) * S, cy - k * dot(v, g.u) * S];
    };
    const onScreen = (p: [number, number] | null, m = 30) => !!p && p[0] > -m && p[1] > -m && p[0] < W + m && p[1] < H + m;
    const day = Math.max(0, Math.min(1, (sunAlt + 6) / 10));
    const spots: Sky['spots'] = [];
    const placed: [number, number, number, number][] = [];
    const label = (text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', force = false) => {
      ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(text).width;
      const x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
      const box: [number, number, number, number] = [x0 - 2, y - 8, x0 + tw + 2, y + 8];
      if (!force && placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) return false;
      placed.push(box);
      ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(2,6,16,0.75)'; ctx.strokeText(text, x, y);
      ctx.fillStyle = color; ctx.fillText(text, x, y);
      return true;
    };
    const P8 = (v: V3) => mul(g.P, v);
    // Constellation borders (dashed) and figures.
    const polyline = (pts: V3[], close = false) => {
      let pen = false;
      ctx.beginPath();
      for (const v of close ? [...pts, pts[0]] : pts) {
        const w = P8(v), p = up(w) ? P(w) : null;
        if (!p) { pen = false; continue; }
        if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
        pen = true;
      }
      ctx.stroke();
    };
    const fade = 1 - 0.75 * day;
    if (this.opts.bounds && !this.bare) {
      ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.strokeStyle = `rgba(150,170,210,${0.32 * fade})`;
      for (const b of d.borders) polyline(b);
      ctx.setLineDash([]);
    }
    if (this.opts.lines || this.bare) {
      for (const k of d.cons) {
        const hi = this.focus === k.id || (this.picked?.kind === 'con' && this.picked.con.id === k.id);
        if (this.bare && !hi) continue;
        ctx.lineWidth = hi ? 2 : 1.1;
        ctx.strokeStyle = hi ? `rgba(255,214,120,${0.95 * fade + 0.05})` : `rgba(120,170,255,${0.5 * fade})`;
        for (const line of k.lv!) polyline(line);
      }
    }
    // The Sun, the Moon and the planets.
    const bodies: { id: string; v: V3; mag: number }[] = g.ss.filter((b) => b.id !== 'sun').map((b) => ({ id: b.id, v: b.eq, mag: b.mag }));
    for (const b of bodies) {
      if (!up(b.v)) continue;
      const p = P(b.v);
      if (!onScreen(p)) continue;
      const look = PLANET_LOOK[b.id];
      const r = Math.max(2.4, Math.min(6, 4.2 - b.mag * 0.55));
      ctx.fillStyle = look.color; ctx.shadowColor = look.color; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(p![0], p![1], r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      if (b.id === 'saturn') { ctx.strokeStyle = 'rgba(255,231,168,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p![0], p![1], r * 2, r * 0.7, -0.3, 0, Math.PI * 2); ctx.stroke(); }
      if (!this.bare) label(tr(look.name), p![0] + r + 4, p![1], '600 12px system-ui, sans-serif', '#ffe9b8', 'left', true);
      spots.push({ pick: { kind: 'body', id: b.id }, x: p![0], y: p![1], r: r + 8 });
    }
    // The Moon, with its phase.
    const mv = g.mo.eqDate;
    if (up(mv)) {
      const p = P(mv);
      if (onScreen(p)) {
        const r = Math.max(7, 0.26 * RAD * S * 2);
        this.drawMoon(ctx, p![0], p![1], r, g.mo.phase, P(g.sun));
        if (!this.bare) label(L('Moon', 'Luna'), p![0] + r + 5, p![1], '600 12px system-ui, sans-serif', '#eef3ff', 'left', true);
        spots.push({ pick: { kind: 'body', id: 'moon' }, x: p![0], y: p![1], r: r + 8 });
      }
    }
    if (up(g.sun)) {
      const p = P(g.sun);
      if (onScreen(p)) {
        const r = Math.max(8, 0.27 * RAD * S * 2);
        const gr = ctx.createRadialGradient(p![0], p![1], 0, p![0], p![1], r * 3);
        gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.3, '#ffe27a'); gr.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p![0], p![1], r * 3, 0, Math.PI * 2); ctx.fill();
        if (!this.bare) label(L('Sun', 'Sol'), p![0] + r + 6, p![1], '700 12px system-ui, sans-serif', '#fff3c4', 'left', true);
        spots.push({ pick: { kind: 'body', id: 'sun' }, x: p![0], y: p![1], r: r + 8 });
      }
    }
    // Deep-sky objects: the famous ones always, the others when zoomed in.
    // The picked thing is always named (a tour's or a link's target).
    const pickObj = this.picked?.kind === 'object' ? this.picked.obj.id : null;
    const pickHip = this.picked?.kind === 'star' ? this.picked.star.hip : -1;
    for (const o of d.objects) {
      const isPick = o.id === pickObj;
      if (!o.famous && this.fov > 45 && !isPick) continue;
      const w = P8(o.v!);
      if (!up(w)) continue;
      const p = P(w);
      if (!onScreen(p, 10)) continue;
      const t = OBJECT_TYPES[o.type] ?? OBJECT_TYPES.other;
      ctx.strokeStyle = t.color; ctx.globalAlpha = 0.85 * fade + 0.15; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(p![0], p![1], 4.5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      if (this.opts.names && !this.bare && (o.famous || this.fov < 30 || isPick)) label(tr(o.name), p![0] + (isPick ? 14 : 7), p![1], isPick ? '700 12px system-ui, sans-serif' : '500 11px system-ui, sans-serif', isPick ? '#ffd479' : t.color, 'left', isPick);
      spots.push({ pick: { kind: 'object', obj: o }, x: p![0], y: p![1], r: 12 });
    }
    // Zoomed in (v0.60.0): the stars to magnitude 8, and the whole deep-sky catalogue with its shapes.
    if (this.fov < 25 && !this.faint && !this.faintLoading) { this.faintLoading = true; void loadFaint().then((f) => { this.faint = f; this.dirty(); }).catch(() => { this.faintLoading = false; }); }
    const cosView = Math.cos(Math.min(85, this.fov * 0.75) * RAD);
    if (this.fov < 25 && this.faint) {
      const lim = Math.min(8, 6.5 + (25 - this.fov) / 8) - (real ? Math.max(0, 6.6 - real.nelm) : 0);
      ctx.fillStyle = `rgba(225,232,255,${0.9 * fade + 0.1})`;
      for (const st of this.faint) {
        if (st.mag > lim) continue;
        const w = P8(st.v);
        if (dot(w, g.f) < cosView || !up(w)) continue;
        const p = P(w);
        if (!onScreen(p, 2)) continue;
        ctx.globalAlpha = Math.max(0.35, Math.min(1, 1.6 - (st.mag - 6.5) * 0.45));
        ctx.beginPath(); ctx.arc(p![0], p![1], Math.max(0.6, 1.5 - (st.mag - 6.5) * 0.45), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (this.deep && this.fov < 40 && !this.bare) {
      const magLim = 7 + ((40 - this.fov) / 40) * 6;
      const kpx = RAD * S; // pixels per radian near the middle
      for (const o of this.deep.deep) {
        if (o.t === 'double' || (o.ref && this.cardIds?.has(o.ref))) continue;
        if (o.mag != null ? o.mag > magLim && !o.m && !o.c : this.fov > 15 && !o.c) continue;
        const w = P8(o.v);
        if (dot(w, g.f) < cosView || !up(w)) continue;
        const p = P(w);
        if (!onScreen(p, 30)) continue;
        const t = OBJECT_TYPES[o.t] ?? OBJECT_TYPES.other;
        const a = ((o.sz?.[0] ?? 0) / 120) * kpx, b = ((o.sz?.[1] ?? o.sz?.[0] ?? 0) / 120) * kpx;
        ctx.strokeStyle = t.color; ctx.globalAlpha = 0.8 * fade + 0.2; ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (a > 5) {
          // The long axis at its position angle: from the sky's north (of the day) toward the east.
          const n: V3 = norm([-w[2] * w[0], -w[2] * w[1], 1 - w[2] * w[2]]);
          const q = P([w[0] + n[0] * 0.001, w[1] + n[1] * 0.001, w[2] + n[2] * 0.001]);
          const e = cross(n, w);
          const qe = P([w[0] + e[0] * 0.001, w[1] + e[1] * 0.001, w[2] + e[2] * 0.001]);
          const nAng = q ? Math.atan2(q[1] - p![1], q[0] - p![0]) : -Math.PI / 2;
          const eAng = qe ? Math.atan2(qe[1] - p![1], qe[0] - p![0]) : 0;
          const turn = ((eAng - nAng + 3 * Math.PI) % (2 * Math.PI)) - Math.PI > 0 ? 1 : -1;
          ctx.ellipse(p![0], p![1], Math.max(b, 1.5), a, nAng + Math.PI / 2 + turn * ((o.sz?.[2] ?? 0) * RAD), 0, Math.PI * 2);
        } else ctx.arc(p![0], p![1], 3.5, 0, Math.PI * 2);
        ctx.stroke(); ctx.globalAlpha = 1;
        if (this.opts.names && (this.fov < 12 || o.m || o.c)) label(o.m ? `M${o.m}` : o.c ? `C${o.c}` : o.n ? nameOf(o) : o.id, p![0] + Math.max(a * 0.7, 5) + 3, p![1], '500 10.5px system-ui, sans-serif', t.color);
        spots.push({ pick: { kind: 'object', obj: this.asObject(o) }, x: p![0], y: p![1], r: Math.max(10, Math.min(30, a)) });
      }
    }
    // Stars: names of the bright ones, and spots to tap.
    let shown = 0;
    const named = this.fov < 40 ? 3.6 : this.fov < 70 ? 2.6 : 1.9;
    for (const s of d.stars) {
      if (s.mag > Math.min(magLimit, 4.8)) break;
      const w = P8(s.v);
      if (!up(w)) continue;
      const p = P(w);
      if (!onScreen(p, 4)) continue;
      shown++;
      spots.push({ pick: { kind: 'star', star: s }, x: p![0], y: p![1], r: Math.max(6, 11 - s.mag * 1.5) });
      if (s.hip === pickHip && this.opts.names && !this.bare) label(starName(d, s), p![0] + 14, p![1] - 1, '700 12px system-ui, sans-serif', '#ffd479', 'left', true);
      else if (this.opts.names && !this.bare && s.mag <= named && (s.name || d.info.has(s.hip))) label(starName(d, s), p![0] + 6, p![1] - 1, '500 11.5px system-ui, sans-serif', 'rgba(235,240,255,0.86)');
    }
    // Constellation names.
    const visible: string[] = [];
    for (const k of d.cons) {
      const w = P8(centreOf(k));
      const at = k.at[0] ? P8(vec(k.at[0][0], k.at[0][1])) : w;
      if (!up(at)) continue;
      const p = P(at);
      if (!onScreen(p, -10)) continue;
      visible.push(k.id);
      if (this.opts.names && !this.bare) label(tr(k.name).toUpperCase(), p![0], p![1], '600 10.5px system-ui, sans-serif', `rgba(150,190,255,${0.85 * fade + 0.1})`, 'center');
    }
    // The horizon and the compass points.
    if (this.frame === 'horizon') {
      ctx.strokeStyle = 'rgba(190,210,240,0.55)'; ctx.lineWidth = 1.2;
      const ring: V3[] = [];
      for (let a = 0; a <= 360; a += 3) ring.push([0, 1, 2].map((i) => Math.cos(a * RAD) * g.hz.north[i] + Math.sin(a * RAD) * g.hz.east[i]) as V3);
      ctx.beginPath(); let pen = false;
      for (const v of ring) { const p = P(v); if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; }
      ctx.stroke();
      CARDINAL.forEach((n, k) => {
        const a = k * 45 * RAD;
        const v = [0, 1, 2].map((i) => Math.cos(a) * g.hz.north[i] + Math.sin(a) * g.hz.east[i]) as V3;
        const p = P(v);
        if (onScreen(p, -12)) label(tr(n), p![0], p![1] + 12, k % 2 ? '600 11px system-ui, sans-serif' : '800 14px system-ui, sans-serif', k % 2 ? 'rgba(220,230,250,0.7)' : '#ffd479', 'center', true);
      });
    }
    // The telescope's circles in the middle (a Telrad's rings, the finder's field, each eyepiece's), and what the middle
    // points at.
    if (this.opts.circles && !this.bare) {
      const sc = myScope(), fs = finderSpec(sc.finder, NELM.suburb);
      const rings: { r: number; label: string; color: string; dash?: number[] }[] = [];
      for (const r of fs.rings ?? []) rings.push({ r, label: `${r}°`, color: 'rgba(255,110,90,0.75)' });
      if (!fs.rings && sc.finder !== 'none') rings.push({ r: fs.field, label: L('finder', 'buscador'), color: 'rgba(180,220,255,0.7)', dash: [6, 5] });
      if (sc.optics !== 'eye') for (const e of sc.eyepieces.slice(0, 4)) rings.push({ r: trueField(sc, e), label: sc.optics === 'binoculars' ? `${e.f}×` : `${e.f} mm`, color: 'rgba(255,214,121,0.8)' });
      for (const k of rings) {
        const rad = 2 * Math.tan((k.r / 2) * RAD / 2) * S;
        if (rad < 4 || rad > Math.max(W, H)) continue;
        ctx.strokeStyle = k.color; ctx.lineWidth = 1.2; ctx.setLineDash(k.dash ?? []);
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        label(k.label, cx, cy - rad - 7, '600 10px system-ui, sans-serif', k.color, 'center', true);
      }
      ctx.strokeStyle = 'rgba(255,120,100,0.85)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx - 3, cy); ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 8, cy); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy - 3); ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + 8); ctx.stroke();
    }
    if (ui.readout) {
      ui.readout.hidden = !this.opts.circles || this.bare;
      if (!ui.readout.hidden) {
        const [ra, de] = radec(mul(g.Pt, g.f));
        const [alt, az] = altAz(g.f, g.hz);
        ui.readout.textContent = `${L('Middle', 'Centro')}: ${this.frame === 'horizon' ? `${num(alt, 1)}° · ${L('azimuth', 'azimut')} ${num(az, 1)}° · ` : ''}RA ${fmtRA(ra)} · Dec ${fmtDec(de)} · ${L('{0}° across', '{0}° de ancho', num(this.fov, this.fov < 5 ? 1 : 0))}`;
      }
    }
    if (this.track) this.drawTrack(ctx, g, P, up, onScreen, label);
    // The picked thing.
    if (this.picked) {
      const pv = this.pickDir(this.picked, g);
      const p = pv && up(pv) ? P(pv) : null;
      if (p && this.picked.kind !== 'con') { ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, Math.PI * 2); ctx.stroke(); }
    }
    this.spots = spots;
    // Head: the place and the moment.
    const dt = new Date((this.jd - 2440587.5) * 86400000);
    ui.place.textContent = `📍 ${this.place.label ? `${this.place.label} · ` : ''}${fmtLat(this.place.lat)}`;
    ui.place.title = `${fmtLat(this.place.lat)}, ${fmtLon(this.place.lon)}`;
    ui.time.textContent = this.live ? `${L('Now', 'Ahora')} · ${dt.toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' })}` : dt.toLocaleString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', ...(dt.getFullYear() < 1 ? { era: 'short' as const } : {}) });
    if (document.activeElement !== ui.input && dt.getFullYear() > 0 && dt.getFullYear() < 10000) {
      const pad = (n: number) => String(n).padStart(2, '0');
      ui.input.value = `${String(dt.getFullYear()).padStart(4, '0')}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    }
    Object.assign(this.info, { frames: this.info.frames + 1, jd: this.jd, lat: this.place.lat, lon: this.place.lon, stars: shown, visible, sunAlt: g.sunAlt, focus: this.focus, frame: this.frame });
  }

  /** A track across the sky among the stars: the stretch gone by solid, the rest dashed, the times on it (every 10
   *  minutes to 12 hours, as far apart as it moves), and the thing now, named, with its distance. */
  private drawTrack(ctx: CanvasRenderingContext2D, g: ReturnType<Sky['geo']>, P: (v: V3) => [number, number] | null, up: (v: V3) => boolean,
    onScreen: (p: [number, number] | null, m?: number) => boolean, label: (text: string, x: number, y: number, font: string, color: string, align?: CanvasTextAlign, force?: boolean) => boolean) {
    const tk = this.track!, { lon, lat } = this.place;
    const where = (jd: number) => { const w = mul(g.P, tk.at(jd, lon, lat).dir); return up(w) ? P(w) : null; };
    const n = 240, pts: { jd: number; p: [number, number] | null }[] = [];
    for (let k = 0; k <= n; k++) {
      const u = -1 + (2 * k) / n, jd = tk.mid + Math.sign(u) * u * u * (u < 0 ? tk.mid - tk.from : tk.to - tk.mid);
      pts.push({ jd, p: where(jd) });
    }
    ctx.save();
    ctx.lineWidth = 1.8;
    let segs = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1].p, b = pts[k].p;
      if (!a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) > 400) continue;
      const done = pts[k].jd <= this.jd;
      ctx.strokeStyle = done ? 'rgba(255,160,100,0.95)' : 'rgba(255,160,100,0.6)';
      ctx.setLineDash(done ? [] : [6, 5]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      segs++;
    }
    ctx.setLineDash([]);
    // The times: a step so that marks fall some 50 px apart where it is now.
    const now = Math.max(tk.from, Math.min(tk.to, this.jd));
    const p0 = where(now - 1 / 48), p1 = where(now + 1 / 48);
    const pxHour = p0 && p1 ? Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) : 50;
    const step = [1 / 144, 1 / 48, 1 / 24, 3 / 24, 6 / 24, 12 / 24].find((s) => pxHour * s * 24 >= 50) ?? 1;
    let ticks = 0, last: [number, number] | null = null;
    for (let t = Math.ceil(tk.from / step) * step; t <= tk.to && ticks < 200; t += step) {
      const p = where(t);
      if (!p || !onScreen(p) || (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 24)) continue;
      last = p; ticks++;
      ctx.fillStyle = 'rgba(255,200,150,0.95)';
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.5, 0, Math.PI * 2); ctx.fill();
      const dt = new Date((t - 2440587.5) * 86400000);
      label(dt.toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' }), p[0] + 6, p[1] + 9, '500 10.5px system-ui, sans-serif', 'rgba(255,214,170,0.9)');
    }
    // It now.
    let on = false, x = NaN, y = NaN, km = 0;
    if (this.jd >= tk.from && this.jd <= tk.to) {
      const here = tk.at(this.jd, lon, lat), w = mul(g.P, here.dir), p = up(w) ? P(w) : null;
      km = here.km;
      if (p && onScreen(p, 0)) {
        on = true; [x, y] = p;
        ctx.fillStyle = '#ffb070'; ctx.strokeStyle = 'rgba(2,6,16,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ffd479'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
        label(`${tk.name} · ${L('{0} km', '{0} km', num(Math.round(km / 100) * 100))}`, x + 15, y - 2, '700 12px system-ui, sans-serif', '#ffd2a8', 'left', true);
      }
    }
    ctx.restore();
    this.info.track = { id: tk.id, segs, ticks, on, x, y, km: Math.round(km) };
  }

  private drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, phase: number, sunP: [number, number] | null) {
    const el = phase * 2 * Math.PI; // 0 new, π full
    const lit = '#f2efe6', dark = 'rgba(40,44,56,0.92)';
    // The bright limb faces the Sun.
    const ang = sunP ? Math.atan2(sunP[1] - y, sunP[0] - x) : 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    // The lit half (toward +x), then the terminator's ellipse.
    ctx.fillStyle = lit; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
    const k = Math.cos(el); // 1 new … −1 full
    ctx.fillStyle = k > 0 ? dark : lit;
    ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, -Math.PI / 2, Math.PI / 2, k < 0); ctx.fill();
    if (k > 0) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) * r + 0.5, r, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); }
    ctx.restore();
  }

  /** The equatorial-of-date direction of a picked thing. */
  private pickDir(p: Pick, g: ReturnType<Sky['geo']>): V3 | null {
    if (p.kind === 'star') return mul(g.P, p.star.v);
    if (p.kind === 'object') return mul(g.P, p.obj.v!);
    if (p.kind === 'con') return mul(g.P, centreOf(p.con));
    if (p.id === 'moon') return g.mo.eqDate;
    return g.ss.find((b) => b.id === p.id)?.eq ?? null;
  }

  // ---- interaction ----------------------------------------------------------------------------------

  private bind(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKey);
    const pts = new Map<number, { x: number; y: number; x0: number; y0: number }>();
    let pinch0 = 0, fov0 = this.fov;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = this.fov; }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 1) { if (this.follow && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 12) void this.toggleFollow(); this.dragBy(e.clientX - p.x, e.clientY - p.y); }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2 && pinch0 > 0) { const [a, b] = [...pts.values()]; this.fov = Math.max(0.5, Math.min(160, (fov0 * pinch0) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)))); }
      this.dirty();
    });
    const upEv = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      pts.delete(e.pointerId); pinch0 = 0;
      if (p && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 8 && e.type === 'pointerup') {
        const r = canvas.getBoundingClientRect();
        this.tap(e.clientX - r.left, e.clientY - r.top);
      }
    };
    canvas.addEventListener('pointerup', upEv);
    canvas.addEventListener('pointercancel', upEv);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.fov = Math.max(0.5, Math.min(160, this.fov * Math.exp(e.deltaY * 0.0012))); this.dirty(); }, { passive: false });
    canvas.addEventListener('dblclick', () => { this.fov = innerWidth < 600 ? 95 : 110; this.dirty(); });
    new ResizeObserver(() => this.dirty()).observe(canvas);
  }

  /** Grab the sky and move it. */
  private dragBy(dx: number, dy: number) {
    const { S } = this.layout();
    const k = 1 / S / RAD; // degrees per pixel at the centre
    if (this.frame === 'horizon') {
      this.az = (this.az - dx * k + 360) % 360;
      this.alt = Math.max(-30, Math.min(89.5, this.alt + dy * k));
    } else {
      this.ra0 = (this.ra0 + dx * k / Math.max(0.2, Math.cos(this.dec0 * RAD)) + 360) % 360;
      this.dec0 = Math.max(-89.5, Math.min(89.5, this.dec0 + dy * k));
    }
  }

  /** The thing under a point, with its card. */
  tap(x: number, y: number): string | null {
    const d = this.data;
    if (!d || this.bare) return null;
    let best: Pick | null = null, bd = Infinity;
    for (const s of this.spots) {
      const dd = Math.hypot(s.x - x, s.y - y);
      // Bodies and objects first, then the brightest star near the point.
      const bias = s.pick.kind === 'body' ? -6 : s.pick.kind === 'object' ? -3 : s.pick.kind === 'star' ? s.pick.star.mag : 0;
      if (dd < s.r && dd + bias < bd) { bd = dd + bias; best = s.pick; }
    }
    if (!best) {
      // The constellation there.
      const { cx, cy, S } = this.layout();
      const X = (x - cx) / S, Y = -(y - cy) / S, r2 = X * X + Y * Y;
      const vv: V3 = [(4 * X) / (4 + r2), (4 * Y) / (4 + r2), (4 - r2) / (4 + r2)];
      const g = this.geo();
      const w: V3 = [0, 1, 2].map((i) => vv[0] * g.r[i] + vv[1] * g.u[i] + vv[2] * g.f[i]) as V3;
      const con = constellationAt(d, mul(g.Pt, w));
      if (con) best = { kind: 'con', con };
    }
    this.picked = best;
    this.dirty();
    if (!best) { this.shell.card.hide(); return null; }
    void this.card(best);
    return best.kind === 'star' ? String(best.star.hip) : best.kind === 'object' ? best.obj.id : best.kind === 'body' ? best.id : best.con.id;
  }

  /** "35° up, toward the south-east" (or below the horizon). */
  private where(v: V3, g: ReturnType<Sky['geo']>): InfoRow | null {
    if (this.frame !== 'horizon') return null;
    const [alt, az] = altAz(v, g.hz);
    const dir = tr(COMPASS[Math.round(az / 45) % 8]);
    return { icon: '🧭', label: L('In the sky now', 'En el cielo ahora'), value: alt < 0 ? L('Below the horizon ({0}°), toward the {1}', 'Bajo el horizonte ({0}°), hacia {1}', num(-alt), dir) : L('{0}° up, toward the {1}', 'A {0}° de altura, hacia {1}', num(alt), dir) };
  }

  private async card(p: Pick, o: { galaxy?: boolean } = {}) {
    const d = this.data!;
    const g = this.geo();
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    // From the galaxy view: no "in the sky now", and a way to the sky instead.
    const where = (v: V3) => (o.galaxy || !this.el ? null : this.where(v, g));
    const toSky = (target: string) => { if (o.galaxy) links.push({ label: L('See it in the sky', 'Verlo en el cielo'), onClick: () => this.open({ frame: 'celestial', target, fov: 50 }) }); };
    const wiki = (w?: { en: string; es: string }) => { const href = wikiHref(w); if (href) links.push({ label: 'Wikipedia', href }); };
    if (p.kind === 'body') {
      const v = this.pickDir(p, g)!;
      const rows: InfoRow[] = [];
      const w = where(v); if (w) rows.push(w);
      if (p.id === 'moon') rows.push({ icon: '🌓', label: L('Lit', 'Iluminada'), value: `${num(g.mo.lit * 100)} %` }, { icon: '📏', label: L('From the Earth', 'De la Tierra'), value: `${num(g.mo.earthRadii * 6371)} km` });
      else if (p.id !== 'sun') { const b = g.ss.find((x) => x.id === p.id)!; rows.push({ icon: '📏', label: L('From the Earth', 'De la Tierra'), value: `${num(b.dist, 2)} ${L('au', 'ua')} (${num(b.dist * 149.6)} ${L('million km', 'millones de km')})` }, { icon: '✨', label: L('Brightness', 'Brillo'), value: `${L('magnitude', 'magnitud')} ${num(b.mag, 1)}` }); }
      await this.space.factsCard(p.id, rows);
      return;
    }
    if (p.kind === 'star') {
      const s = p.star, info = d.info.get(s.hip);
      const con = d.cons.find((k) => k.id === s.con);
      const rows: InfoRow[] = [];
      const w = where(mul(g.P, s.v)); if (w) rows.push(w);
      rows.push({ icon: '✨', label: L('Brightness', 'Brillo'), value: `${L('magnitude', 'magnitud')} ${num(s.mag, 2)}` });
      if (info?.ly) rows.push({ icon: '📏', label: L('Distance', 'Distancia'), value: `${num(info.ly, info.ly < 100 ? 1 : 0)} ${L('light-years', 'años luz')}` });
      if (info?.kind) rows.push({ icon: '⭐', label: L('What it is', 'Qué es'), value: tr(info.kind) });
      if (con) rows.push({ icon: '✳️', label: L('Constellation', 'Constelación'), value: tr(con.name) });
      const desig = starDesig(d, s);
      if (desig && desig !== starName(d, s)) rows.push({ icon: '🏷️', label: L('Designation', 'Designación'), value: desig });
      rows.push({ icon: '🔢', label: 'Hipparcos', value: `HIP ${s.hip}` });
      const notes = [info?.text ? tr(info.text) : '', info?.names ? `🌍 ${tr(info.names)}` : ''].filter(Boolean);
      if (con && !o.galaxy) links.push({ label: L('Show {0}', 'Ver {0}', tr(con.name)), onClick: () => { this.picked = { kind: 'con', con }; this.lookAt(con.id); this.dirty(); void this.card({ kind: 'con', con }); } });
      toSky(String(s.hip));
      if (!o.galaxy && info?.ly && this.space.openGalaxy) links.push({ label: L('Where in the galaxy', 'Dónde está en la galaxia'), onClick: () => this.space.openGalaxy!(String(s.hip)) });
      wiki(info?.wiki);
      this.shell.card.showCustom('⭐', starName(d, s), info?.kind ? tr(info.kind) : L('Star', 'Estrella'), rows, links, notes, info?.wiki ? wikiThumb(info.wiki) : undefined);
      return;
    }
    if (p.kind === 'object') {
      const ob = p.obj, t = OBJECT_TYPES[ob.type] ?? OBJECT_TYPES.other;
      const con = d.cons.find((k) => k.id === ob.con);
      const rows: InfoRow[] = [];
      const w = where(mul(g.P, ob.v!)); if (w) rows.push(w);
      if (ob.ly) rows.push({ icon: '📏', label: L('Distance', 'Distancia'), value: `${num(ob.ly >= 1e6 ? ob.ly / 1e6 : ob.ly, ob.ly >= 1e6 ? 1 : 0)} ${ob.ly >= 1e6 ? L('million light-years', 'millones de años luz') : L('light-years', 'años luz')}` });
      if (ob.size) rows.push({ icon: '↔️', label: L('Size', 'Tamaño'), value: tr(ob.size) });
      if (con) rows.push({ icon: '✳️', label: L('Constellation', 'Constelación'), value: tr(con.name) });
      const dp = this.deep?.byId.get(ob.id) ?? this.deep?.deep.find((x) => x.ref === ob.id);
      if (dp) {
        const cat = catalogueOf(dp);
        if (cat) rows.push({ icon: '🏷️', label: L('Catalogue', 'Catálogo'), value: cat });
        if (dp.mag != null) rows.push({ icon: '✨', label: L('Brightness', 'Brillo'), value: `${L('magnitude', 'magnitud')} ${num(dp.mag, 1)}` });
        if (!ob.size && dp.sz) rows.push({ icon: '↔️', label: L('Size on the sky', 'Tamaño en el cielo'), value: sizeOf(dp) });
      } else if (/^M\d+$/.test(ob.id)) rows.push({ icon: '🏷️', label: L('Catalogue', 'Catálogo'), value: `Messier ${ob.id.slice(1)}` });
      // The telescope companion: how to find it from here tonight.
      if (dp && !o.galaxy && window.atlas?.tonight) {
        const pl = this.place, jd = this.jd;
        links.push({ label: `🔭 ${L('Find it with a telescope', 'Encuéntralo con un telescopio')}`, onClick: () => { this.close(); void window.atlas!.tonight.open({ lon: pl.lon, lat: pl.lat, label: pl.label || undefined, jd }, { k: 'guide', id: dp.id }); } });
      }
      toSky(ob.id);
      if (!o.galaxy && this.space.openGalaxy && ob.ly && ob.ly < 4e6) links.push({ label: L('Where in the galaxy', 'Dónde está en la galaxia'), onClick: () => this.space.openGalaxy!(ob.id) });
      wiki(ob.wiki);
      this.shell.card.showCustom(t.icon, tr(ob.name), `${tr(t.name)}${con ? ` · ${tr(con.name)}` : ''}`, rows, links, ob.text ? [tr(ob.text)] : [], ob.wiki ? wikiThumb(ob.wiki) : undefined);
      return;
    }
    const c = p.con;
    const rows: InfoRow[] = [];
    const w = where(mul(g.P, centreOf(c))); if (w) rows.push(w);
    rows.push({ icon: '🏛️', label: L('Latin name', 'Nombre en latín'), value: `${c.la} (${c.gen})` });
    rows.push({ icon: '📐', label: L('Size', 'Tamaño'), value: L('{0} square degrees, {1} of 88', '{0} grados cuadrados, el {2}.º de 88', num(c.area), ordinal(rankBySize(d, c)), rankBySize(d, c)) });
    const b = c.brightest != null ? d.byHip.get(c.brightest) : null;
    if (b) rows.push({ icon: '⭐', label: L('Brightest star', 'Estrella más brillante'), value: starName(d, b) });
    rows.push({ icon: '🗓️', label: L('Best seen', 'Mejor época'), value: L('{0} evenings', 'las noches de {0}', tr(MONTHS[c.best - 1])) });
    rows.push({ icon: '🌍', label: L('Seen whole from', 'Se ve completa desde'), value: visibleFrom(c.dec) });
    if (c.origin) rows.push({ icon: '📜', label: L('Origin', 'Origen'), value: tr(c.origin) });
    const objs = c.objects.map((id) => d.objects.find((o) => o.id === id)).filter((o): o is SkyObject => !!o).slice(0, 6);
    // Catalogue numbers with their names ("M42 (Orion Nebula)"); things known by a name, by the name alone.
    const cat = /^(M|NGC|IC|Mel|Cr|B)\s?\d/;
    if (objs.length) rows.push({ icon: '🔭', label: L('In it', 'En ella'), value: objs.map((o) => (cat.test(o.id) ? (o.name.en !== o.id ? `${o.id} (${tr(o.name)})` : o.id) : tr(o.name))).join(', ') });
    const notes = [c.text ? tr(c.text) : '', c.other ? `🌍 ${tr(c.other)}` : ''].filter(Boolean);
    wiki(c.wiki);
    this.shell.card.showCustom('✳️', tr(c.name), c.meaning ? tr(c.meaning) : L('Constellation', 'Constelación'), rows, links, notes, c.wiki ? wikiThumb(c.wiki) : undefined);
  }

  // ---- for quizzes, tours and search ----------------------------------------------------------------

  /** Constellations, named stars and deep-sky objects that match a search; picking one shows it in the sky. */
  private searchHits(score: (name: string) => number): Hit[] {
    const d = this.data;
    // The first search loads the sky's names (they show from the next letter on).
    if (!d) { void this.load(); return []; }
    const out: Hit[] = [];
    const go = (target: string, fov: number) => () => { void this.show({ frame: 'celestial', target, fov }).then(() => this.pick(target)); };
    for (const c of d.cons) {
      const sc = Math.max(score(c.name.en), score(c.name.es), score(c.la));
      if (sc > 0) out.push({ kind: 'place', lon: 0, lat: 0, label: tr(c.name), sub: `${L('Constellation', 'Constelación')}${c.meaning ? ` · ${tr(c.meaning)}` : ''}`, score: sc + 4, icon: '✳️', pick: go(c.id, Math.max(30, Math.min(110, spanOf(c) * 1.6))) });
    }
    for (const s of d.stars) {
      const info = d.info.get(s.hip);
      if (!s.name && !info) continue;
      const names = [info?.name.en, info?.name.es, s.name, s.es].filter((x): x is string => !!x);
      const sc = Math.max(...names.map(score));
      if (sc <= 0) continue;
      const con = d.cons.find((k) => k.id === s.con);
      out.push({ kind: 'place', lon: 0, lat: 0, label: starName(d, s), sub: `${L('Star', 'Estrella')}${con ? ` · ${tr(con.name)}` : ''}`, score: sc + 2 - s.mag, icon: '⭐', pick: go(String(s.hip), 40) });
    }
    for (const o of d.objects) {
      const sc = Math.max(score(o.name.en), score(o.name.es), score(o.id));
      if (sc <= 0) continue;
      const t = OBJECT_TYPES[o.type] ?? OBJECT_TYPES.other;
      out.push({ kind: 'place', lon: 0, lat: 0, label: tr(o.name), sub: `${tr(t.name)}${o.name.en !== o.id ? ` · ${o.id}` : ''}`, score: sc + (o.famous ? 4 : 0), icon: t.icon, pick: go(o.id, 30) });
    }
    // The telescope companion's catalogue (v0.60.0): NGC and IC numbers, Caldwell numbers, double stars and their names.
    if (!this.deep) void this.loadDeep();
    else for (const o of this.deep.deep) {
      if (o.card) continue;
      const cat = catalogueOf(o);
      const sc = Math.max(score(o.id), cat ? score(cat) : 0, o.n ? Math.max(score(o.n.en), score(o.n.es)) : 0, o.dbl ? Math.max(score(o.dbl.name.en), score(o.dbl.desig)) : 0);
      if (sc <= 0) continue;
      out.push({ kind: 'place', lon: 0, lat: 0, label: nameOf(o), sub: `${kindOf(o)}${cat && cat !== nameOf(o) ? ` · ${cat}` : ''}`, score: sc - 1, icon: iconOf(o), pick: go(o.id, 6) });
    }
    return out;
  }


  /** The data, once loaded. */
  get loaded(): SkyData | null { return this.data; }
  /** The constellation drawn alone (a quiz), or null. */
  setFocus(id: string | null, bare: boolean) { this.focus = id; this.bare = bare; this.renderFoot(); this.dirty(); }
  /** The card of a constellation, star (HIP), object or body, without touching the view (the galaxy view uses it). */
  async cardOf(target: string, o: { galaxy?: boolean } = {}) {
    const d = await this.load();
    if (!d) return;
    const p = this.resolve(d, target);
    if (p) await this.card(p, o);
  }

  private resolve(d: SkyData, target: string): Pick | null {
    const con = d.cons.find((c) => c.id === target);
    const star = /^\d+$/.test(target) ? d.byHip.get(Number(target)) : undefined;
    const dp = this.deep?.byId.get(target);
    const obj = d.objects.find((x) => x.id === target) ?? (dp ? this.asObject(dp) : undefined);
    return con ? { kind: 'con', con } : star ? { kind: 'star', star } : obj ? { kind: 'object', obj } : ['moon', 'sun', ...Object.keys(PLANET_LOOK)].includes(target) ? { kind: 'body', id: target } : null;
  }

  /** Picks a thing and opens its card (search). */
  async pick(target: string) {
    const d = await this.load();
    if (!d) return;
    const p = this.resolve(d, target);
    if (!p) return;
    this.picked = p;
    this.dirty();
    await this.card(p);
  }
}

function rankBySize(d: SkyData, c: Constellation): number {
  return [...d.cons].sort((a, b) => b.area - a.area).findIndex((k) => k.id === c.id) + 1;
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** Latitudes from which a declination range is seen whole at some time of year. */
function visibleFrom([dmin, dmax]: [number, number]): string {
  const north = Math.min(90, dmin + 90), south = Math.max(-90, dmax - 90);
  const f = (v: number) => `${num(Math.abs(v))}° ${v >= 0 ? 'N' : 'S'}`;
  if (north >= 90) return L('anywhere north of {0}', 'cualquier lugar al norte de {0}', f(south));
  if (south <= -90) return L('anywhere south of {0}', 'cualquier lugar al sur de {0}', f(north));
  return L('between {0} and {1}', 'entre {0} y {1}', f(north), f(south));
}
