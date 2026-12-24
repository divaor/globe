# The search box's places (`places.json`)

3,700 mountains, volcanoes, ranges, deserts, plains, rivers, lakes, seas, bays, straits, capes, islands, regions and
famous buildings, in English, Spanish, Portuguese, French and German, with their other names. Built by
`scripts/data/search/build-places.mjs`; the search box (`src/search/places.ts`) loads it when it opens.

- **Natural Earth** 1:10m physical vectors (geography regions, marine areas, elevation points, rivers and lake
  centrelines, lakes): places, names in five languages, heights and Wikidata ids. Public domain.
- **Written by hand** (`scripts/data/search/hand.mjs`): continents, parts of countries (England, Catalonia), regions people
  speak of (the Middle East), waterfalls, capes, poles, parts of cities, islands Natural Earth leaves out, the names of
  the biggest rivers, and other names (Ayers Rock, Chomolungma). Disputed regions carry no country.
- **The app's own data**: famous structures (`structures/items.json`) and buildings from the art guide
  (`artguide/architecture.json`, Wikidata, CC0) known in at least 30 Wikipedias that no filter shows.

The everyday names of countries, cities, languages, currencies, organisations and the rest (UK, NYC, Tagalog, Burma) are
written by hand in `src/search/aliases.ts`.
