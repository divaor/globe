// Builds the sample add-on, "Voyager's Golden Record" (Settings → Add-ons → Try the sample add-on), a model for pack
// authors. The pack itself is written by hand in scripts/addons/sample/addon.json. This script:
// - makes the pack's own media in scripts/addons/sample/media/: a chord (WAV), a drawing of the record's cover (SVG)
//   and the lines of its "lines" filter (GeoJSON), all made here, so they are CC0 and ours;
// - zips addon.json and media/ into public/data/addons/sample.zip with the app's own zip writer (src/addons/zip.ts),
//   in a fixed order and with no dates, so the same files always give the same bytes.
// Usage: node scripts/addons/sample.mjs [--check]   (--check: exit 1 if the media or the zip are not up to date)
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'scripts/addons/sample');
const ZIP = path.join(ROOT, 'public/data/addons/sample.zip');
const check = process.argv.includes('--check');

const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/addons/zip.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const { writeZip } = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);

// ---- a chord: C major (C4 E4 G4 C5), 3 seconds, 22 050 Hz, 16-bit mono, with a soft start and a long fade
function chord() {
  const rate = 22050, secs = 3, n = rate * secs;
  const notes = [261.63, 329.63, 392.0, 523.25];
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const env = Math.min(1, t / 0.04) * Math.exp(-1.1 * t) * Math.min(1, (secs - t) / 0.3);
    let s = 0;
    // Each note with a quieter octave above it, like a soft organ.
    for (const f of notes) s += Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (s / notes.length) * 0.55 * env)) * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

// ---- the cover, simplified: the record and its stylus (from above and from the side), the pulsar map, hydrogen
function cover() {
  const ink = '#4a3405', r = (x) => Math.round(x * 10) / 10;
  const out = [];
  // The record from above: grooves, the label, the stylus arm.
  for (let k = 0; k < 7; k++) out.push(`<circle cx="168" cy="166" r="${70 - k * 7}"/>`);
  out.push('<circle cx="168" cy="166" r="18" fill="' + ink + '"/>', '<path d="M246 96 L214 150 L203 148" stroke-width="5"/>');
  // From the side: the record, the stylus above it.
  out.push('<rect x="300" y="160" width="140" height="6" fill="' + ink + '"/>', '<path d="M330 120 L404 120 L414 156" stroke-width="5"/>');
  // The pulsar map: lines from the Sun to fourteen pulsars (a sketch, not the real directions), and the long line to
  // the centre of the galaxy; ticks along each line stand for the binary numbers of the original.
  const pulsars = [[8, 70], [31, 52], [55, 86], [80, 44], [104, 62], [131, 78], [158, 40], [184, 66], [207, 90], [233, 50], [259, 74], [286, 58], [311, 84], [337, 46]];
  const cx = 168, cy = 352;
  out.push(`<line x1="${cx}" y1="${cy}" x2="${cx + 120}" y2="${cy}"/>`);
  for (const [deg, len] of pulsars) {
    const a = deg * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a);
    out.push(`<line x1="${cx}" y1="${cy}" x2="${r(cx + dx * len)}" y2="${r(cy + dy * len)}"/>`);
    for (let d = 14; d < len - 4; d += 9) {
      const px = cx + dx * d, py = cy + dy * d, t = (d * 7 + deg) % 3 ? 3 : 6;
      out.push(`<line x1="${r(px - dy * t)}" y1="${r(py + dx * t)}" x2="${r(px + dy * t)}" y2="${r(py - dx * t)}" stroke-width="1.5"/>`);
    }
  }
  out.push(`<circle cx="${cx}" cy="${cy}" r="5" fill="${ink}"/>`);
  // Hydrogen: the atom in its two states, joined by the line that gives the unit of time.
  out.push('<circle cx="330" cy="352" r="16"/>', '<circle cx="330" cy="352" r="4" fill="' + ink + '"/>', '<circle cx="410" cy="352" r="16"/>', '<circle cx="410" cy="352" r="4" fill="' + ink + '"/>');
  out.push('<line x1="346" y1="352" x2="394" y2="352"/>', '<line x1="370" y1="344" x2="370" y2="360"/>');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-labelledby="title desc">
<title id="title">The Golden Record's cover, simplified</title>
<desc id="desc">A simple drawing after the cover of the Voyagers' Golden Record: the record and its stylus seen from above and from the side, the pulsar map that shows where the Sun is, and the hydrogen atom whose change of state gives the unit of time. Drawn for Mundora; CC0.</desc>
<defs><radialGradient id="gold" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#f8e08e"/><stop offset="0.55" stop-color="#d9a92c"/><stop offset="1" stop-color="#8c6410"/></radialGradient></defs>
<circle cx="256" cy="256" r="244" fill="url(#gold)"/>
<circle cx="256" cy="256" r="232" fill="none" stroke="${ink}" stroke-width="2" opacity="0.5"/>
<g fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
${out.join('\n')}
</g>
</svg>
`;
}

// ---- the lines filter: from each homeland of the record's music to Cape Canaveral, along the shortest way
function routes() {
  const cape = [-80.5831, 28.5833];
  // [lon, lat, name, kind]: each named by its makers, its title or its homeland, in their own words (the same in every
  // language, since a GeoJSON property has one value), coloured by the filter's own categories (whose names translate).
  const from = [
    [10.45, 51.16, 'Bach · Beethoven', 'classical'],
    [13.04, 47.8, 'Mozart', 'classical'],
    [-1.5, 52.6, 'Anthony Holborne', 'classical'],
    [29.77, 59.91, 'Igor Stravinsky', 'classical'],
    [-98.58, 39.83, 'Chuck Berry · Louis Armstrong · Blind Willie Johnson', 'jazz'],
    [-109.05, 35.67, 'Navajo', 'traditional'],
    [-102.55, 23.63, 'El Cascabel', 'traditional'],
    [-75.0, -9.19, 'Perú', 'traditional'],
    [110.36, -7.8, 'Puspawarna', 'traditional'],
    [-14.45, 14.5, 'Senegal', 'traditional'],
    [23.65, -2.88, 'Zaire', 'traditional'],
    [134.49, -25.73, 'Australia', 'traditional'],
    [145.0, -6.3, 'Papua Niugini', 'traditional'],
    [160.16, -9.43, 'Solomon Islands', 'traditional'],
    [138.25, 36.2, 'Tsuru no Sugomori', 'traditional'],
    [43.36, 42.32, 'Tchakrulo', 'traditional'],
    [47.58, 40.14, 'Azərbaycan', 'traditional'],
    [25.49, 42.73, 'Izlel je Delyo Hagdutin', 'traditional'],
    [104.2, 35.86, 'Liu Shui', 'traditional'],
    [78.96, 20.59, 'Jaat Kahan Ho', 'traditional'],
  ];
  const rad = Math.PI / 180, r3 = (x) => Math.round(x * 1000) / 1000;
  const vec = ([lon, lat]) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
  const arc = (a, b) => {
    const p = vec(a), q = vec(b);
    const w = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
    const n = Math.max(2, Math.ceil(w / rad / 2));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, s = Math.sin(w);
      const k1 = Math.sin((1 - f) * w) / s, k2 = Math.sin(f * w) / s;
      const x = k1 * p[0] + k2 * q[0], y = k1 * p[1] + k2 * q[1], z = k1 * p[2] + k2 * q[2];
      pts.push([r3(Math.atan2(y, x) / rad), r3(Math.atan2(z, Math.hypot(x, y)) / rad)]);
    }
    return pts;
  };
  return `${JSON.stringify({
    type: 'FeatureCollection',
    features: from.map(([lon, lat, name, kind]) => ({ type: 'Feature', properties: { name, '♪': kind }, geometry: { type: 'LineString', coordinates: arc([lon, lat], cape) } })),
  })}\n`;
}

const media = [
  ['media/chord.wav', chord()],
  ['media/golden-record.svg', Buffer.from(cover())],
  ['media/routes.geojson', Buffer.from(routes())],
];
const json = fs.readFileSync(path.join(DIR, 'addon.json'));
JSON.parse(json.toString('utf8'));
// addon.json first, then the media in a fixed order.
const files = [['addon.json', json], ...media];
const zip = Buffer.from(await (await writeZip(files.map(([p, b]) => ({ path: p, blob: new Blob([b]) })))).arrayBuffer());

let stale = 0;
for (const [p, b] of media) {
  const file = path.join(DIR, p);
  const same = fs.existsSync(file) && fs.readFileSync(file).equals(b);
  if (same) continue;
  if (check) { console.error(`${path.relative(ROOT, file)} is not up to date.`); stale++; } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b); }
}
const sameZip = fs.existsSync(ZIP) && fs.readFileSync(ZIP).equals(zip);
if (check) {
  if (!sameZip) { console.error(`${path.relative(ROOT, ZIP)} is not up to date: run node scripts/addons/sample.mjs`); stale++; }
  if (stale) process.exit(1);
  console.log('The sample add-on is up to date.');
} else {
  if (!sameZip) { fs.mkdirSync(path.dirname(ZIP), { recursive: true }); fs.writeFileSync(ZIP, zip); }
  console.log(`${path.relative(ROOT, ZIP)}: ${files.length} files, ${(zip.length / 1024).toFixed(0)} KB${sameZip ? ' (unchanged)' : ''}.`);
}
