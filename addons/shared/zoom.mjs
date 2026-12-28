// The camera's scale for the packs' builders. They write a zoom on the scale the add-on docs had until v0.100.0
// (5 a country, 8 a city, 12 a street); the map's own is a plain scale: 16 a country, 40 a region, 400 a city, the closest.
import { okLonLat } from './util.mjs';

/** A zoom of the old docs' scale on the map's own. */
export const mapZoom = (z) => Math.round(Math.min(400, z <= 1 ? z : 2 ** (z - 1)) * 100) / 100;

/**
 * Every `zoom` in a pack (or a part of it) on the map's scale, at most `max` (Mundora before 0.100.0 stops at 40). A story
 * marked `_realZoom` is on the map's scale already. An object used in two places (two questions with one answer's map) is
 * converted once.
 */
export function zoomsToMap(x, { max = 400, convert = true, seen = new WeakSet() } = {}) {
  if (!x || typeof x !== 'object' || seen.has(x)) return;
  seen.add(x);
  if (Array.isArray(x)) { for (const y of x) zoomsToMap(y, { max, convert, seen }); return; }
  const own = convert && !x._realZoom;
  delete x._realZoom;
  for (const [k, v] of Object.entries(x)) {
    if (k === 'zoom' && typeof v === 'number') x[k] = Math.min(max, own ? mapZoom(v) : v);
    else if (k !== 'space') zoomsToMap(v, { max, convert: own, seen });
  }
}

const R = Math.PI / 180;
const kmApart = ([a, b], [c, d]) => 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(((d - b) * R) / 2) ** 2 + Math.cos(b * R) * Math.cos(d * R) * Math.sin(((c - a) * R) / 2) ** 2)));
/**
 * Time travel's steps, on the map's scale: no closer than `max` (nearer, its coasts are too coarse), and a step with a
 * move far enough out to see where it starts (a phone shows about 7,800 km / zoom to each side), but never farther than `min`.
 */
export function fitSteps(stories, { max = 200, min = 5 } = {}) {
  for (const s of stories) for (const st of s.steps) {
    if (!okLonLat(st.at) || st.zoom == null) continue;
    st.zoom = Math.min(max, st.zoom);
    const far = Math.max(0, ...(st.moves ?? []).flatMap((m) => (m.path ?? []).filter(okLonLat).map((p) => kmApart(p, st.at))));
    if (far) st.zoom = Math.round(Math.min(st.zoom, Math.max(min, 6000 / far)) * 100) / 100;
  }
}
