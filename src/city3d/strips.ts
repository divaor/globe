// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// How a row of vines is drawn once its plants are too far off to be drawn one by one (Phase 4, step 2, crops.ts): a strip of
// leaves, ragged along its edges and with gaps between the plants; an arbour's bay the same, up on its posts. And how the ground
// shows the rows further off still, and the plough's furrows (scenery.ts).
import * as THREE from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { Fn, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, distance, float, floor, fract, fwidth, int, max, mix, mod, normalize, positionGeometry, positionWorld, select, sin, smoothstep, step, texture, uv, varying, vec2, vec3 } from 'three/tsl';
import { LeafLight } from './leaves';
import { lightUp } from './materials';
import { RANGE } from './scans';
import { REACH, ROWS, TURN, cropCode } from './fields';

/** How far off the strips are still drawn (m). The nearest are left out: there the vines themselves stand (crops.ts's `mid`). */
export const FAR = 520;
const NEAR = { vine: 62, arbour: 230 };

/** The vines' leaves on each date of the year, between two colours, and how much less of them there is; bare canes in winter. */
const LEAVES = {
  january: { dark: [0.105, 0.08, 0.056], light: [0.15, 0.118, 0.085], thin: 0.17 },
  april: { dark: [0.115, 0.19, 0.03], light: [0.2, 0.27, 0.05], thin: 0.11 },
  july: { dark: [0.036, 0.088, 0.011], light: [0.085, 0.15, 0.024], thin: -0.04 },
  september: { dark: [0.05, 0.09, 0.013], light: [0.125, 0.14, 0.023], thin: 0 },
  october: { dark: [0.062, 0.092, 0.014], light: [0.17, 0.135, 0.022], thin: 0 },
};

/** The strips of one time. Each has (`at`) its middle, half its length, its turn; (`ends`) the ground's height at its two ends,
 * what it is (1 an arbour, 2 more inside the walls) and the sky's share of light. */
export function stripMaterial(u, town, time, scans, date = 'october') {
  const { dark, light, thin: sparse } = LEAVES[date];
  const m = new MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, roughness: 0.92, specularIntensity: 0.2 });
  const at = attribute('at', 'vec4'), ends = attribute('ends', 'vec4'), what = ends.z, arbour = step(0.5, mod(what, 2)), inTown = step(1.5, what);
  const flat = cameraProjectionMatrix.element(3).w.greaterThan(0.5); // the Sun's camera
  const ground = mix(ends.x, ends.y, positionGeometry.z.mul(0.5).add(0.5)), middle = vec3(at.x, ends.x.add(ends.y).mul(0.5).add(1), at.y);
  // For the Sun a strip stands for the simplified plants as well, which throw no shadow of their own.
  const away = distance(u.eye, middle).add(at.z), from = mix(float(NEAR.vine), float(NEAR.arbour), arbour).mul(u.mid);
  const shown = away.greaterThan(select(flat, from.mul(0.3), from)).and(away.lessThan(select(flat, float(240), float(FAR)).mul(u.mid).add(at.z.mul(2))));
  const k = select(shown, 1, 0), wide = mix(0.4, 1.25, arbour), low = mix(0.42, 1.72, arbour), high = mix(1.62, 2.42, arbour);
  const x = positionGeometry.x.mul(wide), z = positionGeometry.z.mul(at.z), c = cos(at.w), s = sin(at.w);
  m.positionNode = vec3(at.x.add(x.mul(c).add(z.mul(s)).mul(k)), ground.add(mix(low, high, positionGeometry.y).mul(k)).sub(k.oneMinus().mul(50)), at.y.add(z.mul(c).sub(x.mul(s)).mul(k)));
  // Its leaves: scraps of the clouded picture the ground is mottled with, along it and up it.
  const along = varying(z), up = varying(positionGeometry.y), over = varying(positionGeometry.x), row = varying(fract(at.x.mul(0.37).add(at.y.mul(0.61))));
  const blot = (size) => scans.colour.sample(vec2(along, up.mul(1.3).add(over.mul(0.5))).div(size).add(vec2(row.mul(7.3), row.mul(3.1)))).depth(int(0)).rgb.mul(RANGE);
  const a = blot(2.6), b = blot(0.9), plant = abs(fract(along.div(ROWS.vines.step).add(0.5)).sub(0.5)).mul(2); // 0 at a stake, 1 between two
  const leaf = a.x.mul(0.5).add(b.y.mul(0.5)), thin = varying(arbour);
  // (From far off the holes are too small to see and only thin it out.)
  const far = smoothstep(90, 320, distance(u.eye, positionWorld));
  m.maskNode = leaf.add(mix(plant.oneMinus().sub(0.55).mul(0.5), 0.12, thin)).sub(up.mul(mix(0.1, 0, thin))).greaterThan(mix(0.34, 0.24, far).add(sparse));
  const tone = smoothstep(0.25, 0.75, a.z.mul(0.6).add(row.mul(0.5)));
  const paint = mix(vec3(...dark), vec3(...light), tone).mul(mix(0.62, 1.2, b.x)).mul(mix(0.7, 1, up)).toVar();
  m.colorNode = paint;
  const side = varying(vec3(c, 0, s.negate())), n = side.mul(over.mul(1.1)).add(vec3(0, mix(0.55, 1, up), 0));
  m.normalNode = normalize(cameraViewMatrix.transformDirection(n));
  lightUp(m, varying(ends.w).mul(mix(0.62, 1, up)), town.bounced(time, false).mul(varying(inTown)));
  m.receivedShadowPositionNode = positionWorld.add(u.sun.mul(0.7));
  m.setupLightingModel = () => new LeafLight(float(0.8), paint);
  return m;
}

/** What the crops do to the ground: from the map of the fields' colour (`base`) at a place, the colour with the rows, and how the
 * furrows tilt it (added to its normal). `crops`: the map of them; `at`: where on the map (0 to 1); `far`: how far off (m); `year`: the
 * date's colours (seasons.ts, SOIL), as uniforms. */
export function rowsOnGround(was, crops, at, xz, far, year) {
  const code = floor(crops.sample(at).r.mul(255).add(0.5)), is = (...names) => names.reduce((s, n) => s.add(step(abs(code.sub(cropCode(n))), 0.5)), float(0));
  const u = xz.x.mul(Math.cos(TURN)).add(xz.y.mul(Math.sin(TURN))), fine = fwidth(u);
  // The map's colours are October's: on the other dates the fields' own, as light and dark in places as those were.
  const light = clamp(was.x.add(was.y).div(is('ploughed', 'fallow').mul(-0.36).add(is('pasture').mul(-0.2)).add(0.57)), 0.65, 1.35);
  const own = [['wheat', 'wheat'], ['fallow', 'fallow'], ['pasture', 'pasture'], ['stubble', 'stubble']].reduce((c, [k, n]) => mix(c, year[k].xyz.mul(light), is(n).mul(year[k].w)), was);
  const base = own.mul(mix(vec3(1), year.earth, is('vines', 'olives', 'orchard', 'ploughed', 'cabbage', 'onions', 'salad')));
  /** How near the middle of a row (0 there, half the gap between two), and whether the rows can still be told apart. */
  const near = (gap) => abs(fract(u.div(gap)).sub(0.5)).mul(gap), seen = (gap) => smoothstep(gap * 0.62, gap * 0.3, fine);
  const vines = is('vines'), beds = is('cabbage', 'onions', 'salad'), ploughed = is('ploughed'), strips = smoothstep(FAR * 0.86, FAR, far);
  // Under the vines the earth is hoed bare; where they are too far off to be drawn, the rows themselves.
  const row = smoothstep(0.75, 0.32, near(ROWS.vines.gap)), hoed = vec3(1.2, 1.02, 0.95).mul(mix(1, 0.78, row)), rows = mix(vec3(1.17, 1.07, 1.22), year.vines, row);
  const vine = mix(hoed, mix(vec3(1), rows, seen(ROWS.vines.gap)), strips);
  // Beds: raised, dark earth between their plants, the paths trodden pale.
  const bed = smoothstep(0.7, 0.54, near(ROWS.beds.gap)), close = smoothstep(70, 45, far);
  const garden = mix(vec3(1), mix(vec3(1.32, 1.14, 1.3), mix(vec3(0.82, 1.04, 0.72), vec3(0.86, 0.76, 0.84), close), bed), seen(ROWS.beds.gap));
  const wave = u.mul((2 * Math.PI) / ROWS.furrows), ridge = sin(wave), show = seen(ROWS.furrows);
  const furrow = float(1).add(ridge.mul(0.2).mul(show));
  // Between the stalks of the stubble the bare earth shows, close by.
  const stalks = mix(vec3(0.74, 0.69, 0.68), vec3(1), smoothstep(16, 60, far));
  const colour = base.mul(mix(vec3(1), stalks, is('stubble', 'wheat'))).mul(mix(vec3(1), vine, vines)).mul(mix(vec3(1), garden, beds)).mul(mix(1, furrow, ploughed));
  const tilt = cos(wave).mul(-0.42).mul(show).mul(ploughed).add(smoothstep(0.5, 0.72, near(ROWS.beds.gap)).mul(smoothstep(0.84, 0.72, near(ROWS.beds.gap))).mul(fract(u.div(ROWS.beds.gap)).sub(0.5).sign()).mul(0.6).mul(seen(ROWS.beds.gap)).mul(beds));
  return { colour, tilt: vec3(tilt.mul(Math.cos(TURN)), 0, tilt.mul(Math.sin(TURN))), bare: max(vines, max(beds, ploughed)), base };
}
