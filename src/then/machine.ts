// The Time machine (v0.65.0): one date for the whole app. Set it to 1492, 21,000 years ago or 66 million years ago and
// the globe becomes that Earth under the filters that are on: the borders of the time (the 55 maps of Borders through
// time), the coasts at the sea level of the time and the ice sheets of the ice ages, Deep time's moving continents and
// young planet. Filters that know dates show that moment (LayerDef.then, LC.when()); the others show today, marked so.
// A chip at the start of the bar above the map shows the date and opens the bar: one scale from the Earth's first days
// to today with the important dates on it (then/when.ts), ‹ › to step through them, ▶ to play them, a typed date, ✕
// back to today. Taps say what a place was then; "The world in …" gives the numbers of the time.
import { ChevronLeft, ChevronRight, Play, Pause, X, Globe2, Keyboard, ChevronDown, ArrowLeftRight, Share2 } from 'lucide';
import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Geometry } from 'geojson';
import { h, icon, clear } from '../ui/dom';
import { L, tx, nm, fmtNumber } from '../app/i18n';
import { loadJSON } from '../data/store';
import { keepAwake } from '../ui/wake';
import { LC } from '../layers/context';
import { loadDepths, depths, heightAt } from '../ocean/depth';
import { PALEO_MAX_MA } from '../modes/paleo';
import {
  ageOf, agoOf, maOf, yearOfMa, posOf, posOfAgo, yearAtPos, stops, stopAt, nextStop, BANDS, partsOf, parseWhen, thisYear, type Age,
} from './when';
import { seriesAt, mapYearFor, iceFor, type WorldData, type IceSlice } from './world';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { TimeTravel } from '../modes';
import type { EraPainter } from '../engine/renderer';
import type { HShape } from '../modes/history';
import type { InfoRow, LayerInstance, Legend, LegendAction, LegendItem, RenderCtx } from '../layers/types';
import { politicalThen } from '../layers/political';
import type { RasterTexture } from '../engine/gl';
import { dateText, dateTitle, dateStatus, placeCards, thenPlace } from './filters';
import { lifeThen, LIFE_THEN } from './life';
import { bornYear, keepBorn, skyReaches, nightOf, poleText, poleStar } from './extras';
import { cities, loadCities, livedAt, nameAt, cityCard, LIVED, MODERN, type City } from './cities';
export { dateText };

// ---- Dates in words --------------------------------------------------------------------------------------------------

/** A short form for the bar's marks ("66 Ma", "500 BC"). */
function shortText(y: number): string {
  const p = partsOf(y);
  if (p.k === 'ma') return `${fmtNumber(p.n, p.n < 10 ? 1 : 0)} Ma`;
  if (p.k === 'ga') return `${fmtNumber(p.n, 1)} Ga`;
  if (p.k === 'ka') return `${fmtNumber(p.n / 1000)} ka`;
  return dateText(y);
}

/** Ice Age land bridges, named when the sea is low enough. */
const BRIDGES: [string, string, number, number, number][] = [
  ['Beringia', 'Beringia', -168, 65, -50], ['Doggerland', 'Doggerland', 3, 54.5, -30], ['Sundaland', 'Sondalandia', 110, 2, -40], ['Sahul', 'Sahul', 140, -10, -50],
];

type IceData = { about?: string; slices: IceSlice[]; topo: Topology };

/** The ABGR word ImageData's bytes hold on little-endian machines, from "#rrggbb". */
const abgr = (hex: string, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

export class TimeMachine {
  private bar: HTMLElement | null = null;
  private barParts: { year: HTMLElement; sub: HTMLElement; thumb: HTMLElement; track: HTMLElement; play: HTMLButtonElement; title: HTMLElement; flip: HTMLButtonElement } | null = null;
  /** The bar was open when a mode took the map (it comes back after). */
  private barWas = false;
  private mapYears: number[] = [];
  private world: WorldData | null = null;
  private ice: { slices: IceSlice[]; shapes: Map<string, Feature<Geometry>[]> } | null = null;
  private loading: Promise<void> | null = null;
  private shelfTex: RasterTexture | null = null;
  private shelfKey = '';
  private playTimer = 0;
  private cardWait = 0;
  private dragging = false;
  /** Guess the date (v0.67.0): while a round plays the date shows nowhere (bar, chip, legend, the names of the time,
   *  the places' cards); `names` once the player has asked for the names. */
  secret: { names: boolean } | null = null;
  /** Then and now (v0.67.0): the date left for a look at today, to go back to. */
  private flipped: number | null = null;
  /** Something else holds the map (a game, a quiz or tour, the screensaver): the Earth of today then. */
  blocked: () => boolean = () => false;
  /** While this is true the bar does not open by itself (the screensaver plays a date, v0.67.0). */
  quiet: () => boolean = () => false;
  readonly painter: EraPainter;

  constructor(private app: App, private shell: Shell, private time: TimeTravel) {
    const self = this;
    this.painter = {
      on: () => self.on(),
      rasters: (rc) => self.shelf(rc),
      under: (rc) => self.under(rc),
      over: (rc) => self.over(rc),
      labels: (rc) => self.labels(rc),
      shows: (l) => self.shows(l),
      todayWater: () => self.age !== 'deep',
    };
    app.renderer.era = this.painter;
    shell.chipLead = () => this.chip();
    shell.eraHover = (_x, _y, g) => this.hover(g);
    shell.placeTaps.push((x, y, g) => this.tap(x, y, g[0], g[1]));
    // Deep time's cards ("Go to its time") move the Time machine when Deep time is not open.
    time.deep.outside = { ma: () => (this.app.when == null ? 0 : maOf(this.app.when)), go: (ma) => this.set(yearOfMa(ma)) };
    app.on('when', () => {
      if (this.app.when != null) this.flipped = null;
      // A date set from elsewhere (a legend's button, a card's "Go to its time"): the bar shows where in time we are.
      if (this.app.when != null) { void this.prepare(); if (!this.bar && !this.blocked() && !this.quiet() && !this.secret) this.open(); }
      this.render();
      this.followCard();
    });
    app.on('lang', () => { if (this.bar) this.build(); });
    // A mode takes the whole map: the bar steps aside and comes back after.
    app.on('mode', (m) => {
      if (m) { this.barWas = !!this.bar; this.stop(); this.close(); }
      else if (this.barWas) { this.barWas = false; this.open(); }
      this.shell.refreshChips();
      this.app.emit('legend');
    });
    // Opened at a past date (a link, or where it was left): the bar says where in time the Earth is.
    if (app.when != null) { void this.prepare(); setTimeout(() => { if (this.app.when != null) this.open(); }, 0); }
    politicalThen.legend = () => this.legend();
    thenPlace.at = (lon, lat) => this.placeAt(lon, lat);
    app.register([lifeThen(app, time.deep)]);
  }

  /** Whether the Earth of the date is drawn now (in a game only for Guess the date's hidden date). */
  on(): boolean {
    if (this.app.when == null || this.app.mode) return false;
    if (this.secret) return true;
    if (this.blocked()) return false;
    const c = document.documentElement.classList;
    return !c.contains('has-game') && !c.contains('has-quiz');
  }

  get age(): Age { return this.app.when == null ? 'history' : ageOf(this.app.when); }
  get ma(): number { return this.app.when == null ? 0 : maOf(this.app.when); }

  /** Where a place of today was at the date the map shows (then/filters.ts thenPlace). */
  private placeAt(lon: number, lat: number): [number, number] | null {
    const y = this.app.renderer.whenShown;
    if (y == null || ageOf(y) !== 'deep') return [lon, lat];
    const w = this.time.deep.paleo, ma = maOf(y);
    if (!w || ma > PALEO_MAX_MA) return null;
    const pl = w.plateOf(lon, lat);
    return pl ? w.rotate(lon, lat, pl, ma) : null;
  }

  /** Sets the date (null: today). */
  set(y: number | null) {
    this.flipped = null;
    this.app.setWhen(y);
  }

  /** Hides the date for Guess the date, or shows it again (null). */
  hide(s: { names: boolean } | null) {
    this.secret = s;
    if (s) { this.stop(); this.close(); }
    this.shell.refreshChips();
    this.app.emit('legend');
    this.app.renderer.requestRender();
  }

  /** The years of the border maps (for Guess the date). */
  async borderYears(): Promise<number[]> { await this.prepare(); return this.mapYears; }
  /** The border map a date shows, as its label ("1492"), or null. */
  borderLabel(y: number): string | null { const m = mapYearFor(this.mapYears, y); return m == null ? null : this.time.history.mapLabel(m); }

  /** Who ruled a place at the date, on the date's border map (a city's card, v0.68.0), when that map is loaded. */
  polityAt(lon: number, lat: number): string | null {
    if (!this.on() || this.secret || this.age === 'deep') return null;
    const map = this.map();
    if (!map) return null;
    let hit = this.time.history.polityAt(map, lon, lat);
    // A port can fall just outside an old map's simplified coast (New York in 1815): the land around it, up to ~30 km.
    const k = 1 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (const r of [0.1, 0.2, 0.3]) for (let i = 0; i < 8 && !hit; i++) hit = this.time.history.polityAt(map, lon + r * k * Math.cos((i * Math.PI) / 4), lat + r * Math.sin((i * Math.PI) / 4));
    return hit ? this.time.history.polityName(hit) : null;
  }

  /** The date's border map, for a filter that colours its polities (Life in the past, v0.69.0): its polities and year. */
  polities(): { shapes: HShape[]; year: number } | null {
    if (!this.on() || this.secret || this.age === 'deep') return null;
    const y = this.mapYear(), map = this.map();
    return map && y != null ? { shapes: map.shapes, year: y } : null;
  }
  /** The polity at a place on the date's border map, if any. */
  polityHit(lon: number, lat: number): HShape | null {
    const map = this.polities() ? this.map() : null;
    return map ? this.time.history.polityAt(map, lon, lat) : null;
  }
  /** A polity's name as the map shows it. */
  polityLabel(s: HShape): string { return this.time.history.polityName(s); }
  /** Whether one of the date's named cities is under a point of the screen (its tap is the Time machine's). */
  hasCityAt(x: number, y: number): boolean { return this.age !== 'deep' && !!this.cityAt(x, y); }

  /** Loads what the past dates need: the border maps' years, the world's numbers, the ice, Deep time's planet. */
  prepare(): Promise<void> {
    const deep = this.age === 'deep';
    if (deep && !this.time.deep.prepared) void this.time.deep.prepare().then(() => this.app.renderer.requestRender(), () => {});
    return (this.loading ??= (async () => {
      const [years, world, ice] = await Promise.all([
        this.time.history.mapYears().catch(() => [] as number[]),
        loadJSON<WorldData>('then/world.json').catch(() => null),
        loadJSON<IceData>('then/ice.json').catch(() => null),
      ]);
      this.mapYears = years;
      this.world = world;
      if (ice) {
        const shapes = new Map<string, Feature<Geometry>[]>();
        for (const s of ice.slices) {
          const o = ice.topo.objects[s.id] as GeometryCollection | undefined;
          if (!o) continue;
          const fc = feature(ice.topo, o) as unknown as { features: Feature<Geometry>[] };
          shapes.set(s.id, fc.features);
        }
        this.ice = { slices: ice.slices, shapes };
      }
      this.app.renderer.requestRender();
      this.render();
      this.app.emit('legend');
    })());
  }

  // ---- What the map shows -------------------------------------------------------------------------------------------

  /** The year of the border map the date shows, or null. */
  private mapYear(): number | null { return mapYearFor(this.mapYears, this.app.when); }
  private map() { const y = this.mapYear(); return y == null ? null : this.time.history.mapOf(y); }
  /** The sea level at the date (m against today), when known. */
  private sea(): number | null { return this.world && this.app.when != null && this.age !== 'deep' ? seriesAt(this.world, 'sea', this.app.when) : null; }
  private iceSlices(): IceSlice[] {
    if (!this.ice || this.age === 'deep') return [];
    return iceFor(this.ice.slices, this.world, this.app.when);
  }
  private iceNow(): Feature<Geometry>[] { return this.iceSlices().flatMap((s) => this.ice!.shapes.get(s.id) ?? []); }
  /** Antarctica has been under ice all along; Greenland too, when no slice of the north is shown. */
  private caps(): string[] { return this.iceSlices().some((s) => s.region === 'na') ? ['ATA'] : ['ATA', 'GRL']; }
  /** The ice sheets of the date in words. */
  private iceText(): string {
    const big = this.iceSlices().filter((s) => s.ka >= 7), na = big.some((s) => s.region === 'na'), eu = big.some((s) => s.region === 'eu');
    if (na && eu) return L('Over North America and northern Europe, besides Greenland and Antarctica', 'Sobre América del Norte y el norte de Europa, además de Groenlandia y la Antártida');
    if (na) return L('Over North America, besides Greenland and Antarctica', 'Sobre América del Norte, además de Groenlandia y la Antártida');
    if (eu) return L('Over northern Europe, besides Greenland and Antarctica', 'Sobre el norte de Europa, además de Groenlandia y la Antártida');
    return L('Greenland and Antarctica, about as today', 'Groenlandia y la Antártida, más o menos como hoy');
  }
  private unclaimed(rc: RenderCtx) { return rc.theme.dark ? '#6b7682' : '#d9d2c3'; }
  /** The land of the ice ages: cold steppe and tundra, olive and grey. */
  private iceLand(rc: RenderCtx) { return rc.theme.dark ? '#6f7559' : '#d3d3b0'; }
  /** The land's colour at the date, outside the border maps. */
  private landColour(rc: RenderCtx) { return this.age === 'history' ? this.unclaimed(rc) : this.iceLand(rc); }

  private shows(l: LayerInstance): boolean {
    if (l.def.id === 'political') return false;
    if (l.def.hidden) return true;
    // A filter whose data does not reach that far back has nothing to show.
    const from = l.def.then?.from;
    if (from != null && this.app.when! < from) return false;
    // Before the ice ages the land is not today's: only the filters that know such dates.
    return this.age !== 'deep' || !!l.def.then;
  }

  /** The land the lower sea left dry: a picture of the sea floor between the old and today's shore. */
  private shelf(rc: RenderCtx) {
    const gl = LC.gl, sea = this.sea();
    if (!gl || sea == null || sea > -2) return [];
    if (!depths) { void loadDepths().then(() => this.app.renderer.requestRender(), () => {}); return []; }
    const colour = this.landColour(rc);
    const lv = Math.round(sea);
    const key = `${lv}|${colour}`;
    if (key !== this.shelfKey || !this.shelfTex) {
      const W = depths.w, H = depths.h;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d')!;
      const img = g.createImageData(W, H), px = new Uint32Array(img.data.buffer);
      const fill = abgr(colour);
      for (let i = 0; i < W * H; i++) { const m = depths.mean[i]; if (m < 0 && m >= lv) px[i] = fill; }
      g.putImageData(img, 0, 0);
      this.shelfTex = gl.upload(c, this.shelfTex);
      this.shelfKey = key;
    }
    return this.shelfTex ? [{ texture: this.shelfTex, opacity: 1 }] : [];
  }

  private under(rc: RenderCtx) {
    const { ctx, path } = rc;
    if (this.age === 'deep') {
      const deep = this.time.deep;
      if (deep.prepared) deep.paintPlanet(rc, Math.min(this.ma, 4540));
      else { void this.prepare(); }
      return;
    }
    const map = this.map();
    if (map && this.age === 'history') { this.time.history.paintFills(rc, map); return; }
    // Today's land (the ice ages; or while the date's map loads), with the other humans' lands of the time.
    ctx.beginPath();
    for (const s of rc.visibleShapes(rc.level.countries)) path(s.feature as never);
    ctx.fillStyle = this.landColour(rc);
    ctx.fill();
    if (map) this.time.history.paintFills(rc, map, { alpha: 0.6, claimedOnly: true });
  }

  private over(rc: RenderCtx) {
    const { ctx, path } = rc;
    if (this.age === 'deep') return;
    const ice = this.iceNow();
    const always = this.caps();
    const caps = rc.level.countries.filter((c) => always.includes(c.id));
    if (ice.length || caps.length) {
      ctx.save();
      ctx.beginPath();
      for (const f of ice) path(f as never);
      for (const c of caps) path(c.feature as never);
      ctx.fillStyle = rc.theme.dark ? 'rgba(222,236,248,0.9)' : 'rgba(250,253,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = rc.theme.dark ? 'rgba(150,200,240,0.9)' : 'rgba(90,150,200,0.8)';
      ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    const map = this.map();
    if (map && this.age === 'history') { this.time.history.paintLines(rc, map); this.todayBorders(rc); return; }
    // Today's coast, faint and dashed, where the sea has moved away from it.
    const sea = this.sea();
    ctx.save();
    ctx.beginPath();
    for (const l of rc.visibleLines(rc.level.coast)) path(l.geometry);
    if (sea != null && sea < -10) { ctx.setLineDash([3, 3]); ctx.globalAlpha *= 0.55; }
    ctx.strokeStyle = rc.theme.coast; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
    this.todayBorders(rc);
  }

  /** What the Political map filter asks for at a past date (v0.69.0): today's borders, with names, or nothing. */
  private todayMode(): 'lines' | 'names' | 'none' {
    const inst = this.app.layers.find((l) => l.def.id === 'political');
    if (!inst || this.secret) return 'none';
    const v = String(inst.options.past ?? 'lines');
    return v === 'names' || v === 'none' ? v : 'lines';
  }
  /** Today's borders, thin and dashed over the old map, to see where the peoples of the time were (v0.69.0). */
  private todayBorders(rc: RenderCtx) {
    if (this.todayMode() === 'none') return;
    const { ctx, path } = rc;
    ctx.save();
    ctx.beginPath();
    for (const l of rc.visibleLines(rc.level.borders)) path(l.geometry);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = rc.theme.dark ? 'rgba(255,255,255,0.55)' : 'rgba(40,30,20,0.5)';
    ctx.lineWidth = rc.webZoom >= 4 ? 1.1 : 0.8;
    ctx.stroke();
    ctx.restore();
  }
  /** Today's country names, small and faint under the names of the time (v0.69.0). */
  private todayNames(rc: RenderCtx) {
    if (this.todayMode() !== 'names') return;
    const meta = this.app.data.meta, wz = rc.webZoom;
    for (const s of rc.visibleShapes(rc.level.countries)) {
      const m = meta[s.id];
      if (!m || m.lx == null || m.ly == null || (m.ml ?? 0) > wz + 0.6) continue;
      const p = rc.project(m.lx, m.ly);
      if (!p) continue;
      rc.labels.add({ text: nm(m.n, m.es), x: p[0], y: p[1] + 12, priority: 60 - (m.ml ?? 0) * 5, size: 9.5, weight: 500, italic: true,
        color: rc.theme.dark ? 'rgba(255,255,255,0.7)' : 'rgba(40,30,20,0.65)', halo: rc.theme.labelHalo });
    }
  }

  /** The cities named at the date (v0.68.0), with where they are on screen, for a tap. */
  private cityDots: { c: City; x: number; y: number }[] = [];
  private cityLoad: Promise<void> | null = null;
  /**
   * The cities of the date, by themselves (v0.68.0): when going back, the biggest cities lived in then appear with
   * their names of the time (Cities of the past, when it is on, draws them all, sized, with the ruins). Not in Guess
   * the date, where they would give the date away.
   */
  private cityLabels(rc: RenderCtx) {
    this.cityDots = [];
    if (this.secret || this.app.renderer.silent() || this.app.layers.some((l) => l.def.id === 'ancient-cities')) return;
    if (!cities().length) { this.cityLoad ??= loadCities().then(() => this.app.renderer.requestRender(), () => {}); return; }
    const y = this.app.when!, wz = rc.webZoom;
    const max = wz < 2.5 ? 30 : wz < 4 ? 80 : 400;
    // The biggest of those on screen (zoomed in on New York State in 1815, its towns, not the world's 400 biggest).
    const W = rc.ctx.canvas.width / rc.dpr, H = rc.ctx.canvas.height / rc.dpr;
    let shown = 0;
    for (const { c, n } of livedAt(y)) {
      if (shown >= max) break;
      const p = rc.project(c.at[0], c.at[1]);
      if (!p || p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) continue;
      shown++;
      const big = n >= 100000 ? 1 : 0;
      rc.labels.add({ text: nameAt(c, y), x: p[0], y: p[1], priority: 200 + Math.min(300, Math.log10(Math.max(10, n)) * 40), size: 10.5 + big, weight: big ? 650 : 550,
        color: rc.theme.city, halo: rc.theme.labelHalo, marker: { kind: 'dot', color: c.m ? MODERN : LIVED, r: 2.4 + big, stroke: rc.theme.labelHalo }, keepMarker: n >= 50000 });
      this.cityDots.push({ c, x: p[0], y: p[1] });
    }
  }
  /** The city named at the date under a tap, if any. */
  private cityAt(x: number, y: number): City | null {
    let best: City | null = null, d = 16 * 16;
    for (const p of this.cityDots) { const e = (p.x - x) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; best = p.c; } }
    return best;
  }

  private labels(rc: RenderCtx) {
    if (this.secret && !this.secret.names) return;
    if (this.age === 'deep') {
      const w = this.time.deep.paleo;
      if (w && this.ma <= PALEO_MAX_MA) w.labels(rc, this.ma, { big: 1500, small: 900 });
      return;
    }
    const map = this.map();
    // A filter with names of its own (the languages of the date) takes their place.
    if (map && !this.app.renderer.quiet()) this.time.history.paintLabels(rc, map, { italic: this.age !== 'history' });
    this.todayNames(rc);
    // Island names at past dates too (v0.76.0): Sardinia was Sardinia at 8,000 BC.
    this.app.renderer.islandLabels(rc);
    this.cityLabels(rc);
    this.valueLabels(rc);
    const sea = this.sea();
    if (sea != null) for (const [en, es, lon, lat, below] of BRIDGES) {
      if (sea > below) continue;
      const p = rc.project(lon, lat);
      if (p) rc.labels.add({ text: nm(en, es), x: p[0], y: p[1], priority: 900, size: 12, weight: 700, italic: true, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  }

  /**
   * The top filter that follows the date, its value of the date by each of today's countries (v0.66.0): "6.4M" over
   * "Mexico" for Population in 1492, just below the point, so a name of the time there (Castille) keeps its place above.
   * The names of the time win where they meet.
   */
  private valueLabels(rc: RenderCtx) {
    const r = this.app.renderer, set = r.settings.labels;
    if (!set.values) return;
    const layer = this.valueLayer();
    if (!layer) return;
    const wz = rc.view.webZoom, meta = this.app.data.meta;
    for (const s of rc.visibleShapes(rc.level.countries)) {
      const m = meta[s.id];
      if (!m || wz < m.ml - 0.6) continue;
      const v = layer.def.valueLabel!(s.id, layer);
      if (!v) continue;
      const p = rc.project(m.lx, m.ly);
      if (!p) continue;
      rc.labels.add({
        text: v, x: p[0], y: p[1] + 22, priority: 420 - m.lr * 30, size: Math.max(10, Math.min(14, 12.5 - m.lr * 0.6 + (wz - 3) * 0.8)), weight: 700,
        color: rc.theme.label, halo: rc.theme.labelHalo, sub: nm(m.sn ?? m.n, m.ses ?? m.es), subSize: 9.5, subColor: rc.theme.labelMuted,
      });
    }
  }

  /** The top filter on that has values of the date to show by country (Population), if any. */
  private valueLayer(): LayerInstance | undefined {
    const y = this.app.renderer.whenShown;
    return [...this.app.layers].reverse().find((l) => l.ready && !l.def.hidden && l.def.id !== 'political' && l.def.valueLabel && dateStatus(l.def, y) === 'then');
  }

  // ---- Taps: what a place was then ------------------------------------------------------------------------------------

  /**
   * What the filters on say about today's country under the tap (v0.66.0): those that follow the date, their values of
   * the date ("People then, within today's borders: about 6.4 million"); those that show today, theirs, marked so.
   */
  private filterRows(lon: number, lat: number): InfoRow[] {
    const id = this.app.renderer.countryAt(lon, lat);
    if (!id) return [];
    const y = this.app.renderer.whenShown, rows: InfoRow[] = [];
    for (const inst of [...this.app.layers].reverse()) {
      if (!inst.ready || inst.def.hidden || !inst.def.info || inst.def.id === 'political') continue;
      const st = dateStatus(inst.def, y);
      if (st !== 'then' && st !== 'today') continue;
      for (const row of inst.def.info(id, inst, this.app.lang) ?? []) {
        rows.push({ ...row, icon: row.icon ?? inst.def.icon, label: st === 'today' ? L('{0} (today)', '{0} (hoy)', row.label) : row.label });
      }
    }
    return rows;
  }

  private todayRow(lon: number, lat: number): InfoRow[] {
    const id = this.app.renderer.countryAt(lon, lat);
    const m = id ? this.app.data.meta[id] : null;
    return m ? [{ icon: '📍', label: L('Today', 'Hoy'), value: nm(m.n, m.es) }] : [];
  }

  /** What the pointer is over at the date: the polity of the time, on the border maps. */
  private hover(g: [number, number] | null): { title: string; sub?: string } | null | undefined {
    if (!this.on()) return undefined;
    if (!g || this.age === 'deep' || (this.secret && !this.secret.names)) return null;
    const map = this.map();
    const hit = map ? this.time.history.polityAt(map, g[0], g[1]) : null;
    if (!hit) return null;
    const today = this.todayRow(g[0], g[1])[0];
    // The top filter's value of the date for today's country under the pointer (v0.66.0).
    const layer = this.valueLayer(), id = layer ? this.app.renderer.countryAt(g[0], g[1]) : null;
    const v = layer && id ? layer.def.valueLabel!(id, layer) : null;
    const sub = [today ? `${today.label}: ${today.value}` : '', v ? `${layer!.def.icon} ${v}` : ''].filter(Boolean).join(' · ');
    return { title: this.time.history.polityName(hit), sub: sub || undefined };
  }

  private tap(x: number, y: number, lon: number, lat: number): boolean {
    if (!this.on() || this.secret) return false;
    const city = this.age === 'deep' ? null : this.cityAt(x, y);
    if (city) {
      cityCard({ card: (...a) => { this.app.select(null); this.shell.card.showCustom(...a); } }, city, (yy) => this.set(yy));
      return true;
    }
    return this.openPlace(lon, lat);
  }

  /**
   * Opens the card of a place at the date, which stays with the place as the date changes (v0.88.2): whoever was there at
   * the new one, a filter's own card of it (placeCards), or today's country. False when there is nothing to tell.
   */
  openPlace(lon: number, lat: number): boolean {
    let open = false;
    const shown = this.shell.card.dated(() => {
      const again = open;
      open = true;
      if (this.app.when == null) { this.app.select(this.app.renderer.countryAt(lon, lat)); return true; }
      if (this.app.selection) this.app.select(null);
      return placeCards.some((f) => f(lon, lat)) || this.placeCard(lon, lat, again);
    }, true);
    if (shown && this.app.when != null && !this.eraHere()) this.redrawWhenHere();
    return shown;
  }
  /**
   * The open card at the new date: at once, or if it tells something of a border map still loading, when that is here.
   * It does not wait for long, not even while a finger goes through one map after another: it says what is known, and
   * the rest once the map has loaded.
   */
  private followCard() {
    const when = this.app.when, card = this.shell.card, here = when == null || this.eraHere();
    if (here || !card.ofMap) this.redrawCard();
    else this.cardWait ||= window.setTimeout(() => this.redrawCard(), 250);
    if (!here) this.redrawWhenHere();
  }
  /** Draws the open card again once what it tells of the date has loaded, if the date is still the same. */
  private redrawWhenHere() {
    const when = this.app.when;
    void this.eraReady().then(() => { if (this.app.when === when && this.shell.card.ofMap) this.redrawCard(); });
  }
  private redrawCard() {
    clearTimeout(this.cardWait);
    this.cardWait = 0;
    // Not while the date is hidden (Guess the date), nor in a game or a mode that has the map.
    if (this.app.mode || (this.app.when != null && (!this.on() || this.secret))) return;
    this.shell.card.redraw();
  }
  /** Whether what the Earth of the date shows has loaded: its border map and, with a lower sea, the sea floor; or Deep time's planet. */
  private eraHere(): boolean {
    if (this.age === 'deep') return this.time.deep.prepared;
    return this.mapYears.length > 0 && (this.mapYear() == null || !!this.map()) && (!this.lowSea() || !!depths);
  }
  private lowSea(): boolean { return (this.sea() ?? 0) <= -1; }
  private async eraReady(): Promise<void> {
    await this.prepare();
    const y = this.mapYear();
    if (this.age === 'deep') await this.time.deep.prepare().catch(() => {});
    else await Promise.all([y != null ? this.time.history.mapReady(y) : null, this.lowSea() ? loadDepths().catch(() => null) : null]);
  }

  /** What a place was at the date, on the Earth and the border map of the time. `always`: even with nothing known of it. */
  private placeCard(lon: number, lat: number, always: boolean): boolean {
    const card = (ic: string, title: string, sub: string, rows: InfoRow[]) => { this.shell.card.showCustom(ic, title, sub, rows); };
    const when = this.app.when!;
    // Nothing found of a place says it was sea only once the data of the date is here.
    const loading: InfoRow | null = this.eraHere() ? null : { icon: '⏳', label: L('Then', 'Entonces'), value: L('Loading…', 'Cargando…') };
    if (this.age === 'deep') {
      const deep = this.time.deep;
      const rows = deep.placeRows(lon, lat, this.ma);
      const none = this.ma <= PALEO_MAX_MA ? L('Sea', 'Mar') : L('No one knows where the land was this long ago', 'Nadie sabe dónde estaba la tierra hace tanto tiempo');
      card('🌋', dateTitle(when), deep.captionOfMa(this.ma), rows ?? [loading ?? { icon: '🌊', label: L('Then', 'Entonces'), value: none }]);
      return true;
    }
    const map = this.map();
    const hit = map ? this.time.history.polityAt(map, lon, lat) : null;
    const today = [...this.todayRow(lon, lat), ...this.filterRows(lon, lat)];
    const mapY = this.mapYear();
    if (hit && this.age === 'history') {
      this.time.history.showPolity(hit, L('Borders as of {0}', 'Fronteras de {0}', this.time.history.mapLabel(mapY!)), today);
      return true;
    }
    const rows: InfoRow[] = [];
    if (hit) rows.push({ icon: '🧍', label: L('Who lived here', 'Quién vivía aquí'), value: this.time.history.polityName(hit) });
    const inIce = this.iceNow().some((f) => geoContains(f as never, [lon, lat])) || this.caps().includes(this.app.renderer.countryAt(lon, lat) ?? '');
    const sea = this.sea();
    if (inIce) rows.push({ icon: '🧊', label: L('Then', 'Entonces'), value: L('Under the ice sheet', 'Bajo la capa de hielo') });
    else if (sea != null && depths) {
      const m = heightAt(depths, lon, lat).mean;
      if (m < 0 && m >= sea) rows.push({ icon: '🏝️', label: L('Then', 'Entonces'), value: L('Dry land, under the sea today ({0} m deep)', 'Tierra firme, hoy bajo el mar ({0} m de profundidad)', fmtNumber(-m)) });
      else if (m < sea) rows.push({ icon: '🌊', label: L('Then', 'Entonces'), value: L('Sea', 'Mar') });
    }
    if (sea != null && Math.abs(sea) >= 1) rows.push({ icon: '📏', label: L('Sea level', 'Nivel del mar'), value: L('{0} m against today', '{0} m respecto de hoy', `${sea > 0 ? '+' : '−'}${fmtNumber(Math.abs(sea))}`) });
    if (!rows.length && !today.length) {
      if (!always) return false;
      rows.push(loading ?? { icon: '🌊', label: L('Then', 'Entonces'), value: L('Sea', 'Mar') });
    }
    card('🕰️', dateTitle(when), L('This place, then', 'Este lugar, entonces'), [...rows, ...today]);
    return true;
  }

  // ---- The chip and the bar ---------------------------------------------------------------------------------------------

  private chip(): HTMLElement | null {
    if (this.app.mode || this.secret) return null;
    const w = this.app.when;
    const main = h('button', { type: 'button', class: 'fchip-main', 'aria-expanded': String(!!this.bar), title: L('Time machine: the whole Earth at a date', 'Máquina del tiempo: toda la Tierra en una fecha') },
      h('span', { class: 'fchip-icon' }, '🕰️'), h('span', { class: 'fchip-name' }, dateText(w)));
    main.addEventListener('click', () => (this.bar ? this.close() : this.open()));
    const chip = h('div', { class: `fchip glass tm-chip${w != null ? ' on' : ''}`, 'data-then': '' }, main);
    if (w != null) {
      const x = h('button', { type: 'button', class: 'fchip-x', 'aria-label': L('Back to today', 'Volver a hoy'), title: L('Back to today', 'Volver a hoy') }, icon(X, 14));
      x.addEventListener('click', () => { this.stop(); this.set(null); this.close(); });
      chip.append(x);
    }
    return chip;
  }

  /** Opens the bar. */
  open() {
    if (this.bar || this.app.mode) return;
    void this.prepare();
    this.build();
    this.shell.refreshChips();
  }

  /** Puts the bar away (the date stays). */
  close() {
    if (!this.bar) return;
    this.stop();
    this.bar.remove();
    this.bar = null;
    this.barParts = null;
    document.documentElement.classList.remove('has-tm');
    if (!this.app.mode) this.app.renderer.view.insetBottom = 0;
    this.app.renderer.requestRender();
    this.shell.refreshChips();
  }

  get isOpen() { return !!this.bar; }

  private build() {
    const wasOpen = !!this.bar;
    this.bar?.remove();
    const prev = h('button', { type: 'button', class: 'icon-btn tm-prev', title: L('Earlier stop', 'Parada anterior'), 'aria-label': L('Earlier stop', 'Parada anterior') }, icon(ChevronLeft, 20));
    const next = h('button', { type: 'button', class: 'icon-btn tm-next', title: L('Later stop', 'Parada siguiente'), 'aria-label': L('Later stop', 'Parada siguiente') }, icon(ChevronRight, 20));
    const play = h('button', { type: 'button', class: 'tb-play', 'aria-label': L('Play through the stops', 'Recorrer las paradas') }) as HTMLButtonElement;
    prev.addEventListener('click', () => { this.stop(); this.step(-1); });
    next.addEventListener('click', () => { this.stop(); this.step(1); });
    play.addEventListener('click', () => (this.playTimer ? this.stop() : this.play()));
    const year = h('div', { class: 'tb-year', 'data-then': 'date' });
    const sub = h('div', { class: 'tb-sub', 'data-then': 'sub' });
    const title = h('div', { class: 'tb-title' }, year, sub);
    const worldBtn = h('button', { type: 'button', class: 'pill sm', title: L('The world then', 'El mundo entonces'), 'data-then': 'world' }, icon(Globe2, 16), h('span', { class: 'tb-list-label' }, L('The world then', 'El mundo entonces')));
    worldBtn.addEventListener('click', () => this.openWorld());
    // Then and now (v0.67.0): today and back to the date, at a tap.
    const flip = h('button', { type: 'button', class: 'icon-btn tm-flip', 'data-then': 'flip' }, icon(ArrowLeftRight, 18)) as HTMLButtonElement;
    flip.addEventListener('click', () => this.flip());
    const typeBtn = h('button', { type: 'button', class: 'icon-btn', title: L('Type a date', 'Escribir una fecha'), 'aria-label': L('Type a date', 'Escribir una fecha'), 'data-then': 'type' }, icon(Keyboard, 18));
    typeBtn.addEventListener('click', () => this.typeDate());
    const hide = h('button', { type: 'button', class: 'icon-btn', title: L('Hide the bar (the date stays)', 'Ocultar la barra (la fecha se mantiene)'), 'aria-label': L('Hide the bar (the date stays)', 'Ocultar la barra (la fecha se mantiene)') }, icon(ChevronDown, 18));
    hide.addEventListener('click', () => this.close());
    const today = h('button', { type: 'button', class: 'icon-btn', title: L('Back to today', 'Volver a hoy'), 'aria-label': L('Back to today', 'Volver a hoy'), 'data-then': 'today' }, icon(X, 18));
    today.addEventListener('click', () => { this.stop(); this.set(null); this.close(); });

    const track = h('div', { class: 'tb-track tm-track', role: 'slider', tabindex: '0', 'aria-label': L('Time machine', 'Máquina del tiempo') });
    const now = thisYear();
    for (const b of BANDS) {
      const from = posOfAgo(b.from), to = posOfAgo(b.to);
      track.append(h('div', { class: 'tb-band', title: tx(b), style: { left: `${from * 100}%`, width: `${(to - from) * 100}%`, background: b.color } },
        to - from > 0.07 ? h('span', null, tx(b)) : null));
    }
    for (const s of stops(now)) track.append(h('div', { class: 'tb-step', title: `${dateText(s.y)} · ${tx(s)}`, style: { left: `${posOf(s.y, now) * 100}%` } }));
    for (const y of [yearOfMa(1000), yearOfMa(66), -10000, 1000, 1900]) track.append(h('div', { class: 'tb-tick', style: { left: `${posOf(y, now) * 100}%` } }, h('span', null, shortText(y))));
    const thumb = h('div', { class: 'tb-thumb' });
    track.append(thumb);
    this.bindTrack(track);

    this.bar = h('section', { class: 'timebar tm-bar glass', 'aria-label': L('Time machine', 'Máquina del tiempo'), 'data-then': 'bar' },
      h('div', { class: 'tb-top' }, prev, play, next, title, h('div', { class: 'tb-tools' }, worldBtn, flip, typeBtn, hide, today)),
      track);
    this.barParts = { year, sub, thumb, track, play, title, flip };
    this.app.root.append(this.bar);
    document.documentElement.classList.add('has-tm');
    this.render();
    requestAnimationFrame(() => this.fit());
    if (!wasOpen) window.addEventListener('resize', this.fit);
  }

  /** The map keeps above the bar; the chips and the legend sit over it. */
  private fit = () => {
    if (!this.bar) { window.removeEventListener('resize', this.fit); return; }
    const r = this.bar.getBoundingClientRect();
    document.documentElement.style.setProperty('--tm-h', `${Math.round(r.height)}px`);
    if (!this.app.mode) { this.app.renderer.view.insetBottom = Math.max(0, window.innerHeight - r.top + 6); this.app.renderer.requestRender(); }
  };

  private bindTrack(track: HTMLElement) {
    const at = (clientX: number) => { const b = track.getBoundingClientRect(); return Math.max(0, Math.min(1, (clientX - b.left) / b.width)); };
    const now = thisYear();
    /** A date from a place on the bar, onto a stop when within a few pixels of it. */
    const dateAt = (f: number) => {
      const w = track.getBoundingClientRect().width || 300;
      let best: number | null | undefined, bd = 9 / w;
      for (const s of stops(now)) { const d = Math.abs(posOf(s.y, now) - f); if (d < bd) { bd = d; best = s.y; } }
      if (f > 1 - 6 / w) return null;
      return best !== undefined ? best : yearAtPos(f, now);
    };
    track.addEventListener('pointerdown', (e) => {
      this.stop();
      this.dragging = true;
      track.setPointerCapture(e.pointerId);
      this.set(dateAt(at(e.clientX)));
      const move = (ev: PointerEvent) => this.set(dateAt(at(ev.clientX)));
      const up = () => { this.dragging = false; track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); track.removeEventListener('pointercancel', up); this.render(); };
      track.addEventListener('pointermove', move);
      track.addEventListener('pointerup', up);
      track.addEventListener('pointercancel', up);
    });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { this.step(1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { this.step(-1); e.preventDefault(); }
      if (e.key === ' ') { if (this.playTimer) this.stop(); else this.play(); e.preventDefault(); }
    });
  }

  /** Then and now (v0.67.0): from the date to today, and back to the date. */
  flip() {
    this.stop();
    if (this.flipped != null) { const y = this.flipped; this.flipped = null; this.app.setWhen(y); return; }
    const w = this.app.when;
    if (w == null) return;
    this.app.setWhen(null);
    this.flipped = w;
    this.render();
  }

  /** To the next stop towards today (1) or the past (−1). */
  step(dir: 1 | -1): boolean {
    const n = nextStop(this.app.when, dir);
    if (n === undefined) return false;
    this.set(n);
    return true;
  }

  /** Plays through the stops towards today, a few seconds each (from the Earth's first days when at today). */
  play() {
    this.stop();
    if (this.app.when == null) this.set(stops()[0].y);
    const tick = () => {
      const n = nextStop(this.app.when, 1);
      if (n === undefined || n === null) { this.stop(); return; }
      this.set(n);
      this.playTimer = window.setTimeout(tick, this.age === 'deep' ? 2600 : 2200);
    };
    this.playTimer = window.setTimeout(tick, 1800);
    keepAwake('timemachine', true);
    this.render();
  }

  stop() {
    if (!this.playTimer) return;
    clearTimeout(this.playTimer);
    this.playTimer = 0;
    keepAwake('timemachine', false);
    this.render();
  }

  private typeDate() {
    const p = this.barParts;
    if (!p) return;
    const input = h('input', { class: 'input tm-input', type: 'text', inputmode: 'text', placeholder: L('1066, 500 BC, 21,000 years ago, 66 Ma…', '1066, 500 a. C., hace 21 000 años, 66 Ma…'), 'aria-label': L('Type a date', 'Escribir una fecha') }) as HTMLInputElement;
    clear(p.title);
    p.title.append(input);
    input.focus();
    const done = (go: boolean) => {
      if (go) {
        const y = parseWhen(input.value);
        if (y === undefined) { this.shell.toast(L('That is not a date I can read. Try 1066, 500 BC, 21,000 years ago or 66 Ma.', 'No entiendo esa fecha. Prueba con 1066, 500 a. C., hace 21 000 años o 66 Ma.'), 4000); input.select(); return; }
        this.stop();
        this.set(y);
      }
      clear(p.title);
      p.title.append(p.year, p.sub);
      this.render();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    input.addEventListener('blur', () => { if (input.isConnected) done(!!input.value.trim()); });
  }

  /** The second line: the stop's name, then the picture of the Earth at the date. */
  /** The legend's line for today's borders, when they are drawn. */
  private todayItem(): LegendItem[] {
    return this.todayMode() === 'none' ? [] : [{ color: '#6b6158', shape: 'dash', label: L('Today’s borders', 'Las fronteras de hoy') }];
  }

  /** The political map's legend at a past date: what the colours of that Earth mean (layers/political.ts). */
  legend(): Legend | null {
    const w = this.app.when;
    if (w == null || !this.on() || this.secret) return null;
    if (this.age === 'deep') {
      return { kind: 'html', html: '', title: dateTitle(w), actions: this.lifeAction(),
        note: L('The continents where they were then, with their seas. Tap the land for what lived there; Deep time tells the whole story.', 'Los continentes donde estaban entonces, con sus mares. Toca la tierra para ver qué vivía allí; Tiempo profundo cuenta toda la historia.') };
    }
    const my = this.mapYear();
    if (my != null && this.age === 'history') {
      return { kind: 'categories', title: L('Borders as of {0}', 'Fronteras de {0}', this.time.history.mapLabel(my)),
        note: L('Tap a place for who held it. Old borders are approximate.', 'Toca un lugar para ver quién lo tenía. Las fronteras antiguas son aproximadas.'),
        items: [
          { color: 'linear-gradient(135deg,#d9785a,#e2b44e 50%,#6fa0d8)', label: L('A state or people of the time', 'Un estado o pueblo de la época') },
          { color: '#8a929b', label: L('No state or people on the map', 'Sin estado ni pueblo en el mapa') },
          { color: '#e3eef7', label: L('Ice sheet', 'Capa de hielo') },
          ...this.todayItem(),
        ] };
    }
    const sea = this.sea();
    const items: LegendItem[] = [];
    items.push({ color: '#e3eef7', label: L('Ice sheet', 'Capa de hielo') });
    items.push({ color: '#8f9370', label: L('Land', 'Tierra') });
    if (my != null) items.push({ color: 'linear-gradient(135deg,#d9785a,#6fa0d8)', label: L('Lands of other humans', 'Tierras de otros humanos') });
    if (sea != null && sea < -10) items.push({ color: '#9fb3c8', shape: 'dash', label: L("Today's coast", 'La costa de hoy') });
    items.push(...this.todayItem());
    const note = sea != null && sea < -2
      ? L('The sea was {0} m lower: the land past the dashed line was dry.', 'El mar estaba {0} m más bajo: la tierra más allá de la línea discontinua estaba seca.', fmtNumber(Math.round(-sea)))
      : L('Tap a place for what it was like then.', 'Toca un lugar para ver cómo era entonces.');
    return { kind: 'categories', title: dateTitle(w), note, items, actions: this.lifeAction() };
  }

  /** The legend's "What lived then" button, while Life then is off. */
  private lifeAction(): LegendAction[] | undefined {
    if (this.app.isActive(LIFE_THEN)) return undefined;
    return [{ icon: '🦕', label: L('What lived then', 'Qué vivía entonces'), onClick: () => { void this.app.activate(LIFE_THEN); } }];
  }

  private caption(): string {
    const w = this.app.when;
    if (w == null && this.flipped != null) return L('Then and now: ⇄ goes back to {0}', 'Antes y ahora: ⇄ vuelve a {0}', dateText(this.flipped));
    if (w == null) return L('Drag back in time, or step through the important dates', 'Arrastra hacia el pasado o recorre las fechas importantes');
    const parts: string[] = [];
    const s = stopAt(w);
    if (s) parts.push(tx(s));
    if (this.age === 'deep') { const c = this.time.deep.captionOfMa(this.ma); if (c) parts.push(c); }
    else {
      const my = this.mapYear();
      if (this.age === 'history' && my != null && my !== w) parts.push(L('Borders as of {0}', 'Fronteras de {0}', this.time.history.mapLabel(my)));
      const sea = this.sea();
      if (this.age === 'ice' && sea != null) parts.push(sea < -1 ? L('Sea {0} m lower', 'Mar {0} m más bajo', fmtNumber(-sea)) : sea > 1 ? L('Sea {0} m higher', 'Mar {0} m más alto', fmtNumber(sea)) : L('Sea as today', 'Mar como hoy'));
    }
    return parts.join(' · ');
  }

  private render() {
    this.shell.refreshChips();
    const p = this.barParts;
    if (!p) return;
    p.year.textContent = dateTitle(this.app.when);
    p.sub.textContent = this.caption();
    p.thumb.style.left = `${posOf(this.app.when) * 100}%`;
    p.track.setAttribute('aria-valuetext', dateText(this.app.when));
    clear(p.play);
    p.play.append(icon(this.playTimer ? Pause : Play, 22));
    p.play.setAttribute('aria-label', this.playTimer ? L('Pause', 'Pausa') : L('Play through the stops', 'Recorrer las paradas'));
    const fl = this.flipped != null ? L('Back to {0}', 'Volver a {0}', dateText(this.flipped)) : L('Then and now: see today', 'Antes y ahora: ver hoy');
    p.flip.title = fl;
    p.flip.setAttribute('aria-label', fl);
    p.flip.disabled = this.app.when == null && this.flipped == null;
    p.flip.classList.toggle('on', this.flipped != null);
    if (this.shell.sheet.isOpen('then')) this.openWorld(true);
  }

  // ---- The world then -----------------------------------------------------------------------------------------------------

  /** "The world in 1492": the numbers of the time against today's, and the modes that show more of it. */
  openWorld(refresh = false) {
    if (!refresh && this.shell.sheet.isOpen('then')) { this.shell.sheet.close(); return; }
    const w = this.app.when, wd = this.world;
    const body = h('div', { class: 'tm-world', 'data-then': 'world-panel' });
    const rows: [string, string, string][] = [];
    const now = thisYear();
    const at = (id: 'pop' | 'co2' | 'temp' | 'sea', y: number | null) => (wd ? seriesAt(wd, id, y ?? now) : null);
    const popText = (pop: number) => (pop >= 1e9 ? L('{0} billion', '{0} mil millones', fmtNumber(pop / 1e9, 2)) : L('{0} million', '{0} millones', fmtNumber(pop / 1e6, pop < 10e6 ? 1 : 0)));
    const tempText = (temp: number) => { const t1 = Math.round(temp * 10) / 10; return `${t1 > 0 ? '+' : t1 < 0 ? '−' : ''}${fmtNumber(Math.abs(t1), 1)} °C`; };
    // The year you were born (v0.67.0): kept on this device only.
    const born = bornYear(), isBorn = w != null && born === w;
    if (this.age !== 'deep') {
      const pop = at('pop', w), co2 = at('co2', w), temp = at('temp', w), sea = at('sea', w);
      if (pop != null) rows.push(['👥', L('People in the world', 'Personas en el mundo'), popText(pop)]);
      if (co2 != null) rows.push(['🫧', L('CO₂ in the air', 'CO₂ en el aire'), `${fmtNumber(co2)} ppm`]);
      if (temp != null) rows.push(['🌡️', L('Temperature against 1850–1900', 'Temperatura respecto de 1850–1900'), tempText(temp)]);
      if (sea != null) { const m = Math.round(sea); rows.push(['🌊', L('Sea level against today', 'Nivel del mar respecto de hoy'), m === 0 ? L("About today's", 'Casi como hoy') : `${m > 0 ? '+' : '−'}${fmtNumber(Math.abs(m))} m`]); }
      rows.push(['🧊', L('Ice sheets', 'Capas de hielo'), this.iceText()]);
      const map = this.map(), my = this.mapYear();
      if (map && my != null) {
        const n = new Set(map.shapes.filter((s) => s.feature.properties.n).map((s) => s.feature.properties.n)).size;
        rows.push(['🗺️', L('On the map', 'En el mapa'), L('{0} polities as of {1}', '{0} entidades políticas en {1}', n, this.time.history.mapLabel(my))]);
      }
      // The sky then (v0.67.0): the bright star nearest the north pole of the sky.
      if (w != null && skyReaches(w)) rows.push(['⭐', L('Pole star', 'Estrella polar'), poleText(w)]);
    } else {
      const v = this.time.deep.vitals(Math.min(this.ma, 4540));
      if (v) {
        const val = (x: { v: number } | null | undefined, unit: string, d = 0) => (x ? `${fmtNumber(x.v, d)} ${unit}` : '—');
        rows.push(['🫁', L('Oxygen in the air', 'Oxígeno en el aire'), val(v.o2, '%', v.o2 && v.o2.v < 1 ? 2 : 0)]);
        rows.push(['🫧', L('CO₂ in the air', 'CO₂ en el aire'), val(v.co2, 'ppm')]);
        rows.push(['🌡️', L('Average temperature', 'Temperatura media'), val(v.temp, '°C')]);
        rows.push(['🌊', L('Sea level against today', 'Nivel del mar respecto de hoy'), v.sea ? `${v.sea.v > 0 ? '+' : v.sea.v < 0 ? '−' : ''}${fmtNumber(Math.abs(v.sea.v))} m` : '—']);
        rows.push(['🕐', L('Length of a day', 'Duración de un día'), val(v.day, 'h', 1)]);
      }
    }
    // Since then: today's numbers against the date's.
    const since: string[] = [];
    if (w != null && this.age !== 'deep' && wd) {
      const p0 = at('pop', w), p1 = at('pop', null), c0 = at('co2', w), c1 = at('co2', null), t0 = at('temp', w), t1 = at('temp', null);
      if (p0 && p1 && p1 / p0 >= 1.5) since.push(L('{0} times as many people', '{0} veces más personas', fmtNumber(p1 / p0, p1 / p0 < 10 ? 1 : 0)));
      if (c0 != null && c1 != null && Math.abs(c1 - c0) >= 5) since.push(L('CO₂ {0} ppm', 'CO₂ {0} ppm', `${c1 > c0 ? '+' : '−'}${fmtNumber(Math.abs(c1 - c0))}`));
      if (t0 != null && t1 != null && Math.abs(t1 - t0) >= 0.2) since.push(t1 > t0 ? L('{0} °C warmer', '{0} °C más cálido', fmtNumber(t1 - t0, 1)) : L('{0} °C cooler', '{0} °C más frío', fmtNumber(t0 - t1, 1)));
    }
    if (w == null) body.append(h('p', { class: 'muted' }, L('Set a date on the bar to see the world then.', 'Elige una fecha en la barra para ver el mundo de entonces.')));
    const list = h('div', { class: 'tm-rows' });
    for (const [ic, label, value] of rows) list.append(h('div', { class: 'result-row' }, h('span', null, ic), h('span', { class: 'grow' }, label), h('strong', null, value)));
    body.append(list);
    if (since.length) body.append(h('p', { class: 'tm-since' }, `${isBorn ? L('Since you were born:', 'Desde que naciste:') : L('Since then:', 'Desde entonces:')} ${since.join(' · ')}`));
    // The modes that show more of the time.
    const acts = h('div', { class: 'chip-row' });
    const my = this.mapYear();
    if (w != null && my != null && this.age === 'history') {
      const b = h('button', { type: 'button', class: 'chip' }, `🏛️ ${L('Watch the borders change from here', 'Ver cambiar las fronteras desde aquí')}`);
      b.addEventListener('click', () => { this.shell.sheet.close(); void this.time.enter('history').then(() => this.time.history.enter(my)); });
      acts.append(b);
    }
    // The sky then (v0.67.0): this night in that year, from where the globe looks.
    if (w != null && skyReaches(w)) {
      const b = h('button', { type: 'button', class: 'chip', 'data-then': 'sky' }, `🌌 ${L('The sky that night', 'El cielo esa noche')}`);
      b.addEventListener('click', () => this.skyThen(w));
      acts.append(b);
    }
    if (w != null && this.age !== 'history') {
      const b = h('button', { type: 'button', class: 'chip' }, `⏳ ${L('Open Deep time here', 'Abrir el tiempo profundo aquí')}`);
      b.addEventListener('click', () => { this.shell.sheet.close(); void this.time.deep.enter(Math.max(0.0001, this.ma)); });
      acts.append(b);
    }
    if (acts.childElementCount) body.append(acts);
    if (w != null && skyReaches(w) && w < 1600) body.append(h('p', { class: 'muted small' }, L('The sky that night: the Moon and the planets where they were, the stars turned by the slow wobble of the Earth’s axis (their own drift over the centuries is not shown).', 'El cielo esa noche: la Luna y los planetas donde estaban, las estrellas giradas por el lento bamboleo del eje de la Tierra (no se muestra su propia deriva a lo largo de los siglos).')));
    body.append(this.bornBox(born, isBorn, popText, tempText));
    if (wd?.about && this.age !== 'deep') body.append(h('p', { class: 'muted small' }, L('Sources: Our World in Data (HYDE, Gapminder, UN), NOAA ice cores and Mauna Loa, HadCRUT5, Kaufman et al. 2020, Spratt and Lisiecki 2016.', 'Fuentes: Our World in Data (HYDE, Gapminder, ONU), núcleos de hielo y Mauna Loa de la NOAA, HadCRUT5, Kaufman et al. 2020, Spratt y Lisiecki 2016.')));
    const title = w == null ? L('The world today', 'El mundo hoy') : isBorn ? L('The world in {0}, the year you were born', 'El mundo en {0}, el año en que naciste', dateText(w)) : L('The world: {0}', 'El mundo: {0}', dateText(w));
    if (refresh) { const el = this.shell.sheet.el.querySelector('.sheet-body'); if (el) { clear(el); el.append(body); } this.shell.sheet.setTitle(title); }
    else this.shell.openPanel('then', title, body);
  }

  /** The world when you were born (v0.67.0): a year (kept on this device) that sets the date; at that date, a card to share
   *  with that year's numbers against today's. */
  private bornBox(born: number | null, isBorn: boolean, popText: (v: number) => string, tempText: (v: number) => string): HTMLElement {
    const now = thisYear();
    const box = h('div', { class: 'tm-born', 'data-then': 'born' });
    const input = h('input', { class: 'input tm-born-input', type: 'number', inputmode: 'numeric', min: '1900', max: String(now), placeholder: L('Year', 'Año'), 'aria-label': L('The year you were born', 'El año en que naciste') }) as HTMLInputElement;
    if (born) input.value = String(born);
    const go = h('button', { type: 'button', class: 'pill sm primary', 'data-then': 'born-go' }, L('See it', 'Verlo'));
    go.addEventListener('click', () => {
      const y = Number(input.value);
      if (!Number.isInteger(y) || y < 1900 || y > now) { this.shell.toast(L('A year from 1900 to {0}', 'Un año de 1900 a {0}', now)); input.focus(); return; }
      keepBorn(y);
      this.stop();
      if (this.app.when === y) this.openWorld(true); else this.set(y);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    box.append(h('h3', { class: 'sec-title' }, `🎂 ${L('The world when you were born', 'El mundo cuando naciste')}`), h('div', { class: 'tm-born-row' }, input, go));
    if (isBorn && this.world) {
      const wd = this.world, y = born!;
      const lines = [`🎂 ${L('The world the year I was born, {0}', 'El mundo el año en que nací, {0}', dateText(y))}`];
      const pair = (id: 'pop' | 'co2' | 'temp', f: (v: number) => string) => { const a = seriesAt(wd, id, y), b = seriesAt(wd, id, now); return a != null && b != null ? `${f(a)} → ${f(b)}` : null; };
      const pop = pair('pop', popText), co2 = pair('co2', (v) => `${fmtNumber(v)} ppm`), temp = pair('temp', tempText);
      if (pop) lines.push(`👥 ${L('People', 'Personas')}: ${pop}`);
      if (co2) lines.push(`🫧 CO₂: ${co2}`);
      if (temp) lines.push(`🌡️ ${L('Warming', 'Calentamiento')}: ${temp}`);
      const share = h('button', { type: 'button', class: 'pill sm', 'data-then': 'born-share' }, icon(Share2, 15), L('Share', 'Compartir'));
      share.addEventListener('click', async () => {
        const text = `${lines.join('\n')}\n${this.app.shareUrl()}`;
        try {
          if (navigator.share) await navigator.share({ text });
          else { await navigator.clipboard.writeText(text); this.shell.toast(L('Copied: paste it anywhere.', 'Copiado: pégalo donde quieras.')); }
        } catch { /* cancelled */ }
      });
      box.append(h('div', { class: 'tm-born-card' }, ...lines.slice(1).map((t) => h('div', null, t)), h('div', { class: 'settings-actions' }, share)));
    }
    const forget = h('button', { type: 'button', class: 'linklike small', 'data-then': 'born-forget' }, L('Forget my year', 'Olvidar mi año'));
    forget.addEventListener('click', () => { keepBorn(null); input.value = ''; this.openWorld(true); });
    box.append(h('p', { class: 'muted small' }, L('Your year stays on this device.', 'Tu año se queda en este dispositivo.'), born ? ' ' : '', born ? forget : ''));
    return box;
  }

  /** The sky then (v0.67.0): Tonight's sky's view of this night in that year, from where the globe looks, towards the pole. */
  skyThen(y: number) {
    const sky = window.atlas?.sky;
    if (!sky || !skyReaches(y)) return;
    const [lon, lat] = this.app.renderer.view.center();
    this.shell.sheet.close();
    // North of the equator, towards the pole star of the time (ringed and named); south of it, towards the south.
    const pole = poleStar(y);
    sky.open({ frame: 'horizon', place: { lon, lat }, time: nightOf(y, lon), fov: 100,
      ...(lat >= 5 && pole.deg < 12 ? { target: String(pole.hip) } : { look: { az: lat >= 0 ? 0 : 180, alt: Math.max(15, Math.min(70, Math.abs(lat))) } }),
      back: { label: L('The world then', 'El mundo entonces'), go: () => { sky.close(); this.openWorld(); } } });
  }

  /** For tests and the smoke run. */
  get info() {
    return { when: this.app.when, flipped: this.flipped, secret: !!this.secret, age: this.age, on: this.on(), open: !!this.bar, playing: !!this.playTimer, mapYear: this.mapYear(), sea: this.sea(), ice: this.iceNow().length, loaded: !!this.world, deep: this.time.deep.prepared, dragging: this.dragging, ago: this.app.when == null ? 0 : agoOf(this.app.when) };
  }
}
