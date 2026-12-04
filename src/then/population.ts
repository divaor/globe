// People per country through history, on today's borders (then/population.json, v0.65.0): what the Population filter
// shows at a past date. Loaded the first time a past date asks for it.
import { loadJSON } from '../data/store';
import { LC } from '../layers/context';
import { thenKey, thenYear } from './filters';
import { fmtCompactLong, fmtNumber, Lc } from '../app/i18n';
import { populationIn, type PopThen } from './world';
import type { I18nText } from '../layers/types';

let data: PopThen | null = null;
let loading = false;

/** The people in each country at a historical year: between the data's years on a curve (the same share a year). */
export function populationAt(y: number): Record<string, number | null> {
  if (!data) {
    if (!loading) { loading = true; loadJSON<PopThen>('then/population.json').then((d) => { data = d; LC.notify?.(); LC.requestRender(); }, () => { loading = false; }); }
    return {};
  }
  return populationIn(data, y);
}

/** A number of people at a past date, an estimate: "about 6.4 million", "about 52,000" (two figures). */
export function aboutPeople(v: number): string {
  const k = v >= 100 ? 10 ** (Math.floor(Math.log10(v)) - 1) : 1, r = Math.round(v / k) * k;
  return Lc('a number', 'about {0}', 'unos {0}', r >= 1e6 ? fmtCompactLong(r) : fmtNumber(r));
}

/** What the Population filter adds to follow the date: today's values, or the date's. */
export function populationThen(today: () => Record<string, number | null>) {
  return {
    then: { what: { en: 'The people living then in each of today’s countries', es: 'La gente que vivía entonces en cada país de hoy' }, from: -10000 },
    thenNote: { en: 'People living then within each of today’s borders. Before 1800 these are a model’s estimates (HYDE), not counts.', es: 'La gente que vivía entonces dentro de las fronteras de cada país de hoy. Antes de 1800 son estimaciones de un modelo (HYDE), no censos.' } as I18nText,
    cacheKey: () => (data ? `p${thenKey()}` : ''),
    // The numbers themselves (v0.66.0): in the card, and the world's in the legend.
    thenLabel: { en: 'People then, within today’s borders', es: 'Población de entonces, dentro de las fronteras de hoy' } as I18nText,
    thenFormat: aboutPeople,
    total: { en: 'World', es: 'Mundo' } as I18nText,
    values: () => { const y = thenYear(); return y == null ? today() : populationAt(y); },
  };
}
