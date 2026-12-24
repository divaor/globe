// The land around the 3D city (v0.82.0): the sky, the haze, the hills and the sea, roughly, for the skyline (their shape and
// far colours are in site.ts), and since Look 4 the fields round the town: a map made ahead of time
// (scripts/data/city3d/land.mjs), whose trees plants.ts grows. Since Phase 4 the cliff, the shore, the lagoon and the river
// are drawn finely, and the water has waves, shallows and surf.
import * as THREE from 'three';
import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js';
import { abs, cameraPosition, cos, distance, float, fract, int, luminance, max, mix, normalWorldGeometry, positionWorld, renderGroup, sin, smoothstep, texture, transformNormalToView, uniform, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { L } from '../app/i18n';
import type { Plan } from './viewer';
import type { Clouds } from './clouds';
import { DOME, SKY, type PhotoLight } from './look';
import { LAYERS, RANGE, type Scans } from './scans';
import { SEA, inRing, pompeii, type Epoch, type P2 } from './site';
import { PX, REACH } from './fields';
import { rowsOnGround } from './strips';
import { SOIL, type DateId } from './seasons';

const THEN = 1, NOW = 2;
const lin = (c: number) => Math.pow(c, 2.2);

/** The names on the land. */
const LABELS = {
  then: () => [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-4900, 1800, -8300) }],
  now: () => [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-5220, 1330, -7930) }, { text: 'Monte Somma', at: new THREE.Vector3(-4300, 1180, -10400) }],
};

/** The land's grid lines along an axis, from `from` to `to`: close together round the town, less so over the plain the map
 * of the fields covers, and again on the side where Vesuvius stands (`peak`: from and to), coarse beyond. */
function lines(from: number, to: number, peak: P2) {
  const step = (d: number, side: number) => {
    const a = Math.abs(d);
    if (a < 900) return 42;
    if (a < REACH + 100) return 80;
    if (d * side >= Math.min(...peak.map((p) => p * side)) && d * side <= Math.max(...peak.map((p) => p * side))) return 125;
    return Math.min(1600, 80 + (a - REACH) * 0.13);
  };
  const out = [0];
  for (let x = 0; x > from; ) { x = Math.max(from, x - step(x, 1)); out.unshift(x); }
  for (let x = 0; x < to; ) { x = Math.min(to, x + step(x, 1)); out.push(x); }
  return out;
}

export interface Land {
  mesh: THREE.Mesh;
  /** The land's height at a place, as it is drawn (under water, the bed's), and the sea's. */
  at(x: number, z: number): number; sea: number;
  /** Lays the map of the fields on it (land.mjs draws it); and the map of what is grown in them, whose rows then show. */
  fields(map: THREE.Texture): void; rows(crops: Uint8Array): void;
  /** The colours of another date of the farming year. */
  season(date: DateId): void;
  /** Whether a place is inside the town wall, where the town's own floors lie on it; whether it is out in the open sea. */
  town(x: number, z: number): boolean; open(x: number, z: number): boolean;
}
/** How fine the ground is drawn where it turns: a cliff, a bank, a shore (m). */
const FINE = 5.4;

function terrain(epoch: Epoch, half: number, ring: P2[] | undefined, clouds: Clouds, scans: Scans): Land {
  // The town wall's ring in the land's coordinates (x east, z south).
  const wall = ring?.map(([x, y]) => [x, -y] as P2), site = pompeii(epoch, half, wall), { sea } = site;
  const xs = lines(-27000, 17000, [-11400, 0]), zs = lines(-27000, 24000, [-14700, 0]);
  const nx = xs.length, nz = zs.length;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const point = (x: number, z: number, y = site.height(x, z)) => { pos.push(x, y, z); col.push(...site.colour(x, z, y).map(lin)); return pos.length / 3 - 1; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) point(xs[i], zs[j]);
  const Y = Float32Array.from({ length: nx * nz }, (_, k) => pos[k * 3 + 1]);
  // Squares where the ground turns sharply are cut into smaller ones. Where such a square meets a whole one its edge is kept
  // straight, so that no gap opens between them.
  const cut = (list: number[]) => list.slice(1).map((b, i) => Math.max(1, Math.round((b - list[i]) / FINE))), kx = cut(xs), kz = cut(zs);
  const fine = new Uint8Array((nx - 1) * (nz - 1)), is = (i: number, j: number) => i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1 && fine[j * (nx - 1) + i] === 1;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const w = xs[i + 1] - xs[i], d = zs[j + 1] - zs[j];
    if (w < 90 && d < 90 && site.sharp((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2, Math.hypot(w, d) / 2)) fine[j * (nx - 1) + i] = 1;
  }
  /** The corners of the small squares, by their place along the two sides; and each cut square's heights. */
  const known = new Map<number, number>(), of = new Map<number, Float32Array>(), along = (k: number[]) => k.reduce((a, n) => [...a, a[a.length - 1] + n], [0]), ax = along(kx), az = along(kz), stride = ax[ax.length - 1] + 1;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (!is(i, j)) { idx.push(a, c, b, b, c, d); continue; }
    const m = kx[i], n = kz[j], own = new Float32Array((m + 1) * (n + 1)), at: number[] = [];
    for (let v = 0; v <= n; v++) for (let u = 0; u <= m; u++) {
      const s = u / m, t = v / n, key = (az[j] + v) * stride + ax[i] + u;
      let q = (u === 0 || u === m) && (v === 0 || v === n) ? a + (u ? 1 : 0) + (v ? nx : 0) : known.get(key);
      if (q === undefined) {
        const x = xs[i] + (xs[i + 1] - xs[i]) * s, z = zs[j] + (zs[j + 1] - zs[j]) * t, l = (p: number, r: number, k: number) => Y[p] + (Y[r] - Y[p]) * k;
        q = point(x, z, u === 0 && !is(i - 1, j) ? l(a, c, t) : u === m && !is(i + 1, j) ? l(b, d, t) : v === 0 && !is(i, j - 1) ? l(a, b, s) : v === n && !is(i, j + 1) ? l(c, d, s) : undefined);
        known.set(key, q);
      }
      own[v * (m + 1) + u] = pos[q * 3 + 1];
      at.push(q);
    }
    for (let v = 0; v < n; v++) for (let u = 0; u < m; u++) { const p = v * (m + 1) + u, r = p + m + 1; idx.push(at[p], at[r], at[p + 1], at[p + 1], at[r], at[r + 1]); }
    of.set(j * (nx - 1) + i, own);
  }
  known.clear();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeVertexNormals();
  // Fields, orchards and scrub barely shine, even seen edge on: without its shine turned down a rough surface reflects
  // the bright sky at the horizon across the whole plain, and it reads as water.
  const mat = new MeshPhysicalNodeMaterial({ roughness: 1, specularIntensity: 0.12 });
  const map = texture(blank()), there = uniform(0), xz = positionWorld.xz;
  const blot = (size: number) => scans.colour.sample(xz.div(size)).depth(int(0)).rgb.mul(RANGE);
  const close = smoothstep(700, 60, distance(cameraPosition, positionWorld));
  // The map of the fields round the town (close by its squares of 2.3 m would show: the places it is read at are shaken
  // a little). Beyond it the plain goes on in the same way, with the fields of its north-east part laid to and fro, up
  // the volcano's lower slopes (vineyards, then as now) to the woods and scrub, their colours broken up by blotches.
  const far = max(abs(xz.x), abs(xz.y)), own = smoothstep(REACH, REACH * 0.93, far);
  const shaken = xz.add(blot(9).xy.sub(0.5).mul(close.mul(3.4)));
  const fold = (x: Node<'float'>, from: number, to: number) => fract(x.div(2 * (to - from))).mul(2).sub(1).abs().mul(to - from).add(from);
  const inside = map.sample(shaken.div(2 * REACH).add(0.5)).rgb, beyond = map.sample(vec2(fold(xz.x as never, 700, 2050), fold(xz.y as never, -2050, -650)).div(2 * REACH).add(0.5)).rgb;
  const flat = smoothstep(230, 70, positionWorld.y).mul(smoothstep(sea + 0.6, sea + 2.2, positionWorld.y));
  const hills = vertexColor().rgb.mul(mix(vec3(1), blot(1900).r.mul(0.5).add(blot(420).g.mul(0.6)).add(blot(90).r.mul(0.5)).add(0.2).mul(vec3(1.07, 1, 0.92)), smoothstep(20, 160, positionWorld.y)));
  // Where it is steep the hill's old lava shows, and thin grass on its ledges.
  const steep = smoothstep(0.86, 0.66, normalWorldGeometry.y.add(blot(11).x.sub(0.5).mul(0.16))).mul(own), rockAt = LAYERS.findIndex((l) => l.name === 'rock');
  const face = vec2(xz.x.add(xz.y.mul(0.8)), positionWorld.y.mul(1.4)), bands = blot(5).z.mul(0.5).add(fract(positionWorld.y.mul(0.31).add(blot(23).x.mul(1.6))).sub(0.5).abs());
  const rock = scans.colour.sample(face.div(4.6)).depth(int(rockAt)).rgb.mul(RANGE).mul(mix(vec3(0.045, 0.042, 0.042), vec3(0.135, 0.118, 0.1), bands));
  const base = mix(mix(hills, mix(beyond, inside, own), there.mul(max(own, flat))), rock, steep);
  // Close by, earth and grass (the scans), so that a field isn't a flat colour to whoever stands in it.
  // The rows of the vines and the beds, and the furrows (AD 79 only).
  const v3 = () => uniform(new THREE.Vector3(1, 1, 1)), v4 = () => uniform(new THREE.Vector4()), year = { wheat: v4(), fallow: v4(), pasture: v4(), stubble: v4(), earth: v3(), vines: v3(), land: v3() };
  const crops = epoch === 'then' ? texture(none()) : null, rows = crops && rowsOnGround(base, crops, shaken.div(2 * REACH).add(0.5), xz, distance(cameraPosition, positionWorld), year);
  // Beyond the fields' map, and all over today's land, whatever is green (or was in October) goes with the year.
  const grown = smoothstep(0.78, 0.98, base.g.div(max(base.r, 0.001))).mul(steep.oneMinus()), other = base.mul(mix(vec3(1), year.land, grown));
  const tilled = rows ? mix(other, rows.colour, own) : other;
  if (rows) mat.normalNode = transformNormalToView(normalWorldGeometry.add(rows.tilt.mul(own)).normalize());
  const grain = (name: string) => { const i = LAYERS.findIndex((l) => l.name === name), [w, h] = LAYERS[i].size; return scans.colour.sample(xz.div(vec2(w * 1.7, h * 1.7))).depth(int(i)).rgb.mul(RANGE); };
  const seen = rows ? mix(other, rows.base, own) : other, green = smoothstep(0.98, 1.2, seen.g.div(max(seen.r, 0.001))).mul(rows ? rows.bare.mul(own).oneMinus() : 1);
  // The clouds' shadows cross the land (the town is kept clear of them, so its materials do without).
  mat.colorNode = tilled.mul(mix(vec3(1), mix(grain('earth'), grain('grass'), green), close)).mul(clouds.shadow(positionWorld));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.layers.set(epoch === 'then' ? THEN : NOW);
  const inWall = wall && [...wall];
  const cell = (list: number[], x: number) => { let a = 0, b = list.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (list[c] <= x) a = c; else b = c; } return a; };
  pos.length = col.length = idx.length = 0;
  return {
    mesh: m, sea,
    town: (x, z) => !!inWall && inRing([x, z], inWall), open: (x, z) => site.shore(x, z) < 0,
    at(x, z) {
      const i = cell(xs, x), j = cell(zs, z);
      let u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]), h: ArrayLike<number> = Y, a = j * nx + i, w = nx;
      const own = of.get(j * (nx - 1) + i);
      if (own) {
        u *= kx[i]; v *= kz[j];
        const p = Math.max(0, Math.min(kx[i] - 1, Math.floor(u))), q = Math.max(0, Math.min(kz[j] - 1, Math.floor(v)));
        u -= p; v -= q; h = own; w = kx[i] + 1; a = q * w + p;
      }
      // On the two triangles of the square, parted from its north-east corner to its south-west one.
      const [y00, y10, y01, y11] = [h[a], h[a + 1], h[a + w], h[a + w + 1]];
      return u + v <= 1 ? y00 + u * (y10 - y00) + v * (y01 - y00) : y11 + (1 - u) * (y01 - y11) + (1 - v) * (y10 - y11);
    },
    season(date) {
      const s = SOIL[date];
      for (const k of ['wheat', 'fallow', 'pasture', 'stubble'] as const) year[k].value.set(...s[k]);
      for (const k of ['earth', 'vines', 'land'] as const) year[k].value.set(...s[k]);
    },
    fields(t) { const was = map.value; map.value = t; there.value = 1; was.dispose(); },
    rows(bytes) {
      if (!crops) return;
      const t = new THREE.DataTexture(bytes, PX, PX, THREE.RedFormat, THREE.UnsignedByteType), was = crops.value;
      t.needsUpdate = true;
      crops.value = t;
      was.dispose();
    },
  };
}
/** What stands for the fields' map until it is here. */
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

/** And for the map of the crops. */
const none = () => { const t = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; };

/** One of the fields' maps (`url`): north up, so its first row is the north. */
export async function fieldsMap(url: string): Promise<THREE.Texture> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }));
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** The sky (Look 1): three's SkyMesh, Preetham's daylight, in the light's units; the light works out the same sky for
 * what it casts, and the haze takes its colour. The clouds in front of it are our own (clouds.ts, Look 3). */
function sky(light: PhotoLight, clouds: Clouds) {
  const mesh = new SkyMesh();
  mesh.cloudCoverage.value = 0;
  const m = mesh.material;
  // Seen through the day's haze the sky is paler and brighter than the clear air's model: the dome alone (not its light)
  // is lightened and greyed that much.
  const c = (m.colorNode as ReturnType<typeof vec4>).rgb;
  const cloud = clouds.seen(positionWorld.sub(cameraPosition));
  const up = positionWorld.sub(cameraPosition).normalize().y;
  m.colorNode = vec4(mix(mix(vec3(luminance(c)), c, light.domeSaturation).mul(light.skyScale).mul(light.domeGain), light.nightAt(up), light.night).mul(cloud.a).add(cloud.rgb).add(light.skyGlow()), 1);
  mesh.scale.setScalar(20000);
  mesh.layers.enableAll();
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return {
    mesh: mesh as THREE.Mesh,
    update(dir: THREE.Vector3, alt: number) {
      mesh.sunPosition.value.copy(dir);
      mesh.turbidity.value = SKY.turbidity;
      mesh.rayleigh.value = SKY.rayleigh;
      mesh.mieCoefficient.value = DOME.mieCoefficient;
      mesh.mieDirectionalG.value = DOME.mieDirectionalG;
      light.update(dir, alt);
      clouds.hour();
    },
  };
}

/** The map of the shallows: from where, how far across, and a point's side (m). */
const SHOAL = { x: -1560, z: -860, w: 3360, h: 3360, cell: 7 };
/** The sea of one time, and with it the lagoon, the marshes and the river, which lie as low: waves (seconds: `time`), the bed
 * showing through where it is shallow, and surf along the open shore. */
function water(epoch: Epoch, land: Land, time: Node<'float'>, scans: Scans) {
  const { x: x0, z: z0, w, h, cell } = SHOAL, nx = w / cell, nz = h / cell, d = new Uint8Array(nx * nz * 2);
  // How deep it is, to 4 m, and which of it is the open sea.
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) d[(j * nx + i) * 2] = Math.max(0, Math.min(255, ((SEA[epoch] - land.at(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell)) / 4) * 255));
  // (A little of the beach with it, so that the shore's own edge counts as open.)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (d[(j * nx + i) * 2] && land.open(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell)) for (let k = i; k < Math.min(nx, i + 3); k++) d[(j * nx + k) * 2 + 1] = 255;
  const map = new THREE.DataTexture(d, nx, nz, THREE.RGFormat, THREE.UnsignedByteType);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  const p = positionWorld.xz, st = p.sub(vec2(x0, z0)).div(vec2(w, h)), far = distance(cameraPosition, positionWorld);
  const known = smoothstep(0, 0.02, st.x).mul(smoothstep(0, 0.02, st.y)).mul(smoothstep(1, 0.98, st.x)).mul(smoothstep(1, 0.98, st.y)).mul(epoch === 'then' ? 1 : 0);
  const s = texture(map).sample(st), deep = mix(float(4), s.r.mul(4), known), open = mix(float(1), s.g, known);
  // Waves from the west, long ones on the open sea and ripples everywhere, each lower the further off it is seen.
  const wave = (dx: number, dz: number, long: number, high: Node<'float'> | number, fast: number, to: number) => {
    const k = (2 * Math.PI) / long, a = p.x.mul(dx * k).add(p.y.mul(dz * k)).add(time.mul(fast * Math.sqrt(9.8 * k)));
    return vec2(dx, dz).mul(cos(a.add(sin(p.x.mul(dz * k * 0.31).sub(p.y.mul(dx * k * 0.27)).add(long)).mul(1.4))).mul(k).mul(high)).mul(smoothstep(to, to * 0.25, far));
  };
  const out = open.mul(smoothstep(0.15, 3.6, deep));
  const slope = wave(-0.95, 0.3, 23, out.mul(0.15), 1, 2600).add(wave(-0.8, -0.6, 11, out.mul(0.065), 1, 1300)).add(wave(-0.35, 0.94, 4.3, open.mul(0.018).add(0.004), 1, 500))
    .add(wave(0.7, 0.71, 1.9, 0.0045, 1, 220)).add(wave(-0.98, 0.17, 0.83, 0.0024, 1, 90)).add(wave(0.21, -0.97, 0.47, 0.0013, 1, 50));
  const m = new MeshStandardNodeMaterial({ metalness: 0 });
  const bed = mix(vec3(0.05, 0.056, 0.038), vec3(0.012, 0.037, 0.05), smoothstep(0.1, 2.2, deep)), sea = mix(bed, vec3(0.011, 0.04, 0.062), open.mul(smoothstep(0.8, 3.2, deep)));
  // The surf: two lines of it, coming in and thinning out, broken along the shore.
  const spots = (size: number, drift: number) => scans.colour.sample(p.add(vec2(time.mul(drift), 0)).div(size)).depth(int(0)).rgb.mul(RANGE), wide = spots(47, 0).x, fine = spots(5.3, 0.25);
  const surf = (at: number) => {
    const run = fract(time.div(11).add(at)), line = deep.add(wide.sub(0.5).mul(0.5)).sub(mix(float(1.35), float(0.06), run)), width = mix(float(0.05), float(0.13), run);
    // (Its back trails out behind it.)
    return max(smoothstep(width, 0, abs(line)), smoothstep(width.mul(5), 0, line).mul(smoothstep(-0.02, 0.02, line)).mul(0.45)).mul(smoothstep(0, 0.3, run)).mul(smoothstep(1, 0.8, run));
  };
  const edge = smoothstep(0.1, 0.02, deep).mul(0.6), foam = max(max(surf(0), surf(0.5)), edge).mul(smoothstep(0.3, 0.75, fine.x.mul(0.6).add(fine.z.mul(0.5)))).mul(open).mul(known).mul(smoothstep(800, 120, far)).mul(0.75);
  m.colorNode = mix(sea, vec3(0.62, 0.65, 0.64), foam);
  m.roughnessNode = mix(mix(float(0.08), float(0.2), smoothstep(150, 2500, far)), float(0.8), foam);
  m.normalNode = transformNormalToView(vec3(slope.x.negate(), 1, slope.y.negate()).normalize());
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000).rotateX(-Math.PI / 2), m);
  mesh.position.y = SEA[epoch];
  mesh.receiveShadow = true;
  mesh.layers.set(epoch === 'then' ? THEN : NOW);
  return mesh;
}

export function scenery(plan: Plan, ring: P2[] | undefined, light: PhotoLight, clouds: Clouds, scans: Scans) {
  const then = terrain('then', plan.half, ring, clouds, scans), now = terrain('now', plan.half, ring, clouds, scans);
  const time = uniform(0).setGroup(renderGroup), seas = [water('then', then, time, scans), water('now', now, time, scans)];
  const s = sky(light, clouds);
  const labels = [
    ...LABELS.then().map((l) => ({ ...l, far: 40000, epoch: 'then' as const })),
    ...LABELS.now().map((l) => ({ ...l, far: 40000, epoch: 'now' as const })),
    { text: L('Bay of Naples', 'Golfo de Nápoles'), at: new THREE.Vector3(-9000, 0, 4500), far: 40000, epoch: undefined },
    { text: L('Lattari mountains', 'Montes Lattari'), at: new THREE.Vector3(-2500, 1300, 10200), far: 40000, epoch: undefined },
  ];
  /** Moves the waves on (s). */
  const waves = (t: number) => { time.value = t % 3600; };
  return { objects: [then.mesh, now.mesh, ...seas, s.mesh] as THREE.Object3D[], sky: s, labels, land: { then, now }, waves };
}
