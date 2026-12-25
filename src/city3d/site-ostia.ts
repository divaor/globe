// The land round Ostia in 3D (Phase 6, docs/pompeii-3d-plan.md), in metres east (x) and south (z) of the crossing of the two main
// streets in the forum; heights above the town's streets. Plain numbers, as site.ts has them for Pompeii: the app draws the land
// from it (scenery.ts, through landscapes.ts) and scripts/data/city3d/ostia/land.mjs paints its fields.
// The coast, the Tiber's old bend, the harbours, the canals and the roads on the Isola Sacra are traced from figure 2, "Ostia and
// Portus during the 2nd c. AD", of Salomon and others, "The Development and Characteristics of Ancient Harbours: Applying the PADM
// Chart to the Case Studies of Ostia and Portus", PLoS ONE 2016, 11(9), e0162587 (CC BY 4.0,
// https://doi.org/10.1371/journal.pone.0162587), moved 15 to 35 m west to sit on what survives: Trajan's basin, a lake today, then
// agrees with OpenStreetMap's to about 10 m, the town walls to about 30 m. The figure's coast is an estimate, dashed in places.
// Today's coast and rivers are OpenStreetMap's (© OpenStreetMap contributors, ODbL), with fewer corners. The heights are plain ones:
// the whole delta lies within a few metres of the sea.
// @ts-expect-error TS5097: Node reads this file as it is (ostia/land.mjs), and there an import needs its ending.
import { blotches, edgeDist, inRing, smooth, type Epoch, type P2 } from './site.ts';

/** The sea under the town's streets (m). It has come up by some 70 or 80 cm since. */
export const SEA_OSTIA: Record<Epoch, number> = { then: -3, now: -2.3 };

/** The town's level ground: the part inside the walls and the quarters before the gates, between the river and the beach. */
export const GROUND: P2[] = [[-634, -28], [-600, -40], [-540, -64], [-456, -95], [-341, -111], [-257, -136], [-182, -157], [-116, -204], [53, -278], [194, -364], [335, -444], [434, -482], [562, -479], [735, -446], [735, -150],
  [650, 30], [592, 262], [470, 268], [340, 205], [230, 262], [70, 330], [5, 420], [-60, 505], [-140, 545], [-215, 540], [-330, 482], [-420, 402], [-490, 335], [-600, 268], [-622, 150], [-634, 40]];
/** The town walls of the 1st century BC, from the river by the Porta Romana round to the shore: where OpenStreetMap has a stretch
 * of them it is that, the rest is the figure's. (`kept`: which pieces, by their first corner, still stand to some height.) */
export const WALLS: P2[] = [[572, -470], [602, -397], [619, -366], [632, -341], [634, -337], [674, -254], [698, -205], [610, -30], [450, 45], [307, 128], [283, 142], [276, 155], [269, 167], [165, 221], [65, 280], [-34, 338], [-110, 343], [-187, 338], [-220, 333], [-233, 330], [-265, 325], [-420, 296], [-575, 262]];
export const KEPT = [1, 2, 3, 4, 9, 10, 11, 12, 17, 18, 19];

// ---- about AD 200
/** The coast from the north, broken by the basin of Claudius and the river's mouth. */
const NORTH: P2[] = [[-30000, -34000], [-13200, -21000], [-8900, -13500], [-5600, -7800], [-3860, -5300], [-3510, -4628], [-3394, -4377], [-3335, -4098], [-3298, -3790], [-3282, -3594], [-3245, -3477]];
const BASIN: P2[] = [[-3076, -3640], [-2901, -3682], [-2751, -3789], [-2651, -3600], [-2456, -3392], [-2483, -3266], [-2443, -3182], [-2518, -3041], [-2628, -3007], [-2571, -2901], [-2644, -2839], [-2789, -2605], [-2924, -2473], [-3016, -2617], [-3054, -2771], [-3080, -2751], [-2952, -2450], [-2889, -2316], [-3063, -2099]];
const ISLAND: P2[] = [[-2921, -2072], [-2849, -2045], [-2749, -1948], [-2465, -1830], [-2251, -1644], [-2123, -1506], [-1995, -1325], [-1868, -1116], [-1754, -949], [-1641, -782], [-1512, -615], [-1384, -435], [-1293, -268], [-1270, -100], [-1231, 194]];
const SOUTH: P2[] = [[-1097, 332], [-886, 387], [-647, 449], [-421, 528], [-222, 619], [-22, 729], [163, 845], [263, 931], [363, 1014], [506, 1130], [1050, 1560], [2350, 2480], [4900, 4500], [8300, 7600], [16000, 15500], [46000, 43000]];
export const SHORE_OSTIA: P2[] = [...NORTH, ...BASIN, ...ISLAND, ...SOUTH];
/** The Tiber: today's bed down to the town, the bend cut off by the flood of 1557, and the way to the old mouth. */
const UPSTREAM: P2[] = [[8905, -4982], [8344, -4612], [7957, -4657], [7258, -5081], [6756, -5339], [6082, -5463], [5377, -5392], [4785, -5675], [4568, -5670], [4500, -5569], [4414, -4883], [4122, -4628], [3555, -4638], [2367, -4845], [1763, -4848], [1472, -4782], [1235, -4607], [1113, -4389], [912, -4133], [764, -4016], [601, -3956], [462, -3933], [81, -3919], [-66, -3881], [-206, -3806], [-343, -3671], [-483, -3489], [-681, -3103], [-789, -2590], [-824, -2313], [-839, -1947], [-826, -1567], [-775, -1239], [-647, -984]];
const BEND: P2[] = [[-447, -849], [-305, -760], [-91, -692], [79, -674], [220, -700], [347, -780], [432, -870], [530, -983], [642, -1082], [770, -1133], [897, -1098], [989, -1001], [1041, -875], [1051, -749], [1021, -623], [945, -545], [832, -512], [704, -514], [562, -537], [434, -544], [335, -513], [194, -434], [53, -344], [-116, -272], [-257, -215], [-399, -171], [-540, -134], [-700, -92], [-815, -23], [-955, 113], [-1125, 240], [-1290, 330]];
export const TIBER: P2[] = [...UPSTREAM, ...BEND];
const TIBER_HALF = 47;
/** Trajan's hexagon (as the lake lies today), the ways in from Claudius's basin, the canals and how wide they are (half, m). */
export const HEXAGON: P2[] = [[-2309, -3179], [-1955, -3167], [-1774, -2854], [-1948, -2551], [-2309, -2550], [-2488, -2858]];
const CANALS: { id: string; line: P2[]; half: number }[] = [
  { id: 'entry', line: [[-2800, -2680], [-2643, -2727], [-2467, -2768], [-2340, -2805]], half: 48 },
  { id: 'darsena', line: [[-2640, -2660], [-2449, -2520], [-2330, -2330]], half: 24 },
  { id: 'fossa', line: [[-839, -2560], [-878, -2394], [-960, -2335], [-1081, -2321], [-1283, -2360], [-1406, -2369], [-1719, -2339], [-1942, -2275], [-2283, -2263], [-2576, -2270], [-2782, -2182], [-2912, -2114], [-3050, -2037], [-3090, -2005]], half: 22 },
  { id: 'romano', line: [[-1896, -2290], [-1869, -2426], [-1763, -2614], [-1659, -2741], [-1553, -2826], [-1385, -2892], [-776, -3000]], half: 17 },
  { id: 'north', line: [[-2840, -4180], [-470, -3591]], half: 17 },
  { id: 'island', line: [[-1916, -2269], [-1942, -2067], [-1928, -1983], [-1842, -1774], [-1757, -1677], [-1501, -1245], [-1244, -786], [-1073, -437], [-988, -326], [-915, -40]], half: 45 },
];
/** The harbour in the river's bank by the Palazzo Imperiale, dug between 400 and 200 BC: silted up since the 1st century, a wet hollow. */
export const RIVER_BASIN: P2[] = [[-845, 88], [-821, 126], [-764, 145], [-702, 125], [-663, 77], [-659, 26], [-684, -21], [-760, -30]];
/** The moles of Claudius's harbour and the island with the lighthouse between them: half as wide as (m). */
export const MOLES: { line: P2[]; half: number }[] = [
  { line: [[-2906, -3687], [-3076, -3647], [-3246, -3553], [-3471, -3411], [-3697, -3283], [-3838, -3198], [-3993, -3099], [-4134, -2986], [-4218, -2887], [-4245, -2797]], half: 13 },
  { line: [[-2900, -2170], [-3063, -2091], [-3147, -2029], [-3316, -1935], [-3515, -1913], [-3742, -1920], [-3884, -1952], [-4026, -2035], [-4112, -2132], [-4155, -2216]], half: 17 },
  { line: [[-4485, -2565], [-4483, -2463]], half: 24 },
];
export const LIGHTHOUSE: P2 = [-4484, -2514];
/** The lagoon inland of the town, with salt pans along its shores: its west side is the figure's, the rest sketched from maps of before
 * it was drained in 1884. */
export const LAGOON_OSTIA: P2[] = [[944, -2260], [988, -2134], [1089, -1897], [1176, -1646], [1241, -1339], [1290, -1003], [1420, -720], [1720, -560], [2150, -420], [2700, -260], [3250, -120], [3700, -260], [3900, -700], [3780, -1250], [3420, -1780], [2900, -2120], [2300, -2330], [1700, -2420], [1250, -2400]];
/** Roads: from the Porta Romana to Rome, from the Porta Laurentina inland, along the coast from the Porta Marina, over the Isola Sacra
 * to Portus. `sure`: 1 dug or mapped, 3 only likely. */
export const ROADS_OSTIA: { id: string; line: P2[]; half: number; sure: number }[] = [
  { id: 'ostiensis', line: [[617, -368], [663, -394], [720, -428], [801, -455], [1010, -560], [1180, -640], [1400, -640], [1750, -480], [2200, -330], [2750, -170], [3300, -20], [3850, -150], [4300, -700], [5000, -1500], [7000, -3300]], half: 4, sure: 1 },
  { id: 'laurentina', line: [[276, 155], [330, 180], [420, 205], [533, 235], [760, 330], [1150, 560], [1900, 1050], [3200, 1900], [5200, 3300]], half: 3, sure: 1 },
  { id: 'severiana', line: [[-233, 330], [-215, 400], [-150, 455], [-60, 520], [80, 610], [250, 735], [420, 880], [650, 1060], [1180, 1440], [2430, 2290], [4980, 4300]], half: 4, sure: 3 },
  { id: 'flavia', line: [[-2284, -2222], [-2283, -2092], [-2126, -1869], [-1955, -1619], [-1584, -1091], [-1102, -423], [-960, -170], [-862, -120]], half: 5, sure: 1 },
];
/** The walled quarter on the river's north bank that the study found: its wall's line. */
export const NORTH_WALL: P2[] = [[-768, -200], [-769, -392], [-386, -516]];

// ---- today
/** The coast: 3 to 4 km further out than Ostia's old beach at the river's mouth, for the Tiber went on building. */
const COAST_NOW: P2[] = [[-30000, -37000], [-13375, -18865], [-12203, -17845], [-10889, -16045], [-9522, -13809], [-8054, -10890], [-6854, -8062], [-6300, -6300], [-5911, -4821], [-5419, -3672], [-5381, -3426], [-5275, -3080], [-5386, -2642], [-5552, -2085], [-5595, -1895], [-5599, -1627], [-5389, -1185], [-5281, -898], [-5075, -257], [-4878, 288], [-4960, 700], [-5000, 1220], [-4712, 1440],
  [-4471, 1551], [-4400, 1690], [-3601, 1955], [-3016, 1959], [-2396, 2141], [-1238, 2676], [-362, 3089], [574, 3601], [1209, 4044], [2320, 4465], [5173, 6280], [6893, 7531], [8569, 8932], [10600, 10881], [16000, 17600], [46000, 45500]];
export const TIBER_NOW: P2[] = [...UPSTREAM, [-222, -500], [-153, -386], [-140, -298], [-158, -243], [-197, -210], [-330, -172], [-655, -87], [-1267, 339], [-1584, 420], [-2133, 640], [-2470, 830], [-2845, 1000], [-3400, 1150], [-3900, 1220], [-4400, 1470], [-4800, 1600]];
const FIUMICINO: P2[] = [[-789, -2560], [-837, -2477], [-878, -2394], [-960, -2335], [-1081, -2321], [-1283, -2360], [-1406, -2369], [-1719, -2339], [-1942, -2275], [-2283, -2263], [-2576, -2270], [-2748, -2186], [-3078, -1992], [-3360, -1810], [-3554, -1739], [-3859, -1810], [-4036, -1932], [-4260, -1947], [-4526, -1904], [-5030, -1858], [-5415, -1863], [-5800, -1890]];

/** A line (or, `ring`, an outline) with its box, so that far places are answered at once. */
class Line {
  readonly at: P2[];
  private readonly box: [number, number, number, number];
  constructor(at: P2[]) {
    this.at = at;
    const xs = at.map((p) => p[0]), zs = at.map((p) => p[1]);
    this.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }
  private near(x: number, z: number, far: number) { const b = this.box; return x > b[0] - far && x < b[1] + far && z > b[2] - far && z < b[3] + far; }
  /** How far a place is from the line, `far` for all that is further. */
  dist(x: number, z: number, far: number) { return this.near(x, z, far) ? Math.min(far, edgeDist([x, z], this.at)) : far; }
  /** The same for an outline: less than 0 inside it. */
  out(x: number, z: number, far: number) { return this.near(x, z, far) ? (inRing([x, z], this.at) ? -1 : 1) * edgeDist([x, z], this.at) : far; }
}
const closed = (l: P2[]) => new Line([...l, l[0]]);
/** A long line in pieces of a few corners each: only those near a place are measured. */
class Way {
  private readonly parts: Line[] = [];
  constructor(l: P2[]) { for (let i = 0; i < l.length - 1; i += 4) this.parts.push(new Line(l.slice(i, i + 5))); }
  dist(x: number, z: number, far: number) { let d = far; for (const p of this.parts) d = Math.min(d, p.dist(x, z, d)); return d; }
}
/** Corners rounded a little, twice over: the traced maps have a point every 100 to 200 m. */
function soft(l: P2[]): P2[] {
  for (let k = 0; k < 2; k++) l = l.flatMap((b, i) => (i === 0 || i === l.length - 1 ? [b] : [l[i - 1], l[i + 1]].map((a) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]), t = Math.min(0.27, (k ? 16 : 40) / d); return [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t] as P2; })));
  return l;
}
/** The Tiber of about AD 200 as it is drawn: its middle, and how far it reaches to each side. */
export const TIBER_THEN = { line: soft(TIBER), half: TIBER_HALF };
const THEN = {
  coast: [...NORTH.slice(0, 5), ...soft([...NORTH.slice(5), ...BASIN, ...ISLAND]), ...soft(SOUTH.slice(0, 11)), ...SOUTH.slice(11)] as P2[],
  tiber: new Way(TIBER_THEN.line), canals: CANALS.map((c) => ({ way: new Way(c.line), half: c.half, quay: c.id === 'entry' || c.id === 'darsena' })), lagoon: closed(soft(LAGOON_OSTIA)),
  basin: closed(RIVER_BASIN), hexagon: closed(HEXAGON), moles: MOLES.map((m) => ({ line: new Line(m.line), half: m.half })),
};
const NOW = { coast: COAST_NOW, tiber: new Way(soft(TIBER_NOW)), fiumicino: new Way(FIUMICINO), hexagon: THEN.hexagon };
const REACHED = 60;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The land round Ostia in one of the two times. (`half` and `ring` are Pompeii's: the town's level ground is GROUND here.) */
export function ostia(epoch: Epoch, _half = 0, ring: P2[] = GROUND) {
  const then = epoch === 'then', sea = SEA_OSTIA[epoch], coast = then ? THEN.coast : NOW.coast;
  const land: P2[] = [[46000, -46000], [-30000, -46000], ...coast, [46000, -46000]], edge = new Way([...coast]), town = closed(ring.slice(0, ring[0] === ring[ring.length - 1] ? -1 : undefined));
  /** How far in from the sea (negative: out in it), up to 3 km. */
  const shore = (x: number, z: number) => (inRing([x, z], land) ? 1 : -1) * edge.dist(x, z, 3000);
  /** How far a place is from the edge of a river, a canal, a basin or the lagoon (less than 0 in it), up to `far`. */
  const fresh = (x: number, z: number, far = REACHED) => {
    if (!then) return Math.min(NOW.tiber.dist(x, z, far + 56) - 56, NOW.fiumicino.dist(x, z, far + 20) - 20, NOW.hexagon.out(x, z, far));
    let d = Math.min(THEN.tiber.dist(x, z, far + TIBER_HALF) - TIBER_HALF, THEN.hexagon.out(x, z, far), THEN.basin.out(x, z, far), THEN.lagoon.out(x, z, far));
    for (const c of THEN.canals) d = Math.min(d, c.way.dist(x, z, far + c.half) - c.half);
    return d;
  };
  /** The old beaches one behind the other, low ridges along the coast, as the delta grew. */
  const dune = (x: number, z: number) => { const s = shore(x, z); return s < 40 || s > 900 ? 0 : smooth(40, 90, s) * (Math.pow(Math.max(0, Math.sin((s - 40) / 34)), 2) * smooth(900, 250, s)) * (0.55 + 0.6 * blotches(x / 90, z / 90, 41)); };
  /** How wet the ground is: round the lagoon and along the river. */
  const marsh = (x: number, z: number) => (then ? smooth(420, 40, THEN.lagoon.out(x, z, 420)) : 0);
  const height = (x: number, z: number): number => {
    const s = shore(x, z), mole = then && x < -2800 ? Math.min(...THEN.moles.map((m) => m.line.dist(x, z, 60) - m.half)) : 60;
    if (mole < 12) return Math.max(mole < 0 ? sea + 2.1 : sea + 2.1 - mole * 0.75, sea - 6);
    if (s < 0) return sea - 0.05 - Math.min(26, -s / 75);
    // The plain: 2 to 3 m over the sea near the coast and the river, hardly more inland; low round the lagoon.
    let h = sea + (then ? 2.7 : 3.3) + 0.9 * (blotches(x / 700, z / 700, 43) - 0.5) + smooth(1500, 9000, x) * 9 * smooth(-9000, 9000, x);
    if (then) h -= 1.9 * marsh(x, z); else if (THEN.lagoon.out(x, z, 200) < 200) h -= 2.2 * smooth(200, -300, THEN.lagoon.out(x, z, 200));
    h += dune(x, z) * (then ? 2.6 : 2);
    h = Math.min(h, sea + s * 0.045);
    // Up to the level of the streets round the town.
    const t = town.out(x, z, 130);
    if (t < 0) return -0.6;
    if (t < 130) h = mix(h, Math.min(-0.1, sea + s * 0.045), smooth(then ? 90 : 60, 4, t));
    // The Alban hills on the horizon, an old volcano with its lakes, 35 km off.
    const cx = x - 35000, cz = z - 200, r = Math.hypot(cx, cz * 0.9);
    if (r < 13000) h = Math.max(h, 930 * Math.pow(Math.max(0, 1 - r / 13000), 0.8) * (0.78 + 0.3 * blotches(x / 2100, z / 2100, 45)));
    const f = fresh(x, z);
    if (f < REACHED) {
      const deep = then && THEN.lagoon.out(x, z, 5) < 5 ? 0.7 : then && THEN.basin.out(x, z, 2) < 2 ? 0.12 : 4;
      // Quays stand upright in the water, the river's own banks slope to it.
      const quay = then ? Math.min(THEN.hexagon.out(x, z, 30), THEN.basin.out(x, z, 30), ...THEN.canals.map((c) => (c.quay ? c.way.dist(x, z, 90) - c.half : 90))) < 30 : false;
      h = f < 0 ? sea - 0.15 - Math.min(deep, -f * (quay ? 0.9 : 0.2)) : quay ? Math.min(h, sea + 1.7) : Math.min(h, sea + 0.1 + f * (then && THEN.lagoon.out(x, z, 40) < 40 ? 0.02 : 0.12));
    }
    return h;
  };
  /** Whether the ground turns sharply near a place: a shore, a bank, a quay, a mole, the edge of the town's ground. */
  const sharp = (x: number, z: number, near: number): boolean => {
    if (x < -5000 || x > 5500 || z < -5900 || z > 2300) return false;
    if (Math.abs(fresh(x, z, near + 10)) < near + 6 || Math.abs(town.out(x, z, near + 14)) < near + 10 || Math.abs(shore(x, z)) < near + 6) return true;
    return then && x < -2800 && THEN.moles.some((m) => m.line.dist(x, z, near + 40) < near + m.half + 8);
  };
  /** The colour of the land where its map (ostia/land.mjs) doesn't reach: sRGB, 0 to 1. */
  const colour = (x: number, z: number, y: number): [number, number, number] => {
    if (y < sea - 0.3) return [0.2, 0.3, 0.32];
    const n = blotches(x / 260, z / 260, 5), w = blotches(x / 1500, z / 1500, 9), m = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t)) as [number, number, number];
    let c = then ? m([0.4, 0.43, 0.25], [0.55, 0.52, 0.34], n) : m([0.44, 0.47, 0.33], [0.58, 0.56, 0.48], n);
    c = m(c, [0.29, 0.35, 0.18], 0.55 * smooth(0.42, 0.7, w));
    c = m(c, [0.27, 0.34, 0.2], smooth(60, 420, y));
    if (y < sea + 1) c = m(c, then && marsh(x, z) > 0.2 ? [0.33, 0.37, 0.24] : [0.62, 0.56, 0.44], smooth(sea + 1.6, sea + 0.6, y));
    if (then && x < -2800 && Math.min(...THEN.moles.map((k) => k.line.dist(x, z, 60) - k.half)) < 8) c = [0.55, 0.52, 0.46];
    return c;
  };
  return { height, colour, shore, sea, fresh, dune, marsh, sharp };
}
/** The map of the country (ostia/land.mjs): its middle, and how far it reaches to each side of that (m). */
export const MAP_OSTIA = { mid: [-1200, -900] as P2, reach: 3200 };
