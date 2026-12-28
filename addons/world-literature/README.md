# World literature: a Mundora add-on

Five thousand years of the world's books on the globe, from Gilgamesh to the modern classics that will still be read in
decades. Every book is tied to places: where its writer was born and lived, where and **when** it is set (in the story's
own time), the real places inside it, and the routes its characters travel.

**Install:** in Mundora, Settings → Add-ons → Install from a file, and pick `release/world-literature.zip`, or install
from this address (updates come by themselves):
`https://raw.githubusercontent.com/divaor/globe/main/addons/world-literature/release/world-literature.zip`.
It needs Mundora 0.100.0 or later (journeys keep their trail on the map; tours come as close as a city). For Mundora
0.58 to 0.99, `release/world-literature-mundora-0.58.zip` leaves out the listening comparison and stops the camera at its
old closest zoom.

**In numbers (1.0.1):** 430 writers, 1,987 works, 4,555 characters, 198 literary places, 60 literary cities, 79 dated
days; 122 quizzes (about 28,000 questions), 45 lessons, 249 tours, 487 Time travel stories (lives, the world of their
books, 130 journeys), 63 Fill the map sets, 15 decks, 22 filters, 71 achievements.

## What is in it

| Part | What it does |
|---|---|
| Quizzes | Writers (who wrote it, birthplaces on the map, pen names, the Nobel, languages, women writers); books (dates, order, kinds, original titles, movements); the map of books (where and when it is set, which book is set there, places inside the books, follow the journey); characters (which book, who created them, whose story, who says it, where they live); lines (first lines, famous quotes); books in music (hear an opera or symphonic poem, name the book); literatures of each part of the world; each era; literary terms; the craft (devices, meter and scansion, verse forms, narration, drama) and history (eras, movements, how forms were born, traditions, firsts) by hand; a quiz after each lesson; three exams |
| Lessons | Guided tours on the craft of literature, the eras, and the traditions of the world, each page at a real place, with music of its time, and a quiz at the end |
| Tours | Literary cities; writers' houses, libraries, theatres, cafés and graves; where each era's books are set; every journey a book makes, stop by stop; writers' birthplaces; books that became music |
| Time travel | Writers' lives with their books; the world of the writers Mundora already tells the life of (their books' settings in story time); each journey, with its trail; history through novels, wars in literature, cities that books built; how each form was born and changed |
| Fill the map | Writers' homelands (by fame, era, region, women, Nobel laureates); where books are set; epics of the world |
| Decks | Who wrote it, where is it set (answered on the map), first lines, characters, pen names, original titles, terms, books in music |
| Filters | Where writers were born; where books are set; books by the time they happen; places inside the books; characters; houses, libraries, theatres and cafés; literary cities; days in fiction; the journeys as lines; writers, books and Nobel laureates per country; the languages of literature; each era's writers |
| Achievements | From "First page" to the secret "Master of world literature" |
| Today | Writers' birthdays, publication days and days in fiction (Bloomsday, 16 June) show in "On this day in your add-ons" |

**Music.** Every tour, story, quiz, set and deck has music of the time and place of its books: Mundora's own recordings
of the world's music (ancient Greek and Mesopotamian songs, the guqin and pipa, koto, ragas, the oud, gamelan,
Gregorian chant, tango…) and the checked recordings of the classical-music pack (with their performers and licences).
Books that inspired music (operas, symphonic poems, songs) play it in their cards, quizzes and stories.

## Excerpts and copyright

- Works in the public domain (writer died before 1955 and first published before 1930) quote up to about 60 words.
- Any other work quotes at most one famous line (usually the first) of 20 words or fewer, or nothing.
- Translations are public-domain translations (named) or the pack's own literal ones (marked "pack"); no modern
  copyrighted translation is copied. The builder drops any quote longer than these rules allow.

## Building

```
node addons/world-literature/build.mjs --release              # dist/ and release/world-literature.zip
node addons/world-literature/build.mjs --compat-0.58 --release  # release/world-literature-mundora-0.58.zip
```
The build needs the classical-music pack's data (`addons/classical-music/data`, for the recordings) and Mundora's
`public/data/music` items. It checks the zip with `scripts/addons/check.mjs`.

| Folder | Holds |
|---|---|
| `data/authors/` | writers: dates, birth and death places, languages, era, movements, Nobel, life events with places |
| `data/works/` | works: original title, language, year, genre, forms, setting (place and story time), places inside, plot, first line, quote, characters, journey, music they inspired |
| `data/learning/` | terms, hand-written questions, lessons, forms and their histories, eras, movements |
| `data/places/` | literary places (houses, libraries, theatres, cafés, graves, landmarks), literary cities, days in fiction |
| `data/stories/` | Time-travel journeys and histories written for the pack |
| `data/roster.json` | the 430 writers, their level and batch |
| `tools/check-data.mjs` | checks the data: points inside their countries, lives in order, dates that make sense |
| `tools/fix-data.py` | the fixes the checks led to, for data written again by the agents' scripts |
| `lib/` | the builders: data, catalogue and music, quizzes, lessons, tours and stories, games |

## Limits

- The facts were written by AI agents from what they know, told to leave out anything uncertain; they have not been
  reviewed by a person. Check dates, attributions and quotes before sharing the pack widely.
- English only.
- Fictional places stand at the real place they stand for (Macondo at Aracataca), and say so.
- Imaginary worlds (Middle-earth, Lilliput) have no map journey, and books set at sea are not asked as a country.
- Large Fill the map sets come in parts of at most 60; quizzes keep at most 1,000 questions (mixed ones 300), so the
  pack loads quickly on a phone.
- Up close (closer than zoom 200) the globe's coasts are coarse in Time travel; stories in one city stop there.
- Background music is of the era and region; the classical recordings start around 1100, so antiquity mostly plays
  Mundora's few ancient and world-music recordings.
