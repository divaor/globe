# The sky: sources

The night sky, our galaxy and the elements (v0.21.0). `scripts/data/sky/fetch_sky.sh` downloads the sources and
`scripts/data/sky/build-sky.mjs` builds these files from them and from the researched files in `scripts/data/sky/`.
Positions are J2000 right ascension and declination in degrees.

## Stars, constellations and the Milky Way

| File | What | Source |
|---|---|---|
| `stars.json` | 5,044 stars to magnitude 6.5, with their colour index, names and Bayer or Flamsteed designations | d3-celestial (Olaf Frohn, BSD 3-clause): XHIP (Anderson & Francis 2012), star name cross-indexes (Kostjuk 2002; Smith 1996), names after the IAU Working Group on Star Names, translations from Stellarium's sky cultures |
| `constellations.json` | the 88 constellations: names, figures, borders, label, area, brightest star, best month, objects in them, and their cards | d3-celestial (IAU figures and names; borders from Davenhall & Leggett 1989, VizieR VI/49); cards researched for Atlas Globe (sources in `scripts/data/sky/_constellations.json`) |
| `objects.json` | 152 deep-sky objects: the Messier catalogue and famous others | Atlas Globe research from Wikipedia, NASA, ESA and ESO (sources per object in `scripts/data/sky/_objects.json`); Messier positions from d3-celestial (SEDS) |
| `starinfo.json`, `galaxy.json` | cards of the brightest and best-known stars, the nearest star systems, the Milky Way's features and the Local Group | Atlas Globe research (sources in `scripts/data/sky/_stars.json`) |
| `milkyway-2k.jpg`, `milkyway-4k.jpg` | the whole sky in galactic coordinates (l = 0 in the middle, increasing to the left), drawn behind the stars | ESO/S. Brunier, "The Milky Way panorama" (eso0932a), CC BY 4.0 |
| `milkyway-top.jpg` | the Milky Way seen from above, placed by the Sun's position on it | NASA/JPL-Caltech/ESO/R. Hurt, artist's impression (eso1339g) |

The Sun, the Moon and the planets are computed in the app (`src/sky/astro.ts`): planets from JPL's approximate
positions (E. M. Standish), the Moon from the Astronomical Almanac's low-precision series, precession after Lieske
(1977), planets' brightness after Mallama & Hilton (2018). `scripts/test/sky.mjs` checks them against the 2020 great
conjunction, the 2024 eclipse and full moon, and the galactic centre.

## The telescope companion (v0.60.0)

`scripts/data/sky/build-deepsky.mjs` builds these from OpenNGC (`NGC.csv`, `addendum.csv`), d3-celestial's
`stars.8.json` and the researched files in `scripts/data/sky/`.

| File | What | Source |
|---|---|---|
| `deepsky.json` | 2,633 deep-sky objects: every Messier and Caldwell object, galaxies to magnitude 12.5, globular clusters to 12, open clusters to 10 or 10′ wide, planetary nebulae to 13, nebulae to 12 or 5′ wide, with size, position angle, surface brightness, Hubble type and catalogue numbers; tied to `objects.json`'s cards | OpenNGC (Mattia Verga, CC BY-SA 4.0), https://github.com/mattiaverga/OpenNGC; Spanish common names written for the app (`_dsonames.json`) |
| `stars8.json` | 40,000 stars from magnitude 6 to 8 (`stars.json` has those to 6) for finder charts, the sky view zoomed in and Your sky's star count | d3-celestial (BSD 3-clause), from XHIP |
| `doubles.json` | 86 showpiece double and multiple stars: magnitudes, separation and position angle (latest measure), colours, the aperture that splits them, a note | the Washington Double Star Catalog (US Naval Observatory) and observers' notes (RASC Double Star Program, the Webb Deep-Sky Society and others), sources per star in `_doubles.json` |
| `showers.json` | 20 meteor showers: activity, peak (solar longitude), radiant and its drift, ZHR, speed, parent | the International Meteor Organization's Meteor Shower Calendar (2027 working list) and others, sources per shower in `_showers.json` |

Eclipses, conjunctions, oppositions, elongations, the showers' peak dates, supermoons and seasons are worked out on the
device with astronomy-engine (Don Cross, MIT licence). `scripts/test/scope.mjs` checks the pointing and rise and set
times against it, the 2 August 2027 eclipse from Madrid, the Perseids and the catalogue.

**Your sky** (`src/sky/scope-sky.ts`) is worked out on the device, with no data of its own. It uses:
- **The towns' glow:** Walker's law (M. F. Walker, 1977, *PASP* 89, 405: a town of P people r km away brightens the
  sky by about 0.01·P·r^−2.5 times the natural sky). It is applied to the populated places the globe already has
  (Natural Earth), at 0.8 of Walker's value, and scaled by light per person from the country's World Bank income
  group (also in Natural Earth).
- **The Moon's light:** the model of K. Krisciunas & B. E. Schaefer (1991, *PASP* 103, 1033). It takes the Moon's
  phase, its height, its angle from the target and the target's height, with an extinction of 0.22 magnitudes per
  airmass.
- **The conversions:** between a sky meter's reading and the faintest star, the usual formula. The Bortle classes
  follow their usual sky meter ranges.
- **The check:** `scripts/test/scope.mjs` compares the estimate with sky-brightness values for central Madrid, the
  Sierra de Guadarrama, London's green belt, La Palma's observatory, San Pedro de Atacama, Mexico City and Kansas.
  These are rounded from the World Atlas of Artificial Night Sky Brightness (F. Falchi et al., 2016, *Science
  Advances* 2, e1600377). They are used only as reference figures in the test, and none of the atlas's data is
  shipped.

## The elements

| File | What | Source |
|---|---|---|
| `elements.json` | the 118 elements: the share of each made by the Big Bang, cosmic rays, dying low-mass stars, exploding massive stars, exploding white dwarfs and merging neutron stars; where that happens in the sky; how each is obtained on Earth; its discovery, uses and a fact | the shares measured from J. A. Johnson (2019), "Populating the periodic table: Nucleosynthesis of the elements", *Science* 363, 474–478 (rounded to 5 %); texts researched for Atlas Globe (sources per element in `scripts/data/sky/_elements.json`) |

Who mines each element is the "Natural resources: top producers" filter (`public/data/attributes/minerals.json`):
world production shares from the USGS Mineral Commodity Summaries 2026 (2025 estimates), the World Nuclear Association
(uranium) and the Kimberley Process (diamonds), sources per commodity in
`scripts/data/attributes/minerals_usgs2026.json`.

## Asteroids passing close (v0.61.0)

`scripts/data/sky/build-neo.mjs` builds `neo.json` from two NASA JPL services, asked once at build time (they send no
CORS headers, so the app could not ask them itself), and keeps their answers in `.cache/neo/`.

| File | What | Source |
|---|---|---|
| `neo.json` | 261 close approaches by 247 asteroids from November 2026 to 2032: those within 0.00257 au (the Moon's distance) of any size, within 0.02 au to H 25, 0.05 au to H 22 and 0.2 au to H 17.5; the moment, the distance (nominal and 3-sigma), speed, absolute magnitude, measured size, and the asteroid's place and velocity from the Earth's centre at closest approach | NASA JPL Small-Body Database Close-Approach Data API and JPL Horizons (state vectors, geocentric ICRF, TDB), https://ssd.jpl.nasa.gov (public domain) |
| `neo.json` → `passes` (v0.62.0) | every pass within 0.05 au (7.5 million km) of each of those asteroids from 1900 to 2200: its moment, distance, and whether either is uncertain (a moment known to worse than a day, or a distance range over 1.5 times) | NASA JPL Small-Body Database Close-Approach Data API, asked per asteroid (public domain) |
| `scripts/data/sky/_neo_check.json` | Horizons' places of Apophis, 153814 (2001 WN5) and 35396 (1997 XF11) a day and three days either side of closest approach, for `scripts/test/scope.mjs` | NASA JPL Horizons (public domain) |

The app works out each flyby as a hyperbola round the Earth (Kepler's problem in universal variables, the Sun's pull
left out): within 0.3% of Horizons three days either side for the three checked. Brightness by the H–G system
(G = 0.15), size from H for an albedo of 0.05 to 0.25, the place seen from a spot on the Earth with the Earth's
radius (close ones shift by degrees). Every pass keeps at least 11,700 km from the Earth's centre at the near end of its
3-sigma range: none can hit.
