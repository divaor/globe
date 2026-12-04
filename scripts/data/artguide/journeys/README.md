# The journeys of the masterpieces (v0.67.0)

Where a work of art was made or found, where it has been since, and how it reached the museum that holds it today.
The app draws it as a line from where the work began to its museum, with the years. At a past date in the Time
machine, it shows each work where it was then, or "not yet found" for a work still in the ground.

The files here (`a.json`, `b.json`, …) are written by hand, one journey per work, for the best-known works of
`public/data/artguide/collections.json`. Every other work gets a shorter journey from Wikidata
(`../wikidata-journeys.json`, fetched by `../fetch-journeys.mjs`). `../build-journeys.mjs` combines the two into
`public/data/artguide/journeys.json`.

    node scripts/data/artguide/build-journeys.mjs --check-file scripts/data/artguide/journeys/a.json   # check one file
    node scripts/data/artguide/build-journeys.mjs            # build public/data/artguide/journeys.json
    node scripts/data/artguide/build-journeys.mjs --check    # in npm run check:data

## A file

```json
{
  "journeys": [
    {
      "id": "Q48584",
      "name": "Rosetta Stone",
      "steps": [
        { "y": -196, "what": "made", "at": [30.77, 30.96], "sure": false,
          "place": { "en": "A temple, probably at Sais", "es": "Un templo, probablemente en Sais" },
          "note": { "en": "Carved with a decree of King Ptolemy V in three scripts, to stand in a temple.", "es": "Tallada con un decreto del rey Ptolomeo V en tres escrituras, para estar en un templo." } },
        { "y": 400, "c": true, "what": "lost", "at": [30.77, 30.96], "sure": false,
          "place": { "en": "Somewhere in the Nile Delta, probably near Sais", "es": "En algún lugar del delta del Nilo, probablemente cerca de Sais" },
          "note": { "en": "Once the old temples closed, the stone fell out of use and was forgotten.", "es": "Al cerrarse los antiguos templos, la piedra quedó en desuso y en el olvido." } },
        { "y": 1470, "c": true, "what": "lost", "at": [30.389, 31.44],
          "place": { "en": "In the walls of a fort near Rashid", "es": "En los muros de un fuerte cerca de Rashid" },
          "note": { "en": "Reused as building stone in a fort of Sultan Qaitbay, its writing hidden.", "es": "Reutilizada como piedra de construcción en un fuerte del sultán Qaitbay, con la escritura oculta." } },
        { "y": 1799, "what": "found", "at": [30.389, 31.44],
          "place": { "en": "Fort Julien, Rashid (Rosetta)", "es": "Fuerte Julien, Rashid (Rosetta)" },
          "note": { "en": "Found by French soldiers rebuilding the fort.", "es": "Hallada por soldados franceses que reconstruían el fuerte." } },
        { "y": 1801, "what": "taken", "at": [29.92, 31.20],
          "place": { "en": "Alexandria", "es": "Alejandría" },
          "note": { "en": "Brought here by the retreating French and handed to the British when their army surrendered.", "es": "Los franceses la trajeron al retirarse y tuvieron que entregarla a los británicos al rendirse su ejército." } },
        { "y": 1802, "what": "museum", "at": [-0.127, 51.519],
          "place": { "en": "British Museum, London", "es": "Museo Británico, Londres" } }
      ]
    },
    { "id": "Q12345", "name": "A film poster", "skip": "A film, not a single object with a journey" }
  ]
}
```

- **`id`**: the work's Wikidata id, as in the list you were given. **`name`**: its English name (for people reading
  the file; the app has its own names).
- **`skip`**: instead of `steps`, a short reason when the item is not one object with a journey of its own: a film,
  a building, a person, a series of prints, a library. Skip only what really is not; a manuscript or a jewel has a
  journey.
- **`steps`**, oldest first. Each step is where the work was from its year `y` until the next step's year.
  - **`y`**: the year the step starts. BC years are negative (`-196` is 196 BC); there is no year 0. **`c`**:
    `true` when the year is approximate ("about 1470").
  - **`what`**:
    - `made`: where it was made (painted, carved, cast, written, woven). The first step is `made`.
    - `kept`: where it stood or was kept: the church, temple, tomb or palace it was made for, a king's or a
      collector's house, a family's home.
    - `lost`: out of sight and not known: buried in the ground or a tomb, under the sea, walled up, forgotten. Its
      place is where it lay (the app says "not yet found"); the next step is usually `found`.
    - `found`: found or rediscovered here.
    - `taken`: carried off: looted in a war, stolen, seized, taken as a prize. Its place is where it was taken to.
    - `hidden`: kept safe away from its museum in a war (a castle, a mine, a quarry, an Underground station).
    - `museum`: in a museum. **The last step is the museum that holds it today**, at that museum's place.
    - `unknown`: where it was is not known (no `at`, no `place`; a `note` can say what is known). The app shows the
      work faintly at its last known place, "where it was then isn't known".
  - **`at`**: `[longitude, latitude]`, east and north positive, 2 or 3 decimals (the town is enough for a house or a
    church; the building for a museum or a palace).
  - **`place`**: a short name in English and Spanish, with the town: "Fort Julien, Rashid (Rosetta)", "The
    Escorial, near Madrid", "Napoleon's Musée Napoléon (the Louvre), Paris".
  - **`sure`**: `false` when the place is a likely guess (say "probably" in `place` or `note`). Leave it out when
    the place is known.
  - **`note`**: optional, one or two short sentences in English and in Spanish (up to 220 characters each): who, why
    or how. Plain words, no dates the step already has.
- **What to put in.** The main moves, not every sale: where it was made, where it stood or who kept it, the
  wars, thefts and finds, when it reached its museum, long moves away from it (evacuations, years-long loans), and a
  return. Several owners in one town can be one step ("Private collections in Paris"). Short exhibition loans are left
  out. Six to ten steps are plenty for most works; two (made, museum) is fine for a work painted for the collection
  it is still in.
- **Getting it right.** Only what you are confident of. A place you are not sure of has `sure: false`; a year you
  are not sure of has `c: true`; a stretch you know nothing about is an `unknown` step. Better a short true journey
  than a long doubtful one.
- **Language.** English in plain British English; Spanish in Latin American Spanish, natural, not word for word.
  Place names as they are usually written in each language (Rashid / Rashid, Florence / Florencia).
