# Cities of the past

Built by `scripts/data/cities/build-cities.mjs` and `build-modern.mjs` (the format of the hand-written files is in `scripts/data/cities/ancient/README.md` and `scripts/data/cities/modern/README.md`).

| File | What | Source |
|---|---|---|
| `ancient.json` | 300 towns and cities of history (v0.68.0): their names of the time, the people living there over time, their monuments with the years they were built and destroyed, what they are today | Written for the app from historians' and archaeologists' estimates (Chandler's *Four Thousand Years of Urban Growth*, Modelski's *World Cities*, and each city's excavators and historians, named for each city in its `src`); each city's Wikidata (CC0) item, matched through QLever by `fetch-cities.mjs`, for its picture and its names in Portuguese, French and German |
| `modern.json` | Today's big cities at past dates (v0.69.0): the app's cities of 300,000 people or more and its capitals (Natural Earth), each with the year it began as a town, its names of the time and its people over time | Written for the app from historians' estimates and censuses (Chandler's *Four Thousand Years of Urban Growth*, Bairoch, Modelski and national censuses, named in the file's `sources`; `scripts/data/cities/modern/`); census numbers from Wikidata (CC0, population with a date, P1082 with P585), matched through QLever by `fetch-modern.mjs` |

**People** are estimates, rounded, or censuses (today's cities); between two numbers the app draws a straight line. **Pictures** are files on Wikimedia Commons (P18), loaded by the browser; each one's licence and author are read live from Commons and shown under it.
