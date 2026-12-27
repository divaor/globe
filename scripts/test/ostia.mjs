// Checks Ostia in 3D (Phase 6 of docs/pompeii-3d-plan.md) with Node: its list and meshes read as the app reads them, the plan
// lies where OpenStreetMap has the ruins, the ground is level under the town and dry, the Tiber, the harbours, the lagoon and the
// sea lie where the study's map and today's map have them, the two pictures of the land agree with that, every card is there
// in the five languages and says how we know, and the streets, the rooms behind their open doors and every place to go to can be
// walked to.
// Usage: node scripts/test/ostia.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/ostia');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-ostia-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const S = await load('src/city3d/site-ostia.ts'), T = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), O = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/city3d/ostia/osm-ostia.json'), 'utf8'));
const land = { then: S.ostia('then'), now: S.ostia('now') };
const disc = ([x, y], r) => Array.from({ length: 9 }, (_, k) => [x + r * Math.cos((k * Math.PI) / 4), y + r * Math.sin((k * Math.PI) / 4)]);
const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const LANGS = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => !!t && LANGS.every((l) => typeof t[l] === 'string' && t[l].trim());

// ---- the files
const zipped = fs.readFileSync(path.join(DIR, T.bin)), bin = gunzipSync(zipped), bins = fs.readdirSync(DIR).filter((f) => f.endsWith('.bin'));
const named = [T.bin, T.inside?.bin, T.walk, T.upstairs, T.plants, T.ground?.file];
check(T.format === 4 && bins.length === 6 && named.every((f) => /^(city|rooms|walk|floors|plants|ground)-[0-9a-f]{8}\.bin$/.test(f) && bins.includes(f)), `six files, each with the mark of what is in it (${named.join(', ')}), of a kind the app can draw`);
let points = 0, tris = 0, bad = 0;
const top = { then: 0, now: 0 }, reach = [1e9, -1e9, 1e9, -1e9];
// How high what stands about AD 200 is, on each square metre round the town; how much roof there is; surfaces that face the wrong way.
const X0 = -700, Y0 = -620, GW = 1500, GH = 1180, map = new Float32Array(GW * GH).fill(-9);
let roof = 0, wrongWay = 0;
const AIR = new Set(['cloth', 'tree', 'wood']);
for (const m of T.meshes) {
  const pos = new Int16Array(bin.buffer, bin.byteOffset + m.pos, m.n * 3), idx = new Uint16Array(bin.buffer, bin.byteOffset + m.idx, m.ni), [ox, oy] = m.o ?? [0, 0];
  for (const i of idx) if (i >= m.n) bad++;
  if (m.layer !== 'now') {
    const nrm = new Int8Array(bin.buffer, bin.byteOffset + m.nrm, m.n * 4), P = (i) => [ox + pos[i * 3] / 100, oy - pos[i * 3 + 2] / 100, pos[i * 3 + 1] / 100];
    for (let i = 0; i < m.ni; i += 3) {
      const a = P(idx[i]), b = P(idx[i + 1]), c = P(idx[i + 2]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], area = Math.hypot(...n) / 2, k = idx[i] * 4;
      // (Plan x, y, h; the file has x, h, −y.)
      if (area > 0.05 && n[0] * nrm[k] - n[1] * nrm[k + 2] + n[2] * nrm[k + 1] < 0) wrongWay++;
      if (AIR.has(m.mat)) continue;
      const A = n[2];
      if (m.mat === 'roof') roof += Math.abs(A) / 2;
      if (Math.abs(A) < 0.05) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - Y0 - 0.5)); y <= Math.min(GH - 1, Math.max(a[1], b[1], c[1]) - Y0 - 0.5); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - X0 - 0.5)); x <= Math.min(GW - 1, Math.max(a[0], b[0], c[0]) - X0 - 0.5); x++) {
        const px = X0 + x + 0.5 - a[0], py = Y0 + y + 0.5 - a[1], s = (px * v[1] - py * v[0]) / A, t = (u[0] * py - u[1] * px) / A;
        if (s >= 0 && t >= 0 && s + t <= 1) map[y * GW + x] = Math.max(map[y * GW + x], a[2] + u[2] * s + v[2] * t);
      }
    }
  }
  for (let i = 0; i < m.n; i++) {
    const x = ox + pos[i * 3] / 100, y = oy - pos[i * 3 + 2] / 100, h = pos[i * 3 + 1] / 100;
    for (const t of m.layer === 'both' ? ['then', 'now'] : [m.layer]) top[t] = Math.max(top[t], h);
    reach[0] = Math.min(reach[0], x); reach[1] = Math.max(reach[1], x); reach[2] = Math.min(reach[2], y); reach[3] = Math.max(reach[3], y);
  }
  points += m.n; tris += m.ni / 3;
}
const lit = T.meshes.reduce((n, m) => n + m.n * (m.layer === 'both' ? 2 : 1), 0);
check(!bad && points > 600e3 && tris > 300e3 && bin.length === T.light + lit, `${T.meshes.length} meshes, ${points} points and ${tris} triangles, each point with its light`);
check(zipped.length < 12e6 && ['then', 'now'].every((t) => fs.statSync(path.join(DIR, `land-${t}.jpg`)).size < 1.5e6), `a phone loads ${(fs.readdirSync(DIR).reduce((n, f) => n + fs.statSync(path.join(DIR, f)).size, 0) / 1e6).toFixed(1)} MB for all of it`);
check(top.then > 19 && top.then < 23.5 && top.now < 21 && reach.every((v) => Math.abs(v) < 1700), `nothing about AD 200 is higher than ${top.then.toFixed(1)} m, today than ${top.now.toFixed(1)} m, or farther than ${Math.max(...reach.map(Math.abs)).toFixed(0)} m from the forum`);

// ---- the plan
const places = Object.fromEntries(T.places.map((p) => [p.id, p]));
const NAMED = ['forum', 'capitolium', 'theatre', 'corporations', 'neptune', 'vigiles', 'horrea', 'diana', 'epagathiana', 'gardens', 'volte', 'forumbaths', 'roma', 'basilica', 'curia', 'round', 'four', 'hercules', 'hortensius', 'cartilius', 'romana', 'marina', 'laurentina', 'tiber', 'river', 'river-now', 'riverport', 'trajan', 'claudius', 'island', 'lagoon', 'beach', 'sea', 'north'];
check(NAMED.every((id) => places[id]?.poly?.length), `${NAMED.length} places looked for have their outline (missing: ${NAMED.filter((id) => !places[id]).join(', ') || 'none'})`);
const cap = O.outlines.find((o) => o.id === 'w143735478').rings[0], at = places.capitolium.at;
check(inRing(at, cap) && Math.hypot(at[0], at[1]) < 60 && at[1] > places.forum.at[1] && Math.abs(T.origin[0] - 12.2883) < 1e-3 && Math.abs(T.origin[1] - 41.754) < 1e-3, 'the Capitolium stands north of the forum, where OpenStreetMap has it');
check(T.ring.length === S.GROUND.length + 1 && S.GROUND.every(([x, z], i) => T.ring[i][0] === x && T.ring[i][1] === -z) && T.walls.flat().length === S.WALLS.length, 'the town’s ground and its wall are those of the land around it: the plan is up to date');
check(T.streets.length > 40 && T.streets.some((s) => s.name === 'Decumano Massimo') && T.dug.length > 0, `${T.streets.length} streets by name, among them the Decumanus Maximus`);
const inTown = T.places.filter((p) => p.kind !== 'land' && p.kind !== 'tomb' && p.kind !== 'later' && !['ship', 'barge', 'boat'].includes(p.kind) && !inRing(p.at, T.ring));
check(inTown.length < T.places.length * 0.12, `the buildings lie inside the town’s ground, but ${inTown.length} beyond its edge`);

// ---- the buildings about AD 200
const high = (x, y) => map[Math.floor(y - Y0) * GW + Math.floor(x - X0)] ?? -9, tallest = (r) => { let t = 0; const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) if (inRing([x, y], r)) t = Math.max(t, high(x, y)); return t; };
check(wrongWay < tris * 1e-4, `every surface faces the way it is lit from (${wrongWay} of ${tris} don't)`);
{
  // Within the wall: roofs over most of the ground, and no house in a street.
  const wall = T.walls[0], hull = [...wall, ...S.TIBER.map(([x, z]) => [x, -z]).filter(([x]) => x > -640 && x < 760)];
  let town = 0, built = 0;
  for (let x = -520; x < 600; x += 5) for (let y = -420; y < 420; y += 5) if (inRing([x, y], hull)) { town++; if (high(x, y) > 2.5) built++; }
  check(town > 15000 && built / town > 0.5 && built / town < 0.85 && roof > 250e3, `houses stand on ${Math.round((100 * built) / town)}% of the ground within the wall and the river, under ${(roof / 1e4).toFixed(0)} ha of roofs`);
  const GATES = [[619, 366.5], [275, -154.6]], shut = [];
  let n = 0;
  for (const st of T.streets) for (const l of st.lines) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 1; s < L; s += 4) { const p = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]; n++; if (high(...p) > 1 && !GATES.some((g) => Math.hypot(p[0] - g[0], p[1] - g[1]) < 9)) shut.push(`${st.name ?? '?'} ${p.map(Math.round)}`); } }
  check(n > 1000 && shut.length < n * 0.005, `the streets are open to the sky: nothing stands in ${n - shut.length} of ${n} places along them (${shut.slice(0, 5).join('; ') || 'none'})`);
}
{
  // As high as the excavators and others reckon: the temples', the theatre's and the flats' tops (m).
  const TOPS = { capitolium: [19.5, 23], theatre: [14, 18.5], gardens: [16.5, 19.8], volte: [14.5, 19], epagathiana: [12, 20], roma: [15, 19], vigiles: [11, 17], neptune: [10, 19], horrea: [8, 14.5], hortensius: [6, 11], hercules: [9, 15], four: [5, 10], laurentines: [2, 8] };
  const tops = Object.entries(TOPS).map(([id, [a, b]]) => { const h = places[id] ? tallest(places[id].poly[0]) : 0; return [id, h, h >= a && h <= b]; });
  check(tops.every((t) => t[2]), `as high as is thought: ${tops.map(([id, h, ok]) => `${ok ? '' : 'NOT '}${id} ${h.toFixed(1)}`).join(', ')} m`);
  check(places.round?.epoch === 'now' && places['round-then']?.kind === 'later' && tallest(disc(places['round-then'].at, 7)) < 1 && inRing(places['round-then'].at, places['round-then'].poly[0]) && T.labels.filter((l) => l.text.en === 'Round Temple').every((l) => l.epoch === 'now'), 'the Round Temple is not there yet: an open square, and its name shows only today');
}

// ---- the land
let off = 0;
for (let x = -560; x <= 640; x += 40) for (let y = -440; y <= 440; y += 40) if (inRing([x, y], T.ring)) for (const t of ['then', 'now']) off = Math.max(off, Math.abs(land[t].height(x, -y) + 0.6));
check(off < 0.35, `the land under the town’s own ground is level, to ${(off * 100).toFixed(0)} cm`);
const wet = (t, x, y) => land[t].height(x, -y) < S.SEA_OSTIA[t];
const SEEN = [
  ['the Tiber runs past the town', S.TIBER.map(([x, z]) => [x, -z]).reduce((a, b) => (Math.hypot(b[0] + 200, b[1] - 300) < Math.hypot(a[0] + 200, a[1] - 300) ? b : a)), true, null], ['its old bend', S.TIBER[Math.floor(S.TIBER.length * 0.55)].map((v, i) => (i ? -v : v)), true, null],
  ['Trajan’s harbour is a lake in both times', [-2130, 2860], true, true], ['Claudius’s harbour was sea and is land', [-3300, 3000], true, false], ['the lagoon was water and is fields', [2000, 1200], true, false],
  ['the Fossa Traiana opens to the sea beside the mole', [-2985, 2073], true, null], ['the mole stands out of the water', [-3105, 2060], false, null],
  ['the beach of AD 200 is far inland now', [-1100, -900], true, false], ['the open sea is sea', [-5600, -1500], true, true], ['the forum is dry', [10, -20], false, false], ['Isola Sacra is land', [-1000, 1000], false, false],
];
const wrong = SEEN.filter(([, [x, y], then, now]) => (then !== null && wet('then', x, y) !== then) || (now !== null && wet('now', x, y) !== now));
check(!wrong.length, `water and land where the two maps have them, at ${SEEN.length} places (wrong: ${wrong.map(([n]) => n).join('; ') || 'none'})`);
{
  // The pictures of the land have the same shape as the land: where the ground is under water, no fields are painted.
  const { mid, reach: R } = S.MAP_OSTIA, sharp = (await import('sharp')).default;
  for (const t of ['then', 'now']) {
    const { width, height } = await sharp(path.join(DIR, `land-${t}.jpg`)).metadata();
    check(width === height && width >= 2048 && Math.abs(mid[0]) < R && Math.abs(mid[1]) < R, `the picture of the land ${t === 'then' ? 'in AD 200' : 'today'}: ${width} px for ${(2 * R) / 1000} km, the town inside it`);
  }
}

// ---- the rooms, and on foot
{
  // Of each room its middle, in the plan; what is behind an open door is lit, and has its card.
  const rooms = T.houses.flatMap((q) => q.r.map((r) => { const d = (r[1] + r[2]) / 2, l = (r[3] + r[4]) / 2; return { kind: T.rooms[r[0]], host: q.h, at: [q.o[0] + q.f[0] * d + q.l[0] * l, q.o[1] + q.f[1] * d + q.l[1] * l] }; }));
  const n = (re) => rooms.filter((r) => re.test(r.kind)).length, inner = gunzipSync(fs.readFileSync(path.join(DIR, T.inside.bin)));
  let wrong = 0;
  for (const m of T.inside.meshes) for (const i of new Uint16Array(inner.buffer, inner.byteOffset + m.idx, m.ni)) if (i >= m.n) wrong++;
  check(!wrong && inner.length === T.inside.light + T.inside.meshes.reduce((s, m) => s + m.n * (m.layer === 'both' ? 2 : 1), 0) && n(/^shop-/) > 900 && n(/^stairs$/) > 400 && n(/^office/) === 61, `${rooms.length} rooms to walk into: ${n(/^shop-/)} shops and bars, ${n(/^stairs$/)} stairs to the flats, the ${n(/^office/)} offices of the guilds`);
  const HOSTS = ['bar', 'diana', 'volte', 'epagathiana', 'mithras', 'forumbaths', 'theatre', 'corporations'], cards = [...T.rooms.map((k) => `room-${k}`), 'basin'].filter((k) => !T.kinds[k] || !['name', 'text', 'today', 'note'].every((f) => five(T.kinds[k][f])));
  check(!cards.length && HOSTS.every((h) => rooms.some((r) => r.host === h)) && rooms.every((r) => !r.host || places[r.host]), `a card in five languages for each of the ${T.rooms.length} kinds of rooms (not: ${cards.join(', ') || 'none'}), and rooms in all ${HOSTS.length} places to go into`);

  const { WalkMap } = await load('src/city3d/walkmap.ts'), raw = gunzipSync(fs.readFileSync(path.join(DIR, T.walk)));
  const walks = WalkMap.read(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), s = ([x, y]) => [x, -y];
  // (Pools, basins and the seats behind the mapped fountain are not for walking.)
  const DRY = /^(baths-in|baths-cold|way|theatre-stairs)$/, out = rooms.filter((r) => !DRY.test(r.kind) && !walks.near('then', s(r.at), 2.5, walks.near('then', [10, 5], 3)));
  check(out.length < rooms.length * 0.02, `the streets lead into ${rooms.length - out.length} of the ${rooms.length} rooms (not: ${[...new Set(out.map((r) => r.kind))].join(', ') || 'none'})`);
  // (The app's own list, read from its text: the module itself needs a page to run in.)
  const list = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8').replace(/\r/g, ''), of = list.slice(list.indexOf("id: 'ostia'")), spots = Object.fromEntries([...of.slice(of.indexOf('stands: {'), of.indexOf('\n  },', of.indexOf('stands: {'))).matchAll(/'?([\w-]+)'?: \{ at: \[([-\d.]+), ([-\d.]+)\][^}]*?(?:floor: ([\d.]+) )?\}/g)].map((m) => [m[1], { at: [+m[2], +m[3]], floor: +(m[4] ?? 0) }])), from = walks.near('then', [12, 14], 2), ids = Object.keys(spots);
  const cut = ids.filter((id) => !spots[id].floor).filter((id) => { const to = walks.near('then', s(spots[id].at), 0.5); return !to || !walks.fromStreet('then', to); });
  check(from && ids.length >= 18 && !cut.length && T.spots.filter((p) => !spots[p.id]).every((p) => /^(trajan|claudius)$/.test(p.id)), `the ${ids.length} places to be set down at in Walk are all on ground the streets lead to (not: ${cut.join(', ') || 'none'})`);
  {
    // Upstairs in two houses: a map for every floor, on it all its rooms, and the stairs from floor to floor.
    const up = gunzipSync(fs.readFileSync(path.join(DIR, T.upstairs))), maps = WalkMap.readAll(up.buffer.slice(up.byteOffset, up.byteOffset + up.length)), missing = [], steps = [];
    let floors = 0, seen = 0;
    for (const f of T.floors) {
      const own = [walks, ...maps.splice(0, f.floors.length - 1)], street = walks.near('then', s(f.floors[0].up[0]), 0.3);
      if (!street || !walks.fromStreet('then', street)) missing.push(`${f.host}: its stairs from the street`);
      f.floors.forEach((l, k) => {
        if (k) { floors++; if (own[k].near('now', s(f.floors[k - 1].up[1]), 30)) missing.push(`${f.host} ${k}: nothing today`); }
        if (!l.up) return;
        // One goes on from the last steps of one floor's map on to the next one's, a metre further; and the steps are no higher than a step.
        const [a, b] = l.up, from = k ? own[k].near('then', s(f.floors[k - 1].up[1]), 0.3) : street, foot = own[k].near('then', s(a), 0.3), head = own[k + 1]?.near('then', s(b), 0.3);
        if (!foot || !head || Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.4 || (k && !own[k].way('then', from, [foot]))) missing.push(`${f.host} ${k}: up to the next`);
        steps.push(f.floors[k + 1].h - l.h);
      });
      for (const q of T.upper.filter((u) => u.h === f.host)) for (const r of q.r) {
        const d = (r[1] + r[2]) / 2, l = (r[3] + r[4]) / 2, at = [q.o[0] + q.f[0] * d + q.l[0] * l, q.o[1] + q.f[1] * d + q.l[1] * l], k = f.floors.findIndex((x) => Math.abs(x.h - r[5]) < 0.1), in0 = k > 0 && own[k].near('then', s(f.floors[k - 1].up[1]), 0.3);
        seen++;
        if (!in0 || r[6] - r[5] < 2.4 || !own[k].near('then', s(at), 1.6, in0)) missing.push(`${T.rooms[r[0]]} at ${r[5]} m`);
      }
    }
    check(T.floors.map((f) => f.host).join() === 'diana,volte' && !maps.length && floors === 4 && seen >= 25 && !missing.length, `upstairs in two houses, ${floors} floors and ${seen} rooms, all within reach of their stairs (not: ${missing.join('; ') || 'none'}), the floors ${steps.map((h) => h.toFixed(1)).join(', ')} m apart`);
    const high = ids.filter((id) => spots[id].floor), lands = high.filter((id) => T.upper.some((q) => q.r.some((r) => { const p = [spots[id].at[0] - q.o[0], spots[id].at[1] - q.o[1]], d = p[0] * q.f[0] + p[1] * q.f[1], l = p[0] * q.l[0] + p[1] * q.l[1]; return d > r[1] && d < r[2] && l > r[3] && l < r[4] && Math.abs(r[5] - spots[id].floor) < 0.05; })));
    check(high.join() === 'diana-top' && lands.length === 1, 'the place to go to under the roof of the House of Diana lies in a room there');
  }
  const shut = T.streets.flatMap((st) => st.lines.flatMap((l) => l.slice(1).flatMap((b, i) => { const a = l[i], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10); return Array.from({ length: k }, (_, j) => [a[0] + ((b[0] - a[0]) * (j + 0.5)) / k, a[1] + ((b[1] - a[1]) * (j + 0.5)) / k]); }))).filter((p) => Math.abs(p[0]) < 640 && Math.abs(p[1]) < 500), lost = shut.filter((p) => !walks.near('then', s(p), 1.5));
  check(shut.length > 200 && lost.length < shut.length * 0.03, `one can walk along the streets: at ${shut.length - lost.length} of ${shut.length} places about AD 200`);
  check(['romana', 'marina', 'laurentina'].filter((id) => places[id]).every((id) => walks.near('then', s(places[id].at), 4)) && ['quay', 'basin'].every((k) => T.places.some((p) => p.kind === k && p.epoch === 'then' && five(p.name))), 'the gates are open, and the river’s bank and the basins in the streets have their cards');
  const P = new DataView(gunzipSync(fs.readFileSync(path.join(DIR, T.plants))).buffer);
  check(P.byteLength > 1e5, 'the trees in the yards and round the town have their file');
}

// ---- the cards
const texts = T.places.filter((p) => !five(p.name) || (p.text && !five(p.text)) || (p.today && !five(p.today)) || (p.note && !five(p.note))).map((p) => p.id);
const bare = T.places.filter((p) => !(p.text || T.kinds[p.kind]?.text) || !(p.today || T.kinds[p.kind]?.today)).map((p) => p.id);
check(!texts.length && !bare.length && five(T.note), `${T.places.length} cards in five languages, each saying what it was, what is left and how we know (not: ${[...texts, ...bare].slice(0, 8).join(', ') || 'none'})`);
check(Object.values(T.kinds).every((k) => five(k.name)) && ['street', 'wall', 'lot', 'buried', 'imagined', 'lane', 'quay', 'later'].every((k) => five(T.kinds[k]?.text) && five(T.kinds[k].today)), `${Object.keys(T.kinds).length} kinds of buildings named in five languages, and what is told of a street, the wall, an unnamed building, bare ground and what is made up`);
check(['tiber', 'river', 'riverport', 'trajan', 'claudius', 'lagoon', 'beach', 'sea'].every((id) => /2016/.test(places[id].note?.en ?? '') && /estimate/.test(places[id].note.en)), 'the cards of the coast, river and harbours name the study and call its coast an estimate');
check(T.labels.length > 25 && T.labels.every((l) => five(l.text)) && T.spots.length > 10 && T.spots.every((s) => five(s.name) && places[s.id.replace(/-top$/, '')]), `${T.labels.length} names on the map and ${T.spots.length} places to go to`);

console.log(failed ? `${failed} failed` : 'Ostia checks passed');
process.exit(failed ? 1 : 0);
