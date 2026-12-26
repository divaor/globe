// Builds the add-on kit: everything needed to write a Mundora add-on without the Mundora code, for people and for AI
// assistants. Into <folder> (default dist/mundora-addon-kit/) and a zip beside it:
// - START-HERE.md, ADDONS.md (the guide), ADDONS-IDS.md (every id), addon.schema.json;
// - mundora-check.mjs: the app's checker (src/addons/validate.ts) as one file that runs with Node 20+, nothing to install;
// - sample/: the sample pack (Voyager's Golden Record);
// - verified-recordings.json: the recordings Mundora's own collections play (Wikimedia Commons, free licences).
// Usage: node scripts/addons/kit.mjs [folder]
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/mundora-addon-kit'));
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'sample'), { recursive: true });

// The checker: an entry that holds the country codes and the CLI, bundled with the validator and the zip reader.
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
const countries = Object.keys(meta.countries ?? meta).sort();
const tmp = fs.mkdtempSync(path.join(ROOT, 'node_modules/.kit-'));
const entry = path.join(tmp, 'entry.ts');
fs.writeFileSync(entry, `import fs from 'node:fs';
import path from 'node:path';
import { checkPack } from ${JSON.stringify(path.join(ROOT, 'src/addons/validate.ts'))};
import { readZip } from ${JSON.stringify(path.join(ROOT, 'src/addons/zip.ts'))};
const COUNTRIES = ${JSON.stringify(countries)};
const [target, ...flags] = process.argv.slice(2);
if (!target) { console.error('Usage: node mundora-check.mjs <addon.json | pack.zip | folder> [--json]'); process.exit(2); }
let json: string, files: Set<string> | null = null;
if (fs.statSync(target).isDirectory()) {
  json = fs.readFileSync(path.join(target, 'addon.json'), 'utf8');
  files = new Set();
  const walk = (dir: string, rel: string) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r); else if (r !== 'addon.json') files!.add(r); } };
  walk(target, '');
} else {
  const buf = fs.readFileSync(target);
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const entries = await readZip(new Blob([buf]));
    let main = entries.find((f) => f.path === 'addon.json'), prefix = '';
    if (!main) { main = entries.find((f) => /^[^/]+\\/addon\\.json$/.test(f.path)); if (main) prefix = main.path.slice(0, -'addon.json'.length); }
    if (!main) { console.error('The zip has no addon.json at its top.'); process.exit(1); }
    json = await main.blob.text();
    files = new Set(entries.filter((f) => f !== main && f.path.startsWith(prefix)).map((f) => f.path.slice(prefix.length)));
  } else json = buf.toString('utf8');
}
let pack: any;
try { pack = JSON.parse(json.replace(/^\\uFEFF/, '')); } catch (e) { console.error('Not valid JSON: ' + (e as Error).message); process.exit(1); }
const r = checkPack(pack, { countries: new Set(COUNTRIES), ...(files ? { files } : {}) });
if (flags.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(r.ok ? 0 : 1); }
const name = typeof pack.name === 'string' ? pack.name : pack.name?.en ?? Object.values(pack.name ?? {})[0] ?? pack.id;
console.log((pack.icon ?? '🧩') + ' ' + name + ' (' + pack.id + ' v' + pack.version + ')');
console.log(Object.entries(r.counts).map(([k, v]) => v + ' ' + k).join(' · ') || 'nothing');
for (const e of r.errors) console.log('ERROR   ' + (e.path || '(pack)') + ': ' + e.msg);
for (const w of r.warnings) console.log('warning ' + (w.path || '(pack)') + ': ' + w.msg);
console.log(r.ok ? 'OK: it installs' + (r.warnings.length ? ' (' + r.warnings.length + ' warning' + (r.warnings.length > 1 ? 's' : '') + ')' : '') + '.' : r.errors.length + ' error' + (r.errors.length > 1 ? 's' : '') + ': it would not install.');
process.exit(r.ok ? 0 : 1);
`);
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
fs.writeFileSync(path.join(OUT, 'mundora-check.mjs'), `// Mundora add-on checker (v${version}), standalone: node mundora-check.mjs <addon.json | pack.zip | folder> [--json]\n${output[0].code}`);
fs.rmSync(tmp, { recursive: true, force: true });

// The guide, the ids, the schema (the guide's "scripts/addons/check.mjs" is this kit's mundora-check.mjs).
for (const f of ['ADDONS.md', 'ADDONS-IDS.md', 'addon.schema.json']) fs.copyFileSync(path.join(ROOT, 'docs', f), path.join(OUT, f));
// The sample pack.
const S = path.join(ROOT, 'scripts/addons/sample');
fs.cpSync(S, path.join(OUT, 'sample'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'public/data/addons/sample.zip'), path.join(OUT, 'sample/mundora-sample.zip'));

// The recordings the app's own collections play: items with a sound from Wikimedia Commons, with their credit.
const recs = [];
const seen = new Set();
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name === 'items.json') read(p); } };
const read = (p) => {
  let d; try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return; }
  const list = Array.isArray(d) ? d : Array.isArray(d.items) ? d.items : Object.values(d).find(Array.isArray) ?? [];
  const collection = path.basename(path.dirname(p));
  for (const it of list) {
    const a = it?.audio;
    if (!a?.src || !/wikimedia/.test(a.src) || !a.license || seen.has(a.src)) continue;
    seen.add(a.src);
    recs.push({ collection, name: it.name, ...(it.date ? { date: it.date } : {}), ...(it.type ? { type: it.type } : {}), ...(it.at ? { at: it.at } : {}),
      audio: { src: a.src, start: a.start ?? 0, end: a.end ?? 0, by: typeof a.by === 'string' ? a.by : a.by?.en ?? '', license: a.license, ...(a.page ? { page: a.page } : {}) } });
  }
};
walk(path.join(ROOT, 'public/data'));
fs.writeFileSync(path.join(OUT, 'verified-recordings.json'), JSON.stringify({ about: 'Recordings already used by Mundora (checked: the files exist and their licences are free). Use audio.src as an https media src, with its by and license, and start/end (at most 30 s is a good clip). The name is what the app\'s item is; check that a recording is the piece you mean before using it.', count: recs.length, recordings: recs }, null, 1));

fs.writeFileSync(path.join(OUT, 'START-HERE.md'), `# Mundora add-on kit (v${version})

Everything needed to write a Mundora add-on, without the Mundora code.

| file | what |
|---|---|
| \`ADDONS.md\` | **The guide.** Every field, with examples. Start with §2 "For AI assistants" and §22 "Planning a big pack". |
| \`ADDONS-IDS.md\` | Every id a pack can use: worlds, landing sites, named places on other worlds, countries (alpha-3), Mundora's filters, constellations, named stars, deep-sky objects, the galaxy. |
| \`addon.schema.json\` | The format as a JSON Schema (draft 2020-12). |
| \`mundora-check.mjs\` | **The checker**, the same rules as the app: \`node mundora-check.mjs addon.json\` (or a \`.zip\`, or a folder with \`addon.json\`). Node 20 or later, nothing to install. Add \`--json\` for machine-readable output. |
| \`sample/\` | The sample pack, "Voyager's Golden Record": \`addon.json\` and \`media/\` (and the built \`mundora-sample.zip\`). It uses every feature, so copy its shapes. |
| \`verified-recordings.json\` | ${recs.length} recordings Mundora already plays, from Wikimedia Commons, each with its MP3 address, performer and free licence. |

Where the guide says \`node scripts/addons/check.mjs\`, use \`node mundora-check.mjs\` from this kit.

New in v0.59.0: background \`music\` on quizzes, daily challenges, Fill the map sets and decks; \`"type": "listen"\` questions
(compare 2–4 sounds); \`group\` headings; a tour's \`quiz\`. Packs that use them need Mundora 0.59.0 or later.
New in v0.101.0: \`"type": "clues"\` questions (clue by clue, with a journey on the map).

## How to deliver a pack

1. Write \`addon.json\`, plus \`media/\` if the pack has its own files.
2. Run \`node mundora-check.mjs <folder>\` until it says **OK**. Fix every ERROR and read the warnings.
3. Zip it with \`addon.json\` at the top: \`cd <folder> && zip -r ../my-pack.zip addon.json media\`.
4. In Mundora, open Settings → Add-ons → Install from a file.
`);
const zip = `${OUT}.zip`;
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-q', '-r', '-X', zip, path.basename(OUT)], { cwd: path.dirname(OUT) });
console.log(`kit: ${OUT} (${recs.length} recordings) and ${path.relative(ROOT, zip)}`);
