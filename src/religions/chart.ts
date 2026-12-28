// The part of the people each religion had through time (the world, or one place), and one religion's followers. The dates
// are evenly spaced as the data has them, so the last two centuries are stretched.
import { L } from '../app/i18n';
import { h } from '../ui/dom';
import { areaChart, indexIn, s, ticks, W, type Areas, type Scale } from '../ui/areas';
import { LAST, codeColor, codeName, families, percent, years } from './data';

export type { Areas };
/** The dates written under the chart, the ones to keep first when there is no room for all. */
const SCALE = (): Scale => ({ years: years(), ticks: [-3000, LAST, 1000, 1, 1500, 1900, 500, 1800], last: LAST });
/** Where a year is among the data's dates (0 the first; between two, a fraction). */
export const indexOf = (y: number) => indexIn(years(), y);

/** `mix`: per cent by religion at each date of the data (they need not add up to 100: the rest stays empty). */
export function areas(mix: Record<string, number>[], label: string, pick: (y: number) => void): Areas {
  const list = [...families()].sort((a, b) => Number(!!a.none) - Number(!!b.none) || Number(!!a.many) - Number(!!b.many));
  return areaChart({ scale: SCALE(), mix, order: list.map((f) => f.c), name: (c) => codeName(c), color: (c) => codeColor(c), other: L('Other religions', 'Otras religiones'), top: (c) => !!list.find((f) => f.c === c)?.none, percent, label, pick });
}

/** How many followed one religion through time: a small line, with the date marked. */
export function followersLine(v: number[], color: string, label: string, pick: (y: number) => void): Areas {
  const Y = years(), n = Y.length, HH = 84, B = 18, max = Math.max(...v, 0.001), X = (i: number) => (i / (n - 1)) * W, Yy = (x: number) => 6 + (HH - B - 6) * (1 - x / max);
  const svg = s('svg', { viewBox: `0 0 ${W} ${HH}`, class: 'rel-areas', role: 'img', 'aria-label': label });
  const pts = v.map((x, i) => `${X(i).toFixed(1)},${Yy(x).toFixed(1)}`);
  svg.append(s('path', { d: `M0,${HH - B}L${pts.join('L')}L${W},${HH - B}Z`, fill: color, opacity: 0.28 }), s('path', { d: `M${pts.join('L')}`, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  svg.append(s('line', { x1: 0, x2: W, y1: HH - B, y2: HH - B, class: 'rel-tick' }));
  ticks(svg, SCALE(), X, HH);
  const cross = s('line', { x1: 0, x2: 0, y1: 4, y2: HH - B, class: 'rel-cross-thin' }), dot = s('circle', { r: 4.5, fill: color, class: 'rel-dot' });
  svg.append(cross, dot);
  let down = false;
  const go = (e: PointerEvent) => { const r = svg.getBoundingClientRect(); pick(Y[Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))]); };
  svg.addEventListener('pointerdown', (e) => { down = true; svg.setPointerCapture(e.pointerId); go(e); });
  svg.addEventListener('pointermove', (e) => { if (down) go(e); });
  for (const k of ['pointerup', 'pointercancel']) svg.addEventListener(k, () => { down = false; });
  const el = h('div', { class: 'rel-chart' });
  el.append(svg);
  return {
    el,
    at(y) {
      const i = indexOf(y), a = Math.floor(i), b = Math.min(n - 1, a + 1), x = v[a] + (v[b] - v[a]) * (i - a);
      for (const k of ['x1', 'x2']) cross.setAttribute(k, X(i).toFixed(1));
      dot.setAttribute('cx', X(i).toFixed(1)); dot.setAttribute('cy', Yy(x).toFixed(1));
    },
  };
}
