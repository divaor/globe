// Checks every recording the pack uses on Wikimedia Commons and keeps what it finds in data/recordings.json: whether
// the file still exists, who made it (the performer) and its licence, and its length. The build credits each sound
// from this file and leaves out files that are gone or not free. Run it again before a release (it only asks for the
// files it does not know yet, unless --all), from a network that is not rate-limited by Wikimedia.
// Usage: node addons/classical-music/tools/recordings.mjs [--all]
//    or, outside the repository (Node 18+, nothing to install): node recordings.mjs --files files.json --out recordings.json
//    (--export <folder> writes that standalone kit: this script, files.json and a README)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, '../data');
const argv = process.argv.slice(2);
const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const OUT = path.resolve(opt('--out') ?? path.join(DATA, 'recordings.json'));
const UA = 'MundoraClassicalPack/1.0 (recordings check; run by hand)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

// The files: every work's audio (or the list given).
const files = new Set();
if (opt('--files')) for (const f of JSON.parse(fs.readFileSync(opt('--files'), 'utf8'))) files.add(f);
else for (const f of fs.readdirSync(path.join(DATA, 'works')).filter((x) => x.endsWith('.json'))) {
  for (const w of JSON.parse(fs.readFileSync(path.join(DATA, 'works', f), 'utf8'))) for (const a of w.audio ?? []) if (a?.file) files.add(a.file.trim());
}
// The standalone kit: this script, the list of files and how to run it, for a computer without the repository.
if (opt('--export')) {
  const dir = path.resolve(opt('--export'));
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(fileURLToPath(import.meta.url), path.join(dir, 'recordings.mjs'));
  fs.writeFileSync(path.join(dir, 'files.json'), JSON.stringify([...files].sort(), null, 0).replace(/","/g, '",\n"'));
  fs.writeFileSync(path.join(dir, 'README.txt'), [
    'Checking the classical-music pack\'s recordings on Wikimedia Commons',
    '',
    `files.json lists the ${files.size} recordings the pack uses. For each one, recordings.mjs asks Commons whether the file`,
    'still exists, who performed it, its licence and its length, 50 files per request, politely (it waits when asked to).',
    '',
    '1. Install Node.js 18 or later (https://nodejs.org) if you do not have it.',
    '2. In this folder, run:   node recordings.mjs --files files.json --out recordings.json',
    '   It takes a few minutes (about 60 requests). If it stops, run it again: it goes on where it was.',
    '3. Send recordings.json back (or copy it to addons/classical-music/data/recordings.json in the repository and run',
    '   node addons/classical-music/build.mjs --release   and   node addons/classical-music/build.mjs --compat-0.58 --release).',
    '',
    'The build then credits every sound with its performer and licence, leaves out files that are gone or not free,',
    'and leaves out recordings shorter than 12 seconds as clips.',
  ].join('\n') + '\n');
  console.log(`kit written to ${dir} (${files.size} files)`);
  process.exit(0);
}
const known = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const todo = [...files].filter((f) => process.argv.includes('--all') || !known[f]);
console.log(`${files.size} files, ${todo.length} to check`);

async function ask(titles) {
  const body = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|extmetadata',
    iiextmetadatafilter: 'LicenseShortName|Artist|ObjectName', titles: titles.map((t) => `File:${t}`).join('|') });
  for (let i = 0; ; i++) {
    const res = await fetch('https://commons.wikimedia.org/w/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (res.ok) return res.json();
    const wait = Math.min(600, Number(res.headers.get('retry-after')) || 30 * (i + 1));
    console.log(`  ${res.status}: waiting ${wait} s`);
    if (i > 30) throw new Error('Commons keeps refusing; try later.');
    await sleep(wait * 1000);
  }
}
for (let i = 0; i < todo.length; i += 50) {
  const batch = todo.slice(i, i + 50);
  const r = await ask(batch);
  const norm = new Map((r.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const p of r.query?.pages ?? []) {
    const name = (norm.get(p.title) ?? p.title).replace(/^File:/, '');
    const ii = p.imageinfo?.[0];
    if (!ii) { known[name] = { missing: true }; continue; }
    const em = ii.extmetadata ?? {};
    known[name] = { license: strip(em.LicenseShortName?.value), artist: strip(em.Artist?.value).slice(0, 300), object: strip(em.ObjectName?.value).slice(0, 200), duration: ii.duration ?? null, size: ii.size ?? null };
  }
  fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 0).replace(/},"/g, '},\n"'));
  console.log(`${Math.min(i + 50, todo.length)}/${todo.length}`);
  await sleep(1500);
}
const vals = Object.values(known);
console.log(`done: ${vals.filter((v) => !v.missing).length} found, ${vals.filter((v) => v.missing).length} gone`);
