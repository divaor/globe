# Myths and legends of the world

The stories people have told about how the world began, floods, heroes, monsters, tricksters and lost cities: where each is
from, since when it is known, what it meant, and what lies behind it. The **Myths and legends** filter (v0.103.0). One file
per part of the world, checked and joined by `build-legends.mjs` into `public/data/legends/legends.json` (the stories) and
`public/data/legends/countries.json` (their signs and names by country, for the countries' cards).

```sh
node scripts/data/legends/build-legends.mjs            # check and write public/data/legends/
node scripts/data/legends/build-legends.mjs --check    # CI: the sources are valid and the output is up to date
node scripts/data/legends/build-legends.mjs --lint     # also lists what could be better
node scripts/data/legends/build-legends.mjs --only africa.json --lint     # one file, while writing it
```

## A file

```jsonc
{
  "region": { "en": "North America", "es": "América del Norte" },
  "legends": [
    {
      "id": "thunderbird-and-whale",            // lowercase, hyphens
      "name": { "en": "...", "es": "...", "pt": "...", "fr": "...", "de": "..." },   // the usual name in each language
      "aka": { "en": ["..."], "es": ["..."] },  // optional: other names (searched), the one in its own language too
      "icon": "🐋",                             // one emoji for this story
      "kind": "nature",                         // its theme (see below)
      "motifs": ["thunder", "giants"],          // 0 to 3 ideas other peoples' stories share (see below)
      "at": [-124.6, 48.37],                    // [lon, lat]: where it is set, or where it was told
      "place": { "en": "...", "es": "..." },    // that place in words
      "country": "USA",                         // where that place is today (ISO A3)
      "countries": ["USA", "CAN"],              // where the story is at home, the first the same as `country`
      "people": { "en": "...", "es": "..." },   // who tells it, by the name they use
      "set": { "en": "...", "es": "..." },      // when the story happens, in words: "Before there were people", "About 1200 BC"
      "first": 1868,                            // the year of the oldest record known: written, drawn or told to someone who wrote it. BC negative
      "firstIn": { "en": "...", "es": "..." },  // what that record is, and whose
      "told": {                                 // optional: when it was told earlier than that record
        "year": 1700,                           //   the earliest year argued for, by whom and why in `how`
        "how": { "en": "...", "es": "..." }
      },
      "story": { "en": "...", "es": "..." },    // the story itself, well told (up to 560 characters)
      "means": { "en": "...", "es": "..." },    // what it meant to those who told it (up to 340)
      "behind": {
        "kind": "event",                        // what lies behind it (see below): its colour on the map
        "sure": "likely",                       // certain | likely | debated; none for "idea" and "unknown"
        "en": "...", "es": "..."                // what we know, how, and what we don't (up to 500)
      },
      "today": { "en": "...", "es": "..." },    // how it changed and where you meet it now (up to 320)
      "sacred": {                               // only when it belongs to a faith people live by today
        "to": { "en": "Jews, Christians and Muslims", "es": "..." },
        "faith": { "en": "...", "es": "..." }   // what it means to those who believe it, in words they would accept (up to 320)
      },
      "creature": "little",                     // only for a folk creature (v0.106.0): what sort of being it is (see below); never with `sacred`
      "looks": { "en": "...", "es": "..." },    //   what it looks like (up to 200)
      "ward": { "en": "...", "es": "..." },     //   how people kept it away, kept it friendly or got rid of it (up to 240)
      "wiki": { "en": "...", "es": "..." },     // exact Wikipedia titles; "" where there is no article
      "src": ["Ruth Ludwin et al., Dating the 1700 Cascadia Earthquake (2005)"]     // 1 to 4: what this card rests on
    }
  ]
}
```

`kind` (the theme): creation (how the world and people began), nature (why the world is as it is: seasons, thunder, mountains, stars),
flood (floods, fire and the end of the world), hero (heroes and quests), monster (monsters and strange beasts), trickster, place (lost cities
and lands), founding (how a people, a city or a kingdom began), ghost (ghosts and spirits), love (love and loss).

`motifs`: flood (a great flood), body (a world made from a body), clay (people made of clay, maize or wood), fire (fire or light stolen),
serpent (dragons and great serpents), trickster, twins, underworld (a journey to the land of the dead), ancestor (an animal ancestor),
shape (those who change shape), water (spirits of the water), drowned (a drowned city or land), sleeper (the king who will return),
giants, wildman (the wild man of the woods), stars (stories of the stars), thunder (the thunderer), end (the end of the world), lovers
(lovers kept apart), weeping (the woman who weeps), gold (lands of gold and plenty), sun (the sun lost, found or caught), death (why
people die), slayer (the hero who kills the monster), stone (turned to stone), sacrifice (a life for a wall, a town or a harvest).

`behind.kind`: event (something that happened: an earthquake, a war, a flood), person (somebody who lived), place (a place that exists or
existed), seen (something people saw: bones, animals, lights, a rock), idea (no event: it explains or teaches), invented (made up by an
author, a newspaper or a showman we can name or date), unknown (nobody knows).

**The map and the year.** At a past date a story is a full dot from `first` on, and a hollow one between `told.year` and `first`: told aloud,
not yet written down. So `first` is only ever a record we have, and a claim of great age goes in `told`, with who makes it.

**Folk creatures** (v0.106.0). A card with `creature` is also on the **Folk creatures** filter, which shows only these: little (little
people and spirits of the house), wild (keepers of the forest, the mountain and the mine), water (in rivers, lakes and the sea), shape (those who
change shape), night (blood drinkers and terrors of the night), dead (the restless dead), giant (giants and ogres), beast (dragons and fabulous
beasts), child (told to frighten children), modern (legends of our own time: first told after about 1900). A being that people pray to in a
living faith (Garuda, the Barong) is not a folk creature: its card has `sacred` instead.
