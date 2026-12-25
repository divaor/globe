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

## Today's cities at past dates (v0.69.0)

`build-modern.mjs` builds `public/data/cities/modern.json`: at a past date the Time machine and the Cities of the past
filter also show today's big cities that already existed then (New York in 1815, York before it was Toronto), with
their names of the time and their people then.

    node scripts/data/cities/build-modern.mjs --check-file scripts/data/cities/modern/<region>.json   # check one file
    NODE_USE_ENV_PROXY=1 node scripts/data/cities/fetch-modern.mjs                                  # ask Wikidata (through QLever)
    node scripts/data/cities/build-modern.mjs                                                       # build
    node scripts/data/cities/build-modern.mjs --check                                               # in check:data

- **Which cities:** `modern-pick.mjs`: the app's cities of 300,000 people or more and its national capitals, less those
  the cities of the past hold (within 15 km of one still lived in) and twins within 8 km of a bigger one.
- **By hand** (`modern/*.json`, the format in `modern/README.md`): the year each began as a town, its earlier names,
  population estimates before 1950 and how it began. Wikidata's own founding year is used only where a city has no
  entry, and a city with neither is not shown at past dates.
- **From Wikidata (CC0):** `fetch-modern.mjs` matches each city to the item with its name as a label or alias within
  25 km (the best known first) and keeps its founding year and its population statements with a date. The answers
  are kept in `.cache/cities-modern`.
- **In the app:** `src/then/cities.ts` (the data and the card: the people then, from a census or between two counts,
  who ruled it, its names, how it began), `src/layers/packs/ancient.ts` and the Time machine's names of the date.
