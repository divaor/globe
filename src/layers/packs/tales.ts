// Fairy and folk tales of the world (v0.107.0): Cinderella, Anansi's pot, Momotaro, Juan Bobo. The data is
// public/data/tales/tales.json, made by scripts/data/tales/build-tales.mjs (its README has the long names of the fields).
// Each tale is a sign where the telling that made it known is at home, ringed by the age of its oldest record. A tap opens its
// card: the tale, what other tellings had, what it was for, and its journey: the versions people wrote down, numbered on the
// globe, with a line where one is known to come from another, a broken line where that is only argued, and none where two
// peoples just had the same idea. "Follow its journey" goes from one to the next. At a past date (the Time machine) the map
// has the tales told by then, and a card the versions written by then.
import { L, lang, nm } from '../../app/i18n';
import { loadJSON } from '../../data/store';
import { h as el } from '../../ui/dom';
import { datedCard, type ShowCard } from '../../ui/card';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { Shell } from '../../ui/shell';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, LegendItem, RenderCtx } from '../types';
import { geoDistance, geoInterpolate } from 'd3-geo';
import { crowdOf, type Placed } from '../crowd';
import { begunBy, dateText, happeningAt, thenKey, thenPlace, thenYear } from '../../then/filters';
import { pick2 } from '../breeds-data';
import { ageOf, kinTales, TALE_AGES, TALE_IDEAS, TALE_KINDS, versionsBy, type Choice, type Tale, type TaleVersion } from '../tales-data';
import { otherName } from '../legends-data';
import { TALE_STORIES } from '../tales-stories';
import { summary, wikiHref, tx2, NEW_RING, inventionSize, INVENTIONS_APART } from './heritage';

let APP: App | null = null;
let tales: Tale[] = [];
const byId = new Map<string, Tale>();
/** A tale whose card opens when the filter does. */
let pending: string | null = null;
export async function loadTales(): Promise<Tale[]> {
  if (!tales.length) {
    tales = (await loadJSON<{ tales: Tale[] }>('tales/tales.json')).tales;
    for (const t of tales) byId.set(t.id, t);
  }
  return tales;
}
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
const inLang = (n: string[]) => n[Math.max(0, LANGS.indexOf(lang()))] ?? n[0];
const nameOf = (t: Tale) => inLang(t.n);
const kindOf = (t: Tale) => TALE_KINDS.find((k) => k.value === t.k) ?? TALE_KINDS[0];
/** How it stands at the date: written down by then, only told aloud, or not known of. */
const stateAt = (t: Tale, y: number | null): 'written' | 'told' | null => (y == null || begunBy(t.y, y) ? 'written' : t.t != null && begunBy(t.t, y) ? 'told' : null);
const fresh = (t: Tale) => happeningAt(t.y, null, thenYear());
const there = (t: Tale) => thenPlace.at(t.at[0], t.at[1]);
const countryName = (id: string) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; };

const opt = (inst: LayerInstance, k: string) => String(inst.options[k] ?? 'all');
function shown(inst: LayerInstance): Tale[] {
  const k = opt(inst, 'kind'), m = opt(inst, 'idea'), y = thenYear();
  return tales.filter((t) => (k === 'all' || t.k === k) && (m === 'all' || t.m.includes(m)) && stateAt(t, y));
}
/** Every option back to "all", so that any tale shows. */
const clear = (inst: LayerInstance) => { for (const o of inst.def.options!) APP?.setOption(inst.def.id, o.id, 'all'); };
const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Tale>[] => {
  const r = inventionSize(rc.webZoom) * 0.5;
  return crowdOf<Tale>(inst, INVENTIONS_APART).place(rc, () => shown(inst).filter((t) => there(t)), (t) => there(t)!, () => r, () => r, `${opt(inst, 'kind')}|${opt(inst, 'idea')}|${thenKey()}`);
};
const selected = (inst: LayerInstance) => (inst.state.sel ? byId.get(inst.state.sel as string) ?? null : null);
/** The version being shown (its place in the list), while its journey is followed or after a tap on it. */
const stepOf = (inst: LayerInstance) => (inst.state.step as number | null) ?? null;

// ---- The journey

let timer = 0;
/** Stops following a journey. */
function halt(inst: LayerInstance) { clearTimeout(timer); timer = 0; inst.state.going = false; }
/** The part of the map with every version of a tale (never more than one side of the globe). */
function whole(t: Tale, vs: TaleVersion[]): { at: [number, number]; span: number } {
  // The middle of them all, so that a tale of Europe with one version in China and one in California shows Europe.
  const R = Math.PI / 180, m = [0, 0, 0];
  for (const { at: [x, y] } of vs) { m[0] += Math.cos(y * R) * Math.cos(x * R); m[1] += Math.cos(y * R) * Math.sin(x * R); m[2] += Math.sin(y * R); }
  const at: [number, number] = Math.hypot(...m) < 1e-6 ? t.at : [Math.atan2(m[1], m[0]) / R, Math.atan2(m[2], Math.hypot(m[0], m[1])) / R];
  const far = Math.max(...vs.map((v) => geoDistance(v.at, at))) / R;
  return { at, span: Math.min(150, Math.max(14, far * 2.5)) };
}
function stand(t: Tale, inst: LayerInstance, i: number | null) {
  inst.state.step = i;
  const shell = window.atlas?.shell, vs = versionsBy(t, thenYear());
  if (shell && vs.length) { const w = i == null ? whole(t, vs) : { at: vs[i].at, span: 26 }; shell.frame(w.at[0], w.at[1], w.span); }
  document.querySelectorAll('.tale-version').forEach((b, k) => b.classList.toggle('on', k === i));
  if (i != null) document.querySelectorAll('.tale-version')[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  LC.requestRender();
}
/** From the oldest version to the newest, a few seconds at each; then all of them. */
function follow(t: Tale, inst: LayerInstance, i = 0) {
  halt(inst);
  const vs = versionsBy(t, thenYear());
  if (inst.state.sel !== t.id || window.atlas?.shell.card.el.hidden) return;
  if (i >= vs.length) { stand(t, inst, null); return; }
  inst.state.going = true;
  stand(t, inst, i);
  timer = window.setTimeout(() => follow(t, inst, i + 1), 3200);
}
/** A line along the great circle, with the tip of an arrow short of the end. */
function route(rc: RenderCtx, a: [number, number], b: [number, number], sure: boolean) {
  const { ctx } = rc, f = geoInterpolate(a, b), color = rc.theme.dark ? '#ffd43b' : '#b45309';
  const draw = (w: number, ink: string) => {
    ctx.beginPath();
    let pen = false;
    for (let k = 0; k <= 48; k++) { const p = rc.project(...(f(k / 48) as [number, number])); if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; }
    ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.stroke();
  };
  ctx.setLineDash([]); draw(5, rc.theme.dark ? 'rgba(10,16,30,0.75)' : 'rgba(255,255,255,0.85)');
  ctx.setLineDash(sure ? [] : [7, 6]); draw(2.4, color); ctx.setLineDash([]);
  const tip = rc.project(b[0], b[1]), back = rc.project(...(f(0.93) as [number, number]));
  if (!tip || !back || Math.hypot(tip[0] - back[0], tip[1] - back[1]) < 2) return;
  const ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]), x = tip[0] - 11 * Math.cos(ang), y = tip[1] - 11 * Math.sin(ang);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9 * Math.cos(ang - 0.45), y - 9 * Math.sin(ang - 0.45)); ctx.lineTo(x - 9 * Math.cos(ang + 0.45), y - 9 * Math.sin(ang + 0.45)); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}
/** The open tale's versions: numbered, with their lines. */
function drawJourney(rc: RenderCtx, inst: LayerInstance, t: Tale) {
  const { ctx } = rc, vs = versionsBy(t, thenYear()), step = stepOf(inst), last = inst.state.going && step != null ? step : vs.length - 1;
  vs.forEach((v, i) => { if (v.f != null && i <= last) route(rc, vs[v.f].at, v.at, v.s === 'known'); });
  // (By the version's place in the list; one behind the globe has none.)
  const at: ([number, number] | null)[] = [];
  vs.forEach((v, i) => {
    if (i > last) return;
    const p = rc.project(v.at[0], v.at[1]);
    if (!p) { at.push(null); return; }
    // Two versions of one city stand side by side.
    let x = p[0]; const y = p[1];
    while (at.some((q) => q && Math.hypot(q[0] - x, q[1] - y) < 17)) x += 18;
    at.push([x, y]);
    const on = i === step, r = on ? 11 : 9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = on ? '#b45309' : ageOf(v.y).color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.font = `800 ${on ? 12 : 11}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = on ? '#ffffff' : ageOf(v.y).ink; ctx.fillText(String(i + 1), x, y + 0.5);
  });
  inst.state.spots = at;
}

// ---- The card

const part = (title: string, text: string) => el('section', { class: 'legend-part' }, el('h4', null, title), el('p', null, text));

function openCard(t: Tale, ui: Pick<LayerTapUi, 'card'>, inst: LayerInstance, step: number | null = null) {
  halt(inst);
  inst.state.sel = t.id; inst.state.step = step;
  LC.requestRender();
  const image = t.w[0] || t.w[1] ? summary({ en: t.w[0], es: t.w[1] }).then((x) => x?.thumb ?? null) : undefined;
  datedCard(ui.card as ShowCard, (show) => {
    const k = kindOf(t), y = thenYear(), at = stateAt(t, y), vs = versionsBy(t, y);
    const rows: InfoRow[] = [
      { label: L('Where', 'Dónde'), value: pick2(t.p), icon: '📍' },
      { label: L('Who tells the tale', 'Quién lo cuenta'), value: pick2(t.pe), icon: '🧑‍🤝‍🧑' },
      { label: L('Oldest record', 'Registro más antiguo'), value: `${dateText(t.y)}: ${pick2(t.v[0].by)}`, icon: '📜' },
    ];
    if (y != null) rows.unshift({ label: dateText(y), icon: '🕰️', value: at === 'written' ? L('Written down by then', 'Ya estaba escrito') : at === 'told' ? L('Told aloud, not yet written down', 'Se contaba de viva voz, todavía sin escribir') : L('Not known of yet', 'Todavía no se sabía de él') });
    if (t.c.length > 1) rows.push({ label: L('Told in', 'Se cuenta en'), value: t.c.map(countryName).join(', '), icon: '🗺️' });
    if (t.ty) rows.push({ label: L('In the folklorists’ catalogue', 'En el catálogo de los folcloristas'), value: t.ty, icon: '🗂️' });
    const versions = vs.map((v, i) => {
      const from = v.f == null ? '' : v.s === 'known' ? L('From version {0}', 'Viene de la versión {0}', v.f + 1) : L('Perhaps from version {0}', 'Quizá viene de la versión {0}', v.f + 1);
      const b = el('button', { type: 'button', class: `tale-version${i === stepOf(inst) ? ' on' : ''}`, 'data-version': String(i) },
        el('span', { class: 'tale-n', style: `background:${ageOf(v.y).color};color:${ageOf(v.y).ink}`, 'aria-hidden': 'true' }, String(i + 1)),
        el('span', { class: 'tale-v' }, el('b', null, `${dateText(v.y)} · ${pick2(v.p)}`), el('span', null, pick2(v.by)), el('span', null, pick2(v.wh)), from ? el('i', null, from) : null));
      b.addEventListener('click', () => { halt(inst); stand(t, inst, i); });
      return b;
    });
    const play = el('button', { type: 'button', class: 'pill', 'data-tale': 'follow' }, `🧭 ${L('Follow its journey', 'Seguir su viaje')}`);
    play.addEventListener('click', () => follow(t, inst));
    const like = kinTales(t, tales);
    const extra = el('div', { class: 'legend-parts' },
      part(L('The tale', 'El cuento'), pick2(t.st)),
      part(L('In other tellings', 'En otras versiones'), pick2(t.be)),
      versions.length ? el('section', { class: 'legend-part tale-journey' }, el('h4', null, L('The tale’s journey', 'El viaje del cuento')),
        el('p', { class: 'legend-src' }, L('The versions people wrote down. A line joins one to the version it comes from; a broken line, where that is only argued.', 'Las versiones que se escribieron. Una línea une cada una con la versión de la que viene; una línea cortada, donde solo se supone.')),
        el('div', { class: 'tale-list' }, ...versions), versions.length > 1 ? el('div', { class: 'chip-row' }, play) : null) : null,
      part(L('What it was for', 'Para qué se contaba'), pick2(t.me)),
      t.th ? part(L('How old is the tale?', '¿Qué tan antiguo es el cuento?'), pick2(t.th)) : null,
      part(L('Today', 'Hoy'), pick2(t.td)),
      like.length ? el('section', { class: 'legend-part' }, el('h4', null, L('The same idea in other tales', 'La misma idea en otros cuentos')),
        el('div', { class: 'chip-row' }, like.map(({ idea, t: o }) => {
          const btn = el('button', { type: 'button', class: 'pill', 'data-legend': o.id, title: tx2(TALE_IDEAS.find((m) => m.value === idea)?.label) }, `${o.i} ${nameOf(o)}`);
          btn.addEventListener('click', () => void go(o));
          return btn;
        }))) : null,
      el('p', { class: 'legend-src' }, L('Sources: {0}', 'Fuentes: {0}', t.src.join(' · '))),
    );
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    const big = TALE_STORIES[t.id];
    if (big) links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => { halt(inst); window.atlas?.shell?.card.hide(); APP?.emit('open-story', big[0], big[1], big[2], undefined, big[3]); } });
    if (t.w[0] || t.w[1]) links.push({ label: 'Wikipedia', href: wikiHref({ en: t.w[0], es: t.w[1] }) });
    show(t.i, nameOf(t), `${k.icon} ${tx2(k.label)} · ${tx2(def.name)}`, rows, links, [], image, extra);
  });
}
/** Opens a tale's card on the map, with the filter on and showing it, and all its journey in view. */
async function go(t: Tale) {
  if (!APP) return;
  pending = t.id;
  await APP.activate(def.id);
  const inst = APP.instance(def.id);
  if (!inst) return;
  if (!shown(inst).includes(t)) clear(inst);
  const shell = window.atlas?.shell;
  if (!shell) return;
  openCard(t, { card: (...a) => { shell.card.showCustom(...a); } }, inst);
  stand(t, inst, null);
}

const all = (icon: string, en: string, es: string): Choice => ({ value: 'all', icon, label: { en, es } });
const def: LayerDef = {
  id: 'tales', category: 'culture', icon: '📖', kind: 'overlay', stackOrder: 4,
  name: { en: 'Fairy and folk tales', es: 'Cuentos de hadas y populares' },
  desc: { en: 'The tales people tell children and each other, from Cinderella to Juan Bobo, each where the telling that made it known is at home. A card tells the tale, what older tellings had that ours left out, what it was for, and its journey: the versions people wrote down, with their years, drawn on the globe.', es: 'Los cuentos que la gente cuenta a los niños y entre sí, de la Cenicienta a Juan Bobo, cada uno donde es propia la versión que lo hizo conocido. Una ficha cuenta el cuento, lo que había en versiones más viejas y la nuestra dejó fuera, para qué se contaba y su viaje: las versiones que se escribieron, con sus años, dibujadas en el globo.' },
  keywords: 'tale tales fairy fairytale folk folktale fable fables story stories children grimm perrault andersen aesop basile cinderella cuento cuentos hadas fábula fábulas historias niños infantiles grimm perrault andersen esopo cenicienta',
  credit: 'Written for this app from the old collections and the folklorists\' studies named on each card (scripts/data/tales); pictures from Wikipedia',
  then: { what: { en: 'The tales told by then: whole rings are already written down, broken ones only told aloud', es: 'Los cuentos que se contaban hasta entonces: los de anillo entero ya estaban escritos; los de anillo cortado solo se contaban' } },
  options: [
    { id: 'kind', label: { en: 'What kind of tale', es: 'Qué tipo de cuento' }, type: 'select', default: 'all', choices: [all('📖', 'Every kind', 'Todos los tipos'), ...TALE_KINDS] },
    { id: 'idea', label: { en: 'One idea, many tales', es: 'Una idea, muchos cuentos' }, type: 'select', default: 'all', choices: [all('🌍', 'Every idea', 'Todas las ideas'), ...TALE_IDEAS] },
  ],
  searchHint: { en: 'tales', es: 'cuentos' },
  async load() { await loadTales(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    if (pending && byId.has(pending)) { inst.state.sel = pending; pending = null; }
    const { ctx } = rc, sel = selected(inst), y = thenYear();
    if (sel && y == null) {
      const on = new Set(sel.c);
      ctx.beginPath();
      for (const s of rc.visibleShapes(rc.level.countries)) if (on.has(s.id)) rc.path(s.feature as never);
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#9550c6'; ctx.fill(); ctx.globalAlpha = 1;
    }
    const size = inventionSize(rc.webZoom), list = dots(rc, inst);
    // With a card open, the other tales step back so that its journey reads.
    const dim = sel ? 0.28 : 1;
    if (!sel) crowdOf<Tale>(inst, INVENTIONS_APART).leaders(rc, (t) => ageOf(t.y).color);
    ctx.font = `${size * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of list) {
      const t = d.it, told = stateAt(t, y) === 'told', a = t === sel ? 1 : dim;
      if (t === sel) continue; // its journey is drawn instead
      ctx.globalAlpha = a;
      if (fresh(t)) { ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5 + 3.5, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.72)' : 'rgba(255,255,255,0.88)'; ctx.fill();
      ctx.strokeStyle = ageOf(t.y).color; ctx.lineWidth = 2.6; ctx.setLineDash(told ? [3, 3] : []); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = told ? 0.6 * a : a; ctx.fillStyle = rc.theme.label; ctx.fillText(t.i, d.x, d.y + 1); ctx.globalAlpha = 1;
    }
    if (sel) drawJourney(rc, inst, sel);
  },
  labels(rc, inst) {
    const sel = selected(inst);
    if (sel) {
      // The open tale's versions: their years, and nothing else over their numbers.
      const vs = versionsBy(sel, thenYear()), step = stepOf(inst), spots = (inst.state.spots as ([number, number] | null)[] | undefined) ?? [];
      for (const p of spots) if (p) rc.labels.reserve(p[0] - 10, p[1] - 10, p[0] + 10, p[1] + 10);
      spots.forEach((p, i) => { if (p && vs[i]) rc.labels.add({ text: dateText(vs[i].y), sub: rc.webZoom >= 2.2 || i === step ? pick2(vs[i].p) : undefined, x: p[0], y: p[1] + 19, priority: i === step ? 1500 : 1200, size: 11, weight: 800, color: rc.theme.label, halo: rc.theme.labelHalo }); });
      return;
    }
    if (rc.webZoom < 2.8) return;
    const size = inventionSize(rc.webZoom), crowd = crowdOf<Tale>(inst, INVENTIONS_APART);
    for (const d of dots(rc, inst)) rc.labels.reserve(d.x - size * 0.34, d.y - size * 0.34, d.x + size * 0.34, d.y + size * 0.34);
    for (const d of dots(rc, inst)) crowd.name(rc, d, { text: nameOf(d.it), sub: rc.webZoom >= 5 ? pick2(d.it.pe) : undefined, priority: fresh(d.it) ? 700 : 590, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
  },
  legend(inst) {
    const list = shown(inst), y = thenYear(), items: LegendItem[] = [];
    const n = y == null ? 0 : list.filter(fresh).length, told = y == null ? 0 : list.filter((t) => stateAt(t, y) === 'told').length;
    if (n) items.push({ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', n), shape: 'dot' });
    if (told) items.push({ color: '#9e9e9e', label: L('Broken ring: told aloud, not yet written down ({0})', 'Anillo cortado: se contaban, todavía sin escribir ({0})', told), shape: 'dash' });
    for (const a of TALE_AGES) { const c = list.filter((t) => ageOf(t.y) === a).length; if (c) items.push({ color: a.color, label: `${tx2(a.label)} (${c})`, shape: 'dot' }); }
    return {
      kind: 'categories', items,
      title: y == null ? L('{0, plural, one {# tale} other {# tales}}', '{0, plural, one {# cuento} other {# cuentos}}', list.length) : L('{0, plural, one {# tale} other {# tales}} told by {1}', '{0, plural, one {# cuento que se contaba} other {# cuentos que se contaban}} hasta {1}', list.length, dateText(y)),
      note: L('Each where the telling that made it known is at home; the darker the ring, the older its first record. Tap one for the tale and its journey.', 'Cada uno donde es propia la versión que lo hizo conocido; cuanto más oscuro el anillo, más antiguo su primer registro. Toca uno para ver el cuento y su viaje.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    // A numbered version of the open tale.
    const sel = selected(inst), spots = (inst.state.spots as ([number, number] | null)[] | undefined) ?? [];
    if (sel) { const i = spots.findIndex((p) => p && Math.hypot(p[0] - ui.x, p[1] - ui.y) < 16); if (i >= 0) { openCard(sel, ui, inst, i); requestAnimationFrame(() => document.querySelectorAll('.tale-version')[i]?.scrollIntoView({ block: 'nearest' })); return true; } }
    const t = crowdOf<Tale>(inst, INVENTIONS_APART).pick(ui);
    if (!t) { if (inst.state.sel) { halt(inst); inst.state.sel = null; inst.state.step = null; LC.requestRender(); } return false; }
    openCard(t, ui, inst);
    return true;
  },
  async searchLoad() { await loadTales(); },
  search(match, inst) {
    const out: LayerHit[] = [];
    for (const t of tales) {
      const own = Math.max(match(nameOf(t)), match(t.n[0]) - 1, match(t.n[1]) - 1), also = otherName(t, match);
      const sc = Math.max(own, also?.[1] ?? 0);
      if (sc <= 0) continue;
      out.push({ label: nameOf(t), sub: [tx2(def.name), pick2(t.p)].join(' · '), icon: t.i, lon: t.at[0], lat: t.at[1], score: sc, wz: 4.5, dot: t, ...(also && also[1] > own ? { also: also[0] } : {}),
        prepare: (i) => { if (!shown(i).includes(t)) clear(i); },
        open: (ui) => { openCard(t, ui, inst); stand(t, inst, null); } });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

/** The tales at home in each country: their signs and names, for the countries' cards (a small file of its own). */
interface Homes { n: [string, string, ...string[]][]; c: Record<string, number[]> }
let homes: Homes | null = null;

export default function register(app: App, shell: Shell) {
  APP = app;
  app.register([def]);
  app.on('open-tale', (id) => void loadTales().then(() => { const t = byId.get(String(id)); if (t) void go(t); }).catch(() => {}));
  shell.card.extraRows.push((id) => {
    const list = homes?.c[id];
    if (!list?.length) return null;
    const names = list.slice(0, 3).map((i) => inLang(homes!.n[i].slice(1)));
    return [{ icon: def.icon, label: tx2(def.name), value: list.length > 3 ? L('{0} and {1} more', '{0} y {1} más', names.join(', '), list.length - 3) : names.join(', ') }];
  });
  shell.card.actions.push((id) => {
    if (!homes?.c[id]?.length) return null;
    const b = el('button', { type: 'button', class: 'pill', 'data-legends': 'tales' }, `${def.icon} ${tx2(def.name)}`);
    b.addEventListener('click', () => void (async () => { await app.activate(def.id); app.flyToCountry(id); })());
    return b;
  });
  void loadJSON<Homes>('tales/countries.json').then((d) => { homes = d; if (app.selection) shell.card.render(); }).catch(() => {});
}
