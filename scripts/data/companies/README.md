# Companies of the world (v0.64.0, v0.64.1)

`build-companies.mjs` builds `public/data/companies/companies.json` and `more.json` from Wikidata (CC0), asked
through QLever, the University of Freiburg's public copy of Wikidata (https://qlever.dev/wikidata).

    NODE_USE_ENV_PROXY=1 node scripts/data/companies/build-companies.mjs --fetch   # asks Wikidata (about 30 minutes;
                                                                                  # answers kept in .cache/companies)
    node scripts/data/companies/build-companies.mjs                               # builds the two files, no network
    node scripts/data/companies/build-companies.mjs --check                       # in npm run check:data
    node scripts/test/companies.mjs                                               # the quizzes and the real data

`--fetch` writes `wikidata-companies.json` (the snapshot, about 6 MB, kept in the repository so that the build needs no
network). The answers are cached by the list of companies they were asked for: a change to the list asks again. The
mirror answers some batches of 2,500 with a server error and their halves without one; such a batch is asked again in
halves, down to about 150 items.

## Which companies

- **A business that still exists:** an item that is a business (P31/P279\* Q4830453) with no dissolution date (P576),
  a country that is one of today's (P17; for one with no country of its own, see below), and articles in 4 Wikipedias
  or more (57,815 candidates; 33,385 with one of today's countries).
- **Not a company:** an item that is also a school, a place, a club, an event, a ship, a government agency, an
  international organisation or a criminal group is left out (`ALWAYS`), and so is a brand alone: a brand, a
  trademark or an imprint is not a kind of business. A restaurant or store chain is, though Wikidata files it under
  brand too: IKEA, Pizza Hut, Starbucks, Burger King, Aldi, 7-Eleven are kinds of chain and nothing else. A
  building, a website, a shop or a charity is kept only when Wikidata also gives a business kind that is not one of
  the general ones (`isCompany`): McDonald's (a restaurant chain), Walmart, Pemex (a gas-station chain) and Amazon are
  in; Gmail, YouTube and Google Maps (services of a company) are not. Descriptions that say what it is not
  (`NOT_DESC`: university, museum, "building or structure", "service developed by"…, unless they also say company,
  bank, airline…) and names or descriptions of crime, political parties and the stage (`NEVER`) are left out too.
- **`companies.json`, loaded first:** the world's best known, 4,724 with articles in 16 Wikipedias or more (the floor
  is picked to keep the list near 5,000), and every company above them in a chain of owners (P749 parent
  organization), however well known, less those that are not companies: 4,901 in all.
- **`more.json`, loaded after it:** each country's own best known below that, down to 4 Wikipedias, up to a share
  scaled to the size of its economy (12 companies and 2.5 more for each square root of a billion dollars of GDP, up
  to 400: the United States 378, Mexico 102, Iceland 25), with their owners too: 6,481 in all. 11,382 companies of 204
  countries; in both files, the United States 1,645, Japan 636, Spain 191, Mexico 113, Nigeria 69, Iceland 31.

## Where it is based

- **Its country:** the country of its headquarters (P159) when that is one of its countries (P17); else the
  headquarters' country when they agree on one (Wikidata gives Tesla Israel alone, its headquarters in Austin); else
  its only country; else the country its headquarters' point falls in.
- **With no country of its own** (no P17): its headquarters' country; else its country of origin (P495); else the
  country of the place it was founded in (P740). Wikidata gives IKEA no country and no headquarters, only Sweden as
  its country of origin; Pizza Hut only Wichita, where it was founded. Wikidata leaves out the country of a service, a
  publication or a brand far more often than a company's, so one with no country of its own is left out when it is
  also a website, an online service, a channel, a periodical or a charity (`NO_COUNTRY_NOT`: Facebook, Telegram,
  Google Play, Metacritic), or a brand that says only that it is a business (Redmi, Durex, Axe). A chain says what
  kind of business it is (IKEA is a furniture store chain) and stays.
- **Its place:** its headquarters' town in that country, with its coordinates or those of the place it lies in (P131,
  up to three steps up); else its own point (P625), snapped to the nearest town of the app's cities within 30 km;
  else its country's capital, named after the country ("Japan: companies whose town Wikidata does not give"). 10,623
  of the 11,382 have their own town.

## What it does: the sector

Twelve sectors (`SECTORS`): banks and finance, technology and telecoms, media and entertainment, vehicles and
aerospace, transport and travel, energy and mining, industry and construction, shops and consumer goods, food and
drink, health and pharma, business services, other. `sectorFrom` reads, in order, Wikidata's English description,
the names of its kinds (P31), its industries (P452) and the industries above them, and its name; the first rule of
`SECTOR_RULES` that matches any of them wins (word boundaries matter: "sports" is not "ports", "hospitality" is not
"hospital"), then the weaker `WEAK_RULES` ("conglomerate", "holding"). 4% are left as other. The card names the first
industry that says the same sector ("Vehicles and aerospace · automotive industry").

## Who owns it

In this order (`own`):

1. **State-owned:** its kind is a state-owned enterprise; or a state (a country, a government, a ministry, a region
   or town, a sovereign fund, by kind or by name: "Public Investment Fund", "Government of Norway") owns half of it or
   more, or owns a share Wikidata does not give and it is not listed; or its description says so ("state-owned",
   "empresa estatal") and not that it was privatised. What a state-owned company owns is the state's too.
2. **Co-operative or mutual:** its kind, or its description (co-operative, mutual, credit union, building society,
   Raiffeisen, Genossenschaft…): Crédit Agricole, Rabobank, Migros, Arla, Fonterra, Mondragon. They are few among the
   best known (35).
3. **Listed:** on a stock exchange now (P414 with no end date); or a "public company" (P31 Q891723) that nothing owns
   (Wikidata calls many a subsidiary a public company: SEAT is part of a group, not listed).
4. **Part of a group:** another company owns it (P749, or a subsidiary kind).
5. **Privately held:** none of these.

Its owners (P127, no end date) are shown on the card with their shares (P1107; some statements give it in per cent,
"9.98" for BAIC's 9.98% of Mercedes-Benz Group, and are read as such), each owner once with its latest share (by
P585), those under 5% and its own shares ("treasury stock") left out.

## How far it reaches (an estimate)

From where it works (P2541), the countries of its subsidiaries anywhere on Wikidata (P355, and P749 the other way),
what it is ("multinational", "multinacional", "local", "regional bank"…) and how many Wikipedias write about it:

- **Worldwide:** it works in the whole world, or has subsidiaries in 10 countries or more, or calls itself
  multinational with 4 or more or with articles in 50 Wikipedias or more, or has articles in 90 or more.
- **International:** multinational, or subsidiaries in 4 countries or more (2 with 40 Wikipedias), or 60 Wikipedias.
- **Regional (a few countries):** a subsidiary abroad, or it works in a continent, a region or an international
  organisation's countries.
- **Local:** its description says local, municipal, savings bank, credit union, county or provincial, or every area
  it works in is within its country.
- **National:** the rest.

In all: worldwide 355, international 947, regional 1,377, national 8,583, local 120.

Ownership in all: listed 2,594, privately held 5,603, state-owned 925, co-operative or mutual 35, part of a group 2,225.

## The files

Each file has its own places; the app joins places with the same name and point. `about` in each file describes the
rows. Companies of the first file are owned only by companies of the first file (`--check`); those of the second can
be owned by companies of either.

## Checks

`--check` (in `npm run check:data`) fails when the files are not what the snapshot builds, or when one of a few
well-known companies is missing or wrong (Toyota: Japanese, 1937, vehicles, worldwide; Nestlé; Pemex and Saudi Aramco,
state-owned; Meta Platforms; SEAT and Audi in the Volkswagen Group; Grupo Bimbo; Banco Santander; Mondragon, a
co-operative; IKEA, Swedish, which Wikidata gives no country; Carrefour, French, which it gives France and Belgium).
`scripts/test/companies.mjs` checks the joins and the three quizzes on a small made-up world, then the real data: the
same companies, the world's best known (McDonald's, Walmart, Amazon, Google, Apple, Microsoft, Samsung Electronics,
Tesla, The Coca-Cola Company, and the chains: IKEA, Pizza Hut, Starbucks, Burger King, Decathlon), every kind of owner
and reach, few without a sector, and ten questions for each quiz from the first file.

## No logos

Logos are trademarks and are not used. A company's picture is its Wikidata picture (P18: its headquarters, a shop, a
product), read live from Wikimedia Commons with its licence, and never a file whose name says logo, wordmark, emblem
or icon, nor an SVG.
