# Fairy and folk tales of the world (v0.107.0)

One file per part of the world (`tales-*.json`), written for this app and joined by `build-tales.mjs` into
`public/data/tales/`. A tale is a sign on the map (Filters → Culture → Fairy and folk tales) where it is most at home, and a
card: the tale, what older tellings had that ours left out, what it was for, what became of it, and **its journey**: the
versions people wrote down, each with its year and place, drawn on the globe when the card opens.

```json
{
  "region": { "en": "...", "es": "..." },
  "tales": [
    {
      "id": "cinderella",
      "name": { "en": "Cinderella", "es": "La Cenicienta", "pt": "Cinderela", "fr": "Cendrillon", "de": "Aschenputtel" },
      "aka": { "en": ["The Little Glass Slipper"], "es": ["Cenicienta"] },
      "icon": "👠",
      "kind": "magic",
      "ideas": ["stepmother", "kindness"],
      "type": "ATU 510A",
      "at": [2.35, 48.86], "place": { "en": "Paris", "es": "París" },
      "country": "FRA", "countries": ["FRA", "ITA", "DEU", "CHN"],
      "people": { "en": "...", "es": "..." },
      "told": { "year": -20, "how": { "en": "...", "es": "..." } },
      "story": { "en": "...", "es": "..." },
      "before": { "en": "...", "es": "..." },
      "means": { "en": "...", "es": "..." },
      "today": { "en": "...", "es": "..." },
      "versions": [
        { "year": 853, "at": [108.3, 22.8], "place": { "en": "Yongzhou, southern China", "es": "Yongzhou, sur de China" }, "country": "CHN",
          "by": { "en": "Duan Chengshi, Ye Xian", "es": "Duan Chengshi, Ye Xian" }, "what": { "en": "...", "es": "..." } },
        { "year": 1634, "...": "..." },
        { "year": 1697, "...": "...", "from": 1, "sure": "maybe" }
      ],
      "wiki": { "en": "Cinderella", "es": "La Cenicienta" },
      "src": ["..."]
    }
  ]
}
```

| Field | What it is |
|---|---|
| `id` | lowercase words joined by hyphens; one id in all the files |
| `name` | in the five languages: the name a reader of that language knows; where there is none, the original or a plain translation |
| `aka` | other names people search for (leave out if none) |
| `icon` | one emoji |
| `kind` | `magic` (magic and wonder), `dark` (ogres, witches and dark woods), `animal` (animals that talk), `clever` (clever folk and fools), `lesson` (told to teach), `little` (for the little ones: chains and refrains), `author` (first written by one author we know) |
| `ideas` | 0 to 3 ideas shared with other tales: `stepmother`, `animal-spouse`, `small-hero` (small or weak, and wins), `helper` (a magic helper or gift), `promise` (a promise or bargain), `forbidden` (the forbidden door, look or name), `sleep` (a long sleep, or back from the dead), `lost-children`, `eaten` (swallowed or nearly), `greed`, `kindness` (kindness repaid), `test` (tasks and riddles), `disguise`, `race` (a race or wager), `escape` (the flight), `foolish` (the fool's luck) |
| `type` | its number in the folklorists' catalogue (`ATU 333`), only if you are sure of it; otherwise leave it out |
| `at`, `place`, `country`, `countries` | where its sign stands: the home of the telling that made it known, [lon, lat]; then ISO codes of three letters, `country` first |
| `people` | who tells it (up to 80 characters) |
| `told` | only if there is a sign that it was told before the oldest version below: `year` (BC negative) and `how` we know (up to 240) |
| `story` | the tale, told in short, to its end (up to 620) |
| `before` | what older or other tellings had that the best-known one left out or changed (up to 420) |
| `means` | what it was for: who told it to whom, and what it warned of, wished for or laughed at (up to 340) |
| `today` | what became of it: a film, a statue, a saying, a school, a quarrel (up to 320) |
| `versions` | 2 to 7, by year: the tellings that were **written down, printed or recorded**. `year`, `at`, `place`, `country`, `by` (who, and the title; up to 90) and `what` (what is different or new in it; up to 170) |
| `from`, `sure` | on a version that comes from an earlier one: the earlier one's number in the list (from 0), and `known` (documented: a translation, a source the author names) or `maybe` (likely, or argued). Leave both out where the link is only a likeness: two peoples can have the same idea |
| `wiki` | the exact titles of its Wikipedia articles, `""` where there is none |
| `src` | 1 to 4 works it rests on |

The first version's year is the tale's oldest record. English and Spanish texts with straight quotes; Latin American Spanish.
A tale of a living faith (a Jataka, a parable) is told as that faith's; an Indigenous people's tale only if they have shared
it, under their name.
