/**
 * Rays against the town, fast (Look 1). Every step a walker takes asks what is ahead at knee height and how high the
 * ground is underfoot, and a tap asks what is under the finger. three tests a ray against every triangle of each mesh
 * whose box it crosses, and the town's meshes are each a tile (200 m) of one material: a step tested some 600,000
 * triangles, 50 ms a frame on a desktop and two or three times that on a phone. Here each mesh's triangles are sorted
 * once, when a ray first reaches it, into squares of 4 m across the ground; a ray tests only those in the squares it
 * crosses, the nearest square first, and stops at the first hit (the callers want only the nearest). The squares are
 * sorted round the walker ahead of time, a mesh or two a frame (warmRays); a long ray (a tap) through a mesh not yet
 * sorted is tested as three does, rather than sort half the town at once.
 */
import * as THREE from 'three';

/** The squares' side, in metres, and how many squares a triangle may cross before it goes in the list that every ray
 * reaching the mesh tests (the land under a whole quarter of the town, say). */
const CELL = 4;
const BIG = 4096;

interface Grid {
  x0: number; z0: number; nx: number; nz: number; cell: number;
  /** Square k's triangles are items[start[k]] to items[start[k + 1]]. */
  start: Uint32Array; items: Uint32Array; big: Uint32Array;
  /** The last ray that tested each triangle (one triangle is in several squares), and that ray's number. */
  seen: Uint16Array; no: number;
}

const grids = new WeakMap<THREE.BufferGeometry, Grid>();
/** A ray longer than this (metres) through a mesh whose squares are not sorted yet is tested as three does. */
const LONG = 50;
/** Rounding room, in the mesh's units: a flat mesh's box is no thicker than its floor, so a ray down through it enters
 * and leaves the box at one distance, and the hit is a hair either side. */
const EPS = 0.01;

/** The squares a triangle's box covers, [i0, i1, j0, j1] in `out`, and how many they are. */
function span(p: ArrayLike<number>, a: number, b: number, c: number, x0: number, z0: number, cell: number, nx: number, nz: number, out: number[]) {
  const ax = p[a * 3], az = p[a * 3 + 2], bx = p[b * 3], bz = p[b * 3 + 2], cx = p[c * 3], cz = p[c * 3 + 2];
  out[0] = Math.max(0, Math.min(nx - 1, Math.floor((Math.min(ax, bx, cx) - x0) / cell)));
  out[1] = Math.max(0, Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cell)));
  out[2] = Math.max(0, Math.min(nz - 1, Math.floor((Math.min(az, bz, cz) - z0) / cell)));
  out[3] = Math.max(0, Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / cell)));
  return (out[1] - out[0] + 1) * (out[3] - out[2] + 1);
}

/** Whether a triangle (seen from above) crosses square (i, j): long thin ones, a street's, cross only a few of the
 * squares their box covers. The two shapes are apart if some side of the triangle has the whole square beyond it. */
function crosses(p: ArrayLike<number>, a: number, b: number, c: number, x0: number, z0: number, x1: number, z1: number) {
  const ax = p[a * 3], az = p[a * 3 + 2], bx = p[b * 3], bz = p[b * 3 + 2], cx = p[c * 3], cz = p[c * 3 + 2];
  const turn = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  if (turn === 0) return true;
  const side = (px: number, pz: number, qx: number, qz: number) => {
    // The square's corner furthest inward of the side p→q; outside it, the square is beyond the side.
    const nx = -(qz - pz) * turn, nz = (qx - px) * turn;
    return (nx > 0 ? x1 : x0) * nx - px * nx + ((nz > 0 ? z1 : z0) - pz) * nz >= 0;
  };
  return side(ax, az, bx, bz) && side(bx, bz, cx, cz) && side(cx, cz, ax, az);
}

/** Square k's triangles, from each triangle's box and, for the bigger ones, the squares it really crosses. */
function cells(p: ArrayLike<number>, a: number, b: number, c: number, x0: number, z0: number, cell: number, nx: number, r: number[], add: (k: number) => void) {
  const small = (r[1] - r[0] + 1) * (r[3] - r[2] + 1) <= 4;
  for (let j = r[2]; j <= r[3]; j++) {
    for (let i = r[0]; i <= r[1]; i++) {
      if (small || crosses(p, a, b, c, x0 + i * cell, z0 + j * cell, x0 + (i + 1) * cell, z0 + (j + 1) * cell)) add(j * nx + i);
    }
  }
}

function build(g: THREE.BufferGeometry, cell: number): Grid {
  const p = (g.getAttribute('position') as THREE.BufferAttribute).array;
  const idx = g.index ? g.index.array : null;
  const nt = (idx ? idx.length : p.length / 3) / 3;
  const v = (k: number) => (idx ? idx[k] : k);
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox!;
  const x0 = bb.min.x, z0 = bb.min.z;
  const nx = Math.max(1, Math.ceil((bb.max.x - x0) / cell)), nz = Math.max(1, Math.ceil((bb.max.z - z0) / cell));
  const count = new Uint32Array(nx * nz + 1), r = [0, 0, 0, 0];
  const big: number[] = [];
  const bump = (k: number) => { count[k]++; };
  for (let t = 0; t < nt; t++) {
    const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2);
    if (span(p, a, b, c, x0, z0, cell, nx, nz, r) > BIG) { big.push(t); continue; }
    cells(p, a, b, c, x0, z0, cell, nx, r, bump);
  }
  const start = new Uint32Array(nx * nz + 1);
  for (let k = 0; k < nx * nz; k++) start[k + 1] = start[k] + count[k];
  const items = new Uint32Array(start[nx * nz]), at = start.slice(0, nx * nz);
  let tri = 0;
  const put = (k: number) => { items[at[k]++] = tri; };
  for (let t = 0; t < nt; t++) {
    const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2);
    if (span(p, a, b, c, x0, z0, cell, nx, nz, r) > BIG) continue;
    tri = t;
    cells(p, a, b, c, x0, z0, cell, nx, r, put);
  }
  return { x0, z0, nx, nz, cell, start, items, big: Uint32Array.from(big), seen: new Uint16Array(nt), no: 0 };
}

const _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _sphere = new THREE.Sphere(), _hitAt = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3();

/** A mesh's `raycast`, in place of three's: the same hits (the nearest only), found through the squares. */
function gridRaycast(this: THREE.Mesh, raycaster: THREE.Raycaster, out: THREE.Intersection[]) {
  const g = this.geometry, material = this.material;
  if (Array.isArray(material) || g.groups.length || !g.getAttribute('position')) {
    THREE.Mesh.prototype.raycast.call(this, raycaster, out);
    return;
  }
  // The sphere round the mesh, as three does: missed, or out of reach.
  if (!g.boundingSphere) g.computeBoundingSphere();
  _sphere.copy(g.boundingSphere!).applyMatrix4(this.matrixWorld);
  _ray.copy(raycaster.ray).recast(raycaster.near);
  if (!_sphere.containsPoint(_ray.origin)) {
    if (_ray.intersectSphere(_sphere, _hitAt) === null) return;
    if (_ray.origin.distanceToSquared(_hitAt) > (raycaster.far - raycaster.near) ** 2) return;
  }
  // In the mesh's own units (centimetres), along the part of the ray in reach and in the mesh's box.
  _inv.copy(this.matrixWorld).invert();
  _ray.copy(raycaster.ray).applyMatrix4(_inv);
  const k = 1 / this.matrixWorld.getMaxScaleOnAxis();
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox!, o = _ray.origin, d = _ray.direction;
  let t0 = raycaster.near * k, t1 = raycaster.far * k;
  for (const ax of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[ax]) < 1e-12) { if (o[ax] < bb.min[ax] || o[ax] > bb.max[ax]) return; continue; }
    let ta = (bb.min[ax] - o[ax]) / d[ax], tb = (bb.max[ax] - o[ax]) / d[ax];
    if (ta > tb) { const s = ta; ta = tb; tb = s; }
    t0 = Math.max(t0, ta - EPS); t1 = Math.min(t1, tb + EPS);
    if (t0 > t1) return;
  }
  let grid = grids.get(g);
  if (!grid) {
    if ((Math.min(t1, raycaster.far * k) - t0) / k > LONG) { THREE.Mesh.prototype.raycast.call(this, raycaster, out); return; }
    grids.set(g, (grid = build(g, CELL * k)));
  }
  const p = (g.getAttribute('position') as THREE.BufferAttribute).array;
  const idx = g.index ? g.index.array : null;
  const back = (material as THREE.Material).side === THREE.BackSide, cull = (material as THREE.Material).side === THREE.FrontSide;
  if (++grid.no === 0xffff) { grid.seen.fill(0); grid.no = 1; }
  const no = grid.no;
  let best = Infinity, bestT = -1;
  const test = (t: number) => {
    if (grid!.seen[t] === no) return;
    grid!.seen[t] = no;
    const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
    _a.set(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]);
    _b.set(p[b * 3], p[b * 3 + 1], p[b * 3 + 2]);
    _c.set(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]);
    const hit = back ? _ray.intersectTriangle(_c, _b, _a, true, _p) : _ray.intersectTriangle(_a, _b, _c, cull, _p);
    if (!hit) return;
    const s = _p.sub(o).dot(d);
    if (s >= t0 - 1e-6 && s < best) { best = s; bestT = t; }
  };
  for (let i = 0; i < grid.big.length; i++) test(grid.big[i]);
  // The squares the ray crosses, across the ground, nearest first (a hit inside a square is in that square's list,
  // so once the nearest hit comes before the next square, no square further on can have a nearer one).
  const { x0, z0, nx, nz, cell, start, items } = grid;
  const x = o.x + d.x * t0, z = o.z + d.z * t0;
  let i = Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / cell))), j = Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / cell)));
  const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
  const dX = Math.abs(d.x) > 1e-12 ? cell / Math.abs(d.x) : Infinity, dZ = Math.abs(d.z) > 1e-12 ? cell / Math.abs(d.z) : Infinity;
  let nX = Math.abs(d.x) > 1e-12 ? (x0 + (i + (d.x > 0 ? 1 : 0)) * cell - o.x) / d.x : Infinity;
  let nZ = Math.abs(d.z) > 1e-12 ? (z0 + (j + (d.z > 0 ? 1 : 0)) * cell - o.z) / d.z : Infinity;
  for (;;) {
    const kk = j * nx + i;
    for (let n = start[kk]; n < start[kk + 1]; n++) test(items[n]);
    const next = Math.min(nX, nZ);
    if (best <= next || next > t1) break;
    if (nX < nZ) { i += si; nX += dX; if (i < 0 || i >= nx) break; } else { j += sj; nZ += dZ; if (j < 0 || j >= nz) break; }
  }
  if (bestT < 0 || best > t1) return;
  const a = idx ? idx[bestT * 3] : bestT * 3, b = idx ? idx[bestT * 3 + 1] : bestT * 3 + 1, c = idx ? idx[bestT * 3 + 2] : bestT * 3 + 2;
  _a.set(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]);
  _b.set(p[b * 3], p[b * 3 + 1], p[b * 3 + 2]);
  _c.set(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]);
  const point = _ray.at(best, new THREE.Vector3()).applyMatrix4(this.matrixWorld);
  const distance = raycaster.ray.origin.distanceTo(point);
  if (distance < raycaster.near || distance > raycaster.far) return;
  const normal = THREE.Triangle.getNormal(_a, _b, _c, new THREE.Vector3());
  out.push({ distance, point, object: this, face: { a, b, c, normal, materialIndex: 0 }, faceIndex: bestT });
}

/** Rays against this mesh go through the squares from now on. */
export function fastRays(mesh: THREE.Mesh) {
  mesh.raycast = gridRaycast;
}

/** Sorts the squares of the meshes within `reach` metres of (x, z) that are not sorted yet, nearest first, for at most
 * `ms` milliseconds (and always one): called each frame on foot, so the tiles round the walker are ready before the
 * walker gets there. */
export function warmRays(meshes: THREE.Mesh[], x: number, z: number, reach: number, ms: number) {
  let todo: { m: THREE.Mesh; d: number }[] | null = null;
  for (const m of meshes) {
    if (m.raycast !== gridRaycast || grids.has(m.geometry)) continue;
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    _sphere.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld);
    const d = Math.hypot(_sphere.center.x - x, _sphere.center.z - z) - _sphere.radius;
    if (d <= reach) (todo ??= []).push({ m, d });
  }
  if (!todo) return;
  todo.sort((p, q) => p.d - q.d);
  const until = performance.now() + ms;
  for (const { m } of todo) {
    grids.set(m.geometry, build(m.geometry, CELL / m.matrixWorld.getMaxScaleOnAxis()));
    if (performance.now() > until) return;
  }
}
