// Checks the country round Pompeii in 3D (Phase 4 of docs/pompeii-3d-plan.md) with Node: the traced coast fits the town (the
// wall on its hill, the sea where it was, the lagoon open to it), the roads down the hill can be walked, nothing grows in the
// water, the ships float and the houses don't, and every card is there in the five languages and says how we know.
// Usage: node scripts/test/country.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/pompeii');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-country-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const { pompeii, ROADS, AREAS, SEA, QUAY, inRing, edgeDist } = await load('src/city3d/site.ts');
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const C = json('city.json'), P = json('port.json'), RING = C.ring.map(([x, y]) => [x, -y]);
const then = pompeii('then', 120, RING), now = pompeii('now', 120, RING);

// ---- the land
const wall = RING.map(([x, z]) => then.height(x, z)), inside = RING.map(([x, z]) => then.height(x * 0.9 + 4, z * 0.9 - 12));
check(Math.min(...wall) > -0.9 && Math.max(...wall) < 0.1 && Math.min(...inside) > -0.7, `the ground comes up to the wall all round (${Math.min(...wall).toFixed(2)} to ${Math.max(...wall).toFixed(2)} m)`);
const gate = C.places.find((p) => p.kind === 'gate' && p.name.en === 'Marina Gate').at, to = (s) => edgeDist([gate[0], -gate[1]], s);
const sea = (site) => { let d = 0; while (site.shore(gate[0] - d, -gate[1] + d * 0.34) > 0) d += 5; return Math.round(d * Math.hypot(1, 0.34)); };
check(sea(then) > 500 && sea(then) < 750 && sea(now) > 2000, `the sea was ${sea(then)} m from the Marina Gate, and is ${sea(now)} m from it now`);
check(to(AREAS.lagoon) < 330 && then.height(-200, 560) < SEA.then - 1.5 && then.height(-375, 914) < SEA.then - 1.5 && then.height(-637, 935) < SEA.then && now.height(-200, 560) > SEA.now + 4, 'the lagoon is below the town, deep enough for ships and open to the sea; today it is dry land');
check(then.height(-200, 210) > -4 && then.height(-200, 270) < -9 && Math.abs(then.height(-60, 455) - (SEA.then + QUAY)) < 0.2, `a cliff below the wall: from ${then.height(-200, 210).toFixed(1)} to ${then.height(-200, 270).toFixed(1)} m in 60 m; level ground behind the quay`);
for (const r of ROADS) {
  let steep = 0, wet = 0, was = null;
  for (let i = 1; i < r.line.length; i++) for (let t = 0; t < 1; t += 2 / Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1])) {
    const p = [0, 1].map((k) => r.line[i - 1][k] + (r.line[i][k] - r.line[i - 1][k]) * t);
    if (inRing(p, RING) || P.decks.some((d) => inRing(p, d) || edgeDist(p, d) < 6)) { was = null; continue; }
    const y = then.height(...p);
    if (was !== null) steep = Math.max(steep, Math.abs(y - was) / 2);
    if (y < SEA.then + 0.02) wet++;
    was = y;
  }
  check(steep < 0.3 && !wet, `the road “${r.id}” is dry and no steeper than ${(steep * 100).toFixed(0)}%`);
}

// ---- what grows there
const buf = gunzipSync(fs.readFileSync(path.join(DIR, 'plants.bin'))), n = buf.readInt32LE(4), REED = 10;
let drowned = 0, housed = 0, reeds = 0, dry = 0, out = 0;
const solid = P.solid.filter((r) => r.length > 3).map((r) => ({ r, x: [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0]))], z: [Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))] }));
const courts = new Set(P.plants.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`));
for (let i = 0; i < n; i++) {
  const o = 32 + i * 8, x = buf.readInt16LE(o) / 10, z = buf.readInt16LE(o + 2) / 10, kind = buf[o + 5];
  if (buf[o + 4] !== 255) continue;
  out++;
  const y = then.height(x, z);
  if (kind === REED) { reeds++; if (then.marsh(x, z) < 0.2) dry++; } else if (y < SEA.then + 0.05) drowned++;
  if (!courts.has(`${Math.round(x)},${Math.round(z)}`) && solid.some((b) => x > b.x[0] && x < b.x[1] && z > b.z[0] && z < b.z[1] && inRing([x, z], b.r))) housed++;
}
check(out > 15000 && !drowned && !housed && reeds > 5000 && !dry, `${out} plants outside the walls, ${reeds} of them reeds in the marshes; ${drowned} in the water, ${housed} in a house`);

// ---- the harbour
const L = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => t && L.every((l) => typeof t[l] === 'string' && t[l].trim() === t[l] && t[l].length > 2);
const bad = P.places.filter((p) => !(five(p.name) && five(p.text) && five(p.today) && five(p.note) && p.poly.every((r) => r.length > 3 && r[0].join() === r.at(-1).join())));
check(P.places.length > 12 && !bad.length && P.labels.every((l) => five(l.text)) && P.spots.every((s) => five(s.name) && s.stand), `${P.places.length} cards, ${P.labels.length} names and ${P.spots.length} places to go to, in five languages, each card with how we know (${bad.map((p) => p.id).join(', ')})`);
const straight = P.places.flatMap((p) => ['name', 'text', 'today', 'note'].flatMap((k) => L.filter((l) => /'|\s{2}/.test(p[k][l]) || (l === 'fr' && /[^\u00a0\u202f\s][:;?!»]|«[^\u00a0\u202f\s]/.test(p[k][l]))).map((l) => `${p.id}.${k}.${l}`)));
check(!straight.length, `typographic apostrophes, and French spaces before its punctuation (${straight.slice(0, 5).join(', ')})`);
const ships = P.places.filter((p) => p.id.startsWith('ship')), afloat = ships.filter((p) => then.height(p.at[0], -p.at[1]) < SEA.then - 1.2);
check(ships.length > 5 && afloat.length === ships.length, `${afloat.length} of ${ships.length} ships have water under them`);
const wetHouses = P.solid.filter((r) => { const x = r.reduce((s, p) => s + p[0], 0) / r.length, z = r.reduce((s, p) => s + p[1], 0) / r.length; return then.height(x, z) < SEA.then + 0.4 && !P.decks.some((d) => inRing([x, z], d)); });
check(!wetHouses.length, `${P.solid.length} houses, piles and altars stand on dry ground or on the quay`);
const dryStand = P.spots.filter((s) => { const p = [s.stand.at[0], -s.stand.at[1]]; return (then.height(...p) > SEA.then + 0.3 || P.decks.some((d) => inRing(p, d))) && !P.solid.some((r) => inRing(p, r)); });
check(dryStand.length === P.spots.length, `a walker sent to ${P.spots.map((s) => s.name.en).join(', ')} stands on dry ground, outside its walls`);
const verts = P.meshes.reduce((s, m) => s + m.n, 0), size = fs.statSync(path.join(DIR, 'port.bin')).size;
check(gunzipSync(fs.readFileSync(path.join(DIR, 'port.bin'))).length === P.light + verts && size < 1.6e6, `${verts} corners, each with its light, in ${(size / 1e6).toFixed(2)} MB`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
