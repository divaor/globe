// Myths and legends of the world (v0.103.0): the stories people have told about how the world began, floods, heroes,
// monsters, tricksters and lost cities. The data is public/data/legends/legends.json, made by
// scripts/data/legends/build-legends.mjs (its README has the long names of the fields). Each story is a marker where it is
// set or was told, with its own sign, ringed in the colour of what lies behind it (something real, something people saw, an
// idea, somebody's invention): five colours that also read apart to the colour-blind. The options choose a theme, what lies behind the
// stories (something that happened, somebody who lived, nothing at all...) or one idea that many peoples share (a great flood,
// stolen fire). A tap opens its card: the story, what it meant, what lies behind it and how sure that is, what it is today, and
// the same idea elsewhere. At a past date (the Time machine) the stories already written down are whole, and those told
// aloud but not yet written, as far as anybody can argue, have a broken ring.
// Folk creatures (v0.106.0) is a second filter on the same data: only the stories about a creature (`cr`), chosen by the sort of
// being it is, and a card that also says what it looks like and how people kept it away or friendly.
import { L, lang, nm } from '../../app/i18n';
import { loadJSON } from '../../data/store';
import { h as el } from '../../ui/dom';
import { datedCard, type ShowCard } from '../../ui/card';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { Shell } from '../../ui/shell';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, LegendItem, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { begunBy, dateText, happeningAt, thenKey, thenPlace, thenYear } from '../../then/filters';
import { pick2 } from '../breeds-data';
import { CREATURE_KINDS, kin, kinCreatures, LEGEND_BEHIND, LEGEND_KINDS, LEGEND_MOTIFS, SURE, type Choice, type Legend } from '../legends-data';
import { LEGEND_STORIES } from '../legends-stories';
import { summary, wikiHref, tx2, NEW_RING, inventionSize, INVENTIONS_APART } from './heritage';

let APP: App | null = null;
let legends: Legend[] = [];
const byId = new Map<string, Legend>();
/** A story whose card opens when a filter does, and that filter. */
let pending: { story: string; filter: string } | null = null;
/** The stories, loaded once. */
export async function loadLegends(): Promise<Legend[]> {
  if (!legends.length) {
    legends = (await loadJSON<{ legends: Legend[] }>('legends/legends.json')).legends;
    for (const l of legends) byId.set(l.id, l);
  }
  return legends;
}
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
const inLang = (n: string[]) => n[Math.max(0, LANGS.indexOf(lang()))] ?? n[0];
const nameOf = (l: Legend) => inLang(l.n);
const kindOf = (l: Legend) => LEGEND_KINDS.find((k) => k.value === l.k) ?? LEGEND_KINDS[0];
const behindOf = (l: Legend) => LEGEND_BEHIND.find((b) => b.value === l.b)!;
/** How it stands at the date: written down by then, only told aloud, or not known of. */
const stateAt = (l: Legend, y: number | null): 'written' | 'told' | null => (y == null || begunBy(l.y, y) ? 'written' : l.t != null && begunBy(l.t, y) ? 'told' : null);
const fresh = (l: Legend) => happeningAt(l.y, null, thenYear());
const there = (l: Legend) => thenPlace.at(l.at[0], l.at[1]);
const countryName = (id: string) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; };

const opt = (inst: LayerInstance, k: string) => String(inst.options[k] ?? 'all');
const isCreatures = (inst: LayerInstance) => inst.def.id === 'creatures';
const optionsKey = (inst: LayerInstance) => inst.def.options!.map((o) => opt(inst, o.id)).join('|');
/** With both filters on, the creatures are drawn once, by their own. */
const apart = (inst: LayerInstance) => !isCreatures(inst) && !!APP?.isActive('creatures');
function shown(inst: LayerInstance): Legend[] {
  const s = opt(inst, 'sort'), k = opt(inst, 'theme'), b = opt(inst, 'behind'), m = opt(inst, 'idea'), y = thenYear(), only = isCreatures(inst), less = apart(inst);
  return legends.filter((l) => (only ? !!l.cr : !(less && l.cr)) && (s === 'all' || l.cr === s) && (k === 'all' || l.k === k) && (b === 'all' || l.b === b) && (m === 'all' || l.m.includes(m)) && stateAt(l, y));
}
/** Every option back to "all", so that any story shows. */
const clear = (inst: LayerInstance) => { for (const o of inst.def.options!) APP?.setOption(inst.def.id, o.id, 'all'); };
const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Legend>[] => {
  const r = inventionSize(rc.webZoom) * 0.5;
  return crowdOf<Legend>(inst, INVENTIONS_APART).place(rc, () => shown(inst).filter((l) => there(l)), (l) => there(l)!, () => r, () => r, `${optionsKey(inst)}|${apart(inst)}|${thenKey()}`);
};
const selected = (inst: LayerInstance) => (inst.state.sel ? byId.get(inst.state.sel as string) ?? null : null);
const sureText = (l: Legend) => [tx2(behindOf(l).label), l.s ? tx2(SURE[l.s]) : ''].filter(Boolean).join(' · ');

const part = (title: string, text: string, cls = '') => el('section', { class: `legend-part ${cls}`.trim() }, el('h4', null, title), el('p', null, text));

function openCard(l: Legend, ui: Pick<LayerTapUi, 'card'>, inst: LayerInstance) {
  inst.state.sel = l.id;
  LC.requestRender();
  const image = l.w[0] || l.w[1] ? summary({ en: l.w[0], es: l.w[1] }).then((x) => x?.thumb ?? null) : undefined;
  datedCard(ui.card as ShowCard, (show) => {
    const k = kindOf(l), cr = CREATURE_KINDS.find((c) => c.value === l.cr), b = behindOf(l), y = thenYear(), at = stateAt(l, y);
    const rows: InfoRow[] = [
      { label: L('Where', 'Dónde'), value: pick2(l.p), icon: '📍' },
      { label: L('Who tells it', 'Quién la cuenta'), value: pick2(l.pe), icon: '🧑‍🤝‍🧑' },
      { label: L('When it happens', 'Cuándo ocurre'), value: pick2(l.se), icon: '⏳' },
      { label: L('Oldest record', 'Registro más antiguo'), value: `${dateText(l.y)}: ${pick2(l.fi)}`, icon: '📜' },
      { label: L('What lies behind it', 'Qué hay detrás'), value: sureText(l), icon: b.icon },
    ];
    if (y != null) rows.unshift({ label: dateText(y), icon: '🕰️', value: at === 'written' ? L('Already written down', 'Ya estaba escrita') : at === 'told' ? L('Told aloud, not yet written down', 'Se contaba de viva voz, todavía sin escribir') : L('No trace of it yet', 'Todavía no hay rastro de ella') });
    if (l.c.length > 1) rows.push({ label: L('At home in', 'Es propia de'), value: l.c.map(countryName).join(', '), icon: '🗺️' });
    const like = l.cr ? kinCreatures(l, legends).map((o) => ({ why: CREATURE_KINDS.find((c) => c.value === l.cr), l: o }))
      : kin(l, legends).map((x) => ({ why: LEGEND_MOTIFS.find((m) => m.value === x.idea), l: x.l }));
    const extra = el('div', { class: 'legend-parts' },
      l.lo ? part(L('What it looks like', 'Cómo es'), pick2(l.lo)) : null,
      part(L('The story', 'La historia'), pick2(l.st)),
      l.wa ? part(L('To keep it away, or happy', 'Para alejarla o tenerla contenta'), pick2(l.wa)) : null,
      part(L('What it meant', 'Qué significaba'), pick2(l.me)),
      l.sa ? part(L('To those who believe it', 'Para quienes creen en ella'), pick2(l.sa[1])) : null,
      part(l.sa ? L('What historians know', 'Lo que saben los historiadores') : l.cr ? L('What lies behind it', 'Qué hay detrás') : L('What really happened?', '¿Qué pasó de verdad?'), pick2(l.bt)),
      l.th ? part(L('How old is it?', '¿Qué tan antigua es?'), pick2(l.th)) : null,
      part(L('Today', 'Hoy'), pick2(l.td)),
      like.length ? el('section', { class: 'legend-part' }, el('h4', null, l.cr ? L('Others like it elsewhere', 'Otras parecidas en otros lugares') : L('The same idea elsewhere', 'La misma idea en otros lugares')),
        el('div', { class: 'chip-row' }, like.map(({ why, l: o }) => {
          const btn = el('button', { type: 'button', class: 'pill', 'data-legend': o.id, title: tx2(why?.label) }, `${o.i} ${nameOf(o)}`);
          btn.addEventListener('click', () => go(o, inst.def.id));
          return btn;
        }))) : null,
      el('p', { class: 'legend-src' }, L('Sources: {0}', 'Fuentes: {0}', l.src.join(' · '))),
    );
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    const big = LEGEND_STORIES.get(l.id);
    if (big) links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => { window.atlas?.shell?.card.hide(); APP?.emit('open-story', 'myths', big.story, big.step, undefined, big.item); } });
    if (l.w[0] || l.w[1]) links.push({ label: 'Wikipedia', href: wikiHref({ en: l.w[0], es: l.w[1] }) });
    show(l.i, nameOf(l), [l.sa ? L('A sacred story of {0}', 'Una historia sagrada: {0}', pick2(l.sa[0])) : l.cr ? `${cr!.icon} ${tx2(cr!.label)}` : `${k.icon} ${tx2(k.label)}`, tx2(inst.def.name)].join(' · '), rows, links, [], image, extra);
  });
}
/** Opens a story's card on the map, with a filter that has it on and showing it. */
async function go(l: Legend, id = l.cr ? 'creatures' : 'legends') {
  if (!APP) return;
  pending = { story: l.id, filter: id };
  await APP.activate(id);
  const inst = APP.instance(id);
  if (!inst) return;
  if (!shown(inst).includes(l)) clear(inst);
  const shell = window.atlas?.shell;
  if (!shell) return;
  openCard(l, { card: (...a) => { shell.card.showCustom(...a); } }, inst);
  shell.frame(l.at[0], l.at[1], 24); // in the part of the map the card leaves free
}

const all = (icon: string, en: string, es: string): Choice => ({ value: 'all', icon, label: { en, es } });
/** What both filters do the same way: they draw, name, open and search the stories. */
const shared: Pick<LayerDef, 'load' | 'onOptionsChanged' | 'drawOverlay' | 'labels' | 'legend' | 'tap' | 'searchLoad' | 'search'> = {
  async load() { await loadLegends(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    if (pending && pending.filter === inst.def.id && byId.has(pending.story)) { inst.state.sel = pending.story; pending = null; }
    const { ctx } = rc, sel = selected(inst), y = thenYear();
    // The countries where the open card's story is at home (today's map only).
    if (sel && y == null) {
      const on = new Set(sel.c), color = behindOf(sel).color;
      ctx.beginPath();
      for (const s of rc.visibleShapes(rc.level.countries)) if (on.has(s.id)) rc.path(s.feature as never);
      ctx.globalAlpha = 0.2; ctx.fillStyle = color; ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.setLineDash([]); ctx.stroke(); ctx.globalAlpha = 1;
    }
    const size = inventionSize(rc.webZoom), list = dots(rc, inst);
    crowdOf<Legend>(inst, INVENTIONS_APART).leaders(rc, (l) => behindOf(l).color);
    ctx.font = `${size * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of list) {
      const l = d.it, told = stateAt(l, y) === 'told';
      if (fresh(l) || l === sel) { ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5 + 3.5, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.72)' : 'rgba(255,255,255,0.88)'; ctx.fill();
      ctx.strokeStyle = behindOf(l).color; ctx.globalAlpha = l.s === 'debated' ? 0.5 : 1; ctx.lineWidth = 2.4; ctx.setLineDash(told ? [3, 3] : []); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = told ? 0.6 : 1; ctx.fillStyle = rc.theme.label; ctx.fillText(l.i, d.x, d.y + 1); ctx.globalAlpha = 1;
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 2.8) return;
    const size = inventionSize(rc.webZoom), crowd = crowdOf<Legend>(inst, INVENTIONS_APART), sel = selected(inst);
    // Names of countries and cities keep off the middle of a sign, so that it can always be told.
    for (const d of dots(rc, inst)) rc.labels.reserve(d.x - size * 0.34, d.y - size * 0.34, d.x + size * 0.34, d.y + size * 0.34);
    for (const d of dots(rc, inst)) crowd.name(rc, d, { text: nameOf(d.it), sub: rc.webZoom >= 5 ? pick2(d.it.pe) : undefined, priority: d.it === sel ? 760 : fresh(d.it) ? 700 : 590, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo }, size * 0.8);
  },
  legend(inst) {
    const list = shown(inst), y = thenYear(), items: LegendItem[] = [];
    const n = y == null ? 0 : list.filter(fresh).length, told = y == null ? 0 : list.filter((l) => stateAt(l, y) === 'told').length;
    if (n) items.push({ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', n), shape: 'dot' });
    if (told) items.push({ color: '#9e9e9e', label: L('Broken ring: told aloud, not yet written down ({0})', 'Anillo cortado: se contaban, todavía sin escribir ({0})', told), shape: 'dash' });
    for (const b of LEGEND_BEHIND) { const c = list.filter((l) => l.b === b.value).length; if (c) items.push({ color: b.color, label: `${tx2(b.label)} (${c})`, icon: b.icon, shape: 'dot' }); }
    const doubt = list.filter((l) => l.s === 'debated').length;
    if (doubt) items.push({ color: 'rgba(198,40,40,0.45)', label: L('Paler ring: the link is debated ({0})', 'Anillo más pálido: el vínculo está en discusión ({0})', doubt), shape: 'dot' });
    return {
      kind: 'categories', items,
      title: isCreatures(inst) ? (y == null ? L('{0, plural, one {# creature} other {# creatures}}', '{0, plural, one {# criatura} other {# criaturas}}', list.length) : L('{0, plural, one {# creature} other {# creatures}} known by {1}', '{0, plural, one {# criatura conocida} other {# criaturas conocidas}} hasta {1}', list.length, dateText(y)))
        : y == null ? L('{0, plural, one {# story} other {# stories}}', '{0, plural, one {# historia} other {# historias}}', list.length) : L('{0, plural, one {# story} other {# stories}} known by {1}', '{0, plural, one {# historia conocida} other {# historias conocidas}} hasta {1}', list.length, dateText(y)),
      note: isCreatures(inst) ? L('Each where it was told of, ringed in the colour of what lies behind it. Tap one for what it looks like, its story and how to keep it away.', 'Cada una donde se contaba de ella, con el anillo del color de lo que hay detrás. Toca una para ver cómo es, su historia y cómo alejarla.')
        : L('Each where it is set or was told, ringed in the colour of what lies behind it. Tap one for the story and what it meant.', 'Cada una donde ocurre o donde se contaba, con el anillo del color de lo que hay detrás. Toca una para leer la historia y qué significaba.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    const l = crowdOf<Legend>(inst, INVENTIONS_APART).pick(ui);
    if (!l) { if (inst.state.sel) { inst.state.sel = null; LC.requestRender(); } return false; }
    openCard(l, ui, inst);
    return true;
  },
  async searchLoad() { await loadLegends(); },
  search(match, inst) {
    const out: LayerHit[] = [];
    for (const l of legends) {
      if (isCreatures(inst) !== !!l.cr) continue; // each is found once, by the filter that is about it
      const own = Math.max(match(nameOf(l)), match(l.n[0]) - 1, match(l.n[1]) - 1), also = l.a ? [...l.a[0], ...l.a[1]].map((n) => [n, match(n) - 2] as const).sort((a, b) => b[1] - a[1])[0] : undefined;
      const sc = Math.max(own, also?.[1] ?? 0);
      if (sc <= 0) continue;
      out.push({ label: nameOf(l), sub: [tx2(inst.def.name), pick2(l.p)].join(' · '), icon: l.i, lon: l.at[0], lat: l.at[1], score: sc, wz: 5.5, dot: l, ...(also && also[1] > own ? { also: also[0] } : {}),
        prepare: (i) => { if (!shown(i).includes(l)) clear(i); },
        open: (ui) => openCard(l, ui, inst) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};
const def: LayerDef = {
  id: 'legends', category: 'culture', icon: '🐉', kind: 'overlay', stackOrder: 4,
  name: { en: 'Myths and legends', es: 'Mitos y leyendas' },
  desc: { en: 'The stories people tell about how the world began, great floods, heroes, monsters, tricksters and lost cities. Where each is from, since when it is known, what it meant and what really lies behind it: an earthquake, somebody who lived, or a good invention. Pick one idea, such as stolen fire, to see all the peoples who tell it, or go back in time to see which were already written down.', es: 'Las historias que cuenta la gente sobre cómo empezó el mundo, grandes diluvios, héroes, monstruos, embaucadores y ciudades perdidas. De dónde es cada una, desde cuándo se conoce, qué significaba y qué hay de verdad detrás: un terremoto, alguien que vivió o un buen invento. Elige una idea, como el fuego robado, para ver todos los pueblos que la cuentan, o retrocede en el tiempo para ver cuáles ya estaban escritas.' },
  keywords: 'myth myths legend legends mythology folklore folk tale tales gods heroes monsters dragons creation flood trickster ghost lost city atlantis mito mitos leyenda leyendas mitología folclore cuento cuentos dioses héroes monstruos dragones creación diluvio fantasma ciudad perdida atlántida',
  credit: 'Written for this app from the old texts, collections of oral tradition, museums and studies named on each card (scripts/data/legends); pictures from Wikipedia',
  then: { what: { en: 'The stories known by then: whole rings are already written down, broken ones only told aloud', es: 'Las historias conocidas hasta entonces: las de anillo entero ya estaban escritas; las de anillo cortado solo se contaban' }, from: -40000 },
  options: [
    { id: 'theme', label: { en: 'Theme', es: 'Tema' }, type: 'select', default: 'all', choices: [all('🐉', 'All themes', 'Todos los temas'), ...LEGEND_KINDS] },
    { id: 'behind', label: { en: 'What lies behind it', es: 'Qué hay detrás' }, type: 'select', default: 'all', choices: [all('🔎', 'Anything', 'Cualquier cosa'), ...LEGEND_BEHIND.map(({ value, icon, label }) => ({ value, icon, label }))] },
    { id: 'idea', label: { en: 'One idea, many peoples', es: 'Una idea, muchos pueblos' }, type: 'select', default: 'all', choices: [all('🌍', 'Every idea', 'Todas las ideas'), ...LEGEND_MOTIFS] },
  ],
  searchHint: { en: 'legends', es: 'leyendas' },
  ...shared,
};

const creatures: LayerDef = {
  id: 'creatures', category: 'culture', icon: '👹', kind: 'overlay', stackOrder: 4,
  name: { en: 'Folk creatures', es: 'Criaturas del folclore' },
  desc: { en: 'The beings people have met at the well, on the mountain and under the bed: the yokai of Japan, the aluxes of the Maya, leprechauns, trolls, the domovoi behind the stove. What each looks like, its story, how people kept it away or kept it happy, and what lies behind it. Pick a sort, such as little people or spirits of the water, to see it around the world.', es: 'Los seres que la gente ha encontrado junto al pozo, en la montaña y debajo de la cama: los yōkai de Japón, los aluxes de los mayas, los leprechauns, los troles, el domovói detrás de la estufa. Cómo es cada uno, su historia, cómo lo alejaban o lo tenían contento y qué hay detrás. Elige un tipo, como la gente pequeña o los espíritus del agua, para verlo por todo el mundo.' },
  keywords: 'creature creatures monster monsters folklore yokai yōkai alux aluxes fairy fairies goblin elf elves troll spirit spirits ghost ghosts bogeyman beast beasts cryptid criatura criaturas monstruo monstruos folclore duende duendes hada hadas espíritu espíritus fantasma fantasmas coco espanto espantos seres mitológicos',
  credit: 'Written for this app from the old texts, collections of oral tradition, museums and studies named on each card (scripts/data/legends); pictures from Wikipedia',
  then: { what: { en: 'The creatures known by then: whole rings are already written down, broken ones only told aloud', es: 'Las criaturas conocidas hasta entonces: las de anillo entero ya estaban escritas; las de anillo cortado solo se contaban' }, from: -40000 },
  options: [
    { id: 'sort', label: { en: 'What sort of being', es: 'Qué tipo de ser' }, type: 'select', default: 'all', choices: [all('👹', 'Every sort', 'Todos los tipos'), ...CREATURE_KINDS] },
    { id: 'behind', label: { en: 'What lies behind it', es: 'Qué hay detrás' }, type: 'select', default: 'all', choices: [all('🔎', 'Anything', 'Cualquier cosa'), ...LEGEND_BEHIND.map(({ value, icon, label }) => ({ value, icon, label }))] },
  ],
  searchHint: { en: 'folk creatures', es: 'criaturas' },
  ...shared,
};

/** The stories at home in each country: their signs and names, for the countries' cards (a small file of its own); `f`, the folk creatures among them. */
interface Homes { n: [string, string, ...string[]][]; c: Record<string, number[]>; f: Record<string, number[]> }
let homes: Homes | null = null;

export default function register(app: App, shell: Shell) {
  APP = app;
  app.register([def, creatures]);
  // A story by its id (the end of the quiz Real, legend or a bit of both?).
  app.on('open-legend', (id) => void loadLegends().then(() => { const l = byId.get(String(id)); if (l) void go(l); }).catch(() => {}));
  for (const [d, of] of [[def, 'c'], [creatures, 'f']] as const) {
    shell.card.extraRows.push((id) => {
      const list = homes?.[of][id];
      if (!list?.length) return null;
      const names = list.slice(0, 3).map((i) => inLang(homes!.n[i].slice(1)));
      return [{ icon: d.icon, label: tx2(d.name), value: list.length > 3 ? L('{0} and {1} more', '{0} y {1} más', names.join(', '), list.length - 3) : names.join(', ') }];
    });
    shell.card.actions.push((id) => {
      if (!homes?.[of][id]?.length) return null;
      const b = el('button', { type: 'button', class: 'pill', 'data-legends': of === 'c' ? 'country' : 'creatures' }, `${d.icon} ${tx2(d.name)}`);
      b.addEventListener('click', () => void (async () => { await app.activate(d.id); app.flyToCountry(id); })());
      return b;
    });
  }
  void loadJSON<Homes>('legends/countries.json').then((d) => { homes = d; if (app.selection) shell.card.render(); }).catch(() => {});
}
