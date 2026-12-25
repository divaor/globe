// The Customs of the world filter (v0.95.0): one subject at a time (shoes indoors, tipping, same-sex couples…), each country
// coloured by whether it is usual, accepted, frowned upon or against the law there. Striped: the law forbids it, but it is
// common or tolerated all the same.
import { L, tx } from '../app/i18n';
import { LC } from '../layers/context';
import { stripes } from '../layers/stripes';
import type { LayerDef, LayerInstance, LegendItem } from '../layers/types';
import { answer, answerText, CHOICE_COLOR, COLOR, colorOf, countries, countryNow, despite, levelName, levelOf, loadCountry, loadCustoms, subject, two } from './data';
import { SUBJECTS, THEMES, type Level } from './subjects';

export const LAYER = 'customs';
/** Set by the panel (panel.ts). */
export const hooks: { open: (iso?: string) => void; card: () => void } = { open: () => {}, card: () => {} };
export const chosen = (inst: LayerInstance | undefined) => subject(String(inst?.options.subject ?? 'shoes'));

export const customsLayer: LayerDef = {
  id: LAYER, category: 'culture', icon: '🙏', kind: 'fill',
  name: { en: 'Customs of the world', es: 'Costumbres del mundo' },
  desc: { en: 'What is usual, accepted, frowned upon or against the law in each country: shoes indoors, greetings, tips, clothes, alcohol, marriage, same-sex couples, children, faith and more. Choose a subject and tap a country.', es: 'Qué es habitual, aceptado, mal visto o ilegal en cada país: los zapatos en casa, los saludos, las propinas, la ropa, el alcohol, el matrimonio, las parejas del mismo sexo, los niños, la fe y más. Elige un tema y toca un país.' },
  keywords: 'customs etiquette manners culture taboo rude offensive polite behaviour laws travel tips norms traditions costumbres etiqueta modales tabú ofensivo educación normas tradiciones leyes viaje',
  credit: 'Written for this app from laws, government travel advice, UN bodies, the Pew Research Center and cultural guides (scripts/data/customs); each country’s page lists its sources',
  options: [{
    id: 'subject', type: 'select', default: 'shoes', label: { en: 'Subject', es: 'Tema', ctx: 'what the map is about, chosen from a list' },
    choices: THEMES.flatMap((th) => SUBJECTS.filter((s) => s.theme === th.id).map((s) => ({ value: s.id, icon: s.icon, label: s.name, group: th.name }))),
  }],
  async load() { await loadCustoms(); },
  onOptionsChanged() { LC.requestRender(); },
  countryColor(id, inst) { const s = chosen(inst), a = answer(id, s.id); return a ? colorOf(s, a) : null; },
  valueLabel(id, inst) { const s = chosen(inst), a = answer(id, s.id); return a ? answerText(s, a) : null; },
  drawOverlay(rc, inst) {
    const s = chosen(inst);
    for (const k of ['u', 'a'] as const) {
      const list = rc.visibleShapes(rc.level.countries).filter((c) => { const a = answer(c.id, s.id); return a && despite(a) === k; });
      const p = list.length ? stripes(rc.ctx, COLOR[k], rc.ctx.getTransform().a || 1) : null;
      if (!p) continue;
      rc.ctx.beginPath();
      for (const c of list) rc.path(c.feature as never);
      rc.ctx.fillStyle = p; rc.ctx.fill();
    }
  },
  legend(inst) {
    const s = chosen(inst), groups = new Map<string, string[]>();
    let striped = 0;
    for (const c of countries()) { const a = answer(c, s.id); if (!a) continue; const k = s.choices ? a[0] : levelOf(a); let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(c); if (despite(a)) striped++; }
    const keys = s.choices ? [...groups.keys()].sort((a, b) => groups.get(b)!.length - groups.get(a)!.length) : ['u', 'a', 'f', 'x'].filter((k) => groups.has(k));
    const items: LegendItem[] = keys.map((k) => ({ color: s.choices ? CHOICE_COLOR[k] : COLOR[k as Level], icon: s.choices?.[k].icon, label: s.choices ? tx(s.choices[k]) : levelName(s, k as Level), ids: groups.get(k) }));
    if (striped) items.push({ color: COLOR.u, shape: 'hatch', label: L('Striped: the law forbids it, but it is common or tolerated', 'Con rayas: la ley lo prohíbe, pero es común o se tolera') });
    return {
      kind: 'categories', title: `${s.icon} ${tx(s.name)}`, items,
      note: [tx(s.what), L('How most people see it today; regions, generations and families differ.', 'Cómo lo ve hoy la mayoría; cambia según la región, la generación y la familia.')].join(' '),
      actions: [{ icon: '🙏', label: L('All the customs', 'Todas las costumbres'), primary: true, onClick: () => hooks.open() }],
    };
  },
  info(id, inst) {
    const s = chosen(inst), a = answer(id, s.id);
    if (!a) return [{ icon: s.icon, label: tx(s.name), value: L('We found no good source', 'No encontramos una buena fuente') }];
    const page = countryNow(id), rows = [{ icon: s.icon, label: tx(s.name), value: answerText(s, a) }];
    if (!page) void loadCountry(id).then((p) => { if (p?.notes[s.id]) hooks.card(); });
    else if (page.notes[s.id]) rows.push({ icon: '💬', label: L('What people do', 'Qué se hace'), value: two(page.notes[s.id]) });
    return rows;
  },
};
