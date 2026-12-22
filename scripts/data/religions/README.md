# Religions through time (v0.88.0)

The world by religion at any date, how many followed each one, and a page about each religion. Its parts:

| Part | What it holds |
|---|---|
| `faiths.json` | the codes: 37 religions (or groups of local ones) and the branches of the four that have them |
| `units.json` | today's countries whose regions had different histories, split into regions, with each region's part of the country's people over time |
| `people.json` | corrections to the people living in a country in the past (see Followers) |
| `shares/*.txt` | what part of each country's or region's people followed each faith, at dates chosen where it changed |
| `pew.csv` | Pew Research Center’s figures for 2010 and 2020, by country, from Our World in Data (CC BY 4.0) |
| `profiles/*.json` | a page per religion: how it began, what believers hold, its books and who wrote them, its people, its branches, how it grew |

`node scripts/data/religions/build-religions.mjs` checks all of it and writes `public/data/religions/`; `--check` only checks,
and that what is published is up to date; `--profile <id>` checks one profile; `--at <year>` prints the world at a date.

## Tone

Plain and respectful, for a reader of any faith or none, told the same way for every religion:

- What believers hold is given as their belief ("Muslims believe…", "by tradition…"), never as fact and never with irony.
- What historians say is given as that, with what is debated said as debated. Neither is set up to win against the other.
- No religion is better, truer, older or "more advanced" than another. No "sect" or "cult" for a living community (say branch,
  church, school, movement), no "myth" for a living religion's stories (say story, tradition), no "idol", "pagan" only as a
  historical word that others used, "so-called" never. Persecution and violence are told plainly, by and against each one.
- Names people use for themselves first (Haudenosaunee, not only Iroquois; Latter-day Saints).
- British English with curly apostrophes (’) and quotes; Latin American Spanish. No em dashes. Dates in words as "the 5th
  century BC" / "el siglo V a. C.", "AD 70" / "70 d. C.". Short sentences.

## Profiles

`profiles/<id>.json`. Every text is `{ "en": "…", "es": "…" }`. Years are numbers (−563 is 563 BC, there is no year 0).
Limits are characters in English; Spanish may be 20% longer. `manichaeism.json` is a complete example.

| Field | |
|---|---|
| `id`, `name`, `icon` | `icon`: one emoji |
| `kind` | `living`, `ancient` (no longer followed as it was), or `many` (many local religions told together) |
| `codes` | the codes of `faiths.json` it covers (may be empty) |
| `wiki` | exact Wikipedia titles, `{en, es}` as the article is named today, not a redirect (one may be `""` when that language has none; leave `wiki` out when neither has) |
| `short` | one line: what it is (≤ 160) |
| `began` | `{ "y": -500, "about": true, "at": [lon, lat], "place": {…}, "text": {…} }`: when and where; `about` for a rough date; `text` ≤ 260 |
| `how` | how it came about, twice: `{ "believers": {…}, "historians": {…} }`, each ≤ 750. For an ancient religion `believers` is what its people told |
| `beliefs` | 3–7 of `{ "t": title ≤ 40, "x": ≤ 300 }`: what they hold |
| `life` | 2–6 of the same: worship, rites, festivals, food, dress, places |
| `books` | the sacred books, or what is told instead where there is no book: `{ "name", "lang", "when": ≤ 90, "by": { "believers"?: ≤ 260, "historians": ≤ 320 }, "about": ≤ 320, "wiki"?, "item"? }`. `by` says **who wrote it** |
| `people` | `{ "name", "life"?: [born, died] (numbers or null), "about"?: true (rough dates), "role": ≤ 60, "text": ≤ 260, "at"?: [lon, lat], "wiki"?, "item"?, "nopic"?: true }`, founders first, then by date |
| `branches` | `{ "id", "name", "from": year, "to"?: year (gone), "of"?: another branch's id, "why": how it parted and what is different ≤ 320, "where": ≤ 120, "people"?: millions today, "code"?: a branch code of faiths.json }`; parents before children |
| `grew` | how it grew (and shrank): 4–12 of `{ "y", "t": title ≤ 60, "x": ≤ 300, "at": [lon, lat], "from"?: [lon, lat] }` in order of date; `from` draws an arrow from there to `at` |
| `places` | 2–8 holy places: `{ "name", "at": [lon, lat] (4 decimals), "x": ≤ 200, "wiki"? }` |
| `today` | `{ "people": millions or null, "y": 2020, "x": ≤ 260 }` |
| `links` | its ties to others: `{ "id": profile id, "how": "from" (it grew out of it) or "shaped" (it was shaped by it), "x": ≤ 160 }` |
| `story` | the story of `scripts/data/beliefs/` that tells it, when there is one |
| `src` | 3–8 books, papers or reference works used, as "Author, Title (year)" |

`item`: the id of the same person or book in the *Religions and philosophies* stories (`public/data/beliefs/items.json`), when it
has one: its card, with its picture, opens from the page. `nopic`: no picture, where the religion asks for none (Muhammad and
the other prophets and first caliphs in Islam; Baháʼu’lláh and the Báb).

## Shares

`shares/<region>.txt`, one line per country or region (or several with the same history, separated by commas):

```
# a comment
GRC: -3000 eur*; -1600 gre*; 50 gre98 jud1 chr1; 300 gre88 chr10 jud2; 400 chr70 gre*; 600 chr-ort97 gre*; ...
```

- `code` + a number: per cent. `code*`: what is left to 100. Each date must add up to 100.
- `x`: nobody lived there yet (`x` at the last empty date, then the first settlers' shares).
- Between two dates the shares change in a straight line; before the first the first holds, after the last the last. Write two
  dates close together for a quick change.
- A religion that first appears at a date starts growing at most 200 years before it, and never before it was born (`born`
  in `faiths.json`), so a long gap between dates puts nobody where nobody was yet.
- 2010 and 2020 are then set to Pew's figures (Christians, Jews, Muslims, Hindus, Buddhists, other religions, none) with the
  branches in the proportions written here.
- They are estimates: censuses from about 1850, colonial and church counts before, and historians' judgement for the rest.

## Followers

A religion's followers at a date are its part of each place's people times the people living there then: `then/population.json`
(HYDE before 1800, then Gapminder and the UN), corrected by `people.json`:

- `groups`: countries scaled together to the Maddison Project Database 2023's figure for their land (CC BY 4.0): China to 1820, and
  India, Pakistan and Bangladesh to 1946, where HYDE's borders or numbers were far from it.
- `add`: millions of people by year for countries the source has nothing for before some date (Ireland, Palestine, Serbia,
  Montenegro, Kosovo, South Sudan).

`units.json` splits a country's people among its regions over time. "Too close to call" in the app is wide for old dates and
narrow for new ones (`closeTo` in `src/religions/data.ts`), as the numbers are.

The builder also writes `src/religions/names.ts` (the names of the religions, branches, pages and regions, for the app's
translations: run `node scripts/i18n/extract.mjs` after a change). The pages' own texts are in English and Spanish; the other
languages show them in English with a note.
