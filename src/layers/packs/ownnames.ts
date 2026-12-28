// What countries call themselves (v0.102.0): a filter that names every country its own way (Deutschland, 日本, مصر)
// in place of the app's name for it, and the line "Its own name" on every country's card. The names are the everyday
// short ones in each country's official languages, its own language first (public/data/attributes/own-names.json, made by
// scripts/data/ownnames/build-ownnames.mjs). The search finds the countries by them too (ui/search.ts).
import { loadJSON } from '../../data/store';
import { loadGlyphs } from '../../app/scriptFonts';
import { fmtNumber, L, langName } from '../../app/i18n';
import { LC } from '../context';
import type { InfoRow, LayerDef } from '../types';

/** A name, the languages it is in (their codes, "swa,eng"), and how it is read when it is in another script. */
type OwnName = [name: string, langs: string, read?: string];
interface Data { languages: Record<string, { en: string; es: string }>; names: Record<string, OwnName[]> }

let D: Data | null = null;
let loading: Promise<Data> | null = null;
export function loadOwnNames(): Promise<Data> {
  loading ??= loadJSON<Data>('attributes/own-names.json').then((d) => (D = d), (e) => { loading = null; throw e; });
  return loading;
}

const namesOf = (id: string): OwnName[] => D?.names[id] ?? [];

/** Keeps a name in Arabic or Hebrew letters from turning around what stands next to it. */
const apart = (s: string) => (/[\u0590-\u08ff]/.test(s) ? `\u2068${s}\u2069` : s);

/** The line of the card: "भारत, Bharat (Hindi) · India (English)". */
export function ownNameRow(id: string): InfoRow | null {
  const list = namesOf(id);
  if (!list.length) return null;
  const value = list.map(([name, langs, read]) => {
    const inLangs = langs.split(',').map((l) => langName(l, D!.languages[l])).join(', ');
    return `${apart(name)}${read ? `, ${read}` : ''} (${inLangs})`;
  }).join(' · ');
  return { icon: '🪪', label: L('Its own name', 'Su propio nombre'), value };
}

/** For the search: every name of every country, and how it is read ("Nihon, Nippon" is two). Arabic without its vowel marks. */
export function ownNamesForSearch(): Record<string, string[]> {
  return Object.fromEntries(Object.entries(D?.names ?? {}).map(([id, l]) => [id, [...new Set(l.flatMap(([n, , r]) => [n.replace(/[\u064b-\u0652]/g, ''), ...(r?.split(', ') ?? [])]))]]));
}

/** The other names, as many as fit under the first: "Suisse · Svizzera · Svizra". */
function others(list: OwnName[]): string {
  const rest = [...new Set(list.map((n) => n[0]))].slice(1);
  let s = '';
  for (const [i, n] of rest.entries()) {
    if (i && s.length + n.length > 28) return `${s} · …`;
    s += `${i ? ' · ' : ''}${apart(n)}`;
  }
  return s;
}

export const ownNamesLayer: LayerDef = {
  id: 'own-names', category: 'culture', icon: '🪪', kind: 'overlay',
  name: { en: 'What countries call themselves', es: 'Cómo se llaman los países a sí mismos' },
  desc: {
    en: 'Each country by its own name, in its own language and script: Deutschland, Suomi, 日本, مصر. Tap one for all its names and how they’re read.',
    es: 'Cada país con su propio nombre, en su idioma y su escritura: Deutschland, Suomi, 日本, مصر. Toca uno para ver todos sus nombres y cómo se leen.',
  },
  keywords: 'endonym native name own name local name language script endonimo nombre propio nombre nativo nombre local idioma escritura',
  credit: 'UNGEGN List of Country Names (United Nations); Unicode CLDR (Unicode License); place-name factfiles of the UK’s Permanent Committee on Geographical Names (Open Government Licence)',
  options: [
    { id: 'under', label: { en: 'Under each name', es: 'Debajo de cada nombre' }, type: 'select', default: 'others', choices: [
      { value: 'others', label: { en: 'Its other names', es: 'Sus otros nombres' } },
      { value: 'read', label: { en: 'How it’s read', es: 'Cómo se lee' } },
      { value: 'none', label: { en: 'Nothing', es: 'Nada' } },
    ] },
    { id: 'rest', label: { en: 'Cities and seas too', es: 'También ciudades y mares' }, type: 'toggle', default: false },
  ],
  async load() {
    const d = await loadOwnNames();
    // The map's canvas doesn't fetch fonts itself: those of every script are asked for once, and the names drawn with
    // the phone's own until they are in (or for good, with no connection).
    const letters = [...new Set(Object.values(d.names).flat().map((n) => n[0]).join(''))].join('');
    void loadGlyphs(letters).then((got) => { if (got) LC.requestRender(); });
  },
  onOptionsChanged() { LC.requestRender(); },
  countryName(id, inst) {
    const list = namesOf(id);
    if (!list.length) return null;
    const under = inst.options.under ?? 'others';
    return { text: list[0][0], sub: (under === 'read' ? list[0][2] : under === 'others' ? others(list) : '') || undefined };
  },
  onlyCountryNames: (inst) => !inst.options.rest,
  legend() {
    const all = Object.values(D?.names ?? {});
    const n = L('{0} countries and territories, {1} languages. A few places nobody lives in have no name of their own.', '{0} países y territorios, {1} idiomas. Unos pocos lugares donde no vive nadie no tienen nombre propio.', fmtNumber(all.length), fmtNumber(Object.keys(D?.languages ?? {}).length));
    const past = L('At a past date the map keeps the names of that time.', 'En una fecha pasada, el mapa conserva los nombres de esa época.');
    return { kind: 'categories', items: [], note: LC.when() == null ? n : past };
  },
  info(id) { const r = ownNameRow(id); return r ? [r] : null; },
};
