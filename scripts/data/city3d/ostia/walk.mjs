// Where a walker can go in Ostia: its streets, the rooms behind their open doors, the quay, down to the beach and out of the gates,
// about AD 200 and today (walkable.mjs works it out from the meshes, and says how).
//   node scripts/data/city3d/ostia/walk.mjs            (after build-plan.mjs; needs Node 24; under a minute)
//   node scripts/data/city3d/ostia/walk.mjs --check    (is the map the one of the meshes as they are now?)
// Reads public/data/city3d/ostia/city.json and its two files; writes walk-<mark>.bin and floors-<mark>.bin (upstairs in two houses: a
// map for every floor, one after the other) beside them and their names into city.json.
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ostia, SEA_OSTIA } from '../../../../src/city3d/site-ostia.ts';
import { EPOCHS, walkable } from '../walkable.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../../..', 'public/data/city3d/ostia');
/** West, north, east, south (m; x east, z south), and a square's side. */
const BOX = [-690, -545, 790, 600], CELL = 0.25;
const C = JSON.parse(readFileSync(join(DIR, 'city.json'))), files = [C.bin, C.inside.bin].map((f) => gunzipSync(readFileSync(join(DIR, f)))), print = createHash('sha256');
for (const b of files) print.update(b);
print.update(readFileSync(join(DIR, '../../../../src/city3d/site-ostia.ts'), 'utf8').replace(/\r/g, '')).update(JSON.stringify([BOX, CELL, C.climb, C.floors]));
const from = print.digest().subarray(0, 8);
if (process.argv.includes('--check')) {
  if (![C.walk, C.upstairs].every((f) => f && gunzipSync(readFileSync(join(DIR, f))).subarray(24, 32).equals(from))) { console.error("Ostia's walkers' map: the meshes have changed since it was made. Run node scripts/data/city3d/ostia/walk.mjs"); process.exit(1); }
  console.log("Ostia's walkers' map: ok");
  process.exit(0);
}
// The land's height, every two metres and in between.
const S = 2, [x0, z0] = BOX, nx = Math.ceil((BOX[2] - x0) / S) + 2, nz = Math.ceil((BOX[3] - z0) / S) + 2;
const land = Object.fromEntries(EPOCHS.map((e) => {
  const at = ostia(e).height, g = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = at(x0 + i * S, z0 + j * S);
  return [e, (x, z) => { const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / S)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / S)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * nx + i; return (g[k] * (1 - s) + g[k + 1] * s) * (1 - t) + (g[k + nx] * (1 - s) + g[k + nx + 1] * s) * t; }];
}));
const sets = [[C.meshes, files[0]], [C.inside.meshes, files[1]]].map(([m, b]) => [m, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)]), CELL_UP = 0.2;
const gz = walkable({
  name: 'Ostia', sets, box: BOX, streets: C.streets, print: from, land,
  wet: { then: SEA_OSTIA.then - 0.02, now: SEA_OSTIA.now - 0.02 }, rooms: { kinds: C.rooms, houses: C.houses }, cell: CELL, climb: C.climb, solid: true,
  // (In the houses with floors to climb to: the ground floor, and their stairs up to the next.)
  lids: C.floors.flatMap((f) => [[f.ring, -1, 1.59], ...f.floors[0].stairs.map(([r, h]) => [r, -1, h])]),
}), file = `walk-${createHash('sha256').update(gunzipSync(gz)).digest('hex').slice(0, 8)}.bin`;
// Upstairs: every floor, with the stairs that lead up from it, from where the stairs below arrive.
const near = (m, [w, n, e, s]) => { const [x, y] = m.o ?? [0, 0]; return x > w - 260 && x < e + 260 && -y > n - 260 && -y < s + 260; };
const up = Buffer.concat(C.floors.flatMap((f) => f.floors.slice(1).map((l, k) => {
  const xs = f.ring.map((p) => p[0]), zs = f.ring.map((p) => -p[1]), box = [Math.min(...xs) - 0.5, Math.min(...zs) - 0.5, Math.max(...xs) + 0.5, Math.max(...zs) + 0.5], [x, y] = f.floors[k].up[1];
  return walkable({
    name: `${f.host}, floor ${k + 1}`, sets: sets.map(([m, b]) => [m.filter((q) => near(q, box)), b]), box, streets: [{ lines: [[[x, y], [x + 0.05, y]]] }], print: from, floor: l.h, cell: CELL_UP, solid: true, only: true, raw: true,
    rooms: { kinds: C.rooms, houses: C.upper.filter((r) => r.h === f.host && Math.abs(r.r[0][5] - l.h) < 0.1) }, lids: [[f.ring, l.h - 0.25, l.h + 1], ...(l.stairs ?? []).map(([r, h]) => [r, l.h - 0.25, h])],
  });
}))), upstairs = `floors-${createHash('sha256').update(up).digest('hex').slice(0, 8)}.bin`, upGz = gzipSync(up, { level: 9 });
upGz[9] = 3; // the same bytes from every system
for (const f of readdirSync(DIR)) if (/^(walk|floors)(-[0-9a-f]{8})?\.bin$/.test(f) && f !== file && f !== upstairs) unlinkSync(join(DIR, f));
writeFileSync(join(DIR, file), gz); writeFileSync(join(DIR, upstairs), upGz);
console.log(`upstairs: ${(upGz.length / 1024).toFixed(1)} KB`);
writeFileSync(join(DIR, 'city.json'), JSON.stringify({ ...C, walk: file, upstairs }) + '\n');
