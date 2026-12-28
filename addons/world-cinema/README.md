# World cinema: a Mundora add-on

Films on the map: where and **when** each story is set, where it was **really shot**, which places play others, what is
true in it, and the journeys it makes, from *A Trip to the Moon* to today, from every part of the world.

**Install:** in Mundora, Settings → Add-ons → Install from a file, and pick `release/world-cinema.zip`, or install from
this address (updates come by themselves):
`https://raw.githubusercontent.com/divaor/globe/main/addons/world-cinema/release/world-cinema.zip`.
It needs Mundora 0.101.0 or later (clue-by-clue questions). For Mundora 0.100, `release/world-cinema-mundora-0.100.zip`
shows a question's clues and its route all at once.

**In numbers (1.0.0):** 1,422 films, 835 directors, 124 quizzes with 27,544 questions, 34 lessons, 324 other tours,
407 Time travel stories (129 directors' lives), 335 film terms, 52 Fill the map sets, 17 decks, 25 filters, 77
achievements and 4 dailies.

## What is in it

| Part | What it does |
|---|---|
| Guess the film | By its **journey**, clue by clue on the map; by where it was shot; by three clues, a place and a few emoji; by its plot; by a famous line; by its music |
| The map of films | Where is it set, where was it really filmed (tap the place), **stand-ins** (which country played it), which film is set there, famous locations, places inside the films, where the story goes next |
| Time | The year a story happens, the year a film came out, films in the order they were made and in the order of their stories |
| True or invented | Is it a true story, inspired by one, a real setting with invented people, or all invented; which characters were real people; which film tells this true story |
| People, books, prizes | Directors and their films, birthplaces, women directors, who played whom, which film a character is from, the book behind the film, Oscars, palms, lions and bears, original titles, classical music in films |
| World, eras, genres | A quiz for each part of the world, each age and each genre; film terms, movements, the craft and history by hand, a quiz after each lesson, three exams |
| Lessons | Guided tours on the craft of film, the history of cinema and the cinemas of the world, each page at a real place |
| Tours | Film cities; places to visit (locations, landscapes, sets, studios, old cinemas, festivals, museums); on location in each country; one country plays another; where each age's films are set; true stories in the order they happened; **every journey a film makes**, stop by stop, with its route; great books on screen (with the World literature pack's books); classical music in films |
| Time travel | Directors' lives with their films; journeys with their trail; history on screen, from Troy to the future, in the time of the stories; how each genre was born and changed; the shoots and histories written for the pack |
| Fill the map | Where films are set, where they were really shot, stand-ins, world cinema by region, genres, directors' homelands, prizes |
| Decks | Directors, settings and locations (answered on the map), characters, actors, emoji, lines, original titles, the writers behind the films, terms, music |
| Filters | Films by setting (by age, by story time, by genre, by how true they are); real locations (as themselves, as another place, studios); places inside the films; places to visit; film cities; directors' birthplaces; days of cinema; journeys as lines; lines from the story to the shoot; films set, shot and made per country; countries that play others |
| Achievements | From "First reel" to the secret "Master of cinema" |
| Today | Directors' birthdays and days of cinema show in "On this day in your add-ons" |

**Music.** Every tour, story, quiz, set and deck has music of the time and place of its films, from Mundora's own
recordings and the checked recordings of the classical-music pack. No film score is used (they are under copyright);
films that use classical music play that piece, in a free recording that is not the film's own.

## Copyright

- No posters, stills, clips or film music. Plots, clues and notes are the pack's own words.
- At most one famous line per film, of 15 words or fewer.
- Living people: only their public work.
- Titles, years, directors, casts, countries and prizes come from Wikidata (CC0).

## Building

```
node addons/world-cinema/build.mjs --release                 # dist/ and release/world-cinema.zip
node addons/world-cinema/build.mjs --compat-0.100 --release  # release/world-cinema-mundora-0.100.zip
```
The build needs the classical-music pack's data (recordings), the world-literature pack's data (books on screen) and
Mundora's `public/data/music` items. It checks the pack with `scripts/addons/check.mjs`.

| Folder | Holds |
|---|---|
| `data/wikidata.json`, `data/directors-wikidata.json` | the films and directors chosen, with their facts from Wikidata |
| `data/films/` | what was written about each film: setting (place and story time), real filming places, what each one plays, journey, truth, plot, why it matters, making, characters, line, classical music, emoji, clues |
| `data/directors/` | directors' texts and lives, event by event, with places |
| `data/learning/` | terms, movements, eras, genres, lessons, hand-written questions |
| `data/places/`, `data/stories/` | places to visit, film cities, days of cinema; Time travel stories |
| `brief/` | the schema and rules the writers worked from |
| `tools/check-films.mjs` | checks the films: points inside their countries, vocabularies, clues that give the answer away |
| `tools/check-directors.mjs` | checks the directors: birthplaces inside their countries, lives in order and within their dates |
| `tools/check-points.mjs` | compares the points of everything that names a place, and checks places against borders and the app's cities |
| `ENGINE-NOTES.md` | what the app gained for this pack, its limits, and what to add next |
| `lib/` | the builders: data, catalogue and music, quizzes, lessons, tours and stories, games |

## Limits

- The texts and the filming places were written by AI agents, mostly from memory, told to leave out anything
  uncertain; no person has reviewed them. The points were checked against country borders, against each other and
  against the app's cities, and the hand-written questions were read through a second time by an AI; that does not
  prove that a scene was shot there. Check a fact before relying on it.
- English only.
- Invented places stand at the real place they are modelled on, or have no point; films set in space or fantasy worlds
  have no map journey.
- Quizzes keep at most 600 questions each, and Fill the map sets at most 60 targets, so the pack stays light on a phone.
