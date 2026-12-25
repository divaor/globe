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
const noWords = SUBJECTS.filter((s) => !(WORDS[s.id] ?? '').includes('|')).map((s) => s.id), extra = Object.keys(WORDS).filter((k) => !SUBJECTS.some((s) => s.id === k));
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
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
