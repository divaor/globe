# Pompeii in 3D: the phase plan

Visit a city of the past as it was at its peak, fly over it and walk its streets, compare it with its ruins today,
and see how people lived there: the colour that is gone, the houses that are no longer standing, the clothes, the
farming. The first city is Pompeii in AD 79. It opens from Pompeii's card in Cities of the past ("Walk through it in
3D") or by searching "Pompeii in 3D".

This document covers every phase, the ones that shipped and the ones still planned, with what each covers, the
decisions behind it and the questions still open. It was written on 2026-12-20, after v0.86.0.

## At a glance

| Phase | What it covers | Status | Shipped in |
|---|---|---|---|
| 0. Prototype | One crossroads in detail, AD 79 and today, the real Sun, people walking, How sure | Shipped | v0.82.0, fixes in v0.82.1 |
| 1. The whole city from the air | Every block, the wall and gates, the landmarks in simple form, a card for every building | Shipped | v0.83.0 |
| 2. Street level | Street life, the landmarks in detail, houses to walk into | Shipped in two parts; a few items carried over | v0.84.0 and v0.85.0 |
| 3. People and their day | Better-looking people with daily plans, animals, carts, sound, follow a person | Planned, next | |
| 4. Countryside and farming | Vineyards, olive groves, gardens, farm villas, the river port, the farming year | Planned | |
| 5. Tours and finishing | Guided tours, quizzes, How sure polished, the eruption question | Planned | |
| 6. The second city | The same tools for a new city and a new style of building | Planned | |

Every shipped release went out on 2026-12-08:

| Version | Phase | PR | Commit |
|---|---|---|---|
| v0.82.0 | Phase 0: the crossroads (preview) | #123 | `ca881af` |
| v0.82.1 | Fixes from the first phone test | #124 | `aa492f3` |
| v0.83.0 | Phase 1: the whole town from the air | #125 | `0b26da6` |
| v0.84.0 | Phase 2, first part: the street level and the first landmarks in detail | #126 | `9a08521` |
| v0.85.0 | Phase 2, second part: houses to walk into and more landmarks in detail | #127 | `aab7b35` |

## Decisions made at the start

The design was proposed on 2026-12-08 with five questions. Diego answered: "Pompeii, stylised, three.js, start
Phase 0, yes for the permission and no, Mundora doesn't and won't earn money or have ads of any kind ever".

| Question | Decision | Why |
|---|---|---|
| First city | **Pompeii in AD 79** | Its peak is a real day, and the ruins match that moment. It is small (about 66 hectares and 11,000 people), its daily life is the best recorded of any ancient town, its colours survive in the wall paintings, and it was already in the app's data. The AD 62 earthquake gives a true detail: buildings still being repaired in 79. |
| Look | **Stylised but accurate**, a "museum model come to life" | Accurate in shape and colour, not photorealistic. It runs on phones, ages well and keeps imagined detail visibly apart from evidence. |
| Engine | **three.js, loaded only when the 3D view opens** | The app's own WebGL code (the globe, `src/ui/terrain3d.ts`) could do it, but would take months to match what three.js already does: models, animation, shadows, level of detail. Unity or Unreal web exports are tens of MB and fit badly in the web and phone apps. |
| Permission for the best plans | **Draft letters for Diego to send** | See [Data and permission](#data-and-permission). |
| Does the app earn money? | **No, and it never will** | No price, no ads, no in-app purchases. So material licensed for non-commercial use, such as the CyArk scan (CC BY-NC), can be used under its terms. |

These principles came with the design and still hold:

- **Built from rules, not modelled by hand.** Each footprint gets a use (atrium house, shop, workshop, bakery, food
  bar, temple, baths), and rules build the walls, upper floors, roofs, colonnades, gardens, painted plaster, counters
  and shutters. The ruins come almost free: the same rules at today's wall heights, without roofs, in faded colour.
  This keeps the whole project within what can be written in code. Hand-sculpted models, detailed faces and recorded
  voices would need an artist, which stays optional.
- **"How sure are we?"** Every part is marked by its evidence: survives today, excavated and recorded, reconstructed
  from similar buildings, or imagined. This follows the London Charter and the Seville Principles, which ask a
  reconstruction to show where evidence ends and hypothesis begins. It is what makes this a teaching tool rather
  than a game.
- **Limits:** under about 30 MB for the first visit, and 30 frames a second on a mid-range phone, with the crowd
  sized to the phone.

## Decisions made while building

- **OpenStreetMap is the plan.** OpenStreetMap maps the ruins wall by wall, with the archaeological addresses, so it
  replaced the mapping project's plans as the source (ODbL; everything derived from it is under the ODbL too).
  Where it maps nothing (the third of the town still buried, unmapped plots), the rules fill in and mark it imagined.
- **The day is in mid-October AD 79**, not 24 August. A charcoal note found in 2018 suggests the eruption came in the
  autumn. The Sun is placed by astronomy-engine for that day, with a clock in modern and Roman hours.
- **The people are built in code.** The design suggested CC0 character packs (Quaternius, KayKit). The figures are
  instead simple shapes made in code, drawn all at once (one instanced mesh per time) and walked by the shader.
- **The town comes in tiles, each with its own origin** (v0.83.0), so the far side stays steady on a phone's graphics.
- **The crossroads keeps its own detailed model** inside the town (v0.83.0). Since v0.85.0 the town leaves the
  Stabian Baths, which lie wholly inside the crossroads, to that model, instead of drawing them twice.
- **The house insides are a file of their own**, loaded once the town is on the screen (v0.85.0), so the first view
  isn't slowed down.
- **Phase 2 was split into two releases**: the street level and the first landmarks (v0.84.0), then the houses and
  more landmarks (v0.85.0).
- **Every release ships in all five languages** (English, Spanish, Portuguese, French, German), instead of leaving
  translations for Phase 5.

## Limits and where they stand

| Limit | Target | Now (v0.86.0) |
|---|---|---|
| First visit download | Under about 30 MB | About 14.8 MB: `city.bin` 9.0 MB, `city-in.bin` 3.2 MB, `crossroads.bin` 1.9 MB, the two JSON files 0.7 MB |
| The 3D viewer's code | Loaded only when the view opens | About 157 KB gzipped, three.js included |
| Speed | 30 fps on a mid-range phone | Not measured on a real phone. Diego found Phase 1 "very smooth"; the phone checks of v0.84.0 and v0.85.0 are still open. |
| Offline | Saved for offline use, like the map tiles | Partly: the files are kept by the app's data cache after the first visit, but there is no way to download them ahead. |

## Phase 0: Prototype (v0.82.0, v0.82.1)

**Planned.** A preview of about two blocks along one street: shops, a food bar, a house to enter, about 50 people,
the swipe between AD 79 and today, and the real Sun. Test it on the phone, check the download, settle the look and
confirm the data licences. This was the decision point for the rest.

**Shipped in v0.82.0.** The crossroads of Via dell'Abbondanza and Via Stabiana:

- **AD 79:** the town painted and roofed. Shop fronts and food bars along the main streets, with counters, jars,
  ovens and mills; houses with an atrium and a garden; the Stabian Baths' exercise court; basalt paving with cart
  ruts and stepping stones.
- **Today:** the same walls as ruins, at the heights that survive.
- **Compare:** the screen split between the two, with a line to drag.
- **116 people:** shoppers and shopkeepers in AD 79, in tunics, long dresses, a toga or workers' clothes; tour groups
  behind their guides today.
- **The Sun** for that day, with a slider for the time of day and the Roman hour.
- **Vesuvius** with one peak in AD 79, and Monte Somma beside today's cone. The coast is sketched about a kilometre
  nearer the town than today.
- **Fly or Walk** (tap the ground to go there; walls stop you), and tap a building for its card.
- **How sure are we?** colours everything by its evidence.

**Diego's feedback.** "The style is ok, it's missing detail and the people could look much better but otherwise it's
ok, the art direction is right, the color, the light and the Vesuvius looks right." He also found the time of day
glitching near the end of the slider and some elements floating.

**Fixed in v0.82.1.** The time slider no longer jumps near sunset (the time has its own line, with "before sunrise"
and "after sunset"). No colonnade or basin is left in the fields, shop goods stay inside, and the land meets the
street instead of ending in a plinth. The same release fixed Use my location and the Seasons chart, which are not
part of this plan.

**Carried over.** The "fade" between AD 79 and today was not built (Compare is a split). Better-looking people moved
to Phase 3. Walking into houses came in v0.85.0.

## Phase 1: The whole city from the air (v0.83.0)

**Planned.** Every block, the walls and gates, the landmarks in simple form, Vesuvius before the eruption and the old
coastline, flying over, the comparison for the whole city, and a card for every building.

**Shipped in v0.83.0.**

- **All of Pompeii inside its walls**, with Vesuvius behind. On a phone held upright the camera starts nearer, so
  the town fills the screen.
- **Every block cut into houses and shops** along the streets, using OpenStreetMap's outlines where it has them and
  plots 11 to 17 metres wide elsewhere.
- **The town wall** with its 8 gates, 12 towers and battlements.
- **The landmarks in simple forms:** the forum and its colonnade; the temples on their podiums (Jupiter, Apollo, Isis
  and others); the basilica, the market and the baths; both theatres, the small one roofed; the amphitheatre with
  its sand; the Large Palaestra with its pool and plane trees; the Quadriporticus.
- **Today:** the ruins wall by wall where the town is dug, and fields, vineyards and trees over the third still
  buried. Compare works over the whole town.
- **A card for every building.** 58 have their own text in five languages (the landmarks, the gates and famous
  houses such as the Faun's, the Vettii's and Menander's); the rest say what kind of place they were, or that they
  are still buried.
- **Names float over the landmarks**, and **Go to…** flies to 14 places.

**Size.** `city.bin` was 6.4 MB on top of the crossroads' 1.9 MB, about 770,000 triangles in all against 180,000
before.

**Diego's feedback.** "Phase 1 feels very smooth."

**Carried over.** The old coastline is still the hand-drawn sketch from Phase 0, enough to see where one is but not
to measure. It belongs with the countryside in Phase 4.

## Phase 2: Street level (v0.84.0, v0.85.0)

**Planned.** Walking, the ten detailed landmarks, three to five house interiors with their paintings and gardens,
shop signs and graffiti. Walking itself was already in Phase 0.

**Shipped in v0.84.0 (first part).**

- **Street life everywhere:** open shop fronts with counters, jars and amphorae; bakeries with ovens and mills;
  fulleries with their vats; doors, upper windows and balconies; painted notices on whitewashed walls.
- **Public fountains** on the corners: 15 where OpenStreetMap maps them, and imagined ones at the crossings of the
  part still buried.
- **Shrines** to the crossroads gods, and **stepping stones** across the carriageways, each with its card.
- **People walking in every street**, busier the closer you are.
- **The forum:** a two-storey colonnade on three sides, on OpenStreetMap's columns, with walkways people use. The
  Temple of Jupiter closes the north end, on open paving between its two arches.
- **The temples:** moulded podiums, steps, columns, beams, cornices and pediments. The Temple of Apollo stands with
  columns all round in its court.
- **The basilica:** its doors, ring of great columns (stumps today), half columns along the walls and the judges'
  platform.
- **The Large Theatre:** its stage front with three doors and two storeys of columns, and stairs up through the seats.
- **The amphitheatre:** blind arches, a parapet and the two double stairs.
- **The Samnite Palaestra** with its colonnade, and **the honorary arches** with a passage through them.
- `city.bin` grew to about 9.4 MB.

**Shipped in v0.85.0 (second part).**

- **483 houses to walk into:** the passage from the street, the atrium with its basin, side rooms, the tablinum,
  dining rooms and, in larger houses, a garden, often with a colonnade. OpenStreetMap's courts are used where mapped,
  and the usual Roman plan elsewhere. Tap a room for what it was.
- **The House of the Faun** with its two atria, the dancing faun and the four columns of its second atrium; **the
  House of the Vettii** with its atrium open onto the colonnaded garden.
- **More landmarks in detail:** the Temple of Isis (altar, purgatorium), the Small Theatre (windows, ceiling, stage
  doors), the Macellum (shrine of the emperors, fish counters, shops), the baths (sanded yards, colonnades, round
  cold rooms), and the kerb of the Large Palaestra's pool.
- **The Stabian Baths' pool**, which had been hidden under a second copy of the baths drawn by the town model.
- The insides are a separate file, `city-in.bin` (about 3.2 MB); `city.bin` is about 9.0 MB.

**The ten landmarks, one by one.**

| Landmark | Where it stands |
|---|---|
| Forum and Temple of Jupiter | In detail, v0.84.0 |
| Basilica | In detail, v0.84.0 |
| Amphitheatre | In detail, v0.84.0 |
| Large Theatre | In detail, v0.84.0 |
| Stabian Baths | Court in v0.82.0; yard, pool and round room in v0.85.0 |
| House of the Faun | In detail, v0.85.0 |
| House of the Vettii | In detail, v0.85.0 |
| A bakery | Bakeries with ovens and mills everywhere, but no single bakery in detail |
| A food bar | Food bars with counters and jars, but no single bar in detail |
| Villa of the Mysteries | Not built: it is outside the walls, so it moves to Phase 4 |

Beyond the ten, the Temple of Apollo, the Temple of Isis, the Small Theatre, the Macellum, the Samnite Palaestra and
the Large Palaestra are also in detail.

**Carried over.**

- **Wall paintings inside the houses.** The plan asked for three to five interiors with their paintings and gardens.
  The release built rooms and gardens for 483 houses, but the walls inside are plain; only the shrines have painted
  panels.
- **Graffiti and shop signs you can read.** Painted notices are on the walls, but graffiti are only told in the cards.
- **A bakery and a food bar in detail**, as single landmarks.

**Still to check.** Diego's phone checks for v0.84.0 (walk the forum and the street level) and v0.85.0 (walk into
the House of the Faun, see the Stabian pool) are open on the tracker.

## Phase 3: People and their day (planned, next)

**What it covers.**

- **Better-looking people**, the main point of Diego's Phase 0 feedback.
- **Daily plans:** people go from home to work, the market and, in the afternoon, the baths; shops open and close
  with the time slider, and the streets empty at night.
- **Clothing by role**, built on what exists (tunics, the stola with a mantle, the white toga, workers' short tunics,
  children): married women's stola and palla draped properly, enslaved people, children at play.
- **Animals:** donkeys turning the bakery mills, mules, dogs.
- **Carts** on the stepping stones and in the ruts.
- **Background sound:** the street, the market, the fountains.
- **Follow someone through their day:** a baker, a fuller, an enslaved girl fetching water, a man running for office.
- **The crowd sized to the phone**, a believable crowd near the camera rather than all 11,000 people.
- **A carried-over fix:** about 200 house floors have thin slivers where the floor shape is split into triangles.
  The problem predates v0.85.0.

**Open questions.**

1. **How to make the people look better:** improve the figures built in code, or use rigged CC0 characters
   (Quaternius, KayKit) with their animations packed into a texture? The packs look better but add download and
   code.
2. **Sound:** where would CC0 sounds come from, how much would they add to the download, and should they be on or
   off by default?
3. **The people to follow:** should they be invented but typical, or tied to real people the town records, such as
   the candidates in the painted election notices?
4. **How to show enslaved people,** about a third of the town, truthfully and with respect.
5. **One release or two:** for example the crowd's day first, then follow-a-person.

## Phase 4: Countryside and farming (planned)

**What it covers.**

- **Outside the walls:** vineyards, olive and fruit trees, market gardens, the river port on the Sarno, and the
  shore as it was in AD 79, drawn properly instead of sketched.
- **Farm villas,** with the Villa of the Mysteries in detail (carried over from Phase 2).
- **The gardens inside the walls:** garden studies (Jashemski's root casts) found that almost 10% of the town was food
  gardens and small vineyards.
- **The farming year:** with a date slider, the grape harvest comes in autumn.

**Open questions.**

1. **A date slider changes the reconstruction's fixed day.** The Sun, the crops and the people's day would all follow
   it. Should the day stay in October AD 79 by default?
2. **How far out to build,** and at what detail. Almost all of it would be marked reconstructed or imagined.
3. **What data to use for the ancient landscape:** the old shore, the Sarno's course, and where the villas stood.

## Phase 5: Tours and finishing (planned)

**What it covers.**

- **Guided tours** of the town, using the app's tours.
- **Quizzes** about Pompeii, using the app's quizzes.
- **How sure are we? polished:** a clearer legend, and what the evidence is for each building.
- **Translations:** already done release by release in five languages, so this is a final check.
- **The fade between AD 79 and today**, if it is still wanted beside Compare.
- **Downloading the city ahead** for offline use, if wanted.

**Open questions.**

1. **The eruption.** Whether to show it is Diego's call. If it is shown, the design keeps it restrained and never
   shows the victims.
2. **The fade:** is it still wanted, now that Compare's split works?

## Phase 6: The second city (planned)

**What it covers.** The same tools with a new style of building. Candidates:

| City | Why | What's new |
|---|---|---|
| Herculaneum | Same eruption, same Roman style; most rules carry over | Little new; upper floors and wood survive there |
| Ostia | Rome's port, Roman style | Apartment blocks (insulae), warehouses, the harbour |
| Athens around 430 BC | The painted Acropolis | Greek temples and houses; a new palette |
| Tenochtitlan in 1519 | Compared with Mexico City today, since so little survives | The Mexica style, the lake, causeways and canals |
| Machu Picchu | Inca stonework and terraces | Dry-stone walls, thatch, steep ground |

**Open questions.**

1. **Which city.** Herculaneum or Ostia reuse most of the rules; Athens or Tenochtitlan prove the tools work for a
   new style.
2. **Data for it:** whether OpenStreetMap maps the ruins as well as it does Pompeii's, and what plans are free to use.

## Data and permission

- **OpenStreetMap** (© OpenStreetMap contributors, ODbL 1.0) is the source of the plan: walls, buildings with their
  archaeological addresses, kerbs, streets, gardens, fountains and columns. The plan and the meshes are derived from
  it and are under the ODbL too. `public/data/city3d/SOURCES.md` lists every file and its source.
- **The Pompeii Bibliography and Mapping Project's plans** are the best plans of the town, drawn from the
  archaeological park's own CAD plans. Reusing them needs permission.
- **The park's Open Pompeii archive** is free to consult, but no licence allows reuse, so it can only be linked to.
- **The CyArk laser scan** is CC BY-NC. Since the app never earns money it could be used under those terms, for
  example to check wall heights. It isn't used yet.
- **Old plans out of copyright,** such as Mau's from around 1900, remain a fallback.
- **The letters.** On 2026-12-08 two letters were drafted for Diego to send, in English with an Italian version: one
  to the mapping project (Prof. Eric Poehler, University of Massachusetts Amherst), one to the archaeological park.
  Whether they were sent, and any reply, isn't recorded.

**Open questions.**

1. **Were the letters sent, and was there a reply?** With permission, the mapping project's plans could replace the
   rule-made plots where OpenStreetMap maps nothing and give real house plans.
2. **Should the CyArk scan be used** to check heights?

## Known issues

- **About 200 house floors with thin slivers** where the floor shape is split into triangles. Planned for Phase 3.
- **Phone speed is unmeasured** since v0.84.0 and v0.85.0 added the street level and the houses. Diego's phone checks
  for both are open.
- **iOS:** the v0.84.0 and v0.85.0 iOS builds were cancelled for lack of a macOS runner. In v0.86.0 the iOS build ran
  and passed, but the TestFlight upload is skipped until the App Store Connect secrets are set. This affects the whole
  app, not only the 3D city.

## All open questions

| # | Question | Phase |
|---|---|---|
| 1 | Better people: improve the code-built figures, or use rigged CC0 characters? | 3 |
| 2 | Sound: which sources, how big, on or off by default? | 3 |
| 3 | People to follow: invented but typical, or real people the town records? | 3 |
| 4 | How to show enslaved people truthfully and with respect | 3 |
| 5 | Phase 3 in one release or two? | 3 |
| 6 | A date slider for the farming year, and the default day | 4 |
| 7 | How far outside the walls to build, and the data for the ancient landscape | 4 |
| 8 | Show the eruption or not (Diego's call; restrained, never the victims) | 5 |
| 9 | Is the fade between AD 79 and today still wanted? | 5 |
| 10 | Which second city, and the data for it | 6 |
| 11 | Were the permission letters sent, and was there a reply? | Data |
| 12 | Use the CyArk scan to check heights? | Data |

## Where the code lives

| Path | What |
|---|---|
| `scripts/data/city3d/osm.mjs`, `geom.mjs`, `mesh.mjs` | Shared: reading OpenStreetMap, 2D geometry, meshes in tiles |
| `scripts/data/city3d/pompeii/extract.mjs`, `build.mjs` | The crossroads in detail (v0.82.0) |
| `scripts/data/city3d/pompeii/extract-city.mjs`, `build-city.mjs` | The whole town (v0.83.0 on): blocks, plots, landmarks, street level, house rooms |
| `scripts/data/city3d/pompeii/places.json`, `town.json` | The cards' texts in five languages, and options for named houses |
| `scripts/data/city3d/pompeii/osm-crossroads.json`, `osm-city.json` | The kept OpenStreetMap extracts |
| `public/data/city3d/pompeii/` | The built plans (`crossroads.json`, `city.json`) and meshes (`crossroads.bin`, `city.bin`, `city-in.bin`) |
| `src/city3d/viewer.ts` | The viewer: loading, Fly and Walk, Compare, How sure, cards, labels, Go to |
| `src/city3d/people.ts` | The people |
| `src/city3d/materials.ts`, `scenery.ts`, `sun.ts`, `cities.ts` | Materials and colours, the land and Vesuvius, the Sun, the list of cities |
| `scripts/test/smoke.mjs`, section 92 | The browser checks of the 3D city |

## Sources

- [Pompeii Bibliography and Mapping Project, city blocks layer (ArcGIS)](https://services.arcgis.com/2gdL2gxYNFY2TOUb/ArcGIS/rest/services/PBMP_NavMap2_InsAll/FeatureServer)
- [Pompeii opens its digital archives (Open Pompeii)](https://pompeiisites.org/en/comunicati/pompeii-opens-its-digital-archives-to-free-consultation-through-the-open-pompeii-system-a-revolution-in-data-access/)
- [CyArk Pompeii scan on Sketchfab (CC BY-NC)](https://sketchfab.com/models/2848cb01e45a4406a49d35790774c16b)
- [Esri: Procedural Pompeii (CityEngine)](https://www.esri.com/en-us/arcgis/products/arcgis-cityengine/success-stories/procedural-pompeii)
- [Archaeology Magazine: the food and wine gardens of Pompeii](https://archaeology.org/issues/march-april-2018/collection/gardens-pompeii-food/the-archaeology-of-gardens/)
- [The London Charter](https://www.londoncharter.org/introduction.html)
- [The Seville Principles](https://vwhl.luddy.indiana.edu/sevillePrinciples/index.html)
- [GPU Gems 3: animated crowd rendering](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch02.html)
- [Quaternius CC0 assets](https://quaternius.itch.io/) and [KayKit animations](https://kaylousberg.itch.io/kaykit-animations)
