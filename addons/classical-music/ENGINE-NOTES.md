# Mundora's engine and this pack: limits, what was added, what to add next

Written while building the classical-music pack: what the add-on format (v0.58.0) could not do for it, what v0.59.0
adds, and what would make this pack, and other learning packs, better still.

## Added in v0.59.0 (used by this pack)

| feature | why | where |
|---|---|---|
| **Background music on quizzes, daily challenges, Fill the map sets and Master decks** (`music`, `volume`) | v0.58 played music only in guided tours. The pack wants music under everything. | `src/addons/soundtrack.ts` (one soundtrack for all of them); `player.ts`, `fill/fill.ts`, `master/master.ts` start and stop it. It **fades out and waits while a question's own sound plays** (two pieces at once would spoil "guess the music"), then comes back. The tours' music switch turns it off too, and quizzes get the same ♫ button. |
| **Listening questions** (`"type": "listen"`) | v0.58 allowed one sound per question, so music could not be *compared*. | 2–4 sounds side by side, each with its own player, named A, B, C, D until the answer: "Which of these is Baroque?", "Which one is by Haydn?", "Which is in a minor key?", "Which is the oldest?". `questions.ts` (round), `player.ts` (`renderListen`), `validate.ts`, schema. |
| **Fill the map, from testing on a phone** | Several composers share a country; a target's clip had to be started by hand. | A tap on a country already filled is a normal miss when it is not the answer (it said "already filled in", as if each country held one target); a target's sound plays as it is asked. |
| **Its own switch for background music** | Readers want quizzes quiet without losing tour music. | Settings → Add-ons has two switches: music in tours, and background music in quizzes, maps to fill and decks (also a quiz's ♫ button). |
| **A tour's quiz** (`quiz` on a tour) | A lesson should end with its test. | The last stop shows **Test yourself**, which starts the quiz. |
| **Groups** (`group` on quizzes, dailies, tours, stories, fills, decks) | This pack has about 100 quizzes, 90 tours and 200 stories; a flat list is unusable. | Headings inside each Custom list (Learn's quizzes and tours, Time travel's Custom stories, Fill the map, Master). `text.ts` `byGroup`, `tag.ts` `groupHead`. |

Tests: `scripts/test/addons.mjs` (listen questions, music and volume checks, groups). Docs: `docs/ADDONS.md`, `docs/addon.schema.json`.

## Limits still there (and how the pack works around them)

1. **No lesson or article page.** "Learning" has to be a guided tour (the map flies to a place per page) or an
   item's card. The pack's lessons are tours whose stops are at the places that matter (Vienna for sonata form,
   Leipzig for fugue, Darmstadt for serialism), each with a sound example. *Recommendation:* a `lessons` list: pages of
   text with headings, sound examples and pictures, not tied to the map, each ending with its quiz.
2. **No music notation.** Terms like "false recapitulation" or "Neapolitan sixth" are best shown on a staff.
   *Recommendation:* an `abc` field (ABC notation) rendered with abcjs and playable with its synth: tiny, exact,
   and any pack could show and play themes, scales, chords, cadences.
3. **Clips of real recordings can only start where we know.** Nobody can listen inside the build, so a real
   recording is played from its opening (`start: 0`). For moments in the middle of a piece (the recapitulation, the
   Tristan chord's resolution) the pack uses **examples written and rendered for it** (`media/synth/`, 170 files with
   exact timings). *Recommendation:* a `marks` list on a sound (`[{ "at": 47, "label": "False recapitulation" }]`)
   shown on the player's bar, so a lesson can point inside a long recording once someone has listened and marked it.
4. **No text facts in generated questions.** `fact:` questions compare numbers only. Keys ("D minor"), genres and
   forms are asked with hand-built questions here (the build writes thousands of them).
   *Recommendation:* `ask: "fact:Key"` for text facts, as a choice among the other items' values.
5. **No unlocking.** Every quiz is open from the start; levels are only words ("master"). *Recommendation:*
   `unlock` on quizzes, tours and decks (an achievement id or a condition), shown with a lock and its "how".
6. **Story music is per step.** A step's clip plays on over the next steps until one brings a new clip; a story has no
   soundtrack of its own. The pack gives a recording to every few steps. *Recommendation:* `music` on a story, like a
   tour's, under the steps' own clips.
7. **Order questions have no sounds.** "Put these three pieces in order of time, by ear" needs `audio` on order things.
8. **One language.** The pack is in English; every text would need translating for `es`, `pt`, `fr`, `de`.
9. **Recordings come from Wikimedia Commons** and are streamed by the reader's device. Coverage is good up to about
    1920 (public-domain works and free recordings) and thin after (most 20th-century works are still under copyright),
    so modern and contemporary works are taught with words and links, not sounds.

## Checking the recordings

`tools/recordings.mjs` asks Commons for every file the works use (exists? performer? licence? length?) and keeps the
answers in `data/recordings.json`; the build credits each sound from it and drops files that are gone or not free.
Wikimedia rate-limits busy networks: when a build has files that were not checked yet, they are credited "see the file
page" (with a link to it) until the tool is run again from another network.
