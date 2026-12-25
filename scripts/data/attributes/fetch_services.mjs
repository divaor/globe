// Water, toilets and cooking by country (v0.94.0), from the World Bank's open data (api.worldbank.org, no key):
// the WHO/UNICEF Joint Monitoring Programme's figures for water and sanitation, and the WHO's for cooking.
// Writes scripts/data/attributes/services_wb.json: for each series, { ISO: [value, year] }, the latest year of each country.
//
//   node scripts/data/attributes/fetch_services.mjs        (NODE_USE_ENV_PROXY=1 behind a proxy)
//   python3 -I scripts/data/attributes/services.py         then puts them into public/data/attributes/countries.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** A figure older than this is left out: the map would call an old survey today. */
const FROM = 2019;
const SERIES = {
  water_safe_pct: 'SH.H2O.SMDW.ZS', water_basic_pct: 'SH.H2O.BASW.ZS',
  toilet_safe_pct: 'SH.STA.SMSS.ZS', toilet_basic_pct: 'SH.STA.BASS.ZS', no_toilet_pct: 'SH.STA.ODFC.ZS',
  clean_cooking_pct: 'EG.CFT.ACCS.ZS',
};
const names = JSON.parse(fs.readFileSync(path.join(HERE, '../../../public/data/attributes/countries.json'), 'utf8')).data;
const out = { source: 'World Bank Open Data (api.worldbank.org), from the WHO/UNICEF Joint Monitoring Programme (water, toilets) and the WHO (cooking)', updated: '', world: {}, data: {} };
await Promise.all(Object.entries(SERIES).map(async ([key, id]) => {
  const r = await fetch(`https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&date=${FROM}:2030&per_page=20000`, { headers: { 'User-Agent': 'data-build-script/1.0' } });
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`);
  const [head, rows] = await r.json();
  if (head.pages > 1) throw new Error(`${id}: more than one page`);
  out.updated = [out.updated, head.lastupdated].sort().pop();
  const latest = {};
  for (const x of rows) {
    if (x.value == null) continue;
    const iso = x.countryiso3code, y = Number(x.date);
    if (iso !== 'WLD' && !names[iso]) continue;
    if (!latest[iso] || y > latest[iso][1]) latest[iso] = [Math.round(x.value * 10) / 10, y];
  }
  out.world[key] = latest.WLD; delete latest.WLD;
  out.data[key] = Object.fromEntries(Object.entries(latest).sort(([a], [b]) => (a < b ? -1 : 1)));
}));
out.data = Object.fromEntries(Object.keys(SERIES).map((k) => [k, out.data[k]]));
out.world = Object.fromEntries(Object.keys(SERIES).map((k) => [k, out.world[k]]));
fs.writeFileSync(path.join(HERE, 'services_wb.json'), `${JSON.stringify(out, null, 1).replace(/\[\s+([\d.]+),\s+(\d+)\s+\]/g, '[$1, $2]')}\n`);
for (const k of Object.keys(SERIES)) console.log(k, Object.keys(out.data[k]).length, 'countries; the world', out.world[k]?.join(' in '));
