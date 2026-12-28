// Add-ons (v0.58.0): the packs' stories in Time travel, in a Custom stories collection played by the stories' own
// engine (modes/stories.ts). A pack's story is turned into the engine's shapes in the browser: its sides and areas
// (countries merged from the app's own map, GeoJSON, circles, polygons), routes, events and items as markers with
// cards, pictures and sounds from the pack's media. #addon-story=<pack>.<story>&step=<n> opens one.
import { geoArea, geoCircle } from 'd3-geo';
import { merge } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Position } from 'geojson';
import { h } from '../ui/dom';
import { L, lang, fmtNumber } from '../app/i18n';
import { loadJSON, bboxOf, type Shape } from '../data/store';
import { StoryMode, fmtYears, seaSafe, type Conflict, type Step, type Item, type Cat, type Move, type Side, type Quote } from '../modes/stories';
import type { TimeTravel } from '../modes';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Addons, Live } from './addons';
import type { Area, LonLat, MediaRef, Story, StoryStep, Text as PackText, WorldId } from './format';
import { ptx, pboth, byGroup } from './text';
import { customTag, groupHead } from './tag';
import { packFold } from '../ui/fold';

type Text = { en: string; es: string };
type Rings = Position[][];

/** The collection's mode id (app.mode while a pack's story plays). */
const KIND = 'addons';
/** The events of a step are markers with cards, in this category. */
const EVENT = '__event';

/** A text that follows the reader's language as it changes (read each time the engine shows it). */
const live = (f: () => string): Text => ({ get en() { return f(); }, get es() { return f(); } });
const T = (t: PackText | null | undefined): Text => live(() => ptx(t));

/** A date's time as the engine counts it: the astronomical year and its fraction ("-500", 500 BC, is -499). */
function timeOf(d: string | undefined): number {
  const m = /^(-?\d+)(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d ?? '');
  if (!m) return 0;
  const y = Number(m[1]), mo = Number(m[2] ?? 0), day = Number(m[3] ?? 0);
  return (y < 0 ? y + 1 : y) + (mo ? (mo - 1) / 12 : 0) + (day ? (day - 1) / 365.25 : 0);
}

// ---- areas

const HEMISPHERE = 2 * Math.PI;
/** d3 draws on the sphere: an outer ring goes clockwise (under half the globe), a hole the other way. Each ring is
 * turned so, whichever way the pack wrote it (GeoJSON files go the other way round). */
function d3Rings(poly: Rings): Rings {
  return poly.map((r, i) => ((i === 0) === geoArea({ type: 'Polygon', coordinates: [r] }) > HEMISPHERE ? r.slice().reverse() : r));
}
/**
 * A ring of finite [lon, lat] points, closed; null when it has fewer than three corners. Long edges get points every
 * degree, so they follow the map's lines as the pack drew them (a box's top along its parallel), not a great circle.
 */
function ring(pts: unknown): Position[] | null {
  if (!Array.isArray(pts)) return null;
  const r = pts.filter((p): p is Position => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]]);
  if (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1])) r.push(r[0]);
  if (r.length < 4) return null;
  const out: Position[] = [r[0]];
  for (let i = 1; i < r.length; i++) {
    const [x0, y0] = r[i - 1], [x1, y1] = r[i];
    // (Across the 180° meridian the short way.)
    const dx = ((x1 - x0 + 540) % 360) - 180, dy = y1 - y0;
    const n = Math.min(360, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let k = 1; k < n; k++) { const x = x0 + (dx * k) / n; out.push([x > 180 ? x - 360 : x < -180 ? x + 360 : x, y0 + (dy * k) / n]); }
    out.push(r[i]);
  }
  return out;
}
function polysOf(g: unknown, out: Rings[]) {
  if (!g || typeof g !== 'object') return;
  const o = g as { type?: string; features?: unknown[]; geometry?: unknown; geometries?: unknown[]; coordinates?: unknown };
  const poly = (c: unknown) => { const rs = Array.isArray(c) ? c.map(ring) : []; if (rs[0]) out.push(rs.filter((r): r is Position[] => !!r)); };
  switch (o.type) {
    case 'FeatureCollection': for (const f of o.features ?? []) polysOf(f, out); break;
    case 'Feature': polysOf(o.geometry, out); break;
    case 'GeometryCollection': for (const x of o.geometries ?? []) polysOf(x, out); break;
    case 'Polygon': poly(o.coordinates); break;
    case 'MultiPolygon': if (Array.isArray(o.coordinates)) o.coordinates.forEach(poly); break;
  }
}

/** Countries of today merged into one shape (no borders inside it), from the app's own map. */
async function countryPolys(ids: string[]): Promise<Rings[]> {
  const topo = await loadJSON<Topology>('base/countries-50m.json');
  const want = new Set(ids.map((x) => x.toUpperCase()));
  const geoms = (topo.objects.countries as GeometryCollection).geometries.filter((g) => want.has(String(g.id)));
  if (!geoms.length) return [];
  return (merge(topo, geoms as never) as MultiPolygon).coordinates;
}

/** A pack's GeoJSON: inline, or a file of the pack (or on the web; throws when it cannot be read). */
async function geojsonPolys(lv: Live, g: unknown): Promise<Rings[]> {
  let data = g;
  if (typeof g === 'string') {
    const url = lv.media.url(g, 0);
    if (!url) return [];
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) throw new Error(`${g}: HTTP ${r.status}`);
    data = await r.json();
  }
  const out: Rings[] = [];
  polysOf(data, out);
  return out;
}

/** A circle of `km` around a point (under 10,000 km: a bigger one would cover more than half the globe). */
function circlePoly(c: { at: LonLat; km: number }): Rings {
  const deg = (Math.min(Math.max(c.km, 1), 9900) / 6371.0088) * (180 / Math.PI);
  return geoCircle().center(c.at).radius(deg).precision(deg > 5 ? 1 : 0.25)().coordinates;
}

/** An area's polygons, each wound for d3; a list joins its parts (drawn as one shape: overlaps fill once). */
async function areaPolys(lv: Live, a: Area): Promise<Rings[]> {
  if (typeof a === 'string') return countryPolys([a]);
  if (Array.isArray(a)) return (await Promise.all(a.map((x) => areaPolys(lv, x)))).flat();
  if (!a || typeof a !== 'object') return [];
  const out: Rings[] = [];
  if (a.countries?.length) out.push(...(await countryPolys(a.countries)));
  if (a.geojson != null) out.push(...(await geojsonPolys(lv, a.geojson)));
  if (a.circle?.at && Number.isFinite(a.circle.km)) out.push(circlePoly(a.circle));
  if (a.poly) { const r = ring(a.poly); if (r) out.push([r]); }
  return out;
}

/** An area as the engine draws it (`id`: its index); null when empty, undefined when a file could not be read. */
async function areaShape(lv: Live, a: Area, id: number): Promise<Shape | null | undefined> {
  try {
    const polys = (await areaPolys(lv, a)).map(d3Rings).filter((p) => p.length);
    if (!polys.length) return null;
    const feature: Feature<MultiPolygon, Record<string, unknown>> = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: polys } };
    return { id: String(id), feature, bbox: bboxOf(feature) };
  } catch (e) { console.warn('add-on story area', e); return undefined; }
}

// ---- a pack's story as the engine plays it

interface Made { c: Conflict; areas: Area[] }

function convert(app: App, addons: Addons, lv: Live, s: Story): Made {
  const p = lv.pack;
  const packColor = p.color ?? '#7048e8';
  const img = (ref: MediaRef | undefined, w = 480) => lv.media.url(ref, w) ?? undefined;
  const credit = (ref: MediaRef | undefined) => (ref != null ? lv.media.credit(ref) || undefined : undefined);
  const placeName = (id?: string) => { const pl = id ? lv.places.get(id) : undefined; return pl ? T(pl.name) : undefined; };
  const countryName = (iso?: string) => (iso && app.data.meta[iso] ? live(() => app.data.name(iso, lang())) : undefined);
  const cats: Cat[] = (p.categories ?? []).map((k) => ({ id: k.id, name: T(k.name), icon: k.icon ?? '•', color: k.color ?? packColor }));
  cats.push({ id: EVENT, name: live(() => L('Events', 'Acontecimientos')), icon: '📜', color: '#8d96a3' });
  const sides: Side[] = (s.sides ?? []).map((d) => ({ id: d.id, name: T(d.name), color: d.color }));
  const sideIds = new Set(sides.map((d) => d.id));

  // Items: one marker each, from the first step that shows it.
  const items: Item[] = [];
  const itemIdx = new Map<string, number>();
  const itemOf = (id: string, first: number): number | null => {
    const known = itemIdx.get(id);
    if (known != null) return known;
    const it = lv.items.get(id);
    const w = it ? addons.where(lv, it) : null;
    if (!it || !w) return null;
    const cat = it.cat ? lv.cats.get(it.cat) : undefined;
    const by = addons.byName(lv, it);
    const quote: Quote | undefined = it.quote ? { get text() { return ptx(it.quote); }, get lang() { return lang(); } } : undefined;
    items.push({
      id: it.id, name: T(it.name), at: w.at, world: w.world === 'earth' ? undefined : w.world,
      cat: it.cat ?? '', icon: it.icon ?? cat?.icon ?? '📍', date: it.date ?? '', end: it.end, t: timeOf(it.date ?? s.steps[first]?.date),
      place: placeName(it.place) ?? countryName(it.country), text: T(it.text), details: it.details ? T(it.details) : undefined,
      by: by ? live(() => addons.byName(lv, it) ?? '') : undefined, quote,
      facts: it.facts ? Object.entries(it.facts).map(([k, v]) => ({ label: { en: k, es: k }, value: live(() => (typeof v === 'number' ? fmtNumber(v) : v)) })) : undefined,
      // (A Wikipedia article's title is the one of its own Wikipedia: English, or Spanish.)
      wiki: it.wiki ? pboth(it.wiki) : undefined,
      thumb: img(it.img), credit: credit(it.img), link: it.link, audio: lv.media.clip(it.audio) ?? undefined,
      first,
    });
    itemIdx.set(id, items.length - 1);
    return items.length - 1;
  };

  // Areas: each different one once; a step's control is its index (a side not given keeps its last area).
  const areas: Area[] = [];
  const areaIdx = new Map<string, number>();
  const areaOf = (a: Area) => {
    const key = JSON.stringify(a);
    let k = areaIdx.get(key);
    if (k == null) { k = areas.length; areas.push(a); areaIdx.set(key, k); }
    return k;
  };
  const control: Record<string, number | null> = Object.fromEntries(sides.map((d) => [d.id, null]));

  const worldOf = (st: StoryStep): WorldId => st.world ?? (st.place && !st.at ? lv.places.get(st.place)?.world : undefined) ?? s.world ?? 'earth';
  const zoomFor = (w: WorldId) => (w === 'earth' ? 4 : 2.5);
  let lastWorld: WorldId = s.world ?? 'earth';
  let lastCam: { lon: number; lat: number; zoom: number } | null = null;
  const steps: Step[] = s.steps.map((st, i) => {
    const world = worldOf(st);
    // The camera: the step's own (a place, or a point), a new zoom where it is, or the whole world it moves to.
    let camera: Step['camera'];
    const w = st.at || st.place ? addons.where(lv, { at: st.at, place: st.place, world, zoom: st.zoom }) : null;
    if (w) camera = { lon: w.at[0], lat: w.at[1], zoom: w.zoom ?? zoomFor(world) };
    else if (st.zoom && lastCam && world === lastWorld) camera = { ...lastCam, zoom: st.zoom };
    else if (world !== lastWorld) camera = { lon: 0, lat: world === 'earth' ? 20 : 0, zoom: 1.1 };
    if (camera) lastCam = camera;
    lastWorld = world;
    for (const [side, a] of Object.entries(st.areas ?? {})) if (sideIds.has(side)) control[side] = a == null ? null : areaOf(a);
    const moves: Move[] = (st.moves ?? []).flatMap((m) => {
      const path = m.path.map((x) => (typeof x === 'string' ? lv.places.get(x)?.at : x)).filter((x): x is LonLat => !!x);
      if (path.length < 2) return [];
      const side = m.side && sideIds.has(m.side) ? m.side : '';
      return [{ side, path, by: m.by, icon: m.icon, label: m.label != null ? T(m.label) : undefined, color: m.color ?? (side ? undefined : packColor) }];
    });
    const show = (st.show ?? []).map((id) => itemOf(id, i)).filter((k): k is number => k != null);
    // Events: markers with cards, like items (in their own category).
    for (const ev of st.events ?? []) {
      const pl = ev.place ? lv.places.get(ev.place) : undefined;
      const at = ev.at ?? pl?.at;
      if (!at) continue;
      const ew = pl?.world ?? world;
      items.push({
        name: T(ev.title), at, world: ew === 'earth' ? undefined : ew, cat: EVENT, icon: ev.icon ?? '📜',
        date: ev.date ?? st.date, t: timeOf(ev.date ?? st.date), place: placeName(ev.place), text: T(ev.text),
        thumb: img(ev.img), credit: credit(ev.img), audio: lv.media.clip(ev.audio) ?? undefined, first: i,
      });
      show.push(items.length - 1);
    }
    const audio = lv.media.clip(st.audio) ?? undefined;
    const audioMedia = lv.media.resolve(st.audio);
    return {
      date: st.date, t: timeOf(st.date), title: T(st.title), text: T(st.text), details: st.details != null ? T(st.details) : undefined,
      // (Areas are on the Earth: a step on another world has none, and the next one on the Earth has them again.)
      control: world === 'earth' ? { ...control } : Object.fromEntries(sides.map((d) => [d.id, null])),
      camera, moves: moves.length ? moves : undefined, show: show.length ? show : undefined,
      world: world === 'earth' ? undefined : world,
      img: st.img != null && img(st.img, 800) ? { src: img(st.img, 800)!, credit: credit(st.img), alt: ptx(lv.media.resolve(st.img)?.alt) } : undefined,
      audio, audioTitle: audio && audioMedia?.title ? T(audioMedia.title) : undefined,
    };
  });

  // The first camera: the story's, else the first step's, else the first thing it shows, else the whole globe.
  const first0 = steps[0];
  const pt = first0.show?.length ? items[first0.show[0]].at : first0.moves?.[0]?.path[0];
  const camera = s.at ? { lon: s.at[0], lat: s.at[1], zoom: s.zoom ?? 2 } : first0.camera ?? (pt ? { lon: pt[0], lat: pt[1], zoom: 3 } : { lon: 10, lat: 25, zoom: 1.1 });
  const name = ptx(p.name);
  return {
    c: {
      id: `${lv.id}.${s.id}`, name: T(s.name), icon: s.icon ?? p.icon ?? '🧩', era: KIND, region: T(p.name), summary: T(s.summary),
      start: s.start, end: s.end, t0: timeOf(s.start), t1: timeOf(s.end), camera, sides, outcome: T(null),
      sources: p.homepage ? [{ title: p.author ? `${name} (${p.author})` : name, url: p.homepage }] : [],
      steps, kind: KIND, items: items.length ? items : undefined, cats, trail: s.trail === true ? true : undefined,
    },
    areas,
  };
}

// ---- the collection

export function addonStories(app: App, shell: Shell, time: TimeTravel, addons: Addons, shared: URLSearchParams) {
  const mode = new StoryMode(app, shell, KIND);
  /** The pack and story of each story played, and what it has recorded (once per reading). */
  const played = new WeakMap<Conflict, { lv: Live; story: Story; done: boolean; worlds: Set<string> }>();
  const areaCache = new WeakMap<Story, Promise<(Shape | null | undefined)[]>>();
  const withStories = () => addons.packs().filter((lv) => lv.pack.stories?.length);
  const split = (id: string) => { const k = id.indexOf('.'); return k > 0 ? [id.slice(0, k), id.slice(k + 1)] : [id, '']; };
  const find = (id: string) => {
    const [pack, story] = split(id);
    const lv = addons.live.get(pack);
    const s = lv?.pack.stories?.find((x) => x.id === story);
    return lv && s ? { lv, s } : null;
  };
  const leave = async () => { if (app.mode && app.mode !== KIND) await time.modes.find((m) => m.id === app.mode)?.exit(); };

  const pick = () => {
    const wrap = h('div', { class: 'war-list addon-stories' },
      h('p', { class: 'muted small' }, L('Stories from the add-ons that are on: made by other people (or by you), not by Mundora.', 'Historias de los complementos activados: hechas por otras personas (o por ti), no por Mundora.')));
    const packs = withStories();
    if (!packs.length) wrap.append(h('p', { class: 'muted' }, L('No add-on with stories is on. Add-ons are installed and turned on in Settings → Add-ons.', 'No hay ningún complemento con historias activado. Los complementos se instalan y activan en Ajustes → Complementos.')));
    const dark = app.renderer.theme.dark;
    // Each pack's stories in a group of its own that folds (v0.63.0).
    for (const lv of packs) {
      const name = ptx(lv.pack.name);
      const list = h('div', { class: 'war-list', 'data-addon': lv.id });
      wrap.append(packFold('stories', { id: lv.id, name, icon: lv.pack.icon }, packs.length, [list],
        L('{0, plural, one {# story} other {# stories}}', '{0, plural, one {# historia} other {# historias}}', lv.pack.stories!.length), { open: !!mode.story?.id.startsWith(`${lv.id}.`) }));
      for (const { s, head } of byGroup(lv.pack.stories ?? []).flatMap((g) => g.xs.map((x, k) => ({ s: x, head: k === 0 ? g.name : '' })))) {
        if (head) list.append(groupHead(head));
        const id = `${lv.id}.${s.id}`;
        const card = h('button', { type: 'button', class: `war-card${mode.story?.id === id ? ' on' : ''}`, 'data-war': id },
          h('span', { class: 'war-icon' }, s.icon ?? lv.pack.icon ?? '🧩'),
          h('span', { class: 'war-text' },
            h('span', { class: 'war-name' }, ptx(s.name)),
            h('span', { class: 'war-sub' }, `${fmtYears(s.start, s.end)} · ${L('{0, plural, one {# step} other {# steps}}', '{0, plural, one {# paso} other {# pasos}}', s.steps.length)}`),
            s.summary ? h('span', { class: 'war-sum' }, ptx(s.summary)) : null,
            s.sides?.length ? h('span', { class: 'war-sides' }, s.sides.map((d) => h('span', { class: 'war-side' }, h('i', { style: { background: seaSafe(d.color, dark) } }), ptx(d.name)))) : null));
        card.addEventListener('click', () => void open(id));
        list.append(card);
      }
    }
    shell.openPanel(mode.sheet, L('Custom stories', 'Historias personalizadas'), wrap);
  };

  mode.source = {
    pick,
    async load(id) {
      await addons.whenReady();
      const got = find(id);
      if (!got) return null;
      const { lv, s } = got;
      const { c, areas } = convert(app, addons, lv, s);
      let shapes = areaCache.get(s);
      if (!shapes) { shapes = Promise.all(areas.map((a, k) => areaShape(lv, a, k))); areaCache.set(s, shapes); }
      const drawn = await shapes;
      // (A file that could not be read, offline perhaps, is tried again the next time.)
      if (drawn.includes(undefined)) areaCache.delete(s);
      played.set(c, { lv, story: s, done: false, worlds: new Set() });
      return { c, areas: drawn.filter((x): x is Shape => !!x) };
    },
    step(c, i, guided) {
      const m = played.get(c);
      if (!m) return;
      const w = c.steps[i].world;
      if (w && !m.worlds.has(w)) { m.worlds.add(w); addons.record(m.lv, { kind: 'world', id: w }); }
      // Read to the end (not a step a tour showed): once each time it is opened.
      if (!guided && !m.done && i === c.steps.length - 1) { m.done = true; addons.record(m.lv, { kind: 'story', id: m.story.id }); }
    },
    mark(c) { const m = played.get(c); return m ? customTag(ptx(m.lv.pack.name)) : null; },
    details(c) {
      const m = played.get(c);
      if (!m) return [];
      const p = m.lv.pack, name = ptx(p.name);
      return [h('p', { class: 'muted small addon-story-from' }, customTag(name), ' ',
        p.author ? L('From the add-on “{0}” by {1}', 'Del complemento «{0}» de {1}', name, p.author) : L('From the add-on “{0}”', 'Del complemento «{0}»', name))];
    },
  };

  const open = async (id: string, step = 0) => {
    await leave();
    shell.card.hide();
    try { await mode.open(id, step); } catch (e) { console.warn('add-on story', e); shell.toast(L('This story could not be opened.', 'No se pudo abrir esta historia.'), 2600); }
  };

  time.add({
    id: KIND, icon: '🧩', title: () => L('Custom stories', 'Historias personalizadas'),
    desc: () => L('Stories from your add-ons: {0}', 'Historias de tus complementos: {0}', withStories().map((lv) => ptx(lv.pack.name)).join(', ')),
    get hidden() { return !withStories().length; },
    badge: () => customTag(),
    enter: () => pick(), exit: () => mode.exit(), tap: (lon, lat) => mode.tap(lon, lat),
  });

  addons.open.story = (lv, id) => void open(`${lv.id}.${id}`);
  // A guided tour shows a step under its own card (as built-in tours do with show() and unguide()).
  addons.storyStep = {
    async show(lv, id, step) {
      await leave();
      try { await mode.show(`${lv.id}.${id}`, step); } catch (e) { console.warn('add-on story step', e); }
    },
    end: () => mode.unguide(),
  };

  addons.onChange(() => {
    // The pack of the story on screen was turned off or removed: the story closes.
    const c = mode.story, m = c && played.get(c);
    if (m && !addons.live.has(m.lv.id)) void mode.exit();
    if (shell.sheet.isOpen(mode.sheet)) pick();
    // The Time travel panel lists the collection only while a pack has stories.
    if (shell.sheet.isOpen('time')) { time.open(); time.open(); }
  });

  // A shared step: opens once the packs are read; a pack not installed here (yet) leaves the map as it is.
  const link = shared.get('addon-story');
  if (link) {
    const step = Math.max(0, Number(shared.get('step') ?? 1) - 1 || 0);
    void addons.whenReady().then(() => {
      if (find(link)) { setTimeout(() => void open(link, step), 300); return; }
      // Installing from the same link (#addon=…): the story opens when its pack arrives.
      if (shared.get('addon')) {
        const off = addons.onChange(() => { if (find(link)) { off(); void open(link, step); } });
      } else shell.toast(L('This story is from an add-on that is not on this device.', 'Esta historia es de un complemento que no está en este dispositivo.'), 3500);
    });
  }
}
