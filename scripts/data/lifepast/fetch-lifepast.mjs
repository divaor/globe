// Downloads what Life in the past (v0.69.0) takes from data, into .cache/lifepast/ (build-lifepast.mjs reads it):
// - Gapminder Fast Track (CC BY 4.0), by country from 1800: life expectancy (lex), income per person (gdp_pcap,
//   2017 international dollars) and children dying before 5 (per 1,000 born);
// - Our World in Data, "Political regime" (Regimes of the World, from V-Dem; CC BY 4.0), by country from 1789.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/lifepast/fetch-lifepast.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = path.join(ROOT, '.cache/lifepast');
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';
const GM = 'https://raw.githubusercontent.com/open-numbers/ddf--gapminder--fasttrack/master/countries_etc_datapoints/';
const FILES = {
  'gm-lex.csv': `${GM}ddf--datapoints--lex--by--country--time.csv`,
  'gm-gdp.csv': `${GM}ddf--datapoints--gdp_pcap--by--country--time.csv`,
  'gm-child.csv': `${GM}ddf--datapoints--child_mortality_0_5_year_olds_dying_per_1000_born--by--country--time.csv`,
  'owid-regime.csv': 'https://ourworldindata.org/grapher/political-regime.csv?v=1&csvType=full&useColumnShortNames=true',
};
fs.mkdirSync(DIR, { recursive: true });
for (const [name, url] of Object.entries(FILES)) {
  const out = path.join(DIR, name);
  if (fs.existsSync(out) && fs.statSync(out).size > 1000) { console.log(`${name}: kept`); continue; }
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  fs.writeFileSync(out, await res.text());
  console.log(`${name}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
  await new Promise((r) => setTimeout(r, 1000));
}
