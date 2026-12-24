// Checks the farming year round Pompeii and those at work outside its walls (src/city3d/seasons.ts, work.ts; Phase 4, step 4 of
// docs/pompeii-3d-plan.md) with Node, on the real land and the crops' own map: five dates with their light, a town whose hours
// stretch with the daylight, the right crop on each date and somebody at the right work in it, ploughs that keep to their field,
// boats that stay afloat, nobody inside a wall or in anybody's way.
// Usage: node scripts/test/work.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'] });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-work-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [S, W, F, { pompeii, SEA, inRing }, { SunDay }, { WalkMap }, { countryTrips, along }] = await Promise.all(['seasons', 'work', 'fields', 'site', 'sun', 'walkmap', 'beast-day'].map((f) => load(`src/city3d/${f}.ts`)));
const dir = path.join(ROOT, 'public/data/city3d/pompeii'), json = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), bin = (f) => { let b = fs.readFileSync(path.join(dir, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = json('city.json'), P = json('port.json'), V = json('villas.json'), light = json('light.json'), ring = C.ring.map(([x, y]) => [x, -y]), site = pompeii('then', 120, ring);
const suns = Object.fromEntries(S.DATES.map((d) => [d.id, new SunDay(40.7499502, 14.4880982, 79, d.month, d.day)])), usual = suns[S.USUAL];

// ---- The dates and their light.
check(S.DATES.map((d) => d.month * 100 + d.day).every((v, i, l) => !i || v > l[i - 1]) && S.DATES.at(-1).id === S.USUAL, `five dates in the order of the year: ${S.DATES.map((d) => `${d.day}/${d.month}`).join(', ')}`);
const files = new Set(fs.readdirSync(dir));
let bytes = 0;
const lit = S.DATES.filter((d) => d.hours.length).every((d) => {
  const s = suns[d.id], h = d.hours;
  for (const t of ['then', 'now']) for (const x of h) { const f = S.sunFile(t, d.id, x); if (!files.has(f)) return false; bytes += fs.statSync(path.join(dir, f)).size; }
  return h[0] > s.rise && h[0] < s.rise + 0.8 && h.at(-1) < s.set && h.at(-1) > s.set - 1.1 && h.every((x, i) => !i || (x > h[i - 1] && x - h[i - 1] <= 1.5)) && JSON.stringify(light.dates?.[d.id]?.hours) === JSON.stringify(h) && light.dates[d.id].from === light.from;
});
check(lit && bytes < 36e6, `the town's light is there for the other four, from soon after sunrise till before sunset: ${(bytes / 1e6).toFixed(1)} MB`);
check(suns.january.set - suns.january.rise < 9.8 && suns.july.set - suns.july.rise > 14.9, `days of ${(suns.january.set - suns.january.rise).toFixed(1)} hours in January and ${(suns.july.set - suns.july.rise).toFixed(1)} in July`);
let worst = 0, back = 0;
for (const s of Object.values(suns)) for (let h = 4, was = -9; h < 24; h += 0.05) { const t = S.townHour(h, s, usual); if (t <= was) back++; was = t; worst = Math.max(worst, Math.abs(S.dayHour(t, s, usual) - h)); }
check(!back && worst < 1e-9 && Object.values(suns).every((s) => Math.abs(S.townHour(s.rise, s, usual) - usual.rise) < 1e-9 && Math.abs(S.townHour(s.set, s, usual) - usual.set) < 1e-9 && Math.abs(S.townHour(12, s, usual) - 12) < 0.5) && S.townHour(9.3, usual, usual) === 9.3, 'the town rises and closes with the Sun on every date, its hours never run backwards, and October is as it was');

// ---- What stands in the fields.
const b = Buffer.from(bin('crops.bin')), map = new Uint8Array(b.subarray(32, 32 + F.PX * F.PX)), code = (c) => F.CROPS.indexOf(c), maps = {};
for (const { id } of S.DATES) { const g = S.cropsOn(id, map); let r = g.next(); while (!r.done) r = g.next(); maps[id] = r.value; }
const share = (id, c) => { let n = 0; const k = code(c); for (const v of maps[id]) if (v === k) n++; return n; };
const grain = share('october', 'stubble'), fallow = share('october', 'ploughed');
check(maps.october === map && share('january', 'wheat') === grain && share('january', 'fallow') === fallow && share('april', 'wheat') === grain && !share('january', 'stubble') && share('april', 'ploughed') > fallow * 0.25 && share('april', 'ploughed') < fallow * 0.75, 'January and April have green corn where October has stubble, and resting land where it is ploughed');
const cut = share('july', 'stubble') / grain;
check(cut > 0.3 && cut < 0.75 && share('july', 'wheat') === grain - share('july', 'stubble'), `on 5 July ${Math.round(cut * 100)}% of the corn is cut`);
check(S.DATES.every(({ id }) => ['vines', 'olives', 'orchard', 'pasture', 'cabbage'].every((c) => share(id, c) === share('october', c))), 'vines, trees, pasture and gardens stay where they are');
const kinds = { ...C.kinds, ...V.kinds }, five = (t) => t && ['en', 'es', 'pt', 'fr', 'de'].every((l) => t[l]?.length > 3), cards = S.DATES.flatMap(({ id }) => F.CROPS.slice(1).filter((c) => share(id, c)).map((c) => [id, F.cardOf(c)]));
const mute = cards.filter(([id, k]) => { const q = kinds[`${k}-${id}`] ?? kinds[k]; return !q || !five(q.name) || !five(q.text) || !five(q.today); });
check(!mute.length, `a card in five languages for whatever stands in the fields, on every date (${new Set(cards.map(([id, k]) => (kinds[`${k}-${id}`] ? `${k}-${id}` : k))).size})${mute.length ? `: not for ${mute.join('; ')}` : ''}`);

// ---- Those who work in them.
const M = (2 * F.REACH) / F.PX, cropAt = (id) => (x, z) => { const i = Math.floor((x + F.REACH) / M), j = Math.floor((z + F.REACH) / M); return i < 0 || j < 0 || i >= F.PX || j >= F.PX ? 'none' : F.CROPS[maps[id][j * F.PX + i]]; };
const inside = (x, z) => inRing([x, z], ring), solid = [...P.solid, ...V.solid], hits = (x, z) => solid.some((r) => inRing([x, z], r));
const DONE = { january: ['pruner', 'olives', 'digger', 'shepherd', 'gardener'], april: ['ploughman', 'digger', 'weeder', 'shepherd', 'gardener'], july: ['reaper', 'binder', 'ploughman', 'plucker', 'gardener'], september: ['vintager', 'grapes', 'plucker', 'ploughman', 'shepherd'], october: ['ploughman', 'shepherd', 'plucker', 'vintager', 'gardener'] };
const NOT = { january: ['vintager', 'reaper', 'ploughman'], april: ['vintager', 'reaper', 'olives'], july: ['vintager', 'pruner', 'olives'], september: ['reaper', 'pruner', 'olives'], october: ['reaper', 'pruner', 'olives'] };
const GROUND = { reaper: ['wheat', 'stubble'], binder: ['stubble', 'wheat'], weeder: ['wheat'], vintager: ['vines'], pruner: ['vines', 'orchard'], plucker: ['orchard'], olives: ['olives'], gardener: ['cabbage', 'onions', 'salad'], shepherd: ['pasture', 'stubble', 'fallow'] };
for (const { id } of S.DATES) {
  const at = cropAt(id), gangs = new Map();
  for (const f of W.fieldsNear(0, 0, 1300)) { const g = W.gangAt(f, id, at); if (g) gangs.set(g.key, g); }
  const all = [...gangs.values()], roles = {}, wrong = [], ids = new Set();
  let people = 0, off = 0, places = 0, close = Infinity, fast = 0, stray = 0, wide = Infinity, walls = 0;
  for (const g of all) {
    for (const h of g.hands) {
      people++; roles[h.role] = (roles[h.role] ?? 0) + 1; ids.add(h.id);
      if (h.how === 'steps' && GROUND[h.role]) for (const p of h.p) { places++; if (!GROUND[h.role].includes(at(...p))) { off++; if (wrong.length < 4) wrong.push(`${h.role} ${g.key} in ${at(...p)}`); } }
      for (const p of h.p) if (inside(...p) || hits(...p) || site.height(...p) < SEA.then + 0.1) walls++;
    }
    // An hour of it, every few seconds.
    if (g.team) for (let t = 32400; t < 36000; t += 3) { const q = W.teamAt(g.team, t); if (at(q.x, q.z) !== 'ploughed') stray++; const r = W.teamAt(g.team, t + 0.1); fast = Math.max(fast, Math.hypot(r.x - q.x, r.z - q.z) / 0.1 - 1); }
    if (g.flock) for (let t = 32400; t < 34200; t += 20) { const l = Array.from({ length: g.flock.n }, (_, i) => W.beastAt(g.flock, i, t)); l.forEach((p, i) => { if (['none', 'vines', 'olives', 'orchard'].includes(at(p.x, p.z))) stray++; for (let j = 0; j < i; j++) wide = Math.min(wide, Math.hypot(p.x - l[j].x, p.z - l[j].z) / (g.flock.kind === 'ox' ? 2.6 : 1)); }); }
    const hs = g.hands.filter((h) => h.role !== 'ploughman');
    for (let t = 32400; t < 34000; t += 5) { const l = hs.map((h) => W.handAt(h, t)); l.forEach((p, i) => { const q = W.handAt(hs[i], t + 0.1); fast = Math.max(fast, Math.hypot(q.x - p.x, q.z - p.z) / 0.1 - 1.2); for (let j = 0; j < i; j++) close = Math.min(close, Math.hypot(p.x - l[j].x, p.z - l[j].z)); }); }
  }
  const has = DONE[id].filter((r) => !roles[r]), not = NOT[id].filter((r) => roles[r]);
  check(all.length > 60 && !has.length && !not.length && ids.size === people, `${id}: ${people} people at work in ${all.length} fields within 1,300 m: ${Object.entries(roles).sort((a, c) => c[1] - a[1]).map(([r, n]) => `${n} ${r}`).join(', ')}${has.length ? `; nobody ${has.join(', ')}` : ''}${not.length ? `; out of season: ${not.join(', ')}` : ''}`);
  check(off / places < 0.01 && !walls, `${id}: each in the crop their work is in (${off} of ${places} places are not)${wrong.length ? `: ${wrong.join('; ')}` : ''}, none in the water, inside the walls or in a house (${walls})`);
  check(stray === 0 && close > 0.35 && wide > 0.42 && fast <= 0.05, `${id}: ploughs and flocks keep to their fields (${stray}), nobody in anybody's place (${close.toFixed(2)} m; the animals ${wide === Infinity ? '-' : wide.toFixed(2)}), nobody jumps`);
}
// The reapers cut where the corn begins.
{
  const at = cropAt('july'); let n = 0, right = 0;
  for (const f of W.fieldsNear(0, 0, 1500)) { if (!['wheat', 'stubble'].includes(at(f.x, f.z))) continue; const g = W.fieldGang(f.x, f.z, 'july', at); for (const h of g?.hands ?? []) if (h.role === 'reaper') { n++; const p = W.handAt(h, 34000), ahead = [p.x + Math.sin(h.yaw) * 2.6, p.z + Math.cos(h.yaw) * 2.6], behind = [p.x - Math.sin(h.yaw) * 2.6, p.z - Math.cos(h.yaw) * 2.6]; if (at(...ahead) === 'wheat' && at(...behind) === 'stubble') right++; } }
  check(n > 30 && right / n > 0.97, `${right} of ${n} reapers have corn before them and stubble behind`);
}

// ---- The harbour, the beaches, the roads, the farms.
const walk = ['walk-tombs.bin', 'walk-misteri.bin', 'walk-farm.bin'].map((f) => WalkMap.read(bin(f))), clear = (p, r) => { const m = walk.find((q) => q.holds(p)); return !m || !!m.near('then', p, r); };
for (const { id } of S.DATES) {
  const G = W.scenes(id, P), by = (k) => G.filter((g) => g.key.startsWith(k)), bad = [];
  // One at a time over each plank, and never two in one place.
  let both = 0, near = Infinity, laden = 0;
  for (const g of by('ship')) {
    const men = g.hands.filter((h) => h.role === 'docker');
    for (let t = 30000; t < 32000; t += 0.5) { const l = men.map((h) => W.handAt(h, t)); if (l.filter((q) => q.y !== null).length > 1) both++; if (l.some((q) => q.laden)) laden++; l.forEach((p, i) => { for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(p.x - l[j].x, p.z - l[j].z)); }); }
    if (!g.props?.every((p) => p.what !== 'plank' || Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) < 4)) bad.push(`${g.key}'s plank`);
  }
  check(by('ship').length === (id === 'january' ? 1 : 4) && !both && near > 0.5 && laden > 100, `${id}: ${by('ship').length} ship${id === 'january' ? '' : 's'} unloaded or loaded, one at a time over the plank (${both}), nobody nearer than ${near.toFixed(2)} m`);
  for (const g of by('boat')) for (const p of g.boat.round) { if (site.height(...p) > SEA.then - 0.6) bad.push(`${g.key} aground at ${p.map(Math.round)}`); for (const [x, y, , L] of P.ships) if (Math.hypot(p[0] - x, p[1] + y) < L / 2 + 2.6) bad.push(`${g.key} into a ship at ${p.map(Math.round)}`); }
  for (const g of by('net')) for (const h of g.hands) { const y = site.height(...h.p[0]) - SEA.then; if (y < 0.3 || y > 6) bad.push(`${g.key} at ${y.toFixed(1)} m`); }
  for (const g of G) if (['tombs', 'tombs-west', 'marina', 'stabiae', 'quay', 'mourners', 'regina', 'misteri'].includes(g.key)) for (const h of g.hands) for (let t = 30000; t < 30900; t += 7) {
    const p = W.handAt(h, t), q = [p.x, p.z];
    if (p.here < 1 || g.key === 'quay' && p.y !== null) continue;
    if (P.solid.some((r) => inRing(q, r)) || (['regina', 'misteri', 'mourners'].includes(g.key) && !clear(q, 0.35))) bad.push(`${g.key} ${h.role} at ${q.map((v) => v.toFixed(1))}`);
    if (site.height(...q) < SEA.then + 0.05 && !P.decks.some((r) => inRing(q, r))) bad.push(`${g.key} in the water at ${q.map(Math.round)}`);
  }
  check(!bad.length, `${id}: boats afloat and clear of the ships, menders on the sand, travellers on their roads, the farms' people clear of the walls${bad.length ? `: ${[...new Set(bad)].slice(0, 9).join('; ')} (${bad.length})` : ''}`);
}

// ---- The carts past the tombs.
const line = W.upRoad(), trips = countryTrips(line);
let gap = Infinity, meet = 0;
for (let i = 0; i < trips.length; i++) for (let j = i + 1; j < trips.length; j++) {
  const [p, q] = [trips[i], trips[j]], from = Math.max(p.from, q.from), till = Math.min(p.till, q.till);
  if (from >= till) continue;
  if (p.way !== q.way) meet++;
  for (let h = from; h < till; h += 20 / 3600) { const u = p.way.at(along(p, (h - p.from) * 3600).s, {}), v = q.way.at(along(q, (h - q.from) * 3600).s, {}); gap = Math.min(gap, Math.hypot(u.x - v.x, u.z - v.z)); }
}
check(trips.length > 200 && !meet && gap > 9, `${trips.length} carts and pack animals on the road to Vesuvius, in till noon and out after it, ${gap.toFixed(0)} m apart at least`);
check(line.every((p) => site.height(...p) > -1.5 && !inside(...p)), 'their road stays on the hill, outside the walls');

// ---- Everyone has a card.
const src = fs.readFileSync(path.join(ROOT, 'src/city3d/folk-cards.ts'), 'utf8'), roles = fs.readFileSync(path.join(ROOT, 'src/city3d/roles.ts'), 'utf8').match(/export type WorkRole = ([^;]+);/)[1].match(/'(\w+)'/g).map((s) => s.slice(1, -1));
check(roles.length === 22 && roles.every((r) => src.split(`case '${r}':`).length === 3), `${roles.length} kinds of work, each with a name and a story`);
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
