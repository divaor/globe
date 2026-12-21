// The shape of the land around the 3D city and its colours far off, in metres east (x) and south (z) of the crossroads;
// heights above the street. Plain numbers, nothing imported: the app draws the land from it (scenery.ts), and
// scripts/data/city3d/land.mjs, which lays out the fields and the trees, reads the same coast and slopes. Heights and
// coasts are sketched by hand from a map, enough to see where one is, not to measure.
export type P2 = [number, number];
export type Epoch = 'then' | 'now';

export function inRing(p: P2, r: P2[]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function edgeDist(p: P2, r: P2[]) {
  let best = Infinity;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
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

/** The land around Pompeii: Vesuvius to the north-west, about 9 km away (one broad peak before AD 79, as the painting
 * of Bacchus in the House of the Centenary shows it; today Monte Somma's ridge and the newer cone inside it), the
 * Lattari mountains to the south and the Bay of Naples to the west, nearer the town then than now. `ring`: the town
 * wall's, x east, z south; `half`: half the side of the modelled part, where there is no wall. */
export function pompeii(epoch: Epoch, half: number, ring?: P2[]) {
  // The coast, south-east round the bay: Torre del Greco, Torre Annunziata (the shore a kilometre nearer the town in
  // AD 79), Castellammare, Vico Equense, Sorrento, round the peninsula, the Amalfi coast.
  const land: P2[] = [[-40000, -40000], [-40000, -12000], [-20000, -11000], [-10000, -4400], epoch === 'then' ? [-2200, 400] : [-3200, 0], [-700, 5500],
    [-4000, 9500], [-10000, 13300], [-20000, 14800], [-19000, 17200], [-6000, 19300], [10000, 18800], [40000, 17000], [40000, -40000], [-40000, -40000]];
  const cone = (x: number, z: number, cx: number, cz: number, R: number, H: number, p: number) => { const r = Math.hypot(x - cx, z - cz); return r < R ? H * Math.pow(1 - r / R, p) : 0; };
  /** How far in from the sea (negative: out in it). */
  const shore = (x: number, z: number) => (inRing([x, z], land) ? 1 : -1) * edgeDist([x, z], land);
  const mountain = (x: number, z: number): number => {
    if (epoch === 'then') {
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
  const height = (x: number, z: number): number => {
    const p: P2 = [x, z], sea = shore(x, z);
    if (sea < 0) return -6 - Math.min(40, -sea / 40);
    const r = Math.hypot(x, z);
    let h = -3 + 14 * wobble(x, z) * smooth(1500, 4500, r);
    h = Math.min(h, -3 + (sea - 300) / 60);
    // Around the modelled part of the town the land comes up to the street, so the model sits in it, not on a plinth:
    // round the whole town up to the foot of its wall (v0.83.0), and inside it just below the town's floors.
    if (ring) {
      if (inRing(p, ring)) return -0.6;
      h += (-0.25 - h) * smooth(260, 30, edgeDist(p, ring));
    } else h += (-0.25 - h) * smooth(half * 1.45 + 260, half * 1.45 + 40, r);
    // The Lattari mountains, from Monte Faito west along the Sorrento peninsula.
    const zc = 9200 - 0.4 * x;
    const ridge = 1200 * Math.exp(-(((z - zc) / 2600) ** 2)) * (0.78 + 0.16 * Math.sin(x / 2100) + 0.08 * Math.sin(x / 760)) * smooth(-23000, -15000, x) * smooth(16000, 7000, x);
    const folds = ridge > 40 ? 130 * Math.pow(1 - Math.abs(Math.sin(x / 640 + 0.7 * Math.sin(z / 1500) + 0.4 * Math.sin(x / 210))), 2) * smooth(40, 500, ridge) : 0;
    return Math.max(h, mountain(x, z) - 3, ridge - folds - 3);
  };
  /** The colour of the land where the map of the fields (land.mjs) doesn't reach: sRGB, 0 to 1. */
  const colour = (x: number, z: number, y: number): [number, number, number] => {
    if (y < -6.5) return [0.2, 0.3, 0.32];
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
  return { height, colour, shore };
}
