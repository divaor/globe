// The filter "Customs of the past" (v0.97.0): the cultures told in Customs of the world, each where it was, with its icon;
// or coloured by one subject (was slavery usual there? human sacrifice?). At a past date (the Time machine), those of that
// time. A tap opens a card, and from it the culture's page.
import { L, tx } from '../app/i18n';
import { LC } from '../layers/context';
import type { App } from '../app/app';
import { crowdOf, type Placed } from '../layers/crowd';
import { thenKey, thenYear } from '../then/filters';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, LegendItem, RenderCtx } from '../layers/types';
import { answerText, COLOR, levelName, levelOf, two } from './data';
import type { Level } from './subjects';
import { aliveIn, cultures, loadPast, THEN_SUBJECTS, thenSubject, type Culture } from './past';
import { AREAS, cultureName, yearsOf } from './past-page';

export const PAST_LAYER = 'customs-past';
export const pastHooks: { open: (id?: string) => void } = { open: () => {} };
const APART = 3, PLAIN = '#7048e8', NONE = '#94a3b8';
const FIRST = ['slavery', 'sacrifice', 'expose', 'rank', 'execution', 'feud', 'torture', 'bride'];
const BY = [...FIRST.map((id) => thenSubject(id)!), ...THEN_SUBJECTS.filter((s) => !FIRST.includes(s.id) && !s.choices)];

const by = (inst: LayerInstance) => { const v = String(inst.options.subject ?? 'none'); return v === 'none' ? null : thenSubject(v) ?? null; };
const shown = () => aliveIn(thenYear());
const colour = (c: Culture, inst: LayerInstance) => { const s = by(inst); return !s ? PLAIN : c.v[s.id] == null ? NONE : COLOR[levelOf(c.v[s.id])]; };
const radius = (z: number) => Math.max(10, Math.min(15, 8 + z * 1.4));
const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Culture>[] =>
  crowdOf<Culture>(inst, APART).place(rc, () => shown(), (c) => c.at, () => radius(rc.webZoom), () => 1, thenKey());

function card(c: Culture, ui: LayerTapUi, inst: LayerInstance) {
  inst.state.sel = c.id;
  LC.requestRender();
  const rows: InfoRow[] = [{ icon: '📍', label: L('Where', 'Dónde'), value: two(c.pl) }, { icon: '📅', label: L('When', 'Cuándo'), value: yearsOf(c) }];
  const s = by(inst), ids = [...new Set([...(s ? [s.id] : []), 'arranged', 'womanfree', 'foreigner', 'slavery', 'rank'])];
  for (const id of ids) { const x = thenSubject(id)!, a = c.v[id]; if (a != null) rows.push({ icon: x.icon, label: tx(x.name), value: answerText(x, a), hue: COLOR[levelOf(a)] } as InfoRow); }
  ui.card(c.icon, cultureName(c), L('Customs of the past', 'Costumbres del pasado'), rows, [{ label: L('Its customs, and who you would have been', 'Sus costumbres, y quién habrías sido'), onClick: () => pastHooks.open(c.id) }], [two(c.i)]);
}

export const pastLayer = (app: App): LayerDef => ({
  id: PAST_LAYER, category: 'culture', icon: '⏳', kind: 'overlay', stackOrder: 4,
  name: { en: 'Customs of the past', es: 'Costumbres del pasado' },
  desc: { en: 'Cultures of the past, each where it was: who chose a husband, who was free, how foreigners were met, and what was a crime. Colour them by a subject such as slavery, human sacrifice or a rank for life.', es: 'Culturas del pasado, cada una donde estuvo: quién elegía marido, quién era libre, cómo se recibía a los extranjeros y qué era delito. Dales color por un tema como la esclavitud, los sacrificios humanos o el rango de por vida.' },
  keywords: 'customs past history culture society slavery caste rank sacrifice marriage women ancient medieval costumbres pasado historia cultura sociedad esclavitud castas rango sacrificio matrimonio mujeres antigua medieval',
  credit: 'Compiled for this app from histories and studies of each culture, named on its page (scripts/data/customs/past)',
  then: { what: { en: 'The cultures of that time', es: 'Las culturas de esa época' }, from: -3000 },
  options: [{ id: 'subject', type: 'select', default: 'none', label: { en: 'Colour by', es: 'Colorear por' }, choices: [
    { value: 'none', icon: '⏳', label: { en: 'Nothing: only where they were', es: 'Nada: solo dónde estuvieron' } }, ...BY.map((s) => ({ value: s.id, icon: s.icon, label: s.name }))] }],
  async load() { await loadPast(); },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc, crowd = crowdOf<Culture>(inst, APART), list = dots(rc, inst);
    crowd.leaders(rc, (c) => colour(c, inst));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of list) {
      if (d.it.id === inst.state.sel) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 4, 0, Math.PI * 2); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.8)' : 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = colour(d.it, inst); ctx.lineWidth = by(inst) ? 4 : 2; ctx.stroke();
      ctx.font = `${d.r * 1.15}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.fillStyle = rc.theme.label; ctx.fillText(d.it.icon, d.x, d.y + 1);
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 2.4) return;
    const crowd = crowdOf<Culture>(inst, APART), s = by(inst);
    for (const d of dots(rc, inst)) crowd.name(rc, d, { text: cultureName(d.it), sub: s ? (d.it.v[s.id] == null ? L('Not known', 'No se sabe') : answerText(s, d.it.v[s.id])) : rc.webZoom >= 3.2 ? yearsOf(d.it) : undefined, priority: d.it.id === inst.state.sel ? 760 : 620, size: 11, weight: 650, color: rc.theme.label, halo: rc.theme.labelHalo });
  },
  legend(inst) {
    const list = shown(), s = by(inst), y = thenYear(), items: LegendItem[] = [];
    if (s) {
      for (const l of ['u', 'a', 'f', 'x'] as Level[]) { const n = list.filter((c) => c.v[s.id] != null && levelOf(c.v[s.id]) === l).length; if (n) items.push({ color: COLOR[l], label: `${levelName(s, l)} (${n})`, shape: 'dot' }); }
      const none = list.filter((c) => c.v[s.id] == null).length;
      if (none) items.push({ color: NONE, label: L('Not known well enough ({0})', 'No se sabe lo suficiente ({0})', none), shape: 'dot' });
    } else for (const a of AREAS) { const n = list.filter((c) => c.r === a.id).length; if (n) items.push({ color: PLAIN, icon: a.icon, label: `${tx(a.name)} (${n})`, shape: 'dot' }); }
    return {
      kind: 'categories', items, title: s ? `${s.icon} ${tx(s.name)}` : y == null ? L('{0, plural, one {# culture} other {# cultures}} of the past', '{0, plural, one {# cultura} other {# culturas}} del pasado', list.length) : L('{0, plural, one {# culture} other {# cultures}} of this time', '{0, plural, one {# cultura} other {# culturas}} de esta época', list.length),
      note: s ? tx(s.what) : L('Tap one for its customs and who you would have been. With a date in the Time machine: those of that time.', 'Toca una para ver sus costumbres y quién habrías sido. Con una fecha en la máquina del tiempo: las de esa época.'),
      actions: [{ label: L('All the cultures', 'Todas las culturas'), onClick: () => pastHooks.open() }],
    };
  },
  tap(_lon, _lat, inst, ui) {
    const c = crowdOf<Culture>(inst, APART).pick(ui);
    if (!c) { if (inst.state.sel) { inst.state.sel = null; LC.requestRender(); } return false; }
    card(c, ui, inst);
    return true;
  },
  searchHint: { en: 'cultures of the past', es: 'culturas del pasado' },
  async searchLoad() { await loadPast(); },
  search(match) {
    const out: LayerHit[] = [];
    for (const c of cultures()) {
      const sc = Math.max(match(c.n[0]), match(c.n[1]), match(c.pl[0]) - 6, match(c.pl[1]) - 6);
      if (sc > 0) out.push({ label: cultureName(c), sub: [L('Customs of the past', 'Costumbres del pasado'), yearsOf(c)].join(' · '), icon: c.icon, lon: c.at[0], lat: c.at[1], score: sc, wz: 4, dot: c,
        prepare: () => { const y = thenYear(); if (y != null && (y < c.from || y > c.to)) app.setWhen(null); }, open: () => pastHooks.open(c.id) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 5);
  },
});
