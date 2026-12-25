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

check(SUBJECTS.length === 33 && THEMES.length === 6 && THEMES.every((t) => SUBJECTS.some((s) => s.theme === t.id)), `${SUBJECTS.length} subjects in ${THEMES.length} themes`);
check(isos.length === 201, `${isos.length} countries`);
// Left out where no good source was found: few places say in writing what is done with toilet paper, hats or cousins.
const LEAST = { paper: 105, hat: 145, beach: 150, cousin: 120 }, least = (s) => LEAST[s] ?? 180;
const few = SUBJECTS.map((s) => [s.id, isos.filter((c) => data[c][s.id] != null).length]).filter(([id, n]) => n < least(id));
check(!few.length, `every subject has a level in at least 180 countries (${Object.entries(LEAST).map((x) => x.join(' ')).join(', ')})${few.length ? `: not ${few.map((x) => x.join(' ')).join(', ')}` : ''}`);
// The Vatican has hardly any everyday life of its own to describe
const FEWEST = { VAT: 19 }, thin = isos.filter((c) => Object.keys(data[c]).length < (FEWEST[c] ?? 20)), most = isos.filter((c) => Object.keys(data[c]).length >= 28).length;
check(!thin.length && most >= 160, `every country has at least 20 of the 33, and ${most} have 28 or more${thin.length ? `: not ${thin.join(' ')}` : ''}`);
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
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
