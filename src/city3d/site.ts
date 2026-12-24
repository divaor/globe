// The shape of the land around the 3D city and its colours far off, in metres east (x) and south (z) of the crossroads;
// heights above the street. Plain numbers, nothing imported: the app draws the land from it (scenery.ts), and
// scripts/data/city3d/land.mjs, which lays out the fields and the trees, reads the same coast and slopes.
// Round the town, AD 79's shore, cliff, dunes, lagoon and river are traced (Phase 4) from figure 8a of Aiello and others,
// "Marine Environments in Front of the Ancient City of Pompeii (Southern Italy) at 79 CE", Land 2024, 13(8), 1198 (CC BY 4.0,
// https://doi.org/10.3390/land13081198), laid on the town wall as OpenStreetMap has it (they agree to 9 m); the heights are
// from its cross-sections. Further off, and today's, all is sketched by hand from a map: enough to see where one is.
export type P2 = [number, number];
export type Epoch = 'then' | 'now';

export function inRing(p: P2, r: P2[]) {
  let inside = false;
  const n = r.length, x = p[0], y = p[1];
  for (let i = 0, xj = r[n - 1][0], yj = r[n - 1][1]; i < n; i++) {
    const q = r[i], xi = q[0], yi = q[1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    xj = xi; yj = yi;
  }
  return inside;
}
export function edgeDist(p: P2, r: P2[]) {
  let best = Infinity;
  const px = p[0], py = p[1];
  for (let i = 1, ax = r[0][0], ay = r[0][1]; i < r.length; i++) {
    const b = r[i], bx = b[0], by = b[1], dx = bx - ax, dy = by - ay, qx = px - ax, qy = py - ay, u = qx * dx + qy * dy, L2 = dx * dx + dy * dy;
    const t = u <= 0 ? 0 : u >= L2 ? 1 : u / L2, ex = qx - t * dx, ey = qy - t * dy, d = ex * ex + ey * ey;
    if (d < best) best = d;
    ax = bx; ay = by;
  }
  return Math.sqrt(best);
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wobble = (x: number, z: number) => Math.sin(x / 1700 + Math.sin(z / 2300) * 2) * 0.5 + Math.sin(z / 1300 - x / 3100) * 0.3 + Math.sin((x + z) / 700) * 0.2;

/** Chance by place: the same number, from 0 to 1, for the same two whole numbers and seed. */
export function chance(i: number, j: number, seed = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 2147483647 - 44357);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Soft blotches about 1 across, 0 to 1. */
export function blotch(x: number, y: number, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (chance(i, j, seed) * (1 - u) + chance(i + 1, j, seed) * u) * (1 - v) + (chance(i, j + 1, seed) * (1 - u) + chance(i + 1, j + 1, seed) * u) * v;
}
export const blotches = (x: number, y: number, seed = 0) => blotch(x, y, seed) * 0.55 + blotch(x * 2.1, y * 2.1, seed + 1) * 0.3 + blotch(x * 4.3, y * 4.3, seed + 2) * 0.15;

/** The gullies the rain cuts down a mountain's sides: 0 on the ridges between them, 1 along their beds. */
function gully(dx: number, dz: number) {
  const a = Math.atan2(dx, dz), r = Math.hypot(dx, dz), w = a + 0.12 * Math.sin(r / 700) + 0.05 * Math.sin(r / 260 + a * 5);
  const one = (n: number, k: number) => 1 - Math.abs(Math.sin(w * n + k + 0.8 * Math.sin(a * 3 + k)));
  return Math.pow(one(13, 0.4), 2) * 0.6 + Math.pow(one(29, 1.7), 2) * 0.4;
}

/** The sea's level under the crossroads (m): 14 m in AD 79, 17 m today, for the land has risen some 3 m since. The town itself
 * is drawn level, though its streets fall by some 30 m from north to south: the cliff below it stands for all of that. */
export const SEA: Record<Epoch, number> = { then: -14, now: -17 };

/** A line, open or (`ring`) closed, and how far a place is from it: `far` for whatever is further than that. */
class Line {
  readonly at: P2[];
  private readonly box: [number, number, number, number];
  constructor(at: P2[]) {
    this.at = at;
    const xs = at.map((p) => p[0]), zs = at.map((p) => p[1]);
    this.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }
  /** How far along the line the place on it nearest to a point is, from its second corner on (less than 0 before that). */
  along(x: number, z: number) {
    let best = Infinity, at = 0, s = -Math.hypot(this.at[1][0] - this.at[0][0], this.at[1][1] - this.at[0][1]);
    for (let i = 1; i < this.at.length; i++) {
      const [ax, az] = this.at[i - 1], [bx, bz] = this.at[i], L = Math.hypot(bx - ax, bz - az), t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L))), d = Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
      if (d < best) { best = d; at = s + t * L; }
      s += L;
    }
    return at;
  }
  near(x: number, z: number, far: number) { const b = this.box; return x > b[0] - far && x < b[1] + far && z > b[2] - far && z < b[3] + far; }
  dist(x: number, z: number, far: number) { return this.near(x, z, far) ? Math.min(far, edgeDist([x, z], this.at)) : far; }
  /** The same, less than 0 inside the ring. */
  out(x: number, z: number, far: number) { const d = this.dist(x, z, far); return d < far || this.near(x, z, 0) ? (inRing([x, z], this.at) ? -d : d) : far; }
}
const ring = (l: P2[]) => new Line([...l, l[0]]);
/** A traced line's corners rounded, 14 m at most from each, twice over: the map has a point only every 50 m or so. */
function round(l: P2[], closed = false): P2[] {
  for (let k = 0; k < 2; k++) {
    const out: P2[] = closed ? [] : [l[0]];
    for (let i = closed ? 0 : 1; i < l.length - (closed ? 0 : 1); i++) {
      const b = l[i];
      for (const a of [l[(i - 1 + l.length) % l.length], l[(i + 1) % l.length]]) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]), t = Math.min(0.27, (k ? 6 : 14) / d); out.push([b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]); }
    }
    if (!closed) out.push(l[l.length - 1]);
    l = out;
  }
  return l;
}

/** AD 79's shore from the hills of Oplontis to the mouth of the Sarno and on to Stabiae. */
const SHORE: P2[] = [[-5200, -2100], [-3700, -1150], [-3050, -640], [-2200, -440], [-1620, -250], [-1260, 10], [-1125, 194], [-1089, 262], [-1032, 322], [-986, 380], [-925, 429], [-881, 490], [-895, 560], [-932, 633], [-947, 705], [-899, 771],
  [-840, 821], [-773, 864], [-709, 905], [-637, 933], [-620, 989], [-627, 1062], [-594, 1128], [-546, 1189], [-498, 1249], [-504, 1328], [-514, 1400], [-480, 1463], [-409, 1495], [-343, 1535], [-291, 1593], [-249, 1654], [-210, 1728],
  [-140, 1900], [-85, 2080], [-55, 2260], [-20, 2420], [60, 2700], [170, 3150], [230, 3560], [120, 4200]];
/** Today's, a kilometre and more further out. */
const SHORE_NOW: P2[] = [[-4300, -900], [-2900, 450], [-1800, 1930], [-1380, 2385], [-900, 3450], [-690, 4300]];
/** The foot of the hill of old lava the town stands on: the cliff the sea cut some thousands of years before, from the north-west
 * round the town's south side to the spur of Sant'Abbondio; then the hill's gentle side, back north. (By the villas of the
 * Mysteries and of Diomedes, which stand on its edge, it is set up to 60 m further out than traced.) */
const CLIFF: P2[] = [[-1118, -1362], [-1033, -894], [-990, -660], [-958, -510], [-945, -455], [-925, -400], [-880, -345], [-845, -285], [-800, -240], [-690, -212], [-612, -194], [-554, -145], [-498, -80], [-470, -14], [-455, 61], [-451, 127], [-455, 164],
  [-441, 202], [-427, 225], [-376, 225], [-301, 234], [-235, 241], [-216, 220], [-179, 196], [-151, 178], [-104, 178], [-57, 175], [9, 201], [37, 215], [74, 196], [93, 154], [111, 102], [140, 74], [200, 99], [290, 99], [364, 116], [449, 149], [488, 191],
  [494, 247], [458, 294], [463, 317], [515, 317], [608, 284], [674, 303], [730, 350], [770, 382], [768, 462], [759, 556], [764, 649], [782, 715], [825, 748], [918, 762], [1040, 771], [1115, 761], [1171, 733], [1194, 686]];
const FLANK: P2[] = [[1194, 686], [1090, 527], [974, 335], [897, 131], [767, -87], [747, -177], [793, -254], [982, -382], [1800, -900], [2600, -2600]];
/** The lagoon behind the dunes (its north side, along the quay, drawn 8 m further in, under the quay's paving), the marshes. */
const LAGOON: P2[] = [[-572, 366], [-609, 455], [-553, 567], [-515, 642], [-478, 684], [-422, 698], [-375, 726], [-328, 726], [-272, 688], [-216, 646], [-159, 627], [-113, 627], [-56, 651], [0, 697], [56, 730], [103, 735], [150, 711], [183, 678], [197, 594], [239, 589], [239, 528],
  [212, 490], [178, 478], [-124, 478], [-124, 437], [-300, 437], [-300, 614], [-431, 614], [-436, 501], [-464, 473], [-516, 473], [-530, 455]];
const MARSHES: P2[][] = [
  [[-271, 1091], [-234, 1026], [-159, 1016], [-93, 969], [-65, 913], [-9, 904], [75, 922], [89, 960], [47, 1016], [5, 1063], [1, 1128], [-46, 1213], [-130, 1236], [-196, 1213], [-248, 1166]],
  [[150, 1063], [235, 988], [328, 941], [422, 884], [562, 809], [703, 846], [797, 912], [853, 977], [834, 987], [750, 940], [656, 893], [562, 903], [460, 978], [450, 1062], [404, 1128], [319, 1165], [235, 1137]],
  [[708, 1380], [741, 1287], [816, 1240], [985, 1225], [1116, 1239], [1200, 1286], [1238, 1337], [1205, 1403], [1154, 1455], [1079, 1502], [1013, 1506], [929, 1488], [873, 1507], [807, 1530], [760, 1502], [732, 1437]],
];
/** The Sarno, down to its mouth, and the way in from the sea to the lagoon, through the gap in the dunes; half as wide as (m). */
const SARNO: P2[] = [[3400, 760], [2800, 930], [2300, 860], [1900, 1010], [1700, 1090], [1575, 1126], [1500, 1154], [1444, 1070], [1415, 967], [1359, 939], [1303, 920], [1228, 864], [1115, 827], [1022, 836], [890, 846], [778, 827], [703, 795], [609, 776], [553, 786], [478, 818],
  [375, 866], [272, 917], [188, 959], [141, 1016], [113, 1091], [90, 1166], [71, 1260], [71, 1353], [81, 1447], [81, 1522], [104, 1587], [161, 1662], [208, 1747], [236, 1930], [205, 2120], [110, 2260], [-50, 2330], [-140, 2350]];
const INLET: P2[] = [[-700, 945], [-637, 935], [-571, 931], [-459, 928], [-375, 914], [-309, 876], [-272, 801], [-258, 688]];
const SARNO_HALF = 17, INLET_HALF = 15;
/** How high the ground behind the quay lies over the water (m). */
export const QUAY = 1.35;
/** The river today: a straight canal since the 1860s. */
const SARNO_NOW: P2[] = [[3400, 640], [1575, 1001], [1465, 1027], [692, 1182], [100, 1298], [-492, 1402], [-646, 1479], [-762, 1607], [-826, 1786], [-1000, 2200], [-1420, 2420]];
/** The tops of the dunes: the Bottaro ridge on both sides of the gap, and Messigno's; how high over the plain, how broad (m). */
const DUNES: [P2[], number, number][] = [
  [[[-1500, -90], [-1116, 40], [-910, 193], [-769, 418], [-684, 605], [-637, 727], [-600, 810]], 2.4, 150],
  [[[-560, 1030], [-496, 1110], [-421, 1213], [-346, 1335], [-271, 1429], [-233, 1541], [-170, 1700], [-60, 1900], [0, 2150]], 2.4, 95],
  [[[-55, 1410], [-46, 1541]], 1.2, 60],
  [[[461, 1756], [638, 1493], [807, 1661], [1079, 1614], [1229, 1445], [1313, 1314], [1397, 1585], [1454, 1900]], 1.8, 130],
];
/** The roads whose lines are known: from the Marina Gate to the sea, from the Stabiae Gate to the river, the road of tombs from
 * the Herculaneum Gate (as OpenStreetMap has it to the Villa of Diomedes, from there on to Oplontis only likely) and the one that
 * leaves it for the Villa of the Mysteries and Vesuvius (Via Superior; likely beyond the villa); and one that is only likely, from
 * below the Marina Gate to the quay. How steep some of them go down the hill (m a metre), and how far on they begin to (`level`). */
export const ROADS: { id: string; line: P2[]; fall?: number; level?: number; sure: number }[] = [
  { id: 'marina', line: [[-424, 157], [-440, 161], [-520, 186], [-720, 253], [-1004, 347]], fall: 0.115, sure: 1 },
  { id: 'stabiae', line: [[156, 176], [160, 192], [236, 262], [284, 392], [340, 540], [438, 806]], fall: 0.072, sure: 1 },
  { id: 'tombs', line: [[-589.4, -207.5], [-602.1, -213.3], [-619.3, -217.4], [-669.9, -238.2], [-685.5, -245.4], [-735.9, -266.6], [-780.5, -286.2], [-818.6, -302.7], [-880, -326], [-950, -350], [-1040, -376], [-1200, -455], [-1500, -640], [-1900, -790], [-2400, -900], [-3000, -960]], fall: 0.085, level: 236, sure: 1 },
  { id: 'superior', line: [[-689, -248.5], [-716, -273], [-745, -300], [-780, -334], [-815, -371], [-845, -404], [-866.5, -431], [-880, -446.5], [-907, -482], [-932, -545], [-955, -700], [-1010, -860], [-1130, -1010], [-1350, -1200], [-1700, -1500]], sure: 1 },
  { id: 'quay', line: [[-566, 201], [-520, 278], [-420, 372], [-310, 426], [-150, 426], [-128, 468], [180, 468], [308, 456]], sure: 3 },
];
/** The villas outside the walls that were dug (Phase 4, step 3): where each one's own plan begins (x east, y north) and which
 * way it runs (radians from east): a along it, b across it to the left. As OpenStreetMap has their walls. */
export const VILLAS = {
  misteri: { at: [-906.71, 388.46] as P2, turn: (27.9 * Math.PI) / 180 }, diomede: { at: [-827.8, 229.4] as P2, turn: (25.8 * Math.PI) / 180 }, regina: { at: [-1418.6, 1261.2] as P2, turn: (25 * Math.PI) / 180 },
  cicero: { at: [-620.9, 213.5] as P2, turn: (157.5 * Math.PI) / 180 },
};
/** A place (x east, z south) in a villa's own plan. */
export const inVilla = (v: keyof typeof VILLAS, x: number, z: number): P2 => { const { at, turn } = VILLAS[v], c = Math.cos(turn), s = Math.sin(turn), dx = x - at[0], dy = -z - at[1]; return [dx * c + dy * s, -dx * s + dy * c]; };
/** The ground laid level under them, one after the other: from a, from b, to a, to b in the villa's plan, how high, and over how
 * many metres it goes back to the hill as it is. The Villas of Diomedes and of the Mysteries stand on the hill's edge, with
 * gardens and terraces below; the farm lies in the pit it was dug out of today. (The last: the villa they call Cicero's.) */
export const PADS: { of: keyof typeof VILLAS; box: [number, number, number, number]; h: number; soft: number; now?: { h: number; soft: number } }[] = [
  { of: 'diomede', box: [44, -14, 82, 50], h: -0.25, soft: 12 }, { of: 'diomede', box: [-15, -5, 37, 35], h: -4.4, soft: 8 },
  { of: 'misteri', box: [-24, -24, 1, 44], h: -4.4, soft: 12 }, { of: 'misteri', box: [-24, -24, 17, -2], h: -4.4, soft: 12 },
  { of: 'misteri', box: [2, 1, 62, 48], h: -0.25, soft: 4.5 }, { of: 'misteri', box: [22, -10, 62, 20], h: -0.25, soft: 4.5 },
  { of: 'regina', box: [-9, -13, 36, 32], h: -8.15, soft: 14, now: { h: -15, soft: 9 } },
  { of: 'cicero', box: [-18, -3, 88, 44], h: -0.25, soft: 12 },
];
/** How far a place is from the edge of a pad: less than 0 on it. */
const offPad = ({ of, box }: (typeof PADS)[number], x: number, z: number) => { const [a, b] = inVilla(of, x, z), u = Math.max(box[0] - a, a - box[2]), v = Math.max(box[1] - b, b - box[3]); return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); };

const TRACED = {
  cliff: new Line(CLIFF), flank: new Line(FLANK), hill: ring([...CLIFF, ...FLANK, [-1500, -2600]]), lagoon: ring(round(LAGOON, true)), marshes: MARSHES.map((m) => ring(round(m, true))), sarno: new Line(round(SARNO)), inlet: new Line(round(INLET)),
  sarnoNow: new Line(round(SARNO_NOW)), dunes: DUNES.map(([l, h, w]) => ({ line: new Line(l), h, w })), roads: ROADS.map((r) => ({ ...r, line: new Line(r.line) })),
};

/** The traced lines and areas themselves, for the cards (scripts/data/city3d/pompeii/port-texts.mjs). */
export const AREAS = { lagoon: LAGOON, marshes: MARSHES, sarno: SARNO, shore: SHORE.slice(3, -5) };

/** The land around Pompeii: Vesuvius to the north-west, about 9 km away (one broad peak before AD 79, as the painting
 * of Bacchus in the House of the Centenary shows it; today Monte Somma's ridge and the newer cone inside it), the
 * Lattari mountains to the south and the Bay of Naples to the west, nearer the town then than now. `ring`: the town
 * wall's, x east, z south; `half`: half the side of the modelled part, where there is no wall. */
export function pompeii(epoch: Epoch, half: number, ring?: P2[]) {
  const then = epoch === 'then', sea = SEA[epoch];
  // The coast, south-east round the bay: Torre del Greco, Torre Annunziata, the shore by the town, Castellammare, Vico
  // Equense, Sorrento, round the peninsula, the Amalfi coast.
  const land: P2[] = [[-40000, -40000], [-40000, -12000], [-20000, -11000], [-10000, -4400], ...round(then ? SHORE : SHORE_NOW), [-700, 5500],
    [-4000, 9500], [-10000, 13300], [-20000, 14800], [-19000, 17200], [-6000, 19300], [10000, 18800], [40000, 17000], [40000, -40000], [-40000, -40000]];
  const wall = ring && new Line(ring);
  const cone = (x: number, z: number, cx: number, cz: number, R: number, H: number, p: number) => { const r = Math.hypot(x - cx, z - cz); return r < R ? H * Math.pow(1 - r / R, p) : 0; };
  /** How far in from the sea (negative: out in it). */
  const shore = (x: number, z: number) => (inRing([x, z], land) ? 1 : -1) * edgeDist([x, z], land);
  const mountain = (x: number, z: number): number => {
    if (then) {
      // One broad mountain with a flattish, ash-grey top (as Strabo described it), its sides cut by gullies.
      const dx = x + 4900, dz = z + 8300, r = Math.hypot(dx, dz);
      const v = Math.min(cone(x, z, -4900, -8300, 6400, 1750, 1.3), 1580) * (1 + 0.05 * Math.sin(Math.atan2(dx, dz) * 9) * smooth(0, 5000, r));
      return v - 75 * gully(dx, dz) * smooth(60, 420, v) * smooth(300, 1500, r);
    }
    const base = cone(x, z, -5000, -8200, 6400, 720, 1.3);
    const r1 = Math.hypot(x + 5220, z + 7930);
    let gc = cone(x, z, -5220, -7930, 2300, 1281, 0.95);
    if (r1 < 320) gc -= 160 * (1 - r1 / 320);
    // Monte Somma: the old rim, an arc round the north side of the new cone.
    const dx = x + 5000, dz = z + 8200, r2 = Math.hypot(dx, dz), bearing = Math.abs(Math.atan2(dx, -dz)) * (180 / Math.PI);
    const somma = 1132 * Math.exp(-(((r2 - 2350) / 650) ** 2)) * smooth(118, 78, bearing) * (1 + 0.06 * Math.sin(r2 / 90 + bearing / 7));
    const v = Math.max(base, gc, somma), cut = gully(dx, dz);
    return v - (gc >= v ? 18 : 60) * cut * smooth(60, 380, v) * smooth(330, 1100, r1);
  };
  const { cliff, flank, hill, lagoon, marshes, sarno, inlet, sarnoNow, dunes, roads } = TRACED;
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  /** How far a place is from the edge of a river, the lagoon, a marsh or the way in (m; less than 0 in it), as far as `far`. */
  const fresh = (x: number, z: number, far = 60) => (then
    ? Math.min(sarno.dist(x, z, far + SARNO_HALF) - SARNO_HALF, inlet.dist(x, z, far + INLET_HALF) - INLET_HALF, lagoon.out(x, z, far), ...marshes.map((m) => m.out(x, z, far)))
    : sarnoNow.dist(x, z, far + 13) - 13);
  /** The share of a dune at a place, 0 to 1. */
  const dune = (x: number, z: number) => (then ? dunes.reduce((s, d) => Math.max(s, smooth(d.w, 0, d.line.dist(x, z, d.w))), 0) : 0);
  /** How wet the ground is, 0 to 1: the marshes, and the river's and the lagoon's low banks (not the quay's). */
  const marsh = (x: number, z: number) => {
    if (!then) return 0;
    let w = 0;
    for (const m of marshes) w = Math.max(w, smooth(26, -4, m.out(x, z, 30)));
    if (z > 560 || x < -440 || x > 215) w = Math.max(w, smooth(22, 0, lagoon.out(x, z, 30)));
    return Math.max(w, 0.8 * smooth(SARNO_HALF + 13, SARNO_HALF, sarno.dist(x, z, 40)));
  };
  /** The plain below the hill: a beach, dunes, low ground by the river, rising inland. */
  const plain = (x: number, z: number, s: number, r: number) => {
    let h = sea + 8 + Math.max(-4.5, 14 * wobble(x, z) * smooth(1500, 4500, r));
    if (!then) {
      // Today it lies under the ash of AD 79 and all that came after, 5 m of them; higher against the hill.
      h = Math.min(h, sea + 5.6 + Math.max(0, s - 600) / 420 + 5 * smooth(420, 20, cliff.dist(x, z, 420)), sea + s * 0.05);
      const d = sarnoNow.dist(x, z, 40);
      return d < 40 ? Math.min(h, d < 13 ? sea - 1.6 + 1.6 * (d / 13) ** 2 : sea + (d - 13) * 0.42) : h;
    }
    h = Math.min(h, sea + 2.2 + Math.max(0, s - 200) / 250, sea + 2.1 + Math.max(0, sarno.dist(x, z, 1200) - 260) / 130);
    // Damp ground below the cliff, where the drawings have a ditch.
    if (x > -480 && x < 640 && z > 150) { const d = cliff.dist(x, z, 75); h -= 1.3 * smooth(-480, -420, x) * smooth(640, 580, x) * smooth(8, 17, d) * smooth(72, 44, d); }
    h = Math.min(h, sea + s * 0.052);
    const up = dune(x, z);
    if (up) for (const d of dunes) { const k = smooth(d.w, 0, d.line.dist(x, z, d.w)); if (k === up) h += k * d.h * (0.75 + 0.5 * blotch(x / 38, z / 38, 71)) * smooth(0, 45, s); }
    const w = lagoon.out(x, z, 90);
    if (w < 90) {
      const bank = w < 0 ? sea - 0.2 - Math.min(1.9, -w * 0.13) : Math.min(h, sea + 0.05 + w * 0.05);
      // The quay's level ground, and its deep water.
      const quay = smooth(-360, -302, x) * smooth(275, 214, x) * smooth(318, 345, z) * (x < -302 ? smooth(485, 425, z) : x > 214 ? smooth(535, 475, z) : z < (x < -126 ? 440 : 482) ? 1 : 0);
      h = mix(bank, w < 0 ? sea - 0.2 - Math.min(1.9, -w * 0.5) : mix(sea + QUAY, h, smooth(48, 90, w)), quay);
    }
    for (const m of marshes) { const d = m.out(x, z, 70); if (d < 70) h = d < 0 ? Math.min(h, sea - 0.3 + 0.62 * blotches(x / 24, z / 24, 73)) : Math.min(h, sea + 0.12 + d * 0.03); }
    for (const [line, half] of [[sarno, SARNO_HALF], [inlet, INLET_HALF]] as const) { const d = line.dist(x, z, half + 22); if (d < half + 22) h = Math.min(h, d < half ? sea - 2.1 * (1 - (d / half) ** 2) : sea + (d - half) * 0.1 + 0.02); }
    return h;
  };
  /** How much of the hill is under a place: 1 on it, 0 below its cliff; and the slope's middle, for its colours. */
  const upHill = (x: number, z: number) => {
    const inside = hill.near(x, z, 0) && inRing([x, z], hill.at);
    let k = inside ? 1 : 0;
    if (!inside) {
      // (The cliff's line is worn, not cut with a knife.)
      const c = Math.max(0, cliff.dist(x, z, 700) + 7 * (blotches(x / 19, z / 19, 75) - 0.62)), f = flank.dist(x, z, 700);
      const width = 9 + 210 * smooth(-470, -1300, z) + 260 * smooth(0.25, 0.9, c / (c + f + 1e-6));
      k = smooth(width, 0, c < f ? c : f);
    }
    // (The town's own ground reaches a little past its wall, all round.)
    return wall ? Math.max(k, smooth(15, 5, wall.dist(x, z, 24)), k < 1 && inRing([x, z], ring!) ? 1 : 0) : k;
  };
  const height = (x: number, z: number): number => {
    const p: P2 = [x, z], s = shore(x, z);
    if (s < 0) return sea - 0.05 - Math.min(40, -s / 30);
    const r = Math.hypot(x, z);
    const low = plain(x, z, s, r);
    let h = low;
    if (r < 3400) {
      const k = upHill(x, z);
      if (k > 0) {
        // The hill's top: level round the town, up towards Vesuvius, down along the spur of Sant'Abbondio.
        const top = -0.25 + 0.011 * Math.max(0, Math.min(1400, -z - 500)) - 6.5 * smooth(180, 760, z) * smooth(420, 640, x) - 3 * smooth(700, 1500, x);
        h = mix(h, Math.max(top, h), k);
      }
      // Around the modelled part of the town the land comes up to the street, so the model sits in it, not on a plinth:
      // round the whole town up to the foot of its wall (v0.83.0), and inside it just below the town's floors.
      if (ring && k === 1 && inRing(p, ring)) return -0.6;
      if (!ring) h += (-0.25 - h) * smooth(half * 1.45 + 260, half * 1.45 + 40, r);
      if (then) for (const w of roads) {
        const d = w.line.dist(x, z, 26);
        if (d >= 26) continue;
        // Down the hill on a bank of its own, as steep as it is let; else as the ground lies, a little smoothed.
        const y = w.fall ? Math.max(low, -0.3 - w.fall * Math.max(0, w.line.along(x, z) - 2 - (w.level ?? 0))) : h;
        const beach = Math.min(y, sea + 0.25 + s * 0.052);
        h = mix(h, beach, smooth(4.4 + 1.7 * Math.abs(beach - h), 4.2, d));
      }
      if (x < -560 && z < -120) for (const p of PADS) {
        const { h: y, soft } = (!then && p.now) || p, d = offPad(p, x, z);
        if (d < soft) h = mix(h, y, smooth(soft, 0, d));
      }
    }
    // The Lattari mountains, from Monte Faito west along the Sorrento peninsula.
    const zc = 9200 - 0.4 * x;
    const ridge = 1200 * Math.exp(-(((z - zc) / 2600) ** 2)) * (0.78 + 0.16 * Math.sin(x / 2100) + 0.08 * Math.sin(x / 760)) * smooth(-23000, -15000, x) * smooth(16000, 7000, x);
    const folds = ridge > 40 ? 130 * Math.pow(1 - Math.abs(Math.sin(x / 640 + 0.7 * Math.sin(z / 1500) + 0.4 * Math.sin(x / 210))), 2) * smooth(40, 500, ridge) : 0;
    return Math.max(h, mountain(x, z) - 20, ridge - folds - 20);
  };
  /** Whether the ground turns sharply within so many metres of a place: a cliff, a bank, the shore, a dune, a road's bank. */
  const sharp = (x: number, z: number, near: number): boolean => {
    if (Math.abs(x) > 2600 || Math.abs(z) > 2600) return false;
    if (z > -900 && (cliff.dist(x, z, near + 14) < near + 14 || (wall && wall.dist(x, z, near + 14) < near + 14))) return true;
    if (x < -540 && z < -100 && PADS.some((p) => Math.abs(offPad(p, x, z)) < near + p.soft)) return true;
    // (Less so far from the town: the river's banks there are seen from the air alone.)
    const f = Math.abs(fresh(x, z, near + 12));
    if (f < near + (Math.hypot(x, z) < 1500 ? 9 : 2)) return true;
    return then && z > -480 && z < 1900 && (Math.abs(shore(x, z)) < near + 9 || roads.some((r) => !!r.fall && r.line.dist(x, z, near + 12) < near + 12));
  };
  /** The colour of the land where the map of the fields (land.mjs) doesn't reach: sRGB, 0 to 1. */
  const colour = (x: number, z: number, y: number): [number, number, number] => {
    if (y < sea - 0.5) return [0.2, 0.3, 0.32];
    const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v * (1 - t) + b[i] * t) as [number, number, number];
    const n = blotches(x / 260, z / 260, 5), wide = blotches(x / 1500, z / 1500, 9);
    let c = epoch === 'then'
      ? mix([0.44, 0.46, 0.27], [0.56, 0.52, 0.35], n) // fields, vineyards and orchards
      : mix([0.46, 0.48, 0.36], [0.6, 0.57, 0.5], n); // towns among the fields
    c = mix(c, [0.36, 0.41, 0.22], 0.35 * smooth(0.45, 0.7, wide));
    // Up the mountains: woods and scrub, darker and thicker in the gullies and in patches.
    const wood = smooth(0.38, 0.62, blotches(x / 420, z / 420, 21));
    c = mix(c, mix([0.33, 0.38, 0.21], [0.2, 0.27, 0.13], wood), smooth(70, 420, y));
    const vx = x + 4950, vz = z + 8250;
    if (Math.hypot(vx, vz) < 6400) c = mix(c, [0.16, 0.21, 0.11], 0.6 * gully(vx, vz) * smooth(80, 350, y));
    if (epoch === 'now' && y > 780) c = mix(c, mix([0.4, 0.34, 0.3], [0.5, 0.43, 0.37], n), smooth(780, 980, y + 120 * (n - 0.5)));
    if (epoch === 'then' && y > 1100) c = mix(c, mix([0.42, 0.4, 0.36], [0.55, 0.53, 0.48], n), smooth(1220, 1480, y + 260 * (n - 0.5)));
    return c;
  };
  return { height, colour, shore, sea, fresh, dune, marsh, upHill, sharp };
}
