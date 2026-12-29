// Political map through time: world borders from 123,000 BC to today (54 historical snapshots plus
// a present-day map built from the current borders). A timeline
// bar picks the start and end; playing crossfades from snapshot to snapshot, and the "What changed"
// panel lists what appeared, disappeared, grew or shrank.
import { geoArea, geoCentroid, geoContains } from 'd3-geo';
import { mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiLineString, Polygon } from 'geojson';
import { loadJSON, shapesFrom, chunkLines, type Shape, type Line } from '../data/store';
import { oklch } from '../engine/colors';
import { t, lang, fmtNumber, L, dataLang, tx, wikiSearch } from '../app/i18n';
import { h, clear } from '../ui/dom';
import { TimeBar } from '../ui/timebar';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { LayerDef, RenderCtx, InfoRow } from '../layers/types';

interface Snap { year: number; file: string; label_en: string; label_es: string; features: number }
// d / ds: current English / Spanish name (present-day map, where the entity's name is the 2010 one),
// rn: name before an official rename since the previous map.
export interface HP { n?: string; s?: string; p?: string; pr: number; c?: number; d?: string; ds?: string; rn?: string; rns?: string }
export interface HShape extends Shape<HP> { area: number; lp: [number, number] }
export interface Loaded { shapes: HShape[]; borders: Line[]; coast: Line[] }
interface Change { from: number; to: number; appeared: string[]; disappeared: string[]; grew: [string, number][]; shrank: [string, number][]; renamed?: string[][] }

/** The name to show for a polity: today's name on the present-day map, else the historical one. */
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}]/gu, '');
/** The maps' names in the app's languages (v0.115.0): {the map's name: [en, es, pt, fr, de]}, '' or missing where a language
 *  says the same as the English. Their own list, not the shared one of `nm`: "Beaver" here is a people, "China" a dynasty's. */
let mapNames: Record<string, string[]> = {};
const ownName = (n: string) => { const r = mapNames[n]; return r ? r[['en', 'es', 'pt', 'fr', 'de'].indexOf(lang())] || r[0] || n : n; };
const nameOf = (p: HP) => ownName(p.d ?? p.n ?? '');
interface Entity { c: number; first: number; last: number; n: number }

const COLORS = Array.from({ length: 24 }, (_, i) => oklch([0.74, 0.64, 0.82][i % 3], [0.12, 0.14, 0.1][i % 3], (i * 137.508 + 20) % 360));
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const ERAS: { from: number; to: number; en: string; es: string; color: string }[] = [
  { from: -200000, to: -3000, en: 'Prehistory', es: 'Prehistoria', color: '#5b4a8b' },
  { from: -3000, to: 500, en: 'Ancient', es: 'Antigüedad', color: '#8b5a2b' },
  { from: 500, to: 1500, en: 'Middle Ages', es: 'Edad Media', color: '#2b6f8b' },
  { from: 1500, to: 1800, en: 'Early modern', es: 'Edad Moderna', color: '#2b8b5a' },
  { from: 1800, to: 3000, en: 'Modern', es: 'Edad Contemporánea', color: '#8b2b4f' },
];

export class HistoryMode {
  private snaps: Snap[] = [];
  private entities: Record<string, Entity> = {};
  private changes: Change[] = [];
  private loaded = new Map<number, Loaded>();
  private loading = new Map<number, Promise<Loaded>>();
  private bar: TimeBar | null = null;
  private pos = 0; // continuous snapshot index
  private savedStack: string[] = [];
  private savedProjection: string | null = null;
  /** Time detective: a map is shown without the time bar, and its names stay hidden until the answer. */
  private quiz = false;
  private hideNames = false;
  readonly layer: LayerDef;

  constructor(private app: App, private shell: Shell) {
    const self = this;
    this.layer = {
      id: 'history', category: 'political', icon: '🏛️', kind: 'fill', hidden: true,
      name: { en: 'Borders through time', es: 'Fronteras en el tiempo' },
      desc: { en: 'Historical political borders.', es: 'Fronteras políticas históricas.' },
      credit: 'Historical borders: aourednik/historical-basemaps (GPL-3.0)',
      drawFill(rc) { self.draw(rc); },
      labels(rc) { self.labels(rc); },
      legend() {
        return {
          kind: 'html', title: L('Historical borders', 'Fronteras históricas'),
          html: `<div class="lg-row">${L('Each colour is one polity; colours stay the same over time.', 'Cada color es una entidad política; los colores se mantienen en el tiempo.')}</div>
                 <div class="lg-row muted">${L('Older borders are approximate.', 'Las fronteras antiguas son aproximadas.')}</div>`,
        };
      },
    };
    app.register([this.layer]);
  }

  get active() { return this.app.mode === 'history'; }

  private async ensureIndex() {
    if (this.snaps.length) return;
    const [idx, ent, ch, names] = await Promise.all([
      loadJSON<{ snapshots: Snap[] }>('history/index.json'),
      loadJSON<Record<string, Entity>>('history/entities.json'),
      loadJSON<Change[]>('history/changes.json'),
      loadJSON<Record<string, string[]>>('history/names.json').catch(() => ({})),
    ]);
    mapNames = names;
    this.snaps = idx.snapshots;
    this.entities = ent;
    this.changes = ch;
  }

  private load(i: number): Promise<Loaded> {
    const have = this.loaded.get(i);
    if (have) return Promise.resolve(have);
    let p = this.loading.get(i);
    if (!p) {
      p = loadJSON<Topology>(`history/${this.snaps[i].file}`).then((topo) => {
        const shapes = shapesFrom<HP>(topo, 'world').map((s) => {
          const geom = s.feature.geometry;
          // Label point: centroid of the largest polygon part.
          let best: Feature<Polygon> | null = null, bestA = -1;
          if (geom.type === 'MultiPolygon') {
            for (const c of geom.coordinates) { const f: Feature<Polygon> = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: c } }; const a = geoArea(f); if (a > bestA) { bestA = a; best = f; } }
          }
          return { ...s, area: geoArea(s.feature as never), lp: geoCentroid((best ?? s.feature) as never) as [number, number] };
        });
        const obj = topo.objects.world as GeometryCollection;
        const borders = chunkLines(mesh(topo, obj, (a, b) => a !== b && (a.properties as HP)?.n !== (b.properties as HP)?.n) as MultiLineString);
        const coast = chunkLines(mesh(topo, obj, (a, b) => a === b) as MultiLineString);
        const l = { shapes, borders, coast };
        this.loaded.set(i, l);
        if (this.loaded.size > 12) { const first = this.loaded.keys().next().value; if (first !== undefined && Math.abs(first - this.pos) > 3) this.loaded.delete(first); }
        this.app.renderer.requestRender();
        return l;
      });
      this.loading.set(i, p);
      p.finally(() => this.loading.delete(i));
    }
    return p;
  }

  private label(i: number) {
    const s = this.snaps[Math.max(0, Math.min(this.snaps.length - 1, i))];
    return tx({ en: s.label_en, es: s.label_es });
  }

  /** Snapshot shown "mostly" at the current position. */
  private dominant() {
    const i0 = Math.floor(this.pos), f = this.pos - i0;
    return Math.min(this.snaps.length - 1, smooth(0.55, 1, f) > 0.5 ? i0 + 1 : i0);
  }

  private yearFrac(year: number) {
    // Position of a year on the snapshot-index scale (for bands and ticks).
    const ys = this.snaps.map((s) => s.year);
    if (year <= ys[0]) return 0;
    if (year >= ys[ys.length - 1]) return 1;
    let i = 0; while (ys[i + 1] < year) i++;
    return (i + (year - ys[i]) / (ys[i + 1] - ys[i])) / (ys.length - 1);
  }

  /** The years of the maps, oldest first, with their labels. */
  async years(): Promise<{ year: number; en: string; es: string }[]> {
    await this.ensureIndex();
    return this.snaps.map((s) => ({ year: s.year, en: s.label_en, es: s.label_es }));
  }

  /**
   * Time detective: shows the map of one year, with no time bar and no names (until `names`), or puts the map
   * back as it was (`null`). Taps stay with the quiz.
   */
  async quizMap(year: number | null, names = false): Promise<boolean> {
    const app = this.app;
    if (year === null) {
      if (!this.quiz) return true;
      this.quiz = false;
      this.hideNames = false;
      app.renderer.baseMap = true;
      await app.setStack(this.savedStack.length ? this.savedStack : ['political']);
      app.renderer.requestRender();
      return true;
    }
    await this.ensureIndex();
    const i = this.snaps.findIndex((s) => s.year === year);
    if (i < 0 || this.active) return false;
    if (!this.quiz) {
      this.savedStack = app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id);
      this.quiz = true;
      app.renderer.baseMap = false;
      await app.setStack(['history']);
    }
    this.hideNames = !names;
    this.pos = i;
    try { await this.load(i); } catch { return false; }
    app.renderer.requestRender();
    return true;
  }

  /** Opens the timeline (at a year's map when given: Time detective's "See it on the timeline"). */
  async enter(year?: number) {
    if (this.active) return;
    await this.ensureIndex();
    if (this.quiz) await this.quizMap(null);
    const app = this.app;
    this.savedStack = app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id);
    this.savedProjection = app.projection;
    app.mode = 'history';
    document.documentElement.classList.add('mode-time', 'mode-history');
    app.select(null);
    app.renderer.baseMap = false;
    await app.setStack(['history']);
    const n = this.snaps.length;
    const at = year != null ? this.snaps.findIndex((s) => s.year === year) : -1;
    const startIdx = at >= 0 ? at : Math.max(0, this.snaps.findIndex((s) => s.year >= 1000));
    this.pos = startIdx;
    void this.load(startIdx); void this.load(Math.min(n - 1, startIdx + 1));
    this.bar = new TimeBar({
      title: L('Borders through time', 'Fronteras en el tiempo'),
      subtitle: L('{0} maps', '{0} mapas', n),
      steps: n,
      format: (f) => this.label(Math.round(f * (n - 1))),
      bands: ERAS.map((e) => ({ from: this.yearFrac(e.from), to: this.yearFrac(e.to), color: e.color, label: tx(e) })),
      ticks: [-123000, -3000, -500, 1, 1000, 1500, 1800, 1914, this.snaps[this.snaps.length - 1].year].map((y) => ({ at: this.yearFrac(y), label: y < 0 ? (L('{0} BC', '{0} a. C.', -y)) : String(y) })).filter((tk) => tk.at >= 0),
      start: startIdx / (n - 1), end: 1, pos: startIdx / (n - 1),
      rate: 1 / (n - 1) / 1.8,
      onPos: (f) => this.setPos(f * (n - 1)),
      onExit: () => this.exit(),
      onList: () => this.openChanges(),
      listLabel: t('whatChanged'),
    });
    app.root.append(this.bar.el);
    // A card opened here sits above the bar, on a phone (its height is in --hist-bar-h).
    const covered = (this.shell.barInset = this.bar.coveredHeight());
    document.documentElement.style.setProperty('--hist-bar-h', `${Math.round(covered)}px`);
    app.renderer.view.insetBottom = covered;
    app.emit('mode', 'history');
    app.renderer.requestRender();
  }

  /** Opens the timeline at a year's map, or moves it there; ready once that map is drawn. */
  async goTo(year: number) {
    await this.ensureIndex();
    const i = this.snaps.findIndex((s) => s.year === year);
    if (i < 0) return;
    if (this.active && this.bar) {
      const f = i / (this.snaps.length - 1);
      if (this.bar.playing) this.bar.press();
      // An earlier map than where the play starts: it starts there.
      if (f < this.bar.start) this.bar.start = f;
      this.bar.setPos(f, true);
    } else await this.enter(year);
    await this.load(i).catch(() => {});
  }

  /** The lands of some names on a year's map; "*Name" also takes those the map says were under it. */
  landsOf(year: number, names: string[]): HShape[] {
    const l = this.mapOf(year);
    return l ? l.shapes.filter(({ feature: { properties: p } }) => names.some((k) => (k[0] === '*' ? p.n === k.slice(1) || p.s === k.slice(1) : p.n === k))) : [];
  }

  private setPos(p: number) {
    this.pos = p;
    const i0 = Math.floor(p);
    void this.load(i0);
    if (i0 + 1 < this.snaps.length) void this.load(i0 + 1);
    if (i0 + 2 < this.snaps.length) void this.load(i0 + 2);
    this.app.renderer.requestRender();
    if (this.shell.sheet.isOpen('changes')) this.openChanges(true);
  }

  async exit() {
    if (!this.active) return;
    const app = this.app;
    this.bar?.destroy();
    this.bar = null;
    app.renderer.view.insetBottom = this.shell.barInset = 0;
    app.mode = null;
    document.documentElement.classList.remove('mode-time', 'mode-history');
    app.renderer.baseMap = true;
    if (this.shell.sheet.isOpen('changes')) this.shell.sheet.close();
    app.select(null);
    this.shell.card.hide();
    await app.setStack(this.savedStack.length ? this.savedStack : ['political']);
    if (this.savedProjection && this.savedProjection !== app.projection) app.setProjection(this.savedProjection as never);
    app.emit('mode', null);
    app.save();
  }

  private draw(rc: RenderCtx) {
    const i0 = Math.floor(this.pos);
    const blend = smooth(0.55, 1, this.pos - i0);
    const layers: [number, number][] = [[i0, 1]];
    if (blend > 0 && i0 + 1 < this.snaps.length) layers.push([i0 + 1, blend]);
    const base = rc.ctx.globalAlpha;
    for (const [i, a] of layers) {
      const l = this.loaded.get(i);
      if (!l) continue;
      rc.ctx.globalAlpha = base * a;
      this.paintFills(rc, l);
      this.paintLines(rc, l);
    }
    rc.ctx.globalAlpha = base;
  }

  /** A map's polities, each in its colour (land no one held in grey, unless `claimedOnly`). */
  paintFills(rc: RenderCtx, l: Loaded, o: { alpha?: number; claimedOnly?: boolean } = {}) {
    const { ctx, path } = rc;
    const alpha = o.alpha ?? 1;
    const unclaimed = rc.theme.dark ? '#6b7682' : '#d9d2c3';
    const by = new Map<string, HShape[]>();
    for (const s of rc.visibleShapes(l.shapes)) {
      if (o.claimedOnly && !s.feature.properties.n) continue;
      const c = s.feature.properties.c;
      const col = s.feature.properties.n && c !== undefined ? COLORS[c % COLORS.length] : unclaimed;
      let g = by.get(col); if (!g) by.set(col, (g = [])); g.push(s);
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    for (const [col, list] of by) {
      ctx.beginPath();
      for (const s of list) path(s.feature as never);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  }

  /** A map's coasts and borders. */
  paintLines(rc: RenderCtx, l: Loaded, o: { coast?: boolean; width?: number } = {}) {
    const { ctx, path } = rc;
    const k = o.width ?? 1;
    if (o.coast !== false) {
      ctx.beginPath();
      for (const ln of rc.visibleLines(l.coast)) path(ln.geometry);
      ctx.strokeStyle = rc.theme.coast; ctx.lineWidth = 0.7 * k; ctx.stroke();
    }
    ctx.beginPath();
    for (const ln of rc.visibleLines(l.borders)) path(ln.geometry);
    ctx.strokeStyle = rc.theme.border; ctx.lineWidth = 0.9 * k; ctx.stroke();
  }

  private labels(rc: RenderCtx) {
    if (this.hideNames) return;
    const l = this.loaded.get(this.dominant());
    if (l) this.paintLabels(rc, l);
  }

  /** A map's polity names, the big ones first. */
  paintLabels(rc: RenderCtx, l: Loaded, o: { italic?: boolean } = {}) {
    const pxr = rc.view.pxPerRadian;
    for (const s of l.shapes) {
      if (!s.feature.properties.n) continue;
      const n = nameOf(s.feature.properties);
      const px = Math.sqrt(s.area) * pxr;
      if (px < 34) continue;
      const pt = rc.project(s.lp[0], s.lp[1]);
      if (!pt) continue;
      rc.labels.add({
        text: n, x: pt[0], y: pt[1], priority: 500 + Math.min(400, px), size: Math.max(9.5, Math.min(17, 8 + px / 40)),
        weight: 700, caps: px > 160, italic: o.italic, color: rc.theme.label, halo: rc.theme.labelHalo,
      });
    }
  }

  // ---- For the Time machine (then/machine.ts, v0.65.0): one year's map under and over the filters, its cards -------

  /** The years of the border maps, oldest first. */
  async mapYears(): Promise<number[]> { await this.ensureIndex(); return this.snaps.map((s) => s.year); }
  /** A year's map, or null while it loads (it starts loading). */
  mapOf(year: number): Loaded | null {
    const i = this.snaps.findIndex((s) => s.year === year);
    if (i < 0) return null;
    // Out of the mode the Time machine's map is the one to keep (older ones are let go first).
    if (!this.active && !this.quiz) this.pos = i;
    const l = this.loaded.get(i);
    if (!l) void this.load(i).catch(() => {});
    return l ?? null;
  }
  /** Once a year's map is loaded (or cannot be). */
  async mapReady(year: number): Promise<void> {
    const i = this.snaps.findIndex((s) => s.year === year);
    if (i >= 0) await this.load(i).catch(() => {});
  }
  /** The map's label ("1492", "123,000 BC"). */
  mapLabel(year: number): string { const i = this.snaps.findIndex((s) => s.year === year); return i < 0 ? String(year) : this.label(i); }
  /** The polity at a place on a map (null on the sea or land no one held). */
  polityAt(l: Loaded, lon: number, lat: number): HShape | null {
    return l.shapes.find((s) => s.feature.properties.n && geoContains(s.feature as never, [lon, lat])) ?? null;
  }
  /** The polity's name as the map shows it. */
  polityName(s: HShape): string { return nameOf(s.feature.properties); }
  /** Opens a polity's card (`sub`: the map it is from). */
  showPolity(hit: HShape, sub: string, extra: InfoRow[] = []) {
    const p = hit.feature.properties;
    const e = this.entities[p.n!];
    const yl = (y: number) => (y < 0 ? (L('{0} BC', '{0} a. C.', fmtNumber(-y))) : String(y));
    const rows = [
      ...extra,
      ...(p.rn && ownName(p.rn) !== nameOf(p) ? [{ label: L('Formerly', 'Antes'), value: ownName(p.rn), icon: '✏️' }] : []),
      ...(p.s ? [{ label: L('Under', 'Bajo'), value: ownName(p.s), icon: '👑' }] : []),
      // Not "part of" itself: the maps write New Spain both Viceroyalty and Vice Royalty.
      ...(p.p && plain(ownName(p.p)) !== plain(ownName(p.n ?? '')) ? [{ label: L('Part of', 'Parte de'), value: ownName(p.p), icon: '🧩' }] : []),
      ...(e ? [{ label: L('On the maps', 'En los mapas'), value: `${yl(e.first)} – ${yl(e.last)}`, icon: '📅' }] : []),
      { label: L('Approx. area', 'Superficie aprox.'), value: `${fmtNumber(Math.round(hit.area * 6371 * 6371 / 1000) * 1000)} km²`, icon: '📐' },
      { label: L('Border precision', 'Precisión de la frontera'), value: [L('approximate', 'aproximada'), L('moderate', 'moderada'), L('recognised', 'reconocida')][Math.max(0, Math.min(2, (p.pr || 1) - 1))], icon: '📏' },
    ];
    const name = nameOf(p);
    this.shell.card.showCustom('🏛️', name, sub, rows, [{ label: t('wikipedia'), href: wikiSearch(name) }]);
  }

  /** Info about the polity under a tapped point (called by the shell in this mode). */
  tap(lon: number, lat: number): boolean {
    const l = this.loaded.get(this.dominant());
    if (!l) return true;
    const hit = this.polityAt(l, lon, lat);
    if (!hit) { this.shell.card.hide(); return true; }
    this.showPolity(hit, this.label(this.dominant()));
    return true;
  }

  private openChanges(refresh = false) {
    if (!refresh && this.shell.sheet.isOpen('changes')) { this.shell.sheet.close(); return; }
    const di = this.dominant();
    const ch = this.changes.find((c) => c.to === this.snaps[di].year);
    const body = h('div', { class: 'changes' });
    const title = `${t('whatChanged')}: ${this.label(Math.max(0, di - 1))} → ${this.label(di)}`;
    if (!ch) body.append(h('p', { class: 'muted' }, L('This is the first map.', 'Este es el primer mapa.')));
    else {
      // Names as shown on the map they belong to (today's names on the present-day map).
      const shown = (name: string, i: number) => {
        const sh = this.loaded.get(i)?.shapes.find((x) => x.feature.properties.n === name);
        return sh ? nameOf(sh.feature.properties) : ownName(name);
      };
      const section = (label: string, icon: string, items: (string | [string, number])[], at = di) => {
        if (!items.length) return;
        const list = h('div', { class: 'chip-row' });
        for (const it of items) {
          const name = Array.isArray(it) ? it[0] : it;
          const pct = Array.isArray(it) ? ` ${it[1] > 0 ? '+' : ''}${it[1]}%` : '';
          const b = h('button', { type: 'button', class: 'chip' }, `${shown(name, at)}${pct}`);
          b.addEventListener('click', () => this.locate(name));
          list.append(b);
        }
        body.append(h('h3', { class: 'sec-title' }, `${icon} ${label}`), list);
      };
      section(L('Appeared', 'Aparecen'), '🟢', ch.appeared);
      section(L('Disappeared', 'Desaparecen'), '⚫', ch.disappeared, Math.max(0, di - 1));
      section(L('Grew', 'Crecen'), '📈', ch.grew);
      section(L('Shrank', 'Se reducen'), '📉', ch.shrank);
      // A new name that this language does not tell from the old one (Turkey, Türkiye) is no news here.
      const renamed = (ch.renamed ?? []).filter(([from, to]) => ownName(from) !== ownName(to));
      if (renamed.length) {
        const list = h('div', { class: 'chip-row' });
        for (const [from, to] of renamed) {
          const b = h('button', { type: 'button', class: 'chip' }, `${ownName(from)} → ${ownName(to)}`);
          b.addEventListener('click', () => this.locate(from));
          list.append(b);
        }
        body.append(h('h3', { class: 'sec-title' }, `✏️ ${L('Renamed', 'Cambian de nombre')}`), list);
      }
      if (!body.childElementCount) body.append(h('p', { class: 'muted' }, L('No big changes.', 'Sin cambios grandes.')));
    }
    if (refresh) { const el = this.shell.sheet.el.querySelector('.sheet-body'); if (el) { clear(el); el.append(body); } this.shell.sheet.setTitle(title); }
    else this.shell.openPanel('changes', title, body);
  }

  private locate(name: string) {
    const l = this.loaded.get(this.dominant()) ?? this.loaded.get(Math.floor(this.pos));
    const s = l?.shapes.filter((x) => x.feature.properties.n === name).sort((a, b) => b.area - a.area)[0];
    if (!s) return;
    const span = Math.sqrt(s.area) * 57.3;
    this.app.flyTo(s.lp[0], s.lp[1], Math.max(1, Math.min(8, 60 / Math.max(5, span))));
  }
}

export default function register(app: App, shell: Shell) {
  return new HistoryMode(app, shell);
}
