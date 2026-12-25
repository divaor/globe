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
export const hAt = (map, x, y) => { const i = Math.floor(x - X0), j = Math.floor(y - Y0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : map[j * W + i]; };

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

// ---- indoors
/** The light of every corner of the rooms' meshes: by rays, as far as `REACH` metres, through what they and the town are made of. A
 * ray that gets out sees the sky (or the street); one that meets a wall gets what that throws back. rooms, town: lists of parts. */
export function indoors(rooms, town) {
  const REACH = 24, RAYS = 40, back = 0.085, skip = new Set(['dark', 'cloth', 'tree', 'produce', 'basket', 'jar', 'amphora']);
  // The triangles near rooms: nine numbers each, and their lowest and highest point.
  const T = [], x0 = -720, y0 = -560, W = 1500, H = 1080, near = new Uint8Array(W * H), cell = (x, y) => Math.floor(y - y0) * W + Math.floor(x - x0);
  for (const p of rooms) for (let i = 0; i < p.n; i++) { const c = cell(p.pos[i * 3] + p.ox, -(p.pos[i * 3 + 2] - p.oy)); if (c >= 0 && c < near.length) near[c] = 1; }
  // (Grown by some metres: what stands round about.)
  const wide = new Uint8Array(W * H), G = 14;
  for (let y = 0; y < H; y++) { let last = -99; for (let x = 0; x < W; x++) { if (near[y * W + x]) last = x; if (x - last <= G) wide[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (near[y * W + x]) last = x; if (last - x <= G) wide[y * W + x] = 1; } }
  const zone = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) { let last = -99; for (let y = 0; y < H; y++) { if (wide[y * W + x]) last = y; if (y - last <= G) zone[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (wide[y * W + x]) last = y; if (last - y <= G) zone[y * W + x] = 1; } }
  const cells = new Map();
  for (const [parts, own] of [[rooms, true], [town, false]]) for (const p of parts) if (!skip.has(p.mat) && p.layer !== 'now') for (let i = 0; i < p.idx.length; i += 3) {
    const v = []; for (let k = 0; k < 3; k++) { const q = p.idx[i + k] * 3; v.push(p.pos[q] + p.ox, p.pos[q + 1] + (p.oh ?? 0), -(p.pos[q + 2] - p.oy)); }
    const lo = Math.min(v[1], v[4], v[7]), hi = Math.max(v[1], v[4], v[7]);
    // (The open ground is a plane of its own.)
    if (!own && hi < 0.12) continue;
    const a0 = Math.floor(Math.min(v[0], v[3], v[6]) - x0), a1 = Math.floor(Math.max(v[0], v[3], v[6]) - x0), b0 = Math.floor(Math.min(v[2], v[5], v[8]) - y0), b1 = Math.floor(Math.max(v[2], v[5], v[8]) - y0);
    if (a1 < 0 || b1 < 0 || a0 >= W || b0 >= H) continue;
    const n = T.length / 11; let used = false;
    // Which squares its outline in the plan touches: for large slanting ones, by the line's distance.
    const nx = v[5] - v[2], ny = v[0] - v[3], flat = Math.abs((v[3] - v[0]) * (v[8] - v[2]) - (v[5] - v[2]) * (v[6] - v[0])) < 1e-3;
    let l = [nx, ny]; if (Math.hypot(...l) < 0.01) l = [v[8] - v[2], v[0] - v[6]];
    const L = Math.hypot(...l) || 1;
    for (let b = Math.max(0, b0); b <= Math.min(H - 1, b1); b++) for (let a = Math.max(0, a0); a <= Math.min(W - 1, a1); a++) {
      if (!zone[b * W + a]) continue;
      if (flat && Math.abs((a + 0.5 + x0 - v[0]) * l[0] + (b + 0.5 + y0 - v[2]) * l[1]) / L > 0.75) continue;
      const key = b * W + a, c = cells.get(key); if (c) c.push(n); else cells.set(key, [n]); used = true;
    }
    if (used) T.push(...v, lo, hi);
  }
  const D = Float32Array.from(T), start = new Int32Array(W * H + 1); let total = 0;
  for (let c = 0; c < W * H; c++) { start[c] = total; total += cells.get(c)?.length ?? 0; } start[W * H] = total;
  const list = new Int32Array(total); for (const [c, l] of cells) list.set(l, start[c]);
  const seen = new Int32Array(D.length / 11); let no = 0;
  /** How far a ray gets: a distance, or -1 where nothing stops it. */
  const cast = (ox, oh, oy, dx, dh, dy) => {
    no++;
    if (Math.abs(dx) < 1e-6) dx = 1e-6; if (Math.abs(dy) < 1e-6) dy = 1e-6;
    let a = Math.floor(ox - x0), b = Math.floor(oy - y0), t = 0, best = REACH;
    const sa = dx > 0 ? 1 : -1, sb = dy > 0 ? 1 : -1, da = Math.abs(1 / dx), db = Math.abs(1 / dy);
    let ta = ((sa > 0 ? a + 1 : a) + x0 - ox) / dx, tb = ((sb > 0 ? b + 1 : b) + y0 - oy) / dy;
    while (t < best) {
      if (a < 0 || b < 0 || a >= W || b >= H) break;
      const te = Math.min(ta, tb), h0 = oh + dh * t, h1 = oh + dh * te, lo = Math.min(h0, h1) - 0.01, hi = Math.max(h0, h1) + 0.01, c = b * W + a;
      for (let i = start[c]; i < start[c + 1]; i++) {
        const n = list[i], q = n * 11;
        if (seen[n] === no || D[q + 9] > hi || D[q + 10] < lo) continue;
        seen[n] = no;
        const e1x = D[q + 3] - D[q], e1h = D[q + 4] - D[q + 1], e1y = D[q + 5] - D[q + 2], e2x = D[q + 6] - D[q], e2h = D[q + 7] - D[q + 1], e2y = D[q + 8] - D[q + 2], px = dh * e2y - dy * e2h, ph = dy * e2x - dx * e2y, py = dx * e2h - dh * e2x, det = e1x * px + e1h * ph + e1y * py;
        if (det > -1e-9 && det < 1e-9) continue;
        const sx = ox - D[q], sh = oh - D[q + 1], sy = oy - D[q + 2], u = (sx * px + sh * ph + sy * py) / det;
        if (u < 0 || u > 1) continue;
        const qx = sh * e1y - sy * e1h, qh = sy * e1x - sx * e1y, qy = sx * e1h - sh * e1x, v = (dx * qx + dh * qh + dy * qy) / det;
        if (v < 0 || u + v > 1) continue;
        const k = (e2x * qx + e2h * qh + e2y * qy) / det;
        if (k > 0.015 && k < best) best = k;
      }
      if (ta < tb) { a += sa; t = ta; ta += da; } else { b += sb; t = tb; tb += db; }
      // (A triangle may reach over several squares: seen in this one means tried whole.)
    }
    return best < REACH ? best : -1;
  };
  const done = new Map(), out = [];
  for (const p of rooms) {
    // Each corner's way into its own surface: rays start a little along it, not on the wall it touches.
    const mid = new Float32Array(p.n * 4);
    for (let i = 0; i < p.idx.length; i += 3) { const k = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]; for (let c = 0; c < 3; c++) { const m = (p.pos[k[0] * 3 + c] + p.pos[k[1] * 3 + c] + p.pos[k[2] * 3 + c]) / 3; for (const v of k) mid[v * 4 + c] += m; } for (const v of k) mid[v * 4 + 3]++; }
    const own = new Float32Array(p.n);
    for (let i = 0; i < p.n; i++) {
      const x = p.pos[i * 3], h = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2], c = mid[i * 4 + 3] || 1, mx = mid[i * 4] / c - x, mh = mid[i * 4 + 1] / c - h, mz = mid[i * 4 + 2] / c - z, ml = Math.hypot(mx, mh, mz) || 1, s = Math.min(0.16, ml * 0.4) / ml;
      const nx = p.nrm[i * 3], nh = p.nrm[i * 3 + 1], nz = p.nrm[i * 3 + 2], X = x + mx * s + nx * 0.05 + p.ox, Hh = h + mh * s + nh * 0.05 + (p.oh ?? 0), Y = -(z + mz * s + nz * 0.05 - p.oy);
      const key = `${Math.round(X * 12)},${Math.round(Hh * 12)},${Math.round(Y * 12)},${Math.round(nx * 6)},${Math.round(nh * 6)},${Math.round(nz * 6)}`;
      let v = done.get(key);
      if (v === undefined) {
        const u = Math.abs(nh) < 0.9 ? [0, 1, 0] : [1, 0, 0], t1 = [u[1] * nz - u[2] * nh, u[2] * nx - u[0] * nz, u[0] * nh - u[1] * nx], l = Math.hypot(...t1) || 1, A = t1.map((q) => q / l), Bx = nh * A[2] - nz * A[1], Bh = nz * A[0] - nx * A[2], Bz = nx * A[1] - nh * A[0], turn = ((X * 12.9898 + Y * 78.233 + Hh * 37.719) % 6.283);
        v = 0;
        for (let k = 0; k < RAYS; k++) {
          const r = Math.sqrt((k + 0.5) / RAYS), f = turn + k * 2.39996, up = Math.sqrt(1 - r * r), a = r * Math.cos(f), b = r * Math.sin(f), dx = A[0] * a + Bx * b + nx * up, dh = A[1] * a + Bh * b + nh * up, dz = A[2] * a + Bz * b + nz * up;
          const d = cast(X, Hh, Y, dx, dh, -dz);
          // (Down on to the open ground: the street, which has the light of day, or the floor's own.)
          v += d >= 0 ? back : dh > 0 ? 1 : 0.16;
        }
        v /= RAYS; done.set(key, v);
      }
      own[i] = v;
    }
    out.push(own);
  }
  return out;
}
