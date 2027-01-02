// Checks Tenochtitlan in 3D, steps 1 and 2 (Phase 7 of docs/pompeii-3d-plan.md) with Node: its list and meshes read as the app reads them;
// the Great Temple stands over its ruins; the causeways cross the lake to the shore, with water on both sides; the canals are open
// water; the lake is there in 1519 and gone today, the volcanoes stand where they are; nothing of 1519's plots is given as known; the
// cards are there in the five languages and say how we know; the houses are as large as those found, stand on their plots and not in one
// another nor in a canal, flat roofs in the middle and thatch further out; crops grow on the beds, and every house and crop has its card; and Prem's plans, which have a licence of their own, stay out of the app's code.
// Usage: node scripts/test/tenochtitlan.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/tenochtitlan');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-tenochtitlan-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const [S, P, MATS] = [await load('src/city3d/site-tenochtitlan.ts'), await load('scripts/data/city3d/tenochtitlan/prem.ts'), (await load('src/city3d/colours.ts').catch(() => ({}))).MATS ?? [...read('src/city3d/materials.ts').match(/MATS = \[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1])];
const T = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), O = JSON.parse(read('scripts/data/city3d/tenochtitlan/osm-tenochtitlan.json'));
S.setValley(T.valley);
const land = { then: S.tenochtitlan('then'), now: S.tenochtitlan('now') }, SEA = S.SEA_TENOCHTITLAN;
const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const LANGS = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => !!t && LANGS.every((l) => typeof t[l] === 'string' && t[l].trim());
const places = Object.fromEntries(T.places.map((p) => [p.id, p]));

// ---- the files
const zipped = fs.readFileSync(path.join(DIR, T.bin)), bin = gunzipSync(zipped), bins = fs.readdirSync(DIR).filter((f) => f.endsWith('.bin')), FORMAT = +read('src/city3d/viewer.ts').match(/const FORMAT = (\d+)/)[1];
check(/^city-[0-9a-f]{8}\.bin$/.test(T.bin) && bins.length === 3 && bins.includes(T.homes.bin) && bins.includes(T.plants) && T.format <= FORMAT, `one file each of meshes, houses and plants, with the mark of what is in them (${bins.join(', ')}), of a kind the app can draw`);
let points = 0, tris = 0, bad = 0, far = 0;
const top = { then: 0, now: 0 }, sure = { then: new Map(), now: new Map() }, ground = []; // 1519's level triangles: [material, x0, y0, x1, y1, x2, y2]
for (const m of T.meshes) {
  const pos = new Int16Array(bin.buffer, bin.byteOffset + m.pos, m.n * 3), idx = new Uint16Array(bin.buffer, bin.byteOffset + m.idx, m.ni), [ox, oy] = m.o ?? [0, 0], mat = typeof m.mat === 'number' ? MATS[m.mat] : m.mat;
  const at = (i) => [ox + pos[i * 3] / 100, oy - pos[i * 3 + 2] / 100];
  for (const i of idx) if (i >= m.n) bad++;
  for (let i = 0; i < m.n; i++) { top[m.layer] = Math.max(top[m.layer] ?? 0, pos[i * 3 + 1] / 100); if (Math.max(Math.abs(pos[i * 3]), Math.abs(pos[i * 3 + 2])) >= 32767) far++; }
  if (m.layer === 'then') for (let k = 0; k < m.ni; k += 3) { const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]], h = [a, b, c].map((i) => pos[i * 3 + 1]); if (Math.max(...h) - Math.min(...h) < 2) ground.push([mat, ...at(a), ...at(b), ...at(c)]); }
  points += m.n; tris += m.ni / 3;
}
const lit = T.meshes.reduce((n, m) => n + m.n * (m.layer === 'both' ? 2 : 1), 0), size = fs.readdirSync(DIR).reduce((n, f) => n + fs.statSync(path.join(DIR, f)).size, 0) / 1e6;
check(!bad && !far && points > 300e3 && tris > 150e3 && bin.length === T.light + lit, `${T.meshes.length} meshes, ${points} points and ${tris} triangles, each point with its light and none cut off at its tile's edge`);
check(size < 9, `a phone loads ${size.toFixed(1)} MB for all of it`);
check(!T.meshes.some((m) => m.layer === 'both'), '1519 (made from Prem’s plans) and today (from OpenStreetMap) share no mesh: their licences stay apart');
check(Math.abs(top.then - 45) < 2 && top.now > 150 && top.now < 190, `nothing in 1519 is higher than the Great Temple (${top.then.toFixed(1)} m), nor today than the Latin American Tower (${top.now.toFixed(1)} m)`);

// ---- up to date
const same = (a, b) => a.length === b.length && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 1.5);
check(JSON.stringify(T.valley.relief) === JSON.stringify({ ...JSON.parse(read('scripts/data/city3d/tenochtitlan/relief.json')), about: undefined }) && same(T.valley.shore, P.SHORE) && same(T.valley.island, P.ISLAND), 'the lake, the island and the mountains in the list are those of the plans and of relief.json');

// ---- the plan
const NAMED = ['great-temple', 'precinct', 'plaza', 'motecuhzoma', 'axayacatl', 'market', 'tlatelolco-temple', 'atzacualco', 'cuepopan', 'moyotlan', 'zoquiapan', 'dike', 'aqueduct', 'harbour', 'chapultepec', 'tepeyac', 'ruins', 'tlatelolco', 'cathedral', 'zocalo'];
check(NAMED.every((id) => places[id]?.poly?.length || places[id]?.at), `${NAMED.length} places looked for are there (missing: ${NAMED.filter((id) => !places[id]).join(', ') || 'none'})`);
const over = (id) => O.site.some((s) => inRing(places[id].at, s.ring));
check(Math.hypot(...places['great-temple'].at) < 25 && over('great-temple') && over('tlatelolco-temple'), 'the two great temples stand on the two sites where their ruins were dug out');
const wet = (t, x, y) => land[t].height(x, -y) < SEA[t], walk = (line, step, f) => { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += step) f([a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L], [(b[1] - a[1]) / L, (a[0] - b[0]) / L]); } };
// (An end may lie on another causeway: the one from Iztapalapa forks.)
const WAYS = ['iztapalapa', 'tlacopan', 'tepeyacac'], run = Object.fromEntries(WAYS.map((id) => { const w = T.ways.find((x) => x.id === id); let n = 0, sides = 0; if (w) walk(w.line, 25, ([x, y], [nx, ny]) => { const l = wet('then', x + nx * 60, y + ny * 60), r = wet('then', x - nx * 60, y - ny * 60); if (l || r) { n++; if (l && r) sides++; } }); const ends = w ? [w.line[0], w.line.at(-1)].map(([x, y]) => inRing([x, y], P.ISLAND) || !wet('then', x, y) || T.ways.some((o) => o.id !== id && Math.hypot(o.line[0][0] - x, o.line[0][1] - y) < 400)) : []; return [id, { km: (n * 25) / 1000, both: sides / (n || 1), ends: ends.every(Boolean) }]; }));
check(WAYS.every((id) => run[id].km > 1 && run[id].both > 0.85 && run[id].ends), `the causeways cross the lake from the island to dry land, with water on both sides: ${WAYS.map((id) => `${id} ${run[id].km.toFixed(1)} km`).join(', ')}`);

// ---- the canals are open water: no yard and no garden lies in the middle of one
{
  const G = new Map(), key = (x, y) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  for (const t of ground) { if (t[0] !== 'patio' && t[0] !== 'milpa') continue; const xs = [t[1], t[3], t[5]], ys = [t[2], t[4], t[6]]; for (let x = Math.floor(Math.min(...xs) / 60); x <= Math.floor(Math.max(...xs) / 60); x++) for (let y = Math.floor(Math.min(...ys) / 60); y <= Math.floor(Math.max(...ys) / 60); y++) { const k = `${x},${y}`; if (!G.has(k)) G.set(k, []); G.get(k).push(t); } }
  const on = ([x, y]) => (G.get(key(x, y)) ?? []).find((t) => inRing([x, y], [[t[1], t[2]], [t[3], t[4]], [t[5], t[6]]]));
  let n = 0, blocked = 0, land2 = 0, all = 0;
  for (const c of P.CANALS) walk(c.line, 6, (p) => { if (!inRing(p, P.ISLAND)) return; n++; if (on(p)) blocked++; });
  for (let x = -1500; x <= 1200; x += 37) for (let y = -1900; y <= 2100; y += 37) if (inRing([x, y], P.ISLAND)) { all++; if (on([x, y])) land2++; }
  check(n > 1500 && blocked / n < 0.01 && land2 / all > 0.7, `${((n * 6) / 1000).toFixed(1)} km of canals are open water (${blocked} of ${n} points built over), and ${Math.round((100 * land2) / all)} of 100 points on the island are yards or gardens`);
}

// ---- the houses and what grows
{
  const raw = gunzipSync(fs.readFileSync(path.join(DIR, T.homes.bin))), N = T.homes.n.reduce((a, b) => a + b, 0), w = new Int16Array(raw.buffer, raw.byteOffset, N * 7), b = new Uint8Array(raw.buffer, raw.byteOffset + N * 14, N * 3);
  const lists = [[], [], []];
  let i = 0;
  for (let l = 0; l < 3; l++) for (const t of T.homes.tiles) for (let k = 0; k < t[2 + l]; k++, i++) lists[l].push({ x: t[0] + w[i] / 100, y: t[1] - w[N + i] / 100, up: w[2 * N + i] / 100, w: w[3 * N + i] / 100, d: w[4 * N + i] / 100, h: w[5 * N + i] / 100, turn: (w[6 * N + i] / 32768) * Math.PI, kind: b[i], extra: b[2 * N + i] });
  const [homes, small, crops] = lists, [ADOBE, LIME, LORD, HUT] = [0, 1, 2, 3], area = homes.map((h) => h.w * h.d);
  check(raw.length === N * 17 && i === N && homes.length > 25e3 && small.length > 40e3 && crops.length > 40e3, `${homes.length} houses, ${small.length} walls, steam baths and maize bins, ${crops.length} patches of crops`);
  const common = area.filter((_, k) => homes[k].kind !== LORD).sort((p, q) => p - q), middle = common[common.length >> 1];
  check(common[0] > 7 && common.at(-1) < 48 && middle > 12 && middle < 28, `a family's room has ${common[0].toFixed(1)} to ${common.at(-1).toFixed(1)} m², most often about ${middle.toFixed(0)} (10 to 40 by the records, 7.3 at the least among the huts found at Xochimilco)`);
  check(homes.every((h) => h.h > 1.5 && h.h < (h.kind === LORD ? 4 : 3.1)) && homes.every((h) => !h.extra || h.kind === LORD), 'one storey each, and a second only on the houses of the great');
  const share = (r0, r1) => { const in2 = homes.filter((h) => { const d = Math.min(Math.hypot(h.x, h.y), Math.hypot(h.x - places.tlatelolco.at[0], h.y - places.tlatelolco.at[1])); return d >= r0 && d < r1; }); return in2.filter((h) => h.kind === HUT).length / in2.length; }, [near, off] = [share(0, 700), share(1500, 9e9)];
  check(near < 0.3 && off > 0.45 && off > near * 2, `flat roofs near the two centres, thatch further out: ${Math.round(near * 100)} and ${Math.round(off * 100)} of 100 houses have a roof of straw`);
  // In one another? (The corners of each and points along its sides, pulled in by 10 cm, in none of its neighbours. A lord's second storey stands on the first.)
  const G = new Map(), key = (x, y) => `${Math.floor(x / 20)},${Math.floor(y / 20)}`;
  const turned = (h, u, v) => { const c = Math.cos(h.turn), s = Math.sin(h.turn); return [h.x + u * c + v * s, h.y - (v * c - u * s)]; }, holds = (h, x, y) => { const dx = x - h.x, dz = h.y - y, c = Math.cos(h.turn), s = Math.sin(h.turn); return Math.abs(dx * c - dz * s) < h.w / 2 && Math.abs(dz * c + dx * s) < h.d / 2; };
  for (const h of homes) if (!h.extra) { const k = key(h.x, h.y); if (!G.has(k)) G.set(k, []); G.get(k).push(h); }
  let into = 0, tried = 0, astray = 0, wetted = 0;
  for (const h of homes) if (!h.extra) {
    tried++;
    const at = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([p, q]) => turned(h, p * (h.w / 2 - 0.1), q * (h.d / 2 - 0.1)));
    if (at.some(([x, y]) => { for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const o of G.get(key(x + a * 20, y + c * 20)) ?? []) if (o !== h && holds(o, x, y)) return true; return false; })) into++;
  }
  check(!into, `none of ${tried} houses stands in another (${into})`);
  // On their yards, not on a street or in the water.
  const Y = new Map(), cell = (x, y) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  for (const t of ground) { if (t[0] !== 'patio' && t[0] !== 'milpa') continue; const xs = [t[1], t[3], t[5]], ys = [t[2], t[4], t[6]]; for (let x = Math.floor(Math.min(...xs) / 60); x <= Math.floor(Math.max(...xs) / 60); x++) for (let y = Math.floor(Math.min(...ys) / 60); y <= Math.floor(Math.max(...ys) / 60); y++) { const k = `${x},${y}`; if (!Y.has(k)) Y.set(k, []); Y.get(k).push(t); } }
  const on = (x, y, mat) => (Y.get(cell(x, y)) ?? []).some((t) => (!mat || t[0] === mat) && inRing([x, y], [[t[1], t[2]], [t[3], t[4]], [t[5], t[6]]]));
  for (let k = 0; k < homes.length; k += 9) { const h = homes[k]; if (!on(h.x, h.y)) astray++; if (h.up < SEA.then + 0.2) wetted++; }
  let off2 = 0; for (let k = 0; k < crops.length; k += 9) if (!on(crops[k].x, crops[k].y, 'milpa')) off2++;
  check(astray < 4 && !wetted && off2 < 30, `houses stand on their plots, dry, and crops grow on the beds (of every ninth: ${astray} houses and ${off2} patches beside them, ${wetted} in the water)`);
  // Counted by rooms: 5 to a family's, 8 to a lord's hall, 3 to the second hut of a garden (homes.mjs).
  check(homes.length * 5 > 75e3 && homes.length * 5 < 210e3, `room for some ${Math.round((homes.length * 5) / 1e3)},000 people, between the estimates of 75,000 and 200,000`);
  const grows = gunzipSync(fs.readFileSync(path.join(DIR, T.plants))), trees = (grows.length - 32) / 8;
  check(Number.isInteger(trees) && trees > 30e3, `${trees} willows, fruit trees, magueys, nopals and reeds`);
  const PIECES = ['adobe', 'lime', 'lord', 'hut', 'wall', 'bath', 'bin', 'maize', 'amaranth', 'beans', 'flowers', 'chillies', 'greens'].map((k) => [k, T.kinds[`piece-${k}`]]), not = PIECES.filter(([, k]) => !k || !['name', 'text', 'today', 'note'].every((f) => five(k[f])) || !/imagined/.test(k.note.en)).map(([k]) => k);
  const SRC = read('src/city3d/homes.ts'), known = (name) => [...SRC.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  check(!not.length && [...known('BUILT'), ...known('GROWN')].every((k) => T.kinds[`piece-${k}`]), `a card in five languages for each of ${PIECES.length} kinds of houses and crops, each of which says that it is imagined (not: ${not.join(', ') || 'none'})`);
}

// ---- the land
const SEEN = [
  ['the lake east of the island', [2300, 300], true, false], ['the lake west of it', [-2500, -500], true, false], ['the lake to the south', [500, -4000], true, false], ['the western shore', [-6200, -1000], false, false],
  ['Chapultepec', [-5300, -1620], false, false], ['Tepeyac', [1620, 5760], false, false], ['the plain of Texcoco beyond the dike', [9000, 2000], true, false],
];
const wrong = SEEN.filter(([, [x, y], then, now]) => wet('then', x, y) !== then || wet('now', x, y) !== now);
check(!wrong.length, `water and dry land where the plans and today's map have them, at ${SEEN.length} places (wrong: ${wrong.map(([n]) => n).join('; ') || 'none'})`);
{
  // Popocatépetl (19.023 N, 98.628 W, 5,400 m) and Iztaccíhuatl (19.179 N, 98.642 W, 5,230 m); the lake lies at 2,240 m.
  const peak = (lat, lon) => { const x = (lon + 99.1314) * 111320 * Math.cos((19.435 * Math.PI) / 180), y = (lat - 19.435) * 110700; let h = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) h = Math.max(h, land.then.height(x + i * 400, -(y + j * 400))); return h + 2240; };
  const [p, i] = [peak(19.023, -98.628), peak(19.179, -98.642)];
  check(Math.abs(p - 5400) < 350 && Math.abs(i - 5230) < 350, `the volcanoes stand where they are: Popocatépetl ${Math.round(p)} m, Iztaccíhuatl ${Math.round(i)} m`);
  const { mid, reach: R } = S.MAP_TENOCHTITLAN, sharp = (await import('sharp')).default;
  for (const t of ['then', 'now']) { const { width, height } = await sharp(path.join(DIR, `land-${t}.jpg`)).metadata(); check(width === height && width >= 2048 && Math.abs(mid[0]) < R && Math.abs(mid[1]) < R, `the picture of the land ${t === 'then' ? 'in 1519' : 'today'}: ${width} px for ${(2 * R) / 1000} km, the city inside it`); }
}

// ---- the cards
const texts = T.places.filter((p) => !five(p.name) || (p.text && !five(p.text)) || (p.today && !five(p.today)) || (p.note && !five(p.note))).map((p) => p.id);
const bare = T.places.filter((p) => !(p.text || T.kinds[p.kind]?.text) || !(p.today || T.kinds[p.kind]?.today)).map((p) => p.id);
check(!texts.length && !bare.length && five(T.note), `${T.places.length} cards in five languages, each saying what it was, what is left and how we know (not: ${[...texts, ...bare].slice(0, 8).join(', ') || 'none'})`);
check(Object.values(T.kinds).every((k) => five(k.name)) && ['chinampa', 'plot', 'street', 'causeway', 'canal', 'lake', 'land', 'isle', 'city'].every((k) => five(T.kinds[k]?.text) && five(T.kinds[k].today)), `${Object.keys(T.kinds).length} kinds of places named in five languages, and what is told of plots, gardens, canals, causeways, the lake and today's city`);
const GT = places['great-temple'].text;
check(/killed|sacrific/i.test(GT.en) && /disputed|debated|doubt/i.test(GT.en) && /discute|duda/i.test(GT.es), 'the Great Temple’s card tells of the people killed there, and that their number is disputed');
check(!T.kinds.plot.note && !T.kinds.chinampa.note && /isn’t known: we placed them by rule/.test(T.note.en) && /our choice/.test(T.note.en), 'the cards of plots and gardens say that we placed them by rule, and that the time is our choice');
check(T.labels.length > 20 && T.labels.every((l) => five(l.text)) && T.spots.length >= 10 && T.spots.every((s) => five(s.name) && places[s.id]), `${T.labels.length} names on the map and ${T.spots.length} places to go to`);

// ---- Prem's plans are under CC BY-SA 3.0: in the data, with the licence beside it, and not in the app's own code
const src = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).filter((f) => f.endsWith('.ts') && /from '[^']*(tenochtitlan\/prem|scripts\/)/.test(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
const C = read('public/data/credits/credits.json'), R = read('public/data/city3d/SOURCES.md');
check(!src.length && /"id": "prem-tenochtitlan"[\s\S]{0,2000}CC BY-SA 3\.0/.test(C) && /tenochtitlan\/city\.json[^\n]*CC BY-SA 3\.0/.test(R) && /tenochtitlan\/land-then\.jpg[^\n]*CC BY-SA 3\.0/.test(R), `Hanns J. Prem's plans are credited with their licence, and no part of the app's code takes them in (${src.join(', ') || 'none'})`);

console.log(failed ? `${failed} failed` : 'Tenochtitlan checks passed');
process.exit(failed ? 1 : 0);
