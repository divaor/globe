# Life in the past (v0.69.0)

The data of the **Life in the past** filter: how people lived in each place on the Time machine's border maps.
For each place it gives life expectancy, income, food, government, languages, beliefs and women's lives, so a place
can be compared with home today, and the map can say where you would have wanted to live.

- **Hand-written profiles** (`past/*.json`, one file per world region) cover the past up to about 1900. They are
  matched to the polities of the border maps (`public/data/history/`).
- **Numbers from 1800 on** come from Gapminder: life expectancy, income and children's deaths, by today's countries
  (`.cache/lifepast/` holds the downloads). For a polity of a map from 1800 or later, its numbers are those of today's
  countries under it, weighted by their people. A profile's numbers for those years are used only where Gapminder
  has nothing.

```sh
node scripts/data/lifepast/build-lifepast.mjs --check                 # check the profiles (also run by npm run check:data)
node scripts/data/lifepast/build-lifepast.mjs --coverage europe       # how much of each map the profiles cover; what is left
NODE_USE_ENV_PROXY=1 node scripts/data/lifepast/fetch-lifepast.mjs    # download Gapminder and OWID (once)
node scripts/data/lifepast/build-lifepast.mjs                          # write public/data/lifepast/past.json and countries.json
```

## A profile

```json
{
  "id": "greek-city-states",
  "name": { "en": "The Greek city-states", "es": "Las ciudades-estado griegas" },
  "names": ["Greek city-states", "Athens", "Sparta"],
  "areas": [[19.5, 34.8, 28.5, 41.5]],
  "from": -800, "to": -146,
  "base": {
    "gov": "city-states", "govText": { "en": "…", "es": "…" },
    "food": "wheat", "foodText": { "en": "…", "es": "…" },
    "family": "indo-european", "langs": [{ "en": "Ancient Greek", "es": "griego antiguo" }],
    "beliefs": { "en": "…", "es": "…" }, "women": { "en": "…", "es": "…" }, "daily": { "en": "…", "es": "…" },
    "life": 27, "adult": 58, "child": 40, "gdp": 1300, "literacy": 8, "height": 168, "unfree": 30, "war": 2
  },
  "eras": [
    { "from": -800, "gdp": 1000, "literacy": 2 },
    { "from": -500, "pop": 3000000, "govText": { "en": "…", "es": "…" } },
    { "from": -323, "war": 3 }
  ],
  "sources": ["Ober, The Rise and Fall of Classical Greece (2015)", "Scheidel, Morris and Saller (eds.), The Cambridge Economic History of the Greco-Roman World (2007)"]
}
```

| Field | Meaning |
| --- | --- |
| `id` | Unique, lowercase-with-dashes. |
| `name` | The profile's own name, English and Spanish (`es` may be omitted only when it is the same word). |
| `names` | Polity names exactly as the border maps write them (the lists in `.cache/lifepast/ents-<region>.json`). A polity with this name on a map whose year is within `from`–`to` takes this profile. A name may belong to several profiles only for years that do not overlap, or when each has a `where` that does not meet the other's. |
| `where` | Optional boxes `[west, south, east, north]` that limit `names` to the parts of a polity inside them. For a name the source gives to faraway lands at once (the "Hunters-gatherers" of 8000 BC are Sardinia and Madagascar in one shape): each island or other part of the shape takes the profile whose box holds the centre of that part (v0.76.0). |
| `areas` | Optional boxes `[west, south, east, north]` in degrees: any polity of a map within `from`–`to` that no profile names, whose label point is in a box, takes this profile. They are for the many small territories (the 1,100 Native nations of the 1492 map) and for land a map leaves unnamed. The smallest matching box wins. |
| `from`, `to` | The years (of the maps) the profile is for. BC years are negative. `to` may be 2026 for a polity still on today's map. |
| `base` | The values for all eras. |
| `eras` | One or more slices, sorted. Each one's values replace `base`'s from its `from` until the next slice. The first starts at the profile's `from`. Use a new slice when something changed: a conquest, a new government, a richer time. |
| `sources` | 1 to 5 books, papers or datasets the numbers come from (no Wikipedia). |

Text limits are in characters of the English; the Spanish may be 15% longer.

The values (all optional, but every profile should have `gov`, `food`, `family`, `langs`, `life` and `gdp` for its
years before 1800):

| Value | Meaning | Range |
| --- | --- | --- |
| `life` | Life expectancy at birth, in years (most of the difference with today is babies and children dying). | 15–85 |
| `adult` | The age someone who reached 15 would typically live to. | 35–85 |
| `child` | Children dying before age 5, in %. | 1–75 |
| `gdp` | Income per person per year in **Maddison Project 2011 dollars** (international dollars, prices adjusted). Bare survival is about 600–700. Align with the Maddison Project where it has a value (`.cache/lifepast/maddison-before-1820.csv`: Italy in AD 1 1,407, Egypt 1,116, Greece 1,275, China in 1000 1,225, England in 1300 1,159, the Netherlands in 1600 4,270). The build turns it into Gapminder's 2017 dollars (×1.34). | 400–70,000 |
| `literacy` | Adults who could read, in %. | 0–100 |
| `height` | Average height of men, in cm (skeletons, conscripts). | 145–185 |
| `unfree` | People enslaved or bound as serfs, in %. | 0–90 |
| `war` | 0 mostly at peace; 1 wars at the borders; 2 frequent wars and raids; 3 a devastating war or conquest then. | 0–3 |
| `pop` | People in that polity or culture then (rough). | |
| `gov` | `band`, `chiefdom`, `city-states`, `kingdom`, `empire`, `theocracy`, `feudal`, `republic`, `democracy`, `nomads`, `colony`, `dictatorship` (see below). | |
| `govText` | Who ruled, in plain words ("A pharaoh, a god-king, with priests and scribes"). | ≤ 160 characters |
| `food` | The main food: `wheat` (wheat and barley), `rice`, `millet` (millet and sorghum), `maize` (maize, beans and squash), `roots` (potatoes, cassava, yams, taro), `herding` (meat, milk and blood of herds), `fish` (fish and sea mammals), `foraging` (wild plants and game), `mixed` (a varied diet with meat and sugar, the 19th and 20th centuries). | |
| `foodText` | What people ate ("Barley bread, beer, onions, fish of the Nile; meat for feasts"). | ≤ 170 |
| `family` | The language family of most people: `indo-european`, `uralic`, `turkic`, `mongolic`, `tungusic`, `afro-asiatic`, `kartvelian`, `sino-tibetan`, `austroasiatic`, `kra-dai`, `austronesian`, `dravidian`, `japonic`, `koreanic`, `niger-congo`, `nilo-saharan`, `khoisan`, `australian`, `eskimo-aleut`, `na-dene`, `algic`, `iroquoian`, `siouan`, `uto-aztecan`, `mayan`, `oto-manguean`, `chibchan`, `quechuan`, `aymaran`, `arawakan`, `cariban`, `tupian`, `isolate` (Sumerian, Elamite, Basque, Etruscan…), `other`. | |
| `langs` | 1 to 5 languages spoken, the main one first. | |
| `beliefs` | What people believed. | ≤ 130 |
| `women` | Women's lives and rights. | ≤ 170 |
| `daily` | A day of an ordinary person then: work, home, what life was like. | ≤ 240 |

The governments:

| `gov` | Meaning |
| --- | --- |
| `band` | Bands of related families, no rulers (hunter-gatherers). |
| `chiefdom` | Chiefs and tribes, villages under a chief or council of elders. |
| `city-states` | Independent cities, each with its own rulers. |
| `kingdom` | A king or queen. |
| `empire` | An emperor or great king over many peoples. |
| `theocracy` | Ruled by priests or religious law. |
| `feudal` | Lords and vassals: land for loyalty, under a weak king. |
| `republic` | Elected leaders and councils, but only some men could vote. |
| `democracy` | Most men, or most adults, chose their rulers. |
| `nomads` | A confederation of herding tribes under a khan. |
| `colony` | Ruled from overseas. |
| `dictatorship` | A dictator or a single party (mostly the 20th century). |

## Writing them

- Numbers are estimates, often rough. Use the scholarship's middle values, rounded (`life` to whole years, `gdp` to
  two significant figures). Hunter-gatherers: `life` about 30–35, `child` about 35–45, `gdp` about 500–700.
  Ancient and medieval farming societies: `life` 22–35, `adult` 50–60, `child` 30–50.
- Write in plain words for anyone, in British English and Latin American Spanish. No brackets in names.
- A profile is one way of life over time, not one ruler: "Ancient Egypt" covers the pharaohs from 3000 to 30 BC in
  several eras; "Roman Egypt" may be a separate profile or an era of the Roman profile.
- Cover the big polities first: the lists in `.cache/lifepast/ents-<region>.json` are sorted by area times maps, and
  `--coverage <region>` shows what is left.
- Give each map year its true values: the map of 500 BC should show the Persia of Darius, not of Cyrus.
