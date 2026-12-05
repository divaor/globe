# Cities of the past: the hand-written files

One file a region (`mesopotamia-persia.json`, `africa.json`, `europe.json`, `asia.json`, `americas.json`), each
`{ "cities": [ … ] }`. Check a file with

    node scripts/data/cities/build-cities.mjs --check-file scripts/data/cities/ancient/<file>.json

Which cities: places founded before 1500 that were towns or cities in the past and are known for it: the great cities of their time,
capitals, the cities of the ancient writers, and the ruins people visit. Some are ruins today (Ur, Troy,
Teotihuacan), some are still lived in (Rome, Athens, Damascus, Varanasi), some are under the sea (Heracleion)
or under a later city with another name (Tenochtitlan under Mexico City).

## A city

```json
{
  "id": "teotihuacan",
  "name": { "en": "Teotihuacan", "es": "Teotihuacán" },
  "names": [ { "from": -1000, "to": 1300, "en": "…", "es": "…" } ],
  "at": [-98.8436, 19.6925],
  "from": -100, "to": 650,
  "today": "ruins",
  "todayName": { "en": "San Juan Teotihuacán", "es": "San Juan Teotihuacán" },
  "culture": { "en": "Teotihuacan civilisation", "es": "Civilización teotihuacana" },
  "pop": [[-100, 5000], [1, 30000], [200, 80000], [450, 125000], [550, 75000], [650, 20000]],
  "text": { "en": "…", "es": "…" },
  "sights": [ { "en": "Pyramid of the Sun", "es": "Pirámide del Sol", "from": 200 }, { "en": "…", "es": "…", "from": -100, "to": 550 } ],
  "events": [ { "y": 550, "en": "The centre is burnt and the city empties", "es": "El centro arde y la ciudad se vacía" } ],
  "area": { "ha": 2000, "y": 450 },
  "whs": 414,
  "sources": ["Cowgill 2015, Ancient Teotihuacan", "Millon 1973"]
}
```

- **id**: a short slug, unique in all the files (`ur`, `babylon`, `thebes-egypt`, `thebes-greece`).
- **name**: the name the reader knows the place by (British English and Latin American Spanish).
- **names** (optional): the names of the time, each with the years it was used (`to` may be left out for "until
  today"). At a date, the map shows the name of the time: `Byzantium` (−667 to 330), `Constantinople` (330 to 1930),
  `Istanbul`. When there are no `names`, the map always shows `name`.
- **at**: `[longitude, latitude]` of the centre of the ancient city, to 3 or 4 decimals.
- **from**: the year it became a town (the first settlement worth calling one); **to**: the year it was left or
  destroyed for good, `null` if it is still lived in. BC years are negative, there is no year 0 (1 BC is `-1`).
  `"c": true` when the years are rough guesses.
- **today**: `ruins` (left, the ruins can be seen), `city` (still a city or a town), `village` (a village or a
  small town on or by the site), `underwater` (under the sea or a lake), `buried` (under a later city or lost, its
  place known), `lost` (where it was is not known for sure: `at` is a best guess).
- **todayName** (optional): the place today when it has another name (Thebes → Luxor, Byzantium → Istanbul,
  Tenochtitlan → Mexico City, Pataliputra → Patna).
- **culture**: the people or civilisation that built it (up to 60 characters).
- **pop**: the estimated number of people living there, `[year, people]`, oldest first, 2 to 12 points; the app
  draws straight lines between the points, so give the points where the curve turns (the peak, a fall, a sack).
  Round numbers: these are scholars' estimates (Chandler, Modelski, Morris, the excavators' own figures), not counts.
  The first point is at or after `from`; give a last point near `to` for a city that was left, and one for
  today (the city itself, not its metropolitan area) for a city still lived in.
- **text**: what the city was and why it matters, one or two sentences, up to 260 characters.
- **sights**: 1 to 6 of the buildings it was known for, each with the year it was built (`from`) and, if it is gone,
  the year it was destroyed (`to`). At a date, the card shows which stood then and which were not built yet ("Pyramid
  of the Sun: not built yet (about AD 200)"). `"c": true` on a sight when its year is rough.
- **events**: 2 to 8 moments of its history `{y, en, es}`, oldest first: founded, capital of an empire, sacked, a
  famous battle, left. Each up to 120 characters. At a date, the card shows the last two before the date.
- **area** (optional): how big the city was at its height, in hectares, and the year (`"c": true` if rough).
- **whs** (optional): the UNESCO World Heritage number of the site the city is part of (the checker shows the
  nearest site in the app's list to help).
- **sources**: 1 to 4 books or papers the estimates come from (not Wikipedia).

The checker fails on a missing field, a wrong year, a `pop` out of order or outside `from`…`to`, Spanish the same as
English, an `at` far from the region, or an id used twice; it warns about long texts and a city 3 km or less from
another one.
