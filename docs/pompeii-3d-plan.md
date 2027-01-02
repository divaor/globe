# Pompeii in 3D: the phase plan

Visit a city of the past as it was at its peak, fly over it and walk its streets, compare it with its ruins today,
and see how people lived there: the colour that is gone, the houses that are no longer standing, the clothes, the
farming. The first city is Pompeii in AD 79. It opens from Pompeii's card in Cities of the past ("Walk through it in
3D") or by searching "Pompeii in 3D".

This document covers every phase, the ones that shipped and the ones still planned, with what each covers, the
decisions behind it and the questions still open. It was written on 2026-12-20, after v0.86.0. The same day Diego
set a new direction, a photoreal look like that of the 1519 Tenochtitlan project. [The photoreal look](#the-photoreal-look)
records that decision, the look target built in Blender and the four phases (Look 1 to Look 4) that bring it into
the app before Phase 3.

## At a glance

| Phase | What it covers | Status | Shipped in |
|---|---|---|---|
| 0. Prototype | One crossroads in detail, AD 79 and today, the real Sun, people walking, How sure | Shipped | v0.82.0, fixes in v0.82.1 |
| 1. The whole city from the air | Every block, the wall and gates, the landmarks in simple form, a card for every building | Shipped | v0.83.0 |
| 2. Street level | Street life, the landmarks in detail, houses to walk into | Shipped in two parts; a few items carried over | v0.84.0 and v0.85.0 |
| Facade detail and street life | Eaves, doors, shutters, balconies, the crossroads' paving stone by stone, awnings, goods, carts; built for the look target | Shipped | v0.87.0 |
| Look 1. The new renderer | three.js's WebGPU renderer with its WebGL 2 fallback, two quality tiers, the light and colour of the look target | On the website; the browser checks still to run | After v0.87.0, no version yet |
| Look 2. Real materials | Scanned CC0 textures, weathering and wear, the ruins too | On the website (PR #137) | After v0.87.0, no version yet |
| Look 3. Light and air | Sky light and bounced light, clouds, haze, sunbeams, an eye that adapts indoors | On the website (PR #138); 60 fps on Diego's phone | After v0.87.0, no version yet |
| Look 4. Trees and the far town | The grown trees near and far, the fields and Vesuvius, small things left out from the air | On the website (PR #139); 55 to 60 fps on Diego's phone, 24 to 44 in the forum | After v0.87.0, no version yet |
| 3. People and their day | Better-looking people (now MakeHuman's CC0 bodies) with daily plans, animals, carts, sound, follow a person | In four steps, all on the website: the people (PR #140), their day (PR #142), the animals and carts (PR #143), following someone and the sound (PR #146) | After v0.87.0, no version yet |
| 4. Countryside and farming | Vineyards, olive groves, gardens, farm villas, the river port, the farming year | In four steps, all on the website: the shore, the river and the harbour (PR #148), the fields (PR #149), the villas and tombs (PR #153), people at work and the farming year (PR #155) | After v0.87.0 |
| 5. Tours and finishing | Guided tours, a quiz, How sure polished, smaller phone apps | In two steps, both on the website: the tours and the smaller apps (PR #157), the quiz, How sure are we? and mending (PR #159) | After v0.91.0 |
| 6. The second city | Ostia, Rome's port, around AD 200: apartment blocks, warehouses, the river and the shore | Four steps, the first three on the website: the ground plan with the river and the coast (PR #160), the buildings (PR #161), streets, shops, rooms and walking (PR #165); the fourth, people, ships, carts, lamps and sound, is built | |
| 7. A third city | Tenochtitlan in 1519: an island city of canals, gardens and temples | Checked on 2027-01-01, nothing built; waiting for Diego's decisions | |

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
| Look | **Stylised but accurate**, a "museum model come to life". Replaced on 2026-12-20 by [the photoreal look](#the-photoreal-look). | Accurate in shape and colour, not photorealistic. It runs on phones, ages well and keeps imagined detail visibly apart from evidence. |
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
  sized to the phone. Since the photoreal look they hold for each of its two tiers (see
  [Limits and where they stand](#limits-and-where-they-stand)).

## Decisions made while building

- **OpenStreetMap is the plan.** OpenStreetMap maps the ruins wall by wall, with the archaeological addresses, so it
  replaced the mapping project's plans as the source (ODbL; everything derived from it is under the ODbL too).
  Where it maps nothing (the third of the town still buried, unmapped plots), the rules fill in and mark it imagined.
- **The day is in mid-October AD 79**, not 24 August. A charcoal note found in 2018 suggests the eruption came in the
  autumn. The Sun is placed by astronomy-engine for that day, with a clock in modern and Roman hours.
- **The people are built in code.** The design suggested CC0 character packs (Quaternius, KayKit). The figures are
  instead simple shapes made in code, drawn all at once (one instanced mesh per time) and walked by the shader.
  Phase 3 replaced them with MakeHuman's CC0 bodies (see [its first step](#step-1-the-people-built)); the simple
  figures are gone.
- **The town comes in tiles, each with its own origin** (v0.83.0), so the far side stays steady on a phone's graphics.
- **The crossroads keeps its own detailed model** inside the town (v0.83.0). Since v0.85.0 the town leaves the
  Stabian Baths, which lie wholly inside the crossroads, to that model, instead of drawing them twice.
- **The house insides are a file of their own**, loaded once the town is on the screen (v0.85.0), so the first view
  isn't slowed down.
- **Phase 2 was split into two releases**: the street level and the first landmarks (v0.84.0), then the houses and
  more landmarks (v0.85.0).
- **Every release ships in all five languages** (English, Spanish, Portuguese, French, German), instead of leaving
  translations for Phase 5.

## The photoreal look

### The decision

On 2026-12-20 Diego asked for "a very photorealistic setting with much more detail for the 3d past cities including
pompeii", with the look and feel of a reconstruction of Tenochtitlan in 1519 (cdmx-eagle, a public repository). Two
questions settled how:

| Question | Decision |
|---|---|
| Phones | **Two tiers.** Desktops get the full look. Phones get the same textures and baked light, without the expensive screen effects. |
| First step | **A look target in Blender first:** the town exactly as the generator builds it, rendered in Cycles with real materials, to agree on the look before the app changes. The CC0 textures and skies from Poly Haven, about 140 MB, stay in `.cache/`, out of the repository. |

What changes and what stays:

- **Replaced:** the stylised look ([Decisions made at the start](#decisions-made-at-the-start)) and the people built
  in code.
- **Still holds:** accurate before beautiful, How sure are we?, built from rules, three.js loaded only when the view
  opens, every release in five languages, and the phone limits, now for each tier.
- **A new risk to the teaching:** a photoreal picture looks certain even where it is imagined, and the stylised look
  was chosen partly to keep that visible. How sure are we? now carries that alone (question 16).

### What Tenochtitlan does, and what Pompeii takes from it

| | Tenochtitlan 1519 | Pompeii, as planned |
|---|---|---|
| Engine | Its own WebGPU engine, about 280 modules; desktop Chrome only | three.js's WebGPU renderer, which falls back to WebGL 2 by itself: desktops, phones and the apps |
| Light | Sky and bounced light worked out on the graphics card, for two settings of the Sun (low and high) | The Sun moves with the time slider, so the sky light is baked into the town and the bounced light is worked out on screen (desktops) or estimated (phones) |
| Textures | CC0 scans | CC0 scans from Poly Haven, as ordinary pictures (Look 2) |
| People | MakeHuman's CC0 bodies on its game rig | The same data, copied from that repository (Phase 3) |
| Download | About 305 MB before the first view | Under about 30 MB to the first view on both tiers; desktops stream more afterwards |
| Method | Studies in Blender before code | The same: the look target below |

### The look target in Blender

Six rounds, each one judged by Diego from full renders before the next:

| Round | What it added | In the app too? |
|---|---|---|
| Light and materials | The Sun of 15 October AD 79, a clear sky, haze in the streets and over the plain, AgX colour; plaster with weathering and splashed street dirt, tiles, basalt paving with ruts; fields on the Roman land grid and about 35,000 trees | No |
| Facade detail | Eaves with rafters and roof-edge tiles, wooden doors, shop shutters, sills, window shutters and bars, balconies, painted notices; the crossroads' paving as about 4,500 separate stones | Yes, in the generator |
| Street life | 31 awnings, goods on tables and in baskets, jars on the bar counters, two carts; 156 townspeople from 20 MakeHuman bodies in Roman dress | The awnings, goods and carts |
| Refining | Garden trees and shrubs grown by script; cracks and waviness in the plaster; chips in the pavements; 32 bodies; the camera's finish (bloom, a slight colour fringe, vignette, a warm grade) | No |
| Sky and air | Cumulus 2 to 3 km up with their shadows on the plain and Vesuvius; the Sun's disc; dust thicker near the ground; a view into the Sun at 8:45 | No |
| The gaps | A third of the paving cells merged into longer stones; plaster knocked off low on the walls and at corners, showing the rubble; slightly uneven walls; the countryside's trees grown like the gardens'; whiter clouds | The paving |

**Tried and dropped:** smoke from the bakeries (it spread over the roofs as a veil; `--smoke` brings it back), sun
rays added after rendering (rings and a grey veil), and the walls' unevenness on the roofs (the tiles shaded in
swirls).

**Still short, and carried into the phases:** seen low, the paving still looks a little like a honeycomb; from the
air the countryside's trees read as dark specks; the clothes are fitted shells, stiff up close; faces are dark at
street distance; light through gaps shows only as a glow in the haze, not as separate beams; there are no animals.

**The five views** are the reference every Look release is checked against, side by side with the app from the same
camera (Look 1 adds the bookmarks). `scene.py` defines them in `VIEWS`; copies at 1280 × 720 are in
`docs/pompeii-3d/`. A sixth, `sunward` (down Via Stabiana into the morning Sun, for the paving's glare), came with
Look 1; it has no copy there.

| View | Where and when |
|---|---|
| [`street`](pompeii-3d/look-street.jpg) | Via dell'Abbondanza at eye height, west of the crossing, looking east; 9:45 |
| [`backlit`](pompeii-3d/look-backlit.jpg) | Via Stabiana at eye height, north of the crossing, looking south-east into the Sun; 8:45 |
| [`stabiana`](pompeii-3d/look-stabiana.jpg) | Via Stabiana at eye height, south of the crossing, looking north-west; 16:00 |
| [`rooftops`](pompeii-3d/look-rooftops.jpg) | Over the crossroads at 24 m, looking north-west toward Vesuvius; 16:00 |
| [`aerial`](pompeii-3d/look-aerial.jpg) | The whole town from 520 m up, Vesuvius behind; 9:45 |

![Via Stabiana into the morning Sun, from the look target](pompeii-3d/look-backlit.jpg)

**Rendering it again.** It needs Blender 5.2 and an NVIDIA graphics card (OptiX), the textures fetched once, and
MakeHuman's data copied from the Tenochtitlan repository's `art/mh` into `.cache/lookdev/mh`:

```
node scripts/data/city3d/lookdev/polyhaven.mjs
blender --background --factory-startup --python scripts/data/city3d/lookdev/scene.py -- --views street,backlit --samples 256 --save
```

`--fast` renders at half size in 10 to 20 seconds a view; full size takes 3 to 4 minutes a view on an RTX 4070 SUPER.
`--nopeople`, `--noplants`, `--noclouds` and `--nopost` leave parts out; `--border` renders a crop.

### The two tiers

| | Desktops: the full look | Phones and the apps: the light look |
|---|---|---|
| Chosen when | WebGPU and a desktop graphics card | Everything else; a switch in the viewer overrides it |
| Textures | 512 px first, then 1024 px on a computer, streamed after the first view | The same: the size goes by the device (phones and tablets 512 px), not by the tier |
| Sun shadows | Cascades over the whole view, with soft edges | One map around the camera, as now |
| Sky light | Baked into the town | Baked into the town |
| Bounced light and contact shadows | Worked out on screen (three's SSGI and GTAO) | Estimated from the sunlit ground |
| Air | Haze thicker near the ground and glowing toward the Sun, clouds with their shadows, sunbeams | The same haze, clouds painted on the sky |
| Finish | AgX, temporal anti-aliasing, bloom, a slight colour fringe, vignette, grade | AgX, FXAA or temporal upscaling, vignette, grade |
| Frame rate | 60 fps at 1440p on a mid-range desktop card (to be confirmed in Look 1) | 30 fps on a mid-range phone |

### Before Look 1: v0.87.0

The facade detail and street life were built in the generator for the look target, so today's renderer already
draws them. They ship on their own as v0.87.0, before Look 1 starts (question 13): about 500,000 more vertices in the
town and about 20 MB to the first view instead of 15. They are not yet checked on a phone.

### Look 1: The new renderer (on the website since 2026-12-21)

**What it covers.**

- **three.js's WebGPU renderer** (`three/webgpu`, in the three.js the app already uses, r187). It draws with WebGPU
  where the device has it and with WebGL 2 elsewhere, so one code serves both tiers.
- **The materials in TSL,** three's shader language for that renderer, with physically based shading. The colour
  rules, How sure, the epochs and the data of each vertex stay as they are. Today they are GLSL patched into Lambert
  materials (`onBeforeCompile`), which the new renderer can't use; the people's and the sky's shaders move too.
- **The look target's light and colour:** AgX, an exposure for each hour, a physical sky with the Sun's disc (three's
  `SkyMesh`), haze thicker near the ground.
- **Shadows over the whole view** on desktops (cascaded maps, `CSMShadowNode`) and contact shadows (`GTAONode`).
- **The tiers,** chosen by the device, with a switch in the viewer.
- **Bookmarks for the five views,** by a parameter in the address, so the app and the look target can be put side by
  side.
- **Unchanged:** Compare's split, How sure, Fly and Walk, the cards, the labels and Go to.

**How.**

- First a short test, before anything is moved (done 2026-12-20): `scripts/test/renderer/` draws the whole town and
  the crossroads in both renderers and times a walk down Via dell'Abbondanza (the Sun's shadows drawn every frame, as
  the viewer does when people are about) and a flight round the town. On Diego's phone (Adreno 840, Opera, drawn at a
  pixel ratio of 1.5) every setup held the screen's 60 fps on both paths, the new renderer on WebGL 2 included, with
  a physically based stand-in for the materials and AgX. Today's renderer with the app's own materials dropped to 49
  at street level once, from a single long frame. What the new renderer costs is time on the processor: for each
  frame, 4.2 and 5.4 ms (street, town) against today's 2.7 and 4.0 with the same plain colours, and 7.3 and 10.3 ms
  physically based. The shaders took 3.5 s to get ready, against 1.5 s. So the light tier moves to the new renderer
  too (question 18). That phone is a fast one: a mid-range phone, about half as fast on the processor, would spend
  about 20 ms a frame over the town, still inside 30 fps, so Look 4's phone pass checks one too. Fewer draw calls
  (311 over the town) are the first thing to cut if it falls short. On WebGPU, run inside the Claude app's Android
  web view, the same phone also held 60 fps on both paths, with less time on the processor than WebGL 2 (5.7 and
  5.9 ms) and the shaders ready sooner (2.0 s): a phone with WebGPU can take it, and an Android web view offers it.
- Then the port, checked against today's pictures and the look target. Begun 2026-12-20, behind a switch (today's
  renderer stays the default; `?r3d=next` in the address, or `city3d.renderer` = `next` in local storage, takes the
  new one, on WebGPU where the device has it; `gl2` forces WebGL 2). The colour rules of all 33 materials, with
  today's versions of six of them, were ported to TSL by three.js's own transpiler (`src/city3d/colours.ts`, edited
  by hand from now on); the people's walk and the sky have TSL versions too. Still on Lambert shading, the new
  renderer draws the same pictures as today's, on WebGPU and on WebGL 2, with Compare, How sure, the people and the
  houses' insides. WebGPU allows eight vertex buffers, so the people's part and pivot share one.
- Then the look target's light and colour, in the new renderer only (2026-12-20, `src/city3d/look.ts`):
  - **Physically based shading:** a roughness for each material (marble and bronze smooth, bronze a metal); How sure
    makes everything matte.
  - **Blender's AgX** with its "Medium High Contrast" look, as three's custom tone mapping: three's AgX structure with
    a curve fitted to Blender's (measured with OpenColorIO in Blender 5.2). Greys land within 0.02 of Blender's
    display values; colours differ by 0.02 at the median and 0.17 at worst (strong reds come out a little paler).
  - **The look target's units and exposure:** the Sun's strength and the sky's share by the Sun's height, and an
    exposure for each hour from the light on level ground, as `scene.py` works them out.
  - **The sky:** three's `SkyMesh` (Preetham's daylight, drifting clouds, the Sun's disc). The light it casts is the
    same sky, worked out in the viewer into a small environment map each time the hour changes.
  - **The haze** as the look target's two volumes: thin over the whole plain, and the streets' air in a box 420 m
    across and 26 m high, kept round the camera; brighter towards the Sun.
  - **Stand-ins until Look 3** (which replaced them), set against the renders: how much sky a point sees comes from its height (85% at
    street level), the sky's light is paler and warmer than the sky (it stands in for the light thrown back by sunlit
    walls), and the dome is paler than Preetham's (it stands in for the haze in front of it).
  - **Bookmarks:** `?c3dview=street`, `backlit`, `stabiana`, `rooftops` or `aerial` puts the camera, the hour and the
    exposure of a look-target view.
  - **Against the target** (a sheet of all five, today's renderer, the new one and the target, is in
    `.cache/lookdev/renders/look1-light-vs-target.jpg`): in the street views the sunlit walls and the shade are within
    a few levels of the renders, and from the air the roofs are the same colour. The land is paler and flat (fields
    and trees are Look 2 and Look 4), the shade is flatter (no contact shadows or bounced light yet), and the haze
    towards the Sun is whiter than the target's warm glow.
  - **Fixed along the way:** the land and the sea are node materials, and the haze's values go to every material once
    a frame. three refreshes a plain material's values only when the material changes, so the land kept the first
    frame's haze. The old fog isn't set in the new renderer.
  - **Checked:** the type check and the build pass; Compare, How sure (its colours are a little softer under AgX than
    the legend's dots), the ruins today and the WebGL 2 path draw with no errors; today's renderer is unchanged.
- Then the shade, on the full tier (2026-12-20, `src/city3d/shade.ts`):
  - **The tiers, at first:** the full one on devices with a fine pointer and a screen at least 600 px across, the light
    one on phones and tablets; `?r3dtier=full|light` (or `city3d.tier` in local storage) overrides it. The light tier
    keeps the single shadow map round the point looked at and no contact shadows. Since the walking fix, chosen by the
    device's frames (below, question 21).
  - **The Sun's shadows over the whole view:** four cascades (three's `CSMShadowNode`), 2048 px each, from the eye to
    four times the distance looked at (1.5 to 8 km), each a few times deeper than the one before; the first ends at
    a third of that distance (12 m at least, so about 18 m on foot). Each cascade's offset along the surface is one and
    a half of its texels. They are drawn again only when the camera, the hour or the people move.
  - **Contact shadows** on the sky's light (three's `GTAONode`, at half the screen's size, 2.5 m round each point,
    smoothed by three's `DenoiseNode`), where walls meet the ground, under the eaves, in doorways and round the goods.
    They multiply the height stand-in, not the Sun's light, which has its own shadows. Drawn through a
    `RenderPipeline`; Compare's split draws straight, with the cascades but without contact shadows.
  - **Indoors:** the inner faces of walls, the floors and the frescoes see a third of the sky low down and about half
    higher up, instead of the street's 85%. The open shops now read dark inside, close to the renders'. Courtyards'
    walls are inner faces too and come out a little dark, until Look 3.
  - **Against the target** (`.cache/lookdev/renders/look1-shade-vs-target.jpg`: the last step, this one and the
    target): the far ends of the streets are in shadow now (the single map reached only about 45 m on foot), the
    shops and the shaded pavements are within a few levels of the renders, and the roofs and courtyards from above
    have crisp shadows. Still flatter than the renders: no light thrown back from the sunlit walls, and the contact
    shadows are fainter than Cycles'. The soft dark patches on the roofs are the roof's colour rule (its weathering
    noise), not shade; Look 2's tiles replace it.
  - **Checked:** the type check and the build pass; on WebGPU and on WebGL 2 the five bookmarks, Compare, How sure,
    the ruins today and Walk draw with no errors; the light tier and today's renderer are unchanged. Not checked:
    speed. Drawing four cascades whenever the camera moves costs most when walking; if a desktop falls short, the far
    cascades can be drawn every few frames.
- **The glow round the Sun and the camera finish** (`look.ts`, `shade.ts`, `scenery.ts`):
  - **The haze's light towards the Sun:** the air of the streets and the haze over the plain now scatter the Sun's
    light as the target's two volumes do (the same boxes, their Henyey–Greenstein forward scattering, 0.75 and 0.6),
    on the town and on the sky's dome alike, in a warm tint fitted to the renders. The haze's share is held at 0.8 of
    the target's, so that the sky away from the Sun keeps its blue; the air's at 0.3, because this light takes no
    account of shadows (the target's does) and in a street's shade the near walls washed out. Look 3's sunbeams bring
    the shadows in.
  - **The sky's own haze round the Sun** is cut back on the dome only (`DOME`: less Mie haze, spread wider; the light
    keeps `SKY`): the sky model's own glow made the sky round the Sun a white flood, far brighter than the target's.
  - **Glow and halo** (desktops only, in the shade pipeline): as the target's compositor, on the light after the
    exposure and spreading only what is over the threshold. A glow from what will show as white (1.2, held at 40),
    and a wide halo from the Sun's disc alone (25). Three's bloom on its own would spread all of a bright pixel.
  - **The lens's colour fringe** (desktops): red and blue drawn a quarter of a percent apart towards the edges.
  - **The grade and the vignette** (both tiers and Compare, in the tone mapping): the target's slope, offset and power
    (a touch warmer), and its darkening towards the corners (to 78%, fitted to its blur within 2.4%).
  - **Against the target** (`.cache/lookdev/renders/look1-finish-vs-target.jpg`): the street against the Sun now has
    the disc with its halo, the warm haze down the street and a warm sky round the Sun, close to the render; the
    other views change little (the grade and the vignette are slight). Still behind: the sky away from the Sun is
    greyer than the render's, the near walls in the shade are a little hazier, and the far haze on Vesuvius over the
    rooftops is a flat beige (the plain's trees and fields come in Look 4).
  - **Checked:** the type check and the build pass; Compare, How sure, the light tier and WebGL 2 draw with no
    errors. On WebGL 2 the browser pane's screenshots came out as a magnified corner of the view while the canvas
    held the whole picture (read back from it), so the pane's capture, not the view. Not checked: speed.
- **The new renderer is the default** (2026-12-20): three's `WebGPURenderer` draws the city on WebGPU where the
  device offers it, else on WebGL 2; `?r3d=gl2` (or `city3d.renderer` = `gl2` in local storage) keeps it on WebGL 2,
  to check that path. Today's `WebGLRenderer`, the GLSL colour rules and their Lambert materials, the GLSL sky and the
  people's GLSL walk are gone, and with them the old two-colour light and fog: every device gets the photoreal light,
  the phones' tier without the shade pipeline. The smoke test (section 92) checks that three's renderer draws it.
  The renderer test page (`scripts/test/renderer/`) compared the two renderers and no longer builds; the speed check
  below replaces it. Checked in the production build: with no switch the view opens on WebGPU (full tier on a
  desktop, light at phone size), and `?r3d=gl2` on WebGL 2; AD 79, Today, Compare, How sure and Walk, with the people
  walking, draw with no errors.
- The speed check's readout (2026-12-20): `?c3dfps=1` in the address (or `city3d.fps` = `1` in local storage) shows,
  under the bar, the frames a second, the middle and the slowest 5% of the times between frames (33 ms or less holds
  30 fps), the backend (webgpu or webgl2) and the tier, written once a second from the real frame times. Nothing is
  shown or measured without it.
- The speed check on Diego's phone (2026-12-20, Adreno 840, the production build over the local network, so WebGL 2
  and the light tier: plain http offers no WebGPU): walking the crossroads 57 to 80 fps, the slowest 5% of frames 17.3
  to 19.5 ms; flying over the town 65 fps, 16.9 ms. It holds the screen's rate with room to spare. WebGPU on the same
  phone held 60 fps in the renderer test (question 18).
- The full tier on the same phone (WebGPU, `?r3dtier=full`): flying over the town 52 fps (slowest 5% 25.6 ms);
  walking, standing still 30 fps (33.7 ms), moving 12 to 16 fps (83 to 122 ms). So phones keep the light tier
  (settled). The cost of moving was taken at first for the shadow cascades; it was the ray tests (next).
- **Walking, fixed** (2026-12-20, `src/city3d/rays.ts`): the slowdown while moving was the processor, on both tiers.
  Each frame on foot asks what is underfoot and what is ahead at knee height, and three tests a ray against every
  triangle of each mesh whose box it crosses: the town's meshes are a tile (200 m) of one material each, so that was
  150,000 triangles for the ground and 470,000 for the walls, 15 and 37 ms a frame on a desktop (an RTX 4070 SUPER
  machine), two or three times that on the phone. Each mesh's triangles are now sorted once into squares of 4 m (a
  triangle only into the squares it crosses), a mesh or two a frame round the walker, ahead of time; a ray tests only
  the squares it passes, nearest first, and stops at the first hit: 0.2 and 0.1 ms. On 2,200 test rays (the ground,
  walls at knee height, taps from the eye) the hits are exactly three's. A long ray (a tap) through a mesh not sorted
  yet is tested as three does, so the first tap from the air does not sort half the town.
- **The far cascades** (`shade.ts`): three's cascades took their depth from the Sun's own shadow camera (500 m), and a
  far slice of the view reaches up into the sky, so from 400 m above its top the light never got down to the town:
  the two far cascades drew nothing, and on foot the shadows stopped at about 80 m. Each cascade now reaches through
  its whole slice. The three after the first hold still until their slice drifts by a tenth of its width (their maps
  are drawn 20% wider to keep it in them), and are drawn again then, when the hour changes, and every 4, 8 and 16
  frames for the people's shadows (never two on one frame; since Phase 3 only the second one, every 4 frames); the first follows the camera every frame, as before.
  Walking 64 frames: the cascades drawn 64, 16, 8 and 4 times (turning as well: 64, 23, 15, 11). On the desktop, all
  four drawn every frame 17 to 20 ms a frame, held 12 to 15 ms; the pictures held and drawn afresh are the same.
- The same phone with this build (WebGPU over the local network, the readout, 9:45):

  | Tier | Walking the streets | Flying over the town | Compare, flying |
  |---|---|---|---|
  | Full | 59 to 65 fps, slowest 5% 18.5 to 24.0 ms | 57 to 67 fps, 24.0 to 27.4 ms | |
  | Light | 61 fps, 17.0 ms | 92 fps, 16.8 ms | 60 fps, 16.9 ms |

  Walking on the full tier went from 12 to 16 fps to about 60, and both tiers keep every frame well under 33 ms. So
  the light tier for phones is no longer forced by speed on a phone this fast; a mid-range phone is still to be tried
  (Look 4).
- A desktop (RTX 4070 SUPER, Chrome, WebGPU, the full tier) holds the screen's 60 fps, the slowest 5% of frames 16.8
  to 16.9 ms, walking the town and flying over it.
- **The tier by the frames** (question 21, `TierWatch` in `shade.ts`): a device starts on the tier measured on it in
  the last month, else on its guess (above). The view times its frames three seconds at a time once it has settled.
  On the full tier, two slow stretches in a row (the middle of the frames over 40 ms, under 25 fps, or the slowest 5%
  over 50 ms, under 20) drop it to the light tier, remembered for a month. On the light tier, two stretches at the
  screen's rate with room to spare (the slowest 5% within 18 ms, the middle within 17.5) try the full tier, kept and
  remembered if it holds up. Frames over a quarter of a second, and the first seconds after opening or changing,
  aren't counted. The change happens while the view is open: three builds a light's shadow into the materials once, so
  a new Sun, the same in all else, has them built again (a pause of a second or so while the shaders build).
  `?r3dtier` or `city3d.tier` still pins a tier. On the phone it moved to the full tier by itself and held 59 to
  60 fps walking (slowest 5% 16.8 to 17.8 ms). Merged with that (2026-12-21).
- **The streets facing the Sun** (2026-12-21): at 9:45 the Sun stands over Via Stabiana, and the whole street towards
  it was nearly white. Not the haze (without it the paving is the same) but the Sun's glare on the stones: all of them
  had one middling polish (roughness 0.55 and 0.6). They now have the look target's rules (now `street()` in
  `surface.ts`): matt, each stone its own, rough in the joints and in the dust by the kerbs, polished where feet and
  wheels wore them and most in the ruts, so only the wheel tracks flash. The worn strips' edges are soft, as the
  target's. A sixth view, `sunward`, in `scene.py` and in the app, checks it: four patches of the paving, from near to
  far, average 147, 183, 199 and 143 of 255 against the target's 153, 184, 199 and 143 (before: 180, 206, 222 and
  152). No measurable cost on a desktop. The forum's slabs are as bright facing the Sun as away from it: that is
  their pale stone, not glare.
- The viewer's code grows from about 157 KB to 262 KB gzipped (measured once today's renderer was dropped, with the
  shade and the finish; 355 KB while it carried both), still loaded only when the view opens.

**Done when** the five bookmarks match the look target's light, colour and shadows (the materials come in Look 2),
Diego's phone holds 30 fps at the crossroads and over the town, and the browser checks (`scripts/test/smoke.mjs`,
section 92) pass. The phone's speed is met and the views are close (what still differs, noted above, belongs to Looks 2
to 4); the browser checks have not run on the new renderer yet (they need Playwright, and no CI workflow runs them).

### Look 2: Real materials (on the website since 2026-12-20)

**What it covers.** Every surface of the town, in AD 79 and today, drawn from scans of real ones: plasters, rubble,
squared blocks, roof tiles, the basalt paving, the pavements' crushed tile, marble, wood, terracotta, linen, earth and
grass, with the look target's wear and weather.

**How it is built.**

- **Sixteen layers from twelve of Poly Haven's scans** (`scripts/data/city3d/textures.mjs`, about 25 seconds; it needs
  the downloads of `polyhaven.mjs`): `src/city3d/scans.json` lists them with their sizes in metres. Each scan is evened
  out, so that its light and dark average 1 and its slopes 0.
- **Pompeii's colours stay the app's:** the paint of `colours.ts` is multiplied by the scan's light and dark, so the
  colours are still an argued choice and not a photograph's.
- **Four surfaces are composed at Pompeii's measures** out of the scans' grain, because the scans are of modern ones:
  the rubble (opus incertum: mostly lava, some tuff and limestone, in wide mortar; the look target's scan was modern
  blockwork), the streets' polygonal blocks, the squared blocks in courses of 62 cm, and the roofs' flat and round
  tiles. A fifth layer holds the weather: rain streaks, cracks and scratched letters.
- **Ordinary JPEG pictures, not KTX2** (question 17): one strip of layers for the light and dark, one for the slopes and
  the roughness, read into two texture arrays, so one material still draws a whole tile of the town. No encoder to
  download and no decoder to ship. The price is graphics memory: by calculation about 45 MB for the 512 px set and
  180 MB for the 1024 px one.
- **No 2048 px set:** the scans cover about 2 m, so at 1024 px a dot is 2 mm, as fine as a screen's from 1.5 to 3 m.
- **The town's meshes didn't change** (question 19): `surface.ts` lays each surface out in metres in the shader, along
  the wall and up it, by the plan on the ground, and down each roof's slope.
- **Wear and weather** (`surface.ts`): rain streaks from the eaves, dirt splashed up from the street, cracks, words
  scratched at the height of the eye, plaster knocked off along the foot and now and then higher up, showing the rubble,
  polished wheel ruts, dust by the kerbs, soot and lichen on the roofs. **The ruins** are the same rubble with scraps of
  plaster, faded paint, mortar on the tops, grass and gravel.
- **Loading:** every device gets the 512 px set with the town (2.0 MB). Computers then load the 1024 px one (8.3 MB)
  after the houses' insides and swap it in with no new shaders. Without the pictures the town is drawn in plain paint.

**What was measured.**

- **Download:** the data to the first view is 18.7 MB, 2.0 MB more than before; with the houses' insides 21.8 MB, and
  30.1 MB on a computer with the larger set. The viewer's code is 267 KB gzipped (262 KB before).
- **Speed** (RTX 4070 SUPER, WebGPU, against the published version): at 2560 × 1440 no difference that can be measured
  (4 to 8 ms a frame, most of it the processor's). At 6400 × 3600, where the graphics card is the limit:

  | View | Full tier, before | Full tier, now | Light tier, before | Light tier, now |
  |---|---|---|---|---|
  | Street | 34.9 ms | 39.7 ms | 8.1 ms | 8.7 ms |
  | Via Stabiana | 29.3 ms | 31.5 ms | 6.5 ms | 7.4 ms |
  | Rooftops | 19.7 ms | 22.0 ms | 6.0 ms | 6.9 ms |

  So the scans cost 7 to 15% more on the graphics card. Diego's phone tried them together with Look 3 (below).
- **Checked** in the production build: the six views, the Forum, the Large Theatre, the amphitheatre, a house's rooms,
  Today, Compare and How sure on the full tier; the light tier on WebGL 2; and the light tier at phone size, which
  loads only the 512 px set. No errors.

**What still differs from the look target:** the sky's clouds and the haze over the rooftops and Vesuvius (Look 3), the
trees and the plain (Look 4), the people (Phase 3). The app's walls are more worn than the target's.

**Done when** the materials match the look target's, close up and in the five views, and the first view stays under
about 30 MB on both tiers. All are met; the phone was tried together with Look 3 (below).

### Look 3: Light and air (on the website since 2026-12-21)

**What it covers.** The light of the sky and the light thrown back by streets and walls, clouds with their shadows, air
that glows where the Sun gets through, and an eye that gets used to the dark of a house.

**How it is built.**

- **Both lights are worked out ahead of time, for both tiers** (`scripts/data/city3d/light.mjs`, about 3 minutes, no new
  package). The city's day is always the same one (15 October AD 79), so the Sun's path is known and its bounced light
  can be traced in full as well as the sky's. This replaces the plan's `SSGINode` on desktops and the estimate on
  phones: it knows what is off the screen, has no noise, costs only a look-up, and phones get the same light.
  - *The sky's share:* a byte for each vertex, in the normals' spare fourth one; for the ground, whose triangles are too
    large for that, a map of half a metre.
  - *The Sun's bounced light:* two bounces, on a grid of 1 m at two heights with the direction it comes from, one picture
    for each hour from 7 to 17, for AD 79 and for today. The app blends the two nearest hours.
- **In files of their own** (question 19): the town's meshes are not rebuilt. `light.mjs --check`, part of `check:data`,
  fails if the meshes change and the light isn't worked out again. Without the files the town gets an even light.
- **Clouds** (`src/city3d/clouds.ts`) on both tiers: the look target's rule for them (2.1 to 3.3 km up, clear towards the
  Sun), followed ray by ray into a picture of the sky, an eighth of it a frame, and averaged over the rounds. On
  desktops they drift; on phones they are drawn a few times for each hour and stand still. Their shadows cross the
  plain and Vesuvius on both.
- **Sunbeams** (`src/city3d/beams.ts`), full tier: the streets' dusty air lit only where the Sun reaches it, looked up at
  14 points a line of sight in a shadow map of its own, at half the picture's size. Our own instead of `GodraysNode`,
  which needs a light with a single shadow map; ours has four. The light tier and Compare keep a weaker glow without
  shadows.
- **The haze** takes the mean of the light all round it and not the horizon's, which had veiled the shade and the roofs.
- **The eye** (`adapt()` in `viewer.ts`): walking into a house, the picture brightens by up to nearly three stops, by the
  sky's light on the floor ahead. In the streets nothing changes.
- **The contact shadows** now cover only what stands close (0.8 m instead of 2.5), the rest being in the town's light.
- **Fixed along the way:** the bright line where ceilings meet walls. It was sunlight let in by the shadows' safety
  margin; the roofs now cast shadows from both sides.

**What was tuned by eye against the renders:** the bounced light is 1.7 times what the rays bring, and the sky's light is
paler, warmer and a tenth stronger than the clear sky's. So the light is right in where it falls and fitted in how
strong it is.

**What was measured.**

- **Download:** about 21.7 MB to the first view (18.7 before), 26.0 MB with the houses' insides and today's light, 34.3 MB
  on a computer with the larger scans. The new files are 11.2 MB in all, in the repository and in the apps; a visit
  loads only the hours it looks at. The viewer's code is 273 KB gzipped (267 KB before).
- **Speed** (RTX 4070 SUPER, WebGPU, 6400 × 3600, the lowest of several runs: others took up to 187 ms, probably
  because the card was short of memory with three towns open at once):

  | View | Full tier, Look 2 | Full tier, now | Light tier, Look 2 | Light tier, now |
  |---|---|---|---|---|
  | Street | 39.7 ms | 31.6 ms | 8.7 ms | 8.2 ms |
  | Via Stabiana | 31.5 ms | 25.4 ms | 7.4 ms | 6.6 ms |
  | Rooftops | 22.0 ms | 22.5 ms | 6.9 ms | 7.1 ms |

  The full tier is faster in the streets because its contact shadows look less far. On Diego's phone (2026-12-21, the website,
  WebGPU, full tier) it held 60 fps walking, flying and in Today: 95 of 100 frames took 16.8 to 17.4 ms.
- **Checked** in the production build: the six views on the full tier, WebGPU; two of them on WebGL 2; five on the light
  tier, and the light tier at phone size on WebGL 2; two houses' rooms, the Forum, Today, Compare, How sure, early and
  late hours and dragging the hour. The browser test (`smoke.mjs`) hasn't run here.

**What still differs from the look target:** walls in shade are a sixth to a half darker in most of the patches
measured (partly the app's stains and wear), the plain and Vesuvius are smooth and too green (Look 4), and the people (Phase 3).

**Done when** the backlit and street bookmarks match the look target's light and the phone still holds 30 fps. The light
is close, but for the walls above; the phone holds 60 fps.

**After the phone test** (2026-12-21), four fixes:

- **The way out of a house.** A tap walked straight at the ground and stopped at the first wall, so there was no way back
  to the street. Now a tap finds its way through the doors, on a map of where one can go (`scripts/data/city3d/walk.mjs`,
  `src/city3d/walkmap.ts`), and a button, "Back to the street", leads out whenever no street lies in front. About 50 of
  the 484 houses have doors on to a closed place; from those, and when the other time has a wall where the walker stands,
  the walker is put on the nearest street.
- **The ground that flickered in Today:** gardens and the bare ground of the ruins lay at exactly the same height (8,000
  m²). The materials now have an order (`ON_TOP` in `materials.ts`); the meshes are the same.
- **Grainy patches** where plaster is knocked off: a value that phones' graphics cards must work out before a condition was
  worked out inside it (`readWhere` in `surface.ts`).
- **Closed rooms** were nearly black: the eye now adapts to the room itself, and by up to 3.6 stops instead of 2.8.

### Look 4: Trees and the far town (on the website)

**What it brings.**

- **Grown trees and shrubs** instead of balls and cones: figs, laurels, olives, cypresses, stone pines, planes and
  evergreen oaks; box, myrtle and oleander. `src/city3d/grow.ts` grows them in the app by the look target's own rules
  (`plants.py`: a trunk, branches that fork, clusters of leaves cut out of a picture, a dark mass inside), so there is
  nothing to download but where they stand (`plants.bin`, 0.4 MB). The town's 957 simple trees keep their places.
- **Three versions of each** (`plants.ts`, `leaves.ts`): whole to about 39 m (1,800 to 4,000 triangles a tree),
  simplified to 130 m (400 to 530), and beyond that a picture on a card, taken in the app from the grown plant when the
  town opens, from two sides at four heights, with its directions, so that the card takes the Sun like the plant. The
  light tier changes over at 60% of those distances. The change was checked with every plant drawn both ways: the
  brightness differs by about 2%.
- **Light through the leaves**, and a light air that moves them.
- **The land round the town** (`scripts/data/city3d/land.mjs`, a map for each time over 4.8 km): in AD 79 vineyards,
  olive groves, grain, ploughed fields, orchards and the roads from the gates; today's smaller fields, greenhouses and
  the built-up edges. Today's buried third of the town has its umbrella pines and scrub. Beyond the map the fields go on
  up the lower slopes, and Vesuvius has gullies, woods and bare ash. Some 28,000 plants stand in each time, half of
  them outside the walls. The fields and their trees are imagined, by rule, and "How sure are we?" says so.
- **The far town:** pots, jars, shop counters, notices and baskets are left out beyond 220 to 380 m, where they are under
  about two pixels, from the shadows too: 67 of the 414 pieces from the air.

**Decided along the way.**

- **The far blocks are not merged and baked.** Diego's phone already holds 60 fps from the air, and it would have meant
  rebuilding the town (about 20 MB more history) for a second set of meshes and pictures to download. Leaving out the
  small things is enough: with the plants and the land in, the view from the air is a quarter faster than in Look 3.
- **Middle-distance plants cast their cards' shadows,** not their leaves': the same outline for two triangles.

**Measured** on Diego's computer, a frame with its shadows drawn anew, without any plants or thinning and with both:
aerial 65 and 49 ms, rooftops 53 and 55, street 73 and 69, inside the Large Palaestra's garden (the most plants there
are near the eye) 21 and 25. (The renderer's own time to send the drawings is nearly all of it, and the browser was in
the background: only the comparison counts.)

- **Download:** 1.2 MB more (`plants.bin` 0.4, the two maps 0.8), after the town is on the screen.
- **Building the plants** takes about 0.16 s on that computer, a kind at a time so that a phone doesn't stand still.

**Against "done when":** the rooftops and the aerial view are close to the look target (its roofs are a deeper orange),
and the land goes beyond it (the target's plain is plain grass).

**Diego's phone test** (2026-12-21, the full tier on WebGPU): "It's working great". 55 to 60 fps nearly everywhere; the
forum is the slowest place, 24 to 44 fps while walking, with single frames of over 100 ms. He asked for one addition:

- **Go to and Walk start where you are.** Go to, while walking, now puts you on foot at the place; pressing Walk from the
  air puts you on the ground nearest the middle of the view, not back at the crossroads. Fourteen places have a spot
  picked by hand (`stands` in `cities.ts`: before the temple, in the arena, in the baths' court); everywhere else the
  walking map finds the nearest free ground. For that `walk.mjs` also maps walled-in open ground which no street leads to,
  such as the amphitheatre's arena, in the same file (`walk.bin`, version 2). Back in the air, the view rises over where
  you walked to.
- **Roofs from below.** Standing in the roofed rooms showed the sky through the roof: tiles were drawn from above only.
  They now have boards on rafters underneath.

## Limits and where they stand

| Limit | Target | Now (v0.87.0) |
|---|---|---|
| First visit download | Under about 30 MB | About 20.3 MB: `city.bin` 12.1 MB, `city-in.bin` 3.2 MB, `crossroads.bin` 4.3 MB, the two JSON files 0.7 MB (14.8 MB in v0.86.0) |
| The 3D viewer's code | Loaded only when the view opens | About 157 KB gzipped, three.js included |
| Speed | 30 fps on a mid-range phone | Not measured on a real phone. Diego found Phase 1 "very smooth"; the phone checks of v0.84.0, v0.85.0 and v0.87.0 are still open. |
| Offline | Saved for offline use, like the map tiles | Partly: the files are kept by the app's data cache after the first visit, but there is no way to download them ahead. |
| Photoreal download (planned) | Under about 30 MB to the first view on both tiers; desktops then stream about 40 MB more | Not started |
| Photoreal speed (planned) | 30 fps on a mid-range phone; 60 fps at 1440p on a mid-range desktop card | Not started |

The apps carry the whole website with all of its data (`public/data`, 198 MB in all), so everything the 3D city
adds also adds to the apps' download from the stores.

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

**Carried over.** The old coastline was still the hand-drawn sketch from Phase 0, enough to see where one is but not
to measure. Phase 4, step 1 replaced it.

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
| A bakery | Bakeries with ovens and mills everywhere; in six a donkey turns the mill (Phase 3, step 3) |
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

## Phase 3: People and their day (in four steps)

**What it covers, step by step.**

| Step | What | Status |
|---|---|---|
| 1. The people | MakeHuman's CC0 bodies in clothes that hang like cloth, walking, standing, talking and working like people | On the website (PR #140) |
| 2. Their day | Where each one goes by the hour; shops that open and close; empty streets at night; children at play | On the website (PR #142) |
| 3. Animals and carts | Donkeys at the mills, mules, dogs; carts in the ruts | On the website (PR #143) |
| 4. Sound, and following someone | The street, the market, the fountains; a day with a baker, a fuller, a girl fetching water, a candidate | On the website (PR #146) |

### Step 1: The people (on the website since 2026-12-21)

**What it brings.** Diego's first remark about the 3D city was that "the people could look much better".

- **Sixteen kinds of people**, ten for AD 79 (a worker, a porter, a citizen, an old man, a man in the toga, a boy, a
  woman, a married woman in the stola, a woman with her mantle over her head, a girl) and six visitors of today. Bodies,
  faces and skins are MakeHuman's (CC0), shaped by age and build. Nobody is anyone real.
- **Clothes that hang.** `townsfolk.py` cuts and sews them as the real ones were and lets them fall by Blender's cloth
  simulation: a tunic is two rectangles sewn at the shoulders and sides, belted and pulled up a little over the belt; the
  mantle is one long piece laid over the head; the toga goes round the body and over the left shoulder with its rolled
  fold.
- **Each one different:** four skins under five tones, hair, cloth and dyes picked for each person, so one body stands
  for many. Undyed wool above all, then red, ochre, blue-green and purple-grey; narrow stripes down some tunics; borders on
  mantles.
- **They move like people.** `gait.ts` works out seven movements (walking, standing, looking, talking, listening, serving
  at a counter, taking a picture) from the turns of 22 bones, for each body's own proportions, with the old man's stoop
  and the short steps of a long gown. Feet stay put on the ground, and they step down from the pavement into the street.
- **What they do:** they walk the pavements, stop to look into shops, meet and talk; shopkeepers work at their counters;
  the forum, empty until now, has people crossing it and standing in groups. Today's visitors go round behind a guide,
  listen when the group stops, and take pictures.
- **Three versions of each** (`folk.ts`): within 7.5 m about 6,200 to 7,700 triangles with the drawn skin and the
  cloth's weave; to 24 m about 1,200 to 1,500; to 170 m, 220 to 345. The light tier changes over at 60% of those
  distances.

**Decided along the way.**

- **No animations downloaded** (question 20): the turns of the hip, knee and ankle through a step are well known from gait
  studies, and written as curves they fit every body.
- **The movements are kept in one picture** which the graphics card reads by itself, so hundreds of people cost the
  processor almost nothing.
- **A cloth's stripes, borders and sleeves are drawn by the shader** from where a point is on the flat cloth, not by the
  mesh, whose triangles would make their edges ragged.

**Measured** (desktop, full tier, WebGPU; 303 people in AD 79 and 111 visitors today):

- The files are 2.1 MB in all, loaded after the town.
- In the forum, with some 70 people in view, a frame takes about 520 drawing calls and 2.3 million triangles, against 475
  and 2.2 million with nobody drawn; at the crossroads about 690 against 630. The time for a frame, 11 to 16 ms, differs
  less between the two than between two tries.
- **People are left out of the far shadows** (`shade.ts`): in the two far cascades a person is a texel or two, yet the
  whole town was drawn into them again every 8 and 16 frames for the people's sake. That made the drawing calls 620 to
  650 in the forum, and some frames long ones.
- Not yet measured on a phone, where the forum was the slowest place before.

**Still short:** the hair is one solid shape; the hem of a long gown follows the legs rather than swinging; people can
walk through one another and through goods on the pavement.

**Mended after this step: each time with its own shadows.** One set of shadow maps serves AD 79 and today, and three
draws a shadow at most once a frame for each camera. So in Compare, today's half was drawn with AD 79's shadows, the
buildings' and the people's; and from the air, where the far shadows are drawn again only when the view moves, going from
AD 79 to Today kept AD 79's shadows on the ruins until it did. Now the viewer keeps track of whose shadows the maps hold
(`shadowsOf`) and has them drawn again when the other time is shown. Compare draws first the half whose shadows the maps
hold, then the other through a copy of the camera, with the maps drawn again for it: once a frame, not twice.

- **Checked:** on WebGPU (full and light tiers) and on WebGL 2, in the forum and from the air: each half of Compare has
  the shadows of its time alone and holds still from frame to frame, and going back to one time shows its own.
- **Measured** (desktop, the forum, Compare): on the full tier 715 drawing calls against 385, and 12 to 13 ms a frame
  against 10 to 11 (drawing the maps again for both halves would have been 955 calls); on the light tier 9 ms, as
  before. Not yet tried on a phone.

### Step 2: Their day (on the website since 2026-12-22)

**What it brings.** The time slider now runs from 4:00 to midnight, and the town lives by it.

- **Everyone has a day of their own** (`day.ts`): some 7,100 of the town's 11,000 people, those who are out and about,
  each with a home behind a real door, a trade and a timetable; the rest are taken to be indoors. Shopkeepers stand at
  their counters while their shop is open. Working men go to work at sunrise, eat at a bar about the fifth hour, stop in
  the eighth or ninth and go to the baths. Clients in the toga call at the great houses at dawn, then talk in the forum.
  Women fetch water, shop, go to the baths in the morning and visit in the afternoon. A teacher has his class under the
  forum's colonnade. Bakers' men are up at four; drinkers go home when the last bars close.
- **They really go there** (`streets.ts`): along the pavements of a network of all 16.7 km of streets, round the corners
  and over the road where they change sides, and in at the door. They step aside for one another, and for you.
- **The clock alone says where each one is**, so the slider can jump to any hour. The 300 nearest to you (230 on the light
  tier) have bodies; the clock goes on by itself, at the pace of a real one.
- **873 shops open and close** (`shops.ts`), each at its own time (`hours.mjs`): the boards come down one by one in the
  morning and go up before dark, bakeries first, bars last. The baskets of goods are out only by day.
- **Children play** in the quiet lanes, most of them after the heat of the day: nuts, stacked three and one; a ball game
  for three; and chasing one another. Three new movements in `gait.ts`: running, squatting, throwing and catching.
- **A real night** (`night.ts`). The stars and planets stand where they stood on 15 October AD 79, turned about the pole
  hour by hour. The Moon was a crescent, 15% lit, that set at 19:53, so the night is dark. 194 oil lamps burn in the bars,
  at the bakers' before dawn, by the baths, the brothels, the neighbourhood shrines and the great houses' doors; their
  light is traced through the town's walls like the Sun's (`light.mjs --lamps`) and fades as the bars close.
- **A line under the time** says what the town is doing ("Dark: only the bars are still open"), in five languages.
- **Today**, visitors come and go with the site's opening hours, 9:00 to 17:00 from 15 October; then the ruins are empty.

**What it rests on.**

- Martial (Epigrams 4.8) tells off the Roman day hour by hour: calls on patrons in the first two, lawyers in the third,
  work to the end of the fifth, rest in the sixth, an end to work in the seventh, the baths in the eighth, dinner in the
  ninth. He also has the bakers selling boys their breakfast before dawn (14.223).
- The rules of the baths at Vipasca, a mining town in Portugal (CIL II 5181): women in the morning, men from the eighth hour
  into the night. (From memory: still to be checked against the text before a card says it.) In the Forum
  Baths well over 1,000 lamps were found, more than 500 of them by one entrance.
- Juvenal (3.302-304): at night every shop is shut and chained. In Pompeii itself, a painted notice from "all the late
  drinkers" backs a man for office.
- The frieze from the house of Julia Felix, which probably shows Pompeii's forum: people reading a notice, buying and
  selling, and a schoolboy being punished.
- Imagined within that: who does what exactly when, every shop's own minutes, and where each lamp hung.

**Mended on the way.**

- **Every one of the town's shops had a wall across its front that could be seen only from inside.** It kept the street's
  light out of the shop, and whoever had walked in could not see out. The same in 100 or so shops at the edge of a garden,
  whose wall ran across the opening; those rooms are now taken out of the garden, with a floor of their own. 17 shops
  really are walled in by a neighbour's outline: nobody goes to those. The light, the walking map and the plants were
  worked out again; the town's file is as large as before (11.8 MB).
- **The grade's lift of the shadows** is a fixed amount of light, which the night's exposure turned into a brown veil: it
  now goes as the eye opens further than for the darkest room by day.

**Checked.** `scripts/test/day.mjs` (in `check:data`) tries the day on the town's own files: 14 checks, among them that 482
km of people's ways keep to open ground (0.5% do not), that nobody has to run to be on time, that no two stand in the same
place at once, and that the stars turn about the pole. In the page: WebGPU on both tiers and WebGL 2, by day, at dusk and
at night; Compare and How sure; a phone's size. Seven minutes of the crowd run fast: nobody jumped or got stuck. The browser
test's new check (the town by the hour) and the changed one (the people) were run by hand (no Playwright here).

**Measured** (desktop): 669 drawing calls at the crossroads at 9:45 and 503 in the forum on the full tier (about 690 and 520
before), 12 to 14 ms a frame; on the light tier 306 and 229, 7 to 8 ms; the crowd's own work 0.2 to 0.3 ms. At night fewer.
New downloads: four pictures of the lamps' light, 120 KB in all, and the stars (250 KB, which Tonight's sky uses too), both
only at dusk; the plan file is 100 KB larger. Not yet tried on a phone.

**Still short:** you can walk through a shop's boards; the shops' awnings and big jars stay out at night; nobody carries a
lantern; about 85 corner shops' back rooms overlap a neighbour's, which shows only from inside; and the steps' leftovers of
step 1.

### Step 3: Animals and carts (on the website since 2026-12-22)

**What it brings.**

- **Carts in the ruts.** 245 a day, each behind a pair of yoked mules, with its carter on the front board or walking at the
  mules' heads, loaded with wine jars, sacks, baskets or timber. Their wheels are 1.44 m apart and pass on both sides of the
  middle stepping stone. They come down from the five country gates to the harbour side till noon and go back up in the
  afternoon, and some pull over before a shop for a few minutes.
- **Pack animals:** some 290 a day, donkeys and mules led by the halter, with baskets, jars or sacks; before sunrise they
  carry the bread from the bakeries.
- **Mills that turn:** in six bakeries, four of them near the crossroads, a blindfolded donkey and a man push the upper stone
  round from before dawn till early afternoon.
- **Dogs:** 46 about the streets, each round its own corners, asleep at noon; and 11 guard dogs on a chain inside the doors of
  the great houses, up on their feet when you come near.
- **The wine cart** by the tavern on Via di Mercurio whose painting showed one, its mules resting unyoked.
- **They mind you, and each other.** A cart stops for you if you stand in its way, and those behind it stop too; people on foot
  wait at the kerb for it to pass.
- **A card for each:** tap a cart, a mill, a loaded animal or a dog.
- **Today** has none: the last stray of the ruins died in January 2024.

**How it is made.**

- `beasts.py` builds the bodies in Blender from their bones out: some 60 rounded volumes for the ribs, muscles and joints that
  run into each other, measured from the living animal, with their straps laid on the skin. Nothing is downloaded. Donkeys,
  mules, two kinds of dog, the cart and the mill's upper stone come in three versions, near to far, in one file (1.06 MB).
- `beast-gait.ts` works out how they walk: each foot is given its place on the ground, and the leg above it is found from its
  bones' lengths, so feet do not slide, not even on the ring round a mill, 1.05 m from its middle.
- `beast-day.ts` times every trip so that nobody meets anybody head on: it tries a time, sees who would be in the way, and
  pulls out round them or sets off earlier or later (about half a second's work, done a little at a time).

**What it rests on.**

- Ruts mostly 1.2 to 1.5 m apart (4 to 5 Roman feet), 316 stepping stones of about 90 by 65 cm, a forum closed to traffic
  and driving on the right: [Poehler's *The Traffic Systems of Pompeii*, as reviewed in the AJA](https://ajaonline.org/?p=4839).
- Via dell'Abbondanza closed to carts from the crossroads towards the forum: it lies 0.4 m higher than Via Stabiana there
  ([Dobbins](https://pompeiiperspectives.org/index.php/prof-john-j-dobbins/page-2)).
- Animals that worked blindfolded, in rings cut into the basalt, a man at the same mill:
  [the archaeological park, on the bakery dug in 2023](https://pompeiisites.org/en/?p=50244).
- 60 to 85 cm between mill and wall, and animals 1.40 to 1.50 m high, in the bakery of the Chaste Lovers
  ([Nuviala](https://journals.openedition.org/cefr/1245)). Whether they turned the mills or carried its goods is debated: the
  earlier study took them for [pack animals, four donkeys and a mule](https://sciencepress.mnhn.fr/en/periodiques/anthropozoologica/31/l-organisation-d-une-ecurie-pompei).
- The wine cart with its mules unyoked: [the tavern VI.10.1](https://pompeii.pictures/R6/6%2010%2001%20p2.htm). The dog that died on
  its chain in 1874's dig: [the house of Vesonius Primus](https://pompeiiinpictures.com/pompeiiinpictures/R6/6%2014%2020.htm).
  [Argo](https://en.wikipedia.org/wiki/Argo_(dog)), the last stray.
- Imagined within that: how many carts, which way they went at what hour (one direction in the morning, the other in the
  afternoon, stands in for Pompeii's one-way streets), what each carried, and the dogs.

**Mended on the way.**

- **The stepping stones stood off the street's middle where it bends** near a crossing, by up to a metre at the crossroads
  itself: they now follow the street. The four middling streets had two stones each, right in the ruts: now three.
- **The two parked carts** by the crossroads stood in the way and are gone; the moving ones stop there instead.
- The oven of a bakery whose mill turns stands further back, and its keeper to one side.

**Checked.** `scripts/test/beasts.mjs` (in `check:data`) tries it all on the town's own files: wheels never nearer than 25 cm to a
stepping stone; 353,000 places on the ways, 5 of them not clear; 7,850 pairs on the road at the same time that never touch;
the mills' rings clear; feet that stay put (3 mm at most from one moment to the next). In the page: WebGPU on both tiers and
WebGL 2, Compare, Today, a phone's size. Eighteen minutes of the streets run fast: nobody walked through a cart but for two
steps of one person. The browser test's new check was run by hand (no Playwright here).

**Measured** (desktop, 2048 by 1536): beside a cart at the crossroads, 747 to 751 drawing calls against 726 to 729 without the
animals on the full tier, 325 against 319 on the light tier; the time for a frame is the same within what it varies by itself
(17 to 21 ms and 7 to 8 ms). New download: one file of 1.06 MB. Not yet tried on a phone.

**Still short:** the carts keep to the main streets and always to the same routes; nobody loads or unloads them; a yoke's
reins are not drawn; in the bakeries too small for a beast the mill still stands unused.

### Step 4: Following someone, and sound (on the website since 2026-12-22)

**What it brings.**

- **Four people to follow through their day,** from a list beside Go to: Faustus, a baker who was once enslaved; Hilarus, a
  fuller; Elpis, a girl of about twelve who is enslaved and fetches the water; and Gaius Lucilius, who is running for
  office. The camera goes along behind them, and a panel tells what each stop is about: 35 stops in all. Arrows go to the next
  stop, the slider works as ever, a finger turns the camera round them.
- **Anyone can be followed.** A tap on somebody in the street opens their card: what their day is about, whether they are
  enslaved, freed or free, what they are doing, what has been found of people like them, and a button to follow them.
- **They carry things:** water jugs on the shoulder, set down on the fountain's rim; loaves; folded cloth. The girl sweeps the
  hall of the House of the Tragic Poet, the fuller treads cloth in a stall, and those who work with the candidate go about with
  him: one of them, enslaved, whispers the names.
- **The candidate's notice** can be read on a wall between the forum and the fullery, worded as the real ones were.
- **The House of the Tragic Poet** is in the Go to list: its guard dog stands up behind the door.
- **The sound button,** beside the others at the top: off until it is tapped. See "Sound" below.

**Enslaved people (question 4, answered).** Said plainly, and shown at their work, with no scenes of violence.

- Of the 7,100 people with a day of their own about 36% are enslaved and 21% freed (`roles.ts`). Nobody counted them; guesses for
  the town go from a fifth to over a third.
- Nothing in how they look tells who is enslaved, because nothing did: the cards say so, with Seneca's story of the dress
  the Senate decided against. The toga and the stola, a citizen's dress, are the exceptions.
- The man at the mill is named as enslaved, on the mill's card and on his own.

**Whom to follow (question 3, answered).** Invented but typical people, so nothing false is said of anyone real. The houses, shops
and fountains they go to are the town's own; the panel says that the person is invented.

**How it is made.**

- `lives.ts` has their stops as plain data: where, when, what they do there. `day.ts` works these four out before everyone else, so
  the places they need are free, and the children are at their game when the girl stops to watch.
- `follow.ts` places the camera: of several places round them the one with the clearest view, nearer where a wall is in the
  way, and high enough for them to stand clear of the panel on a phone.
- **Through doors:** a wall that will be in the way in 0.4 s has the camera glide round them in time; if that is too late or too
  far round, it jumps to the clearest of 16 directions. (At first it swung through the wall, and an open door hid Elpis for
  up to 3 s.) Of 60 passers-by followed for 26 s each, it lost sight of them for 0.2 s in all, against 14.7 s before.
- `crowd.ts` always has a body for whoever is followed. Carts and passers-by do not make room for the camera.
- `scripts/test/pompeii-lives.mjs` tries all of it on the real town: everyone on time, on open ground, nobody else in their
  place, every stop with its story.

**Sound (question 2, answered).** Off until its button is tapped, and only then is anything fetched: 1.9 MB.

- `hear.ts` works out what can be heard from where one stands: the people about, the fountains, carts, hooves, mills, workshops and
  games, each on the side it is on; birds by day, crickets by night, the wind higher up. `sound.ts` plays it.
- **Eight recordings,** CC0 or in the public domain: a crowd, a fountain in Provence, children in a square in Venice, crickets
  in Languedoc, a rebuilt Roman mill, a horse-drawn wagon, a donkey and a cock. `scripts/data/city3d/sounds.mjs` cuts them out
  of the originals and makes them equally loud; `SOURCES.md` says who made them. They were chosen and cut by their
  measurements and their spectrograms, then Diego listened to them (2026-12-22): all eight stay; the children, the mill and the
  cock were made about 4 dB louder, the fountain and the crickets 4 dB softer (`gain` in `sounds.ts`).
- **Known gaps:** hooves, hammers, sparrows, the wind, one's own steps and a dog near by are worked out but silent, for want of
  a recording. The crowd was recorded in a hall, the mill with a phone.

**What it rests on.**

- The bakery dug in Regio IX in 2023: no way out from the mills but through the owner's house, and barred windows (the park's
  own report).
- The loaf from Herculaneum stamped by "Celer, slave of Quintus Granius Verus".
- The painted pillar from the fullery at VI 8, 20, now in Naples (inv. 9774): treading, brushing, the screw press. That urine's part
  has been exaggerated, and that small fulleries probably rinsed at the street fountains, is Miko Flohr's view.
- The inscription of the Temple of Isis (CIL X 846): Numerius Popidius Celsinus, six years old, a freedman's son.
- Matthew Notarian's study of the fountains (2023): water was carried above all by women, children and the enslaved.
- The painted notices, some 2,500 of them, from trades such as the mule drivers and the sack carriers (CIL IV 274); elections in
  March or April, and office from 1 July; aediles born free and at least 25.
- Seneca, On Clemency 1.24, for the Senate and the slaves' dress.

**Still short:** the baker's bread is not seen being baked; the candidate's dinner is only a talk in the hall; the fullery's blocks
are drawn like bar counters; nobody else treads or sweeps; the men at the mills do not go home. Not yet tried on a phone.

**Carried over:** the crowd sized to the phone. (The house floors with thin slivers were mended in Phase 4, step 2.)

**Open questions.**

1. **How to make the people look better:** answered, by step 1.
2. **Sound:** answered: off until tapped; eight recordings, CC0 or public domain.
3. **The people to follow:** answered: invented but typical.
4. **How to show enslaved people:** answered, above.
5. **One release or two:** answered: four steps, each on the website when it is ready.

## Phase 4: Countryside and farming (in four steps)

| Step | What it brings | Status |
|---|---|---|
| 1. The shore, the river and the harbour | The coast of AD 79 as geologists mapped it; the lagoon with its quay and ships; walking out of the gates | On the website (PR #148) |
| 2. The fields | Vines on their stakes, olives, orchards, grain, kitchen gardens; the vineyards and food gardens inside the walls | On the website (PR #149) |
| 3. Farm villas and tombs | The Villa of the Mysteries in detail, the Villa of Diomedes, the road of tombs, a farm with its press and cellar | On the website (PR #153) |
| 4. People at work, and the farming year | Dockers, boatmen, farmhands, ploughs and flocks; five dates to choose from, October by default | On the website (PR #155) |

**Decided** (2026-12-22): about a kilometre round the walls is drawn in detail, and the fields stay simple beyond it; the day
stays 15 October AD 79, and the date slider comes last, because the town's light is worked out for that one day and each new
date needs its own. (2026-12-23): five dates in place of a free slider: 15 January, 15 April, 5 July, 25 September, 15 October.

### Step 1: The shore, the river and the harbour (on the website since 2026-12-23)

**What it brings.**

- **The coast of AD 79,** some 600 m from the Marina Gate, with its beach of dark sand and its dunes; the cliff under the town's
  south and west walls; the lagoon behind the dunes; the Sarno in its old bends; marshes with reeds. Compare shows the sea
  where there are fields and greenhouses today.
- **The harbour,** in the lagoon: a quay of 500 m with storehouses, taverns, cranes, jars, sacks and timber; six merchant ships and
  a seventh coming in from the sea; fishing boats on the water and on the beaches.
- **What stood by the water:** the Temple of Neptune, the hamlet on the dunes (Pagus Maritimus), two villas, and the building with
  the dining rooms at Moregine, whose door stands open.
- **The sea moves:** waves, shallows with the bed showing through, surf along the open shore.
- **Walking out of the gates.** A tap on the land or a road finds the way there on foot, out by the nearest gate and round the
  water, the cliff and the houses, and back in again. Three places outside are in the Go to list, and a tap on the water, a
  ship or a marsh tells what it is.

**What it rests on.** Aiello and others, "Marine Environments in Front of the Ancient City of Pompeii (Southern Italy) at 79 CE",
Land 2024, 13(8), 1198 (CC BY 4.0): 83 boreholes, and a map of the coast in AD 79 (figure 8a). Its lines were traced and laid on
the town wall as OpenStreetMap has it; the two agree to 9 m. The heights are from its cross-sections. So nothing had to be
downloaded, and the paper is credited on the cards, in `SOURCES.md` and in the app's credits.

**How sure.** The shore, the river and the places of the temple, the hamlet, the villas and Moregine: from the paper. That the
harbour was in this lagoon is its authors' proposal: no quay has been found, and other places by the Sarno have been put forward.
The quay, the storehouses and the ships are imagined, after other Roman harbours, and the cards say so.

**How it is made.**

- `site.ts` has the traced lines and the land's shape in both times. The town is drawn level, though its streets fall by some
  30 m from north to south; the land outside goes down 14 m from the walls to the sea, which stands for all of it. Today the
  sea is 3 m lower still, for the land has risen.
- `scenery.ts` draws the ground in squares of about 5 m where it turns (cliff, banks, shore), 42 m elsewhere, and the water.
- `build-port.mjs` builds what stands outside (`port.json`, `port.bin`), each group at its own height, with the sky's light worked
  out for every corner; `port-texts.mjs` has the cards.
- `land.mjs` paints the beach, dunes, marshes and roads, and plants 12,000 stands of reeds, a new kind of plant (`grow.ts`).
- `viewer.ts` works out a map of the open country the first time somebody walks there (about 0.1 s on a desktop).
- `scripts/test/country.mjs` (in `check:data`) checks it all: the ground meets the wall, the roads are dry and no steeper than
  14%, nothing grows in the water or in a house, the ships float, every card is there in five languages.

**Measured** (desktop, WebGPU): the time for a frame is the same as before within what it varies by itself, on both tiers (light
tier: 6 ms at the crossroads and in the forum, 8 ms from the air; 4 to 7 ms at the harbour, on the beach and in the marsh). 170,000
to 270,000 more triangles in view, and up to 37 more drawing calls. Opening the town takes no longer. New download: 1.2 MB, after
the town is on the screen. Not yet tried on a phone.

**Still short:** nobody is there yet: no dockers, no boatmen (step 4); the carts still turn back at the gates; no recording of waves or gulls; the ships lie still; the river has no bridge; ships and houses are not
mirrored in the water.

### Step 2: The fields (on the website since 2026-12-23)

**What it brings.**

- **The fields outside the walls:** vines on their stakes, olive groves, orchards of apples, figs and pomegranates, market
  gardens with beds of cabbages, onions and salad, stubble with its ricks of straw, ploughed land, pasture. Market gardens and
  orchards lie close to the walls, vineyards up the slope, grain and pasture on the plain.
- **The ground farmed inside the walls,** where imagined houses stood until now: the vineyard by the amphitheatre (II.5), with its
  two paths under arbours, its press and its couches for dining; the garden of the Ship Europa (I.15), the large orchard (I.22),
  the Garden of the Fugitives (I.21.6), the vines of the gladiators' inn (I.20), the Garden of Hercules (II.8.6) and Julia
  Felix's orchard (II.4). The gardens left in the middle of the big blocks have vines, fruit or vegetables too, and so have some of
  the little gardens behind the houses.
- **The square round the amphitheatre** is open ground with trees, as the wall painting of the brawl of AD 59 shows it.
- **Today** the vines the park has replanted grow in the ruins.
- **Cards** for the seven kinds of field and for eight plots, in five languages; four more places in the Go to list.
- **The town's floors are whole:** some 2,600 pieces of floor, paving and roof were upside down, 31 m² of slits in all. Their
  corners were rounded to the file's whole centimetres after the floor had been cut into triangles; now they are rounded first.
- **The names outside the walls** (the harbour, the Sarno and three more) no longer show over today's fields.

**What it rests on.** Jessica Venner, "Rise and vine" (Journal of Roman Archaeology 38, 2025, CC BY 4.0), for what grew on the plots of
Regions I and II and how much of it was counted; Wilhelmina Jashemski, "Produce Gardens" (2017), for the vineyard by the
amphitheatre: 2,014 vines four Roman feet apart, each with its stake, 58 trees, two crossing paths with post holes beside them.
Where the plots lie is OpenStreetMap's: it maps the vineyards replanted today. Columella has the wheat sown about 24 October, so
on 15 October the grain land lies in stubble or freshly ploughed; Pliny describes Pompeii's cabbage.

**How sure.** The plots with a card of their own: from the excavations, though where each plant, the press and the couches stood is
drawn by rule. The plots in the middle of the blocks, and every field outside the walls: imagined, and the cards say so.

**How it is made.**

- `plots.mjs` says where the plots lie, how they are planted and what their cards tell. `build-city.mjs` takes the imagined houses off
  them and builds their walls, gates, couches and shed. The houses that go are still worked out, to nowhere, so that chance falls
  for all the others as before: no other house, shop or door changed.
- `fields.ts` has the fields' layout and rows, and is read by both `land.mjs` and the app. `land.mjs` decides each field's crop and
  writes `crops.bin`: a map of the crops, and every vine and bed inside the walls.
- `crops.ts` stands the plants near the walker, found again from the layout, for half a million vines are too many to keep: whole to
  17 m, simplified to 62 m, then a strip of leaves for each row to 520 m, and beyond that the ground alone shows the rows
  (`strips.ts`). The light tier changes over at 60% of those distances.
- A small tree turns into a card sooner than a big one now, in gardens and orchards alike (`plants.ts`).
- `scripts/test/fields.mjs` (in `check:data`) checks the crops' map, the plots' counts, the cards and the floors.

**Measured** (headless Edge on a desktop with an RTX 4070 SUPER, 1280 × 900, WebGPU, frames counted with no limit on their rate; the
time for one frame on the full and on the light tier): the crossroads 9 and 4 ms and the town from the air 9 and 2 ms, on the
full tier within 0.3 ms of the same views without the crops; the forum 7 and 2 ms; the vineyards outside 6 and 3 ms; an orchard outside 9 and 3 ms; under the arbour of the vineyard by
the amphitheatre and in Julia Felix's orchard 14 and 5 ms, the heaviest views of all. Working out which plants stand near takes
under 1 ms. The town's files are 0.1 MB more in all. Not yet tried on a phone.

**Still short:** nobody works in the fields, no oxen or flocks (step 4); one walks through the vines, not round them; vine leaves are
drawn as broad leaves, not lobed; the vines in the fields bear no grapes, all picked; hazel, walnut and poplar are missing; the
gardens at the Inn of Euxinus and in Regions III and IX, whose plans OpenStreetMap does not have, are not marked out.

### Step 3: Farm villas and tombs (on the website since 2026-12-23)

**What it brings,** in AD 79 and as it stands today:

- **The road of tombs,** 230 m of it from the Herculaneum Gate: its lava paving with footways, some thirty tombs and walled plots
  (the benches of Mamia and Veius, the temple of the Istacidii, the round tomb, the altars of Calventius Quietus and Naevoleia
  Tyche, the open-air dining room), two rows of shops behind arcades, the Villa of the Mosaic Columns and the Villa of Cicero.
- **The Villa of Diomedes** on its two levels: the court one steps into from the road, the baths, the bedroom with the bow window,
  the terrace, steps down to the great garden with its pond, its arbour and the walk of pillars round it.
- **The Villa of the Mysteries,** room by room, on its terrace of arches: the bow window to the sea, the atrium, the peristyle,
  the baths, the kitchen yard, the wine press with its ram's head, the cellar of sunken jars; and the painted room.
- **A farm:** Villa Regina at Boscoreale, where it was found, 1.3 km beyond the gate: the yard, the press, eighteen jars under the
  open sky, the threshing floor, vines all round. Today it lies in its pit.
- **On foot** one can walk from the town through the gate and into nearly every room. Five more places in Go to, 24 cards in five
  languages, names that show in both times.

**What it rests on.** Where everything stands, and the outlines of the tombs: OpenStreetMap (seven small squares of its map, 4 MB,
fetched on 2026-12-23; `osm-villas.json` keeps 16 kB of them). The rooms are measured on the excavators' plans: Maiuri's of the
Mysteries (1931) and De Caro's of Villa Regina (1994), as pompeii.pictures shows them, and La Vega's of Diomedes (1774). Laid on
OpenStreetMap's outlines they agree to 0.7 m (Mysteries) and 0.4 m (Regina); La Vega's street wall is 1 m off. The tombs' shapes
and stories: August Mau, *Pompeii, Its Life and Art* (1902), chapter 50.

**How sure.** Walls, floors and tombs: surviving or recorded. Roofs, windows, paints and the tombs' upper parts: reconstructed. The
Villa of Cicero was covered again in 1763; its place is known, its shape here is drawn after others. The figures of the painted
room are an impression, not a copy: the town's own people, posed in the painting's order, drawn flat, all of them clothed. A
photograph of the frieze itself would need a download, which has not been asked for.

**How it is made.**

- `extract-villas.mjs` keeps what OpenStreetMap maps out there; `villa-plans.mjs` has the three plans: each wall with its doors and
  windows, each room with its paint, floor and ceiling, each roof.
- `build-villas.mjs` builds it all for both times (`villas.json`, `villas.bin`): a wall's two sides are painted as the rooms they
  look into. What it shares with the harbour's builder moved to `outside.mjs`; the harbour's file came out the same to the byte.
- `frieze.py` (Blender) poses 29 figures and makes them look painted (`frieze.jpg`, 0.4 MB); `frieze.ts` lays them on the walls.
- `site.ts` has the ground levelled under the villas and their terraces (`PADS`), the road of tombs as OpenStreetMap has it, and
  the road that leaves it for the Mysteries and Vesuvius.
- `walk.mjs` makes three more walking maps, for the ground round the tombs, the Mysteries and the farm; `viewer.ts` joins them to
  the map of the open country.
- `scripts/test/villas.mjs` (in `check:data`): the plans on their outlines, level ground, 13 ways on foot in each time, nothing
  growing in the rooms, the painted room, the cards.

**Measured** (headless Edge on a desktop with an RTX 4070 SUPER, 1280 × 900, WebGPU, frames counted with no limit on their rate). The
computer was slower than the day before, so the build of step 2 was timed again beside this one, on the full tier: from the air
18.0 ms then and 19.4 now, the forum 13.8 and 14.6, the crossroads 17.1 and 15.4. The new places take 8 to 12 ms on the full tier and
3 to 4 on the light one; on WebGL 2 at a phone's size 3 ms. New download: 2.2 MB, after the town is on the screen. Not yet tried on
a phone.

**Still short:** nobody is there: no travellers, no mourners, no farmhands (step 4). The house of the Mosaic Columns is closed, for its
rooms were never fully dug, and so is the Villa of Cicero. The vaults under the Mysteries and the wine cellar of Diomedes can't be
entered. The other roads of tombs, before the Nuceria, Stabiae, Vesuvius and Nola Gates, are not there yet. At Villa Regina the vines
planted again today are missing. Rooms far from a window are dark, as they were; there are no lamps in them at night. (The seam of
daylight in the Mysteries' colonnade today was mended with step 4.)

### Step 4: People at work, and the farming year (on the website since 2026-12-24)

**What it brings.**

- **Five dates of one year,** beside the clock: each with its own Sun, its own length of day and its own light in the streets. The town
  keeps the Romans' hours, twelve from sunrise to sunset, so that its shops, its people and its lamps go with the Sun: they are about
  for fifteen hours in July and under ten in January. Today's ruins keep the site's own opening hours, longer from 16 March to 14 October.
- **What grows, by the date.** January: bare trees and pruned vines, green corn a hand high, resting land. April: vines in new leaf, apples in
  flower, corn to the knee, poppies in the grass. July: ripe wheat, half of it cut and standing in sheaves, dry grass. September: ripe
  grapes and fruit. October: as before.
- **Who works there:** pruners, diggers, weeders, reapers, binders, pickers of grapes, fruit and olives, gardeners, ploughmen with two
  oxen, shepherds with their sheep and dogs. Some 200 to 700 people within 1.3 km of the crossroads, by the date.
- **The harbour:** porters with sacks and jars over a plank to each ship, one at a time, a clerk who notes them down, sailors, three
  rowing boats. In January, with the sea closed, one ship only. On the beaches people mend nets.
- **The roads:** travellers on all four roads; carts and pack animals past the tombs and on towards Vesuvius, into town till noon and home
  after it; a family at the tomb of Naevoleia Tyche.
- **The farms:** at Villa Regina grapes are trodden in September; people see to the jars, sweep, mend; a steward at both villas.
- **Cards** for 22 kinds of work, for oxen and sheep, and for each crop on each date, in five languages.

**What it rests on.** The work of each half month: Columella, *On Agriculture* 11.2, with 2.2 and 2.4 (ploughing), 2.8 (sowing), 4.24 to 28
(vines), 12.18 (the vintage); Varro, *On Agriculture* 1.17 (who worked the land), 1.44 and 1.50 to 55; Pliny 18.296 to 319. Vegetius 4.39 for
the closed sea. The porters and the clerk: two harbour reliefs from Portus, over a century later. Pompeii's own sack carriers signed
election notices (CIL IV 274, 497). The sheep: Seneca, *Natural Questions* 6.27. The site's hours: pompeiisites.org.

**How sure.** What was done when is Columella's, who farmed near Rome at the time; "the last olives" in mid January and wheat still being cut on
5 July are drawn from what he says, not stated for that day. Who works in which field, how many and where they stand: imagined. All five
dates lie before 24 October AD 79. In 2024 the park's own archaeologists wrote that 24 August can't be ruled out: if it was August after
all, the last two never came for this town.

**How it is made.**

- `seasons.ts`: the dates, the town's hours by the length of the day, what stands in a field on a date (`crops.bin` stays October's), the
  ground's colours. `light.mjs --date=july` works out the Sun's bounced light for another date (100 s each, 44 hours in all).
- `grow.ts` grows every plant for the date: `plants.ts` and `crops.ts` are made anew beside the old ones and put in their place.
- `work.ts` says where everybody is at any second, from the clock alone; `country.ts` gives some 96 bodies (64 on the light tier) to those near
  the camera; `tools.ts` makes what they hold and puts it in their hands (`folk.ts`, `bone`); `gait.ts` has eleven new movements.
- `beasts.py` (Blender) has an ox and a ewe, built as the donkey was; nothing was downloaded.
- `farm-texts.mjs`: the fields' cards by date, in `villas.json`. `port.json` says where the ships lie and the nets hang.
- `scripts/test/work.mjs` (in `check:data`): the dates and their files, the town's hours, the crops by date, everyone in the right crop and
  nobody in the water, a wall or each other's way, one man at a time on a plank, ploughs in their fields, boats afloat, carts apart.

**Measured** (headless Edge on a desktop with an RTX 4070 SUPER, 1280 × 900, WebGPU, frames counted with no limit on their rate, against the
website's build of step 3 on the same day), full tier: from the air 9.4 ms (9.0 before), the crossroads 10.8 (10.9), the forum 7.9 (7.6), the
harbour 5.4 (4.6), the road of tombs 9.4 (7.7), the Villa of the Mysteries 10.7 (8.9); July is within 1 ms of October. The light tier is
within 0.3 ms everywhere. To another date: 1 s on the desktop, during which one frame can take 0.6 s. New downloads: 0.3 MB for the
animals; the light of another date only when it is chosen, about 0.4 MB for each hour looked at. In the repository: 34 MB more, and as much in the phone apps, which hold
all of the data: the Android app goes from some 156 to some 190 MB. Not
yet tried on a phone.

**Still short:** nobody eats, rests or goes home at noon: they are simply not there; carts and sheaves are not loaded; the ships lie still, and
in January they lie at the quay all the same, not hauled out; the reapers' line does not move forward; no threshing, no pressing of the
grapes, no olive press at work; no poplars with vines; no recording of waves, sheep or oxen; the clouds and the people's clothes are the
same all year; those at work can't be followed.

### What the phase covers

- **Outside the walls:** vineyards, olive and fruit trees, market gardens; the port and the shore as it was in AD 79 (step 1).
- **Farm villas,** with the Villa of the Mysteries in detail (carried over from Phase 2).
- **The gardens inside the walls:** garden studies (Jashemski's root casts) found that almost 10% of the town was food
  gardens and small vineyards.
- **The farming year:** five dates, with the grape harvest in September.
- **The trees** arrive first, in Look 4: the look target's grown olives, stone pines, cypresses, figs and laurels.
  This phase adds the vineyards, crops, villas and the port around them.

**Open questions.**

1. **The date slider and the default day:** answered: October by default; five dates in place of a slider (step 4).
2. **How far out to build:** answered: about a kilometre.
3. **What data to use for the ancient landscape:** answered: the shore and the river (step 1), the villas and tombs (step 3).

## Phase 5: Tours and finishing (in two steps)

| Step | What it brings | Status |
|---|---|---|
| 1. Guided tours, and smaller apps | Three tours of the town, the last stop of one telling the eruption; the phone apps without the four extra dates' light | On the website (PR #157) |
| 2. A quiz, How sure are we?, and mending | Questions about Pompeii in the app's quizzes; a clearer legend, and what the evidence is for each building; no more standing still before today's ruins; the Herculaneum Gate and the water tower; jugs and people; a last look at the translations | On the website (PR #159) |

**Decided** (2026-12-24): the eruption is told in words, as the last stop of a tour, with no scene of it and no victims; no fade
between AD 79 and today, because Compare already does that job; the phone apps fetch the light of the four extra dates when somebody picks
one, and without a connection those dates open with October's light thrown back in the streets.

### Step 1: Guided tours, and smaller apps (on the website since 2026-12-24)

**What it brings.**

- **Three tours,** in the list Tours beside Go to, and among the app's own guided tours, which open the town and start them:
  A walk through the town (9 stops, from the air to the forum, the baths and the amphitheatre), Water, bread and wine (8 stops, from the
  water tower to the harbour), and Out of the Herculaneum Gate (8 stops: the tombs, the two villas, Vesuvius, the old shore).
- **At each stop** the town goes to its hour, and to its date or to today's ruins where the story needs that. The camera walks to the next stop if it
  is within 75 m, and else flies there over the roofs. Then one is free to look round, walk about and tap things; Next goes on from
  wherever that led. The text can be read aloud, as in the app's other tours, and a tour followed to its end counts for the badges.
- **The eruption** is the last stop of the first tour: today's forum, with Vesuvius behind it, and a few sentences.
- **Smaller phone apps:** 34 MB less, the 88 pictures of the Sun's light on the four extra dates.
- **Mended:** the line below the clock went on saying "In the fields" after a walk outside the walls.

**What it rests on.** Pliny the Younger, *Letters* 6.16 and 6.20 (the cloud like a pine, early in the afternoon); the park's pages on the pumice
(some 18 hours, about 2.8 m) and on the morning after; the park's paper of December 2024 on the date (August can't be ruled out). Pliny the Elder
14.70 (Pompeii's wine), Strabo 5.4.8 (the burnt rocks on Vesuvius), Tacitus, *Annals* 14.17 (the brawl). August Mau, *Pompeii: Its Life and Art*
(the forum's upright stones, the stonecutters in the Temple of Jupiter, the writing on the basilica's walls); the park's pages on each
building; pompeii.pictures (the bakery with 81 loaves, Naevoleia Tyche's tomb); World Archaeology (316 stepping stones); Jashemski (2,014 vines);
Aiello and others 2024 (the shore and the harbour).

**What is said to be unsure:** the month of the eruption, how many got away, whether the water tower worked in AD 79, how many bars there
were, what the painted room shows and what the ship on the tomb means, and that the harbour has not been found.

**How it is made.**

- `tour-stops.ts`: where each stop is, as plain data. `tour-texts.ts`: what is told there. `tour.ts`: the panel. The viewer's `visit` and
  `goTo` set the time and take the camera there.
- `scripts/app/lean.mjs` takes the 88 pictures out of the copy of the website that Capacitor puts in each app (it runs by itself after every
  copy); `src/native/sitefile.ts` reads one from the website when it is asked for and keeps it in the phone's cache; `townlight.ts` puts October's in
  its place if that fails. The privacy page says so, because until now the apps read nothing from the website.
- `scripts/test/pompeii-tours.mjs` (in `check:data`): one can stand at every stop and has room in front; the bar is open, the mill
  turns and Elpis is at her fountain when one gets there; every stop has its story in both languages, short enough for a phone.
  `native.mjs`: both sides agree on which files the apps leave out.

**Measured** (headless Edge on a desktop with an RTX 4070 SUPER, WebGPU): a stop is reached in 2.5 to 11 s, at 5 to 12 ms a frame on the
full tier and 1 to 3 ms on the light tier at a phone's size. (The first time today's ruins or Compare were shown the picture stood still for 0.6 to
2 s before the camera set off: mended in step 2.) The usual views are as fast as before. `npx cap copy android` left 88 files (33.8 MB) out: 240 MB of data in the
app's copy, 272 MB on the website. The apps' way of fetching a date was tried in a browser made to look like an app, with and without a
connection. Not yet tried on a phone, nor in a real app.

**Still short:** the tours do not play by themselves; a tour cannot be shared as a link.

### Step 2: A quiz, How sure are we?, and mending (on the website since 2026-12-24)

**What it brings.**

- **How well do you know Pompeii?,** a quiz among the app's own: 23 questions, ten at a time. After each answer comes the reason, and See it in 3D opens the
  town at the very place; closing it goes back to the quiz. It is in the town's list of tours too. What is debated is asked about as such: where the harbour
  was, the month of the eruption.
- **How sure are we?:** tap one of the four colours to see it alone, the rest in grey, with what it means. Every building's card says how sure we are of the
  part that was tapped, and what the drawing of such a building rests on.
- **The Herculaneum Gate** with its three passages and the open court between its vaults, 14 by 18 m, and as it stands today, the middle arch fallen. One can
  walk through all three. **The water tower** by the Vesuvius Gate with its brick front, three blind arches and three pipes. The tour now stops before it.
- **No more standing still** the first time today's ruins or Compare are shown.
- **Jugs, bundles and people** (Diego's phone, 2026-12-24): a jug sits on the shoulder with the hand on it, and stands on the fountain's rim, not beside it;
  a toga is folded cloth over both arms; two people going the same way walk side by side, not in one place.
- **The translations** read through once more in all four: about 200 corrections, most of them European Portuguese in the farms' and villas' texts.

**What it rests on.** The gate: Overbeck and Mau 1884 (14 m wide; 4.40 m for the road, 1.35 for each side; the court; the white stucco over a black foot),
Breton and Dyer (its depth, the side vaults' heights), Mau's plan. The water tower: the plan of 1903 (Notizie degli Scavi), Olsson (the chamber, the pipes),
OpenStreetMap's outline. **Imagined or estimated:** the gate above its side arches; the tower's height (5 m, from photographs) and its flat roof. The tower
stands a step or two west of its true place, and is half a metre narrower: the model's street is wider there than the real one.

**How it is made.**

- `ahead.ts`: every surface is drawn by a program of its own, and today's ruins and Compare needed some 40 and 80 of them made at once. They are now made beside
  the drawing, a few at a time, in the first half minute after the town is there (a sixth of the time at most). A thing whose program isn't ready yet is left
  out of the picture for a few frames, and never holds it up.
- `gate.mjs`: the two buildings. The imagined houses that stood where they do give way; two are drawn anew, smaller, after all the others and by a chance of their
  own, so that no other house, shop or door changed.
- `quiz.ts`, `sure.ts`: the questions; the four colours and the evidence, in words. A new surface, brick (`colours.ts`).
- `pompeii-tours.mjs` also walks through the gate's three passages, then and today, and tries the quiz and the evidence.

**Measured** (headless Edge on a desktop with an RTX 4070 SUPER): the first showing of today's ruins from 3.6 s of standing still to none on WebGPU and 0.1 s on
WebGL 2; Compare from 3 to 5 s to 0.06. While that is being made ready a frame from the air takes 12.9 ms in place of 10.4. The usual views are as fast as before
(air 10.4 ms, crossroads 10.9, forum 8.4, harbour 5.1, tombs 5.8, Mysteries 4.8). At the crossroads, people overlapped for 1.0 s in half a minute, 2.4 before.
Not yet tried on a phone.

**The town's files** had to be built again, with the light of all five dates: 67 MB of changed files in the repository's history, more than the 30 MB of
earlier builds, which had one date.

**Not done:** downloading the city ahead for offline use. The apps carry all of it but four dates' light.

## Phase 6: Ostia (steps 1 to 5 are built: the ground plan, the buildings, the street level, the people, and a tour, a quiz and people to follow)

**Decided** (2026-12-24): the second city is Ostia, Rome's port. Most of what was made for Pompeii carries over, and it brings
what Pompeii hasn't got: brick apartment blocks of several storeys, big warehouses, a river front. Herculaneum would have
been easier but adds little; Athens, Tenochtitlan (1519) and Machu Picchu need a new style of building, and stay candidates for later.

### What there is to build from (checked 2026-12-24)

| What | Source | Licence | What it is good for |
|---|---|---|---|
| The plan of the ruins | OpenStreetMap | ODbL, as Pompeii's | The base: some 1,100 outlines of buildings and pieces of wall on the site, 8.4 km more of walls drawn as lines, some fifty named streets, about 100 buildings with their address (regio, insula, door), the river, the town walls in part. 6.8 MB to fetch |
| The shore, the river, the harbour basin, Portus and its canals in the 1st and 2nd century | [Salomon and others 2016](https://doi.org/10.1371/journal.pone.0162587), figure 2 | CC BY 4.0 | Traced as Pompeii's shore was: the figure has degrees on its edges and a scale |
| The lie of the land | The Italian environment ministry's laser survey ([how it is given out](https://gn.mase.gov.it/portale/distribuzione-dati-pst)) | CC BY 4.0 | How high the ground and the walls stand today. Whether it covers Ostia, at what grain and how big it is isn't checked. Next best: the region's 5 m model and TINITALY's 10 m, both CC BY 4.0 |
| The blocks OpenStreetMap leaves blank | The state's plan of the excavations, 1:500, in *Scavi di Ostia I* (1953) | Probably free: see below | Where walls and rooms are, building by building |
| What each building was, and when it was built | [ostia-antica.org](https://www.ostia-antica.org/), and the excavators' reports it lists | No open licence; commercial copying is forbidden | Facts to look up and cite, told in our own words; no plans or pictures from it |

**How well the ruins are mapped.** About half of the dug-out ground lies within 6 m of something OpenStreetMap maps; at Pompeii it is
about three quarters. The quarter outside the Porta Marina, the west and the ground round the theatre are drawn wall by wall. The blocks
north of the forum are mostly blank, the House of Diana among them; the forum's buildings, the Forum Baths and many of the
large houses are outlines without rooms.

**The plan of 1953.** Italian law (633/1941, articles 11 and 29) protects what the state publishes under its own name and at its own cost for
twenty years, which for this book would have ended in 1973; Wikimedia Commons treats such works as public domain in the United States
too. What isn't checked: that the book's title page says it was published that way. Tracing only where the walls stand, with the
source named, is the careful use of it. This is a reading of the texts, not legal advice.

**Not read:** the archaeological park's own site didn't answer, so what it allows is unknown. **Not free:** the later papers on the
coast (Salomon and others 2018 and 2020), the Isola Sacra survey (free to read; no licence found), Heinzelmann's survey of what is still
buried (*Forma Urbis Ostiae*, 2021), Packer's book on the apartment blocks (1971). They can be cited for facts, not traced.

### What was decided

Diego agreed to all of this on 2026-12-24.

1. **The year: about AD 200, in summer,** when ships could sail. By then the forum's Capitolium (about 120), the Garden Houses (from
   about 125), the Baths of Neptune, the firemen's barracks (132 to 137), the Epagathiana warehouse (about 145 to 150), the House of Diana
   (about 150) and the Forum Baths (about 160) stood, the theatre had just been enlarged (dedicated in 196), and most of the mosaics of the
   Square of the Corporations were new. The round temple by the forum came a generation later: step 1 still draws its walls, as it does all that stand today; from step 2 on it is left out of AD 200. Unlike Pompeii's,
   no single day is known here: the cards must say that the year is a choice.
2. **How far:** the town inside its walls, the quarter outside the Porta Marina down to the beach, the river front and the necropolis road's
   beginning. Portus, 3 km north, only as a far shape.
3. **Heights:** the upper floors are gone. The Garden Houses are estimated at four storeys, about 17.7 m, from their walls' thickness;
   others by the same rule, and marked as reconstructed.
4. **The apps:** Pompeii's files are 71 MB, of which the phone apps carry some 37. A second city shouldn't be carried by every phone: the apps would fetch Ostia the
   first time somebody opens it. The privacy page has to say so first.

**The steps:** the ground plan, the river and the shore, seen from above, then and today; the town in blocks with its storeys and landmarks;
the streets, shops and rooms; the light, people, ships and sound; cards, a tour and questions.

**What carries over:** reading the map, the geometry, the meshes, the fronts, the light, the walking map, the scanned surfaces, the people, the animals
and the viewer. **What doesn't:** `build-city.mjs`, whose rules are for Pompeii's low houses round a court; the texts; and the
places in the viewer that say AD 79, October or Vesuvius.

**Answered** (2026-12-24):

1. **The year:** about AD 200, in summer (the Sun is that of 5 July 200). The cards say "about AD 200".
2. **The blank blocks:** walls from the plan of 1953 only if its title page shows that the state published it at its own cost. That
   couldn't be confirmed, so nothing is traced from it. In step 1 these blocks are bare ground whose card says "Not mapped"; step 2
   filled them with houses made by rule, marked as imagined.
3. **The phone apps** read Ostia from the website the first time it is opened, and keep it. The privacy page says so in all five languages.

### Step 1: the ground plan, the river and the coast (built 2026-12-24, on the website since then: PR #160)

**What one sees.** Ostia opens from the card "Ostia" in Cities of the past ("See its ground plan in 3D") and from the search. From the air:
the streets by name, the walls OpenStreetMap maps (cut off at 2.2 m in AD 200, broken off as ruins today), the Capitolium at its full height,
the town wall, the Tiber with its old bend, the beach close to the last houses, the salt lagoon with its pans, the first harbour in the
river bank, and Portus with the harbours of Claudius and Trajan 3 km off. Today: the river's new bed, the sea farther out, fields, suburbs and the
houses near by. The Sun's hour, Today, Compare, Go to (16 places), How sure are we? and the cards (107 places, in five languages) work as in
Pompeii. There is no walking about, no people, no sound and no choice of date yet, and the viewer leaves those buttons out.

**From where.** The plan is OpenStreetMap's (`extract.mjs`, 16.9 MB downloaded in all, 0.9 MB kept in `osm-ostia.json`). AD 200's coast, river and
harbours are traced from figure 2 of Salomon and others 2016 (`src/city3d/site-ostia.ts`), which agrees with today's six-sided lake at Trajan's
harbour to about 10 m and with the town walls to about 30 m. The study dates no coastline to AD 200: its coast is an estimate, and the
cards say so. About 27 of the 83 ha inside the town's outline count as dug out, by nearness to something mapped.

**How it is made.** `build-plan.mjs` writes `city.json` and `city-<mark>.bin` (1.8 MB; 141,000 triangles), `land.mjs` paints the country for both times
(1.1 MB). The land and water of Pompeii and Ostia are now two entries of `landscapes.ts`, drawn by the same `scenery.ts`; Pompeii looks the
same as before. The list of files carries a `format` number: an app too old for a newer Ostia says that it needs an update.

**Checks.** `npm run test:ostia` (part of `npm run check:data`), the apps' test, and a check in the browser test.

**For the later steps,** from checking the cards against [ostia-antica.org](https://www.ostia-antica.org/) and the study: the Porta Marina no longer
stood in AD 200 (pulled down in the 1st century; an arch stood just south of it); the Bakery of Silvanus was only being made into a bakery about then;
the Schola del Traiano is usually put at about 150, but some now think it later than 200; the Capitolium's three gods and the guild of the
Schola are likely, not proven; the wall and warehouses across the river have no exact dates; the porch of the firemen's shrine may be later.
Some of this was only seen in search summaries, so look again before building on it.

**Not in step 1:** storeys, roofs, rooms and trees; the lighthouse at Portus (only told in a card); the ground's real heights (the whole plain is
drawn nearly flat; the laser survey isn't downloaded).

### Step 2: the buildings (built 2026-12-24, on the website since then: PR #161)

**What one sees.** About AD 200 the whole town stands within its wall, seen from the air: some 1,700 buildings with storeys, windows, roofs, yards
and gardens. By hand, from what the excavators found: the Capitolium, the forum with its walks, the basilica, the curia, the temple of Roma and
Augustus, the theatre, the Square of the Guilds, the baths of Neptune and of the forum, the firemen's barracks, the warehouses of Hortensius and
Epagathus and the great one, the Garden Houses, the Hall of Trajan, the field of the Great Mother, a dozen smaller temples, the Porta Romana and the
Porta Laurentina, and tombs. The others by rule, on the plots the map gives. Today is as in step 1.

**Known and made up.** Where nothing is mapped, houses and lanes are made up, and a tap says so ("Imagined building", "Imagined lane"); How sure
are we? shows them in red. What was built after AD 200 is left out: the Round Temple (about 222 to 244; an open square is drawn, which is a
guess), the bar of Alexander and Helix, the Christian basilica, the fountain with the cupids. Ten places have new cards or names, 112 in all.

**Heights.** From [ostia-antica.org](https://www.ostia-antica.org/) and the temple measurements at [OpenEdition](https://books.openedition.org/cdf/6333).
Measured: the Capitolium's base and its walls (up to some 17 m), the bases of the other temples, the Porta Romana's towers (6 m square).
Scholars' estimates: the Capitolium's full height (over 20 m), three or four storeys as the usual height of flats, from how thick the walls are,
the Garden Houses' four floors. Nobody knows: the theatre's height, how many roofs were flat, how many fronts were plastered, the gates' height.

**How it is made.** `layout.mjs` cuts the blocks into plots (with `plots.mjs`), `famous.mjs` draws the buildings with a shape of their own, `fill.mjs`
the others with the fronts and roofs of `houses.mjs`, `skylight.mjs` reckons the sky's light in the streets from a map of heights; `build-plan.mjs`
puts it together in some 14 s. 712,000 triangles; 9.7 MB (11 MB with the land), which the phone apps read when Ostia is first opened. The list
of files has `format` 2: an app of step 1 says that it needs an update.

**Speed,** on the desktop, once all views are prepared (17 s): 5 to 9 ms a frame on the full tier, about 2 ms on the light tier, less than Pompeii.
Not tried on a phone.

**Not in step 2:** walking, rooms and shops; people, ships, sound and lamps; a built quay at the water's edge (the bank is grass); the quarter
across the river; trees along the roads; the lighthouse at Portus.

### Step 3: streets, shops, rooms and walking (built 2026-12-24)

**What one sees.** Walk works in Ostia, about AD 200 and today, and in Compare: along all the streets, out of the gates, down to the beach, along the
river, and through 1,988 rooms behind open doors: 1,183 shops and bars (food, pots, oil, cloth, workshops), 529 stairs to the flats, the offices, stores and
latrines. The streets have kerbs, pavements and basins; the river has a quay of beaten earth with a stone landing, bollards and cranes; the yards and gardens have
grown trees, today the pines OpenStreetMap maps. Go to has 21 places and sets a walker down in 19 of them.

**The places to go into,** by hand (`places.mjs`): the bar on the Via di Diana, the yard and ground floor of the House of Diana, the Warehouse of Epagathus, the
theatre (its passages, two stairs to the seats, the stage), the Square of the Guilds with its 61 offices, the Forum Baths, the shrine of Mithras with the seven
spheres. Their facts are from [ostia-antica.org](https://www.ostia-antica.org/): the [bar](https://www.ostia-antica.org/regio1/2/2-5.htm), the
[House of Diana](https://www.ostia-antica.org/regio1/3/3-3.htm), [Epagathus](https://www.ostia-antica.org/regio1/8/8-3.htm), the
[theatre](https://www.ostia-antica.org/regio2/7/7-2.htm), the [baths](https://www.ostia-antica.org/regio1/12/12-6.htm), the
[shrine](https://www.ostia-antica.org/regio2/8/8-6.htm), the [Temple of Hercules](https://www.ostia-antica.org/regio1/15/15-5.htm).

**The mosaics** (`mosaics.mjs`) are the app's own drawings after what is told of the real ones, not copies, and their cards say so. In office 2 most
scholars read a guild of furriers, *corpus pellion(um)*; one older reading had another trade.

**Known and made up.** What a shop sold is made up nearly everywhere: only its doorway on the street is known, and not always that. So are the
quay's look, where most basins stood, the way in to the Temple of Hercules and the small square before the "Imperial Palace". The cards say it,
room by room (`room-texts.mjs`, five languages, 53 kinds of rooms).

**How it is made.** `rooms.mjs` draws a room behind each open door into a file of its own, loaded once the town is on the screen (a dark
plane stands in the doorway until then and from afar); `quay.mjs` the river's bank and the basins; `plants.mjs` the trees; `walk.mjs` the walkers' map, with
the core it now shares with Pompeii's (`../walkable.mjs`: Pompeii's maps came out the same to the byte). 742,000 triangles in the town and as
many again in the rooms near by; 18 MB in all, which the phone apps read when Ostia is first opened. The list has `format` 3.

**Speed,** on the desktop, once all views are prepared (45 s on the full tier, 8 s on the light one): 7 to 12 ms a frame on the full tier, 2 to 5 ms
on the light tier. Not tried on a phone.

**Mended on the way.** In step 2 the covered walks of the Square of the Guilds and of the Baths of Neptune were open on the wrong side. A tap on a
room's wall now gives the room's card, on a counter's top its card and a walk up to it.

**Not in step 3:** people, ships, carts, sound and lamps (step 4); the upper floors and what is up the stairs; the hot baths' pools to step into; the
theatre's fourth stair, behind a fountain the map has; today's theatre, whose rebuilt seats OpenStreetMap doesn't map; the quarter across the river.

### Step 4: people, ships, carts, lamps and sound (built 2026-12-24, on the website since 2026-12-25: PR #170)

**What one sees.** The town lives through its day, as Pompeii does: some 7,400 people have a home and a day of their own, about 1,000 are out at 9:00, 320 at the rest hour,
none before midnight. Shops open and close with their boards, 634 lamps hang by doors, bars and bakeries, and what of them burns lights the street round it. 245 carts
a day and more than 200 pack animals come by the three gates and go to the river and the shops, never across the forum (our choice); 13 mills turn. Along the Tiber lie 8
ships, 12 barges and 7 boats, with porters on the planks, clerks, sailors, men at the cranes and seven boats rowing across. Merchants stand before the offices of the
Square of the Guilds, bathers (dressed) in the yard of the Baths of Neptune and the Forum Baths' cold room, firemen drill in their court and go round at night. Today has visitors until 19:00.
The sound is Pompeii's eight recordings; nothing was downloaded.

**What is known, and where from.** A tap on anyone tells what was found in Ostia itself (`ostia-cards.ts`, five languages):

- **The river:** barges were towed to Rome in about three days, by men or oxen ([transport on the Tiber](https://ostia-antica.org/introduction/rome-transport-tiber.htm)); two porters carry grain
  aboard the [Isis Geminiana](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/sala-delle-nozze-aldobrandine/affresco-raffigurante-limbarcazione-isis-geminiana.html); ships off the shore were unloaded into boats ([Strabo](https://ostia-antica.org/~atexts/strabo.htm));
  the boatmen's lists of members begin in 152 and 192 ([Arctos](https://journal.fi/arctos/article/download/110061/72147/244366)).
- **Work:** [bakeries](https://www.ostia-antica.org/dict/topics/bakeries/bakeries.htm), the [donkey mill of Nonius Zethus](https://www.ostia-antica.org/museums/mus-vm-mc-zethus.htm), the [poultry seller](https://www.ostia-antica.org/museum-ostia/inv-134.htm), the
  [builders' guild](https://www.ostia-antica.org/regio1/12/12-1.htm), the [grain measurers](https://ostiaantica.cultura.gov.it/en/trails/grain-and-bread/), the [coachmen and their mules](https://www.ostia-antica.org/regio2/2/2-3.htm), the
  [firemen from Rome](https://ostia-antica.org/regio2/5/5-1.htm).
- **People:** the [midwife of tomb 100](https://www.romanports.org/en/isola-sacra-tombs/tomb-100-0.html), [Junia Libertas](https://ostia-antica.org/dict/topics/golden/golden-7.htm), the [Gamalas](https://journal.fi/arctos/article/download/85928/44802/130445), the
  [chronicle](https://ostia-antica.org/dict/topics/fasti/fasti.htm), the [relief with two writers](https://brentnongbri.com/2024/08/11/a-relief-from-ostia-showing-writers-at-desks/), the [boys at nuts](https://www.ostia-antica.org/museums/mus-bm-daphnus.htm), the
  [water pipes](https://ostia-antica.org/dict/topics/water/water.htm).

**Made up.** How many people, carts and ships there were and when they came, everyone's day, what was done in the guilds' offices, where the lamps hung, how the ships
were built in detail. How many of each trade were enslaved or freed is an estimate, as for Pompeii.

**How it is made.** `life.mjs` works out the opening hours, the lamps and one picture of the ground's light (the sky's share, and what the lamps by doors, in bars and at bakers'
add), in place of Pompeii's traced light; `quay.mjs` moors the ships, built by `../ships.mjs`, which Pompeii's harbour now shares (its files came out the same to the byte).
In the app `ostia-work.ts` has the people at a fixed task; `cities.ts` says how the town's squares, baths and roads are used; everything else is Pompeii's code. The list has
`format` 4, so phone apps from before this step ask for an update when Ostia is opened.

**Speed,** on the desktop: 7 to 17 ms a frame on the full tier (the bakery's street up to 24), against 3 to 14 before the people came; 2 to 9 ms on the light tier. Pompeii's crossroads took 18 to 25 ms in the same hour. Not tried on a
phone.

**Mended on the way.** Rooms are a stop brighter by day once one is inside. Three back lanes that led nowhere are joined to the streets, and our own lanes no longer run through houses.

**Not in step 4:** people to follow by name, a tour, a quiz; guard dogs; the sound of water and oars; anyone up the stairs or in the quarter across the river.

### Step 5: people to follow, a tour and a quiz (built 2026-12-25, on the website since then: PR #173)

**What one sees.** "Follow…" has four people, invented but typical, each with nine to eleven stops from first light to night. Their days cross: the porter unloads the African's
ship, the African buys a goose from the poultry seller, and at night the fireman finds the porter at the bar.

| Who | What they show |
|---|---|
| Felix, a porter | Enslaved and hired out by the day; sacks and jars from the quay to the Great Warehouse and to the warehouse of Epagathus and Epaphroditus |
| Cornelia Chreste, who sells poultry | Freed, with a shop of her own: her former owner, her daughter born free, her tomb |
| Saturninus, from Africa | Free but no citizen; sees to a shipowner's business: the office, the forum, a rented room, the wind |
| Vitalis, a fireman | Freed without full rights, which he gets by serving: drill, baths, the night round |

"Tours…" has **A day in Rome's port**, 12 stops from the air at 8:45 to the lamps at 20:33, and the last one in Compare: where the sea went. **How well do you know Ostia?** asks ten of
25 questions; "See it in 3D" goes to the place each answer is about. The tour and the quiz are also in the app's own lists. All texts are in five languages.

**What is known, and where from.** Checked for this step:

- **Trade:** the [Square of the Corporations](https://www.ostia-antica.org/regio2/7/7-4.htm) and its offices ([Sullecthum](https://www.ostia-antica.org/piazzale/p-s23.htm), [Carthage](https://www.ostia-antica.org/piazzale/p-s18.htm), [Sabratha](https://www.ostia-antica.org/piazzale/p-s14.htm)), the
  [Great Warehouse](https://www.ostia-antica.org/regio2/9/9-7.htm), the [grain measurers](https://www.ostia-antica.org/regio1/19/19-1.htm), [cargoes and voyages](https://ostia-antica.org/introduction/cargoes-ships-navigation.htm), [sailing in winter](https://www.romanports.org/en/articles/human-interest/156-winter-shipping.html),
  a [sailor's letter about the grain ships](https://www.attalus.org/docs/select1/p113.html), the [poultry shop's relief](https://www.ostia-antica.org/museum-ostia/inv-134.htm).
- **The firemen:** their [barracks](https://ostia-antica.org/regio2/5/5-1.htm), [Claudius's cohort](https://cts.perseids.org/read/latinLit/phi1348/abo015/perseus-eng2/25), the [law on their duties](https://ostia-antica.org/dict/topics/caserma/digesta.htm), [why they were in the harbours](https://www.ostia-antica.org/dict/topics/caserma/harbours.htm), the
  [citizenship they earned](https://en.wikipedia.org/wiki/Lex_Visellia), the [tired man's graffito](https://www.ostia-antica.org/dict/topics/caserma/graffiti-guardhouse.htm) (from a guardhouse in Rome, decades later).
- **Enslaved, freed, foreign:** [collars](https://daily.jstor.org/slave-collars-in-ancient-rome/) (mostly of the 300s and 400s, and the story says so), [who worked in the ports](https://cambridge.org/core/journals/annales-histoire-sciences-sociales-english-edition/article/work-statuses-of-slaves-and-freedmen-in-the-great-ports-of-the-roman-world-first-century-bcesecond-century-ce/D54FA70B9F33DA6C34CD2C67A1447FF2),
  the [estimates of the population](https://ostia-antica.org/dict/topics/population/population-composition.htm), the [edict of 212](https://en.wikipedia.org/wiki/Constitutio_Antoniniana), the [tombs by the Porta Laurentina](https://ostia-antica.org/dict/plnec/plnec.htm).
- **Places:** the [theatre](https://www.ostia-antica.org/regio2/7/7-2.htm), the [House of Diana](https://www.ostia-antica.org/regio1/3/3-3.htm), the [bar](https://www.ostia-antica.org/regio1/2/2-5.htm), the [bakery](https://www.ostia-antica.org/regio1/3/3-1.htm), the [Seven Spheres](https://www.ostia-antica.org/regio2/8/8-6.htm) and the other [shrines of
  Mithras](https://www.ostia-antica.org/dict/topics/mithraea/intro.htm), the [Serapeum](https://www.ostia-antica.org/regio3/17/17-4.htm), the [Forum Baths](https://www.ostia-antica.org/regio1/12/12-6.htm), the [Baths of Neptune](https://www.ostia-antica.org/regio2/4/4-2.htm), [how it was dug out](https://ostia-antica.org/dict/topics/excavations/excavations16.htm)
  and [what became of it](https://ostia-antica.org/introduction/ostia-later.htm).

**Made up.** The four people, their names and their hours. The stories say so, and where historians don't know or don't agree.

**How it is made.** `ostia-lives.ts` and `ostia-life-texts.ts`, `ostia-tour.ts` and `ostia-tour-texts.ts`, `ostia-quiz.ts`; the camera, the panels and the quiz are Pompeii's code, which now asks which city
it is in. A stop may have a way of its own (`way` in `lives.ts`) where the network of streets doesn't reach. Three places the streets didn't lead to were joined to them: the Square of the
Guilds, the barracks' gate and the lane by the Capitolium. Sacks and jars are carried on the shoulder. `scripts/test/ostia-tour.mjs` walks the four days on the walking map and
checks that they meet, that nobody goes through a wall or comes late, and that every stop and question leads somewhere. No new data, no downloads, no new `format`.

**Speed,** on the desktop: as before (forum 7.4 ms a frame, the bar 8.3, the mill 10.7 on the full tier; the live site gave 7.4, 8.0 and 10.6 in the same hour); following someone 7.5 to 10.3. Not tried on a phone.

**Not in step 5:** guard dogs; the sound of water and oars; anyone up the stairs or in the quarter across the river; tours as links.

### After step 5: lanterns, and feet on the ground (built 2026-12-25)

From a phone: the fireman's way to the bar was too dark, and a man in the bar's doorway floated.

- **Lanterns** (`lanterns.ts`, in both cities). The streets had no lights of their own, so whoever went out at night carried a light or had one carried. Bronze lanterns, a round base and a lid with an oil lamp between
  them and chains to hold it by, were [found at Herculaneum and Pompeii](https://penelope.uchicago.edu/Thayer/E/Roman/Texts/secondary/SMIGRA*/Laterna.html); their panes were of horn or bladder. From about 20 minutes after sunset the four to follow, those with them and whoever is
  followed have one, and half of the others who are out (that half is a guess). It hangs from the right hand of whoever walks or stands, and is set down beside whoever talks.
  Up to 48 are drawn. The three nearest light the street, first of all that of whoever is followed: worked out for each point as it is drawn, without shadows, so their light went through walls (until [2026-12-27](#walls-stop-the-lamplight-built-2026-12-27)).
- **The eye at night** opens up to 0.9 of a stop further in a narrow street with no lamp near, and less far beside lamps.
- **Feet on the ground.** The ground's height was looked up at the middle of a 35 cm square. In the bar's doorway that lay on top of the counter's end, 46 cm up. It is now looked up right where somebody is.

`scripts/test/ostia-life.mjs` checks who has a lantern and when, and that nobody stands on what is beside them. **Speed,** on the desktop: the same with and without the lanterns' light (the bar 7.5 ms a frame, the mill 9.9, the night round 7.1). Not tried on a phone.

### After step 5: upstairs in two houses (checked 2026-12-26, built 2026-12-27)

**Before.** 531 stairs behind street doors, all placed by rule: OpenStreetMap maps no stairs and no floors. Only their first two steps could be climbed.

**What the finds say.** Hardly any upper floor is left ([houses in Ostia](https://ostia-antica.org/dict/topics/houses/houses-intro.htm)). The best evidence:

| Building | Stairs | Above the ground floor |
|---|---|---|
| [House of the Painted Vaults](https://www.ostia-antica.org/regio3/5/5-1.htm) (about 120 to 128) | Travertine, from the street at the north-east corner; a brick altar in a niche of the landing; on to a second upper floor | A corridor with rooms on both sides, like the floor below; a short corridor to a bathroom, a kitchen with its counter and a latrine that drained to the kitchen below; brick floors in a herringbone. Generally taken for a lodging house |
| [House of Diana](https://www.ostia-antica.org/regio1/3/3-3.htm) (about 150) | Travertine, at the south-east corner: a first flight of 16 steps, 5 left of the second; another from the Via dei Balconi | Walls about 1 m high: a hall, a room with a latrine or kitchen over the ground floor's latrine, small painted rooms, a corridor with niches for statues, a narrow balcony. The ground floor's walls, 0.9 to 1 m thick, carried more floors |
| [Garden Houses](https://www.ostia-antica.org/regio3/9/9.htm) (from about 125) | Inner ones to the first floor, outer ones further up | Lead pipes and drains upstairs in the middle blocks, so probably latrines; four floors worked out from walls 60 cm thick |

**Life upstairs.** The night watch had to tell every tenant to keep water in the flat ([Digest 1.15.3.4](https://ostia-antica.org/dict/topics/caserma/digesta.htm)). Several tenants could share one flat round a middle room, the *medianum*
(Digest 9.3.5.2, quoted on the page on houses). Martial tells that he lived three high flights up (1.117). Furniture was found upstairs only at Herculaneum, in the
[Casa a Graticcio](https://pompeiiinpictures.com/herculaneum/Ins%203/Herculaneum%203%2014.htm): beds, wall cupboards, a small marble table, a cupboard that was also the household shrine. No page read gives sizes, storey heights, or tells of window glass at Ostia.

**Built.**

1. **The House of Diana, from the street to a room under the roof.** The stairs at the south-east corner, 16 steps and 9 to the first floor. There, after the finds: the hall with its large
   bricks and two rooms north of it (herringbone), the corridor with three niches, the long room with three doors, the corner room with two windows just above the floor, small painted rooms to
   the west, a kitchen or lavatory over the drain, the narrow balcony. Two floors further up, closed off, and then one poor room to let, imagined and marked so, with a view down the street and over the roofs.
2. **The House of the Painted Vaults, both floors.** The made-up shops are gone. On the ground floor: the corridor through the middle, a saloon with five windows, the bar at the north-west corner,
   the room with the painted vault, a bathroom, a kitchen, a store under the stairs. Upstairs, by its own stairs with the altar on the landing: a corridor, seven rooms for guests, a bathroom,
   a kitchen and a latrine. The order of the rooms on the east side isn't told on the page, so it is a guess. A later cistern is left out, and so are the erotic scenes of one room.
3. **The other stairs** stay as they are, and nothing changes in Today.

What is ours, and said on the cards: every size, the storeys' heights, the colours, the drawing and order of the pictures on the vault, the statues, the tubs, and all the furniture (after the Casa a Graticcio).

**How it works.**

- `upstairs.mjs` draws both houses. Their rooms are in the rooms' file, each with its floor's and its ceiling's height; `city.json` lists them under `upper`, and under `floors` where one goes from floor to floor.
- `walk.mjs` makes one more map for each upper floor (20 cm squares, 1.7 KB for all four), in `floors-<mark>.bin`. A way goes from map to map by the stairs. Where a landing ends over the steps
  below, the map is shut: at first a way led straight across and the walker went down instead of up.
- Tapping a flight, on a step or on its front, goes to the next floor up, or down when seen from above. "Back to the street" and the cards work on every floor. In Today a walker upstairs is set down on the ground.
- Two floors may meet with a crack of a centimetre between them. A walker whose frame ended right there fell through, so in these two houses nobody drops more than a step at once.
- The pieces of a room's wall now overlap by a centimetre, in all of Ostia's rooms: against the sky a hair of daylight showed between them.

**Checked in the page** (a headless browser on the desktop): up and down both houses by tapping, from the street to the top room and back, on both tiers and with WebGL 2; no step higher than 26 cm. Frame times are as on the live site
(about 15 to 16 ms before the House of Diana at 1600 × 900, full tier; 12 to 24 ms upstairs). A phone downloads 0.3 MB more. Not tried on a phone. Seen on the way, and the same on the live site: the first look at a new part of the town can stand
still for up to 3 seconds in a fresh browser.

**Not there yet:** the Garden Houses' upper floors. Neighbours 7 to 60 m off hide the sea there, and the walls seen from them are blank in the app; those walls should get windows some time when the files are made again.

### Who lives upstairs (built 2026-12-27)

Fifteen people live in the two houses, each with a day from midnight to midnight. They and their days are invented, and every card says so; what the cards tell of laws, poets and finds is not.

| Where | Who |
|---|---|
| House of Diana, under the roof | A porter, his wife who mends clothes, her father (once enslaved) and a girl who fetches the water |
| House of Diana, first floor | The woman who rents the floor and lets its rooms, the enslaved woman who works for her, a clerk, a midwife, and Saturninus, one of the four to follow, who now has his room here |
| House of the Painted Vaults | The innkeeper, the enslaved woman who works there, a Greek trader, two sailors, a woman waiting for a ship to Africa |

**What is known, and where from.**

- Under the roof: [Juvenal's third satire](https://www.poetryintranslation.com/PITBR/Latin/JuvenalSatires3.php) on the fire that the top floor hears of last, and on what a poor man named Cordus owned;
  [Martial 12.32](https://www.tertullian.org/fathers/martial_epigrams_book12.htm) on a family put out on 1 July.
- Renting: the Digest on a house rented whole and let room by room, and on a neighbour's building that takes the light ([19.2](https://droitromain.univ-grenoble-alpes.fr/Anglica/D19_Scott.htm)); on what is thrown
  from windows ([9.3](https://droitromain.univ-grenoble-alpes.fr/Anglica/D9_Scott.htm)); on what innkeepers answer for ([4.9](https://droitromain.univ-grenoble-alpes.fr/Anglica/D4_Scott.htm)).
- Guests: the [scratched walls of the House of the Painted Vaults](https://ostia-antica.org/graffiti/regio3/casa-delle-volte-dipinte/casa-delle-volte-dipinte.htm), and the Greek trader's prayer to Hermes and the ships in the
  [House of the Aurighi](https://ostia-antica.org/graffiti/regio3/caseggiato-degli-aurighi-apartment/caseggiato-degli-aurighi-apartment.htm).
- The midwife: the relief of [tomb 100 on the Isola Sacra](https://www.romanports.org/en/isola-sacra-tombs/tomb-100-0.html).

**How it works.**

- `tenants.ts` holds the places in each house (beds, seats, the hearth, the windows), the ways between them and everyone's day as a list of "until this hour, here, doing this". It finds the way from place to place, up and down the stairs.
  Whoever goes out leaves by the street door and is back at the given hour.
- They are drawn only for a walker within 40 m, with the farm and harbour people's code (`country.ts`). New in `gait.ts` and `tools.ts`: lying down, eating and writing; blankets, mats, brooms, water jugs, mending and bread.
- After dark lamps burn where people sit, and whoever goes about the house carries a lantern.
- Saturninus's room was on the ground floor by rule; following him, the camera now goes up the stairs with him.
- Rooms no longer brighten all at once at sunrise, but over a little more than an hour.
- No file of the town changed: this is code only.

**Checked in the page** (a headless browser on the desktop, both tiers): all fifteen at their hours, a tap on each, the lamps, and Saturninus followed up and down the stairs. Frame times at 1600 × 900: 7 to 13 ms on the full tier, 2 to 4 ms on the light one.
Not tried on a phone. `scripts/test/ostia-tenants.mjs` checks that every day hangs together, that the ways keep to the floors, that nobody walks through anybody, that there is light after dark, and the cards.

**Not perfect:** only the three nearest lamps and lanterns light a room. (A lamp's light also went through walls; see the next section.)

### Walls stop the lamplight (built 2026-12-27)

The lamps by the doors stand still, so their light is worked out ahead of time, walls and all. Lanterns move, and the lamps upstairs burn at hours of their own, so theirs is worked out as the picture is drawn, and it went through walls and
floors: a lamp on the first floor lit the room next door, the one above and the street.

- **How** (`lampshade.ts`, in both cities, both tiers and both renderers). Each of the three lights that light the town at once has a small picture of how near the first wall is in every direction: six sides of a cube, 128 dots each, side by side.
  A point is lit if nothing nearer is in its way. Up to nine dots are read about it, compared along the surface it lies on, which gives soft edges and no false shade on flat walls.
- **What stops light:** walls, floors, roofs, doors and big boards. Furniture, jars, trees and people don't: the lamps' own stands and tables threw harsh black shade over the whole room.
- **What it costs.** The town's triangles within 10.6 m of a light (some 800 to 8,600) are gathered when it has moved 1.6 m, one light a frame; a light's part of the picture is drawn again only when it has moved, on the light tier at most every other frame.
- **Street lamps** no longer light floors and rooms upstairs in Ostia: their light, kept for one height above the street, had leaked in along the front walls (`below` in `townlight.ts`).
- **The eye** no longer counts lamps behind a wall, and opens a little further upstairs where no lamp shines in: passages there are really dark now.

**Speed,** on the desktop at 1600 × 900, this version's build against the one before it, turn about, once the town had settled. Middle values in ms a frame:

| | Before | With the walls |
|---|---|---|
| Full tier: hall upstairs, street, street at noon | 6.4, 7.9, 8.9 | 6.6, 8.3, 9.1 |
| Light tier: the same | 2.0, 2.6, 2.9 | 2.0, 2.5, 2.9 |
| Light tier with WebGL 2: Pompeii's crossroads | 3.1 to 3.3 | 3.3 to 3.6 |

One start of the browser differs from the next by as much. Within one, lanterns lit or put out, standing or walking make no difference, at 3840 × 2160 either. Not tried on a phone.

Switching the shade off in the page is no fair comparison, as the look-up stays: against the real version before, the first try cost up to 0.9 ms, by day too. What helped: the list of lights once a frame and not once an object; four of the nine
dots first, and the rest only where those disagree; only the light that moved drawn again; and the triangles not marked `DynamicDrawUsage`, with which three.js sends them to the graphics card at every draw (0.95 ms a redraw, now 0.17).

`scripts/test/lampshade.mjs` checks on the towns' own walls that no lamp shines through a floor or a ceiling, that whoever sits up after dark has a lamp in sight, and that a lantern before a door in Pompeii lights only part of what is round it.

**Not perfect:** still only the three nearest lights at once, and people and furniture throw no shade from them.

### No white flashes (built 2026-12-27)

A jump from day to night could turn the whole view white, for seconds where frames are slow, as they are just after a town has opened. The eye opens several hundred times further at night, so whatever still holds the day's light is far too bright. Three
faults, all older than the walls above:

- **The clouds** (`clouds.ts`). Their picture of the whole sky is drawn a strip a frame, so the day's clouds stood in the night sky for 8 to 16 frames, some 6,000 times too bright, and the glow spread them over everything. On every device, and at any time:
  at 60 frames a second it was a quarter of a second. Now each round is drawn in the light of one hour, and shown as bright as that light has become since. Once settled, the sky is the same as before, dot for dot.
- **The lamps' picture** (`townlight.ts`). Until it had been fetched, the Sun's light thrown back by the walls was shown with the lamps' strength, and the whole street glowed orange: half a second here, longer on a slow connection, and for good if it could
  not be read. Now there is none until the right one is there, and the other way round in the morning.
- **The shadows on the light tier** (`ahead.ts`). While today's ruins and Compare are made ready, a step could use up the redraw that was due for the people walking, and the shadows were those of a few things only: rooms and streets lay in full sunlight for a
  frame or two: 16 times in Ostia's first 18 seconds, 44 times in Pompeii's first 24. Now the redraw waits for the frame's own picture, and the step for the shadows' own programs has a camera of its own (three.js draws a light's shadows once a frame for each camera).

**Checked in the page**, every frame's brightness measured: Pompeii on both tiers and Ostia, night and day by turns, the clock dragged through dusk, and the lamps' picture held back for 3.5 s. No white, no blinks. Not tried on a phone.
`scripts/test/flash.mjs` checks all three with a renderer that only notes what it is asked for; it fails with any of the three put back.

### Round the fountains, up the stairs, a lamp of one's own (built 2026-12-28)

Three things Diego found in Ostia on a phone; two of them were in Pompeii too.

- **People walked through the fountains.** Their ways follow the middle of the pavements, where the basins stand: 24 of Ostia's 27 fountains and 21 of Pompeii's 22 were walked through, and whoever came for water came through the stone. Now every way goes round
  them (`detour.ts`): from a few steps before to a few steps after, by the shorter side, and not between the basin and the house behind it unless there is no other way. Those who draw water stand before the basin, a shop's customers beside one that stands before
  the shop, and whoever is pushed aside in a crowd is not pushed into it. The dogs and Pompeii's visitors of today do the same; carts and pack animals already did. Ostia's plan file (`city.json`) now has each basin's box on the ground (`box`, the street's side first); no other file changed.
- **The stairs were hard to find.** Both houses have them behind a street door of their own, as the real ones had, but "Go to" ends in the yard or in a room. In such a house, and up to 14 m from it, a button now leads up the stairs a floor at a time, and from the top
  floor down; the street door has a sign when one is near. At the top of a flight one looks to where there is the most room, not at the wall.
- **Passages were nearly black after dark**, since walls stop the lamplight. Under a roof with no lamp near, the walker now has a small lamp of their own (`Lanterns.own`, `ownLamp` in `viewer.ts`): its light only, no flame to be seen. It comes on in the
  24 minutes after sunset, is weaker with a wall close ahead and the wider the eye is open, and stays out in the streets, by other lamps and while following someone. The passage behind the yard of the House of Diana at 20:15: mean brightness 4 of 255 before, 30 now. It takes one of the three lights that shine at once.

**Checked in the page** at a phone's size, on both tiers: people watched at eight basins in both cities, none in the stone; both houses climbed with the button alone. Frame times with the lamp and without were the same on this computer (2.7 ms on the light tier, about 8 ms on the full one). Not tried on a phone.
`scripts/test/detour.mjs` checks everybody's ways in both towns against the basins.

**Not perfect:** in some places the pavements in the towns' data run along a house wall or just inside it, and people walk half in the wall there: about 2% of all steps in Ostia, 1% in Pompeii. That is older than this.

## Phase 7: a third city, Tenochtitlan (agreed 2027-01-01; steps 1 and 2 built)

**The idea:** the capital of the Mexica (Aztecs) in 1519, on its island in Lake Texcoco, with its twin Tlatelolco. It is the city whose
reconstruction set the look (see [the photoreal look](#the-photoreal-look)), and the first one here that isn't Roman.

### What there is to build from

| What | Source | Licence | What it is good for |
|---|---|---|---|
| The island, its shore, the main canals, streets and causeways, the aqueducts, the four quarters, the palaces, over today's streets | [Hanns J. Prem's plan](https://commons.wikimedia.org/wiki/File:Tenochtitlan_solo.png), by a scholar of ancient Mexico, 2009 | CC BY-SA 3.0 | **The base.** Today's streets lie under it, so it can be put in its true place. 2,199 × 2,477 px, about 2.6 m of ground to a pixel; its lines are drawn thick, so expect some 10 m either way. 4.0 MB |
| The lake, its western shore, the causeways to the mainland, the dike, the small islands | [The same author's plan of the lake](https://commons.wikimedia.org/wiki/File:Tenochtitlan_Plano.jpg) | CC BY-SA 3.0 | The surroundings. 0.3 MB |
| The names and places of some fifty wards | [The same author, after Alfonso Caso (1956)](https://commons.wikimedia.org/wiki/File:Barrios_Tenochtitlan_OSM2.png) | CC BY-SA 3.0 | Names on the map. 2.4 MB |
| What has been dug out | OpenStreetMap | ODbL | The Great Temple wall by wall with its building stages II to VII marked; some 30 outlines at Tlatelolco; the small windows in the pavement. Little else: the city lies under Mexico City |
| The mountains round the valley | [INEGI](https://www.inegi.org.mx/inegi/terminos.html) and SRTM, through the [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) | Free, with INEGI named and our changes stated | The horizon with Popocatépetl. Not the city's own ground, which has sunk by metres since |
| How houses, boats, stalls, clothes and reeds can be made | [cdmx-eagle](https://github.com/nim442/cdmx-eagle), the copy on Diego's computer | MIT | Generators for thatch, canoes, market stalls, pots, baskets, cloaks and hair, to be adapted. **Not its plan:** it squeezes the distances and says that it invents the shore and the city |

**To cite, not to trace:** Thomas Kole's [Portrait of Tenochtitlan](https://tenochtitlan.thomaskole.nl/) (its pictures are CC BY 4.0; no plan or model is offered), Calnek's, González
Aparicio's and Marquina's plans, INAH's reports. The maps of 1524 and about 1550 are old enough to be free, but too rough to measure from.

### What is known, and how well

- **Size:** estimates run from [7.5 km²](https://estudiosamericanos.revistas.csic.es/index.php/estudiosamericanos/article/download/778/773/774) and [9.4 km²](https://dialnet.unirioja.es/descarga/articulo/8205553.pdf) to 13.5 km²; Prem's outline measures about 12 km² (measured here by eye). Pompeii inside its walls has 0.66 km².
- **People:** from 75,000 to 95,000 (Jiménez Martínez 2022) to 200,000 and more. The app's card says 200,000; the 3D city should give the range.
- **The sacred precinct:** most often given as 460 × 430 m, by others as 350 to 450 m a side. Sahagún counts 78 buildings; a handful are dug out in part: the Great Temple, the House of the Eagles,
  the round temple of Ehecatl (about 36 m), the ball court, the great skull rack, the calmecac. Whether a wall went round it is disputed.
- **The Great Temple:** about 82 m a side and 45 m high in its last stage by one account, 100 × 80 m and 60 m with its two shrines by another. The last stage was pulled down to the floor, so its height is an estimate.
  It faces west, its axis about 5½° off true ([Šprajc 1999](https://iaps.zrc-sazu.si/sites/default/files/sprajctemplomayor.pdf)).
- **Causeways:** the one to Iztapalapa was dug through: [15 to 20 m wide on top](https://revistas.inah.gob.mx/index.php/anales/article/view/7238/8081), a canal on each side.
- **Houses:** plots of 100 to 500 m², one or more small one-room houses round a yard, seldom with a door to the street (Valero de García Lascurain 1990, CC BY 4.0). Moctezuma's palace covered about 2.4 ha.
- **Not known:** where almost any ordinary house stood. That would be 20,000 plots or more, placed by rule and marked as imagined.

**Not read:** UNAM's pages on the precinct and the city didn't answer (error 503), and INAH's pages on the single buildings couldn't be reached. They come before the precinct is built.

### What carries over from Pompeii and Ostia

- **Carries over:** the viewer, light, sky, water, walking, people's bodies and their days, lanterns, sound, tours, quiz, Compare, How sure are we?, and the download on first opening.
- **New:** courtyard houses of adobe with flat and thatched roofs; stepped temples; canals as streets, with canoes; raised gardens; dress, hair and tools; tours and texts.
- **The hard part is the size.** Both towns are made of houses each with a mesh of its own. At 12 km² that can't be downloaded, so the houses have to come from some forty designs drawn again and again, as the trees are now.
- **No carts and no beasts of burden:** loads went by canoe and on people's backs, so that part of the work falls away.

### Proposed, and agreed on 2027-01-01

1. **When:** autumn 1519, just before the Spaniards arrived on 8 November: the rains over, the maize ripe, the volcanoes clear. No single day is known, so the cards say the date is our choice.
2. **How much:** the whole island from the air; on foot and by canoe the precinct, the quarter round it, one canal with its gardens, and Tlatelolco with its market.
3. **Human sacrifice:** told plainly in words on the cards, with what was found and what is disputed. The skull rack stands where it was dug out. No scene of it.
4. **Today:** the streets of Mexico City as a plan on the ground, with the ruins that can be seen and a few landmarks as plain blocks.

**In six steps:** the ground plan with the lake, causeways and mountains; the houses and gardens; the precinct, palaces and Tlatelolco; streets, canals, walking and canoes; people, market, lamps and sound;
tour, quiz and people to follow. Steps 1 to 3 are each about the size of an Ostia step or larger.

**Licences to keep apart:** what is traced from Prem's plans stays in a file of its own under CC BY-SA 3.0, apart from OpenStreetMap's data under the ODbL. Mexican law asks for INAH's
[permit](https://tramites.inah.gob.mx/Descargables/INAH_01_004_A_y_B_REPRODUCCION_MONUMENTOS.pdf) to reproduce monuments for commercial ends; the app earns nothing, so it shouldn't apply, but nothing read speaks of reconstructions. This is a reading of the texts, not legal advice.

### Step 1: the ground plan (built 2027-01-01, on the website since then: PR #202)

Seen from above only, in autumn 1519 and today: the lake, the island, the causeways, the mountains.

- **1519:** the shore, 31 km of canals, the main streets and the five causeways are Prem's, put in their true place by today's streets under his plan. So are the dike, the aqueduct, the small islands and the
  squares. The Great Temple (82 m a side, 45 m high with its shrines) and its twin at Tlatelolco stand over their ruins as plain steps, a smaller one in each of the four quarters.
  Between the streets lie 11,539 house plots on 444 ha and 13,092 garden beds on 1,104 ha, by rule and marked as imagined; the lanes, small canals and 84 wooden bridges too.
- **Today:** the picture of the streets on the ground, the two dug-out sites, the houses round them as plain blocks, the Cathedral, the Latin American Tower, the Palace of Fine Arts and the Monument to the Revolution.
- **The mountains** are the real ones, 120 × 107 km at 600 m to a square, with Popocatépetl and Iztaccíhuatl under snow. The lakes beyond Prem's plan are an estimate from the ground's height today.
- **Cards** in five languages for 28 places and for every kind of ground, 23 names on the map, 11 places to go to. The Great Temple's card tells of the people killed there, and that their number is disputed.
- **Left out for now** (`sketch` in `cities.ts`): walking, people, tours and sound. It opens at 15:30, when the low sun shows the temples, and the clock doesn't speak of Roman hours.
- **Its files:** 6.1 MB, which the phone apps read from the website the first time it is opened, as Ostia's. The privacy pages say so.
- **Licences:** 1519 and today share no mesh. What is traced from Prem is in `scripts/data/city3d/tenochtitlan/prem.ts` (CC BY-SA 3.0), which the app's code never takes in; the meshes, the shore and the picture of 1519
  made from it are under the same licence, and today's part under the ODbL. `SOURCES.md` and the credits say which is which.
- **Not known, or not good enough yet:** the causeways' widths (15 to 20 m where one was dug; the others are drawn a little narrower, by guess); how the small canals ran; whether a wall stood round the precinct (none is drawn);
  the names on the map lie one over the other when seen from low down; the gardens are flat, without plants.

### Step 2: the houses and gardens (built 2027-01-02)

Every plot has its houses and every garden bed its crops, still seen from above only. All of it is imagined, by rule, and every card says so.

- **Houses:** 34,295 on the plots and garden ends, with yard walls, steam baths and maize bins: about 12,000 of adobe, 9,600 coated with lime, 11,500 huts of cane and straw and 1,042 houses of the great, 182 of them
  with a second storey. A common family's room has 8 to 40 m². Near the two centres 20 of 100 have a roof of straw, further out 57. Counted by rooms there is place for some 171,000 people, between the estimates of 75,000 and 200,000.
- **Gardens:** 52,549 patches of ripe maize, amaranth, beans and squash, marigolds, chillies and greens on the beds, with 51,069 willows, capulins, tejocotes, magueys, nopals and reeds.
- **How so many are drawn:** a house is 17 bytes (where, how large, which way, what kind), 1.2 MB for all, and there are two sets of shapes. One plain shape with a painted door serves every house of a 400 m square in one draw, and from
  above 380 m the whole city in one. Within 120 m (70 on the light tier) 14 shapes with real doors, beams, thatch, jars and hearths take its place. A shape's corners are shares of the house's size plus metres, so a door stays a door's size.
  Crops are ragged blocks with rows from afar, and plants one by one within 62 m.
- **Cards** in five languages for the four kinds of house, the yard wall, the steam bath, the maize bin and the six crops. A tap finds the piece itself (`Homes.hit`), not the ground under it.
- **Its files:** 8.3 MB in all (6.1 MB before).
- **Speed** on Diego's desktop, headless, ms a frame (Ostia's for comparison): full tier 8.9 over the city (10.0), 5 to 6 low over the houses (10), 9.2 over the gardens, 6.2 moving (11.2); light tier at a phone’s size 0.8 to 1.8 (2.1 to 4.5). Not tried on a phone.
- **Not known, or not good enough yet:** wall heights, how high the beds stood over the water and how tall the willows were are guesses, and so is the share of each kind of house. Plants near by and the blocks of crops further off
  differ in tone, which shows as a line on the beds when flying low. The roofs carry no flowers yet, though writers speak of them. The small islands have no trees.

**What it rests on:**

- **Plots, rooms and roofs:** plots of 100 to 500 m² with one or several houses round a yard, of one room and 10 to 40 m² (Calnek, through [Valero de García Lascurain 1990](https://estudiosamericanos.revistas.csic.es/index.php/estudiosamericanos/article/download/778/773/774)). The same
  article has the order from straw to adobe with beamed roofs, flat roofs in the middle and huts further out, plants on the roofs, the hanging of canes in the doorway (Torquemada), and the second storey kept for great lords and valiant captains on
  pain of death (Durán).
- **Houses of kin in one walled yard:** [Smith, Heath-Smith and Montiel 1999, on Yautepec](https://www.latinamericanstudies.org/aztecs/aztec-houses.pdf).
- **Huts in the gardens, 7.3 to 11.9 m², and remains of amaranth, quelites, epazote, chilli and maize:** [Mejía Appel and Jiménez González on Xochimilco, Arqueología 67](https://www.revistas.inah.gob.mx/index.php/arqueologia/article/download/22391/23909/48597).
- **The beds' size and crops, the willows at their edges:** [Wikipedia, Chinampa](https://en.wikipedia.org/wiki/Chinampa). Five to seven people to a house: Calnek 1972 ([record](https://ehrafarchaeology.yale.edu/traditions/nu93/documents/026)).
- **Lime on the houses of the great:** [Wikipedia, Aztec architecture](https://en.wikipedia.org/wiki/Aztec_architecture).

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

- **Phone speed is unmeasured** since v0.84.0 and v0.85.0 added the street level and the houses. Diego's phone checks
  for both are open.
- **v0.87.0's facade detail and street life aren't checked on a phone in the app:** they add about 500,000 vertices to
  the town. The renderer test drew the same town and crossroads at 49 to 60 fps on Diego's phone, without the people,
  the sky, the labels and the houses' insides.
- **The look target can't be rebuilt from the repository alone:** it needs the Poly Haven downloads (`polyhaven.mjs`)
  and MakeHuman's data copied from the Tenochtitlan repository.
- **iOS:** the v0.84.0 and v0.85.0 iOS builds were cancelled for lack of a macOS runner. In v0.86.0 the iOS build ran
  and passed, but the TestFlight upload is skipped until the App Store Connect secrets are set. This affects the whole
  app, not only the 3D city.

## All open questions

| # | Question | Phase |
|---|---|---|
| 1 | Better people: answered, MakeHuman's CC0 bodies (Phase 3, step 1) | 3 |
| 2 | Sound: answered, eight recordings, CC0 or public domain, off until tapped (Phase 3, step 4) | 3 |
| 3 | People to follow: answered, invented but typical (Phase 3, step 4) | 3 |
| 4 | How to show enslaved people: answered (Phase 3, step 4) | 3 |
| 5 | Phase 3 in one release or two? | 3 |
| 6 | A date slider for the farming year, and the default day: answered, 15 October by default, the slider as the phase's last step | 4 |
| 7 | How far outside the walls to build, and the data for the ancient landscape: answered, about a kilometre, traced from Aiello and others 2024 | 4 |
| 8 | Show the eruption or not: answered, only in words, as the last stop of a tour, with no scene of it and no victims (Phase 5, step 1) | 5 |
| 9 | Is the fade between AD 79 and today still wanted? Answered: no, Compare does that job | 5 |
| 10 | Which second city, and the data for it. Answered: Ostia, about AD 200; blank blocks by rule; the phone apps download it on first opening (Phase 6) | 6 |
| 11 | Were the permission letters sent, and was there a reply? | Data |
| 12 | Use the CyArk scan to check heights? | Data |
| 13 | Ship the facade detail and street life before Look 1: answered, yes, as v0.87.0 in today's renderer | Before Look 1 |
| 14 | Should the apps carry only the light tier? Answered: no, a fast phone takes the full tier (question 21). Phones never load the 1024 px pictures, so the apps carry 8.3 MB they don't use; leaving them out is a possible saving (Phase 5's `lean.mjs` could do it) | Look 2 |
| 15 | May desktops stream about 40 MB more after the first view, beyond the 30 MB limit? Answered: not needed, they stream 8.3 MB | Look 2 |
| 16 | How sure are we? in a photoreal town: is the colour view enough, or should imagined parts be marked in the normal view too? | Look 1 |
| 17 | Download Khronos's KTX-Software (Apache 2.0) to compress the textures? Answered: no, ordinary JPEG pictures do (see Look 2) | Look 2 |
| 18 | If the new renderer's WebGL 2 path is too slow on phones, keep today's renderer for the light tier? Answered: it isn't, on Diego's phone (60 fps; see Look 1), so both tiers use the new renderer; a mid-range phone is checked in Look 4 | Look 1 |
| 19 | The generated files in git: each rebuild of the town adds about 20 MB to the repository's history (257 MB now). Keep them in git, move them to Git LFS, or build them during deployment? Look 2 didn't need a rebuild and adds 10 MB of pictures; nor did Look 3, whose light is in files of its own (11 MB, again at each change of the meshes); still open for the next rebuild | Look 4 |
| 20 | Where the people's animations come from: a CC0 set (such as Quaternius's), or posed in Blender on MakeHuman's game rig? Answered: neither; `gait.ts` works them out in the app from how the joints turn through a step, so there is nothing to download and every body walks in its own proportions | 3 |
| 21 | Phones that keep up with the full tier (a flagship holds about 60 fps walking since the ray fix): give it to them, or keep every phone on the light tier? Answered: chosen by each device's measured frame times (`TierWatch`, see Look 1) | Look 1 |
| 22 | A third city: Tenochtitlan in autumn 1519? How much of it on foot, and how to speak of human sacrifice. Answered on 2027-01-01: yes, as proposed in Phase 7 | 7 |

## Where the code lives

| Path | What |
|---|---|
| `scripts/data/city3d/osm.mjs`, `geom.mjs`, `mesh.mjs` | Shared: reading OpenStreetMap, 2D geometry, meshes in tiles |
| `scripts/data/city3d/facade.mjs` | Shared: the facade detail of both builds (eaves and rafters, doors, shutters, balconies, notices) |
| `scripts/data/city3d/lookdev/` | The look target in Blender: `scene.py` (the scene, its materials, sky and renders), `people.py`, `plants.py`, `polyhaven.mjs` (fetches the CC0 textures into `.cache/lookdev/polyhaven`) |
| `docs/pompeii-3d/` | The look target's five views |
| `scripts/data/city3d/pompeii/extract.mjs`, `build.mjs` | The crossroads in detail (v0.82.0) |
| `scripts/data/city3d/pompeii/extract-city.mjs`, `build-city.mjs` | The whole town (v0.83.0 on): blocks, plots, landmarks, street level, house rooms |
| `scripts/data/city3d/pompeii/places.json`, `town.json` | The cards' texts in five languages, and options for named houses |
| `scripts/data/city3d/pompeii/osm-crossroads.json`, `osm-city.json` | The kept OpenStreetMap extracts |
| `public/data/city3d/pompeii/` | The built plans (`crossroads.json`, `city.json`) and meshes (`crossroads.bin`, `city.bin`, `city-in.bin`) |
| `src/city3d/viewer.ts` | The viewer: loading, Fly and Walk, Compare, How sure, cards, labels, Go to |
| `src/city3d/day.ts`, `streets.ts`, `crowd.ts` | AD 79's people: everyone's day; the streets as a network and the ways along them; those near you, going about it, and the children's games |
| `src/city3d/people.ts`, `walkers.ts`, `wear.ts`, `folk.ts`, `folk-look.ts`, `gait.ts` | Today's visitors; what all walkers share; what everyone wears; who is drawn, near to far; how they are drawn; how they move |
| `scripts/data/city3d/hours.mjs`, `src/city3d/shops.ts`, `night.ts` | When each shop opens and closes; the shops' boards; the stars, the Moon and the lamps |
| `src/city3d/lanterns.ts` | The lanterns people carry after dark, and which of them light the street |
| `src/city3d/lampshade.ts`, `rays.ts`, `scripts/test/lampshade.mjs` | What walls stop of the light of lanterns and of the lamps upstairs; how the walls near a place are found; the check |
| `src/city3d/detour.ts`, `scripts/test/detour.mjs` | The way round fountains and basins, for people and dogs; its check |
| `scripts/test/flash.mjs` | The check that no hour's light is shown with another's brightness: clouds, lamps, shadows |
| `src/city3d/beast-day.ts`, `animals.ts` | The animals and carts: their trips and their day; those near you, on their way |
| `src/city3d/lives.ts`, `life-texts.ts`, `follow.ts` | The four people to follow: their stops, their stories, the camera and the panel |
| `src/city3d/tour-stops.ts`, `tour-texts.ts`, `tour.ts` | The guided tours: their stops, what is told there, the panel (Phase 5) |
| `src/city3d/quiz.ts`, `sure.ts` | The quiz's questions; How sure are we? in words (Phase 5) |
| `src/city3d/ahead.ts` | Today's ruins and Compare made ready while AD 79 is looked at (Phase 5) |
| `scripts/data/city3d/pompeii/gate.mjs` | The Herculaneum Gate and the water tower (Phase 5) |
| `scripts/data/city3d/tenochtitlan/`, `src/city3d/site-tenochtitlan.ts`, `scripts/test/tenochtitlan.mjs` | Tenochtitlan's ground plan (Phase 7, step 1): `prem.ts` has the lines of 1519 (CC BY-SA 3.0), `extract.mjs` today's map, `relief.mjs` the mountains, `texts.mjs` the cards, `build-plan.mjs` the meshes, `homes.mjs` the houses, crops and trees on them (step 2) and `land.mjs` the pictures of the ground; the lake and the land round it; the check |
| `src/city3d/homes.ts`, `homes-shapes.ts`, `homes-look.ts`, `beds.ts`, `lake-plants.ts` | Tenochtitlan's houses: which shape each has and what a tap finds, the shapes, how they are painted; the crops near by, plant by plant; the trees and crops themselves (Phase 7, step 2) |
| `scripts/app/lean.mjs`, `src/native/sitefile.ts` | What the phone apps leave out and read from the website when it is asked for |
| `src/city3d/roles.ts`, `folk-cards.ts` | Who is enslaved, freed or free; what a tap on somebody tells |
| `src/city3d/hear.ts`, `sound.ts`, `sounds.ts` | What can be heard from where one stands, how it is played, the recordings |
| `src/city3d/beasts.ts`, `beast-look.ts`, `beast-gait.ts`, `beast-cards.ts` | How they are drawn, how they move, what a tap on one tells |
| `scripts/data/city3d/beasts.py`, `public/data/city3d/beasts/` | The Blender script that builds the animals, the cart and the mill, and its file |
| `scripts/data/city3d/townsfolk.py`, `public/data/city3d/people/` | The script that dresses the people in Blender (cloth simulation) and packs them for the app, and its files |
| `src/city3d/surface.ts`, `colours.ts`, `scans.ts`, `scans.json` | The surfaces: the scans with their wear and weather, the paint, the pictures' loading, the list of layers |
| `scripts/data/city3d/textures.mjs`, `public/data/city3d/scans/` | The script that makes the scanned surfaces' pictures, and the pictures |
| `scripts/data/city3d/walk.mjs`, `src/city3d/walkmap.ts` | Where one can walk, worked out from the meshes (after the two builds), and the app's search for the way; its files are `walk.bin` and, outside the walls, `walk-tombs.bin`, `walk-misteri.bin` and `walk-farm.bin` |
| `scripts/data/city3d/light.mjs`, `src/city3d/townlight.ts` | The town's light worked out ahead of time (after the two builds), and the app's look-up of it; its files are `light.*`, `sky-*`, `sun-*` and `lamps-*` beside the meshes |
| `scripts/data/city3d/ostia/life.mjs`, `scripts/data/city3d/ships.mjs`, `src/city3d/ostia-work.ts`, `ostia-cards.ts`, `scripts/test/ostia-life.mjs` | Ostia's life (Phase 6, step 4): opening hours, lamps and their light; the ships of both harbours; who works where; what a tap tells; its checks |
| `src/city3d/tenants.ts`, `tenant-cards.ts`, `scripts/test/ostia-tenants.mjs` | Who lives upstairs in Ostia's two houses: their places and their days, what a tap tells, their checks |
| `src/city3d/ostia-lives.ts`, `ostia-life-texts.ts`, `ostia-tour.ts`, `ostia-tour-texts.ts`, `ostia-quiz.ts`, `scripts/test/ostia-tour.mjs` | Ostia's people to follow, its tour and its quiz (Phase 6, step 5), and their checks |
| `src/city3d/plants.ts`, `grow.ts`, `leaves.ts` | The trees and shrubs: which version of each is drawn, how they are grown, how they are drawn |
| `scripts/data/city3d/pompeii/build-port.mjs`, `port-texts.mjs` | What stands outside the walls, and its cards (Phase 4); its files are `port.json` and `port.bin` |
| `scripts/data/city3d/pompeii/build-villas.mjs`, `villa-plans.mjs`, `villa-texts.mjs`, `extract-villas.mjs`, `frieze.py` | The road of tombs, the villas and the farm (Phase 4, step 3): the builder, the plans, the cards, the map's extract, the painted room's figures; the files are `villas.json`, `villas.bin` and `frieze.jpg` |
| `scripts/data/city3d/pompeii/outside.mjs` | What the two builders outside the walls share |
| `scripts/data/city3d/land.mjs`, `src/city3d/site.ts`, `fields.ts` | The fields round the town and where every plant stands (after the builds); the land's shape and the fields' layout, which both the script and the app use; its files are `land-*.jpg`, `plants.bin` and `crops.bin` |
| `scripts/data/city3d/pompeii/plots.mjs` | The ground farmed inside the walls: where, what grew there, the cards (and those of the fields outside) |
| `src/city3d/crops.ts`, `strips.ts` | What is grown in rows: which plants stand near the walker, how the rows are drawn further off |
| `src/city3d/look.ts`, `shade.ts`, `beams.ts`, `clouds.ts` | The Sun's and the sky's light, the haze and the colours; the full tier's shadows and finish, and the choice of tier; the sunbeams; the clouds |
| `src/city3d/materials.ts`, `scenery.ts`, `sun.ts`, `cities.ts` | Materials and colours, the land and Vesuvius, the Sun, the list of cities |
| `scripts/test/smoke.mjs`, section 92; `scripts/test/day.mjs`, `beasts.mjs`, `country.mjs`, `fields.mjs` | The browser checks of the 3D city; the checks of the people's day, of the animals', of the land outside and of what is grown, without a browser |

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
- [Poly Haven's licence (CC0)](https://polyhaven.com/license), for the textures and skies of the photoreal look
- [The MakeHuman community's licence for its assets (CC0)](https://www.makehumancommunity.org/about/license.html)
- [Martial, Epigrams 4.8](https://www.thelatinlibrary.com/martial/mart4.shtml) and [14.223](https://www.thelatinlibrary.com/martial/mart14.shtml), and [Juvenal, Satire 3](https://www.thelatinlibrary.com/juvenal/3.shtml), for the hours of the day and the night
- [The site's opening hours](https://pompeiisites.org/en/visiting-info/timetables-and-tickets/)
- [Pompeii's painted notices (World History Encyclopedia)](https://www.worldhistory.org/article/467/pompeii-graffiti-signs--electoral-notices), for the late drinkers
- [Sir William Gell, Pompeiana (1832)](https://digi.ub.uni-heidelberg.de/diglit/gell1832bd1/0144), for the lamps found in the Forum Baths
- [Pompeii's park on the bakery dug in 2023](https://pompeiisites.org/en/?p=50244)
- [Miko Flohr on the fulleries of Roman Italy](https://books.openedition.org/pcjb/5127), and [the painted pillar of the fullery at VI 8, 20](https://imss.fi.it/pompei/natura/ena7.html)
- [Matthew Notarian on Pompeii's street fountains (AJA 127, 2023)](https://www.journals.uchicago.edu/doi/10.1086/722233)
- [Seneca, On Clemency 1.24](https://en.wikisource.org/wiki/Of_Clemency/Book_I); [the loaf stamped by Celer](https://en.wikipedia.org/wiki/Herculaneum_loaf); [the inscription of the Temple of Isis](https://pages.uoregon.edu/klio/im/re/Pompeii/pompeii.iseum.inscr)
- [Elections in Pompeii (Naples museum)](https://artsandculture.google.com/story/elections-in-pompeii-national-archaeological-museum-of-naples/tgUBNHEcEscIJg?hl=en), [when they were held](https://www.antiquitatem.com/en/pompeii-electoral-graffiti-aedile-iivir/)
- [Children's drawings found in 2024](https://www.smithsonianmag.com/smart-news/the-children-of-pompeii-saw-gladiators-fight-to-the-death-and-they-drew-graffiti-about-it-180984432/)
- [Aiello and others on Pompeii's coast in AD 79 (Land 13(8), 2024)](https://doi.org/10.3390/land13081198), and [Strabo, Geography 5.4](https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Strabo/5D*.html), for the harbour
- [Jessica Venner on the farmed plots inside Pompeii (Journal of Roman Archaeology 38, 2025)](https://doi.org/10.1017/S1047759425100573), [Jashemski's "Produce Gardens"](https://doi.org/10.1017/9781139033022.005), and [the vineyard by the amphitheatre (pompeii.pictures)](https://pompeii.pictures/R2/2%2005%2005%20p2.htm)
- [Columella, On Agriculture](https://archive.org/details/onagriculturewit01coluuoft) and [Pliny, Natural History 19](https://www.gutenberg.org/ebooks/61113), for the sowing and the cabbage of Pompeii; [the replanted vineyards (WineNews)](https://winenews.it/?p=402527)
- [Moregine (pompeii.pictures)](https://pompeii.pictures/VF/Villa_050%20Scafati%20Contrada%20Murecine,%20Fondo%20Cascone%20p1.htm) and [the sanctuary at Bottaro](https://www.pompeii.pictures/Temples/SancALocCBottaro.htm)
- [KTX-Software, Khronos's tools for KTX2 textures](https://github.com/KhronosGroup/KTX-Software)
