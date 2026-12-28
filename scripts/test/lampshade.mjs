// Checks what stops the light of lamps and lanterns in the 3D cities (src/city3d/rays.ts and lampshade.ts; Phase 6 of
// docs/pompeii-3d-plan.md) with Node, on the towns' own meshes: that the walls round a lamp are all found, that none of its light
// gets to another floor or through a room's walls, that it does get to whoever sits by it, and that the picture the light is read
// from has a place for every direction.
// Usage: node scripts/test/lampshade.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DATA = path.join(ROOT, 'public/data/city3d');
const { rolldown } = await import('rolldown');
async function load(name) {
  const texts = { name: 'texts', resolveId: (id) => (/app\/i18n$/.test(id) ? '\0i18n' : null), load: (id) => (id === '\0i18n' ? 'export const L = (en) => en; export const t5 = (x) => x;' : null) };
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${name}.ts`), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine', /^three/], plugins: [texts] });
  const { output } = await bundle.generate({ format: 'esm' }), out = path.join(ROOT, '.cache', `test-lampshade-${name}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ between, fastRays, mayBeInTheWay, sorted, trianglesNear, wallsNear, warmRays }, { tenantScenes }, { dayAt }, { WalkMap }, { SunDay }] = await Promise.all(['rays', 'tenants', 'work', 'walkmap', 'sun'].map(load));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const bin = (f) => { let b = fs.readFileSync(path.join(DATA, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

/** A town's meshes as the viewer makes them, those of its past. */
function meshes(folder, list, file) {
  const buf = bin(`${folder}/${file}`);
  return list.filter((m) => m.layer !== 'now').map((m) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, m.pos, m.n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, m.idx, m.ni), 1));
    const mesh = new THREE.Mesh(g);
    mesh.scale.setScalar(0.01);
    if (m.o) mesh.position.set(m.o[0], m.h ?? 0, -m.o[1]);
    mesh.updateMatrixWorld(true);
    mesh.userData.mat = m.mat;
    fastRays(mesh);
    return mesh;
  });
}
const REACH = 10.6;
/** What is in the way of a lamp there, as the viewer gathers it: nine numbers a triangle. */
function round(town, at, reach = REACH) {
  const near = town.filter((m) => mayBeInTheWay(m, at, reach)), P = [];
  while (!near.every(sorted)) warmRays(near, at.x, at.z, 1e4, 1e4);
  for (const m of near) wallsNear(m, at, reach, (a, b, c) => P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z));
  return P;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The heights of what lies under a place within 2 m above it. */
function heights(town, at) {
  const ray = new THREE.Raycaster(V(at.x, 1.6, at.z), V(0, -1, 0), 0, 6), near = town.filter((m) => mayBeInTheWay(m, at, 4));
  while (!near.every(sorted)) warmRays(near, at.x, at.z, 1e4, 1e4);
  return [0, ...ray.intersectObjects(near, false).slice(0, 1).map((h) => h.point.y)];
}

const C = JSON.parse(fs.readFileSync(path.join(DATA, 'ostia/city.json'), 'utf8')), ostia = [...meshes('ostia', C.meshes, C.bin), ...meshes('ostia', C.inside.meshes, C.inside.bin)];

// ---- The triangles near a place: the same as by looking at every one.
{
  const at = V(46.93, 6.42, -94.76), box = new THREE.Box3(), a = V(), b = V(), c = V(); let all = 0, found = 0, wrong = 0;
  round(ostia, at);
  for (const m of ostia.filter((o) => sorted(o))) {
    const p = m.geometry.getAttribute('position'), idx = m.geometry.index.array; let n = 0, f = 0;
    for (let i = 0; i < idx.length; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, idx[i + k]).applyMatrix4(m.matrixWorld));
      if (box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).distanceToPoint(at) <= REACH - 1e-4) n++;
    }
    trianglesNear(m, at, REACH, () => f++);
    all += n; found += f; wrong += Math.abs(f - n) > 2 ? 1 : 0;
  }
  check(all > 4000 && Math.abs(all - found) <= 2 && !wrong, `the ${found} triangles about a lamp are those one finds by looking at them all (${all})`);
}

// ---- The lamps upstairs in Ostia's two houses.
const maps = WalkMap.readAll(bin(`ostia/${C.upstairs}`)), S = tenantScenes(), lamps = S.flatMap((g) => g.lamps.map((l) => ({ ...l, g })));
const storeys = C.floors.flatMap((f) => f.floors.map((l, k) => ({ house: f.host, h: l.h, map: k ? maps.shift() : null })));
for (const l of lamps) { l.v = V(...[l.at[0], l.at[2], l.at[1]]); l.P = round(ostia, l.v); l.n = l.P.length / 9; }
{
  let below = 0, over = 0, next = 0, asked = 0, own = 0, places = 0; const through = [];
  for (const l of lamps) {
    const mine = storeys.filter((s) => l.g.key.endsWith(s.house) && s.h < l.v.y).sort((p, q) => q.h - p.h)[0];
    // Every way down and up from about the lamp, the stairs' wells apart: one or two rays in a hundred may find one.
    for (let i = 0; i < 24; i++) for (const r of [0.7, 1.8, 3]) {
      const a = (i * Math.PI) / 12, x = l.v.x + Math.sin(a) * r, z = l.v.z + Math.cos(a) * r; asked++;
      if (!between(l.P, l.n, l.v, V(x, mine.h - 0.7, z))) below++;
      if (!between(l.P, l.n, l.v, V(x, mine.h + 6.2, z))) over++;
    }
    // Over the storey's own floor: some of it lit, some behind a wall.
    if (mine.map) for (let x = -8; x <= 8; x += 0.5) for (let z = -8; z <= 8; z += 0.5) {
      if (Math.hypot(x, z) > 8 || !mine.map.near('then', [l.v.x + x, l.v.z + z], 0.01)) continue;
      places++;
      if (between(l.P, l.n, l.v, V(l.v.x + x, mine.h + 1, l.v.z + z))) next++; else own++;
    }
    if (l.n < 300) through.push(`${l.at.map((v) => v.toFixed(1))}: only ${l.n} triangles about it`);
  }
  check(!through.length && below <= asked * 0.02 && over <= asked * 0.04, `the ${lamps.length} lamps of the two houses shine through no floor and no ceiling (${below} and ${over} of ${asked} rays found a way)${through.length ? `: ${through.join('; ')}` : ''}`);
  check(own > places * 0.15 && next > places * 0.35, `of the floor within 8 m of them, ${Math.round((100 * own) / places)}% is lit and ${Math.round((100 * next) / places)}% lies behind a wall`);
}

// ---- Whoever sits up after dark is in some lamp's light.
{
  const dim = new Map(), burns = (l, h) => l.hours.some(([a, b]) => h >= a && h < b), now = {}, sun = new SunDay(41.754074, 12.288301, 200, 7, 5); let n = 0;
  for (const g of S) for (const h of g.hands) for (let m = 0; m < 1440; m += 5) {
    const hour = m / 60, lit = lamps.filter((l) => l.g === g && burns(l, hour));
    if (hour > sun.rise - 0.3 && hour < sun.set + 0.15) continue;
    const o = dayAt(h.day.acts, h.speed, m * 60, now);
    if (!o.here || o.go || h.day.life || o.clip === 'lie') continue;
    n++;
    const head = V(o.x, o.y + (/sit|eat|write|mend|nuts/.test(o.clip) ? 0.8 : 1.4), o.z);
    if (!lit.some((l) => Math.abs(l.v.y - o.y) < 2 && l.v.distanceTo(head) < 9 && !between(l.P, l.n, l.v, head))) { const k = `${h.day.id}, ${o.act.say}`; dim.set(k, [...(dim.get(k) ?? []), hour.toFixed(1)]); }
  }
  check(n > 50 && !dim.size, `whoever is up after dark sits in the light of a lamp, no wall between (${n} times)${dim.size ? `: not ${[...dim].map(([k, h]) => `${k} (${h.join(' ')})`).join('; ')}` : ''}`);
}

// ---- Pompeii: the light of a lantern under a bar's lamp gets out into the street and into the bar, and not through the ground or
// the walls beside it. (The crossroads are a file of their own: those further off.)
{
  const T = JSON.parse(fs.readFileSync(path.join(DATA, 'pompeii/city.json'), 'utf8')), { lamps: { at: all } } = JSON.parse(fs.readFileSync(path.join(DATA, 'pompeii/light.json'), 'utf8'));
  const town = [...meshes('pompeii', T.meshes, 'city.bin'), ...meshes('pompeii', T.inside.meshes, T.inside.bin)], some = all.filter((l) => Math.hypot(l[0], l[1]) > 80).filter((_, i, a) => i % Math.ceil(a.length / 12) === 0);
  const shares = []; let down = 0;
  for (const [x, z] of some) {
    const at = V(x, 0, z), ground = Math.max(...heights(town, at)); at.y = ground + 0.4;
    const P = round(town, at), n = P.length / 9; let seen = 0;
    for (let i = 0; i < 180; i++) {
      const a = (i * Math.PI) / 90;
      if (!between(P, n, at, V(x + Math.sin(a) * 8, at.y + 0.8, z + Math.cos(a) * 8))) seen++;
      if (!between(P, n, at, V(x + Math.sin(a), ground - 1.2, z + Math.cos(a)))) down++;
    }
    shares.push(seen / 180);
  }
  const mean = shares.reduce((p, q) => p + q, 0) / shares.length;
  check(some.length >= 8 && down <= 180 * some.length * 0.02 && mean > 0.08 && mean < 0.6 && Math.max(...shares) < 0.95, `in Pompeii a lantern by a bar's or a house's door shines 8 m off in ${Math.round(mean * 100)}% of all directions (${shares.map((s) => Math.round(s * 100)).join(' ')}), and through the ground in ${down} of ${180 * some.length}`);
}

// ---- The six sides of the cube, each in its own part of the picture, meet without a gap (as townlight.ts reads it).
{
  const src = fs.readFileSync(path.join(ROOT, 'src/city3d/townlight.ts'), 'utf8'), [, sides, tile] = src.match(/SIDES = (\d+), TILE = (\d+), FACE = 1 - 2 \/ TILE/).map(Number), face = 1 - 2 / tile;
  let out = 0; const used = new Set();
  for (let i = 0; i < 4000; i++) {
    const y = 1 - (2 * (i + 0.5)) / 4000, r = Math.sqrt(1 - y * y), a = i * 2.399963, p = [Math.cos(a) * r, y, Math.sin(a) * r], b = p.map(Math.abs);
    const ax = b[0] > b[1] && b[0] > b[2] ? 0 : b[1] > b[2] ? 1 : 2, q = ax === 0 ? [p[2], p[1], p[0]] : ax === 1 ? [p[0], p[2], p[1]] : p, z = Math.abs(q[2]);
    used.add(ax * 2 + (q[2] < 0 ? 1 : 0));
    for (const k of [0, 1]) { const dot = Math.floor(((q[k] / z) * face * 0.5 + 0.5) * tile); if (dot - 1 < 0 || dot + 1 > tile - 1) out++; }
  }
  check(sides === 6 && used.size === 6 && out === 0, `the nine dots read for a direction are always on its own side of the cube (${used.size} sides of ${tile} dots)`);
}

console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
