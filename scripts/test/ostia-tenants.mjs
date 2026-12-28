// Checks who lives upstairs in Ostia's two houses (src/city3d/tenants.ts; Phase 6 of docs/pompeii-3d-plan.md) with Node, on the
// floors' own maps: that everyone's day hangs together from midnight to midnight, that they stand and walk where there is a floor and no
// wall, bed or table, that no two are in one place, that somebody awake after dark has a lamp near, and what their cards say.
// Usage: node scripts/test/ostia-tenants.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/ostia');
const { rolldown } = await import('rolldown');
/** A module by itself; `L` (the app's texts) gives both languages. */
async function load(name) {
  const texts = { name: 'texts', resolveId: (id) => (/app\/i18n$/.test(id) ? '\0i18n' : null), load: (id) => (id === '\0i18n' ? 'export const L = (en, es, ...a) => ({ en, es, a }); export const t5 = (x) => x;' : null) };
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${name}.ts`), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'], plugins: [texts] });
  const { output } = await bundle.generate({ format: 'esm' }), out = path.join(ROOT, '.cache', `test-tenants-${name}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ TENANTS, HOUSES, tenantScenes }, { dayAt, wayTakes }, { WalkMap }, { SunDay }, { tenantAbout, tenantNow }] = await Promise.all(['tenants', 'work', 'walkmap', 'sun', 'tenant-cards'].map(load));
const bin = (f) => { let b = fs.readFileSync(path.join(DIR, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), walk = WalkMap.read(bin(C.walk)), maps = WalkMap.readAll(bin(C.upstairs)), sun = new SunDay(41.754074, 12.288301, 200, 7, 5);
const floors = {};
for (const f of C.floors) floors[f.host] = f.floors.map((l, k) => ({ ...l, map: k ? maps.shift() : walk }));
const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const S = tenantScenes(), hands = S.flatMap((g) => g.hands);
/** The floor a height belongs to; and whether a place is on some stairs of its. */
const floorOf = (house, y) => { const l = floors[house]; let k = l.length - 1; while (k > 0 && l[k].h > y + 0.3) k--; return l[k]; };
const onStairs = (house, [x, z]) => floors[house].some((f) => (f.stairs ?? []).some(([r]) => inRing([x, -z], r)));
/** A place in the house's own frame, to say where. */
const own = (house, [x, z]) => { const h = HOUSES[house], k = Math.hypot(...h.u), [a, b] = h.u.map((v) => v / k), dx = x - h.o[0], dy = -z - h.o[1]; return `${(dx * a + dy * b).toFixed(1)},${(-dx * b + dy * a).toFixed(1)}`; };

// ---- The days.
const broken = [];
for (const h of hands) {
  const { acts } = h.day, id = h.day.id;
  if (acts[0].from !== 0) broken.push(`${id} does not begin at midnight`);
  const first = acts[0].at, last = acts[acts.length - 1].at;
  if (Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]) > 0.02) broken.push(`${id} is elsewhere at midnight than at the day's start`);
  if (acts[0].clip !== acts[acts.length - 1].clip) broken.push(`${id} does something else across midnight`);
  acts.forEach((a, i) => {
    if (!i) return;
    const takes = wayTakes(acts[i - 1], a, h.speed), till = acts[i + 1]?.from ?? 86400, before = a.from - acts[i - 1].from;
    if (a.from + takes > till - 20) broken.push(`${id} has ${Math.round(till - a.from - takes)} s for '${a.say}' at ${(a.from / 3600).toFixed(2)} h`);
    if (before < 0) broken.push(`${id} leaves before coming at ${(a.from / 3600).toFixed(2)} h`);
  });
}
check(hands.length === TENANTS.length && new Set(hands.map((h) => h.id)).size === hands.length && !broken.length, `${hands.length} people's days hang together, ${hands.reduce((n, h) => n + h.day.acts.length, 0)} things done in all${broken.length ? `: ${broken.slice(0, 12).join('; ')}` : ''}`);

// ---- Where they stand, and the ways between.
const bad = new Map(), miss = (k) => bad.set(k, (bad.get(k) ?? 0) + 1); let steps = 0;
for (const h of hands) for (const a of h.day.acts) {
  const { house } = h.day;
  for (let i = 1; i < a.way.length; i++) {
    const p = a.way[i - 1], q = a.way[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.15));
    for (let j = 0; j <= n; j++) {
      const f = j / n, at = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], y = p[2] + (q[2] - p[2]) * f;
      if (onStairs(house, at)) continue;
      steps++;
      if (!floorOf(house, y).map.near('then', at, 0.3)) miss(`${own(house, at)} at ${y.toFixed(1)} m in ${house}`);
    }
  }
}
check(!bad.size, `their ways keep to the floors and stairs: ${[...bad.values()].reduce((a, b) => a + b, 0)} of ${steps} steps are not on open floor (${[...bad].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k}: ${n}`).join('; ')})`);

// ---- No two of them in one place, at rest or on the way.
const now = hands.map(() => ({ x: 0, z: 0, y: null, yaw: null, go: 0, laden: false, here: 1 })), close = new Map(); let meet = 0;
for (let t = 0; t < 86400; t += 0.5) {
  hands.forEach((h, i) => dayAt(h.day.acts, h.speed, t, now[i]));
  for (let i = 0; i < hands.length; i++) for (let j = i + 1; j < hands.length; j++) {
    const a = now[i], b = now[j];
    if (!a.here || !b.here || Math.abs(a.y - b.y) > 1 || hands[i].day.house !== hands[j].day.house) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 0.32) { meet++; const k = `${hands[i].day.id} and ${hands[j].day.id} at ${(t / 3600).toFixed(1)} h, ${own(hands[i].day.house, [a.x, a.z])}`; close.set(k, (close.get(k) ?? 0) + 0.5); }
  }
}
check(!close.size, `nobody walks through anybody${close.size ? `: ${[...close].slice(0, 40).map(([k, n]) => `${k} (${n} s)`).join('; ')}` : ''}`);

// ---- Lamps after dark, for whoever is awake and stays somewhere.
const dark = [], burns = (l, h) => l.hours.some(([a, b]) => h >= a && h < b);
for (const g of S) for (const h of g.hands) for (let m = 0; m < 1440; m += 5) {
  const hour = m / 60, o = dayAt(h.day.acts, h.speed, m * 60, now[0]);
  // (Saturninus has his lantern beside him.)
  if (!o.here || o.go || h.day.life || o.clip === 'lie' || (hour > sun.rise - 0.3 && hour < sun.set + 0.15)) continue;
  if (!g.lamps.some((l) => burns(l, hour) && Math.abs(l.at[2] - o.y) < 2 && Math.hypot(l.at[0] - o.x, l.at[1] - o.z) < 6)) dark.push(`${h.day.id} at ${hour.toFixed(2)}`);
}
check(!dark.length && S.every((g) => g.lamps.every((l) => l.hours.every(([a, b]) => b < sun.rise + 0.5 || a > sun.set - 0.3))), `whoever is up after dark has a lamp near, and none burns by day (sunrise ${sun.rise.toFixed(2)}, sunset ${sun.set.toFixed(2)})${dark.length ? `: ${dark.join('; ')}` : ''}`);

// ---- The houses are lived in: who is there when.
const about = (house, t) => hands.filter((h, i) => h.day.house === house && dayAt(h.day.acts, h.speed, t * 3600, now[i]).here > 0).length, table = (house) => [2, 7, 10, 13, 16, 19.2, 21, 23.8].map((t) => `${t} h ${about(house, t)}`).join(', ');
check(about('diana', 3) >= 7 && about('volte', 3.5) === 6 && about('diana', 19.2) >= 6, `the House of Diana: ${table('diana')}; the Painted Vaults: ${table('volte')}`);

// ---- The cards: a name and a story of their own for each (Saturninus has his among those to follow), and what they are at.
const cards = hands.filter((h) => !h.day.life).map((h) => [h, tenantAbout(h.day.id)]), odd = [];
for (const [h, c] of cards) {
  const id = h.day.id, she = ['woman', 'matron', 'veiled', 'girl'].includes(h.kind);
  for (const k of ['name', 'text', 'found']) for (const l of ['en', 'es']) { const s = c[k]?.[l] ?? ''; if (!s || (k !== 'name' && (s.length > 260 || !/[.”»]$/.test(s)))) odd.push(`${id}'s ${k} in ${l} (${s.length})`); }
  if (!['free', 'freed', 'enslaved'].includes(c.status)) odd.push(`${id} is ${c.status}`);
  if (/^(He|She) /.test(c.text.en) && (c.text.en[0] === 'S') !== she) odd.push(`${id} is a ${h.kind}, but '${c.text.en.slice(0, 20)}…'`);
  for (const a of h.day.acts) if (!a.out && a.say !== 'stand' && tenantNow(id, a, false).en === 'Standing about') odd.push(`${id} at '${a.say}'`);
}
check(!odd.length && new Set(cards.map(([, c]) => c.found.en)).size === cards.length && cards.filter(([, c]) => c.status === 'enslaved').length === 2, `${cards.length} cards, each with something else that is known${odd.length ? `: ${[...new Set(odd)].join('; ')}` : ''}`);

console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
