// Checks Fairy and folk tales (v0.107.0) with Node, on the real tales: every kind and every shared idea has some; the versions
// go by year, and a line only joins one to an earlier one; "The same idea in other tales" names other peoples' tales, each
// once; the countries' cards file agrees with the tales; the stories of Time travel that tell them exist; and at a past date
// there is something to see, and more with time.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const load = async (p) => { const b = await rolldown({ input: path.join(ROOT, p), platform: 'neutral', logLevel: 'silent' }); return import(`data:text/javascript;base64,${Buffer.from((await b.generate({ format: 'esm' })).output[0].code).toString('base64')}`); };
const G = await load('src/layers/tales-data.ts'), { TALE_STORIES } = await load('src/layers/tales-stories.ts');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const all = J('public/data/tales/tales.json').tales, homes = J('public/data/tales/countries.json');
const tally = (choices, of) => choices.map((c) => [c.value, all.filter((t) => of(t, c.value)).length]).sort((a, b) => a[1] - b[1]);
const kinds = tally(G.TALE_KINDS, (t, v) => t.k === v), ideas = tally(G.TALE_IDEAS, (t, v) => t.m.includes(v));
if (process.argv.includes('--thin')) for (const t of [kinds, ideas]) console.log(t.map(([v, n]) => `${v} ${n}`).join(', '));
check(all.length >= 80, `${all.length} tales, at home in ${Object.keys(homes.c).length} countries, with ${all.reduce((n, t) => n + t.v.length, 0)} versions`);
check(kinds[0][1] >= 4 && ideas[0][1] >= 2, `each kind has at least ${kinds[0][1]} (${kinds[0][0]}), each shared idea at least ${ideas[0][1]} (${ideas[0][0]})`);
const K = new Set(G.TALE_KINDS.map((c) => c.value)), M = new Set(G.TALE_IDEAS.map((c) => c.value));
const strange = all.filter((t) => !K.has(t.k) || t.m.some((m) => !M.has(m)));
check(!strange.length, `the filter knows every word the tales use${strange.length ? `: not in ${strange.map((t) => t.id).join(', ')}` : ''}`);
const wrong = all.filter((t) => t.y !== t.v[0].y || (t.t != null && t.t >= t.y) || t.v.some((v, i) => (i && v.y < t.v[i - 1].y) || (v.f != null && (v.f >= i || !['known', 'maybe'].includes(v.s))) || (v.f == null && v.s != null)));
const lines = all.flatMap((t) => t.v.filter((v) => v.f != null));
check(!wrong.length && lines.length >= 60, `the versions go by year; ${lines.filter((v) => v.s === 'known').length} are known to come from an earlier one and ${lines.filter((v) => v.s === 'maybe').length} perhaps${wrong.length ? `; wrong: ${wrong.map((t) => t.id).join(', ')}` : ''}`);
const bad = [], lonely = [];
for (const t of all) {
  const k = G.kinTales(t, all);
  if (k.length > 6 || new Set(k.map((x) => x.t.id)).size !== k.length || k.some((x) => x.t === t || !t.m.includes(x.idea) || !x.t.m.includes(x.idea) || x.t.c.some((c) => t.c.includes(c)))) bad.push(t.id);
  if (t.m.length && !k.length) lonely.push(t.id);
}
check(!bad.length && lonely.length <= all.length * 0.05, `"The same idea in other tales" names other peoples' tales, each once; ${lonely.length} find none${lonely.length ? ` (${lonely.join(', ')})` : ''}${bad.length ? `; wrong for ${bad.join(', ')}` : ''}`);
const lost = Object.entries(homes.c).filter(([c, list]) => !list.length || list.some((i) => !all[i].c.includes(c)));
check(homes.n.length === all.length && homes.n.every((n, i) => n.length === 6 && n[1] === all[i].n[0]) && !lost.length, `the countries' cards list the tales at home there (Japan: ${homes.c.JPN?.slice(0, 3).map((i) => homes.n[i][1]).join(', ')})`);
const astray = Object.entries(TALE_STORIES).filter(([id, [dir, story, step, item]]) => !all.some((t) => t.id === id) || !(J(`scripts/data/${dir}/${story}.json`).steps[step]?.places ?? []).some((p) => p.id === item));
check(!astray.length, `${Object.keys(TALE_STORIES).length} tales open the story that tells them${astray.length ? `, but not ${astray.map(([id]) => id).join(', ')}` : ''}`);
const steps = [-500, 1000, 1650, 1850, 1950].map((y) => [y, all.filter((t) => t.y <= y).length, all.filter((t) => t.y > y && t.t != null && t.t <= y).length]);
check(steps.every(([, w], i) => !i || w > steps[i - 1][1]) && steps[0][1] >= 2, `at a past date, written down and told aloud: ${steps.map(([y, w, t]) => `${y}: ${w} + ${t}`).join('; ')}`);
check(G.TALE_AGES.every((a) => all.some((t) => G.ageOf(t.y) === a)), `every age of the ring has tales (${G.TALE_AGES.map((a) => all.filter((t) => G.ageOf(t.y) === a).length).join(', ')})`);

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
