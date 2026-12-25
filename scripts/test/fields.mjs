// Checks what is grown round Pompeii in 3D and inside its walls (Phase 4, step 2 of docs/pompeii-3d-plan.md) with Node: the map of
// the crops keeps off the water, the roads and the town; the plots the excavators found are planted as they counted them;
// every card is there in the five languages and says how we know; and no floor of the town is upside down.
// Usage: node scripts/test/fields.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/pompeii');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-fields-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const { pompeii, ROADS, SEA, inRing, edgeDist } = await load('src/city3d/site.ts');
const { REACH, PX, CROPS: ALL, ROWS, across, back, onWay, cardOf } = await load('src/city3d/fields.ts');
// (The file is October's: standing corn and resting land are the other dates', scripts/test/work.mjs.)
const CROPS = ALL.slice(0, 10);
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), bin = (f) => gunzipSync(fs.readFileSync(path.join(DIR, f)));
const C = json('city.json'), P = json('port.json'), RING = C.ring.map(([x, y]) => [x, -y]), then = pompeii('then', 120, RING);

// ---- the file
const b = bin('crops.bin'), [version, side, nThen, nNow, runsThen, runsNow] = [0, 1, 2, 3, 4, 5].map((i) => b.readInt32LE(i * 4));
check(version === 1 && side === PX && b.length === 32 + PX * PX + 8 * (nThen + nNow) + 12 * (runsThen + runsNow), `crops.bin: a map of ${side} squares a side, ${nThen} plants and beds in rows inside the walls in AD 79 and ${nNow} today, ${runsThen + runsNow} rows`);
const map = b.subarray(32, 32 + PX * PX), M = (2 * REACH) / PX, at = (x, z) => map[Math.floor((z + REACH) / M) * PX + Math.floor((x + REACH) / M)];

// ---- the fields
const count = CROPS.map(() => 0);
let wet = 0, steep = 0, inTown = 0, near = 0;
for (let j = 2; j < PX; j += 5) for (let i = 2; i < PX; i += 5) {
  const k = map[j * PX + i];
  if (k >= CROPS.length) { near = -1; break; }
  if (!k) continue;
  const x = -REACH + (i + 0.5) * M, z = -REACH + (j + 0.5) * M;
  if (Math.hypot(x, z) < 1000) count[k]++;
  if (then.height(x, z) < SEA.then + 0.3) wet++;
  if (Math.hypot(then.height(x + 3, z) - then.height(x - 3, z), then.height(x, z + 3) - then.height(x, z - 3)) / 6 > 0.3) steep++;
  if (Math.hypot(x, z) < 900 && inRing([x, z], RING)) inTown++;
}
const all = count.reduce((s, n) => s + n, 0), share = (c) => Math.round((100 * count[CROPS.indexOf(c)]) / all);
check(near === 0 && !wet && !steep && !inTown, `no crop stands in the water (${wet}), on a cliff (${steep}) or inside the walls (${inTown})`);
check(CROPS.slice(1).every((c) => share(c) >= 1) && share('vines') >= 20 && share('vines') < 60, `within a kilometre: ${CROPS.slice(1).map((c) => `${c} ${share(c)}%`).join(', ')}`);
let onRoad = 0;
for (const r of ROADS) for (let i = 1; i < r.line.length; i++) for (let t = 0; t <= 1; t += 0.05) { const p = [0, 1].map((k) => r.line[i - 1][k] + (r.line[i][k] - r.line[i - 1][k]) * t); if (Math.abs(p[0]) < REACH && Math.abs(p[1]) < REACH && at(...p)) onRoad++; }
check(!onRoad, `nor on a road (${onRoad})`);
const [u, v] = [17.3, -204.9], [x0, z0] = back(u, v), again = across(x0, z0);
check(Math.hypot(again[0] - u, again[1] - v) < 1e-9 && onWay(1) && !onWay(20) && ROWS.vines.gap > 1, 'a place is found again across and along the rows');

// ---- the plots inside the walls
const pieces = (from, n) => Array.from({ length: n }, (_, i) => { const o = from + i * 8; return { x: b.readInt16LE(o) / 40, z: b.readInt16LE(o + 2) / 40, y: b[o + 4] * 0.05 - 2, kind: b[o + 5] }; });
const grown = pieces(32 + PX * PX, nThen), today = pieces(32 + PX * PX + 8 * nThen, nNow), tb = bin('plants.bin'), TREES = new Set([0, 1, 2, 11, 12]);
const trees = Array.from({ length: tb.readInt32LE(4) }, (_, i) => { const o = 32 + i * 8; return { x: tb.readInt16LE(o) / 10, z: tb.readInt16LE(o + 2) / 10, kind: tb[o + 5], town: tb[o + 4] !== 255 }; }).filter((t) => t.town && TREES.has(t.kind));
const inside = (list, p) => list.filter((q) => p.poly.some((r) => inRing([q.x, -q.z], r)));
const plot = (id) => C.plots.find((p) => p.id === id), vines = (id) => inside(grown, plot(id)).filter((q) => q.kind === 0).length, treesIn = (id) => inside(trees, plot(id)).length;
check(vines('II.5') >= 2014 && vines('II.5') < 5000 && treesIn('II.5') >= 40 && plot('II.5').gap === 1.18, `the vineyard by the amphitheatre: ${vines('II.5')} vines four Roman feet apart and ${treesIn('II.5')} trees (2,014 and 58 were counted in the part that was dug)`);
check(treesIn('I.22') >= 100 && treesIn('I.15') >= 40 && vines('I.15') > 150 && vines('I.20') > 100 && vines('I.21.6') > 300, `the orchard ${treesIn('I.22')} trees; the Ship Europa ${treesIn('I.15')} trees and ${vines('I.15')} vines; the gladiators' inn ${vines('I.20')} and the Fugitives ${vines('I.21.6')} vines`);
check(inside(grown, plot('II.8.6')).filter((q) => q.kind === 5).length > 80, `flowers in the Garden of Hercules, ${inside(grown, plot('II.8.6')).filter((q) => q.kind === 5).length} beds`);
check(grown.every((q) => q.y > 0.1 && q.y < 0.6) && today.every((q) => q.kind === 0 && q.y > 0.1 && q.y < 0.6) && today.length > 2000 && C.replanted.length >= 6, `all on the ground, not on a roof; today ${today.length} vines in the ${C.replanted.length} plots OpenStreetMap maps as replanted`);
const houses = C.places.filter((p) => /^o/.test(p.id) && ['house', 'shop', 'bar'].includes(p.kind));
const built = grown.filter((q) => q.kind === 0 && houses.some((h) => h.poly.some((r) => inRing([q.x, -q.z], r) && edgeDist([q.x, -q.z], r) > 1.5)));
check(built.length < 0.02 * grown.length, `${built.length} vines inside a mapped house's outline (its own garden)`);

const couches = C.plots.flatMap((p) => (p.couches ?? []).map((c) => ({ id: p.id, d: Math.max(...p.poly.map((r) => (inRing(c.at, r) ? edgeDist(c.at, r) : -1))) })));
check(couches.length === 6 && couches.every((c) => c.d > 2.3), `the ${couches.length} places to dine stand inside their plots (${couches.map((c) => `${c.id} ${c.d.toFixed(1)} m`).join(', ')} from the wall)`);

// ---- the cards
const L = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => t && L.every((l) => typeof t[l] === 'string' && t[l].trim() === t[l] && t[l].length > 2);
const cards = C.places.filter((p) => p.id.startsWith('plot-')), cores = C.places.filter((p) => p.id.startsWith('core')), kinds = CROPS.slice(1).map(cardOf);
check(cards.length === 8 && cards.every((p) => five(p.name) && five(p.text) && five(p.today) && five(p.note)) && cores.length > 20 && cores.every((p) => five(p.note) && five(C.kinds[p.kind].text) && five(C.kinds[p.kind].today)), `${cards.length} plots with a card of their own and ${cores.length} imagined ones, in five languages, each with how we know it`);
check(new Set(kinds).size === 7 && kinds.every((k) => five(C.kinds[k]?.name) && five(C.kinds[k].text) && five(C.kinds[k].today)) && five(C.fieldNote), `the fields’ seven cards: ${[...new Set(kinds)].map((k) => C.kinds[k].name.en).join(', ')}`);
const texts = [...cards.flatMap((p) => ['name', 'text', 'today', 'note'].map((k) => [`${p.id}.${k}`, p[k]])), ...[...new Set(kinds), 'vines', 'orchard', 'vegetables'].flatMap((k) => ['name', 'text', 'today'].map((e) => [`${k}.${e}`, C.kinds[k][e]])), ['fieldNote', C.fieldNote]];
const straight = texts.flatMap(([id, t]) => L.filter((l) => /'|\s{2}/.test(t[l]) || (l === 'fr' && /[^\u00a0\u202f\s][:;?!»]|«[^\u00a0\u202f\s]/.test(t[l]))).map((l) => `${id}.${l}`));
check(!straight.length, `typographic apostrophes, and French spaces before its punctuation (${straight.slice(0, 5).join(', ')})`);
const spot = P.spots.find((s) => s.id === 'vineyards').stand, [su, sv] = across(spot.at[0], -spot.at[1]);
const ahead = [-9, -5, 5, 9].filter((du) => at(...back(su + du, sv - 20)) === 1).length;
check(!at(spot.at[0], -spot.at[1]) && ahead === 4 && ['plot-II.5', 'plot-I.21.6', 'plot-II.8.6'].every((id) => five(C.spots.find((s) => s.id === id)?.name)), 'the Go to list has the vineyards under Vesuvius, where vines stand on both sides, and three of the plots');

// ---- the town's floors (a third of them had pieces upside down, which showed as slits)
const raw = bin('city.bin'), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
let faces = 0, down = 0;
for (const m of C.meshes) {
  if (!['floor', 'garden', 'paving', 'sidewalk', 'ruinfloor', 'roof', 'sand'].includes(m.mat)) continue;
  const p = new Int16Array(buf, m.pos, m.n * 3), n = new Int8Array(buf, m.nrm, m.n * 4), ix = new Uint16Array(buf, m.idx, m.ni);
  for (let i = 0; i < m.ni; i += 3) {
    const [A, B, D] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3];
    if (n[ix[i] * 4 + 1] < 90) continue;
    faces++;
    if ((p[B] - p[A]) * -(p[D + 2] - p[A + 2]) + (p[B + 2] - p[A + 2]) * (p[D] - p[A]) < 0) down++;
  }
}
check(faces > 200000 && !down, `${faces} pieces of floor, paving and roof, ${down} of them upside down`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
