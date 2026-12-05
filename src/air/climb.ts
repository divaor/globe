// Climb from here (v0.71.0): a column from the ground of the tapped place up to the geostationary satellites, 36,000 km
// up. The first kilometres get the most room (all the life and the weather are there), the layers above less, the
// satellites the least. People and machines at their heights on the left, life and things to see on the right; a tap
// on the column reads the cold, the air, the oxygen in a breath and what a person could do there.
import { h } from '../ui/dom';
import { fmtNumber, Lc } from '../app/i18n';
import { L } from '../play/host';
import { AIR_LAYERS, MARKS, MAX_KM, yOfKm, kmOfY, tempC, oxygenShare, boilC, layerAt, usefulTime, canLive, pressureText, tropopauseKm, heightText, type AirMark } from './model';

const SVG = 'http://www.w3.org/2000/svg';
const s = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
};

/** A reading at a height, for the column's header and the tests. */
export function readAt(km: number, lat: number) {
  const o2 = oxygenShare(km), boil = boilC(km);
  return { km, layer: layerAt(km, lat), temp: tempC(km), o2, boil, tuc: usefulTime(km), live: canLive(km) };
}

export function climbColumn(o: { ground: number; lat: number; onHeight?: (km: number) => void; onMark?: (m: AirMark) => void }): HTMLElement {
  const H = 1300, W = 360, X0 = 150, CW = 40;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dive-svg climb-svg', role: 'img', 'aria-label': L('A column from the ground up to space', 'Una columna del suelo hasta el espacio') });
  const Y = (km: number) => H - 8 - yOfKm(Math.max(0, km)) * (H - 16);
  const ground = Math.max(0, o.ground);
  // The layers, darker the higher; the top of the weather moves with the latitude.
  for (const l of AIR_LAYERS) {
    const b = l.bottom(o.lat), t = Math.min(l.top(o.lat), MAX_KM);
    svg.append(s('rect', { x: X0, y: Y(t), width: CW, height: Y(b) - Y(t), fill: l.color }));
    const mid = (Y(b) + Y(t)) / 2;
    svg.append(s('text', { x: X0 + CW / 2, y: mid, class: 'dive-band', 'text-anchor': 'middle', 'dominant-baseline': 'middle', transform: `rotate(-90 ${X0 + CW / 2} ${mid})` }, l.name()));
  }
  // The ozone layer, inside the stratosphere; the aurora's glow; the Kármán line.
  svg.append(s('rect', { x: X0 + CW - 9, y: Y(35), width: 9, height: Y(15) - Y(35), class: 'climb-ozone' }));
  svg.append(s('rect', { x: X0 + CW - 9, y: Y(300), width: 9, height: Y(100) - Y(300), class: 'climb-aurora' }));
  svg.append(s('line', { x1: X0 - 10, x2: X0 + CW + 10, y1: Y(100), y2: Y(100), class: 'climb-karman' }));
  // The ground here.
  if (ground > 0) svg.append(s('rect', { x: X0 - 4, y: Y(ground), width: CW + 8, height: H - Y(ground) + 8, class: 'dive-rock' }));
  svg.append(s('line', { x1: X0 - 10, x2: X0 + CW + 10, y1: Y(ground), y2: Y(ground), class: 'dive-floor' }));

  // The scale and the people and machines on the left; life and sights on the right.
  type T = { y: number; at: number; text: string; cls: string; tip?: string; mark?: AirMark };
  const left: T[] = [], right: T[] = [];
  for (const k of [0, 5, 10, 20, 50, 100, 1000, 10000, 36000]) left.push({ y: Y(k), at: Y(k), text: heightText(k), cls: 'dive-tick' });
  left.push({ y: Y(ground), at: Y(ground), text: L('The ground here, {0}', 'El suelo aquí, {0}', heightText(ground)), cls: 'dive-floor-label' });
  const trop = tropopauseKm(o.lat);
  right.push({ y: Y(trop), at: Y(trop), text: L('Top of the weather here', 'Techo del clima aquí'), cls: 'climb-trop', tip: L('The tropopause, about {0} up at this latitude: 17 km over the Equator, 9 km over the poles.', 'La tropopausa, a unos {0} a esta latitud: 17 km sobre el ecuador, 9 km sobre los polos.', heightText(trop)) });
  for (const m of MARKS) (m.side === 'left' ? left : right).push({ y: Y(m.km), at: Y(m.km), text: `${m.e} ${m.name()}`, cls: 'dive-rec', tip: `${heightText(m.km)} · ${m.text()}`, mark: m });
  const place = (list: T[], x: number, anchor: 'start' | 'end') => {
    // From the ground up: each name at its height, or pushed up just enough to clear the one below it.
    list.sort((a, b) => b.y - a.y);
    let last = H + 99;
    for (const t of list) {
      const y = Math.min(t.y, last - 13);
      if (y < 8) continue;
      last = y;
      if (t.mark || t.cls === 'climb-trop') svg.append(s('line', { x1: anchor === 'end' ? X0 - 6 : X0 + CW, x2: anchor === 'end' ? X0 : X0 + CW + 6, y1: t.at, y2: t.at, class: 'dive-lead' }));
      const g = t.mark ? s('g', { class: 'dive-animal', 'data-air': t.mark.id, tabindex: 0, role: 'button' }) : null;
      const text = t.text.length > 26 ? `${t.text.slice(0, 25)}…` : t.text;
      const el = s('text', { x, y: y + 4, class: `${t.cls}${t.mark ? ' dive-name' : ''}`, 'text-anchor': anchor }, text);
      if (t.tip) el.append(s('title', {}, `${t.text} · ${t.tip}`));
      if (g && t.mark) { const m = t.mark; g.append(el); g.addEventListener('click', (e) => { e.stopPropagation(); o.onMark?.(m); }); svg.append(g); }
      else svg.append(el);
    }
  };
  place(left, X0 - 8, 'end');
  place(right, X0 + CW + 10, 'start');

  // The reading: a line where the reader taps, and what it is like there.
  const cursor = s('line', { x1: X0 - 10, x2: X0 + CW + 10, y1: -10, y2: -10, class: 'dive-cursor' });
  svg.append(cursor);
  const read = h('div', { class: 'dive-read climb-read' });
  const show = (km: number) => {
    km = Math.max(ground, Math.min(MAX_KM, km));
    cursor.setAttribute('y1', String(Y(km))); cursor.setAttribute('y2', String(Y(km)));
    const r = readAt(km, o.lat);
    const space = km >= 100;
    read.replaceChildren(
      h('b', null, `${heightText(km)} · ${r.layer.name()}`),
      h('span', null, `🌡️ ${Lc('degrees', 'about', 'unos')} ${fmtNumber(Math.round(r.temp))} °C${km > 90 ? ` ${L('(but so few molecules that it would feel freezing)', '(pero con tan pocas moléculas que se sentiría helado)')}` : ''}`),
      h('span', null, `💨 ${Lc('breathing', 'Air', 'Aire')} ${pressureText(km)} ${L('of the sea shore', 'de la costa')}`),
      ...(space ? [] : [h('span', null, `🫁 ${L('Oxygen in a breath: {0} of the sea shore’s', 'Oxígeno en una respiración: {0} del de la costa', `${fmtNumber(r.o2 * 100, r.o2 < 0.1 ? 1 : 0)} %`)}`)]),
      h('span', null, `💧 ${r.boil == null ? L('Water cannot stay liquid: it boils or freezes away', 'El agua no puede seguir líquida: hierve o se congela') : L('Water boils at {0} °C', 'El agua hierve a {0} °C', fmtNumber(Math.round(r.boil)))}`),
      ...(r.tuc && !space ? [h('span', null, `⏱️ ${L('Awake and able without extra oxygen: {0}', 'Consciente y capaz sin oxígeno extra: {0}', r.tuc)}`)] : []),
      h('span', { class: `climb-live climb-${r.live.level}` }, `${r.live.level === 'ok' ? '🟢' : r.live.level === 'hard' ? '🟠' : '🔴'} ${r.live.text}`),
    );
    o.onHeight?.(km);
  };
  const at = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * H;
    show(kmOfY(Math.max(0, Math.min(1, (H - 8 - y) / (H - 16)))));
  };
  let down = false;
  svg.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest?.('.dive-animal')) return; down = true; at(e); });
  svg.addEventListener('pointermove', (e) => { if (down) at(e); });
  window.addEventListener('pointerup', () => { down = false; });
  svg.addEventListener('pointercancel', () => { down = false; });
  show(ground);
  return h('div', { class: 'dive-col' }, read, svg);
}
