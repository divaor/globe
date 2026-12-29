# Words that travelled (v0.110.0)

Part 3 of Languages through time: words followed from mouth to mouth across the map, what each language took from others,
and one text as it was written through the ages. `build-trips.mjs` checks it all and writes `public/data/tongues/trips.json`,
`gifts.json` and `texts.json`. Tone, dates and Spanish as in README.md. T = `{ "en": …, "es": … }`; T5 = the five languages.

A language is a code of `langs.json` (a dialect is allowed) or of `beyond.json` (languages from outside this map: Sanskrit,
Persian, Nahuatl…: `{ "sanskrit": { "name": T5, "color": "#…" } }`; add one there if you need it).

## A word's journey: `trips/<file>.json` → `{ "trips": [ … ] }`

```
{ "id": "sugar", "icon": "🍬", "kind": "loan",
  "name": { "en": "sugar", "es": "azúcar", "pt": "açúcar", "fr": "sucre", "de": "Zucker" },
  "story": T,                                   at most 460 characters (es 550)
  "stops": [
    { "y": -300, "lang": "sanskrit", "w": "śarkarā", "at": [80.3, 26.4], "place": T, "means": T, "x"?: T },
    { "y": 700, "lang": "arabic", "w": "sukkar", "native"?: "سكر", "at": […], "place": T, "of": 1, "x"?: T }, … ],
  "src": ["…"] }
```

- `kind`: `heir` (one old word and what its daughters made of it: noctem → noche, nuit, notte, noapte; every stop hangs from the
  old one) or `loan` (it passed from one people to another with a thing, an idea or an army).
- `story`: who carried it and why; how it was adapted to each mouth; what its meaning did on the way.
- `stops`: 3 to 12, in order of date. `y`: when it is first found in that language, or about when it passed (the century's middle
  if only the century is known). `w`: the word in Latin letters as scholars write it (a star before a form nobody wrote down);
  `native`: in its own script. `at`: where it entered: a port, a court, a kitchen. `place`: 40 (50) characters.
  `means`: only where the meaning differs from the stop before, or at the first stop: 60 (75). `x`: something worth telling
  about this stop, 170 (205). `of`: the index of the stop it came from (left out: the one before; the first has none).
  `"sure": false` where the link is argued.
- `name` is the word as each of the five languages says it today, even if one of them uses an unrelated word (say so in the story).

## What a language took: `gifts/<file>.json` → `{ "gifts": [ … ] }`

```
{ "to": "spanish", "from": "arabic", "y": [711, 1500], "how": T, "many"?: T,
  "words": [ { "w": "almohada", "of": "al-mikhadda", "native"?: "المخدة", "m": T, "x"?: T } ], "src": ["…"] }
```

- `how`: how the two met and what kind of words passed: 330 (400). `many`: how many, only with a source ("about 4,000 with their
  derivatives"): 80 (95). `words`: 6 to 14, each accepted by etymological dictionaries. `m`: what it means, 40 (50). `x`: 110 (135).
- `from` may be a branch id (`celtic`, `germanic`, `slavic`) where the exact language isn't known.

## One text through the ages: `texts/<id>.json`

```
{ "id": "our-father", "icon": "🙏", "name": T, "about": T (330/400), "means": T,
  "versions": [ { "y": 990, "lang": "english", "name"?: T5, "at": [lon, lat], "place": T, "text": "…", "lat"?: "…", "from": T, "x"?: T, "src": "…" } ] }
```

- The same words of the text in every version (say which in `means`), letter by letter from an edition you saw. `from`: the book and
  its date, 110 (135). `x`: what to notice in this version, 170 (205). `src`: the edition or site. No version rather than a doubtful one.
