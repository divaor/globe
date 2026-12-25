// Homes of the world (v0.94.0): how people build their homes, everywhere, then and now. The data is
// public/data/homes/homes.json, made by scripts/data/homes/build-homes.mjs (its README has the long names of the
// fields). Each home is a dot where it is typical, coloured by what its walls are made of; the options choose a material or
// a problem it solves (cold, floods, earthquakes, a home that travels). A tap opens its card, with a picture, how it is built,
// how people live in it and how it is today, and lights up the countries where such homes are built. At a past date (the
// Time machine) the homes there were by then; those no longer lived in are hollow.
import { L, nm } from '../../app/i18n';
import { loadJSON } from '../../data/store';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { Shell } from '../../ui/shell';
import { homesHook } from '../../modes/stories';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, LegendItem, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { begunBy, dateText, happeningAt, thenKey, thenPlace, thenYear } from '../../then/filters';
import { pick2 } from '../breeds-data';
import { summary, wikiHref, tx2, NEW_RING } from './heritage';

type Two = [string, string];
export interface Home {
  id: string; n: Two; m: string; at: [number, number]; c: string[]; y: number; s: 'common' | 'fewer' | 'rare' | 'past'; a: string[];
  p: Two; pe: Two; wa: Two; ro: Two; fl?: Two; tx: Two; bu: Two; in: Two; td: Two; w: Two; wh?: Two; l?: number; k?: [string[], string[]];
  /** The story of "Homes, streets and daily life" that tells of it, and the step. */
  st?: [string, number];
}
interface Choice { value: string; icon: string; label: { en: string; es: string } }

/** What the walls are mainly made of. */
export const HOME_MAIN: (Choice & { color: string })[] = [
  { value: 'earth', icon: '🟤', color: '#ef8f3c', label: { en: 'Earth and mud', es: 'Tierra y barro' } },
  { value: 'wood', icon: '🪵', color: '#8d5524', label: { en: 'Wood', es: 'Madera' } },
  { value: 'plant', icon: '🌿', color: '#43a047', label: { en: 'Grass, palm, bamboo and bark', es: 'Paja, palma, bambú y corteza' } },
  { value: 'stone', icon: '🪨', color: '#78909c', label: { en: 'Stone', es: 'Piedra' } },
  { value: 'brick', icon: '🧱', color: '#d32f2f', label: { en: 'Brick', es: 'Ladrillo' } },
  { value: 'tent', icon: '⛺', color: '#fbc02d', label: { en: 'Felt, cloth and skins', es: 'Fieltro, tela y pieles' } },
  { value: 'dug', icon: '🕳️', color: '#7b1fa2', label: { en: 'Dug into the ground or the rock', es: 'Excavadas en la tierra o la roca' } },
  { value: 'snow', icon: '❄️', color: '#29b6f6', label: { en: 'Snow', es: 'Nieve' } },
  { value: 'concrete', icon: '🏗️', color: '#ec407a', label: { en: 'Concrete, steel and panels', es: 'Concreto, acero y paneles' } },
];
/** The problems a home solves. */
export const HOME_ANSWERS: Choice[] = [
  { value: 'cold', icon: '🥶', label: { en: 'Cold', es: 'Frío' } },
  { value: 'heat', icon: '🥵', label: { en: 'Heat', es: 'Calor' } },
  { value: 'rain', icon: '🌧️', label: { en: 'Heavy rain', es: 'Lluvia fuerte' } },
  { value: 'flood', icon: '🌊', label: { en: 'Water and floods', es: 'Agua e inundaciones' } },
  { value: 'wind', icon: '🌬️', label: { en: 'Wind and storms', es: 'Viento y tormentas' } },
  { value: 'snow', icon: '🌨️', label: { en: 'Deep snow', es: 'Mucha nieve' } },
  { value: 'quake', icon: '🫨', label: { en: 'Earthquakes', es: 'Terremotos' } },
  { value: 'moving', icon: '🐪', label: { en: 'A life on the move', es: 'Una vida en movimiento' } },
  { value: 'many', icon: '👨‍👩‍👧‍👦', label: { en: 'Many families together', es: 'Muchas familias juntas' } },
  { value: 'defence', icon: '🛡️', label: { en: 'Danger and attack', es: 'Peligros y ataques' } },
  { value: 'little', icon: '🪙', label: { en: 'Little room or money', es: 'Poco espacio o dinero' } },
];
const STATUS: Record<Home['s'], { icon: string; en: string; es: string }> = {
  common: { icon: '✅', en: 'Still built and lived in by many', es: 'Todavía se construye y muchos viven en ella' },
  fewer: { icon: '📉', en: 'Lived in, but few new ones are built', es: 'Habitada, pero se construyen pocas nuevas' },
  rare: { icon: '🛟', en: 'Few are left', es: 'Quedan pocas' },
  past: { icon: '🏺', en: 'No longer lived in', es: 'Ya nadie vive en ella' },
};

let APP: App | null = null;
let homes: Home[] = [];
const byId = new Map<string, Home>();
/** A home whose card opens when the filter does (from a story's card or a link). */
let pending: string | null = null;
/** The homes, loaded once (the filter, the quizzes and the stories' cards share them). */
export async function loadHomes(): Promise<Home[]> {
  if (!homes.length) {
    homes = (await loadJSON<{ homes: Home[] }>('homes/homes.json')).homes;
    for (const h of homes) byId.set(h.id, h);
  }
  return homes;
}
const mainOf = (h: Home) => HOME_MAIN.find((g) => g.value === h.m) ?? HOME_MAIN[0];
const answers = (h: Home) => h.a.map((v) => HOME_ANSWERS.find((x) => x.value === v)).filter((x): x is Choice => !!x);
const nameOf = (h: Home) => pick2(h.n);
const since = (h: Home) => (h.wh ? pick2(h.wh) : dateText(h.y));
const aliveThen = (h: Home, y: number | null) => (y == null ? true : begunBy(h.y, y) && (h.l == null || h.l >= y));
const fresh = (h: Home) => happeningAt(h.y, null, thenYear());
const there = (h: Home) => thenPlace.at(h.at[0], h.at[1]);
const countryName = (id: string) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; };

function shown(inst: LayerInstance): Home[] {
  const m = String(inst.options.material ?? 'all'), a = String(inst.options.answers ?? 'all'), s = String(inst.options.show ?? 'all'), y = thenYear();
  return homes.filter((h) => (m === 'all' || h.m === m) && (a === 'all' || h.a.includes(a)) && aliveThen(h, y) && (s === 'all' || (s === 'past' ? h.s === 'past' : h.s !== 'past')));
}
const radius = (z: number) => Math.max(4.5, Math.min(11, 3 + z * 1.4));
const APART = 6;
const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Home>[] =>
  crowdOf<Home>(inst, APART).place(rc, () => shown(inst).filter((h) => there(h)), (h) => there(h)!, () => radius(rc.webZoom), (h) => 1 + h.c.length / 10, `${inst.options.material ?? 'all'}|${inst.options.answers ?? 'all'}|${inst.options.show ?? 'all'}|${thenKey()}`);
const selected = (inst: LayerInstance) => (inst.state.sel ? byId.get(inst.state.sel as string) ?? null : null);

function card(h: Home, ui: LayerTapUi, inst: LayerInstance) {
  inst.state.sel = h.id;
  LC.requestRender();
  const g = mainOf(h);
  const rows: InfoRow[] = [
    { label: L('Where', 'Dónde'), value: pick2(h.p), icon: '📍' },
    { label: L('Whose home', 'De quién'), value: pick2(h.pe), icon: '🧑‍🤝‍🧑' },
    { label: L('Known since', 'Se conoce desde'), value: since(h), icon: '📅' },
    { label: L('Walls', 'Paredes'), value: pick2(h.wa), icon: g.icon },
    { label: L('Roof', 'Techo'), value: pick2(h.ro), icon: '🏠' },
  ];
  if (h.fl) rows.push({ label: L('Floor', 'Piso'), value: pick2(h.fl), icon: '🟫' });
  rows.push({ label: L('Its answer to', 'Responde a'), value: answers(h).map((x) => `${x.icon} ${tx2(x.label)}`).join(' · '), icon: '💡' });
  if (h.c.length > 1) rows.push({ label: L('Built in', 'Se construye en'), value: h.c.map(countryName).join(', '), icon: '🗺️' });
  const st = STATUS[h.s];
  rows.push({ label: L('Today', 'Hoy'), value: h.s === 'past' && h.l != null ? L('No longer lived in since about {0}', 'Ya nadie vive en ella desde hacia {0}', dateText(h.l)) : tx2(st), icon: st.icon });
  const notes = [pick2(h.tx), L('How it is built: {0}', 'Cómo se construye: {0}', pick2(h.bu)), L('Living in it: {0}', 'Cómo se vive en ella: {0}', pick2(h.in)), L('Now: {0}', 'Ahora: {0}', pick2(h.td))];
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  if (h.w[0] || h.w[1]) links.push({ label: 'Wikipedia', href: wikiHref({ en: h.w[0], es: h.w[1] }) });
  if (h.st) { const [story, step] = h.st; links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => APP?.emit('open-story', 'living', story, step) }); }
  const image = h.w[0] || h.w[1] ? summary({ en: h.w[0], es: h.w[1] }).then((x) => x?.thumb ?? null) : undefined;
  ui.card(g.icon, nameOf(h), [`${g.icon} ${tx2(g.label)}`, tx2(def.name)].join(' · '), rows, links, notes, image);
}

const def: LayerDef = {
  id: 'homes', category: 'culture', icon: '🏡', kind: 'overlay', stackOrder: 4,
  name: { en: 'Homes of the world', es: 'Casas del mundo' },
  desc: { en: 'How people build their homes, everywhere: gers, stilt houses, mud towers, igloos, cave homes, longhouses and today’s blocks and suburbs. What each is made of, who builds it, how it is lived in, and the cold, heat, floods or earthquakes it answers.', es: 'Cómo construye la gente sus casas en todas partes: gers, palafitos, torres de barro, iglús, casas cueva, casas comunales y los edificios y suburbios de hoy. De qué está hecha cada una, quién la construye, cómo se vive en ella y a qué frío, calor, inundación o terremoto responde.' },
  keywords: 'home homes house houses hut dwelling vernacular architecture traditional house building build construction yurt ger tipi tepee igloo stilt house longhouse adobe mud thatch cave house tent log cabin roundhouse farmhouse casa casas vivienda choza rancho bohio palafito ruca iglu yurta tienda maloca adobe barro paja construccion arquitectura vernacula tradicional',
  credit: 'Written for this app from encyclopaedias, museums, UNESCO and studies of vernacular architecture (scripts/data/homes); pictures from Wikipedia',
  then: { what: { en: 'The homes there were by then, with the ones new at the time ringed', es: 'Las casas que había hasta entonces, con anillo las que eran nuevas en ese momento' }, from: -25000 },
  options: [
    { id: 'answers', label: { en: 'Its answer to', es: 'Responde a' }, type: 'select', default: 'all', choices: [{ value: 'all', icon: '🌍', label: { en: 'Everything', es: 'Todo' } }, ...HOME_ANSWERS] },
    { id: 'material', label: { en: 'Made of', es: 'Hecha de' }, type: 'select', default: 'all', choices: [{ value: 'all', icon: '🏡', label: { en: 'Any material', es: 'Cualquier material' } }, ...HOME_MAIN.map(({ value, icon, label }) => ({ value, icon, label }))] },
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
      { value: 'all', icon: '🏡', label: { en: 'All homes', es: 'Todas las casas' } },
      { value: 'living', icon: '✅', label: { en: 'Homes lived in today', es: 'Casas habitadas hoy' } },
      { value: 'past', icon: '🏺', label: { en: 'Homes of the past', es: 'Casas del pasado' } },
    ] },
  ],
  async load() { await loadHomes(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    if (pending && byId.has(pending)) { inst.state.sel = pending; pending = null; }
    const { ctx } = rc, sel = selected(inst);
    // The countries where the open card's kind of home is built (today's map only).
    if (sel && thenYear() == null) {
      const g = mainOf(sel), on = new Set(sel.c);
      ctx.beginPath();
      for (const s of rc.visibleShapes(rc.level.countries)) if (on.has(s.id)) rc.path(s.feature as never);
      ctx.globalAlpha = 0.22; ctx.fillStyle = g.color; ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = g.color; ctx.lineWidth = 1.6; ctx.setLineDash([]); ctx.stroke(); ctx.globalAlpha = 1;
    }
    const list = dots(rc, inst), crowd = crowdOf<Home>(inst, APART);
    crowd.leaders(rc, (h) => mainOf(h).color);
    for (const d of list) {
      const h = d.it, g = mainOf(h);
      if (fresh(h) || h === sel) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 3, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 2.5; ctx.setLineDash([]); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      if (h.s === 'past') {
        ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.6)' : 'rgba(255,255,255,0.7)'; ctx.fill();
        ctx.setLineDash([2.5, 2]); ctx.strokeStyle = g.color; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = g.color; ctx.fill();
        ctx.strokeStyle = rc.theme.dark ? 'rgba(10,20,40,0.85)' : '#fff'; ctx.lineWidth = 1.3; ctx.stroke();
      }
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 2.6) return;
    const crowd = crowdOf<Home>(inst, APART), sel = selected(inst);
    for (const d of dots(rc, inst)) crowd.name(rc, d, { text: nameOf(d.it), sub: rc.webZoom >= 5 ? pick2(d.it.pe) : undefined, priority: (d.it === sel ? 760 : fresh(d.it) ? 700 : 540) + Math.min(d.it.c.length, 20), size: 10.5, weight: 650, color: rc.theme.label, halo: rc.theme.labelHalo, italic: d.it.s === 'past' }, d.r + 7);
  },
  legend(inst) {
    const list = shown(inst), y = thenYear(), items: LegendItem[] = [];
    const n = y == null ? 0 : list.filter(fresh).length;
    if (n) items.push({ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', n), shape: 'dot' });
    for (const g of HOME_MAIN) { const k = list.filter((h) => h.m === g.value).length; if (k) items.push({ color: g.color, label: `${tx2(g.label)} (${k})`, icon: g.icon, shape: 'dot' }); }
    const past = list.filter((h) => h.s === 'past').length;
    if (past) items.push({ color: '#9e9e9e', label: L('Hollow: no longer lived in ({0})', 'Huecas: ya nadie vive en ellas ({0})', past), shape: 'dash' });
    return {
      kind: 'categories', items,
      title: y == null ? L('{0, plural, one {# kind of home} other {# kinds of home}}', '{0, plural, one {# tipo de casa} other {# tipos de casa}}', list.length) : L('{0, plural, one {# kind of home} other {# kinds of home}} by {1}', '{0, plural, one {# tipo de casa} other {# tipos de casa}} hasta {1}', list.length, dateText(y)),
      note: L('Each where it is typical, coloured by what its walls are made of. Tap one to see how it is built and lived in, and the countries where it is found.', 'Cada una donde es típica, con el color del material de sus paredes. Toca una para ver cómo se construye, cómo se vive en ella y en qué países existe.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    const h = crowdOf<Home>(inst, APART).pick(ui);
    if (!h) { if (inst.state.sel) { inst.state.sel = null; LC.requestRender(); } return false; }
    card(h, ui, inst);
    return true;
  },
  searchHint: { en: 'homes', es: 'casas' },
  async searchLoad() { await loadHomes(); },
  search(match, inst) {
    const out: LayerHit[] = [];
    for (const h of homes) {
      const sc = Math.max(match(h.n[0]), match(h.n[1]), ...(h.k ? [...h.k[0], ...h.k[1]].map((n) => match(n) - 2) : [0]));
      if (sc <= 0) continue;
      const g = mainOf(h);
      out.push({ label: nameOf(h), sub: [tx2(def.name), pick2(h.p)].join(' · '), icon: g.icon, lon: h.at[0], lat: h.at[1], score: sc + Math.min(5, h.c.length), wz: 6, dot: h,
        prepare: (i) => { if (!shown(i).includes(h)) for (const k of ['material', 'answers', 'show']) APP?.setOption(i.def.id, k, 'all'); },
        open: (ui) => card(h, ui, inst) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

export default function register(app: App, shell: Shell) {
  APP = app;
  app.register([def]);
  // A home told in "Homes, streets and daily life": its story's card opens it here, ringed, with its countries lit.
  app.on('mode', (m) => { if (m === 'living') void loadHomes(); });
  homesHook.links = (it) => {
    const h = (it.id && byId.get(it.id)) || (it.wiki?.en && homes.find((x) => x.w[0] === it.wiki!.en));
    return h ? [{ label: L('On the {0} map', 'En el mapa de {0}', tx2(def.name)), onClick: () => void (async () => {
      await shell.leaveMode();
      pending = h.id;
      await app.activate('homes');
      app.flyTo(h.at[0], h.at[1], 5);
      LC.requestRender();
    })() }] : [];
  };
}
