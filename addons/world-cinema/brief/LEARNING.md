# World-cinema pack: brief for the craft, people and places writers
First read `SCHEMA.md` (golden rules 1–7 hold for you too: facts right or left out, original words, points [longitude, latitude],
ISO-3 countries, plain text, valid JSON; one famous line of ≤ 15 words is the most you may ever quote). `INDEX.txt` lists the
1,422 films of the pack (id | title | director): refer to films by those ids only, and prefer them to films outside it.
Living people: their work and public career only; no private life, no allegations.
Everything stands at a real place: a lesson page, an event, a milestone always has `place` and `at`.
Write with Python scripts in parts; validate that each file is a JSON array and that every film id is in INDEX.txt.
Final report: at most 10 lines.

## L1: the craft and history of cinema
- `terms-N.json` (180–220): `{ "id": "match-cut", "term": "Match cut", "aka": [], "kind": "editing", "level": 1, "short": "≤ 12 words: the flash card's answer",
  "text": "1–3 sentences", "details": "a paragraph: how it works, history", "examples": [ { "film": "<id>", "note": "what to look at" } ], "related": ["…"] }`
  kinds: shot, camera, editing, light, sound, narrative, acting, production, effects, genre, format, distribution, theory. Level 1 basics, 2, 3 advanced
  (establishing shot, close-up, pan, tilt, tracking, crane, dolly zoom, Steadicam, long take, deep focus, Dutch angle, POV, 180-degree rule, shot-reverse-shot,
  jump cut, match cut, cross-cutting, montage, Kuleshov effect, L-cut, dissolve, iris, mise en scène, chiaroscuro, day for night, golden hour, diegetic sound,
  leitmotif, Foley, ADR, Wilhelm scream, MacGuffin, McGuffin once only, red herring, three acts, flashback, voice-over, fourth wall, unreliable narrator, method acting,
  matte painting, rear projection, blue/green screen, stop motion, rotoscoping, bullet time, motion capture, CGI, storyboard, dailies, final cut, backlot, runaway production,
  location scout, stand-in, second unit, aspect ratio, Technicolor, CinemaScope, 35 mm, IMAX, 3D, B movie, auteur, Hays Code, blockbuster, sleeper, cult film, remake, dubbing…)
- `movements.json`: EVERY id of MOVEMENTS in SCHEMA.md: `{ "id", "name", "start": 1945, "end": 1954, "place", "at", "text", "details" (100–180 words), "hallmarks": [4–7], "films": [ids], "directors": ["names"] }`
- `eras.json`, exactly these ids: pioneers (1895–1918), silent (1919–1928), studio (1929–1945), postwar (1946–1958), new-waves (1959–1974), blockbuster (1975–1989),
  global (1990–2006), digital (2007–): `{ "id", "name", "start", "end", "color": "#rrggbb", "icon", "text" (2 sentences), "details" (200–300 words, the whole world), "hallmarks" (6–10), "films": [ids] }`
- `genres.json` (16–18 of the GENRES): `{ "id", "name", "text", "details" (150–250 words: how the genre was born and changed), "timeline": [8–12 × { "year", "place", "at", "title", "text", "film": "<id>"? }] }`
- `lessons-N.json` (26–30 guided lessons, 7–11 pages): `{ "id": "lesson-montage", "name", "icon", "group": "craft"|"history"|"world"|"places", "level", "desc", "pages": [ { "title", "text" (2–5 vivid, precise sentences), "place", "at", "film"? } ],
  "quiz": [ 8–12 questions ] }`. craft: camera, editing, light and colour, sound and music, story, effects, acting, how a film is made; history: one per era; world: Hollywood, France, Italy, Britain, Germany, Russia,
  Japan, India, China–Hong Kong–Taiwan, Korea, Iran, Latin America, Africa and the Arab world, Nordic; places: why films shoot elsewhere (tax, light, landscape), how one country plays another, true stories on film (what films change), film tourism.
- `questions-N.json` (150–200): `{ "quiz": "craft-1", "level": 1, "type": "choice"|"truefalse"|"order", "q", "answer", "wrong": [3], "things": [{ "text", "value" }] (order, 4 things), "note", "film"?, "term"? }`; quiz ids craft-1/2/3 (by level), history-1/2/3, true-stories, records.

## L2: directors
`directors.jsonl` holds 120–130 directors with their Wikidata dates and films. `directors-N.json`: `{ "id": "<given>", "text": "1–2 sentences: who and why they matter", "details": "80–160 words: life, style, influence", "style": ["3–5 short marks of their films"],
"movement"?: "<id>", "life": [ 7–12 dated events: { "date", "place", "at", "title", "text": "1–3 sentences", "films": ["<id>"] } ] }`. Life events in date order, at the places where they happened: birth, training, first film, the shoots of the pack's films ON
LOCATION (the most useful events here: where they went to film), exile or moves, prizes (Cannes [7.0174, 43.5513], Venice Lido [12.3667, 45.4056], Berlin, Los Angeles), death.
Correct a wrong birth or death fact with `"fix": { "born": "…" }`.

## L3: places, days and stories
- `film-places-N.json` (170–200 places a film lover can visit, worldwide): `{ "id": "devils-tower", "name", "kind": "location"|"landscape"|"set"|"studio"|"cinema"|"festival"|"museum"|"street"|"building", "at", "country", "city"?, "text" (1–2 sentences),
  "details" (50–110 words: what was shot there, what is there today), "films": ["<id>", …], "opened"? }`. Real sites with exact points: Monument Valley, Ouarzazate's Atlas Studios, Matmata, Wadi Rum, Tabernas, Hobbiton, Petra, Skellig Michael, Hashima, the Odessa Steps, the Spanish Steps,
  Trevi, Griffith Observatory, Bradbury Building, Katz's, the Ghostbusters firehouse, Café des Deux Moulins, Bir Hakeim, Checkpoint…, studios (Cinecittà, Babelsberg, Pinewood, Mosfilm, Ramoji Film City, Hengdian, Toho…), old cinemas, festivals, film museums.
- `film-cities.json` (45–55 cities): `{ "id": "city-rome", "name", "at", "country", "text", "details" (100–160 words: the city in film history and on screen), "films": [6–14 ids set or shot there], "places": ["film-place ids"] }`
- `film-days.json` (80–100): `{ "id", "date": "MM-DD", "year"?, "kind": "premiere"|"story"|"history"|"shoot", "title", "text", "place", "at", "film"? }`: days inside films (2 February in Groundhog Day, 5 November in Back to the Future…), premieres, famous days of cinema.
- `stories-N.json`, Time-travel stories: `{ "id": "story-cinema-is-born", "group": "Histories"|"Shoots"|"Journeys", "name", "icon", "summary" (≤ 280 characters), "sides": [ { "id", "name", "color" } ], "trail": true for one route,
  "steps": [ 8–22 × { "date", "title", "text" (2–4 sentences), "place", "at", "zoom": 16 country / 40 region / 120 city, "films": ["<id>"], "moves"?: [ { "side", "path": [[lon,lat],[lon,lat]], "by": "land"|"sea"|"air" } ], "areas"?: { "<side>": ["ITA"] } } ] }`, dates in order.
  Histories (14–18): cinema is born and circles the world 1895–1900; Hollywood is built; silent to sound; exiles from Hitler; the Second World War in films by the date of their events; the Cold War in films by event date; the ancient world on screen; the Wild West on screen by event date; new waves spread;
  animation; Bollywood; Hong Kong; African cinema; space on screen; true crimes; film festivals; runaway productions…
  Shoots (18–24): real productions as journeys (Lawrence of Arabia, Apocalypse Now, Fitzcarraldo, Aguirre, The African Queen, The Bridge on the River Kwai, Star Wars 1976, Raiders, The Lord of the Rings, Mad Max: Fury Road, The Revenant, Doctor Zhivago in Spain and Finland, Cleopatra, Once Upon a Time in the West,
  The Last Emperor, Gandhi, Nanook, Titanic, Gladiator, James Bond around the world, Mission: Impossible, Baraka-like globe shoots only if in INDEX…).
  Journeys (30–40): films whose story travels, told step by step with the story's own dates (The Motorcycle Diaries, Around the World in 80 Days, Easy Rider, Thelma & Louise, Into the Wild, Lawrence of Arabia's war, The Way Back, Rabbit-Proof Fence, Central Station, Il Sorpasso, Paris, Texas, Seven Years in Tibet, Raiders of the Lost Ark,
  Indiana Jones and the Last Crusade, The Great Escape, Casablanca's refugees' trail, Doctor Zhivago, The Pianist, Apollo 13, Kon-Tiki, The Straight Story, Nebraska, Rain Man, The Grapes of Wrath, North by Northwest, 1917, Saving Private Ryan, The Darjeeling Limited, Y tu mamá también, Diarios de motocicleta once only…).
