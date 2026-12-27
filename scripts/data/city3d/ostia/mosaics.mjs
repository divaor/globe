// Ostia in 3D, step 3 (Phase 6, docs/pompeii-3d-plan.md): the black-and-white mosaics before the offices of the Square of the Guilds.
// Which guild or town each names, and what it shows, is known (ostia-antica.org describes all 61 offices); the pictures here are
// drawn by us after those descriptions, simpler than the real ones, and many of the real ones are damaged or were mended. A picture
// is a list of black shapes on white, in metres: x to the right, y up, from the middle of its lower edge. Used by places.mjs.
import { bufferLine, diff, union } from '../geom.mjs';

const TAU = Math.PI * 2;
const ring = (l) => [[[...l, l[0]]]], move = (mp, x, y, k = 1, flip = 1) => mp.map((p) => p.map((r) => r.map(([a, b]) => [x + a * k * flip, y + b * k])));
const disc = (x, y, r, ry = r, n = 14) => ring(Array.from({ length: n }, (_, k) => [x + r * Math.cos((k / n) * TAU), y + ry * Math.sin((k / n) * TAU)]));
const rect = (x0, y0, x1, y1) => ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const line = (pts, w) => bufferLine(pts, w / 2);
/** A band along a line, its width at each point in `ws`. */
const taper = (pts, ws) => { const n = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }); return ring([...pts.map((p, i) => [p[0] + (n[i][0] * ws[i]) / 2, p[1] + (n[i][1] * ws[i]) / 2]), ...pts.map((p, i) => [p[0] - (n[i][0] * ws[i]) / 2, p[1] - (n[i][1] * ws[i]) / 2]).reverse()]); };
/** A soft line through points. */
const soft = (P, k = 4) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let j = 0; j < k; j++) { const t = j / k, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); o.push([f(0), f(1)]); } } o.push(P.at(-1)); return o; };
const wide = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

// ---- capitals of straight and bent strokes, one high
const O = Array.from({ length: 13 }, (_, k) => [0.34 + 0.34 * Math.sin((k / 12) * TAU), 0.5 + 0.5 * Math.cos((k / 12) * TAU)]);
const FONT = {
  A: [0.66, [[0, 0], [0.33, 1], [0.66, 0]], [[0.13, 0.36], [0.53, 0.36]]], B: [0.52, [[0, 0], [0, 1], [0.34, 1], [0.45, 0.88], [0.45, 0.66], [0.34, 0.54], [0, 0.54]], [[0.34, 0.54], [0.52, 0.4], [0.52, 0.14], [0.38, 0], [0, 0]]], C: [0.6, [[0.6, 0.84], [0.42, 1], [0.2, 0.96], [0.02, 0.7], [0.02, 0.3], [0.2, 0.04], [0.42, 0], [0.6, 0.16]]],
  F: [0.45, [[0, 0], [0, 1], [0.45, 1]], [[0, 0.52], [0.36, 0.52]]], D: [0.6, [[0, 0], [0, 1], [0.3, 1], [0.54, 0.8], [0.6, 0.5], [0.54, 0.2], [0.3, 0], [0, 0]]], E: [0.45, [[0.45, 0], [0, 0], [0, 1], [0.45, 1]], [[0, 0.52], [0.38, 0.52]]], G: [0.62, [[0.6, 0.84], [0.42, 1], [0.2, 0.96], [0.02, 0.7], [0.02, 0.3], [0.2, 0.04], [0.42, 0], [0.6, 0.12], [0.6, 0.42]]],
  H: [0.6, [[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.52], [0.6, 0.52]]], I: [0.04, [[0.02, 0], [0.02, 1]]], K: [0.56, [[0, 0], [0, 1]], [[0.54, 1], [0.02, 0.46], [0.56, 0]]], L: [0.44, [[0, 1], [0, 0], [0.44, 0]]], M: [0.8, [[0, 0], [0.12, 1], [0.4, 0.2], [0.68, 1], [0.8, 0]]], N: [0.62, [[0, 0], [0, 1], [0.62, 0], [0.62, 1]]],
  O: [0.68, O], P: [0.5, [[0, 0], [0, 1], [0.34, 1], [0.5, 0.86], [0.5, 0.62], [0.34, 0.48], [0, 0.48]]], Q: [0.74, O, [[0.4, 0.2], [0.74, -0.1]]], R: [0.56, [[0, 0], [0, 1], [0.34, 1], [0.5, 0.86], [0.5, 0.64], [0.34, 0.5], [0, 0.5]], [[0.28, 0.5], [0.56, 0]]], S: [0.48, [[0.46, 0.86], [0.3, 1], [0.12, 0.96], [0.02, 0.78], [0.12, 0.58], [0.36, 0.44], [0.46, 0.24], [0.36, 0.04], [0.16, 0], [0, 0.14]]],
  T: [0.6, [[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]], V: [0.62, [[0, 1], [0.31, 0], [0.62, 1]]], X: [0.6, [[0, 0], [0.6, 1]], [[0, 1], [0.6, 0]]], Y: [0.6, [[0, 1], [0.3, 0.5], [0.6, 1]], [[0.3, 0.5], [0.3, 0]]], '·': [0.1, [[0.02, 0.48], [0.08, 0.56]]], ' ': [0.3],
};
/** Letters h metres high with their middle at x, no wider than `most`. */
function text(s, x, y, h, most = Infinity) {
  const gap = 0.24, W = [...s].reduce((a, c) => a + FONT[c][0] + gap, -gap), k = Math.min(h, most / W), out = [];
  let u = x - (W * k) / 2;
  for (const c of s) { for (const l of FONT[c].slice(1)) out.push(line(l.map(([a, b]) => [u + a * k, y + b * h]), Math.max(0.028, h * 0.15))); u += (FONT[c][0] + gap) * k; }
  return out;
}

// ---- figures: each about its own middle, 1 wide unless it says so; `cut`: white lines in them
const fig = (black, cut) => (cut ? diff(union(...black), union(...cut)) : union(...black));
/** A merchant ship under sail, going left. */
const ship = (() => {
  const hull = ring([...soft([[-0.5, 0.17], [-0.44, 0.02], [-0.28, -0.08], [0, -0.11], [0.28, -0.08], [0.42, 0.04], [0.5, 0.24], [0.47, 0.27]], 3), ...soft([[0.42, 0.13], [0.2, 0.06], [0, 0.045], [-0.3, 0.06], [-0.47, 0.17]], 3)]);
  return fig([hull, rect(-0.02, 0.04, 0.012, 0.66), line([[-0.33, 0.55], [0.29, 0.6]], 0.026), ring(soft([[-0.31, 0.53], [-0.1, 0.56], [0.27, 0.58], [0.21, 0.4], [0.24, 0.2], [0, 0.15], [-0.33, 0.17], [-0.4, 0.34], [-0.31, 0.53]], 3).slice(0, -1)), line([[0.36, 0.14], [0.45, -0.14]], 0.03), line([[0, 0.66], [-0.46, 0.18]], 0.012), line([[0, 0.66], [0.46, 0.25]], 0.012), line([[-0.36, 0.1], [-0.5, 0.42]], 0.02), ring([[-0.5, 0.42], [-0.39, 0.37], [-0.37, 0.27], [-0.46, 0.3]])],
    [line([[-0.42, 0.055], [-0.2, 0], [0.1, -0.012], [0.38, 0.05]], 0.016), line([[-0.36, 0.43], [0.22, 0.47]], 0.012), line([[-0.36, 0.3], [0.21, 0.33]], 0.012), line([[-0.17, 0.545], [-0.19, 0.17]], 0.012), line([[0.1, 0.565], [0.07, 0.17]], 0.012)]);
})();
/** A dolphin leaping to the left. */
const dolphin = (() => {
  const P = soft([[-0.46, -0.05], [-0.33, 0.07], [-0.12, 0.13], [0.12, 0.05], [0.28, -0.08], [0.4, -0.02], [0.44, 0.13]], 4), w = wide(P.length, (t) => 0.05 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 1.02)) ** 1.1 * (1 - t * 0.45));
  return fig([taper(P, w), line([[-0.5, -0.09], [-0.4, -0.02]], 0.06), ring([[-0.12, 0.2], [0.03, 0.31], [0.08, 0.13]]), ring([[-0.18, 0.02], [-0.2, -0.17], [-0.06, 0.02]]), ring([[0.44, 0.08], [0.31, 0.24], [0.44, 0.19], [0.55, 0.27], [0.5, 0.1]])], [disc(-0.33, 0.075, 0.018, 0.018, 8), line([[-0.46, -0.075], [-0.36, -0.045]], 0.012), line(soft([[-0.25, 0.02], [-0.05, 0.05], [0.15, -0.02]], 3), 0.013)]);
})();
const fish = fig([taper(soft([[-0.5, 0], [-0.2, 0.02], [0.2, 0], [0.4, 0]], 4), wide(13, (t) => 0.03 + 0.26 * Math.sin(Math.PI * Math.min(1, 0.05 + t)))), ring([[0.34, 0], [0.52, 0.14], [0.46, 0], [0.52, -0.14]]), ring([[-0.1, 0.12], [0.06, 0.22], [0.12, 0.1]])], [disc(-0.34, 0.03, 0.02, 0.02, 8), line([[-0.24, 0.1], [-0.2, 0], [-0.24, -0.1]], 0.015)]);
/** A lighthouse of four storeys with its fire, one high. */
const pharos = fig([rect(-0.2, 0, 0.2, 0.3), rect(-0.155, 0.31, 0.155, 0.52), rect(-0.115, 0.53, 0.115, 0.7), rect(-0.07, 0.71, 0.07, 0.84), ring([[-0.07, 0.85], [0.07, 0.85], [0.09, 0.93], [0.03, 0.91], [0, 1], [-0.035, 0.91], [-0.09, 0.94]])], [rect(-0.04, -0.01, 0.04, 0.14), rect(-0.12, 0.18, -0.08, 0.25), rect(0.08, 0.18, 0.12, 0.25), rect(-0.02, 0.38, 0.02, 0.45), rect(-0.018, 0.58, 0.018, 0.65)]);
/** A measure for grain on its feet, one high. */
const modius = fig([ring([[-0.3, 0.1], [0.3, 0.1], [0.36, 0.86], [-0.36, 0.86]]), rect(-0.28, 0, -0.18, 0.1), rect(0.18, 0, 0.28, 0.1), rect(-0.05, 0, 0.05, 0.1), taper(soft([[-0.34, 0.88], [-0.1, 1], [0.15, 0.99], [0.34, 0.88]], 3), wide(10, () => 0.05))], [line([[-0.31, 0.24], [0.31, 0.24]], 0.035), line([[-0.34, 0.72], [0.34, 0.72]], 0.035), line([[-0.33, 0.48], [0.33, 0.48]], 0.02)]);
/** An elephant facing left, its trunk down. */
const elephant = (() => {
  const body = ring(soft([[-0.2, 0.3], [-0.24, 0.52], [-0.06, 0.64], [0.2, 0.62], [0.36, 0.5], [0.39, 0.3], [0.2, 0.25], [0, 0.24], [-0.2, 0.3]], 4).slice(0, -1)), legs = [[-0.17, 0.02], [0, -0.02], [0.17, 0.02], [0.31, 0]].map(([x, d]) => ring([[x - 0.055, 0.32], [x + 0.065, 0.32], [x + 0.05 + d, 0], [x - 0.06 + d, 0]]));
  return fig([body, ...legs, disc(-0.29, 0.52, 0.13, 0.15), taper(soft([[-0.38, 0.5], [-0.44, 0.34], [-0.43, 0.16], [-0.47, 0.06]], 4), wide(13, (t) => 0.13 - 0.085 * t)), taper(soft([[-0.36, 0.38], [-0.46, 0.33], [-0.54, 0.36]], 3), wide(7, (t) => 0.04 - 0.025 * t)), line(soft([[0.38, 0.45], [0.43, 0.32], [0.42, 0.2]], 3), 0.022)], [line(soft([[-0.17, 0.62], [-0.13, 0.5], [-0.17, 0.4], [-0.25, 0.42]], 4), 0.016), disc(-0.335, 0.55, 0.015, 0.015, 8), line([[0.08, 0.05], [0.09, 0.3]], 0.02)]);
})();
const beast = (o) => fig([taper(soft([[-0.28, 0.42], [-0.05, 0.42], [0.2, 0.4], [0.3, 0.34]], 4), wide(13, (t) => o.fat * (0.75 + 0.35 * Math.sin(Math.PI * t)))), ...[-0.22, -0.13, 0.18, 0.28].map((x, i) => line([[x, 0.36], [x + (i % 2 ? 0.03 : -0.03), 0.18], [x + (i % 2 ? 0.01 : 0.02), 0]], o.leg)), ...o.head]);
const boar = beast({ fat: 0.27, leg: 0.045, head: [taper([[-0.24, 0.42], [-0.38, 0.36], [-0.5, 0.24]], [0.22, 0.17, 0.07]), ring([[-0.32, 0.46], [-0.29, 0.58], [-0.24, 0.48]]), line([[0.3, 0.42], [0.38, 0.47], [0.36, 0.38]], 0.02)] });
const deer = beast({ fat: 0.19, leg: 0.03, head: [taper([[-0.25, 0.44], [-0.35, 0.62], [-0.38, 0.7]], [0.15, 0.09, 0.07]), taper([[-0.35, 0.71], [-0.44, 0.69], [-0.5, 0.65]], [0.09, 0.075, 0.035]), line([[-0.35, 0.74], [-0.3, 0.88], [-0.36, 1]], 0.022), line([[-0.31, 0.86], [-0.22, 0.94]], 0.02), line([[-0.37, 0.74], [-0.42, 0.88], [-0.4, 0.98]], 0.022), line([[-0.41, 0.86], [-0.49, 0.93]], 0.02)] });
/** A big cat on the prowl, facing left. */
const cat = beast({ fat: 0.17, leg: 0.045, head: [disc(-0.37, 0.47, 0.085, 0.08), taper([[-0.24, 0.42], [-0.34, 0.45]], [0.15, 0.12]), ring([[-0.41, 0.53], [-0.4, 0.6], [-0.35, 0.55]]), line(soft([[0.3, 0.37], [0.42, 0.34], [0.5, 0.46], [0.6, 0.45]], 3), 0.03)] });
/** A palm, one high. */
const palm = fig([line([[0, 0], [0.01, 0.35], [0, 0.66]], 0.055), ...[-1, 1].flatMap((s) => [[0.3, 0.86, 0.42, 0.7], [0.22, 0.97, 0.34, 0.92], [0.24, 0.74, 0.34, 0.54]].map(([a, b, c, d]) => taper(soft([[0, 0.66], [s * a * 0.6, b], [s * c, d]], 4), wide(9, (t) => 0.075 - 0.055 * t)))), taper([[0, 0.66], [0, 1]], [0.07, 0.02]), disc(-0.05, 0.6, 0.04, 0.06, 8), disc(0.06, 0.6, 0.04, 0.06, 8)]);
/** An amphora, one high. */
const amphora = fig([taper(soft([[0, 0], [0, 0.12], [0, 0.4], [0, 0.66], [0, 0.78]], 3), wide(13, (t) => (t < 0.08 ? 0.06 : 0.06 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 0.95)) ** 0.8))), rect(-0.05, 0.72, 0.05, 1), rect(-0.085, 0.95, 0.085, 1), line(soft([[-0.05, 0.93], [-0.17, 0.88], [-0.15, 0.66]], 3), 0.035), line(soft([[0.05, 0.93], [0.17, 0.88], [0.15, 0.66]], 3), 0.035)]);
const wheat = fig([line([[0, 0], [0.02, 0.5], [0, 1]], 0.03), ...Array.from({ length: 5 }, (_, i) => [-1, 1].map((s) => taper([[0.01, 0.52 + i * 0.09], [s * 0.09, 0.6 + i * 0.09], [s * 0.11, 0.68 + i * 0.09]], [0.02, 0.05, 0.012]))).flat()]);
/** A man in a tunic, one high; arms: where his hands are. */
const man = (arms, legs = [[-0.09, 0], [0.09, 0]]) => fig([disc(0, 0.91, 0.065, 0.08, 12), taper([[0, 0.83], [0, 0.72], [0, 0.4]], [0.09, 0.22, 0.27]), ...legs.map((l) => line([[l[0] * 0.5, 0.42], [l[0] * 0.9, 0.2], l], 0.065)), ...arms.map((a) => line([[Math.sign(a[0]) * 0.09, 0.76], [a[0] * 0.62, a[1] * 0.5 + 0.32], a], 0.05))]);
const medal = (head) => fig([diff(disc(0, 0, 0.5, 0.5, 24), disc(0, 0, 0.44, 0.44, 24)), ring([[-0.1, -0.08], [-0.17, 0.02], [-0.17, 0.18], [-0.08, 0.29], [0.06, 0.29], [0.13, 0.2], [0.13, 0.12], [0.19, 0.04], [0.13, 0.02], [0.14, -0.06], [0.06, -0.1], [0.06, -0.18], [0.24, -0.26], [0.27, -0.33], [-0.27, -0.33], [-0.24, -0.26], [-0.1, -0.2]]), ...head]);
const waves = (x0, x1, y) => { const n = Math.max(1, Math.round((x1 - x0) / 0.42)); return Array.from({ length: n }, (_, k) => { const x = x0 + ((k + 0.5) * (x1 - x0)) / n; return line([[x - 0.13, y], [x - 0.04, y + 0.03], [x + 0.04, y], [x + 0.13, y + 0.02]], 0.022); }); };
/** A frame: two lines along the panel's edge. */
const frame = (w, h, t = 0.05, d = 0.06) => [diff(rect(-w / 2 + d, d, w / 2 - d, h - d), rect(-w / 2 + d + t, d + t, w / 2 - d - t, h - d - t))];
/** A plate with handles, for a name. */
const plate = (x, y, w, h) => [diff(union(rect(x - w / 2, y, x + w / 2, y + h), ...[-1, 1].map((s) => ring([[0, 0.62], [0.34, 0.86], [0.34, 0.14], [0, 0.38]].map(([a, b]) => [x + s * (w / 2 - 0.01 + h * a), y + h * b])))), rect(x - w / 2 + 0.035, y + 0.035, x + w / 2 - 0.035, y + h - 0.035))];
const at = move;

/** The pictures by their office's number: w wide, h deep (m), what is black in them. Names as they stand in the floor. */
export const MOSAICS = {
  1: { w: 3.2, h: 1.5, black: [...frame(3.2, 1.5), ...text('CLODIVS·PRIMIGENIVS', 0, 1.02, 0.2, 2.7), ...text('CLAVDIVS·CRESCENS·QQ', 0, 0.66, 0.2, 2.7), ...text('STVPPATORES·RESTIONES', 0, 0.3, 0.2, 2.7)] },
  2: { w: 3.2, h: 1.2, black: [...frame(3.2, 1.2), ...text('CORPVS·PELLION', 0, 0.66, 0.2, 2.7), ...text('OST·ET·PORTE·HIC', 0, 0.3, 0.2, 2.7)] },
  3: { w: 3.3, h: 3, black: [...frame(3.3, 3, 0.07), ...plate(0, 2.05, 2.4, 0.62), ...text('NAVICVLARIORVM', 0, 2.39, 0.17, 2.1), ...text('LIGNARIORVM', 0, 2.13, 0.17, 2.1), at(ship, -0.92, 0.75, 1.15), at(ship, 0.92, 0.75, 1.15, -1), at(pharos, 0, 0.42, 1.35), ...waves(-1.4, 1.4, 0.34)] },
  5: { w: 3, h: 2.2, black: [...frame(3, 2.2), at(modius, 0.35, 0.35, 0.85), at(man([[0.42, 0.82], [0.3, 0.6]], [[-0.2, 0], [0.12, 0]]), -0.45, 0.35, 1.45), line([[-0.05, 1.25], [0.85, 1.32]], 0.05)] },
  10: { w: 3.3, h: 2.9, black: [...frame(3.3, 2.9), ...text('NAVICVLARI·MISVENSES·HIC', 0, 2.4, 0.2, 2.8), at(ship, -0.85, 1.35, 1.25), at(ship, 0.85, 1.35, 1.25, -1), at(pharos, 0, 1.15, 1.05), at(fish, -0.4, 0.55, 0.9), at(fish, 0.4, 0.55, 0.9, -1), line([[-0.1, 0.55], [0.1, 0.55]], 0.03)] },
  11: { w: 3.3, h: 2.8, black: [...frame(3.3, 2.8), ...text('NAVICVLARI·MVSLVVITANI·HIC', 0, 2.32, 0.18, 2.8), at(medal([]), -0.95, 1.65, 0.85), at(medal([line([[-0.12, 0.3], [0.16, 0.34]], 0.07)]), 0.95, 1.65, 0.85), at(dolphin, 0, 1.45, 0.95), at(dolphin, -0.7, 0.6, 1.1), at(dolphin, 0.7, 0.6, 1.1, -1)] },
  12: { w: 3.2, h: 1.7, black: [...frame(3.2, 1.7), ...text('NAVICVLARI·HIPPONE·DIARRYTO', 0, 1.18, 0.17, 2.75), at(dolphin, -0.72, 0.62, 1.15), at(dolphin, 0.72, 0.62, 1.15, -1)] },
  14: { w: 3.2, h: 2.6, black: [...frame(3.2, 2.6, 0.08), ...text('STAT·SABRATENSIVM', 0, 2.05, 0.21, 2.7), at(elephant, 0.05, 0.38, 2.1)] },
  17: { w: 3, h: 1.9, black: [...frame(3, 1.9), ...text('NAVICVLARI·GVMMITANI·DE·SVO', 0, 1.4, 0.16, 2.6), at(modius, 0, 0.3, 0.85), at(wheat, -0.7, 0.28, 0.95), at(wheat, 0.7, 0.28, 0.95)] },
  18: { w: 3.3, h: 2.6, black: [...frame(3.3, 2.6), ...text('NAVICVL·KARTHAG·DE·SVO', 0, 2.1, 0.19, 2.8), at(ship, -0.8, 1.08, 1.3), at(ship, 0.8, 1.08, 1.3, -1), at(fish, -0.85, 0.42, 0.75), at(fish, 0.85, 0.42, 0.75, -1), ring([[-0.2, 0.42], [0.2, 0.42], [0.13, 0.32], [-0.13, 0.32]])] },
  19: { w: 2.3, h: 1.65, black: [...frame(2.3, 1.65), ...plate(0, 1.14, 1.5, 0.32), ...text('NAVIC·TVRRITANI', 0, 1.21, 0.15, 1.32), at(ship, 0, 0.38, 1.05), ...waves(-0.85, 0.85, 0.2)] },
  21: { w: 3.5, h: 3.4, black: [...frame(3.5, 3.4, 0.08), ...plate(0, 2.6, 2.8, 0.55), ...text('NAVICVL·ET·NEGOTIANTES', 0, 2.89, 0.15, 2.5), ...text('KARALITANI', 0, 2.66, 0.15, 2.5), at(ship, 0, 1.18, 1.95), at(modius, -1.22, 0.42, 0.72), at(modius, 1.22, 0.42, 0.72), ...waves(-0.8, 0.8, 0.62)] },
  23: { w: 3.4, h: 3.2, black: [...frame(3.4, 3.2), ...text('NAVICVLARI·SYLLECTINI', 0, 2.72, 0.19, 2.9), at(ship, -0.95, 1.75, 1.2), at(ship, 0.95, 1.75, 1.2, -1), at(pharos, 0, 1.35, 1.15), at(dolphin, -0.8, 0.6, 1.2), at(dolphin, 0.8, 0.6, 1.2, -1), disc(0, 0.62, 0.13, 0.16), ...Array.from({ length: 6 }, (_, k) => taper(soft([[0, 0.6], [0.2 * Math.cos(2.6 + k * 0.4) * 1.4, 0.42 + 0.06 * Math.sin(k)], [0.36 * Math.cos(2.7 + k * 0.38), 0.3]], 3), wide(7, (t) => 0.06 - 0.04 * t)))] },
  25: { w: 3.2, h: 2.2, black: [...frame(3.2, 2.2), at(ship, -0.78, 0.85, 1.35), at(ship, 0.86, 0.85, 1.25, -1), at(man([[0.16, 0.98], [-0.2, 0.86]]), 0.05, 0.72, 0.62), taper([[-0.12, 1.33], [0.16, 1.36], [0.28, 1.36]], [0.14, 0.15, 0.04]), line([[-0.42, 0.72], [0.48, 0.72]], 0.04), ...waves(-1.3, 1.3, 0.3)] },
  27: { w: 3.3, h: 2.8, black: [...frame(3.3, 2.8), taper(soft([[-1.45, 1.5], [-0.6, 1.62], [0.2, 1.5], [0.8, 1.5]], 5), wide(16, () => 0.34)), ...[2.3, 1.5, 0.62].map((y) => taper(soft([[0.6, 1.5], [1, (1.5 + y) / 2], [1.45, y]], 5), wide(11, () => 0.24))), ...[-0.95, -0.45, 0.05].map((x) => ring([[x - 0.09, 1.1], [x + 0.09, 1.1], [x + 0.14, 1.95], [x, 2.12], [x - 0.14, 1.95]])), diff(rect(-1.2, 1.46, 0.3, 1.62), rect(-1.2, 1.52, 0.3, 1.56)), ...[-1.1, 0.24].map((x) => rect(x - 0.05, 1.2, x + 0.05, 1.95)), at(fish, 0.95, 0.42, 0.5)] },
  28: { w: 3.3, h: 2.2, black: [...frame(3.3, 2.2), at(elephant, 0, 0.95, 1.25), at(boar, -0.95, 0.28, 0.95), at(deer, 0.95, 0.28, 0.95, -1)] },
  32: { w: 3.2, h: 2.4, black: [...frame(3.2, 2.4), ...text('NAVI·NARBONENSES', 0, 1.88, 0.2, 2.6), at(ship, -0.42, 0.9, 1.35), at(pharos, 1, 0.55, 1.2), rect(0.62, 0.46, 1.4, 0.55), at(dolphin, -0.55, 0.42, 0.75)] },
  34: { w: 3.2, h: 2, black: [...frame(3.2, 2), ...text('NAVICVLARI·CVRBITANI·D·S', 0, 1.48, 0.18, 2.7), at(dolphin, -0.96, 0.78, 0.9), at(dolphin, 0.96, 0.78, 0.9, -1), at(modius, 0, 0.35, 0.85)] },
  38: { w: 2.8, h: 1.8, black: [...frame(2.8, 1.8), ...text('S·C·F', 0, 1.18, 0.3, 1.4), at(modius, -0.6, 0.3, 0.75), at(modius, 0.6, 0.3, 0.75)] },
  46: { w: 3.3, h: 2.6, black: [...frame(3.3, 2.6), at(pharos, 0, 0.86, 1.55), at(ship, -0.92, 1.25, 1.2), at(ship, 0.92, 1.25, 1.2, -1), at(dolphin, 0, 0.42, 0.9)] },
  48: { w: 3, h: 2.3, black: [...frame(3, 2.3), at(palm, -0.85, 0.5, 1.45), at(palm, 0.85, 0.5, 1.45), at(diff(amphora, union(...text('MC', 0, 0.42, 0.13, 0.26))), 0, 0.55, 1.3), at(fish, 0, 0.32, 0.85)] },
  49: { w: 3.3, h: 2.5, black: [...frame(3.3, 2.5), at(pharos, 0, 1.05, 1.15), at(ship, -0.92, 1.5, 1.15), at(ship, 0.92, 1.5, 1.15, -1), at(dolphin, -0.75, 0.55, 1.2), at(dolphin, 0.75, 0.55, 1.2, -1)] },
};
/** For painted walls and vaults: a bird on a twig and a peacock, both to the left; a man on a horse; a flower. */
const bird = fig([taper(soft([[-0.2, 0.1], [0, 0.02], [0.2, 0.02], [0.5, -0.06]], 4), wide(13, (t) => 0.02 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.8)), disc(-0.25, 0.19, 0.075, 0.07), ring([[-0.32, 0.2], [-0.42, 0.16], [-0.31, 0.15]]), line([[-0.02, -0.08], [-0.04, -0.2]], 0.02), line([[0.06, -0.08], [0.06, -0.2]], 0.02), line([[-0.3, -0.22], [0.35, -0.2]], 0.03)]);
const peacock = fig([taper(soft([[-0.2, 0.42], [-0.02, 0.36], [0.16, 0.36]], 4), wide(9, (t) => 0.06 + 0.17 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.8)))), taper(soft([[-0.16, 0.44], [-0.26, 0.6], [-0.24, 0.76]], 4), wide(9, (t) => 0.12 - 0.07 * t)), disc(-0.26, 0.79, 0.05), ring([[-0.3, 0.8], [-0.38, 0.77], [-0.3, 0.76]]), line([[-0.25, 0.83], [-0.22, 0.92]], 0.018), line([[-0.05, 0.28], [-0.06, 0.04]], 0.03), line([[0.04, 0.28], [0.05, 0.04]], 0.03), taper(soft([[0.12, 0.38], [0.45, 0.3], [0.85, 0.12]], 4), wide(9, (t) => 0.1 + 0.16 * t))], [0.4, 0.55, 0.7, 0.8].map((x, i) => disc(x, 0.3 - (x - 0.4) * 0.38 + (i % 2 ? 0.03 : -0.03), 0.026, 0.026, 8)));
const rider = fig([beast({ fat: 0.2, leg: 0.04, head: [taper([[-0.24, 0.44], [-0.36, 0.62], [-0.5, 0.56]], [0.18, 0.13, 0.06]), taper(soft([[0.3, 0.4], [0.42, 0.36], [0.46, 0.2]], 3), wide(7, (t) => 0.05 + 0.03 * t))] }), taper([[-0.02, 0.98], [0, 0.72], [0, 0.46]], [0.12, 0.2, 0.18]), disc(-0.03, 1.06, 0.07, 0.08), line([[-0.04, 0.86], [-0.22, 0.72], [-0.3, 0.6]], 0.045), line([[0.02, 0.5], [-0.06, 0.32], [-0.02, 0.18]], 0.07), taper(soft([[0.06, 0.94], [0.22, 0.86], [0.42, 0.88]], 3), wide(7, (t) => 0.05 + 0.12 * t))]);
const flower = fig([...Array.from({ length: 5 }, (_, k) => disc(0.16 * Math.cos((k / 5) * TAU + 0.3), 0.16 * Math.sin((k / 5) * TAU + 0.3), 0.115, 0.115, 9))], [disc(0, 0, 0.05, 0.05, 8)]);

/** Smaller things: the relief of Diana, one high; letters; the dagger, the signs and the planets of the Mithraeum (a mark for each,
 * simpler than the real pictures); the snake in the oval room of the Forum Baths. */
export const figures = {
  bird, peacock, rider, flower, dolphin, fish, rect, text: (s, h, most) => union(...text(s, 0, 0, h, most)),
  diana: fig([at(man([[0.34, 0.72], [-0.2, 0.78]]), 0, 0.02, 0.92), taper([[0, 0.36], [0, 0.24]], [0.3, 0.42]), line(soft([[0.3, 0.92], [0.42, 0.7], [0.32, 0.48]], 4), 0.03), line([[0.3, 0.92], [0.32, 0.48]], 0.012), at(deer, -0.36, 0.02, 0.34, -1), at(boar, 0.38, 0.02, 0.28)]),
  dagger: fig([ring([[0, -0.36], [0.07, -0.2], [0.07, 0.08], [-0.07, 0.08], [-0.07, -0.2]]), rect(-0.15, 0.08, 0.15, 0.13), rect(-0.035, 0.13, 0.035, 0.27), disc(0, 0.3, 0.05)]),
  star: (k) => fig([diff(disc(0, 0, 0.15, 0.15, 20), disc(0, 0, 0.125, 0.125, 20)), ...[[line([[-0.06, -0.06], [-0.06, 0.05], [0, 0.08], [0.06, 0.05], [0.06, -0.06]], 0.025)], [disc(0, -0.03, 0.05), line([[-0.06, 0.08], [0, 0.02], [0.06, 0.08]], 0.025)], [line([[-0.035, -0.07], [-0.035, 0.07]], 0.028), line([[0.035, -0.07], [0.035, 0.07]], 0.028)], [disc(0, 0, 0.055, 0.04), line([[-0.08, 0.05], [0.08, 0.05]], 0.02)], [at(cat, 0.01, -0.06, 0.18)], [at(man([[0.2, 0.5], [-0.2, 0.5]]), 0, -0.09, 0.18)], [line([[-0.08, 0.03], [0.08, 0.03]], 0.02), line([[0, 0.07], [0, -0.07]], 0.02), disc(-0.07, -0.02, 0.025), disc(0.07, -0.02, 0.025)], [line(soft([[-0.08, -0.02], [0, 0.03], [0.05, -0.02], [0.08, 0.06]], 3), 0.028)], [line([[-0.07, -0.07], [0.07, 0.07]], 0.025), line([[0.01, 0.07], [0.07, 0.07], [0.07, 0.01]], 0.025)], [at(deer, 0, -0.07, 0.15)], [at(amphora, 0, -0.09, 0.18)], [at(fish, 0, 0.04, 0.17), at(fish, 0, -0.04, 0.17, -1)]][k % 12]]),
  planets: [0, 1, 2, 3, 4, 5].map((k) => fig([man([[0.2 + 0.03 * (k % 3), 0.62 + 0.12 * (k % 2)], [-0.2, 0.48 + 0.1 * (k % 3)]]), taper([[0, 0.42], [0, 0.1]], k % 3 === 2 || k === 4 ? [0.27, 0.36] : [0.2, 0.05]), k === 0 ? line([[0.24, 0.35], [0.24, 1]], 0.025) : k === 1 ? line([[0.26, 0.6], [0.26, 0.98]], 0.03) : k === 2 ? diff(disc(0, 1, 0.13), disc(0, 1.05, 0.13)) : k === 3 ? line(soft([[0.25, 0.98], [0.1, 1.04], [0.24, 0.72]], 3), 0.03) : k === 4 ? disc(0.26, 0.78, 0.055) : line([[0.27, 0.1], [0.27, 1.06]], 0.03)])),
  snake: fig([taper(soft([[-1.3, -0.1], [-0.9, 0.18], [-0.45, -0.12], [0, 0.18], [0.45, -0.1], [0.9, 0.16], [1.25, 0.02]], 5), wide(31, (t) => 0.03 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.03)) ** 0.7)), disc(-1.33, -0.12, 0.085, 0.06), line([[-1.4, -0.13], [-1.5, -0.1]], 0.02)]),
};
/** White floors with a pattern, for the offices whose picture is lost: a frame and rows of squares set on their points. */
export function plain(w, h, die) {
  const out = [...frame(w, h)], g = die < 0.5 ? 0.42 : 0.55;
  for (let x = -w / 2 + 0.38; x < w / 2 - 0.3; x += g) for (let y = 0.38; y < h - 0.3; y += g) { const r = g * (die < 0.5 ? 0.24 : 0.3); out.push(die < 0.75 ? ring([[x - r, y], [x, y - r], [x + r, y], [x, y + r]]) : rect(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7)); }
  return out;
}
/** Black and white of a picture, each a set of outlines with hollows. */
export function picture({ w, h, black }) { const b = union(...black.flatMap((p) => p.map((q) => [q]))), panel = rect(-w / 2, 0, w / 2, h); return { black: b, white: diff(panel, b), panel }; }
/** The seven black arches along the aisle of the Mithraeum of the Seven Spheres, on a strip w wide and L long. */
export function arches(w, L) { const out = [], g = L / 7; for (let k = 0; k < 7; k++) { const y = g * (k + 0.12), r = w * 0.36; out.push(taper([...Array.from({ length: 13 }, (_, i) => { const f = Math.PI * (1 - i / 12); return [r * Math.cos(f), y + g * 0.25 + r * Math.sin(f)]; })], wide(13, () => 0.09)), rect(-r - 0.045, y, -r + 0.045, y + g * 0.27), rect(r - 0.045, y, r + 0.045, y + g * 0.27)); } return { w, h: L, black: out }; }
/** The court's floor in the Warehouse of Epagathus: a wide band of bent lines, a panther at its west end, a tiger at its east. */
export function meander(w, h) {
  const out = [...frame(w, h, 0.12, 0.25)], g = 0.62;
  const row = (n, P) => { for (let k = 0; k < n; k++) out.push(line([[0, 0], [0, 0.42], [0.42, 0.42], [0.42, 0.14], [0.2, 0.14]].map(([a, b]) => P(k * g + a + 0.1, b)), 0.075)); };
  const nx = Math.floor((w - 1.3) / g), ny = Math.floor((h - 1.3) / g), ox = (w - nx * g) / 2, oy = (h - ny * g) / 2;
  row(nx, (a, b) => [-w / 2 + ox + a, 0.52 + b]); row(nx, (a, b) => [w / 2 - ox - a, h - 0.52 - b]); row(ny - 2, (a, b) => [-w / 2 + 0.98 - b, oy + g + a]); row(ny - 2, (a, b) => [w / 2 - 0.98 + b, h - oy - g - a]);
  out.push(diff(rect(-w / 2 + 1.25, 1.25, w / 2 - 1.25, h - 1.25), rect(-w / 2 + 1.33, 1.33, w / 2 - 1.33, h - 1.33)));
  for (const r of [1.5, 0.9]) out.push(diff(ring([[-r, h / 2], [0, h / 2 - r], [r, h / 2], [0, h / 2 + r]]), ring([[0.12 - r, h / 2], [0, h / 2 - r + 0.12], [r - 0.12, h / 2], [0, h / 2 + r - 0.12]])));
  const side = (mp, sg) => mp.map((p) => p.map((r) => r.map(([a, b]) => [sg * (w / 2 - 1.7 - b * 1.7), h / 2 + sg * a * 1.9])));
  out.push(side(cat, -1), diff(side(cat, 1), union(...[-0.12, 0, 0.12, 0.24].map((x) => side(line([[x, 0.34], [x + 0.03, 0.48]], 0.022), 1)))));
  return { w, h, black: out };
}
