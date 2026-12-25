# Customs of the world

What is usual, accepted, frowned upon or against the law in each country today: the **Customs of the world** filter, the
Customs part of a country's card and the Customs tab of the travel guide (v0.95.0). `subjects.json` lists the 34 subjects
and what each level means. `places/*.json` holds the everyday customs and what a visitor should know, one file per part of
the world. `laws/*.json` holds the subjects where the law matters, one file per group of subjects, for every country.
`build-customs.mjs` checks them and writes `public/data/customs/`.

```sh
node scripts/data/customs/build-customs.mjs                      # check everything and write public/data/customs/
node scripts/data/customs/build-customs.mjs --check              # CI: the sources are valid and the output is up to date
node scripts/data/customs/build-customs.mjs --lint --only africa-west.json   # check one file and list what is missing
```

## The levels

Every subject is a thing someone does ("Walking into someone's home with your shoes on"). Its level says how most people
in that country see it today:

| Code | Level | Use it when |
|---|---|---|
| `u` | Usual | most people do it, or it is expected |
| `a` | Accepted | some do and nobody minds |
| `f` | Frowned upon | many people mind, or it can offend |
| `x` | Against the law | national law forbids it, and it is not common |
| `xa` | Against the law, but tolerated | the law forbids it and is seldom applied |
| `xu` | Against the law, but common | the law forbids it and many people still do it |

Add `~` when it varies a lot inside the country (`"f~"`), by region, religion, city or generation: then a note must say how.
Leave a subject out when you find no good source. **A gap is better than a guess:** the app says "We found no good source".
Some subjects have their own words for a level (see `subjects.json`): read them first. `greeting` is a list of one to
three ways of greeting, the most usual first.

## places/*.json

```jsonc
{
  "region": { "en": "Mainland Southeast Asia", "es": "Sudeste asiático continental" },
  "countries": {
    "THA": {
      "v": { "shoes": "f", "hand": "a", "left": "f", "dog": "u", "paper": "u", "greeting": ["palms"], "kiss": "f", "mixed": "a",
             "affection": "f", "tip": "a", "haggle": "u", "hat": "f", "shoulders": "a", "beach": "xa", "arranged": "a" },
      "notes": {                       // 4 to 9 subjects of this file with something worth saying
        "shoes": { "en": "Shoes stay at the door of homes, temples and many small shops.", "es": "..." }
      },
      "know": [                        // 5 to 7 things a visitor or a newcomer should know, laws first
        { "k": "law", "icon": "👑", "en": "Insulting the king or his family is a crime: up to 15 years in prison for each case.", "es": "..." },
        { "k": "dont", "icon": "🦶", "en": "Don't point your feet at people or at an image of the Buddha: ...", "es": "..." },
        { "k": "do", "icon": "🙏", "en": "...", "es": "..." },
        { "k": "odd", "icon": "📅", "en": "...", "es": "..." }        // usual there, surprising elsewhere
      ],
      "varies": { "en": "The Muslim south ...", "es": "..." }          // one or two sentences: who does it differently
    }
  },
  "sources": ["GOV.UK foreign travel advice, Thailand: laws and cultural differences", "..."]     // at least 2 per country on average is ideal; name + page
}
```

If a law bears on one of these subjects (kissing in public, topless bathing, dogs), use `x`, `xa` or `xu` and say so in its note.

## laws/*.json

```jsonc
{
  "sources": { "ilga": { "name": "ILGA World Database", "url": "https://database.ilga.org", "date": "2026-12" } },
  "subjects": {
    "gay": {
      "THA": { "v": "u", "s": ["ilga"], "note": { "en": "Since January 2025 same-sex couples can marry, the first country in Southeast Asia.", "es": "..." } }
    }
  }
}
```

Every country of the list has every subject, or is left out when there is no good source. `s` names one or more sources. A
note is needed for every `x`, `xa`, `xu` and `~`, for every law that changed since 2020 (with the year), and wherever the
level alone would mislead; elsewhere it is optional. The level is how people see it, the law comes on top: polygamy that is
legal but rare and disliked is `f`; legal and seen as normal, `u`.

**Owning a gun** (`arms.json`, v0.99.0) goes by how many there are where the law allows them, by the Small Arms Survey's
estimate of 2017 (guns for every 100 people, legal and illegal): `u` from 22, `a` from 7, `f` below that; `x` where almost
nobody may own one, or no licences have been given for years. One rule for every country, so a country with few licences and
many illegal guns stays where its number puts it, and its note says "most of them not registered" where the survey counts
under a third as registered. Set by hand where the figure says something else than the law or the custom: Kosovo and
Venezuela (most are illegal), Israel (many licences since 2023), Hong Kong and East Timor, and Mongolia (the estimate is a
rough guess, and the register of 2026 has far fewer). It counts guns, not owners: some people have several. "Roughly" in a
note means that the survey guessed from similar countries. The laws of 55 countries were looked up for v0.99.0 and those of
the other 144 for v0.99.1, each with its sources; where a law was read in an old text or in a news report, the source's name
has the year. In What's normal to me it counts as normal to you only where it is `u` (`ONLY_USUAL` in compare.ts).

## Writing

- **"Usual here", never "people here are like this".** No national characters, no jokes at anyone's expense, no ranking, no
  "still", "backward", "strict", "exotic", "tolerant". Say what is done, by whom, and why if it is known.
- Say who is affected and who disagrees where something does harm (child marriage, child work, a law against gay people):
  plainly, without adjectives, with a figure and its year if there is a good one.
- Write for someone who may go there or live there: what happens, what to do instead. Laws first. Say how the law is applied.
- Laws change: check each one that may have changed in 2025 and 2026, and give the year.
- **Notes: up to 180 characters. `know`: up to 230. `varies`: up to 260.** In each language. Whole sentences, with a full stop.
- British English with straight apostrophes; Latin American Spanish, "tú" to the reader, "a. C.", "50 000", decimal comma.
  Spanish words of the house: auto, departamento (flat), baño, grifo or llave, cesto (bin), celular.
- Never say or suggest that a custom belongs to a whole religion or ethnic group when it belongs to some places.
- Contested places: use neutral words. Palestine (PSE): say where the West Bank and Gaza differ.

## The countries

The 193 members of the United Nations, and the Vatican (VAT), Palestine (PSE), Kosovo (XKX), Taiwan (TWN), Hong Kong (HKG),
Macau (MAC), Puerto Rico (PRI) and Greenland (GRL).
