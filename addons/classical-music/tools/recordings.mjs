// Checks every recording the pack uses on Wikimedia Commons and keeps what it finds in data/recordings.json: whether
// the file still exists, who made it (the performer) and its licence, and its length. The build credits each sound
// from this file and leaves out files that are gone or not free. Run it again before a release (it only asks for the
// files it does not know yet, unless --all), from a network that is not rate-limited by Wikimedia.
// Usage: node addons/classical-music/tools/recordings.mjs [--all]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, '../data');
const OUT = path.join(DATA, 'recordings.json');
const UA = 'MundoraClassicalPack/1.0 (recordings check; run by hand)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

// The files: every work's audio.
const files = new Set();
for (const f of fs.readdirSync(path.join(DATA, 'works')).filter((x) => x.endsWith('.json'))) {
  for (const w of JSON.parse(fs.readFileSync(path.join(DATA, 'works', f), 'utf8'))) for (const a of w.audio ?? []) if (a?.file) files.add(a.file.trim());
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
