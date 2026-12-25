// World Heritage and inventions on the map.
// - World Heritage sites: every site on UNESCO's World Heritage List (data/layers/heritage.json, made by
//   scripts/data/world-heritage/build.py from Wikipedia and Wikidata), as dots by category, with the sites in danger
//   ringed in red and the three removed from the list. "Watch the list grow" plays the years from the first 12 sites
//   of 1978 to today. A tap on a site opens its card: its picture, what Wikipedia says about it, when it was listed,
//   and UNESCO's page.
// - Inventions: every item of the Inventions collection (data/inventions/items.json) where it was invented, by
//   field and age; a tap opens its card, which can open the story it comes from.
// - Sports (v0.73.0): every item of Sports through time (data/sports/items.json) where it happened: the ancient ball
//   games, the clubs, grounds, rule books, matches and players of each sport, by sport, kind and age; a tap opens
//   its card, which can open its story.
import { lang, fmtNumber, L, dataLang, tx, nm, unescoLang } from '../../app/i18n';
import { samplePalette, SEQUENTIAL } from '../../engine/colors';
import { loadJSON } from '../../data/store';
import { h } from '../../ui/dom';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, Legend, LegendPlayer, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { planLink } from '../../guide/plan';
import { appLocale } from '../../app/i18n';
import { outside } from '../../data/outside';
import { begunBy, dateText, happeningAt, thenKey, thenPlace, thenYear } from '../../then/filters';
import { fromAstro, yearOfAgo } from '../../then/when';

let APP: App | null = null;

// ---- Shared: pictures and Wikipedia summaries ---------------------------------------------------------------------
export const commons = (file: string, w = 330) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${w}`;
const summaries = new Map<string, Promise<{ extract: string; thumb: string | null } | null>>();
/** An article's summary in the reader's language (else English): its first lines and its picture. */
export function summary(titles: { en: string; es: string }) {
  const l = lang() === 'es' && titles.es ? 'es' : 'en';
  const title = titles[l] || titles.en;
  if (!title) return Promise.resolve(null);
  const key = `${l}:${title}`;
  let p = summaries.get(key);
  if (!p) {
    p = outside(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { extract?: string; thumbnail?: { source: string } } | null) => (j ? { extract: j.extract ?? '', thumb: j.thumbnail?.source ?? null } : null))
      .catch(() => null);
    summaries.set(key, p);
  }
  return p;
}
export const wikiHref = (titles: { en: string; es: string }) => {
  const l = lang() === 'es' && titles.es ? 'es' : 'en';
  return `https://${l}.wikipedia.org/wiki/${encodeURIComponent((titles[l] || titles.en).replace(/ /g, '_'))}`;
};
/** The first sentences of a summary, at most about 420 characters. */
function shorten(s: string, max = 420): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('。'));
  return end > 120 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`;
}
/** A paragraph that fills itself with the summary when it arrives. */
export function summaryEl(titles: { en: string; es: string }): HTMLElement | null {
  if (!titles.en && !titles.es) return null;
  const p = h('p', { class: 'card-note card-summary' });
  void summary(titles).then((s) => { if (s?.extract) p.textContent = shorten(s.extract); else p.remove(); });
  return p;
}
const countryName = (id: string) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; };

// ---- World Heritage sites -----------------------------------------------------------------------------------------
interface Site {
  ref: number; n: [string, string]; at: [number, number]; c: 'c' | 'n' | 'm'; y: number; cc: string[]; cr: number[];
  w: [string, string]; img: string; pop: number; d?: [number, number | null][]; x?: number; merged?: number; into?: number;
}
interface HeritageDoc { asOf: string; count: number; counts: Record<'c' | 'n' | 'm', number>; danger: number; sites: Site[] }
let doc: HeritageDoc | null = null;
let byPop: Site[] = [];
const FIRST = 1978;
const LAST = 2026;
const CAT_COLOR = { c: '#f2a93b', n: '#2fbf71', m: '#4fc3f7' } as const;
const DANGER = '#ff3b30';
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
const catName = (c: Site['c'], plural = false) => c === 'n' ? (plural ? L('Natural', 'Naturales') : L('Natural site', 'Sitio natural'))
  : c === 'm' ? (plural ? L('Mixed (cultural and natural)', 'Mixtos (culturales y naturales)') : L('Cultural and natural site', 'Sitio cultural y natural'))
  : (plural ? L('Cultural', 'Culturales') : L('Cultural site', 'Sitio cultural'));
/** The year a site left the list (removed, or merged into another site), if it did. */
const gone = (s: Site) => s.x ?? s.merged ?? null;
/** In danger in a given year (today when no year). */
function inDanger(s: Site, year = LAST): boolean {
  return !!s.d?.some(([a, b]) => a <= year && (b == null || b > year));
}
const siteName = (s: Site) => nm(s.n[0], s.n[1] || null);

/** "Watch the list grow": the year on the timeline (null: today's list), whether it plays, how fast (years a second),
 * when it last moved, and the last whole year drawn. */
interface Timeline { year: number | null; playing: boolean; speed: number; at: number; last: number }
/** The speeds of the timeline's speed slider, in years a second (the whole list in 96 to 6 seconds). */
const SPEEDS = [0.5, 1, 2, 4, 8];
function timeline(inst: LayerInstance): Timeline {
  const st = inst.state as Partial<Timeline>;
  st.year ??= null; st.playing ??= false; st.speed ??= 2; st.at ??= 0; st.last ??= -1;
  return st as Timeline;
}
/** The year shown on the timeline, else null. */
function playYear(inst: LayerInstance): number | null {
  const y = timeline(inst).year;
  return y == null ? null : Math.min(LAST, Math.floor(y));
}
/** The Time machine's date as a year of the list (before 1978 there was none), else null (today). */
function thenListYear(): number | null {
  const y = thenYear();
  return y == null ? null : Math.min(LAST, Math.floor(y));
}
/**
 * The year of the list shown: the Time machine's date (which then wins over the timeline), else the year playing on
 * the timeline, else null (today's list).
 */
function listYear(inst: LayerInstance): number | null {
  return thenListYear() ?? playYear(inst);
}
/** The sites shown now: by the "Show" choice, and up to the year of the list. */
function visible(inst: LayerInstance): Site[] {
  if (!doc) return [];
  const show = String(inst.options.show ?? 'all');
  const year = listYear(inst);
  // A view of its own (an ambient playlist's) shows just a few sites, by their numbers on the list.
  const pick = inst.options.pick ? new Set(String(inst.options.pick).split(',').map(Number)) : null;
  if (pick) return byPop.filter((s) => pick.has(s.ref));
  return byPop.filter((s) => {
    const left = gone(s);
    // (At a year, "Removed from the list": the sites taken off it by then.)
    if (year != null && show === 'removed') return left != null && left <= year;
    if (year != null) return s.y <= year && (left == null || left > year) && (show === 'all' || show === s.c || (show === 'danger' && inDanger(s, year)));
    if (show === 'removed') return left != null;
    if (left != null) return false;
    return show === 'all' || show === s.c || (show === 'danger' && inDanger(s));
  });
}
const yearColor = (y: number) => samplePalette(SEQUENTIAL.plasma.slice(1), (y - FIRST) / (LAST - FIRST));

/** Plays or pauses the timeline (from the first year when it is not on, or has reached today). */
function togglePlay(inst: LayerInstance) {
  const st = timeline(inst);
  if (st.year == null || (!st.playing && st.year >= LAST)) st.year = FIRST;
  st.playing = !st.playing;
  st.at = performance.now();
  LC.requestRender();
  LC.notify?.();
}
/** Moves the timeline to a year (it goes on playing from there if it was). */
function seek(inst: LayerInstance, year: number) {
  const st = timeline(inst);
  st.year = Math.max(FIRST, Math.min(LAST, year));
  st.at = performance.now();
  LC.requestRender();
  LC.notify?.();
}
/** Back to today's list. */
function leaveTimeline(inst: LayerInstance) {
  const st = timeline(inst);
  st.year = null; st.playing = false;
  LC.requestRender();
  LC.notify?.();
}

/** The zoom from which sites that overlap move apart, each with a line to its place (layers/crowd.ts). */
const SITES_APART = 7;
const siteR = (z: number) => Math.max(2.4, Math.min(7, 1.6 + z * 1.1));
/** This frame's dots (a site in danger takes the room of its ring); the better-known site keeps its place. */
function siteDots(rc: RenderCtx, inst: LayerInstance): Placed<Site>[] {
  const r = siteR(rc.webZoom), year = listYear(inst) ?? LAST;
  return crowdOf<Site>(inst, SITES_APART).place(rc, () => visible(inst), (s) => s.at, (s) => (inDanger(s, year) ? r + 3 : r), (s) => 1 + s.pop, `${inst.options.show ?? 'all'}|${playYear(inst) ?? ''}|${inst.options.pick ?? ''}|${thenKey()}`);
}
export const heritage: LayerDef = {
  id: 'heritage', category: 'culture', icon: '🏛️', kind: 'overlay', stackOrder: 4,
  name: { en: 'World Heritage sites', es: 'Sitios del Patrimonio de la Humanidad' },
  desc: { en: 'Every site on UNESCO’s World Heritage List, by category and year listed, with the sites in danger.', es: 'Todos los sitios de la Lista del Patrimonio Mundial de la UNESCO, por tipo y año de inscripción, con los sitios en peligro.' },
  keywords: 'unesco world heritage site sites monuments wonders danger patrimonio humanidad mundial sitios monumentos peligro unesco',
  credit: 'UNESCO World Heritage List (July 2026), via Wikipedia and Wikidata (CC0)',
  // (The list began in 1978; the data has when each site was listed, in danger and removed, not when it was built.)
  then: { what: { en: 'The sites on the list in that year, and those in danger then', es: 'Los sitios de la lista en ese año y los que estaban en peligro' }, from: FIRST },
  options: [
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'All sites', es: 'Todos los sitios' }, icon: '🏛️' },
      { value: 'c', label: { en: 'Cultural', es: 'Culturales' }, icon: '🏰' },
      { value: 'n', label: { en: 'Natural', es: 'Naturales' }, icon: '🌿' },
      { value: 'm', label: { en: 'Mixed', es: 'Mixtos' }, icon: '⛰️' },
      { value: 'danger', label: { en: 'In danger', es: 'En peligro' }, icon: '⚠️' },
      { value: 'removed', label: { en: 'Removed from the list', es: 'Retirados de la lista' }, icon: '✖️' },
    ] },
    { id: 'colour', label: { en: 'Colour by', es: 'Colorear por' }, type: 'select', default: 'cat', choices: [
      { value: 'cat', label: { en: 'Category', es: 'Tipo' } },
      { value: 'year', label: { en: 'Year listed', es: 'Año de inscripción' } },
    ] },
  ],
  animated: (inst) => timeline(inst).playing,
  async load() {
    if (doc) return;
    doc = await loadJSON<HeritageDoc>('layers/heritage.json');
    byPop = doc.sites.slice().sort((a, b) => a.pop - b.pop);
  },
  onOptionsChanged() { LC.requestRender(); },
  onDeactivate(inst) { const st = timeline(inst); st.playing = false; st.year = null; },
  drawOverlay(rc: RenderCtx, inst) {
    if (!doc) return;
    const { ctx } = rc;
    const st = timeline(inst);
    // At a past date the Time machine's date is the list's year: the timeline steps aside.
    if (thenYear() != null && st.year != null) { st.year = null; st.playing = false; LC.notify?.(); }
    if (st.playing && st.year != null) {
      // (A frame after a long wait, the tab hidden, moves on by a quarter of a second at most.)
      const now = performance.now();
      st.year = Math.min(LAST, st.year + (Math.min(250, now - st.at) / 1000) * st.speed);
      st.at = now;
      // It stops at today's list, still on the timeline, until it is played again or left.
      if (st.year >= LAST) { st.playing = false; LC.notify?.(); }
    }
    const played = playYear(inst);
    if (played != null && played !== st.last) { st.last = played; LC.notify?.(); }
    if (played == null) st.last = -1;
    const year = listYear(inst);
    const byYear = inst.options.colour === 'year';
    const r = siteR(rc.webZoom);
    const edge = rc.theme.dark ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.95)';
    // Grey rings: the sites that had left the list by the year shown (today: all that have).
    const left = (s: Site) => { const g = gone(s); return g != null && (year == null || g <= year); };
    const colour = (s: Site) => (left(s) ? '#9aa0a6' : byYear ? yearColor(s.y) : CAT_COLOR[s.c]);
    const dots = siteDots(rc, inst);
    crowdOf<Site>(inst, SITES_APART).leaders(rc, colour);
    const danger: [number, number][] = [];
    for (const d of dots) {
      const s = d.it;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      if (left(s)) {
        ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 2; ctx.stroke();
        continue;
      }
      ctx.fillStyle = colour(s);
      ctx.fill();
      ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
      if (inDanger(s, year ?? LAST)) danger.push([d.x, d.y]);
    }
    ctx.strokeStyle = DANGER; ctx.lineWidth = 1.8;
    for (const p of danger) { ctx.beginPath(); ctx.arc(p[0], p[1], r + 2.6, 0, Math.PI * 2); ctx.stroke(); }
  },
  labels(rc, inst) {
    const picked = !!inst.options.pick;
    if (!doc || (rc.webZoom < 4 && !picked)) return;
    const color = rc.theme.dark ? '#ffe3b3' : '#7a4a00';
    // Only the best-known sites are named until the map is close (many official names are long); a few picked
    // ones always are.
    const minPop = picked ? 0 : rc.webZoom < 6 ? 90 : rc.webZoom < 8 ? 40 : 0;
    const crowd = crowdOf<Site>(inst, SITES_APART);
    for (const d of siteDots(rc, inst)) {
      const s = d.it;
      if (s.pop < minPop) continue;
      const l = { text: siteName(s), priority: 520 + Math.min(300, s.pop), size: 10.5, weight: 650, color, halo: rc.theme.labelHalo };
      // (To the right of its dot; one of a pile that has moved apart, on whichever side is free.)
      if (d.box) crowd.name(rc, d, l); else rc.labels.add({ ...l, x: d.x + 7, y: d.y, align: 'left' });
    }
  },
  legend(inst): Legend | null {
    if (!doc) return null;
    // (Before 1978 the legend says the list had not begun: ui/legend.ts, from then.from.)
    const past = thenListYear();
    const year = listYear(inst);
    const sites = visible(inst);
    const count = (f: (s: Site) => boolean) => sites.filter(f).length;
    const st = timeline(inst);
    // (At a past date the Time machine moves through the years: no timeline of its own.)
    const actions = past != null ? undefined : year == null
      ? [{ label: L('▶ Watch the list grow', '▶ Ver crecer la lista'), onClick: () => togglePlay(inst), primary: true }]
      : [{ label: L('Back to today’s list', 'Volver a la lista de hoy'), onClick: () => leaveTimeline(inst) }];
    const player: LegendPlayer | undefined = year == null || past != null ? undefined : {
      min: FIRST, max: LAST, value: year, playing: st.playing, speeds: SPEEDS, speed: st.speed,
      label: (v) => String(v),
      speedLabel: (v) => { const n = v.toLocaleString(appLocale()); return v === 1 ? L('1 year a second', '1 año por segundo') : L('{0} years a second', '{0} años por segundo', n); },
      onToggle: () => togglePlay(inst), onSeek: (v) => seek(inst, v), onSpeed: (v) => { st.speed = v; },
    };
    const removed = String(inst.options.show) === 'removed';
    const title = removed && year != null ? L('Removed from the list by {0}', 'Retirados de la lista hasta {0}', year)
      : past != null ? L('{0} World Heritage sites in {1}', '{0} sitios del Patrimonio Mundial en {1}', fmtNumber(sites.length), year)
      : year != null ? L('{0}: {1} sites', '{0}: {1} sitios', year, fmtNumber(sites.length))
      : removed ? L('Removed from the list', 'Retirados de la lista')
      : L('{0} World Heritage sites', '{0} sitios del Patrimonio Mundial', fmtNumber(sites.length));
    const note = past != null ? L('The sites on UNESCO’s list in {0}. Ringed in red: in danger then. Tap a site for its card.', 'Los sitios de la lista de la UNESCO en {0}. Con anillo rojo: en peligro en ese momento. Toca un sitio para ver su ficha.', year)
      : year != null ? L('The sites on the list in each year. Drag to any year, or change the speed.', 'Los sitios de la lista en cada año. Arrastra hasta cualquier año o cambia la velocidad.')
      : L('UNESCO’s list after its July 2026 session. Ringed in red: in danger. Tap a site for its card.', 'La lista de la UNESCO tras su sesión de julio de 2026. Con anillo rojo: en peligro. Toca un sitio para ver su ficha.');
    if (inst.options.colour === 'year') {
      return { kind: 'gradient', title, stops: SEQUENTIAL.plasma.slice(1), min: String(FIRST), max: String(LAST), note, actions, player };
    }
    if (removed) {
      return { kind: 'categories', title, items: sites.map((s) => ({ color: '#9aa0a6', label: `${siteName(s)} (${s.y}–${gone(s)})`, shape: 'dot' as const })), note: L('Sites taken off the list, and the years they were on it.', 'Sitios retirados de la lista y los años en que estuvieron en ella.'), actions, player };
    }
    return {
      kind: 'categories', title, note, actions, player,
      items: [
        { color: CAT_COLOR.c, label: `${catName('c', true)}: ${fmtNumber(count((s) => s.c === 'c'))}`, shape: 'dot' },
        { color: CAT_COLOR.n, label: `${catName('n', true)}: ${fmtNumber(count((s) => s.c === 'n'))}`, shape: 'dot' },
        { color: CAT_COLOR.m, label: `${catName('m', true)}: ${fmtNumber(count((s) => s.c === 'm'))}`, shape: 'dot' },
        { color: DANGER, label: `${L('In danger', 'En peligro')}: ${fmtNumber(count((s) => inDanger(s, year ?? LAST)))}`, shape: 'dash' },
      ],
    };
  },
  info(countryId) {
    if (!doc) return null;
    // At a past date: the country's sites on the list in that year (none before 1978).
    const year = thenListYear();
    if (year != null && year < FIRST) return null;
    const mine = doc.sites.filter((s) => s.cc.includes(countryId) && (year == null ? gone(s) == null : s.y <= year && (gone(s) == null || gone(s)! > year)));
    const label = year == null ? L('World Heritage sites', 'Sitios del Patrimonio de la Humanidad') : L('World Heritage sites in {0}', 'Sitios del Patrimonio de la Humanidad en {0}', year);
    if (!mine.length) return [{ label, value: '0', icon: '🏛️' }];
    const by = (c: Site['c']) => mine.filter((s) => s.c === c).length;
    const parts = (['c', 'n', 'm'] as const).filter((c) => by(c)).map((c) => `${by(c)} ${catName(c, true).toLowerCase().replace(/ \(.*\)/, '')}`);
    const rows: InfoRow[] = [{ label, value: `${mine.length} (${parts.join(', ')})`, icon: '🏛️' }];
    const dz = mine.filter((s) => inDanger(s, year ?? LAST));
    if (dz.length) rows.push({ label: L('In danger', 'En peligro'), value: dz.map(siteName).join(', '), icon: '⚠️' });
    return rows;
  },
  tap(_lon, _lat, inst, ui) {
    const s = crowdOf<Site>(inst, SITES_APART).pick(ui);
    if (!s) return false;
    siteCard(s, ui);
    return true;
  },
  // Sites by their name, in English or Spanish ("Machu Picchu", "Alhambra").
  searchHint: { en: 'World Heritage sites', es: 'sitios del Patrimonio de la Humanidad', ctx: 'lower case, inside a sentence' },
  async searchLoad() { if (!doc) { doc = await loadJSON<HeritageDoc>('layers/heritage.json'); byPop = doc.sites.slice().sort((a, b) => a.pop - b.pop); } },
  search(match) {
    const out: LayerHit[] = [];
    for (const s of doc?.sites ?? []) {
      const sc = Math.max(match(s.n[0]), match(s.n[1]));
      if (sc <= 0) continue;
      out.push({ label: siteName(s), sub: [catName(s.c), s.cc.map(countryName).join(', '), String(s.y)].filter(Boolean).join(' · '),
        icon: s.c === 'n' ? '🌿' : s.c === 'm' ? '⛰️' : '🏛️', lon: s.at[0], lat: s.at[1], score: sc + Math.min(10, s.pop / 20), wz: 9, dot: s,
        // Shown whatever the filter's options were (a removed site with the removed ones).
        prepare: (i) => { const want = gone(s) != null ? 'removed' : 'all'; if (!visible(i).includes(s)) { APP?.setOption(i.def.id, 'show', want); leaveTimeline(i); } },
        open: (ui) => siteCard(s, ui) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

/** A site's card: its picture, Wikipedia's summary, when it was listed, its criteria, UNESCO's page. */
function siteCard(s: Site, ui: LayerTapUi) {
    const rows: InfoRow[] = [];
    const left = gone(s);
    rows.push({ label: L('Listed', 'Inscrito'), value: left != null ? (s.x ? L('{0}; removed from the list in {1}', '{0}; retirado de la lista en {1}', s.y, s.x) : L('{0}; part of another site since {1}', '{0}; parte de otro sitio desde {1}', s.y, left)) : String(s.y), icon: '📅' });
    rows.push({ label: L('Category', 'Tipo'), value: catName(s.c), icon: s.c === 'n' ? '🌿' : s.c === 'm' ? '⛰️' : '🏰' });
    if (s.cc.length) rows.push({ label: s.cc.length > 1 ? L('Countries', 'Países') : L('Country', 'País'), value: s.cc.map(countryName).join(', '), icon: '📍' });
    if (s.cr.length) rows.push({ label: L('Criteria', 'Criterios'), value: s.cr.map((c) => `(${ROMAN[c]})`).join(' '), icon: '📜' });
    if (s.d?.length) {
      const now = inDanger(s);
      const spans = s.d.map(([a, b]) => (b == null ? L('since {0}', 'desde {0}', a) : `${a}–${b}`)).join(', ');
      rows.push({ label: now ? L('In danger', 'En peligro') : L('Was in danger', 'Estuvo en peligro'), value: spans, icon: '⚠️' });
    }
    const titles = { en: s.w[0], es: s.w[1] };
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    if (s.w[0] || s.w[1]) links.push({ label: 'Wikipedia', href: wikiHref(titles) });
    links.push({ label: 'UNESCO', href: `https://whc.unesco.org/${unescoLang()}/list/${s.ref}` });
    // ☆: into the trip, under the travel-guide city nearest to it.
    if (gone(s) == null) links.push(planLink({ id: `whs:${s.ref}`, kind: 'whs', n: [s.n[0], s.n[1] || s.n[0]], at: s.at, url: `https://whc.unesco.org/${unescoLang()}/list/${s.ref}`, why: [{ t: [`World Heritage since ${s.y}`, `Patrimonio Mundial desde ${s.y}`] }] }));
    const image = s.img ? Promise.resolve(commons(s.img)) : summary(titles).then((x) => x?.thumb ?? null);
    const name = siteName(s);
    const sub = [L('World Heritage', 'Patrimonio de la Humanidad'), s.cc.length === 1 ? countryName(s.cc[0]) : ''].filter(Boolean).join(' · ');
    ui.card(s.c === 'n' ? '🌿' : s.c === 'm' ? '⛰️' : '🏛️', name, sub, rows, links, [], image, summaryEl(titles));
}

// ---- Inventions map -----------------------------------------------------------------------------------------------
export interface Invention {
  id?: string; name: { en: string; es: string }; at: [number, number]; cat: string; icon: string; date: string; t: number;
  type?: string; place?: { en: string; es: string }; text: { en: string; es: string }; details?: { en: string; es: string };
  by?: { en: string; es: string }; wiki?: { en: string; es: string }; img?: string; story: string; step: number;
  whs?: { ref: number; y: number };
}
export interface Cat { id: string; name: { en: string; es: string }; icon: string; color: string }
let inventions: Invention[] = [];
let invCats = new Map<string, Cat>();
const AGES: { value: string; label: { en: string; es: string }; from: number; to: number }[] = [
  { value: 'all', label: { en: 'All ages', es: 'Todas las épocas' }, from: -Infinity, to: Infinity },
  { value: 'ancient', label: { en: 'Before 500', es: 'Antes de 500' }, from: -Infinity, to: 500 },
  { value: 'medieval', label: { en: '500–1500', es: '500–1500' }, from: 500, to: 1500 },
  { value: 'early', label: { en: '1500–1800', es: '1500–1800' }, from: 1500, to: 1800 },
  { value: '1800s', label: { en: '1800–1900', es: '1800–1900' }, from: 1800, to: 1900 },
  { value: '1900s', label: { en: '1900–2000', es: '1900–2000' }, from: 1900, to: 2000 },
  { value: 'now', label: { en: 'Since 2000', es: 'Desde 2000' }, from: 2000, to: Infinity },
];
export const tx2 = (x?: { en: string; es: string }) => (x ? (tx(x)) : '');
/** Years of a date string, for "12,000 years ago" or "1876". */
/** An invention's year as its story says it: from its date ("-36" is 36 BC; `t`, the year on a line with no year
 * zero, is one more for the years BC, so it read "35 BC" for the Long Count). */
export function when(it: Invention): string {
  const y = Number.parseInt(it.date, 10);
  if (!Number.isFinite(y)) return String(Math.floor(it.t));
  if (y < -10000) return L('{0} years ago', 'hace {0} años', fmtNumber(-y));
  if (y < 0) return L('{0} BC', '{0} a. C.', -y);
  if (y < 1000) return L('AD {0}', '{0} d. C.', y);
  return String(y);
}
/**
 * The year an invention was made, as the Time machine counts (then/when.ts): its date read as when() reads it (a date
 * before 10,000 BC is a time ago: "-3300000" is 3.3 million years ago; "-36" is 36 BC).
 */
export function madeIn(it: Invention): number {
  const y = Number.parseInt(it.date, 10);
  if (!Number.isFinite(y)) return fromAstro(Math.floor(it.t));
  return y < -10000 ? yearOfAgo(-y) : y;
}
const made = new Map<Invention, number>();
const madeOf = (it: Invention) => made.get(it) ?? made.set(it, madeIn(it)).get(it)!;
/** The inventions of the period and field chosen; at a past date (the Time machine), those made by then. */
function shownInventions(inst: LayerInstance): Invention[] {
  const age = AGES.find((a) => a.value === inst.options.age) ?? AGES[0];
  const cat = String(inst.options.field ?? 'all'), when = thenYear();
  return inventions.filter((it) => (it.type === 'invention' || it.type == null) && it.cat !== 'inventor' && it.cat !== 'lab' && it.cat !== 'event'
    && it.t >= age.from && it.t < age.to && (cat === 'all' || it.cat === cat) && begunBy(madeOf(it), when));
}
/** At a past date, an invention new at the time (made within windowOf of the date): ringed, and named first. */
const newThen = (it: Invention) => happeningAt(madeOf(it), null, thenYear());
/** Where an invention's place was at the date (in the deep past its continent has moved), or null: not drawn. */
const whereThen = (it: Invention) => thenPlace.at(it.at[0], it.at[1]);
export const NEW_RING = '#ffd43b';

/** The zoom from which inventions that overlap move apart (their markers are big: a city's would cover a country from far). */
export const INVENTIONS_APART = 7.5;
export const inventionSize = (z: number) => Math.max(15, Math.min(30, 11 + z * 3));
/** This frame's markers. */
const inventionDots = (rc: RenderCtx, inst: LayerInstance): Placed<Invention>[] => {
  const r = inventionSize(rc.webZoom) * 0.5;
  return crowdOf<Invention>(inst, INVENTIONS_APART).place(rc, () => shownInventions(inst).filter((it) => whereThen(it)), (it) => whereThen(it)!, () => r, (it) => (newThen(it) ? 2 * r : r), `${inst.options.age ?? 'all'}|${inst.options.field ?? 'all'}|${thenKey()}`);
};
export const inventionsMap: LayerDef = {
  id: 'inventions', category: 'culture', icon: '💡', kind: 'overlay', stackOrder: 4,
  name: { en: 'Where things were invented', es: 'Dónde se inventaron las cosas' },
  desc: { en: 'Inventions where they were made, from stone tools to the smartphone, by field and age.', es: 'Los inventos donde se hicieron, de las herramientas de piedra al teléfono inteligente, por campo y época.' },
  keywords: 'inventions inventors invention technology history inventos inventores tecnologia historia',
  credit: 'The Inventions stories of Time travel (Wikipedia)',
  // (The oldest: the first stone tools, 3.3 million years ago.)
  then: { what: { en: 'The inventions made by then, with the ones new at the time ringed', es: 'Los inventos hechos hasta entonces, con anillo los que eran nuevos en ese momento' }, from: yearOfAgo(3.3e6) },
  options: [
    { id: 'age', label: { en: 'Period', es: 'Época' }, type: 'select', default: 'all', choices: AGES.map((a) => ({ value: a.value, label: a.label })) },
    { id: 'field', label: { en: 'Field', es: 'Campo' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'All fields', es: 'Todos los campos' }, icon: '💡' },
      ...[['tools', '🪓', 'Tools and materials', 'Herramientas y materiales'], ['farming', '🌾', 'Farming and food', 'Agricultura y alimentos'],
        ['transport', '🚲', 'Getting around', 'Transporte'], ['flight', '✈️', 'Flight', 'Vuelo'], ['print', '📜', 'Paper and printing', 'Papel e imprenta'],
        ['communication', '📡', 'Messages and media', 'Mensajes y medios'], ['time', '⏱️', 'Time and measurement', 'Tiempo y medición'],
        ['optics', '🔭', 'Lenses and images', 'Lentes e imágenes'], ['energy', '⚡', 'Power and energy', 'Energía'], ['computing', '💻', 'Computing', 'Computación'],
        ['home', '🏠', 'Everyday things', 'Cosas de todos los días'], ['medicine', '💊', 'Medicine', 'Medicina'], ['weapons', '💥', 'Gunpowder and weapons', 'Pólvora y armas']]
        .map(([value, icon, en, sp]) => ({ value, icon, label: { en, es: sp } })),
    ] },
  ],
  async load() {
    if (inventions.length) return;
    const [items, index] = await Promise.all([
      loadJSON<{ items: Invention[] }>('inventions/items.json'),
      loadJSON<{ categories?: Cat[] }>('inventions/index.json').catch(() => ({ categories: [] as Cat[] })),
    ]);
    inventions = items.items;
    made.clear();
    invCats = new Map((index.categories ?? []).map((c) => [c.id, c]));
  },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc;
    const size = inventionSize(rc.webZoom);
    ctx.font = `${size * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const colour = (it: Invention) => invCats.get(it.cat)?.color ?? '#f39c12';
    const dots = inventionDots(rc, inst);
    crowdOf<Invention>(inst, INVENTIONS_APART).leaders(rc, colour);
    for (const d of dots) {
      if (newThen(d.it)) { ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5 + 3.5, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.72)' : 'rgba(255,255,255,0.85)'; ctx.fill();
      ctx.strokeStyle = colour(d.it); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = rc.theme.label; ctx.fillText(d.it.icon, d.x, d.y + 1);
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 3) return;
    const size = inventionSize(rc.webZoom);
    const crowd = crowdOf<Invention>(inst, INVENTIONS_APART);
    for (const d of inventionDots(rc, inst)) {
      crowd.name(rc, d, { text: tx2(d.it.name), sub: when(d.it), priority: newThen(d.it) ? 700 : 600, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo }, size * 0.8);
    }
  },
  legend(inst) {
    const shown = shownInventions(inst), n = shown.length, y = thenYear();
    const used = [...new Set(shown.map((it) => it.cat))].map((c) => invCats.get(c)).filter((c): c is Cat => !!c);
    const fresh = y == null ? 0 : shown.filter(newThen).length;
    return {
      kind: 'categories', title: y == null ? L('{0} inventions', '{0} inventos', n) : L('{0} inventions made by {1}', '{0} inventos hechos hasta {1}', n, dateText(y)),
      items: [
        ...(fresh ? [{ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', fresh), shape: 'dot' as const }] : []),
        ...used.map((c) => ({ color: c.color, label: tx2(c.name), icon: c.icon, shape: 'emoji' as const })),
      ],
      note: L('Where each was made or first shown. Tap one for its card and its story.', 'Dónde se hizo o se mostró cada uno. Toca uno para ver su ficha y su historia.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    const it = crowdOf<Invention>(inst, INVENTIONS_APART).pick(ui);
    if (!it) return false;
    inventionCard(it, ui);
    return true;
  },
  // Inventions by their name, and by who made them ("Edison").
  searchHint: { en: 'inventions', es: 'inventos' },
  async searchLoad() { await inventionsMap.load!({} as never, {} as never); },
  search(match) {
    const out: LayerHit[] = [];
    for (const it of inventions) {
      const sc = Math.max(match(it.name.en), match(it.name.es), it.by ? Math.max(match(it.by.en), match(it.by.es)) - 8 : 0);
      if (sc <= 0) continue;
      out.push({ label: tx2(it.name), sub: [when(it), it.place ? tx2(it.place) : '', it.by ? tx2(it.by) : ''].filter(Boolean).join(' · '),
        icon: it.icon, lon: it.at[0], lat: it.at[1], score: sc, wz: 9, dot: it,
        prepare: (i) => { if (!shownInventions(i).includes(it)) { APP?.setOption(i.def.id, 'age', 'all'); APP?.setOption(i.def.id, 'field', 'all'); } },
        open: (ui) => inventionCard(it, ui) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

/** An invention's card, which can open the story it comes from. */
function inventionCard(it: Invention, ui: LayerTapUi) {
    const rows: InfoRow[] = [{ label: L('When', 'Cuándo'), value: when(it), icon: '📅' }];
    if (it.place) rows.push({ label: L('Where', 'Dónde'), value: tx2(it.place), icon: '📍' });
    if (it.by) rows.push({ label: L('Invented by', 'Inventado por'), value: tx2(it.by), icon: '🧑‍🔬' });
    if (it.whs) rows.push({ label: L('World Heritage', 'Patrimonio de la Humanidad'), value: L('Since {0}', 'Desde {0}', it.whs.y), icon: '🏛️' });
    const notes = [tx2(it.text), it.details ? tx2(it.details) : ''].filter(Boolean);
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    if (it.wiki) links.push({ label: 'Wikipedia', href: wikiHref(it.wiki) });
    links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => APP?.emit('open-story', 'inventions', it.story, it.step) });
    const image = it.img ? Promise.resolve(commons(it.img)) : it.wiki ? summary(it.wiki).then((x) => x?.thumb ?? null) : undefined;
    const cat = invCats.get(it.cat);
    ui.card(it.icon, tx2(it.name), [cat ? `${cat.icon} ${tx2(cat.name)}` : '', L('Inventions', 'Inventos')].filter(Boolean).join(' · '), rows, links, notes, image);
}

// ---- Sports map (v0.73.0) -----------------------------------------------------------------------------------------
export type SportItem = Invention & { country?: string; life?: [string, string | null] };
let sportItems: SportItem[] = [];
let sportCats = new Map<string, Cat>();
const SPORT_AGES: typeof AGES = [
  { value: 'all', label: { en: 'All ages', es: 'Todas las épocas' }, from: -Infinity, to: Infinity },
  { value: 'old', label: { en: 'Before 1800', es: 'Antes de 1800' }, from: -Infinity, to: 1800 },
  { value: 'rules', label: { en: '1800–1900', es: '1800–1900' }, from: 1800, to: 1900 },
  { value: 'early', label: { en: '1900–1950', es: '1900–1950' }, from: 1900, to: 1950 },
  { value: 'late', label: { en: '1950–2000', es: '1950–2000' }, from: 1950, to: 2000 },
  { value: 'now', label: { en: 'Since 2000', es: 'Desde 2000' }, from: 2000, to: Infinity },
];
/** What an item is: a club or body, a ground, a match or moment, a rule book or writing, a person, a game of old. */
const SPORT_KINDS: { value: string; icon: string; label: { en: string; es: string }; types: string[] }[] = [
  { value: 'institution', icon: '🏛️', label: { en: 'Clubs, leagues and bodies', es: 'Clubes, ligas y organismos' }, types: ['institution'] },
  { value: 'site', icon: '🏟️', label: { en: 'Grounds and stadiums', es: 'Canchas y estadios' }, types: ['site', 'structure', 'place'] },
  { value: 'event', icon: '🏆', label: { en: 'Matches, finals and moments', es: 'Partidos, finales y momentos' }, types: ['event', 'games'] },
  { value: 'work', icon: '📜', label: { en: 'Rules and writings', es: 'Reglas y escritos' }, types: ['work', 'invention'] },
  { value: 'person', icon: '🧑', label: { en: 'People', es: 'Personas' }, types: ['person'] },
  { value: 'culture', icon: '🏺', label: { en: 'Games of old', es: 'Juegos antiguos' }, types: ['culture'] },
];
const sportKindOf = (it: SportItem) => SPORT_KINDS.find((k) => k.types.includes(it.type ?? ''))?.value ?? 'event';
/** An item's date as its story gives it: "26 October 1863", "May 1859", "1858", "1400 BC". */
export function sportWhen(it: SportItem): string {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(it.date);
  if (m) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1)));
    return d.toLocaleDateString(appLocale(), m[3] ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  return when(it);
}
const sportMade = new Map<SportItem, number>();
const sportYear = (it: SportItem) => sportMade.get(it) ?? sportMade.set(it, madeIn(it)).get(it)!;
/** The items of the sport, kind and age chosen; at a past date (the Time machine), those that had happened by then. */
function shownSports(inst: LayerInstance): SportItem[] {
  const age = SPORT_AGES.find((a) => a.value === inst.options.age) ?? SPORT_AGES[0];
  const sport = String(inst.options.sport ?? 'all'), kind = String(inst.options.kind ?? 'all'), y = thenYear();
  return sportItems.filter((it) => it.t >= age.from && it.t < age.to && (sport === 'all' || it.cat === sport)
    && (kind === 'all' || sportKindOf(it) === kind) && begunBy(sportYear(it), y));
}
const sportNew = (it: SportItem) => happeningAt(sportYear(it), null, thenYear());
const sportThere = (it: SportItem) => thenPlace.at(it.at[0], it.at[1]);
const sportDots = (rc: RenderCtx, inst: LayerInstance): Placed<SportItem>[] => {
  const r = inventionSize(rc.webZoom) * 0.5;
  return crowdOf<SportItem>(inst, INVENTIONS_APART).place(rc, () => shownSports(inst).filter((it) => sportThere(it)), (it) => sportThere(it)!, () => r, (it) => (sportNew(it) ? 2 * r : r), `${inst.options.age ?? 'all'}|${inst.options.sport ?? 'all'}|${inst.options.kind ?? 'all'}|${thenKey()}`);
};
export const sportsMap: LayerDef = {
  id: 'sports', category: 'culture', icon: '⚽', kind: 'overlay', stackOrder: 4,
  name: { en: 'Where sports were born', es: 'Dónde nacieron los deportes' },
  desc: { en: 'The ancient ball games, and the first clubs, grounds, rule books, matches and players of each sport, where they happened.', es: 'Los antiguos juegos de pelota, y los primeros clubes, canchas, reglamentos, partidos y jugadores de cada deporte, donde ocurrieron.' },
  keywords: 'sports sport football soccer rugby league american football gridiron canadian australian rules gaelic hurling camogie cricket baseball softball tennis badminton table tennis ping pong squash golf hockey ice hockey lacrosse polo basketball volleyball handball boxing wrestling judo karate taekwondo fencing sumo athletics track and field running swimming gymnastics cycling motor racing formula one horse racing skiing surfing clubs stadiums history deportes deporte futbol rugby criquet beisbol tenis golf hockey basquetbol baloncesto voleibol balonmano boxeo lucha esgrima atletismo natacion gimnasia ciclismo automovilismo hipica esqui surf clubes estadios historia',
  credit: 'The Sports through time stories of Time travel (Wikipedia)',
  then: { what: { en: 'What had happened by then, with what was new at the time ringed', es: 'Lo que había pasado hasta entonces, con anillo lo que era nuevo en ese momento' }, from: -1700 },
  options: [
    { id: 'sport', label: { en: 'Sport', es: 'Deporte' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'All sports', es: 'Todos los deportes' }, icon: '🏅' },
      // The categories of scripts/data/sports/_collection.json.
      { value: 'ancient', icon: '🏺', label: { en: 'Ancient and folk ball games', es: 'Juegos de pelota antiguos y populares' } },
      { value: 'football', icon: '⚽', label: { en: 'Football (soccer)', es: 'Fútbol' } },
      { value: 'rugby', icon: '🏉', label: { en: 'Rugby union', es: 'Rugby' } },
      { value: 'league', icon: '🏉', label: { en: 'Rugby league', es: 'Rugby league (rugby a 13)' } },
      { value: 'gridiron', icon: '🏈', label: { en: 'American football', es: 'Fútbol americano' } },
      { value: 'canadian', icon: '🏈', label: { en: 'Canadian football', es: 'Fútbol canadiense' } },
      { value: 'aussie', icon: '🏉', label: { en: 'Australian rules football', es: 'Fútbol australiano' } },
      { value: 'gaelic', icon: '☘️', label: { en: 'Gaelic football', es: 'Fútbol gaélico' } },
      { value: 'hurling', icon: '🏑', label: { en: 'Hurling and camogie', es: 'Hurling y camogie' } },
      { value: 'cricket', icon: '🏏', label: { en: 'Cricket', es: 'Críquet' } },
      { value: 'baseball', icon: '⚾', label: { en: 'Baseball and softball', es: 'Béisbol y sóftbol' } },
      { value: 'tennis', icon: '🎾', label: { en: 'Tennis', es: 'Tenis' } },
      { value: 'badminton', icon: '🏸', label: { en: 'Badminton', es: 'Bádminton' } },
      { value: 'tabletennis', icon: '🏓', label: { en: 'Table tennis', es: 'Tenis de mesa' } },
      { value: 'squash', icon: '🎾', label: { en: 'Squash', es: 'Squash' } },
      { value: 'golf', icon: '⛳', label: { en: 'Golf', es: 'Golf' } },
      { value: 'hockey', icon: '🏑', label: { en: 'Field hockey', es: 'Hockey sobre césped' } },
      { value: 'icehockey', icon: '🏒', label: { en: 'Ice hockey', es: 'Hockey sobre hielo' } },
      { value: 'lacrosse', icon: '🥍', label: { en: 'Lacrosse', es: 'Lacrosse' } },
      { value: 'polo', icon: '🐎', label: { en: 'Polo', es: 'Polo' } },
      { value: 'basketball', icon: '🏀', label: { en: 'Basketball', es: 'Básquetbol' } },
      { value: 'volleyball', icon: '🏐', label: { en: 'Volleyball', es: 'Vóleibol' } },
      { value: 'handball', icon: '🤾', label: { en: 'Handball', es: 'Handball' } },
      { value: 'boxing', icon: '🥊', label: { en: 'Boxing', es: 'Boxeo' } },
      { value: 'wrestling', icon: '🤼', label: { en: 'Wrestling', es: 'Lucha' } },
      { value: 'judo', icon: '🥋', label: { en: 'Judo', es: 'Judo' } },
      { value: 'karate', icon: '🥋', label: { en: 'Karate', es: 'Karate' } },
      { value: 'taekwondo', icon: '🥋', label: { en: 'Taekwondo', es: 'Taekwondo' } },
      { value: 'fencing', icon: '🤺', label: { en: 'Fencing', es: 'Esgrima' } },
      { value: 'sumo', icon: '⛩️', label: { en: 'Sumo', es: 'Sumo' } },
      { value: 'athletics', icon: '🏃', label: { en: 'Athletics', es: 'Atletismo' } },
      { value: 'swimming', icon: '🏊', label: { en: 'Swimming', es: 'Natación' } },
      { value: 'gymnastics', icon: '🤸', label: { en: 'Gymnastics', es: 'Gimnasia' } },
      { value: 'cycling', icon: '🚴', label: { en: 'Cycling', es: 'Ciclismo' } },
      { value: 'motorsport', icon: '🏎️', label: { en: 'Motor racing', es: 'Automovilismo y motociclismo' } },
      { value: 'horseracing', icon: '🏇', label: { en: 'Horse racing', es: 'Carreras de caballos' } },
      { value: 'skiing', icon: '⛷️', label: { en: 'Skiing', es: 'Esquí' } },
      { value: 'surfing', icon: '🏄', label: { en: 'Surfing', es: 'Surf' } },
    ] },
    { id: 'kind', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'Everything', es: 'Todo' }, icon: '🏅' },
      ...SPORT_KINDS.map(({ value, icon, label }) => ({ value, icon, label })),
    ] },
    { id: 'age', label: { en: 'Period', es: 'Época' }, type: 'select', default: 'all', choices: SPORT_AGES.map((a) => ({ value: a.value, label: a.label })) },
  ],
  async load() {
    if (sportItems.length) return;
    const [items, index] = await Promise.all([
      loadJSON<{ items: SportItem[] }>('sports/items.json'),
      loadJSON<{ categories?: Cat[] }>('sports/index.json').catch(() => ({ categories: [] as Cat[] })),
    ]);
    sportItems = items.items;
    sportMade.clear();
    sportCats = new Map((index.categories ?? []).map((c) => [c.id, c]));
  },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc;
    const size = inventionSize(rc.webZoom);
    ctx.font = `${size * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const colour = (it: SportItem) => sportCats.get(it.cat)?.color ?? '#2e7d32';
    const dots = sportDots(rc, inst);
    crowdOf<SportItem>(inst, INVENTIONS_APART).leaders(rc, colour);
    for (const d of dots) {
      if (sportNew(d.it)) { ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5 + 3.5, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.72)' : 'rgba(255,255,255,0.85)'; ctx.fill();
      ctx.strokeStyle = colour(d.it); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = rc.theme.label; ctx.fillText(d.it.icon, d.x, d.y + 1);
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 3) return;
    const size = inventionSize(rc.webZoom);
    const crowd = crowdOf<SportItem>(inst, INVENTIONS_APART);
    for (const d of sportDots(rc, inst)) {
      crowd.name(rc, d, { text: tx2(d.it.name), sub: when(d.it), priority: sportNew(d.it) ? 700 : 600, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo }, size * 0.8);
    }
  },
  legend(inst) {
    const shown = shownSports(inst), n = shown.length, y = thenYear();
    const used = [...sportCats.values()].filter((c) => shown.some((it) => it.cat === c.id));
    const fresh = y == null ? 0 : shown.filter(sportNew).length;
    return {
      kind: 'categories', title: y == null ? L('{0} places in the story of sport', '{0} lugares en la historia del deporte', n) : L('{0} places in the story of sport by {1}', '{0} lugares en la historia del deporte hasta {1}', n, dateText(y)),
      items: [
        ...(fresh ? [{ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', fresh), shape: 'dot' as const }] : []),
        ...used.map((c) => ({ color: c.color, label: tx2(c.name), icon: c.icon, shape: 'emoji' as const })),
      ],
      note: L('Where each club was founded, each ground opened, each rule book written and each match played. Tap one for its card and its story.', 'Dónde se fundó cada club, se abrió cada cancha, se escribió cada reglamento y se jugó cada partido. Toca uno para ver su ficha y su historia.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    const it = crowdOf<SportItem>(inst, INVENTIONS_APART).pick(ui);
    if (!it) return false;
    sportCard(it, ui);
    return true;
  },
  // Clubs, grounds, matches and players by name.
  searchHint: { en: 'clubs, grounds and players', es: 'clubes, estadios y jugadores' },
  async searchLoad() { await sportsMap.load!({} as never, {} as never); },
  search(match) {
    const out: LayerHit[] = [];
    for (const it of sportItems) {
      const sc = Math.max(match(it.name.en), match(it.name.es));
      if (sc <= 0) continue;
      const cat = sportCats.get(it.cat);
      out.push({ label: tx2(it.name), sub: [cat ? tx2(cat.name) : '', sportWhen(it), it.place ? tx2(it.place) : ''].filter(Boolean).join(' · '),
        icon: it.icon, lon: it.at[0], lat: it.at[1], score: sc, wz: 9, dot: it,
        prepare: (i) => { if (!shownSports(i).includes(it)) { APP?.setOption(i.def.id, 'age', 'all'); APP?.setOption(i.def.id, 'sport', 'all'); APP?.setOption(i.def.id, 'kind', 'all'); } },
        open: (ui) => sportCard(it, ui) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

/** A sports item's card, which can open the story it comes from. */
function sportCard(it: SportItem, ui: LayerTapUi) {
  const cat = sportCats.get(it.cat);
  const k = sportKindOf(it);
  const rows: InfoRow[] = [];
  if (cat) rows.push({ label: L('Sport', 'Deporte'), value: tx2(cat.name), icon: cat.icon });
  if (it.life) rows.push({ label: L('Life', 'Vida'), value: `${when({ ...it, date: it.life[0] })}–${it.life[1] ? when({ ...it, date: it.life[1] }) : ''}`, icon: '📅' });
  else rows.push({ label: k === 'institution' ? L('Founded', 'Fundado') : k === 'site' ? L('Opened', 'Apertura') : L('When', 'Cuándo'), value: sportWhen(it), icon: '📅' });
  if (it.place) rows.push({ label: L('Where', 'Dónde'), value: tx2(it.place), icon: '📍' });
  if (it.by) rows.push({ label: L('By', 'De'), value: tx2(it.by), icon: '✍️' });
  if (it.whs) rows.push({ label: L('World Heritage', 'Patrimonio de la Humanidad'), value: L('Since {0}', 'Desde {0}', it.whs.y), icon: '🏛️' });
  const notes = [tx2(it.text), it.details ? tx2(it.details) : ''].filter(Boolean);
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  if (it.wiki) links.push({ label: 'Wikipedia', href: wikiHref(it.wiki) });
  links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => APP?.emit('open-story', 'sports', it.story, it.step) });
  const image = it.img ? Promise.resolve(commons(it.img)) : it.wiki ? summary(it.wiki).then((x) => x?.thumb ?? null) : undefined;
  ui.card(it.icon, tx2(it.name), [cat ? `${cat.icon} ${tx2(cat.name)}` : '', L('Sports through time', 'El deporte a través del tiempo')].filter(Boolean).join(' · '), rows, links, notes, image);
}

export default function register(app: App) {
  APP = app;
  app.register([heritage, inventionsMap, sportsMap]);
}
