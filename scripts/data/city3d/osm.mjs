// OpenStreetMap helpers for the 3D cities (v0.82.0): read the XML of the OSM API's /map call (nodes, ways and their
// tags, as data only) and turn longitude and latitude into metres on a local plane around a centre.
import { readFileSync } from 'node:fs';

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tagsOf = (body) => { const t = {}; for (const m of (body ?? '').matchAll(/<tag k="([^"]*)" v="([^"]*)"\/>/g)) t[unesc(m[1])] = unesc(m[2]); return t; };

/** Nodes (id → {lon, lat, tags}), ways ({id, nd: node ids, tags}) and relations ({id, members: [{type, ref, role}],
 * tags}; v0.83.0) of one or more OSM XML files, merged. */
export function readOsm(...paths) {
  const nodes = new Map(), ways = new Map(), relations = new Map();
  for (const p of paths) {
    const x = readFileSync(p, 'utf8');
    for (const m of x.matchAll(/<node id="(\d+)"[^>]*?lat="([-\d.]+)" lon="([-\d.]+)"(?:\/>|>([\s\S]*?)<\/node>)/g)) nodes.set(m[1], { id: m[1], lat: +m[2], lon: +m[3], tags: tagsOf(m[4]) });
    for (const m of x.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) ways.set(m[1], { id: m[1], nd: [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map((a) => a[1]), tags: tagsOf(m[2]) });
    for (const m of x.matchAll(/<relation id="(\d+)"[^>]*>([\s\S]*?)<\/relation>/g)) relations.set(m[1], { id: m[1], members: [...m[2].matchAll(/<member type="(\w+)" ref="(\d+)" role="([^"]*)"\/>/g)].map((a) => ({ type: a[1], ref: a[2], role: a[3] })), tags: tagsOf(m[2]) });
  }
  return { nodes, ways, relations };
}

/** A multipolygon relation's rings ({outer: [node ids][], inner: [node ids][]}), its member ways joined end to end;
 * null when a member is missing or a ring does not close. */
export function relationRings(rel, ways) {
  const out = { outer: [], inner: [] };
  for (const role of ['outer', 'inner']) {
    const parts = [];
    for (const m of rel.members) if (m.type === 'way' && (m.role || 'outer') === role) { const w = ways.get(m.ref); if (!w) return null; parts.push([...w.nd]); }
    while (parts.length) {
      let ring = parts.shift();
      while (ring[0] !== ring.at(-1)) {
        const k = parts.findIndex((q) => q[0] === ring.at(-1) || q.at(-1) === ring.at(-1));
        if (k < 0) return null;
        const q = parts.splice(k, 1)[0];
        ring = ring.concat(q[0] === ring.at(-1) ? q.slice(1) : q.reverse().slice(1));
      }
      out[role].push(ring);
    }
  }
  return out.outer.length ? out : null;
}

/** Metres east and north of a centre, on a plane (fine for a few kilometres). */
export function localPlane(lon0, lat0) {
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  return { kx, ky, xy: (lon, lat) => [(lon - lon0) * kx, (lat - lat0) * ky], ll: (x, y) => [lon0 + x / kx, lat0 + y / ky] };
}
