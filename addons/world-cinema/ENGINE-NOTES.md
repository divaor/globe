# Mundora's engine and the World cinema pack: what was added, limits, what to add next

The classical-music pack's `ENGINE-NOTES.md` lists the limits that all three big packs share (no lesson page, no
unlocking, no text facts in generated questions). These notes add what a pack of films showed.

## Added in v0.101.0

| Feature | Why | Where |
|---|---|---|
| **Clue-by-clue questions** (`"type": "clues"`) | "Guess the film by its journey": a list of places in one long question gives everything away at once and draws nothing | 2–10 clues, shown one at a time on request; clues with a place are numbered and joined on the map; the result says how many clues it took. Any pack can use it: guess the explorer, the river, the species, the battle. `docs/ADDONS.md`, an example in the sample pack |
| **The map centred in the free part of the screen** | On a phone the card covers the top and the dock the bottom, so routes ended up hidden | Add-on quizzes and tours, every pack |
| **Pin names that stay on the screen** | Long names ("Film title: place") were cut at the edge | Two lines, and the side with room; add-on pins, every pack |

Shared with other packs: `addons/shared/music.mjs` chooses background music by time and region from Mundora's own
recordings and the classical pack's.

## Limits still there

1. **No pictures from the films.** Posters and stills are under copyright, so emoji, places and clues do their work.
   A reader's own link to a trailer would need a host list for video in the add-on format.
2. **A place has one time.** A film is set in one year and shot in another; the pack puts the setting on the item and
   the shoot in filters, tours and stories. *Recommendation:* a second dated place on items (`places: [{ at, date,
   role }]`), so one card and one filter can show both and draw the line between them.
3. **Generated "in which country" questions do not fly to the place afterwards.** Hand-built questions do (`after`).
   *Recommendation:* the app could use the item's own point.
4. **Route tours and Time-travel journeys are built twice** from the same stops. *Recommendation:* a `journey` on an
   item (stops with places, dates and texts) from which the app makes the tour, the story, the clue question and the
   map line by itself. All three big packs would use it.
5. **Coasts are coarse close up.** Harbours and small islands can look a little off at city zoom.
6. **Size.** 1,400 films make 31 MB of data (8.7 MB zipped); the limit is 40 MB. A pack twice as deep would have to be
   split, or quizzes generated in the app from the items.
7. **One language.** English only, as the other two packs.
