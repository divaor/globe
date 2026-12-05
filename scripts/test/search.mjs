// Checks the search box's matching (src/ui/match.ts, v0.29.0) with Node: a name found in any word order, by the start
// of its words, with a typo or two, without accents; the order of the scores (whole name, its start, the words
// together, every word, typos, inside); no far-fetched matches; and coordinates typed in several ways.
// Usage: node scripts/test/search.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/ui/match.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const M = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const s = (q, name) => M.matcher(q)(name);

// Found, however it is typed.
for (const [q, name] of [['Rafael Nadal', 'Rafael Nadal'], ['rafa nadal', 'Rafael Nadal'], ['Nadal Rafael', 'Rafael Nadal'], ['rafael nadl', 'Rafael Nadal'],
  ['nadal', 'Rafael Nadal'], ['pikaso', 'Pablo Picasso'], ['velazquez', 'Diego Velázquez'], ['sao paulo', 'São Paulo'], ['mexico', 'México'],
  ['frida', 'Frida Kahlo'], ['amadeus', 'Wolfgang Amadeus Mozart'], ['sagrada familia', 'Templo Expiatorio de la Sagrada Familia'], ['MOZART', 'Mozart']]) {
  check(s(q, name) > 0, `"${q}" finds ${name} (${s(q, name)})`);
}
// Not found: far-fetched.
for (const [q, name] of [['meninas', 'Papiro de las minas de oro'], ['lima', 'Paris'], ['nadal', 'Natalia'], ['x', ''], ['rafael', null]]) {
  check(s(q, name) === 0, `"${q}" does not find ${name === '' ? 'an empty name' : name === null ? 'no name' : name} (${s(q, name)})`);
}
// The order of the scores.
const order = [['Rafael Nadal', 'Rafael Nadal'], ['rafael', 'Rafael Nadal'], ['sagrada familia', 'La Sagrada Familia de Barcelona'], ['nadal rafael', 'Rafael Nadal'], ['rafael nadl', 'Rafael Nadal'], ['fael', 'Rafael Nadal']];
const sc = order.map(([q, n]) => s(q, n));
check(sc.every((v, i) => i === 0 || v < sc[i - 1]) && sc[0] === 100 && sc[1] === 80 && sc[2] === 75 && sc[5] === 30,
  `the whole name ${sc[0]} > its start ${sc[1]} > the words together ${sc[2]} > every word ${sc[3]} > with a typo ${sc[4]} > inside ${sc[5]}`);
check(s('nadal', 'Rafael Nadal') > s('nadal', 'Natal'), `the name itself before a typo away: Rafael Nadal ${s('nadal', 'Rafael Nadal')}, Natal ${s('nadal', 'Natal')}`);
check(M.editDistance('nadl', 'nadal', 2) === 1 && M.editDistance('pikaso', 'picasso', 2) === 2 && M.editDistance('form', 'from', 2) === 1 && M.editDistance('abc', 'xyzw', 2) === 3,
  'edits: a letter dropped, two changed, two swapped, too many');

// Coordinates.
const c = (q) => M.parseCoords(q);
const near = (a, b) => a && Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3;
check(near(c('40.4, -3.7'), [40.4, -3.7]) && near(c('40.4 -3.7'), [40.4, -3.7]) && near(c('40.4N 3.7W'), [40.4, -3.7]) && near(c('-33.86, 151.21'), [-33.86, 151.21]),
  'coordinates: "40.4, -3.7", "40.4 -3.7", "40.4N 3.7W", "-33.86, 151.21"');
check(near(c('40°24′N 3°42′W'), [40.4, -3.7]) && near(c("33°52'S 151°13'E"), [-33.8667, 151.2167]), 'degrees and minutes: 40°24′N 3°42′W, 33°52\'S 151°13\'E');
check(c('100, 20') === null && c('45, 200') === null && c('Madrid') === null && c('10 20') === null, 'not coordinates: 100, 20 / 45, 200 / Madrid / 10 20');
check(M.fmtCoords([40.4, -3.7]) === '40.40° N, 3.70° W', `shown as ${M.fmtCoords([40.4, -3.7])}`);

// More ways of writing them (v0.70.0, src/tools/coords.ts).
const C = await (async () => {
  const b = await rolldown({ input: path.join(ROOT, 'src/tools/coords.ts'), platform: 'neutral', logLevel: 'silent' });
  const { output: o } = await b.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(o[0].code).toString('base64')}`);
})();
const madrid = [40.4168, -3.7038];
check(near(c('N 40 25 0.5 W 3 42 13.7'), [40.41681, -3.70381]) && near(c('40 25 0.5 N, 3 42 13.7 W'), [40.41681, -3.70381]) && near(c("40° 25.008' N 3° 42.228' W"), madrid)
  && near(c('3.7038W 40.4168N'), madrid) && near(c('lat: 40.4168 lon: -3.7038'), madrid), 'degrees in other orders: N 40 25 0.5 W 3 42 13.7 / 40° 25.008\' N / 3.7038W 40.4168N / lat: … lon: …');
// UTM and MGRS: two known points (the equator at Greenwich, 45° N on a zone's central meridian) and Madrid.
const u0 = C.toUtm(0, 0), u45 = C.toUtm(45, 3);
check(u0.zone === 31 && Math.abs(u0.e - 166021.443) < 0.01 && u0.n === 0 && Math.abs(u45.e - 500000) < 1e-6 && Math.abs(u45.n - 4982950.40) < 0.01, `UTM: 0°, 0° is 31N ${u0.e.toFixed(3)} ${u0.n}; 45° N 3° E is ${u45.e.toFixed(2)} ${u45.n.toFixed(2)}`);
check(C.toMgrs(0, 0) === '31N AA 66021 00000' && C.fmtUtm(madrid) === '30T 440290 4474257' && C.toMgrs(...madrid) === '30T VK 40290 74257', `MGRS: ${C.toMgrs(0, 0)}; Madrid ${C.fmtUtm(madrid)}, ${C.toMgrs(...madrid)}`);
check(near(c('30T 440290 4474257'), madrid) && near(c('30T 440290E 4474257N'), madrid) && near(c('30TVK4029074257'), madrid) && near(c('30T VK 40290 74257'), madrid) && near(c('31N AA 66021 00000'), [0, 0]),
  'UTM and MGRS read back: 30T 440290 4474257, 30TVK4029074257, 31N AA 66021 00000');
check(C.utmZone(60, 5) === 32 && C.utmZone(78, 15) === 33 && C.toUtm(85, 0) === null, 'UTM zones: Norway (32), Svalbard (33), none beyond 84° N');
// Plus Codes: one worked out by hand (47.0000625° N, 8.0000625° E is 8FVC2222+22), a full and a short code read back.
check(C.toPlusCode(47.0000625, 8.0000625) === '8FVC2222+22' && C.toPlusCode(...madrid) === '8CGRC78W+PF' && near(c('8CGRC78W+PF'), [40.4169, -3.7039]) && near(M.parseCoords('C78W+PF', [40.4, -3.7]), [40.4169, -3.7039]) && c('C78W+PF') === null,
  `Plus Codes: ${C.toPlusCode(47.0000625, 8.0000625)}, Madrid ${C.toPlusCode(...madrid)}; a short code needs the map's centre`);
// Links from the map sites.
const links = ['https://www.google.com/maps/place/Madrid/@40.43,-3.81,11z/data=!3m1!4b1!8m2!3d40.4168!4d-3.7038', 'https://www.openstreetmap.org/#map=15/40.4168/-3.7038', 'geo:40.4168,-3.7038', 'https://maps.apple.com/?ll=40.4168,-3.7038&q=Madrid', 'https://www.bing.com/maps?cp=40.4168~-3.7038&lvl=11', 'https://www.google.com/maps/@40.4168,-3.7038,15z'];
check(links.every((l) => near(c(l), madrid)), 'map links: Google Maps (a pin and a view), OpenStreetMap, geo:, Apple Maps, Bing');
// Not coordinates.
check(['1984', '7 11', 'route 66', '2024 olympics', 'A1 B2', 'PS5', '5G NR', '4K TV', '22+22'].every((q) => M.parseCoords(q, [40, -3]) === null), 'not coordinates: 1984, 7 11, route 66, 2024 olympics, A1 B2, PS5, 5G NR, 4K TV, 22+22');
// Written out and read back, anywhere on Earth.
let worst = 0;
for (let i = 0; i < 500; i++) {
  const lat = -79.5 + ((i * 37) % 163), lon = -179.5 + ((i * 71.3) % 359), p = [lat + (i % 7) / 10, lon];
  for (const s of [C.fmtDms(p), C.fmtDdm(p), C.fmtDecimal(p), C.fmtSigned(p), C.fmtUtm(p), C.toMgrs(...p), C.toPlusCode(...p)]) {
    const r = c(s);
    worst = Math.max(worst, r ? Math.max(Math.abs(r[0] - p[0]), Math.abs(((r[1] - p[1] + 540) % 360) - 180)) : 99);
  }
}
check(worst < 1e-4, `every format read back within ${worst.toExponential(1)}° (500 places)`);
check(C.fmtDms(madrid) === '40°25′00.5″ N, 3°42′13.7″ W' && C.fmtDdm(madrid) === '40°25.008′ N, 3°42.228′ W' && String(C.antipode(madrid)) === '-40.4168,176.2962', `written: ${C.fmtDms(madrid)} · ${C.fmtDdm(madrid)}; antipode ${C.antipode(madrid)}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nsearch checks passed');
process.exit(failed ? 1 : 0);
