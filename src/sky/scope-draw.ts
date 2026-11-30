// The telescope companion's pictures (v0.60.0): a finder chart (the stars to magnitude 8 around a target, the route of
// a star-hop, circles for the finder and the eyepiece, turned as the eye, the finder or the eyepiece shows the sky),
// the target's height through the night, the arrow that steers a phone, and Your sky's star count and its night of
// darkness.
import { dot, cross, norm, bvColor, type V3 } from './astro';
import { angleBetween } from './scope-astro';

export interface ChartStar { v: V3; mag: number; bv?: number; label?: string }
export interface ChartObj { v: V3; sz?: number[]; label?: string; color: string; target?: boolean }
export interface ChartOpts {
  centre: V3; fov: number;
  /** The direction to put at the top (the zenith as the sky is seen, or the celestial pole), J2000. */
  up: V3;
  rot180?: boolean; mirror?: boolean;
  stars: ChartStar[]; faintest: number;
  objects: ChartObj[];
  route?: V3[];
  circles?: { r: number; label: string; dashed?: boolean; color?: string }[];
  /** The sky's north and east marked at a corner; a note at the bottom. */
  north: V3; note?: string;
  red?: boolean;
}

/** Draws the chart; returns the screen position of a direction (for tests and taps). */
export function drawChart(c: HTMLCanvasElement, w: number, hh: number, o: ChartOpts): (v: V3) => [number, number] | null {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); c.style.width = `${w}px`; c.style.height = `${hh}px`;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#04060d'; ctx.fillRect(0, 0, w, hh);
  const f = norm(o.centre);
  let u: V3 = [o.up[0] - dot(o.up, f) * f[0], o.up[1] - dot(o.up, f) * f[1], o.up[2] - dot(o.up, f) * f[2]];
  if (Math.hypot(...u) < 1e-6) u = Math.abs(f[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  u = norm(u);
  const r = cross(f, u);
  const S = Math.min(w, hh) / 2 / Math.tan(((o.fov / 2) * Math.PI) / 180);
  const sx = (o.rot180 || o.mirror ? -1 : 1), sy = o.rot180 ? -1 : 1;
  const P = (v: V3): [number, number] | null => {
    const z = dot(v, f);
    if (z < 0.2) return null;
    return [w / 2 + (sx * dot(v, r) * S) / z, hh / 2 - (sy * dot(v, u) * S) / z];
  };
  const inView = (p: [number, number] | null, m = 10) => !!p && p[0] > -m && p[1] > -m && p[0] < w + m && p[1] < hh + m;
  const ink = o.red ? 'rgba(255,90,90,' : 'rgba(210,222,245,';
  // Circles (the finder, the eyepiece, a Telrad's rings) around the middle.
  for (const k of o.circles ?? []) {
    const rad = Math.tan(((k.r / 2) * Math.PI) / 180) * S;
    if (rad < 4 || rad > Math.max(w, hh)) continue;
    ctx.strokeStyle = k.color ?? `${ink}0.55)`; ctx.lineWidth = 1.2; ctx.setLineDash(k.dashed ? [5, 5] : []);
    ctx.beginPath(); ctx.arc(w / 2, hh / 2, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = k.color ?? `${ink}0.75)`;
    ctx.fillText(k.label, w / 2, hh / 2 - rad - 4);
  }
  // The star-hop's route.
  if (o.route && o.route.length > 1) {
    ctx.strokeStyle = o.red ? 'rgba(255,120,90,0.8)' : 'rgba(255,200,90,0.8)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
    ctx.beginPath();
    o.route.forEach((v, k) => { const p = P(v); if (!p) return; if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Stars: brighter is bigger.
  const lim = o.faintest;
  for (const s of o.stars) {
    if (s.mag > lim) continue;
    if (dot(s.v, f) < Math.cos(((o.fov * 0.8) * Math.PI) / 180)) continue;
    const p = P(s.v);
    if (!inView(p)) continue;
    const rad = Math.max(0.6, 0.55 * (lim + 1.2 - s.mag));
    if (o.red) ctx.fillStyle = `rgba(255,${80 - Math.min(60, s.mag * 6)},${70 - Math.min(50, s.mag * 6)},1)`;
    else { const [cr, cg, cb] = bvColor(s.bv ?? 0.6); ctx.fillStyle = `rgb(${Math.round(cr * 0.35 + 165)},${Math.round(cg * 0.35 + 165)},${Math.round(cb * 0.35 + 165)})`; }
    ctx.beginPath(); ctx.arc(p![0], p![1], rad, 0, Math.PI * 2); ctx.fill();
    if (s.label) {
      ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,6,13,0.9)'; ctx.strokeText(s.label, p![0] + rad + 3, p![1] - 3);
      ctx.fillStyle = `${ink}0.92)`; ctx.fillText(s.label, p![0] + rad + 3, p![1] - 3);
    }
  }
  // Deep-sky objects: their outline at their true size where it is big enough to draw, a mark otherwise.
  for (const ob of o.objects) {
    const p = P(ob.v);
    if (!inView(p, 40)) continue;
    const maj = ob.sz?.[0] ?? 0, min = ob.sz?.[1] ?? maj, pa = ob.sz?.[2] ?? 0;
    const a = Math.tan(((maj / 120) * Math.PI) / 180) * S, b = Math.tan(((min / 120) * Math.PI) / 180) * S;
    ctx.strokeStyle = ob.target ? (o.red ? '#ff7a6a' : '#ffd479') : ob.color; ctx.lineWidth = ob.target ? 2 : 1.2;
    if (a > 5) {
      // The position angle runs from north through east: find north's and east's directions on the screen here.
      const nv = norm([o.north[0] - dot(o.north, ob.v) * ob.v[0], o.north[1] - dot(o.north, ob.v) * ob.v[1], o.north[2] - dot(o.north, ob.v) * ob.v[2]]);
      const q = P([ob.v[0] + nv[0] * 0.01, ob.v[1] + nv[1] * 0.01, ob.v[2] + nv[2] * 0.01] as V3);
      const nAng = q ? Math.atan2(q[1] - p![1], q[0] - p![0]) : -Math.PI / 2;
      const east = cross(nv, ob.v);
      const qe = P([ob.v[0] + east[0] * 0.01, ob.v[1] + east[1] * 0.01, ob.v[2] + east[2] * 0.01] as V3);
      const eAng = qe ? Math.atan2(qe[1] - p![1], qe[0] - p![0]) : 0;
      const turn = ((eAng - nAng + 3 * Math.PI) % (2 * Math.PI)) - Math.PI > 0 ? 1 : -1; // east is a quarter turn one way or the other
      ctx.beginPath(); ctx.ellipse(p![0], p![1], Math.max(b, 2), a, nAng + Math.PI / 2 + turn * (pa * Math.PI) / 180, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(p![0], p![1], ob.target ? 7 : 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (ob.target) {
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(p![0] + dx * (Math.max(a, 7) + 4), p![1] + dy * (Math.max(a, 7) + 4)); ctx.lineTo(p![0] + dx * (Math.max(a, 7) + 12), p![1] + dy * (Math.max(a, 7) + 12)); }
      ctx.stroke();
    }
    if (ob.label) {
      ctx.font = `${ob.target ? 700 : 500} 11px system-ui, sans-serif`;
      // To the right of it, or to the left where the edge would cut it.
      const tw = ctx.measureText(ob.label).width, gap = Math.max(a, 7) + 5;
      const left = p![0] + gap + tw > w - 4;
      ctx.textAlign = left ? 'right' : 'left';
      const lx = left ? p![0] - gap : p![0] + gap, ly = Math.min(hh - 6, p![1] + 12);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,6,13,0.9)'; ctx.strokeText(ob.label, lx, ly);
      ctx.fillStyle = ob.target ? (o.red ? '#ff8a7a' : '#ffd479') : ob.color; ctx.fillText(ob.label, lx, ly);
    }
  }
  // North and east on the sky, at the top-left corner.
  const ax = 30, ay = 30;
  const nP = P(norm([f[0] + 0.02 * (o.north[0] - dot(o.north, f) * f[0]), f[1] + 0.02 * (o.north[1] - dot(o.north, f) * f[1]), f[2] + 0.02 * (o.north[2] - dot(o.north, f) * f[2])]));
  const ev = cross(norm([o.north[0] - dot(o.north, f) * f[0], o.north[1] - dot(o.north, f) * f[1], o.north[2] - dot(o.north, f) * f[2]]), f);
  const eP = P(norm([f[0] + 0.02 * ev[0], f[1] + 0.02 * ev[1], f[2] + 0.02 * ev[2]]));
  ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const [q, t] of [[nP, 'N'], [eP, 'E']] as const) {
    if (!q) continue;
    const dx = q[0] - w / 2, dy = q[1] - hh / 2, l = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = `${ink}0.7)`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (dx / l) * 16, ay + (dy / l) * 16); ctx.stroke();
    ctx.fillStyle = `${ink}0.85)`; ctx.fillText(t, ax + (dx / l) * 24, ay + (dy / l) * 24 + 3);
  }
  if (o.note) {
    ctx.font = '500 10.5px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = `${ink}0.6)`;
    ctx.fillText(o.note, w - 8, hh - 8);
  }
  return P;
}

/** The chart's middle and width for a route and its target: everything in, with a margin. */
export function frameFor(points: V3[], min: number): { centre: V3; fov: number } {
  const s: V3 = [0, 0, 0];
  for (const p of points) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
  const centre = norm(s);
  const far = Math.max(0, ...points.map((p) => angleBetween(p, centre)));
  return { centre, fov: Math.max(min, far * 2.5 + 1) };
}

/** The target's height through the night: the dark hours shaded, the moment marked. */
export function drawAltitude(c: HTMLCanvasElement, w: number, hh: number, t: number[], alt: number[], sun: number[], now: number, label: (jd: number) => string, red = false) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); c.style.width = `${w}px`; c.style.height = `${hh}px`;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = red ? '#0a0303' : '#060a16'; ctx.fillRect(0, 0, w, hh);
  const n = t.length, X = (k: number) => (k / (n - 1)) * w, Y = (a: number) => hh - 14 - (Math.max(0, a) / 90) * (hh - 24);
  // Day, twilight, night.
  shade(ctx, n, X, sun, hh - 14, red);
  // 30° and 60° lines.
  ctx.strokeStyle = red ? 'rgba(255,80,60,0.18)' : 'rgba(200,210,240,0.15)'; ctx.lineWidth = 1;
  for (const a of [30, 60]) { ctx.beginPath(); ctx.moveTo(0, Y(a)); ctx.lineTo(w, Y(a)); ctx.stroke(); }
  ctx.font = '500 9px system-ui, sans-serif'; ctx.fillStyle = red ? 'rgba(255,90,70,0.6)' : 'rgba(200,210,240,0.55)'; ctx.textAlign = 'left';
  ctx.fillText('30°', 3, Y(30) - 2); ctx.fillText('60°', 3, Y(60) - 2);
  // The curve.
  ctx.strokeStyle = red ? '#ff6a50' : '#ffd479'; ctx.lineWidth = 2;
  ctx.beginPath();
  let pen = false;
  for (let k = 0; k < n; k++) { if (alt[k] < 0) { pen = false; continue; } if (pen) ctx.lineTo(X(k), Y(alt[k])); else ctx.moveTo(X(k), Y(alt[k])); pen = true; }
  ctx.stroke();
  // Now.
  const f = (now - t[0]) / (t[n - 1] - t[0]);
  if (f >= 0 && f <= 1) { ctx.strokeStyle = red ? '#ff9080' : '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(f * w, 0); ctx.lineTo(f * w, hh - 14); ctx.stroke(); }
  // Hours along the bottom.
  ctx.fillStyle = red ? 'rgba(255,100,80,0.75)' : 'rgba(210,220,245,0.75)'; ctx.textAlign = 'center';
  for (let k = 0; k < n; k += Math.max(1, Math.round((n - 1) / 6))) ctx.fillText(label(t[k]), Math.min(w - 14, Math.max(14, X(k))), hh - 3);
}

/** Day and twilight behind a night's chart, one block per stretch (blocks side by side would overlap and stripe). */
function shade(ctx: CanvasRenderingContext2D, n: number, X: (k: number) => number, sun: number[], h: number, red: boolean) {
  const kind = (s: number) => (s > -0.8 ? 2 : s > -18 ? 1 : 0);
  for (let k = 0; k < n - 1;) {
    const c = kind(sun[k]);
    let e = k + 1;
    while (e < n - 1 && kind(sun[e]) === c) e++;
    if (c) {
      ctx.fillStyle = c === 2 ? (red ? 'rgba(120,30,20,0.35)' : 'rgba(90,140,220,0.30)') : (red ? 'rgba(70,15,10,0.35)' : 'rgba(50,70,140,0.25)');
      ctx.fillRect(Math.round(X(k)), 0, Math.round(X(e)) - Math.round(X(k)), h);
    }
    k = e;
  }
}

/** The arrow that tells a phone where to go: its angle (degrees, counter-clockwise from right) and length 0–1. */
export function drawSteer(c: HTMLCanvasElement, size: number, turn: number, raise: number, off: number, red = false) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(size * dpr); c.height = Math.round(size * dpr); c.style.width = `${size}px`; c.style.height = `${size}px`;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const m = size / 2, col = red ? '#ff5a46' : off < 2 ? '#6fe39a' : '#ffd479';
  ctx.strokeStyle = red ? 'rgba(255,80,60,0.35)' : 'rgba(210,222,245,0.3)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(m, m, m - 6, 0, Math.PI * 2); ctx.stroke();
  if (off < 2) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(m, m, m * 0.35, 0, Math.PI * 2); ctx.fill(); return; }
  const a = Math.atan2(raise, turn), len = (m - 10) * Math.min(1, 0.35 + off / 40);
  ctx.save(); ctx.translate(m, m); ctx.rotate(-a);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-len * 0.4, 0); ctx.lineTo(len, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(len + 6, 0); ctx.lineTo(len - 12, -12); ctx.lineTo(len - 12, 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** One chart of a star count (Your sky): a patch of sky as it is seen now (the zenith up), with the stars down to one
 *  magnitude; the same sizes in every chart, so they differ only in how many stars show. */
export function drawCount(c: HTMLCanvasElement, w: number, centre: V3, up: V3, fov: number, stars: ChartStar[], faintest: number, label: string, red = false) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(w * dpr); c.style.width = `${w}px`; c.style.height = `${w}px`;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = red ? '#070202' : '#04060d'; ctx.fillRect(0, 0, w, w);
  const f = norm(centre);
  const u = norm([up[0] - dot(up, f) * f[0], up[1] - dot(up, f) * f[1], up[2] - dot(up, f) * f[2]]);
  const r = cross(f, u);
  const S = w / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
  for (const s of stars) {
    if (s.mag > faintest) continue;
    const z = dot(s.v, f);
    if (z < 0.5) continue;
    const x = w / 2 + (dot(s.v, r) * S) / z, y = w / 2 - (dot(s.v, u) * S) / z;
    if (x < -4 || y < -4 || x > w + 4 || y > w + 4) continue;
    ctx.fillStyle = red ? 'rgb(255,90,80)' : 'rgb(225,232,250)';
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.7, 0.5 * (7.3 - s.mag)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = red ? 'rgba(255,110,90,0.9)' : 'rgba(255,212,121,0.95)';
  ctx.fillText(label, 7, w - 8);
}

/** The faintest star overhead through a night (Your sky): twilight shaded, the hours with the Moon up marked along the
 *  bottom, the kinds of sky as lines, the moment marked. */
export function drawSkyNight(c: HTMLCanvasElement, w: number, hh: number, t: number[], nelm: number[], sun: number[], moonUp: boolean[], now: number, label: (jd: number) => string, kinds: [number, string][], red = false) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); c.style.width = `${w}px`; c.style.height = `${hh}px`;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = red ? '#0a0303' : '#060a16'; ctx.fillRect(0, 0, w, hh);
  const n = t.length, X = (k: number) => (k / (n - 1)) * w;
  const lo = 2, hi = 7, Y = (m: number) => 6 + ((hi - Math.max(lo, Math.min(hi, m))) / (hi - lo)) * (hh - 26);
  shade(ctx, n, X, sun, hh - 20, red);
  // The Moon's hours, as one bar per stretch.
  ctx.fillStyle = red ? 'rgba(255,140,120,0.55)' : 'rgba(235,235,215,0.6)';
  for (let k = 0; k < n - 1; k++) {
    if (!moonUp[k]) continue;
    let e = k;
    while (e < n - 1 && moonUp[e]) e++;
    ctx.fillRect(Math.round(X(k)), hh - 19, Math.round(X(e)) - Math.round(X(k)), 4);
    k = e;
  }
  ctx.font = '500 9px system-ui, sans-serif'; ctx.textAlign = 'right';
  for (const [m, name] of kinds) {
    ctx.strokeStyle = red ? 'rgba(255,80,60,0.18)' : 'rgba(200,210,240,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, Y(m)); ctx.lineTo(w, Y(m)); ctx.stroke();
    ctx.fillStyle = red ? 'rgba(255,90,70,0.6)' : 'rgba(200,210,240,0.55)';
    ctx.fillText(name, w - 3, Y(m) - 2);
  }
  ctx.strokeStyle = red ? '#ff6a50' : '#8fd0ff'; ctx.lineWidth = 2;
  ctx.beginPath();
  let pen = false;
  for (let k = 0; k < n; k++) { if (sun[k] > -0.8) { pen = false; continue; } if (pen) ctx.lineTo(X(k), Y(nelm[k])); else ctx.moveTo(X(k), Y(nelm[k])); pen = true; }
  ctx.stroke();
  const fr = (now - t[0]) / (t[n - 1] - t[0]);
  if (fr >= 0 && fr <= 1) { ctx.strokeStyle = red ? '#ff9080' : '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(fr * w, 0); ctx.lineTo(fr * w, hh - 20); ctx.stroke(); }
  ctx.fillStyle = red ? 'rgba(255,100,80,0.75)' : 'rgba(210,220,245,0.75)'; ctx.textAlign = 'center';
  for (let k = 0; k < n; k += Math.max(1, Math.round((n - 1) / 6))) ctx.fillText(label(t[k]), Math.min(w - 14, Math.max(14, X(k))), hh - 4);
}
