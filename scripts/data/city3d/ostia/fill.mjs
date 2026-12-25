// Ostia in 3D, steps 2 and 3 (Phase 6, docs/pompeii-3d-plan.md): a building for each plot (layout.mjs) that isn't drawn by hand
// (famous.mjs). What kind it is comes from its name where it has one; else blocks of flats over shops along the streets, warehouses
// by the river, houses with a courtyard, workshops and gardens further out: typical of the time, and imagined where nothing is
// mapped. How many storeys: by the street it stands on. Behind the open fronts are shops and stairs, and from the street a way leads
// into the court (rooms.mjs): all of that is ours, for the plans don't say which room was what. Used by build-plan.mjs.
import { box } from '../mesh.mjs';
import { inRing, ringArea, segDist } from '../geom.mjs';
import { FLOOR_H, GROUND_H, GUESS, LIKE, RECORDED, at, bays, middle, seedOf, shrink } from './houses.mjs';
import { placer } from './rooms.mjs';
import { finder, shut } from './plots.mjs';

/** Storeys of buildings that are known by name: as high as their walls' thickness or stairs tell, or the like of others. */
const STOREYS = { w955071141: 4, w982097497: 4, w1132338136: 3, w1009198674: 3, w950196094: 3, w965035686: 3, w1069678050: 4, w375078505: 4, w982097333: 3, w1069720695: 3, w1069797007: 3, w1009176525: 3, w1270615441: 2, w952683659: 2 };

/** Bakeries that were dug, about AD 200 all of them at work: the one in the block on the Via dei Molini (I,III,1), the one on the
 * Semita dei Cippi (I,XIII,4), the House of the Ovens (II,VI,7); and one more by the Great Warehouse, where others lie undug. Whose
 * ground they stood on is known, not which opening led to the mills: how many rooms with mills we put near each. */
const BAKERIES = [{ at: [62, 118], R: 24, n: 2 }, { at: [178, -58], R: 34, n: 2 }, { at: [287, 262], R: 32, n: 2 }, { at: [150, 118], R: 34, n: 1 }];

/** Seeds of the outer plaster (colours.ts) that come out cream, white, ochre, and now and then red. */
const PLASTER = [4, 39, 74, 109, 144, 179, 214, 249, 21, 57, 92, 127, 161, 196, 231, 57, 127, 196, 31, 66, 101, 136, 171, 12, 82, 150];

export function fillTown(M, B, lay, { streets, squares, kindOf, taken, rooms }) {
  const { life } = rooms, ovens = BAKERIES.map((b) => ({ ...b }));
  const { plots, lanes } = lay, houseAt = finder([...plots.map((p) => [[shut(p.ring)]]), ...taken]);
  // The street a front stands on: how wide it is, whether it is a main one.
  const ways = [...streets.flatMap((s) => s.lines.map((l) => ({ c: s.c, l }))), ...lanes.map((l) => ({ c: l.c, l: l.line })), ...lay.made.map((l) => ({ c: 2.1, l: l.line }))];
  const wayAt = (p) => { let best = 0; for (const w of ways) for (let i = 1; i < w.l.length; i++) if (segDist(p, w.l[i - 1], w.l[i]).d < w.c + 1.6) best = Math.max(best, w.c); return best; };
  const river = lay.quay.flatMap((p) => p[0]), byRiver = (p) => river.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 62), onSquare = (p) => squares.some((s) => inRing(p, s[0]));
  const count = {}, houses = [];
  const note = (k) => { count[k] = (count[k] ?? 0) + 1; };

  /** What each side of a plot gives on to: how wide the street is, 1 for a yard or a square, 0 for a neighbour's wall. */
  const sides = (ring) => ring.map((a, i) => {
    const F = B.side(a, ring[(i + 1) % ring.length]);
    let open = 0, c = 0;
    for (const t of [0.2, 0.5, 0.8]) { const p = F.P(F.L * t, 1.3); if (houseAt(p) < 0) { open++; c = Math.max(c, wayAt(F.P(F.L * t, 2.2)), onSquare(p) ? 4 : 0); } }
    return open > 1 ? c || 1 : 0;
  });
  /** A court in the middle of a plot: a box `deep` metres in from its sides, if there is room for one. */
  function court(p, deep, least = 4.2) {
    const { c, u, v, L, W } = p.box;
    if (W < deep * 2 + least || p.area < 0.72 * L * W) return null;
    let a = L / 2 - deep, b = W / 2 - deep;
    const room = shut(shrink(p.ring, deep * 0.62));
    for (let k = 0; k < 12; k++) {
      const r = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y]);
      if (room.length > 4 && r.every((q) => inRing(q, room))) return r;
      a = Math.max(least / 2, a * 0.92); b = Math.max(least / 2, b * 0.92);
    }
    return null;
  }
  // ---- what is behind the fronts
  /** The rooms behind a plot's fronts, as long as there is space between its walls and its court. */
  function inside(p, C, sure) {
    const pl = placer(shrink(p.ring, 0.26), C && shrinkOut(C, 0.5)), sureIn = GUESS; void sure;
    const box4 = (F, s0, s1, r, D, k = 0) => [F.P(s0 - k, -r + k), F.P(s1 + k, -r + k), F.P(s1 + k, -r - D - k), F.P(s0 - k, -r - D - k)];
    return {
      pl,
      shop: (F, c, w, open, r, face) => {
        const near = !face && w > 3.5 && ovens.find((o) => o.n > 0 && Math.hypot(F.P(c)[0] - o.at[0], F.P(c)[1] - o.at[1]) < o.R);
        if (near) for (const D of [10.2, 9.1, 7, 4.3]) if (pl.fit(box4(F, c - w / 2, c + w / 2, r, D), box4(F, c - w / 2, c + w / 2, r, D, 0.16))) { near.n--; return rooms.bakery(F, c - w / 2, c + w / 2, open, r, D, sureIn); }
        for (const D of [5, 4.1, 3.3, 2.5]) if (pl.fit(box4(F, c - w / 2, c + w / 2, r, D), box4(F, c - w / 2, c + w / 2, r, D, 0.16))) { rooms.shop(F, c - w / 2, c + w / 2, open, r, D, sureIn, { seed: seedOf(F.P(c), 71), face }); return true; }
        return false;
      },
      stairs: (F, c, r) => { for (const D of [5, 4.2, 3.4]) if (pl.fit(box4(F, c - 0.74, c + 0.74, r, D), box4(F, c - 0.74, c + 0.74, r, D, 0.16))) { rooms.stairway(F, c, r, D, sureIn, 3.3); return true; } return false; },
    };
  }
  /** The shortest straight way from a street through the house into its court: which side, where along it, and where it comes out. */
  function wayIn(p, C, half, only, middleOnly) {
    let best = null;
    if (C) p.ring.forEach((a, i) => {
      if (only !== undefined ? i !== only : p.sides[i] <= 1) return;
      const F = B.side(a, p.ring[(i + 1) % p.ring.length]), { m, w, C: at0 } = middleOnly ? { m: 1, w: F.L, C: () => middleOnly(F) } : bays(F.L, 'main');
      if (w < half * 2 + 0.6) return;
      for (let k = 0; k < m; k++) for (let j = 0; j < 4; j++) {
        // The court's front looks into the court: against the street's.
        const c = at0(k), Q = B.side(C[(j + 1) % 4], C[j]), al = F.n[0] * Q.n[0] + F.n[1] * Q.n[1];
        if (al > -0.985) continue;
        const hit = (s) => { const o = F.P(s, 0), t = ((o[0] - Q.a[0]) * Q.n[0] + (o[1] - Q.a[1]) * Q.n[1]) / al, q = [o[0] - F.n[0] * t, o[1] - F.n[1] * t]; return { t, s: (q[0] - Q.a[0]) * Q.d[0] + (q[1] - Q.a[1]) * Q.d[1] }; }, x = hit(c - half), y = hit(c + half), lo = Math.min(x.s, y.s), hi = Math.max(x.s, y.s);
        if (x.t < 1.5 || lo < 0.3 || hi > Q.L - 0.3 || (best && best.t <= x.t)) continue;
        best = { i, j, F, Q, t: x.t, s0: c - half, s1: c + half, q0: lo, q1: hi, turn: x.s > y.s };
      }
    });
    return best;
  }
  /** That way itself, from `r` behind the street's front to 0.35 m behind the court's. */
  const passage = (w, r, h, sure, o) => { const rc = 0.35, a = [w.F.P(w.s0, -r), w.F.P(w.s1, -r)], b = [w.Q.P(w.turn ? w.q1 : w.q0, -rc), w.Q.P(w.turn ? w.q0 : w.q1, -rc)]; rooms.passage([a[0], a[1], b[1], b[0]], h, sure, { kind: 'way', ...o }); return [a[0], a[1], b[1], b[0]]; };
  const look = (p, sure) => { const r = at(p.at, 31), s = seedOf(p.at, 32); return r < (p.of || p.sure === 2 ? 0.8 : 0.68) ? { mat: 'brick', tone: 30 + Math.floor(at(p.at, 33) * 200), seed: s } : { mat: 'plaster-out', tone: 0, seed: PLASTER[Math.floor(at(p.at, 34) * PLASTER.length)] }; };
  const paveCourt = (C, p, sure, green) => { B.fan(C, 0.04, green ? 'garden' : 'sidewalk', [p.seed, 2, sure, 0], undefined); if (green) { const c = middle(C); B.tree(c, 'fruit', sure); } };

  /** Flats over shops: n storeys round a court, or without one. */
  function insula(p, n, o = {}) {
    const sure = p.sure === GUESS ? GUESS : LIKE, base = p.sure === GUESS ? GUESS : RECORDED, s = p.sides, L = { ...look(p, sure), ...o.look }, eave = (o.ground ?? GROUND_H) + (n - 1) * FLOOR_H + (n > 1 ? 0.3 : -0.4);
    const C = o.court === null ? null : o.court ?? court(p, n > 2 ? 8 : 7), flatTop = o.flat ?? at(p.at, 35) < 0.2, sparse = p.sure === GUESS || n < 3;
    // Covered walks along the Decumanus: on many of its fronts from the Porta Romana to the theatre, and by the Porta Marina.
    const bal = at(p.at, 36) < 0.4, walk = o.arcade ?? ((p.at[0] > 300 || p.at[1] < -225) && p.box.W > 12.5 && at(p.at, 37) < 0.7 ? 4 : 0);
    const In = inside(p, C, sure), W = wayIn(p, C, 0.95), deep = (i) => (s[i] > 4.5 && walk ? walk + 0.5 : 0.4);
    if (W) { In.pl.taken.push(passage(W, deep(W.i), 2.9, GUESS)); life?.door(W.F, (W.s0 + W.s1) / 2, false, 0.95); }
    // (The widest street's side first: its shops get the space at the corners.)
    p.ring.map((a, i) => i).sort((x, y) => s[y] - s[x]).forEach((i) => {
      const F = B.side(p.ring[i], p.ring[(i + 1) % p.ring.length]);
      if (F.L < 0.05) return;
      if (!s[i]) { B.flat(F, L.mat === 'brick' ? 'brick' : 'plaster-out', 0, F.L, 0, eave, [L.seed, 0, sure, L.tone]); return; }
      B.front(F, { n, ...L, sure, base, eave, ground: o.ground, sparse, balcony: bal && s[i] > 2.2, kind: s[i] >= 2.4 ? 'main' : s[i] > 1 ? 'lane' : 'court', arcade: s[i] > 4.5 ? walk : 0, inside: In, pass: W?.i === i ? [{ s0: W.s0, s1: W.s1, h1: 2.9 }] : [] });
    });
    if (C) { C.forEach((a, i) => { const F = B.side(C[(i + 1) % 4], a); B.front(F, { n, ...L, sure, eave, ground: o.ground, sparse: true, kind: 'court', pass: W?.j === i ? [{ s0: W.q0, s1: W.q1, h1: 2.9, r: 0.35 }] : [] }); }); paveCourt(C, p, sure, o.garden); }
    const e = [L.seed, 2, sure, 0];
    if (flatTop && !C) B.terrace(p.ring, eave, { ...L, sure });
    else B.roof(p.ring, { eave, e, court: C, free: s.map((x) => x > 0), gable: L.mat, tone: L.tone, over: s.map((x) => (x > 0 ? 0.55 : 0)), slope: 0.34 });
    note('insula'); houses.push({ p, n, eave });
  }
  /** Store rooms round a yard: plain walls with small high windows, one gate. */
  function horrea(p, n = 2) {
    const sure = p.sure === GUESS ? GUESS : LIKE, seed = seedOf(p.at, 32), tone = 60 + Math.floor(at(p.at, 33) * 150), eave = n > 1 ? 9.2 : 5.6, C = court(p, 7.5, 5), e = [seed, 0, sure, tone];
    let gate = -1, wide = 0;
    p.ring.forEach((a, i) => { const L = Math.hypot(p.ring[(i + 1) % p.ring.length][0] - a[0], p.ring[(i + 1) % p.ring.length][1] - a[1]); if (p.sides[i] > 1 && L * p.sides[i] > wide) { wide = L * p.sides[i]; gate = i; } });
    // (Its gate stands open where it leads straight into the yard.)
    const mids = (F) => { const m = Math.max(1, Math.round(F.L / 4.4)); return (F.L / m) * (Math.floor(m / 2) + 0.5); }, W = gate < 0 ? null : wayIn(p, C, 1.2, gate, mids);
    if (W) passage(W, 0.6, 3.4, GUESS, { mat: 'brick' });
    p.ring.forEach((a, i) => {
      const F = B.side(a, p.ring[(i + 1) % p.ring.length]);
      if (!p.sides[i] || F.L < 4) { B.flat(F, 'brick', 0, F.L, 0, eave, e); return; }
      const m = Math.max(1, Math.round(F.L / 4.4)), w = F.L / m, low = [], mid = Math.floor(m / 2);
      for (let k = 0; k < m; k++) if (i === gate && k === mid) { low.push({ s0: w * (k + 0.5) - 1.2, s1: w * (k + 0.5) + 1.2, h0: 0, h1: 3.4, r: 0.6, ...(W ? { fill: 'pass', walk: 1 } : { fill: 'boards' }) }); B.porch(F, w * (k + 0.5), 2.4, 3.4, e, 1.3); } else low.push({ s0: w * (k + 0.5) - 0.3, s1: w * (k + 0.5) + 0.3, h0: 2.9, h1: 3.7, r: 0.3, fill: 'dark' });
      B.band(F, 'brick', 0, n > 1 ? 4.8 : eave, low, e);
      if (n > 1) B.band(F, 'brick', 4.8, eave, low.map((h) => ({ ...h, s0: (h.s0 + h.s1) / 2 - 0.3, s1: (h.s0 + h.s1) / 2 + 0.3, h0: 7.1, h1: 7.9, r: 0.3, fill: 'dark' })), e);
      for (let k = 0; k <= m; k++) { const s = Math.min(F.L - 0.35, Math.max(0.35, w * k)); if (i === gate && Math.abs(s - w * (mid + 0.5)) < 2.6) continue; B.flat(F, 'brick', s - 0.32, s + 0.32, 0, eave - 0.5, e, 0.22); for (const [x, g] of [[s - 0.32, -1], [s + 0.32, 1]]) B.q('brick', [[...F.P(x, 0), 0], [...F.P(x, 0.22), 0], [...F.P(x, 0.22), eave - 0.5], [...F.P(x, 0), eave - 0.5]], [F.d[0] * g, F.d[1] * g, 0], [[0, 0], [0.2, 0], [0.2, eave], [0, eave]], e); }
    });
    if (C) { C.forEach((a, i) => { const F = B.side(C[(i + 1) % 4], a); B.front(F, { n, mat: 'brick', tone, seed, sure, eave, ground: 4.8, sparse: true, kind: 'court', pass: W?.j === i ? [{ s0: W.q0, s1: W.q1, h1: 3.4, r: 0.35 }] : [] }); }); paveCourt(C, p, sure); }
    B.roof(p.ring, { eave, e: [seed, 2, sure, 0], court: C, free: p.sides.map((x) => x > 0), gable: 'brick', tone, slope: 0.32 });
    note('horrea');
  }
  /** A rich family's house: low, round a court with columns and plants. */
  function domus(p) {
    const sure = p.sure === GUESS ? GUESS : LIKE, L = { ...look(p, sure) }, eave = 4.9, C = court(p, 5.6, 5.5), e = [L.seed, 0, sure, L.tone];
    // (Round its court runs a covered walk, 1.9 m deep; the way in from the street ends there.)
    const walkIn = C && shrinkOut(C, 1.9), In = inside(p, walkIn, sure), W = wayIn(p, walkIn, 0.85);
    if (W) { In.pl.taken.push(passage(W, 0.4, 2.9, GUESS)); life?.door(W.F, (W.s0 + W.s1) / 2, true, 0.85); }
    p.ring.forEach((a, i) => { const F = B.side(a, p.ring[(i + 1) % p.ring.length]); if (F.L < 0.05) return; if (p.sides[i]) B.front(F, { n: 1, ...L, sure, eave, rich: !W, kind: p.sides[i] >= 2.4 ? 'main' : 'lane', inside: In, pass: W?.i === i ? [{ s0: W.s0, s1: W.s1, h1: 2.9 }] : [] }); else B.flat(F, L.mat, 0, F.L, 0, eave, e); });
    if (!C) { B.roof(p.ring, { eave, e: [L.seed, 2, sure, 0], free: p.sides.map((x) => x > 0), gable: L.mat, tone: L.tone }); note('domus'); return; }
    B.shade(0.3, () => walkIn.forEach((a, i) => { const Q = B.side(walkIn[(i + 1) % 4], a); B.band(Q, 'plaster-in', 0, eave - 0.1, W?.j === i ? [{ s0: W.q0, s1: W.q1, h0: 0, h1: 2.9, r: 0.35, fill: 'pass', walk: 1 }] : [], [40, 1, sure, 0]); }));
    C.forEach((a, i) => { const F = B.side(C[(i + 1) % 4], a), m = Math.max(2, Math.round(F.L / 2.6)); for (let k = 0; k < m; k++) B.column(F.P((F.L * k) / m), 0, 3.6, 0.2, [L.seed, 2, sure, 0], 6); B.flat(F, 'plaster-out', 0, F.L, 3.6, eave + 0.02, e, 0.16); });
    B.fan(shrinkOut(C, 1.9), 0.03, 'floor', [L.seed, 2, sure, 0]); paveCourt(shrink(C, 0.35), p, sure, true);
    B.roof(p.ring, { eave, e: [L.seed, 2, sure, 0], court: C, free: p.sides.map((x) => x > 0), gable: L.mat, tone: L.tone });
    note('domus');
  }
  const shrinkOut = (r, d) => { const n = r.length; return r.map((p, i) => { const a = B.side(r[(i + n - 1) % n], p), b = B.side(p, r[(i + 1) % n]); return [p[0] + (a.n[0] + b.n[0]) * d, p[1] + (a.n[1] + b.n[1]) * d]; }); };
  /** Baths: tall halls of brick with rows of big round-headed windows, one hall higher than the rest. */
  function baths(p, eave = 8.6) {
    const seed = seedOf(p.at, 32), tone = 90 + Math.floor(at(p.at, 33) * 90), sure = LIKE, e = [seed, 0, sure, tone], big = p.box.W > 11 && p.area > 160;
    p.ring.forEach((a, i) => {
      const F = B.side(a, p.ring[(i + 1) % p.ring.length]);
      if (!p.sides[i] || F.L < 5) { B.flat(F, 'brick', 0, F.L, 0, eave, e); return; }
      const m = Math.max(1, Math.round(F.L / 5.4)), w = F.L / m, l = [];
      for (let k = 0; k < m; k++) l.push({ s0: w * (k + 0.5) - 1.1, s1: w * (k + 0.5) + 1.1, h0: 3.2, h1: 6.9, r: 0.55, fill: 'dark' });
      B.band(F, 'brick', 0, eave, l, e);
      for (const o of l) B.archHead(F, 'brick', o.s0, o.s1, 5.8, e, 0.01);
      B.ledge(F, 'brick', 0, F.L, eave - 0.45, eave - 0.15, 0.18, e);
    });
    const h = B.roof(p.ring, { eave, e: [seed, 2, sure, 0], free: p.sides.map((x) => x > 0), gable: 'brick', tone, slope: 0.26, most: 2.6 });
    if (big && at(p.at, 40) < 0.6) {
      const { c, u, v, L, W } = p.box, a = L * 0.24, b = W * 0.27, r = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y]);
      if (r.every((x) => inRing(x, shut(p.ring)))) { const top = eave + 4.2; r.forEach((x, i) => { const F = B.side(x, r[(i + 1) % 4]), l = []; for (let k = 0, m = Math.max(1, Math.round(F.L / 4)); k < m; k++) l.push({ s0: (F.L * (k + 0.5)) / m - 0.9, s1: (F.L * (k + 0.5)) / m + 0.9, h0: eave + 2, h1: eave + 3.5, r: 0.4, fill: 'dark' }); B.band(F, 'brick', eave - 1, top, l, e); }); B.roof(r, { eave: top, e: [seed, 2, sure, 0], slope: 0.3 }); }
    }
    void h; note('baths');
  }
  /** Open ground behind a wall: trees, a few rows of green. */
  function garden(p) {
    const e = [seedOf(p.at), 0, p.sure, 120], g = [e[0], 2, p.sure, 0];
    B.fan(p.ring, 0.02, 'garden', g);
    p.ring.forEach((a, i) => { const F = B.side(a, p.ring[(i + 1) % p.ring.length]); if (F.L < 0.4) return; B.flat(F, 'brick', 0, F.L, 0, 2.3, e); B.level(F, 'brick', 0, F.L, -0.4, 0, 2.3, e); B.q('brick', [[...F.P(0, -0.4), 0], [...F.P(F.L, -0.4), 0], [...F.P(F.L, -0.4), 2.3], [...F.P(0, -0.4), 2.3]], [-F.n[0], -F.n[1], 0], [[0, 0], [F.L, 0], [F.L, 2.3], [0, 2.3]], e); });
    const { c, u, v, L, W } = p.box, inner = shut(shrink(p.ring, 2.6)), kind = at(p.at, 41) < 0.25 ? 'cypress' : 'fruit';
    if (inner.length > 3) for (let x = -L / 2 + 3; x < L / 2; x += 6) for (let y = -W / 2 + 3; y < W / 2; y += 6) { const q = [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y], j = [q[0] + 2.4 * (at(q, 42) - 0.5), q[1] + 2.4 * (at(q, 43) - 0.5)]; if (inRing(j, inner) && at(q, 44) < 0.62) B.tree(j, kind, p.sure); }
    note('garden');
  }
  /** One small room under its own roof, or a fountain's basin. */
  function room(p, eave = 4.6) {
    const seed = seedOf(p.at, 32), tone = 80 + Math.floor(at(p.at, 33) * 120), sure = p.sure === GUESS ? GUESS : LIKE;
    let door = -1, best = 0; p.sides.forEach((x, i) => { const L = Math.hypot(p.ring[(i + 1) % p.ring.length][0] - p.ring[i][0], p.ring[(i + 1) % p.ring.length][1] - p.ring[i][1]); if (x && L > 2.4 && x + 5 / L > best) { best = x + 5 / L; door = i; } });
    p.ring.forEach((a, i) => { const F = B.side(a, p.ring[(i + 1) % p.ring.length]); B.band(F, 'brick', 0, eave, i === door ? [{ s0: F.L / 2 - 0.8, s1: F.L / 2 + 0.8, h0: 0, h1: 2.8, r: 0.4, fill: 'boards' }] : [], [seed, 0, sure, tone]); });
    B.roof(p.ring, { eave, e: [seed, 2, sure, 0], free: p.sides.map((x) => x > 0), gable: 'brick', tone });
    note('room');
  }

  for (const p of plots) {
    M.at(...p.at); p.seed = seedOf(p.at); p.sides = sides(p.ring);
    const w = Math.max(0, ...p.sides), kind = p.of ? kindOf(p.of.name ?? '', p.of.building, p.of.site) : '', r = at(p.at, 1), small = p.box.W < 4.6 || p.area < 42;
    p.kind = kind;
    // (The bakery's block on the Via dei Molini: its mills stood in long rooms, so it has no court here.)
    if (inRing([60, 118], shut(p.ring))) { insula(p, 3, { court: null }); continue; }
    if (p.tomb || (!p.inside && p.of && kind === 'lot')) { room(p, 3.2 + 1.6 * r); continue; } // tombs by the roads
    if (p.of) {
      const n = STOREYS[p.of.id];
      if (n) insula(p, n);
      else if (kind === 'baths') baths(p, 7.4 + (p.of.area > 900 ? 1.6 : 0));
      else if (kind === 'horrea') horrea(p);
      else if (kind === 'domus') (p.box.W > 15 ? domus : (q) => insula(q, 2))(p);
      else if (kind === 'mithraeum' || kind === 'temple' || kind === 'fountain' || kind === 'tomb' || small) room(p, kind === 'mithraeum' ? 4.2 : 5);
      else if (kind === 'guild') insula(p, 2);
      else insula(p, w >= 3 ? 4 : 3);
      continue;
    }
    if (small) { if (p.box.W < 2.6 || !w) { B.fan(p.ring, 0.02, 'sidewalk', [p.seed, 2, p.sure, 0]); note('strip'); } else if (r < 0.7) room(p, 3.4 + 1.6 * r); else { B.fan(p.ring, 0.02, 'garden', [p.seed, 2, p.sure, 0]); note('strip'); } continue; }
    if (p.sure === 2) { insula(p, w >= 4.5 ? (r < 0.65 ? 4 : 3) : w >= 2.4 ? (r < 0.3 ? 4 : r < 0.85 ? 3 : 2) : r < 0.55 ? 3 : 2); continue; }
    if (!w) { garden(p); continue; }
    if (byRiver(p.at) && r < 0.62 && p.area > 180) { horrea(p, r < 0.2 ? 1 : 2); continue; }
    const middleTown = Math.hypot(p.at[0], p.at[1] * 1.2) < 330;
    if (w >= 4.5 || (middleTown && w >= 2.2)) insula(p, w >= 4.5 ? (r < 0.5 ? 4 : 3) : r < 0.18 ? 4 : r < 0.7 ? 3 : 2);
    else if (r < 0.13) garden(p);
    else if (r < 0.34 && p.box.W > 15.5) domus(p);
    else if (r < 0.42) horrea(p, 1);
    else insula(p, r < 0.72 ? 2 : r < 0.95 ? 3 : 1);
  }
  void ringArea; void box;
  return { count, houses };
}
