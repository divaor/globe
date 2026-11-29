// Checks a Mundora add-on (a .json pack, a .zip with addon.json and its media, or a folder with addon.json) with the
// same rules as the app (src/addons/validate.ts), so a person or a model writing a pack sees every problem, with its
// place in the file, before sharing it. Exit code 0 when it would install, 1 when it would not.
// Usage: node scripts/addons/check.mjs <addon.json | pack.zip | folder> [--json]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [target, ...flags] = process.argv.slice(2);
if (!target) { console.error('Usage: node scripts/addons/check.mjs <addon.json | pack.zip | folder> [--json]'); process.exit(2); }
const { rolldown } = await import('rolldown');
const load = async (file) => {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
};
const V = await load('src/addons/validate.ts');
const Z = await load('src/addons/zip.ts');

let json, files = null;
const stat = fs.statSync(target);
if (stat.isDirectory()) {
  json = fs.readFileSync(path.join(target, 'addon.json'), 'utf8');
  files = new Set();
  const walk = (dir, rel) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r); else if (r !== 'addon.json') files.add(r); } };
  walk(target, '');
} else {
  const buf = fs.readFileSync(target);
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const entries = await Z.readZip(new Blob([buf]));
    let main = entries.find((f) => f.path === 'addon.json'), prefix = '';
    if (!main) { main = entries.find((f) => /^[^/]+\/addon\.json$/.test(f.path)); if (main) prefix = main.path.slice(0, -'addon.json'.length); }
    if (!main) { console.error('The zip has no addon.json at its top.'); process.exit(1); }
    json = await main.blob.text();
    files = new Set(entries.filter((f) => f !== main && f.path.startsWith(prefix)).map((f) => f.path.slice(prefix.length)));
  } else json = buf.toString('utf8');
}
let pack;
try { pack = JSON.parse(json.replace(/^﻿/, '')); } catch (e) { console.error(`Not valid JSON: ${e.message}`); process.exit(1); }
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
const countries = new Set(Object.keys(meta.countries ?? meta));
const r = V.checkPack(pack, { countries, ...(files ? { files } : {}) });
if (flags.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(r.ok ? 0 : 1); }
const name = typeof pack.name === 'string' ? pack.name : pack.name?.en ?? Object.values(pack.name ?? {})[0] ?? pack.id;
console.log(`${pack.icon ?? '🧩'} ${name} (${pack.id} v${pack.version})`);
console.log(Object.entries(r.counts).map(([k, v]) => `${v} ${k}`).join(' · ') || 'nothing');
for (const e of r.errors) console.log(`ERROR   ${e.path || '(pack)'}: ${e.msg}`);
for (const w of r.warnings) console.log(`warning ${w.path || '(pack)'}: ${w.msg}`);
console.log(r.ok ? `OK: it installs${r.warnings.length ? ` (${r.warnings.length} warning${r.warnings.length > 1 ? 's' : ''})` : ''}.` : `${r.errors.length} error${r.errors.length > 1 ? 's' : ''}: it would not install.`);
process.exit(r.ok ? 0 : 1);
