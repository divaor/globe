// Checks Customs of the world (v0.95.0) with Node, on the real data: every subject has a level in nearly every country,
// other words to search it by and a colour for each answer; the answers read well; and a few well-known ones are right,
// so that a slip in a file shows. Usage: node scripts/test/customs.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const load = async (f) => {
  const bundle = await rolldown({ input: path.join(ROOT, f), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
};
const { SUBJECTS, THEMES, LEVELS } = await load('src/customs/subjects.ts'), { WORDS } = await load('src/customs/words.ts');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const { data } = J('public/data/customs/customs.json'), isos = Object.keys(data);
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

check(SUBJECTS.length === 34 && THEMES.length === 6 && THEMES.every((t) => SUBJECTS.some((s) => s.theme === t.id)), `${SUBJECTS.length} subjects in ${THEMES.length} themes`);
check(isos.length === 201, `${isos.length} countries`);
// Left out where no good source was found: few places say in writing what is done with toilet paper, hats or cousins.
const LEAST = { paper: 105, hat: 145, beach: 150, cousin: 120 }, least = (s) => LEAST[s] ?? 180;
const few = SUBJECTS.map((s) => [s.id, isos.filter((c) => data[c][s.id] != null).length]).filter(([id, n]) => n < least(id));
check(!few.length, `every subject has a level in at least 180 countries (${Object.entries(LEAST).map((x) => x.join(' ')).join(', ')})${few.length ? `: not ${few.map((x) => x.join(' ')).join(', ')}` : ''}`);
// The Vatican has hardly any everyday life of its own to describe
const FEWEST = { VAT: 19 }, thin = isos.filter((c) => Object.keys(data[c]).length < (FEWEST[c] ?? 20)), most = isos.filter((c) => Object.keys(data[c]).length >= 28).length;
check(!thin.length && most >= 160, `every country has at least 20 of the 34, and ${most} have 28 or more${thin.length ? `: not ${thin.join(' ')}` : ''}`);
const noWords = SUBJECTS.filter((s) => !(WORDS[s.id] ?? '').includes('|')).map((s) => s.id),
  extra = Object.keys(WORDS).filter((k) => k !== 'me' && k !== 'past' && !SUBJECTS.some((s) => s.id === k)); // 'me': What's normal to me; 'past': Customs of the past
check(!noWords.length && !extra.length, `other words to search every subject by${noWords.length + extra.length ? `: ${[...noWords, ...extra].join(', ')}` : ''}`);
const odd = isos.flatMap((c) => SUBJECTS.filter((s) => { const a = data[c][s.id]; return a != null && (s.choices ? !Array.isArray(a) || a.some((k) => !s.choices[k]) : !LEVELS[a[0]]); }).map((s) => `${c} ${s.id}`));
check(!odd.length, `every answer is one the app can show${odd.length ? `: not ${odd.slice(0, 5).join(', ')}` : ''}`);
// One level is not enough for the map to say anything.
const flat = SUBJECTS.filter((s) => new Set(isos.map((c) => data[c][s.id]).filter(Boolean).map((a) => a[0])).size < 2).map((s) => s.id);
check(!flat.length, `every subject differs between countries${flat.length ? `: not ${flat.join(', ')}` : ''}`);

// Well-known answers, by the first letter of the level.
const KNOWN = {
  shoes: { JPN: 'f', KOR: 'f', SWE: 'f' }, hand: { IND: 'u', ETH: 'u' }, alcohol: { KWT: 'x', IRN: 'x', DEU: 'u' }, pork: { DEU: 'u', SAU: 'x' }, tip: { USA: 'u', JPN: 'f' },
  hair: { IRN: 'x', AFG: 'x', BRA: 'u' }, veil: { FRA: 'x', AFG: 'u' }, polygamy: { FRA: 'x', SEN: 'u' }, divorce: { PHL: 'x', VAT: 'x', SWE: 'u' }, gay: { NLD: 'u', ARG: 'u', THA: 'u', UGA: 'x', IRN: 'x' },
  gender: { DEU: 'u', ARG: 'u', HUN: 'f' }, smack: { SWE: 'x' }, faith: { SAU: 'x', NLD: 'u' }, ruler: { THA: 'x', PRK: 'x' }, cannabis: { CAN: 'u', URY: 'u', SGP: 'x', JPN: 'x' },
  gun: { USA: 'u', CHE: 'u', FIN: 'u', YEM: 'u', DEU: 'a', JPN: 'f', GBR: 'f', PLW: 'x', SGP: 'x', NGA: 'x', MNG: 'f', SOM: 'a' },
};
const wrong = Object.entries(KNOWN).flatMap(([s, list]) => Object.entries(list).filter(([c, v]) => data[c]?.[s]?.[0] !== v).map(([c, v]) => `${s} ${c}: ${data[c]?.[s] ?? 'none'}, not ${v}`));
check(!wrong.length, `the best-known answers${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
const GREET = { JPN: 'bow', IND: 'palms', THA: 'palms', DEU: 'shake', GBR: 'shake' }, g = Object.entries(GREET).filter(([c, k]) => data[c]?.greeting?.[0] !== k).map(([c]) => c);
check(!g.length, `the best-known greetings${g.length ? `: not ${g.join(' ')}` : ''}`);
// What's normal to me (v0.96.0): the comparison, first on made-up answers, then on the real ones.
const { compare, compareOne, mineOf, lived } = await load('src/customs/compare.ts'), sub = (id) => SUBJECTS.find((s) => s.id === id);
const one = (mine, there, id = 'alcohol') => { const r = compareOne(sub(id), mine, there); return `${r.kind}${r.soft ? ' soft' : ''} ${r.gap}`; };
const cases = [['u', 'u', 'same 0'], ['u', 'a', 'same 1'], ['u', 'x', 'law 3'], ['a', 'x~', 'law 2'], ['u', 'xu', 'law soft 3'], ['u', 'f', 'stop 2'], ['f', 'u~', 'meet 2'], ['f', 'x', 'same 1'], ['x', 'xu', 'meet 3'], ['f', 'xa', 'meet 1'], ['xu', 'xu', 'same 0'], ['xu', 'x', 'law 3'], ['xu', 'u', 'same 0'], ['xa', 'xu', 'same 1']];
const off = cases.filter(([m, t, k]) => one(m, t) !== k).map(([m, t, k]) => `${m} and ${t}: ${one(m, t)}, not ${k}`);
// Since v0.99.1 every country's note on guns says something about its law, with its source, not only how many there are.
const arms = JSON.parse(fs.readFileSync(new URL('../data/customs/laws/arms.json', import.meta.url), 'utf8')).subjects.gun;
const bare = Object.entries(arms).filter(([, d]) => /^(Fewer than one gun|About one gun|(About|Roughly) \d+ guns)/.test(d.note?.en ?? 'About 1 guns') && d.s.length < 2 || !d.note?.es).map(([c]) => c);
check(Object.keys(arms).length === 199 && !bare.length, `the law on guns in 199 countries${bare.length ? `, only a number in ${bare.join(' ')}` : ''}`);
// Owning a gun is normal to you only where many do: from Germany it is what surprises in the United States, and no risk in Singapore.
const guns = [['u', 'x', 'law 3'], ['a', 'x', 'same 2'], ['a', 'u~', 'meet 1'], ['f', 'u', 'meet 2'], ['u', 'a', 'same 1'], ['u', 'f', 'stop 2'], ['f', 'a', 'same 1']].filter(([m, t, k]) => one(m, t, 'gun') !== k).map(([m, t, k]) => `${m} and ${t}: ${one(m, t, 'gun')}, not ${k}`);
check(!guns.length, `owning a gun, you and there${guns.length ? `: ${guns.join('; ')}` : ''}`);
check(!off.length, `you and there, ${cases.length} pairs of levels${off.length ? `: ${off.join('; ')}` : ''}`);
const gr = [one(['shake', 'kiss'], ['shake'], 'greeting'), one(['shake'], ['kiss', 'shake'], 'greeting'), one(['shake'], ['bow'], 'greeting')].join(', ');
check(gr === 'same 0, way 1, way 2', `greetings: ${gr}`);
check(lived('xu~') === 'u' && lived('xa') === 'a' && lived('x~') === 'x' && lived('f~') === 'f', 'what people do, whatever the law says');
const own = mineOf({ alcohol: 'u', shoes: 'f~', young: 'xu~', greeting: ['shake'] }, { alcohol: 'f' });
check(own.young === 'xu', 'what is common at home against the law is not taken as allowed');
check(own.alcohol === 'f' && own.shoes === 'f' && own.greeting[0] === 'shake', 'an answer of your own takes the place of your country’s');
const sums = isos.flatMap((a) => ['MEX', 'JPN', 'EGY'].filter((h) => h !== a).map((h) => { const c = compare(mineOf(data[h]), data[a]); return c.rows.length === c.law.length + c.stop.length + c.meet.length + c.way.length + c.same.length && c.fit.reduce((n, f) => n + f.of, 0) === c.rows.length && c.fit.reduce((n, f) => n + f.same, 0) === c.same.length; }));
check(sums.every(Boolean), 'every subject is counted once, and the themes add up');
const self = isos.filter((c) => { const x = compare(mineOf(data[c]), data[c]); return x.stop.length || x.meet.length || x.way.length || x.law.length; });
check(!self.length, `home is like home${self.length ? `: not ${self.slice(0, 8).join(' ')}` : ''}`);
// Close and far: neighbours come before the other side of the world.
const share = (h, c) => { const x = compare(mineOf(data[h]), data[c]); return x.same.length / x.rows.length; };
const near = [['MEX', 'COL', 'SAU'], ['IND', 'NPL', 'NLD'], ['SWE', 'NOR', 'YEM'], ['SAU', 'KWT', 'DEU'], ['JPN', 'KOR', 'NGA']].filter(([h, a, b]) => !(share(h, a) > share(h, b))).map((x) => x.join(' '));
check(!near.length, `the closest are close${near.length ? `: not ${near.join(', ')}` : ''}`);
// Customs of the past (v0.97.0): the cultures and their ranks, on the real data, and the draw.
const { drawRole, THEN_SUBJECTS, TODAY } = await load('src/customs/past-rules.ts'), past = J('public/data/customs/past.json'), pages = past.map((c) => [c, J(`public/data/customs/past/${c.id}.json`)]);
const AREAS = ['near-east', 'mediterranean', 'europe', 'africa', 'south-asia', 'east-asia', 'americas', 'oceania'];
check(past.length === 69 && AREAS.every((a) => past.filter((c) => c.r === a).length >= 4), `${past.length} cultures of the past: ${AREAS.map((a) => `${a} ${past.filter((c) => c.r === a).length}`).join(', ')}`);
const sumsOff = pages.filter(([, p]) => p.roles.reduce((n, r) => n + r.per, 0) !== 1000 || p.roles.length < 6 || p.roles.some((r) => !r.life[0] || !r.her[0] || !r.life[1] || !r.her[1])).map(([c]) => c.id);
check(!sumsOff.length, `every culture's ranks add up to 1,000, each with its life${sumsOff.length ? `: not ${sumsOff.join(', ')}` : ''}`);
const you = pages.flatMap(([c, p]) => p.roles.filter((r) => !/\byou(r|rs)?\b/i.test(r.life[0])).map((r) => `${c.id} ${r.id}`));
check(you.length <= 4, `the lives speak to the reader${you.length > 4 ? `: not ${you.slice(0, 8).join(', ')} (${you.length})` : ''}`);
const R = [{ id: 'a', per: 1 }, { id: 'b', per: 899 }, { id: 'c', per: 100 }], n = { a: 0, b: 0, c: 0 };
for (let i = 0; i < 1000; i++) n[drawRole(R, i / 1000).id]++;
check(n.a === 1 && n.b === 899 && n.c === 100 && drawRole(R, 1).id === 'c', `a life by the odds: ${Object.values(n).join(', ')} of 1,000`);
const only = pages.flatMap(([c, p]) => p.roles.filter((r) => r.only).map((r) => `${c.id} ${r.id} ${r.only}`));
check(only.length === 7 && pages.every(([, p]) => ['woman', 'man'].every((s) => p.roles.filter((r) => !r.only || r.only === s).length >= 5)), `ranks of one sex only: ${only.join(', ')}`);
const was = { athens: { slavery: 'u' }, sparta: { slavery: 'u' }, aztec: { sacrifice: 'u' }, 'us-south': { slavery: 'u' }, 'victorian-britain': { slavery: 'x' } };
const notSo = Object.entries(was).flatMap(([id, o]) => Object.entries(o).filter(([s, l]) => past.find((c) => c.id === id)?.v[s]?.[0] !== l).map(([s, l]) => `${id} ${s}: ${past.find((c) => c.id === id)?.v[s] ?? 'none'}, not ${l}`));
check(!notSo.length, `the best-known of the past${notSo.length ? `: ${notSo.join('; ')}` : ''}`);
const then = past.map((c) => compare({ ...TODAY, ...mineOf(data.MEX) }, c.v, THEN_SUBJECTS)), short = past.filter((c, i) => then[i].rows.length < 18).map((c) => c.id);
check(then.every((c) => c.rows.length === c.law.length + c.stop.length + c.meet.length + c.way.length + c.same.length) && short.length <= 2, `someone from Mexico can be compared with all but ${short.join(' and ')}, of which little is known`);
// The two quizzes (v0.98.0): four options, one of them right by the data and the others clearly not, and the same questions
// from the same seed.
const { whereQs, whoseQs, askable, NOT_ASKED } = await load('src/customs/quiz.ts');
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), a | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const ids = SUBJECTS.map((s) => s.id), everywhere = () => true;
const rounds = Array.from({ length: 60 }, (_, i) => whereQs(data, ids, 10, seeded(i + 1), everywhere));
const isSo = (q, k) => { const v = data[k][q.subject]; return q.ask === 'greet' ? v[0] === q.way : v === (q.ask === 'law' ? 'x' : 'u'); };
const clearlyNot = (q, k) => { const v = data[k][q.subject]; return q.ask === 'greet' ? !v.includes(q.way) : (q.ask === 'law' ? ['u', 'a'] : ['f', 'x']).includes(v); };
const qs = rounds.flat(), badQ = qs.filter((q) => new Set(q.options).size !== 4 || !q.options.includes(q.answer) || !isSo(q, q.answer) || q.options.some((k) => k !== q.answer && !clearlyNot(q, k)) || NOT_ASKED.includes(q.subject));
check(rounds.every((r) => r.length === 10) && !badQ.length, `Usual here, forbidden there: ${qs.length} questions on ${new Set(qs.map((q) => q.subject)).size} subjects, ${['usual', 'law', 'greet'].map((a) => `${qs.filter((q) => q.ask === a).length} ${a}`).join(', ')}${badQ.length ? `; wrong: ${JSON.stringify(badQ[0])}` : ''}`);
const lines = pages.flatMap(([c, p]) => p.surprise.filter((x) => askable(c, x)).map((line) => ({ c: c.id, line })));
if (process.argv.includes('--quiz')) console.log(lines.map((x) => `${x.c}: ${x.line[0]}`).join('\n'));
const whose = Array.from({ length: 60 }, (_, i) => whoseQs(past, lines, 10, seeded(i + 1)));
const badW = whose.flat().filter((q) => new Set(q.options).size !== 4 || !q.options.includes(q.c) || (q.options.includes('lakota') && q.options.includes('zulu') && ['lakota', 'zulu', 'mapuche'].includes(q.c)));
check(whose.every((r) => r.length === 10 && new Set(r.map((q) => q.c)).size === 10) && !badW.length && lines.length > 150 && new Set(lines.map((x) => x.c)).size > 60, `Whose custom was this?: ${lines.length} customs of ${new Set(lines.map((x) => x.c)).size} peoples can be asked`);
check(JSON.stringify(whereQs(data, ids, 10, seeded(7), everywhere)) === JSON.stringify(rounds[6]) && JSON.stringify(whoseQs(past, lines, 10, seeded(7))) === JSON.stringify(whose[6]), 'the same questions from the same seed');
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
