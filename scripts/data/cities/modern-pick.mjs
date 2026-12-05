// Which of today's cities the Time machine shows at past dates (v0.69.0): those of the app's base map with 300,000
// people or more, and every national capital, less any within 15 km of a city of the past still lived in (Rome,
// Paris and London are in scripts/data/cities/ancient/ already) or within 8 km of a bigger one already taken (a twin
// city or a suburb: Jersey City by New York). Shared by fetch-modern.mjs and build-modern.mjs.
import fs from 'node:fs';
import path from 'node:path';

export const km = (a, b) => {
  const r = Math.PI / 180;
  const s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};

/** [{name, es, at, pop, country, admin1, capital, minZoom}] in the order they were taken: national capitals, then the biggest first. */
export function pickModern(root) {
  const base = JSON.parse(fs.readFileSync(path.join(root, 'public/data/base/cities.json'), 'utf8'));
  const F = Object.fromEntries(base.fields.map((f, i) => [f, i]));
  const dir = path.join(root, 'scripts/data/cities/ancient');
  const ancient = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).cities)
    .filter((c) => c.to == null);
  const picked = [];
  for (const r of [...base.rows].sort((a, b) => (b[F.capital] === 2) - (a[F.capital] === 2) || b[F.pop] - a[F.pop])) {
    if (!(r[F.pop] >= 300000 || r[F.capital] === 2)) continue;
    const at = [r[F.lon], r[F.lat]];
    if (ancient.some((c) => km(c.at, at) < 15)) continue;
    if (picked.some((p) => km(p.at, at) < 8)) continue;
    // The same city twice in the base map (two Jingmen Cities in Hubei): the bigger only.
    if (picked.some((p) => p.name === r[F.name] && p.country === r[F.country] && p.admin1 === (r[F.admin1] || null))) continue;
    picked.push({ name: r[F.name], es: r[F.name_es] || null, at, pop: r[F.pop], country: r[F.country], admin1: r[F.admin1] || null, capital: r[F.capital], minZoom: r[F.minZoom] });
  }
  return picked;
}
