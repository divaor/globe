# Companies of the world

Built by `scripts/data/companies/build-companies.mjs` (README there).

| File | What | Source |
|---|---|---|
| `companies.json` | 4,901 companies, loaded first: the world's best known (4,724 with articles in 16 Wikipedias or more, less those left out) and every company above them in a chain of owners. Name, a few words on what it is, where it is based (its headquarters' town, or its country's capital when Wikidata gives no town), the year it was founded, its sector, who owns it (listed, privately held, state-owned, co-operative, part of a group) and its owners with their shares, how far it reaches (an estimate), employees, and how many subsidiaries it has | Wikidata (CC0): businesses that still exist, with a country of today (with none, their headquarters', their country of origin or the one they were founded in) |
| `more.json` | 6,481 more companies, loaded after it: each country's own best known below the world's list, down to 4 Wikipedias, up to a share scaled to the size of its economy (the United States 378, Mexico 102, Iceland 25), with their owners. The same rows, with places of their own | Wikidata (CC0) |

- **Not companies:** schools, places, clubs, events, ships, government agencies, international organisations, criminal groups, brands alone, and services or buildings of a company (Gmail, YouTube) are left out. A restaurant or store chain is a company (IKEA, Starbucks, Burger King). With no country on Wikidata, a website, an online service, a channel, a periodical or a brand that is only "a business" is left out (Facebook, Google Play, Redmi).
- **Sector, ownership and reach** are worked out by the build script from Wikidata's description, kinds, industries, owners, stock exchanges, subsidiaries and operating areas; how far a company reaches is an estimate.
- **Shares:** some statements give an owner's share in per cent; they are read as such. Each owner is shown once, with its latest share.
- **No logos.** Pictures are files on Wikimedia Commons (P18: a headquarters, a shop, a product), asked live by the browser, each with its licence and author read live from Commons; a file named as a logo, wordmark, emblem or icon is never shown.
- The questions go to QLever, the University of Freiburg's public copy of Wikidata (https://qlever.dev/wikidata), which is refreshed from Wikidata's own dumps.
