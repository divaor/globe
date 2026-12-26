# World-cinema pack: authoring brief (films)

You are writing data for a cinema content pack of Mundora, an interactive globe app. Every film is tied to places: where
it was FILMED, where and WHEN it is SET (in the story's own time), and the real places its story moves through. Your JSON
feeds quizzes ("Where was it filmed? tap the map", "Which country stood in for Vietnam?", "True story or invented?",
**"Guess the film by its journey"**: the globe shows the story's places one by one until the player names the film),
guided tours, Time-travel stories, Fill the map, flash cards and map filters.

## Your films
`films-<BATCH>.jsonl`: one film per line, with what Wikidata says of it: id, title, year, level (1 most famous … 3),
directors, countries, genres, `filmed` and `set` (places with points), `period`, `based`, `about`, cast. The pack already
has those facts: **do not repeat them**; write what is missing, using them as your starting point. Wikidata is usually
right but incomplete, sometimes wrong or vague (a whole country as "filmed", a wrong cast member): trust it for hints,
correct it with your own knowledge, and leave out what neither you nor it is sure of. Read the file in chunks.

## Golden rules
1. **Facts must be right**: they become quiz answers. Not sure → **leave the field out**. A missing field is fine.
   Filming locations are where memory slips most: give only those you are confident of.
2. **Plain original words.** Write plots and texts yourself; never copy a synopsis or a review. The only quotation allowed
   is `line`: ONE famous line per film, verbatim, at most 15 words; or nothing. No lyrics.
3. **Points are `[longitude, latitude]`** (longitude first!), 4 decimals. Los Angeles is `[-118.2437, 34.0522]`. A specific
   site when you know it (Monument Valley, Trevi Fountain), else the town.
4. **Countries**: ISO alpha-3 of today (GBR also for Scotland/Wales/Northern Ireland; TWN, HKG, PSE as such).
5. **Dates**: `"YYYY"`, `"YYYY-MM"` or `"YYYY-MM-DD"`; BC negative (`"-0480"`).
6. Fictional places take the real place they stand for, if there is one, and the text says so. Pure fantasy or space
   (Middle-earth, Tatooine, Pandora): no `setting.at`, no `journey`; the real filming places matter most there. Animated
   films have no `filmed`, but may have a real setting or model.
7. Plain text in every field: no HTML, Markdown or line breaks. English. Spoilers are fine except in `clues`.

## films-<BATCH>-N.json: an array of
```json
{
  "id": "lawrence-of-arabia-1962",      // exactly the id you were given
  "level": 1,                           // only if the given one is off by one for people who love cinema
  "genre": "epic",                      // ONE id from GENRES (the best known side of the film)
  "movement": "…",                      // ONE id from MOVEMENTS, only if it truly belongs to one
  "source": "memoir",                   // novel | short-story | play | musical | comic | memoir | nonfiction | true-events | myth-legend | film (a remake) | original
  "sourceTitle": "Seven Pillars of Wisdom", "sourceAuthor": "T. E. Lawrence",   // when there is one
  "truth": {
    "kind": "true-story",               // true-story (real people and events) | inspired (loosely, or real event with invented people)
                                        // | real-setting (invented story in a real, recognisable place and time) | invented (made-up place or world) | documentary
    "text": "1–2 sentences: what is real and what the film changed or invented."
  },
  "setting": { "place": "Hejaz and the Arabian desert", "at": [36.0, 28.4], "country": "SAU", "from": "1916", "to": "1918",
    "approx": false, "text": "1–2 sentences on the time and place." },     // from/to: years of the STORY, not of the release; leave out if timeless
  "places": [                           // the story's real places IN THE ORDER THE STORY REACHES THEM (2–8), for the journey quiz
    { "name": "Cairo", "at": [31.2357, 30.0444], "role": "Lieutenant Lawrence is sent to the desert" },
    { "name": "Aqaba", "at": [35.0063, 29.5321], "role": "Taken from the land side after crossing the Nefud", "date": "1917-07-06" } ],
  "travels": true,                      // true when the plot IS a journey or chase between those places (road movie, voyage, war march, spy tour)
  "filmed": [                           // 1–6 real shooting places, the most telling first
    { "place": "Wadi Rum", "at": [35.4167, 29.5833], "country": "JOR", "as": "The Arabian desert", "text": "1 sentence: which scene, or what a visitor finds." },
    { "place": "Plaza de España, Seville", "at": [-5.9869, 37.3772], "country": "ESP", "as": "Cairo headquarters" } ],
                                        // "as": the place in the STORY it plays (short); leave it out when the place plays itself → then "itself": true
                                        // studios: add "studio": true ("Pinewood Studios", "Cinecittà")
  "plot": "2–3 sentences.",
  "why": "1–2 sentences: why it matters: what it changed, what it is loved for.",
  "making": "1–3 sentences: something true and memorable about the shoot, above all WHERE it was shot and why there.",
  "characters": [ { "name": "T. E. Lawrence", "actor": "Peter O'Toole", "real": true, "role": "British officer" } ],   // 2–5; real: a real person
  "line": { "text": "Nothing is written.", "speaker": "T. E. Lawrence" },   // optional, rule 2; add "original" if not English
  "music": [ { "composer": "r-strauss", "title": "Also sprach Zarathustra" } ],  // CLASSICAL pieces heard in the film (ids: COMPOSERS.txt), only if certain
  "emoji": "🐪🏜️🔥⚔️",                  // 3–5 emoji that let a player guess the film
  "clues": ["…", "…", "…"],             // 3 clues from hard to easy, ≤ 14 words each, WITHOUT title, character or actor names
  "fix": { "directors": ["…"], "year": 1962 }   // only if the given facts are wrong
}
```
Level 1 films: every field you can. Level 2: may skip `making` or keep to 2–3 characters. Level 3: short texts, but setting, filming
and truth still matter most. `places` matters a lot: give it for every film whose story touches 2+ real places; one-place films
may give the spots inside the city.

GENRES: drama, comedy, romance, musical, western, war, crime, noir, thriller, spy, horror, science-fiction, fantasy, adventure,
action, martial-arts, historical, biopic, road-movie, coming-of-age, documentary, animation, disaster, sport, satire, mystery, heist, epic.

MOVEMENTS: early-cinema, german-expressionism, soviet-montage, surrealism, poetic-realism, classical-hollywood, film-noir,
italian-neorealism, japanese-golden-age, ealing, british-new-wave, french-new-wave, left-bank, commedia-allitaliana, spaghetti-western,
polish-school, czech-new-wave, new-german-cinema, cinema-novo, third-cinema, parallel-cinema, bollywood-golden-age, masala, new-hollywood,
australian-new-wave, hong-kong-action, hong-kong-second-wave, taiwan-new-cinema, fifth-generation, sixth-generation, iranian-new-wave,
african-cinema, soviet-thaw, yugoslav-cinema, dogme-95, cinema-du-look, american-indie, new-korean-cinema, romanian-new-wave,
new-mexican-cinema, new-argentine-cinema, greek-weird-wave, j-horror, studio-ghibli, slow-cinema, disney-animation, pixar.

## How to work
Work from what you know; no web access is needed. Write the files in several parts of 25–40 films with small Python scripts
(dicts dumped with `json.dump(..., ensure_ascii=False)`), into your output folder. After each part run
`node <CHECK> <your output folder>`: it checks ids, vocabularies, points against country borders and against Wikidata, clues that
give the answer away, and line lengths. Fix what is wrong; if a warning is wrong and you are right, leave it.
Final report: at most 12 lines (counts, films you left thin, facts of Wikidata you found wrong). No summaries of the films.
