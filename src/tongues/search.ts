// The languages of Languages through time in the search box (v0.108.0): Old English, Gothic, Etruscan... Each opens in the
// section, on the map of a date when it was spoken. Its names are a small file of their own, loaded when the search opens.
import type { App } from '../app/app';
import type { Hit } from '../ui/search';
import { L, tx } from '../app/i18n';
import { loadJSON } from '../data/store';
import { dateText } from '../then/filters';
import { t5, type T2, type T5 } from './data';
import { hooks } from './layer';

/** A language, with the everyday names people type for it ("Aztec", "Iroquois"), or a dialect (`of`) that opens its language. */
interface Name { id: string; from?: number; to?: number; n: T5; stages?: { y: number; n: T5 }[]; also?: string[]; of?: string }
/** A word's journey or a text through the ages: its name, and the word's forms on the way. */
interface WordName { id: string; i: string; n: T5 | T2; w?: string[] }
let list: Name[] = [], words: WordName[] = [];
export async function loadTongueNames() {
  if (!list.length) [list, words] = await Promise.all([loadJSON<Name[]>('tongues/names.json'), loadJSON<WordName[]>('tongues/trip-names.json')]);
}

export function searchTongues(app: App, score: (name: string) => number): Hit[] {
  const [lon, lat] = app.renderer.view.center(), out: Hit[] = [];
  const best = (n: T5) => Math.max(score(n.en), score(n.es), score(t5(n)));
  for (const l of list) {
    // Its older names count too: "Old English" opens English at that date.
    let s = best(l.n), n = l.n, y: number | undefined;
    for (const x of l.stages ?? []) { const v = best(x.n); if (v > s) { s = v; n = x.n; y = x.y; } }
    for (const a of l.also ?? []) s = Math.max(s, score(a) - 12); // After a place of that name (Miami, Erie).
    if (s < 45) continue;
    const up = l.of ? list.find((x) => x.id === l.of) : undefined;
    // A living language's first answer is where it is spoken today (the regional languages); this one comes after it.
    const past = l.to != null || y != null;
    out.push({
      kind: 'place', lon, lat, label: t5(n), icon: '🗣️', score: s + (past ? 8 : -6), tag: `🗣️ ${L('Languages through time', 'Las lenguas en el tiempo')}`,
      sub: (up ? `${t5(up.n)} · ` : '') + (l.to != null ? L('Spoken until {0}: where, and how it sounded', 'Se habló hasta {0}: dónde y cómo sonaba', dateText(l.to)) : L('Where it was spoken at any date, and how it changed', 'Dónde se hablaba en cualquier fecha y cómo cambió')),
      pick: () => hooks.open(y != null ? `${l.id}@${y}` : l.id),
    });
  }
  // Words: a plain word is often a place, a dish or an animal too, so the journeys come after those.
  for (const w of words) {
    const own = Math.max(...Object.values(w.n).map((x) => score(x as string))), form = w.w ? Math.max(...w.w.map(score)) - 8 : 0, s = Math.max(own, form);
    if (s < 70) continue;
    out.push({
      kind: 'place', lon, lat, label: 'pt' in w.n ? t5(w.n) : tx(w.n), icon: w.i, score: s - 12, tag: `🗣️ ${L('Languages through time', 'Las lenguas en el tiempo')}`,
      sub: w.w ? L('The word’s journey: {0} → {1}', 'El viaje de la palabra: {0} → {1}', w.w[0], w.w[w.w.length - 1]) : L('The same text through the ages', 'El mismo texto a través de los siglos'),
      pick: () => hooks.open(w.id),
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
