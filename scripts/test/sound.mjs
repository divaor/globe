// Checks what can be heard in Pompeii's streets (src/city3d/hear.ts; Phase 3, step 4 of docs/pompeii-3d-plan.md) with Node:
// a full street louder than a quiet one, things on the side they are on and fainter further off, birds by day and crickets
// by night, the wind higher up; and that every recording listed (src/city3d/sounds.ts) is there, small enough, and named
// with its source in data/city3d/SOURCES.md.
// Usage: node scripts/test/sound.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-sound-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ hear, LOOPS }, { SOUNDS }] = await Promise.all(['hear', 'sounds'].map((f) => load(`src/city3d/${f}.ts`)));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const at = (more = {}) => hear({ x: 0, z: 0, up: 0, yaw: 0, hour: 10, rise: 6.24, set: 17.36, people: [], fountains: [], carts: [], beasts: [], mills: [], hammers: [], games: [], ...more });
const crowd = (n, r) => Array.from({ length: n }, (_, i) => ({ x: Math.cos(i * 2.4) * r * Math.sqrt((i + 1) / n), z: Math.sin(i * 2.4) * r * Math.sqrt((i + 1) / n), much: i % 3 ? 0.16 : 1 }));
const n = (v) => v.toFixed(2);

const [none, few, many] = [0, 6, 90].map((k) => at({ people: crowd(k, 25) }).crowd.gain);
check(none === 0 && few > 0.05 && few < many * 0.6 && many > 0.6 && many <= 1, `the more people, the louder their murmur: ${n(none)}, ${n(few)} for 6, ${n(many)} for 90`);
const far = [1, 5, 15, 40].map((d) => at({ fountains: [{ x: 0, z: -d }] }).fountain.gain);
check(far.every((g, i) => !i || g < far[i - 1]) && far[0] > 0.8 && far[3] === 0, `a fountain grows fainter with the distance: ${far.map(n).join(', ')} at 1, 5, 15 and 40 m`);
// Looking north (yaw 0), east (+x) is on the right; turned round, on the left.
const right = at({ carts: [{ x: 8, z: 0 }] }).cart.pan, left = at({ carts: [{ x: 8, z: 0 }], yaw: Math.PI }).cart.pan, ahead = at({ carts: [{ x: 0, z: -8 }] }).cart.pan;
check(right > 0.5 && left < -0.5 && Math.abs(ahead) < 0.01, `a cart is heard on the side it is on: ${n(right)} to the right, ${n(left)} once turned round, ${n(ahead)} ahead`);
const day = at(), night = at({ hour: 21 }), dawn = at({ hour: 6.4 });
check(day.birds.gain > 0.15 && dawn.birds.gain > day.birds.gain && night.birds.gain === 0 && night.crickets.gain > 0.2 && day.crickets.gain === 0, `birds by day (${n(dawn.birds.gain)} at sunrise, ${n(day.birds.gain)} at 10), crickets by night (${n(night.crickets.gain)} at 21)`);
const high = at({ up: 200, people: crowd(90, 25), fountains: [{ x: 1, z: 1 }] });
check(high.wind.gain > 0.4 && high.crowd.gain === 0 && high.fountain.gain === 0 && at().wind.gain < 0.1, `from high up only the wind: ${n(high.wind.gain)}, against ${n(at().wind.gain)} in the street`);
const all = at({ people: crowd(200, 20), carts: crowd(9, 6), beasts: crowd(20, 6), mills: crowd(4, 3), hammers: crowd(5, 4), games: crowd(5, 4), fountains: crowd(3, 2) });
check(LOOPS.every((l) => all[l] && all[l].gain >= 0 && all[l].gain <= 1 && Math.abs(all[l].pan) <= 1), 'nothing is louder than it can be, however much there is');

// ---- The recordings.
const dir = path.join(ROOT, 'public/data/city3d/sounds'), sources = fs.readFileSync(path.join(ROOT, 'public/data/city3d/SOURCES.md'), 'utf8');
const here = fs.existsSync(dir) ? fs.readdirSync(dir) : [], named = Object.values(SOUNDS).map((s) => s.file);
const lost = named.filter((f) => !here.includes(f)), extra = here.filter((f) => !named.includes(f)), unsaid = named.filter((f) => !sources.includes(f));
const size = here.reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0) / 1e6;
check(!lost.length && !extra.length && !unsaid.length && size < 4, `${named.length} recordings, ${size.toFixed(1)} MB, each with its source${[...lost.map((f) => `; missing: ${f}`), ...extra.map((f) => `; not used: ${f}`), ...unsaid.map((f) => `; no source: ${f}`)].join('')}`);

console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
