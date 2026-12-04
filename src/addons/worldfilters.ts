// Add-ons (v0.58.0): the packs' filters on other worlds (`"world": "mars"`). Each world's bar lists its own under
// "Custom filters", each a switch marked Custom; those switched on are drawn on the world with what it shows (pins with
// icons and names, areas filled, lines), and a tap opens the same cards as on the Earth (filters.ts draws them all).
// Not in a quiz (`bare`) nor under a story (`quiet`). Which are on is kept on this device; a guided tour shows exactly
// those of its stop instead (addons.worldFilters), until the reader leaves the worlds or switches one.
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Space } from '../space/space';
import type { Addons, Live } from './addons';
import type { Filter } from './format';
import type { LayerInstance, LayerTapUi, RenderCtx } from '../layers/types';
import { buildFilter, cameraFor, type Built } from './filters';
import { customTag } from './tag';
import { ptx } from './text';
import { L } from '../app/i18n';
import { h } from '../ui/dom';

/** A world filter of a pack that is on: what draws it, and its instance (its crowd of pins, whether its shapes are in). */
interface Shown { key: string; world: string; live: Live; f: Filter; built: Built; inst: LayerInstance; loading?: boolean }

const KEY = 'atlas-addons:world-filters:v1';
const keyOf = (pack: string, id: string) => `${pack}:${id}`;

export class WorldFilters {
  /** The filters the reader switched on (pack:id), on every world. */
  private on = new Set<string>();
  /** A tour's stop: exactly these are shown, whatever the reader had on. */
  private forced: Set<string> | null = null;
  private all = new Map<string, Shown>();

  constructor(private addons: Addons, private app: App, private shell: Shell, private space: Space) {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(v)) this.on = new Set(v.filter((x) => typeof x === 'string')); } catch { /* none kept */ }
    space.surface.extras.push({ overlay: (rc) => this.overlay(rc), labels: (rc) => this.labels(rc) });
    space.taps.push((lon, lat, x, y) => this.tap(lon, lat, x, y));
    space.barRows.push((world) => this.row(world));
    // Back on the Earth, the reader's own choice comes back.
    app.on('world', (id) => { if (!id) this.forced = null; });
    addons.onChange(() => this.sync());
    addons.worldFilters = (live, ids) => this.show(live, ids);
    this.sync();
  }

  /** The packs' world filters, made again for a pack that changed (or came on, or went). */
  private sync() {
    const want = new Map<string, { live: Live; f: Filter }>();
    for (const live of this.addons.packs()) for (const f of live.pack.filters ?? []) if (f.world && f.world !== 'earth' && f.type !== 'countries') want.set(keyOf(live.id, f.id), { live, f });
    for (const k of [...this.all.keys()]) if (!want.has(k)) this.all.delete(k);
    for (const [key, w] of want) {
      if (this.all.get(key)?.live === w.live) continue;
      const built = buildFilter(this.addons, this.app, w.live, w.f);
      if (!built) continue;
      const def = built.def;
      this.all.set(key, { key, world: w.f.world!, live: w.live, f: w.f, built, inst: { def, opacity: def.defaultOpacity ?? 1, options: {}, ready: !def.load, state: {} } });
    }
    this.space.refreshBar();
    this.app.renderer.requestRender();
  }

  private isOn(key: string) { return this.forced ? this.forced.has(key) : this.on.has(key); }
  private save() { try { localStorage.setItem(KEY, JSON.stringify([...this.on])); } catch { /* private mode */ } }

  /** Those on the world shown, switched on. */
  private here(): Shown[] {
    const w = this.space.surface.id;
    return w ? [...this.all.values()].filter((s) => s.world === w && this.isOn(s.key)) : [];
  }

  /** The shapes of a filter read (once), then drawn. */
  private load(s: Shown) {
    if (s.loading || s.inst.ready || !s.built.def.load) return;
    s.loading = true;
    const app = this.app;
    void s.built.def.load({ data: app.data, gl: app.renderer.gl, lang: () => app.lang, requestRender: () => app.renderer.requestRender(), when: () => app.renderer.whenShown }, s.inst)
      .then(() => { s.inst.ready = true; }, (e) => { console.warn('add-on filter', s.key, e); s.inst.error = String((e as Error)?.message ?? e); })
      .finally(() => { s.loading = false; app.renderer.requestRender(); });
  }

  private overlay(rc: RenderCtx) {
    for (const s of this.here()) {
      if (!s.inst.ready) { this.load(s); continue; }
      const def = s.built.def;
      rc.ctx.save();
      rc.ctx.globalAlpha = s.inst.opacity;
      def.drawFill?.(rc, s.inst);
      rc.ctx.restore();
      rc.ctx.save();
      def.drawOverlay?.(rc, s.inst);
      rc.ctx.restore();
    }
  }

  private labels(rc: RenderCtx) {
    for (const s of this.here()) if (s.inst.ready) s.built.def.labels?.(rc, s.inst);
  }

  private tap(lon: number, lat: number, x: number, y: number): boolean {
    const ui: LayerTapUi = {
      card: (...a) => this.shell.card.showCustom(...a),
      project: (lo, la) => this.app.renderer.view.project(lo, la), x, y,
    };
    for (const s of this.here().reverse()) if (s.inst.ready && s.built.def.tap?.(lon, lat, s.inst, ui)) return true;
    return false;
  }

  /** The world bar's row: "Custom filters" and a switch for each of this world's. */
  private row(world: string): HTMLElement | null {
    const list = [...this.all.values()].filter((s) => s.world === world);
    if (!list.length) return null;
    const chips = list.map((s) => {
      const on = this.isOn(s.key);
      const name = ptx(s.f.name);
      const b = h('button', { type: 'button', class: `chip${on ? ' on' : ''}`, 'aria-pressed': String(on), 'data-addon-filter': s.key, title: ptx(s.f.desc) || name },
        h('span', { 'aria-hidden': 'true' }, s.built.def.icon), name, customTag(this.addons.name(s.live)));
      b.addEventListener('click', () => this.toggle(s));
      return b;
    });
    return h('div', { class: 'wd-custom' }, h('div', { class: 'wd-custom-title' }, L('Custom filters', 'Filtros personalizados')), h('div', { class: 'chip-row' }, chips));
  }

  /** A tour's choice becomes the reader's own, for that world, before a switch changes it. */
  private takeOver(world: string) {
    if (!this.forced) return;
    for (const s of this.all.values()) if (s.world === world) { if (this.forced.has(s.key)) this.on.add(s.key); else this.on.delete(s.key); }
    this.forced = null;
  }

  private toggle(s: Shown) {
    this.takeOver(s.world);
    if (this.on.has(s.key)) this.on.delete(s.key); else this.on.add(s.key);
    this.save();
    this.space.refreshBar();
    this.app.renderer.requestRender();
  }

  /** Exactly these filters of a pack on the world shown, or none (a guided tour's stop). */
  show(live: Live | null, ids: string[]) {
    this.forced = new Set(live ? ids.map((id) => keyOf(live.id, id)) : []);
    this.space.refreshBar();
    this.app.renderer.requestRender();
  }

  /** From the pack's page: its world, with the filter on and its pins in view. */
  async open(live: Live, f: Filter) {
    const world = f.world!;
    const key = keyOf(live.id, f.id);
    this.takeOver(world);
    this.on.add(key);
    this.save();
    if (!this.all.has(key)) this.sync();
    const pts = (await this.all.get(key)?.built.frame().catch(() => [])) ?? [];
    const cam = cameraFor(pts);
    if (this.space.active && this.space.surface.id === world) {
      if (cam) this.app.renderer.view.flyTo(cam);
      this.space.refreshBar();
      this.app.renderer.requestRender();
    } else await this.space.enter(world, cam ? { camera: cam } : {});
  }
}
