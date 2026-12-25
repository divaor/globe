// Where a walker can go in a 3D city: the ground that can be reached on foot from its streets, through its doors, in
// AD 79 and today; and the open ground no street leads to in the model (a temple's court, the amphitheatre's arena, a
// walled garden), where a walker can still be set down. The app (src/city3d/walkmap.ts) finds the way to a tapped place
// on it, the way out of a house, and the nearest place to stand to where the camera is.
//   node scripts/data/city3d/walk.mjs            (after build.mjs, build-city.mjs and build-villas.mjs; needs Node 24; half a
//                                                minute)
//   node scripts/data/city3d/walk.mjs --check    (are the maps the ones of the meshes as they are now?)
// Reads public/data/city3d/pompeii/{crossroads,city,villas}.{json,bin} and the houses' insides; writes walk.bin beside them, and
// since Phase 4 a map of the same kind for the ground round each of the places outside the walls that can be walked into
// (ZONES: walk-tombs.bin, the road of tombs and the Villa of Diomedes; walk-misteri.bin; walk-farm.bin). Each gzipped: a head of 32 bytes (the version, how many squares across and down, the west and north edges and a square's
// side in cm, the print of the meshes it was made from), then a bit for each square: AD 79's streets and all they lead
// to, today's, AD 79's walled-in open ground, today's; row after row from the north, each row as its difference from the
// one above (which packs smaller).
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { EPOCHS, walkable } from './walkable.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../..', 'public/data/city3d/pompeii');
/** The ground outside the walls with maps of its own: west, north, east, south (m; x east, z south). */
const ZONES = { 'walk-tombs.bin': [-862, -334, -586, -168], 'walk-misteri.bin': [-942, -470, -846, -364], 'walk-farm.bin': [-1450, -1308, -1370, -1236] };

const read = (f) => JSON.parse(readFileSync(join(DIR, f)));
const X = read('crossroads.json'), C = read('city.json');
const bytes = ['crossroads.bin', 'city.bin', C.inside.bin].map((f) => gunzipSync(readFileSync(join(DIR, f))));
const print = createHash('sha256');
for (const b of bytes) print.update(b);
const from = print.digest().subarray(0, 8);
// The places outside: from their meshes and the shape of the land.
const V = read('villas.json'), outside = gunzipSync(readFileSync(join(DIR, V.bin))), fromOut = createHash('sha256').update(outside).update(readFileSync(join(DIR, '../../../../src/city3d/site.ts'), 'utf8').replace(/\r/g, '')).digest().subarray(0, 8);

if (process.argv.includes('--check')) {
  for (const [f, want] of [['walk.bin', from], ...Object.keys(ZONES).map((k) => [k, fromOut])]) {
    if (!gunzipSync(readFileSync(join(DIR, f))).subarray(24, 32).equals(want)) { console.error(`the walkers' map ${f}: the meshes have changed since it was made. Run node scripts/data/city3d/walk.mjs`); process.exit(1); }
  }
  console.log("the walkers' maps: ok");
  process.exit(0);
}

const bins = [...bytes, outside].map((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
/** Writes a map (walkable.mjs); of the town's own, how many of the houses to walk into can be: their entrance passages' floors. */
const map = (name, o) => {
  const gz = walkable({ ...o, name, floor: C.floor, rooms: o.land ? null : { kinds: C.rooms, houses: C.houses } });
  writeFileSync(join(DIR, name), gz);
};
map('walk.bin', { sets: [[X.meshes, bins[0]], [C.meshes, bins[1]], [C.inside.meshes, bins[2]]], box: [C.bounds[0] - 6, -C.bounds[3] - 6, C.bounds[2] + 6, -C.bounds[1] + 6], streets: [...C.streets, ...X.streets], print: from });
{
  const { pompeii, ROADS } = await import('../../../src/city3d/site.ts'), ring = C.ring.map(([x, y]) => [x, -y]), land = Object.fromEntries(EPOCHS.map((e) => [e, pompeii(e, 120, ring).height]));
  // (Their streets: the road of tombs, and whatever road passes; the farm's yard.)
  const streets = [...V.streets, ...ROADS.map((r) => ({ lines: [r.line.map(([x, z]) => [x, -z])] }))];
  for (const [name, box] of Object.entries(ZONES)) map(name, { sets: [[V.meshes, bins[3]]], box, streets, print: fromOut, land });
}
