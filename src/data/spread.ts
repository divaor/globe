// The middle of a set of places spread over the globe, and how far they reach: what to fly to for a language's
// countries, a currency's or an organisation's (v0.89.0).
const rad = Math.PI / 180;

/** `area` in steradians. The span, in degrees, holds the nearest 85%: a far island does not shrink
 * the rest. Spread over the whole world (English), the middle is the first place given. */
export function spread(places: { lon: number; lat: number; area: number }[]): { lon: number; lat: number; span: number } | null {
  if (!places.length) return null;
  const xyz = (p: { lon: number; lat: number }) => [Math.cos(p.lat * rad) * Math.cos(p.lon * rad), Math.cos(p.lat * rad) * Math.sin(p.lon * rad), Math.sin(p.lat * rad)];
  const sum = [0, 0, 0];
  for (const p of places) xyz(p).forEach((v, i) => { sum[i] += v * p.area; });
  const len = Math.hypot(...sum) || 1, mid = sum.map((v) => v / len);
  const far = places.map((p) => ({ area: p.area, d: Math.acos(Math.max(-1, Math.min(1, xyz(p).reduce((s, v, i) => s + v * mid[i], 0)))) / rad + Math.sqrt(p.area / Math.PI) / rad })).sort((a, b) => a.d - b.d);
  const all = far.reduce((s, x) => s + x.area, 0);
  let seen = 0, span = 1.2;
  for (const x of far) { span = Math.max(span, 2 * x.d); seen += x.area; if (seen >= all * 0.85) break; }
  if (span > 140) return { lon: places[0].lon, lat: places[0].lat, span: 180 };
  return { lon: Math.atan2(mid[1], mid[0]) / rad, lat: Math.asin(mid[2]) / rad, span: Math.min(180, span) };
}
