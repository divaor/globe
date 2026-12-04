# Time machine: sources

The numbers and shapes behind the Time machine: the whole planet through time (`world.json`), people per country
(`population.json`), the eruptions of the last 12,000 years (`eruptions.json`) and the ice sheets of the last Ice Age
(`ice.json`). `scripts/data/then/build-then.mjs` downloads the sources into `.cache/then/` and builds these files
(README there).

Every time is `x`, the astronomical year: `0` is 1 BC, `-9999` is 10,000 BC, fractions are allowed. A date in years
before present (BP, before 1950) is `x = 1950 - BP`. Every list is sorted by `x`. Each file carries an `about` that says
the same in short.

| File | What | Source |
|---|---|---|
| `world.json` | `pop`, `co2`, `temp` (with `tempNote`), `sea`: `[x, value]` pairs | OWID; NOAA (ice cores, Mauna Loa); Met Office HadCRUT5; Temp12k; EPICA Dome C; Spratt & Lisiecki 2016 |
| `population.json` | `years` and, per country (the app's ids), one value or `null` per year | OWID |
| `eruptions.json` | `v`: volcano number → `[name, lon, lat]`; `e`: `[volcano, start x, end x or null, VEI or null]` | Smithsonian GVP |
| `ice.json` | `slices` (`id`, `region`, `ka`, `x`) and a TopoJSON `topo` with one object per slice | NRCan (Dyke 2004); DATED-1 |

## People: Our World in Data, "Population"

- **What:** the population of the world and of every country on today's borders, 10,000 BC to 2023
  (`population_historical`).
- **URL:** https://ourworldindata.org/grapher/population.csv?v=1&csvType=full&useColumnShortNames=true
- **Licence:** CC BY 4.0. Attribution: "Our World in Data, based on HYDE (2023), Gapminder (2022) and UN World
  Population Prospects (2024)".
- **Citation:** HYDE 3.3: Klein Goldewijk, K. et al. (2017, updated 2023), *Anthropogenic land use estimates for the
  Holocene – HYDE 3.2*, Earth System Science Data 9, 927–953. Gapminder, *Population v7*. United Nations, DESA,
  Population Division (2024), *World Population Prospects 2024*.
- **What we did:** `world.json` `pop` is the entity World, every year OWID has. `population.json` keeps every year
  before 1950 that OWID has for at least 100 of the app's countries (10,000 BC to AD 0 every 1,000 years, then every
  100 years to 1500, 1600, 1700, every 10 years to 1790, every year 1800–1949), every tenth year 1950–2020 and 2023.
  Values are rounded to 3 significant figures and written as short as JSON allows (`144e7` is 1,440,000,000).
  OWID's codes are the app's ids, except Kosovo (`OWID_KOS` → `XKX`). French Guiana, Guadeloupe, Martinique, Mayotte
  and Réunion are added to France, Svalbard and Jan Mayen to Norway, Bonaire, Sint Eustatius and Saba to the
  Netherlands and Tokelau to New Zealand, because the app's map draws them as part of those countries. Aggregates
  (World, continents, income groups, the EU), former countries (USSR, Yugoslavia, Czechoslovakia, the two Germanys and
  Yemens, Serbia and Montenegro, the former Ethiopia, the Netherlands Antilles), "Ireland (whole island)" and Akrotiri
  and Dhekelia (two places in the app) are left out. Before 1950, Ireland and some small territories have no values
  (`null`). Long-ago values are model estimates, not counts.

## Carbon dioxide: Antarctic ice cores and Mauna Loa

- **What:** CO₂ in the air, in ppm. To 1958: the Antarctic ice-core composite, 800,000 years (gas ages). From 1959:
  the annual means measured at Mauna Loa, Hawaii.
- **URLs:** https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/antarctica2015co2composite.txt and
  https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt
- **Licence:** public domain (US Government, NOAA).
- **Citation:** Bereiter, B. et al. (2015), *Revision of the EPICA Dome C CO₂ record from 800 to 600 kyr before
  present*, Geophysical Research Letters 42, 542–549. Lan, X., Tans, P. and Thoning, K. W., *Trends in globally-averaged
  CO₂ determined from NOAA Global Monitoring Laboratory measurements*, NOAA GML.
- **What we did:** ages to `x`, rounded to whole years (samples in the same year averaged); every sample of the last
  2,000 years kept, the older ones thinned to 1,500 points in all by largest-triangle-three-buckets (which keeps the
  peaks and troughs); values to 0.1 ppm.

## Temperature: HadCRUT5, Temp12k and EPICA Dome C

All three are put against 1850–1900, the IPCC's pre-industrial baseline. `tempNote` says which source covers which
years: `[[xFrom, xTo, "edc-half" | "temp12k" | "hadcrut5"], ...]`.

- **HadCRUT5 (1850 on).** Global mean surface temperature, annual.
  - URL: https://www.metoffice.gov.uk/hadobs/hadcrut5/data/HadCRUT.5.0.2.0/analysis/diagnostics/HadCRUT.5.0.2.0.analysis.summary_series.global.annual.csv
  - Licence: Open Government Licence v3. Attribution: "HadCRUT.5.0.2.0, Met Office Hadley Centre and Climatic
    Research Unit, University of East Anglia; contains public sector information licensed under the Open Government
    Licence v3.0".
  - Citation: Morice, C. P. et al. (2021), *An updated assessment of near-surface temperature change from 1850: the
    HadCRUT5 data set*, Journal of Geophysical Research: Atmospheres 126, e2019JD032361.
  - What we did: moved from its 1961–1990 baseline to 1850–1900 (adding 0.356 °C, the negative of 1850–1900's mean
    anomaly); 0.01 °C.
- **Temp12k (12,000 BP to 1750).** Global mean temperature of the Holocene, the median of all five reconstruction
  methods, in 100-year steps.
  - URL: https://www.ncei.noaa.gov/pub/data/paleo/reconstructions/kaufman2020/temp12k_allmethods_percentiles.csv
  - Licence: public domain (NOAA NCEI World Data Service for Paleoclimatology); cite the paper.
  - Citation: Kaufman, D. et al. (2020), *Holocene global mean surface temperature, a multi-method reconstruction
    approach*, Scientific Data 7, 201.
  - What we did: column `global_median`; its baseline is 1800–1900, taken here as pre-industrial; points from 1850
    on dropped (HadCRUT5 takes over).
- **EPICA Dome C, halved (800,000 to 12,000 BP): an approximation.** Antarctic temperature from the ice core's
  deuterium, against the last 1,000 years, on the EDC3 age scale.
  - URL: https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/epica_domec/edc3deuttemp2007.txt
  - Licence: public domain (NOAA NCEI World Data Service for Paleoclimatology); cite the paper.
  - Citation: Jouzel, J. et al. (2007), *Orbital and millennial Antarctic climate variability over the past 800,000
    years*, Science 317, 793–796.
  - What we did: divided by two, because polar temperature swings are about twice the global ones (polar
    amplification); this is a rough global value, not a reconstruction. Averaged into 1,000-year bins (786 points).
    Moved up by 0.15 °C so that its value at 12 ka (the mean of 11.75–12.25 ka, −1.21 °C) meets Temp12k's oldest
    value (−1.06 °C), so the line has no jump. It gives about −4.6 °C at the Last Glacial Maximum, within the range of
    recent estimates (about −4.5 to −6 °C).

## Sea level: Spratt & Lisiecki 2016

- **What:** global mean sea level against today for the last 798,000 years, a stack of five records, in 1,000-year
  steps on the LR04 age model.
- **URL:** https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/spratt2016/spratt2016.txt
- **Licence:** public domain (NOAA NCEI World Data Service for Paleoclimatology); cite the paper.
- **Citation:** Spratt, R. M. and Lisiecki, L. E. (2016), *A Late Pleistocene sea level stack*, Climate of the Past
  12, 1079–1092.
- **What we did:** column `SeaLev_longPC1` (0–798 ka); 0.1 m. Its points younger than 6 ka are left out (they read
  +1.9 to +7.7 m, which is noise): the line runs straight from −2 m at 6 ka to 0 at 1950, as the sea has been within a
  few metres of today since then (Lambeck, K. et al. 2014, *PNAS* 111, 15296–15303). `[2026, 0.2]` adds the ~0.2 m
  the sea has risen since 1900 (IPCC AR6: 0.20 m, 1901–2018).
- **Caveats:** the stack's error is about 10 m (1σ) and it smooths short peaks. The last interglacial peaks at only
  +0.4 m (121 ka), where corals give +6 to +9 m. The Last Glacial Maximum is right: −116 to −130 m at 26–19 ka.

## Eruptions: Smithsonian Global Volcanism Program

- **What:** every eruption of the Holocene in Volcanoes of the World (v5), with its volcano, dates and Volcanic
  Explosivity Index.
- **URL:** https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Eruptions&outputFormat=application/json
  (one request, 11,109 features)
- **Licence:** free to use with the citation below (Smithsonian Institution terms of use).
- **Citation:** Global Volcanism Program, *Volcanoes of the World* (v. 5), Venzke, E. (ed.), Smithsonian
  Institution, https://volcano.si.edu (data downloaded 4 December 2026).
- **What we did:** kept the 9,940 "Confirmed Eruption" records (left out 1,169 uncertain ones), of 854 volcanoes. The
  volcano number is GVP's `Volcano_Number`, the same as `id` in `public/data/earth/volcanoes.json` (6 of the 854 are
  not in that file: Igwisi Hills, Pelorus Reef, Muria, Moekeshiwan, Golden Trout Creek, Robinson Crusoe). Years: GVP's
  negative years are BC with no year zero, so −6300 (6300 BC) is `x = −6299`; the one eruption dated year 0 (an
  uncalibrated radiocarbon date ±150 years) stays at 0. With a month (and day) known, `x` carries the fraction of the
  year, to 0.01. Date modifiers (`?`, `<`, `>`) and uncertainties are left out; most BC dates are radiocarbon or other
  ages with uncertainties of decades to centuries. The VEI is `ExplosivityIndexMax`. Sorted by start.

## Ice sheets: North America (Dyke 2004) and Eurasia (DATED-1)

- **North America** (`na…` slices, 21.8 to 0.93 ka).
  - What: the ice in "Paleo-environmental records of climate change across Canada – Vegetation History, Glaciated
    North America" (Natural Resources Canada), after Dyke's ice margins: polygons with `SYMB = 'ice'`, which include
    the Laurentide, Cordilleran and Innuitian ice sheets, Greenland, Iceland and mountain glaciers.
  - URL: https://ftp.geogratis.gc.ca/pub/nrcan_rncan/vector/geology/veg-history/Vegetation_History_NorthAm.zip
    (files `biomes/icebio{18,14,13,…,1}k.*`).
  - Licence: Open Government Licence – Canada. Attribution: "Contains information licensed under the Open
    Government Licence – Canada".
  - Citation: Dyke, A. S. (2004), *An outline of North American deglaciation with emphasis on central and northern
    Canada*, in Ehlers, J. and Gibbard, P. L. (eds), Quaternary Glaciations – Extent and Chronology, Part II,
    Developments in Quaternary Sciences 2b, 373–424, Elsevier. Dyke, A. S., Moore, A. and Robertson, L. (2003),
    *Deglaciation of North America*, Geological Survey of Canada Open File 1574.
  - What we did: the slices are radiocarbon ages (14C ka BP); we put them on calendar years with IntCal20, rounded:
    18 → 21.8, 14 → 17.0, 13 → 15.6, 12 → 13.9, 11 → 12.9, 10 → 11.5, 9 → 10.2, 8 → 8.9, 7 → 7.8, 6 → 6.85, 5 → 5.7,
    4 → 4.5, 3 → 3.2, 2 → 1.95, 1 → 0.93. The ice of each slice dissolved, simplified to about 10 km detail in the
    source's Lambert projection (Clarke 1866), rings under 100 km² dropped, then to longitude and latitude. Its area
    falls from 17.7 to 2.1 million km².
- **Eurasia** (`eu…` slices, 31 to 10 ka).
  - What: DATED-1's time-slice reconstruction of the British-Irish, Scandinavian and Svalbard-Barents-Kara ice
    sheets, in calendar years: the most-credible (`mc`) margins every 1,000 years from 25 to 10 ka, and the single
    reconstructions for 27, 28–29 (here 28.5) and 32–30 ka (here 31). The 38–35 ka slice has only a maximum and a
    minimum and is left out. The Alps, the Pyrenees and the mountains of Siberia are not in it.
  - URL: https://doi.pangaea.de/10.1594/PANGAEA.848117; files
    https://store.pangaea.de/Publications/HughesA-etal_2015/DATED-1_TimeSlices_shp.zip
  - Licence: CC BY 3.0.
  - Citation: Hughes, A. L. C., Gyllencreutz, R., Lohne, Ø. S., Mangerud, J. and Svendsen, J. I. (2016), *The last
    Eurasian ice sheets – a chronological database and time-slice reconstruction, DATED-1*, Boreas 45, 1–45,
    https://doi.org/10.1111/bor.12142. Data: Hughes, A. L. C. et al. (2015), PANGAEA,
    https://doi.org/10.1594/PANGAEA.848117.
  - What we did: each slice dissolved, simplified to about 10 km detail in its North Pole Lambert equal-area
    projection, rings under 100 km² dropped, then to longitude and latitude. Its area grows from 1.6 (31 ka) to 5.6
    (20–21 ka) million km² and falls to 0.16 at 10 ka.
- **Both:** one TopoJSON topology, one `GeometryCollection` of `Polygon`s per slice (keyed by the slice id), quantized
  to 1e4, rings wound for d3-geo (checked with `scripts/data/winding.mjs`).
