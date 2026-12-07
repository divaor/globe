// How the seasons work (v0.81.0): the Earth's year seen from a little above its orbit. The Sun in the middle, the
// orbit (almost a circle: the Earth is nearest the Sun in early January, in the north's winter), the Earth where it is
// on the day with its axis tilted the same way all year (towards the Pole Star), lit on the Sun's side, and the year's
// equinoxes and solstices around it. Dragging the Earth (or anywhere round the orbit) moves the date.
import { L, appLocale } from '../app/i18n';
import { model, dayOfYear, changed } from './model';
import { sunYear, whenSunAt, julianOf, msOf, yearMarks } from './sun';

const RAD = Math.PI / 180;
/** How far above the orbit's plane the view is, degrees. */
const ELEV = 24;

interface Geo { w: number; h: number; cx: number; cy: number; D: number }

/** The room kept at the bottom for the distance and the nearest and farthest days: one line, or two when they don't
 *  fit side by side (as last drawn, so a drag finds the orbit where it is). */
let foot = 0;

function geo(w: number, h: number): Geo {
  const hh = h - foot;
  return { w, h, cx: w / 2, cy: hh / 2 + 4, D: Math.min(w * 0.34, (hh * 0.4) / Math.sin(ELEV * RAD)) };
}

/** A point of the orbit's plane (x towards where the Sun is seen at the June solstice, y away from the reader, z up)
 *  on the canvas, with its nearness (−1 far … 1 near). */
function project(g: Geo, x: number, y: number, z: number): [number, number, number] {
  const e = ELEV * RAD;
  return [g.cx + x * g.D, g.cy - (y * Math.sin(e) + z * Math.cos(e)) * g.D, -y * Math.cos(e) + z * Math.sin(e)];
}

/** The Earth's place for a Sun longitude: it sees the Sun at L, so it is at L + 180° round the Sun. */
function earthAt(L: number, r = 1): [number, number] {
  const a = (L + 180) * RAD;
  // Heliocentric longitude 90° (where the Earth is in December) to the right, 0° (September) at the back.
  return [Math.sin(a) * r, Math.cos(a) * r];
}

export function drawOrbit(c: HTMLCanvasElement, dark: boolean) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth || 320, h = c.clientHeight || 190;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '600 10.5px system-ui, sans-serif';
  const y = sunYear(model.jd);
  const { year } = dayOfYear();
  const marks = yearMarks(year);
  const dayFmt = new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const km = (r: number) => (r * 149.598).toLocaleString(appLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const far = L('{0} million km from the Sun', 'A {0} millones de km del sol', km(y.r));
  const ends = L('Nearest {0}, farthest {1}', 'Más cerca el {0}, más lejos el {1}', dayFmt.format(new Date(msOf(marks.perihelion))), dayFmt.format(new Date(msOf(marks.aphelion))));
  const twoLines = ctx.measureText(far).width + ctx.measureText(ends).width + 24 > w;
  foot = twoLines ? 32 : 16;
  const g = geo(w, h);
  const ink = dark ? '#dfe6f2' : '#26324a', faint = dark ? 'rgba(223,230,242,0.5)' : 'rgba(38,50,74,0.5)', halo = dark ? 'rgba(24,30,44,0.9)' : 'rgba(246,247,250,0.9)';
  ctx.textBaseline = 'middle';

  // The orbit (its real shape: a circle to the eye), and the months on it.
  ctx.strokeStyle = faint; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const L = i * 3;
    const r = sunYear(whenSunAt(L, model.jd)).r;
    const [x, yy] = earthAt(L, r);
    const [sx, sy] = project(g, x, yy, 0);
    if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy);
  }
  ctx.stroke();
  const monthFmt = new Intl.DateTimeFormat(appLocale(), { month: 'short', timeZone: 'UTC' });
  ctx.fillStyle = faint; ctx.textAlign = 'center';
  // (Not March, June, September or December: their equinox or solstice is named there.)
  for (const m of [0, 1, 3, 4, 6, 7, 9, 10]) {
    const jd = julianOf(Date.UTC(year, m, 15));
    const [x, yy] = earthAt(sunYear(jd).L, 1.13);
    const [sx, sy] = project(g, x, yy, 0);
    ctx.fillText(monthFmt.format(new Date(Date.UTC(year, m, 15))), sx, sy);
  }

  // What is drawn, far to near: the Sun, the marks and the Earth.
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  const [sx0, sy0, sz0] = project(g, 0, 0, 0);
  items.push({ z: sz0, draw: () => {
    const R = Math.max(12, g.D * 0.16);
    const gr = ctx.createRadialGradient(sx0, sy0, 0, sx0, sy0, R * 2.2);
    gr.addColorStop(0, '#fff8d8'); gr.addColorStop(0.42, '#ffd45a'); gr.addColorStop(0.48, 'rgba(255,190,60,0.5)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx0, sy0, R * 2.2, 0, Math.PI * 2); ctx.fill();
  } });
  const markList: [number, string][] = [
    [marks.march, L('March equinox', 'Equinoccio de marzo')], [marks.june, L('June solstice', 'Solsticio de junio')],
    [marks.september, L('September equinox', 'Equinoccio de septiembre')], [marks.december, L('December solstice', 'Solsticio de diciembre')],
  ];
  for (const [jd, label] of markList) {
    const yy = sunYear(jd);
    const [x, z0] = earthAt(yy.L, yy.r);
    const [mx, my, mz] = project(g, x, z0, 0);
    items.push({ z: mz - 0.01, draw: () => {
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, Math.PI * 2); ctx.fill();
      // The name and the day stacked, above the mark at the back and the sides, below it at the front; kept inside.
      const date = dayFmt.format(new Date(msOf(jd)));
      const tw = Math.max(ctx.measureText(label).width, ctx.measureText(date).width);
      const lx = Math.max(4 + tw / 2, Math.min(w - 4 - tw / 2, mx));
      const below = z0 < -0.5;
      const y1 = below ? my + 11 : my - 22, y2 = y1 + 11;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = halo;
      ctx.strokeText(label, lx, y1); ctx.strokeText(date, lx, y2);
      ctx.fillStyle = ink; ctx.fillText(label, lx, y1);
      ctx.fillStyle = faint; ctx.fillText(date, lx, y2);
    } });
  }
  // The Earth: a disc lit on the Sun's side, its axis tilted towards the June-solstice side whatever the date.
  const [ex, ey] = earthAt(y.L, y.r);
  const [px, py, pz] = project(g, ex, ey, 0);
  items.push({ z: pz, draw: () => {
    const R = Math.max(7, g.D * 0.085) * (1 + pz * 0.12);
    // The Sun's direction from the Earth, on the canvas and towards the reader.
    const sun3: [number, number, number] = [-ex, -ey, 0];
    const n = Math.hypot(...sun3);
    const e = ELEV * RAD;
    const sr = sun3[0] / n, su = (sun3[1] * Math.sin(e)) / n, sc = (-sun3[1] * Math.cos(e)) / n;
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = dark ? '#16243c' : '#1d2b44';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // The lit half: a half disc towards the Sun and a half ellipse (the line between day and night seen at a slant).
    ctx.rotate(Math.atan2(-su, sr));
    ctx.fillStyle = '#4f8fe6';
    ctx.beginPath();
    ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(0, 0, Math.abs(sc) * R, R, 0, Math.PI / 2, -Math.PI / 2, sc < 0);
    ctx.fill();
    ctx.restore();
    // The axis, through the poles and beyond: tilted to the right (towards the Sun in June), the same all year.
    const t = model.tilt * RAD;
    const ax = Math.sin(t), az = Math.cos(t);
    const [x1, y1] = project({ ...g, cx: px, cy: py, D: R * 1.55 }, ax, 0, az);
    const [x2, y2] = project({ ...g, cx: px, cy: py, D: R * 1.55 }, -ax, 0, -az);
    ctx.strokeStyle = dark ? '#ffffff' : '#0e1626'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center';
    ctx.fillText(L('N', 'N'), x1 + (x1 - px) * 0.25, y1 + (y1 - py) * 0.25 - 2);
  } });
  items.sort((a, b) => a.z - b.z);
  for (const it of items) it.draw();

  // How far from the Sun, and the nearest and farthest days.
  ctx.fillStyle = faint;
  if (twoLines) {
    ctx.textAlign = 'center';
    ctx.fillText(far, w / 2, h - 20); ctx.fillText(ends, w / 2, h - 8);
  } else {
    ctx.textAlign = 'left'; ctx.fillText(far, 6, h - 8);
    ctx.textAlign = 'right'; ctx.fillText(ends, w - 6, h - 8);
  }
}

/** Drag round the orbit to move the date. */
export function orbitDrag(c: HTMLCanvasElement, onMove: () => void) {
  let down = false;
  const at = (e: PointerEvent) => {
    const b = c.getBoundingClientRect();
    const g = geo(b.width, b.height);
    const dx = (e.clientX - b.left - g.cx) / g.D, dy = (g.cy - (e.clientY - b.top)) / (g.D * Math.sin(ELEV * RAD));
    if (Math.hypot(dx, dy) < 0.25) return;
    // Back from the canvas to the Earth's place: sin a = dx, cos a = dy.
    const a = Math.atan2(dx, dy) / RAD;
    const L = (((a - 180) % 360) + 360) % 360;
    // Kept in the year shown (round the turn of the year it goes on to its other end).
    const { year } = dayOfYear();
    const jan1 = julianOf(Date.UTC(year, 0, 1)), next = julianOf(Date.UTC(year + 1, 0, 1));
    let jd = whenSunAt(L, model.jd);
    if (jd >= next) jd -= 365.2422;
    if (jd < jan1) jd += 365.2422;
    model.jd = jd;
    model.live = false;
    changed(); onMove();
  };
  c.addEventListener('pointerdown', (e) => { down = true; c.setPointerCapture(e.pointerId); at(e); });
  c.addEventListener('pointermove', (e) => { if (down) at(e); });
  const up = () => { down = false; };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
}
