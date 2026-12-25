// The map's filters by their own name in the search box (v0.90.0): "population", "earthquakes", "wealth". By their name
// in the reader's language, English and Spanish, by the names people use for them (search/aliases.ts), and last by a
// keyword typed whole. Choosing one turns it on.
import { L, t, tx } from '../app/i18n';
import { fold } from '../ui/match';
import { CATEGORY_ORDER } from '../ui/filters';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { AliasHit } from './aliases';
import type { Hit } from '../ui/search';

/** Turns a filter on (Compare two filters opens with its chart), or says it is on already. */
async function turnOn(app: App, shell: Shell, id: string) {
  const name = tx(app.registry.get(id)!.name);
  await shell.leaveMode();
  if (app.isActive(id)) { shell.toast(L('{0} is on already', '{0} ya está encendido', name)); return; }
  if (id === 'compare') { app.emit('compare'); return; }
  void app.activate(id);
  shell.toast(L('{0} is on', '{0} está encendido', name));
}

export function searchFilters(app: App, shell: Shell, q: string, score: (name: string) => number, known: Map<string, AliasHit> | undefined): Hit[] {
  const typed = fold(q).trim(), out: Hit[] = [];
  if (typed.length < 2) return out;
  for (const def of app.registry.values()) {
    if (def.hidden) continue;
    const label = tx(def.name), own = Math.max(score(label), score(def.name.en), score(def.name.es));
    const a = known?.get(def.id), also = a && a.score > own ? a : undefined;
    let s = also?.score ?? own;
    // Two letters could be the start of anything: only a whole name (its other name PPP, HDI).
    if (typed.length < 3 && s < 100) continue;
    if (s < 60 && typed.length >= 4 && ` ${fold(def.keywords ?? '')} `.includes(` ${typed} `)) s = 56;
    if (s < 56) continue;
    const cat = CATEGORY_ORDER.some((c) => c.id === def.category) ? t(`cat.${def.category}`) : '';
    out.push({
      kind: 'place', lon: 0, lat: 0, label, icon: def.icon, score: s + (s === 100 ? (also ? 6 : 14) : s >= 75 ? 5 : 0),
      sub: tx(def.desc), tag: [`🗺️ ${L('Filter', 'Filtro')}`, cat, app.isActive(def.id) ? L('it is on', 'está encendido') : L('turns it on', 'lo enciende')].filter(Boolean).join(' · '),
      also: also ? { name: also.name, how: also.how } : undefined, pick: () => void turnOn(app, shell, def.id),
    });
  }
  // Those found only by a keyword: few, and none when there is one by its name.
  out.sort((x, y) => y.score - x.score);
  const named = out.filter((x) => x.score > 56);
  return named.length ? named.slice(0, 6) : out.slice(0, 3);
}
