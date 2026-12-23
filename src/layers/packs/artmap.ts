// Art and architecture on the map (v0.27.0), from public/data/artguide (Wikidata):
// - Art museums: the museums of the art guide, sized by visitors a year.
// - Masterpieces: the best-known works where they hang, one dot a museum with how many there are, by kind and period.
// - Architectural styles: notable buildings with their architects, coloured by style.
// A tap opens the museum's, the work's or the building's card, which links to the city's guide. Close up, dots that
// overlap move apart, each with a line to its place (layers/crowd.ts), so every one can be tapped.
import { lang, fmtCompact, L } from '../../app/i18n';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { LayerDef, LayerHit, LayerInstance, LayerTapUi, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { loadArt, loadArch, nm, yearText, KINDS, PERIODS, type ArtData, type ArchData, type Work, type Museum, type Building } from '../../artguide/data';
import { museumCard, buildingCard, workCard, worksList } from '../../artguide/cards';
import { loadJourneys, journeysLoaded, journeyOf, startOf, whereAt, placeOf, stepYear, setFocus } from '../../artguide/journeys';
import { begunBy, dateText, dateTitle, thenKey, thenYear } from '../../then/filters';
import { datedCard } from '../../ui/card';
import { h } from '../../ui/dom';

let APP: App | null = null;
let art: ArtData | null = null;
let arch: ArchData | null = null;
const cityName = (id: string | null) => (id ? (window.atlas?.guide.cityLabel(id) ?? null) : null);
const openCity = (tab: string) => (city: string) => APP?.emit('open-guide', city, tab);
/** A work of a museum's card: its own card with its journey, the globe turned to show it. */
const openWork = (ui: LayerTapUi) => (w: Work) => { const a = window.atlas?.art; if (a) void a.openWork(w, ui.card); else workCard(ui.card, w, cityName(w.museum.city), openCity('art')); };

// ---- Art museums ------------------------------------------------------------------------------------------------
// (No founding years in the data: at a past date the Time machine shows today's museums, marked "today".)
const museumR = (m: Museum, z: number) => Math.max(4, Math.min(18, (m.visitors ? 3 + Math.sqrt(m.visitors / 1e6) * 5 : 4) * Math.min(1.6, 0.8 + z * 0.08)));
/** The zoom from which a city's museums move apart (and the buildings, which are many more: closer). */
const MUSEUMS_APART = 6, BUILDINGS_APART = 8.5;
/** This frame's museum dots. */
const museumDots = (rc: RenderCtx, inst: LayerInstance): Placed<Museum>[] =>
  crowdOf<Museum>(inst, MUSEUMS_APART).place(rc, () => art?.museums ?? [], (m) => m.at, (m) => museumR(m, rc.webZoom));
export const artMuseums: LayerDef = {
  id: 'art-museums', category: 'culture', icon: '🏛️', kind: 'overlay', stackOrder: 4,
  name: { en: 'Art museums', es: 'Museos de arte' },
  desc: { en: 'The museums of the art guide, sized by visitors a year; a tap shows their best-known works.', es: 'Los museos de la guía de arte, por visitantes al año; un toque muestra sus obras más conocidas.' },
  keywords: 'museum museums art gallery louvre prado visitors museos arte galería',
  credit: 'Wikidata (CC0)',
  async load() { art ??= await loadArt(); },
  drawOverlay(rc, inst) {
    if (!art) return;
    const { ctx } = rc;
    const crowd = crowdOf<Museum>(inst, MUSEUMS_APART);
    const dots = museumDots(rc, inst);
    crowd.leaders(rc, () => '#7c5cff');
    for (const p of dots) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.it.visitors ? 'rgba(124,92,255,0.75)' : 'rgba(124,92,255,0.45)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
  },
  labels(rc, inst) {
    if (!art || rc.webZoom < 2.5) return;
    const crowd = crowdOf<Museum>(inst, MUSEUMS_APART);
    for (const p of museumDots(rc, inst)) {
      crowd.name(rc, p, { text: nm(p.it), priority: 500 + Math.min(300, p.it.sl), size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  legend() {
    return { kind: 'categories', title: L('{0} art museums', '{0} museos de arte', art?.museums.length ?? ''),
      items: [{ color: 'rgba(124,92,255,0.75)', label: L('Bigger: more visitors a year', 'Más grande: más visitantes al año') }, { color: 'rgba(124,92,255,0.45)', label: L('Visitors not known', 'Visitantes desconocidos') }],
      note: L('Tap one for its best-known works and the city’s art guide. Close up, museums that overlap move apart.', 'Toca uno para ver sus obras más conocidas y la guía de arte de la ciudad. De cerca, los museos que se enciman se separan.') };
  },
  tap(_lon, _lat, inst, ui) {
    const m = crowdOf<Museum>(inst, MUSEUMS_APART).pick(ui);
    if (!m || !art) return false;
    museumCard(ui.card, m, art.byMuseum.get(m.id) ?? [], cityName(m.city), openCity('art'), undefined, openWork(ui));
    return true;
  },
  searchHint: { en: 'museums', es: 'museos' },
  async searchLoad() { art ??= await loadArt(); },
  search(match) {
    const out: LayerHit[] = [];
    for (const m of art?.museums ?? []) {
      const s = Math.max(match(m.name[0]), match(m.name[1]));
      if (s <= 0) continue;
      const works = art!.byMuseum.get(m.id) ?? [];
      out.push({ label: nm(m), sub: [cityName(m.city), m.visitors ? L('{0} visitors a year', '{0} visitantes al año', fmtCompact(m.visitors)) : null, works.length ? L('{0} works', '{0} obras', works.length) : null].filter(Boolean).join(' · '),
        icon: '🏛️', lon: m.at[0], lat: m.at[1], score: s + Math.min(10, m.sl / 30), wz: 13, dot: m,
        open: (ui) => museumCard(ui.card, m, works, cityName(m.city), openCity('art'), undefined, openWork(ui)) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

// ---- Masterpieces ---------------------------------------------------------------------------------------------------
// A dot is a place and the works there: today, a museum and the works it holds; "where they were made" (v0.67.0), the
// place each work was made or found; at a past date (the Time machine), where each work was then, from its journey
// (artguide/journeys.ts): there, still in the ground ("not yet found"), or not known (at the last place known).
type Spot = { at: [number, number]; place: string; state: 'there' | 'lost' | 'unsure' | 'origin'; works: Work[]; museum: Museum | null };
let worksMemo: { key: string; spots: Spot[]; unplaced: number } | null = null;
const worksKey = (inst: LayerInstance, when = thenYear()) => `${inst.options.kind ?? 'all'}|${inst.options.period ?? 'all'}|${inst.options.show ?? 'where'}|${thenKey(when)}|${journeysLoaded() ? 1 : 0}`;
/** The works of the kind and period chosen (and, at a past date, made by then). */
function chosenWorks(inst: LayerInstance, when: number | null): Work[] {
  const kind = String(inst.options.kind ?? 'all'), per = PERIODS.find((p) => p[0] === inst.options.period) ?? PERIODS[0];
  return (art?.works ?? []).filter((w) => (kind === 'all' || w.kind === kind) && (per[0] === 'all' || (w.year != null && w.year >= per[2] && w.year < per[3])) && begunBy(journeyOf(w.id)?.steps[0]?.y ?? w.year, when));
}
/** The places the filter shows, each with its works, the best known first (the same list until a choice or the date changes). */
function shownWorks(inst: LayerInstance): { spots: Spot[]; unplaced: number } {
  if (!art) return { spots: [], unplaced: 0 };
  const when = thenYear(), key = worksKey(inst, when);
  if (worksMemo?.key === key) return worksMemo;
  const spots = new Map<string, Spot>();
  let unplaced = 0;
  const add = (k: string, at: [number, number], place: string, state: Spot['state'], w: Work, museum: Museum | null = null) =>
    (spots.get(k) ?? spots.set(k, { at, place, state, works: [], museum }).get(k)!).works.push(w);
  const origins = inst.options.show === 'origin';
  for (const w of chosenWorks(inst, when)) {
    if (origins) {
      const o = startOf(journeyOf(w.id));
      if (o) add(`o${o.at![0].toFixed(2)},${o.at![1].toFixed(2)}`, o.at!, placeOf(o), 'origin', w); else unplaced++;
    } else if (when == null) add(w.museum.id, w.museum.at, nm(w.museum), 'there', w, w.museum);
    else {
      const where = whereAt(w, journeyOf(w.id), when);
      const st = where.state, step = where.step;
      if (!step?.at || (st !== 'there' && st !== 'lost' && st !== 'unsure')) { unplaced++; continue; }
      add(`${st}${step.at[0].toFixed(2)},${step.at[1].toFixed(2)}`, step.at, placeOf(step), st, w);
    }
  }
  for (const sp of spots.values()) sp.works.sort((x, y) => y.sl - x.sl);
  worksMemo = { key, spots: [...spots.values()], unplaced };
  return worksMemo;
}
const ORIGIN = '#ff8f3f';
/** This frame's dots. */
const workDots = (rc: RenderCtx, inst: LayerInstance): Placed<Spot>[] =>
  crowdOf<Spot>(inst, MUSEUMS_APART).place(rc, () => shownWorks(inst).spots, (x) => x.at, (x) => Math.max(7, Math.min(16, 5 + Math.sqrt(x.works.length) * 2.4)), (x) => 1 + x.works[0].sl, worksKey(inst));
/** What a work's line in a place's card says: where it is now, or at a date, how it was there. */
function spotSub(sp: Spot, when: number | null) {
  return (w: Work) => {
    const now = L('now in {0}', 'hoy en {0}', nm(w.museum));
    if (sp.state === 'origin') { const o = startOf(journeyOf(w.id)); return [o ? stepYear(o) : '', now].filter(Boolean).join(' · '); }
    if (sp.state === 'lost') return `${L('not yet found', 'aún sin encontrar')} · ${now}`;
    if (sp.state === 'unsure') return `${L('last place known', 'último lugar conocido')} · ${now}`;
    return when == null ? (w.year != null ? yearText(w.year) : '') : now;
  };
}
const spotMuseum = (ui: LayerTapUi, card: LayerTapUi['card'], sp: Spot, m: Museum) => museumCard(card, m, art?.byMuseum.get(m.id) ?? sp.works, cityName(m.city), openCity('art'), undefined, openWork(ui));
/** A place's card, with the works there at the date: drawn again at another one (v0.88.3), there may be others, or none. */
function spotCard(ui: LayerTapUi, inst: LayerInstance, sp: Spot) {
  const here = (x: Spot) => Math.abs(x.at[0] - sp.at[0]) < 0.01 && Math.abs(x.at[1] - sp.at[1]) < 0.01;
  datedCard(ui.card, (card) => {
    // Works there, some still in the ground and some last known there are different dots of the map: the kind tapped first.
    const all = shownWorks(inst).spots.filter(here), now = all.find((x) => x.state === sp.state) ?? all.sort((a, b) => b.works.length - a.works.length)[0];
    // Back to today: the museum that is there now, or else today's country, as a tap there would.
    if (thenYear() == null && inst.options.show !== 'origin') {
      if (now?.museum) spotMuseum(ui, card, now, now.museum); else window.atlas?.app.select(window.atlas.app.renderer.countryAt(sp.at[0], sp.at[1]));
      return;
    }
    drawSpot({ ...ui, card }, now ?? { ...sp, state: sp.state === 'origin' ? 'origin' : 'there', works: [] });
  });
}
/** A place's works (each opens with its journey), and lines from the place to where they are now. */
function drawSpot(ui: LayerTapUi, sp: Spot) {
  const when = thenYear();
  const title = sp.state === 'origin' ? L('Made or found here', 'Hechas o halladas aquí') : sp.state === 'lost' ? L('In the ground here, not yet found', 'Bajo tierra aquí, aún sin encontrar') : sp.state === 'unsure' ? L('Last known here', 'Vistas aquí por última vez') : L('Here then', 'Aquí entonces');
  const extra = h('div', { class: 'art-museum-extra' }, worksList(sp.works.slice(0, 20), openWork(ui), spotSub(sp, when)));
  const rows = [{ label: title, value: String(sp.works.length), icon: sp.state === 'lost' ? '⛏️' : sp.state === 'origin' ? '🎨' : '🖼️' }];
  ui.card(sp.state === 'origin' ? '🎨' : '🖼️', sp.place, when != null && sp.state !== 'origin' ? dateTitle(when) : L('Masterpieces', 'Obras maestras'), rows, [], [], undefined, extra);
  setFocus({ kind: 'origin', at: sp.at, works: sp.works, el: extra });
}
export const masterpieces: LayerDef = {
  id: 'masterpieces', category: 'culture', icon: '🖼️', kind: 'overlay', stackOrder: 4,
  name: { en: 'Masterpieces', es: 'Obras maestras' },
  desc: { en: 'The world’s best-known paintings, sculptures and treasures where they hang today, or where they were made or found; a tap shows each one’s journey.', es: 'Las pinturas, esculturas y tesoros más conocidos del mundo donde se exhiben hoy, o donde se hicieron o se hallaron; un toque muestra el recorrido de cada uno.' },
  keywords: 'masterpieces paintings sculpture art works mona lisa where museum origin journey provenance found looted obras maestras pinturas escultura origen recorrido hallada saqueada',
  credit: 'Wikidata (CC0)',
  // (The oldest dated work: the Antrea Net, about 9310 BC.)
  then: { what: { en: 'Where the works made by then were at that date: in the ground, a palace, a church or a museum', es: 'Dónde estaban entonces las obras ya hechas: bajo tierra, en un palacio, una iglesia o un museo' }, from: -9310 },
  options: [
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'where', choices: [
      { value: 'where', label: { en: 'Where they are (or were at the date)', es: 'Dónde están (o estaban en la fecha)' }, icon: '🏛️' },
      { value: 'origin', label: { en: 'Where they were made or found', es: 'Dónde se hicieron o hallaron' }, icon: '🎨' }] },
    { id: 'kind', label: { en: 'Kind', es: 'Tipo' }, type: 'select', default: 'all', choices: KINDS.map(([value, label, icon]) => ({ value, label, icon })) },
    { id: 'period', label: { en: 'Period', es: 'Época' }, type: 'select', default: 'all', choices: PERIODS.map(([value, label]) => ({ value, label })) },
  ],
  async load() { art ??= await loadArt(); await loadJourneys(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc;
    const crowd = crowdOf<Spot>(inst, MUSEUMS_APART);
    const dots = workDots(rc, inst);
    crowd.leaders(rc, (sp) => (sp.state === 'origin' ? ORIGIN : '#f5c542'));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of dots) {
      const sp = p.it, color = sp.state === 'origin' ? ORIGIN : '#f5c542';
      ctx.save();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (sp.state === 'lost') {
        ctx.fillStyle = 'rgba(20,20,20,0.55)'; ctx.fill(); ctx.setLineDash([3, 2.5]); ctx.lineWidth = 2.6; ctx.strokeStyle = color; ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = color;
      } else {
        if (sp.state === 'unsure') ctx.globalAlpha *= 0.5;
        ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
        ctx.fillStyle = '#1b1b1b';
      }
      ctx.font = '800 10.5px system-ui, sans-serif'; ctx.fillText(String(sp.works.length), p.x, p.y + 0.5);
      ctx.restore();
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 2.5) return;
    const crowd = crowdOf<Spot>(inst, MUSEUMS_APART);
    for (const p of workDots(rc, inst)) {
      const sp = p.it;
      crowd.name(rc, p, { text: nm(sp.works[0]), sub: sp.state === 'lost' ? `${sp.place} · ${L('not yet found', 'aún sin encontrar')}` : sp.place, priority: 400 + Math.min(300, sp.works[0].sl), size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  legend(inst) {
    const { spots, unplaced } = shownWorks(inst);
    const n = spots.reduce((s, x) => s + x.works.length, 0), count = (st: Spot['state']) => spots.filter((x) => x.state === st).reduce((s, x) => s + x.works.length, 0);
    const when = thenYear();
    if (inst.options.show === 'origin') {
      return { kind: 'categories', title: L('{0} masterpieces, where they were made or found', '{0} obras maestras, donde se hicieron o hallaron', n),
        items: [{ color: ORIGIN, label: L('A place: how many were made or found there', 'Un lugar: cuántas se hicieron o hallaron allí') }],
        note: `${L('Tap one for its works and lines to the museums that hold them now.', 'Toca uno para ver sus obras y líneas a los museos que las tienen hoy.')}${unplaced ? ` ${L('{0} others: where they were made isn’t recorded.', '{0} más: no consta dónde se hicieron.', unplaced)}` : ''}` };
    }
    if (when == null) {
      return { kind: 'categories', title: L('{0} masterpieces', '{0} obras maestras', n),
        items: [{ color: '#f5c542', label: L('A museum: how many of them it holds', 'Un museo: cuántas tiene') }],
        note: L('Each with the best-known work there. Tap one for its works, and a work for its journey: a line from where it was made or found to the museum.', 'Cada uno con la obra más conocida que tiene. Toca uno para ver sus obras, y una obra para ver su recorrido: una línea desde donde se hizo o se halló hasta el museo.') };
    }
    const items = [{ color: '#f5c542', label: L('There then ({0})', 'Allí entonces ({0})', count('there')) }];
    if (count('lost')) items.push({ color: 'rgba(20,20,20,0.55)', label: L('In the ground, not yet found ({0})', 'Bajo tierra, aún sin encontrar ({0})', count('lost')) });
    if (count('unsure')) items.push({ color: 'rgba(245,197,66,0.5)', label: L('Not known: at the last place known ({0})', 'No se sabe: en el último lugar conocido ({0})', count('unsure')) });
    return { kind: 'categories', title: L('{0} masterpieces made by {1}, where they were then', '{0} obras maestras hechas hasta {1}, donde estaban entonces', n, dateText(when)), items,
      note: `${L('From each work’s journey. Tap a place for its works.', 'Según el recorrido de cada obra. Toca un lugar para ver sus obras.')}${unplaced ? ` ${L('{0} more made by then: where they were isn’t recorded.', '{0} más hechas hasta entonces: no consta dónde estaban.', unplaced)}` : ''}` };
  },
  tap(_lon, _lat, inst, ui) {
    const sp = crowdOf<Spot>(inst, MUSEUMS_APART).pick(ui);
    if (!sp) return false;
    if (sp.museum && thenYear() == null && inst.options.show !== 'origin') spotMuseum(ui, ui.card, sp, sp.museum);
    else spotCard(ui, inst, sp);
    return true;
  },
  // Works by their title ("Las Meninas", "girl pearl earring") and artists ("Velázquez": their trail).
  searchHint: { en: 'works and artists', es: 'obras y artistas' },
  async searchLoad() { art ??= await loadArt(); },
  search(match) {
    if (!art) return [];
    const out: LayerHit[] = [];
    for (const w of art.works) {
      const s = Math.max(match(w.name[0]), match(w.name[1]));
      if (s <= 0) continue;
      out.push({ label: nm(w), sub: [w.artist ? nm(w.artist) : null, w.year != null ? String(w.year) : null, `${nm(w.museum)}${cityName(w.museum.city) ? `, ${cityName(w.museum.city)}` : ''}`].filter(Boolean).join(' · '),
        icon: '🖼️', lon: w.museum.at[0], lat: w.museum.at[1], score: s + Math.min(18, w.sl / 8), wz: 13, dot: w.museum,
        prepare: (i) => { for (const [k, v] of [['kind', 'all'], ['period', 'all'], ['show', 'where']]) if (i.options[k] !== v) APP?.setOption(i.def.id, k, v); },
        open: (ui) => workCard(ui.card, w, cityName(w.museum.city), openCity('art')) });
    }
    for (const a of art.artists) {
      const s = Math.max(match(a.name[0]), match(a.name[1]));
      if (s <= 0) continue;
      const ws = art.byArtist.get(a.id) ?? [];
      if (!ws.length) continue;
      const top = ws[0].museum, ms = new Set(ws.map((w) => w.museum.id)).size;
      out.push({ label: nm(a), sub: L('{0} works in {1} museums: the trail', '{0} obras en {1} museos: el recorrido', ws.length, ms), icon: '🧑‍🎨',
        lon: top.at[0], lat: top.at[1], score: s + 4 + Math.min(10, a.sl / 15), wz: 5, dot: top,
        open: () => void window.atlas?.art?.openArtist(a.id) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

// ---- Architectural styles ------------------------------------------------------------------------------------------
const STYLE_CHOICES = [['all', 'Every style', 'Todos los estilos'], ['ancient', 'Ancient', 'Antigua'], ['byzantine', 'Byzantine and Orthodox', 'Bizantina y ortodoxa'], ['islamic', 'Islamic', 'Islámica'],
  ['asian', 'Asian traditions', 'Tradiciones asiáticas'], ['romanesque', 'Romanesque', 'Románica'], ['gothic', 'Gothic', 'Gótica'], ['renaissance', 'Renaissance', 'Renacentista'], ['baroque', 'Baroque', 'Barroca'],
  ['neoclassical', 'Neoclassical', 'Neoclásica'], ['revival', 'Revivals and eclecticism', 'Historicismo y eclecticismo'], ['nouveau', 'Art Nouveau', 'Art nouveau y modernismo'], ['deco', 'Art Deco', 'Art déco'],
  ['modern', 'Modern', 'Moderna'], ['contemporary', 'Contemporary', 'Contemporánea']];
/** The buildings of the style chosen; at a past date (the Time machine), those begun by then. */
function shownBuildings(inst: LayerInstance) {
  const st = String(inst.options.style ?? 'all'), when = thenYear();
  return (arch?.buildings ?? []).filter((b) => b.style && (st === 'all' || b.style.key === st) && begunBy(b.year, when));
}
/** This frame's building dots; the better-known building keeps its place. */
function buildingDots(rc: RenderCtx, inst: LayerInstance): Placed<Building>[] {
  const r = Math.max(3, Math.min(7, 2 + rc.webZoom * 0.6));
  return crowdOf<Building>(inst, BUILDINGS_APART).place(rc, () => shownBuildings(inst), (b) => b.at, () => r, (b) => 1 + b.sl, `${inst.options.style ?? 'all'}|${thenKey()}`);
}
export const architecture: LayerDef = {
  id: 'architecture', category: 'culture', icon: '📐', kind: 'overlay', stackOrder: 4,
  name: { en: 'Architectural styles', es: 'Estilos arquitectónicos' },
  desc: { en: 'Notable buildings coloured by style, from Gothic cathedrals to Art Nouveau and today’s towers, with their architects.', es: 'Edificios destacados coloreados por estilo, de las catedrales góticas al art nouveau y las torres de hoy, con sus arquitectos.' },
  keywords: 'architecture architect buildings style gothic baroque art nouveau modern gaudi arquitectura arquitecto edificios estilo gotico barroco',
  credit: 'Wikidata (CC0)',
  // (Wikidata's start of a building; no end dates. The oldest: about 4000 BC.)
  then: { what: { en: 'The buildings begun by then', es: 'Los edificios empezados hasta entonces' }, from: -3999 },
  options: [{ id: 'style', label: { en: 'Style', es: 'Estilo' }, type: 'select', default: 'all', choices: STYLE_CHOICES.map(([value, en, sp]) => ({ value, label: { en, es: sp } })) }],
  async load() { arch ??= await loadArch(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc: RenderCtx, inst) {
    const { ctx } = rc;
    const crowd = crowdOf<Building>(inst, BUILDINGS_APART);
    const dots = buildingDots(rc, inst);
    crowd.leaders(rc, (b) => b.style!.color);
    for (const p of dots) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.it.style!.color; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 4) return;
    const crowd = crowdOf<Building>(inst, BUILDINGS_APART);
    for (const p of buildingDots(rc, inst)) {
      const b = p.it;
      crowd.name(rc, p, { text: nm(b), sub: b.architects[0] ? nm(b.architects[0]) : undefined, priority: 300 + Math.min(300, b.sl), size: 10, weight: 650, color: rc.theme.label, halo: rc.theme.labelHalo }, p.r + 7);
    }
  },
  legend(inst) {
    const shown = shownBuildings(inst);
    const used = (arch?.styles ?? []).filter((s) => shown.some((b) => b.style?.key === s.key));
    const when = thenYear();
    return { kind: 'categories', title: when == null ? L('{0} buildings by style', '{0} edificios por estilo', shown.length) : L('{0} buildings begun by {1}, by style', '{0} edificios empezados hasta {1}, por estilo', shown.length, dateText(when)),
      items: used.map((s) => ({ color: s.color, label: `${nm(s)} (${fmtCompact(shown.filter((b) => b.style?.key === s.key).length)})` })),
      note: when == null ? L('Buildings Wikidata gives a style for. Tap one for its architect.', 'Edificios con un estilo en Wikidata. Toca uno para ver su arquitecto.')
        : L('Buildings Wikidata gives a style and a start date for. Tap one for its architect.', 'Edificios con un estilo y una fecha de inicio en Wikidata. Toca uno para ver su arquitecto.') };
  },
  tap(_lon, _lat, inst, ui) {
    const b = crowdOf<Building>(inst, BUILDINGS_APART).pick(ui, 14);
    if (!b) return false;
    buildingCard(ui.card, b, cityName(b.city), openCity('buildings'));
    return true;
  },
  // Buildings by their name ("Sagrada Família") and architects ("Gaudí": their trail).
  searchHint: { en: 'buildings and architects', es: 'edificios y arquitectos' },
  async searchLoad() { arch ??= await loadArch(); },
  search(match) {
    if (!arch) return [];
    const out: LayerHit[] = [];
    for (const b of arch.buildings) {
      if (!b.style) continue;
      const s = Math.max(match(b.name[0]), match(b.name[1]));
      if (s <= 0) continue;
      out.push({ label: nm(b), sub: [b.architects[0] ? nm(b.architects[0]) : null, b.style ? nm(b.style) : null, cityName(b.city)].filter(Boolean).join(' · '),
        icon: '📐', lon: b.at[0], lat: b.at[1], score: s + Math.min(18, b.sl / 8), wz: 14, dot: b,
        prepare: (i) => { if (i.options.style !== 'all' && i.options.style !== b.style?.key) APP?.setOption(i.def.id, 'style', 'all'); },
        open: (ui) => buildingCard(ui.card, b, cityName(b.city), openCity('buildings')) });
    }
    for (const a of arch.architects) {
      const s = Math.max(match(a.name[0]), match(a.name[1]));
      if (s <= 0) continue;
      const bs = (arch.byArchitect.get(a.id) ?? []).filter((b) => b.style);
      if (!bs.length) continue;
      out.push({ label: nm(a), sub: L('{0} buildings: the trail', '{0} edificios: el recorrido', bs.length), icon: '👷',
        lon: bs[0].at[0], lat: bs[0].at[1], score: s + 2 + Math.min(10, a.sl / 15), wz: 6, dot: bs[0],
        open: () => void window.atlas?.art?.openArchitect(a.id) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

export default function register(app: App) {
  APP = app;
  app.register([artMuseums, masterpieces, architecture]);
}
