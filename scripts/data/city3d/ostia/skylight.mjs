// Ostia in 3D, step 2 (Phase 6, docs/pompeii-3d-plan.md): how much of the sky's light reaches each corner of what is drawn, about
// AD 200. The town is taken as a map of heights, one for each square metre: from a corner the houses round about hide the sky up to
// some height in each direction, and what is left is counted by how squarely the surface faces it. Used by build-plan.mjs.
import { inRing } from '../geom.mjs';

const X0 = -900, Y0 = -700, W = 1800, H = 1400, FAR = 46, AZ = 16;
const COS = Array.from({ length: AZ }, (_, k) => Math.cos((k / AZ) * Math.PI * 2)), SIN = Array.from({ length: AZ }, (_, k) => Math.sin((k / AZ) * Math.PI * 2));
const STEPS = []; for (let d = 1.4; d < FAR; d *= 1.2) STEPS.push(d);
/** What a corner sees where a wall or a house is in the way, and of the ground: their own light, thrown back. */
const BACK = 0.13, GROUND = 0.2;

/** The heights of all that covers the ground: roofs, floors, seats (not what hangs in the air). */
/** How high what stands on a ring reaches (m), on the map of heights. */
export function highest(map, ring) {
  let top = 0;
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) if (inRing([x, y], ring)) top = Math.max(top, map[Math.floor(y - Y0) * W + Math.floor(x - X0)] ?? 0);
  return top;
}
export function heights(parts) {
  const map = new Float32Array(W * H).fill(-1);
  for (const p of parts) if (p.layer !== 'now' && !['cloth', 'tree', 'wood', 'column'].includes(p.mat)) for (let i = 0; i < p.idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const q = p.idx[i + k] * 3; return [p.pos[q] + p.ox - X0, -(p.pos[q + 2] - p.oy) - Y0, p.pos[q + 1] + (p.oh ?? 0)]; }), A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(A) < 0.05) continue;
    const x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= y1; y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / A, v = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / A;
      if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
      const h = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, k = y * W + x;
      if (h > map[k]) map[k] = h;
    }
  }
  return map;
}
const hAt = (map, x, y) => { const i = Math.floor(x - X0), j = Math.floor(y - Y0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : map[j * W + i]; };

/** The share of the sky's light at a plan point (x, y, h) facing n = [east, north, up]. */
export function share(map, x, y, h, n) {
  const flat = n[2] > 0.5;
  let ox = x + n[0] * 0.95, oy = y + n[1] * 0.95;
  // At a wall's foot the ground's own corner may lie under the house: from the open side of it then.
  if (hAt(map, ox, oy) > h + 1.2) {
    let ok = false;
    for (const r of [1, 2]) { for (let k = 0; k < AZ && !ok; k += 2) { const a = ox + COS[k] * r, b = oy + SIN[k] * r; if (hAt(map, a, b) < h + 0.6) { ox = a; oy = b; ok = true; } } if (ok) break; }
    if (!ok) return 0.2;
  }
  let sum = 0, all = 0;
  for (let k = 0; k < AZ; k++) {
    let t = 0;
    for (const d of STEPS) { const g = (hAt(map, ox + COS[k] * d, oy + SIN[k] * d) - h - 0.15) / d; if (g > t) t = g; }
    const hide = Math.atan(t);
    for (let e = 0; e < 6; e++) {
      const el = ((e + 0.5) / 6) * (Math.PI / 2), ce = Math.cos(el), c = n[0] * COS[k] * ce + n[1] * SIN[k] * ce + n[2] * Math.sin(el), dn = n[0] * COS[k] * ce + n[1] * SIN[k] * ce - n[2] * Math.sin(el);
      if (c > 0) { const w = c * ce; all += w; sum += w * (el > hide ? 1 : BACK); }
      if (dn > 0 && !flat) { const w = dn * ce; all += w; sum += w * GROUND; }
    }
  }
  return all ? sum / all : 1;
}
/** The light of every corner of a part about AD 200, as shares; `dim` (houses.mjs) says it for those indoors. */
export function lightOf(map, p) {
  const own = new Float32Array(p.n).fill(-1), done = new Map();
  for (const [a, b, v] of p.dim ?? []) own.fill(v, a, b);
  for (let i = 0; i < p.n; i++) if (own[i] < 0) {
    const x = p.pos[i * 3] + p.ox, h = p.pos[i * 3 + 1] + (p.oh ?? 0), y = -(p.pos[i * 3 + 2] - p.oy), n = [p.nrm[i * 3], -p.nrm[i * 3 + 2], p.nrm[i * 3 + 1]], key = `${Math.round(x * 4)},${Math.round(y * 4)},${Math.round(h * 4)},${Math.round(n[0] * 8)},${Math.round(n[1] * 8)},${Math.round(n[2] * 8)}`;
    let s = done.get(key);
    if (s === undefined) { s = share(map, x, y, h, n); done.set(key, s); }
    own[i] = s;
  }
  return own;
}
