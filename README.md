# Mundora

Mundora is a detailed, colourful, installable world globe (PWA). Stack any of ~140 map filters, morph between 14
projections, travel through 123,000 years of borders and a billion years of plate tectonics, and leave it
spinning full-screen as an ambient display. In English, Spanish (Latin America's, or Spain's words), Portuguese
(Brazil), French and German.

It was called Atlas Globe until v0.43.5, when the website took the apps' name and icon. The repository and the
address stay `globe`; the saved data keeps its `atlas-globe:` keys (so nobody's progress is lost), the code its
`window.atlas`, and the map style and theme called Atlas keep that word (a school atlas's look, not the app's name).
A backup made as Atlas Globe still opens.

- **App:** https://divaor.github.io/globe/ (GitHub Pages, deployed from `main`)
- **Install:** open it in Chrome, Edge or Safari, then "Install app" / "Add to Home Screen". Works offline after the first visit.

| | |
|---|---|
| ![Political globe](docs/screenshots/globe.jpg) | ![Robinson projection](docs/screenshots/robinson.jpg) |
| ![Earth at night](docs/screenshots/night.jpg) | ![Köppen climate](docs/screenshots/climate.jpg) |
| ![Borders in 1400](docs/screenshots/history.jpg) | ![Pangea](docs/screenshots/pangea.jpg) |
| ![Flags on the map](docs/screenshots/flags.jpg) | ![Live layers](docs/screenshots/live.jpg) |

## What it does

- **Getting around (v0.41.1):** five tabs at the bottom: **Map** (filters, projection, map style and states, 3D
  terrain, search, and the tools: measuring, comparing, true size, Compare two filters, your own data, the 4K
  wallpaper), **Explore** (time travel, legacies of the past, space, the travel guide, art, nature, the Earth's inside,
  the deep, ambient mode), **Today** (in the middle), **Learn** (Master the world, Quiz, guided tours, On this day, your progress) and
  **Play** (map games, Fill the map, Put it on the map). Each opens its list above itself. The button top right holds
  Settings, your data on another device, sharing, saving a picture or a phone wallpaper, full screen (in a browser)
  and About. One bar above the map: a chip per filter, the top one carrying its legend's ⌃. Zoom and locate on the
  right. A first visit (not from a link) gets three short cards: how to move the globe and the language, Today, and
  where to start.
- **Store-ready (v0.48.0):** the website has its own pages in the five languages: a privacy policy in plain words
  (nothing is collected; what stays on the device; the services read live and what each is asked; the location,
  rounded to about 10 km for iNaturalist and otherwise used on the device only), help and support (questions and
  answers, and where to ask), and the credits. About links to them in the app's language. **Support Mundora**: a
  Ko-fi button in the round button's list and in About, on the website only (never in the apps). Legacies of the past
  names the country the device is in (from its location, asked once, with the phone's region if refused) instead of
  guessing from the phone's language. Today's reads are one list. Typing an answer on a phone (Outline, Master the
  world's outlines, flags and landmarks), the picture shrinks so the card stays above the keyboard. Everything the
  stores ask for is in `store/`: listings, screenshots in every language, and the answers for their forms.
- **Tonight's sky and the solar system to tap through (v0.49.0):** Explore → Tonight's sky (also from Space, the
  sky view, Today and the search box): from your location (asked once, kept on the device rounded to about 10 km) or
  any point tapped on the globe. **The Moon** as it looks from there now, drawn from its real map, lit and turned as you
  see it (a crescent lies like a bowl near the equator, stands up in the north, turns over in the south), with its
  phase, how much is lit, its age, where it is ("34° up in the south-east"), when it rises, is highest and sets, its
  distance, the next four phases and the next 30 nights. **Where to look:** the sky all around the horizon with the
  Sun, the Moon and the planets. **The planets tonight:** when and where each is best, how bright, and how it looks
  in a telescope (all side by side at one magnification; Venus's and Mercury's phases, Mars's face, Saturn's rings at
  their tilt, Jupiter's four big moons where they are tonight). **Point your telescope at:** the best clusters,
  nebulae and galaxies high in the dark hours, by eye, binoculars or telescope, and the Moon's glare. **How dark it
  gets:** sunset, the twilights, the dark hours without the Moon. A slider moves through the night (▶ plays it), a
  date picks another night; the globe shows night, the half of the Earth that sees the Moon, and where it is overhead.
  Times are the place's own. Worked out on the device (Meeus and the IAU's rotation models, checked against known
  eclipses, sunrises and Meeus's worked examples in `scripts/test/tonight.mjs`). **Around the globe:** the Moon beside
  the Earth where it really is and the Sun the way its light comes from: tap the Moon to go there, the Sun for the
  solar system, where a tapped planet takes you to it. Saturn wears its rings; a planet's moons sit around it (tap one
  to go there); behind a moon, its planet to scale (Saturn is 23 times as wide as Titan; tap it to go back). The globe
  floats in dark space in the light theme too.
- **The Android app's top (v0.49.1):** the app opened with an Android title bar ("Mundora" over a squeezed splash
  picture) above the page: edge-to-edge was turned on while the launch theme was still on the window. The app's own
  theme now comes first, and the launch theme hands over to it (postSplashScreenTheme) with no picture behind the
  views.
- **The solar system when you zoom all the way out (v0.50.0):** the Sun, the moons and the planets no longer sit
  around the globe at every zoom. They show once you zoom all the way out, and the zoom then goes on until the whole
  neighbourhood fits. Everything is where it is now, at its real size and distance, in the world's own frame (turn the
  globe and they turn with it). Around a planet, its moons go round on their real orbits, fitted to JPL Horizons'
  positions for 2024–2030 (`scripts/data/space/build-moon-orbits.mjs`). Around a moon, its planet shows to scale (Saturn
  is 23 times as wide as Titan, 1.2 million km away), with its sister moons and all their orbits; the Earth's Moon goes
  round on its own orbit. The Sun is always there, at the screen's edge the way its light comes from, with its distance.
  A planet in front of the world you look at turns see-through where it covers it, with its edge drawn. Anything off
  the screen has an arrow at the edge with its name. Tap a moon or a planet to go there, the Sun for the solar system.
  Saturn wears its rings at any zoom. Each moon keeps the same face to its planet, as it really does (checked in
  `scripts/test/tonight.mjs`).
- **Zoomed all the way out, two touches (v0.50.1):** the world you look at, by then a speck, gets a glow and its name so
  you can find it among its moons. The Sun and the arrows at the screen's edge also keep clear of the tab bar and the
  world's bar.
- **Moving your data into the app (v0.50.2):** bringing back a backup in the iOS or Android app now waits until the
  app's own copy of your data is written in full before starting again, so the copy matches and nothing removed comes
  back. In the apps the file picker takes any file (some phones' pickers greyed out a .json backup); one that isn't a
  backup is turned away. Checked in `scripts/test/native.mjs` with a slow stand-in for the app's storage. The Apps
  workflow can also roll an Android build out to Play's testers itself (release *rollout*), not only leave a draft.
- **Locked, followed and played (v0.51.0):** the solar system around the globe, once zoomed out, gets two controls.
  **The lock** (on the zoom buttons): *Lock to the orbit* keeps the orbit's pole straight up and the camera still in
  space, so the moons' orbits lie level and stay where they are while the world turns under them; a drag turns the
  view round the orbit's pole and up or down. *Follow* the planet (from a moon) or *the Sun* keeps that one put on the
  screen, so a moon's phases or a planet's seasons go by in front of you; you can zoom in and out while it follows.
  **The play bar** runs time at 1 hour, 1 day, 1 week, 1 month, 1 year or 10 years a second, shows the date, and
  comes back to now. The globe's night side is shaded while you look out there. Zooming on out past the moons shows
  the world's own orbit round the Sun, with the Sun at its real place: a dot with its name when it is that small (tap
  it for the solar system). Far out, a drag no longer spins everything right round.
- **Planets and moons (v0.52.0):** a screensaver that tours the solar system. In the screensaver's panel choose the
  worlds (any of 20 planets, dwarf planets and moons, or all, the planets or the moons), how to follow them (the Sun,
  their planet, locked to their orbit, or a mix), the time speed (1 hour to 1 year a second) and whether to shuffle
  them. It flies from one world to the next, follows each while time plays, glides in close and back out while it
  stays, and shows the world's name and a line about it (read aloud when that is on), with the date it is at. The
  time on each world is the seconds on each view in the screensaver's settings. Tap to stop: time comes back to now
  and the view goes back where it was. Also: zoomed out past the usual end, the map's own names (oceans, countries,
  cities) wait until the globe is near again, instead of being bigger than it; all the way out, the world's own mark
  keeps its name when a moon sits on it, with the moon's name just under it (a tap there still goes to the moon).
- **Ride along (v0.53.0):** a fourth way to lock the view, on the same button. The camera rides just behind the world,
  looking level and straight ahead at what it goes round (the Sun for a planet, its planet for a moon), so the orbit
  runs across the middle of the screen, the world is in front, low down, and what it goes round is ahead in the
  middle. Everything else is where it would be seen from there and at the size it would look: from the Moon the Earth
  is a small disc ahead, from Io Jupiter fills a good part of the sky, and the Sun and the other moons go round as time
  plays. The camera moves with the world, so what is ahead stays ahead through its year. Zooming moves the camera in
  or back; nearer, it looks further down so what is ahead stays above the world's edge; a drag looks round. The
  screensaver's Planets and moons tour can ride along too, and its mix takes turns at it. Also fixed: locking the view
  (any way) now lands exactly where the lock puts it; the last step of easing in was worked out but not drawn until
  something else redrew the map, so the orbit could stay a few degrees off level.
- **The Sun and its planets (v0.54.0):** the Sun is a world too, first in the Space panel ("Our star") and a tap away
  wherever it shows. It shines by itself: its surface (granules and sunspots, drawn for the app; the real one changes
  by the hour) has no night side, its edge is darker and a glow surrounds it; zoomed out, the planets go round it on
  their real orbits. Its lock follows a planet: the camera rides behind the Sun with the planet straight ahead and
  named, only the Sun's top in sight below so the planets stay clear, and the view turns with the planet as time plays;
  a tap on the planet goes there, riding along it with the Sun ahead (and a tap on the Sun from there comes back,
  following it). Riding along any world, the planets in view show where they are, in front of the Sun when they pass
  between. While time runs, the play bar tells how far round its orbit the world (or the planet followed) has gone
  since today: the share of the turn, the day of it in Earth days and in the planet's own days, the days left, and the
  whole turns done. Also fixed: riding along, every name is drawn after every disc (the Sun's name went under Jupiter
  from Io), and a name hidden behind a nearer body goes with it; the parts of Triton, Pluto and Charon no
  spacecraft saw are painted plain from the ground around them instead of black; and the stars behind the globe no
  longer wheel round with a planet's turning while time plays. They were lined up by the Earth's clock at the real
  moment for every world, from the side of the map the camera faced, so a locked camera (which keeps still while the
  world turns under it) swept them round once a day. Now locked, riding along or following, they are where the
  camera really looks at the moment shown, drifting only as it goes round the orbit (riding along, behind the Sun and
  the planets exactly); free, the camera turns with the world, and they keep still as before.
- **v0.54.1:** the play bar's count of days round the orbit adds up: the day gone and the days to go now make the
  turn as shown (they were rounded apart, so the Earth's could read "Day 0 of 365 · 366 to go"), in the planet's own
  days too; and there is no count for a moment before today.
- **The map on the GPU zoomed in too (v0.55.0):** while the map moves, the GPU draws it from a picture of the whole
  world (land, the filters' colours, lakes, coasts and borders), but past web zoom 3.6 that picture is too coarse, so
  every moving frame there was drawn as vectors: Regional languages over Central Asia, with its stripes and provinces,
  moved at 6 to 20 frames a second on a fast phone (62 ms a frame) against 120 zoomed out. Now a **close-up** is painted
  of the area around the view (the view with a margin, at the moving map's sharpness, the still map's line widths and
  stripes, the states and provinces drawn in, as solid lines as before), in strips of 256 rows in the page's idle time
  after a stop, so a touch never waits behind it; the GPU lays it over the world picture while the map moves. A move
  that leaves its area, or zooms well past its sharpness, draws vectors for a moment and paints a new one at once; with
  a data grid (rainfall, the satellite picture) there are two, under and over the grid, as for the world. Settings →
  Show the frame rate reads "GPU" there now.
- **Always on the GPU while the Earth moves (v0.56.0, Settings, off unless turned on):** zoomed in, a moving frame
  still went back to vectors whenever the close-up didn't cover the view (a move out of its area, a zoom well past its
  sharpness), and a new close-up painted mid-move held frames up while it was painted. With **Always on the GPU while
  the Earth moves** on (under Smooth motion), every moving frame of the Earth's map comes from the GPU: the last
  close-up of the same map where it reaches (painted at another level of detail will do), the world picture around it,
  softer for a moment; close-ups are painted only once the map stops (a paint under way waits while it moves), so
  nothing holds a moving frame up. Space and the other worlds are drawn their own way and are not changed. Six more
  filters are painted into the world pictures, so they move on the GPU too, with or without the switch: Landforms,
  Climate zones (Köppen), Vegetation zones, Time zones, Tectonic plates and Animal realms (the climate ones also draw
  only the areas in view). Still drawn as vectors while moving: Flags on the map, National colours and Day and night,
  whose pictures depend on the view or the time.
- **Map tiles: sharp and smooth while it moves (v0.57.0):** zoomed in, the moving map's picture on the GPU was one
  close-up of the area around the view, painted mid-move in strips that held frames up, and soft (frames while moving
  were drawn at half the screen's sharpness). Worse, with Always on the GPU an old close-up kept serving after the
  map had left its area, and its picture was a longitude/latitude box of which only a round area was painted: past
  it, parts of the map turned to the sea's colour for a moment, only the names left. Now the picture is a grid of
  **tiles**, as online maps do: squares of a longitude/latitude grid, painted once at the screen's sharpness (up to
  two pixels a CSS pixel) and kept (192 of them), the GPU drawing the block around the view from one atlas texture
  (256 slots, 64 MB; 64 on a phone with little memory), with a small index saying which slot holds which tile, so a
  tile keeps its slot while it stays near and a move only puts the new ones in. A tile is drawn straight from the
  shapes' degrees (a plain scaling, no projection point by point), about 1 to 3 ms on a laptop. They are painted one
  between frames while the map moves and in idle time when it stops, around the view for the next move; a missing
  one first shows its parent's quarter (zooming in) or its four children (zooming out), and else the world texture
  under it, never the sea. Moving frames from the GPU are now drawn at the screen's full resolution (frames drawn as
  vectors still at fewer pixels). The GPU taken away by the phone and given back is now survived: vectors
  meanwhile, then the map's pictures and the filters drawn with the GPU (rainfall, imagery) are made again.
- **Add-ons: music everywhere, listening questions, groups (v0.59.0):** made for a large classical-music pack (the
  pack itself is shared on its own, not shipped with the app).
  - **Background music** (`music`, `volume`) on a pack's quizzes, daily challenges, Fill the map sets and Master decks,
    not only its tours: one soundtrack (src/addons/soundtrack.ts) that fades out and waits while a question's, a
    target's or a card's own sound plays, and comes back after. The tours' music switch turns it off too; quizzes have
    the same ♫ button.
  - **Listening questions** (`"type": "listen"`): two to four sounds side by side, each with its own player, named A,
    B, C, D until the answer, to compare music ("Which of these is Baroque?", "Which one is by Haydn?").
  - **Groups** (`group`) put headings in a pack's lists of quizzes, tours, Custom stories, Fill the map sets and decks.
  - **A tour's quiz** (`quiz`): its last stop offers "Test yourself".
  - **The add-on kit** is built from the repository: `node scripts/addons/kit.mjs` writes the guide, the ids, the schema,
    the standalone checker, the sample and the verified recordings, and zips them.
- **Add-ons: clue by clue (v0.101.0):** made for the world-cinema pack (`addons/world-cinema`), for any pack.
  - **Clue-by-clue questions** (`"type": "clues"`): two to ten clues shown one at a time, each with an optional place,
    picture or sound. The places so far are numbered on the map and joined by a line, so a film, a life or a voyage is
    guessed from its journey; the answer says how many clues it took and shows the whole route with its names.
  - **The map between the card and the bar:** on a phone, an add-on's quizzes and tours now centre the map above the
    dock and its chips too, as the app's own lessons do.
  - **Pin names stay on the screen:** beside the pin on the side with room, a long one on two lines.
- **v0.59.1 (a fix from the phone test):** a quiz question's clip that starts by itself now shows as playing. Its
  player was made before it was on the page and stopped listening at the first change, so it showed ▶ and 0:00
  while the clip played, and the first tap paused it; it now keeps listening until the next frame.
- **The solar system holds still while time plays (v0.60.1):** zoomed out to the planets and turning freely, the
  camera keeps still in space and the world turns under it, so the planets move only along their orbits and the stars
  stay put. Before, the camera turned with the world: on the Sun at a day a second the whole solar system swung round
  the screen (once in 25 days of the Sun's turning), on the Earth once a second. Zoomed in, the map still holds still.
- **The telescope companion (v0.60.0, Tonight's sky):** what else is up tonight besides the Moon and the planets,
  and how to put a telescope on it.
  - **Deep sky:** 2,600 galaxies, nebulae, clusters and planetary nebulae (every Messier and Caldwell object and the
    brighter NGC and IC ones, from OpenNGC) and 86 showpiece double stars, listed by kind, by what you observe with
    (your telescope, binoculars or your eyes) and how easy each is from your sky, tonight in the dark hours or up now,
    with a search. ☆ adds one to tonight's plan.
  - **Find it:** where an object is right now, every second (altitude and azimuth with the air's bending, right
    ascension and declination of the day and of J2000, hour angle), when it rises, is highest and sets; a star-hop
    from a bright star in steps you can follow by hand ("3.9° down and to the right, about two fingers' width") with
    a chart drawn as the eye, the finder or the eyepiece shows the sky (upside down in a Newtonian, mirrored with a
    diagonal), stars to magnitude 8 and the finder's and eyepiece's circles; its height through the night; the
    eyepiece and filter to use and what to expect; a pointing table every 1, 5, 15 or 30 minutes; and **point with
    your phone**: held against the tube, an arrow says which way to turn and how far to raise, after a correction on
    the Moon or a bright star.
  - **My telescope:** ten common instruments to start from (binoculars to an 8-inch Schmidt-Cassegrain), aperture,
    focal length, eyepieces and Barlow, finder, mount and star diagonal; magnification, true field, exit pupil and
    the faintest star follow.
  - **Your sky:** how dark the sky is where you are and what that means tonight. It's estimated from the towns
    around (their populations, by Walker's law, with less light per person in poorer countries; checked against a
    world atlas of night-sky brightness): a city, suburban, countryside or truly dark sky, its Bortle class, a sky
    meter reading and the faintest star overhead, and which way a city's glow lies.
    - **Set it yourself**, place by place: pick the kind of sky, type a sky meter's reading, or **measure it with
      your eyes**. Eight charts of a familiar pattern high up show stars down to fainter and fainter limits; pick
      the one that looks like your sky, and the Moon's and twilight's light are taken off.
    - **The Moon** (Krisciunas & Schaefer's model: its phase, height and distance from each object) and **twilight**
      brighten the sky through the night. A chart shows the faintest star overhead hour by hour, with the darkest
      stretch and when the Moon is up.
    - The deep-sky list and Find it judge each object by **the sky behind it**: the Moon's light, a city's glow low
      in its direction and its height. The best time can be after the Moon sets, and the guide says how much
      brighter the Moon makes the sky there and how it looks once the Moon is down.
    - How many Messier objects show well tonight from here, here without the Moon, and under a truly dark sky.
    - **Darker skies nearby**, on land within 150 km, with "Plan from there".
    - Tips for the real setup: dark adaptation and red light, cooling the telescope, shielding from lamps, aiming
      away from the glow, which filters help, and what to observe with the Moon up.
    - In the sky view, **My sky** shows only the stars that sky lets through, under its glow.
  - **Observing log:** tonight's plan in the best order, "I saw it" with how it looked and notes, the Messier and
    Caldwell counts and 12 new badges (First light, the whole Messier catalogue…). Kept on the device and in backups.
  - **Night-vision red light** over the whole screen; **coming up in the sky** (eclipses as seen from the place, the
    Moon passing planets and bright stars, oppositions, Mercury's and Venus's best evenings and mornings, meteor
    showers' peaks with the Moon's light, supermoons, equinoxes; astronomy-engine); **the Moon in a telescope** (the
    craters, mountains and seas on tonight's terminator, named on the Moon); **clouds tonight**, hour by hour with the
    air's steadiness, transparency and dew, from Open-Meteo only once allowed (the place rounded to about 10 km).
  - **The sky view** zooms to half a degree with stars to magnitude 8, the whole catalogue drawn at its real size and
    angle (the stars from magnitude 6 to 6.5 no longer missing), the telescope's circles and the middle's
    coordinates, and can follow the phone. Also fixed: the place's
    time zone in Tonight's sky (Madrid and Mexico City got the wrong one).
- **Light pollution and asteroids passing close (v0.61.0):**
  - **Light pollution** (a globe filter under People, by City lights; also from Tonight's sky → Your sky, "Light
    pollution map"): how bright the night sky is overhead on a clear, moonless night, coloured by the Bortle scale from a truly
    dark sky to a city's centre; a tap reads the sky's brightness and its Bortle class. It is an estimate from every
    GeoNames town of 500 people or more and Walker's law for a town's glow, fitted to reference sky brightnesses at 15
    places round the world (within about a third of a magnitude), not a satellite picture. Your sky now starts from this map, then
    from the towns around for which way the glow lies, and still from your own star count or sky meter when given.
  - **Asteroids passing close** (Tonight's sky): the next ones and a page of all 261 passes until 2032 from NASA JPL,
    all of them or only those closer than the Moon or those you can see from your place: how close (in km and in the
    Moon's distance), how big, how fast, and whether you can see it, when, how high, which way and with what (the eye,
    binoculars, a small or a big telescope). None of these passes can hit the Earth. **See the flyby** opens the space
    view round the Earth zoomed out until the path fits, an hour a second, the path drawn with the stretch gone by
    solid, the asteroid named and how far it is in the play bar, its closest point marked (Apophis on 13 April 2029
    comes within 38,000 km, inside the ring of geostationary satellites). **See it in the sky** shows its path among
    the stars from your place with the times along it and where it is now. The close ones are also among the coming
    events. Worked out on the device from each asteroid's place and speed at closest approach (Kepler's problem round
    the Earth, checked against JPL Horizons within 0.3% three days either side).
- **v0.61.1 (two fixes from the phone test):** a tap in Switzerland near Liechtenstein was taken as Liechtenstein in
  Master the world and Fill the map: a tiny country won any tap within 26 px of it, even on a bigger one. On a bigger
  country a tiny one now wins only within 12 px (Fill the map rings them 9 px wide); in the sea, still 26. The solar
  system's play bar has a ✕: back to now, and the bar is put away until the neighbourhood next comes into view (zoomed
  in and out again, or another world). Paused on one world and then looking at another, its orbit line stayed (on
  the Sun, "Mars round the Sun"): it is worked out again for each world.
- **Asteroids round the Earth and their other passes (v0.62.0):** zoomed out round the Earth, every asteroid of the list
  within its days either side of closest approach at the moment shown is drawn on its way, its path dashed, named with
  how far it is; a tap shows its card (how far now, its closest approach, size, speed, and its other close passes), and
  the card plays its flyby. The play bar's ☄️ Asteroids lists the next ones from the moment shown, a tap for a flyby,
  and opens Tonight's sky's page of all of them. Each asteroid's other close passes (within 7.5 million km, 19.5 times
  the Moon's distance) from 1900 to 2200 come from JPL: the last one and the next one, each only when there is one
  ("about" when JPL's moment or distance for it is uncertain), and how many there are when it comes back again and
  again. Apophis last came this close on 14 April 1998 and comes back on 20 April 2051; 73 of the 248 asteroids never
  come this close otherwise, and say nothing of the kind.
- **Easier menus (v0.63.0):**
  - **Quiz cards scroll.** A question or a result with a lot of text (long notes, ten long questions in the result)
    scrolls inside its card, so Next, Done and Play again can always be reached; each new question starts at its top.
  - **Master the world in two steps.** With nothing played yet, it opens on its decks: eight cards, each saying what it
    asks ("The capital of every country"), with how far along it is once begun. A deck opens its own page, in order:
    what to practise (State capitals' country, the regions, Hard, territories), then Learn, Run and Marathon, then the
    progress (continents, Your world), with order, pace, typing, sounds and the reminder folded away under ⚙️ Settings.
    "‹ All decks" goes back. The panel opens where it was left.
  - **Add-ons fold by pack.** In Master the world, Fill the map, Quiz, Guided tours, Custom stories and the filters,
    Mundora's own content sits under 🌍 Mundora and each pack's under its own heading (its icon, name, Custom mark and
    how many). A menu's only pack starts open; with several, each starts folded (in Master, the one of the deck being
    played starts open). Opened or folded, a heading stays so on the device; a filter search opens the packs it finds
    something in.
- **Time machine: the whole Earth at a date (v0.65.0, the 🕰️ chip before the filters):** one date for the whole app,
  from today back to the Earth's birth, and the filters that have dates follow it. A link keeps the date (`#when=1492`,
  `#when=-500`, `#when=21ka`, `#when=66ma`, `#when=2.4ga`).
  - **The bar:** drag through bands (Precambrian to Modern), step or play through 54 important dates (The asteroid,
    The coldest point of the last ice age, The first cities and writing, Columbus reaches the Americas…), or type a
    date in any of the five languages ("1492", "500 BC", "21,000 years ago", "66 Ma"). Hide it and the date stays; ✕
    comes back to today.
  - **The Earth of the date:** from 10,000 BC the border map of the time (states and peoples, a tap for who held a
    place and what it is today); in the ice ages the ice sheets of North America and Europe, the land the lower sea
    left dry, with Beringia, Doggerland, Sundaland and Sahul named and today's coast dashed; before 2.6 million years
    ago Deep time's planet, its continents where they were. The political legend says what the colours mean.
  - **Cards follow the date (v0.88.2):** the open card of a place stays with that spot as the date changes (who held it
    then, the ice, the continents, today's country), and so do a city's (not founded, its height, ruins), Life in the
    past's and Religions through history's. Since v0.88.3 also a masterpiece's (where it was then, that step of its
    journey marked), that of a place's masterpieces and a magnetic pole's. A border map still loading is not waited for:
    the card says the new date at once, and who held the place when the map is there.
  - **The world then** (🌍 in the bar): people, CO₂, temperature, sea level and ice sheets at the date.
  - **Filters that follow the date** (their chip says what they show then; one with nothing that far back says "not
    yet" and its legend from when it has anything; one with no dates says "today" and, before the ice ages, is not
    drawn):
    - Population (each of today's countries, back to 10,000 BC; before 1800 HYDE's estimates);
    - Volcanoes (those erupting at the date, sized by the eruption; the last 57,000 years);
    - Life then (new, Fauna): the life of the date where its fossils were found, carried with the plates, from
      stromatolites to the dodo, and what was happening; a tap opens its story. The deep-past and ice-age legends have
      a "What lived then" button;
    - Companies (founded by then), Masterpieces (made by then and, from v0.67.0, where they were then), Architecture
      (buildings begun by then), World Heritage (the list in that year, those in danger then), Inventions (made by then,
      the new ones ringed), Where sports were born (what had happened by then, the new ones ringed), Who was born here (the people alive then), Botanical gardens (founded by then), Famous trees
      (growing then) and Where our food first grew (crops grown by then, their journeys so far);
    - Earthquakes by depth (those of that year, from 1970), The magnetic Earth (where the poles were, from 1590, and
      their paths), Underground wonders (craters made and mines opened by then; a crater striking then ringed),
      Hotspots and island chains (the volcanoes built by then), Shipwrecks (those sunk by then) and Drain the oceans
      (from the sea level of the date, from 798,000 years ago; from v0.68.0 a level picked or the player drains
      further, a button goes back to the date's level, and a new date starts again at its own);
    - the filters whose data has no dates (languages, climate, animals of today…) show today, marked "today".
  - **Which filters have data for the date, and their numbers (v0.66.0):** at a past date the Filters panel says how
    many filters have data for it, marks each with 🕰️ and the date (their description becomes what they show then),
    "today" or "from {the date their data starts}", and "Only these" lists just the ones with data; the chips and the
    active filters carry the same marks. Population gives its numbers of the date: the world's in its legend ("World:
    about 500 million" in 1492), each of today's countries' on the map under the names of the time ("6.4M Spain"), in
    the pointer's label, and in a tap's card ("People then, within today's borders: about 6.4 million", estimates to
    two figures). A tap's card at a date lists the other filters' values too, those that show today marked "(today)".
  - **Cities of the past (v0.68.0):** going back, the Time machine names the biggest cities of the date by itself,
    with their names of the time (Byzantium, Constantinople, Istanbul; Qosqo, Cuzco, Cusco), and a tap opens the
    city's card. The **Cities of the past** filter has 300 cities: today those still lived in and the ruins of
    those left (Ur, Troy, Teotihuacan), one under the sea (Heracleion) and those whose place is not sure; at a date the
    cities lived in then, sized by how many people lived there (historians' estimates), and the ruins of those already
    left. A city's card at a date says how many people lived there then, who ruled it (the border map of the date),
    which of its monuments stood then, which were already gone and which were not built yet (in 1 BC Teotihuacan has
    about 25,000 people and its Pyramid of the Sun is "not built yet (about 200)"), its last moments of history and the
    next, its height, its size, what it is today and its World Heritage site, with a chart of its people over time and
    See it at its height, which takes the date there. A city still lived in has its height from its past (up to 1800).
    The search finds a city by any of its names.
  - **Walk through Pompeii in 3D (preview, v0.82.0):** Pompeii's card has **Walk through it in 3D**: the crossroads
    of Via dell’Abbondanza and Via Stabiana as it was in AD 79 and as its ruins are today, built from OpenStreetMap's
    map of the ruins, wall by wall. **AD 79** shows the town painted and roofed: shop fronts and food bars along the
    main streets, with counters, jars, ovens and mills, houses with an atrium and a garden, the Stabian Baths' exercise
    court, basalt paving with the carts' ruts and stepping stones, and people walking about their day, stopping at
    shops, in tunics, long dresses, a toga or workers' clothes. **Today** shows the same walls as ruins, with tourists
    behind their guides; **Compare** splits the screen between the two with a line to drag. The Sun stands where it
    stood on a day in October AD 79 (astronomy-engine), with a slider for the time of day and the Roman hour; Vesuvius
    has one peak in AD 79 and Monte Somma beside today's cone. **Fly** over it or **Walk** its streets (tap the ground
    to go there; walls stop you), and tap a building for what it was and what is left of it. **How sure are we?**
    colours everything by what survives today, what was excavated and recorded, what is like other buildings of the
    time and what is imagined (after the London Charter and the Seville Principles). Since v0.82.1 the land comes up
    to the street around the model, nothing of a house that runs past its edge is left standing in the fields, and the
    time has its own line above the slider ("after sunset" at the end of the day).
    **The whole town (v0.83.0):** the view opens on all of Pompeii inside its walls from the air, Vesuvius behind it:
    every block, cut into houses and shops along the streets (OpenStreetMap's own outlines where it has them), the
    town wall with its eight gates, twelve towers and battlements, and the landmarks in simple forms: the forum and
    its colonnade, the temples on their podiums (Jupiter, Apollo, Isis…), the basilica, the market, the baths, the two
    theatres (the small one roofed), the amphitheatre with its sand, the Large Palaestra with its pool and plane trees,
    and the Quadriporticus. **Today** shows the ruins wall by wall where the town is dug, and fields, vineyards and
    trees over the third still buried; **Compare** works over the whole town. Every building has a card (58 with their
    own story: the landmarks, the gates and famous houses such as the Faun's and the Vettii's; the rest say what kind
    of place they were, or that they are still buried), names float over the landmarks, and **Go to…** flies to them.
    The crossroads keeps its detailed model and its people.
    **The street level and the first landmarks in detail (v0.84.0):** every street of the town now has its life: open
    shop fronts with counters, jars and amphorae (bakeries with their ovens and mills, fulleries with their vats),
    doors, upper windows and balconies, painted notices on the whitewashed walls, the public fountains on the corners
    (fifteen where OpenStreetMap maps them, more at the crossings of the part still buried), shrines to the crossroads
    gods, stepping stones across the carriageways, and people walking in every street, the busier the closer you are.
    The forum has its two-storey colonnade on three sides (its columns where OpenStreetMap maps them) and the open
    paving round the Temple of Jupiter between its two arches; the temples have moulded podiums, steps, columns, a
    beam and cornice and pediments, the Temple of Apollo standing peripteral in its colonnaded court; the basilica
    has its doors, its ring of great columns, half columns along its walls and the judges' platform; the Large
    Theatre its stage front with three doors and two storeys of columns, and stairs up through the seats; the
    amphitheatre its blind arches, a parapet round the top and the two double stairs up its west side. Tap a
    fountain, a shrine, a notice or the stepping stones for their story.
    **Houses to walk into and more landmarks in detail (v0.85.0):** walk in through the doors of nearly 500 houses:
    the narrow passage from the street, the atrium with its opening in the roof and the basin under it, the bedrooms
    and side rooms round it, the tablinum, the dining rooms and, in the larger houses, a garden behind, many with a
    colonnade round it. Where OpenStreetMap maps a house's courts they are used; the rest follow the usual plan. The
    House of the Faun has its two atria, the dancing faun in its basin and the four columns of its second atrium; the
    House of the Vettii its atrium open onto the colonnaded garden. Tap a room for what it was. More landmarks in
    detail: the Temple of Isis with its altar and the purgatorium over its holy water; the Small Theatre with windows
    along its sides, a wooden ceiling and three doors in its stage front; the Macellum with the shrine of the emperors
    up its steps, the fish counters and the shops along its side; the baths with their sanded exercise yards and
    colonnades and the round cold room rising over their roofs, the Stabian Baths with their swimming pool beside the
    yard; and the marble kerb round the Large Palaestra's pool.
    **Facade detail and street life (v0.87.0):** the street fronts have what filled their openings: a lava threshold
    at every door and shop, doors of two wooden leaves (some left ajar onto the passage), shops shut with their boards
    or open with the boards stood inside, and windows with stone sills and shutters, closed or folded back, or bars.
    The eaves reach further over the street, with the rafters' ends and a row of antefixes along the tiles. At the
    crossroads the paving is laid stone by stone, some 4,100 blocks of lava, each of its own size and tone, worn smooth
    and grooved by the carts' wheels; linen awnings on poles shade 31 shop fronts, the shops have their goods out
    (baskets of apples, pomegranates, figs, onions, olives or eggs, loaves, sacks and amphorae, and jugs on the bar
    counters), two carts stand by the kerb, and the houses have painted notices and wooden balconies like the rest of
    the town. Along the main streets every board, leaf and rafter is drawn in full, along the others more simply.
  - **Today's cities at past dates (v0.69.0):** today's big cities that already existed then appear too, in their
    own colour, with their names of the time (New Amsterdam before 1664, York before 1834, Edo before 1868, Bombay,
    Leningrad): the app's cities of 300,000 people or more and its capitals, each with the year it began as a town
    (written by hand, region by region, where Wikidata gives an administrative date) and its people over time from
    censuses and historians' estimates. Their card says how many people lived there then ("79,216 (the census of
    1800)", "About 120,000 (between the counts of 1810 and 1820)", or not counted yet), who ruled it, its names, how
    it began and how many times bigger it is today, with a chart of its people over time. The search finds them by
    their old names ("Bytown", "New Amsterdam") and goes to a date when they had them.
  - **Today's borders over the old map (v0.69.0):** at a past date the political map draws today's borders faintly
    dashed over the border map of the time, to see where cultures were (the Political map's "At a past date" option:
    today's borders, today's borders and names, or only the old map). The border maps also fill land the source
    left empty (East Thrace and Cyprus in 500 BC, Finland in 1300, Chukotka in 1938…), given to the polity that held
    it then or left unnamed.
  - **Life in the past (v0.69.0):** a filter of how people lived in each place of the date's border map, compared
    with where you live today: Where I would want to live (a score out of 100 from life expectancy, income, freedom
    from slavery and serfdom, reading and peace, with the best and the hardest places of the date), Life expectancy,
    Standard of living (income per person), What people ate, Government and Languages (their families). A tap opens
    the place's card: life expectancy and who reached 15 lived to, children dying before 5, income, food, who ruled,
    the languages, beliefs, reading, slavery, height, women's lives and a day of an ordinary person, each compared
    with home today ("Mexico today: 75 years"), and its rank ("Would you want to live here? 61 out of 100: number 4
    of 118 places in 1500"). Hand-written profiles of the cultures of the past (life expectancy, income in Maddison
    Project dollars, food, government, languages) and, from 1800, Gapminder's numbers by today's countries under each
    polity and Regimes of the World's governments.
  - **The old maps in your language (v0.115.0):** the countries, empires, cultures and peoples of the border maps have their
    names in Spanish, Portuguese, French and German on the map, on the cards, under the mouse, in the changes between two maps
    and in Life in the past ("Virreinato de Nueva España", "Heiliges Römisches Reich"). A people's own name stays as it is.
  - **The panel of a place (v0.113.0):** a short answer ends its label's line; a long one goes under it, across the
    panel; what goes with it (the same at home today) on a smaller line of its own.
  - **Play with time (v0.67.0):**
    - **The world when you were born** (The world then, 🌍): give your year (1900 to today, kept on this device only,
      with Forget my year) and the date goes there: "The world in 1985, the year you were born", with "Since you were
      born: …" and a card to share (people, CO₂ and warming then → now).
    - **Then and now** (⇄ in the bar): a tap shows today, another goes back to the date.
    - **The sky that night** (The world then, from 3000 BC): Tonight's sky's view of tonight's date in that year, from
      where the globe looks, the Moon and the planets where they were and the stars turned by the wobble of the
      Earth's axis; the pole star of the time is named ("Polaris, 3° from the pole" in 1492, Thuban near the pole in
      2800 BC).
    - **Guess the date** (Map games, and a daily round in Today): see below.
    - **Through time** (a screensaver playlist): from 1945 back to the Cambrian, twelve dates, each with the borders,
      ice and seas or continents of its date.
- **Companies of the world (v0.64.0, v0.64.1, Map → Filters → Culture):** where 11,358 companies of 204 countries are
  based, from Wikidata: the world's best known (4,880, loaded first) and each country's own (6,478, in the
  background). A dot is a town, in the colour of its best-known company's sector, bigger for more companies; colour by
  sector, by who owns it, by how far it reaches or by when it was founded, and show only one sector, one kind of owner
  or one reach.
  - **Who owns it:** listed on a stock exchange, privately held, state-owned (Pemex, Saudi Aramco, Equinor),
    co-operative or mutual (Crédit Agricole, Migros, Mondragon), or part of a group (SEAT in the Volkswagen Group).
  - **How far it reaches** (an estimate from where it works and where its subsidiaries are): worldwide, international,
    regional (a few countries), national or local.
  - **A tap** on a town lists its companies, the best known first; a company's card says where it is based, when it was
    founded, its sector and industry, who owns it (with the owners' shares), its reach, employees and subsidiaries,
    lists the companies above it and those it owns (each a tap away), and draws them on the map: red lines up to its
    owners, blue dashed lines down to what it owns. Search finds the companies and the towns they are based in.
  - **Three quizzes** (Learn → Quiz): Where is this company from? (four countries, three of the same part of the world;
    a name that gives its country away is never asked), Which company is the oldest? (four founded years apart) and
    Who owns it? (SEAT, Pixar, KFC…: four owners, none of the wrong ones owning it further up).
  - No logos: a company's picture is its headquarters, a shop or a product, with its licence.
- **Add-ons: anyone's content in Mundora (v0.58.0, Settings → Add-ons):**
  - **What they are.** An add-on is a content pack: one JSON file, or a zip of `addon.json` with its pictures and sounds. Anyone can make one, by hand or with an AI assistant, and share it as a file or a link (`#addon=<address>`). Everything a pack adds is marked **Custom**.
  - **Installing.** The app checks a pack before installing it and lists each problem with its place in the file. It shows what the pack adds and the websites its media come from. Packs are kept on the device (IndexedDB) and can be turned off, shared, updated from their address, or removed; achievements are kept after removal.
  - **What a pack can add, each where the app's own are:**
    - quizzes, daily challenges (in Today) and guided tours (Learn);
    - stories (Time travel → Custom stories);
    - Fill the map sets and Master the world decks;
    - filters on the Earth (Map → Filters → Add-ons) and on other worlds (in that world's bar);
    - achievements with tiers (Your progress).

    Its items and places are in the search, and those born or made on this day show in Today.
  - **Quizzes:** choice, true or false, which year, put in order, and tap the place on the map, on the Earth or on another world, the map's names hidden. A question can show a picture, play a sound, or show another world, the night sky or the solar system. Questions can also be made from the pack's items each round: guess the music, who made it, which era, which country, which year, where, which came first, which has more.
  - **Tours** fly between the Earth, the other worlds, the solar system (from above, or in 3D following a planet), the sky and the galaxy. They have pins, routes, shaded countries and the pack's filters. The soundtrack goes quieter while the voice reads; a stop can play a sound or change the music.
  - **Stories** play in the story engine: sides' areas (countries, circles, polygons, GeoJSON), moves by land, sea, air or space, events, items with cards, and steps on other worlds.
  - **The guide.** docs/ADDONS.md covers every field with examples, a section for AI assistants, and a plan for a big pack. docs/ADDONS-IDS.md lists every id: worlds, landing sites, countries, filters, constellations, stars, sky objects. docs/addon.schema.json is the format as a JSON Schema. `npm run addon:check -- <pack>` checks a pack as the app does.
  - **The sample.** "Voyager's Golden Record" (Settings → Add-ons → Try the sample add-on) uses every feature.
- **v0.58.1 (two fixes from the phone test):**
  - **Cyprus whole.** The north of Cyprus (with the Karpas peninsula) and the UN buffer zone were land of no country:
    tapping them in Fill the map was not Cyprus. They are part of Cyprus now, Somaliland part of Somalia and Baikonur
    part of Kazakhstan, as the UN and nearly every country count them (the British bases on Cyprus stay the United
    Kingdom's). The map, the games, the city list, the states layer, the border graph (Djibouti borders Somalia), the
    stories' areas, the animals' and plants' countries, the legacies and the travel guide were rebuilt with it.
  - **A moon's planet up close stays smooth.** Riding along Enceladus with Saturn ahead dropped a phone from 50 frames a
    second to 10: Saturn was painted again, pixel by pixel, on almost every frame. Its picture is now kept while it
    looks about the same (turned and scaled as the camera turns), painted at a lower resolution while the view moves or
    time plays and sharp again when all is still, and one much bigger than the screen is painted only where it shows.
- **v0.56.1 (two quiz fixes from the phone test):** Which came first? stopped at Check: the round put its four moments
  on the map, and moments of deep time have no place, so nothing after Check happened (no marks, no Next). Now they are
  checked and marked as in Put them in order, and Next goes on. And States and provinces asked for a state with its
  name written on the map (COAHUILA on Coahuila): the map's own names of states and provinces are now hidden while a map
  quiz asks, as the country and city names already were, and come back when it ends.
- **v0.54.3 (the Android app as smooth as the website, and its splash with the name):** many phones keep an app to
  60 frames a second (30 when the map is still) unless it asks for more, while their browser gets 120: the website
  felt smoother than the app. The app now asks for the screen's fastest refresh rate while the map is touched, and lets
  the phone choose again three seconds after the last touch and when it leaves the screen (only rates the screen
  changes to without a blink). **Settings → Show the frame rate** puts a small readout under the top bar, the same on
  the website and in the apps, to compare the two on one phone: while the map moves, the frames it draws a second, the
  time each takes on the page's side, whether the GPU drew it from its world texture (GPU) or the 2D canvas did (2D),
  and the pixel ratio; still, the last figures stay, dimmed. The phone's splash shows the page's own: the colour orb with "Mundora" under it, in the
  same place, and gives way to the page's splash as soon as the page is up (it was kept until the app had loaded), so
  the name and "Loading the world…" show while the app loads.
- **v0.54.2 (the Play listing from the repository):** the store descriptions in all six languages name the solar
  system (the planets and moons where they are, the Sun as a world, riding along a planet round it); the screenshots
  gain a seventh scene, following the Earth from the Sun with its year counting, and their captions stay on two lines
  (a long line makes the caption smaller). The **Store** workflow sends the listing to Google Play: each language's
  name and descriptions, the app's icon, the feature graphic and the phone screenshots made from that commit's build,
  and the contact details (`scripts/store/play.mjs`; *status* shows what Play has without changing it). Apps can send
  a build to Play's production track once Play allows it.
- **Fast, sturdy, accessible (v0.47.0):** the globe is on screen in under a second on a mid-range phone on 4G
  (it was six and a half): the rest of the app loads behind it. Text follows the phone's text size (iOS Dynamic Type
  too, and the map's names with it); every button has a 44-point target on a touch screen; text and buttons pass
  contrast in both themes; reduce motion (the phone's setting) stops flights, coasting, the screensaver's swaying and
  deep time's impacts. A screen reader hears what the map shows: the projection, the place in the middle, how close,
  the filters, the chosen country and, in time travel, the year; a move with the arrow keys or a new filter is read
  out. Offline, what needs an outside service says so at once instead of waiting; iNaturalist is asked at most 60
  times a minute, and Wikimedia's sites hear the app's name and version. **About and credits** lists all 95 sources
  in nine groups (maps, nature, the Earth, space, history, words, pictures, what is read live, the code), each with
  what it gives the app in plain words, who made it and its licence, in the app's language.
- **Languages (v0.42.0):** English, Spanish (Latin America's or Spain's), Portuguese (Brazil), French and German,
  like the phone unless one is picked in Settings or on the first visit's card. In Portuguese, French and German:
  every word of the app; the map's names (countries, states and provinces, cities, seas, rivers and mountains, World
  Heritage sites, animals and plants: Natural Earth's and Wikidata's names); every quiz, game and deck, Fill the map's
  clues and the guided tours; numbers, dates and ordinals as the language writes them; read aloud by the phone's own
  voices for the language. Stories, lives and the travel guide are still in English there, with a note saying so, and
  read aloud in English. Store listings for both stores are in `store/listings/` (six locales).
- **Political map (default):** every country has its own shade; the colour family shows its continent.
  Capitals, cities and sea names appear as you zoom. Tap a country for a card with its flag and facts.
- **Map style and states:** Map → Map style and states picks the look under every filter: Atlas (a colour per
  country), Map (a plain road-map look without the roads: one light land colour, a light sea, clear borders and more
  cities, their dots and names bigger the more people live there) or Satellite (NASA's Blue Marble, and Sentinel-2
  when you zoom in). States and provinces (the first-level divisions of every country, 4,596 of them) show from
  country zoom with thin dashed lines and their names, on by default and each with its switch; a tap says which one
  ("State: Texas") and Who was born here? names a place's state.
- **Today** (the bottom bar, between Globe and Time; a dot while something is left): every daily thing in one place.
  Your day ("5 of 17 done", the streak, Your progress, **Share my day**: all of today's results in one message), then
  the Daily challenge, Master the world's goal (with the cards to review), Fill the map's region of the day, Fill the
  states' country of the day, Put it on the map's puzzle of the day, the 13 map games' puzzles as tiles (ticked with today's score) and On this day. Each
  line opens its game; each game keeps its own "today" card in its own panel too.
- **Reminders** (🔔, optional, off until you turn one on): a **Remind me** switch in each daily game: the Daily
  challenge, Master the world (one per deck: capitals, flags, countries, state capitals, outlines, big cities,
  landmarks, rivers, mountains and seas), Fill the map's region of the day, Put it on
  the map's puzzle of the day and the Map games panel. The first switch asks the time (19:00 at first). **One
  reminder a day at most**, only if something you chose is not done yet, each day about a different one ("🏛️
  Capitals: 6 to review today · 🔥 keep your 12-day streak"); it makes no sound, replaces yesterday's and opens
  Today. Mundora has no server, so it uses what the device offers: where Mundora is installed on Android (Chrome), the
  phone wakes it in the background now and then and the notification comes **around** your time; elsewhere
  (iPhone, computers) the switch adds a **daily calendar reminder** at the exact time instead (an .ics file your
  calendar adds once; tapping it opens Today). Today shows your reminders and their time; Settings has one switch for
  all of them and the time.
- **The More menu:** Ambient mode, Your data, Settings and About sit at the top, with five groups that open in
  place, each row saying what is inside it in small type: **Explore** (Travel guide, Art and architecture, Nature,
  Inside the Earth, Into the deep, The sky above, The rocks below), **Learn** (Master the world, Quiz, Guided tours, On this day), **Play** (Map games,
  Fill the map, Put it on the map; the Map games panel lists all 16 games), **Tools**
  (Measure distance, Compare countries, True size of countries, Compare two filters) and **Save and share** (Save
  image, the 4K and phone wallpapers, Share view). A row at the top of a group (or Escape) goes back, and the menu
  scrolls on a short screen.
- **Navigation:** drag with fling, pinch, mouse wheel, double-tap, keyboard. A card's or quiz's picture opens full
  screen to pinch and zoom; a picture that may be see-through (a PNG, SVG or GIF: drawings, diagrams, glyphs) sits on
  paper, so its dark lines show in the dark theme and full screen. A sound started from a card (an animal's call,
  a piece of music) goes on when the card closes, in a small player in the top bar whose ■ stops it.
- **Nature (Explore → Nature):** the animal finder, "Where can I see…?": any animal by its English, Spanish or Latin
  name. The 405 work offline; any other of GBIF's species is looked up live and its range is GBIF's live map of every
  sighting shared. For each, the best parks to see it (ranked by sightings), when to go (sightings by month, live from
  iNaturalist, worldwide or at a park) and Plan a trip (the nearest travel-guide city). What lives here?: tap the map
  or press Near me for the animals people have seen most within 50 km, with photos (live from iNaturalist), or offline
  those of the 405 that live there. The travel guide's See tab adds Wildlife nearby; the quizzes Where does it live?
  (tap where an animal lives) and Who lives here? (which of four animals lives in a place); Pin it adds an Animals pack;
  three tours (The Big Five safari, Animals of the Amazon, Life on the ice); the Naturalist badge (find 25 animals);
  a nature question in the daily challenge; and an Animals of the world playlist for ambient mode.
  Its Plants tab is the plant finder, "Where does it grow?": the 305 plants offline and any other plant on GBIF live,
  each with its best parks and botanical gardens, when it flowers (the sightings people marked in flower on
  iNaturalist, worldwide or near a park) and Plan a trip; What grows here? (the plants seen most within 50 km); the
  green filters; and What's on this month. The travel guide's Facts tab adds nature's calendar nearby; the quizzes
  Where does it grow? (tap where a plant grows wild) and When is it? (the best month for a spectacle); Pin it adds a
  Famous trees pack; two tours (Giants and ancients: the great trees; A year of blossoms); the Botanist badge (find 25
  plants); and a Green planet playlist for ambient mode.
- **Inside the Earth (Explore → Inside the Earth):** the globe cut open to scale, an eighth taken out, turning with the
  globe: the crust, the upper mantle, the transition zone, the lower mantle, the liquid outer core and the solid inner
  core, their names on the cut and the map's names kept off the opening. Each layer's facts (what it is made of, how
  hot and squeezed, how we know), a slider that peels the layers away down to the inner core, and Cut where I look.
  Dig down: tap anywhere for a column to the centre on a stretched scale: how thick the crust is there (CRUST1.0), the
  rocks under your feet (live from Macrostrat's geological map), 35 real things at their depths (the deepest mine, cave,
  borehole and dive, the Titanic, the Challenger Deep, the deepest earthquake…), the temperature, pressure and density
  wherever you touch it, and Dig through: where you would come out on the other side and how long the fall would take.
  Seismic waves: a quake's P and S waves crossing the Earth minute by minute, and the shadows the liquid core casts.
  Two quizzes, How deep? (which of two goes deeper) and Down to the core (put four in order, shallowest first), and
  two tours: Journey to the centre of the Earth (Verne's novel against the real Earth, the cut opening on the way down)
  and the Ring of Fire (ten stops, with earthquakes by depth under Tonga).
- **Into the deep (Explore → Into the deep):** Dive from here: tap the sea anywhere for a column from its surface down to
  11,000 m, the sea floor of that place drawn in (the deepest point of the cell, so a trench reads true): the zones
  (sunlit, twilight, midnight, the abyss, the trenches), the light, the temperature and the pressure wherever you
  touch it, the sea animals of that ocean and latitude at their depths (tap one for its story), the records (the
  deepest freedive and scuba dive, the Trieste, the Titanic, the Challenger Deep…), and what has been seen near there,
  live from OBIS. A dive below 6,000 m earns the Diver badge. The zones tab says what each depth is like. Two quizzes,
  Name the sea feature (a pin under the sea, four names) and Which ocean zone? (a sea animal, five zones), and How
  deep? now with sea animals and wrecks; two tours, Wonders of the deep and Famous shipwrecks; the Time travel story
  Into the deep: exploring the ocean floor; and an Into the deep playlist for ambient mode.
- **The sky above (Explore → The sky above, v0.71.0):** the air around the globe, its layers drawn as rings
  (stretched so the thin ones show, or to scale: all the air we breathe in a skin thinner than the line of the
  globe's edge), with the ozone layer, the Kármán line where space begins, and the orbits of the Space Station, the
  GPS satellites and the geostationary ones. Climb from here: tap anywhere for a column from the ground of that place
  up to 36,000 km, the first kilometres given the most room: the troposphere (its top moving with the latitude), the
  stratosphere, the mesosphere, the thermosphere and the exosphere, with 30 people, machines, animals and sights at
  their heights (the highest town, Everest, airliners, Concorde, the Armstrong limit, the highest skydive, the X-15,
  the ISS, Hubble, GPS…; geese over the Himalaya, ballooning spiders, the ozone, nacreous and noctilucent clouds,
  meteors, the aurora, airglow), and wherever you touch it the cold, how much air is left, the oxygen in a breath,
  where water boils, how long a person stays awake without extra oxygen, and whether we could live there (from the
  US Standard Atmosphere 1976). The layers tab: what each one is like, what lives and flies in it, and the magnetic
  shield beyond. Look up: the aurora, the ozone hole, thin air, the Space Station, tonight's meteors, noctilucent
  clouds, halos, why the sky is blue, the green flash and sprites, each opening its filter or Tonight's sky. Three
  filters: **Thin air** (the land coloured by the oxygen in a breath, from the sea shore to the death zone, the
  highest towns and peaks; a tap gives the height, the oxygen and where water boils, and climbs from there),
  **Aurora now** (live from NOAA's Space Weather Prediction Center: the chance of an aurora overhead for the next half
  hour, its edge, the line from where it shows low on the horizon, the Kp index; a tap says whether the sky there is
  dark enough) and **The ozone layer** (NASA's daily total ozone in Dobson units, the latest day or the hole at its
  biggest on 1 October; the hole under 220 stands out, and a tap gives the number).
- **The rocks below (Explore → The rocks below, v0.72.0):** geology and the life kept in stone. The Earth is not quite
  an onion: at the surface, rocks of every kind lie side by side like a patchwork, but going down it really is in
  layers, so the Peel tab peels the Earth's skin one layer at a time with a slider (the oceans, the ice sheets, the
  sediments, the upper, middle and lower crust, down to the mantle), the map showing the layer you reach coloured by
  how thick it is (from CRUST1.0). Tap any place for its column to scale and a slice 60° wide through it, west to east,
  the peeled layers faded, with Dig down and The mantle and the core from Inside the Earth. The Rocks tab: igneous,
  sedimentary and metamorphic, how each is made, its rocks, and 12 famous rocks to fly to (the Giant's Causeway,
  Uluru, the White Cliffs of Dover, the Matterhorn…). Fossils: 15 groups (trilobites, ammonites, fish, mammals, the human
  family…) and 38 famous fossil sites, oldest first (the Burgess Shale, Solnhofen, Hell Creek, Messel, Olduvai…).
  Minerals: the elements the crust is made of (each opening the periodic table), how ore deposits form, and 16
  groups of commodities. Five filters: **The Earth's layers** (the peel; a tap gives the column), **Rock types** (the
  main rock at the surface in 14 classes, all or only the sedimentary, igneous or metamorphic, from GLiM; a tap adds
  the local geological map from Macrostrat), **Rocks by age** (Macrostrat's geological map coloured by period, finer
  as you zoom, the sea floor young at the ridges; a tap gives the unit, its rocks and age), **Fossils** (GBIF's fossil
  specimens by where they were found, all or one group, with the famous sites; a tap counts the records near there,
  what they are, their periods and rock formations) and **Mines and minerals** (the 3,168 major mineral deposits of
  the world from the USGS, by commodity and coloured by how they formed; a tap says what each holds, opening who mines
  the most and the element in the periodic table).
- **Sports through time and Sports today (Time travel → Sports through time, v0.73.0):** a new Time travel
  collection on the ball games and the football family, and how each sport stands today. The 12 stories (187 steps, 596 items)
  tell the ancient and folk ball games (the Mesoamerican ballgame, cuju, kemari, harpastum, Shrovetide football,
  calcio storico), how football got its rules (Cambridge, Sheffield, the Freemasons' Tavern, the first FA Cup and
  internationals, professionalism, the Football League, nets and the penalty), the family tree of the codes (which
  game split from which, when and why), football conquering the world (from the River Plate to the first World
  Cup and the Maracanazo), clubs, leagues and cups, women's football (from the munitionettes and the 1921 ban to
  equal pay and #SeAcabó), the Gaelic games, rugby union, rugby league, American and Canadian football and
  Australian rules, naming who was kept out and who paid. The picker has two buttons for the map filters:
  **Where sports were born** (every club, ground, rule book, match and pioneer of the stories where it happened,
  by sport, kind and period, following the Time machine's date; a tap opens the card and its story) and **Sports
  today** (a heat map for each of eight sports, from "played: a small community" to "a national passion"; the
  national leagues, professional, semi-professional or amateur; and the members of the world body; the legend says
  the world body, whether it is played at the Olympics, since when it is professional and who holds the world
  title, and a country's card gives its league, when it joined, its best results and a note, Britain's with England,
  Scotland, Wales and Northern Ireland one by one). Football is drawn for 219 countries, rugby union 131, American
  football 79, rugby league 57, Gaelic football 41, Australian rules 32, hurling 14, and Canadian football for
  Canada. Three quizzes (Which sport?, Where is it from? and Which came first in sport?), a Pin it pack
  (Sport: grounds and clubs) and a guided tour, Where the football codes were born.
- **Bat, stick and racket (Time travel → Sports through time, v0.74.0):** 11 more stories (175 steps, 606 new
  items) bring the collection to 23 stories and 1,202 items. Cricket and its Laws (from "creckett" at Guildford in
  1597 to Hambledon, Lord's, W. G. Grace, the first Test and the Ashes) and cricket going round the world (the
  Aboriginal team of 1868, the Parsi pioneers, Bodyline, D'Oliveira, the first World Cups, women first, Packer, the
  IPL, Afghanistan and Los Angeles 2028); baseball from rounders (the Knickerbockers, the Elysian Fields, the
  Doubleday myth told as a myth, who was kept out) and baseball around the world (Cuba, Japan, the Negro leagues,
  softball, the World Baseball Classic); tennis (from the jeu de paume and the Tennis Court Oath to the first
  Wimbledon, Althea Gibson, the Open era and Billie Jean King) and the racket sports (badminton from Poona and
  Badminton House, table tennis and ping-pong diplomacy, squash from Harrow to the Khans and Egypt); golf (chuiwan,
  colf, the Scottish ban of 1457, the first Open, the Masters, women professionals and golf's colour bar); polo
  (from ancient Iran and the Tang court to Manipur, Hurlingham and the pampas); field hockey (from the London
  clubs to India's golden run and Zimbabwe's Golden Girls); ice hockey (the Victoria Rink, Lord Stanley's cup,
  the Colored Hockey League, the Summit Series and the Miracle on Ice); and lacrosse, the Creator's game of the
  Haudenosaunee and other Native nations, banned as "professional", and the Iroquois Nationals' passports. Each
  sport is a new colour and choice in **Where sports were born**, and **Sports today** now draws 19 sports:
  table tennis and tennis for 213 countries, badminton 195, golf 154, field hockey 143, cricket 122, squash 112,
  baseball and softball 108, lacrosse 94, ice hockey 72 and polo 49, with the leagues, the members of the world
  body (cricket's associates and tennis's non-voting members told apart) and a note for each. The three sports
  quizzes and the Pin it pack (now 326 grounds and clubs) take in the new sports, and a guided tour, Bat, stick and
  racket: where they began, goes from Paris and Edinburgh to Montreal, Melbourne, Wimbledon and Los Angeles 2028.
  Court, combat, speed and water sports come next, each joining Sports today.
- **Court, combat, speed and water (Time travel → Sports through time, v0.75.0):** 16 more stories (254 steps,
  921 new items) bring the collection to 39 stories and 2,123 items. Basketball (Naismith's peach baskets, Senda
  Berenson's game for women, the Black Fives and the Rens, Argentina's world title, Munich's three seconds, the
  WNBA and 3x3), volleyball (mintonette in Holyoke, the set and spike from Manila, the Witches of the Orient,
  sitting volleyball and the beach) and handball (from Ordrup and Berlin to the IHF, field and indoor, and the
  Nordic, French and Egyptian teams); gymnastics (Jahn's Turnplatz, Ling, the Turners and Sokol, Čáslavská's
  protest, Korbut, Nadia's perfect 10 and the survivors who spoke out); boxing (from the Bronze Age frescoes and
  Olympia to Broughton's and Queensberry's rules, Jack Johnson, Joe Louis, Ali and women in the ring) and wrestling
  (Beni Hasan, the zurkhaneh, the Naadam, Kırkpınar, Greco-Roman and freestyle, the Great Gama, lucha libre and
  puroresu); the martial arts (jūjutsu, Okinawa's te, the Kodokan, karate's "empty hand", taekwondo from Korea, two
  federations and the Olympics), fencing (from Medinet Habu and the fight books to the foil, the duel, the FIE,
  Nedo Nadi and every weapon for women) and sumo (from the myths and the court to kanjin-zumo in Edo, the first
  yokozuna, Akebono, the Mongolian era and women and the ring); athletics (Olympia, pedestrianism, the amateur rule,
  the Flying Finns, women on the track, Jesse Owens, the four-minute mile, Mexico 1968, doping and East Africa's
  runners), swimming (the Sahara's swimmers, the Ojibwe crawl in London, Webb and Ederle, Munich and East Germany's
  secret plan) and surfing, he'e nalu of the Hawaiians, from Duke Kahanamoku to Nazaré and Teahupo'o; cycling
  (Drais, the first races, Paris–Brest–Paris, Major Taylor, the Tour, Coppi and Bartali, Simpson on the Ventoux and
  Festina), motor racing (Paris–Rouen, the first Grand Prix, Le Mans, Hellé Nice, NASCAR, the 1955 disaster, safety
  and Imola 1994), horse racing (chariots, the Circus Maximus, the Palio, Newmarket, the Derby, the Grand National,
  the Melbourne Cup and the Black jockeys pushed out) and skiing (the oldest skis, the Birkebeiners, Norheim,
  Nansen, Holmenkollen, Zdarsky, Lunn's slalom, Chamonix 1924 and the Paralympics). Each sport is a new colour and
  choice in **Where sports were born**, and **Sports today** now draws 37 sports: volleyball for 218 countries,
  athletics and basketball 214, taekwondo 212, cycling 211, swimming 210, handball 204, judo 203, karate 196,
  wrestling 189, boxing 187, gymnastics 170, fencing 160, motor racing 151, skiing 143, surfing 116, sumo 84 and
  horse racing 76. For the individual sports the leagues view shows each country's national competitions (a
  professional, semi-professional or amateur one, or none). The three sports quizzes and the Pin it pack (now 505
  grounds and clubs) take in the new sports, and a guided tour, Court, combat, speed and water: where they began,
  goes from the wrestlers of Beni Hasan and Olympia to Edo, Berlin, the Kodokan, Springfield and Ordrup.
- **Island names (v0.76.0):** the names of 411 islands and island groups that are part of a country, or share one,
  and so had no name on the map: Sardinia, Sicily, Tasmania, Borneo, Hokkaidō, Vancouver Island, Tierra del Fuego,
  the Balearic Islands, the Galápagos… In their own style, so they are not taken for countries or cities: italic,
  in sand on the dark map and brown on the light one, and island groups in small capitals. Bigger islands show
  first; smaller ones as you zoom in. They show at past dates too, and can be turned off with Islands in the
  labels (Settings and the map's filters). Island countries (Iceland, Madagascar, Cuba…) keep their own name.
  Also: in **Life in the past**, a polity the border map draws over faraway islands now gets a profile for each
  one, so Sardinia at 8000 BC shows its own foragers and no longer Madagascar's.
- **Animals we tamed and bred (Time travel → Animals we tamed and bred, v0.77.0):** a new collection on how people
  tamed animals and then bred them into new kinds, starting with the dog. 14 stories (197 steps, 559 items): From
  wolf to dog (Goyet and the dogs before dogs, the Oberkassel puppy, Zhokhov's sled dogs, the dingo's crossing and
  what ancient genomes say), Dogs of the ancient world (Abuwtiyuw, Ashkelon's dog cemetery, Anubis's millions,
  Colima's dogs, cave canem and the dogs of the Chinese court, the Andes and the Aztecs), Sheepdogs and herders
  (the Mesta, Reul's 117 dogs, Horand, Old Hemp, Rin Tin Tin and Lassie), Mastiffs and guardians (Molossians,
  the war dogs of the Conquest, bear gardens, Barry of the Great St Bernard, the Dogo Argentino), Spitz and sled
  dogs (the Thule people's dogs, Samoyeds on polar ships, the serum run to Nome, Hachikō and Laika), Hounds of the
  chase, Terriers, Gundogs (Nous and Belle at Guisachan, the Labrador), Lapdogs and companions (Melita, Looty and
  the Summer Palace, Cixi's lion dogs, the Cavalier and the Labradoodle), The age of dog shows (Newcastle 1859,
  Darwin and the breeders, The Kennel Club, Westminster, Crufts, the FCI), The cost of looks (flat faces, long
  backs, Pedigree Dogs Exposed, Lucy's Law and the Oslo court), Breeds lost and saved (the Talbot, the turnspit,
  Mutton and the Salish woolly dogs, the Fuegian dog, the xolo and the singing dog found again), The first tamed
  animals (sheep, goats, cattle, pigs, cats, llamas, horses, donkeys, buffalo, chickens, camels and reindeer, where
  and when each was tamed) and Animals for every need (silkworms, goldfish, rabbits, koi, canaries, hamsters and
  the tame foxes). The **Dog breeds** map filter places 427 breeds from 71 countries where each took shape, the
  better known bigger, in 11 groups (sheepdogs, mastiffs, terriers, spitz, scent hounds, pointers, retrievers and
  water dogs, companions, sighthounds…), with Show for common, rare, vulnerable, lost and saved breeds and lines
  to the breeds each came from. Tap one for its card: a photo (421 have one), where and when it began, what it
  was bred for, how it changed, its life span and its FCI and AKC standards. At a past date it shows the breeds
  there were by then. **Where animals were tamed** maps the stories' places by animal (and links a breed to the
  Dog breeds map when it is there). Three new quizzes (Which breed is this?, Where is this breed from? and What was
  it bred for?), a Pin it pack of 392 dogs, and a guided tour, From wolf to dog, from Oberkassel 14,200 years ago
  to Giza, Pompeii, the Great St Bernard, Newcastle, Guisachan, Nome, Shibuya and Baikonur. Horses, donkeys,
  camels and llamas come next, then farm animals and pets.
- **Horses and pack animals (Animals we tamed and bred, v0.78.0):** 14 new stories (204 steps, 577 items) on the
  horse, the donkey and mule, the camel, the llama and alpaca and the reindeer. Taming the horse (the horses of
  Chauvet, Botai's mare's milk, the DOM2 horses of the Volga–Don that every horse alive descends from, Sintashta's
  spoked wheels, the gait keeper), Chariots and cavalry (Kadesh, Kikkuli's training plan, the Shang chariot pits,
  Pazyryk, Bucephalus, the heavenly horses of Ferghana, the stirrup, the Tang horses), Horse peoples of the steppe
  (the Xiongnu and the Huns, horses for silk and tea, the Mongol yam, kumis, the Yakut horse, the takhi come home,
  Naadam), The Arabian and the desert horses (the Barb, the Bedouin's spoken pedigrees, the Marwari, Abbas Pasha,
  Crabbet Park, the Akhal-Teke's ride to Moscow, the Caspian horse found again), The Thoroughbred (Newmarket, the
  Byerley Turk, the Darley and Godolphin Arabians, Eclipse, the General Stud Book, the Orlov and the Standardbred
  trotters, Northern Dancer, what the genes say), Knights and warhorses (how big the great horse really was,
  Córdoba's royal stables, Lipica and Kladruby, the Spanish Riding School, Marengo and Copenhagen, eight million
  horses dead in the First World War, Operation Cowboy, Sergeant Reckless), Horses of the Americas (gone at the end
  of the Ice Age, back with Columbus, the Pueblo Revolt, the Comanche and the Nez Perce, Tschiffely's ride, the
  Quarter Horse, the mustang), Horses that pulled the world (the collar, the Percheron, the Suffolk Punch, horse
  buses, peak horse and the tractor), Ponies and island horses (Iceland's ban of 982, Exmoor, the pit ponies, the
  Chincoteague swim, Sable Island), From the cavalry to the Olympics (Trakehnen and the trek of 1945, Saumur,
  Caprilli, warmbloods, Prometea the first cloned horse, polo's clones), Donkeys and mules (Abydos, the Hittite
  laws, Royal Gift, the twenty-mule teams, the Chindits' mules, the donkey-skin trade and Africa's ban of 2024),
  Camels of the deserts (Timna, the North Arabian saddle, the Saharan caravans, the US Camel Corps, Australia's
  cameleers, robot jockeys), Llamas and alpacas (Telarmachay, Tiwanaku's caravans, the Inca herds, alpaca cloth,
  the vicuña saved) and Reindeer of the north (Ust-Polui, Ohthere's 600 reindeer, Sámi herders, reindeer for
  Alaska, Chernobyl's fallout, the Yamal die-offs). Two new map filters, like Dog breeds: **Horse breeds** places
  251 horse and pony breeds from 70 countries where each took shape, in 10 groups (Arabians and desert horses,
  Thoroughbreds and racehorses, warmbloods, Iberian and baroque horses, draught horses, ponies, gaited horses,
  stock horses, steppe and native horses, feral horses), and **Donkey, camel, llama and reindeer breeds** places
  72 more; 249 of the 323 breeds have a photo. A breed of the stories links to its map. Three new quizzes (Which horse
  breed is this?, Where is this horse from? and What kind of horse is it?), a Pin it pack of 231 horse, donkey,
  camel, llama and reindeer breeds, and two guided tours: Riding through history (18 stops, from Chauvet to the
  Naadam races) and Caravans and herds (15 stops, from the donkeys of Abydos to Addis Ababa). Farm animals come
  next, then pets and the science of breeding.
- **Farm animals (Animals we tamed and bred, v0.79.0):** 14 new stories (198 steps, 584 items) on cattle, sheep,
  goats, pigs, poultry, silkworms and bees. From the aurochs to cattle (the bulls of Lascaux, Çayönü's 80 wild
  cows, the zebu tamed apart at Mehrgarh, the last aurochs of Jaktorów, the Heck brothers' breeding back, rewilding),
  Sacred cows and cattle peoples (the Apis bull, the bull-leapers of Knossos, the Vedic hymns, the Fulani crossing at
  Diafarabé, Shaka's herds, the Xhosa cattle-killing, the great rinderpest and its eradication in 2011), Yaks,
  buffalo and zebu (the buffalo of the Indus and the rice paddies, butter tea, mozzarella, Ongole cattle in Brazil,
  Marajó, the Toda, the Brahman, the carabao, jallikattu), Beef and the cattle drives (Columbus's cattle, the
  vaqueros, the wild cattle of the pampas, the Chisholm Trail, Chicago's stockyards, frozen meat, the Big Die-Up,
  feedlots, Wagyu, ranches in the Amazon), Milk: from the first cheese to the Holstein (Kuyavia's cheese strainers,
  the milk gene, the island cows of Jersey and Guernsey, Danish co-operatives, pasteurisation, artificial insemination,
  Arlinda Chief's millions of daughters, genomic selection), Bakewell and the improvers (Dishley, the Durham Ox, the
  first herd book, Hereford and Angus, Darwin's breeders, pedigree mania), Sheep and the wool trade (the mouflon, Uruk's
  wool accounts, the Mesta and the Merino, the Woolsack, the Navajo-Churro, the Macarthurs, the Highland clearances,
  frozen lamb from New Zealand, Patagonia), Goats, the first herd (Ganj Dareh, Angora and cashmere, Selkirk's goats,
  the Boer goat, the goats cleared from the Galápagos, Mongolia's dzud), Rare breeds and how they were saved
  (Chillingham's wild cattle, the seaweed sheep of North Ronaldsay, the Longhorns of the Wichita Mountains, Soay
  sheep, the Mangalica, foot-and-mouth and the Herdwick), Pigs: from the wild boar to bacon (Hallan Çemi, China's own
  pig, the pigs of the Lapita canoes, Columbus's eight sows, Chinese pigs in England, Porkopolis, Danish bacon, Haiti's
  lost Creole pigs, swine fever in China, a pig's heart in a man), Chickens, from the jungle to the world (Ban Non Wat,
  the 2022 redating, hen fever, the first broilers, the Chicken of Tomorrow, out of the battery cage), Ducks, geese and
  turkeys (the geese of Tianluoshan and Meidum, the Capitoline geese, the turkeys of El Mirador and the Ancestral
  Puebloans, Pekin ducks on Long Island, quail in space), Silkworms and honeybees (Leizu's silk, the first hives,
  the silkworm eggs smuggled to Byzantium, the bee space, Pasteur and the sick silkworms, Brother Adam's bees, varroa)
  and Factory farms and the future (Animal Machines, mad cow disease, Dolly, bird flu, Livestock's Long Shadow, the lab
  burger, gene-edited cattle and pigs). Three new map filters, like Horse breeds: **Cattle breeds** places 234 cattle,
  buffalo and yak breeds in 11 groups (dairy, beef, dual-purpose and draught, hill and heritage, fighting and festival,
  criollo and longhorns, zebu, African, yaks, water buffalo, tamed wild cattle), **Sheep and goat breeds** 173 breeds
  in 11 groups and **Pig and poultry breeds** 197 pig, chicken, duck, goose, turkey, guinea fowl and quail breeds in
  10 groups, from 86 countries in all; 515 of the 604 breeds have a photo. Three new quizzes (Which farm breed is
  this?, Where is this farm breed from? and What kind of farm breed is it?), a Pin it pack of 217 farm breeds, and two
  guided tours: Cows, sheep and goats (17 stops, from Çayönü to St Croix) and Pigs, poultry and bees (17 stops, from
  Hallan Çemi to Shenyang). The political map's "At a past date" option now shows only at a past date, where it
  changes something. Pets and the science of breeding come next.
- **Pets and the science of breeding (Animals we tamed and bred, v0.80.0):** 13 new stories (184 steps, 588 items) on
  cats, rabbits, guinea pigs and other small pets, pigeons, cage birds, goldfish, koi and farmed fish, and on how
  breeding became a science. The cats who tamed themselves (wildcats at the granary, the cat buried at
  Shillourokambos, the leopard cats of Quanhucun, Bastet's mummified cats, Emperor Uda's black cat, Vox in Rama, Trim
  the ship's cat, the cat genome), The cat fancy (the first cat show at the Crystal Palace, Pho and Mia from Siam,
  Cosey at Madison Square Garden, the registries, Wong Mau's kittens, the Persian kidney gene), Curly, hairless and
  folded (the Manx, Kallibunker and the rex cats, Susie the first Scottish Fold, Prune and the Sphynx, the Munchkin,
  Flanders' ban on folded ears), Rabbits: from the warren to the hutch (rabbity Celtiberia, the Fishbourne rabbit, the
  Pope Gregory myth, Thomas Austin's 24 rabbits, the Rabbit-Proof Fence, myxomatosis, house rabbits), Guinea pigs: the
  cuy of the Andes (the offerings of Lo Demás, Gessner, the cuy at the Last Supper in Cusco, Lavoisier's guinea pig in
  ice, Koch, vitamin C, the Guinea Pig Club), Mice, rats, hamsters and ferrets (the mice of Ain Mallaha, Japan's fancy
  mice of 1787, rat pits, Abbie Lathrop's mouse farm, the Wistar rat, Aharoni's hamsters, the Three Rs, the
  OncoMouse), Pigeons: messengers and fanciers (Nur ad-Din's pigeon post, Akbar's twenty thousand pigeons, the towers
  of Isfahan, Darwin's pigeon clubs, the siege of Paris, Cher Ami and the Dickin Medal, Armando), Canaries,
  budgerigars and cage birds (the Harz Rollers, the canary in the coal mine, the first blue budgerigars, the red
  factor canary, CITES), Goldfish and koi (the red fish of Mount Lu, the Song emperors' goldfish, goldfish reach Japan
  and Portugal, the koi of Niigata, the Chūetsu earthquake, S Legend), Carp ponds, fish farms and the aquarium
  (Jiahu's carp, Fan Li, the ponds of Bohemia, Siamese fighting fish, the Fish House at London Zoo, Mr Guppy's fish,
  the salmon pens of Hitra, GIFT tilapia, the AquAdvantage salmon), Darwin and the breeders (questions for breeders,
  the letter from Ternate, Variation under Domestication, Galton and eugenics, Belyaev's foxes), Mendel and the
  science of breeding (the abbey garden in Brno, de Vries, Bateson names genetics, the fly room, Fisher, frozen semen,
  the double helix, Dolly, CRISPR) and Pets: from working animals to family (Abuwtiyuw, Pangur Bán, Lady with an
  Ermine, my cat Jeoffry, Martin's Act, kitty litter, pythons in the Everglades, the pandemic pet boom). Four new map
  filters, like Cattle breeds: **Cat breeds** places 91 breeds in 7 groups (wildcats and the first house cats,
  natural, longhair, shorthair and Oriental breeds, mutations, wild hybrids), **Rabbit and small-pet breeds** 87
  rabbit, guinea pig, hamster, rat, mouse, gerbil, chinchilla and ferret breeds in 6 groups, **Pigeon and cage-bird
  breeds** 119 homers, tumblers, pouters, fancy and table pigeons, canaries and cage birds in 7 groups and **Goldfish,
  koi and bred fish** 67 varieties in 5 groups, from 48 countries in all; 286 of the 364 have a photo. Three new
  quizzes (Which pet breed is this?, Where is this pet breed from? and What kind of pet breed is it?), a Pin it pack
  of 221 pet breeds, and two guided tours: Cats, rabbits and small pets (17 stops, from Shillourokambos to Flanders)
  and Pigeons, goldfish and genes (17 stops, from Jiahu to Hiroshima).
- **How the seasons work (Explore → How the seasons work, v0.81.0):** why there are seasons, and where each one is on
  any day of the year. It starts with the whole globe and the Sun shining on it from beside it, half the Earth lit,
  with the night drawn in, the equator, the tropics, the polar circles and the line where the Sun stands overhead that
  day, and each half coloured by its season (spring, summer, autumn, winter; paler where the year barely changes), with
  the midnight sun and the polar night named while they last. Above it, the Earth on its orbit seen from a little
  above: its axis leaning 23.4° the same way all year, lit on the Sun's side, the equinoxes and solstices with their
  dates, how far it is from the Sun and the nearest and farthest days (early January and early July: it isn't the
  distance). Drag the Earth round its orbit or the slider through the year, or play the year at a day to a month a
  second. Colour the globe by the season, by the sunshine (a day's sunshine against the place's yearly average, worked
  out on the device) or by the temperature (this time of year against the year's average, from the NCEP/NCAR Reanalysis
  1 monthly means of 1991–2020); draw the Sun beside the globe or where it is at that time of day. Change the tilt from
  0° to 90°: with none, every day is an equinox and the seasons disappear; with a big one the tropics and polar circles
  overlap. Zoom in anywhere and tap a place, or use your own location, for its season, the length of its day, sunrise
  and sunset, how high the noon Sun climbs and the shadow of a 1 m stick, its sunshine and warmth against the year, its
  daylight and monthly temperatures through the year, and why its seasons are as they are (the tropics, the middle
  latitudes or beyond the polar circles, and whether the sea keeps them mild or the land makes them swing). Why are
  there seasons? walks through it in nine steps: a tilted Earth, June, December, the equinoxes, it isn't the distance,
  why the tropics barely change (Singapore's day goes from 12 h 3 min to 12 h 12 min), far from the sea, bigger swings
  (Yakutsk, −39 °C to +19 °C), months of day and night near the poles (Longyearbyen) and no tilt, no seasons (Uranus,
  tipped over at 98°). The globe's colours are also a filter, **Seasons** (Climate), with its own player.
- **Religions through history (Explore → Religions through history, v0.88.0):** the world by religion at any date from
  3000 BC to today, and a page about each religion.
  - Through time: drag through 5,000 years, step from date to date or play them, and the globe shows the religion most
    people followed in each country (and in the regions of 36 countries whose parts had different histories, such as
    India, Nigeria, Indonesia or the USA), striped where a quarter or more followed a second one, with a dot where each
    religion began. The panel says which had the most followers then, how many and what part of everyone (or that it is
    too close to call), ranks them all, by religion or by branch (Catholic, Orthodox, Sunni, Shia, Theravada…), and
    draws the whole world's religions through time and the largest one age by age. Tap a place for what its people
    followed at that date, through time, and when its main religion changed.
  - The religions: 53 pages, living (Christianity, Islam, Hinduism, Buddhism, Judaism, Sikhism, Daoism, Shinto…), of the
    past (Mesopotamia, Egypt, Greece, Rome, the Maya, the Aztecs, Manichaeism…), and for the thousands of local ones.
    Each tells when and where it began, how it came about as its followers tell it and as historians do, what it
    teaches and how it is lived, its sacred books and who wrote them (by tradition and by scholars), its important
    people, its branches as a tree with why they parted, how it grew step by step (each step takes the map to its date
    and place), its holy places, how it stands today and its ties with the others. The pages' texts are in English and
    Spanish. No religion is told as better or truer than another, and what is believed is told apart from what
    historians say.
  - Also a filter, **Religions through time** (People): the main religion, the main branch, or one religion's part of the
    people, at the Time machine's date. Followers before about 1850 are estimates, and the panel says how sure they are.
- **Languages through time (Explore → Languages through time, v0.108.0):** what people spoke in western and central Europe,
  the Balkans and on the North African coast at any date from 500 BC to today, to explore freely.
  - Three maps of the same date: what people spoke **at home**, what the king and his **court** spoke, and what was
    **written**. In the England of 1150 that is English, French and Latin. Land where a quarter or more spoke another language
    is striped. The map is made of 417 zones, today's provinces cut where a well-known language line ran.
  - Tap a place: its languages then and their shares, the forms of a language spoken there (Kentish, Andalusi Arabic, Balearic
    Catalan…), who lived there, a line somebody really wrote and twelve everyday words as they were said, its languages through
    the centuries on a chart, and its whole history step by step: each step takes the map to its date.
  - On the map, one word (night, water, mother…) as each place said it can stand instead of the languages' names.
  - 27 moments to visit, from the oldest Latin to the Welsh road signs, tell what was going on around the date shown; play goes
    through the centuries.
  - The languages: 115, living and dead, each with the years it was spoken, its ages (Old, Middle and today's English), its
    words side by side through them and its forms. The map shows that language alone.
  - Also a filter, **Languages through time** (People), that follows the Time machine's date, and the search finds each language
    by name, by the name of an old form or by its everyday name. Texts are in English and Spanish.
  - Shares from before the first censuses (about 1850) are estimates, and the panel says so. Words that linguists worked out
    carry a star; where only today's words are known, it says so.
  - **The Americas (v0.111.0):** a second part of the map, from the Arctic to Tierra del Fuego, with its own quick dates and
    25 moments. Its 362 zones tell the languages that were there first, by the names their peoples use, and what came after
    1492: Spanish, Portuguese, English, French and Dutch, the African languages carried there in chains, the creoles their
    speakers' children made, and the languages of later newcomers. Where nobody can tell what was spoken, the map says so.
    121 of these languages have everyday words, from today's community dictionaries, from the first word lists of 1560 to 1900
    and, for the Maya cities, from the glyphs; the note names the source and the people whose words they are. The pages of
    the five European languages go on over the ocean.
  - **Africa and the Middle East (v0.112.0):** a third part, from Istanbul to the Cape: 482 places with over 3,700
    notes, its own quick dates and 39 moments:
    Egyptian, Aramaic and Greek giving way to Arabic over centuries, the spread of the Bantu languages, the courts of Mali, Benin,
    Kongo and Aksum, Africa's own scripts, the languages of the colonies and the hundreds spoken today. Three languages a day are
    normal in much of Africa, and the panel says that the map shows only the one of home. Two more family trees (Semitic and its
    relatives, Bantu) and pages to follow 19 languages, from Egyptian and Aramaic to Arabic, Hebrew,
    Turkish, Swahili and Zulu. Most first word lists of West Africa come from the freed captives who told Sigismund Koelle their
    languages in Freetown, printed in 1854; each note names the speaker where the book does.
  - **Asia, the first half (v0.113.0):** a fourth part, from Kyiv and Isfahan to Kamchatka and Sri Lanka: Ukraine, Belarus, Russia,
    the Caucasus' north, Iran, Afghanistan, Central Asia, Pakistan, India, Nepal, Bhutan, Bangladesh, Sri Lanka and the Maldives, with
    43 moments of its own. The Prakrits turning into Hindi, Bengali and Marathi, Sanskrit and then Persian at the courts of half a
    continent, Turkic crossing the steppe, the first languages of Siberia, and the alphabets that states gave and took away. Four
    more family trees (Slavic and Baltic, Iranian and Indo-Aryan, Dravidian, Turkic), 22 more pages to follow a language, from Church
    Slavonic and Persian to Hindi and Urdu, Tamil and Sinhala, and a guided tour, The tongues of Asia (10 stops).
  - **East and Southeast Asia, Australia and the Pacific (v0.114.0):** two more parts that complete the world. One goes from
    Mongolia, Tibet, China, Korea and Japan to Burma, Vietnam, Java and the Philippines, with 43 moments of its own; the other from New
    Guinea and Australia to Hawaii, New Zealand and Easter Island, with 27. One written Chinese over many spoken ones, Japanese and Korean
    finding letters of their own, Malay carried from port to port until it became Indonesian, canoes that took one family of languages
    from Taiwan to Madagascar and Easter Island, and hundreds of Australian and Papuan languages, with what was done to those who spoke
    them. An island shows nobody until its first canoes land. Groups too small to see are a dot with
    their name, and a tap in the sea beside them opens them. Svalbard, Christmas Island and the Cocos Islands have their own entries
    too. Two more family trees (Sino-Tibetan, Austronesian), 22 more pages to follow a language (Chinese, Mandarin, Cantonese,
    Hokkien, Japanese, Korean, Mongolian, Tibetan, Ainu, Vietnamese, Khmer, Thai, Burmese, Malay and Indonesian, Javanese, Tagalog,
    Cebuano, Māori, Hawaiian, Tok Pisin, Western Desert and Kaurna), and two guided tours (Languages that crossed the Pacific; The
    brush and the voice, 10 stops each).
- **Follow a language (Languages through time → a language, or Family tree, v0.109.0):** a page for each Romance and Germanic
  language, 52 in all, from Latin and Old Germanic to today's.
  - Its journey, one step at a time: each step moves the map to its year and place, and to what was spoken at home, at court or
    in writing. The slider moves the story too. Before the language was born, the map shows what people spoke there instead.
  - What was spoken before and what is left of it, how it began, what kings, courts and books used, how its sounds changed
    (noctem → noche), the writings that made it with a line of them, its forms, where it stands today, and the sources.
  - The family tree, Romance and Germanic: a line for each language from its birth to its end, sisters together, growing with
    the date. A tap opens the language; each page shows its mother, sisters and daughters.
- **Words that travelled (Languages through time → Words, v0.110.0):** 125 words followed over the map, from mouth to mouth.
  - One word, many daughters: what became of noctem (noche, nuit, notte, noapte), of the Old Germanic words and of the oldest
    ones of all. And words that changed hands: sugar from India, chocolate from Mexico, war from the Franks, coach from a
    Hungarian village.
  - Each stop moves the map to its place and year and draws a line from the mouth it came from, dashed where the link is argued.
    The countries that had the word by then take their language's colour. Each journey names its sources.
  - One text through the ages: the opening of the Lord's Prayer in 40 versions, from Greek and Gothic to today, and the first
    article of the Universal Declaration of Human Rights in 45 languages, each on its place.
  - A language's page says what it took from others and what it gave them: 76 exchanges, such as Arabic into Spanish or Norse and
    French into English, with how the two met and some of the words.
  - *Where did this word come from?*, a game made from all of these, and a guided tour, Words that travelled (10 stops, from the
    word for a hundred to OK). The search finds a word by any of its forms: noapte, chocolatl, sukkar.
- **Myths and legends (Filters → Culture → Myths and legends, v0.103.0):** 433 stories from every part of the world,
  each where it is set or was told: how the world began, great floods, heroes, monsters, tricksters, lost cities, how
  peoples and cities began, ghosts, and love and loss.
  - The ring of a story's sign has the colour of what lies behind it: something that happened, somebody who lived or a real
    place; something people saw; an idea; an invention by somebody we know of; or nobody knows. A paler ring means that the
    link is debated.
  - A card tells the story, what it meant, what really happened and how sure that is, how old it may be and what is left of
    it today, with its sources. It keeps apart when the story is set, when it was first written down and how long it may
    have been told. The stories of living faiths are called sacred stories, with what they mean to those who believe them
    beside what historians know; Indigenous stories are ones their peoples have shared, told under their names.
  - *The same idea elsewhere* leads from a story to other peoples' that share it: the flood, stolen fire, twins, the king
    who will return... Options pick a theme, what lies behind the stories, or one of the 26 ideas on its own.
  - At a past date the map has the stories known by then: a whole ring if already written down, a broken one if only told.
  - Countries' cards name their stories, and the search finds a story by any of its names.
  - A card opens the big story that tells the same tale (Time travel → Myths and legends, v0.104.0), where there is one.
  - **Real, legend or a bit of both?** (Learn → Quiz, v0.105.0): 87 claims to judge, ten at a time: a fish back from the
    dead, a pope who was a woman, an island on every map. Each answer says what is known and shows the place, and the end
    of the quiz links to the stories behind them. The sacred stories of living faiths are never asked.
  - **Where is it from?** has a Myths and legends category (v0.105.0), and there are two guided tours: What the legends
    remembered and Monsters of the world (10 stops each).
- **Folk creatures (Filters → Culture → Folk creatures, v0.106.0):** the 220 of those stories that are about a being people
  have met at the well, on the mountain or under the bed: fifteen yokai and more of Japan, the aluxes of the Maya,
  leprechauns, trolls, the domovoi behind the stove, the tokoloshe, the bunyip.
  - Ten sorts to choose from: little people and house spirits; keepers of the forest, the mountain and the mine; those of
    rivers, lakes and the sea; shapeshifters; terrors of the night; the restless dead; giants and ogres; dragons and
    fabulous beasts; the ones told to frighten children; and legends of our own time.
  - A card also says what it looks like, how people kept it away or happy (a bowl of porridge on Christmas Eve, a drink of
    maize left at the edge of the field) and what may lie behind it. *Others like it elsewhere* leads to the same sort of
    being among other peoples.
  - Beings that people pray to are not here, nor any that a people keeps to itself. Where a belief is alive, the card says so,
    and it says who was harmed where a tale was used against people.
  - With Myths and legends on too, each story is drawn once. Countries' cards have a line and a button of their own for the
    creatures, and Where is it from? a category, with what the creature looks like as the clue after a miss.
- **Fairy and folk tales (Filters → Culture → Fairy and folk tales, v0.107.0):** 92 tales where they are most at home, from
  Cinderella and Momotaro to Anansi, Brer Rabbit and Juan Bobo.
  - **A tale's journey:** opening a card draws the versions people wrote down (425 in all) on the globe, numbered by age, each
    with its year, its place, who wrote it and what was new in it. A line joins two versions only where one is known to come
    from the other, and a broken line where that is argued. *Follow its journey* goes from one to the next.
  - The card tells the tale to its end, what older tellings had that ours left out, what it was for, and what became of it.
  - Choose by kind (magic, dark woods, talking animals, clever folk, tales that teach, tales for the little ones, tales with
    an author) or by an idea they share: a stepmother, a forbidden door, an animal husband or wife, a helper, a race.
  - The ring's colour is the age of the oldest version we have. The Time machine shows only what had been written down by
    the date. Two peoples with the same idea are not said to have it from each other without evidence.
  - Search finds them in five languages, countries' cards have a line and a button for them, 12 open their step in *Tales
    that travel*, and Where is it from? has a category.
- **Customs of the world (Explore → Customs of the world, v0.95.0):** what is usual, accepted, frowned upon or against
  the law today, country by country.
  - 34 subjects in six themes, for 201 countries: at home and at the table (shoes indoors, eating with your hand, the left
    hand, alcohol, pork, dogs, toilet paper), meeting people (greetings, kisses, handshakes between men and women, tips,
    bargaining), clothes (hats, bare shoulders, hair, face veils, topless beaches), love and marriage (arranged marriages,
    cousins, several wives, living together, divorce, marrying before 18, marrying a foreigner), women, children and gender
    (same-sex couples, other genders, women who decide for themselves, children who work, smacking), and belief, power and
    the law (saying you don't believe, mocking those in power, cannabis, and since v0.99.0 owning a gun, with what each
    country's law says since v0.99.1).
  - On the map (the filter **Customs of the world**, Culture): one subject at a time, from usual to against the law; stripes
    where the law forbids it but it is common or tolerated. A tap on a country says what people do there.
  - A page for every country, from the panel, the Customs button on its card or the travel guide's Customs tab: what to know
    first (the laws on top, then what to avoid, what to do and what may surprise you), every subject with a note where there
    is more to say, who does it differently, and the sources with the month the laws were checked.
  - The levels say how most adults in the towns and cities see each thing; the pages say "usual here", not "people here are
    like this", and leave a subject out where no good source was found. The notes are in English and Spanish.
  - A link opens a country's page: `#customs=JPN`. The search finds the subjects by everyday names in five languages.
- **What's normal to me (Explore → Customs of the world → What's normal to me, v0.96.0):** say where you are from, and see
  what would be different for you anywhere.
  - Your country's usual answers count as yours. The app guesses the country from the device until you choose, and you can
    change any answer that is not yours, one by one.
  - Every country's page then has "For someone like you": in how many things it is much the same, theme by theme (a count,
    never one percentage); what is normal to you and against the law there, first; what is normal to you and frowned upon;
    what is normal there and not to you; and what is done another way.
  - The countries where the least and the most would surprise you, and the filter **How different from what's normal to me**
    (Culture), by all the subjects, one theme, or how many things normal to you are against the law there.
  - "About you, if you like" puts first what touches you (a woman, a same-sex couple, trans or non-binary, no religion, a
    dog…). It is kept in memory only and forgotten when the app closes. Your country and your answers stay on the device.
  - A link opens it: `#customs=me`.
- **Customs of the past (Explore → Customs of the world → Customs of the past, v0.97.0):** 69 cultures, from Babylon and the
  cities of the Indus to Edo Japan, the Inuit and Victorian Britain, and what was usual, accepted, frowned upon or against the
  law in each.
  - **Who would you have been?** draws a life by the real odds: most often a farmer, now and then a slave, hardly ever a king.
    As a woman, as a man or by chance; it says who was not free and how many children did not live to be five.
  - What would surprise you there, compared with what is normal to you, and what only the past took as normal: slavery, human
    sacrifice, leaving a newborn to die, blood feud, torture in court, public executions, a rank for life, paying for a bride.
  - Who people were (six to nine ranks, each with its share of 1,000 people, its life and how it was for a woman), marriage,
    childhood, foreigners, gender and love, belief and sacrifice, rank and law.
  - Every share is an estimate and the page says what it rests on. What nobody knows is said to be unknown: the cities of the
    Indus and Cahokia left no writing that can be read, so they have few answers.
  - The filter **Customs of the past** (Culture) puts them on the map, with the Time machine's date only those of that time,
    coloured by any subject. The card of a place in Life in the past links to its culture. The notes are in English and Spanish.
  - A link opens it: `#customs=past`, or one culture: `#customs=past:athens`.
- **Customs quizzes and stories (v0.98.0):** the customs of the world as questions, and told through time.
  - **Usual here, forbidden there** (Learn → Quiz): in which of four countries is this usual, or against the
    law, and where do people greet each other like this?
  - **Whose custom was this?** (Learn → Quiz): which of four cultures of the past took this for granted?
  - Neither asks about the subjects where a game would hurt (slavery, sacrifice, violence, children, who may love whom), and a
    question is only asked when one answer is right.
  - Every theme of a country's page, and the pages of the past, link to the stories that tell how the custom changed, and the
    list of the stories opens the customs map, What's normal to me and Customs of the past.
- **Deep time (Explore → Deep time, v0.45.0):** the Earth from its first days to today on one animated, interactive
  timeline, joined with the plate tectonics of Pangea to today. The continents move (the plate model back to a
  billion years ago, an impression before that), and the planet's look changes with time: a magma ocean, an orange
  haze before the air had oxygen, rusty bare land, Snowball Earths, ice caps that grow and shrink, green land once
  plants spread. 135 events happen where they happened (the great eruptions glow while they last, and the
  asteroid that ended the dinosaurs streaks in, flashes, sends shock rings round the globe and darkens the world),
  firsts pulse when their moment comes, and 321 past species appear at their fossil sites, moved with their
  continents, while they lived (tap one for its card with a picture, its size, diet and closest living relatives).
  Always on screen: how long ago, the eon, era, period and epoch in their official colours, the cosmic calendar (all
  of time since the Big Bang in one year), and the Earth's vital signs (oxygen, carbon dioxide, temperature, day
  length, the Sun's brightness, the Moon's distance, sea level, ice, the ozone layer) with a plain verdict: could you
  survive here? What lived then lists everything alive at that moment, in the sea, on land and in the air. Play the
  story: it flies through it all with 80 narrated moments, read aloud or timed to read. A true scale shows how
  little of the time is ours; Continents only gives the plain plate view. Also: the search finds species and
  events, Life through time stories link both ways, "Which came first?" in Learn, Today in deep time, three badges,
  and #deeptime= links.
  **From the Big Bang (v0.46.0):** a second chapter, the universe from its first instant to the Earth and the Moon,
  drawn as a scene: the point of light and inflation, the glowing fog of the first minutes with its quarks, protons
  and the first nuclei, the oldest light (an oval like the Planck map), the dark ages and the cosmic web of dark
  matter, the first stars and their supernovae, bubbles of reionisation, galaxies and an early quasar, cosmic noon,
  then the camera flies into the Milky Way (Gaia-Enceladus falls in; the place the Sun will form), the Sun's cloud
  collapses, the disc of dust makes the first solids, small worlds, Jupiter and Mars, and the young Earth is hit
  by Theia and gets its Moon. 25 events (tap them in the scene), 25 narrated moments with the cosmic calendar, and
  the universe's vital signs (age, temperature of space, size compared with today, what it is made of, light) from
  the Planck satellite's 2018 results. Chapters: From the Big Bang, The Earth, or Big Bang to today, both joined in
  one story; the true scale shows the Earth forming two-thirds of the way along. #deeptime=t380000 links go to a
  time after the Big Bang.
  **One play button (v0.46.1):** the clapperboard turns Narrated on, and the play button then tells the story
  (and pauses it); with Narrated off it runs through the years. Both go at the pace of what happens: quickly across
  quiet stretches and slowly through events and the scene's moments (the fog clearing, the flight into the Milky
  Way, Theia and the Moon gathering, which used to flash by), at 0.25× to 4× (the speed is on phones too). The
  narration reads each moment in one go, without a pause or a cut word at every full stop.
- **Legacies of the past (Explore → Legacies of the past, v0.44.0):** what past civilizations gave the world that we
  still use, and how connected that makes us: 20 civilizations (the Sumerians, Babylonians and Assyrians,
  Egyptians, Phoenicians, Greeks, Romans, Persians, the Islamic Golden Age, Ancient India and China, the Maya, Mexica,
  Incas, Taíno, Norse, Celts, Polynesians, the First Peoples of North America, the West African kingdoms and Aksum)
  and 628 legacies in 14 subjects: words and names, writing, numbers, time and calendars, science, buildings,
  tools, food, money, law, ideas, the arts, games and daily life. Each civilization has its homeland at its height on
  the map, its intro, its heirs today, a link to its time-travel story and, first, the words and names it gave us
  ("They gave us words like paper, ebony and oasis; names like Susan"), by kind (words, people's names, place names,
  days and months, stars and planets), each opening the legacy it comes from; each legacy says how they gave it
  (invented, developed, spread, named, tamed or kept alive, with what it was built on and whether it is debated), its
  story in more detail, its words (Nahuatl *tomatl*, Quechua *ch'arki*, Taíno *hamaca*…), the line of its journey to
  today step by step, and who uses it now: the countries in colour, darker where it is strongest. A country (its
  card's "Borrowed from the past", or a tap on the map) shows what it borrowed from each civilization, with a line from
  each, thicker for more, and the words it took from each. Search finds a legacy by its name or its words; a people story links to what its
  civilization gave us; "Who gave us this?" (Learn → Quiz, and some days the Daily challenge) asks which civilization
  gave a thing; the legacy of the day is in Today; and two badges, Heir of the ages (40 legacies) and All our
  ancestors (one from each of 20 civilizations). Links: `#legacy=egyptians`, `#legacy=mexica/tomato-words`,
  `#legacy=@MEX`. Data: `scripts/data/legacies/` (README there).
- **Search:** countries, cities, states and provinces, coordinates ("40.4, -3.7"), and what the filters show: the
  people of Who was born here?, museums, masterpieces and their artists, buildings and their architects, World
  Heritage sites, inventions and your own places. The filters that are on come first; a filter that is off is searched
  too, and choosing its result turns it on. Names match in any word order, by the start of each word and with a typo
  or two ("rafa nadal", "Nadal Rafael", "rafael nadl"). A result takes you to its dot: close enough that it stands apart
  from its neighbours, ringed, with its card open. With a filter whose legend lists categories on, its entries are
  found too ("Portuguese" with Languages highlights its countries).
  Everything also answers to the names people use (v0.89.0): short names (UK, NYC, the EU), names in other languages
  (Deutschland, Köln, Nueva York), former names (Burma, Constantinople) and everyday names (Tagalog, Farsi, Ayers Rock);
  the result says which one it was. It finds every language, and shows where it is spoken; currencies and organisations,
  and lights up their countries; and 3,700 mountains, rivers, lakes, seas, islands, regions and famous buildings that no
  filter needs to be on for. The names are in `src/search/aliases.ts`, the places in `public/data/search/places.json`
  (`scripts/data/search/`).
  It also finds the filters themselves (v0.90.0), by name or by what people call them ("richest countries", "northern
  lights", "DST"): choosing one turns it on. It finds the stories, over 300 famous subjects told inside them (the French
  Revolution, the Berlin Wall, the Moon landing) and over 8,200 battles, works, events and people: choosing one opens
  the story at that step. And 307 countries, empires and civilisations that no longer exist (the Soviet Union, the Ottoman
  Empire, New Spain): choosing one opens Borders through time at a map that has it, outlined, with its years, its capital
  and the countries that are there today; the few on none of the maps show today's regions in their place. An empty box
  shows your recent searches.
- **14 projections, smooth morph:** Globe, Plate Carrée, Mercator, Miller, Robinson, Winkel Tripel, Equal Earth,
  Natural Earth, Mollweide, Gall–Peters, Eckert IV, azimuthal equidistant, Lambert azimuthal, stereographic.
  Every filter (vector and imagery) works in every projection.
- **Filter stack:** turn on several filters, set opacity and order; each has a legend (tap an entry to highlight
  its countries) and values in the country card. Filters include:
  - Political: time zones with live clocks, alliances (EU, NATO, G20, BRICS…), government, independence…
  - What countries call themselves: each country by its own name, in its own language and script (Deutschland, Suomi, 日本,
    مصر), with its names in its other languages or how it is read underneath; cities, seas and regions are put away
    unless you ask for them. Every country's card has the same line, *Its own name*, with the languages, and the search
    finds a country by it.
  - People: population, density glow, life expectancy, median age, languages (main / family / branch), writing
    systems (the script of each country's main language, with a letter of each), religion…
  - Climate & weather: Köppen climate zones, temperature, rainfall, sea temperature, animated winds.
  - Landforms & water: mountain ranges, deserts, plateaus, peaks, rivers and lakes, shaded relief, elevation.
  - Flora & fauna: vegetation zones, forest cover, animal realms with the Wallace Line, 60 iconic animals, great
    migrations through the year (31 journeys by land, sea and air: where each traveller is in every month, with the
    year's key moments), biodiversity hotspots, national animals and plants.
  - Animals of the world: 405 animals covering the globe where they live (379 today and 26 lost since 1500), from
    sightings shared on GBIF. Zoomed out, each part of the world shows its best-known animal that its neighbours
    don't; zoom in for more, with their names. Show all or one group (mammals, birds, reptiles and amphibians, fish
    and sea life, insects and other small creatures), only the threatened (ringed by Red List category) or the Gone
    (the dodo, the thylacine, the passenger pigeon… where they once lived). An animal's card has its picture and call,
    its group and family, its Red List status, size and lifespan where Wikidata has them, the countries it lives in,
    and Show where it lives (its squares, darker where more people saw it, its best parks as numbered stars), Best
    places to see it, Its relatives, and its step of the Lost and saved story.
  - Wildlife parks (2,100 national parks and nature reserves, each with the animals it is one of the best places to
    see) and Zoos and aquariums (1,300).
  - Plants of the world: 305 plants where they grow wild (107 trees, 67 flowers, 45 cacti and succulents, 43
    carnivorous and strange plants, and 43 food plants in their wild homes), from sightings shared on GBIF, as a carpet
    like the animals'. A plant's card has its picture, group and family, Red List status, height and lifespan, the
    countries it grows wild in, when it flowers (live from iNaturalist), and Show where it grows (in green, with its
    best parks and gardens as numbered stars), Best places to see it, Its relatives and, for a crop's wild form, where
    it was first grown.
  - Famous trees (the record holders, checked by hand: the tallest, Hyperion, and the oldest, Methuselah, shown at
    their park because their places are kept secret; and Wikidata's remarkable trees) and Botanical gardens (1,300
    gardens and arboretums, each with the plants that grow wild around it).
  - Ecoregions: RESOLVE's 846 ecoregions coloured by biome, each in its own colour, or by how much of it is protected;
    a tap gives its biome, realm, area and protection and the plants and animals of ours that live in it. Highlight
    lights up one biome (the deserts, the rainforests) and names only its ecoregions, the others dimmed.
  - The breathing planet: NASA's twelve monthly pictures of how green the land is (MODIS NDVI, 2024), playing as a year
    or one month at a time: spring sweeping north in April and May, and south in October.
  - Nature's calendar: 150 spectacles of plants and animals (cherry blossom, flowering deserts, autumn forests, the
    great herds, the turtles' nesting nights…) by month, the best month marked; What's on this month lists them, the
    nearest to the middle of the map first.
  - Where our food first grew: 57 crops where people first grew them, when, and how they spread around the world
    (arrows to where and when they arrived), each linked to its plant and to its step of the Food stories.
  - Earth science: tectonic plates by boundary type, with arrows for how each part moves today (NNR-MORVEL56; a tap
    says how fast a place moves and which way: Madrid about 2.3 cm a year to the north-east); the Smithsonian's
    1,214 volcanoes of the last 10,000 years by their last eruption (all, since 1900 or the famous ones; a tap gives
    their type and last eruption; search finds them); animated ocean currents.
  - The oceans: the sea floor by depth zone (a tap gives the depth there); Drain the oceans, a slider from +70 m
    (all the ice melted, the big coastal cities under water, heights only, not a forecast) down to −11,000 m (the
    Ice Age land bridges at −120 m, then the shelves, the ridges and at last the trenches); undersea mountains and
    trenches (GEBCO's 5,400 names, the famous ones first, with how a feature got its name); hydrothermal vents;
    shipwrecks (66 famous ones with their stories and about 1,000 more, by era, search, the deepest); the living
    ocean (plankton and sea ice month by month, 2024); mangroves and kelp forests; the ocean garbage patches.
  - Inside the Earth's filters: earthquakes by depth (the 26,650 of magnitude 5.5 or more since 1970, shallow to
    700 km, with Draw a slice: two taps across a trench for the quakes within 150 km seen from the side, a sinking
    plate traced in them); mantle hotspots (Hawaii, Yellowstone, Iceland, Réunion and five more, with their island
    chains dated in millions of years); where a compass points (needles from NOAA's World Magnetic Model 2025 and the
    magnetic poles' tracks since 1590; a tap gives the declination there); underground wonders (56 caves, geysers and
    hot springs, impact craters and mines, each with its facts, found by search).
  - Economy & energy: GDP, income groups, top producers of 21 resources (oil, lithium, cobalt…), CO₂, renewables…
  - Culture & fun: flags on the map, national colours, driving side, calling codes, Olympic medals and more.
  - World Heritage: every site on UNESCO's World Heritage List after the July 2026 session (1,273, plus the 3
    removed), by category or by year listed, with the 58 in danger ringed in red. "Watch the list grow" plays the
    years from the first 12 sites of 1978, with play and pause, a slider to any year and one for the speed (half a
    year to eight years a second); a tap on a site opens its picture, Wikipedia's summary, its year,
    criteria and UNESCO's page, and a country's card counts its sites.
  - Where things were invented: the inventions of the Inventions stories where they were made, by age and field.
  - Who was born here?: where 34,765 well-known people were born (or died), from Wikidata: the world's best known and
    everyone the app features elsewhere (15,993, loaded first), then each country's own best known (18,772, loaded
    in the background and joined to the same dots, places, search and city guides). A dot is a place, in the colour
    of its best-known person's field, bigger for more people; by field (leaders, science, writers, art, music, film
    and stage, sport, thought, explorers) and by when they were born. A tap lists the place's people; a person's card
    has their portrait, years, birth and death places, Wikipedia, their life in Lives on the map when there is one,
    and the city's guide. Living people appear by birthplace only.
  - Close up, the dots of these filters that overlap (two museums in one building, a city's birthplaces) move
    apart, each with a thin line to its true place, so every one can be tapped; the layout holds still while
    you drag the map.
  - Imagery: NASA Blue Marble, yesterday's real satellite view (NASA GIBS), shaded relief, ETOPO.
- **Terrain in detail:** zoomed in, Shaded relief and Elevation are drawn by the GPU from terrain heights
  (Terrain Tiles on AWS: SRTM, GMTED, ETOPO1 and national data), and Satellite from Sentinel-2 cloudless 2016
  (about 10 m), for just the area on screen, sharper the closer you go; the zoom goes about four levels deeper. Tiles
  are kept in memory up to a cap and freed as you move on. In Settings: detail on or off, only on Wi-Fi (where the
  browser says how it is connected), and how much was downloaded. **Save an area for offline use** from the
  filter's legend: choose the detail, see the size first, and find the saved areas in Settings with their size and
  a delete button. **3D terrain** (the mountain button by the zoom buttons): the area on screen as a landscape on
  the curved Earth, draped with satellite, relief or elevation colours, with a slider that raises the mountains;
  drag to turn, pinch to zoom.
  - Live: day and night with city lights, earthquakes (USGS), weather now (Open-Meteo), the ISS, the aurora now (NOAA
    SWPC).
- **Beyond Earth** (the Space button): the globe becomes another world with its real map: the Moon, Mercury,
  Venus, Mars, Ceres, Vesta, Jupiter and Io, Europa, Ganymede and Callisto, Saturn, Titan and Enceladus, Uranus,
  Neptune and Triton, Pluto and Charon (NASA and USGS mosaics; Solar System Scope for the giant planets). Every
  world shows the IAU names of its places, sized as you zoom; tap one for its card: what it is, its size, and whom
  or what it is named after, in English and Spanish. Every landing on another world is marked, with the rovers'
  and moonwalkers' routes and a card for each mission. The Moon and Mars have a heights map, sharp tiles from NASA's
  Solar System Treks as you zoom in, and the 3D view; other worlds sharpen too where Trek has them. **The solar
  system** shows the Sun, the planets, the dwarf planets and Halley's Comet on their real orbits on any date from
  3000 BC to AD 3000, playing at a day to ten years a second; tap a world for its facts and visit it. Shared links
  open a world (`#world=mars`).
- **Stars, the galaxy and the elements:** behind the globe, the real stars and the Milky Way, lined up for this
  moment and the side of the Earth you face. **The night sky** from any place and time, or from where you are: 5,000
  stars in their colours, the 88 constellations with their figures, borders and names, the Milky Way (ESO's
  panorama), the Sun, the Moon with its phase and the planets, daylight and twilight; drag to look around, play the
  hours, switch to the northern or southern sky, and tap a star, constellation, nebula, cluster, galaxy or planet for
  its card (152 deep-sky objects, the brightest stars, every constellation's story). **Our galaxy**: one zoom from
  the nearest stars through our neighbourhood and the Milky Way seen from above to Andromeda and the Local Group.
  **Where the elements come from**: the periodic table filled with the share of each element made by the Big Bang,
  cosmic rays, dying small stars, exploding massive stars, exploding white dwarfs and merging neutron stars (after
  J. A. Johnson, 2019); an element's card shows where that happens in the sky (with a button back to the element), who mines it today (the resources
  filter, now with 54 mined commodities) and where it was discovered. Search finds constellations, stars, sky objects
  and elements; shared links open them (`#sky=Ori`, `#galaxy=M42`, `#element=Au`).
- **Your data:** a CSV (or a table pasted from a spreadsheet) becomes a filter with a legend, kept on your device
  and nowhere else. Rows can be countries (names in English or Spanish, the usual aliases, or ISO codes), regions
  inside a country (4,596 states, provinces and departments) or places with a latitude and longitude. Numbers are
  read with a decimal point or a decimal comma; a row per place and year (Our World in Data) or a column per year
  (World Bank) gives a year picker and "Play the years"; world and regional totals are set aside. Countries and
  regions are coloured by a number (nine palettes; automatic, even, logarithmic or rank scales) or by categories;
  points are sized by a number and coloured by a category, each with its card. Number columns by country can be
  compared with any country fact. Four samples to try: life expectancy since 1950, Latin America's biggest cities,
  World Heritage sites by Mexican state, and a list of travels.
- **Compare two filters:** any two country facts at once. Two numbers make a two-colour map (each in thirds,
  3 × 3 squares to tap) and a scatter chart linked to the globe both ways (tap a dot to fly to its country, tap
  a square to light its countries on the chart), with Spearman's ρ and Pearson's r in plain words, the
  countries furthest from the trend, and a reminder that correlation is not causation. A total against another
  (Olympic medals and population, oil and area…) can be divided ("per million people"). A category against a
  number gives a dot plot with medians; two categories give a cross table with Cramér's V. Start from the
  Filters panel, the More menu, or "Compare with…" in any country-facts filter's legend.
- **Time travel:** borders through time (54 maps, 123,000 BC → 2010) with start/end, play, speed and
  "What changed"; Deep time, which takes in Pangea to today (Merdith et al. 2021 plate model, 1,000 Ma → today), with
  the geological time scale.
  Researched stories play step by step on the map, with territory, routes, markers and a card with a Wikipedia
  picture for every person, work, place, dish or building:
  - Wars and conquests: 35 conflicts, from Alexander and Rome to the World Wars, with battles and aftermath. v0.91.0
    added nine: the Scramble for Africa, the Boxer Rebellion, the Cuban Missile Crisis, the Six-Day War, the Iran-Iraq
    War, the Falklands War, the September 11 attacks, and the wars in Afghanistan and Iraq. Contested places keep both
    names, each side's position is given as its own, and counts of the dead are ranges with their sources.
  - Eras and ideas: 14 stories, from classical Athens and the Islamic Golden Age to the Renaissance, the
    Enlightenment, the Industrial Revolution, modern art, rights and freedom, the Space Age and computing; and, since
    v0.91.0, Magna Carta, the Arab Spring, and how the spies of Iga and Kōka became the ninja of legend.
  - Food through time: 10 stories (the dawn of farming, maize, wheat, rice, the potato, the Columbian Exchange,
    spices, sugar, coffee, tea and chocolate) and 248 dishes of the world, with where and when they were born.
  - Great structures: about 220 structures from Göbekli Tepe to the Burj Khalifa (why, how and by whom), the
    Seven Wonders, the race to the sky, and bridges, canals and dams.
  - Homes, streets and daily life (v0.92.0 and v0.93.0): 20 stories, 319 steps and 1,162 items on the things nobody
    thinks about until they fail.
    - Building and the city: houses through time, from huts of mammoth bone to printed walls; how the world's peoples
      build their homes; what we build with, from mud to glass; flats; streets and roads, and who made them; the shape of
      cities; how water came to every home; and drains, sewers and toilets.
    - Daily life (v0.93.0): what we throw away; light at night; keeping warm and cool; kitchens and keeping food; washing;
      beds, chairs and sleep; what we wear; getting around town; shops and markets; childhood and school; fire and safety;
      and saying goodbye to the dead.
    - Each covers the whole world, says how things were made and who did the work, and ends with how it is done today and
      who still goes without, with the countries coloured from the figures of the WHO, UNICEF, the World Bank and others.
    - Four tours: **Under the city**, from the drains of Mohenjo-daro to Tokyo's flood hall; **A roof over our heads**,
      from huts of mammoth bone to Villa El Salvador in Lima; **An ordinary day**, from a pea at the window to a hammock;
      and **Saying goodbye**, nine farewells from a cave in Kenya to a jazz band in New Orleans.
    - On the map (v0.94.0), from the buttons at the top of the list or the Filters panel:
      - **Homes of the world:** 301 kinds of home in 169 countries, from gers, igloos and mud towers to council flats,
        suburbs, shacks and refugee shelters, coloured by what their walls are made of. A card says whose home it is,
        what the walls, roof and floor are made of, who builds it and how long it lasts, how people live in it, which
        problem it solves (cold, heat, floods, wind, earthquakes, a life on the move...) and how it is today, and lights
        up the countries where it is built. Options pick a material, a problem, or the homes lived in today or in the
        past; at a past date the map has the homes there were by then. 74 of them open their step in a story, and back.
      - **Water, toilets and cooking by country:** safe and basic drinking water, safe and basic toilets, people with no
        toilet at all, and clean cooking (WHO, UNICEF and the World Bank, 2019 or later), each with what it means.
      - Two quizzes (Where is this home from? and What was this home built for?) and a Pin it pack of 279 homes.
      - The homes are in `scripts/data/homes/` (one file per part of the world; its README has the format), the figures
        in `scripts/data/attributes/services_wb.json`.
    - The stories are in `scripts/data/living/`.
  - Customs and society (v0.98.0): 12 stories, 192 steps and 662 items on how people have lived with one another, and on who
    paid for it.
    - Manners and faces: greetings, from two kings' handshake in 845 BC to a wave through glass; manners at the table; hats,
      hair and veils; what was forbidden, and by whom.
    - Families and love: getting married; what women could do; love and gender.
    - Rank and power: born to a rank; people as property; children at work; the stranger at the door; gifts to the gods, from
      the first feasts to a flower on the pavement.
    - Each covers the whole world, tells the harm plainly and who stood up to it, gives disputed numbers as ranges,
      and ends with how it is today. No culture is told as better or worse than another.
    - Three tours: **Good manners around the world**, from Nimrud to a bite of injera; **They said no**, from Yanga's free town
      to a lunch counter in Greensboro; and **A stranger at the door**, from Sinuhe to a plot of land in Uganda.
  - Myths and legends (v0.104.0): 12 stories, 192 steps and 658 items on how the great tales were born, travelled and grew,
    and what may lie behind them. The single legends are on their own map (Filters → Culture → Myths and legends).
    - One idea, many peoples: the great flood; how the world began; dragons and serpents; tricksters; the land of the dead;
      lands that never were.
    - What lies behind: when legends remember (the landslide on the Columbia, the earthquake of 1700, Franklin's ships).
    - How a legend grows: King Arthur; vampires and Dracula; from sea serpents to Bigfoot.
    - The unseen neighbours (v0.106.0): the parade of the yokai, and the little people.
    - An arrow says whether a tale is known to have travelled that way or only may have. The same idea in two places is not
      called a common origin without evidence. The stories of living faiths are told as sacred stories, and Indigenous
      stories under their peoples' names.
    - 119 legends of the map open the step that tells them (`src/layers/legends-stories.ts`).
    - The stories are in `scripts/data/myths/`.
  - Peoples and civilizations: 18 stories and 936 items. The human story from Toumaï, 7 million years ago, to
    Homo erectus, the Neanderthals and Denisovans, Out of Africa, the peopling of the Americas and the
    Austronesian voyages; eleven civilizations (Mesopotamia, Egypt, the Indus, Persia, Kush and Aksum, ancient
    China, the Khmer, Ghana-Mali-Songhai, Great Zimbabwe and the Swahili coast, the Olmecs and Maya, the Andes);
    and 126 civilizations rising and falling in a time tour from 3300 BC to 1600. Dates before 10,000 BC read
    "N years ago".
  - Life through time: 13 stories, 198 steps and 539 fossils, sites, species and finders. A step older than 5
    million years is drawn on the continents of its age (the Merdith et al. 2021 plate model): every fossil moves
    with its plate, the continents drift from one step's age to the next, a tap on old land says what it is
    today, and a fossil's card gives the latitude it lay at. The stories run from the first life and the
    Cambrian explosion, through life coming ashore, the five mass extinctions, the dinosaurs, sea reptiles and
    pterosaurs, the age of mammals and the Ice Age giants, to the fossil hunters, where animals were tamed,
    species lost and saved, and ranges then and now. A time tour in 23 chapters places a catalogue of 136
    famous fossils on the drifting continents, from 3.7 billion years ago to today.
  - Games of the world: 11 stories, 130 steps and 431 items. Every Summer and Winter Olympics (1896–2026) and
    every men's and women's FIFA World Cup (1930–2026) is a step: each country is coloured by how it took part
    (host, champion, medals, took part, boycotted, banned or not invited), arcs fly from every team to the host
    city, and the host's card holds its medal table or last four. A tap on a country tells how its team did, or
    why it stayed away (Kazakhstan in 1980: part of the Soviet Union's team). Also the Women's World Cup from the
    1921 ban, a century of boycotts and bans, the Tour de France and the marathon, from Marathon to the first
    race under two hours.
  - Sports through time: 39 stories, 616 steps and 2,123 items. The ancient and folk ball games, how football got its rules,
    the family tree of the football codes, football conquering the world, clubs, leagues and cups, women's
    football, the Gaelic games, rugby union, rugby league, American and Canadian football and Australian rules;
    then cricket (two stories), baseball (two), tennis, the racket sports, golf, polo, field hockey, ice hockey
    and lacrosse; then basketball, volleyball, handball, gymnastics, boxing, wrestling, the martial arts, fencing,
    sumo, athletics, swimming, surfing, cycling, motor racing, horse racing and skiing. Each item is coloured by its
    sport (Ancient and folk ball games, football, rugby union, rugby league, American and Canadian football,
    Australian rules, Gaelic football, hurling and camogie, cricket, baseball and softball, tennis, badminton, table
    tennis, squash, golf, field hockey, ice hockey, lacrosse, polo, basketball, volleyball, handball, boxing,
    wrestling, judo, karate, taekwondo, fencing, sumo, athletics, swimming, gymnastics, cycling, motor racing, horse
    racing, skiing and surfing). The Sports today filter, a heat map of how each sport stands now, opens from the
    picker.
  - Journeys and trade routes: 14 stories, 216 steps and 627 items. Each step draws the next stretch of the
    journey, with the traveller (a ship, a caravan, a sledge) moving along it, and the way already travelled
    stays on the map as a faded trail; sea routes are dashed and kept at sea. The journeys of Xuanzang, Marco
    Polo, Ibn Battuta, Zheng He, Magellan and Elcano, Cook, Lewis and Clark, the Arctic explorers and the race to
    the South Pole; the Silk Road, the incense and spice routes, gold and salt across the Sahara, silver and the
    Manila galleons, and the Atlantic slave trade, told plainly with the Slave Voyages numbers and the
    resistance. The peoples met are named, with the guides and interpreters the journeys depended on.
  - Religions and philosophies: 10 stories, 159 steps and 482 items. Where the faiths and schools of thought
    began and how they spread, told plainly and with respect: what believers hold is given as their belief
    ("Muslims believe…", "by tradition"), and debated dates are given as debated. Hinduism, Judaism, Buddhism,
    the first philosophers of Greece, India and China, Confucius, the Dao and the kami, Christianity, Islam,
    Sikhism, and the African faiths carried to the Americas; and a time tour of the world's faiths from Göbekli
    Tepe to today, with today's numbers of believers from the Pew Research Center (2020).
  - Writing and languages: 11 stories, 167 steps and 447 items. The separate inventions of writing in
    Mesopotamia, Egypt, China and Mesoamerica, the alphabet's journey from Egyptian pictures to Unicode, the
    characters of East Asia, scripts made by one person (Hangul, Cherokee, N'Ko…), the code breakers and the
    scripts still unread, the world's language families, the Indo-European languages, the Bantu expansion, and
    Spanish from Latin to the world; and, since v0.91.0, Esperanto and other invented languages, and the sign
    languages of the world. 173 cards show a sample in its own script (cuneiform, hieroglyphs,
    Phoenician, Brahmi, Mongolian in columns…), drawn with small font files that are fetched only for the
    letters on screen.
  - Plagues and cures: 11 stories, 177 steps and 498 items. How epidemics spread and how people learned to
    fight them, told plainly: death tolls are given as ranges with their sources, and the people wrongly
    blamed are named as wrongly blamed. The Black Death month by month, plague through the ages, smallpox from
    variolation to eradication, cholera and John Snow, germs and antibiotics, malaria, yellow fever and the
    mosquito, the 1918 flu, HIV and AIDS, COVID-19 (with the debate over its origin as it stands) and vaccines
    for all; and a time tour of medicine from Egypt's papyri to mRNA vaccines, with 103 healers, books,
    hospitals and discoveries.
  - Natural disasters: 9 stories, 144 steps and 352 items. Eruptions, earthquakes, tsunamis, floods and
    storms, and how far their effects reached. Some go hour by hour, in the local time of each place
    ("1 November 1755, 09:40"): Vesuvius in AD 79, the Lisbon earthquake and its tsunami across the Atlantic,
    Krakatoa, the Indian Ocean tsunami of 2004 and the tsunamis that crossed the Pacific, drawn as they
    spread. Also Tambora and the year without a summer, floods, storms and droughts since 1887, and time
    tours of volcanoes and of earthquakes, with today's plate boundaries.
  - Music and dance: 7 stories, 112 steps and 383 items, 90 of them with a short clip of a free recording on
    Wikimedia Commons. Tap play on a card, or turn on ♪ in the story bar to hear each step's clip while the map
    moves, in stories and in tours. A time tour from the Ice Age flutes of the Swabian Jura to streaming, with a
    catalogue of 93 instruments, styles, pieces and musicians; classical music from Bach's Leipzig to the Rite of
    Spring; instruments of the world, each with its own sound; jazz, blues and soul, from Congo Square to
    International Jazz Day; rock, pop and hip hop, from Bombay's film songs to Afrobeats; Latin rhythms; and dances
    of the world, from the Natya Shastra to breaking at the Paris Olympics. Music still under copyright has no clip.
  - Books and writers: 7 stories, 116 steps and 319 items, 105 of them with a famous line in its own language and
    script (Homer's Greek, Murasaki's Japanese, Ferdowsi's Persian…), with how it reads and what it means. A time
    tour from Gilgamesh to e-books with a catalogue of 96 books, writers and libraries; epics of the world; tales
    that travel, from the Panchatantra to Pinocchio; novels at the places where they happen; poetry of the world;
    literature in Spanish, from the jarchas to today; and the story of the book, from clay tablets to screens.
    Long quotes come only from texts in the public domain; books still under copyright get one short line.
  - Art of the world: 7 stories, 113 steps and 341 items. Each work sits where it was made, its card shows the work
    itself (to open full screen and zoom) and where it is now. A time tour from the ochre of Blombos Cave to street
    art with a catalogue of 109 works, artists and museums; cave and rock art; the ancient world; Renaissance and
    Baroque painting; art of Asia; Impressionism to modern art; and works taken in war and by empires, and
    returned, with each side's case. Works still under copyright have no picture.
  - Inventions: 10 stories, 163 steps and 539 items. Where things were invented and how they travelled: a time
    tour from the stone tools of Lomekwi, 3.3 million years ago, to generative AI, with a catalogue of 113
    inventions; China's four great inventions and their journeys west; keeping time, from shadow clocks to the end
    of the leap second; lenses, from Ibn al-Haytham to the Webb telescope; flight, from kites to drones; messages,
    from Inca runners to undersea cables; power, from water wheels to solar panels; everyday inventions; who really
    invented it, with the disputed firsts and forgotten inventors; and inventions from Latin America.
  - World Heritage: 4 stories, 61 steps and 170 items. How World Heritage began with the rescue of Abu Simbel;
    sites destroyed and rebuilt, from Warsaw to Mosul; saving nature's wonders; and Latin America's history told
    through its World Heritage. Any story card for a World Heritage site says when it was listed and whether it is
    in danger, with a link to UNESCO.
  - Space exploration: 5 stories, 90 steps and 337 items, on the Earth and on the worlds they reached (a step on
    the Moon or Mars turns the globe into that world, with its landings and rover drives). Astronomy through
    history, from Nabta Playa and Babylon's diaries to Mauna Kea and the Atacama; the space race, from the V-2 to
    Apollo–Soyuz; footprints on the Moon, every landing from Luna 2 to Artemis II; robots to the planets, from
    Mariner 2 to Juno; and wheels on Mars, from Mars 3 to where Curiosity and Perseverance are now.
  - Lives on the map: 168 lives of scientists, writers, artists, composers from Monteverdi to Bowie, leaders, campaigners
    and athletes, from Hatshepsut and Confucius to Kobe Bryant, followed place by place: where they were born, studied, worked,
    made their great works, were exiled or imprisoned, and died, each step with their age, the route from the last
    place (by sea, by air, on foot) and the borders of that year. Only the places that mattered, not every stop of
    a tour; where historians are not sure of a place or a date the step says so. The last step shows the places
    you can visit today (birth houses, museums, graves). Twelve pairs of lives side by side (Chopin and Liszt, Pelé and
    Maradona, Darwin and Lincoln, born the same day…) in two colours, with a handshake where their paths crossed. A city's guide has a People tab (the
    lives that pass through it, who was born and who died there), search finds every life, and On this day has
    their births and deaths. Lives are written only for people who have died.
  - Browse and search every item of a story or a whole collection; shared links open a story at its step.
- **Explore:** measure distances (great circles, flight time), compare two countries, "true size" of countries.
  - **A point and its other side (v0.70.0):** tap anywhere, or paste coordinates in the search, to open a point and its
    antipode, with the line through the Earth between them and the meridian through both. Its card says what is there
    (the country or the sea, with its height or depth), the nearest city on both sides, the distance straight through
    the Earth and around it, how long a fall through a tunnel would take (about 38 minutes), the sun time, daylight and
    the sun's height on both sides, how fast the ground spins, gravity, how long a degree is, the way to the equator and
    the pole, where a compass points (the World Magnetic Model) and the climate zone, with the coordinates to copy in
    every format; The layers on the way down opens Inside the Earth there.
  - **Coordinates in the search (v0.70.0):** decimal degrees in any order and with any letters, degrees, minutes and
    seconds, degrees and minutes (GPS), UTM, MGRS, Plus Codes (full, or short near the map's centre) and links from
    Google Maps, OpenStreetMap, Apple Maps, Bing and geo: links.
  - **Latitude and longitude (v0.70.0):** a filter with the Earth's grid on any projection, finer as you zoom in and
    labelled at the map's edges, the Equator, the tropics, the polar circles, Greenwich and the 180th meridian, a cross
    with the coordinates of the map's centre (to copy, or open a point there), or the UTM grid of zones and bands with
    Norway's and Svalbard's exceptions.
  - **True size, several at once (v0.70.0):** up to six countries' outlines, each dragged with a finger or the mouse
    anywhere on Earth while the map stays still; the outline keeps its true size and the bar says how much the map
    draws it bigger there than at the Equator (×4 at 60° on Mercator), or that the map keeps areas true.
- **Learn & play:** quizzes (find the country, flags, capitals, states and provinces of 48 countries, where in
  the world, when was it built or made, dishes of the world, which era, which civilization, which geologic
  period, who won, guess the link between two country facts, which journey, which faith, which script, which
  language family, which epidemic, which disaster, what are you hearing, which book is it from, who made it, which World Heritage site, who invented it,
  which world is this, who landed here, which constellation, where was this element made, which country in between,
  how deep?, down to the core, name the sea feature, which ocean zone?),
  each ending with every answer and its picture; two games of time:
  Put them in order (four things from the stories, oldest first, then shown in order with their dates and pins on the
  map) and Time detective (a map of old borders with no names: which of four years is it from?); while a quiz
  is on, a mouse over the map outlines the country without naming it, and the quizzes that ask you to find a country or
  a state hide the seas' names too (v0.113.0); a daily challenge
  of eight questions, the same for everyone each day, with a streak and a result to share (every quiz puts the
  filters away while it is on, so their names give nothing away, and brings them back after); your progress, with right
  answers, day streaks and badges for six subjects, the daily challenge and the tours (kept in this browser);
  guided tours (our planet, twenty cities through time, from Athens, Baghdad and Xi'an to Buenos Aires, Rio de
  Janeiro and Cusco, history and culture, Out of Africa, capitals of the ancient world, the dinosaur trail, the five
  mass extinctions, Olympic cities, World Cup finals, the Winter Games, great races, along the Silk Road, around
  the world under sail, to the ends of the Earth, gold, silver and spices, holy places, pilgrims' ways, writing
  is born, code breakers, the story of the alphabet, languages of the world, pandemics that changed history,
  medicine's great discoveries, tsunamis across the oceans, the year without a summer, disasters of the Ring of Fire, first lines,
  great libraries, masterpieces and where they are, sounds of the world, cities of music, Latin America's World
  Heritage, nature's wonders, lost and rebuilt, China's great inventions, from the telegraph to the Web, invented in
  Latin America, a grand tour of the solar system, footprints on the Moon, born in the stars, a night under the
  Southern sky, journey to the centre of the Earth, wonders of the deep, famous shipwrecks: each plays by itself from its first stop and stops at its last, where ↺ plays it again); "On this
  day", any day of the year: what the Time travel stories tell of it, each opening its
  step (the story's X comes back to the day), and Wikipedia's selection of events, linked to the story that tells
  the same event. A story opened from a card ("Open its story") or a list starts paused at its step with all its
  controls; its X goes back to the map and filters there were. While a tour, a story or the years of a timeline
  play by themselves (or are read aloud), the screen is kept on, where the browser can (the Screen Wake Lock).
- **Master the world** (Learn → Master the world, or the Quiz panel): every capital, flag and country
  learned for good, a little each day. Three decks (the 193 UN members plus Vatican City and Palestine; territories
  such as Greenland or Hong Kong as a setting) and three ways to play: **Learn** (spaced repetition: the countries due
  today first, then up to five new ones; one you miss comes back three questions later, one you get right comes back
  the next day, then in 3 days, then about 2.5 times as long each time; right on 3 different days and it is mastered),
  **Run** (three hearts, a combo, a power-up every 10 in a row: fifty-fifty, a heart or a peek) and **Marathon** (the
  whole deck; a miss starts it over, and a country right 10 times running is skipped). Each question is on the globe:
  the country outlined and the rest dimmed, four of its cities as dots with no names (picked from a list, then tapped
  once known, then typed if you like, accents and small typos forgiven); after the answer the names appear, the
  capital gets a gold star, and the card says which of the four is biggest. Where a country has two seats of
  government the official capital is the answer and the other is explained (Bolivia: Sucre and La Paz), never
  offered as a wrong one. Flags are picked among four of the continent, then among their look-alikes; miss one for
  its look-alike and the two are shown side by side with how to tell them apart (Romania and Chad, Indonesia and
  Monaco, Ireland and Côte d'Ivoire…). Countries are picked among their neighbours, then tapped on a map with no names
  (no state names either). The card moves on by itself (fast, normal or slow), waits longer after a miss, and stays
  while you press and hold it; the keys 1 to 4 pick and Enter goes on. New countries come in the order you choose
  (balanced, best known first, most people first, by continent, A to Z or random), from the world or one continent.
  A daily goal of 20 answers keeps a streak that also keeps the Daily challenge's, which in turn adds one capital of
  yours to review. Progress by level and continent, badges (each continent's capitals, every capital, every look-alike
  flag told apart, every country among its neighbours, a marathon without a mistake, a week and a month of daily
  goals, 20 comebacks), a picture to share, sounds and buzz (a setting), and it works offline. **Your world**, a
  filter (Fun), paints each country by how well you know it: learning, known, mastered.
  A fourth deck, **State capitals** (📍 States), asks the capitals of the 289 states, provinces and regions of the
  twelve countries of Fill the states, one country at a time or all twelve: the state outlined among its country's
  states with its capital and up to three other cities as dots ("What is the capital of Biobío?"), later the other
  way round among four nearby states ("Valparaíso is the capital of…"); a state that is a city of its own (Mexico
  City, Berlin, Washington) has nothing to ask. Its own order ("Country by country"), progress by country, a 🔔, a
  badge for each country's capitals and one for all twelve; Fill the states' capitals count in it too.
  **Four more decks** (v0.39.0), on the same engine (spaced repetition, Learn, Run, Marathon, the daily goal, a 🔔
  each, a badge for each deck mastered), by continent:
  - **Outlines** (🖼️): a country's shape alone in the card ("Which country has this shape?"), picked among its
    neighbours; once known, found on a map with no names; then typed. Your world paints it too.
  - **Big cities** (🏙️): the 250 best-known cities (a share for each continent), a gold dot on a map with no names
    ("Which city is this?"), picked among its nearest big cities; then "Tap Mexico City" among their dots; then typed.
    The answer says its country, whether it is the capital and its people.
  - **Landmarks** (🏰): 300 World Heritage sites, each with its picture and name: in which country? Picked among its
    country's neighbours, then tapped on the map, then typed; the answer says when it was listed, and the picture's
    author and licence (read from Wikimedia Commons). Sites in more than two countries, or named after their own
    country (Great Zimbabwe), are left out.
  - **Rivers, mountains and seas** (🏞️): 51 rivers, 26 lakes, 31 ranges, 17 deserts, 30 peaks and 47 oceans, seas,
    gulfs, bays, straits and channels, drawn on the map in gold ("Which river is this?"), picked among the nearest of
    their kind; then "Tap “Danube”" among them in white; then typed (in either language, "Danubio" for "Río Danubio");
    the seas' names are hidden while it plays.
  - **Hard mode** (v0.39.1), a switch in Big cities and Landmarks: every city of a million people or more (553, the
    250 among them, each picked among its nearest of them all) and every World Heritage site with a picture (1,112).
    The cards are the same (what you know stays known); a badge for each hard deck mastered.
- **Fill the map** (Play → Fill the map): a world map coloured in country by country. Fill it with
  **countries** ("Tap Bolivia"), **capitals** ("Tap the country whose capital is Sucre"), **flags**, the **most people
  first** or the **largest first** (the biggest country left each time, so the map fills in order), **clues** (a ladder
  from hard to easy, one more after each miss: a national animal, dish or export, then a famous person or the highest
  point, then a World Heritage site; themes Nature, Culture, People or all) or **languages** (any country that speaks
  it is right). Pick where: the whole world, a continent or one of its 22 regions. Each country found is painted in its
  own colour with its name: ★★★ at the first try, ★★ the second, ★ the third; a wrong tap says which country it was
  and brings a hint (its neighbours, then a circle where it is), and after three misses it is shown in orange. One map
  per category is kept (start one over when you like); a full region offers the nearest one not yet full and the
  countries shown to try again. Tiny countries get a ring to tap. Every answer counts toward Master the world's daily
  goal, and countries, capitals and flags in its decks too. A **region of the day**, the same for everyone, is in the
  Map games panel; badges for a continent, a perfect continent, the world and every map; a picture of your map to share.
- **Fill the states** (Fill the map → **States**): Fill the map inside one country, its states, provinces or regions.
  All 48 countries of the States and provinces quiz by **name**; the twelve with their states' facts (Mexico, the United
  States, Brazil, Argentina, Colombia, Chile, Peru, Spain, Canada, Australia, Germany, India) also by **capital** ("Tap
  the state whose capital is Guanajuato") and **biggest first** (people, area). The answer says the capital, and the
  biggest city when it is another ("🏛️ Toluca · Ecatepec is the biggest"). A miss says which state it was and where in
  the country the one asked is ("It is in the north-west of Mexico"), then a circle; the map's own state names are
  hidden while playing. A map per country and category, ★ stars, Next country, badges (a country filled, its capitals, a
  perfect country, all twelve by capital), and a **country of the day** in Today (with its 🔔 reminder). The facts:
  each state's capital, area and people from Wikidata (CC0) by its ISO 3166-2 code, its other cities from GeoNames
  (CC BY 4.0), checked by `scripts/data/states/build-states.mjs --check` (in `npm run check:data`). A city's people
  are Wikidata's: the item GeoNames points to, else (v0.38.1) the municipality of the same name it lies in (Londrina,
  Joinville), else a place of its name within 10 km, each only within three times GeoNames' own count (a district of
  the same name is not the town); a city with no sure count has 0 in the file, so no game says which is biggest.
- **Where is it from?** (Play → Map games → Where is it from?, or in Fill the map's panel, v0.86.0): fill the map with
  things that come from each country: **animal breeds** (the breed atlases' dogs, cats, horses, cattle, sheep, birds…),
  **paintings and art**, **books**, **music** (kinds of music, dances, songs, operas, instruments), **famous people**
  (where they were born), **inventions and discoveries**, **famous buildings**, **dishes**, **myths and legends**,
  **folk creatures** and **folk tales** (v0.105.0 to v0.107.0; other countries that tell the same story are no miss), or
  **a bit of everything**.
  The card shows the thing asked: its picture when there is one, its name and its kind ("Dog breed", "Novel",
  "Cathedral"). A miss brings its clues (who made it and when, what it is like, a person's years), then the neighbours
  and the circle as in Fill the map; the answer says more about it, with the picture's credit. **Easy** asks each
  country's best-known one; **Hard** something less known, in the countries that have one. A country with nothing in a
  category is left out of its map (nothing is made up to fill it), and nothing whose name gives its country away is
  asked (no German Shepherd for Germany). Each category and level keeps a map of its own, with the stars, the regions
  and the picture to share of Fill the map.
- **Put it on the map** (Play → Put it on the map): a Wordle-style puzzle. Six things from a country
  or a region (a river, a lake, a mountain range, a desert, a peak or volcano, a city, a heritage site or famous
  building, a national park) to put where they are: tap a name, then one of the grey places of its kind (the rivers
  there as grey lines, the ranges as grey areas, the cities as dots...); on a computer a name can also be dragged onto
  the map. **Check**: each one turns green when right, or yellow to red by how far off it is, measured against the size
  of the country (300 km is far in Belgium and close in Russia). The greens stay, the others move; five checks. Mixes:
  Everything, Nature, Cities or Built. 114 countries have enough for a fair puzzle (three or more places of each kind
  asked); the others are played in their region or continent. A **puzzle of the day**, the same for everyone (a
  country one day, a region the next), is in the Map games panel and is shared as a grid of coloured squares. On a
  phone the card shrinks to the name being placed, so the map has room. Badges for a puzzle solved, all six at the
  first check, and a week of puzzles of the day.
- **Map games** (Play → Map games): thirteen games played on the map, each with a new puzzle every day that is the
  same for everyone (the panel's Today list), a best score and badges. The map, its labels and filters come back as
  they were when a game ends.
  - **Pin it:** drop a pin where a place is, five rounds. A pin on the spot scores 5,000; 1,500 km off scores about
    1,840. Sixteen packs, most of them places from the app's own data (capitals, World Heritage sites, great structures,
    battles, dishes, inventions, museums, masterpieces, animals, trees, sports grounds, breeds and homes of the world),
    or all of them mixed. Hard mode hides every name, even the seas'.
  - **Higher or lower:** which of two countries has more people, more forest, more coastline…? Twenty facts, the
    answer shown on the map as that fact's filter. The run goes on until the first wrong answer.
  - **Grand tour:** visit six cities in the shortest way you can find. By air (the shortest flight), by land (the
    fewest borders crossed, then the shortest), or a historical journey whose stops are the story's own places
    (Marco Polo, Ibn Battuta…). Scored against the best order, found by the app.
  - **Name them all:** every country of a continent, every capital, or every neighbour of a country, typed against
    the clock (ten seconds each). English and Spanish names both count.
  - **Border chain:** from a country, a neighbour, then its neighbour, never the same one twice, in 90 seconds.
    Crossing into another continent earns a bonus; a dead end stops the chain.
  - **Outline:** a country's shape, alone. Each wrong guess shows its neighbours around it (or, for an island, its
    continent and first letter). Hard mode turns the shape. The shape is framed on the country's main body: far-off
    islands (the Netherlands' Caribbean, France's overseas departments, the Azores) are left out of the frame.
  - **Museum hop:** five of the world's best-known paintings and sculptures, each in another museum; see them all
    from the first one with the least travel (the Grand tour's best order, on the art guide).
  - **Climate detective:** a city's year of weather, its temperature and rain month by month (the travel guide's
    climate normals); pin where it is. A bonus for a pin in the city's own climate zone (the Köppen filter's zones).
  - **Explorer's log:** follow Ibn Battuta, Magellan and Elcano, Cook, Lewis and Clark, Humboldt or Darwin by pinning
    each next stop of the journey; the story's step is told after each pin.
  - **Sunrise race:** where is the sun rising right now? Setting? Where is it noon, or midnight, and where is the sun
    straight overhead? Scored by the distance to the line, with day and night drawn after each pin.
  - **Whose life is this?:** a life's places appear one at a time with their years; pick the person among four. Fewer
    places, more points.
  - **Guess the date (v0.67.0):** the globe at a hidden date, its borders of the time without names (or, deep in time,
    its continents); which of four dates is it? Four rounds of history, one from each era, then one of deep time.
    1,000 points for the right date, 250 for the one next to it; showing the names of the time costs 400. While a round
    plays, the date shows nowhere. Badge: Reader of borders (every date right without the names).
  - Badges for each, Cartographer for three stars in every game, and around the app: Curator (50 masterpieces
    opened), Biographer (10 lives followed to the end) and a travel guide trip across three continents.
  - **Border hop**, getting from one country to a far one across land borders by tapping the countries on the map,
    their names hidden.
  - **Goals:** the same pair plays differently with each one. Fewest countries, fewest people, smallest area, or
    the shortest distance from capital to capital. Spain → China is 4 countries in between at the fewest (France,
    Germany, Poland, Russia), but 6 when the fewest people (272 million) is the goal, through Switzerland,
    Austria and Slovakia.
  - **Knowledge rounds:** only some countries may be crossed. Only Spanish-, Arabic-, French- or Russian-speaking
    countries, only those that drive on the left, only Olympic hosts, or none in NATO or the EU. A refused tap says
    why ("Brazil is not a Spanish-speaking country").
  - **Modes:** practice by level and continent, a daily route that is the same for everyone, Blitz (five routes
    against the clock) and challenge links that let a friend play the same round (`#hop=ESP-CHN&goal=people&beat=870`).
  - **Scoring, one system for all map games:** the app knows the best route (par). A route scores 1,000 × par ÷
    yours. ★★★ matches par; ★★ is one country more, or within 15 %.
  - **Hints** cost points and stars. Names (−150) and the goal's map (−200) leave at most ★★; each next step (−300)
    leaves ★.
  - **After a round:** the best route for each goal, and notes on the odd borders crossed: Kaliningrad, Nakhchivan,
    Cabinda, the Channel Tunnel…
  - **Progress:** bests, the daily-route streak and badges in your progress panel: six for Border hop, one for each
    other game (a pin within 25 km, a run of ten, a tour at par, a whole list named, a chain of fifteen, five shapes
    at the first try) and one for playing all seven.
  - **In the quiz:** "Which country in between?" (two countries that do not touch, and the one country you cross)
    is a quiz of its own and one of the daily challenge's eight questions.
- **Travel guide** (Explore → Travel guide): pick the cities you want to visit (690: every capital, every city of a
  million people or more, and towns rich in sights such as Cusco, Luxor or Kraków) by searching, by tapping their dot
  on the map, with Plan a trip on a country's card, or from your Want to go list. Whatever a city's guide opens (an
  animal, a park, a site on the map, a story) leaves a "← Montreal" chip at the top, back to the city at the same tab.
  Each city's guide has:
  - **Eat:** the city's dishes, then the rest of the country's and nearby countries', each opening its story in Food
    through time; the national dish; what was first grown nearby; and Wikivoyage's "Eat" overview, read live and
    credited.
  - **See:** World Heritage sites in the city and a day trip away, great structures, and the city's guided tour.
  - **Museums:** the best known within a few km of the centre (from Wikidata), by kind, with visitors a year where
    known.
  - **Facts:** languages, money, plugs and voltage, the driving side, the calling code, the time there against yours,
    today's sunrise and sunset, and the weather month by month with the best months to go.
  - **History here:** what the Time travel stories tell of the place, each opening its story at that step.
  - **Read more:** the city's Wikivoyage and Wikipedia pages.

  **The trip** is drawn on the map in order, with the distance and flight time of each leg and a Best order button.
  It is kept on this device, shared as a link (`#trip=lima,cuzco,la-paz`; `#guide=kyoto` opens one city) and prints
  as a page. Not in the guide: hotels, restaurants by name, prices, visas and safety advice, which change too often to
  keep right.
  **Your places** (v0.31.2): a ☆ on every row of a city's guide (its World Heritage sites, great structures, museums
  and the works in them, buildings, parks, nature's spectacles, dishes to try) and on the cards (a work, a museum, a
  building, a World Heritage site, a park, a zoo, a botanical garden, a famous tree, a spectacle) puts the place in the
  trip, under its city (the city joins the trip; a card's place goes under the guide city nearest to it); a work goes
  in as its museum, with the work as the reason to go. Plan a trip from an artist's or architect's trail brings the
  museums with the artist's works in each, or the buildings. The trip lists each city's places, nearest to its centre
  first until you reorder them, draws them on the map as numbered dots and prints them; the share link carries them
  (packed: `&tp=`). Optional **trip details** (dates, days in each city, where you start from, your passport, pace,
  budget, interests, a note) go with them. **Take the plan anywhere:** copy it for an AI assistant (Markdown: each city
  in order with its places and why, and a request for a day-by-day itinerary, getting between cities, entry and visa
  rules, opening hours and tickets, where to stay, costs and advice, saying what it is not sure of), or download it as
  Markdown or JSON. The app sends nothing anywhere: you paste or share it where you like.
- **Art and architecture** (Explore → Art and architecture): which masterpieces and buildings you can see in which city.
  - **Masterpieces where they are now:** for 182 museums, their best-known works (2,227, ranked by how many
    Wikipedias write about them), with a picture, the artist and the date; each picture shows its licence and author,
    read live from Wikimedia Commons.
  - **The city's art guide** (the travel guide's Art tab): "In Madrid you can see 110 of the world's best-known
    works", museum by museum, filtered by painting, sculpture, antiquities or other treasures, by period and by artist.
  - **Buildings** (the guide's Buildings tab): a city's notable buildings with their architects, by style.
  - **Artist and architect trails:** every museum that holds an artist's best-known works (Van Gogh, 56 works in 21
    museums), or every building of an architect (Gaudí's twelve), on the map (a tap on a dot opens its museum or
    building, and the trail's chip at the top takes it off), and Plan a trip turns the trail into a trip in the
    travel guide. A work's, museum's or building's card opened from these lists has Show on the map.
  - **Map filters:** art museums (sized by visitors a year), masterpieces (where they hang, by kind and period) and
    architectural styles (4,877 buildings, 2,763 of them with a style, from Gothic to Art Nouveau and today's towers).
  - **Now in:** the art items of the Time travel stories say where each work is today ("Now in: Louvre Museum,
    Paris"), with a link to that city's art guide.
  - **Play:** the quiz "Which museum is it in?" and a masterpieces pack in Pin it.
  - **Journeys (v0.67.0):** where each work was made or found and how it reached its museum. A work's card says
    "Made in Leonardo's workshop, Florence · 1503" or "Found at Fort Julien, Rashid (Rosetta) · 1799" and lists its journey, step by
    step with the years (made, kept, carried off, hidden, lost, found, in the museum; a place that is not sure says
    "probably"), and the map draws it: a line from where it began through each place to the museum, with the years.
    A museum's card lists its best-known works, each a tap away, and draws lines to where they came from. 225
    journeys are written by hand for the best-known works (the Mona Lisa, the Rosetta Stone, the Venus de Milo, the
    Nefertiti bust, the Elgin Marbles…) and 816 more come from Wikidata (where it was made or found, and its collections
    with their dates).
    - **Where they were made or found:** the Masterpieces filter's Show switch puts each work at its beginning; a tap
      lists what was made or found there and draws lines to the museums that hold them now.
    - **At a date** (the Time machine): each work made by then is where it was then: in a palace, a church, a
      collection or a museum, or still in the ground ("not yet found"), or at the last place known. In 1000 the Rosetta
      Stone is not in the British Museum: "In 1000: not yet found (Somewhere in the Nile Delta, probably near Sais)",
      and its journey marks that step.
- **Personal:** visited / want-to-go travel map with stats, notes per country, PNG / 4K / phone wallpaper export.
- **Read aloud:** guided tours and the Time travel stories read by your device's own voices, in English or Latin
  American Spanish (a Mexican or other Latin American voice before Spain's); the sentence being read is marked, the
  next stop or step waits for the voice, and music turns down while it reads. Choose the voice and speed in Settings.
  A guided tour that stops at a story shows one set of controls (the tour's play, back and next); the story's own
  come back when the tour ends.
- **Like your phone:** the app speaks your phone's language (the first of English, Spanish from Latin America or
  Spanish from Spain in its list; es-ES, or a phone in Catalan, Galician or Basque, gets Spain's) and follows it until
  you pick a language in Settings (📱 Like my phone goes back). Numbers, dates and times are written your phone's way
  when it speaks the app's language: es-MX 10,935.5 and 5:30 p.m., es-ES or es-AR 10.935,5 and 17:30, en-US May 3;
  otherwise Latin America's, Spain's or Britain's way. Settings shows the format in use with an example.
- **Two Spanishes:** Settings → Language offers English, Español (Latinoamérica) and Español (España). The texts are
  written once in Latin American Spanish; Spain's Spanish shows them with the words used in Spain (ordenador, patata,
  zumo, móvil, coche, vídeo, judías, gafas, añadir, penalti, prórroga, piso, quotations with vosotros…), on the page,
  on the map's labels and when read aloud (by a voice from Spain first). The rules (`src/app/spain.ts`) were written
  for the phrases the app uses and keep words that mean something else here (the Pope, "Maní" the town, "departamento"
  as a region, the human "computadoras" of Harvard and NASA). `npm run test:spain` applies them to all 52,616 Spanish
  texts, checks agreement ("el primer ordenador electrónico", "judías negras") and, with `--list`, prints every
  change for review. A share link carries the choice (`lang=es-ES`).
- **Your data on another device** (Settings): one file with everything this device keeps (badges, streaks and scores,
  your trip and its places, visited and Want to go countries, settings, playlists, your own data), saved, or sent
  with the phone's share sheet, and brought back on a phone or another computer (it replaces what is there). Saved
  offline areas stay on each device. The file is sealed (HMAC-SHA256 of its contents with a key in the app): one
  edited by hand still brings the trip, places, lists and settings, but not badges, streaks and scores. The key is in
  the app's code, so the seal keeps out casual edits, not a determined cheat.
- **Ambient mode:** full-screen rotating globe, screen kept awake, clock. Show the filters on your map, or a
  screensaver playlist: Our planet, Night and day, Restless Earth, Into the deep, Water and weather, Life on Earth, Animals of the
  world, Green planet, People and cultures, or Around Latin America, each view with its title and a line about it,
  read aloud if you like (off unless you turn it on: in Settings, in the screensaver's panel, or with the button a tap
  shows while a playlist plays, next to the hint to exit); or make your own playlist from views of the map (filters
  and place) and share it as a link.
  Names on the map (in Settings and the screensaver's panel): only the view's own (the default: the filters' names, a
  little smaller, without the map's countries, cities, states and seas), all, or none; they keep off the caption and the clock. A
  playlist's view shows the context its caption speaks of: the Green planet's deserts of North America and Borneo's
  strange plants; the Serengeti's, the Amazon's and Borneo's own animals in their lit-up biome; the Amazon and the Nile
  named among the rivers; the volcanoes a caption names; Latin America's Indigenous languages lit up by region and its
  World Heritage sites picked out; and Restless Earth's plates moving, deep earthquakes under Tonga, the Hawaiian
  hotspot and, last, the Earth cut open. What is saved while it plays is your map from before it.
- **Steady names:** as the globe turns, a name keeps its place and its side of its dot; one that loses its place to a
  neighbour fades out, and a new one fades in, instead of names blinking on and off. On a slow phone, where frames
  come far apart, names still settle (v0.32.0: a name is matched to itself by frames, not by time).
- **One look** (v0.40.0): one design across the app.
  - **The kit:** every text is one of six sizes, in units that follow the phone's text size (11, 12.5, 14, 16, 19 and 26 px at the default size). Emoji and icons have four sizes. Corners use four radii plus the pill.
  - **One icon per feature:** a line icon on a tile in its part of the app's colour:
    - Learn in cyan;
    - Play in violet;
    - Explore in green;
    - Time in amber;
    - Space in blue;
    - Tools and the map in pink;
    - You in grey.
  - **Where the tiles appear:** the More menu, each panel's title, Today, and the Learn and Play lists. Emoji stay for what is inside a feature.
  - **One result card:** every game ends on it, with its stars and score, a row per round marked right, close or off, and big Share and Play again buttons.
  - **The theme** follows the phone's dark mode unless one is picked in Settings, and changes with it.

## Development

**The start, in two stages** (v0.47.0): `src/main.ts` builds only the app, the shell and the base map, draws the
first frame (the renderer is `held` until `release()`, under the splash) and hides the splash; everything else (time
travel, learn and play, the guides, deep time, the filter packs, links) is `src/features.ts`, its own chunk, loaded
behind the globe, and `window.atlas` is set when it is done. A tab tapped before then opens once the lists are built
(`shell.markReady()`). Idle redraws are paced to twice the last frame's cost (at most 600 ms apart); moving, flying
and fading labels still draw every frame; a view that moved since the last frame draws at once. States and provinces
(1.8 MB) are read once the browser is idle after the start (v0.47.1; or as soon as the map zooms past web zoom 2.4). Measured with
`scripts/test/startup.mjs`-style runs: a Pixel 7 at 4× CPU slowdown on 4G (9 Mbps, 60 ms).

**Outside services** (v0.47.0): every call to a website Mundora doesn't run goes through `outside()` (`src/data/outside.ts`):
offline it fails at once (Wikipedia's summaries excepted: the service worker keeps them), it gives up after 15 s,
iNaturalist gets at most 60 calls a minute (the rest wait; a 429 pauses it a minute), and Wikimedia's sites get an
`Api-User-Agent` with the app's name and version (asked again without it if a site refuses the header). Map tiles keep
their own loader (`src/engine/tiles.ts`), which serves saved areas offline.

**Accessibility** (v0.47.0): `reducedMotion()` (`src/engine/motion.ts`) for the phone's reduce motion; the `--type-k`
multiplier on the text and icon tokens (iOS's Dynamic Type through `font: -apple-system-body`), read by the renderer
as `textScale`; 44-point hit areas on coarse pointers (`::after`, in `main.css`); `src/ui/mapsay.ts` keeps the map's
description; a slider takes its name from `slider(…, label)` or from Settings' `field()`.

**The website's own pages** (v0.48.0): `site/<page>/<lang>.html` holds the text of the privacy policy and the help
page in each language (a fragment, no menu); `scripts/site/build.mjs` wraps them, adds the credits from
`public/data/credits/credits.json`, and writes `public/privacy.html`, `public/privacy.es.html`… on every build (they
are not kept in git). `--check` (in `check:data`) fails when a language's page loses a section, a question, a link or
the donation markers the English has. The English page sends a reader to their browser's language unless the address
says `?lang=en`; `?app=1` (links from the apps) hides the donation parts. The Ko-fi page's name is in
`src/app/donate.json`: with none, nothing about donations shows anywhere. `src/ui/donate.ts` gives the button (never in
the apps) and the pages' addresses. Where the reader is: `src/app/here.ts` turns the device's location into a country
on the device and keeps only the country. Every **Use my location** (Seasons, Tonight's sky, the sky, the Point tool,
What grows here?, What lives here?) goes through `src/app/locate.ts` (v0.82.1): an approximate place, asked again once
when the phone is slow, a message saying what went wrong (the app not allowed, the phone's location off, too slow), and
the last place found, kept on the device only, when no new one comes.

**The design kit** (v0.40.0):
- The tokens are at the top of `src/styles/main.css`: `--fs-*`, `--icon-*`, `--r-*`, `--sp-*`, `--shadow-*` and `--hue-*`. `node scripts/tools/css-tokens.mjs --check` (in `check:data`) fails on a px font size or radius off the kit; without `--check`, it puts them on the kit.
- A feature's tile comes from `ftile(id)` (`src/ui/features.ts`). A panel's title gets it from its sheet id.
- A game's result comes from `resultCard()` (`src/ui/result.ts`).

**Games and quizzes borrow the map** (v0.43.2): one that hides the map's names or puts the filters away calls
`app.lend(this, { labels, active })` with them as they were, and `app.giveBack(this)` once they are back. Until then
the app saves (and shares) what was lent, so leaving the app mid-game keeps nothing hidden. The game host
(`src/play/host.ts`) and Learn's quizzes (`clearFilters` / `restoreFilters`) do it; ambient mode keeps `app.held`.

**Back** (v0.43.2): `Shell.back()` closes what is on top (a picture full screen, the welcome, a list, the search,
ambient mode, a panel, a game or quiz, a country's card), and `Shell.openCount()` says how many are open. In the apps
Android's back button calls it (`src/native/chrome.ts`). On the website `src/ui/backnav.ts` adds one step to the
browser's history for each thing a tap opens, so the phone's back gesture closes it instead of leaving the app; a
thing closed by its X takes its step off, and the address stays the newest one the app wrote; a link's new address is
kept as it comes (v0.43.3: our steps are marked, the page's first one too, so a step without a mark is a new address
opened in the page, not a back). Games and quizzes register with `shell.onBack(close, isOpen)`.

**The phone's keyboard** (v0.43.3): `PlayHost` reads its height from `visualViewport` into `view.keyboard`, so the
free map area (`view.mapH`, `midY`) ends above it as it ends below a card; the game on screen frames its question
again (`refit()`), and `view.fitZoom()` keeps a country, or a game's points, no closer than they fit in that area.
With the keyboard up the area is whatever room is left between the card and the keyboard (v0.43.4: its least height
of 200 px reached up under the card on a phone with little room), and `fitZoom()` works from the area's scale as it
is now, not as it was at the last frame (the country came out a quarter of the size). Typing a name (Master the
world, Outline), the names that match show as a row to tap (`ui/suggest.ts`, v0.72.2) in place of the browser's
`<datalist>`, which Android's WebView shows as a drop-down over the answer box and the keyboard: under the box with a
mouse; on a phone docked at the bottom of what is in view, above the app's bar where that stays above the keyboard.
A tap answers with that name.

**Today's puzzles as far as they went.** Today's challenge (v0.43.2) is kept in `atlas-globe:daily-run` after every
answer. Every other daily (v0.43.3: Put it on the map, Fill the map's region and country of the day, and the map
games' daily rounds) keeps its round with `saveRun(game, day, …)` / `loadRun` / `endRun` (`src/play/runs.ts`, one
key, `atlas-globe:runs`). Opened again the same day, a puzzle goes on where it was, with the answers, misses and hints
kept; a timed one's clock keeps running meanwhile; Higher or lower comes back by replaying its seeded questions.

**Texts** (v0.41.0, One voice; v0.42.0, more languages). Every text is written where it is used, in English and Latin American Spanish:

```ts
L('Out of {0}', 'De {0}', fmtNumber(total))                       // values as {0}, {1}… a translator can move
L('{0, plural, one {# day} other {# days}} in a row', '{0, plural, one {# día seguido} other {# días seguidos}}', n)
L('Tap the {0}', 'Toca {1} {0}', name, article)                  // Spanish may use more values than English
Lc('a stripe on a planet', 'Streak', 'Franja')                   // the same English with another meaning: a context
tx(item.name)                                                     // a data field { en, es } (txs for lists)
```

- `npm run i18n:extract` writes `i18n/messages.json`: every text by its English (and context), with the Spanish and
  where it is used, for translators. A language beyond English and Spanish is `public/data/i18n/<lang>.json`, the
  English (or `context␄English`) to its translation, listed in `SHIPPED` in `scripts/i18n/extract.mjs` (v0.42.0:
  `pt`, `fr`, `de`), and in `LANGS` and `FILE_LANGS` in `src/app/i18n.ts`; a text it lacks shows in English. Pairs
  written as `title_en`/`title_es` and a tour's `at(…)` stops are texts too.
- **Names** (v0.42.0): `nm(english, spanish)` gives a place's, species' or data word's name in the reader's
  language; `tx()` falls back to it for data fields. `public/data/i18n/<lang>-data.json` maps the English to it:
  `NODE_USE_ENV_PROXY=1 node scripts/i18n/names.mjs` builds it from Natural Earth's NAME_PT/FR/DE and from the
  Wikidata labels (QLever) of the items behind every name in `public/data` (the items come from the build caches in
  `.cache/`; only names that read differently are kept), then adds `i18n/data-<lang>.json` (the data's short texts
  and the names Wikidata lacks, translated by hand). `lower()` lowercases a name inside a sentence (German keeps its
  capitals), `ordinal()` writes 1st / 1.º / 1º / 1er / 1., `monthName()` takes the phone's calendar names, and
  `englishNote()` is the line on prose panels.
- `node scripts/store/check.mjs` (in `check:data`) keeps the store listings within both stores' limits.
- `npm run test:i18n` (also in `check:data`) checks the patterns (values, plurals, selects, pseudo-language) and fails
  on an `L()` that is not two plain texts, a value a pattern does not use, a text or data field that picks its
  language by hand (`es ? 'Hola' : 'Hello'`), an English text with two different Spanish (the glossary: one word for
  one thing, or a context), a shipped language missing a text, or an out-of-date `messages.json`. Grammar written in
  code on purpose (deep-time numbers) is marked `// i18n: by hand`.
- `?pseudo` in the address shows every translatable text accented and in brackets ([Ŝháré]), so a text still written
  straight into the code stands out.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build (with service worker) into dist/
```

Browser checks (Playwright, pre-installed in CI images):
`node scripts/test/shot.mjs <url> out.png`, `scripts/test/hero-shots.mjs`, `phone.mjs`, `live-mock.mjs` (live APIs mocked).

The service worker is the one vite-plugin-pwa writes, plus `public/reminders-sw.js` (imported into it): the daily
reminder's choice, its notification and its tap. The page leaves what it reads in Cache Storage (`atlas-reminders`).
`npm run test:reminders` checks the choice and the calendar file with Node.

**The iOS and Android apps** (v0.43.0), called **Mundora** in the stores and on the home screen (since v0.43.5 the
website is Mundora too, with the same icon), are the same code, wrapped with [Capacitor](https://capacitorjs.com) (`capacitor.config.ts`; app id
`io.github.divaor.globe`). Their store texts are `store/listings/<locale>.json` (`node scripts/store/check.mjs`). The native projects are `ios/` and `android/`; all of
`dist/`, data included, goes inside the apps, so they work offline from the first launch. The website never loads
the apps' code: `src/main.ts` imports `src/native/boot.ts` only when `src/native/platform.ts` sees an app.

- **In the apps:**
  - **No service worker.**
  - **Storage:** every `localStorage` key is copied to the app's own storage (`src/native/storage.ts`) and put back
    if iOS clears the page's.
  - **Phone features:** the phone's share menu, clipboard and file saving stand in for `navigator.share`, the
    clipboard and download links (`share.ts`). Links to other sites open the phone's browser (`links.ts`). Location
    uses the phone's prompt and is coarse (`geo.ts`). Android reads aloud with the phone's voices (`tts.ts`).
  - **Reminders** are scheduled ahead as phone notifications (`src/today/remind-plan.ts`, `notify.ts`).
  - **Saved areas** keep their tiles as files (`src/engine/tilestore.ts`, `tilefiles.ts`).
  - **Feedback and system controls:** the phone taps for each answer (`haptics.ts`). Android's back button closes
    what is on top (`Shell.back()`). The status bar follows the theme, and links to the website open the app at the
    same place (`chrome.ts`, `store/app-links/`).
- **Building:**
  - `npm run app:sync` builds the site and copies it into both projects.
  - `npm run app:android` also builds a debug APK (it needs the Android SDK; `android/local.properties` names it).
  - iOS builds on a Mac.
  - The app icon is drawn by `node scripts/app/icons.mjs` (`--preview <dir>` shows the three styles), then
    `npm run app:icons` makes every size. The splash is the page's own drawn as pictures by `node scripts/app/splash.mjs`
    (v0.54.3; `app:icons` runs it last): the orb and the name as Android's splash icon at every density, in the middle
    of the older Android launch screen, and as iOS's launch picture.
- **GitHub (`.github/workflows/apps.yml`):**
  - Every change to the apps builds both: an APK and an AAB, and an iOS build for the simulator.
  - Started by hand with "upload", it sends them to Play's internal test and TestFlight, given the secrets listed at
    the top of the workflow.
  - The version comes from `package.json`; the run number is the build number.
- **Tests:** `npm run test:native` (in `check:data`) checks the reminders' plan, links, file names and the native
  projects' settings. Smoke section 49 runs the site as a pretend Android app (`window.__atlasNative = 'android'`).

## Adding a filter

A filter is one object implementing `LayerDef` (`src/layers/types.ts`). Most data filters are one call:

```ts
import { numericLayer } from './choropleth';
export const myFilter = numericLayer({
  id: 'my-filter', category: 'economy', icon: '📈',
  name: { en: 'My filter', es: 'Mi filtro' }, desc: { en: '…', es: '…' },
  palette: SEQUENTIAL.viridis, scale: 'log',
  values: () => ({ USA: 1, MEX: 2 /* ISO alpha-3 → value */ }),
});
```

Register it in `src/layers/index.ts`, or drop a module in `src/layers/packs/` whose default export registers
filters. Even simpler: add a field to `public/data/attributes/countries.json` (with `label_en`, `label_es`,
`type`…) and it becomes a filter automatically, and one Compare two filters can use (a number with
`"measure": "total"`, such as a production or a count, can also be divided by population, area or GDP).

## Data

All data are pre-built and committed under `public/data/`; the scripts that build them are in `scripts/data/`
(each folder has a README), and most data folders have a `SOURCES.md` with sources, licences and attribution.
Every source, library and font is in `public/data/credits/credits.json` (v0.47.0), in five languages, shown in About
and credits; `scripts/test/credits.mjs` (in `check:data`) fails when a source named in a `SOURCES.md`, this README, a
filter's credit line, an outside website the code calls, a library or a font is missing from it.
Main sources: Natural Earth (public domain), NASA Blue Marble and GIBS, NOAA ETOPO1 and ERSST, NCEP/NCAR Reanalysis 1,
ECMWF ERA-Interim, GPCP, Köppen–Geiger (Kottek/Rubel), GeoNames (CC BY 4.0), aourednik/historical-basemaps (GPL-3.0),
Merdith et al. 2021 plate model (CC BY 4.0), PB2002 plates (ODC-By), CIA World Factbook, World Bank, Our World in Data
(CC BY 4.0), mledoze/countries (ODbL), Unicode CLDR, flag-icons (MIT).

**The names on the old maps** (v0.115.0) are written by hand in `scripts/data/history/names.txt`, one line per name of the
maps with its English, Spanish, Portuguese, French and German; the English also corrects what the maps misspell ("Burgandy")
or name wrongly (Brazil was no kingdom in 1878). `scripts/data/history/build-names.mjs` makes `public/data/history/names.json`
and `--list` tells which names have no line: about 1,700, nearly all of them peoples' own names. The maps' data and everything that
points at it (Life in the past, the search's former countries) still go by the maps' own spelling.

**Western Sahara** (v0.43.6) is drawn whole. Natural Earth (since v5) puts the part Morocco administers, west of the
sand wall, inside Morocco and keeps only the strip east of it as Western Sahara. `scripts/data/build-base.mjs` cuts
Morocco at the parallel 27°40′ N (west of 8°40′ W), the boundary between the two, and gives what lies south of it to
Western Sahara: in the countries at every level of detail, in the states layer (Western Sahara is one region, the
whole territory) and in the city list (Laayoune, Dakhla, Smara...), as the UN lists it and Natural Earth drew it
before. The cut is made after simplification, so no other shape moves. What is built from these was rebuilt with it:
the borders timeline's 2026 map (`build-history.mjs --keep-colours` on the recorded source commit: only
`world_2026.json` changes), Put it on the map's places, the stories' areas that take in either, the animals' countries,
the map games' capitals and the travel guide's Laayoune.
**Regions corrected** (v0.110.0). Natural Earth gives some regions the name of another one of their country: two of
Ecuador (Ambato is in Tungurahua, Tena in Napo), four of Eritrea, eight of Guyana and two of Slovenia. It also files 63
cities under a neighbouring region: La Plata, Mar del Plata, Puno, Xining, Tirana... `scripts/data/region-fixes.mjs`
puts them right when the maps are built, and `--check` sees that they stay so.

**Countries whole** (v0.58.1). Natural Earth draws the north of Cyprus that Turkish Cypriots administer (recognised
only by Türkiye) and the UN buffer zone, Somaliland and Baikonur apart from Cyprus, Somalia and Kazakhstan.
`scripts/data/whole-countries.mjs` draws each in its country: the shapes are merged on the built topology (the drawn
arcs are reused, so no other shape moves), the parts leave the countries' properties (their people counted in their
country's), their regions in the states layer and their towns in the city list become their country's (Hargeisa a
region's capital), and the files built from them follow (`npm run data:whole`; `check:data` fails if a part is named
on its own anywhere). `build-base.mjs` does the same as it builds. A story's area may still name `CYN`, `SOL` or `KAB`:
that region of the country. The British bases on Cyprus (Akrotiri, Dhekelia) stay the United Kingdom's, and the
borders timeline keeps the Turkish Cypriot-administered area as it was drawn year by year.
Time detective measures, for nine regions, which polities hold each borders map's land and how different two years
look there (`scripts/data/history/detective.mjs`, `public/data/history/detective.json`); On this day lists the
stories' dated steps and items by day (`scripts/data/build-onthisday.mjs`, `public/data/onthisday/`); and
`scripts/test/tours.mjs` checks that every tour stop opens a story step that exists.

**The travel guide** (`scripts/data/guide/build-guide.mjs` builds `public/data/guide/`): its 690 cities are the
app's own, each with its Wikidata id from Natural Earth's populated places; what to eat, see and what the stories
tell come from the app's collections; museums near each city and its Wikivoyage and Wikipedia page names come from
Wikidata (CC0); the weather is CRU CL 2.0's monthly normals for 1961–1990 (University of East Anglia, New et al. 2002).
Wikivoyage's text is read live in the browser and credited, not stored in the app.

**Art and architecture** (`scripts/data/artguide/build-artguide.mjs` builds `public/data/artguide/`): every museum
near the travel guide's cities with articles in 20 Wikipedias or more, with its works now in its collection or a part
of it (the Louvre's Department of Paintings), keeping those with three works or more; notable buildings that name
their architect (or, without one, a style); and where our art items are now. All from Wikidata (CC0), fetched once and
kept in `scripts/data/artguide/`; pictures are Wikimedia Commons files, loaded by the browser with their licences.

**Cities of the past** (`scripts/data/cities/build-cities.mjs` builds `public/data/cities/ancient.json`, v0.68.0;
the format in `scripts/data/cities/ancient/README.md`): 300 cities written by hand, region by region, from
historians' and archaeologists' estimates (Chandler's *Four Thousand Years of Urban Growth*, Modelski's *World Cities*
and each city's excavators, named in each city's sources): their years, names of the time, people over time, monuments
with the years they were built and destroyed, moments of history and what they are today. The checker
(`--check-file`) catches years out of order, missing Spanish, a place outside the file's region and a name used twice.
Each city's Wikidata (CC0) item, matched by its name and place through QLever (`fetch-cities.mjs`), gives its picture
and its names in Portuguese, French and German.
**Pompeii in 3D** (v0.82.0, `public/data/city3d/SOURCES.md`): `scripts/data/city3d/pompeii/extract.mjs` keeps what
OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) maps around the crossroads (walls, buildings with their
archaeological addresses, kerbs, streets, gardens; `--fetch` downloads it from the OSM API), and `build.mjs` builds the
town from it: blocks between the streets, shop fronts cut between the mapped party walls, a use for each (shop, food
bar, bakery, workshop, door, shrine), two storeys on the main streets, atria and gardens in the big houses, tiled roofs
over any plan, and the ruins of today at the heights that survive. Every vertex says how sure we are of it. The plan
(`crossroads.json`, with the texts in five languages from `places.json`) and the gzipped meshes (`crossroads.bin`,
about 2 MB) are under the ODbL; the viewer (`src/city3d/`, three.js, MIT) is loaded only when the view opens.
The whole town (v0.83.0): `extract-city.mjs` keeps OpenStreetMap's map of everything inside the walls (`osm-city.json`:
the wall's line, gates and towers, streets, walls, named places and points, gardens and lawns), and `build-city.mjs`
builds `city.json` and `city.bin` (about 6.4 MB gzipped) from it: streets carried on where the map stops, blocks cut by
lanes into plots 11 to 17 metres wide, houses with atria and peristyles, the part that is dug (near mapped walls or
places) and the part still buried, the landmarks from their outlines (temples on podiums with porches and gables,
colonnaded courts, stepped seats for the theatres and the amphitheatre), the wall, towers and gates, and the cards
from `town.json` (texts in five languages, matched to OpenStreetMap's names). The meshes come in tiles, each with its
own origin, so the far side of the town stays steady on a phone's graphics.
The street level and the landmarks in detail (v0.84.0): `extract-city.mjs` also keeps OpenStreetMap's fountains and
columns, and `build-city.mjs` gives every plot's street front its use (shops with rooms, counters and amphorae, doors,
windows, balconies, notices), finds where the streets meet (fountains at the buried crossings, shrines on some
corners, stepping stones), turns the way OpenStreetMap maps round the forum into its porticoes, and builds the
landmarks from OpenStreetMap's columns where it maps them (the forum, the basilica, the Temple of Apollo, the Samnite
Palaestra), the rest at their spacing; `city.bin` is now about 9.4 MB gzipped.
Houses to walk into and more landmarks (v0.85.0): `build-city.mjs` plans the rooms of every house with a street door,
in the house's own frame (OpenStreetMap's courts and the holes in its outlines become gardens; the rest by rule:
passage, atrium, side rooms, tablinum, dining rooms, garden and colonnade; a few houses have options in `town.json`,
such as the Faun's two atria), draws their walls, doorways and floors into a file of their own (`city-in.bin`, about
3.2 MB gzipped, loaded once the town is on the screen) and lists the rooms in `city.json` for their cards. The
landmarks gain the Temple of Isis's altar and purgatorium, the Small Theatre's windows, ceiling and stage doors, the
Macellum's shrine, fish counters and shops, the baths' yards, colonnades and round rooms, and the kerb of the Large
Palaestra's pool. The Stabian Baths stand wholly inside the crossroads' square, so `build.mjs` now draws their sanded
yard, their pool (along the yard's west side) and their round room, and the whole town leaves them to it; `city.bin` is
about 9.0 MB gzipped.
Facade detail and street life (v0.87.0): `scripts/data/city3d/facade.mjs`, shared by `build.mjs` and `build-city.mjs`,
fills a street front's openings (lava thresholds, door leaves, the boards of a shut shop or those stood inside an open
one, sills, shutters and bars) and draws the eaves over the street (the boards under an overhang now 0.6 m deep, the
rafters' ends, the antefixes), the balconies and the painted notices. Its choices come from a hash of the place, so a
new detail does not reshuffle the town. Along the main streets every board, leaf and rafter is a solid, elsewhere a
flat fill; `city.bin` is about 12.1 MB gzipped. `build.mjs` lays the crossroads' paving stone by stone: points 45 to
85 cm apart, each cell weighted by its stone's size (a power diagram), about a third of the cells joined in pairs into
longer stones, each stone domed (`stone()` in `mesh.mjs`) in the new basalt material, worn in the middle of the street
and grooved where the wheels ran. It also puts up the awnings on their poles and sets out the goods (baskets, loaves,
sacks, amphorae, jugs) and two carts (`beam()` and `drum()` in `mesh.mjs`), in three more materials (cloth, basket,
produce); `crossroads.bin` is about 4.3 MB gzipped, and the first visit about 20 MB (from 14.8). The gzip header's OS
byte is now fixed, so a build on Windows writes the same files as one on Linux. The look target of the photoreal plan
(`docs/pompeii-3d-plan.md`) is in `scripts/data/city3d/lookdev/`: Blender scripts that render the crossroads from these
builds with Poly Haven's CC0 textures (`polyhaven.mjs` downloads them) and MakeHuman's CC0 bodies, both kept in
`.cache/` and not in the repository.
Real materials (Look 2 of that plan): `scripts/data/city3d/textures.mjs` makes the town's surfaces out of twelve of
those scans, as sixteen layers in ordinary JPEG pictures (`public/data/city3d/scans/`, 2.0 MB at 512 px and 8.3 MB at
1024 px). It evens out each scan's own colour, so that the town keeps the app's, and composes the rubble, the paving, the
squared blocks and the roof tiles at Pompeii's measures. `src/city3d/scans.ts` loads them (512 px everywhere, then
1024 px on computers) and `src/city3d/surface.ts` lays them on in metres, with the wear and the weather: rain streaks,
street dirt, cracks, scratched words, plaster knocked off to the rubble. The meshes are the same as before.
Light and air (Look 3): `scripts/data/city3d/light.mjs` traces the sky's light and the Sun's bounced light through the
town's meshes, hour by hour (about 3 minutes; run it after `build.mjs` and `build-city.mjs`, as `--check` reminds), and
`src/city3d/townlight.ts` looks them up (3 MB with the first view, more as the hours are visited). `clouds.ts` draws the
clouds and their shadows on the land, and `beams.ts` the sunbeams in the streets on computers.
Walking: `scripts/data/city3d/walk.mjs` works out where one can go on foot from the streets through the doors, in AD 79
and today, on squares of 20 cm (a few seconds; run it after the two builds too), and `src/city3d/walkmap.ts` finds the
way on that map to a tapped place, or out to the street (0.6 MB, loaded the first time somebody walks).
Trees and fields (Look 4): `scripts/data/city3d/land.mjs` draws the fields round the town, in AD 79 and today, and sets
out some 28,000 plants for each time, in the gardens and outside (15 seconds; run it after the two builds too; 1.2 MB).
`src/city3d/grow.ts` grows ten kinds of trees and shrubs in the app, `plants.ts` picks how each is drawn: whole near by,
simplified farther off, and a picture of it far away.
The people (Phase 3): `scripts/data/city3d/townsfolk.py` dresses ten kinds of townspeople and six of visitors in Blender
(5.2; about three minutes for all of them, side by side). The bodies are MakeHuman's (CC0, in `.cache/` like the look
target's), the clothes are cut and sewn as the real ones were and fall by cloth simulation. It then packs them for the app
in three versions each (`public/data/city3d/people/`, 2.1 MB). `src/city3d/gait.ts` works out how they walk, stand, talk
and serve from the turns of their joints, `folk.ts` picks whom to draw and in which version, `folk-look.ts` draws them, and
`wear.ts` says what they wear.
Their day (Phase 3, step 2): `src/city3d/day.ts` gives some 7,100 people a home, a trade and a timetable by the Roman hours,
from the town's own doors and shops, and `streets.ts` finds their ways along the pavements; `crowd.ts` gives bodies to those
near the camera, and `people.ts` brings in today's visitors while the site is open. `scripts/data/city3d/hours.mjs` sets when
each shop opens and closes (both builds use it), `shops.ts` puts its boards up, and `night.ts` draws the stars, the Moon and
the oil lamps, whose light `light.mjs --lamps` works out (seven seconds; run it after a change to the hours).
`scripts/test/day.mjs` checks all of it on the real town (`npm run test:day`; part of `npm run check:data`).
The animals and carts (Phase 3, step 3): `scripts/data/city3d/beasts.py` builds donkeys, mules, dogs, a cart and a mill's
turning stone in Blender from nothing but their measures (`make`, about a minute with the kinds side by side, then `pack`;
`shots` renders them to look at). `src/city3d/beast-day.ts` times every cart and pack animal so that none meets another head on,
`beast-gait.ts` works out their steps, `beasts.ts` and `beast-look.ts` draw them, and `animals.ts` brings those near the camera
to life. `scripts/test/beasts.mjs` checks it on the real town (`npm run test:beasts`; part of `npm run check:data`). After a
change to the streets, the stepping stones or the bakeries, run both builds, then `light.mjs`, `walk.mjs` and `land.mjs`.
Following someone (Phase 3, step 4): `src/city3d/lives.ts` has the stops of four invented people as plain data, `life-texts.ts`
their stories, and `follow.ts` the camera behind them and the panel; anyone else can be followed from the card a tap on them
opens (`folk-cards.ts`). `roles.ts` says who is enslaved, freed or free. `scripts/test/pompeii-lives.mjs` tries the four days on the
real town (`npm run test:pompeii-lives`; part of `npm run check:data`). Sound: `hear.ts` works out what can be heard from where one
stands and `sound.ts` plays it; the recordings, cut by `scripts/data/city3d/sounds.mjs`, are listed in `sounds.ts` (`npm run test:sound`).
Guided tours (Phase 5): `tour-stops.ts` has the three tours' stops as plain data, `tour-texts.ts` what is told at them, and `tour.ts`
the panel; `npm run test:pompeii-tours` tries every stop on the real town. In the phone apps, `scripts/app/lean.mjs` leaves out the
Sun's light on the four extra dates of the farming year (34 MB): Capacitor runs it by itself after copying the website into an app
(`capacitor:copy:after` in `package.json`), and the app reads those pictures from the website when somebody picks one of the dates.
The quiz about the town (Learn → Quiz) is in `quiz.ts`, with a place in the 3D town for each question; `sure.ts` says in words what "How
sure are we?" shows in colours, and what each kind of building rests on. `ahead.ts` makes today's ruins and Compare ready while AD 79 is
looked at, so that the picture doesn't stand still when they are first asked for. The Herculaneum Gate and the water tower are built by
`scripts/data/city3d/pompeii/gate.mjs`.
**Ostia in 3D** (Phase 6 of `docs/pompeii-3d-plan.md`; `scripts/data/city3d/ostia/`): the town about AD 200 and today, to fly over and walk
through, with the river, the coast and the harbours, its people and ships. `extract.mjs` keeps what OpenStreetMap maps, `build-plan.mjs` makes the town
and its rooms (half a minute), `walk.mjs` then works out where one can walk (run it after every `build-plan.mjs`), and `land.mjs` paints the
country round it (run all three after a change to `src/city3d/site-ostia.ts`, which has the coast and the river). `src/city3d/landscapes.ts` says
what the land and water of each city are, and `files.ts` where its files come from: the phone apps leave Ostia out (`lean.mjs`) and read it from
the website the first time it is opened. `npm run test:ostia` checks it (part of `npm run check:data`).
Its people come from the same code as Pompeii's: `life.mjs` has the opening hours and lamps, `ostia-work.ts` who works where, `ostia-lives.ts`,
`ostia-tour.ts` and `ostia-quiz.ts` those to follow, the tour and the quiz (`npm run test:ostia-tour`). Two houses can be climbed: `upstairs.mjs` draws
their floors, and `tenants.ts` says who lives there and what each does from midnight to midnight (`npm run test:ostia-tenants`).
**Tenochtitlan in 3D** (Phase 7; `scripts/data/city3d/tenochtitlan/`), so far to fly over: the island in its lake in autumn 1519 with its houses and gardens, and
Mexico City there today. `extract.mjs` keeps what OpenStreetMap maps, `relief.mjs` the mountains, `build-plan.mjs` makes the plan, with the
houses, crops and trees that `homes.mjs` puts on it, and `land.mjs` paints the
ground round it (run these two after a change to `src/city3d/site-tenochtitlan.ts` or `prem.ts`). The shore, canals and causeways of 1519 are
traced from Hanns J. Prem's plans, under CC BY-SA 3.0: they stay in a file of their own, which only these scripts read, never the app's code. A
city with `sketch` in `cities.ts` can only be flown over. `npm run test:tenochtitlan` checks it.
After dark, in both cities, walls stop the light of lanterns and of the lamps upstairs: `lampshade.ts` (`npm run test:lampshade`).
A new hour is as bright as it should be from its first frame on, whatever is still on its way (`npm run test:flash`).
People and dogs go round the fountains and water basins in the streets: `detour.ts` (`npm run test:detour`).

**Today's cities at past dates** (`scripts/data/cities/build-modern.mjs` builds `public/data/cities/modern.json`,
v0.69.0; the format in `scripts/data/cities/modern/README.md`): the cities of `modern-pick.mjs` (the app's cities of
300,000 people or more and its capitals, less those the cities of the past hold), each with the year it began, its
earlier names and population estimates written by hand region by region (Chandler, Bairoch, Modelski, national
censuses), and the census numbers of its Wikidata (CC0) item, matched through QLever by `fetch-modern.mjs`.

**Life in the past** (`scripts/data/lifepast/build-lifepast.mjs` builds `public/data/lifepast/`, v0.69.0; the format in
`scripts/data/lifepast/README.md`): profiles of the cultures of the past written by hand region by region from
historians' and economists' estimates (the Maddison Project, Scheidel, Morris, Broadberry and others, named in each
profile), matched to the polities of the border maps by name or by place; the checker catches values out of range,
texts too long, names not on the maps and overlapping profiles. From 1800, Gapminder's life expectancy, income and
child mortality (CC BY 4.0) and V-Dem's Regimes of the World (CC BY-SA 4.0, through Our World in Data) by today's countries,
each country under a polity weighted by its people then (Our World in Data's population, `then/population.json`).

**Religions through history** (`scripts/data/religions/build-religions.mjs` builds `public/data/religions/`, v0.88.0; the format
and the rules for its tone in `scripts/data/religions/README.md`; its `--check` is in `npm run check:data`): what part of each
country's or region's people followed what, at the dates when it changed, written by hand from historians' estimates and
censuses; 2010 and 2020 are the Pew Research Center's figures (through Our World in Data, CC BY 4.0). Followers are those parts
times the people living there then (`then/population.json`: HYDE, Gapminder and the UN), with China and India scaled to the
Maddison Project Database 2023 (CC BY 4.0). The pages are written by hand from the works each one lists.

**Languages through time** (`scripts/data/tongues/build-tongues.mjs` builds `public/data/tongues/`, v0.108.0; the format, the
rules and how the zones are cut are in `scripts/data/tongues/README.md`; its `--check` is in `npm run check:data`): which part of
each zone's people spoke what at home, what its court spoke and what was written, at the dates when it changed, written by hand from
histories of the languages, inscriptions, place names and, from about 1850, censuses. The shapes are cut from Natural Earth's
provinces (public domain). Before the censuses the shares are estimates. The languages' pages (`pages/`) and the family tree
(`tree.json`, v0.109.0) are checked by the same script; each page names its sources. The words' journeys, the exchanges between
languages and the texts through the ages (`trips/`, `gifts/`, `texts/`, v0.110.0) are checked by
`scripts/data/tongues/build-trips.mjs`, whose rules are in `TRIPS.md`: words and first dates from the etymological dictionaries
each one names (Corominas, TLFi, DWDS, Treccani, SAOB, Etymonline and others), and texts letter by letter from editions. The
Americas (v0.111.0) follow, besides, today's censuses (the American Community Survey, Statistics Canada, INEGI, IBGE, INEI, INE
and others), the colonial counts and grammars, and what each people publishes about its own language; what was spoken before the
first written witness is what linguists and archaeologists conclude, and `unknown` where they cannot. Asia (v0.113.0) follows the
inscriptions, the censuses from the Russian Empire's of 1897 and British India's to today's, and the Linguistic Survey of India; some
of northern India's lines are cut along district boundaries from OCHA's Common Operational Datasets (CC BY-IGO). East and Southeast
Asia, Australia and the Pacific (v0.114.0) follow the dynastic histories and rhyme books, the inscriptions, the first word lists of
travellers and missionaries, the censuses, and what language centres and the University of Newcastle's map of colonial massacres
publish; some lines there are cut along county boundaries from geoBoundaries (public domain) and district boundaries from OCHA (the
Myanmar Information Management Unit, the Royal Thai Survey Department and Laos' National Geographic Department, CC BY-IGO).

**Myths and legends** (`scripts/data/legends/build-legends.mjs` builds `public/data/legends/`, v0.103.0; the format and the
rules are in `scripts/data/legends/README.md`): written for this app, one file per part of the world, from the old texts,
collections of oral tradition, museums and studies named on each card. `npm run test:legends` checks them.

**Customs of the world** (`scripts/data/customs/build-customs.mjs` builds `public/data/customs/` and `src/customs/subjects.ts`,
v0.95.0; the format, the levels and the rules of writing in `scripts/data/customs/README.md`; its `--check` is in `npm run
check:data`): written for this app from national laws, government travel advice (GOV.UK, the US State Department and others),
UN bodies (UNICEF, the ILO, the WHO), the World Bank, the Pew Research Center, ILGA World, Human Rights Watch, the SBS Cultural
Atlas and news agencies. Each country's page lists the sources of its laws and the month they were checked.

**Customs of the past** (`scripts/data/customs/build-past.mjs` builds `public/data/customs/past.json`, `public/data/customs/past/`
and `src/customs/past-subjects.ts`, v0.97.0; the format and the rules in `scripts/data/customs/past/README.md`; its `--check` is
in `npm run check:data`): written for this app from the histories, law codes, letters and travellers' accounts that each
culture's page lists. The shares of each rank are orders of magnitude, from historians' estimates where there are any.

**Lives on the map** (`scripts/data/lives/`, one file per person in the format of `scripts/data/lives/README.md`,
built by `scripts/data/build-conflicts.mjs --kind lives`): written from Wikipedia and the sources each life lists,
checked against Wikidata's dates and places (the build warns where they differ) and against the GeoNames gazetteer
(CC BY 4.0) for the coordinates. **Who was born here?** (`scripts/data/born/build-born.mjs` builds
`public/data/born/`): in `people.json`, people with articles in 48 Wikipedias or more and everyone the app features
elsewhere (lives, the people of the stories and legacies, the art guide's artists and architects), whatever their
fame; in `more.json`, loaded after it, each country's own best known below that, by the country of their birthplace,
down to 8 Wikipedias and up to a share scaled to its population (35 people and 2.5 more per million, up to 400:
Mexico 366). A birthplace with no coordinates takes those of the place it lies in (Coyoacán, Mexico City's). With
their places of birth and death, from Wikidata (CC0) through the QLever SPARQL service of the University of Freiburg;
people known for a crime are left out. Portraits are read live from Wikidata and Wikimedia Commons, with their licences.

**Companies of the world** (`scripts/data/companies/build-companies.mjs` builds `public/data/companies/`; how each
company is chosen, placed and sorted into a sector, an owner and a reach is in `scripts/data/companies/README.md`):
businesses on Wikidata (CC0, through the QLever SPARQL service of the University of Freiburg) that still exist, with
a country of today (or, with none, their headquarters', their country of origin or the one they were founded in:
IKEA), and not schools, places, agencies, brands alone or a company's services (Gmail, Facebook, Redmi); a restaurant
or store chain counts as a business. In `companies.json`, those with articles in 16 Wikipedias or more and every
company above them in a chain of owners; in `more.json`, loaded after it, each country's own best known down to 4
Wikipedias, up to a share scaled to the size of its economy. No logos.

**Wild world** (`scripts/data/wild/`: `fetch-wild.mjs` asks once and keeps the answers in `.cache/wild`;
`build-wild.mjs` builds `public/data/wild/` with no network). The animals: species on Wikidata (CC0, through QLever)
with a conservation status, chosen by how many Wikipedias have an article, by group and with no continent holding
more than 22% of a group, plus a hand list of each region's best known and of the animals lost since 1500
(`choose.mjs`); every name checked by hand in English and Latin American Spanish (`names.json`). Where each lives:
GBIF's ad hoc map tiles, counting only sightings shared under CC0 or CC BY (never CC BY-NC), without zoo animals or
fossils, since 1970, in GBIF's squares of 1.40625° (about 150 km, never finer); lone squares with one or two sightings
are dropped, as is a lone square holding a zoo or an aquarium (unless it has a quarter of the animal's busiest
square's sightings), animals carried around the world keep only their native continents, a continent with under 2% of a
land animal's sightings is taken as zoos and escapes, and dogs are taken away from wolves and house pigs from wild
boars, square by square. The gone animals' last ranges are drawn by hand from historical records. Parks, reserves,
zoos and aquariums come from Wikidata; an animal's best parks are those in its squares with the most sightings.
Pictures and calls are Wikimedia Commons files, loaded by the browser with their licences; a call plays whole from
Commons' MP3 copy of the recording (its folder, from the MD5 of the file's name, is kept as `sndh`), else from the
original. The 31 migrations
(`migrations.json`) were researched from papers, tracking studies and park services, with their sources.

**Green planet** (`scripts/data/green/`: `fetch-green.mjs` asks once and keeps the answers in `.cache/green`;
`build-green.mjs` builds `public/data/green/` with no network). The plants: a hand list of 305 plants in five groups
(`names.json`, every name checked by hand in English and Latin American Spanish), found on Wikidata (CC0, through
QLever) and matched to GBIF's taxonomy. Where each grows: GBIF's ad hoc map tiles as for the animals (CC0 and CC BY
sightings, no living specimens of gardens, no fossils, since 1970, in squares of 1.40625°); lone squares are dropped,
as is a lone square holding a botanical garden, plants planted far from home keep only their native continents
(`choose-green.mjs`), and a continent with under 5% of a plant's sightings is taken as gardens and escapes. A plant's best places are the parks (Wild world's) and botanical
gardens in its squares with the most sightings. Botanical gardens, arboretums and remarkable trees (with their species,
"individual of taxon") come from Wikidata; the record trees were checked by hand with their sources (`trees.json`).
Ecoregions: RESOLVE Ecoregions 2017 (Dinerstein et al., CC BY 4.0), simplified with mapshaper (`fetch-green.mjs eco`),
with Spanish names from Wikidata's ecoregions where they exist. The breathing planet: NASA's MODIS Terra monthly NDVI
for 2024 from GIBS (public domain), as twelve WebP pictures (`fetch-green.mjs ndvi`). Nature's calendar
(`calendar-plants.json`, `calendar-animals.json`) and the first crops (`crops.json`) were researched from park
services, tourism boards, archaeobotany papers and FAO, each with its sources. When a plant flowers is read live from
iNaturalist (sightings annotated as flowering).

**Inside the Earth** (`scripts/data/earth/`: `fetch-earth.mjs` downloads once into `.cache/earth`;
`build-earth.mjs` checks the curated files and builds the rest of `public/data/earth/` with no network). Earthquakes:
USGS ANSS Comprehensive Catalog, magnitude 5.5 or more since 1970 (public domain). Volcanoes: the Smithsonian Global
Volcanism Program's Volcanoes of the World (v5), its Holocene volcanoes, with their citation. Crust thickness:
CRUST1.0 (Laske, Masters, Ma and Pasyanos 2013) on a 1° grid. The magnetic poles since 1590 and the World Magnetic
Model 2025 (NOAA NCEI, public domain; the app's declination matches NOAA's twelve published test values). Plate
motions: NNR-MORVEL56 (Argus, Gordon and DeMets 2011), a rotation pole per PB2002 plate. The rocks under your feet are
read live from Macrostrat (CC BY 4.0). The layers' facts, the 35 things at their depths, the How deep? items, the
hotspots and their dated chains, the underground wonders and the two tours (`curated/`) were researched from papers,
surveys and park services, each with its sources; where sources disagree (the deepest cave, Mponeng's depth,
Vredefort's size) the text says so or gives the safer figure. Layer temperatures are ±500 °C.

**Into the deep** (`scripts/data/ocean/`: `fetch-ocean.mjs` downloads once into `.cache/ocean`; `build-ocean.mjs`
checks the curated files and builds `public/data/ocean/`). Depths: NOAA NCEI's ETOPO 2022 (public domain), read at
1/12° through NCEI's OPeNDAP server and kept per 0.25° cell as its mean height and its deepest point, in one PNG
(`depth.png`). Undersea feature names: the IHO-IOC GEBCO Gazetteer of Undersea Feature Names (through NOAA NCEI),
with Spanish generic terms. Plankton: NASA GIBS's MODIS Aqua chlorophyll a, each month of 2024 made from every other
day (each spot keeping its latest clear reading); sea ice: GIBS's AMSR2 sea ice concentration on the 15th of each
month of 2024 (both public domain). Mangroves are RESOLVE's mangrove ecoregions (CC BY 4.0). Shipwrecks: 66 famous
ones written from museums, navies and surveys, and the others from Wikidata (CC0, through QLever). What lives near a
dive is read live from OBIS (CC0 / CC BY). The coastal cities' heights are GeoNames' (CC BY 4.0;
`rise-heights.mjs`). The zones, the records at their depths, the vents, the sea animals' depths, the famous features,
kelp forests, garbage patches, the tours and the story were researched from NOAA, WHOI, MBARI, the Schmidt Ocean
Institute, InterRidge, museums and papers, each with its sources; where sources disagree the text says "about".

**The sky above** has no data files of its own. The air's temperature and pressure by height are computed from the US
Standard Atmosphere 1976 (Bates's curve in the thermosphere), the oxygen in a breath from the pressure, where water
boils from the Clausius–Clapeyron relation, and Thin air reads the heights of Into the deep's ETOPO 2022 grid. The
aurora is read live from NOAA's Space Weather Prediction Center (the OVATION model's JSON and the planetary Kp index,
public domain); the ozone from NASA GIBS (OMPS on Suomi NPP until 2 November 2026, then OMI on Aura, its gaps filled
from the days just before; public domain), turned back into Dobson units through the layer's own colour map. The
heights of the people, machines, animals and sights in the column, and the layers' facts, were researched from NASA,
NOAA, the FAI's records, the WMO and papers; where sources disagree the text says "about".

**The rocks below** (`scripts/data/geology/build-geology.mjs` builds `public/data/geology/`, sources in its
`SOURCES.md`; `--check` checks the built files and runs in `check:data`): the layers from CRUST1.0 (Laske, Masters, Ma
and Pasyanos 2013; its three sediment layers summed) on a 1° grid, in one PNG of three bands; the rock types from
GLiM, the Global Lithological Map (Hartmann and Moosdorf 2012, CC BY 3.0), its 0.5° grid kept as a grey PNG of class
numbers; and the deposits from the USGS's Major Mineral Deposits of the World (Open-File Report 2005-1294, public
domain): 3,168 deposits with their commodities and how they formed. Read live: Macrostrat's geological map tiles and
its unit at a point (CC BY 4.0), and GBIF's fossil specimen map tiles and occurrence counts (each dataset under its own
CC licence). The famous rocks and fossil sites, the families' texts and the deposit kinds were written for the app
from geological surveys, museums and papers.

**What countries call themselves** (`scripts/data/ownnames/build-ownnames.mjs` builds
`public/data/attributes/own-names.json`): 337 names of 240 countries and territories in 136 languages, written by hand from
the UNGEGN List of Country Names (United Nations, 2017), Unicode CLDR and the factfiles of the UK's Permanent Committee on
Geographical Names (PCGN, Open Government Licence), with the names that changed since. The format and the order of the names
are in `scripts/data/ownnames/README.md`.

**Fill the map's clues** (`scripts/data/fill/build-clues.mjs` builds `public/data/fill/clues.json` from the app's own
data): national animals, flowers or trees, dishes, main exports, languages, highest and lowest points (from the country
facts), World Heritage sites (UNESCO, by how many Wikipedias write about each) and the best-known people born in each
country (Who was born here?, Wikidata, CC0, with their field rather than their description, which often names their
nationality). A clue that names its country is left out. Clues for the 16 countries the data says too little about are
written by hand in `curated-clues.json` (Vatican City, Tuvalu, Monaco, Palau…). `npm run test:fill` checks that every
country has three clues or more, the ladders, the scopes, the orders, the next region and the region of the day.

**Where is it from?** (`scripts/data/fill/build-where.mjs` builds `public/data/fill/where-<category>.json`; its
`--check` is in `npm run check:data`). Rank 1 is a country's best known (asked in Easy), 2 and on less known (Hard).
Breeds come from the breed atlases, by how many Wikipedias write about each, weighed by the kind of animal (a country's
best-known dog or horse before an aquarium fish), without lost breeds, wild or feral animals, crosses (the mule) or the
domestic form of a species (the ferret, the domestic yak); a name that points to another country (the Labrador
Retriever, British) waits for Hard. Famous people come from Who was born here? (Wikidata, CC0): the country whose shape
holds the birthplace today, none for a birthplace in Jerusalem, Crimea or the Golan, whose country is disputed;
without living politicians and royals, or people known above all for atrocities, terror or dictatorship; people known
above all for another country than their birthplace's are never its best known. Paintings and art, books, music,
inventions, buildings and dishes are written by hand in `scripts/data/fill/where/` (each with its clues in the five
languages and a note for after the answer) and checked by `where/check.mjs`: the fields, the ranks, the kinds, the
languages' punctuation, and that no name, maker or clue names its country, its capital or its people in any of the
five languages (`where/demonyms.json`). Works and buildings the art guide knows lend it their Wikimedia Commons
picture. `where/breed-names.json` gives the breeds' names in Portuguese, French and German, and marks the ones whose
name gives their country away. `npm run test:fill` checks the levels, a bit of everything, and the best known.

**Put it on the map's places** (`scripts/data/onmap/build-onmap.mjs` builds `public/data/onmap/places.json` and
`shapes.json`): rivers, lakes, mountain ranges, deserts and peaks from Natural Earth (public domain), the river pieces
of one name joined where they touch; the Spanish names of rivers, and better names of lakes, ranges and peaks, from
Wikidata (CC0, through QLever). Volcanoes (Smithsonian's Global Volcanism Program), cities (Natural Earth), cultural
World Heritage sites (UNESCO, by their short names), notable buildings (Wikidata) and national parks are the app's own.
A river, lake, range or desert that crosses borders is in each country it crosses, measured from a point inside each.
A country's lands across the oceans are left out of its puzzle (Réunion is not a place in France's). Each country keeps
its sixteen best known of each kind (by length, area, height, people or how many Wikipedias write about it).
`npm run test:onmap` checks the places, which countries and regions have enough, the puzzles, the marks and the puzzle
of the day.

**Master the world's four new decks** (v0.39.0, `scripts/data/master/build-decks.mjs`, checked with `--check` in
`npm run check:data`): Big cities from the travel guide's cities, the best known by Wikidata's sitelinks (QLever, CC0)
with a share per continent; Landmarks from the World Heritage layer, the best known by the sitelinks of the
best-known Wikidata item carrying the site's number (P757; Machu Picchu's article, not the sanctuary's), a share per
continent and a short list of world-famous sites always in (hard mode, v0.39.1: `cities-hard.json`, every city of the
guide of a million or more, and `landmarks-hard.json`, every site with a picture); Rivers, mountains and seas hand-picked, with shapes from
Put it on the map (Natural Earth) and Natural Earth's 1:50m marine areas. Put it on the map's rivers were fixed on
the way: a river's stretches through its reservoirs are kept (the Volga is one river) and its own English name is
matched first (the Yangtze was called the Jinsha, the Congo the Lualaba).

**Master the world** (`scripts/data/master/`: `fetch-master.mjs` asks Wikidata through QLever, CC0, for the countries'
ISO codes, how many Wikipedias have an article on each and the Spanish names of the cities; `build-master.mjs` builds
`public/data/master/deck.json`; `flags.mjs` compares the flags). The deck holds the 193 UN members (a fixed list:
Wikidata's misses Denmark and lists a few that are not members today), Vatican City, Palestine and 16 territories. Each
capital and three other cities come from Natural Earth's populated places (public domain), ranked by their scale rank
and population, kept within reach of the capital and apart from each other; GeoNames' cities500 (CC BY 4.0) fills in
the smallest countries. Capitals that differ from Natural Earth's are set by hand in `curated/capitals.json` with the
reason (Dodoma, Gitega, Astana, Ngerulmud; Côte d'Ivoire's, Myanmar's and Bolivia's two seats explained; Monaco's and
Singapore's districts). How well known a country is (the balanced order) mixes its people, its economy and how many
Wikipedias write about it. Look-alike flags are found by drawing the flags of flag-icons (MIT) small and comparing
their colours (CIELAB), with hand-made groups and notes on how to tell them apart (`curated/flags.json`); neighbours
are land borders first, then the nearest countries. `npm run test:master` checks the spaced repetition, the Learn
queue, the orders, Run and Marathon, and the deck. Places renamed since Natural Earth's data (Astana) are renamed on
the map too (`scripts/data/build-base.mjs`).

**The map games' borders** (`scripts/data/play/build-borders.mjs` builds `public/data/play/borders.json`) come from
the app's own 1:50m map, so a route on screen is a route in the game. Two countries are neighbours when their outlines
share an edge (323 land borders).
- **Hand-sorted borders** (`scripts/data/play/border-rules.json`):
  - exclaves on the same continent count (Kaliningrad, Nakhchivan, Cabinda, Dubrovnik, Gaza, Northern Ireland, East Thrace);
  - overseas regions on another continent (French Guiana, Ceuta and Melilla) count only when turned on;
  - the Channel Tunnel, the Øresund Bridge, the King Fahd Causeway and the Johor–Singapore Causeway count; ferries do not.
- **Checks against two other lists**, the CIA World Factbook's neighbours and Wikidata's "shares border with" (P47,
  CC0, cached in `wikidata-p47.json`); each difference is reviewed in the rules file (Siachen Glacier left out,
  Botswana–Zambia at Kazungula added, India–Sri Lanka a sea border only).
- **The groups for knowledge rounds:** languages, driving side and NATO and EU membership come from the country facts.
  Olympic hosts come from the Games of the world data.
- **Tests:** `npm run test:play` checks routes and par, the odd borders, every knowledge round and level, the daily
  route, scoring and challenge links.
The states and provinces drawn on the map, their names (with Spanish names) and the one a tap or a born-here place is
in come from Natural Earth's 1:10m admin-1 regions (public domain, `public/data/base/admin1.json`, loaded the first
time they are shown); for the 33 countries whose divisions changed since Natural Earth's data (Kenya's counties, DR
Congo's and Nepal's provinces, Viet Nam's 34 provinces of 2025...), from OCHA's Common Operational Datasets (CC BY-IGO,
v0.47.0; `scripts/data/README.md`, `public/data/base/SOURCES.md`). The States and provinces quiz uses Natural Earth's admin-1 regions (`scripts/data/build-regions.mjs`; France,
Spain, Italy and the United Kingdom grouped into their regions). The Time travel stories are written from
Wikipedia and the sources listed in each story
(`scripts/data/conflicts/README.md`, `scripts/data/STORIES.md`); item pictures are Wikipedia page images,
loaded from Wikipedia when a card opens, or a Wikimedia Commons file named by the item. Each Games' host,
dates, nations, athletes, medal table or World Cup ranking, and who boycotted or was kept out, are read from
Wikipedia's articles on that Games (`scripts/data/games/README.md`, with the revisions read). The Journeys and
trade routes stories are written from the Wikipedia articles listed in each story; the numbers of the Atlantic
slave trade are those of the Trans-Atlantic Slave Trade Database (SlaveVoyages), as Wikipedia reports them. The Religions and
philosophies and Writing and languages stories are written from the Wikipedia articles listed in each story.
So are the Plagues and cures and Natural disasters stories, with figures from the WHO, UNAIDS and NOAA where
the stories say so; the tsunami fronts are computed from NOAA's seafloor depths and checked against the
arrival times that tide gauges recorded.
The Music and dance, Books and writers and Art of the world stories are written from the Wikipedia articles listed
in each story. Their clips are free recordings on Wikimedia Commons (public domain or Creative Commons, each credited
with its licence and a link to its page), streamed from Commons by the reader's browser only when played; quotes in
other languages come from Wikisource and the articles, translated plainly where no public-domain translation exists.
The Inventions and World Heritage stories are written from the Wikipedia articles listed in each story. The World
Heritage List (`public/data/layers/heritage.json`, made by `scripts/data/world-heritage/build.py`) comes from
Wikipedia's lists of World Heritage Sites by year of inscription and in danger, with places, pictures and articles
from Wikidata (CC0) and Spanish names from Spanish Wikipedia's lists by country; it also gives the country fact
"UNESCO World Heritage Sites".
The other worlds' maps, place names and heights come from NASA (Solar System Treks, LRO, MESSENGER, Magellan,
Viking, MGS, Galileo, Voyager, Cassini, Dawn, New Horizons), the USGS Astrogeology Science Center and the IAU
Gazetteer of Planetary Nomenclature, with Solar System Scope's textures (CC BY 4.0) for the giant planets; the Sun's
surface is drawn for the app, and the parts of Triton, Pluto and Charon no spacecraft saw are painted plain from the
ground around them (`scripts/data/space/`, `public/data/worlds/SOURCES.md`); the landings, the worlds' facts and the Space exploration
stories are written from NASA, ESA, CNSA, ISRO, JAXA and the missions' pages, LROC and Wikipedia, as listed in each.
The solar system view uses JPL's approximate planet positions (Standish) and its Small-Body Database.
The sky's stars, constellation figures, borders and names come from d3-celestial (BSD; XHIP, the IAU, Davenhall &
Leggett's boundaries), the Milky Way from ESO's panorama (ESO/S. Brunier, CC BY 4.0) and, seen from above, from an
artist's impression (NASA/JPL-Caltech/ESO/R. Hurt); the constellations', stars', deep-sky objects' and elements'
cards are written from Wikipedia, NASA, ESA, ESO and the papers listed in each, the elements' origins after Johnson
(2019), and the mining figures are the USGS Mineral Commodity Summaries 2026 (`scripts/data/sky/`,
`public/data/sky/SOURCES.md`). The telescope companion's deep-sky objects come from OpenNGC (Mattia Verga, CC BY-SA
4.0), its fainter stars from d3-celestial, its double stars from the Washington Double Star Catalog with observers'
notes, its meteor showers from the International Meteor Organization's calendar, and its eclipses and other events
are worked out with astronomy-engine (Don Cross, MIT). The asteroids passing close, and each one's other close passes
from 1900 to 2200, come from NASA JPL's Small-Body Database Close-Approach Data and Horizons (public domain,
`scripts/data/sky/build-neo.mjs`); the light pollution map
is worked out from GeoNames' towns and Natural Earth's countries (`scripts/data/rasters/build_lightpollution.py`).
How the seasons work's monthly temperatures are the NCEP/NCAR Reanalysis 1 means of 1991–2020 (Kalnay et al. 1996,
NOAA PSL, public domain; `scripts/data/rasters/build_seasons.py`); the Sun's place, the length of the day and the
sunshine are worked out on the device.
The samples for "Your data" are Our World in Data's life expectancy (CC BY 4.0) and tables made from the app's own
cities and World Heritage list (`scripts/data/samples/`, `public/data/samples/SOURCES.md`).
The script samples use subsets of the Noto fonts (SIL Open Font License 1.1) and, for rare Chinese characters,
Jigmo (CC0), made by `scripts/data/build-fonts.mjs` (`public/data/fonts/`, with the licence in `OFL.txt`).

## Licence

Code: GPL-3.0-or-later, with one additional permission (v0.48.0, decision P11) that lets the apps be distributed
through the App Store and Google Play, whose terms add restrictions of their own: see `NOTICE`. Data keep their own
licences as listed in the SOURCES files.
