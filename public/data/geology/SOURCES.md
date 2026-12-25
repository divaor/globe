# The rocks below: sources

The data of **The rocks below** (v0.72.0): the Earth's skin in layers, the rock types at the surface and the world's
major mineral deposits. Built by `scripts/data/geology/build-geology.mjs` (it downloads each dataset once into
`.cache/geology`; `--check` checks the built files). The rocks by age (Macrostrat's map tiles), the fossils (GBIF's
map tiles and occurrence search) and the rock at a tap (Macrostrat's API) are read live by the app.

| File | What | Source |
|---|---|---|
| `layers.png` | 360 × 540 PNG, three bands of 180 rows (89.5°N to 89.5°S, 179.5°W to 179.5°E, 1° cells). Band 1: water (red), ice (green), sediments (blue); band 2: upper, middle and lower crystalline crust; band 3: the Moho's depth below sea level (red) and the surface's height + 0.1 km (green). Thicknesses in steps of 0.05 km (water, ice), 0.1 km (sediments), 0.2 km (crust), 0.5 km (Moho) and 0.025 km (height) | CRUST1.0 (Laske, Masters, Ma and Pasyanos, 2013), `crust1.bnds` |
| `rocks.png` | 720 × 360 grey PNG, 0.5° cells from 90°N and 180°W: GLiM's class number (1 to 16; 0 for the sea) | GLiM, the Global Lithological Map (Hartmann and Moosdorf, 2012), its 0.5° grid `glim_wgs84_0point5deg.txt.asc` |
| `deposits.json` | 3,168 deposits: name, longitude, latitude, commodities (indices into `codes`) and how each formed (index into `kinds`) | Major Mineral Deposits of the World, USGS Open-File Report 2005-1294 (`deposit.csv` and `commodity.csv`) |

## CRUST1.0

- **What:** a global model of the crust on a 1° grid, with the tops of nine layers (water, ice, three sediment layers,
  upper, middle and lower crust, and the mantle) in km relative to sea level.
- **URL:** https://igppweb.ucsd.edu/~gabi/crust1.html (`crust1.0.tar.gz`).
- **Licence:** free to use with attribution: Laske, G., Masters, G., Ma, Z. and Pasyanos, M. (2013), Update on
  CRUST1.0 – A 1-degree Global Model of Earth's Crust, Geophys. Res. Abstracts 15, EGU2013-2658.
- **What we did:** the three sediment layers summed into one; thicknesses from the differences of the tops.

## GLiM

- **What:** the Global Lithological Map database, the rock types at the surface from 92 regional maps, gridded at 0.5°
  as the class that covers most of each cell.
- **URL:** https://doi.org/10.1594/PANGAEA.788537 (`hartmann-moosdorf_2012.zip` from the AWI EPIC repository).
- **Licence:** CC BY 3.0. Hartmann, J. and Moosdorf, N. (2012), The new global lithological map database GLiM: A
  representation of rock properties at the Earth surface, Geochem. Geophys. Geosyst. 13, Q12004.
- **What we did:** the grid written as a PNG, unchanged; the app names and colours the classes and groups them as
  sedimentary, volcanic, plutonic and metamorphic.

## Major Mineral Deposits of the World

- **What:** the locations, commodities and deposit types of the world's major non-fuel mineral deposits known in 2005.
- **URL:** https://mrdata.usgs.gov/major-deposits/ (`ofr20051294-csv.zip`).
- **Licence:** public domain (U.S. Geological Survey).
- **What we did:** kept the name, place, commodities and deposit type; coordinates rounded to 0.001°.

## Live

- **Macrostrat** (CC BY 4.0): the geological map tiles at `tiles.macrostrat.org/carto` (the rocks by age) and the
  geological unit at a point from `macrostrat.org/api/v2/geologic_units/map`.
- **GBIF** (GBIF.org; each dataset under its own CC licence): the fossil specimens' density map
  (`api.gbif.org/v2/map/occurrence/density`, `basisOfRecord=FOSSIL_SPECIMEN`) and the counts near a tap
  (`api.gbif.org/v1/occurrence/search`).
- The famous fossil sites and rocks are written for the app (`src/geology/data.ts`).
