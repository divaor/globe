# Cities of the past (v0.68.0)

`build-cities.mjs` builds `public/data/cities/ancient.json` from the hand-written files in `ancient/` (one a region;
their format in `ancient/README.md`) and the Wikidata answers in `wikidata-cities.json`.

    node scripts/data/cities/build-cities.mjs --check-file scripts/data/cities/ancient/<region>.json   # check one file
    NODE_USE_ENV_PROXY=1 node scripts/data/cities/fetch-cities.mjs                                  # ask Wikidata (through QLever)
    node scripts/data/cities/build-cities.mjs                                                       # build
    node scripts/data/cities/build-cities.mjs --check                                               # in check:data

- **By hand:** each city's years, names of the time, people over time (scholars' estimates, rounded, `"c": true`
  where rough), monuments with the years they were built and destroyed, moments of history, what it is today and its
  World Heritage site (checked against `public/data/layers/heritage.json`), with the books it comes from.
- **From Wikidata (CC0):** `fetch-cities.mjs` matches each city to the item with its name (or a name of the time) as a
  label within 25 km of it, the best known first, and keeps its picture (P18) and its labels in Portuguese, French and
  German. The answers are kept in `.cache/cities`; delete that folder to ask again after the files change.
- **Names:** the build adds the cities' Portuguese, French and German names to `public/data/i18n/<lang>-data.json`
  where those lack them (a name already there is kept); `--check` fails if one is missing.
- **In the app:** `src/then/cities.ts` (the data and the city's card), `src/layers/packs/ancient.ts` (the filter) and
  the Time machine's names of the date (`src/then/machine.ts`). A city still lived in has its height from its past,
  up to 1800.
