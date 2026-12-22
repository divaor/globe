// The land around the 3D city (v0.82.0): the sky, the haze, the hills and the sea, roughly, for the skyline (their shape and
// far colours are in site.ts), and since Look 4 the fields round the town: a map made ahead of time
// (scripts/data/city3d/land.mjs), whose trees plants.ts grows.
import * as THREE from 'three';
import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js';
import { abs, cameraPosition, distance, fract, int, luminance, max, mix, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { L } from '../app/i18n';
import type { Plan } from './viewer';
import type { Clouds } from './clouds';
import { DOME, SKY, type PhotoLight } from './look';
import { LAYERS, RANGE, type Scans } from './scans';
import { pompeii, type Epoch, type P2 } from './site';

const THEN = 1, NOW = 2;
const lin = (c: number) => Math.pow(c, 2.2);

/** The names on the land. */
const LABELS = {
  then: () => [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-4900, 1800, -8300) }],
  now: () => [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-5220, 1330, -7930) }, { text: 'Monte Somma', at: new THREE.Vector3(-4300, 1180, -10400) }],
};

/** Half the side of the fields' map (m): scripts/data/city3d/land.mjs draws them. */
const REACH = 2400;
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

export interface Land { mesh: THREE.Mesh; /** The land's height at a place, as it is drawn. */ at(x: number, z: number): number; /** Lays the map of the fields on it. */ fields(map: THREE.Texture): void }

function terrain(epoch: Epoch, half: number, ring: P2[] | undefined, clouds: Clouds, scans: Scans): Land {
  // The town wall's ring in the land's coordinates (x east, z south).
  const site = pompeii(epoch, half, ring?.map(([x, y]) => [x, -y] as P2));
  const xs = lines(-27000, 17000, [-11400, 0]), zs = lines(-27000, 24000, [-14700, 0]);
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j];
    const y = site.height(x, z);
    pos.set([x, y, z], k * 3);
    col.set(site.colour(x, z, y).map(lin), k * 3);
  }
  const idx: number[] = [];
  for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
    const a = (j - 1) * nx + i - 1, b = a + 1, c = j * nx + i - 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(nx * nz > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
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
  const flat = smoothstep(230, 70, positionWorld.y).mul(smoothstep(-5.4, -3.8, positionWorld.y));
  const hills = vertexColor().rgb.mul(mix(vec3(1), blot(1900).r.mul(0.5).add(blot(420).g.mul(0.6)).add(blot(90).r.mul(0.5)).add(0.2).mul(vec3(1.07, 1, 0.92)), smoothstep(20, 160, positionWorld.y)));
  const base = mix(hills, mix(beyond, inside, own), there.mul(max(own, flat)));
  // Close by, earth and grass (the scans), so that a field isn't a flat colour to whoever stands in it.
  const grain = (name: string) => { const i = LAYERS.findIndex((l) => l.name === name), [w, h] = LAYERS[i].size; return scans.colour.sample(xz.div(vec2(w * 1.7, h * 1.7))).depth(int(i)).rgb.mul(RANGE); };
  const green = smoothstep(0.98, 1.2, base.g.div(max(base.r, 0.001)));
  // The clouds' shadows cross the land (the town is kept clear of them, so its materials do without).
  mat.colorNode = base.mul(mix(vec3(1), mix(grain('earth'), grain('grass'), green), close)).mul(clouds.shadow(positionWorld));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.layers.set(epoch === 'then' ? THEN : NOW);
  const cell = (list: number[], x: number) => { let a = 0, b = list.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (list[c] <= x) a = c; else b = c; } return a; };
  return {
    mesh: m,
    at(x, z) {
      const i = cell(xs, x), j = cell(zs, z), u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]);
      const y = (a: number, b: number) => pos[(b * nx + a) * 3 + 1];
      // On the two triangles of the square, parted from its north-east corner to its south-west one.
      return u + v <= 1 ? y(i, j) + u * (y(i + 1, j) - y(i, j)) + v * (y(i, j + 1) - y(i, j)) : y(i + 1, j + 1) + (1 - u) * (y(i, j + 1) - y(i + 1, j + 1)) + (1 - v) * (y(i + 1, j) - y(i + 1, j + 1));
    },
    fields(t) { const was = map.value; map.value = t; there.value = 1; was.dispose(); },
  };
}
/** What stands for the fields' map until it is here. */
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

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

export function scenery(plan: Plan, ring: P2[] | undefined, light: PhotoLight, clouds: Clouds, scans: Scans) {
  const then = terrain('then', plan.half, ring, clouds, scans), now = terrain('now', plan.half, ring, clouds, scans);
  // Smooth enough to show the sky.
  const seaColour = new THREE.Color().setRGB(0.2, 0.38, 0.5, THREE.SRGBColorSpace).multiplyScalar(0.35);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial({ color: seaColour, roughness: 0.18 }));
  sea.position.y = -6;
  sea.layers.enableAll();
  const s = sky(light, clouds);
  const labels = [
    ...LABELS.then().map((l) => ({ ...l, far: 40000, epoch: 'then' as const })),
    ...LABELS.now().map((l) => ({ ...l, far: 40000, epoch: 'now' as const })),
    { text: L('Bay of Naples', 'Golfo de Nápoles'), at: new THREE.Vector3(-9000, 0, 4500), far: 40000, epoch: undefined },
    { text: L('Lattari mountains', 'Montes Lattari'), at: new THREE.Vector3(-2500, 1300, 10200), far: 40000, epoch: undefined },
  ];
  return { objects: [then.mesh, now.mesh, sea, s.mesh] as THREE.Object3D[], sky: s, labels, land: { then, now } };
}
