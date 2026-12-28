# Eras and ideas, Food through time, Great structures, Peoples and civilizations, Life through time, Games of the world, Journeys and trade routes, Religions and philosophies, Writing and languages, Plagues and cures, Natural disasters: authoring guide

The time-travel collections share the story format of Wars and conquests:

| Collection | Folder | What a story shows |
|---|---|---|
| Eras and ideas | `scripts/data/eras/` | where a movement happened: its cities, people, works, inventions and how the ideas spread |
| Food through time | `scripts/data/food/` | where crops and animals were tamed, how foods travelled, where dishes were born |
| Great structures | `scripts/data/structures/` | where and when great structures were built, by whom, why and how |
| Homes, streets and daily life | `scripts/data/living/` | how ordinary things are made and used, then and now, all over the world: homes, building materials, flats, streets, city plans, water, drains and toilets; rubbish, light, heat, kitchens, washing, beds, clothes, transport, shops, school, fire and burial (see [Homes, streets and daily life](#homes-streets-and-daily-life) below) |
| Customs and society | `scripts/data/society/` | how people have lived together and how the rules changed: marriage, love and gender, greetings, table manners, hats and veils, women's lives, children at work, slavery, castes and ranks, strangers, taboos and offerings (see [Customs and society](#customs-and-society) below) |
| Myths and legends | `scripts/data/myths/` | how the great tales were born, travelled and changed: floods, creation, dragons, tricksters, the land of the dead, legends that may remember a real event, King Arthur, vampires, lands that never were, monsters (see [Myths and legends](#myths-and-legends) below) |
| Peoples and civilizations | `scripts/data/people/` | human origins and migrations, and where civilizations rose and fell, with their capitals, works and what remains |
| Life through time | `scripts/data/life/` | the story of life on the drifting continents: first life, fossils, extinctions, dinosaurs, mammals, the Ice Age, tamed animals, species then and now (see [Life through time](#life-through-time) below) |
| Games of the world | `scripts/data/games/` | every Summer and Winter Olympics and every men's and women's World Cup, with the countries that took part, medals, champions and boycotts; the Tour de France and the great marathons (see [Games of the world](#games-of-the-world) below) |
| Sports through time | `scripts/data/sports/` | how the world's sports began and changed: the ancient and folk ball games, the first written rules, clubs, leagues and governing bodies, the trophies, the women who fought to play, and how one game split into many (see [Sports through time](#sports-through-time) below) |
| Animals we tamed and bred | `scripts/data/breeds/` | how people tamed animals and bred them: where and when each was first kept, how it travelled with people, how breeds were made, by whom and for what, and how they changed; with the breeds of the world on the map (see [Animals we tamed and bred](#animals-we-tamed-and-bred) below) |
| Journeys and trade routes | `scripts/data/journeys/` | great journeys followed leg by leg (Marco Polo, Ibn Battuta, Zheng He, Cook, the race to the Poles...) and the trade routes that carried silk, spices, gold, salt and silver, and enslaved people across the Atlantic (see [Journeys and trade routes](#journeys-and-trade-routes) below) |
| Religions and philosophies | `scripts/data/beliefs/` | where faiths and schools of thought began and how they spread, told neutrally: founders and teachers, sacred places, texts, missions and pilgrimages, councils and reforms, persecutions, and where each is followed today (see [Religions and philosophies](#religions-and-philosophies) below) |
| Writing and languages | `scripts/data/writing/` | the separate inventions of writing, how scripts spread and changed, the people who made and deciphered them, and how the great language families spread (see [Writing and languages](#writing-and-languages) below) |
| Plagues and cures | `scripts/data/plagues/` | where epidemics began and how they travelled, month by month where the sources allow, how people lived through them, and the discoveries, vaccines and medicines that fought them (see [Plagues and cures](#plagues-and-cures) below) |
| Natural disasters | `scripts/data/disasters/` | great eruptions, earthquakes, tsunamis, floods and storms, hour by hour where the sources allow, with their effects around the world, the science and the warnings that came after (see [Natural disasters](#natural-disasters) below) |
| Space exploration | `scripts/data/space/` | the space race, footprints on the Moon, robots to the planets, rovers on Mars and astronomy through history; steps can happen **on another world**, drawn on its real map (see [Space exploration](#space-exploration) below) |

**Read `scripts/data/conflicts/README.md` first.** It covers dates, the camera, sides and their territory
(`control` with area expressions), `moves` (routes), `events`, `aftermath` and sources, which work the
same here. `structures/seven-wonders.json` is a complete example that uses the catalogue.

## What is different from wars

- There are no `battles`, `casualties` or `deaths`.
- `sides` are optional (0 to 8). Use them for coloured regions (`control`: where the Renaissance flourished,
  the Fertile Crescent, the corn belt) and coloured routes (`moves`: how printing spread, how maize
  travelled, a voyage). A side's `name` is its legend label, so name it for what the colour means.
- `outcome` is the legacy: what the era, food or building left to the world (2–4 sentences).
- Markers, called **items**, are the heart of these stories: people, works, places, inventions, dishes,
  structures. A step shows items in two ways:
  - `places`: items written inside the step;
  - `show`: ids of items in the collection's shared catalogue (`_collection.json`).

  Each step's items pop up on the map. Items from earlier steps stay as small dots, and tapping any of
  them opens its card, with a picture from Wikipedia.
- `"catalog": "all"` at the top of a story makes a **time tour**: every catalogue item dated from the
  story's `start` to its last step appears on the map from its `date` on, while the steps tell the story
  and `show` the highlights (a step can also `show` an older item). `"catalog": "quakes"` makes a time tour of the
  items in `_catalog-quakes.json` only, for a collection with more than one time tour.

## Items

| Field | |
|---|---|
| `id` | needed in the catalogue (lowercase, hyphens: `great-pyramid-giza`); optional in `places` |
| `name` | `{ "en", "es" }` |
| `at` | `[lon, lat]`, precise (4 decimals) for buildings and sites; for a person, where the step's work happened |
| `cat` | a category id from `_collection.json` (below) |
| `icon` | optional emoji; defaults to the category's (✍️ for a writer, 🎭 for a theatre...) |
| `type` | optional: `person`, `work`, `place`, `invention`, `event`, `site`, `dish`, `crop`, `animal`, `structure`, `institution`, `fossil` (a fossil find), `culture` (a civilization or people as a whole), `species` (a living or extinct kind of organism), `ship`, `goods` (a traded good), `script` (a writing system), `language` (a language or a family of languages), `disease` (a disease or the germ that causes it), `instrument` (a musical instrument), `genre` (a style of music, dance, writing or art) (quizzes use it) |
| `date` | when it happened or was made: a work's creation, an invention, a dish's first record, the start of a building. Dates older than 10,000 BC are written as years ago (14,400 years ago is `-14400`, 3.2 million years ago is `-3200000`); the app shows them as "14,400 years ago" |
| `end` | optional: when it was finished (a building, a long work) |
| `until` | optional: when it stopped existing (a civilization's fall, a city abandoned, a building lost). The card shows `date`–`until`, and a time tour takes it off the map after `until` |
| `life` | people only: `["born", "died"]` dates (`died` may be `null`) |
| `place` | `{ "en", "es" }`: where, as a reader would say it today ("Florence, Italy") |
| `text` | **required**: 1–2 sentences (about 220 characters at most): what it is and why it matters |
| `details` | optional: 60–150 words of story, shown on the card |
| `why`, `how`, `by` | optional (structures above all): why it was built, how (materials, workforce, techniques), who built or designed it. For a work, `by` is its maker: the painter, sculptor, writer or composer, as `{ "en": "Vincent van Gogh", "es": "Vincent van Gogh" }` (the Who made it? quiz uses it) |
| `size`, `status` | optional: dimensions; what is left today (standing, ruins, lost, rebuilt) |
| `facts` | optional: `[{ "label": {en, es}, "value": {en, es} }]`, e.g. a record, a famous quote, an ingredient list |
| `country` | optional: ISO A3 code of today's country of origin (dishes above all: the dish quiz uses it) |
| `wiki` | `{ "en": "Article title", "es": "Título del artículo" }`: the **exact** titles of the Wikipedia articles (the card shows their picture). Check that both exist, for example `https://en.wikipedia.org/api/rest_v1/page/summary/Mona_Lisa` and `https://es.wikipedia.org/api/rest_v1/page/summary/La_Gioconda`. |
| `img` | Optional. A Wikimedia Commons file name such as `"Pane di Pompei.jpg"` (no `File:`), for the card's picture when neither article has a lead picture of its own (the summary address above then has no `thumbnail`). It is used before the articles' picture. |
| `sample` | Optional. Some text in the item's own script, shown large on its card: `{ "text": "𐤀𐤁𐤂𐤃", "latin"?: "ʾalp bēt gaml dalt", "means"?: { "en", "es" } }`. `text` is 1–40 characters, `latin` how it reads in Latin letters, `means` what it means, shown as written: a translation in quotes (`"'water'"`) or a short note (`"the first four letters"`). A meaning that only repeats the sample ("Hello" for an English reader) is left out of the card. For scripts, languages, inscriptions and books (see [Writing and languages](#writing-and-languages)). |

| `audio` | Optional. A recording on Wikimedia Commons, played on the card and with its step when music is on: `{ "file": "Beethoven Symphony 5 opening.ogg", "start"?: 0, "end"?: 20, "by": {en, es}, "license": "CC0" }`. See [Music and dance](#music-and-dance). |
| `quote` | Optional. A line of a book, poem or song in its own language and script: `{ "text": "En un lugar de la Mancha...", "lang": "es", "latin"?: "...", "means"?: {en, es}, "from"?: {en, es}, "free": true }`. See [Books and writers](#books-and-writers). |
| `whs` | Optional. The UNESCO reference number of the World Heritage site the item is or belongs to, such as `252` for the Taj Mahal (the number in its address, whc.unesco.org/en/list/252). The build checks it against the World Heritage List and the card says "World Heritage since 1983", with a link to UNESCO's page and a warning when the site is in danger. Any collection may use it. |

A step usually shows 2–8 items; a story has 8–16 steps (up to about 20 for a big time tour) and 30–80 items.

**One thing, one entry.** A dish or structure that is in the catalogue is shown with `show`, not written again
in `places`. When the same person, place or crop appears in several stories of a collection, give it the same
`id` in each: each story keeps its own text, and Browse everything and the quizzes list it once. A full build
warns when two items of a collection have the same name.

## The collection file

`scripts/data/<folder>/_collection.json` holds the collection's `name`, its fixed `categories` (id, icon,
colour) and the `catalog`, a list of items with `id` that any story of the collection can `show`.
Catalogue items are listed once; several stories may show the same item. A big catalogue may be split
into extra files beside it, `_catalog-<part>.json`, each `{ "catalog": [...] }`; ids must be unique
across all of them.

- **Eras:** art, architecture, literature, music, philosophy, science, medicine, technology, exploration,
  politics, learning, economy, space, place.
- **Food:** crop, animal, site, bread, noodles, rice, stew, street, main, sweet, drink, ferment, spice, trade.
- **Peoples:** fossil, tools, art, journey, farming, city, temple, ruler, tomb, writing, knowledge, trade, war,
  person, place, culture.
- **Life:** microbe, invertebrate, fish, plant (plants and fungi), amphibian, reptile (sea reptiles too), dinosaur,
  flyer (pterosaurs and birds), mammal (mammals and their ancestors), tamed (tamed animals), event (Earth events:
  impacts, eruptions, ice ages), site (fossil sites and places), scientist (fossil hunters and scientists).
- **Structures:** megalith, pyramid, temple, church, mosque, fort, palace, city, bridge, water, tunnel,
  tower, monument, arena, science.
- **Games:** summer, winter, football (the host markers of the Olympics and World Cups), athlete (athletes and
  players), moment (a famous moment: a race, a goal, a ceremony), protest (protests, boycotts and bans), venue
  (stadiums, courses), cycling, running, ancient (the games of Olympia and other ancient games).
- **Sports:** one category per sport, so the map and the quizzes can tell them apart: ancient (ancient and folk ball
  games), football (association football, soccer), rugby (rugby union), league (rugby league), gridiron (American
  football), canadian (Canadian football), aussie (Australian rules football), gaelic (Gaelic football), hurling
  (hurling and camogie). Later releases add the bat, stick and racket sports and the others.
- **Journeys:** traveller (explorers, merchants, pilgrims, sailors, guides), city (cities and courts), port, caravan
  (oases, caravanserais, desert and mountain stations), ship (ships and fleets), goods (silk, spices, gold, salt,
  silver, porcelain...), encounter (peoples and rulers met), discovery (discoveries and science), book (the books
  and maps journeys left), nature (passes, capes, straits, rivers, glaciers), camp (camps, forts and winter quarters),
  ice (polar camps, depots, the Poles),
  slavery (forts, ports, markets and ships of the slave trade), resistance (revolts, maroons, abolition), event
  (turning points: a landing, a death, a shipwreck).
- **Religions and philosophies:** founder (founders, prophets and teachers), thinker (philosophers and scholars), monk
  (monks, nuns and missionaries), sacred (sacred places and temples), text (sacred texts and books), learning (schools,
  monasteries, universities), pilgrimage (pilgrimages and festivals), spread (missions and conversions), ruler (rulers
  and states), council (councils, schisms and reforms), persecution (persecution and conflict), community
  (communities and diaspora), ancient (ancient rites and gods), art (art and music), event (turning points).
- **Writing and languages:** script (writing systems), inscription (inscriptions and tablets), book (books and
  manuscripts), printing (paper and printing), person (scribes, inventors and scholars), decipher (code breakers),
  language (languages), homeland (homelands and origins), city (cities and centres of learning), ruler (rulers and
  states), grammar (grammars and dictionaries), revival (languages lost and revived), code (codes and new media:
  Braille, Morse, Unicode), event (turning points).
- **Plagues and cures:** outbreak (outbreaks and epidemics: where a disease struck), disease (diseases and germs), carrier
  (rats, fleas, mosquitoes, bats and other carriers), route (how it travelled: ships, caravans, armies, railways, flights),
  scientist (doctors and scientists), discovery (discoveries), vaccine (vaccines), medicine (medicines and treatments),
  health (hospitals and public health: quarantine, sewers, the WHO), society (how people lived through it: work, wages,
  faith, daily life), persecution (blame and persecution), art (art, books and memory), event (turning points).
- **Natural disasters:** eruption (eruptions), quake (earthquakes), tsunami (tsunamis), flood (floods), storm (storms and
  cyclones), drought (droughts and famines), climate (effects on weather and climate: a year without a summer, red
  sunsets), town (towns and people hit), site (ruins and sites), witness (witnesses and writings), science (science and
  warnings), relief (rescue and rebuilding), art (art and memory), event (turning points).

- **Inventions:** tools (tools and materials: stone, pottery, metals, glass, concrete), farming (farming and food), transport
  (getting around: wheels, ships, bicycles, trains, cars), flight, print (paper and printing), communication (messages
  and media: telegraph, telephone, radio, television, the Internet), time (time and measurement), optics (lenses and
  images: glasses, telescopes, microscopes, cameras, film), energy (power and energy), computing, home (everyday
  things), medicine, weapons (gunpowder and weapons), inventor (inventors), lab (workshops and labs), event (turning
  points).
- **Homes, streets and daily life:** home, material (building materials), technique (ways of building), block (flats and
  towers), settlement (towns and city plans), street, transport (getting around), water (water supply), drain (drains,
  sewers and toilets), waste (rubbish), light, heat (warm and cool), kitchen, wash (washing and bathing), sleep (beds and
  furniture), clothes, shop, school (childhood and school), safety (fire and safety), death (burying the dead), person, event.
- **World Heritage:** monument (monuments and temples), city (historic towns), archaeology (ruins and archaeological
  sites), landscape (cultural landscapes), nature (natural sites), wildlife, threat (threats and damage: war, fire,
  floods, tourism, mining), rescue (rescue and rebuilding), person (people), institution (UNESCO and its partners:
  ICOMOS, IUCN, ICCROM), event (turning points).

Don't add or rename categories without asking. Only one person edits a `_collection.json` at a time.

## Workflow

```sh
node scripts/data/build-conflicts.mjs --kind eras --only renaissance --check --lint --preview <dir>
node scripts/data/build-conflicts.mjs --kind structures --check          # the whole collection
```

Look at every preview PNG. The current step's items are large dots with their names, and earlier items
are small dots. Fix anything in the wrong place (a museum in the sea, a city on the wrong river).

## Content

- **Be accurate.** Check every date, place, attribution and figure, and give the sources you used.
  Wikipedia articles and their infoboxes are fine. When sources disagree, say "about" or give a range,
  and say so in the text.
- **Be fair and humane.** Name who paid the price: enslaved people on sugar and cotton plantations,
  colonial violence, child labour in early factories, famines, workers who died building great structures.
  Treat religions and cultures with respect, and credit the many places where ideas were born: paper,
  printing and gunpowder in China, mathematics in India and Baghdad, cacao and maize in the Americas.
- **Write plain, vivid language** for a curious general reader, in short sentences.
- **Spanish:** write natural Latin American Spanish with the usual Spanish names (Miguel Ángel, la Ilustración,
  Gutenberg, la Gioconda, el maíz): papa, frijol, maní, jugo, crema, carne de res (ternera is veal), camarón,
  computadora, celular, auto, not the words of Spain (patata, judía, cacahuete, zumo, nata, gamba, ordenador,
  móvil, coche). Put a space as the thousands separator (`40 000`) and write BC as `a. C.`.
- **Steps go in date order.** Each step's title is 2–6 words, and its text is 1–2 sentences (at most
  about 220 characters).

## Life through time

`scripts/data/life/` tells the story of life, from the first microbes to the animals we live with. Its stories
are drawn on **the continents of their age**: a step older than 5 million years shows the continents where the
plate model of "Pangea to today" puts them at the step's date (Merdith et al. 2021, back to 1000 million years
ago), and every marker, route and camera on it moves with its plate.

- **Dates** are years ago, as negative numbers (up to ten digits): 66 million years ago is `-66000000`, 3.7
  billion years ago is `-3700000000`, 20,000 years ago is `-20000`. Steps go in date order; a story may end
  with a step in our time (`2024`).
- **Write every `at` as today's place**: the longitude and latitude where the fossil is found or the rock is
  today (4 decimals for a site). Do the same for `moves` paths, `events` and cameras. The app moves each point
  with the plate it is on, so a *Tyrannosaurus* from Montana appears where Montana was 66 million years ago,
  and fossils of the same animal in Africa, India and Antarctica come together on Pangea.
- **The map of a step**:
  - younger than 5 million years: today's map, as in the other collections (areas with `control` allowed:
    ice sheets, a species' range);
  - from 5 to 1000 million years ago: the continents of the step's age. These steps can't have territory
    (`control`): show items, `moves` and `events`. The coastlines are today's, moved with their plates (the
    model doesn't redraw old seas and shorelines), so don't describe a step as if the map showed a shallow
    sea or a vanished coast;
  - older than 1000 million years: today's land, greyed, because the plate model doesn't go back so far. Say
    in the text that the rocks are found today in Australia, Greenland..., not where they were.
- **Cameras** in old steps: point at a place on land today; the view follows it to where it was. Zoom 1–1.3
  shows a whole supercontinent. On a phone the view zooms out until the step's markers fit.
- **Items**: `type` is `species` for an organism, `fossil` for a famous find (a specimen with a name, a
  fossil bed), `site`, `event`, `person`, `place` or `animal` (a tamed animal). `date` is when it lived (the
  age of the fossil or the species' first appearance) and `until` when it died out; a living species has no
  `until`. Who found it and when goes in `details` or `facts`.
- **Eras**: `precambrian`, `paleozoic`, `mesozoic` or `cenozoic`, by the story's main period; a story about
  people (the fossil hunters) uses the human eras (`modern`...).
- **Check the previews**: in an old step the preview shows that age's continents with the markers where they
  were. `--lint` warns when a place is far from any land of the plate model or sits on land the model only
  adds later; look at those markers.
- **Be careful with science**: give ages as the sources do ("about 375 million years ago") and say when a find
  or an idea is debated. Write scientific names as plain text, with no markup (Tiktaalik, Tyrannosaurus rex).

## Games of the world

`scripts/data/games/` tells the story of the world's great sporting events. A step that **is** a Games or a
World Cup names it with `"games"`, and the build adds the rest from Wikipedia's data:

```json
{ "date": "1936-08-01", "games": "summer-1936", "title": {...}, "text": {...}, "details": {...}, "places": [...] }
```

- **Ids**: `summer-1896` … `summer-2024`, `winter-1924` … `winter-2026`, `wc-1930` … `wc-2026` (men's World
  Cup), `wwc-1991` … `wwc-2023` (Women's World Cup). The list and every Games' facts are in
  `scripts/data/games/_data/events.json`: host, dates, nations, athletes, events, the teams with their
  athletes, the medal table, and, for a World Cup, the teams in FIFA's final ranking and the final.
- **What the build adds to such a step** (don't write it):
  - every country coloured by how its team took part: host, won medals or took part (Olympics); champions,
    runners-up, host or took part (World Cups); boycotted, withdrew, banned or not invited (from
    `games/_away.json`). Teams of the past colour the countries they are today (the Soviet Union, Yugoslavia;
    England, Scotland, Wales and Northern Ireland, East and West Germany are drawn as their own areas);
  - an arc from each team's country to the host city;
  - the host city's marker (`games-summer-1936`, from `games/_hosts.json`) with the facts and the medal table
    (or the last four of a World Cup), shown first;
  - a camera on the host city, unless the step has one;
  - the legend's sides (`g_host`, `g_medals`, `g_champion`, `g_runnerup`, `g_took`, `g_boycott`, `g_banned`).
- **What you write**: the step's `title`, `text` and `details` (what made these Games: records, stars,
  politics, firsts), and 2–5 items with `places`: athletes and players (`type: "person"`, `cat: "athlete"`,
  `at` where they won or the venue; `country`: their country's ISO A3 code), moments (`type: "event"`, `cat:
  "moment"` or `"protest"`) and venues (`type: "site"`, `cat: "venue"`). Give a person who appears in several
  stories the same `id` everywhere (`jesse-owens`, `pele`, `simone-biles`).
- **Steps without `games`** are ordinary steps: the ancient Olympics at Olympia, the founding of the IOC, a
  boycott's story, a Tour de France route (`moves`), a marathon's course.
- **Be fair**: name the boycotts and who paid for them (athletes kept home), apartheid South Africa's
  exclusion, the 1968 protests and the Tlatelolco massacre, the Munich massacre, doping scandals as the
  sources state them (bans, stripped medals), women's long fight to compete, and the workers who died building
  some venues.

## Sports through time

`scripts/data/sports/` tells how the world's sports began and changed. Each story follows one sport, or one turn of
the story (the ball games of the ancient world, how football split into codes, the women's game).

- **What a story tells:** how the game was played before it had rules, who first wrote them down and where, the first
  clubs, matches, leagues and governing bodies, the international matches and trophies, how the rules changed and
  why, professionalism, the women's game, how it spread round the world (`moves`: from the place it was taken from
  to where it took root, with `by: "sea"` for the long voyages), and where it stands today.
- **Items** carry the sport as their `cat` (`football`, `rugby`...), whatever they are, and `type` says what:
  `person` (players, founders, referees, writers of rules; `life`, and `country`: their ISO A3 code), `institution`
  (a club, a school, a league, a governing body: `date` its founding), `event` (a match, a final, a meeting, a
  ban, a split), `site` (a ground or stadium: `date` its opening; the venue of a famous match), `work` (a rule book, a
  famous newspaper letter or report: `by` who wrote it), `place` (a town where a game is played) and `culture` (a
  people's game as a whole). A trophy is an `event` (its first final) or an `institution` (the competition).
- **The family tree.** When a game is born from another, say so in the step and draw it: a `move` from where the
  parent game was played to where the new one began (Rugby School to Montreal and Cambridge, Massachusetts; English
  schools to Melbourne). The story "One ball, many games" follows every split.
- **One thing, one id.** The same club, ground, body or person keeps one id in every story: `rugby-school`,
  `the-football-association`, `freemasons-tavern`, `sheffield-fc`, `fifa`, `world-rugby`, `rugby-football-union`,
  `george-hotel-huddersfield`, `melbourne-fc`, `melbourne-cricket-ground`, `tom-wills`, `walter-camp`,
  `gaelic-athletic-association`, `hayes-hotel-thurles`, `michael-cusack`, `william-webb-ellis`, `croke-park`,
  `wembley-stadium`, `hampden-park`, `estadio-centenario`, `maracana`, `charles-miller`, `alexander-watson-hutton`,
  `dick-kerr-ladies`, `marn-grook`, `harpastum`, `cuju`, `kemari`, `mesoamerican-ballgame`. People shared with Games
  of the world keep its ids (`pele`, `jesse-owens`). Each story keeps its own `text`.
- **Be accurate about legends.** Say what is legend and what is record: William Webb Ellis "taking the ball in his
  arms" in 1823 rests on one account written in 1876; the claims that cuju, marn grook or the Mesoamerican ballgame
  were "the first football" are debated. Give the date the sources give and say "about" where they disagree.
- **Be fair.** Name who was kept out and who paid: women banned from the Football Association's grounds from 1921 to
  1971, working men's broken-time pay behind rugby's split, colour bars and segregation (the NFL's from 1934 to 1946,
  apartheid sport and its boycotts), Aboriginal players and racism, Bloody Sunday at Croke Park in 1920, deaths and
  head injuries (1905 in American football, CTE), and workers who built stadiums. Credit the many places games came
  from: the Olmec, Maya and Aztec ballgame, China's cuju, Japan's kemari, Aboriginal and Native American games.

## Animals we tamed and bred

`scripts/data/breeds/` tells how people tamed animals and bred them. Each story follows one animal, or one turn of the
story (wolves to dogs, the sheepdogs, the Victorian kennel clubs, the cost of breeding for looks). The breeds
themselves, one by one, are in the breed atlas (`scripts/data/breeds-atlas/`, its own format in
`scripts/data/breeds-atlas/README.md`), drawn by the map filter "Dog breeds" (v0.77.0).

- **What a story tells:** where and when the wild animal was first kept, and what the evidence is (bones, DNA, burials,
  art); how people and animals changed each other; how the animal travelled with farmers, traders and conquerors
  (`moves`, from where it was taken to where it took root); the old working types; the breeders, clubs, shows and
  standards that made the modern breeds; breeds lost and saved; and the animal today.
- **Items** carry the animal as their `cat` (`dog`, `horse`, `cattle`...), whatever they are, and `type` says what:
  `site` (an archaeological site: a burial, a cave, a settlement), `breed` (a breed or type where it took shape: use
  its breed-atlas id as the item id, so the two meet), `person` (a breeder, a scientist; `life`, and `country`: their
  ISO A3 code), `institution` (a kennel club, a breed club, a stud book, a research centre: `date` its founding),
  `event` (a show, a trial, a ban, a discovery, a famous journey), `animal` (a famous single animal: Barry, Hachikō,
  Balto, Laika; `life` its dates), `work` (a book, a painting, a study) and `place` (a town or region known for it).
- **One thing, one id.** The same site, breed, club or person keeps one id in every story: `bonn-oberkassel`,
  `the-kennel-club`, `american-kennel-club`, `fci`, `newcastle-dog-show-1859`, `crufts`, `max-von-stephanitz`,
  `charles-darwin`; breeds by their atlas id (`border-collie`, `german-shepherd`).
- **Be accurate about the science.** Where and when dogs were first tamed is still debated: give the evidence and the
  competing ideas (one or more origins, Siberia or East Asia or Europe), the dates as ranges, and say "about". Many
  breeds claim great age that DNA studies do not support; say what is legend and what is record.
- **Be fair.** Name the harm as well as the achievement: breeding for looks (flat faces, sloping backs, inherited
  diseases), dogs used against people (enslaved people hunted with dogs, the Conquest), breed bans, puppy farms, and
  the native dogs lost when colonists' dogs replaced them (the Kurī, the Salish Wool Dog). Credit the peoples who
  shaped animals: the Chukchi's sled dogs, the Tuareg's Azawakh, the Inca's llamas.

## Journeys and trade routes

`scripts/data/journeys/` follows great journeys leg by leg, and the trade routes that tied the world together.

- **The route is the story.** Give each traveller or expedition a side (`sides`: `{ "id", "name", "color" }`, the
  name is its legend label: "Marco Polo", "Amundsen's party", "Scott's party", "The caravans") and draw each
  step's stretch as a `moves` entry. The routes of earlier steps **stay on the map** as a thin, faded trail, so the
  whole journey so far is always in view (a story can turn this off with `"trail": false`).
- **A route** (`moves`) is `{ "side", "path": [[lon, lat], ...], "by"?, "icon"?, "label"? }`, in travelling order:
  - `path`: enough points to follow the real way: along coasts and around capes at sea, through the passes and oases
    on land, along a river's course. The app joins the points with great circles, so a long open-ocean crossing
    needs only a few points, but a coastal voyage needs one every few hundred kilometres. Start each step's route
    where the last one ended.
  - `by`: `"sea"`, `"land"`, `"river"`, `"ice"` or `"air"`. A sea route is drawn dashed, and `--lint` warns
    where it crosses more than 40 km of land (add points around the coast; canals such as Suez are fine).
  - `icon`: one emoji drawn at the head of the route as it is drawn, the traveller on the move: ⛵ 🚢 for ships, 🐪
    for a caravan, 🐎 for a rider, 🚶 on foot, 🛶 for a canoe, 🛷 for a sledge, ✈️ 🎈 for aircraft. Leave it out on the
    routes of the slave trade: there, draw the routes and tell the people's story, without a moving ship.
  - `label`: optional; the name of a road or a sea route ("The Incense Road", "The Middle Passage"), shown halfway
    along once it is drawn.
- **Cameras**: the view widens on its own to fit the step's route and items on a phone, so set the camera on the
  step's region at the zoom you'd like on a computer (2–3 for an ocean crossing, 4–6 for a country).
- **Items**: the places on the way (`city`, `port`, `caravan`, `nature`), the people met (`encounter`), the goods
  (`goods`, `at` where they came from or were traded), discoveries, books and maps, events. `type`: `person`,
  `place`, `site`, `event`, `work` (a book or map), `structure`, `culture`, `animal` (a giraffe, a horse), `ship`
  (a ship or fleet) or `goods` (a traded good). A traveller is an item too (`type: "person"`, `cat: "traveller"`, `at` where they were
  born or set out).
- **Dates**: a step's `date` is when that stretch ended (the arrival), with day and month when they are known.
  Say "about" in the text when the sources only give a year or disagree.
- **Be fair and humane.** The people met were not "discovered": name them and their lands (the Tupinambá, the
  Lakota, the Mandan, the Māori, the Inuit) and say how the encounter went for them: guides and interpreters
  (Sacagawea, Tupaia, Enrique of Malacca), violence and disease, land taken. On trade routes, say who did the work:
  porters, sailors, miners at Potosí, the enslaved. **The Atlantic slave trade** is told plainly, with the numbers
  of the Trans-Atlantic Slave Trade Database (about 12.5 million people embarked, about 10.7 million landed),
  the conditions of the Middle Passage, the resistance (revolts on ships, maroons, the Haitian Revolution), the
  long road to abolition, and its legacy; no euphemisms ("enslaved people", not "slaves" as a label for a people;
  "slave traders", "enslavers").

## Religions and philosophies

`scripts/data/beliefs/` tells where the world's faiths and schools of thought began and how they spread. It is
**told neutrally**: as a good encyclopedia or a museum would, for readers of every faith and of none.

- **Spread on the map.** Give each tradition or branch whose colour means something a side ("Theravada",
  "Mahayana", "Vajrayana"; "Catholic", "Orthodox", "Protestant"; "Sunni", "Shia") and use `control` for the lands
  where it was the faith of most people at the step's date, approximately, as a school atlas would draw it. Grow it
  with `prev`. Sides should not overlap: where faiths shared a land, show the one most people followed, and say in
  the text who else lived there. When a map shows a ruler's lands rather than believers (a caliphate whose people
  were mostly not yet Muslim), say so in the text. `moves` (arrows) can show how a faith travelled: monks on the
  Silk Road, missionaries by sea, merchants across the Sahara (`by` and `icon` as in journeys are optional).
- **Items**: founders and teachers, sacred places, texts, schools, pilgrimages, missions, councils and reforms,
  persecutions, communities. A temple's `icon` may show its kind: ⛪ 🕌 🕍 🛕 ⛩️ ☸️ 🏯.
- **Neutral telling:**
  - Tell beliefs as beliefs and history as history: "Buddhists believe...", "According to the Gospels...", "Muslims
    believe the Quran was revealed to Muhammad...", "Historians date the oldest hymns of the Rigveda to about
    1500–1200 BC". Where tradition and historians differ (dates, authors, events such as the Exodus), give both
    without judging.
  - No faith is presented as true or false, better or worse. A living faith's sacred stories are "stories",
    "accounts" or "traditions", not "myths" or "legends" ("myth" is fine for the gods of ancient Greece or Egypt).
  - Use each tradition's own names, with respect and without honorifics in the text: the Buddha, Guru Nanak,
    Jesus, Muhammad, the Hebrew Bible, the Quran, the Guru Granth Sahib. In Spanish: el islam, el Corán, la
    Biblia hebrea, los sijs, el budismo, el hinduismo.
  - Say how each faith spread: by teachers, monks and missionaries, by traders, marriage and migration, and also by
    conquest, force or law, plainly and for every faith alike. The same goes for persecution, suffered and inflicted:
    the Roman persecutions of Christians, the Crusades, forced conversions, the Inquisition and the expulsions of
    Jews and Muslims from Spain, destroyed temples, libraries and books (Nalanda, the Maya codices), pogroms and the
    Holocaust, the violence of the Partition of India. Neither dwell on it nor leave it out.
  - Today's numbers: the Pew Research Center's estimates for 2020 (published in 2025), with "about"; say the source
    and year for other figures.
  - Don't take sides in today's disputes (holy places claimed by more than one faith, Israel and Palestine, Kashmir,
    Tibet): say what happened in neutral words, and say who claims what.
  - Pictures: the card shows the article's lead picture. Never use a picture that shows Muhammad's face (the article
    "Muhammad" leads with his name in calligraphy) or a portrait of the Báb or of Baháʼu'lláh (Baháʼís don't
    display them). Where an article leads with such a picture, set `img` to a respectful one (a shrine, a mosque,
    calligraphy).
- **The time tour** `faiths-through-time` shows the catalogue (`_catalog-faiths.json`): founding places, sacred
  places and texts of faiths old and new appear in their own time, while its steps tell the big picture. The other
  stories use `places` and the same `id` for the same thing.

## Writing and languages

`scripts/data/writing/` tells the separate inventions of writing, how scripts spread and changed, the people who
made and deciphered them, and how the great language families spread.

- **Spread on the map.** Sides for script families or language branches ("The Phoenician alphabet and its
  children", "Aramaic scripts", "Brahmic scripts"; "Romance", "Germanic", "Slavic"; "Bantu languages"), with
  `control` for where they were written or spoken at the step's date, approximately, grown with `prev`. Arrows
  (`moves`) can show how a script or a language travelled.
- **Samples.** Every script item gets a `sample`, and so does a language, an inscription or a book when its text
  can be typed in Unicode:
  - a script: its first letters in their traditional order, or a short word in it (its own name is nice):
    Phoenician `𐤀𐤁𐤂𐤃`, Greek `ΑΒΓΔ`, Cyrillic `АБВГД`, Hebrew `אבגד`, Arabic `ا ب ت ث`, Devanagari `अ आ इ ई`, Hangul
    `한글`, Cherokee `ᏣᎳᎩ`;
  - a language: a greeting or a well-known short phrase, with `latin` (how it reads) and `means`;
  - use the real Unicode characters (cuneiform, Egyptian hieroglyphs, Linear B, Phoenician, Brahmi, runes, Ogham,
    Gothic, Old Italic, Glagolitic, N'Ko, Vai, Bamum, Adlam, Cherokee, Canadian syllabics, Tifinagh, Mongolian,
    ʼPhags-pa...), checked against the script's Unicode chart. Scripts that are not in Unicode (Maya glyphs, the
    Indus signs, Proto-Sinaitic, rongorongo) have no sample; their card shows a picture.
  - The app carries the fonts for these scripts (`scripts/data/build-fonts.mjs`), so they show on every phone.
  - A script's `icon` may be one to three of its own letters instead of an emoji (`"𐤀"`, `"Α"`, `"Ꭰ"`): the map then
    shows the letter on its marker.
- **Say what is debated**: whether Egyptian writing was invented on its own or after Mesopotamia's; whether the
  Indus signs are writing; the Olmec Cascajal block; where the Brahmi script came from; the Indo-European homeland
  (the steppe hypothesis is favoured, the Anatolian hypothesis has supporters); the dates of the Bantu expansion.
  Give numbers of speakers with their source and year (Ethnologue, the sources' census).
- **Be fair**: name the peoples whose languages were banned or pushed out (Indigenous languages in boarding schools,
  Irish, Kurdish, Catalan under Franco), and credit the speakers, teachers and communities who kept them alive or
  revived them.

## Times of day

A step's `date` (and an item's) may carry a time: `"1755-11-01T09:40"`. Use it when steps are hours apart on the
same day (an eruption, an earthquake and its tsunami). It is the **local time at the place the step is about**, as
the sources give it, and the app shows it as "1 November 1755, 09:40". When a step's time is somewhere else's, say
so in its text ("at 07:58 in Aceh, 01:58 in London"). Times must go forward like dates do.

## Plagues and cures

`scripts/data/plagues/` tells where epidemics began and how they travelled, how people lived through them, and how
doctors and scientists learned to fight them.

- **Spread on the map.** Give the disease a side ("Plague", "Cholera's second pandemic", "Reported cases") and use
  `control` for the lands it had reached by the step's date, as historians' maps draw it, grown with `prev`. For the
  Black Death and other fast spreads, steps may be a month or a season apart (`"1348-06"`). `moves` (arrows) show
  how it travelled: ships from Caffa to Constantinople and Messina, caravans, armies, pilgrims, railways, steamships,
  flights. A second side can show something else that matters: where a vaccine campaign had reached, quarantine.
  A drawn polygon with long east–west edges takes `"dense": true`, so its edges follow the parallels instead of
  bulging towards the poles.
- **Items**: outbreaks (a town, a ship, a camp), the disease itself (`type: "disease"`), its carriers, doctors and
  scientists, discoveries, vaccines, medicines, hospitals and public health, how people lived through it, blame and
  persecution, art and books.
- **Numbers.** Deaths and cases are estimates: give them as ranges or with "about", with the source and year ("WHO
  estimates 14.9 million excess deaths in 2020–2021"), and say when historians disagree (the Black Death killed
  between a third and half of Europe's people, by different counts). No false precision.
- **Be fair and humane:**
  - Name the people hit hardest, and those blamed and persecuted: Jews murdered in 1348–1349 on the false charge
    of poisoning wells, foreigners and the poor, people with HIV and gay men in the 1980s, Asian people in 2020.
    Say plainly that the accusations were false.
  - Credit the many people behind the cures: variolation in China, India, Africa and the Ottoman Empire (Onesimus in
    Boston, Lady Mary Wortley Montagu), the Quechua healers who knew cinchona bark, Carlos Finlay, Kitasato
    Shibasaburō, Waldemar Haffkine, Tu Youyou, the orphan boys of the Balmis expedition, the health workers of the
    smallpox eradication campaign.
  - Say what is debated: where the Black Death began, where the 1918 flu began, the origin of SARS-CoV-2 (a natural
    spillover from animals or a laboratory accident; there is no consensus) without taking sides.
  - Names: "the 1918 flu" (explain why it was called the "Spanish flu"), "COVID-19", "HIV and AIDS". In Spanish:
    "la gripe de 1918", "la peste negra", "la viruela", "el sida".
  - Vaccines and medicines: tell what they did with the WHO's and historians' figures. This is history, not medical
    advice.
- **Pictures**: no pictures of dead bodies or of sick people's bodies (sores, rashes, wasting), and no photos of
  identifiable patients. Many disease articles lead with such a photo (smallpox, cholera, leprosy): set `img` to a
  map, a microscope image, an engraving, a poster, a hospital or a portrait instead. Paintings such as a Danse
  macabre are fine.
- **The time tour** `medicine-through-time` (`"catalog": "medicine"`) uses `_catalog-medicine.json`: physicians,
  hospitals, discoveries and medicines from the ancient world to today appear in their own time, while its steps tell
  the big picture. The other stories use `places`, with the same `id` for the same thing.

## Natural disasters

`scripts/data/disasters/` tells great eruptions, earthquakes, tsunamis, floods and storms: what happened hour by
hour, who was hit, how far the effects reached, and what science and warnings came after.

- **Hour by hour.** The first steps of a single disaster may be hours apart, with [times of day](#times-of-day): the
  eruption column, the first surges, the tsunami reaching each coast. Later steps move to days and years: relief,
  rebuilding, what science learned, the place today.
- **On the map:**
  - areas (`control`) for what was hit: the shaking felt, the ash fall, the flooded land, the cold summer of 1816;
  - a tsunami front as a ring over the sea: `{ "sea": { "minus": [{ "circle": [lon, lat], "km": 1600 }, { "circle":
    [lon, lat], "km": 1100 }] } }`, or the sea a wave had crossed by then: `{ "sea": { "circle": [lon, lat], "km": 1600 } }`.
    `sea` keeps only the sea inside an area, as `land` keeps the land. Draw the distances from the published
    travel-time maps (NOAA's), not from a constant speed: tsunamis are slower in shallow water;
  - a band of latitude (a sulphate veil, a cold summer) as `{ "band": [lonW, latS, lonE, latN] }`, whose edges follow
    the parallels. A drawn polygon's edges are great circles, which bulge towards the poles when they are long; add
    `"dense": true` to a `poly` to make its edges follow the lines as drawn on a flat map;
  - `moves` (arrows) for a pressure wave, an ash cloud on the wind, a wave reaching a far coast, people fleeing.
- **Numbers**: magnitudes (Mw, and say when older ones are estimates), the Volcanic Explosivity Index (VEI), deaths as
  ranges with their source; say when estimates differ.
- **Be fair and humane:**
  - Name who was hit hardest and why: the poor in weak buildings, people under colonial rule, villages without
    warning. Credit the rescuers, the scientists and the people whose knowledge saved lives (the Simeulue islanders'
    *smong*, the evacuation before Pinatubo).
  - No sensationalism. Say plainly what is debated (the date of Vesuvius' eruption, the death toll of Tambora,
    whether Krakatoa inspired *The Scream*).
  - Climate change: say what the IPCC finds (more intense heavy rain, a larger share of the strongest tropical
    cyclones, higher seas), and link a single event to it only when an attribution study did, naming it.
- **Pictures**: no pictures of the dead, of bodies being recovered or of grieving survivors, and not the Pompeii
  body casts: use the place, the volcano, a map, a painting or a satellite image. Set `img` when an article leads
  with such a photo.
- **The time tours** `earthquakes-through-time` (`"catalog": "quakes"`, items in `_catalog-quakes.json`) and
  `volcanoes-through-time` (`"catalog": "volcanoes"`, items in `_catalog-volcanoes.json`) each show their own
  catalogue file, as the faiths tour does; the other stories use `places`, with the same `id` for the same thing.

## Music and dance

`scripts/data/music/` tells where music and dance styles were born and how they travelled, with a short recording
on the cards that have one.

- **Recordings (`audio`).** A clip of at most 30 seconds from a recording on Wikimedia Commons. The app streams
  Commons' MP3 copy of the file (any audio format Commons has works), only when the reader taps play or turns music
  on for the story. Only free files: `"license"` is the file's licence as its Commons page gives it (`"Public
  domain"`, `"CC0"`, `"CC BY 4.0"`, `"CC BY-SA 3.0"`...); check the page. Good sources: the short excerpts Wikipedia's
  articles play (often 10–30 seconds, made to show a theme), Musopen and US military bands (public domain), recordings
  published long enough ago to be in the public domain, and musicians who share their recordings under CC licences.
  Pick the moment: `start` and `end` in seconds (a famous theme, not silence or applause); an excerpt file starts at
  0. `by` names the performers and the recording ("Musopen Symphony, 2012", "Original Dixieland Jass Band, 1917").
- **No clip for music still under copyright.** Most music recorded in the last hundred years is: tell it, picture it,
  and leave `audio` out. Never take a recording from YouTube or a record.
- **With the story.** When the reader turns music on (♪ in the story bar), each step plays the clip of its first item
  that has one, softly, while the map moves. Put the item whose sound fits the step first.
- **Dances**: where a dance was born (`at`), who danced it, how it travelled; pictures of the dance, not of a dancer's
  face alone.
- **Items**: styles and genres (`type: "genre"`), dances, instruments (`type: "instrument"`), musicians and composers,
  pieces and songs (`by` the composer), halls, clubs and stages, music cities, recording and radio, festivals.

## Books and writers

`scripts/data/books/` tells great books and where they take place, where their writers lived, and how books were
made, read, banned and kept.

- **Quotes (`quote`).** A famous line in the book's own language and script: the opening of Don Quixote in Spanish,
  of the Divine Comedy in Italian, of the Tale of Genji in Japanese. `lang` is its language code (`"es"`, `"it"`,
  `"ja"`, `"grc"` for ancient Greek); `latin` how it reads in Latin letters, for other scripts; `means` its meaning in
  English and Spanish (left out of the card in the reader's own language); `from` where it comes from ("Opening of
  Chapter One"; for a translation into English or Spanish, whose: "Translated by John Ormsby, 1885"). Use a translation
  that is in the public domain, or translate it yourself, plainly.
- **Copyright.** `"free": true` only when the text is in the public domain (its author died long ago: Cervantes,
  Dante, Tolstoy). A book still under copyright gets at most one short, famous line (`"free": false`, at most 160
  characters), clearly credited, or no quote.
- **On the map**: a book's item sits where it takes place (Don Quixote's La Mancha, Dickens's London, Macondo's
  Aracataca); its writer where they lived and wrote. Say when a place is invented and what it is based on.
- **Items**: books, poems and epics, tales and legends (`by` the writer or "traditional"), writers, places in books,
  libraries, printing and publishing, prizes, books banned and burned.

## Art of the world

`scripts/data/art/` tells where masterpieces were made and where they are now, from cave paintings to street art,
including art that was taken and art that was returned.

- **Pictures.** The card shows the work itself: set `img` to the Commons file of the work (a photograph of the
  painting, the sculpture, the object), large and sharp, not a portrait of its maker. The reader can open it full
  screen and zoom. Commons only has works in the public domain (old enough, or their makers died long enough ago) and
  photos of objects that are; for a work still under copyright (Picasso, Frida Kahlo, Dalí, Warhol) there is no free
  picture: leave `img` out, give the museum in `status`, and say in the text that the picture is under copyright.
- **Made here, kept there.** `at` is where a work was made; `status` says where it is now ("Louvre, Paris"). When it
  travelled (sold, looted, given back), draw it with `moves` arrows from where it was made to where it went.
- **Taken and returned.** Tell how works were taken (wars, colonial expeditions, sales under pressure) and the cases
  for and against returning them, with dates: the Benin Bronzes, the Parthenon sculptures, Napoleon's spoils,
  art looted by the Nazis. Give each side's view in its own words; say what has been returned and when.
- **Items**: paintings, sculpture, cave and rock art, prints, drawings and calligraphy, crafts and treasures
  (ceramics, textiles, metalwork), artists, movements and schools, museums, taken and returned.

## Inventions

`scripts/data/inventions/` tells where things were invented and how they travelled: who made them, where, what came
before, and how they spread from one country to the next.

- **Where it was made.** `at` is where the invention was made or first shown (a workshop, a lab, a town); when two
  people or places claim it, say so and show both. `by` names the inventor or inventors as `{ "en", "es" }`
  ("Alexander Graham Bell", "Cai Lun"; "unknown"/"desconocido" for prehistoric ones); the Who invented it? quiz uses it.
  Use `type: "invention"` for the invention itself and `type: "person"` for an inventor.
- **How it travelled.** Draw it with `moves` arrows: paper from China to Samarkand, Baghdad and Spain; the compass to
  the Indian Ocean and the Mediterranean; the telegraph cable across the Atlantic. Give dates for each stage.
- **Credit fairly.** Many inventions had several fathers and mothers, or someone the story forgot: say who else
  worked on it, who was first, and who got the credit and why (Meucci and Bell, Swan and Edison, Ada Lovelace,
  Hedy Lamarr). Say "is credited with" when the sources do, and "perhaps" or "by tradition" for old claims.
- **Items**: inventions, inventors, workshops and labs (Menlo Park, Bell Labs, CERN), patents and first
  demonstrations (events), and where an invention changed lives.

## Homes, streets and daily life

Folder `scripts/data/living/`, since v0.92.0. The heroes are ordinary things: a wall, a roof, a paving stone, a well, a
drain. Great monuments belong in Great structures, and a single gadget in Inventions; here a story follows one part of
daily life through time and around the world.

- **Say how it was made:** `how` (materials, tools, who did the work, how long it took). On homes and kinds of building, the
  same `facts` on every card, when known: "Walls", "Roof", "Floor", "Built by", "Lasts", "Answer to" (the cold, heat, wind,
  floods, earthquakes or moving it solves); on streets "Surface", "Underneath", "Width".
- **The whole world at once:** several answers to the same problem at the same time, on every inhabited continent. Living
  peoples in the present tense, with the name they use for their house. Never "primitive"; a house still built is not ancient.
- **Who did the work and who paid:** enslaved builders, brick-kiln children, the castes made to clean latrines, the women who
  carry water, the neighbourhoods cleared for a boulevard or a motorway.
- **Today is part of every story:** its last steps say how it is done now in different countries and who still lacks it, with
  the year and source of every figure (WHO/UNICEF for water and toilets, UN-Habitat for housing).

## Customs and society

Folder `scripts/data/society/`, since v0.98.0. A story follows one rule of living together: where it came from, who kept it, who
refused it, and how it is now. The customs of today by country are in `scripts/data/customs/`, and those of 69 past cultures
in `scripts/data/customs/past/`: a story must not contradict them, and they are the first place to look for facts.

- **"Usual here", never "these people are like this".** Say which class, region, century or faith kept a custom, and that others
  did not. Living peoples in the present tense, with the name they use for themselves.
- **No ladder of progress ending in Europe.** Several answers at the same time on every inhabited continent. Some freedoms are
  old and were lost, some cruelties are modern; say what colonial law forbade, imposed or invented.
- **Harm is told plainly**, in few words and without gore: who suffered, who profited, who objected at the time. No euphemism (a
  girl married at 12 is a child; an enslaved woman could not consent).
- **Contested matters** (veils, transgender law, caste quotas, reparations, migration): each side's position as its own, who holds
  it, and what the law is, with the year. The app takes no side in what is argued today.
- **Accounts by enemies and conquerors** (Romans on Druids, Spaniards on the Aztecs, missionaries and colonial officers) are named
  as such, with what archaeology adds.
- **Our words are not theirs:** nobody of the past is called gay, transgender or non-binary; say what they did and what their time
  called it.
- **Good stories that are false** (droit du seigneur, chastity belts, the handshake to show no sword) only as legends, with what is
  known.
- **Colours take no side:** on a map of laws or habits, those of the customs map: usual `#1f6fb2`, accepted `#8ecae6`, frowned
  upon `#f7a23b`, against the law `#c22f2f`.
- **Not asked in the quizzes:** items of the categories `slavery`, `offering` and `childhood`.

## Myths and legends

Folder `scripts/data/myths/`, since v0.104.0. A story follows one tale or one idea through time: who told it, when it was first
written down, how it travelled and changed, what may lie behind it and what people have done with it. The map of single myths and
legends is in `scripts/data/legends/`: a story must not contradict it, and it is the first place to look for facts.

- **Three dates, never mixed:** when a tale is set, when it was first written down or painted, and how old it may be. Steps go by
  the date of a version or a find, not by the date the tale is set in. "The oldest" is "the oldest known".
- **The same idea is not a common origin.** Say what is known to have travelled, what is argued and by whom, and what may be chance.
- **Say how sure we are** of a real event behind a tale. Favourite explanations that scholars reject are told as such.
- **Living religions:** their stories are sacred stories, not myths: what the text says, what believers hold and what historians
  know, side by side. **Indigenous stories** only as their peoples have published or openly shared them, named by their own name.
- **Uses and harms:** claims to land and power, panics, racism, hoaxes, and tourism.

## World Heritage

`scripts/data/heritage/` tells the story of UNESCO's World Heritage List: how it began, sites lost and rebuilt,
nature saved, and the sites of a region. The app also has a World Heritage filter with every site on the list.

- **Every site item has `whs`**, its UNESCO reference number: the card then says when it was listed and whether it is
  in danger, with a link to UNESCO's page. Look the number up in `public/data/layers/heritage.json` (`ref`, `n`
  names, `y` year, `c` category, `d` years in danger, `x` year removed from the list) or in the site's Wikipedia
  infobox ("Reference no.").
- **Name sites as people know them** ("Machu Picchu", "the Taj Mahal") in `name`; the card shows UNESCO's official
  name too.
- **Threats and damage.** Tell wars, fires, earthquakes, floods, mining and mass tourism plainly, without pictures of
  violence or of the dead; say who destroyed what when the sources agree, and who rebuilt it.
- **Items**: sites (by kind: monuments, towns, ruins, landscapes, nature), wildlife, threats, rescue campaigns and
  rebuilding, people (archaeologists, engineers, rangers, local communities), UNESCO and its advisers, turning points.

## Space exploration

`scripts/data/space/` tells how people studied the sky and went to space: the space race, every landing on the
Moon, the robots sent to the planets, the rovers on Mars, and astronomy through history. Unlike the other
collections, **a step can happen on another world**: the globe turns into that world, with its real map (NASA and
USGS mosaics), and the step's items, routes and events are drawn on it.

- **`"world"` on a step** puts it on another world: `moon`, `mars`, `mercury`, `venus`, `jupiter`, `io`, `europa`,
  `ganymede`, `callisto`, `saturn`, `titan`, `enceladus`, `uranus`, `neptune`, `triton`, `pluto`, `charon`, `ceres`
  or `vesta`. Leave it out for the Earth. Such a step can't have `control` (territory on the Earth); it shows items,
  `moves` and `events`.
- **Items on another world** carry the same `"world"` as the step that shows them (the build checks it). Their `at`
  is `[lon, lat]` on that world: longitude east-positive from −180 to 180, latitude planetocentric, as the IAU and
  the missions give them (convert west longitudes: Titan's and the Galilean moons' are often west).
- **Every landing is already in the catalogue.** `scripts/data/space/_landings.json` lists every landing on another
  world (the Moon, Mars, Venus, Mercury, Titan, Jupiter, Saturn) with its place, date, agency, crew, rover and route.
  Show one with its id, `"show": ["apollo-11"]`, instead of writing it again: its card has all of that, and the app's
  world view shows the same marker. Write your own `places` for what is not a landing (a crater, a launch, a person).
- **Drives and walks**: a `moves` entry `{ "side": "curiosity", "route": "curiosity" }` draws a rover's (or the
  Apollo moonwalkers' rover) route from the landing data, step by step if you give each step its own part as a
  `path` instead. `"by": "space"` marks a flight or an orbit drawn on a globe (Gagarin's orbit around the Earth, a
  probe's path over Jupiter's clouds).
- **Places on other worlds** (`"cat": "place"`): craters, seas, mountains and valleys with their IAU names and
  places. `public/data/worlds/<world>-names.json` lists every named place of a world as
  `[lon, lat, name, type, km, origin]` rows (made by `scripts/data/space/build-worlds.mjs` from the IAU Gazetteer of
  Planetary Nomenclature): use those positions.
- **Cameras** on another world: zoom 1 shows the whole world, 3–6 a region, up to 30 a landing site. Earth steps
  work as in the other collections (zoom 1 for an orbit around the Earth).
- **Sides** are optional: the space race uses the United States and the Soviet Union with `control` on Earth steps;
  a story of rovers may give each rover a side, so its route has a colour and a legend label.
- **Eras**: `ancient` for astronomy through history (where it starts), `modern` (to 1945), `contemporary` (after).
- **Be fair and precise**: credit every country's and every team's achievements (the Soviet firsts, China's and
  India's landings, the women computers and engineers), name the people who died (Komarov, the Apollo 1 crew,
  Soyuz 11, Challenger, Columbia), give dates in UTC as the missions do, and say "about" where figures differ.
- **Previews**: a step on another world is drawn on that world's map, so check every marker sits where it should
  (a lander in its crater, a rover on its route).

