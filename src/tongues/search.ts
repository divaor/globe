// The languages of Languages through time in the search box (v0.108.0): Old English, Gothic, Etruscan... Each opens in the
// section, on the map of a date when it was spoken. Its names are a small file of their own, loaded when the search opens.
import type { App } from '../app/app';
import type { Hit } from '../ui/search';
import { L } from '../app/i18n';
import { loadJSON } from '../data/store';
import { dateText } from '../then/filters';
import { t5, type T5 } from './data';
import { hooks } from './layer';

interface Name { id: string; from: number; to?: number; n: T5; stages?: { y: number; n: T5 }[] }
let list: Name[] = [];
export async function loadTongueNames() { if (!list.length) list = await loadJSON<Name[]>('tongues/names.json'); }

export function searchTongues(app: App, score: (name: string) => number): Hit[] {
  const [lon, lat] = app.renderer.view.center(), out: Hit[] = [];
  const best = (n: T5) => Math.max(score(n.en), score(n.es), score(t5(n)));
  for (const l of list) {
    // Its older names count too: "Old English" opens English at that date.
    let s = best(l.n), n = l.n, y: number | undefined;
    for (const x of l.stages ?? []) { const v = best(x.n); if (v > s) { s = v; n = x.n; y = x.y; } }
    if (s < 45) continue;
    // A living language's first answer is where it is spoken today (the regional languages); this one comes after it.
    const past = l.to != null || y != null;
    out.push({
      kind: 'place', lon, lat, label: t5(n), icon: '🗣️', score: s + (past ? 8 : -6), tag: `🗣️ ${L('Languages through time', 'Las lenguas en el tiempo')}`,
      sub: l.to != null ? L('Spoken until {0}: where, and how it sounded', 'Se habló hasta {0}: dónde y cómo sonaba', dateText(l.to)) : L('Where it was spoken at any date, and how it changed', 'Dónde se hablaba en cualquier fecha y cómo cambió'),
      pick: () => hooks.open(y != null ? `${l.id}@${y}` : l.id),
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
