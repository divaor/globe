# Today's cities at past dates: the hand-written files

At a past date the Time machine shows today's big cities that already existed then (New York in 1815, Montreal,
Buenos Aires), with their name of the time and how many people lived there. The cities are those of
`modern-pick.mjs`: every city of the app with 300,000 people or more and every national capital, less those the
cities of the past already hold (Rome, Paris and London are in `../ancient/`).

Wikidata (`../wikidata-modern.json`, from `fetch-modern.mjs`) gives a founding year and census numbers for many of
them, but its founding year is often an administrative date (Tokyo 1868, when Edo was renamed; Singapore 1965). These
files correct and complete it. One file a region: `americas-oceania.json`, `europe-africa-mideast.json`, `asia.json`,
each `{ "sources": [ … ], "cities": [ … ] }`, the cities in the order of the lists in `.cache/cities-modern/todo/`.

    node scripts/data/cities/build-modern.mjs --check-file scripts/data/cities/modern/<region>.json   # check one file
    node scripts/data/cities/build-modern.mjs                                                       # build
    node scripts/data/cities/build-modern.mjs --check                                               # in check:data

## A city

```json
{
  "name": "New York City", "country": "USA",
  "from": 1624,
  "names": [{ "to": 1664, "en": "New Amsterdam", "es": "Nueva Ámsterdam" }],
  "pop": [[1650, 1500], [1700, 5000]],
  "began": { "en": "A Dutch fur-trading post on the tip of Manhattan, on Lenape land", "es": "Un puesto holandés de comercio de pieles en la punta de Manhattan, en tierra lenape" }
}
```

- **name**, **country**: exactly as in the list (they are the key).
- **admin1**: only when two cities of the list share a name in one country (Columbia, South Carolina and Missouri;
  Suzhou, Jiangsu and Anhui): their state or province as the list's base map writes it, one entry each.
- **from**: the year it became a town: the first lasting settlement that today's city grew from without a break
  (a colonial foundation, a fort, a mission, a trading post, a market town, a village that became the city). BC years
  are negative. A Native town counts when today's city grew from it (Cusco, Bogotá's Bacatá: say so in `began`).
  A city built new on empty land has its building year (Brasília 1960, Abuja 1976, Canberra 1913). `"c": true` when
  the year is a rough guess (an old town whose start is not known: give the century).
- **names** (optional): the names it had before, each `{ "to": year, "en": …, "es": … }` (the year the name changed;
  `"from"` too when it had another name before that one; `es` may be left out when it is the same). Oldest first.
  At a date before `to`, the map shows that name: Edo before 1868, New Amsterdam before 1664, York before 1834
  (Toronto), Bombay before 1995, Leningrad 1924–1991. Only real names of the town, not of the country.
- **pop** (optional): how many people lived there before 1950, `[year, people]`, oldest first, up to 10 points: the
  city itself, not its region. Censuses and scholars' estimates (Chandler 1987, Bairoch 1988, Modelski 2003,
  national censuses), rounded. Give the points that Wikidata's column lacks or gets wrong: the first ones after the
  founding, a city's 1800 and 1850, the big changes. Leave out what you do not know: a missing number is better than
  an invented one.
- **began**: how it began, in one short sentence (up to 120 characters; the Spanish up to 140). Needed for capitals
  and cities of 1,000,000 people or more; welcome for the others.
- **census** (optional): `false` when Wikidata's census column is wrong for this city (another place with the same
  name, or the numbers of a much larger area).
- **skip** (optional): a short reason when the place should not be shown at past dates on its own (it is a part of
  another city on the list, or a new town merged from older ones that are listed).

Every city of the list should have an entry: the checker lists those missing. Sources: 1 to 8 books, papers or
datasets for the whole file in `sources` (not Wikipedia).
