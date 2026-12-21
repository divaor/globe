// What makes a street front more than a wall with holes in it (v0.87.0, toward the photoreal look): what fills the
// openings (door leaves, a lava threshold, the boards that closed a shop, window sills and shutters), the eaves over
// the street (the boards under the overhang, the rafters' ends, the antefixes along the tiles' edge), a wooden balcony
// and the notices painted on the walls. Shared by the crossroads (pompeii/build.mjs) and the whole town
// (pompeii/build-city.mjs). Its choices come from a hash of the place, not the builds' own random sequence, so adding
// a detail here does not reshuffle the town.
//
// The evidence: the lava thresholds with the groove the shop boards stood in survive all along Via dell'Abbondanza,
// and casts of the boards themselves were taken there in the 1910s; casts of doors, of an upper floor's balcony (the
// Casa del Balcone Pensile) and of window shutters survive too; the antefixes and the rafters' ends are those of the
// town's excavated roofs and of other Campanian towns. Where each one stands is the builds' rules.
import { quad, tri, box } from './mesh.mjs';
import { hash } from './geom.mjs';

const nrmOf = (A, B, C) => { const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; return n[2] < 0 ? n.map((x) => -x / l) : n.map((x) => x / l); };

/**
 * A street front's frame. a: a point of the wall's middle line, d: along the wall (unit), n: out of the wall toward the
 * street (unit), T: half the wall's thickness. P(s, t): the plan point s metres along from a and t metres out from the
 * middle line (the outer face is at t = T). rnd(k): a number in [0, 1) fixed by the place and k.
 */
export function frontFrame(a, d, n, T) {
  const P = (s, t) => [a[0] + d[0] * s + n[0] * t, a[1] + d[1] * s + n[1] * t];
  const rnd = (k, s = 0) => hash(a[0] + d[0] * s, a[1] + d[1] * s, k * 7.31);
  return { a, d, n, T, P, rnd, ang: Math.atan2(d[1], d[0]), lr: d[0] * -n[1] + d[1] * n[0] > 0 };
}

/** A plain upright rectangle across the front at t, from s0 to s1 and h0 to h1, facing out (or in: sign -1). */
function face(M, F, mat, layer, s0, s1, t, h0, h1, e, sign = 1) {
  const p0 = F.P(s0, t), p1 = F.P(s1, t), W = s1 - s0;
  const pts = sign > 0 ? [[...p0, h0], [...p1, h0], [...p1, h1], [...p0, h1]] : [[...p1, h0], [...p0, h0], [...p0, h1], [...p1, h1]];
  quad(M, mat, layer, pts, [F.n[0] * sign, F.n[1] * sign, 0], [[0, 0], [W, 0], [W, h1 - h0], [0, h1 - h0]], e);
}

/**
 * What fills a front's openings. ops: [{t0, t1, sill, head, kind: shop|door|window|slit|updoor, shut, open, frame,
 * bench}] in the frame's s. o: {floor, seed, cert, layer, thresholdLayer, walk (the pavement's width), full (every
 * board and leaf as a solid; false: the cheaper flat fills for the far town)}.
 */
export function fillOpenings(M, F, ops, o) {
  const { floor: FLOOR, seed, cert, layer = 'then', full = true } = o;
  const { T, P, ang, n, d } = F;
  const e = [seed, 0, cert, 0], eb = [seed, 2, cert, 0];
  const stats = { thresholds: 0, boards: 0, leaves: 0, sills: 0, shutters: 0, grilles: 0, frames: 0, benches: 0 };
  ops.forEach((q, i) => {
    const W = q.t1 - q.t0, H = q.head - q.sill, c = (q.t0 + q.t1) / 2;
    const r = (k) => F.rnd(k * 13 + i, c);
    if (q.kind === 'shop' || q.kind === 'door') {
      // The threshold: a slab of lava the width of the opening, through the wall, a little proud of the pavement.
      // (Far from the main streets, its top alone.)
      if (full) box(M, 'stone', o.thresholdLayer ?? layer, P(c, 0.02), FLOOR - 0.02, W + 0.08, 2 * T + 0.06, 0.05, ang, [seed, 2, cert, 0]);
      else { const p0 = P(q.t0 - 0.04, T + 0.05), p1 = P(q.t1 + 0.04, T + 0.05), p2 = P(q.t1 + 0.04, -T), p3 = P(q.t0 - 0.04, -T); quad(M, 'stone', o.thresholdLayer ?? layer, [[...p0, FLOOR + 0.015], [...p1, FLOOR + 0.015], [...p2, FLOOR + 0.015], [...p3, FLOOR + 0.015]], [0, 0, 1], [[0, 0], [W, 0], [W, 0.5], [0, 0.5]], [seed, 2, cert, 0]); }
      stats.thresholds++;
    }
    if (q.kind === 'shop') {
      if (q.shut) {
        // Closed: upright boards in the threshold's groove, a batten across them high and low.
        if (full) {
          const nb = Math.max(2, Math.round(W / 0.26)), bw = W / nb;
          for (let k = 0; k < nb; k++) box(M, 'wood', layer, P(q.t0 + bw * (k + 0.5), T - 0.12), q.sill + 0.03, bw - 0.012, 0.045, H - 0.03, ang, [seed, 2, cert, Math.floor(r(k + 3) * 255)]);
          for (const h of [q.sill + 0.45, q.head - 0.5]) box(M, 'wood', layer, P(c, T - 0.08), h, W - 0.1, 0.035, 0.12, ang, eb);
        } else face(M, F, 'wood', layer, q.t0, q.t1, T - 0.1, q.sill, q.head, e);
        stats.boards++;
      } else if (full && W > 1.6) {
        // Open: the boards taken down and stood inside against the side wall.
        const side = r(1) < 0.5 ? 1 : -1;
        const s = side > 0 ? q.t1 - 0.1 : q.t0 + 0.1;
        box(M, 'wood', layer, P(s, -T - 0.3), q.sill, 0.09, 0.5, H - 0.25, ang, eb);
      }
    } else if (q.kind === 'door') {
      const leafW = W / 2 - 0.006, leafH = H - 0.03;
      if (q.open) {
        // A house to walk into: both leaves turned in against the passage's walls.
        for (const [s, sg] of [[q.t0, 1], [q.t1, -1]]) box(M, 'wood', layer, P(s + sg * 0.05, -T - 0.4), q.sill, 0.06, W / 2, q.head - q.sill - 0.05, ang, eb);
      } else if (!full) face(M, F, 'wood', layer, q.t0, q.t1, -0.05, q.sill, q.head, e);
      else {
        // Two leaves hung inside the opening; now and then one of them ajar.
        const ajar = r(2) < 0.3 ? 0.35 + r(3) * 0.7 : 0;
        for (const [hs, sg] of [[q.t0, 1], [q.t1, -1]]) {
          const th = sg < 0 ? ajar : 0;
          // From the hinge along the wall into the opening, turned in by th.
          const u = [d[0] * sg * Math.cos(th) - n[0] * Math.sin(th), d[1] * sg * Math.cos(th) - n[1] * Math.sin(th)];
          const h = P(hs, -0.02);
          const cc = [h[0] + u[0] * leafW / 2, h[1] + u[1] * leafW / 2];
          box(M, 'wood', layer, cc, q.sill + 0.03, leafW, 0.07, leafH, Math.atan2(u[1], u[0]), [seed, 2, cert, Math.floor(r(4) * 255)]);
        }
        // Behind an open leaf, the dark of the passage.
        if (ajar) face(M, F, 'plaster-in', layer, q.t0 - 0.05, q.t1 + 0.05, -T - 2.2, q.sill, q.head, [seed, 1, cert, 0]);
        stats.leaves++;
      }
      if (q.frame) {
        // Pilasters of tufa either side, a block over each.
        for (const s of [q.t0 - 0.24, q.t1 + 0.24]) {
          box(M, 'ashlar', layer, P(s, T + 0.08), FLOOR, 0.46, 0.16, q.head - FLOOR + 0.12, ang, eb);
          box(M, 'ashlar', layer, P(s, T + 0.11), q.head + 0.12, 0.62, 0.22, 0.24, ang, eb);
        }
        stats.frames++;
      }
      if (q.bench && o.L) for (const s of [q.t0 - 1.5, q.t1 + 1.5]) {
        if (s < 0.9 || s > o.L - 0.9) continue;
        box(M, 'ashlar', layer, P(s, T + 0.24), FLOOR, 1.7, 0.44, 0.45, ang, [seed, 2, o.benchCert ?? cert, 0]);
        stats.benches++;
      }
    } else if (q.kind === 'window' || q.kind === 'slit') {
      // A sill of tufa just proud of the wall ('ashlar': the app's 'stone' is ground to walk on).
      if (full) box(M, 'ashlar', layer, P(c, 0.04), q.sill - 0.06, W + 0.14, 2 * T + 0.1, 0.06, ang, eb);
      else face(M, F, 'ashlar', layer, q.t0 - 0.07, q.t1 + 0.07, T + 0.05, q.sill - 0.06, q.sill, eb);
      stats.sills++;
      const k = full ? r(5) : 0;
      if (k < 0.4) {
        // Shutters closed, near the outer face.
        face(M, F, 'wood', layer, q.t0, q.t1, T - 0.07, q.sill, q.head, e);
        stats.shutters++;
      } else {
        // Open: the room's dark beyond, and either the two leaves folded back against the wall or a grille of bars.
        face(M, F, 'plaster-in', layer, q.t0 - 0.2, q.t1 + 0.2, -T - 1.2, q.sill - 0.4, q.head + 0.3, [seed, 1, cert, 0]);
        if (k < 0.75 && q.kind === 'window') {
          for (const [s, sg] of [[q.t0, -1], [q.t1, 1]]) box(M, 'wood', layer, P(s + sg * (W / 4 + 0.01), T + 0.025), q.sill, W / 2, 0.035, H, ang, eb);
          stats.shutters++;
        } else {
          const nbar = Math.max(2, Math.round(W / 0.16));
          for (let b = 1; b < nbar; b++) box(M, 'wood', layer, P(q.t0 + (W * b) / nbar, T - 0.1), q.sill, 0.035, 0.035, H, ang, eb);
          stats.grilles++;
        }
      }
    } else if (q.kind === 'updoor') {
      // Onto a balcony: a leaf open into the room and the dark beyond, or closed.
      if (full && r(6) < 0.5) {
        face(M, F, 'plaster-in', layer, q.t0 - 0.2, q.t1 + 0.2, -T - 1.4, q.sill, q.head + 0.2, [seed, 1, cert, 0]);
        box(M, 'wood', layer, P(q.t0 + 0.04, -T - W / 2 + 0.02), q.sill, 0.06, W - 0.04, H - 0.03, ang, eb);
      } else face(M, F, 'wood', layer, q.t0, q.t1, -0.1, q.sill, q.head, e);
    }
  });
  return stats;
}

/**
 * The eaves over a stretch of street front, s0 to s1: the roof's edge is at t = tEdge (where its tiles end over the
 * wall), its tiles reach `over` metres beyond and fall `slope` metres per metre from h (the height at tEdge). Under them
 * the boards, the rafters' ends every `every` metres; along the edge, a row of antefixes (o.antefixes).
 */
export function eaves(M, F, s0, s1, o) {
  const { h, tEdge, over, slope, seed, cert, layer = 'then', every = 0.55, antefixes = true, rafters = true, ends } = o;
  const { T, P } = F;
  const L = s1 - s0;
  const out = tEdge + over; // the tiles' outer edge
  if (L < 0.4 || out - T < 0.1) return { rafters: 0, antefixes: 0 };
  const e = [seed, 2, cert, 0];
  const hAt = (t) => h - slope * (t - tEdge);
  // The boards under the tiles, from the wall's face to the edge.
  const th = 0.05;
  // Past the front's ends (v0.87.1), to meet the next front's eaves: `in` at the wall, `out` at the tiles' edge (a
  // mitre at a corner or a bend); square ended, the sky showed between them.
  const [E0, E1] = ends ?? [{ in: 0, out: 0 }, { in: 0, out: 0 }];
  const A0 = P(s0 - E0.in, T), A1 = P(s1 + E1.in, T), B0 = P(s0 - E0.out, out), B1 = P(s1 + E1.out, out);
  const hA = hAt(T) - th, hB = hAt(out) - th;
  const nr = nrmOf([...A0, hA], [...A1, hA], [...B1, hB]);
  quad(M, 'wood', layer, [[...A1, hA], [...A0, hA], [...B0, hB], [...B1, hB]], [-nr[0], -nr[1], -nr[2]], [[L, 0], [0, 0], [0, out - T], [L, out - T]], e);
  // The edge of the boards and tiles, seen from the street.
  quad(M, 'wood', layer, [[...B0, hB - 0.02], [...B1, hB - 0.02], [...B1, hB + th + 0.02], [...B0, hB + th + 0.02]], [F.n[0], F.n[1], 0], [[0, 0], [L, 0], [L, 0.09], [0, 0.09]], e);
  // The rafters' ends, under the boards: their underside, sides and cut ends (the tops and the far ends are hidden).
  const nR = rafters ? Math.max(1, Math.round(L / every)) : 0;
  const rEnd = out - 0.03, rh = 0.12, rw = 0.05;
  for (let k = 0; k < nR; k++) {
    const s = s0 + (L * (k + 0.5)) / nR;
    const h1 = hAt(T) - th, h2 = hAt(rEnd) - th; // the boards' underside over the rafter's two ends
    const a0 = P(s - rw, T), a1 = P(s + rw, T), b0 = P(s - rw, rEnd), b1 = P(s + rw, rEnd);
    quad(M, 'wood', layer, [[...a0, h1 - rh], [...a1, h1 - rh], [...b1, h2 - rh], [...b0, h2 - rh]], [0, 0, -1], [[0, 0], [0.1, 0], [0.1, rEnd - T], [0, rEnd - T]], e);
    for (const [p, q, sg] of [[a0, b0, -1], [a1, b1, 1]]) quad(M, 'wood', layer, [[...p, h1 - rh], [...q, h2 - rh], [...q, h2], [...p, h1]], [F.d[0] * sg, F.d[1] * sg, 0], [[0, 0], [rEnd - T, 0], [rEnd - T, rh], [0, rh]], e);
    quad(M, 'wood', layer, [[...b0, h2 - rh], [...b1, h2 - rh], [...b1, h2], [...b0, h2]], [F.n[0], F.n[1], 0], [[0, 0], [0.1, 0], [0.1, rh], [0, rh]], e);
  }
  // Antefixes: a little upright tile at the end of each row of cover tiles, a palmette pressed in its face.
  let nA = 0;
  if (antefixes) {
    const step = 0.42, n0 = Math.ceil((s0 - E0.out + 0.15) / step), n1 = Math.floor((s1 + E1.out - 0.15) / step);
    const hb = hAt(out) + 0.03;
    for (let k = n0; k <= n1; k++) {
      const s = k * step, w = 0.085;
      const p0 = F.lr ? P(s - w, out - 0.03) : P(s + w, out - 0.03), p1 = F.lr ? P(s + w, out - 0.03) : P(s - w, out - 0.03);
      const pm = P(s, out - 0.03);
      const nn = [F.n[0], F.n[1], 0];
      const ae = [seed, 2, cert, Math.floor(F.rnd(31, s) * 255)];
      quad(M, 'amphora', layer, [[...p0, hb], [...p1, hb], [...p1, hb + 0.11], [...p0, hb + 0.11]], nn, [[0, 0], [2 * w, 0], [2 * w, 0.11], [0, 0.11]], ae);
      tri(M, 'amphora', layer, [[...p0, hb + 0.11], [...p1, hb + 0.11], [...pm, hb + 0.21]], nn, [[0, 0.11], [2 * w, 0.11], [w, 0.21]], ae);
      nA++;
    }
  }
  return { rafters: nR, antefixes: nA };
}

/**
 * A wooden balcony over the pavement, s0 to s1: a floor of planks on beams out from the wall at hB, a parapet, a pent
 * roof of tiles from just under the eaves down over the parapet. depth: how far out (keep it inside the pavement).
 */
export function balcony(M, F, s0, s1, o) {
  const { hB, depth: dB, eave, seed, layer = 'then', cert } = o;
  const { T, P, ang } = F;
  const C = P((s0 + s1) / 2, T + dB / 2), Lb = s1 - s0;
  const e = [seed, 2, cert, 0];
  box(M, 'wood', layer, C, hB, Lb, dB, 0.14, ang, e);
  box(M, 'wood', layer, P((s0 + s1) / 2, T + dB - 0.04), hB + 0.14, Lb, 0.07, 0.9, ang, e);
  for (let s = s0 + 0.1; s <= s1 - 0.05; s += 1.2) box(M, 'wood', layer, P(s, T + dB / 2), hB - 0.18, 0.14, dB, 0.18, ang, e);
  // Posts at the parapet's ends and every 2 m, holding up the pent roof.
  const r1 = hB + 2.25, r0 = eave - 0.35;
  const nP = Math.max(1, Math.round(Lb / 2));
  for (let k = 0; k <= nP; k++) box(M, 'wood', layer, P(s0 + 0.06 + ((Lb - 0.12) * k) / nP, T + dB - 0.05), hB + 0.14, 0.1, 0.1, r1 - hB - 0.2, ang, e);
  const A0 = P(s0 - 0.1, T), A1 = P(s1 + 0.1, T), B0 = P(s0 - 0.1, T + dB + 0.25), B1 = P(s1 + 0.1, T + dB + 0.25);
  const nr = nrmOf([...A0, r0], [...A1, r0], [...B1, r1]);
  quad(M, 'roof', layer, [[...B0, r1], [...B1, r1], [...A1, r0], [...A0, r0]], nr, [[0, 0], [Lb, 0], [Lb, 1], [0, 1]], e);
  quad(M, 'wood', layer, [[...A0, r0 - 0.02], [...A1, r0 - 0.02], [...B1, r1 - 0.02], [...B0, r1 - 0.02]], [-nr[0], -nr[1], -nr[2]], [[0, 0], [Lb, 0], [Lb, 1], [0, 1]], e);
}

/** A notice painted on the wall, centred at s: W wide, H high, from h0 up. Read left to right from the street. */
export function notice(M, F, c, W, H, h0, o) {
  const { P, T, n } = F;
  const pa = P(c - ((F.lr ? 1 : -1) * W) / 2, T + 0.012), pb = P(c + ((F.lr ? 1 : -1) * W) / 2, T + 0.012);
  quad(M, 'notice', o.layer ?? 'then', [[...pa, h0], [...pb, h0], [...pb, h0 + H], [...pa, h0 + H]], [n[0], n[1], 0], [[0, H], [W, H], [W, 0], [0, 0]], [o.seed, 0, o.cert, Math.min(255, Math.round(W * 10))]);
}
