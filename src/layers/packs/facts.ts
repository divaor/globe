// Country facts (public/data/attributes/countries.json): every field in the manifest becomes a
// filter automatically, so adding a field to the dataset adds a filter. Curated settings below
// give the important ones better icons, palettes and categories; a few get special filters.
import { categorical } from '../../engine/colors';
import { CURATED, P } from '../factsCurated';
import { loadJSON, dataUrl } from '../../data/store';
import { populationThen } from '../../then/population';
import { lang, fmtNumber, fmtCompact, fmtMoney, tx, t, L, nm, fileLang, appLocale, langName } from '../../app/i18n';
import { categoricalLayer, numericLayer, type CategoryInfo } from '../choropleth';
import { LC } from '../context';
import { loadOwnNames, ownNameRow, ownNamesLayer } from './ownnames';
import type { App } from '../../app/app';
import type { Shell } from '../../ui/shell';
import type { CategoryId, I18nText, InfoRow, LayerDef, LayerHit, LayerInstance, RenderCtx } from '../types';

/** Of the figures that say what they mean (water, toilets, cooking: factsCurated.ts). */
const LATEST = { en: 'The latest figure of each country, from 2019 on; most are of the year shown.', es: 'El dato más reciente de cada país, desde 2019; la mayoría son del año indicado.' };

interface Field {
  label_en: string; label_es: string; group: string; type: 'number' | 'category' | 'list' | 'boolean' | 'text';
  unit?: string; unit_es?: string; year?: number; scale?: 'linear' | 'log'; higherIs?: 'good' | 'bad' | 'neutral';
  categories?: Record<string, CategoryInfo & { emoji?: string; color?: string }>; source?: string; license?: string; note?: string;
}
interface Dataset { fields: Record<string, Field>; data: Record<string, Record<string, unknown>> }
interface Mineral { en: string; es: string; emoji: string; unit: string; unit_es?: string; year: number; source: string; producers: [string, number][] }

let DS: Dataset = { fields: {}, data: {} };
let MINERALS: Record<string, Mineral> = {};
let APP: App | null = null;

const GROUP_CAT: Record<string, CategoryId> = {
  people: 'people', economy: 'economy', culture: 'culture', geography: 'political', politics: 'political',
  nature: 'nature', energy: 'economy', fun: 'fun',
};

const unitOf = (f: Field) => (f.unit ? nm(f.unit, f.unit_es) : '');
const credit = (f: Field) => `${f.source ?? ''}${f.license ? ` (${f.license})` : ''}`;
const values = (key: string) => () => Object.fromEntries(Object.entries(DS.data).map(([id, d]) => [id, d[key] as never]));

function fieldLayer(key: string, f: Field): LayerDef | null {
  const l = fieldLayerDef(key, f);
  return l ? { ...l, compareKey: key, ...(key === 'currency' ? currencySearch(l, f) : {}) } : null;
}

/** Currencies in the search box, by name, code or what people call them (dollar, quid, RMB): their countries lit up. */
function currencySearch(l: LayerDef, f: Field): Partial<LayerDef> {
  const cats = f.categories ?? {}, users = new Map<string, string[]>();
  for (const [id, d] of Object.entries(DS.data)) for (const k of (d.currency as string[] | undefined) ?? []) { let u = users.get(k); if (!u) users.set(k, (u = [])); u.push(id); }
  return {
    searchLoad: async () => {},
    search: (match, inst) => [...users].flatMap(([k, ids]): LayerHit[] => {
      const n = cats[k];
      if (!n) return [];
      const own = Math.max(match(n.en), match(n.es), match(tx(n)), match(k)), also = match.also?.('money', k), s = Math.max(own, also?.score ?? 0);
      if (s < 60) return [];
      const first = ids.find((id) => (DS.data[id].currency as string[])[0] === k) ?? ids[0], label = tx(n);
      return [{ label, icon: '💱', sub: `${k} · ${ids.length > 3 ? L('{0, plural, one {# country} other {# countries}}', '{0, plural, one {# país} other {# países}}', ids.length) : ids.map((id) => { const m = LC.data.meta[id]; return m ? nm(m.n, m.es) : id; }).join(', ')}`,
        lon: 0, lat: 0, ids, item: { color: l.countryColor?.(first, inst, undefined as never) ?? '#fab005', label, ids }, score: s + Math.min(10, 2 * Math.log2(1 + ids.length)), also: also && also.score > own ? also.name : undefined }];
    }).sort((x, y) => y.score - x.score).slice(0, 4),
  };
}

function fieldLayerDef(key: string, f: Field): LayerDef | null {
  const c = CURATED[key] ?? {};
  if (c.skip || f.type === 'text') return null;
  const base = {
    id: `fact-${key}`, category: c.cat ?? GROUP_CAT[f.group] ?? 'fun', icon: c.icon ?? '📊',
    name: { en: f.label_en, es: f.label_es },
    // In a language read from files the description is written when it is shown, from the translated name and unit.
    desc: c.desc ? { get en() { return `${nm(c.desc!.en)}${f.year ? ` (${f.year})` : ''}`; }, es: `${c.desc.es}${f.year ? ` (${f.year})` : ''}` } : { get en() { return fileLang() ? `${nm(f.label_en)}${f.year ? ` (${f.year})` : ''}${f.unit ? ` · ${nm(f.unit)}` : ''}` : `${f.label_en}${f.year ? ` (${f.year})` : ''}.${f.unit ? ` In ${f.unit}.` : ''}`; }, es: `${f.label_es}${f.year ? ` (${f.year})` : ''}.${f.unit_es ?? f.unit ? ` En ${f.unit_es ?? f.unit}.` : ''}` },
    keywords: `${key.replace(/_/g, ' ')} ${c.keywords ?? ''}`, credit: credit(f),
    note: c.desc ? LATEST : f.note ? { en: f.note, es: f.note } : undefined,
  };
  if (f.type === 'number') {
    const unit = { en: f.unit ?? '', es: f.unit_es ?? f.unit ?? '' };
    const big = (v: number) => (Math.abs(v) >= 1e5 ? fmtCompact(v) : fmtNumber(v, Math.abs(v) < 10 && !Number.isInteger(v) ? 1 : 0));
    // Population follows the Time machine's date (v0.65.0): the people of each of today's countries back to 10,000 BC.
    const then = key === 'population' ? { ...populationThen(values(key) as () => Record<string, number | null>), credit: `${credit(f)}; at a past date Our World in Data (HYDE, Gapminder, UN; CC BY 4.0)` } : {};
    return numericLayer({
      ...base, note: undefined, values: values(key), palette: c.palette ?? (f.higherIs === 'bad' ? P.ylorrd : f.higherIs === 'good' ? P.viridis : P.plasma),
      scale: c.scale ?? (f.scale === 'log' ? 'log' : 'linear'), unit: unit.en.length < 22 ? unit : undefined, format: big,
      label: { en: f.label_en, es: f.label_es },
      ...then,
    });
  }
  if (f.type === 'boolean') {
    return categoricalLayer({
      ...base, values: () => Object.fromEntries(Object.entries(DS.data).map(([id, d]) => [id, d[key] === true ? 'yes' : d[key] === false ? 'no' : null])),
      categories: () => ({ yes: { en: 'Yes', es: 'Sí', color: c.colors?.yes ?? '#51cf66' }, no: { en: 'No', es: 'No', color: c.colors?.no ?? '#868e96' } }),
      order: ['yes', 'no'],
    });
  }
  // Currencies and languages by their codes: in a language read from files, the phone's own names for them.
  const cats = () => {
    const own = fileLang() && (key === 'currency' || key === 'languages') ? new Intl.DisplayNames([appLocale()], { type: key === 'currency' ? 'currency' : 'language' }) : null;
    const ownName = (k: string, en: string) => { try { const n = own?.of(k); return n && n !== k ? n.charAt(0).toLocaleUpperCase(appLocale()) + n.slice(1) : en; } catch { return en; } };
    return Object.fromEntries(Object.entries(f.categories ?? {}).map(([k, v]) => [k, { ...v, ...(own ? { en: ownName(k, v.en) } : {}), color: c.colors?.[k] ?? v.color, icon: v.emoji ?? v.icon }]));
  };
  return categoricalLayer({ ...base, values: values(key), categories: cats, order: c.order, listInCard: f.type === 'list', maxLegend: c.maxLegend });
}

// ---- Special filters -------------------------------------------------------------------------
function languagesLayer(): LayerDef {
  const view = (inst: LayerInstance) => String(inst.options.view ?? 'main');
  const field = (inst: LayerInstance) => (view(inst) === 'family' ? 'language_family' : view(inst) === 'branch' ? 'language_branch' : 'languages');
  return categoricalLayer({
    id: 'languages', category: 'culture', icon: '🗣️',
    name: { en: 'Languages', es: 'Idiomas' },
    desc: { en: 'Main language, language families and branches of every country.', es: 'Lengua principal, familias y ramas lingüísticas de cada país.' },
    keywords: 'language spoken official family idioma lengua familia',
    credit: credit(DS.fields.languages ?? ({} as Field)),
    options: [{ id: 'view', type: 'select', label: { en: 'Show', es: 'Mostrar' }, default: 'main', choices: [
      { value: 'main', label: { en: 'Main language', es: 'Lengua principal' } },
      { value: 'family', label: { en: 'Language family', es: 'Familia lingüística' } },
      { value: 'branch', label: { en: 'Branch', es: 'Rama' } }] }],
    values: (inst) => {
      const k = field(inst);
      return Object.fromEntries(Object.entries(DS.data).map(([id, d]) => [id, k === 'languages' ? ((d.languages as string[]) ?? []).slice(0, 1) : (d[k] as string)]));
    },
    categories: (inst) => DS.fields[field(inst)]?.categories ?? {},
    label: { en: 'Language', es: 'Idioma' },
  });
}

interface PickerSpec {
  id: string; field: string; icon: string; cat: CategoryId; name: I18nText; desc: I18nText; keywords: string;
  /** Colours for: only the first pick, only the second, both. */
  colors: [string, string, string];
  what: I18nText; listLabel: I18nText; defaultPick?: string;
  /** Optional grouping of the choices (key -> group), groups listed in this order. */
  groups?: { label: I18nText; keys: string[] }[];
}

/** "Which countries are in X?" for list fields (organisations, resources), with an optional second
 *  pick to compare two (only X, only Y, both). */
function pickerLayer(o: PickerSpec): LayerDef {
  const f = DS.fields[o.field];
  const cats = f?.categories ?? {};
  const counts = new Map<string, number>();
  for (const d of Object.values(DS.data)) for (const v of (d[o.field] as string[] | undefined) ?? []) counts.set(v, (counts.get(v) ?? 0) + 1);
  const byCount = (a: string, b: string) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
  const groupOf = new Map<string, number>();
  o.groups?.forEach((g, i) => g.keys.forEach((k) => groupOf.set(k, i)));
  const keys = Object.keys(cats).filter((k) => counts.get(k))
    .sort((a, b) => (groupOf.get(a) ?? 99) - (groupOf.get(b) ?? 99) || byCount(a, b));
  const has = (d: Record<string, unknown> | undefined, k: string) => !!k && ((d?.[o.field] as string[] | undefined) ?? []).includes(k);
  const picks = (inst: LayerInstance) => {
    const a = String(inst.options.pick ?? '');
    const b = String(inst.options.vs ?? '');
    return { a, b: b && b !== a ? b : '' };
  };
  const membership = (inst: LayerInstance) => {
    const { a, b } = picks(inst);
    const out: Record<string, 'a' | 'b' | 'both' | null> = {};
    for (const [id, d] of Object.entries(DS.data)) {
      const inA = has(d, a), inB = has(d, b);
      out[id] = inA && inB ? 'both' : inA ? 'a' : inB ? 'b' : null;
    }
    return out;
  };
  const choice = (k: string) => ({
    value: k, label: { en: `${cats[k].en} (${counts.get(k)})`, es: `${cats[k].es} (${counts.get(k)})` },
    group: groupOf.has(k) ? o.groups![groupOf.get(k)!].label : undefined,
  });
  const base = categoricalLayer({
    id: o.id, category: o.cat, icon: o.icon, name: o.name, desc: o.desc, keywords: o.keywords, credit: f ? credit(f) : '',
    options: [
      { id: 'pick', type: 'select', label: o.what, default: o.defaultPick && keys.includes(o.defaultPick) ? o.defaultPick : keys[0] ?? '', choices: keys.map(choice) },
      { id: 'vs', type: 'select', label: { en: 'Compare with', es: 'Comparar con' }, default: '',
        choices: [{ value: '', label: { en: 'Nothing', es: 'Nada' } }, ...keys.map(choice)] },
    ],
    values: membership,
    categories: (inst): Record<string, CategoryInfo> => {
      const { a, b } = picks(inst);
      const n = { a: 0, b: 0, both: 0 };
      for (const v of Object.values(membership(inst))) if (v) n[v]++;
      const A = cats[a] ?? { en: a, es: a }, B = cats[b] ?? { en: b, es: b };
      return b ? {
        a: { en: `Only ${A.en} (${n.a})`, es: `Solo ${A.es} (${n.a})`, color: o.colors[0] },
        both: { en: `Both (${n.both})`, es: `Ambas (${n.both})`, color: o.colors[2] },
        b: { en: `Only ${B.en} (${n.b})`, es: `Solo ${B.es} (${n.b})`, color: o.colors[1] },
      } : { a: { en: `${A.en} (${n.a})`, es: `${A.es} (${n.a})`, color: o.colors[0] } };
    },
    order: ['a', 'both', 'b'],
  });
  return {
    ...base,
    // Each can be found by the search box, also by its short names (EU, OTAN): the map then shows its countries.
    searchLoad: async () => {}, searchShort: true,
    search: (match) => keys.flatMap((k): LayerHit[] => {
      const n = cats[k], own = Math.max(match(n.en), match(n.es), match(tx(n))), also = match.also?.('org', k);
      const s = Math.max(own, match(k), also?.score ?? 0);
      if (s < 45) return [];
      const ids = Object.keys(DS.data).filter((id) => has(DS.data[id], k));
      return [{ label: tx(n), icon: o.icon, sub: L('{0, plural, one {# country} other {# countries}} on the map', '{0, plural, one {# país} other {# países}} en el mapa', ids.length), lon: 0, lat: 0, ids, item: { color: o.colors[0], label: tx(n), ids }, score: s + 8, also: also && also.score > own ? also.name : undefined,
        prepare: () => { APP?.setOption(o.id, 'vs', ''); APP?.setOption(o.id, 'pick', k); } }];
    }).sort((x, y) => y.score - x.score).slice(0, 5),
    valueLabel: undefined, // membership is yes/no: the colour already says it
    info(id) {
      const iso = LC.data.meta[id]?.iso;
      const d = DS.data[id] ?? (iso ? DS.data[iso] : undefined);
      const list = ((d?.[o.field] as string[] | undefined) ?? []).filter((k) => cats[k]).sort((x, y) => (counts.get(y) ?? 0) - (counts.get(x) ?? 0));
      return [{ label: tx(o.listLabel), value: list.length ? list.map((k) => tx(cats[k])).join(', ') : L('None', 'Ninguna') }];
    },
  };
}

/** Plug types: every combination in use, or where one type is used. */
function plugsLayer(): LayerDef | null {
  const f = DS.fields.plug_types;
  if (!f?.categories) return null;
  const cats = f.categories;
  const letters = Object.keys(cats).sort();
  const plugsOf = (d: Record<string, unknown> | undefined) => ((d?.plug_types as string[] | undefined) ?? []);
  const mode = (inst: LayerInstance) => String(inst.options.type ?? 'all');
  // The most common combinations get their own colour; the long tail is grouped as "other".
  const comboCount = new Map<string, number>();
  for (const d of Object.values(DS.data)) {
    const c = [...plugsOf(d)].sort().join(' + ');
    if (c) comboCount.set(c, (comboCount.get(c) ?? 0) + 1);
  }
  const TOP = new Set([...comboCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 11).map(([c]) => c));
  const comboOf = (p: string[]) => { const c = [...p].sort().join(' + '); return TOP.has(c) ? c : 'other'; };
  const base = categoricalLayer({
    id: 'plug-types', category: 'fun', icon: '🔌',
    name: { en: 'Plug types', es: 'Tipos de enchufe' },
    desc: { en: 'Which plugs and sockets each country uses (types A to O): what adapter to pack.', es: 'Qué enchufes y tomas usa cada país (tipos A a O): qué adaptador llevar.' },
    keywords: 'plug socket adapter travel electricity enchufe toma adaptador viaje electricidad',
    credit: credit(f),
    options: [{ id: 'type', type: 'select', label: { en: 'Show', es: 'Mostrar' }, default: 'all',
      choices: [{ value: 'all', label: { en: 'Every combination', es: 'Todas las combinaciones' } },
        ...letters.map((k) => ({ value: k, label: { en: cats[k].en, es: cats[k].es } }))] }],
    values: (inst) => {
      const m = mode(inst);
      return Object.fromEntries(Object.entries(DS.data).map(([id, d]) => {
        const p = plugsOf(d);
        if (!p.length) return [id, null];
        return [id, m === 'all' ? comboOf(p) : p.includes(m) ? m : null];
      }));
    },
    categories: (inst): Record<string, CategoryInfo> => {
      const m = mode(inst);
      if (m !== 'all') return { [m]: { en: cats[m]?.en ?? m, es: cats[m]?.es ?? m, color: '#ffd43b' } };
      return {
        ...Object.fromEntries([...TOP].map((c) => [c, { en: c, es: c }])),
        other: { en: 'Other combinations', es: 'Otras combinaciones', color: '#adb5bd' },
      };
    },
    order: (inst) => (mode(inst) === 'all' ? [...[...TOP].sort((a, b) => (comboCount.get(b) ?? 0) - (comboCount.get(a) ?? 0)), 'other'] : [mode(inst)]),
    maxLegend: 12,
    note: { en: 'C (Europlug) fits most E, F, J, K and L sockets too.', es: 'El C (europeo) también entra en la mayoría de tomas E, F, J, K y L.' },
  });
  return {
    ...base,
    // The country's own plugs, also where the legend groups them as "other combinations".
    valueLabel(id, inst) {
      if (mode(inst) !== 'all') return null;
      const iso = LC.data.meta[id]?.iso;
      const p = plugsOf(DS.data[id] ?? (iso ? DS.data[iso] : undefined));
      return p.length ? p.join(' + ') : null;
    },
    info(id) {
      const iso = LC.data.meta[id]?.iso;
      const p = plugsOf(DS.data[id] ?? (iso ? DS.data[iso] : undefined));
      return [{ label: L('Plugs', 'Enchufes'), value: p.length ? p.map((k) => `${L('type', 'tipo')} ${k}`).join(', ') : t('noData') }];
    },
  };
}

function mineralsLayer(): LayerDef {
  const keys = Object.keys(MINERALS);
  const PAL: Record<string, string[]> = {
    oil: P.oranges, 'natural-gas': P.oranges, coal: P.purples, gold: ['#fff9db', '#ffe066', '#fab005', '#e67700'], silver: ['#f8f9fa', '#ced4da', '#868e96', '#343a40'],
    copper: ['#fff4e6', '#ffa94d', '#d9480f', '#7f2704'], lithium: ['#e3fafc', '#66d9e8', '#1098ad', '#0b7285'], diamonds: ['#f3f0ff', '#b197fc', '#7048e8', '#5f3dc4'],
  };
  const share = (inst: LayerInstance) => {
    const m = MINERALS[String(inst.options.res)];
    return m ? Object.fromEntries(m.producers.map(([id, pct]) => [id, pct])) : {};
  };
  const base = numericLayer({
    id: 'resources', category: 'economy', icon: '⛏️',
    name: { en: 'Natural resources: top producers', es: 'Recursos naturales: mayores productores' },
    desc: { en: 'Who produces the world’s oil, gas, coal, gold, lithium, cobalt, rare earths, diamonds and more.', es: 'Quién produce el petróleo, gas, carbón, oro, litio, cobalto, tierras raras, diamantes y más del mundo.' },
    keywords: 'resources minerals mining oil gold lithium cobalt recursos minerales mineria petroleo oro litio',
    credit: 'Our World in Data (energy); USGS Mineral Commodity Summaries 2026, World Nuclear Association, Kimberley Process',
    options: [{ id: 'res', type: 'select', label: { en: 'Resource', es: 'Recurso' }, default: keys.includes('lithium') ? 'lithium' : keys[0], choices: keys.map((k) => ({ value: k, icon: MINERALS[k].emoji, label: { en: MINERALS[k].en, es: MINERALS[k].es } })) }],
    values: share, palette: P.ylorrd, scale: 'sqrt', domain: [0, 40],
    format: (v) => `${fmtNumber(v, v < 10 ? 1 : 0)}%`, label: { en: 'Share of world production', es: 'Parte de la producción mundial' },
  });
  return {
    ...base,
    valueLabel: undefined, // draws its own "⛏️ 23%" labels
    countryColor(id, inst, rc) {
      const pal = PAL[String(inst.options.res)];
      if (!pal) return base.countryColor!(id, inst, rc);
      const v = share(inst)[id];
      if (v === undefined) return null;
      const t = Math.min(1, Math.sqrt(v / 40));
      return pal[Math.min(pal.length - 1, Math.round(t * (pal.length - 1)))];
    },
    labels(rc: RenderCtx, inst: LayerInstance) {
      const m = MINERALS[String(inst.options.res)];
      if (!m) return;
      for (const [id, pct] of m.producers.slice(0, 8)) {
        const meta = LC.data.meta[id];
        if (!meta) continue;
        const p = rc.project(meta.lx, meta.ly);
        if (p) rc.labels.add({ text: `${m.emoji} ${fmtNumber(pct, pct < 10 ? 1 : 0)}%`, x: p[0], y: p[1] + 16, priority: 980 + pct, size: 12.5, weight: 800, color: rc.theme.label, halo: rc.theme.labelHalo });
      }
    },
    legend(inst) {
      const m = MINERALS[String(inst.options.res)];
      const lg = base.legend!(inst, lang());
      if (lg && m) {
        const top = m.producers.slice(0, 5).map(([id, p]) => `${LC.data.name(id, lang())} ${fmtNumber(p, p < 10 ? 1 : 0)}%`).join(' · ');
        return { ...lg, title: `${m.emoji} ${tx(m)} (${m.year})`, note: `${L('Top producers', 'Mayores productores')}: ${top}` };
      }
      return lg;
    },
  };
}

function nationalAnimals(): LayerDef {
  const f = DS.fields.national_animal;
  const cats = f?.categories ?? {};
  const layer = categoricalLayer({
    id: 'national-animals', category: 'fauna', icon: '🦁',
    name: { en: 'National animals', es: 'Animales nacionales' },
    desc: { en: 'The national animal of each country, shown with its emoji.', es: 'El animal nacional de cada país, con su emoji.' },
    keywords: 'national animal symbol eagle lion animal nacional simbolo aguila leon',
    credit: f ? credit(f) : '', values: values('national_animal'), categories: () => Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, { ...v, icon: v.emoji }])),
    maxLegend: 12,
  });
  return {
    ...layer,
    valueLabel: undefined, // the emoji (and name, zoomed in) is the label
    labels(rc: RenderCtx) {
      for (const [id, d] of Object.entries(DS.data)) {
        const k = d.national_animal as string | undefined;
        const emoji = k ? cats[k]?.emoji : undefined;
        if (!emoji) continue;
        const ids = LC.data.meta[id] ? [id] : Object.keys(LC.data.meta).filter((x) => LC.data.meta[x].iso === id);
        for (const nid of ids.slice(0, 1)) {
          const m = LC.data.meta[nid];
          if (!m || rc.webZoom < m.ml - 1.5) continue;
          const p = rc.project(m.lx, m.ly);
          // Zoomed in, the animal's name goes under its emoji.
          const name = rc.webZoom >= 2.8 && k ? (cats[k] ? tx(cats[k]) : undefined) : undefined;
          if (p) rc.labels.add({
            text: emoji, x: p[0], y: p[1] - 14, priority: 990 - m.lr * 10, size: 18, weight: 400, color: '#000', halo: 'rgba(255,255,255,0.0)',
            sub: name, subSize: 11.5, subColor: rc.theme.label, subHalo: rc.theme.labelHalo,
          });
        }
      }
    },
  };
}

// Flags drawn inside the countries (pre-rendered once per flag).
const flagCache = new Map<string, HTMLCanvasElement | null>();
function flagImage(a2: string, requestRender: () => void): HTMLCanvasElement | null {
  if (flagCache.has(a2)) return flagCache.get(a2)!;
  flagCache.set(a2, null);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 120;
    c.getContext('2d')!.drawImage(img, 0, 0, 160, 120);
    flagCache.set(a2, c);
    requestRender();
  };
  img.src = dataUrl(`../flags/${a2.toLowerCase()}.svg`);
  return null;
}

const flagsLayer: LayerDef = {
  id: 'flags', category: 'fun', icon: '🏳️', kind: 'fill',
  name: { en: 'Flags on the map', es: 'Banderas en el mapa' },
  desc: { en: 'Every country painted with its own flag.', es: 'Cada país pintado con su propia bandera.' },
  keywords: 'flag flags bandera banderas',
  credit: 'flag-icons by Panayiotis Lipiridis (MIT)',
  drawFill(rc) {
    const { ctx, path } = rc;
    for (const s of rc.visibleShapes(rc.level.countries)) {
      const m = LC.data.meta[s.id];
      if (!m?.a2) continue;
      const img = flagImage(m.a2, () => LC.requestRender());
      const b = path.bounds(s.feature as never);
      const w = b[1][0] - b[0][0], h = b[1][1] - b[0][1];
      if (!isFinite(w) || w < 2 || h < 2 || w > rc.view.w * 3) continue;
      ctx.save();
      ctx.beginPath(); path(s.feature as never); ctx.clip();
      if (img) {
        // Cover the country's box keeping the flag's aspect ratio.
        const k = Math.max(w / 4, h / 3);
        ctx.drawImage(img, b[0][0] + w / 2 - 2 * k, b[0][1] + h / 2 - 1.5 * k, 4 * k, 3 * k);
      } else { ctx.fillStyle = rc.theme.land; ctx.fill(); }
      ctx.restore();
    }
  },
};

function nationalColours(): LayerDef {
  const f = DS.fields.national_colors;
  const cats = f?.categories ?? {};
  return {
    id: 'national-colours', category: 'culture', icon: '🎨', kind: 'fill',
    name: { en: 'National colours', es: 'Colores nacionales' },
    desc: { en: 'Each country striped with its national colours.', es: 'Cada país a rayas con sus colores nacionales.' },
    keywords: 'colours colors flag colores bandera',
    credit: f ? credit(f) : '',
    drawFill(rc) {
      const { ctx, path } = rc;
      for (const s of rc.visibleShapes(rc.level.countries)) {
        const d = DS.data[s.id] ?? DS.data[LC.data.meta[s.id]?.iso ?? ''];
        const cols = ((d?.national_colors as string[]) ?? []).map((k) => cats[k]?.color).filter(Boolean) as string[];
        if (!cols.length) continue;
        const b = path.bounds(s.feature as never);
        const w = b[1][0] - b[0][0];
        if (!isFinite(w) || w < 1) continue;
        ctx.save(); ctx.beginPath(); path(s.feature as never); ctx.clip();
        cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(b[0][0] + (w * i) / cols.length, b[0][1], w / cols.length + 1, b[1][1] - b[0][1]); });
        ctx.restore();
      }
    },
    legend() {
      return { kind: 'categories', title: L('Colours', 'Colores'), items: Object.values(cats).slice(0, 12).map((c) => ({ color: c.color ?? '#999', label: tx(c) })) };
    },
  };
}

// ---- Country card rows -----------------------------------------------------------------------
function cardRows(id: string): InfoRow[] {
  const iso = LC.data.meta[id]?.iso;
  const d = DS.data[id] ?? (iso ? DS.data[iso] : undefined);
  const ownName = ownNameRow(id);
  if (!d) return ownName ? [ownName] : [];
  const f = DS.fields;
  const cat = (k: string, v: unknown) => (typeof v === 'string' && f[k]?.categories?.[v] ? tx(f[k].categories![v]) : String(v));
  const rows: InfoRow[] = [];
  const add = (icon: string, k: string, value: string | undefined | null) => { if (value) rows.push({ icon, label: f[k] ? tx({ en: f[k].label_en ?? k, es: f[k].label_es }) : k, value }); };
  const meta = LC.data.meta[id];
  const pop = typeof d.population === 'number' ? d.population : meta?.pop;
  if (pop) rows.push({ icon: '👥', label: t('population'), value: fmtCompact(pop) });
  if (typeof d.gdp_per_capita === 'number') rows.push({ icon: '💰', label: t('gdpPerCapita'), value: fmtMoney(d.gdp_per_capita) });
  if (ownName) rows.push(ownName);
  add('🗣️', 'languages', ((d.languages as string[]) ?? []).slice(0, 3).map((x) => langName(x, f.languages?.categories?.[x])).join(', '));
  add('💱', 'currency', ((d.currency as string[]) ?? []).map((x) => cat('currency', x)).join(', '));
  add('📐', 'area_km2', typeof d.area_km2 === 'number' ? `${fmtNumber(d.area_km2)} km²` : null);
  add('❤️', 'life_expectancy', typeof d.life_expectancy === 'number' ? `${fmtNumber(d.life_expectancy, 1)} ${L('years', 'años')}` : null);
  add('🛐', 'religion', d.religion ? cat('religion', d.religion) : null);
  add('🏛️', 'government_type', d.government_type ? cat('government_type', d.government_type) : null);
  add('🎆', 'independence_year', d.independence_year ? `${d.independence_year}${d.independence_from ? ` (${cat('independence_from', d.independence_from)})` : ''}` : null);
  if (f.highest_point_name) f.highest_point_name = { ...f.highest_point_name, label_en: 'Highest point', label_es: 'Punto más alto' };
  add('🏔️', 'highest_point_name', d.highest_point_name ? `${d.highest_point_name}${d.highest_point_m ? `, ${fmtNumber(d.highest_point_m as number)} m` : ''}` : null);
  add('🚗', 'driving_side', d.driving_side ? cat('driving_side', d.driving_side) : null);
  if (d.mains_volts || d.plug_types) {
    const hz = d.mains_frequency === '50-60' ? '50/60 Hz' : d.mains_frequency ? `${d.mains_frequency} Hz` : '';
    const plugs = ((d.plug_types as string[]) ?? []).join(', ');
    rows.push({ icon: '🔌', label: L('Electricity', 'Electricidad'), value: [d.mains_volts as string, hz, plugs && `${L('plugs', 'enchufes')} ${plugs}`].filter(Boolean).join(' · ') });
  }
  add('🍽️', 'national_dish', d.national_dish as string);
  add('☎️', 'calling_code', d.calling_code as string);
  add('🌐', 'tld', d.tld as string);
  return rows;
}

export default async function register(app: App, shell: Shell) {
  APP = app;
  try {
    [DS, MINERALS] = await Promise.all([
      loadJSON<Dataset>('attributes/countries.json'),
      loadJSON<Record<string, Mineral>>('attributes/minerals.json').catch(() => ({})),
      loadOwnNames().catch(() => null), // the cards go without the line
    ]);
  } catch (e) {
    console.warn('country facts unavailable', e);
    return;
  }
  const defs: LayerDef[] = [languagesLayer(), nationalAnimals(), ownNamesLayer, flagsLayer, nationalColours()];
  if (Object.keys(MINERALS).length) defs.push(mineralsLayer());
  const plugs = plugsLayer();
  if (plugs) defs.push(plugs);
  if (DS.fields.organizations) defs.push(pickerLayer({ id: 'organizations', field: 'organizations', icon: '🤝', cat: 'political',
    colors: ['#4dabf7', '#ff922b', '#cc5de8'], defaultPick: 'nato',
    groups: [
      { label: { en: '🌐 Worldwide', es: '🌐 Mundiales' }, keys: ['un', 'wto', 'icc', 'nam', 'oic', 'commonwealth', 'francophonie', 'cplp'] },
      { label: { en: '💼 Economic clubs', es: '💼 Clubes económicos' }, keys: ['g7', 'g20', 'oecd', 'brics', 'opec', 'apec'] },
      { label: { en: '🛡️ Military and security', es: '🛡️ Militares y de seguridad' }, keys: ['nato', 'csto', 'five-eyes', 'quad', 'aukus'] },
      { label: { en: '🇪🇺 Europe', es: '🇪🇺 Europa' }, keys: ['eu', 'eurozone', 'schengen', 'coe', 'efta', 'nordic-council', 'v4', 'benelux'] },
      { label: { en: '🌎 Americas', es: '🌎 América' }, keys: ['oas', 'celac', 'caricom', 'mercosur', 'can', 'usmca'] },
      { label: { en: '🌍 Africa', es: '🌍 África' }, keys: ['african-union', 'sadc', 'ecowas', 'eac', 'aes'] },
      { label: { en: '🕌 Middle East', es: '🕌 Oriente Medio' }, keys: ['arab-league', 'gcc'] },
      { label: { en: '🌏 Asia and Pacific', es: '🌏 Asia y Pacífico' }, keys: ['asean', 'sco', 'pif'] },
      { label: { en: '🏔️ Eurasia', es: '🏔️ Eurasia' }, keys: ['cis', 'eaeu', 'ots'] },
    ],
    name: { en: 'Alliances and organisations', es: 'Alianzas y organizaciones' },
    desc: { en: '46 alliances and organisations, from the UN, NATO and the EU to BRICS, OPEC, ASEAN, the African Union, Mercosur and the Commonwealth. Pick one, or compare two.', es: '46 alianzas y organizaciones, de la ONU, la OTAN y la UE a los BRICS, la OPEP, la ASEAN, la Unión Africana, Mercosur y la Commonwealth. Elige una o compara dos.' },
    what: { en: 'Organisation', es: 'Organización' }, listLabel: { en: 'Member of', es: 'Miembro de' },
    keywords: 'alliance organisation organization member eu nato un wto icc g7 g20 brics opec asean commonwealth oas celac mercosur caricom african union ecowas sadc apec sco csto quad aukus five eyes francophonie arab league alianza organizacion miembro ue otan onu omc cpi opep oea cedeao ocs francofonia liga arabe' }));
  if (DS.fields.natural_resources) defs.push(pickerLayer({ id: 'resource-finder', field: 'natural_resources', icon: '💎', cat: 'economy',
    colors: ['#f59f00', '#22b8cf', '#e64980'],
    name: { en: 'Where is it found?', es: '¿Dónde se encuentra?' },
    desc: { en: 'Pick a natural resource and see every country that has it, or compare two.', es: 'Elige un recurso natural y mira todos los países que lo tienen, o compara dos.' },
    what: { en: 'Resource', es: 'Recurso' }, listLabel: { en: 'Natural resources', es: 'Recursos naturales' },
    keywords: 'resource mineral find recurso mineral' }));
  for (const [key, f] of Object.entries(DS.fields)) {
    const l = fieldLayer(key, f);
    if (l) defs.push(l);
  }
  app.register(defs);
  shell.card.extraRows.unshift(cardRows);
  shell.card.factsProvider = true;
  app.renderer.requestRender();
}

export { categorical };
