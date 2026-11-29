// Add-ons (v0.58.0): the packs' filters. Each filter of a pack that is on becomes one of the app's filters, in the
// filters panel's Add-ons section, marked Custom:
// - points: pins with their icon, ringed in their category's colour, moved apart when they crowd (layers/crowd.ts) and
//   named when the map is close; a tap opens the point's card (its picture, sound, words and its item's details);
// - countries: each country coloured by its number on a scale, or by its category (layers/choropleth.ts);
// - areas and lines: GeoJSON shapes coloured by a property (a category's id, or a number); a tap opens a shape's card.
// Their ids are `addon:<pack>:<filter>` (addons.layerId), so a saved map, a link or a tour turns one on again once its
// pack has loaded (app.register switches on the ids that were waiting). A filter on another world draws the same way
// on that world (worldfilters.ts).
import { geoContains, geoDistance } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Space } from '../space/space';
import type { TimeTravel } from '../modes';
import type { Addons, Live } from './addons';
import type { Category, Filter, Item, ItemQuery, LonLat, MediaRef, Point, Text } from './format';
import { ptx, pboth, pall } from './text';
import { customTag } from './tag';
import { yearOf } from './validate';
import { WorldFilters } from './worldfilters';
import { numericLayer, categoricalLayer } from '../layers/choropleth';
import { crowdOf, type Placed } from '../layers/crowd';
import { bboxOf, fixWinding, type BBox } from '../data/store';
import { categorical, mix, samplePalette, SEQUENTIAL } from '../engine/colors';
import { L, lang, appLocale, fmtNumber, fmtCompact, flagEmoji, nm } from '../app/i18n';
import { h } from '../ui/dom';
import { clipEl } from '../ui/audio';
import type { I18nText, InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, Legend, LegendItem, RenderCtx } from '../layers/types';

/** The icon of a filter that gives none. */
const ICON: Record<Filter['type'], string> = { points: '📍', countries: '🗺️', areas: '🗾', lines: '〰️' };
/** The colour of what has no category (and of a pack with no colour). */
const PLAIN = '#ff922b';

// ---- Texts -----------------------------------------------------------------------------------------

/**
 * A pack's text as the app's {en, es} (layers/types.ts I18nText). Read when shown: in Portuguese, French or German,
 * `en` is the pack's own words in that language when it has them.
 */
export function i18n(t: Text | null | undefined): I18nText {
  return {
    get en() { const l = lang(); return l === 'en' || l === 'es' ? pboth(t).en : ptx(t); },
    get es() { return pboth(t).es; },
  };
}
/** A text made when shown, in the reader's language. */
const shown = (f: () => string): I18nText => ({ get en() { return f(); }, get es() { return f(); } });

/** A number as the legends and cards show it. */
export const fmt = (v: number) => (Math.abs(v) >= 1e5 ? fmtCompact(v) : fmtNumber(v, Math.abs(v) < 10 && !Number.isInteger(v) ? 2 : Math.abs(v) < 100 && !Number.isInteger(v) ? 1 : 0));

/** A pack's date in words ("21 March 1685", "1685", "500 BC"), or a span ("1685 – 1750"). */
export function when(date?: string, end?: string): string {
  const one = (d: string) => {
    const m = /^(-?\d{1,6})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(d.trim());
    if (!m) return d;
    const y = Number(m[1]);
    if (y < 0) return L('{0} BC', '{0} a. C.', -y);
    if (!m[2]) return String(y);
    const dt = new Date(Date.UTC(2000, Number(m[2]) - 1, m[3] ? Number(m[3]) : 1));
    dt.setUTCFullYear(y);
    return dt.toLocaleDateString(appLocale(), { year: 'numeric', month: 'long', day: m[3] ? 'numeric' : undefined, timeZone: 'UTC' });
  };
  if (end && end !== date) return `${date ? one(date) : '?'} – ${one(end)}`;
  return date ? one(date) : '';
}

/** An item's Wikipedia article, in the reader's language when the pack names it. */
function wikiLink(w: Text): string | null {
  const l = lang();
  const first = typeof w === 'string' ? undefined : Object.entries(w).find(([, v]) => !!v);
  const [wl, title] = typeof w === 'string' ? ['en', w] : w[l] ? [l, w[l]] : w.en ? ['en', w.en] : first ?? ['en', ''];
  return title ? `https://${wl}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` : null;
}

// ---- Colours ---------------------------------------------------------------------------------------

/**
 * A filter's categories: its own, then the pack's. Each has its colour, or one of a palette (layers' categorical
 * colours, by its place in the list); a value with no category gets the next colour of the palette, and its own words.
 */
class Cats {
  readonly list: Category[];
  private byId: Map<string, Category>;
  private extra: string[] = [];
  constructor(live: Live, f: Filter, readonly plain: string) {
    const own = f.categories ?? [];
    const ids = new Set(own.map((c) => c.id));
    this.list = [...own, ...(live.pack.categories ?? []).filter((c) => !ids.has(c.id))];
    this.byId = new Map(this.list.map((c) => [c.id, c]));
  }
  get(id: string | undefined): Category | undefined { return id == null ? undefined : this.byId.get(id); }
  color(id: string | undefined): string {
    if (id == null || id === '') return this.plain;
    const c = this.byId.get(id);
    if (c?.color) return c.color;
    let i = c ? this.list.indexOf(c) : this.extra.indexOf(id);
    if (!c) i = this.list.length + (i >= 0 ? i : this.extra.push(id) - 1);
    return categorical(i + 1, 200)[i];
  }
  name(id: string): string { const c = this.byId.get(id); return c ? ptx(c.name) : id; }
}

/** Skewed positive numbers (people, money) read best on a log scale. */
function autoScale(vals: number[]): 'log' | 'linear' {
  const s = vals.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (s.length < 4 || s[0] <= 0) return 'linear';
  return pct(s, 0.98) / Math.max(pct(s, 0.02), 1e-9) > 60 ? 'log' : 'linear';
}
function pct(sorted: number[], q: number) { return sorted.length ? sorted[Math.max(0, Math.min(sorted.length - 1, Math.round(q * (sorted.length - 1))))] : 0; }

/** The colours for numbers: the filter's, else a ramp of the pack's colour, else yellow to blue. */
function numberColors(live: Live, f: Filter): string[] {
  if (f.colors && f.colors.length >= 2) return f.colors;
  const c = live.pack.color;
  return c && /^#[0-9a-f]{6}$/i.test(c) ? [mix('#ffffff', c, 0.12), c, mix(c, '#000000', 0.55)] : SEQUENTIAL.ylgnbu;
}

/** Numbers on a scale of colours (2nd to 98th percentile, as the app's own filters). */
function numberScale(vals: number[], kind: 'linear' | 'log' | 'quantile', stops: string[]) {
  const sorted = vals.filter((v) => Number.isFinite(v) && (kind !== 'log' || v > 0)).sort((a, b) => a - b);
  const lo = pct(sorted, 0.02), hi0 = pct(sorted, 0.98), hi = hi0 > lo ? hi0 : lo + 1;
  const norm = (v: number) => {
    if (kind === 'log' && lo > 0) return (Math.log(Math.max(v, 1e-9)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    if (kind === 'quantile') { let a = 0, b = sorted.length - 1; while (a < b) { const m = (a + b) >> 1; if (sorted[m] < v) a = m + 1; else b = m; } return sorted.length > 1 ? a / (sorted.length - 1) : 0.5; }
    return (v - lo) / (hi - lo);
  };
  const mid = kind === 'quantile' ? pct(sorted, 0.5) : kind === 'log' && lo > 0 ? Math.sqrt(lo * hi) : (lo + hi) / 2;
  return { color: (v: number) => samplePalette(stops, Math.max(0, Math.min(1, norm(v)))), stops, lo, hi, mid };
}

// ---- Items, places, the camera -------------------------------------------------------------------------

/** The items a query picks (all its conditions hold), as the checker counts them (validate.ts). */
export function pickItems(live: Live, q: ItemQuery): Item[] {
  const asList = (v: string | string[] | undefined) => (v == null ? null : Array.isArray(v) ? v : [v]);
  const cat = asList(q.cat), era = asList(q.era);
  const inEra = (x: Item, id: string) => {
    const e = live.eras.find((r) => r.id === id), y = yearOf(x.date);
    return !!e && y != null && y >= e.start && y < e.end;
  };
  return [...live.items.values()].filter((x) => (!cat || cat.includes(x.cat as string))
    && (!era || era.includes(x.era as string) || era.some((e) => inEra(x, e)))
    && (!q.tags || q.tags.every((t) => x.tags?.includes(t))) && (!q.ids || q.ids.includes(x.id))
    && (!q.has || q.has.every((k) => (k === 'at' ? x.at != null || x.place != null : x[k] != null))));
}

/** Where the camera goes to show these points: their middle, as close as shows them all. */
export function cameraFor(pts: LonLat[]): { lon: number; lat: number; zoom: number } | null {
  if (!pts.length) return null;
  const RAD = Math.PI / 180;
  let x = 0, y = 0, z = 0;
  for (const [lo, la] of pts) { x += Math.cos(la * RAD) * Math.cos(lo * RAD); y += Math.cos(la * RAD) * Math.sin(lo * RAD); z += Math.sin(la * RAD); }
  const c: LonLat = Math.hypot(x, y, z) < 1e-9 ? pts[0] : [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
  let far = 0;
  for (const p of pts) far = Math.max(far, geoDistance(c, p) / RAD);
  return { lon: c[0], lat: c[1], zoom: Math.max(1, Math.min(9, 140 / Math.max(2, far * 2.4))) };
}

// ---- The filters -------------------------------------------------------------------------------------

/** What a filter's parts share. */
interface Ctx { addons: Addons; app: App; live: Live; f: Filter; cats: Cats }

/** A pack's filter as one of the app's filters, and the points that frame it (its pins, countries or shapes). */
export interface Built { def: LayerDef; frame(): Promise<LonLat[]> }

export function buildFilter(addons: Addons, app: App, live: Live, f: Filter): Built | null {
  const c: Ctx = { addons, app, live, f, cats: new Cats(live, f, live.pack.color ?? PLAIN) };
  const built = f.type === 'points' ? points(c) : f.type === 'countries' ? countries(c) : f.type === 'areas' || f.type === 'lines' ? shapes(c) : null;
  if (!built) return null;
  // The pack's name (the Custom mark) and the source, in the reader's language when shown.
  Object.defineProperty(built.def, 'custom', { get: () => addons.name(live), enumerable: true });
  Object.defineProperty(built.def, 'credit', { get: () => ptx(f.credit) || undefined, enumerable: true });
  return built;
}

/** What every one of a pack's filters has: its id, icon, name, words, and what the panel's search finds it by. */
function common(c: Ctx, what: () => string) {
  const { addons, live, f } = c;
  return {
    id: addons.layerId(live, f.id), category: 'addons' as const, icon: f.icon ?? ICON[f.type],
    name: i18n(f.name),
    desc: f.desc ? i18n(f.desc) : shown(() => L('{0}, from the add-on “{1}”', '{0}, del complemento «{1}»', what(), addons.name(live))),
    keywords: [...pall(f.name), ...pall(f.desc), ...pall(live.pack.name), live.pack.author ?? '', 'add-on addon complemento custom personalizado'].join(' '),
  };
}

/** The source of a filter's data, for its legend's note. */
const sourceNote = (f: Filter) => (f.credit ? L('Source: {0}', 'Fuente: {0}', ptx(f.credit)) : '');

/** The foot of a card: the Custom mark (with the pack's name), the picture's credit and the filter's source. */
function cardFoot(c: Ctx, img?: MediaRef): HTMLElement {
  const pic = img ? c.live.media.credit(img) : '';
  return h('div', { class: 'addon-foot' }, customTag(c.addons.name(c.live)), pic ? h('span', null, `📷 ${pic}`) : null, c.f.credit ? h('span', null, sourceNote(c.f)) : null);
}

// ---- Points

/** A pin: an inline point or an item, where it is, its look, and its key for what the reader has seen. */
interface Pin { key: string; name: Text; at: LonLat; icon: string; color: string; cat?: Category; point?: Point; item?: Item }

/** The zoom from which crowded pins move apart. */
const APART = 7;
/** A pin's size (px) at a zoom; below `MANY` pins the filter draws markers at every zoom, above it dots when far. */
const pinSize = (z: number) => Math.max(16, Math.min(28, 10 + z * 3));
const MANY = 250;

function pinsOf(c: Ctx): Pin[] {
  const { addons, live, f, cats } = c;
  const world = f.world ?? 'earth';
  const out: Pin[] = [];
  const shownItems = new Set<string>();
  const pin = (key: string, name: Text, at: LonLat, catId: string | undefined, icon: string | undefined, point?: Point, item?: Item) => {
    // (A category the filter and the pack don't have counts as none.)
    const cat = cats.get(catId);
    out.push({ key, name, at, cat, point, item, icon: icon ?? item?.icon ?? cat?.icon ?? f.icon ?? ICON.points, color: cat ? cats.color(cat.id) : cats.plain });
  };
  (f.points ?? []).forEach((p, i) => {
    const it = p.item ? live.items.get(p.item) : undefined;
    const w = addons.where(live, p.at || p.place ? { at: p.at, place: p.place } : it ?? {});
    if (!w) return;
    if (it) shownItems.add(it.id);
    pin(p.id ?? p.item ?? String(i), p.name ?? it?.name ?? '', w.at, p.cat ?? it?.cat, p.icon, p, it);
  });
  // Items chosen by the query, those on this filter's world (each once).
  if (f.items) for (const it of pickItems(live, f.items)) {
    if (shownItems.has(it.id)) continue;
    const w = addons.where(live, it);
    if (!w || w.world !== world) continue;
    pin(it.id, it.name, w.at, it.cat, undefined, undefined, it);
  }
  return out;
}

/** A pin's card: its picture, what it is and when, its item's details, its words, its sound and its links. */
function pinCard(c: Ctx, p: Pin, ui: LayerTapUi) {
  const { addons, app, live, f } = c;
  const it = p.item, pt = p.point;
  const rows: InfoRow[] = [];
  if (p.cat) rows.push({ icon: p.cat.icon ?? '🏷️', label: L('Category', 'Tipo'), value: ptx(p.cat.name) });
  const date = pt?.date ?? it?.date;
  if (date || it?.end) rows.push({ icon: '📅', label: L('When', 'Cuándo'), value: when(date, pt?.date ? undefined : it?.end) });
  // (A point placed by itself is not at its item's place.)
  const placeId = pt ? pt.place ?? (pt.at ? undefined : it?.place) : it?.place;
  const place = placeId ? live.places.get(placeId) : undefined;
  if (place) rows.push({ icon: place.icon ?? '📍', label: L('Where', 'Dónde'), value: ptx(place.name) });
  if (it) {
    const era = addons.eraOf(live, it);
    if (era) rows.push({ icon: era.icon ?? '⏳', label: L('Era', 'Época'), value: ptx(era.name) });
    const by = addons.byName(live, it);
    if (by) rows.push({ icon: '✍️', label: L('By', 'De'), value: by });
    if (it.country) {
      const m = app.data.meta[it.country];
      rows.push({ icon: m?.a2 ? flagEmoji(m.a2) : '🏳️', label: L('Country', 'País'), value: m ? nm(m.n, m.es) : it.country });
    }
    for (const [k, v] of Object.entries(it.facts ?? {})) rows.push({ icon: '•', label: k, value: typeof v === 'number' ? fmt(v) : v });
  }
  const notes = [ptx(pt?.text ?? it?.text), ptx(it?.details), it?.quote ? `“${ptx(it.quote)}”` : ''].filter(Boolean);
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  const link = pt?.link ?? it?.link;
  if (link) links.push({ label: L('Learn more', 'Saber más'), href: link });
  const wiki = it?.wiki ? wikiLink(it.wiki) : null;
  if (wiki && wiki !== link) links.push({ label: 'Wikipedia', href: wiki });
  const imgRef = pt?.img ?? it?.img;
  const imgUrl = imgRef ? addons.img(live, imgRef, 640) : null;
  // The sound: the app's player (Commons' credit and page in it; another file's credit under it).
  const audioRef = pt?.audio ?? it?.audio;
  const m = live.media.resolve(audioRef);
  const clip = audioRef ? live.media.clip(audioRef) : null;
  const commons = !!m?.src.startsWith('commons:');
  const audioCredit = audioRef && !commons ? live.media.credit(audioRef) : '';
  const extra = h('div', { class: 'addon-card' },
    clip ? clipEl(clip, { title: m?.title ? ptx(m.title) : ptx(p.name), credit: commons }) : null,
    audioCredit ? h('div', { class: 'clip-credit' }, `♪ ${audioCredit}`, clip?.page ? [' · ', h('a', { href: clip.page, target: '_blank', rel: 'noopener' }, L('Source', 'Fuente'))] : null) : null,
    ...notes.map((n) => h('p', { class: 'card-note' }, n)),
    cardFoot(c, imgRef));
  ui.card(p.icon, ptx(p.name), ptx(f.name), rows, links, [], imgUrl ? Promise.resolve(imgUrl) : undefined, extra);
  addons.record(live, { kind: 'seen', set: f.id, id: p.key });
  if (it) addons.record(live, { kind: 'seen', set: 'items', id: it.id });
}

function points(c: Ctx): Built {
  const { f, cats } = c;
  const pins = pinsOf(c);
  const big = (rc: RenderCtx) => pins.length <= MANY || rc.webZoom >= 4.5;
  const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Pin>[] => {
    const r = big(rc) ? pinSize(rc.webZoom) / 2 : 4;
    return crowdOf<Pin>(inst, APART).place(rc, () => pins, (p) => p.at, () => r);
  };
  // Names: a handful of pins' always (where they fit); more from about a country's zoom; thousands only close up.
  const namesFrom = pins.length <= 25 ? 0 : pins.length <= 150 ? 3.5 : 5.5;
  const def: LayerDef = {
    ...common(c, () => L('{0, plural, one {# place} other {# places}}', '{0, plural, one {# lugar} other {# lugares}}', pins.length)),
    kind: 'overlay', stackOrder: 4,
    drawOverlay(rc, inst) {
      const { ctx } = rc;
      const ds = dots(rc, inst);
      const edge = rc.theme.dark ? 'rgba(8,14,26,0.75)' : 'rgba(255,255,255,0.95)';
      if (!big(rc) || ds.length > 600) {
        // Many pins far away: coloured dots, one path for each colour.
        const by = new Map<string, Placed<Pin>[]>();
        for (const d of ds) { const g = by.get(d.it.color); if (g) g.push(d); else by.set(d.it.color, [d]); }
        ctx.lineWidth = 1; ctx.strokeStyle = edge;
        for (const [col, g] of by) {
          ctx.beginPath();
          for (const d of g) { ctx.moveTo(d.x + 4, d.y); ctx.arc(d.x, d.y, 4, 0, Math.PI * 2); }
          ctx.fillStyle = col; ctx.fill(); ctx.stroke();
        }
        return;
      }
      const size = pinSize(rc.webZoom);
      crowdOf<Pin>(inst, APART).leaders(rc, (p) => p.color);
      ctx.font = `${size * 0.62}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const d of ds) {
        ctx.beginPath(); ctx.arc(d.x, d.y, size / 2, 0, Math.PI * 2);
        ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.78)' : 'rgba(255,255,255,0.9)'; ctx.fill();
        ctx.strokeStyle = d.it.color; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.fillStyle = rc.theme.label; ctx.fillText(d.it.icon, d.x, d.y + 1);
      }
    },
    labels(rc, inst) {
      if (rc.webZoom < namesFrom || !big(rc)) return;
      const ds = dots(rc, inst);
      if (ds.length > 400) return;
      const size = pinSize(rc.webZoom);
      const crowd = crowdOf<Pin>(inst, APART);
      for (const d of ds) {
        const name = ptx(d.it.name);
        if (name) crowd.name(rc, d, { text: name, priority: 560, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo }, size * 0.8);
      }
    },
    legend(): Legend {
      const count = new Map<string, number>();
      for (const p of pins) count.set(p.cat?.id ?? '', (count.get(p.cat?.id ?? '') ?? 0) + 1);
      const items: LegendItem[] = cats.list.filter((k) => count.has(k.id)).map((k) => ({ color: cats.color(k.id), icon: k.icon, label: `${ptx(k.name)} (${fmtNumber(count.get(k.id)!)})`, shape: 'dot' as const }));
      if (count.has('')) items.push({ color: cats.plain, label: items.length ? `${L('Other', 'Otros')} (${fmtNumber(count.get('')!)})` : L('{0, plural, one {# place} other {# places}}', '{0, plural, one {# lugar} other {# lugares}}', count.get('')!), shape: 'dot' });
      return { kind: 'categories', title: ptx(f.name), items, note: [L('Tap a pin for its card.', 'Toca un marcador para ver su ficha.'), sourceNote(f)].filter(Boolean).join(' ') };
    },
    tap(_lon, _lat, inst, ui) {
      const p = crowdOf<Pin>(inst, APART).pick(ui);
      if (!p) return false;
      pinCard(c, p, ui);
      return true;
    },
    // Pins by their name in any of the pack's languages (and an item's other names).
    searchHint: i18n(f.name),
    async searchLoad() { /* in the pack already */ },
    search(match) {
      const out: LayerHit[] = [];
      for (const p of pins) {
        let sc = 0;
        for (const n of [...pall(p.name), ...(p.item?.aka ?? [])]) sc = Math.max(sc, match(n));
        if (sc <= 0) continue;
        out.push({ label: ptx(p.name), sub: [p.cat ? ptx(p.cat.name) : '', ptx(f.name)].filter(Boolean).join(' · '), icon: p.icon, lon: p.at[0], lat: p.at[1], score: sc, wz: 9, dot: p, open: (ui) => pinCard(c, p, ui) });
      }
      return out.sort((a, b) => b.score - a.score).slice(0, 8);
    },
  };
  return { def, frame: async () => pins.map((p) => p.at) };
}

// ---- Countries

function countries(c: Ctx): Built {
  const { app, live, f, cats } = c;
  const vals = f.values ?? {};
  const ids = Object.keys(vals);
  const what = () => L('{0, plural, one {# country} other {# countries}}', '{0, plural, one {# país} other {# países}}', ids.length);
  const base = { ...common(c, what), note: f.credit ? shown(() => sourceNote(f)) : undefined };
  const nums = Object.values(vals).every((v) => typeof v === 'number');
  const def = nums
    ? numericLayer({ ...base, values: () => vals as Record<string, number>, palette: numberColors(live, f), scale: f.scale ?? autoScale(Object.values(vals) as number[]), unit: f.unit ? i18n(f.unit) : undefined, format: fmt })
    : categoricalLayer({
      ...base, values: () => vals as Record<string, string>, maxLegend: 16,
      categories: () => Object.fromEntries([...new Set([...cats.list.map((k) => k.id), ...(Object.values(vals) as string[])])].map((id) => {
        const k = cats.get(id);
        return [id, Object.assign(k ? i18n(k.name) : { en: id, es: id }, { color: cats.color(id), icon: k?.icon })];
      })),
      order: () => [...new Set([...cats.list.map((k) => k.id), ...(Object.values(vals) as string[])])],
    });
  return { def, frame: async () => ids.flatMap((id) => { const m = app.data.meta[id]; return m ? [[m.lx, m.ly] as LonLat] : []; }) };
}

// ---- Areas and lines

/** A shape of a GeoJSON filter, with its box, its properties and its colour. */
interface Shp { feature: Feature; bbox: BBox; props: Record<string, unknown>; kind: 'poly' | 'line' | 'point'; color: string; value?: number | string }

const KIND: Record<string, Shp['kind']> = { Polygon: 'poly', MultiPolygon: 'poly', GeometryCollection: 'poly', LineString: 'line', MultiLineString: 'line', Point: 'point', MultiPoint: 'point' };
const inBox = ([w, s, e, n]: BBox, lon: number, lat: number) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e);

/** A filter's GeoJSON: inline, or a file of the pack (or of the web), read once. */
async function geojsonOf(c: Ctx): Promise<Feature[]> {
  const g = c.f.geojson;
  let doc: unknown;
  if (typeof g === 'string') {
    const url = c.live.media.url(g, 0);
    if (!url) throw new Error(`The add-on has no file “${g}”.`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${g}: ${res.status}`);
    doc = await res.json();
  } else doc = structuredClone(g);
  // A FeatureCollection (or, forgiven, one feature or one geometry).
  const d = doc as Partial<FeatureCollection> & Partial<Feature> & { type?: string };
  const list: Feature[] = d?.type === 'FeatureCollection' ? (d.features ?? []) : d?.type === 'Feature' ? [d as Feature] : d?.type && KIND[d.type] ? [{ type: 'Feature', properties: {}, geometry: d as unknown as Geometry }] : [];
  return list.filter((x) => x && x.geometry && KIND[x.geometry.type]);
}

function shapes(c: Ctx): Built {
  const { f, cats } = c;
  const lines = f.type === 'lines';
  let all: Shp[] | null = null;
  let loading: Promise<void> | null = null;
  /** The scale of numbers, when `colorBy` gives numbers. */
  let scale: { stops: string[]; lo: number; hi: number; mid: number } | null = null;
  const unit = () => (f.unit ? ` ${ptx(f.unit)}` : '');

  const load = () => (loading ??= (async () => {
    const feats = await geojsonOf(c);
    const list: Shp[] = feats.map((feature) => {
      fixWinding(feature.geometry);
      return { feature, bbox: bboxOf(feature), props: (feature.properties ?? {}) as Record<string, unknown>, kind: KIND[feature.geometry.type], color: cats.plain };
    });
    // The colour of each: by the property `colorBy`, a category's id or a number.
    const key = f.colorBy;
    const raw = key ? list.map((s) => s.props[key]) : [];
    const given = raw.filter((v) => v != null && v !== '');
    const numbers = !!key && given.length > 0 && given.every((v) => typeof v === 'number' || (typeof v === 'string' && !cats.get(v) && v.trim() !== '' && Number.isFinite(Number(v))));
    if (key && numbers) {
      const vals = given.map(Number);
      const sc = numberScale(vals, f.scale ?? autoScale(vals), numberColors(c.live, f));
      list.forEach((s, i) => { const v = raw[i]; if (v != null && v !== '') { s.value = Number(v); s.color = sc.color(s.value); } });
      scale = sc;
    } else list.forEach((s, i) => { const v = raw[i]; if (v != null && v !== '') { s.value = String(v); s.color = cats.color(s.value); } });
    all = list;
    c.app.renderer.requestRender();
  })().catch((e) => { loading = null; throw e; }));

  // Lines with an edge that stands out from them (a light one round a dark colour), to show on any map.
  const strokeShapes = (rc: RenderCtx, list: Shp[], width: number) => {
    const { ctx } = rc;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const groups = byColor(list);
    for (const [col, g] of groups) {
      ctx.beginPath();
      for (const s of g) rc.path(s.feature as never);
      ctx.strokeStyle = light(col) ? 'rgba(4,10,24,0.65)' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = width + 2.4; ctx.stroke();
    }
    for (const [col, g] of groups) {
      ctx.beginPath();
      for (const s of g) rc.path(s.feature as never);
      ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
    }
  };
  // Points among the shapes: small dots (the map's path draws a point as one, also in the GPU's picture of the world).
  const dotShapes = (rc: RenderCtx, list: Shp[]) => {
    const { ctx } = rc;
    ctx.lineWidth = 1.2; ctx.strokeStyle = rc.theme.dark ? 'rgba(4,10,24,0.8)' : '#fff';
    for (const [col, g] of byColor(list)) {
      ctx.beginPath();
      for (const s of g) rc.path(s.feature as never);
      ctx.fillStyle = col; ctx.fill(); ctx.stroke();
    }
  };

  /** The shape under a tap: an area that holds it (the last drawn first), else a line or a point within reach. */
  const shapeAt = (lon: number, lat: number, ui: LayerTapUi): Shp | null => {
    if (!all) return null;
    let best: Shp | null = null, bd = 12;
    for (let i = all.length - 1; i >= 0; i--) {
      const s = all[i];
      if (s.kind === 'poly') {
        if (!lines && inBox(s.bbox, lon, lat) && geoContains(s.feature as never, [lon, lat])) return s;
        if (!lines) continue;
      }
      const d = screenDistance(s.feature.geometry, ui);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };

  const card = (s: Shp, ui: LayerTapUi) => {
    const nameKey = [f.nameBy, 'name', 'title', 'NAME', 'Name'].find((k) => k && s.props[k] != null && s.props[k] !== '');
    const title = nameKey ? String(s.props[nameKey]) : ptx(f.name);
    const cat = typeof s.value === 'string' ? cats.get(s.value) : undefined;
    const rows: InfoRow[] = [];
    for (const [k, v] of Object.entries(s.props)) {
      if (k === nameKey || v == null || v === '' || typeof v === 'object') continue;
      const value = k === f.colorBy && typeof s.value === 'number' ? `${fmt(s.value)}${unit()}`
        : k === f.colorBy && typeof s.value === 'string' ? `${cat?.icon ? `${cat.icon} ` : ''}${cats.name(s.value)}`
        : typeof v === 'number' ? fmt(v) : String(v);
      rows.push({ label: k, value, icon: k === f.colorBy ? '🎨' : undefined });
      if (rows.length >= 14) break;
    }
    ui.card(cat?.icon ?? f.icon ?? ICON[f.type], title, ptx(f.name), rows, [], [], undefined, h('div', { class: 'addon-card' }, cardFoot(c)));
  };

  const legend = (): Legend | null => {
    if (!all) return null;
    const note = sourceNote(f) || undefined;
    if (scale) return { kind: 'gradient', title: ptx(f.name), stops: scale.stops, min: fmt(scale.lo) + unit(), max: fmt(scale.hi) + unit(), mid: fmt(scale.mid), note };
    const count = new Map<string, number>();
    for (const s of all) { const k = typeof s.value === 'string' ? s.value : ''; count.set(k, (count.get(k) ?? 0) + 1); }
    const shape = lines ? 'line' as const : 'square' as const;
    const keys = [...cats.list.map((k) => k.id).filter((k) => count.has(k)), ...[...count.keys()].filter((k) => k && !cats.get(k))];
    const items: LegendItem[] = keys.slice(0, 16).map((k) => ({ color: cats.color(k), icon: cats.get(k)?.icon, label: `${cats.name(k)} (${fmtNumber(count.get(k)!)})`, shape }));
    if (count.has('')) items.push({ color: cats.plain, label: keys.length ? `${L('Other', 'Otros')} (${fmtNumber(count.get('')!)})` : ptx(f.name), shape });
    return { kind: 'categories', title: ptx(f.name), items, note: [keys.length > 16 ? L('+{0} more', '+{0} más', keys.length - 16) : '', note ?? ''].filter(Boolean).join(' · ') || undefined };
  };

  const what = () => (all ? (lines ? L('{0, plural, one {# line} other {# lines}}', '{0, plural, one {# línea} other {# líneas}}', all.length) : L('{0, plural, one {# area} other {# areas}}', '{0, plural, one {# área} other {# áreas}}', all.length)) : lines ? L('Lines', 'Líneas') : L('Areas', 'Áreas'));
  const def: LayerDef = {
    ...common(c, what),
    async load() { await load(); },
    legend: () => legend(),
    tap(lon, lat, _inst, ui) {
      const s = shapeAt(lon, lat, ui);
      if (!s) return false;
      card(s, ui);
      return true;
    },
    ...(lines ? {
      kind: 'overlay' as const, stackOrder: 3,
      drawOverlay(rc: RenderCtx) {
        if (!all) return;
        const vis = rc.visibleShapes(all);
        strokeShapes(rc, vis.filter((s) => s.kind !== 'point'), Math.max(1.8, Math.min(4, 1 + rc.webZoom * 0.4)));
        dotShapes(rc, vis.filter((s) => s.kind === 'point'));
      },
    } : {
      // Areas are painted with the countries (and kept in the GPU's picture of the world while it moves).
      kind: 'fill' as const, bakeable: true, defaultOpacity: 0.7,
      drawFill(rc: RenderCtx) {
        if (!all) return;
        const { ctx } = rc;
        const vis = rc.visibleShapes(all);
        const polys = vis.filter((s) => s.kind === 'poly');
        // Each colour filled, and edged in a stronger shade of it.
        for (const [col, g] of byColor(polys)) {
          ctx.beginPath();
          for (const s of g) rc.path(s.feature as never);
          ctx.fillStyle = col; ctx.fill();
          ctx.lineWidth = 1.6; ctx.strokeStyle = /^#[0-9a-f]{6}$/i.test(col) ? mix(col, rc.theme.dark ? '#ffffff' : '#000000', 0.35) : col; ctx.stroke();
        }
        strokeShapes(rc, vis.filter((s) => s.kind === 'line'), 2);
        dotShapes(rc, vis.filter((s) => s.kind === 'point'));
      },
    }),
  };
  return {
    def,
    frame: async () => {
      await load();
      return (all ?? []).flatMap((s) => { const [w, so, e, n] = s.bbox; return [[w, so], [e, n], [w <= e ? (w + e) / 2 : ((w + e + 360) / 2 + 540) % 360 - 180, (so + n) / 2]] as LonLat[]; });
    },
  };
}

/** Is a colour ("#rrggbb") light? */
function light(col: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(col);
  if (!m) return true;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

function byColor(list: Shp[]): Map<string, Shp[]> {
  const m = new Map<string, Shp[]>();
  for (const s of list) { const g = m.get(s.color); if (g) g.push(s); else m.set(s.color, [s]); }
  return m;
}

/** How far (px) a tap is from a line (or the edge of an area, or a point) as drawn on the screen. */
function screenDistance(g: Geometry, ui: LayerTapUi): number {
  const runs: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates
    : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat()
    : g.type === 'Point' ? [[g.coordinates]] : g.type === 'MultiPoint' ? g.coordinates.map((p) => [p]) : [];
  let best = Infinity;
  for (const run of runs) {
    let prev: [number, number] | null = null;
    for (const q of run) {
      const p = ui.project(q[0], q[1]);
      if (p) {
        best = Math.min(best, Math.hypot(p[0] - ui.x, p[1] - ui.y));
        if (prev) {
          const dx = p[0] - prev[0], dy = p[1] - prev[1], len = dx * dx + dy * dy;
          const t = len ? Math.max(0, Math.min(1, ((ui.x - prev[0]) * dx + (ui.y - prev[1]) * dy) / len)) : 0;
          best = Math.min(best, Math.hypot(prev[0] + t * dx - ui.x, prev[1] + t * dy - ui.y));
        }
      }
      prev = p;
    }
  }
  return best;
}

// ---- Wiring --------------------------------------------------------------------------------------

/**
 * The packs' filters in the app: those on the Earth registered as filters (again when the packs change), those on
 * other worlds in each world's bar (worldfilters.ts); `addons.open.filter` shows one from its pack's page.
 */
export function addonFilters(addons: Addons, app: App, shell: Shell, space: Space, time: TimeTravel) {
  const mine = new Map<string, { live: Live; built: Built }>();
  const sync = () => {
    const want = new Map<string, { live: Live; f: Filter }>();
    for (const live of addons.packs()) for (const f of live.pack.filters ?? []) if ((f.world ?? 'earth') === 'earth') want.set(addons.layerId(live, f.id), { live, f });
    let changed = false;
    for (const id of [...mine.keys()]) {
      if (want.has(id)) continue;
      app.deactivate(id);
      app.registry.delete(id);
      mine.delete(id);
      changed = true;
    }
    const fresh: LayerDef[] = [];
    for (const [id, w] of want) {
      // (A pack turned on again, or updated, is a new Live: its media's addresses are new too.)
      if (mine.get(id)?.live === w.live) continue;
      const built = buildFilter(addons, app, w.live, w.f);
      if (!built) continue;
      mine.set(id, { live: w.live, built });
      const inst = app.instance(id);
      if (inst) {
        const spec = { opacity: inst.opacity, options: { ...inst.options } };
        app.deactivate(id, false);
        app.registry.set(id, built.def);
        void app.activate(id, spec);
        changed = true;
      } else fresh.push(built.def);
    }
    if (fresh.length) app.register(fresh);
    else if (changed) app.emit('registry');
    if (changed) { app.emit('layers'); app.renderer.requestRender(); }
  };
  addons.onChange(sync);
  sync();
  const worlds = new WorldFilters(addons, app, shell, space);

  addons.open.filter = (live, id) => {
    const f = live.pack.filters?.find((x) => x.id === id);
    if (!f) return;
    if ((f.world ?? 'earth') !== 'earth') { void worlds.open(live, f); return; }
    void (async () => {
      if (app.mode) await time.modes.find((m) => m.id === app.mode)?.exit();
      const lid = addons.layerId(live, id);
      if (!app.registry.has(lid)) sync();
      await app.activate(lid);
      shell.sheet.close();
      const cam = cameraFor((await mine.get(lid)?.built.frame().catch(() => [])) ?? []);
      if (cam) app.flyTo(cam.lon, cam.lat, cam.zoom);
    })();
  };
}
