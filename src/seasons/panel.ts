// How the seasons work (v0.81.0): a panel that starts from the whole Earth beside the Sun and goes in to any place.
// The Earth's year seen from above its orbit (drag it round), a slider through the year and a player, what the globe
// is coloured by (the season, the sunshine or the temperature against the year), the Sun beside the globe or at the
// time of day, and the tilt of the axis to change. A walk through why, step by step; and a card for any place tapped
// on the globe: its day, its noon Sun and its warmth through the year, and why its seasons are big or small.
import { SunSnow, Play, Pause, ChevronLeft, ChevronRight, RotateCcw, LocateFixed, CalendarDays } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, Lc, tx, appLocale, fmtNumber } from '../app/i18n';
import { locateMe } from '../app/locate';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import { model, changed, dayOfYear, realTilt, type Show, type SunMode, type Place } from './model';
import { TILT, sunYear, declination, dayLength, riseSet, noonHeight, sunshine, noonShadow, yearAt, yearMarks, seasonOf, bandOf, julianOf, msOf } from './sun';
import { seasonsLayer, drawSunBeside, hooks, play, setDay, fmtDay, seasonName, deg0, loadTemps, tempNow, monthsAt, hours, SEASON_COLOR, SPEEDS, shown } from './layer';
import { drawOrbit, orbitDrag } from './orbit';
import { STEPS, type Step } from './steps';

const SHEET = 'seasons';
const tr = (t: { en: string; es: string }) => tx(t);

export class Seasons {
  private body: HTMLElement | null = null;
  private ui: Record<string, HTMLElement> = {};
  private step: number | null = null;
  /** The Seasons filter was turned on by the panel (it goes off with it). */
  private weOn = false;
  private insetSet = false;
  private raf = 0;
  private tick = 0;
  private chart: HTMLCanvasElement | null = null;
  /** For the smoke test: what is shown. */
  info = { open: false, step: null as string | null, day: '', dec: 0, tilt: TILT, show: '' as string, sun: '' as string, orbit: 0,
    place: null as null | { label: string; day: number; noon: number; swing: number | null; band: string; season: string; note: string } };

  constructor(private app: App, private shell: Shell) {
    app.register([seasonsLayer]);
    hooks.open = (at) => void this.open(at);
    hooks.isOpen = () => !!this.body;
    shell.addMenu({ id: SHEET, icon: SunSnow, label: () => L('How the seasons work', 'Cómo funcionan las estaciones'), order: 12.3, group: 'explore', onClick: () => void this.open() });
    // The Sun beside the globe, behind it.
    app.renderer.underlays.add((bg, g) => { if (model.sun === 'side' && app.isActive('seasons') && !app.mode) drawSunBeside(bg, g); });
    shell.tapHandlers.unshift((_x, _y, g) => this.tap(g));
    model.listeners.add(() => this.schedule());
    app.on('lang', () => { if (this.body) this.render(); });
    document.addEventListener('sheet-resized', () => { if (this.shell.sheet.isOpen(SHEET)) this.inset(true); });
    shell.search.extra.push((_q, score) => {
      const words = [L('How the seasons work', 'Cómo funcionan las estaciones'), L('Seasons', 'Estaciones'), L('Solstice', 'Solsticio'), L('Equinox', 'Equinoccio'), L('Tilt of the Earth', 'Inclinación de la Tierra'), L('Midnight sun', 'Sol de medianoche'), L('Polar night', 'Noche polar'), L('Summer and winter', 'Verano e invierno')];
      const s = Math.max(...words.map(score));
      if (s <= 0) return [];
      const [lon, lat] = this.app.renderer.view.center();
      return [{ kind: 'place' as const, lon, lat, label: L('How the seasons work', 'Cómo funcionan las estaciones'), sub: L('The tilted Earth, the Sun and the seasons everywhere', 'La Tierra inclinada, el sol y las estaciones en todas partes'), icon: '🌍', score: s + 8, tag: `🌍 ${L('Seasons', 'Estaciones')}`, pick: () => void this.open() }];
    });
  }

  get isOpen() { return !!this.body; }

  // ---- opening and closing ---------------------------------------------------------------------------------------

  async open(at?: { lon: number; lat: number }, step?: number) {
    if (!this.app.isActive('seasons')) { this.weOn = true; await this.app.activate('seasons'); }
    const body = h('div', { class: 'seasons' });
    this.body = body;
    this.info.open = true;
    this.shell.openPanel(SHEET, L('How the seasons work', 'Cómo funcionan las estaciones'), body, () => {
      if (this.body !== body) return;
      this.body = null; this.info.open = false; this.step = null;
      play.on = false;
      clearInterval(this.tick);
      this.inset(false);
      // The Earth as it is, for the filter left on (or the next time).
      model.tilt = TILT;
      if (this.weOn) { this.weOn = false; this.app.deactivate('seasons'); }
      changed();
    });
    clearInterval(this.tick);
    // Following today: the time of day moves on (the Sun at the clock).
    this.tick = window.setInterval(() => { if (model.live && this.body) { model.jd = julianOf(Date.now()); changed(); } }, 60000);
    this.render();
    requestAnimationFrame(() => this.inset(true));
    void loadTemps().then(() => { if (this.body) this.update(); });
    if (step != null) { this.go(step); return; }
    if (at) { this.setPlace(at.lon, at.lat); this.app.renderer.view.flyTo({ lon: at.lon, lat: at.lat }, 1200); return; }
    // From the whole Earth, the Sun beside it.
    const v = this.app.renderer.view;
    v.flyTo({ lon: v.center()[0], lat: 12, zoom: 0.8 }, 1300);
  }

  close() { if (this.body) this.shell.sheet.close(); }

  /** On a phone the panel covers the lower part of the screen: the globe centres in the part above it. */
  private inset(on: boolean) {
    const v = this.app.renderer.view;
    if (on && !this.app.mode) {
      const r = document.querySelector('.sheet:not([hidden])')?.getBoundingClientRect();
      v.insetBottom = r && r.left < 40 && r.top > 80 ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0;
      this.insetSet = true;
    } else if (!on && this.insetSet) { v.insetBottom = 0; this.insetSet = false; }
    this.app.renderer.requestRender();
  }

  private tap(g: [number, number] | null): boolean {
    if (!this.body || this.app.mode || !g) return false;
    this.setPlace(g[0], g[1]);
    return true;
  }

  setPlace(lon: number, lat: number, label?: string) {
    lon = Math.round(lon * 100) / 100; lat = Math.max(-89.9, Math.min(89.9, Math.round(lat * 100) / 100));
    model.place = { lon, lat, label: label ?? this.labelAt(lon, lat) };
    changed();
    this.ui.place?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  private labelAt(lon: number, lat: number): string {
    const id = this.app.renderer.countryAt(lon, lat);
    const where = `${fmtNumber(Math.abs(lat), 1)}° ${lat >= 0 ? L('N', 'N') : L('S', 'S')}, ${fmtNumber(Math.abs(lon), 1)}° ${lon >= 0 ? L('E', 'E') : L('W', 'O')}`;
    return id ? `${this.app.data.name(id, this.app.lang)} (${where})` : where;
  }

  private locate() {
    void locateMe({ toast: (m) => this.shell.toast(m), fallback: true }).then((p) => {
      if (!p || !this.body) return;
      this.setPlace(p.lon, p.lat, p.old ? undefined : L('Your location', 'Tu ubicación'));
      this.app.renderer.view.flyTo({ lon: p.lon, lat: p.lat, zoom: Math.max(this.app.renderer.view.zoom, 2) }, 1200);
    });
  }

  // ---- the walk through why --------------------------------------------------------------------------------------

  go(i: number) {
    const s = STEPS[Math.max(0, Math.min(STEPS.length - 1, i))];
    this.step = STEPS.indexOf(s);
    play.on = false;
    const { year } = dayOfYear(julianOf(Date.now()));
    const marks = yearMarks(year);
    // (A mark's day a few hours after the moment itself, so the solstice's day is already summer.)
    model.jd = s.day === 'today' ? julianOf(Date.now()) : Array.isArray(s.day) ? julianOf(Date.UTC(year, s.day[0] - 1, s.day[1], 12)) : marks[s.day] + 0.1;
    model.live = s.day === 'today';
    model.tilt = s.tilt ?? TILT;
    model.sun = s.sun;
    this.setShow(s.show, false);
    if (s.place) model.place = { lon: s.place.lon, lat: s.place.lat, label: tr(s.place) };
    const v = this.app.renderer.view;
    v.flyTo({ lon: s.fly.lon, lat: s.fly.lat, zoom: s.fly.zoom || 0.8 }, 1600);
    this.render();
    changed();
  }

  private setShow(show: Show, notify = true) {
    model.show = show;
    if (this.app.isActive('seasons')) this.app.setOption('seasons', 'show', show);
    if (show === 'temp') void loadTemps().then(() => changed());
    if (notify) changed();
  }

  // ---- the panel -------------------------------------------------------------------------------------------------

  /** Redraws what moves (the date, the orbit, the place) once per frame at most. */
  private schedule() {
    if (!this.body || this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.update(); });
  }

  private render() {
    const body = this.body;
    if (!body) return;
    clear(body);
    this.ui = {};
    // The day, its seasons, and the player.
    const date = h('div', { class: 'ss-date', 'data-seasons': 'date' });
    const chips = h('div', { class: 'chip-row ss-chips' });
    const playBtn = h('button', { type: 'button', class: 'pill sm', 'data-seasons': 'play', 'aria-label': L('Play the year', 'Reproducir el año') });
    playBtn.addEventListener('click', () => { play.on = !play.on; model.live = false; this.step = null; changed(); this.app.renderer.requestRender(); });
    const today = h('button', { type: 'button', class: 'pill sm', 'data-seasons': 'today' }, icon(CalendarDays, 15), L('Today', 'Hoy'));
    today.addEventListener('click', () => { play.on = false; model.jd = julianOf(Date.now()); model.live = true; changed(); });
    const speed = h('select', { class: 'ss-speed', 'aria-label': L('Speed', 'Velocidad') }) as HTMLSelectElement;
    for (const v of SPEEDS) speed.append(h('option', { value: String(v) }, v === 1 ? L('1 day a second', '1 día por segundo') : v > 30 ? L('1 month a second', '1 mes por segundo') : L('{0} days a second', '{0} días por segundo', v)));
    speed.value = String(play.speed);
    speed.addEventListener('change', () => { play.speed = Number(speed.value); });
    const head = h('div', { class: 'ss-head' }, h('div', { class: 'ss-when' }, date, chips), h('div', { class: 'ss-btns' }, playBtn, today));
    // The orbit.
    const orbit = h('canvas', { class: 'ss-orbit', 'data-seasons': 'orbit', role: 'img', 'aria-label': L('The Earth on its orbit round the Sun', 'La Tierra en su órbita alrededor del sol') }) as HTMLCanvasElement;
    orbitDrag(orbit, () => { play.on = false; this.step = null; });
    const range = h('input', { type: 'range', class: 'ss-range', min: '0', max: '365', step: '1', 'data-seasons': 'slider', 'aria-label': L('Day of the year', 'Día del año') }) as HTMLInputElement;
    range.addEventListener('input', () => { play.on = false; this.step = null; setDay(Number(range.value)); });
    // What the globe shows.
    const seg = <T extends string>(attr: string, items: [T, string][], cur: T, pick: (v: T) => void) => {
      const box = h('div', { class: 'seg seg-wrap', role: 'group' });
      for (const [v, label] of items) {
        const b = h('button', { type: 'button', class: `seg-btn${v === cur ? ' on' : ''}`, 'data-seasons': `${attr}-${v}`, 'aria-pressed': String(v === cur) }, label);
        b.addEventListener('click', () => { pick(v); for (const o of box.children) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', String(o === b)); } });
        box.append(b);
      }
      return box;
    };
    const showSeg = seg<Show>('show', [['seasons', L('Season', 'Estación')], ['sun', L('Sunshine', 'Sol')], ['temp', L('Temperature', 'Temperatura')]], model.show, (v) => { this.step = null; this.setShow(v); });
    const sunSeg = seg<SunMode>('sun', [['side', L('Beside the globe', 'Junto al globo')], ['clock', L('At the time of day', 'A la hora del día')]], model.sun, (v) => { model.sun = v; changed(); this.app.renderer.requestRender(); });
    // The tilt.
    const tiltLabel = h('span', { class: 'ss-tilt-v', 'data-seasons': 'tilt-value' });
    const tilt = h('input', { type: 'range', class: 'ss-range', min: '0', max: '90', step: '0.1', value: String(model.tilt), 'data-seasons': 'tilt', 'aria-label': L('Tilt of the axis', 'Inclinación del eje') }) as HTMLInputElement;
    tilt.addEventListener('input', () => { model.tilt = Number(tilt.value); changed(); });
    const reset = h('button', { type: 'button', class: 'pill sm', 'data-seasons': 'tilt-reset' }, icon(RotateCcw, 14), L('The Earth’s 23.4°', 'Los 23,4° de la Tierra'));
    reset.addEventListener('click', () => { model.tilt = TILT; tilt.value = String(TILT); changed(); });
    const tiltNote = h('p', { class: 'muted small ss-tilt-note' });
    // The walk through why.
    const steps = this.stepsBox();
    // The place.
    const place = h('div', { class: 'ss-place', 'data-seasons': 'place' });
    const me = h('button', { type: 'button', class: 'pill sm', 'data-seasons': 'locate' }, icon(LocateFixed, 15), L('Use my location', 'Usar mi ubicación'));
    me.addEventListener('click', () => this.locate());

    body.append(
      head, orbit, range,
      h('p', { class: 'muted small ss-hint' }, L('Drag the Earth round its orbit, or the slider through the year. Tap anywhere on the globe to see its seasons.', 'Arrastra la Tierra por su órbita, o el control a lo largo del año. Toca cualquier lugar del globo para ver sus estaciones.')),
      h('div', { class: 'ss-play' }, speed),
      steps,
      h('div', { class: 'sec-title' }, L('Colour the globe by', 'Colorear el globo según')), showSeg,
      h('div', { class: 'sec-title' }, L('The Sun', 'El Sol')), sunSeg,
      h('div', { class: 'sec-title ss-tilt-title' }, h('span', null, L('Tilt of the axis', 'Inclinación del eje')), tiltLabel), tilt,
      h('div', { class: 'chip-row' }, reset), tiltNote,
      h('div', { class: 'sec-title ss-place-title' }, h('span', null, L('A place', 'Un lugar')), me), place,
    );
    Object.assign(this.ui, { date, chips, playBtn, orbit, range, tilt, tiltLabel, tiltNote, place });
    this.update();
  }

  private stepsBox(): HTMLElement {
    const box = h('div', { class: 'ss-steps', 'data-seasons': 'steps' });
    if (this.step == null) {
      const start = h('button', { type: 'button', class: 'pill primary', 'data-seasons': 'start' }, '▶ ', L('Why are there seasons? Step by step', '¿Por qué hay estaciones? Paso a paso'));
      start.addEventListener('click', () => this.go(0));
      box.append(start);
      return box;
    }
    const s: Step = STEPS[this.step];
    const prev = h('button', { type: 'button', class: 'icon-btn sm', 'data-seasons': 'prev', 'aria-label': L('Back', 'Volver') }, icon(ChevronLeft, 18));
    const next = h('button', { type: 'button', class: 'pill sm primary', 'data-seasons': 'next' }, this.step === STEPS.length - 1 ? Lc('a button: finish', 'Done', 'Terminar') : L('Next', 'Siguiente'), icon(ChevronRight, 16));
    (prev as HTMLButtonElement).disabled = this.step === 0;
    prev.addEventListener('click', () => this.go(this.step! - 1));
    next.addEventListener('click', () => {
      if (this.step === STEPS.length - 1) { this.step = null; model.tilt = TILT; this.render(); changed(); return; }
      this.go(this.step! + 1);
    });
    box.append(
      h('div', { class: 'ss-step-head' }, h('span', { class: 'muted small' }, L('Step {0} of {1}', 'Paso {0} de {1}', this.step + 1, STEPS.length)), h('strong', { 'data-seasons': 'step-title' }, tr(s.title))),
      h('p', { class: 'ss-step-text' }, tr(s.text)),
      h('div', { class: 'ss-step-nav' }, prev, next),
    );
    return box;
  }

  /** The parts that move: the date and its seasons, the player, the orbit, the tilt, the place. */
  private update() {
    if (!this.body) return;
    const u = this.ui;
    const y = sunYear(model.jd);
    const dec = declination(y.L, model.tilt);
    const { day } = dayOfYear();
    u.date.textContent = fmtDay(model.jd, { weekday: undefined, day: 'numeric', month: 'long', year: 'numeric' });
    clear(u.chips);
    for (const lat of [1, -1]) {
      const s = seasonOf(y.L, lat);
      const c = SEASON_COLOR[s];
      const text = lat > 0 ? L('North: {0}', 'Norte: {0}', seasonName(s, false)) : L('South: {0}', 'Sur: {0}', seasonName(s, false));
      u.chips.append(h('span', { class: 'ss-chip', style: `--ss:rgb(${c.join(',')})` }, text));
    }
    clear(u.playBtn);
    u.playBtn.append(icon(play.on ? Pause : Play, 15), play.on ? L('Pause', 'Pausa') : L('Play the year', 'Reproducir el año'));
    (u.range as HTMLInputElement).value = String(Math.floor(day));
    (u.tilt as HTMLInputElement).value = String(model.tilt);
    u.tiltLabel.textContent = `${fmtNumber(model.tilt, 1)}°`;
    const t = model.tilt;
    u.tiltNote.textContent = Math.abs(t - TILT) < 0.05
      ? L('The tilt sets everything: the Sun overhead between the tropics, a day without night beyond the polar circles.', 'La inclinación lo decide todo: el sol en el cénit entre los trópicos y un día sin noche más allá de los círculos polares.')
      : t < 0.5 ? L('No tilt: the Sun always over the equator, 12 hours of day everywhere, no seasons.', 'Sin inclinación: el sol siempre sobre el ecuador, 12 horas de día en todas partes y sin estaciones.')
      : t > 54 ? L('A big tilt: the tropics and the polar circles overlap, and almost everywhere has both a midnight sun and a polar night.', 'Una gran inclinación: los trópicos y los círculos polares se superponen, y casi todo el mundo tiene sol de medianoche y noche polar.')
      : L('Tropics at {0}°, polar circles at {1}°.', 'Trópicos a {0}°, círculos polares a {1}°.', fmtNumber(t, 1), fmtNumber(90 - t, 1));
    drawOrbit(u.orbit as HTMLCanvasElement, document.documentElement.dataset.theme !== 'light');
    this.info.orbit++;
    this.info.day = new Date(msOf(model.jd)).toISOString().slice(0, 10);
    this.info.dec = Math.round(dec * 100) / 100;
    this.info.tilt = model.tilt; this.info.show = shown(); this.info.sun = model.sun;
    this.info.step = this.step == null ? null : STEPS[this.step].id;
    this.placeCard(dec, y.r, y.L);
  }

  private placeCard(dec: number, r: number, L0: number) {
    const box = this.ui.place;
    clear(box);
    const p: Place | null = model.place;
    if (!p) {
      this.info.place = null;
      box.append(h('p', { class: 'muted small' }, L('Tap a place on the globe to see its day, its noon Sun and its warmth through the year.', 'Toca un lugar del globo para ver su día, su sol del mediodía y su calor a lo largo del año.')));
      return;
    }
    const lat = p.lat, t = model.tilt;
    const yr = yearAt(lat, t);
    const len = dayLength(lat, dec);
    const rs = riseSet(lat, dec);
    const noon = noonHeight(lat, dec);
    const shadow = noonShadow(lat, dec);
    const q = sunshine(lat, dec, r);
    const s = seasonOf(L0, lat);
    const band = bandOf(lat, t);
    const tn = realTilt() ? tempNow(p.lon, lat) : null;
    const months = tn?.months ?? null;
    const swing = months ? Math.max(...months) - Math.min(...months) : null;
    const clock = (x: number) => { const hh = Math.floor(x), mm = Math.round((x - hh) * 60); return `${mm === 60 ? hh + 1 : hh}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`; };
    const rows: [string, string][] = [
      [L('Season', 'Estación'), `${seasonName(s)}${band === 'tropics' && t > 3 ? ` · ${L('barely felt here', 'casi no se nota aquí')}` : ''}`],
      [L('Daylight', 'Luz del día'), hours(len)],
      ...(rs ? [[L('Sunrise and sunset', 'Salida y puesta del sol'), `${clock(rs.rise)} – ${clock(rs.set)} ${L('(Sun time)', '(hora solar)')}`] as [string, string]] : []),
      [L('Noon Sun', 'Sol del mediodía'), noon > 0 ? `${fmtNumber(noon, 0)}° ${L('above the horizon', 'sobre el horizonte')}` : L('below the horizon all day', 'bajo el horizonte todo el día')],
      ...(shadow != null ? [[L('Noon shadow of a 1 m stick', 'Sombra de un palo de 1 m al mediodía'), `${fmtNumber(shadow, shadow < 10 ? 2 : 0)} m`] as [string, string]] : []),
      [L('Sunshine today', 'Sol de hoy'), L('{0} W/m² (year’s average {1})', '{0} W/m² (media del año {1})', fmtNumber(q, 0), fmtNumber(yr.qMean, 0))],
      ...(tn ? [[L('Warmth this time of year', 'Calor en esta época'), L('{0} °C (year’s average {1} °C)', '{0} °C (media del año {1} °C)', deg0(tn.t), deg0(tn.mean))] as [string, string]] : []),
    ];
    const year: [string, string][] = [
      [L('Daylight', 'Luz del día'), `${hours(yr.dMin)} → ${hours(yr.dMax)}`],
      [L('Noon Sun', 'Sol del mediodía'), `${fmtNumber(Math.max(0, yr.hMin), 0)}° → ${fmtNumber(Math.min(90, yr.hMax), 0)}°`],
      ...(months && swing != null ? [[L('Monthly temperature', 'Temperatura mensual'), L('{0} → {1} °C (a swing of {2} °C)', '{0} → {1} °C (una diferencia de {2} °C)', deg0(Math.min(...months)), deg0(Math.max(...months)), deg0(swing))] as [string, string]] : []),
    ];
    const note = this.why(lat, band, swing);
    // The same chart is kept from one update to the next and drawn at once: a new one each time stayed blank until the
    // next frame, so while the year played it flashed.
    const chart = (this.chart ??= h('canvas', { class: 'ss-chart', 'data-seasons': 'chart', role: 'img' }) as HTMLCanvasElement);
    chart.setAttribute('aria-label', L('Daylight and temperature through the year', 'Luz del día y temperatura a lo largo del año'));
    box.append(
      h('div', { class: 'ss-place-name' }, h('strong', null, p.label), h('span', { class: 'ss-band' }, bandName(band))),
      table(rows),
      h('div', { class: 'ss-sub' }, L('Over the year', 'A lo largo del año')),
      table(year),
      chart,
      h('p', { class: 'ss-why', 'data-seasons': 'why' }, note),
    );
    if (chart.isConnected && chart.clientWidth) drawChart(chart, lat, months);
    else requestAnimationFrame(() => drawChart(chart, lat, months));
    this.info.place = { label: p.label, day: Math.round(len * 100) / 100, noon: Math.round(noon * 10) / 10, swing: swing == null ? null : Math.round(swing * 10) / 10, band, season: s, note };
  }

  /** Why this place's seasons are big or small. */
  private why(lat: number, band: 'tropics' | 'middle' | 'polar', swing: number | null): string {
    if (model.tilt < 0.5) return L('With no tilt, the day here would be 12 hours long all year, and the noon Sun would stand at the same height every day: no seasons at all.', 'Sin inclinación, aquí el día duraría 12 horas todo el año y el sol del mediodía estaría siempre a la misma altura: no habría estaciones.');
    let base: string;
    if (band === 'tropics') base = L('Between the tropics the noon Sun is high all year (it passes overhead twice a year) and the day stays close to 12 hours, so the sunshine barely changes. The seasons are wet and dry, set by where the tropical rain belt is, not warm and cold.', 'Entre los trópicos el sol del mediodía está alto todo el año (pasa por el cénit dos veces al año) y el día dura casi 12 horas, así que la luz del sol apenas cambia. Las estaciones son de lluvias y de secas, según dónde esté el cinturón de lluvias tropicales, no de calor y de frío.');
    else if (band === 'polar') base = L('Beyond the polar circle the Sun stays up for whole days in summer and stays down for whole days in winter: the biggest change in sunshine on Earth.', 'Más allá del círculo polar el sol no se pone durante días enteros en verano y no sale durante días enteros en invierno: el mayor cambio de luz solar de la Tierra.');
    else base = lat >= 0
      ? L('In the middle latitudes the tilt makes the seasons: in June the north leans towards the Sun, so the days are long and the Sun high (summer); in December it leans away (winter).', 'En las latitudes medias la inclinación hace las estaciones: en junio el norte se inclina hacia el sol, así que los días son largos y el sol está alto (verano); en diciembre se aleja (invierno).')
      : L('In the middle latitudes the tilt makes the seasons: in December the south leans towards the Sun, so the days are long and the Sun high (summer); in June it leans away (winter).', 'En las latitudes medias la inclinación hace las estaciones: en diciembre el sur se inclina hacia el sol, así que los días son largos y el sol está alto (verano); en junio se aleja (invierno).');
    // Land and sea: this place's swing against the average swing of all places this far from the equator.
    if (swing != null) {
      let sum = 0, n = 0;
      for (let x = -180; x < 180; x += 5) { const m = monthsAt(x, lat); if (m) { sum += Math.max(...m) - Math.min(...m); n++; } }
      const avg = n ? sum / n : 0;
      if (avg > 3 && swing > avg * 1.35) base += ' ' + L('Far from the sea, it swings more than most places this far from the equator: land heats up and cools down fast.', 'Lejos del mar, aquí cambia más que en la mayoría de los lugares a esta distancia del ecuador: la tierra se calienta y se enfría rápido.');
      else if (avg > 3 && swing < avg * 0.65) base += ' ' + L('The sea nearby keeps its seasons mild: water warms up and cools down slowly.', 'El mar cercano suaviza sus estaciones: el agua se calienta y se enfría despacio.');
    }
    return base;
  }
}

const bandName = (b: 'tropics' | 'middle' | 'polar') => b === 'tropics' ? L('Tropics', 'Trópicos') : b === 'polar' ? L('Polar', 'Polar') : L('Middle latitudes', 'Latitudes medias');

function table(rows: [string, string][]): HTMLElement {
  const t = h('dl', { class: 'ss-rows' });
  for (const [k, v] of rows) t.append(h('dt', null, k), h('dd', null, v.replace(/(\d) (°C|W\/m²|h|min|m)(?=[\s),.]|$)/g, '$1\u00a0$2')));
  return t;
}

/** Daylight through the year (a line, 0–24 h) and the monthly temperature (bars), with the day marked. */
function drawChart(c: HTMLCanvasElement, lat: number, months: number[] | null) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth || 300, hgt = c.clientHeight || 130;
  c.width = Math.round(w * dpr); c.height = Math.round(hgt * dpr);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(c);
  const ink = css.color || '#333';
  const pad = { l: 26, r: 30, t: 10, b: 18 };
  const W = w - pad.l - pad.r, H = hgt - pad.t - pad.b;
  const { year, days } = dayOfYear();
  const jan1 = julianOf(Date.UTC(year, 0, 1));
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = ink; ctx.globalAlpha = 0.6;
  const fmtM = new Intl.DateTimeFormat(appLocale(), { month: 'narrow', timeZone: 'UTC' });
  ctx.textAlign = 'center';
  for (let m = 0; m < 12; m++) ctx.fillText(fmtM.format(new Date(Date.UTC(year, m, 15))), pad.l + ((m + 0.5) / 12) * W, hgt - 5);
  ctx.globalAlpha = 1;
  // Temperatures: bars from the coldest month's level.
  if (months) {
    const lo = Math.min(0, Math.floor(Math.min(...months) / 5) * 5), hi = Math.max(lo + 10, Math.ceil(Math.max(...months) / 5) * 5);
    for (let m = 0; m < 12; m++) {
      const v = months[m];
      const x = pad.l + (m / 12) * W + 2, bw = W / 12 - 4;
      const y0 = pad.t + H - ((Math.max(lo, 0) - lo) / (hi - lo)) * H, y1 = pad.t + H - ((v - lo) / (hi - lo)) * H;
      ctx.fillStyle = v >= 0 ? 'rgba(226,83,45,0.55)' : 'rgba(59,111,216,0.55)';
      ctx.fillRect(x, Math.min(y0, y1), bw, Math.abs(y1 - y0) || 1);
    }
    ctx.fillStyle = ink; ctx.globalAlpha = 0.7; ctx.textAlign = 'left';
    ctx.fillText(`${fmtNumber(hi, 0)} °C`, pad.l + W + 3, pad.t + 4);
    ctx.fillText(`${fmtNumber(lo, 0)} °C`, pad.l + W + 3, pad.t + H);
    ctx.globalAlpha = 1;
  }
  // Daylight: a line over the year.
  ctx.strokeStyle = '#e0a000'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 73; i++) {
    const d = (i / 73) * days;
    const dec = declination(sunYear(jan1 + d).L, model.tilt);
    const x = pad.l + (d / days) * W, y = pad.t + H - (dayLength(lat, dec) / 24) * H;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#c08a00'; ctx.textAlign = 'right';
  ctx.fillText('24 h', pad.l - 3, pad.t + 4); ctx.fillText('12 h', pad.l - 3, pad.t + H / 2 + 3); ctx.fillText('0', pad.l - 3, pad.t + H);
  // Today.
  const { day } = dayOfYear();
  const x = pad.l + (day / days) * W;
  ctx.strokeStyle = ink; ctx.globalAlpha = 0.6; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + H); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1;
}
