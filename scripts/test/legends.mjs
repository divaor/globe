// Checks Myths and legends (v0.103.0) with Node, on the real stories: every theme, everything that can lie behind a story and
// every shared idea has enough of them; "The same idea elsewhere" on a card (src/layers/legends-data.ts, kin) names other
// peoples' stories only, each once; the countries' cards file agrees with the stories; and the filter's choices are the
// words the data uses.
// Usage: node scripts/test/legends.mjs [--thin]   (--thin lists the ideas and themes with the fewest stories)
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/layers/legends-data.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const G = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const all = J('public/data/legends/legends.json').legends, homes = J('public/data/legends/countries.json');
const tally = (choices, of) => choices.map((c) => [c.value, all.filter((l) => of(l, c.value)).length]).sort((a, b) => a[1] - b[1]);

const themes = tally(G.LEGEND_KINDS, (l, v) => l.k === v), behind = tally(G.LEGEND_BEHIND, (l, v) => l.b === v), ideas = tally(G.LEGEND_MOTIFS, (l, v) => l.m.includes(v));
if (process.argv.includes('--thin')) for (const t of [themes, behind, ideas]) console.log(t.map(([v, n]) => `${v} ${n}`).join(', '));
check(all.length >= 250, `${all.length} stories, at home in ${Object.keys(homes.c).length} countries`);
check(themes[0][1] >= 8, `each theme has at least ${themes[0][1]} (${themes[0][0]})`);
// Few stories have a source that nobody can guess at, and the cards say so rather than fill a number.
check(behind[0][1] >= 5, `each answer to "What lies behind it" has at least ${behind[0][1]} (${behind[0][0]})`);
check(ideas[0][1] >= 3, `each shared idea has at least ${ideas[0][1]} (${ideas[0][0]})`);
// The card's "Open its story" (v0.104.0): each legend, story, step and item exists.
const bigCode = await (await rolldown({ input: path.join(ROOT, 'src/layers/legends-stories.ts'), platform: 'neutral', logLevel: 'silent' })).generate({ format: 'esm' });
const { LEGEND_STORIES } = await import(`data:text/javascript;base64,${Buffer.from(bigCode.output[0].code).toString('base64')}`);
const astray = [...LEGEND_STORIES].filter(([id, b]) => !all.some((l) => l.id === id) || !(J(`scripts/data/myths/${b.story}.json`).steps[b.step]?.places ?? []).some((p) => p.id === b.item));
check(!astray.length, `${LEGEND_STORIES.size} stories of the map open the big story that tells them${astray.length ? `, but not ${astray.map(([id, b]) => `${id} (${b.story} ${b.step} ${b.item})`).join(', ')}` : ''}`);
const known = (list) => new Set(list.map((c) => c.value));
const K = known(G.LEGEND_KINDS), B = known(G.LEGEND_BEHIND), M = known(G.LEGEND_MOTIFS);
const strange = all.filter((l) => !K.has(l.k) || !B.has(l.b) || l.m.some((m) => !M.has(m)) || (l.s && !G.SURE[l.s]));
check(!strange.length, `the filter knows every word the stories use${strange.length ? `: not in ${strange.map((l) => l.id).join(', ')}` : ''}`);

// The quiz Real, legend or a bit of both? (v0.105.0): ten claims with the three answers balanced, and no sacred story asked.
const quizCode = await (await rolldown({ input: path.join(ROOT, 'src/learn/claims.ts'), platform: 'neutral', logLevel: 'silent' })).generate({ format: 'esm' });
const { claimQs, VERDICTS } = await import(`data:text/javascript;base64,${Buffer.from(quizCode.output[0].code).toString('base64')}`);
const claims = J('public/data/legends/claims.json').claims;
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const runs = Array.from({ length: 200 }, () => claimQs(claims, 10, rnd));
const share = VERDICTS.map((v) => runs.map((r) => r.filter((c) => c.a === v).length));
check(claims.length >= 60 && runs.every((r) => r.length === 10 && new Set(r.map((c) => c.id)).size === 10) && share.every((s) => Math.min(...s) >= 3 && Math.max(...s) <= 4) && new Set(runs.flat().map((c) => c.id)).size === claims.length,
  `${claims.length} claims (${VERDICTS.map((v) => `${v} ${claims.filter((c) => c.a === v).length}`).join(', ')}): each quiz asks ten, 3 or 4 of each answer, and every claim comes up`);
check(claims.every((c) => (!c.st && !c.lg) || c.t?.[0]) && !claims.some((c) => all.find((l) => l.id === c.lg)?.sa), `${claims.filter((c) => c.t).length} claims link to the story that tells them; none is a sacred story`);

// The same idea elsewhere.
const bad = [], lonely = [];
for (const l of all) {
  const k = G.kin(l, all);
  if (k.length > 6 || new Set(k.map((x) => x.l.id)).size !== k.length || k.some((x) => x.l === l || !l.m.includes(x.idea) || !x.l.m.includes(x.idea) || x.l.c.some((c) => l.c.includes(c)))) bad.push(l.id);
  if (l.m.length && !k.length) lonely.push(l.id);
}
check(!bad.length, `"The same idea elsewhere" names other peoples' stories only, each once${bad.length ? `: wrong for ${bad.join(', ')}` : ''}`);
check(lonely.length <= all.length * 0.02, `${all.filter((l) => l.m.length).length} stories share an idea; ${lonely.length} of them find no other people that does${lonely.length ? ` (${lonely.join(', ')})` : ''}`);

// The folk creatures (v0.106.0): each sort has enough of them, each says what it looks like and how it was kept away or happy, and
// none is part of a living faith; "Others like it elsewhere" names the same sort at other peoples; the countries' file has them.
const beings = all.filter((l) => l.cr), sorts = G.CREATURE_KINDS.map((k) => [k.value, beings.filter((l) => l.cr === k.value).length]).sort((a, b) => a[1] - b[1]);
if (process.argv.includes('--thin')) console.log(sorts.map(([v, n]) => `${v} ${n}`).join(', '));
check(beings.length >= 180 && sorts[0][1] >= 5 && sorts.reduce((n, [, c]) => n + c, 0) === beings.length, `${beings.length} folk creatures at home in ${Object.keys(homes.f).length} countries, each sort with at least ${sorts[0][1]} (${sorts[0][0]})`);
const partial = beings.filter((l) => l.sa || !l.lo?.[0] || !l.lo[1] || !l.wa?.[0] || !l.wa[1]);
check(!partial.length, `each says what it looks like and how to keep it away or happy, and none is sacred${partial.length ? `: not ${partial.map((l) => l.id).join(', ')}` : ''}`);
const mixed = beings.filter((l) => { const k = G.kinCreatures(l, all); return k.length < 2 || k.length > 6 || new Set(k).size !== k.length || k.some((o) => o === l || o.cr !== l.cr || o.c.some((c) => l.c.includes(c))); });
check(!mixed.length, `"Others like it elsewhere" names the same sort of being among other peoples${mixed.length ? `: wrong for ${mixed.map((l) => l.id).join(', ')}` : ''}`);
const lost = Object.entries(homes.f).filter(([c, list]) => !list.length || list.some((i) => !all[i].cr || !all[i].c.includes(c)));
check(!lost.length && beings.every((l) => l.c.every((c) => homes.f[c]?.includes(all.indexOf(l)))), `the countries' cards list the creatures at home there (Japan: ${homes.f.JPN?.slice(0, 3).map((i) => homes.n[i][1]).join(', ')})`);

// The countries' cards.
const wrong = Object.entries(homes.c).filter(([c, list]) => !list.length || list.some((i) => !all[i].c.includes(c)));
check(homes.n.length === all.length && homes.n.every((n, i) => n.length === 6 && n[1] === all[i].n[0]) && !wrong.length, `the countries' cards list the stories at home there (Greece: ${homes.c.GRC?.slice(0, 3).map((i) => homes.n[i][1]).join(', ')})`);
// The year slider: something to see, and more with time.
const by = (y) => [all.filter((l) => l.y <= y).length, all.filter((l) => l.y > y && l.t != null && l.t <= y).length];
const steps = [-2000, -500, 500, 1500, 1900].map((y) => [y, ...by(y)]);
check(steps.every(([, w], i) => !i || w > steps[i - 1][1]) && steps[0][1] >= 2 && steps[3][2] >= 40, `at a past date, written down and told aloud: ${steps.map(([y, w, t]) => `${y}: ${w} + ${t}`).join('; ')}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
