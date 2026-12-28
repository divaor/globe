// Checks Languages through time with Node, on the real data: the quiz "Where did this word come from?" (src/learn/wordtrip.ts)
// asks fair questions: four different languages, the right one among them, no relative of the lender or of the one who took
// the word; "Who says it like this?" only about a form one language alone has; and ten questions tell of ten meetings.
// Usage: node scripts/test/tongues.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const { output } = await (await rolldown({ input: path.join(ROOT, 'src/learn/wordtrip.ts'), platform: 'neutral', logLevel: 'silent' })).generate({ format: 'esm' });
const W = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const { beyond, trips } = J('public/data/tongues/trips.json'), gifts = J('public/data/tongues/gifts.json'), src = J('scripts/data/tongues/langs.json');
const branch = new Map(src.langs.map((l) => [l.id, l.branch])), roll = new Map(src.dialects.map((d) => [d.id, d.of])), own = new Set([...src.branches.map((b) => b.id), ...Object.keys(beyond)]);
const kin = (c) => (own.has(c) ? c : branch.get(roll.get(c) ?? c) ?? 'old');
// Always the same "chance", so that a failure can be seen again.
let seed = 7; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const all = [], bad = [];
let short = 0;
for (let i = 0; i < 400; i++) {
  const qs = W.wordQs(gifts, trips, 10, rand, kin);
  if (qs.length !== 10) short++;
  const met = qs.map((q) => (q.ask === 'lent' ? `${q.answer}>${q.to}` : q.trip));
  if (new Set(met).size !== met.length) bad.push(`twice: ${met.join(' ')}`);
  for (const q of qs) {
    all.push(q);
    if (q.options.length !== 4 || new Set(q.options).size !== 4 || !q.options.includes(q.answer)) bad.push(`${q.w}: ${q.options}`);
    if (q.ask === 'lent' && q.options.some((o) => o !== q.answer && (kin(o) === kin(q.answer) || kin(o) === kin(q.to)))) bad.push(`${q.w}: a relative among ${q.options} (${q.answer} > ${q.to})`);
    if (q.ask === 'says') { const t = trips.find((x) => x.id === q.trip); if (t.stops.some((s) => s.lang !== q.answer && s.w === q.w)) bad.push(`${q.w}: said by two`); }
  }
}
check(!short, `each round has ten questions${short ? ` (${short} of 400 don't)` : ''}`);
check(!bad.length, `4,000 questions are fair${bad.length ? `: ${[...new Set(bad)].slice(0, 5).join(' | ')}` : ''}`);
const lent = new Set(all.filter((q) => q.ask === 'lent').map((q) => `${q.answer}>${q.to}`)), says = new Set(all.filter((q) => q.ask === 'says').map((q) => q.trip));
check(lent.size > gifts.length * 0.95 && says.size > 12, `they tell of ${lent.size} of the ${gifts.length} pairs and ${says.size} old words`);
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
