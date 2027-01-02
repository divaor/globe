// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// How Tenochtitlan's houses, walls and crops are drawn (Phase 7, step 2; homes.ts): one material for everything built and one for what
// grows on the garden beds. Each piece is a shape stretched to its own width, height and depth, painted by what its parts are: lime
// plaster, mud plaster on adobe, cane, thatch, beams, a cloth in the doorway.
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import {
  abs, attribute, cameraPosition, cameraViewMatrix, clamp, cos, cross, distance, dot, float, floor, fract, int, max, min, mix, mod, normalize, positionWorld, select, sin, smoothstep, step, varying, vec2, vec3,
} from 'three/tsl';
import { LAYERS, RANGE } from './scans';
import { LeafLight } from './leaves';
import { DOOR, HIP, IS, PART } from './homes-shapes';
import { lightUp, sureMix } from './materials';

const col = (r, g, b) => vec3(r ** 2.2, g ** 2.2, b ** 2.2);
const ramp = (lo, hi, x) => (lo < hi ? smoothstep(lo, hi, x) : float(1).sub(smoothstep(hi, lo, x)));
const layer = (name) => LAYERS.findIndex((l) => l.name === name);
const among = (x, ...k) => k.slice(1).reduce((s, v) => s.or(abs(x.sub(v)).lessThan(0.5)), abs(x.sub(k[0])).lessThan(0.5));

/** Where a corner of a piece is: `frac` (shares of its width, height and depth, and of its depth upward for a roof's rise), `off` (metres
 * outward, and shares of its depth along its width for a ridge's ends); `spot` its foot and turn, `size` its width, height, depth and how
 * steep its roof is, `look` its kind, its seed, one thing more and how far the eaves reach out. */
function standing(whole) {
  const spot = attribute('spot', 'vec4'), size = attribute('size', 'vec4'), look = attribute('look', 'vec4'), f = attribute('frac', 'vec4'), o = attribute('off', 'vec4'), n = attribute('normal', 'vec3');
  // (The plain shape's eaves and ridge are there for every piece: flat where it has none.)
  const pitched = select(size.w.greaterThan(0.01), 1, 0), k = whole ? float(1) : look.w, drop = whole ? float(0) : look.w.mul(size.w).mul(2).mul(step(0.01, abs(o.y)));
  const at = vec3(f.x.mul(size.x).add(o.x.mul(k)).add(o.w.mul(size.z).mul(pitched)), f.y.mul(size.y).add(whole ? o.y : float(0)).add(f.w.mul(size.z).mul(size.w)).sub(drop), f.z.mul(size.z).add(o.z.mul(k))).toVar();
  const c = cos(spot.w), s = sin(spot.w), turn = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  // The plain shape's roof: thatch on a slope, or else lying flat.
  const own = attribute('part', 'vec2').x, over = whole ? null : abs(own.sub(PART.thatch)).lessThan(0.5), part = whole ? own : select(over.and(pitched.lessThan(0.5)), float(PART.flat), own);
  const slope = whole ? n : select(over, normalize(vec3(n.x.mul(size.w).div(HIP), 1, n.z.mul(size.w).mul(2))), n);
  return { spot, size, look, at, world: turn(at).add(spot.xyz), normal: turn(slope), part };
}

/** All that is built. `whole`: the near shapes, each face with its own part; else the plain one, which is folded away where the near ones
 * stand (`u.eye`, `u.near`). */
export function homeMaterial(scans, town, u, whole) {
  const m = new MeshStandardNodeMaterial({ color: 0xffffff }), p = standing(whole), { size, look } = p;
  const away = distance(u.eye, p.spot.xyz);
  m.positionNode = whole ? p.world : mix(p.spot.xyz.sub(vec3(0, 40, 0)), p.world, select(away.lessThan(u.near).and(among(look.x, IS.wall, IS.limewall).not()), 0, 1));
  const kind = varying(look.x), seed = varying(look.y), up = varying(look.z), at = varying(p.at), part0 = attribute('part', 'vec2'), N = normalize(varying(p.normal)), sz = varying(size);
  const thatched = among(kind, IS.hut, IS.bin), limed = among(kind, IS.lime, IS.lord, IS.limewall), part = varying(p.part);
  const isPart = (...k) => among(part, ...k), roof = isPart(PART.flat).or(isPart(PART.thatch)).or(isPart(PART.cap));
  // Laid out in metres: along a wall and up it; a flat roof as it lies; thatch across its slope and down it.
  const ln = varying(attribute('normal', 'vec3')), side = abs(ln.x).greaterThan(abs(ln.z));
  const wall = vec2(select(side, at.z, at.x), at.y), down = select(side, sz.x.mul(0.5).sub(abs(at.x)), sz.z.mul(0.5).sub(abs(at.z)));
  const lie = select(isPart(PART.flat).or(isPart(PART.cap)), at.xz, select(isPart(PART.thatch), vec2(select(side, at.z, at.x), down.mul(1.25)), wall)).toVar(), place = lie.add(vec2(seed.mul(173.3), seed.mul(61.7))).toVar();
  const far = smoothstep(30, 200, distance(cameraPosition, positionWorld)).toVar();

  const cane = isPart(PART.cane).or(among(kind, IS.hut, IS.bin).and(isPart(PART.wall, PART.front))), thatch = isPart(PART.thatch).and(among(kind, IS.bath).not()), cap = isPart(PART.cap);
  const which = select(thatch, layer('grass'), select(cane, layer('planks'), select(isPart(PART.wood), layer('planks'), select(isPart(PART.cloth), layer('linen'), select(limed.and(isPart(PART.flat).not()), layer('plaster'), select(isPart(PART.stone), layer('rock'), select(isPart(PART.cobs), layer('grass'), select(isPart(PART.flat), layer('beaten'), layer('clay')))))))));
  const grain = select(thatch, vec2(0.9, 2.6), select(cane, vec2(0.9, 2), vec2(2, 2)));
  const g = scans.colour.sample(place.div(grain)).depth(int(which)).rgb.mul(RANGE).toVar(), r = scans.relief.sample(place.div(grain)).depth(int(which)).toVar();
  const big = scans.colour.sample(place.div(7.3)).depth(int(0)).rgb.mul(RANGE).toVar(), rain = scans.relief.sample(place.div(vec2(9, 12))).depth(int(0)).x;

  // Lime plaster, white or a little yellow; mud plaster over adobe, its bricks showing where it has fallen off.
  const lime = mix(col(0.76, 0.725, 0.65), col(0.87, 0.845, 0.78), seed), mud = mix(mix(col(0.5, 0.39, 0.29), col(0.62, 0.5, 0.37), seed), col(0.55, 0.37, 0.27), ramp(0.7, 0.9, fract(seed.mul(7.7))).mul(0.6));
  const course = fract(wall.y.div(0.16)), brick = fract(wall.x.div(0.44).add(floor(wall.y.div(0.16)).mul(0.5))), joint = max(ramp(0.13, 0.03, course), ramp(0.06, 0.02, brick)).mul(far.oneMinus());
  const bare = ramp(0.66, 0.78, big.x.add(ramp(0.7, 0.1, wall.y).mul(0.22))).mul(select(isPart(PART.wall, PART.front), 1, 0)).toVar();
  const adobe = mud.mul(mix(vec3(1), g, 0.75)), rough = mix(adobe, mud.mul(0.8).mul(mix(vec3(1), g, 0.9)).mul(joint.mul(0.45).oneMinus()), bare);
  let plaster = lime.mul(mix(vec3(1), g, 0.7));
  // Rain down from the top, a red band along the foot of the better houses.
  plaster = plaster.mul(mix(vec3(1), col(0.7, 0.63, 0.53), ramp(0.55, 0.95, rain).mul(0.45)));
  const dado = select(among(kind, IS.lord).and(up.lessThan(0.5)), 1, 0).mul(ramp(0.84, 0.82, wall.y)).mul(step(0.35, fract(seed.mul(3.3))));
  plaster = mix(plaster, col(0.5, 0.17, 0.12).mul(g), dado.mul(0.9));
  let c = select(limed, mix(plaster, mud.mul(g), bare.mul(0.5).mul(ramp(1.2, 0.2, wall.y))), rough);
  // Dirt splashed up from the yard.
  c = c.mul(mix(vec3(1), col(0.66, 0.56, 0.45), ramp(0.75, 0.05, wall.y).mul(0.55).mul(big.y.mul(0.8).add(0.4)).mul(select(up.greaterThan(0.5).or(cap), 0, 1))));
  // Canes side by side, tied in bands, daubed with mud here and there.
  const rod = fract(wall.x.div(0.055)), canes = mix(col(0.55, 0.44, 0.28), col(0.7, 0.59, 0.4), fract(sin(floor(wall.x.div(0.055)).mul(12.9).add(seed.mul(40))).mul(437.5))).mul(mix(mix(0.5, 1.12, sin(rod.mul(3.1416))), 0.86, far)).mul(mix(vec3(1), g, 0.4));
  const band = ramp(0.06, 0.03, abs(fract(wall.y.div(0.62)).sub(0.5)).mul(0.62)), daub = ramp(0.45, 0.6, big.y.add(seed.mul(0.5)).sub(0.25)).mul(select(among(kind, IS.hut), 1, 0));
  c = select(cane, mix(mix(canes, col(0.4, 0.3, 0.19), band.mul(0.7)), mud.mul(1.08).mul(g), daub.mul(0.85)), c);
  // A flat roof: beaten earth and lime on beams, a low wall round it, damp where the rain stands.
  const edge = min(sz.x.mul(0.5).sub(abs(at.x)), sz.z.mul(0.5).sub(abs(at.z))), rim = whole ? float(0) : ramp(0.3, 0.24, edge), lee = whole ? float(0) : ramp(0.75, 0.3, edge).mul(0.3);
  const top = mix(select(limed, mix(col(0.68, 0.63, 0.54), col(0.8, 0.76, 0.67), fract(seed.mul(5.3))), mix(col(0.52, 0.43, 0.33), col(0.64, 0.55, 0.43), fract(seed.mul(5.3)))).mul(mix(vec3(1), g, 0.6)).mul(mix(vec3(1), col(0.66, 0.6, 0.52), ramp(0.5, 0.9, big.x).mul(0.5))).mul(lee.oneMinus()), select(limed, lime, mud), rim);
  const isWall = among(kind, IS.wall, IS.limewall);
  c = select(isPart(PART.flat).and(isWall.not()), top, c);
  // Thatch: bundles in courses, older and greyer on some.
  const courses = fract(down.div(0.42).add(big.y.mul(0.3))), straw = mix(mix(col(0.47, 0.4, 0.29), col(0.68, 0.57, 0.37), fract(seed.mul(9.1))), col(0.42, 0.39, 0.34), ramp(0.5, 0.9, big.z).mul(0.5));
  const strand = scans.colour.sample(vec2(place.x.mul(1.7), place.y.mul(0.16))).depth(int(0)).z.mul(RANGE);
  c = select(thatch, straw.mul(mix(0.62, 1.16, strand)).mul(mix(mix(0.66, 1.05, courses), 0.9, far)).mul(mix(vec3(1), g, 0.35)), c);
  c = select(isPart(PART.wood), mix(col(0.36, 0.26, 0.18), col(0.5, 0.39, 0.28), fract(seed.mul(4.7))).mul(g), c);
  const dye = fract(seed.mul(11.3)), cloth = select(dye.lessThan(0.4), col(0.78, 0.72, 0.6), select(dye.lessThan(0.6), col(0.56, 0.25, 0.17), select(dye.lessThan(0.75), col(0.27, 0.36, 0.44), col(0.66, 0.55, 0.36)))).mul(mix(0.75, 1.1, sin(at.x.mul(17)).mul(0.5).add(0.5))).mul(g);
  c = select(isPart(PART.cloth), cloth, c);
  c = select(isPart(PART.red), col(0.52, 0.18, 0.12).mul(g), c);
  c = select(isPart(PART.stone), col(0.5, 0.46, 0.41).mul(g), c);
  c = select(isPart(PART.clay), mix(col(0.58, 0.33, 0.21), col(0.68, 0.43, 0.28), fract(at.x.mul(1.3).add(seed))).mul(g), c);
  c = select(isPart(PART.cobs), mix(col(0.5, 0.36, 0.16), col(0.84, 0.69, 0.4), scans.colour.sample(wall.mul(vec2(1.5, 5))).depth(int(0)).y.mul(RANGE)), c);
  c = select(isPart(PART.dark), vec3(0.006, 0.005, 0.004), c);
  // The plain shape's door, painted on.
  let open = float(0);
  if (!whole) {
    const x = at.x.sub(sz.x.mul(select(fract(seed.mul(13.7)).lessThan(0.5), -DOOR, DOOR))), lordly = among(kind, IS.lord), one = abs(x).lessThan(0.46), three = abs(mod(at.x.add(sz.x.mul(0.5)), sz.x.mul(1 / 3)).sub(sz.x.mul(1 / 6))).lessThan(sz.x.mul(0.1));
    open = select(isPart(PART.front).and(kind.lessThan(3.5)).and(at.y.lessThan(select(lordly, 2.5, 1.66))).and(select(lordly, three, one)), 1, 0);
    c = mix(c, select(lordly.or(dye.greaterThan(0.45)), vec3(0.012, 0.01, 0.008), cloth.mul(0.7)), open);
  }
  const paint = clamp(c, 0, 0.92).toVar();
  m.colorNode = sureMix(paint, float(3));
  m.roughnessNode = mix(select(limed, 0.7, 0.86), float(1), r.z);
  // Its grain, turned with the face it is on.
  const along = normalize(cross(vec3(0, 1, 0), N).add(vec3(1e-4, 0, 0))), rise = cross(N, along), s = r.xy.mul(2).sub(1).mul(select(thatch, 1.5, 0.9)).mul(far.oneMinus());
  m.normalNode = normalize(cameraViewMatrix.transformDirection(normalize(N.add(along.mul(s.x)).add(rise.mul(s.y)))));
  // The sky's share: over the roofs nearly all of it, between the walls less and less towards the ground.
  const share = select(roof, 0.95, mix(0.4, 0.8, smoothstep(0, 3.4, at.y))).mul(varying(part0.y)).mul(open.mul(0.6).oneMinus());
  lightUp(m, share, town.bounced('then', false));
  return m;
}

/** The crops' colours, kind by kind (homes.ts), leaves below and what is ripe or in flower above: dry maize, red amaranth, beans, marigolds,
 * chillies and tomatoes, greens. */
const GROWN = [
  { low: [0.38, 0.36, 0.19], high: [0.6, 0.52, 0.31], fleck: [0.44, 0.48, 0.23], some: 0.42 }, { low: [0.32, 0.34, 0.17], high: [0.43, 0.33, 0.2], fleck: [0.55, 0.22, 0.2], some: 0.45 },
  { low: [0.2, 0.3, 0.11], high: [0.34, 0.44, 0.17], fleck: [0.55, 0.52, 0.27], some: 0.35 }, { low: [0.2, 0.31, 0.12], high: [0.3, 0.4, 0.15], fleck: [0.8, 0.48, 0.12], some: 0.5 },
  { low: [0.19, 0.3, 0.12], high: [0.31, 0.42, 0.18], fleck: [0.66, 0.18, 0.1], some: 0.16 }, { low: [0.27, 0.4, 0.16], high: [0.42, 0.54, 0.25], fleck: [0.33, 0.42, 0.28], some: 0.3 },
];
const byKind = (kind, f) => GROWN.reduceRight((rest, g, i) => (rest ? select(kind.lessThan(i + 0.5), f(g), rest) : f(g)), null);

/** A patch of one crop from further off: a block with rows along it, ragged at the top and with the ground showing between the rows (more of
 * it where the plants are low). */
export function cropMaterial(scans, town, u) {
  const m = new MeshPhysicalNodeMaterial({ roughness: 0.92, specularIntensity: 0.2 }), p = standing(false), { size, look } = p;
  m.positionNode = p.world;
  const kind = varying(look.x), seed = varying(look.y), at = varying(p.at), sz = varying(size), lie = varying(look.z);
  const over = select(lie.greaterThan(0.5), at.z, at.x), along = select(lie.greaterThan(0.5), at.x, at.z), up = at.y.div(sz.y).toVar(), top = select(abs(varying(p.part).sub(PART.flat)).lessThan(0.5), 1, 0).toVar();
  const place = vec2(along, over).add(vec2(seed.mul(93.1), seed.mul(37.7))), far = smoothstep(60, 420, distance(cameraPosition, positionWorld)).toVar();
  const blot = (s, q) => scans.colour.sample(q.div(s)).depth(int(0)).rgb.mul(RANGE), wall = vec2(along.add(over), at.y).add(vec2(seed.mul(93.1), 0));
  const a = blot(2.3, mix(wall, place, top)).toVar(), b = blot(0.8, mix(wall, place, top)).toVar(), c = blot(9, place).toVar();
  const gap = abs(fract(over.div(0.95)).sub(0.5)).mul(2), rows = smoothstep(0.55, 0.95, gap).mul(far.oneMinus()).mul(top);
  // (Close to, its plants stand there themselves: beds.ts.)
  const grown = distance(u.bedsAt, positionWorld.add(vec3(0, at.y.oneMinus(), 0))).lessThan(u.beds);
  m.maskNode = a.x.mul(0.5).add(b.y.mul(0.5)).add(top.mul(0.02)).sub(rows.mul(mix(0.6, 0.34, step(1, sz.y)))).sub(top.oneMinus().mul(smoothstep(0.45, 1, up)).mul(0.5)).greaterThan(mix(0.2, 0.02, far)).and(grown.not());
  const low = byKind(kind, (g) => col(...g.low)), high = byKind(kind, (g) => col(...g.high)), fleck = byKind(kind, (g) => col(...g.fleck)), some = byKind(kind, (g) => float(g.some));
  const tone = mix(low, high, mix(up.mul(0.8), b.x, mix(0.35, 0.75, top)));
  const paint = mix(tone, fleck, smoothstep(some.oneMinus(), some.oneMinus().add(0.14), a.y.mul(0.35).add(b.z.mul(0.65))).mul(mix(smoothstep(0.35, 0.9, up), 1, top)).mul(0.85)).mul(mix(0.72, 1.18, a.z)).mul(mix(0.86, 1.1, fract(seed.mul(7.9)))).mul(mix(0.55, 1, mix(up, 1, top))).mul(rows.mul(0.5).oneMinus()).mul(mix(0.62, 1.3, smoothstep(0.15, 0.6, c.y))).toVar();
  m.colorNode = sureMix(paint, float(3));
  const wn = varying(p.normal), lean = vec3(a.x.sub(0.5), 0.9, a.y.sub(0.5));
  m.normalNode = normalize(cameraViewMatrix.transformDirection(normalize(wn.mul(0.9).add(lean.mul(0.7)))));
  lightUp(m, mix(0.5, 0.95, mix(up, 1, top)), town.bounced('then', false));
  m.receivedShadowPositionNode = positionWorld.add(u.sun.mul(0.5));
  m.setupLightingModel = () => new LeafLight(float(0.7), paint);
  return m;
}
