#!/usr/bin/env node
// The countries, empires and civilisations that no longer exist, for the search box (v0.90.0): past.mjs (written by hand:
// names in the app's five languages, years, capital, other names) with, from the app's own maps, the old map each is
// largest on, where it lies there and which countries of today are in its place.
//   - public/data/history/world_*.json: the 54 old maps of Borders through time.
//   - public/data/base/countries-50m.json: today's countries (one is counted when a tenth of its land was inside, or
//     a tenth of the state was in it).
// Usage: node scripts/data/search/build-past.mjs          writes public/data/search/past.json
//        node scripts/data/search/build-past.mjs --check  the file is what past.mjs and the maps give, and in order
//        node scripts/data/search/build-past.mjs --list   what it found, to read through
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoArea, geoBounds, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import { PAST, CAPITALS } from './past.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'public/data/search/past.json');
const H = path.join(ROOT, 'public/data/history');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const meta = read(path.join(ROOT, 'public/data/base/countries-meta.json'));
const snaps = read(path.join(H, 'index.json')).snapshots;
const bad = [], say = (id, m) => bad.push(`${id}: ${m}`);

// The old maps' lands, read when asked for.
const maps = new Map();
const mapOf = (year) => {
  if (!maps.has(year)) {
    const s = snaps.find((x) => x.year === year);
    const t = s && read(path.join(H, s.file));
    maps.set(year, t ? feature(t, t.objects.world).features.filter((f) => f.properties.n) : null);
  }
  return maps.get(year);
};
const km2 = (f) => (f.area ??= geoArea(f) * 6371 * 6371);
const under = (f, k) => (k[0] === '*' ? f.properties.n === k.slice(1) || f.properties.s === k.slice(1) : f.properties.n === k);

// The map's own odd bits: not countries to name (bases, disputed specks, no one's land).
const NOT = new Set(['ESB', 'WSB', 'KAS', 'SPI', 'BRT', 'USG', 'CSI', 'CLP', 'ATC', 'PGA', 'BJN', 'SER', 'SCR', 'ATA', 'UMI', 'IOA', 'ATF', 'HMD']);

// Points spread over each of today's countries.
const today = [];
{
  const t = read(path.join(ROOT, 'public/data/base/countries-50m.json'));
  const key = Object.keys(t.objects)[0];
  for (const f of feature(t, t.objects[key]).features) {
    const id = f.id ?? f.properties?.id ?? f.properties?.a3;
    if (!meta[id] || NOT.has(id)) continue;
    const [[w, s], [e, n]] = geoBounds(f), wide = (e - w + 360) % 360 || 0.1, pts = [];
    // A point for every 20,000 km² of a big country, so that a small state inside it counts.
    const want = Math.max(40, Math.min(600, Math.round((geoArea(f) * 6371 * 6371) / 20000)));
    // One grid over its box, fine enough for as many points as wanted; a finer one if the shape is thin.
    const box = ((wide * Math.PI) / 180) * (Math.sin((n * Math.PI) / 180) - Math.sin((s * Math.PI) / 180));
    for (let k = Math.min(110, Math.ceil(Math.sqrt((want * box) / geoArea(f)) * 1.1)), go = 0; go < 3 && pts.length < want / 2; go++, k = Math.min(160, k * 2)) {
      pts.length = 0;
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
        const p = [((w + (wide * (i + 0.5)) / k + 540) % 360) - 180, s + ((n - s) * (j + 0.5)) / k];
        if (geoContains(f, p)) pts.push(p);
      }
    }
    if (!pts.length) pts.push([meta[id].lx, meta[id].ly]);
    const step = Math.max(1, pts.length / want);
    today.push({ id, area: geoArea(f) * 6371 * 6371, pts: Array.from({ length: Math.min(want, pts.length) }, (_, i) => pts[Math.floor(i * step)]) });
  }
}
const admin1 = (() => { const t = read(path.join(ROOT, 'public/data/base/admin1.json')); return feature(t, t.objects.admin1).features; })();

/** The middle of some lands, weighted by size, and how many degrees they span about it. */
function frame(fs) {
  // Far specks (an island colony, French Guiana beside France) do not widen the view.
  const parts = fs.flatMap((f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]).map((c) => { const p = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: c } }; return { p, a: geoArea(p), of: f }; }));
  const big = Math.max(...parts.map((x) => x.a)), home = new Map();
  for (const x of parts) if (x.a > (home.get(x.of)?.a ?? 0)) home.set(x.of, x);
  const near = (x) => { const h = home.get(x.of); return h === x || geoDistance(geoCentroid(x.p), geoCentroid(h.p)) < 0.45; };
  const main = parts.filter((x) => x.a >= big * 0.02 && near(x)).map((x) => x.p);
  const all = { type: 'FeatureCollection', features: main };
  const [lon, lat] = geoCentroid(all);
  const [[w, s], [e, n]] = geoBounds(all), wide = ((e - w + 360) % 360 || 360) * Math.cos((lat * Math.PI) / 180);
  return [lon, lat, Math.min(150, Math.max(1, wide, n - s))];
}
const inBox = (f, [lon, lat]) => { const [[w, s], [e, n]] = (f.bb ??= geoBounds(f)); return lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e); };

const rows = [];
for (const x of PAST) {
  const [from, to] = x.years;
  if (!(from < to || (from === to && x.id === 'california-republic'))) say(x.id, `years ${from} to ${to}`);
  let year = 0, keys = [], land = [];
  if (x.on) {
    const asked = x.on.split(';').map((k) => { const m = k.match(/^(-?\d+):(.+)$/); return m ? [Number(m[1]), m[2]] : [null, k]; });
    const by = new Map();
    for (const [y, k] of asked) {
      let hit = false;
      for (const yy of y === null ? snaps.map((s) => s.year) : [y]) {
        const fs = mapOf(yy)?.filter((f) => under(f, k)) ?? [];
        // Without a year: only maps of its own time (or the nearest, for one that fell between two).
        if (!fs.length) continue;
        hit = true;
        if (!by.has(yy)) by.set(yy, { keys: [], land: new Set() });
        by.get(yy).keys.push(k); for (const f of fs) by.get(yy).land.add(f);
      }
      if (!hit) say(x.id, `"${k}"${y === null ? '' : ` on the map of ${y}`} is on no map`);
    }
    const size = (e) => [...e[1].land].reduce((a, f) => a + km2(f), 0);
    const all = [...by].sort((a, b) => size(b) - size(a)), own = all.filter(([y]) => y >= from - 40 && y <= to + 40), then = all.filter(([y]) => y >= from && y <= to);
    // A map of its own time first; then one a few years off.
    const best = (then.length ? then : own.length ? own : all)[0];
    if (best) {
      year = best[0]; keys = best[1].keys; land = [...best[1].land];
      if (!own.length) say(x.id, `only on maps of ${all.map((a) => a[0]).join(', ')}, not of ${from} to ${to}`);
    }
  }
  const parts = [];
  if (x.regions) {
    const [c, list] = x.regions.split(':');
    for (const n of list.split(',')) { const f = admin1.find((r) => r.properties.a === c && r.properties.n === n); if (f) parts.push(f); else say(x.id, `no region "${n}" in ${c}`); }
  }
  // Today's countries there.
  let ids = x.today ? x.today.split(' ') : [];
  for (const id of ids) if (!meta[id]) say(x.id, `unknown country ${id}`);
  if (!x.today) {
    const size = land.reduce((a, f) => a + km2(f), 0);
    // A tenth of the country was in it, or a tenth of it was in the country.
    ids = today.map((c) => { const share = c.pts.filter((p) => land.some((f) => inBox(f, p) && geoContains(f, p))).length / c.pts.length; return [c.id, share, share * c.area]; })
      .filter(([, share, of]) => share >= 0.1 || of >= size * 0.1).sort((a, b) => b[2] - a[2]).map(([id]) => id);
    if (!ids.length) say(x.id, 'no country of today');
  }
  const shapes = land.length ? land : parts.length ? parts : ids.map((id) => countryShape(id)).filter(Boolean);
  const [lon, lat, span] = x.at ?? frame(shapes);
  if (new Set(x.n.map((n) => n.trim())).size < 1 || x.n.some((n) => !n.trim() || /['?]|\s{2}/.test(n))) say(x.id, `names ${x.n.join(' / ')}`);
  const [cen, ces] = x.capital ? x.capital.split('/') : ['', ''];
  if (x.capital && !ces) say(x.id, 'the capital in Spanish');
  rows.push([x.id, x.kind ?? '', from, to, cen, ces === cen ? 0 : ces, ...x.n.map((n, i) => (i && n === x.n[0] ? 0 : n)), x.aka ?? '', year, keys.join('|'), ids.join(','), x.regions ?? '', Math.round(lon * 10) / 10, Math.round(lat * 10) / 10, Math.round(span)]);
  if (process.argv.includes('--list')) console.log(`${x.id} ${from}..${to} | map ${year || '-'}${year && (year < from || year > to) ? ' (!)' : ''} ${keys.join('|')} ${Math.round(land.reduce((a, f) => a + km2(f), 0) / 1000)}k | ${x.today ? 'said' : 'found'} ${ids.join(' ')} | ${rows.at(-1).slice(-3).join(' ')}`);
}
function countryShape(id) { const t = (countryShape.t ??= (() => { const j = read(path.join(ROOT, 'public/data/base/countries-50m.json')); return new Map(feature(j, j.objects[Object.keys(j.objects)[0]]).features.map((f) => [f.id ?? f.properties?.id, f])); })()); return t.get(id); }

for (const k of Object.keys(CAPITALS)) if (!rows.some((r) => (r[4] || '').split(/[,()]+/).some((x) => x.trim() === k))) say(k, 'is not a capital here');
const twice = new Set();
for (const x of PAST) { if (twice.has(x.id)) say(x.id, 'twice'); twice.add(x.id); }
const text = `{"about":"Written by hand, with the maps of public/data/history (see SOURCES.md), by scripts/data/search/build-past.mjs","fields":["id","kind","from","to","capital","capital_es","en","es","pt","fr","de","aka","map","keys","today","regions","lon","lat","span"],"rows":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n],"capitals":${JSON.stringify(Object.fromEntries(Object.entries(CAPITALS).map(([k, v]) => [k, v.split(' / ')])))}}\n`;
if (bad.length) { console.error(`past.json: ${bad.length} problems\n  ${bad.join('\n  ')}`); process.exit(1); }
if (process.argv.includes('--check')) {
  if (fs.readFileSync(OUT, 'utf8') !== text) { console.error('past.json is out of date: run node scripts/data/search/build-past.mjs'); process.exit(1); }
  console.log(`past.json: ${rows.length} countries and peoples of the past, in order`);
} else { fs.writeFileSync(OUT, text); console.log(`${rows.length} rows, ${Math.round(text.length / 1024)} kB`); }
