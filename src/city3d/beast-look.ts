// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// How the animals and carts of the 3D cities are drawn (beasts.ts): every point is carried by up to four bones, whose places
// at each moment are read from one picture (beast-gait.ts). One paint for all: a coat of short hair, light at the muzzle
// and belly and dark at the mane, a donkey's stripe down its back and across its shoulders, a dog's patches; hooves, eyes,
// leather, cloth and rope; the carts' wood, iron and clay from the scanned surfaces.
import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn, If, abs, attribute, clamp, cos, cross, dot, float, floor, frontFacing, fwidth, int, interleavedGradientNoise, length, max, min, mix, normalView, normalize, positionViewDirection, pow, screenCoordinate, select, sin, smoothstep, step, texture, transformNormalToView, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { MIDDLE, ROWS } from './beast-gait';
import { lightUp } from './materials';
import { LAYERS, RANGE } from './scans';

/** What a point belongs to (scripts/data/city3d/beasts.py). */
const COAT = 0, HOOF = 1, EYES = 2, HAIR = 3, LEATHER = 4, WOOD = 5, CLOTH = 6, BASKET = 7, CLAY = 8, IRON = 9, STONE = 10, SACK = 11, NOSE = 12, STRAW = 13, BRONZE = 14;
/** The parts' own colours, in linear light (the coat's, and what goes with it, come with each animal). */
const PAINT = [[0, 0, 0], [0.035, 0.031, 0.027], [0.012, 0.008, 0.006], [0, 0, 0], [0.115, 0.052, 0.024], [0.27, 0.185, 0.115], [0.42, 0.33, 0.22], [0.33, 0.215, 0.105], [0.37, 0.185, 0.105], [0.055, 0.050, 0.046], [0.095, 0.092, 0.090], [0.40, 0.32, 0.205], [0.012, 0.011, 0.011], [0.50, 0.375, 0.165], [0.42, 0.27, 0.095]];
/** What is as rough as this. */
const ROUGH = [0.72, 0.48, 0.09, 0.78, 0.58, 0.82, 0.95, 0.88, 0.86, 0.55, 0.92, 0.95, 0.32, 0.9, 0.38];

/** What comes with each animal, in fours: beasts.ts writes them in this order. */
export const EACH = ['bAt', 'bWhen', 'bCoat', 'bMore'] as const;

/** Short hair, lying down along v: its light and dark, and which way it tilts, in a small picture that repeats. */
export function hairs(): THREE.DataTexture {
  const n = 256, h = new Float32Array(n * n), r = (() => { let a = 7; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  for (let k = 0; k < 5200; k++) {
    let x = r() * n, y = r() * n;
    const len = 16 + r() * 30, lean = (r() - 0.5) * 0.35, much = (r() - 0.42) * 0.34;
    for (let t = 0; t < len; t++) {
      const w = much * Math.sin((Math.PI * t) / len), i = ((y | 0) % n) * n, j = ((x | 0) + n) % n;
      h[i + j] += w; h[i + ((j + 1) % n)] += w * 0.45;
      x += lean; y += 1;
    }
  }
  const d = new Uint8Array(n * n * 4), at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4;
    d[o] = Math.max(0, Math.min(255, 128 + at(x, y) * 105));
    d[o + 1] = Math.max(0, Math.min(255, 128 + (at(x + 1, y) - at(x - 1, y)) * 60));
    d[o + 2] = Math.max(0, Math.min(255, 128 + (at(x, y + 1) - at(x, y - 1)) * 60));
    d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** The material: `near`, moved by all four bones, blended from one movement to the next, with the hair and the grain. */
export function beastMaterial(near: boolean, moves: THREE.Texture, hair: THREE.Texture, scans, town, scale: number) {
  const m = new MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const place = attribute('place', 'vec4'), way = attribute('way', 'vec4'), on = attribute('uv', 'vec2').mul(4), mark = attribute('mark', 'vec4');
  const bone = floor(attribute('bone', 'vec4').mul(255).add(0.5)), weight = attribute('weight', 'vec4');
  const [at, when, coat, more] = EACH.map((n) => attribute(n, 'vec4'));
  const wide = moves.image.width, p = place.xyz.mul(scale), moved = texture(moves);
  const read = (row, bones = near ? 4 : 2) => {
    const names = ['x', 'y', 'z', 'w'].slice(0, bones), total = bones === 4 ? float(1) : weight.x.add(weight.y);
    return [0, 1, 2].map((k) => names.map((c) => moved.sample(vec2(bone[c].mul(3).add(k + 0.5).div(wide), row.add(0.5).div(ROWS))).level(0).mul(weight[c].div(total))).reduce((a, b) => a.add(b)));
  };
  const N = varying(vec3(0, 1, 0), 'v_beastWay');
  // What they wear and carry: only their own.
  const gear = floor(mark.z.mul(255).add(0.5)), worn = gear.lessThan(0.5).or(abs(gear.sub(more.x)).lessThan(0.5)).or(abs(gear.sub(more.y)).lessThan(0.5));
  m.positionNode = Fn(() => {
    const [a, b, c] = read(when.y).map((r) => r.toVar());
    if (near) {
      If(when.w.greaterThan(0.002), () => {
        const [a2, b2, c2] = read(when.z);
        a.assign(mix(a, a2, when.w)); b.assign(mix(b, b2, when.w)); c.assign(mix(c, c2, when.w));
      });
    }
    const v = vec4(p.x, p.y.sub(MIDDLE), p.z, 1), q = vec3(dot(a, v), dot(b, v).add(MIDDLE), dot(c, v)).mul(when.x).toVar();
    const n = way.xyz, w = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)).toVar(), s = sin(at.w), k = cos(at.w);
    N.assign(vec3(w.x.mul(k).add(w.z.mul(s)), w.y, w.z.mul(k).sub(w.x.mul(s))));
    return select(worn, vec3(q.x.mul(k).add(q.z.mul(s)), q.y, q.z.mul(k).sub(q.x.mul(s))), vec3(0, -50, 0)).add(at.xyz);
  })();

  const part = floor(way.w.mul(127).add(0.5)), is = (k) => part.greaterThan(k - 0.5).and(part.lessThan(k + 0.5));
  const flat = PAINT.reduce((a, c, k) => (k === COAT || k === HAIR ? a : select(is(k), vec3(...c), a)), vec3(0));
  const furry = select(is(COAT), 1, select(is(HAIR), 0.35, 0));
  // (All in as few of the values a point hands on as they fit.) The colour, and how much of it is hair; the marks, how
  // open to the sky, how far away; where on the body, and the part; the coordinates; the coat's own numbers.
  const tint = varying(vec4(select(is(COAT).or(is(HAIR)), coat.rgb, flat), furry));
  const marks = varying(vec4(mark.x, max(mark.y, select(is(HAIR), 1, 0)), clamp(place.w, 0, 1), more.z)), body = varying(vec4(p, part));
  const laid = varying(vec4(on, coat.w, more.w));
  const uv = laid.xy, fur = tint.w, pale = marks.x, dark = marks.y, kind = floor(body.w.add(0.5)), kindIs = (k) => abs(kind.sub(k)).lessThan(0.5);
  const inside = select(frontFacing, 1, 0.8);
  const face = normalize(transformNormalToView(N)).mul(select(frontFacing, 1, -1));

  // The coat. `coat.w`: 0 plain; 1 a donkey's stripes; 2 to 3 patches, more the higher.
  const blots = scans.colour.sample(vec2(body.z.mul(0.9).add(body.x.mul(0.5)), body.y.mul(1.1).add(laid.w.mul(3.7))).add(laid.w)).depth(int(0)).rgb.mul(RANGE).toVar();
  const line = (d, half) => { const e = max(fwidth(d), 0.002); return smoothstep(float(half).add(e), float(half).sub(e), d); };
  const stripes = max(line(abs(body.x), 0.013).mul(smoothstep(0.85, 0.95, body.y)).mul(smoothstep(0.42, 0.34, body.z)), line(abs(body.z.sub(0.29).add(body.y.sub(1).mul(0.16))), body.y.sub(0.78).mul(0.028)).mul(smoothstep(0.80, 1.0, body.y))).mul(step(0.5, laid.z)).mul(step(laid.z, 1.5));
  const patches = smoothstep(0.02, 0.10, blots.x.sub(float(1.30).sub(laid.z.sub(2).mul(0.55)))).mul(step(1.5, laid.z));
  const own = tint.rgb.mul(blots.y.mul(0.22).add(0.88)).toVar();
  const light = mix(own.mul(1.5).add(0.04), vec3(0.50, 0.45, 0.375), 0.6), black = min(own.mul(0.22), vec3(0.03));
  let furred = mix(own, vec3(0.60, 0.54, 0.45), patches);
  furred = mix(mix(furred, light, pale.mul(0.85)), black, clamp(dark.add(stripes.mul(0.62)), 0, 1));
  let paint = mix(tint.rgb, furred, step(0.01, fur));

  let rough = ROUGH.reduce((a, r, k) => select(kindIs(k), float(r), a), float(0.8)), normal = face;
  if (near) {
    const strand = texture(hair, uv.div(vec2(0.16, 0.22))), coarse = texture(hair, uv.div(vec2(0.47, 0.62)).add(0.31));
    const h = strand.r.mul(0.65).add(coarse.r.mul(0.35)).sub(0.5);
    const scan = (name) => { const i = LAYERS.findIndex((l) => l.name === name), [w, t] = LAYERS[i].size; return scans.colour.sample(uv.yx.div(vec2(w, t))).depth(int(i)).rgb.mul(RANGE); };
    // Weave, planks, fired clay, stone: whichever this is.
    const cloth = scans.colour.sample(uv.div(0.2)).depth(int(LAYERS.findIndex((l) => l.name === 'linen'))).rgb.mul(RANGE);
    const wood = scan('planks'), clay = scan('clay'), rock = scan('rock');
    const grain = select(kindIs(WOOD), wood, select(kindIs(CLOTH).or(kindIs(SACK)), cloth, select(kindIs(CLAY).or(kindIs(LEATHER)), mix(vec3(1), clay, 0.6), select(kindIs(STONE).or(kindIs(IRON)), rock, vec3(1)))));
    // Willow, over and under the stakes.
    const weave = abs(sin(uv.y.mul(150).add(floor(uv.x.mul(38)).mul(Math.PI / 2)))).mul(0.55).add(0.42).mul(abs(sin(uv.x.mul(38 * Math.PI))).mul(0.35).add(0.68)), straw = h.mul(1.6).add(0.95);
    paint = paint.mul(select(fur.greaterThan(0.01), h.mul(1.15).mul(dark.mul(0.8).add(1)).add(1), 1)).mul(grain).mul(select(kindIs(BASKET), weave, select(kindIs(STRAW), straw, 1)));
    // The hair's own tilt catches the light.
    const T = cross(face, vec3(0, 0, 1)), dir = normalize(T.add(vec3(1e-4, 0, 0))), up = cross(face, dir), k = fur.mul(0.55).add(select(kindIs(BASKET).or(kindIs(STRAW)), 0.4, 0));
    normal = normalize(face.add(dir.mul(strand.g.sub(0.5).add(coarse.g.sub(0.5)).mul(k))).add(up.mul(strand.b.sub(0.5).mul(k.mul(0.7)))));
    // An eye: a wide dark pupil in brown.
    const e = length(uv.mul(vec2(0.62, 1)));
    paint = select(kindIs(EYES), mix(vec3(0.003), vec3(0.026, 0.012, 0.006), smoothstep(0.42, 0.56, e)).mul(smoothstep(0.98, 0.8, length(uv))), paint);
  }
  // The street's dust on the legs and on the wheels; hair's soft edge against the light.
  const dust = smoothstep(0.32, 0.0, body.y).mul(select(kindIs(EYES), 0, 0.42));
  paint = mix(paint, vec3(0.27, 0.235, 0.19), dust);
  const edge = pow(float(1).sub(clamp(abs(dot(normal, positionViewDirection)), 0, 1)), 3).mul(fur);
  paint = paint.mul(edge.mul(0.9).add(1));
  m.colorNode = paint;
  m.normalNode = normal;
  m.roughnessNode = rough;
  m.metalnessNode = select(kindIs(BRONZE), 0.9, select(kindIs(IRON), 0.35, 0));
  // Coming and going at a door, point by point, as the people do.
  m.maskNode = marks.w.lessThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.998).add(0.001));
  const share = marks.z.mul(inside).toVar();
  lightUp(m, town.groundSky('then').mul(share), town.bounced('then', false).mul(pow(share, 0.6)));
  return m;
}
