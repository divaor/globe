# Classical music: from chant to now (a Mundora add-on)

A thousand years of Western classical music on the globe: composers and their works with recordings, lessons on eras,
forms, theory, keys and modes, every great composer's life in Time travel with their music, quizzes from the basics to
a grand master exam, Fill the map, Master decks, map filters, and achievements that end with **Master of classical
music**.

**Install:** Mundora → Settings → Add-ons → *Install from a file* → `dist/classical-music.zip` (built by
`node addons/classical-music/build.mjs`). It needs Mundora 0.59.0 or later for background music in quizzes, sets and
decks, for the listening (compare) questions and for the group headings. An older Mundora ignores the music and
groups but refuses the listening questions.

## What is in it

<!-- counts -->

### Learn → Quiz (about 100 quizzes, in groups)
- **Listening:** guess the piece (famous, then expert), who composed it (any era, then same era), which era, which
  genre, major or minor (on real recordings), name the instrument.
- **Compare by ear** (new listening questions): three recordings side by side, find the one from the era asked, by
  the composer asked, the oldest, the one in a minor key, the symphony or the opera.
- **Composers:** who wrote it, what did they compose, where they were born (choose, then tap the map), where they died,
  when they lived, teachers and pupils, women composers, nationalities.
- **Works:** what kind of work, nicknames, when written, where premiered (tap), catalogue numbers, arias and
  movements and the sets they belong to.
- **Eras:** a quiz per era (Medieval to Contemporary), which era, schools and styles.
- **Forms and genres**, **Theory** (terms I–III both ways, notation), **Ear training I–III** (intervals, chords,
  cadences, modes, textures, rendered examples), **Keys and modes (master)** (keys of famous works, key signatures,
  relative keys, modes by ear), **History and traditions**, a quiz for every lesson, and three **exams**
  (apprentice, scholar, grand master).
- Three **daily challenges**: Classical daily, Listening daily, Master's daily.

### Learn → Guided tours (all with music)
- **Lessons** in five groups: elements of music, the eras, forms (binary to sonata form and the false recapitulation,
  fugue, ritornello, the symphony, the concerto, opera, song, mass, program music), traditions (chant, Notre-Dame,
  Franco-Flemish polyphony, Venice, Versailles, the lied, national schools, impressionism, the Second Viennese School,
  minimalism, women composers, Latin America, the organ, harpsichord to piano, the orchestra, notation) and theory
  (keys, the circle of fifths, modes, cadences, chromatic harmony, modulation, counterpoint, 20th-century techniques,
  tuning and temperament). Each stop plays an example.
- **Musical cities**, opera houses, concert halls, churches, courts, premieres that changed music, instruments
  through time, and the birthplaces of each era's composers.

### Explore → Time travel → Custom stories (all with music)
- **Biographies**: every major composer's life on the map, journey by journey, with their works playing as you go.
- **Histories**: a thousand years of music, the spread of opera, the orchestra grows, national schools, composers in
  exile, the Bach family, Mozart's travels, Paris capital of music, women composers, the New World.
- **How forms evolved**: the life of each form and genre, from its birth to its decline.

### Play
- **Fill the map**: composers' homelands (three levels, each era, women composers), died far from home, where operas
  premiered.
- **Master the world decks**: who wrote it, name that piece and whose music (by ear), composers' countries and eras,
  musical terms I–III and in reverse, keys of famous works, key signatures, relative keys, the modes, instruments,
  cadences, intervals, chords, forms and textures by ear, nicknames, catalogue numbers.

### Map → Filters → Add-ons
Where composers were born and died (by era), women composers, where works premiered, opera houses, halls and churches,
musical cities, where instruments were born, composers per country, national schools, one filter per era.

## Sounds
- **Recordings** come from Wikimedia Commons (public domain and free licences), played from Commons by the reader's
  device. Each is credited with its performer and licence from `data/recordings.json` (`tools/recordings.mjs`).
- **Examples made for the pack** (`media/synth/`, 170 files, CC0): modes, scales, intervals, chords, cadences,
  harmony, ornaments, rhythm, dynamics, articulation, textures, forms in miniature with exact timings (sonata form with
  its false recapitulation, rondo, fugue, ritornello…) and the instruments. Rendered from MIDI with the FluidR3 GM
  soundfont by `tools/synth/render.py`.

## How it is made
```
data/composers/   one file per batch of eras: dates, places, text, life events (for Time travel)
data/works/       works: catalogue, key, genre, forms, era, level, why it matters, recordings
data/learning/    terms, keys, questions, lessons, forms and their history, eras
data/places/      venues, musical cities, instruments
data/stories/     thematic Time-travel stories
data/recordings.json, data/synth-durations.json
lib/              the builders (quizzes, lessons and tours, stories, fills, decks, filters, achievements)
build.mjs         → dist/addon.json, dist/media/, dist/classical-music.zip, checked with scripts/addons/check.mjs
```
`node addons/classical-music/build.mjs` (add `--verified-only` to leave out recordings not checked on Commons yet).

Levels: every composer and work has a level (1 the canon, 2 what a music lover knows, 3 specialist), used for the easy,
expert and master versions of quizzes, decks and Fill the map.

See [ENGINE-NOTES.md](ENGINE-NOTES.md) for the engine's limits, what v0.59.0 added for this pack, and what to add next.

Texts: CC BY 4.0. Rendered examples: CC0. Recordings: each with its own licence (see its credit).
