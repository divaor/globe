# Life in the past: sources

The data of the **Life in the past** filter (v0.69.0): how people lived in each place of the Time machine's border
maps, to compare with home today. Built by `scripts/data/lifepast/build-lifepast.mjs` (the format of the hand-written profiles
is in `scripts/data/lifepast/README.md`).

| File | What | Source |
|---|---|---|
| `past.json` | Profiles of the cultures of the past, matched to the border maps' polities by name or by place: life expectancy, adult lives, children's deaths, income, reading, height, slavery and serfdom, war, people, government, food, languages, beliefs, women's lives and a day of an ordinary person, by era | Written for the app from historians' and economists' estimates (the Maddison Project Database for income, and the books and papers named in each profile's `src`) |
| `countries.json` | From 1800, every 5 years, for each of today's countries: life expectancy, income per person (2017 international dollars), children dying before 5, and the government (0 closed autocracy to 3 liberal democracy); and, for each border map from 1800, the share of each polity's people in each of today's countries | Gapminder (life expectancy, GDP per person, child mortality); V-Dem's Regimes of the World, through Our World in Data; the shares computed from the border maps, Natural Earth's countries and Our World in Data's population (`then/population.json`) |

## Gapminder

- **What:** life expectancy at birth (`lex`), GDP per person in 2017 international dollars (`gdp_pcap`) and
  children dying before age 5 (`child_mortality_0_5_year_olds_dying_per_1000_born`), by country and year, from
  Gapminder's Fast Track datasets.
- **URL:** https://github.com/open-numbers/ddf--gapminder--fasttrack (downloaded by `fetch-lifepast.mjs`).
- **Licence:** CC BY 4.0. Attribution: "Free data from Gapminder.org".
- **What we did:** kept 1800 to 2025 every 5 years, by the app's country ids. Past values written by hand in Maddison
  Project 2011 dollars are turned into Gapminder's 2017 dollars by ×1.34, the median ratio of the two for 509
  country-years where both have a value.

## V-Dem: Regimes of the World, through Our World in Data

- **What:** the political regime of each country (0 closed autocracy, 1 electoral autocracy, 2 electoral democracy,
  3 liberal democracy), from Lührmann, Tannenberg and Lindberg (2018), *Regimes of the World (RoW)*, Politics and
  Governance 6(1), with V-Dem's data, as Our World in Data publishes it (`political-regime`).
- **URL:** https://ourworldindata.org/grapher/political-regime
- **Licence:** V-Dem's data are CC BY-SA 4.0, and so are the regime values in `countries.json` (Our World in Data's
  own work is CC BY 4.0).

## Maddison Project Database

- **What:** income per person in the past (2011 international dollars), the yardstick the profiles' `gdp` is written
  in (Bolt and van Zanden, *Maddison style estimates of the evolution of the world economy: a new 2023 update*,
  Journal of Economic Surveys, 2024).
- **URL:** https://www.rug.nl/ggdc/historicaldevelopment/maddison/
- **Licence:** CC BY 4.0. Only used as a reference for the estimates written by hand: no table is copied.
