# Languages through time

What people spoke in each part of Europe at any date from 500 BC to today, what their rulers' court spoke, what was written
there, and who lived there. The first region told is Europe and the old Roman shore of Africa, for the Romance and the
Germanic languages and everything they replaced, met or lived beside.

| Part | What it holds |
|---|---|
| `langs.json` | the languages: branch, colour, dates, the names of their stages (Old English, Middle English…), and dialects. `short`: a shorter name for the map, only where cutting the full one at its brackets or after its first two languages (as `mapName` in src/tongues/data.ts does) reads badly. `also`: other names people type for it (Aztec, Iroquois), for the search alone |
| `zones/<set>.json` | the zones of the map and the history of each: home, court, written, who |
| `words/*.json` | twelve everyday words and a line of real text in each language and stage |
| `moments.json` | the moments to visit: a year, a place and what was happening |
| `pages/<language>.json` | the page of a Romance or Germanic language (v0.109.0) |
| `tree.json` | which language grew out of which, and when (v0.109.0) |

`node scripts/data/tongues/build-tongues.mjs` checks all of it and writes `public/data/tongues/`. `--check` only checks.
`--set <name>` (or several, with commas) checks one zone file (with `--out DIR` it also builds that set alone, shapes too, into DIR). `--at <year> [--set <name>]` prints every zone at a date. `--shapes` makes the shapes again: needed
after any change to a zone's provinces or to a cut (`--keep 30%` says how much detail stays). They are cut from Natural Earth's own
provinces, `.cache/ne/ne_10m_admin_1_states_provinces.geojson` (`node scripts/data/build-base.mjs --download` fetches it); a province
it doesn't have keeps the app's coarser shape. What is published: `index.json` (languages, zones, timelines), `zones.json` (shapes),
`who-<set>.json` (the notes, read when a place is tapped), `words.json`, `moments.json`, `names.json` (for the search) and `pages/`.

## The parts of the world

`WORLDS` in build-tongues.mjs: each part of the world has a box and its sets of zones, and the app loads one part after another.
All of them use the same dates, -500 to 2020.

| Part | Sets | Since |
|---|---|---|
| Europe and North Africa's coast | iberia, france-low, italy-africa, germany-alps, north, britain-ireland, east-balkans | v0.108.0 |
| The Americas | us-east, us-west, canada-arctic, mexico-central, caribbean, andes, brazil, south-cone | v0.111.0 |

### The Americas: what is different

- **Before writing, hardly anything is certain.** What a place spoke before its first written witness (often 1500 to 1800) is worked
  out from its daughter languages, place names and digs. Where most scholars agree on it, tell it (the Maya of the Classic cities,
  the Arawakan speakers who settled the islands, the Thule Inuit). Where they don't, or where nothing tells us, `unknown` is the
  honest answer: `-500 unknown*; 1300 …`. A mix such as `mixtec70 unknown30` says "probably". A note says how we know.
- **`x`** where nobody lived yet: the Bahamas until about 700, Jamaica until about 600, Bermuda until 1612, the Falkland Islands until 1764, and
  the parts of Greenland and the high Arctic that stood empty at a date.
- **The numbers of 1492 to 1650 are deaths, not language change.** Smallpox, measles, war, slavery and hunger killed most of the people
  of many regions within a few generations. The shares are of those alive at the date, so a colony of a few thousand settlers can be the
  majority where a people had been all but wiped out. Say so in a note, plainly.
- **Languages carried in chains.** Enslaved Africans were most of the people of the sugar islands and of parts of Brazil and the South. They count
  as people of the zone: `yoruba`, `gbe`, `akan`, `kongo`, `african-other` for those born in Africa, and the creoles their children made.
- **Court**: those who ruled the place among themselves: a Maya or Inca court, the council of a confederacy or a town, then the colony's
  government, then the state's. `-` where nobody knows. A quipu or a wampum belt isn't writing in this sense: tell of it in a note.
- **Written**: Maya glyphs (from about 250 BC), Zapotec and Isthmian signs, then Nahuatl, Maya, Quechua, Guarani, Tupi, Massachusett… in the Latin
  alphabet, the Cherokee syllabary (1821), Cree and Inuktitut syllabics (from 1840), Mi'kmaq signs.
- **Names.** The people's own name first where it is known in English and Spanish (Haudenosaunee, or Iroquois; Diné, or Navajo; Mapuche; Inuit, never
  "Eskimo"). "Indigenous peoples", "First Nations" in Canada, "Native Americans" in the United States; Spanish "pueblos indígenas",
  "pueblos originarios" in the south, never "indios" but in a quotation. Never "discovery", "tribes without a history" or "vanished": these peoples are here.
  Falkland Islands / Islas Malvinas: both names, and nothing on who is right.
- **Schools** that punished children for their language (Canada, the United States, Greenland's "little Danes", Mexico, Chile, Brazil…) belong in the
  notes, and so do those who kept, wrote down or brought back a language.
- `lx`, `ly` of admin1.json tell where a province is. States and provinces are big there: cut them where a language's land ended (the Navajo Nation, Acadiana,
  Nunavik, the upper Rio Negro).

## The zones

A zone is an area that shared one language history: finer where languages met or changed (Alsace, Lower Brittany, Aran), wider
where they didn't. It is made of whole provinces of `public/data/base/admin1.json`, and cut where a language border ran through one.

```
{ "cuts": { "benrath-north": [[6.0, 51.3], [8.0, 51.4], …] },
  "zones": [ {
    "id": "es-old-castile", "name": { "en": "Old Castile", "es": "Castilla la Vieja" },
    "adm": ["ESP:Burgos", "ESP:Segovia", "DEU:Lower Saxony@benrath-north"],
    "home": "-500 celtiberian*; -50 celtiberian60 latin*; 100 latin*; 750 spanish*; 2020 spanish*",
    "court": "-500 -; -133 latin; 480 latin gothic; 711 arabic latin; 850 latin; 1230 spanish; 2020 spanish",
    "written": "-500 -; -100 latin celtiberian; 200 latin; 1230 spanish latin; 1650 spanish; 2020 spanish",
    "who": [ { "y": -500, "t": { "en": "…", "es": "…" } }, … ] } ] }
```

- `id`: lower case, country code first. `name`: a historical or natural region people know, not a list of provinces.
- `adm`: `CTRY:Name` exactly as in admin1.json. `CTRY:Name@cut`: only the part of that province inside the polygon `cut` of
  this file (`cuts`, longitude and latitude, not closed, not crossing itself). `CTRY:Name` alone: the province, or what is left of
  it after the cuts. Every province of the set's countries belongs to exactly one zone (each cut piece too).
- `home`: **what ordinary people spoke at home**, as per cents. `code` + number, `code*` = what is left to 100. Between two dates
  the shares change in a straight line; for a quick change write two dates close together. First date -500, last 2020.
  `x` = nobody lived there yet. A code may be a dialect of langs.json (`norman` counts as French).
  Only codes of langs.json, and only within their dates (`from`, `to`). At most 5 codes a date; leave out what is under 2%.
- `court`: **what those who ruled the place spoke among themselves**: the king and his court wherever they sat, the lords, the
  city council, today the government. Up to 3 codes, the main one first, `-` when there was none or nobody knows. It holds
  until the next date (no gradual change).
- `written`: **what was written there** (laws, letters, prayers, books, inscriptions), the most used first, up to 3, `-` when nothing.
  A sacred or learned language counts (Latin long after nobody spoke it).
- `who`: who lived there and what happened to the languages: 4 to 9 notes in order of date, `t` at most 190 characters in English
  and 230 in Spanish. The first at -500 (or when people came). Each says something a curious reader will remember: who came, who
  stayed, who learned whose language and why, a law, a school, a shipwreck of a language, a word they left behind.

## How to judge the shares

They are estimates, and the app says so. Censuses from about 1850; before that, place names, inscriptions, laws, church and court
records and what historians of the language conclude. Choose the middle of today's scholarship, not the boldest claim.

- Languages change slowly. A conquest rarely changes what peasants speak within a lifetime: Gaulish took some 400 to 500 years to
  go; the Franks, Goths and Lombards were a few per cent among Latin speakers; Norman lords never made English peasants speak French.
- **When does Latin become Romance?** Nobody noticed a day. Here the change of name is around 750 (`from` in langs.json), written as
  two dates close together (`740 latin*; 760 spanish*`), and the app explains it.
- A state language in schools and armies does not mean people spoke it at home: most Italians spoke their regional language at home
  until after 1950, and half of France spoke something other than French in 1790.
- People driven out, killed or resettled are part of the history (Germans of the east, Jews and their Yiddish and Ladino,
  Moriscos). Say what happened in plain words.
- Today (2020): what people speak at home now, with the regional languages at the numbers surveys give. Immigrants' languages only
  where they are above 5% in the zone and in langs.json.

## Tone

Plain, warm, exact, for a curious reader of any age and from any of these places.

- No language is better, purer, older or more advanced than another, none is "corrupt" Latin or "just a dialect". Regional languages
  are languages (Neapolitan, Low German, Occitan…). Where people disagree about a name or whether two are one language (Valencian and
  Catalan, Croatian and Serbian, Galician and Portuguese, Moldovan and Romanian, Macedonian and Bulgarian), be neutral: use the names of
  langs.json, and if you must mention the dispute, give both sides in a phrase.
- "By tradition…", "probably…", "historians think…" where that is the case. No invented detail, no doubtful etymology told as fact.
- British English, straight apostrophes (') and double quotes for words and quotations ("..."). Latin American Spanish ("ustedes",
  "computadora"; never "vosotros", "coger"). No em dashes. Short sentences.
- Dates in texts: "300 BC", "AD 98" (AD only below 200), "the 5th century"; Spanish "300 a. C.", "98 d. C.", "el siglo V".
  Thousands: "50,000" and "50 000". Never BCE or CE.

## Words

`words/<file>.json`: `{ "<language code>": [ stage, … ] }`. The twelve words are in `langs.json` (mother, water, fire, night, sun, hand,
heart, milk, fish, house, three, good). One entry per stage of the language in langs.json (or one, when it has no stages), oldest first:

```
{ "y": 430, "w": { "water": "wæter", "mother": "mōdor", … }, "sure": "attested",
  "say"?: { "water": "WAT-er" },
  "line": { "text": "Fæder ūre, þū þe eart on heofonum", "means": { "en": "…", "es": "…" }, "from": { "en": "The Lord's Prayer, about 1000", "es": "…" } },
  "note"?: { "en": "…", "es": "…" } }
```

- `w`: the twelve words as the language itself wrote or writes them (in its own script for Greek, Russian, Hebrew, Arabic…, with
  `lat`: the same words in Latin letters). A word nobody recorded is left out, never made up.
- `now`: `true` where the words are today's (or the only ones ever noted), though the language is centuries older: the app says so at older dates.
- `sure`: `attested` (found in texts) or `rebuilt` (worked out by linguists from its daughters or from names; such forms start with *).
- `line`: a real line somebody wrote, at most 140 characters, with its source and date. Left out where there is none.
- `note`: at most 200 characters: what is striking about the language or how we know it.

## Pages

`pages/<id>.json`: the life of one language, for "Follow a language". Everything in English and Spanish (`{ "en": …, "es": … }`).

```
{ "intro": T,            at most 260 characters (es 310): what makes it itself, in two or three sentences
  "before": T,           450 (540): what people spoke there before, who they were, and what is left of it in the language
  "began": T,            550 (660): how it began: who spoke it first, when people noticed it was another language, what was new in it
  "court": T,            450 (540): what kings, courts, laws and churches spoke and wrote, and when (or whether) this became theirs
  "changes": [ { "a": "noctem", "b": "noche", "x": T } ],   2 to 6: an old form, its form here, and the rule in plain words, 160 (190); "an" and "bn" (T, 30) say what a form means or where it is from, never in brackets inside "a" or "b"
  "steps": [ { "y": 1085, "at": [-4.02, 39.86], "zoom"?: 5, "view"?: "court", "icon": "🏰", "t": T, "x": T } ],  4 to 20
  "works": [ { "y": 1200, "t": T, "by"?: T, "x": T, "line"?: { "text": "…", "means": T } } ],
  "dialects": [ { "n": T, "x": T } ],   0 to 8: name 50, what is special about it 170 (200)
  "today": T,            330 (400): who speaks it now, how many (with the year and who counted), what its standing is
  "sources": [ "Author, Title, year or publisher" ] }       3 to 8: what it rests on, or where to read more; each must exist as cited
```

- `steps`: its journey, in order: 8 to 14 for the big languages, 4 to 8 for the others. Each moves the map to that year and place
  (`zoom` 3.5 to 6; `view` home, court or written: the map that shows it best). `t` at most 50 characters (60), `x` 330 (400). The
  first step is before the language or at its birth, the last is today (`y` 2000 to 2020). What a step says must agree with what the map
  shows at that date (`--at <year>`); if it doesn't, tell us.
- `works`: the writings that mattered for the language: first texts, the book that made its standard, a Bible, a law, a grammar, a
  dictionary, songs. 3 to 8 (1 to 4 for the small ones), `t` 70 (85), `by` 50 (60), `x` 230 (280). `line`: a real line in the original
  spelling, at most 140 characters, only when you are sure of it, with `means` 180 (215).

`tree.json`: `groups` (sisters shown together: `id`, `branch`, `name` in five languages, `langs` in the order they are drawn, `note`: what holds
them together or what is disputed, 220 (250)) and `of` (what each language grew out of, at its own `from` date). Every language of a branch
that has a group is in exactly one.
