// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// How the people of the 3D cities are drawn (folk.ts): every point is carried by up to four bones, whose places at each
// moment of each movement are read from one picture (gait.ts); each person's place, moment and colours come with the
// instances. One paint for all: skins, hair and eyes from their picture, wool and linen from the scanned weave.
import * as THREE from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import {
  Fn, If, abs, attribute, clamp, cos, dot, float, floor, frontFacing, fwidth, int, interleavedGradientNoise, max, min, mix, normalView, normalize, pow, screenCoordinate, select, sin, smoothstep, texture, transformNormalToView, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { BONES, MIDDLE, ROWS } from './gait';
import { lightUp } from './materials';
import { LAYERS, RANGE } from './scans';

/** What a point belongs to (scripts/data/city3d/townsfolk.py). */
const SKIN = 0, CLOTH = 1, CLOTH2 = 2, LEATHER = 3, HAIR = 4, EYES = 5, TRIM = 6, BORDERED = 7, SLEEVED = 8;
/** A bordered cloth's coordinates run over this much, whatever its size; and how wide its border is. */
const BORDER = [3, 1.2], EDGE = 0.036;
/** The stola: the gown under it shows at the arms, from here on the cloth (across, and down from the shoulders). */
const SLEEVE = [0.235, 0.36];

/** What comes with each person, in fours: folk.ts writes them in this order. */
export const EACH = ['fAt', 'fWhen', 'fCloth', 'fCloth2', 'fSkin', 'fHair', 'fTrim'] as const;

/** Skin lets light in and out again a little way off: the edge of the shade on it is soft and red. */
class SkinLight extends PhysicalLightingModel {
  constructor(private skin, private paint) { super(); }
  direct(input, builder) {
    super.direct(input, builder);
    const d = dot(normalView, input.lightDirection), soft = vec3(0.26, 0.12, 0.08), lit = clamp(d, 0, 1);
    const wrapped = clamp(vec3(d).add(soft).div(soft.add(1)), 0, 1).mul(wrapped2(soft)).sub(lit);
    input.reflectedLight.directDiffuse.addAssign(input.lightColor.mul(max(wrapped, 0)).mul(this.paint).mul(this.skin.mul(1 / Math.PI)));
  }
}
const wrapped2 = (soft) => vec3(1).div(soft.mul(0.6).add(1));

/** The material: `near`, whole people, moved by all four bones and blended from one movement to the next; otherwise the
 * two strongest bones and no weave. */
export function folkMaterial(near: boolean, picture: THREE.Texture, moves: THREE.Texture, scans, town, time) {
  const m = new MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, specularIntensity: 0.6 });
  const place = attribute('place', 'vec4'), way = attribute('way', 'vec4'), on = attribute('uv', 'vec2').mul(4);
  const bone = floor(attribute('bone', 'vec4').mul(255).add(0.5)), weight = attribute('weight', 'vec4');
  const [at, when, cloth, cloth2, skin, hair, trim] = EACH.map((n) => attribute(n, 'vec4'));
  const wide = moves.image.width, p = place.xyz.mul(2);
  const moved = texture(moves);
  /** The three rows of a bone's place at a moment (a row of the picture, and part of the next). */
  const read = (row, bones = near ? 4 : 2) => {
    const names = ['x', 'y', 'z', 'w'].slice(0, bones), total = bones === 4 ? float(1) : weight.x.add(weight.y);
    return [0, 1, 2].map((k) => names.map((c) => moved.sample(vec2(bone[c].mul(3).add(k + 0.5).div(wide), row.add(0.5).div(ROWS))).level(0).mul(weight[c].div(total))).reduce((a, b) => a.add(b)));
  };
  const N = varying(vec3(0, 1, 0), 'v_folkWay');
  m.positionNode = Fn(() => {
    const [a, b, c] = read(when.y).map((r) => r.toVar());
    if (near) {
      If(when.w.greaterThan(0.002), () => {
        const [a2, b2, c2] = read(when.z);
        a.assign(mix(a, a2, when.w)); b.assign(mix(b, b2, when.w)); c.assign(mix(c, c2, when.w));
      });
    }
    const v = vec4(p.x, p.y.sub(MIDDLE), p.z, 1), q = vec3(dot(a, v), dot(b, v).add(MIDDLE), dot(c, v)).mul(when.x).toVar();
    const n = way.xyz, w = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)).toVar();
    const s = sin(at.w), k = cos(at.w);
    N.assign(vec3(w.x.mul(k).add(w.z.mul(s)), w.y, w.z.mul(k).sub(w.x.mul(s))));
    return vec3(q.x.mul(k).add(q.z.mul(s)), q.y, q.z.mul(k).sub(q.x.mul(s))).add(at.xyz);
  })();
  m.normalNode = normalize(transformNormalToView(N)).mul(select(frontFacing, 1, -1));

  const part = floor(way.w.mul(127).add(0.5)), is = (k) => part.greaterThan(k - 0.5).and(part.lessThan(k + 0.5));
  const tint = varying(select(is(SKIN), skin.rgb, select(is(CLOTH).or(is(SLEEVED)), cloth.rgb, select(is(CLOTH2).or(is(BORDERED)), cloth2.rgb, select(is(HAIR), hair.rgb, select(is(EYES), vec3(0.74, 0.72, 0.7), select(is(TRIM), trim.rgb, vec3(cloth2.w, hair.w, trim.w))))))));
  // (All in as few of the values a point hands on as they fit: the card allows sixteen.)
  const flags = varying(vec4(select(is(CLOTH).or(is(CLOTH2)).or(part.greaterThan(TRIM - 0.5)), 1, 0), select(is(LEATHER), 1, 0), select(is(HAIR), 1, 0), select(is(SKIN), 1, 0)));
  const rest = varying(vec4(select(is(EYES), 1, 0), select(is(CLOTH), cloth.w, 0), p.y, clamp(place.w, 0, 1))), laid = varying(vec4(on, select(is(BORDERED), 1, 0), select(is(SLEEVED), 1, 0)));
  const [woven, leather, strands, bare] = [flags.x, flags.y, flags.z, flags.w], [wet, first, high, open] = [rest.x, rest.y, rest.z, rest.w], uv = laid.xy;
  const drawn = texture(picture, uv).rgb;
  const worn = woven.add(leather).toVar();
  // What is of another colour on a cloth: the two narrow stripes down a tunic, front and back; a wrap's border, along its
  // edges; the sleeves of the gown under a stola.
  const line = (d, half) => { const e = max(fwidth(d), 0.001); return smoothstep(float(half).add(e.mul(0.7)), float(half).sub(e.mul(0.7)), d); };
  const stripe = line(abs(abs(uv.x).sub(0.115)), 0.0085).mul(first);
  const border = line(min(min(float(BORDER[0] / 2).sub(abs(uv.x)), uv.y), float(BORDER[1]).sub(uv.y)), EDGE).mul(laid.z);
  const sleeve = line(min(abs(uv.x).sub(SLEEVE[0]), float(SLEEVE[1]).sub(uv.y)).negate(), 0).mul(laid.w);
  const other = max(max(stripe, border), sleeve), second = varying(vec4(select(is(SLEEVED), cloth2.rgb, trim.rgb), skin.w));
  const dyed = mix(tint, second.rgb, other);
  // Coming out of a door, or gone in: point by point (what comes with the skin is how much of them is not there).
  m.maskNode = second.w.lessThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.998).add(0.001));
  let paint;
  if (near) {
    const i = LAYERS.findIndex((l) => l.name === 'linen'), [w, h] = LAYERS[i].size;
    const weave = scans.colour.sample(uv.div(vec2(w * 0.8, h * 0.8))).depth(int(i)).rgb.mul(RANGE);
    const blots = scans.colour.sample(uv.div(1.7)).depth(int(0)).rgb.mul(RANGE);
    paint = mix(drawn, mix(vec3(1), weave, 0.75).mul(blots.x.mul(0.22).add(0.88)), worn).mul(dyed);
  } else paint = mix(drawn, vec3(1), worn).mul(dyed);
  // Hair from its strands' light and dark; the street's dust on hems and shoes.
  paint = select(strands.greaterThan(0.5), tint.mul(drawn.r.mul(1.5).add(0.25)), paint);
  const dust = smoothstep(0.34, 0.02, high).mul(woven.mul(0.34).add(leather.mul(0.16)));
  paint = mix(paint, vec3(0.3, 0.255, 0.2), dust).toVar();
  m.colorNode = paint;
  m.roughnessNode = mix(mix(mix(float(0.52), 0.9, woven), 0.62, leather.add(strands.mul(0.8))), 0.12, wet);
  // Inside sleeves and hems it is darker than outside.
  const inside = select(frontFacing, 1, 0.45), share = open.mul(inside).toVar();
  lightUp(m, town.groundSky(time).mul(share), town.bounced(time, false).mul(pow(share, 0.6)));
  if (near) m.setupLightingModel = () => new SkinLight(bare, paint);
  return m;
}
