// Checks what stands outside Pompeii's Herculaneum Gate in 3D (Phase 4, step 3 of docs/pompeii-3d-plan.md) with Node: the road of
// tombs, the Villas of Diomedes and of the Mysteries and the farm at Villa Regina stand where OpenStreetMap has them and on level
// ground, one can walk from the road into every one of them, in AD 79 and today, nothing grows in their rooms, the painted room has
// its picture, and every card is there in the five languages and says how we know.
// Usage: node scripts/test/villas.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/pompeii');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-villas-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const { pompeii, VILLAS, ROADS, inVilla, inRing, edgeDist } = await load('src/city3d/site.ts'), { WalkMap } = await load('src/city3d/walkmap.ts');
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), unzip = (f) => gunzipSync(fs.readFileSync(path.join(DIR, f)));
const C = json('city.json'), V = json('villas.json'), O = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/city3d/pompeii/osm-villas.json'), 'utf8')), RING = C.ring.map(([x, y]) => [x, -y]);
const site = { then: pompeii('then', 120, RING), now: pompeii('now', 120, RING) };
/** A place in a villa's own plan, as the app has it (x east, z south). */
const at = (v, a, b) => { const { at: [x, y], turn } = VILLAS[v], c = Math.cos(turn), s = Math.sin(turn); return [x + a * c - b * s, -(y + a * s + b * c)]; };

// ---- where they stand
const spread = (v, pts) => { const q = pts.map(([x, y]) => inVilla(v, x, -y)); return [0, 1].flatMap((k) => [Math.min(...q.map((p) => p[k])), Math.max(...q.map((p) => p[k]))]); };
const near = (a, b, d) => a.every((v, i) => Math.abs(v - b[i]) < d);
check(near(spread('misteri', O.misteri.outer), [0, 49.4, -11.8, 41.6], 0.6) && near(spread('regina', O.regina.outer), [0, 28.7, 0, 24.2], 0.4), 'the two plans lie on OpenStreetMap’s outlines of the Villa of the Mysteries and of the farm');
const level = [['misteri', [2, 48, 2, 34], -0.25], ['diomede', [46, 74, 7, 28], -0.25], ['diomede', [0, 29, 0, 29], -4.4], ['regina', [0, 28, 0, 24], -8.15]].map(([v, [a0, a1, b0, b1], h]) => { let off = 0; for (let a = a0; a <= a1; a += 3) for (let b = b0; b <= b1; b += 3) off = Math.max(off, Math.abs(site.then.height(...at(v, a, b)) - h)); return off; });
check(level.every((d) => d < 0.12), `the ground under them is level, to ${(Math.max(...level) * 100).toFixed(0)} cm; the garden of Diomedes lies 4 m below the house`);
const road = ROADS.find((r) => r.id === 'tombs').line, off = O.road.map(([x, y]) => edgeDist([x, -y], road));
check(Math.max(...off) < 1.5, `the road of tombs runs as OpenStreetMap has it (to ${Math.max(...off).toFixed(1)} m)`);

// ---- on foot: from the Herculaneum Gate into every one of them
const maps = V.walks.map((f) => { const b = unzip(f); return [f, WalkMap.read(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))]; }), of = (p) => maps.find(([, m]) => m.holds(p));
const gate = [-603, -213.6], WAYS = [
  ['the potters', gate, [-700, -274]], ['a tomb’s plot', gate, [-733, -258]], ['the court of Diomedes', gate, at('diomede', 50, 19)], ['his terrace', gate, at('diomede', 34, 25)], ['his garden', gate, at('diomede', 15, 7)],
  ['the atrium of the Mysteries', at('misteri', 56, 17), at('misteri', 12, 15)], ['the painted room', at('misteri', 56, 17), at('misteri', 8, 7)], ['the bow window', at('misteri', 56, 17), at('misteri', -4, 17)], ['the wine press', at('misteri', 56, 17), at('misteri', 38.5, 32)], ['the cellar', at('misteri', 56, 17), at('misteri', 37, 46)],
  ['the farm’s yard', at('regina', -6, 12), at('regina', 13, 8)], ['its dining room', at('regina', -6, 12), at('regina', 25, 8.5)], ['its press', at('regina', -6, 12), at('regina', 9, 21)],
];
for (const time of ['then', 'now']) {
  const lost = [], far = [];
  for (const [name, from, to] of WAYS) {
    const m = of(from)?.[1], way = m === of(to)?.[1] ? m?.way(time, from, [m.near(time, to, 1) ?? to], 500) : null;
    if (!way) { lost.push(name); continue; }
    const long = way.reduce((s, q, i) => s + Math.hypot(q[0] - (way[i - 1] ?? from)[0], q[1] - (way[i - 1] ?? from)[1]), 0), straight = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (long > straight * 2 + 60) far.push(`${name} ${long.toFixed(0)} m`);
  }
  check(!lost.length && !far.length, `${time}: one can walk to ${WAYS.length} places in them (no way: ${lost.join(', ') || 'none'}; far round: ${far.join(', ') || 'none'})`);
}
// Nobody walks through a terrace's edge: beside it one stands either above or below.
const M = of(at('misteri', 5, -5))[1], up = at('misteri', 8, -5), down = at('misteri', 8, -12);
check(M.near('then', up, 1) && M.near('then', down, 1) && !M.clear('then', up, down), 'the terrace of the Mysteries is walked round, not through');

// ---- what grows there
const buf = unzip('plants.bin'), n = [buf.readInt32LE(4), buf.readInt32LE(8)], KEPT = V.plants.map((p) => p.at.map(Math.round).join());
let housed = 0, own = 0;
['then', 'now'].forEach((time, e) => {
  const rings = V.clear.filter((c) => !c.time || c.time === time).map((c) => c.ring);
  for (let i = e ? n[0] : 0; i < (e ? n[0] + n[1] : n[0]); i++) {
    const o = 32 + i * 8, p = [buf.readInt16LE(o) / 10, buf.readInt16LE(o + 2) / 10];
    if (p[0] > -560 || !rings.some((r) => inRing(p, r))) continue;
    if (KEPT.includes(p.map(Math.round).join())) own++; else housed++;
  }
});
check(!housed && own >= 40, `${own} trees and shrubs in the villas’ gardens and by the tombs, ${housed} where none should be`);
const crops = unzip('crops.bin'), PX = crops.readInt32LE(4), REACH = 2400, crop = (x, z) => crops[32 + Math.floor(((z + REACH) / (2 * REACH)) * PX) * PX + Math.floor(((x + REACH) / (2 * REACH)) * PX)];
const vines = [[-14, 30], [40, 40], [12, 42], [-20, -20]].map(([a, b]) => crop(...at('regina', a, b)));
let sown = 0;
for (const { ring, time } of V.clear) if (time !== 'now') for (const [x, z] of ring) if (crop(x, z)) sown++;
check(vines.filter((c) => c === 1).length >= 2 && !sown, 'vines round the farm, and no field on the villas’ ground');

// ---- the painted room
const jpg = fs.readFileSync(path.join(DIR, 'frieze.jpg')), size = (() => { for (let i = 2; i < jpg.length; ) { const m = jpg[i + 1], l = jpg.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)]; i += 2 + l; } return []; })();
const bin = unzip('villas.bin'), art = V.meshes.filter((m) => m.mat === 'frieze'), strips = new Set();
let wide = true;
for (const m of art) for (let k = 0; k < m.n; k++) { const u = bin.readInt16LE(m.uv + k * 4) / 64, s = Math.floor((u + 0.4) / 16); strips.add(s); if (u - s * 16 < -0.3 || u - s * 16 > 8.3) wide = false; }
check(size.join() === '2048,1344' && jpg.length < 5e5 && art.length === 2 && [0, 1, 2].every((s) => strips.has(s)) && wide, `the painted room: its picture (${size.join(' × ')}, ${(jpg.length / 1e3).toFixed(0)} kB) and its walls, which stay within its three strips`);

// ---- the cards
const L = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => t && L.every((l) => typeof t[l] === 'string' && t[l].trim() === t[l] && t[l].length > 2);
const bad = V.places.filter((p) => !(five(p.name) && five(p.text) && five(p.today) && five(p.note) && V.kinds[p.kind] && p.poly.every((r) => r.length > 3 && r[0].join() === r.at(-1).join())));
check(V.places.length === 24 && !bad.length && V.labels.every((l) => five(l.text)) && V.spots.length === 5 && V.spots.every((s) => five(s.name) && s.stand), `${V.places.length} cards, ${V.labels.length} names and ${V.spots.length} places to go to, in five languages, each card with how we know (${bad.map((p) => p.id).join(', ') || 'all'})`);
const straight = V.places.flatMap((p) => ['name', 'text', 'today', 'note'].flatMap((k) => L.filter((l) => /'|\s{2}/.test(p[k][l]) || (l === 'fr' && /[^\u00a0\u202f\s][:;?!»]|«[^\u00a0\u202f\s]/.test(p[k][l]))).map((l) => `${p.id}.${k}.${l}`)));
check(!straight.length, `typographic apostrophes, and French spaces before its punctuation (${straight.slice(0, 5).join(', ')})`);
const cardAt = (x, z) => { let best = [Infinity, null]; for (const p of V.places) for (const r of p.poly) if (inRing([x, -z], r)) { let a = 0; for (let i = 1; i < r.length; i++) a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; if (Math.abs(a) < best[0]) best = [Math.abs(a), p.id]; } return best[1]; };
const told = [['misteri-room', at('misteri', 8, 7)], ['misteri-press', at('misteri', 38, 34)], ['misteri', at('misteri', 16, 18)], ['diomede-garden', at('diomede', 15, 15)], ['diomede', at('diomede', 54, 18)], ['regina-cellar', at('regina', 14, 3)], ['regina', at('regina', 10, 16)], ['tombs', [-690, -246.5]], ['tomb-naevoleia', [-749.8, -264]], ['tomb-round', [-726.7, -252.3]]].filter(([id, p]) => cardAt(...p) !== id);
check(!told.length, `a tap finds the right card (${told.map(([id, p]) => `${id}: ${cardAt(...p)}`).join(', ') || 'all ten tried'})`);
const stands = V.spots.filter((s) => { const p = [s.stand.at[0], -s.stand.at[1]], m = of(p)?.[1]; return ['then', 'now'].every((t) => m?.near(t, p, 1.5)); });
check(stands.length === V.spots.length, `a walker sent to ${V.spots.map((s) => s.name.en).join(', ')} has somewhere to stand, in both times`);

// ---- the files
const verts = V.meshes.reduce((s, m) => s + m.n * (m.layer === 'both' ? 2 : 1), 0), kb = fs.statSync(path.join(DIR, 'villas.bin')).size;
check(bin.length === V.light + verts && kb < 2e6 && V.meshes.some((m) => m.layer === 'now'), `${verts} corners, each with its light, in ${(kb / 1e6).toFixed(2)} MB; and what stands today`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
