# Art and architecture data

`build-artguide.mjs` builds `public/data/artguide/` (v0.27.0) from Wikidata.

    node scripts/data/artguide/build-artguide.mjs --fetch    # fetch: each museum's works, buildings, Now in, then every name
    node scripts/data/artguide/build-artguide.mjs --labels   # fetch again only the names that came back without English
    node scripts/data/artguide/build-artguide.mjs            # build
    node scripts/data/artguide/build-artguide.mjs --check    # in check:data: fails if the files are out of date or a known museum, work or architect is missing

**Museums.** The candidates are the museums near the travel guide's cities (`scripts/data/guide/wikidata-museums.json`) with articles in 20 Wikipedias or more, minus science museums. For each, the works now in its collection, or in a collection that is part of it (`P195/P361*`, the Louvre's departments), without an end date, with articles in 5 Wikipedias or more. A museum keeps its 25 best known; one with fewer than 3 is left out (a monument listed as a museum holds none). A work in two museums' lists stays with the first. A few works Wikidata gives to one museum but shown in another are moved by hand (`SHOWN_IN` in the script: Bernini's Rape of Proserpina to the Galleria Borghese, Ingres's The Source to the Musée d'Orsay, Millais's Ophelia to Tate Britain).

**Buildings.** Those with an architect (P84) and articles in 15 Wikipedias or more, and those with a style (P149) but no architect in 25 or more. Each is given the nearest travel guide city within 30 km. Styles are grouped into 15 families (Gothic, Baroque, Art Nouveau and Catalan modernism, Modern, Contemporary…) by the patterns in the script.

**Names.** English and Spanish labels; where Wikidata keeps a name only as "mul" (the same in most languages, such as Albrecht Dürer), that is used. A Spanish name the same as the English one is stored as `0`.

**Kept here.** `wikidata-works.json`, `wikidata-buildings.json`, `wikidata-nowin.json` and `wikidata-labels.json` are what Wikidata answered; delete one and run `--fetch` to fetch it again. `scripts/test/artguide.mjs` checks the data.

## Journeys (v0.67.0)

Where each work was made or found, where it has been since and when it reached its museum: the line on the map from the museum back to where the work began, and where it was at a date of the Time machine ("In 1000: not yet found").

    NODE_USE_ENV_PROXY=1 node scripts/data/artguide/fetch-journeys.mjs   # ask Wikidata (through QLever) → wikidata-journeys.json
    node scripts/data/artguide/build-journeys.mjs                         # build public/data/artguide/journeys.json
    node scripts/data/artguide/build-journeys.mjs --check-file <file>     # check one hand-written file
    node scripts/data/artguide/build-journeys.mjs --check                 # in check:data: fails if out of date

- **By hand** (`journeys/*.json`, the format in `journeys/README.md`): the 225 best-known works, from museum catalogues and provenance records: wars, thefts, finds and evacuations included, with `sure: false` and `c: true` where a place or a year is a guess. Items that are not one object (a series of prints, a library, a building, a person) are skipped with a reason.
- **From Wikidata** (`wikidata-journeys.json`), for the rest: where it was made (P1071) or found (P189, with P575), its collections and places with their dates (P195, P276 with P580/P582), and, for a painting with no place of its own, where its artist worked that year (P937, marked "probably"). The year it was made comes from P571, read so that BC years are right.
- **Checks.** Each step has a year, a known kind and, but for `unknown`, a place in English and Spanish; the last step is the work's museum, within 25 km of it; the steps go forward in time; a hand-written year of making far from Wikidata's is reported (warnings: Wikidata at times gives the year of a lost Greek original, or a wrong one).
