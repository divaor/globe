// Add-ons (v0.58.0): shows a pack's view (format.ts View): a place on the Earth or another world with filters,
// shaded countries, pins and a route; the solar system from above or around a world in 3D; the night sky; the
// galaxy; a step of a pack's story. Tours' stops and quizzes' questions are views.
import { geoCentroid, geoDistance, geoInterpolate } from 'd3-geo';
import type { App } from '../app/app';
import type { Space } from '../space/space';
import type { Around } from '../space/around';
import type { Sky } from '../sky/sky';
import type { TimeTravel } from '../modes';
import type { RenderCtx } from '../layers/types';
import { loadJSON } from '../data/store';
import type { Box } from '../engine/labels';
import type { Addons, Live } from './addons';
import { SPEED_IDS, type LonLat, type View, type WorldId } from './format';
import { ptx } from './text';

export interface ViewHost {
  app: App;
  space: Space;
  around: Around;
  sky: Sky;
  orrery: { show: (jd: number, scale?: 'inner' | 'planets' | 'outer', speed?: number) => void };
  time: TimeTravel;
  addons: Addons;
}

/** What the map draws for the view on screen: shaded countries, pins, a route (on its world). */
interface Deco { world: WorldId; highlight: string[]; color: string; pins: { at: LonLat; label: string; icon?: string }[]; route: LonLat[] }

/** A star's Hipparcos number by its name ("Sirius" → "32349"). */
let starNames: Promise<Map<string, string>> | null = null;
async function starHip(name: string): Promise<string | null> {
  starNames ??= loadJSON<{ names: Record<string, [string, string, string, string]> }>('sky/stars.json').then((s) => {
    const m = new Map<string, string>();
    for (const [hip, n] of Object.entries(s.names)) for (const x of n.slice(0, 3)) if (x) m.set(x.toLowerCase(), hip);
    return m;
  }).catch(() => new Map());
  return (await starNames).get(name.trim().toLowerCase()) ?? null;
}

const jdOf = (date: string) => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, (m || 1) - 1, d || 1) / 86400000 + 2440587.5; };

/** A pin's name, cut in two at the space nearest its middle (after a colon or a comma if there is one near) when long. */
function twoLines(label: string): [string, string?] {
  if (label.length <= 26) return [label];
  const mid = label.length / 2;
  let best = -1, cost = Infinity;
  for (let i = label.indexOf(' '); i > 0; i = label.indexOf(' ', i + 1)) {
    const c = Math.abs(i - mid) - (/[:,·]/.test(label[i - 1]) ? 8 : 0);
    if (c < cost) { cost = c; best = i; }
  }
  return best > 0 ? [label.slice(0, best), label.slice(best + 1)] : [label];
}

export class ViewShow {
  private deco: Deco | null = null;
  private savedStack: string[] | null = null;
  private storyOn = false;
  /** A view in 3D (`space`) is on: its lock and its running time are to be let go after it. */
  private spaceOn = false;
  private leaveSpace() { this.spaceOn = false; this.h.around.now(); this.h.around.setLock('free'); }

  constructor(private h: ViewHost) {
    h.app.renderer.overlays.add((rc) => this.draw(rc));
  }

  /** The world on screen. */
  world(): WorldId { return (this.h.space.active ? this.h.space.surface.id ?? 'earth' : 'earth') as WorldId; }

  /** Before a tour or quiz: the filters on the map, to put back after. */
  begin() { this.savedStack ??= this.h.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id); }

  /** After it: back on the Earth with the filters as they were. */
  async end() {
    const { app, space, sky } = this.h;
    this.deco = null;
    this.h.addons.worldFilters?.(null, []);
    if (this.storyOn) { this.h.addons.storyStep?.end(); this.storyOn = false; }
    if (this.spaceOn) this.leaveSpace();
    space.closeOverlays();
    if (sky.isOpen) sky.close();
    if (space.active) await space.exit();
    if (app.mode) await this.h.time.modes.find((m) => m.id === app.mode)?.exit();
    const saved = this.savedStack;
    this.savedStack = null;
    if (saved) await app.setStack(saved.length ? saved : ['political']);
    app.renderer.requestRender();
  }

  /** Layer ids for a view's filters: the pack's own by their id, the app's as they are. */
  private layers(live: Live, ids: string[]) {
    return ids.map((id) => (live.pack.filters?.some((f) => f.id === id && (f.world ?? 'earth') === 'earth') ? this.h.addons.layerId(live, id) : id))
      .filter((id) => this.h.app.registry.has(id));
  }

  /** Shows a view; `ms` is how long the camera's flight takes. Resolves once there. */
  async show(live: Live, v: View, o: { ms?: number; quiz?: boolean } = {}) {
    const { app, space, around, sky, orrery, addons } = this.h;
    const ms = o.ms ?? 2200;
    const pl = v.place ? live.places.get(v.place) : null;
    const at = v.at ?? pl?.at;
    const zoom = v.zoom ?? pl?.zoom;
    const world = (v.world ?? pl?.world ?? 'earth') as WorldId;
    const full = !!(v.sky || v.galaxy || v.solar);
    if (!full) space.closeOverlays();
    if (!v.sky && sky.isOpen) sky.close();
    if (!v.story && this.storyOn) { addons.storyStep?.end(); this.storyOn = false; }
    // Out of a view in 3D: time back to now and the camera free, or the next place's flight would stay locked out there.
    if (!v.space && this.spaceOn) this.leaveSpace();
    this.deco = null;
    if (v.sky) {
      if (space.active) await space.exit();
      if (app.mode) await this.h.time.modes.find((m) => m.id === app.mode)?.exit();
      const s = v.sky;
      const target = s.star ? (await starHip(s.star)) ?? undefined : s.target;
      await sky.show({
        fov: s.fov ?? (target ? undefined : 90), frame: s.frame ?? (s.place ? 'horizon' : 'celestial'),
        place: s.place ? { lon: s.place[0], lat: s.place[1] } : undefined, time: s.time,
        target, center: s.ra != null && s.dec != null ? { ra: s.ra, dec: s.dec } : undefined,
        focus: s.focus ?? null, bare: s.bare,
      });
      return;
    }
    if (v.galaxy && space.openGalaxy) {
      if (space.active) await space.exit();
      space.openGalaxy(v.galaxy);
      return;
    }
    if (v.solar) {
      orrery.show(v.solar.date ? jdOf(v.solar.date) : Date.now() / 86400000 + 2440587.5, v.solar.scale ?? 'planets', v.solar.speed);
      return;
    }
    if (v.space) {
      // Around a world in 3D: from the Sun following a planet, or riding along, locked to the orbit, or by its planet.
      const s = v.space;
      const body = (s.follow ? 'sun' : s.body ?? (world !== 'earth' ? world : 'earth')) as WorldId;
      if (body === 'earth') { if (space.active) await space.exit(); } else await space.enter(body, { bare: true });
      addons.record(live, { kind: 'world', id: body });
      this.spaceOn = true;
      if (s.follow) around.setLock('follow', s.follow);
      else around.setLock(s.lock ?? 'ride');
      const idx = s.speed ? SPEED_IDS.indexOf(s.speed) : -1;
      if (idx >= 0) around.play(idx); else around.pause();
      const view = app.renderer.view;
      const z = s.zoom ?? (s.follow ? around.rideZoom(2) : s.lock === 'orbit' || s.lock === 'planet' ? Math.max(view.minZoom, Math.min(0.22, around.info.fitMoons * 1.15)) : around.rideZoom(4));
      setTimeout(() => view.flyTo({ zoom: z }, 1400), 900);
      return;
    }
    if (world !== 'earth') {
      await space.enter(world, { map: v.map ?? 'photo', camera: at ? { lon: at[0], lat: at[1], zoom: zoom ?? 3 } : undefined, bare: v.bare ?? o.quiz });
      addons.record(live, { kind: 'world', id: world });
      addons.worldFilters?.(live, v.filters ?? []);
      this.decorate(live, v, world);
      return;
    }
    addons.worldFilters?.(null, []);
    if (space.active) await space.exit();
    if (v.story) {
      try { await addons.storyStep?.show(live, v.story.id, (v.story.step ?? 1) - 1); this.storyOn = !!addons.storyStep; } catch { /* the story could not be shown */ }
    } else if (app.mode) await this.h.time.modes.find((m) => m.id === app.mode)?.exit();
    if (v.filters && !v.story) await app.setStack(this.layers(live, v.filters).length ? this.layers(live, v.filters) : ['political']);
    this.decorate(live, v, 'earth');
    if (at) app.renderer.view.flyTo({ lon: at[0], lat: at[1], zoom: zoom ?? Math.max(2, app.renderer.view.zoom) }, ms);
    else if (v.highlight?.length === 1) app.flyToCountry(v.highlight[0], false);
    app.renderer.requestRender();
  }

  private decorate(live: Live, v: View, world: WorldId) {
    const point = (x: LonLat | string): LonLat | null => (typeof x === 'string' ? live.places.get(x)?.at ?? null : x);
    const pins: Deco['pins'] = [];
    for (const p of v.pins ?? []) {
      if (typeof p !== 'string') pins.push({ at: p.at, label: ptx(p.label), icon: p.icon });
      else { const pl = live.places.get(p); if (pl) pins.push({ at: pl.at, label: ptx(pl.name), icon: pl.icon }); }
    }
    const route = (v.route ?? []).map(point).filter((x): x is LonLat => !!x);
    if (!pins.length && route.length < 2 && !v.highlight?.length) return;
    this.deco = { world, highlight: v.highlight ?? [], color: v.color ?? live.pack.color ?? '#be4bdb', pins, route };
  }

  /**
   * The places of a clue-by-clue question so far (v0.101.0): numbered pins (with names once answered), the line between
   * them, and the camera where all of them are in sight; when they are too far apart for that, on the newest.
   */
  async clues(live: Live, world: WorldId, pts: { at: LonLat; label: string }[], o: { route?: boolean; ms?: number } = {}) {
    if (!pts.length) return;
    const ats = pts.map((p) => p.at), last = ats[ats.length - 1];
    const mid = ats.length > 1 ? geoCentroid({ type: 'MultiPoint', coordinates: ats }) as LonLat : last;
    const far = Math.max(...ats.map((p) => geoDistance(mid, p)));
    const wide = far > 1.2 || !Number.isFinite(mid[0]), deg = (far * 360) / Math.PI;
    // All of them in the free part of the map, with room for their names; one place alone, with its country around it.
    const zoom = wide ? 1 : ats.length === 1 ? 5 : Math.max(1, Math.min(400, this.h.app.renderer.view.fitZoom(deg, deg, 0.72)));
    await this.show(live, { world, at: wide ? last : mid, zoom, pins: pts, route: o.route !== false && ats.length > 1 ? ats : undefined }, { quiz: true, ms: o.ms ?? 1400 });
  }

  /** A pin of a quiz (the place asked, a tap, the answer), drawn with the view's. */
  pins: { at: LonLat; label: string; color: string }[] = [];
  line: [LonLat, LonLat] | null = null;
  clear() { this.pins = []; this.line = null; this.deco = null; this.h.app.renderer.requestRender(); }

  private draw(rc: RenderCtx) {
    const d = this.deco;
    const here = this.world();
    const { ctx } = rc;
    // The names keep off every pin, not only their own.
    this.boxes = [...(d && d.world === here ? d.pins : []), ...(here === this.pinWorld ? this.pins : [])].map((x) => rc.project(x.at[0], x.at[1])).filter((x): x is [number, number] => !!x).map((x) => [x[0] - 11, x[1] - 11, x[0] + 11, x[1] + 11]);
    if (d && d.world === here) {
      if (d.highlight.length && here === 'earth') rc.fillCountries(d.highlight, `${d.color}88`);
      if (d.route.length >= 2) {
        ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = d.color; ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 3;
        ctx.beginPath();
        for (let i = 1; i < d.route.length; i++) {
          const along = geoInterpolate(d.route[i - 1], d.route[i]);
          let open = false;
          for (let k = 0; k <= 32; k++) {
            const p = rc.project(...along(k / 32));
            if (!p) { open = false; continue; }
            if (open) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); open = true; }
          }
        }
        ctx.stroke(); ctx.restore();
      }
      for (const p of d.pins) this.pin(rc, p.at, p.label, d.color, p.icon);
    }
    if (this.line && here === this.lineWorld) {
      const along = geoInterpolate(this.line[0], this.line[1]);
      ctx.save(); ctx.setLineDash([7, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 3;
      ctx.beginPath();
      let open = false;
      for (let k = 0; k <= 48; k++) {
        const p = rc.project(...along(k / 48));
        if (!p) { open = false; continue; }
        if (open) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); open = true; }
      }
      ctx.stroke(); ctx.restore();
    }
    if (here === this.pinWorld) for (const p of this.pins) this.pin(rc, p.at, p.label, p.color);
  }
  /** The world the quiz's pins and line are on. */
  pinWorld: WorldId = 'earth';
  lineWorld: WorldId = 'earth';

  private boxes: Box[] = [];
  private pin(rc: RenderCtx, at: LonLat, label: string, color: string, emoji?: string) {
    const p = rc.project(at[0], at[1]);
    if (!p) return;
    const { ctx } = rc;
    if (emoji) {
      ctx.save(); ctx.font = '22px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4; ctx.fillText(emoji, p[0], p[1]); ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    // Beside the pin on the side with room, a long name on two lines (v0.101.0: it ran off a phone's screen).
    const [text, sub] = twoLines(label);
    if (text) rc.labels.add({ text, ...(sub ? { sub, subSize: 13, subColor: '#fff' } : {}), x: p[0], y: p[1], gap: 13, avoid: this.boxes, own: this.boxes.find((b) => b[0] === p[0] - 11 && b[1] === p[1] - 11), priority: 3000, size: 13, weight: 800, color: '#fff', halo: 'rgba(0,0,0,0.85)' });
  }
}
