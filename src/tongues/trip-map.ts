// A word's journey on the globe (v0.110.0): the lands of the languages it had reached by the date, in their own colours, a
// line from each mouth to the next, and the word as each said it. And a text through the ages: where each version was written.
import { LC } from '../layers/context';
import { route } from '../layers/route';
import type { Legend, RenderCtx } from '../layers/types';
import { L, tx } from '../app/i18n';
import { FIRST, anyColor, anyName, cameFrom, homeAt, lived, ranked, byLanguage, rolled, yearNow, zones, t5, type OldText, type Stop, type Trip } from './data';

/** What the map shows instead of the languages: a word's journey, or a text's versions, with the one being read. */
export type Show = { trip: Trip; step: number } | { text: OldText; step: number };
let show: Show | null = null;
export const shown = () => show;
export function setShow(s: Show | null) { show = s; LC.requestRender(); }

/** The date as it is: a journey may have begun before this map does. */
const year = () => LC.when() ?? yearNow();
/** How far the journey has got: the stops reached at the date, and the one asked for. */
const reached = (s: Show, n: number, y: (i: number) => number) => Array.from({ length: n }, (_, i) => i).filter((i) => y(i) <= year() || i <= s.step);

/** The zones to colour: where a language that has the word by then was the main one at home. */
let painted: { key: string; cells: Map<string, string> } = { key: '', cells: new Map() };
export function tripCells(y: number): Map<string, string> {
  if (!show || !('trip' in show) || y < FIRST) return new Map();
  const t = show.trip, key = `${t.id}|${y}|${show.step}`;
  if (painted.key === key) return painted.cells;
  const cells = new Map<string, string>(), has = new Set(reached(show, t.stops.length, (i) => t.stops[i].y).map((i) => rolled(t.stops[i].lang)));
  for (const z of zones()) {
    const m = homeAt(z.id, y), main = lived(m) ? ranked(byLanguage(m))[0][0] : null;
    if (main && has.has(main)) cells.set(z.id, main);
  }
  painted = { key, cells };
  return cells;
}

const spot = (rc: RenderCtx, at: [number, number], color: string, on: boolean) => {
  const p = rc.project(at[0], at[1]);
  if (!p) return null;
  const { ctx } = rc;
  ctx.beginPath(); ctx.arc(p[0], p[1], on ? 8 : 5.5, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = on ? '#ffd43b' : '#ffffff'; ctx.stroke();
  return p;
};
export function drawShow(rc: RenderCtx) {
  if (!show) return;
  const s = show;
  if ('trip' in s) {
    const t = s.trip, in_ = reached(s, t.stops.length, (i) => t.stops[i].y);
    for (const i of in_) { const f = cameFrom(t, i); if (f != null) route(rc, t.stops[f].at, t.stops[i].at, { sure: t.stops[i].sure !== false, gap: 9, width: i === s.step ? 3.2 : 2.2 }); }
    // The one being read is drawn last, over the others.
    for (const i of [...in_].sort((a, b) => Number(a === s.step) - Number(b === s.step))) spot(rc, t.stops[i].at, anyColor(t.stops[i].lang), i === s.step);
  } else for (const i of reached(s, s.text.versions.length, (k) => s.text.versions[k].y)) spot(rc, s.text.versions[i].at, anyColor(s.text.versions[i].lang), i === s.step);
}
export function showLabels(rc: RenderCtx) {
  if (!show) return;
  const s = show, list: { at: [number, number]; text: string; sub: string; on: boolean }[] = 'trip' in s
    ? reached(s, s.trip.stops.length, (i) => s.trip.stops[i].y).map((i) => { const x: Stop = s.trip.stops[i]; return { at: x.at, text: x.w, sub: anyName(x.lang, x.y), on: i === s.step }; })
    : reached(s, s.text.versions.length, (i) => s.text.versions[i].y).map((i) => ({ at: s.text.versions[i].at, text: anyName(s.text.versions[i].lang, s.text.versions[i].y), sub: '', on: i === s.step }));
  for (const x of list) {
    const p = rc.project(x.at[0], x.at[1]);
    // Under its dot near the top, where the search button is; above it everywhere else.
    if (p) rc.labels.add({ text: x.text, sub: x.on ? x.sub : undefined, x: p[0], y: p[1] < 125 ? p[1] + 20 : p[1] - (x.on ? (x.sub ? 34 : 20) : 15), priority: x.on ? 2000 : 900, size: x.on ? 16 : 13, weight: 800, color: rc.theme.label, halo: rc.theme.labelHalo });
  }
}
/** The stop or version under a tap. */
export function tapShow(project: (lon: number, lat: number) => [number, number] | null, x: number, y: number): number | null {
  if (!show) return null;
  const s = show, at = 'trip' in s ? s.trip.stops.map((q) => q.at) : s.text.versions.map((q) => q.at), ys = 'trip' in s ? s.trip.stops.map((q) => q.y) : s.text.versions.map((q) => q.y);
  let best: number | null = null, d = 26;
  for (const i of reached(s, at.length, (k) => ys[k])) { const p = project(at[i][0], at[i][1]); if (!p) continue; const r = Math.hypot(p[0] - x, p[1] - y); if (r < d) { d = r; best = i; } }
  return best;
}
export function showLegend(when: string): Legend | null {
  if (!show) return null;
  const s = show;
  if (!('trip' in s)) return { kind: 'categories', title: `${s.text.icon} ${tx(s.text.name)} · ${when}`, items: [], note: L('Tap a dot to read it there. The colours are what people spoke at home.', 'Toca un punto para leerlo ahí. Los colores son lo que se hablaba en casa.') };
  const seen = new Set<string>(), items = reached(s, s.trip.stops.length, (i) => s.trip.stops[i].y).map((i) => s.trip.stops[i]).filter((x) => !seen.has(x.lang) && !!seen.add(x.lang)).map((x) => ({ color: anyColor(x.lang), label: `${x.w} (${anyName(x.lang, x.y)})` }));
  const argued = s.trip.stops.some((x) => x.sure === false);
  return { kind: 'categories', title: `${s.trip.icon} ${t5(s.trip.name)} · ${when}`, items: items.slice(0, 14),
    note: `${L('In colour, where most people spoke a language that had the word by then.', 'En color, donde la mayoría hablaba una lengua que ya tenía la palabra.')}${argued ? ` ${L('A broken line: argued.', 'Línea discontinua: se discute.')}` : ''}` };
}
