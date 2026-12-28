// Natural Earth's populated places with a wrong name (v0.42.0). Every builder that reads
// ne_10m_populated_places runs its features through fixPlaces() first, so the map's city names, the Master the
// world decks and the names in other languages all get the right one.
//   - Maradi (Niger) is written "Niamey" in NAME and NAME_EN (its other languages and NAMEASCII say Maradi): the
//     capitals question showed Niamey twice.
//   - Colón (Panama) has "Bucaramanga" (a city in Colombia) as its English name.
//   - Oujda (Morocco) has "Taza" (another Moroccan city) as its English name.
//   - Bose (Baise, China) has Baicheng's names (a city in Jilin, 2,500 km away) in English and other languages.
const PLACE_FIX = {
  1159149391: { NAME: 'Maradi', NAME_EN: 'Maradi' },
  1159146487: { NAME_EN: 'Colón' },
  1159149507: { NAME_EN: 'Oujda' },
  1159149783: { NAME_EN: 'Baise', NAME_ES: 'Baise', NAME_PT: 'Baise', NAME_FR: 'Baise', NAME_DE: 'Baise' },
};

/** Corrects the known wrong names in a populated-places FeatureCollection (in place) and returns it. */
export function fixPlaces(fc) {
  for (const f of fc.features) {
    const fix = PLACE_FIX[f.properties.NE_ID];
    if (fix) Object.assign(f.properties, fix);
  }
  return fc;
}

// Natural Earth's countries with a wrong or former name (v0.102.1), by ADM0_A3. build-base.mjs and i18n/names.mjs run the
// countries through fixCountries() first.
//   - The Spratly Islands have the names and the Wikidata item of Wake Island, 5,000 km away.
//   - Nauru's official name is Naoero since 2026 (UNTERM; its codes NR and NRU stay).
const all = (n) => ({ NAME: n, NAME_LONG: n, ADMIN: n, ABBREV: n, SOVEREIGNT: n, NAME_EN: n, NAME_ES: n, NAME_PT: n, NAME_FR: n, NAME_DE: n });
const COUNTRY_FIX = {
  PGA: { NAME_EN: 'Spratly Islands', NAME_ES: 'Islas Spratly', NAME_PT: 'Ilhas Spratly', NAME_FR: 'Îles Spratleys', NAME_DE: 'Spratly-Inseln', WIKIDATAID: 'Q215664' },
  NRU: all('Naoero'),
};

/** Corrects the known wrong names in a countries FeatureCollection (in place) and returns it. */
export function fixCountries(fc) {
  for (const f of fc.features) Object.assign(f.properties, COUNTRY_FIX[f.properties.ADM0_A3]);
  return fc;
}
