// @ts-nocheck
// What each material of the 3D city is made of (Look 2, docs/pompeii-3d-plan.md): the paint of the colour rules
// (colours.ts) on scanned surfaces (scans.ts), with the wear and weather of the look target
// (scripts/data/city3d/lookdev/scene.py): dirt splashed up the walls, rain run down from the eaves, plaster knocked off
// to the rubble, cracks and scratched words, the ruts polished and dust by the kerbs. Everything is in linear light.
// (No type checks inside: TSL's types lose track of swizzles and of what Fn returns.)
//
// A surface is laid out in metres (`at`): the mesh's own texture coordinates along a wall and up it; a plan's x and z on
// the ground; across and down the slope on a roof. So no material needs coordinates the meshes don't have.
import { Fn, If, abs, attribute, cameraPosition, clamp, cross, dFdx, dFdy, distance, dot, float, int, inverseSqrt, length, max, mix, modelPosition, normalView, normalWorldGeometry, normalize, positionView, positionWorld, select, sign, smoothstep, sqrt, step, sub, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { worn } from './colours';
import { LAYERS, RANGE, type Scans } from './scans';

/** A colour as the colour rules write them (their gamma of 2.2), in linear light. */
const col = (r: number, g: number, b: number) => vec3(r ** 2.2, g ** 2.2, b ** 2.2);
/** From 0 at lo to 1 at hi; lo may be the higher of the two (smoothstep's edges must not be). */
const ramp = (lo: number, hi: number, x) => (lo < hi ? smoothstep(lo, hi, x) : float(1).sub(smoothstep(hi, lo, x)));
/** c multiplied by a colour, by an amount: the look target's MULTIPLY mix. */
const stain = (c, amount, by) => c.mul(mix(vec3(1), by, amount));

/** Which way a roof faces, the same all over each triangle: every corner of a roof has the direction of the eave nearest
 * to it, and tiles laid along a blend of two of them smeared wherever a roof turned (they are counted from the town's
 * middle, 300 m away). The meshes are only moved and scaled, so their own normals are the world's. */
export const roofNormal = varying(attribute('normal', 'vec3'), 'v_roofNormal').setInterpolation('flat') as unknown as Node<'vec3'>;

export interface Surface { colour: Node<'vec3'>; rough: Node<'float'>; normal: Node<'vec3'> | null }

/** A picture read only where `when` holds, black elsewhere: most of a wall shows no rubble, crack or scratched word,
 * and reading them everywhere cost a tenth of the frame. (Inside a condition the graphics card can't work out how fine
 * a copy it needs, so it is told.) */
const readWhere = (when, tex, st, i: number) => {
  return Fn(() => {
    const dx = vec2(0).toVar(), dy = vec2(0).toVar(), c = vec4(0).toVar();
    // (Assigned, which stays put: three works a plain value out where it is first used, so inside the condition, and
    // there phones' graphics cards gave nonsense, which showed as grainy patches of rubble.)
    dx.assign(dFdx(st)); dy.assign(dFdy(st));
    If(when, () => { c.assign(tex.sample(st).depth(int(i)).grad(dx, dy)); });
    return c;
  })().toVar();
};

/** The things every surface is worked out from. */
function setting(scans: Scans, layer: string) {
  const ext = attribute('ext', 'vec4');
  const n = normalWorldGeometry.normalize();
  const xz = positionWorld.xz;
  const own = uv().div(64);
  const facing = roofNormal.xz, down = select(length(facing).greaterThan(0.05), normalize(facing), vec2(1, 0));
  const index = (name: string) => { const i = LAYERS.findIndex((l) => l.name === name); if (i < 0) throw new Error(name); return i; };
  return {
    now: layer === 'now', n, xz, own,
    seed: ext.x.div(255), face: ext.y, aux: ext.w, /** Over the street, or over the ground a group outside the walls stands on. */
    y: positionWorld.y.sub(modelPosition.y),
    /** The plan's for faces that lie, along the nearer of its two directions and up for those that stand: for meshes
     * without coordinates, curved ones too. */
    solid: select(abs(n.y).greaterThan(0.6), xz, vec2(select(abs(n.x).greaterThan(abs(n.z)), positionWorld.z, positionWorld.x), positionWorld.y)),
    /** Across a roof's slope and down it. */
    slope: vec2(dot(xz, vec2(down.y.negate(), down.x)), dot(xz, down)),
    far: smoothstep(25, 140, distance(cameraPosition, positionWorld)),
    /** A scan at a place in metres, `times` its true size: its grain round 1 (g), its slope (s), how rough (r). when:
     * only there, for one that shows here and there. */
    scan(name: string, at, times = 1, when = null) {
      const i = index(name), [w, h] = LAYERS[i].size, st = at.div(vec2(w * times, h * times)).toVar();
      const c = when ? readWhere(when, scans.colour, st, i) : scans.colour.sample(st).depth(int(i));
      const r = when ? readWhere(when, scans.relief, st, i) : scans.relief.sample(st).depth(int(i));
      return { g: c.rgb.mul(RANGE), s: r.xy.mul(2).sub(1), r: r.z };
    },
    /** The weather's patterns, a tile `size` metres wide: two of blotches (a sixth of a tile), one of speckles; every
     * value from 0 to 1 covers as much ground as any other. */
    blotches: (at, size: number) => scans.colour.sample(at.div(size)).depth(int(0)).rgb.mul(RANGE),
    /** Rain's streaks (x), cracks (y), scratched words (z), the last two on a tile of 3 m. */
    marks: (at, w: number, h: number, when = null) => (when ? readWhere(when, scans.relief, at.div(vec2(w, h)).toVar(), 0) : scans.relief.sample(at.div(vec2(w, h))).depth(int(0))).xyz,
  };
}
type Setting = ReturnType<typeof setting>;

/** The surface's own direction turned by a slope laid out in `at` (metres), and by a height in metres where given.
 * three's normal maps need tangents or texture coordinates; this works out both directions of `at` from the pixels
 * next to each other, so it serves every layout. */
const relief = (at, s, height = null) => Fn(() => {
  const N = normalView.normalize().toVar(), p = positionView;
  const p1 = dFdx(p).toVar(), p2 = dFdy(p).toVar(), d1 = dFdx(at).toVar(), d2 = dFdy(at).toVar();
  const c1 = cross(p2, N).toVar(), c2 = cross(N, p1).toVar(), det = dot(p1, c1).toVar(), way = sign(det);
  const T = c1.mul(d1.x).add(c2.mul(d2.x)).mul(way).toVar(), B = c1.mul(d1.y).add(c2.mul(d2.y)).mul(way).toVar();
  const k = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  const v = N.mul(sqrt(clamp(sub(1, dot(s, s)), 0.04, 1))).add(T.mul(s.x.mul(k))).add(B.mul(s.y.mul(k))).toVar();
  if (height) {
    // (Never steeper than about 35 degrees: between pixels far apart an edge has no true slope.)
    const g = c1.mul(dFdx(height)).add(c2.mul(dFdy(height))).div(max(abs(det), 1e-12)).mul(way).toVar();
    v.subAssign(g.div(max(length(g).div(0.7), 1)));
  }
  return normalize(v);
})();

/** Dirt splashed up a wall's foot from the street, to `reach` metres above its first 30 cm, more in some places. */
const some = (n) => float(n).mul(0.8).add(0.4);
const splash = (c, y, how, blot, reach = 1.0) => stain(c, ramp(0.3 + reach, 0.3, y).mul(some(blot)).mul(how), col(0.52, 0.42, 0.33));

type Made = { c; r; at?; s?; h? };
type Make = (g: Setting, paint) => Made;

/** A plain scanned surface under its paint. */
const simple = (name: string, o: { at?: (g: Setting) => unknown; times?: number; grain?: number; slope?: number; rough: [number, number]; dirt?: number }): Make => (g, paint) => {
  const at = o.at ? o.at(g) : g.own.add(vec2(g.seed.mul(17.3), 0)), t = g.scan(name, at, o.times);
  let c = paint.mul(mix(vec3(1), t.g, o.grain ?? 1));
  if (o.dirt) c = splash(c, g.y, o.dirt, 0.5, 0.5);
  return { c, r: mix(float(o.rough[0]), float(o.rough[1]), t.r), at, s: t.s.mul(o.slope ?? 1) };
};
const ground = (g: Setting) => g.xz, solid = (g: Setting) => g.solid;

/** A street: matt lava, polished where feet and wheels wore it, most in the ruts; dust and dirt blown up against the
 * kerbs. `own.x` runs across it from its middle, in metres. */
function street(g: Setting, paint, t, side): Made {
  const a = abs(g.own.x).toVar(), rut = ramp(0.12, 0.03, abs(a.sub(0.72))).toVar(), w = worn(a).toVar(), big = g.blotches(g.xz, 8).toVar(), near = g.blotches(g.xz, 2.7);
  // The ruts were cut by wheels, deeper in some stretches than in others.
  const cut = rut.mul(big.y.mul(0.7).add(0.3)).toVar();
  const dust = ramp(1.2, 2.2, a).mul(ramp(0.35, 0.8, big.x.mul(0.7).add(near.y.mul(0.3)))).toVar();
  let c = paint.mul(t.g);
  c = mix(c, col(0.36, 0.37, 0.39), w.mul(0.15));
  c = mix(c, col(0.12, 0.12, 0.13), cut.mul(0.65));
  c = mix(c, col(0.44, 0.4, 0.34), dust.mul(0.5));
  c = mix(c, col(0.1, 0.09, 0.08), side.mul(0.8));
  const r = max(t.r.sub(w.mul(0.1)).sub(cut.mul(0.04)), max(side, dust.mul(0.92)));
  return { c, r, at: g.xz, s: t.s.mul(float(1).sub(w.mul(0.35))), h: cut.mul(-0.02) };
}

const MAKE: Record<string, Make> = {
  'plaster-out': (g, paint) => {
    const { y, seed } = g, wall = float(1).sub(step(1.5, g.face).mul(step(g.face, 2.5))).toVar();
    const place = g.own.add(vec2(seed.mul(173.3), seed.mul(31.1))).toVar();
    const t = g.scan('plaster', place), big = g.blotches(place, 9).toVar(), near = g.blotches(place, 3.7).toVar();
    let c = paint.mul(t.g);
    // Old repairs and the wash of years: patches of fresher or duller plaster, colour gone uneven.
    c = stain(c, ramp(0.72, 0.86, big.x).mul(0.3), col(0.84, 0.8, 0.74));
    c = stain(c, ramp(0.45, 0.95, near.y).mul(0.35), col(0.86, 0.8, 0.72));
    // Rain run down from the eaves, strongest high up, and a fainter wash all the way down.
    const rain = g.marks(place, 9, 14).x.toVar();
    c = stain(c, ramp(0.6, 0.95, rain).mul(some(big.y)).mul(ramp(2.0, 6.0, y).mul(0.42).add(0.14)).mul(wall), col(0.58, 0.53, 0.47));
    // Fine cracks in a few places; words scratched at the height of the eye (Pompeii's walls hold thousands).
    const eye = y.greaterThan(1.2).and(y.lessThan(2)).and(big.z.greaterThan(0.6));
    const m = g.marks(place, 3, 3, big.y.greaterThan(0.7).or(eye)), crack = m.y.mul(ramp(0.7, 0.8, big.y)).mul(wall).toVar();
    c = stain(c, crack.mul(0.5), col(0.3, 0.27, 0.24));
    c = mix(c, col(0.25, 0.22, 0.2), m.z.mul(ramp(1.2, 1.3, y)).mul(ramp(2.0, 1.9, y)).mul(ramp(0.6, 0.66, big.z)).mul(0.45).mul(wall));
    c = splash(c, y, wall.mul(0.5), near.x);
    // Plaster knocked off: along the foot, where the damp rises and carts and shoulders rub, now and then in a patch
    // higher up; the rubble behind shows, a little sunk.
    const v = near.x.add(ramp(1.2, 0.3, y).mul(0.06)).add(near.z.sub(0.5).mul(0.004)).add(big.z.sub(0.5).mul(0.012)).add(big.y.sub(0.6).mul(0.05)).sub(ramp(1.4, 2.8, y).mul(0.035)).toVar();
    const gone = ramp(0.965, 0.983, v).mul(wall).toVar(), rim = ramp(0.945, 0.965, v).mul(float(1).sub(gone)).mul(wall);
    const b = g.scan('rubble', place, 1, gone.greaterThan(0));
    c = stain(c, rim.mul(0.3), col(0.5, 0.45, 0.4));
    c = mix(c, splash(b.g, y, 0.5, near.x), gone);
    return { c, r: mix(mix(0.72, 0.95, t.r), b.r, gone), at: place, s: mix(t.s.mul(1.4), b.s, gone), h: gone.mul(-0.005).sub(crack.mul(0.0015)) };
  },
  'plaster-in': (g, paint) => {
    const place = g.own.add(vec2(g.seed.mul(173.3), g.seed.mul(31.1))).toVar(), t = g.scan('fresco', place), near = g.blotches(place, 3.7).toVar();
    let c = paint.mul(mix(vec3(1), t.g, 0.6));
    c = stain(c, ramp(0.6, 0.95, near.y).mul(0.25), col(0.82, 0.76, 0.68));
    // Polished fresco: a soft sheen.
    return { c: splash(c, g.y, 0.25, near.x, 0.6), r: mix(0.3, 0.6, t.r).add(near.x.mul(0.08)), at: place, s: t.s.mul(0.6) };
  },
  /** The walls as they stand today: rubble in mortar, weathered, the odd patch of old plaster low down. */
  ruin: (g, paint) => {
    const top = step(1.5, g.face).mul(step(g.face, 2.5)).toVar(), place = g.own.add(vec2(g.seed.mul(173.3), g.seed.mul(31.1))).toVar();
    const b = g.scan('rubble', place), big = g.blotches(place, 11).toVar(), near = g.blotches(place, 3.1).toVar();
    let c = b.g.mul(mix(0.85, 1.12, big.y));
    c = stain(c, ramp(0.5, 0.95, big.x).mul(0.45), col(0.7, 0.67, 0.62));
    // The old plaster: its pale undercoat, and on it what is left of the paint, faded.
    const v = near.x.add(near.z.mul(0.006)).add(ramp(1.6, 0.5, g.y).mul(0.07)).sub(ramp(1.4, 2.4, g.y).mul(0.1)).toVar();
    const kept = ramp(0.89, 0.92, v).mul(float(1).sub(top)).toVar(), p = g.scan('plaster', place, 1, kept.add(top).greaterThan(0)), painted = ramp(0.95, 1.03, v).mul(ramp(0.35, 0.65, big.z)).mul(0.45);
    c = mix(c, mix(col(0.7, 0.65, 0.56), paint, painted).mul(p.g), kept.mul(0.95));
    c = stain(c, ramp(1.4, 0.3, g.y).mul(0.4), col(0.6, 0.55, 0.48));
    // The tops, capped with mortar by the restorers, grass in the cracks.
    c = mix(c, mix(col(0.52, 0.49, 0.44), col(0.4, 0.46, 0.28), ramp(0.55, 0.8, g.blotches(g.xz, 5).x)).mul(p.g), top.mul(0.85));
    return { c, r: mix(b.r, 0.9, kept), at: place, s: mix(b.s.mul(0.85), p.s, kept), h: kept.mul(0.002) };
  },
  roof: (g, paint) => {
    const at = g.slope, t = g.scan('rooftile', at), big = g.blotches(g.xz, 13), near = g.blotches(g.xz, 4.1);
    let c = paint.mul(t.g);
    // Soot and lichen in broad soft patches.
    c = stain(c, ramp(0.35, 0.95, big.x).mul(0.4), col(0.55, 0.5, 0.45));
    c = mix(c, col(0.55, 0.53, 0.42), ramp(0.86, 0.99, near.x).mul(0.3));
    return { c, r: t.r, at, s: t.s };
  },
  paving: (g, paint) => street(g, paint, g.scan('basalt', g.xz), float(0)),
  /** The crossroads' stones, each a block of its own: the rock's grain alone, the sides down in the joints dark. */
  basalt: (g, paint) => {
    const t = g.scan('rock', g.xz.add(g.seed.mul(9.7)));
    return street(g, paint, { g: t.g, s: t.s.mul(0.7), r: mix(0.64, 0.8, g.seed) }, ramp(0.8, 0.4, g.n.y));
  },
  sidewalk: (g, paint) => {
    const t = g.scan('beaten', g.xz), big = g.blotches(g.xz, 7), near = g.blotches(g.xz, 2.9);
    let c = paint.mul(mix(vec3(1), t.g, 0.7));
    // Dust where feet scuff it, the odd dark stain.
    c = mix(c, col(0.78, 0.7, 0.6), ramp(0.6, 0.95, big.x).mul(0.25));
    c = stain(c, ramp(0.8, 0.95, near.y).mul(0.4), col(0.4, 0.32, 0.25));
    return { c, r: mix(0.82, 1, t.r), at: g.xz, s: t.s.mul(0.7) };
  },
  kerb: (g, paint) => {
    const t = g.scan('rock', g.own), near = g.blotches(g.own, 3.3).toVar();
    return { c: splash(stain(paint.mul(t.g), ramp(0.6, 0.95, near.x).mul(0.4), col(0.6, 0.54, 0.47)), g.y, 0.35, near.y, 0.05), r: mix(0.66, 0.84, t.r), at: g.own, s: t.s.mul(0.8) };
  },
  ashlar: (g, paint) => {
    const t = g.scan('ashlar', g.own), big = g.blotches(g.own, 8).toVar(), rain = g.marks(g.own, 8, 9).x;
    let c = paint.mul(t.g);
    c = stain(c, ramp(0.45, 0.95, big.x).mul(g.now ? 0.55 : 0.3), col(0.62, 0.58, 0.52));
    c = stain(c, ramp(0.6, 0.95, rain).mul(ramp(1, 4, g.y)).mul(g.now ? 0.5 : 0.3).mul(ramp(0.7, 0.3, g.n.y)), col(0.55, 0.52, 0.47));
    return { c: splash(c, g.y, 0.35, big.y), r: t.r, at: g.own, s: t.s };
  },
  wood: (g, paint) => {
    // The boards run up a face; along a post, whose own first coordinate is the one that runs up it.
    const up = (k) => abs(dFdx(k).mul(dFdx(g.y)).add(dFdy(k).mul(dFdy(g.y)))), post = up(g.own.x).greaterThan(up(g.own.y));
    const at = select(post, g.own.yx, g.own).add(vec2(g.seed.mul(17.3), g.seed.mul(5.7))), t = g.scan('planks', at);
    return { c: splash(paint.mul(t.g), g.y, 0.3, 0.5, 0.6), r: mix(0.6, 0.92, t.r), at, s: t.s };
  },
  /** Stuccoed and painted in AD 79, the bare stone today. */
  column: (g, paint) => {
    const at = vec2(g.own.x.add(g.seed.mul(9.1)), g.y), t = g.now ? g.scan('rock', at) : g.scan('plaster', at, 0.5), near = g.blotches(at, 3.1);
    const c = splash(paint.mul(mix(vec3(1), t.g, g.now ? 0.9 : 0.7)), g.y, 0.35, near.x, 0.8);
    return { c, r: mix(0.7, 0.92, t.r), at, s: t.s.mul(g.now ? 0.8 : 1) };
  },
  counter: (g, paint) => {
    const t = g.scan('marble', g.own, 0.7);
    return { c: splash(paint.mul(mix(vec3(1), t.g, 0.6)), g.y, 0.3, 0.5, 0.5), r: mix(mix(0.36, 0.55, t.r), mix(0.16, 0.36, t.r), ramp(0.6, 0.8, g.n.y)), at: g.own, s: t.s };
  },
  floor: (g, paint) => {
    const t = g.scan('floor', g.xz), big = g.blotches(g.xz, 6).toVar();
    return { c: stain(paint.mul(mix(vec3(1), t.g, 0.9)), ramp(0.5, 0.95, big.x).mul(0.35), col(0.62, 0.56, 0.5)), r: mix(0.42, 0.62, t.r).add(big.y.mul(0.12)), at: g.xz, s: t.s };
  },
  mosaic: (g, paint) => {
    const t = g.scan('floor', g.own), big = g.blotches(g.xz, 6).toVar();
    return { c: stain(paint.mul(mix(vec3(1), t.g, 0.6)), ramp(0.5, 0.95, big.x).mul(0.3), col(0.66, 0.6, 0.53)), r: mix(0.34, 0.55, t.r).add(big.y.mul(0.12)), at: g.own, s: t.s.mul(0.7) };
  },
  garden: (g, paint) => {
    const green = ramp(0.35, 0.6, g.blotches(g.xz, 6).x).toVar(), a = g.scan('earth', g.xz), b = g.scan('grass', g.xz);
    return { c: paint.mul(mix(a.g, b.g, green)), r: float(0.95), at: g.xz, s: mix(a.s, b.s.mul(1.5), green) };
  },
  meadow: (g, paint) => {
    const t = g.scan('grass', g.xz), big = g.blotches(g.xz, 17), near = g.blotches(g.xz, 5);
    return { c: stain(paint.mul(t.g), ramp(0.4, 0.95, big.x).mul(0.35), col(0.86, 0.8, 0.6)).mul(mix(0.88, 1.1, near.y)), r: float(1), at: g.xz, s: t.s.mul(1.5) };
  },
  /** The beds of the lake gardens: wet earth, and leaves over it. */
  milpa: (g, paint) => {
    const t = g.scan('earth', g.solid), b = g.scan('grass', g.solid, 1.4), k = ramp(0.35, 0.65, g.blotches(g.xz, 4).x).toVar();
    return { c: paint.mul(mix(t.g, b.g, k)), r: float(0.96), at: g.solid, s: mix(t.s, b.s.mul(1.5), k) };
  },
  patio: (g, paint) => {
    const t = g.scan('beaten', g.solid), big = g.blotches(g.xz, 7);
    return { c: stain(paint.mul(mix(vec3(1), t.g, 0.6)), ramp(0.6, 0.95, big.x).mul(0.3), col(0.6, 0.53, 0.44)), r: mix(0.75, 0.95, t.r), at: g.solid, s: t.s.mul(0.6) };
  },
  stucco: simple('plaster', { rough: [0.72, 0.94], grain: 0.8, dirt: 0.25 }),
  ruinfloor: (g, paint) => {
    const t = g.scan('beaten', g.xz), e = g.scan('earth', g.xz), k = ramp(0.4, 0.6, g.blotches(g.xz, 5).y).toVar();
    return { c: paint.mul(mix(t.g, e.g, k)), r: float(0.92), at: g.xz, s: mix(t.s, e.s, k) };
  },
  /** Leaves have no scan: the grass's light and dark, larger and deeper, breaks up the crowns. */
  tree: (g, paint) => {
    const t = g.scan('grass', g.solid, 1.6);
    return { c: paint.mul(t.g.mul(t.g).mul(0.9).add(0.1)), r: float(0.9), at: g.solid, s: t.s.mul(1.8) };
  },
  sand: simple('earth', { at: ground, rough: [0.95, 1], grain: 0.7, slope: 0.8 }),
  slabs: simple('rock', { at: solid, rough: [0.5, 0.75], grain: 0.4, slope: 0.22 }),
  marble: simple('marble', { at: solid, rough: [0.16, 0.42], grain: 0.8 }),
  stone: simple('rock', { rough: [0.72, 0.92], slope: 0.8, dirt: 0.25 }),
  mill: simple('rock', { rough: [0.68, 0.9], times: 0.7 }),
  amphora: simple('clay', { rough: [0.55, 0.8], times: 0.5, grain: 0.9 }),
  jar: simple('clay', { rough: [0.5, 0.72], times: 0.5, grain: 0.9 }),
  oven: simple('clay', { rough: [0.85, 1], times: 0.6 }),
  brick: simple('clay', { rough: [0.85, 1], times: 0.6, dirt: 0.3 }),
  notice: simple('plaster', { rough: [0.8, 0.95], grain: 0.9 }),
  fresco: simple('fresco', { rough: [0.4, 0.62], grain: 0.6, slope: 0.6 }),
  frieze: simple('fresco', { rough: [0.34, 0.55], grain: 0.7, slope: 0.6 }),
  plinth: simple('earth', { at: solid, rough: [0.9, 1] }),
  cloth: simple('linen', { rough: [0.85, 1], times: 1.5 }),
};

/** A material's surface: its paint on what it is made of. Without a scan of its own (water, bronze, baskets, what they
 * held) the paint alone, as rough as it is given. */
export function surface(mat: string, layer: string, paint: Node<'vec3'>, rough: Node<'float'>, scans: Scans): Surface {
  const make = MAKE[mat];
  if (!make) return { colour: paint, rough, normal: null };
  const o = make(setting(scans, layer), paint);
  return { colour: clamp(o.c, 0, 0.95), rough: clamp(o.r, 0.06, 1), normal: o.s ? relief(o.at, o.s, o.h ?? null) : null };
}
