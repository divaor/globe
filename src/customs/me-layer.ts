// The filter "How different from what's normal to me" (v0.96.0): each country by how many of the customs subjects are much
// the same as for the reader, or by how many things normal to them are against the law there.
import { L, lang, tx } from '../app/i18n';
import { LC } from '../layers/context';
import type { LayerDef, LegendItem } from '../layers/types';
import type { App } from '../app/app';
import { answersOf, countries, loadCustoms } from './data';
import { SUBJECTS, THEMES } from './subjects';
import { compare, type Comparison } from './compare';
import { homeOf, mine, onMine } from './mine';

export const ME_LAYER = 'customs-me';
let app: App | null = null;
export const meHooks: { open: () => void } = { open: () => {} };

let cache: { key: string; by: Map<string, Comparison> } | null = null;
let version = 0;
function all(theme: string): Map<string, Comparison> {
  const key = `${version} ${theme} ${countries().length} ${app ? homeOf(app) : ''}`;
  if (cache?.key !== key) {
    const by = new Map<string, Comparison>(), subjects = theme === 'all' || theme === 'law' ? SUBJECTS : SUBJECTS.filter((s) => s.theme === theme);
    if (app && homeOf(app)) { const me = mine(app); for (const c of countries()) by.set(c, compare(me, answersOf(c)!, subjects)); }
    cache = { key, by };
  }
  return cache.by;
}
/** One colour, from light (much the same) to dark (much of it different); for the law, from light (nothing) to dark. */
const RAMP = ['#bea8e6', '#a489dc', '#8464c8', '#6443a8', '#432578'], LAW = ['#ec9f86', '#dc7a62', '#c65546', '#a53531', '#7a1a20'];
const PART = [0.85, 0.7, 0.55, 0.4], COUNT = [1, 2, 4, 7];
const bin = (c: Comparison, law: boolean) => (law ? COUNT.filter((n) => c.law.length >= n).length : PART.filter((p) => c.same.length / c.rows.length < p).length);

export const meLayer = (a: App): LayerDef => {
  app = a;
  onMine(() => { version++; if (a.isActive(ME_LAYER)) { a.emit('legend'); LC.requestRender(); } });
  const of = (inst: { options: Record<string, unknown> } | undefined) => String(inst?.options.what ?? 'all');
  return {
    id: ME_LAYER, category: 'culture', icon: '🧭', kind: 'fill',
    name: { en: 'How different from what’s normal to me', es: 'Qué tan distinto de lo que es normal para mí' },
    desc: { en: 'Say where you are from and see where daily life would surprise you the least and the most, or how many things normal to you are against the law in each country.', es: 'Di de dónde eres y mira dónde te sorprendería menos y más la vida diaria, o cuántas cosas normales para ti son ilegales en cada país.' },
    keywords: 'customs compare home culture shock compatible move abroad live expat different normal costumbres comparar choque cultural compatible vivir fuera mudarse distinto normal',
    credit: 'Computed from your answers and the app’s customs data, on your device (scripts/data/customs)',
    options: [{ id: 'what', type: 'select', default: 'all', label: { en: 'Compare', es: 'Comparar' }, choices: [
      { value: 'all', icon: '🙏', label: { en: 'Everything', es: 'Todo' } }, { value: 'law', icon: '⚖️', label: { en: 'Normal to me, against the law there', es: 'Normal para mí, ilegal allí' } },
      ...THEMES.map((t) => ({ value: t.id, icon: t.icon, label: t.name }))] }],
    async load() { await loadCustoms(); },
    onOptionsChanged() { LC.requestRender(); },
    countryColor(id, inst) { const w = of(inst), c = all(w).get(id); if (id === homeOf(a)) return '#f2c200'; return c?.rows.length ? (w === 'law' ? LAW : RAMP)[bin(c, w === 'law')] : null; },
    valueLabel(id, inst) { const w = of(inst), c = all(w).get(id); return !c?.rows.length || id === homeOf(a) ? null : w === 'law' ? String(c.law.length) : L('{0} of {1}', '{0} de {1}', c.same.length, c.rows.length); },
    legend(inst) {
      const w = of(inst), law = w === 'law', by = all(w), home = homeOf(a), groups: string[][] = [[], [], [], [], []];
      for (const [id, c] of by) if (id !== home && c.rows.length) groups[bin(c, law)].push(id);
      const pc = (x: number) => Math.round(x * 100);
      const label = (i: number) => (law ? [L('Nothing', 'Nada'), L('1 thing', '1 cosa'), L('2 or 3', '2 o 3'), L('4 to 6', 'De 4 a 6'), L('7 or more', '7 o más')][i]
        : i === 0 ? L('Much the same ({0}% or more of the subjects)', 'Casi igual ({0} % de los temas o más)', pc(PART[0])) : i === 4 ? L('Much of it different (under {0}%)', 'Muy distinto (menos del {0} %)', pc(PART[3])) : L('{0} to {1}%', 'Del {0} al {1} %', pc(PART[i]), pc(PART[i - 1])));
      const items: LegendItem[] = groups.map((ids, i) => ({ color: (law ? LAW : RAMP)[i], label: label(i), ids })).filter((x) => x.ids.length);
      if (home) items.unshift({ color: '#f2c200', label: L('Where you are from: {0}', 'De donde eres: {0}', a.data.name(home, lang())), ids: [home] });
      const theme = THEMES.find((t) => t.id === w);
      return {
        kind: 'categories', title: theme ? `${theme.icon} ${tx(theme.name)}` : law ? L('Normal to me, against the law there', 'Normal para mí, ilegal allí') : L('How different from what’s normal to me', 'Qué tan distinto de lo que es normal para mí'), items,
        note: home ? L('How many of the subjects are much the same as for you. Different is not better or worse.', 'En cuántos de los temas es casi igual que para ti. Distinto no es mejor ni peor.') : L('Say where you are from to colour the map.', 'Di de dónde eres para colorear el mapa.'),
        actions: [{ icon: '🧭', label: L('What is normal to me', 'Lo que es normal para mí'), primary: true, onClick: () => meHooks.open() }],
      };
    },
    info(id, inst) {
      const w = of(inst), c = all(w).get(id);
      if (!c?.rows.length || id === homeOf(a)) return [];
      const rows = [{ icon: '🧭', label: L('Much the same as for you', 'Casi igual que para ti'), value: L('{0} of {1}', '{0} de {1}', c.same.length, c.rows.length) }];
      if (c.law.length) rows.push({ icon: '⚖️', label: L('Normal to you, against the law there', 'Normal para ti, prohibido por ley allí'), value: c.law.slice(0, 4).map((r) => tx(r.s.name)).join(', ') });
      if (c.stop.length) rows.push({ icon: '😬', label: L('Normal to you, frowned upon there', 'Normal para ti, mal visto allí'), value: c.stop.slice(0, 4).map((r) => tx(r.s.name)).join(', ') });
      return rows;
    },
  };
};
