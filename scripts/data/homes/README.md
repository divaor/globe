# Homes of the world

How people build their homes, everywhere: the **Homes of the world** filter (v0.94.0). One file per part of the world
(`africa.json`, `europe.json`...), checked and joined into `public/data/homes/homes.json` by `build-homes.mjs`.

```sh
node scripts/data/homes/build-homes.mjs            # check and write public/data/homes/homes.json
node scripts/data/homes/build-homes.mjs --check    # CI: the sources are valid and the output is up to date
node scripts/data/homes/build-homes.mjs --lint     # also lists what could be better (long texts, no Wikipedia article...)
```

## A file

```jsonc
{
  "region": { "en": "Central Asia", "es": "Asia Central" },
  "homes": [
    {
      "id": "ger",                              // lowercase, hyphens; the same id as in a "Homes, streets and daily life" story
      "name": { "en": "Ger", "es": "Ger" },     // the name its own people use, when it is known abroad; else the usual name
      "aka": { "en": ["Yurt"], "es": ["Yurta"] },                 // optional: other names (searched)
      "main": "tent",                           // what its walls are mainly made of (see below): its colour on the map
      "at": [105.0, 47.5],                      // [lon, lat]: a typical place, or where the best known ones are
      "place": { "en": "The steppe of Mongolia", "es": "La estepa de Mongolia" },
      "country": "MNG",                         // where that place is today (ISO A3)
      "countries": ["MNG", "KAZ", "KGZ"],       // where such homes are built, the first the same as `country` (lit up with its card)
      "people": { "en": "Mongol herders", "es": "Pastores mongoles" },   // who lives in it
      "from": -600,                             // the year it is known from; BC negative
      "when": { "en": "...", "es": "..." },     // optional: in words, if the year alone misleads
      "until": 1900,                            // only for status "past": about when the last ones were lived in
      "walls": { "en": "Felt over a folding lattice of willow", "es": "Fieltro sobre un enrejado plegable de sauce" },
      "roof": { "en": "Felt over poles that meet in a wooden crown", "es": "..." },
      "floor": { "en": "...", "es": "..." },    // optional
      "answers": ["cold", "wind", "moving"],    // the problems it solves (see below), the main one first; 1 to 4
      "text": { "en": "...", "es": "..." },     // what it is and why it is so (2-3 sentences, up to 320 characters)
      "built": { "en": "...", "es": "..." },    // who builds it, with what tools, how long it takes, how long it lasts
      "inside": { "en": "...", "es": "..." },   // how people live in it: hearth, beds, animals, who sleeps where
      "today": { "en": "...", "es": "..." },    // how it is now: still built, what replaces it, with years for figures
      "status": "common",                       // common | fewer | rare | past
      "wiki": { "en": "Yurt", "es": "Yurta" }   // exact Wikipedia titles; "" where there is no article
    }
  ],
  "sources": ["..."]
}
```

`main`: earth (mud, adobe, cob, rammed earth, turf), wood, stone, brick (fired), plant (palm, grass, reed, bamboo, bark), tent (felt, skins,
cloth), dug (cut into rock or earth), snow, concrete (concrete, steel, panels: most homes built today).

`answers`: cold, heat, rain, flood, wind, snow, quake, moving (a home that travels), many (many families together), defence, little
(little room or money).

`status`: common (still built and lived in by many), fewer (still lived in, few new ones), rare (a few left, or only for
guests and ceremonies), past (only ruins, museums and rebuilt ones; needs `until`).
