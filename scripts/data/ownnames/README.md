# What countries call themselves

The names behind the filter **What countries call themselves**, the line *Its own name* on every country's card and the
search (v0.102.0). `names.json` is written by hand; `build-ownnames.mjs` checks it and writes
`public/data/attributes/own-names.json`.

```sh
node scripts/data/ownnames/build-ownnames.mjs           # check and write
node scripts/data/ownnames/build-ownnames.mjs --check   # CI: valid and up to date
node scripts/data/ownnames/build-ownnames.mjs --cldr    # where our names differ from Unicode's, to look at by eye
```

## The format

`names` has a list for each country or territory (ISO 3166 alpha-3, the map's ids):

```json
"CHE": [
  { "name": "Schweiz", "langs": ["deu"] },
  { "name": "Suisse", "langs": ["fra"] }
],
"JPN": [{ "name": "日本", "langs": ["jpn"], "read": "Nihon, Nippon" }]
```

- **The first name is the one on the map**: the country's own language before one it shares with others (Aotearoa before
  New Zealand, Éire before Ireland), then the one most people there speak.
- **The everyday short name**, not the diplomatic one: Deutschland, not Bundesrepublik Deutschland.
- **One entry for each spelling**: languages that write it the same share the entry.
- **`read`** says how a name in another script is read, in plain Latin letters. Names in Latin letters have none.
- **Official languages** and the large ones the state itself uses. A name we could not confirm is left out.
- `none` gives the reason for the places without a name of their own, where nobody lives.

A new script or letter needs its font: `node scripts/data/build-fonts.mjs` afterwards (it stops when one is missing).
The sources are in `public/data/attributes/SOURCES.md`.
