// Checks the telescope's sums (src/sky/scope-astro.ts, v0.60.0) with Node: where to point and when a star rises,
// crosses the meridian and sets (against astronomy-engine, an independent library), the air's bending, what an
// eyepiece gives, how hard a few well-known objects are, a star-hop to M13, which way a finder and an eyepiece turn
// the view, the craters on the terminator at first quarter, the sky's brightness (towns, the Moon, a star count; v0.60.0
// Your sky) and the deep-sky catalogue's shape.
// Usage: node scripts/test/scope.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as AE from 'astronomy-engine';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const entry = path.join(ROOT, '.cache/scope-test-entry.ts');
fs.mkdirSync(path.dirname(entry), { recursive: true });
fs.writeFileSync(entry, "export * from '../src/sky/scope-astro';\nexport * as T from '../src/sky/tonight-astro';\nexport * as E from '../src/sky/scope-events';\nexport * as Y from '../src/sky/scope-sky';\nexport * as N from '../src/sky/scope-neo';\nexport { vec } from '../src/sky/astro';\n");
const bundle = await rolldown({ input: entry, platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const S = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const { T, E, Y, N } = S;

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const jd = (iso) => new Date(iso).getTime() / 86400000 + 2440587.5;
const date = (j) => new Date((j - 2440587.5) * 86400000);
const iso = (j) => date(j).toISOString().slice(0, 16).replace('T', ' ');
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/sky', f), 'utf8'));

// ---- pointing and passage, against astronomy-engine (Vega from Madrid, a night in 2026) ---------------------------
const lon = -3.70, lat = 40.42;
const vega = { ra: 279.2347, dec: 38.7837 };
const V = S.vec(vega.ra, vega.dec);
const obs = new AE.Observer(lat, lon, 0);
AE.DefineStar(AE.Body.Star1, vega.ra / 15, vega.dec, 25);
for (const t of ['2026-12-01T18:00Z', '2027-06-15T23:30Z']) {
  const p = S.pointing(V, jd(t), lon, lat);
  const eq = AE.Equator(AE.Body.Star1, new Date(t), obs, true, true);
  const hor = AE.Horizon(new Date(t), obs, eq.ra, eq.dec, 'normal');
  check(near(p.alt, hor.altitude, 0.05) && near(p.az, hor.azimuth, 0.08), `Vega from Madrid at ${t}: ${p.alt.toFixed(2)}° up, azimuth ${p.az.toFixed(2)}° (astronomy-engine ${hor.altitude.toFixed(2)}°, ${hor.azimuth.toFixed(2)}°)`);
  check(near(p.ra, eq.ra * 15, 0.02) && near(p.dec, eq.dec, 0.02), `  its RA/Dec of the day ${p.ra.toFixed(3)}°, ${p.dec.toFixed(3)}° (astronomy-engine ${(eq.ra * 15).toFixed(3)}°, ${eq.dec.toFixed(3)}°)`);
}
{
  const t0 = jd('2026-12-01T12:00Z');
  const ps = S.passage(V, t0, lon, lat);
  const rise = AE.SearchRiseSet(AE.Body.Star1, obs, +1, date(ps.transit - 0.6), 1);
  const set = AE.SearchRiseSet(AE.Body.Star1, obs, -1, date(ps.transit), 1);
  const tr = AE.SearchHourAngle(AE.Body.Star1, obs, 0, date(ps.transit - 0.3));
  check(near(ps.transit, jd(tr.time.date.toISOString()), 1.5 / 1440), `Vega crosses the meridian at ${iso(ps.transit)} UTC (astronomy-engine ${tr.time.date.toISOString().slice(0, 16)})`);
  check(ps.rise != null && near(ps.rise, jd(rise.date.toISOString()), 3 / 1440) && near(ps.set, jd(set.date.toISOString()), 3 / 1440),
    `  rises ${iso(ps.rise)}, sets ${iso(ps.set)} (astronomy-engine ${rise.date.toISOString().slice(11, 16)}, ${set.date.toISOString().slice(11, 16)})`);
  check(near(ps.transitAlt, 90 - Math.abs(lat - 38.78), 0.4), `  ${ps.transitAlt.toFixed(1)}° up on the meridian`);
  const polaris = S.passage(S.vec(37.95, 89.26), t0, lon, lat), crux = S.passage(S.vec(187.79, -57.11), t0, lon, lat);
  check(polaris.always && !polaris.never && crux.never, 'Polaris never sets from Madrid; Gacrux never rises there');
  const high = S.passage(V, t0, lon, lat, 30);
  check(high.rise > ps.rise && high.set < ps.set, `  above 30° from ${iso(high.rise)} to ${iso(high.set)}`);
  const tab = S.track(V, t0, t0 + 0.25, lon, lat, 15);
  check(tab.length === 24 || tab.length === 25, `a pointing table every 15 minutes for 6 hours: ${tab.length} rows`);
  check(tab.every((r) => near((((r.jd - 0.5) * 1440) % 15 + 15) % 15, 0, 0.01)) && tab.every((r) => new Date((r.jd - 2440587.5) * 86400000).getUTCMinutes() % 15 === 0), '  each row on a round quarter hour (never a minute early on the clock)');
}
check(near(S.refraction(0) * 60, 29, 2) && near(S.refraction(45) * 60, 1, 0.1) && S.refraction(-3) === 0, `the air lifts a star on the horizon ${(S.refraction(0) * 60).toFixed(1)}′ and at 45° ${(S.refraction(45) * 60).toFixed(2)}′`);

// ---- the telescope --------------------------------------------------------------------------------------------------
const dob = { name: '200 mm Dobsonian', optics: 'newton', aperture: 200, focal: 1200, eyepieces: [{ f: 25, afov: 52 }, { f: 10, afov: 52 }, { f: 6, afov: 60 }], barlow: 2, finder: 'finder8x50', mount: 'altaz', diagonal: false, sky: 'rural' };
const e25 = dob.eyepieces[0];
check(S.magnification(dob, e25) === 48 && near(S.trueField(dob, e25), 1.083, 0.001) && near(S.exitPupil(dob, e25), 4.17, 0.01), `25 mm in a 1200 mm telescope: ×48, ${S.trueField(dob, e25).toFixed(2)}° of sky, ${S.exitPupil(dob, e25).toFixed(1)} mm exit pupil`);
check(near(S.starLimit(200, 6), 13.3, 0.1) && near(S.starLimit(7, 6), 6, 1e-9) && S.maxUseful(dob) === 300, `a 200 mm shows stars to ${S.starLimit(200, 6).toFixed(1)} under a 6th-magnitude sky`);
const ds = read('deepsky.json').objects, by = (id) => ds.find((o) => o.id === id);
const r = (id, ap, sky) => S.reach(by(id), ap, S.NELM[sky]);
check(['easy', 'fair'].includes(r('M31', 7, 'rural')) && r('M31', 7, 'city') !== 'easy', `M31 by eye: ${r('M31', 7, 'rural')} in the country, ${r('M31', 7, 'city')} in a city`);
check(r('M51', 7, 'dark') === 'beyond' && ['easy', 'fair'].includes(r('M51', 200, 'rural')), `M51: beyond the eye, ${r('M51', 200, 'rural')} in a 200 mm`);
check(r('M13', 50, 'suburb') !== 'beyond' && r('M57', 80, 'suburb') !== 'beyond', `M13 in binoculars from a suburb: ${r('M13', 50, 'suburb')}; M57 in an 80 mm: ${r('M57', 80, 'suburb')}`);
check(['hard', 'beyond'].includes(r('NGC 891', 80, 'suburb')) && r('M33', 80, 'city') !== 'easy', `NGC 891 in an 80 mm from a suburb: ${r('NGC 891', 80, 'suburb')}; M33 from a city: ${r('M33', 80, 'city')}`);
const be57 = S.bestEyepiece(dob, by('M57')), be31 = S.bestEyepiece(dob, by('M31'));
check(be57 && be57.mag >= 120 && be31 && be31.e.f === 25 && !be31.barlow, `the best eyepiece: M57 at ×${be57?.mag}, M31 with the ${be31?.e.f} mm (the widest)`);
check(S.filterFor(by('M57')) === 'oiii' && S.filterFor(by('M42')) === 'uhc' && S.filterFor(by('M31')) === null, 'filters: OIII for M57, UHC for M42, none for M31');
const flip = (k, s) => { const f = S.viewFlip(k, s); return `${f.rot180 ? 'R' : ''}${f.mirror ? 'M' : ''}` || '-'; };
check(flip('eyepiece', dob) === 'R' && flip('finder', dob) === 'R' && flip('eyepiece', { ...dob, optics: 'sct', diagonal: true }) === 'M' && flip('finder', { ...dob, finder: 'raci9x50' }) === '-' && flip('eye', dob) === '-',
  'the view: upside down in a Newtonian and a straight finder, mirrored with a diagonal, as the eye sees it in a right-angle finder');

// ---- a star-hop to M13 ----------------------------------------------------------------------------------------------
const bright = read('stars.json').stars.map(([, ra, dec, mag]) => ({ v: S.vec(ra, dec), mag }));
const s8 = read('stars8.json').stars, faint = [];
for (let k = 0; k < s8.length; k += 4) faint.push({ v: S.vec(s8[k] / 1000, s8[k + 1] / 1000), mag: s8[k + 2] / 100 });
const all = [...bright, ...faint].map((s, i) => ({ ...s, i }));
const m13 = S.vec(by('M13').ra, by('M13').dec);
const fin = S.finderSpec('finder8x50', 6);
const hop = S.starHop(m13, all, { hop: fin.field * 0.8, faintest: Math.min(7.5, fin.limit) });
const steps = hop.map((k) => all[k]);
check(hop.length >= 2 && steps[0].mag <= 3.2, `a star-hop to M13 in an 8×50 finder: ${hop.length} stars, from a ${steps[0]?.mag.toFixed(1)} magnitude star ${S.angleBetween(steps[0].v, m13).toFixed(1)}° away`);
check(steps.every((s, i) => !i || S.angleBetween(steps[i - 1].v, s.v) <= fin.field * 0.8 + 1e-9) && S.angleBetween(steps[steps.length - 1].v, m13) <= fin.field * 0.8,
  `  every hop within ${(fin.field * 0.8).toFixed(1)}° and the last star ${S.angleBetween(steps[steps.length - 1].v, m13).toFixed(1)}° from M13`);
const z = T.zenithJ2000(jd('2026-07-01T22:00Z'), lon, lat);
const dir = S.stepDir(S.vec(250, 0), S.vec(250, 5), z);
check(near(dir.dist, 5, 1e-6) && near(dir.compass, 0, 0.5), `a step 5° north: ${dir.dist.toFixed(2)}°, toward ${dir.compass.toFixed(1)}° on the sky`);
const east = S.stepDir(S.vec(250, 0), S.vec(255, 0), z);
check(near(east.compass, 90, 0.5), `a step east along the equator: toward ${east.compass.toFixed(1)}°`);

// ---- the Moon's terminator at first quarter (2026-12-17, about 05:45 UTC) -----------------------------------------
{
  const t = jd('2026-12-17T06:00Z');
  const m = T.moonAt(t, 0, 0), sun = T.sunDir(t).dir;
  const axes = T.bodyAxes('moon', t);
  const toSun = [sun[0] * 1.496e8 - m.dir[0] * m.km, sun[1] * 1.496e8 - m.dir[1] * m.km, sun[2] * 1.496e8 - m.dir[2] * m.km];
  const l = Math.hypot(...toSun), sunward = toSun.map((x) => x / l);
  const [sl] = S.subSolar(axes, sunward);
  check(near(sl, 90, 8), `at first quarter the Sun stands over longitude ${sl.toFixed(1)}° on the Moon (about 90°: the terminator near 0°)`);
  const names = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/worlds/moon-names.json'), 'utf8'));
  const fs2 = names.rows.map(([lon2, lat2, name, type, km]) => ({ lon: lon2, lat: lat2, name, type, km }));
  const picks = S.terminatorFeatures(fs2, axes, sunward, m.dir);
  check(picks.length >= 8 && picks.every((p) => near(p.lon, sl - 90, 25) || near(p.lon, sl - 90 + 360, 25)), `features on the terminator: ${picks.slice(0, 6).map((p) => `${p.name} (${p.lon.toFixed(0)}°)`).join(', ')} …`);
  check(picks.every((p) => p.rising), '  all of them with the Sun rising (the waxing Moon)');
}

// ---- coming up in the sky: from Madrid, late July to late September 2027 ----------------------------------------
{
  const showers = fs.existsSync(path.join(ROOT, 'public/data/sky/showers.json')) ? read('showers.json').showers : [{ id: 'PER', peakSL: 140.0, ra: 48, dec: 58, zhr: 100 }];
  const ev = E.skyEvents(jd('2027-07-25T00:00Z'), 60, lon, lat, showers);
  const sol = ev.find((e) => e.kind === 'solar-eclipse' && e.jd < jd('2027-08-03T00:00Z'));
  check(sol && sol.visible && sol.sub === 'partial' && near(sol.value, 0.86, 0.03) && near(sol.jd, jd('2027-08-02T08:51Z'), 10 / 1440),
    `the eclipse of 2 August 2027 from Madrid: ${sol?.sub}, ${Math.round((sol?.value ?? 0) * 100)}% of the Sun covered at ${sol && iso(sol.jd)} UTC`);
  const per = ev.find((e) => e.kind === 'shower' && e.a === 'PER');
  check(per && per.visible && near(per.jd, jd('2027-08-13T00:00Z'), 1) && per.alt > 40, `the Perseids peak ${per && iso(per.jd)} UTC, their radiant ${per?.alt?.toFixed(0)}° up before dawn`);
  const ant = ev.filter((e) => e.kind === 'conjunction' && e.b === 'antares');
  check(ant.length >= 1 && ant.every((e) => e.value < 1), `the Moon covers or grazes Antares ${ant.length}× (${ant.map((e) => e.value.toFixed(2)).join('°, ')}°)`);
  check(ev.every((e, i) => !i || e.jd >= ev[i - 1].jd) && ev.some((e) => e.kind === 'lunar-eclipse' && e.sub === 'penumbral'), `${ev.length} events in order, a penumbral eclipse of the Moon among them`);
  const later = E.skyEvents(jd('2028-01-01T00:00Z'), 30, lon, lat, []);
  const ann = later.find((e) => e.kind === 'solar-eclipse' && e.jd < jd('2028-02-01T00:00Z'));
  check(ann && ann.visible && ann.alt < 15, `the annular eclipse of 26 January 2028 is seen from Madrid low at sunset (${ann?.alt?.toFixed(0)}° up, ${Math.round((ann?.value ?? 0) * 100)}% covered)`);
}

// ---- your sky: the towns' glow, the Moon, a count of stars ------------------------------------------------------------
{
  // The four kinds of sky: a sky meter's reading and the eye's faintest star agree with the telescope sums' table.
  for (const k of ['city', 'suburb', 'rural', 'dark']) check(near(Y.nelmFromSqm(Y.SQM_OF[k]), S.NELM[k], 0.06) && Y.kindOf(Y.SQM_OF[k]) === k, `a ${k} sky: ${Y.SQM_OF[k]} mag/arcsec², stars to ${Y.nelmFromSqm(Y.SQM_OF[k]).toFixed(2)} (the table: ${S.NELM[k]}), Bortle ${Y.bortleOf(Y.SQM_OF[k])}`);
  check([21.95, 21.0, 19.0, 17.5].map(Y.bortleOf).join() === '2,4,6,9' && near(Y.sqmFromNelm(Y.nelmFromSqm(20.3)), 20.3, 1e-6), 'Bortle classes 2, 4, 6 and 9; the eye’s limit turns back into the reading');
  // The Moon (Krisciunas & Schaefer): a full Moon 45° up brightens a dark sky overhead to about 18–19; a quarter
  // Moon much less; a Moon below the horizon not at all.
  const none = { art: 0, domes: [], inside: null };
  const full = Y.skyAt(none, 90, 0, { light: Y.moonLight(45, 0), sep: 45 }, -90);
  const quarter = Y.skyAt(none, 90, 0, { light: Y.moonLight(45, 90), sep: 45 }, -90);
  const down = Y.skyAt(none, 90, 0, { light: Y.moonLight(-5, 0), sep: 95 }, -90);
  check(full.sqm > 17.8 && full.sqm < 19.4 && quarter.sqm > 20.2 && quarter.sqm < 21.3 && near(down.sqm, Y.NATURAL, 0.01), `a dark sky overhead with the Moon 45° up: full ${full.sqm.toFixed(2)}, quarter ${quarter.sqm.toFixed(2)}, set ${down.sqm.toFixed(2)} mag/arcsec²`);
  const close = Y.skyAt(none, 45, 0, { light: Y.moonLight(45, 0), sep: 10 }, -90), far = Y.skyAt(none, 45, 0, { light: Y.moonLight(45, 0), sep: 110 }, -90);
  check(close.nelm < far.nelm - 1, `10° from a full Moon the eye sees to ${close.nelm.toFixed(1)}; 110° away to ${far.nelm.toFixed(1)}`);
  const tw = [-18, -15, -12].map((h) => Y.skyAt(none, 90, 0, null, h).sqm);
  check(near(tw[0], Y.NATURAL, 0.01) && tw[1] < 21 && tw[1] > 20 && tw[2] < 19 && tw[2] > 18, `twilight overhead: ${tw.map((x) => x.toFixed(1)).join(', ')} with the Sun 18°, 15° and 12° down`);
  // The towns' glow, against a world atlas of sky brightness (Falchi et al. 2016), within about half a magnitude.
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
  const LIGHT = { 1: 1, 2: 1, 3: 0.7, 4: 0.45, 5: 0.25 };
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/cities.json'), 'utf8')).rows;
  const towns = c.filter((r) => r[4] > 0).map((r) => ({ lon: r[0], lat: r[1], name: r[2], es: r[3], pop: r[4], light: LIGHT[(meta[r[8]]?.inc ?? '')[0]] ?? 0.7 }));
  const sites = [['central Madrid', -3.70, 40.42, 17.8, 'city'], ['the Sierra de Guadarrama', -3.9, 40.78, 20.4, null], ['London’s green belt', -0.1, 51.85, 19.8, 'suburb'],
    ['La Palma’s observatory', -17.89, 28.76, 21.9, 'dark'], ['San Pedro de Atacama', -68.2, -22.9, 21.9, 'dark'], ['Mexico City', -99.13, 19.43, 17.5, 'city'], ['the Kansas plains', -99.5, 38.8, 21.7, null]];
  for (const [name, lo, la, want, kind] of sites) {
    const g = Y.townGlow(towns, lo, la), sqm = Y.toSqm(1 + g.art);
    check(Math.abs(Math.min(Y.NATURAL, sqm) - want) < 0.65 && (!kind || Y.kindOf(sqm) === kind), `${name}: ${Math.min(Y.NATURAL, sqm).toFixed(2)} mag/arcsec² (atlas about ${want}), ${Y.kindOf(sqm)}${g.inside ? `, inside ${g.inside.name}` : g.domes[0] ? `, the glow of ${g.domes[0].name} ${g.domes[0].km.toFixed(0)} km away` : ''}`);
  }
  const g = Y.townGlow(towns, -3.9, 40.78);
  const d = g.domes[0];
  const toward = Y.skyAt(g, 15, d.az, null, -90), away = Y.skyAt(g, 15, (d.az + 180) % 360, null, -90), up = Y.skyAt(g, 90, 0, null, -90);
  check(d.name === 'Madrid' && toward.sqm < away.sqm - 0.4 && up.sqm > away.sqm, `from the Sierra, Madrid’s glow lies to the ${d.az.toFixed(0)}°: 15° up toward it ${toward.sqm.toFixed(2)}, away ${away.sqm.toFixed(2)}, overhead ${up.sqm.toFixed(2)}`);
  // A count of stars gives the sky back, with the Moon up or not.
  const m = { light: Y.moonLight(30, 60), sep: 70 };
  for (const moon of [null, m]) {
    const seen = Y.skyAt(g, 60, 200, moon, -90);
    const back = Y.sqmFromCount(seen.nelm, 60, 200, g, moon, -90);
    check(near(back, Y.toSqm(1 + g.art), 0.05), `stars to ${seen.nelm.toFixed(2)} seen 60° up${moon ? ' under a gibbous Moon' : ''} give the sky back: ${back.toFixed(2)} (it is ${Y.toSqm(1 + g.art).toFixed(2)})`);
  }
  // The darkest moment behind the Orion Nebula on a night of first quarter from Madrid: after the Moon sets.
  const fq = T.nextPhases(jd('2026-12-10T00:00Z'), 4).find((x) => x.k === 1);
  const w = T.nightWindow(fq.jd + 0.2, lon), sm = T.sample(w[0], w[1], lon, lat, 10);
  const night = sm.t.map((t, k) => {
    const mo = T.moonAt(t, lon, lat), alpha = Math.acos(Math.max(-1, Math.min(1, 2 * mo.lit - 1))) * 180 / Math.PI;
    return { jd: t, ...Y.frameOf(T.zenithJ2000(t, lon, lat)), sun: sm.sun[k], moonAlt: mo.alt, moonDir: mo.dir, moonLight: Y.moonLight(mo.alt, alpha) };
  });
  const m42 = S.vec(by('M42').ra, by('M42').dec);
  const best = Y.bestSeen(night, m42, g, w[0], w[1], 10);
  const set = night.find((x, k) => k && night[k - 1].moonAlt > 0 && x.moonAlt <= 0);
  const before = Y.seenAt(night[night.indexOf(set) - 6], m42, g);
  check(best && set && best.jd >= set.jd && best.nelm > before.nelm + 0.15, `M42 on the night of first quarter (${iso(fq.jd)}): the Moon sets ${set && iso(set.jd)} UTC; the darkest sky behind it at ${best && iso(best.jd)} (stars to ${best?.nelm.toFixed(1)}, an hour before moonset ${before.nelm.toFixed(1)})`);
}

// ---- the light pollution map (v0.61.0): the globe's filter and Your sky read it ------------------------------------
{
  const zlib = await import('node:zlib');
  // An 8-bit grey PNG, unfiltered row by row.
  const readGrey = (file) => {
    const b = fs.readFileSync(file);
    let w = 0, h = 0; const idat = [];
    for (let o = 8; o < b.length;) {
      const len = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
      if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 0) throw new Error('not 8-bit grey'); }
      if (type === 'IDAT') idat.push(d);
      o += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (w + 1)], row = raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1));
      for (let x = 0; x < w; x++) {
        const a = x ? out[y * w + x - 1] : 0, up = y ? out[(y - 1) * w + x] : 0, c = x && y ? out[(y - 1) * w + x - 1] : 0;
        const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
        const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
        out[y * w + x] = (row[x] + pred) & 255;
      }
    }
    return { w, h, data: out };
  };
  const g = readGrey(path.join(ROOT, 'public/data/raster/lightpollution.png'));
  const dec = (v) => (v ? 21.95 + ((v - 1) / 254) * (15.0 - 21.95) : 22.0);
  const at = (lon, lat) => dec(g.data[Math.floor(((90 - lat) / 180) * g.h) * g.w + (Math.floor(((lon + 180) / 360) * g.w) % g.w)]);
  check(g.w === 4096 && g.h === 2048, `lightpollution.png: ${g.w}×${g.h}, ${((g.data.filter((v) => v).length / g.data.length) * 100).toFixed(1)}% of it lit`);
  const sites = [['central Madrid', -3.70, 40.42, 17.8], ['the Sierra de Guadarrama', -3.9, 40.78, 20.4], ['London’s green belt', -0.1, 51.85, 19.8], ['central Paris', 2.35, 48.86, 17.6],
    ['La Palma’s observatory', -17.89, 28.76, 21.9], ['Mexico City', -99.13, 19.43, 17.5], ['central Tokyo', 139.75, 35.68, 16.8], ['the Namib desert', 15.3, -24.7, 21.95]];
  const off = sites.map(([n, lo, la, want]) => [n, at(lo, la), want]);
  check(off.every(([, got, want]) => Math.abs(got - want) <= 0.8), `the map against the atlas: ${off.map(([n, got, want]) => `${n} ${got.toFixed(1)} (${want})`).join(', ')}`);
  check(Y.kindOf(at(-3.70, 40.42)) === 'city' && Y.kindOf(at(-17.89, 28.76)) !== 'city' && Y.kindOf(at(15.3, -24.7)) === 'dark', 'a city in Madrid, no city on La Palma, a truly dark sky in the Namib');
}

// ---- close approaches (v0.61.0): the app's flyby against JPL Horizons, a day and three days either side -------------
{
  const neo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/sky/neo.json'), 'utf8')).approaches;
  const chk = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/sky/_neo_check.json'), 'utf8')).objects;
  for (const c of chk) {
    const a = neo.find((x) => x.id === c.id);
    const errs = c.states.filter((st) => Math.abs(st.jd - a.jd) > 1e-4).map((st) => {
      const p = N.kepler(a.r, a.vel, (st.jd - a.jd) * 86400).r, d = Math.hypot(...st.r);
      return { days: st.jd - a.jd, rel: Math.hypot(p[0] - st.r[0], p[1] - st.r[1], p[2] - st.r[2]) / d };
    });
    const worst = Math.max(...errs.map((e) => e.rel));
    check(errs.length === 4 && worst < 0.02, `${a.name}: the flyby round the Earth within ${(worst * 100).toFixed(2)}% of Horizons 1 and 3 days either side (closest ${Math.round(a.au * N.AU_KM).toLocaleString('en')} km)`);
  }
  // Apophis on 13 April 2029: closest about 38,000 km, about magnitude 4 seen from the Earth's centre then (by eye from dark places).
  const apo = neo.find((x) => x.id === '99942');
  const ca = N.utc(apo.jd), r = N.geoAt(apo, ca), km = Math.hypot(...r);
  const sun = T.sunDir(ca), mag = N.magnitude(apo, r, sun.dir, sun.au);
  check(Math.abs(km - 38000) < 1500 && mag < 4.5 && mag > 2.5 && N.seenWith(mag) === 'eye', `Apophis passes ${Math.round(km).toLocaleString('en')} km from the Earth's centre on ${iso(ca)} UTC, magnitude ${mag.toFixed(1)}: by eye`);
  const sz = N.sizeOf({ h: 22 }), pth = N.path(apo, ca - 2, ca + 2, 80);
  check(sz.min > 0.1 && sz.max < 0.3 && pth.length >= 80 && Math.min(...pth.map((q) => Math.hypot(...q.r))) >= km - 1, `an H 22 asteroid is ${Math.round(sz.min * 1000)}–${Math.round(sz.max * 1000)} m across; Apophis's path ${pth.length} points, none nearer than closest approach`);
  check(neo.length >= 200 && neo.every((x, i) => !i || x.jd >= neo[i - 1].jd), `neo.json: ${neo.length} close approaches in order`);
  // None of these passes can hit the Earth: even at the near end of its 3-sigma range each stays above the atmosphere.
  const lowest = Math.min(...neo.map((x) => x.auMin * N.AU_KM));
  check(lowest > 6378 + 100, `every pass stays at least ${Math.round(lowest).toLocaleString('en')} km from the Earth's centre (3-sigma): none can hit`);
  check(N.neoName({ name: '99942 Apophis (2004 MN4)' }) === 'Apophis' && N.neoName({ name: '5693 (1993 EA)' }) === '1993 EA' && N.neoName({ name: '2026 VE3' }) === '2026 VE3', 'short names: Apophis, 1993 EA, 2026 VE3');
  // On 13 April 2029 Apophis is seen by eye first from Australia, before dawn there, then from Europe and Africa in the
  // evening, near closest approach (NASA's account of the flyby).
  const mad = N.seenFrom(apo, -3.70, 40.42), syd = N.seenFrom(apo, 151.21, -33.87);
  check(!!mad && mad.with === 'eye' && Math.abs(mad.jd - ca) < 0.25 && mad.alt >= 15, `Apophis from Madrid: magnitude ${mad?.mag.toFixed(1)} at ${mad ? iso(mad.jd) : '—'}, ${Math.round(mad?.alt ?? 0)}° up, ${Math.round(mad?.km ?? 0).toLocaleString('en')} km away: by eye`);
  check(!!syd && syd.with === 'eye' && syd.jd < mad.jd - 0.05, `Apophis from Sydney: magnitude ${syd?.mag.toFixed(1)} at ${syd ? iso(syd.jd) : '—'}, before dawn there and before Madrid sees it`);
  // Its other close passes (v0.62.0), from JPL: Apophis came within 0.05 au in 1998 and comes back in 2051 (not in 2036,
  // the year once feared); a third of the asteroids never come this close otherwise.
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/sky/neo.json'), 'utf8')).passes;
  const day = (jd) => iso(N.utc(jd)).slice(0, 10);
  const ap = P['99942'], before = ap.filter((q) => q[0] < apo.jd - 2), after = ap.filter((q) => q[0] > apo.jd + 2);
  const last = before[before.length - 1], next = after[0];
  check(day(last[0]) === '1998-04-14' && Math.abs(last[1] - 0.0244) < 0.0005 && day(next[0]).startsWith('2051-04') && !ap.some((q) => day(q[0]).startsWith('2036')) && ap.length >= 6,
    `Apophis's close passes: last before 2029 on ${day(last[0])} at ${last[1]} au, next in ${day(next[0])}; ${ap.length} from 1900 to 2200, none in 2036`);
  const ids = [...new Set(neo.map((x) => x.id))], lone = ids.filter((id) => P[id].filter((q) => !neo.some((x) => x.id === id && Math.abs(x.jd - q[0]) < 2)).length === 0);
  check(ids.every((id) => Array.isArray(P[id])) && lone.length > 10 && lone.length < ids.length / 2, `${ids.length} asteroids' passes; ${lone.length} have no other close pass from 1900 to 2200`);
  const t0 = performance.now();
  const seen = neo.map((x) => N.seenFrom(x, -3.70, 40.42));
  const ms = performance.now() - t0, kinds = {};
  for (const x of seen) { const k = x ? x.with : 'down'; kinds[k] = (kinds[k] ?? 0) + 1; }
  check(ms < 4000, `seen from Madrid, all ${neo.length} in ${Math.round(ms)} ms: ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}`);
}

// ---- the deep-sky catalogue -----------------------------------------------------------------------------------------
const cards = new Set(read('objects.json').objects.map((o) => o.id));
check(new Set(ds.filter((o) => o.m).map((o) => o.m)).size === 110 && new Set(ds.filter((o) => o.c).map((o) => o.c)).size === 109, 'deepsky.json: all 110 Messier and 109 Caldwell objects');
check(ds.every((o) => !o.ref || cards.has(o.ref)) && ds.filter((o) => o.ref).length >= 130, `deepsky.json: ${ds.filter((o) => o.ref).length} objects tied to their cards`);
check(by('M31').sz[0] > 150 && by('M31').h === 'Sb' && by('M57').t === 'planetary' && by('NGC 869').c === 14, 'M31 is 3° long and a spiral, M57 a planetary nebula, the Double Cluster Caldwell 14');

if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log('scope: all checks passed');
