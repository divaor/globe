// The land around the 3D city (v0.82.0): the sky, the haze, the hills and the sea, roughly, for the skyline. Around
// Pompeii: Vesuvius to the north-west, about 9 km away (one broad peak before AD 79, as the painting of Bacchus in the
// House of the Centenary shows it; today Monte Somma's ridge and the newer cone inside it), the Lattari mountains to
// the south and the Bay of Naples to the west, nearer the town then than now. Heights and coasts are sketched by hand
// from a map, enough to see where one is, not to measure.
import * as THREE from 'three';
import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js';
import { cameraPosition, luminance, mix, positionWorld, vec3, vec4, vertexColor } from 'three/tsl';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { L } from '../app/i18n';
import type { Plan } from './viewer';
import type { Clouds } from './clouds';
import { DOME, SKY, type PhotoLight } from './look';

const THEN = 1, NOW = 2;
type Epoch = 'then' | 'now';
type P2 = [number, number];
const lin = (c: number) => Math.pow(c, 2.2);

function inRing(p: P2, r: P2[]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function edgeDist(p: P2, r: P2[]) {
  let best = Infinity;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wobble = (x: number, z: number) => Math.sin(x / 1700 + Math.sin(z / 2300) * 2) * 0.5 + Math.sin(z / 1300 - x / 3100) * 0.3 + Math.sin((x + z) / 700) * 0.2;

/** Pompeii's surroundings, in metres east (x) and south (z) of the crossroads; heights above the street. */
function pompeii(epoch: Epoch, half: number, ring?: P2[]) {
  // The town wall's ring in the land's coordinates (x east, z south).
  const wallRing = ring?.map(([x, y]) => [x, -y] as P2);
  // The coast, south-east round the bay: Torre del Greco, Torre Annunziata (the shore a kilometre nearer the town in
  // AD 79), Castellammare, Vico Equense, Sorrento, round the peninsula, the Amalfi coast.
  const land: P2[] = [[-40000, -40000], [-40000, -12000], [-20000, -11000], [-10000, -4400], epoch === 'then' ? [-2200, 400] : [-3200, 0], [-700, 5500],
    [-4000, 9500], [-10000, 13300], [-20000, 14800], [-19000, 17200], [-6000, 19300], [10000, 18800], [40000, 17000], [40000, -40000], [-40000, -40000]];
  const cone = (x: number, z: number, cx: number, cz: number, R: number, H: number, p: number) => { const r = Math.hypot(x - cx, z - cz); return r < R ? H * Math.pow(1 - r / R, p) : 0; };
  const height = (x: number, z: number): number => {
    const p: P2 = [x, z];
    const onLand = inRing(p, land);
    const shore = edgeDist(p, land);
    if (!onLand) return -6 - Math.min(40, shore / 40);
    const r = Math.hypot(x, z);
    let h = -3 + 14 * wobble(x, z) * smooth(1500, 4500, r);
    h = Math.min(h, -3 + (shore - 300) / 60);
    // Around the modelled part of the town the land comes up to the street, so the model sits in it, not on a plinth:
    // round the whole town up to the foot of its wall (v0.83.0), and inside it just below the town's floors.
    if (wallRing) {
      if (inRing(p, wallRing)) return -0.6;
      h += (-0.25 - h) * smooth(260, 30, edgeDist(p, wallRing));
    } else h += (-0.25 - h) * smooth(half * 1.45 + 260, half * 1.45 + 40, r);
    let v: number;
    if (epoch === 'then') {
      // One broad mountain with a flattish, ash-grey top (as Strabo described it).
      v = Math.min(cone(x, z, -4900, -8300, 6400, 1750, 1.3), 1580) * (1 + 0.05 * Math.sin(Math.atan2(x + 4900, z + 8300) * 9) * smooth(0, 5000, Math.hypot(x + 4900, z + 8300)));
    } else {
      const base = cone(x, z, -5000, -8200, 6400, 720, 1.3);
      const r1 = Math.hypot(x + 5220, z + 7930);
      let gc = cone(x, z, -5220, -7930, 2300, 1281, 0.95);
      if (r1 < 320) gc -= 160 * (1 - r1 / 320);
      // Monte Somma: the old rim, an arc round the north side of the new cone.
      const dx = x + 5000, dz = z + 8200, r2 = Math.hypot(dx, dz), bearing = Math.abs(Math.atan2(dx, -dz)) * (180 / Math.PI);
      const somma = 1132 * Math.exp(-(((r2 - 2350) / 650) ** 2)) * smooth(118, 78, bearing) * (1 + 0.06 * Math.sin(r2 / 90 + bearing / 7));
      v = Math.max(base, gc, somma);
    }
    // The Lattari mountains, from Monte Faito west along the Sorrento peninsula.
    const zc = 9200 - 0.4 * x;
    const ridge = 1200 * Math.exp(-(((z - zc) / 2600) ** 2)) * (0.78 + 0.16 * Math.sin(x / 2100) + 0.08 * Math.sin(x / 760)) * smooth(-23000, -15000, x) * smooth(16000, 7000, x);
    return Math.max(h, v - 3, ridge - 3);
  };
  const colour = (x: number, z: number, y: number): [number, number, number] => {
    if (y < -6.5) return [0.2, 0.3, 0.32];
    const n = 0.5 + 0.5 * Math.sin(x / 310 + Math.sin(z / 270) * 3) * Math.sin(z / 420 - x / 190);
    let c: [number, number, number] = epoch === 'then'
      ? [0.5 + 0.12 * n, 0.57 - 0.03 * n, 0.32 + 0.06 * n] // fields, vineyards and orchards
      : [0.56 + 0.08 * n, 0.56 + 0.02 * n, 0.47 + 0.05 * n]; // towns among the fields
    const up = smooth(60, 500, y);
    c = c.map((v, i) => v * (1 - up) + [0.36, 0.45, 0.28][i] * up) as [number, number, number];
    if (epoch === 'now' && y > 820) { const t = smooth(820, 1000, y); c = c.map((v, i) => v * (1 - t) + [0.47, 0.4, 0.35][i] * t) as [number, number, number]; }
    if (epoch === 'then' && y > 1350) { const t = smooth(1350, 1500, y); c = c.map((v, i) => v * (1 - t) + [0.56, 0.54, 0.5][i] * t) as [number, number, number]; }
    return c;
  };
  const labels = epoch === 'then'
    ? [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-4900, 1800, -8300) }]
    : [{ text: L('Vesuvius', 'Vesubio'), at: new THREE.Vector3(-5220, 1330, -7930) }, { text: 'Monte Somma', at: new THREE.Vector3(-4300, 1180, -10400) }];
  return { height, colour, labels };
}

function terrain(epoch: Epoch, half: number, ring: P2[] | undefined, clouds: Clouds) {
  const site = pompeii(epoch, half, ring);
  const X0 = -27000, X1 = 17000, Z0 = -27000, Z1 = 24000;
  // Finer near the town than far away: the grid's lines are spaced along a curve.
  const axis = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; const s = Math.sign(t) * Math.pow(Math.abs(t), 1.6); return s < 0 ? -s * a : s * b; });
  const xs = axis(X0, X1, 150), zs = axis(Z0, Z1, 170);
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
  // The clouds' shadows cross the land (the town is kept clear of them, so its materials do without).
  mat.colorNode = vertexColor().rgb.mul(clouds.shadow(positionWorld));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.layers.set(epoch === 'then' ? THEN : NOW);
  return { mesh: m, labels: site.labels };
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
  m.colorNode = vec4(mix(vec3(luminance(c)), c, light.domeSaturation).mul(light.skyScale).mul(light.domeGain).mul(cloud.a).add(cloud.rgb).add(light.skyGlow()), 1);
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

export function scenery(plan: Plan, ring: P2[] | undefined, light: PhotoLight, clouds: Clouds) {
  const then = terrain('then', plan.half, ring, clouds), now = terrain('now', plan.half, ring, clouds);
  // Smooth enough to show the sky.
  const seaColour = new THREE.Color().setRGB(0.2, 0.38, 0.5, THREE.SRGBColorSpace).multiplyScalar(0.35);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial({ color: seaColour, roughness: 0.18 }));
  sea.position.y = -6;
  sea.layers.enableAll();
  const s = sky(light, clouds);
  const labels = [
    ...then.labels.map((l) => ({ ...l, far: 40000, epoch: 'then' as const })),
    ...now.labels.map((l) => ({ ...l, far: 40000, epoch: 'now' as const })),
    { text: L('Bay of Naples', 'Golfo de Nápoles'), at: new THREE.Vector3(-9000, 0, 4500), far: 40000, epoch: undefined },
    { text: L('Lattari mountains', 'Montes Lattari'), at: new THREE.Vector3(-2500, 1300, 10200), far: 40000, epoch: undefined },
  ];
  return { objects: [then.mesh, now.mesh, sea, s.mesh] as THREE.Object3D[], sky: s, labels };
}
