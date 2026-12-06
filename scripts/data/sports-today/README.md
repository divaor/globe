# Sports today

How each sport of Sports through time stands today, country by country: how popular it is, the national league
and whether it is professional, membership of the world body, and the national team's best results; and for the
sport as a whole, its world body, its world competitions, whether it is played at the Olympics and since when it is
professional. The map filter "Sports today" draws it as a heat map.

One file per sport, `scripts/data/sports-today/<sport>.json` (the sport ids of `scripts/data/sports/_collection.json`),
checked and copied to `public/data/sports-today/<sport>.json` by `build-today.mjs` (`--check` in CI).

```sh
node scripts/data/sports-today/build-today.mjs            # check and write public/data/sports-today/
node scripts/data/sports-today/build-today.mjs --check    # CI: the sources are valid and the output is up to date
```

## The file

```jsonc
{
  "sport": "football",
  "asOf": "2026-12",                       // when the facts were checked (rankings and holders change)
  "about": {
    "text": { "en": "...", "es": "..." },  // 2-4 sentences: where the sport stands today
    "body": { "name": { "en": "FIFA", "es": "FIFA" }, "founded": 1904, "members": 211, "wiki": { "en": "FIFA", "es": "FIFA" } },
    "olympic": { "status": "in", "since": 1900, "note": { "en": "...", "es": "..." } },
    "pro": { "since": 1885, "note": { "en": "...", "es": "..." } },
    "players": { "en": "About 270 million (FIFA, 2006)", "es": "Unos 270 millones (FIFA, 2006)" },
    "competitions": [
      { "name": { "en": "FIFA World Cup", "es": "Copa Mundial de la FIFA" }, "first": 1930, "every": 4,
        "holder": { "en": "Argentina (2022)", "es": "Argentina (2022)" }, "wiki": { "en": "FIFA World Cup", "es": "Copa Mundial de Fútbol" } }
    ]
  },
  "countries": {
    "BRA": {
      "level": 4,
      "league": { "name": "Campeonato Brasileiro Série A", "since": 1959, "pro": "pro" },
      "joined": 1923,
      "best": { "en": "World champions 1958, 1962, 1970, 1994 and 2002", "es": "Campeón del mundo en 1958, 1962, 1970, 1994 y 2002" },
      "note": { "en": "...", "es": "..." }
    }
  },
  "sources": [{ "title": "...", "url": "..." }]
}
```

- `about.olympic.status`: `in` (on the programme today; `since` the year it came, or came back), `was` (played at
  past Games: `years` such as "1900–1924"), `coming` (`since` the first Games it will be played at), `demo`
  (only a demonstration sport), `no` (never). `note` says which form is played (rugby sevens, flag football).
- `about.pro.since`: the year players could first be paid openly (`null` for an amateur sport, such as the Gaelic games).
- `about.competitions`: the world competitions (men's and women's), then the great continental and club ones;
  `every` in years, `holder` the latest winner with the year.
- `countries` keys are ISO A3 codes of the app's countries (`node scripts/data/build-conflicts.mjs --list countries`).
  A country is listed when the sport is organised there (a national body, a league, a national team).
- `level`, the heat map:
  - `4` a national passion: the most followed sport, or one of the two;
  - `3` a major sport: a big following, professional or large leagues, a strong national team;
  - `2` popular: a national league and a real following, but behind other sports;
  - `1` played: a small community, a national body or team, mostly amateur.
- `league`: the top national league for men: its name (as it is known, in its own language or English), `since`
  (the year the league, under any name, began) and `pro`: `pro` (players are paid full-time), `semi`
  (semi-professional: some paid, most with other jobs) or `amateur`. Leave `pro` out when unsure.
- `about.leagueKind` (optional): `"competition"` for a sport played by individuals rather than in leagues (boxing,
  athletics, cycling, skiing): each country's `league` is then its top national competition or professional circuit
  (the national championships, a professional tour, the racing calendar), with the same `since` and `pro`, and the
  map and the card say "competition" instead of "league". Leave it out for a team sport (`"league"`, the default).
- `joined`: the year the national body joined the world body; `member: true` for a full member when that year is not
  known; `associate: true` for an associate member (or an affiliate or observer). Only for a sport with a world body
  that has member nations (`about.body`); leave `about.body` out when there is none (Australian rules, the Gaelic
  games: the GAA runs its clubs abroad itself), and say who governs the sport in `about.text`.
- `best` (optional): the national team's top results, men's and women's (world titles, finals, continental titles).
- `note` (optional): one sentence: where in the country it is played, a rival sport that leads, a famous club.
- `parts` (Britain only): England, Scotland, Wales and Northern Ireland play as separate nations: a list of
  `{ "name": {en, es}, "level", "league", "joined", "best" }`. The map colours Britain by the highest level.
- Spanish is Latin American; thousands with a space (`40 000`).
