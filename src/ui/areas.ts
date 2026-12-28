// What part of a whole each of several things had through time, as one stacked chart: drag along it to go to a date.
// The religions of the world or of a place (religions/chart.ts), and the languages of a place (tongues/panel.ts).
import { L, lang } from '../app/i18n';
import { dateText } from '../then/filters';
import { h } from './dom';

const SVG = 'http://www.w3.org/2000/svg';
export const s = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
};
export const W = 340;
const H = 170, TOP = 2, BOTTOM = 18;
/** "In 1300: Hinduism". i18n: by hand (French puts a non-breaking space before the colon) */
export const pair = (a: string, b: string) => `${a}${lang() === 'fr' ? '\u00a0: ' : ': '}${b}`;
/** About how wide a letter is, in the text size chosen in Settings. */
const letter = () => 6 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-k')) || 1);

/** The dates a chart is drawn at, the ones written under it (first the ones to keep when there is no room for all) and its last one, which is today. */
export interface Scale { years: number[]; ticks: number[]; last: number }
/** Where a year is among a chart's dates (0 the first; between two, a fraction). */
export function indexIn(Y: number[], y: number): number {
  if (y <= Y[0]) return 0;
  for (let i = 1; i < Y.length; i++) if (y <= Y[i]) return i - 1 + (y - Y[i - 1]) / (Y[i] - Y[i - 1]);
  return Y.length - 1;
}
/** The dates under a chart of height `hh`, those that fit without touching. */
export function ticks(svg: SVGElement, sc: Scale, X: (i: number) => number, hh: number): void {
  const taken: [number, number][] = [], one = letter(), last = sc.years.length - 1;
  for (const y of sc.ticks) {
    const i = indexIn(sc.years, y), x = X(i), text = y === sc.last ? L('Today', 'Hoy') : dateText(y), w = text.length * one, a = i === 0 ? 0 : i >= last ? W - w : x - w / 2;
    if (taken.some(([p, q]) => a < q + 7 && a + w > p - 7)) continue;
    taken.push([a, a + w]);
    svg.append(s('line', { x1: x, x2: x, y1: hh - 18, y2: hh - 15, class: 'rel-tick' }), s('text', { x, y: hh - 4, class: 'rel-tick-text', 'text-anchor': i === 0 ? 'start' : i >= last ? 'end' : 'middle' }, text));
  }
}

/** Black or white, whichever reads better on a colour. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#111' : '#fff';
}

export interface Areas { el: HTMLElement; at: (y: number) => void }
export interface AreasOf {
  scale: Scale;
  /** Per cent of each thing at each date (they need not add up to 100: the rest stays empty). */
  mix: Record<string, number>[];
  /** The things in the order they are stacked from the bottom; those never over 2% go together under `other`. */
  order: string[]; name: (c: string) => string; color: (c: string) => string; other: string;
  /** The first of the things that stay on top of the others together (no religion). */
  top?: (c: string) => boolean;
  percent: (v: number) => string; label: string; pick: (y: number) => void;
}
export function areaChart({ scale, mix, order: all, name, color: colorOf, other, top: onTop, percent, label, pick }: AreasOf): Areas {
  const Y = scale.years, n = Y.length, X = (i: number) => (i / (n - 1)) * W, PH = H - TOP - BOTTOM, Yy = (v: number) => TOP + PH - (v / 100) * PH;
  // The big ones each in its band; those never over 2% together, on top of them.
  const peak: Record<string, number> = {};
  for (const m of mix) for (const [c, v] of Object.entries(m)) peak[c] = Math.max(peak[c] ?? 0, v);
  const order = all.filter((c) => (peak[c] ?? 0) >= 2), shown = new Set(order);
  const bands: { c: string; v: number[] }[] = order.map((c) => ({ c, v: mix.map((m) => m[c] ?? 0) }));
  const rest = mix.map((m) => Object.entries(m).reduce((a, [c, v]) => a + (shown.has(c) ? 0 : v), 0));
  const none = onTop ? bands.findIndex((b) => onTop(b.c)) : -1;
  if (Math.max(...rest) > 0.3) bands.splice(none < 0 ? bands.length : none, 0, { c: '', v: rest });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rel-areas', role: 'img', 'aria-label': label });
  const base = mix.map(() => 0);
  const names: SVGElement[] = [], wide = letter();
  for (const b of bands) {
    const lo = [...base];
    b.v.forEach((v, i) => { base[i] += v; });
    const color = b.c ? colorOf(b.c) : '#8b8b86';
    const up = base.map((v, i) => `${X(i).toFixed(1)},${Yy(v).toFixed(1)}`), down = lo.map((v, i) => `${X(i).toFixed(1)},${Yy(v).toFixed(1)}`).reverse();
    const area = s('path', { d: `M${up.join('L')}L${down.join('L')}Z`, fill: color, class: 'rel-band' });
    area.append(s('title', {}, b.c ? name(b.c) : other));
    svg.append(area);
    // Its name where the band is thickest, if it fits in there.
    const text = b.c ? name(b.c) : '', half = (text.length * wide) / 2;
    let best = -1, thick = 0;
    for (let i = 0; i < n; i++) {
      if (!text || X(i) < half + 2 || X(i) > W - half - 2) continue;
      const a = Math.max(0, Math.ceil(i - (half / W) * (n - 1))), z = Math.min(n - 1, Math.floor(i + (half / W) * (n - 1)));
      let lowTop = Infinity, highBottom = -Infinity;
      for (let j = a; j <= z; j++) { lowTop = Math.min(lowTop, base[j]); highBottom = Math.max(highBottom, lo[j]); }
      if (lowTop - highBottom > thick) { thick = lowTop - highBottom; best = i; }
    }
    if (best >= 0 && (thick / 100) * PH > 13) {
      const a = Math.max(0, Math.ceil(best - (half / W) * (n - 1))), z = Math.min(n - 1, Math.floor(best + (half / W) * (n - 1)));
      const hi = Math.min(...base.slice(a, z + 1)), low = Math.max(...lo.slice(a, z + 1));
      names.push(s('text', { x: X(best).toFixed(1), y: (Yy((hi + low) / 2) + 3.8).toFixed(1), 'text-anchor': 'middle', class: 'rel-band-name', fill: inkOn(color) }, text));
    }
  }
  svg.append(...names);
  ticks(svg, scale, X, H);
  const cross = s('line', { x1: 0, x2: 0, y1: TOP, y2: H - BOTTOM, class: 'rel-cross' }), cross0 = s('line', { x1: 0, x2: 0, y1: TOP, y2: H - BOTTOM, class: 'rel-cross-edge' });
  svg.append(cross0, cross);
  const read = h('div', { class: 'rel-read muted small', 'aria-live': 'off' });
  const el = h('div', { class: 'rel-chart' });
  el.append(svg, read);
  const idx = (e: PointerEvent) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))); };
  /** The shares where the chart is cut at a year: between two of the data's dates, on the way from one to the other. */
  const cut = (y: number): Record<string, number> => {
    const i = indexIn(Y, y), a = Math.floor(i), t = i - a, u = mix[a], w = mix[Math.min(n - 1, a + 1)];
    return t ? Object.fromEntries([...new Set([...Object.keys(u), ...Object.keys(w)])].map((c) => [c, (u[c] ?? 0) * (1 - t) + (w[c] ?? 0) * t])) : u;
  };
  const tell = (y: number) => {
    const m = cut(y), date = y >= scale.last ? L('Today', 'Hoy') : dateText(y);
    // Under half of the people: the first settlers are on their way, and nobody lives there yet.
    const top = Object.values(m).reduce((a, b) => a + b, 0) < 50 ? [] : Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, v]) => v >= 1);
    read.textContent = top.length ? pair(date, top.map(([c, v]) => `${name(c)} ${percent(v)}`).join(' · ')) : date;
  };
  let down = false, now = Y[0];
  svg.addEventListener('pointerdown', (e) => { down = true; svg.setPointerCapture(e.pointerId); pick(Y[idx(e)]); });
  svg.addEventListener('pointermove', (e) => { const y = Y[idx(e)]; tell(y); if (down) pick(y); });
  svg.addEventListener('pointerup', () => { down = false; });
  svg.addEventListener('pointercancel', () => { down = false; });
  svg.addEventListener('pointerleave', () => { if (!down) tell(now); });
  return {
    el,
    at(y) {
      const x = X(indexIn(Y, y)).toFixed(1);
      for (const l of [cross, cross0]) { l.setAttribute('x1', x); l.setAttribute('x2', x); }
      now = Math.max(Y[0], y); tell(now);
    },
  };
}
