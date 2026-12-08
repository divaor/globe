// OpenStreetMap helpers for the 3D cities (v0.82.0): read the XML of the OSM API's /map call (nodes, ways and their
// tags, as data only) and turn longitude and latitude into metres on a local plane around a centre.
import { readFileSync } from 'node:fs';

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tagsOf = (body) => { const t = {}; for (const m of (body ?? '').matchAll(/<tag k="([^"]*)" v="([^"]*)"\/>/g)) t[unesc(m[1])] = unesc(m[2]); return t; };

/** Nodes (id → {lon, lat, tags}) and ways ({id, nd: node ids, tags}) of one or more OSM XML files, merged. */
export function readOsm(...paths) {
  const nodes = new Map(), ways = new Map();
  for (const p of paths) {
    const x = readFileSync(p, 'utf8');
    for (const m of x.matchAll(/<node id="(\d+)"[^>]*?lat="([-\d.]+)" lon="([-\d.]+)"(?:\/>|>([\s\S]*?)<\/node>)/g)) nodes.set(m[1], { id: m[1], lat: +m[2], lon: +m[3], tags: tagsOf(m[4]) });
    for (const m of x.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) ways.set(m[1], { id: m[1], nd: [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map((a) => a[1]), tags: tagsOf(m[2]) });
  }
  return { nodes, ways };
}

/** Metres east and north of a centre, on a plane (fine for a few kilometres). */
export function localPlane(lon0, lat0) {
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  return { kx, ky, xy: (lon, lat) => [(lon - lon0) * kx, (lat - lat0) * ky], ll: (x, y) => [lon0 + x / kx, lat0 + y / ky] };
}
