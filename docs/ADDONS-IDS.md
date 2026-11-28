# Add-on ids: the reference

Every id an add-on can use, made from Mundora’s own data by `node scripts/addons/ids.mjs`. The guide is [ADDONS.md](ADDONS.md).

- [Worlds](#worlds) · [Landing sites](#landing-sites) · [Named places on other worlds](#named-places-on-other-worlds) · [Countries](#countries) · [Filters](#filters) · [Constellations](#constellations) · [Named stars](#named-stars) · [Deep-sky objects](#deep-sky-objects) · [Galaxy](#galaxy)

## Worlds

`"world"` in places, items, views, quizzes, filters and stories. The Earth is `earth` (the default). Longitudes are east-positive, −180 to 180, on every world.

| id | name | kind | goes round | radius (km) | default tap nearness | 3D heights |
| --- | --- | --- | --- | ---: | ---: | --- |
| earth | The Earth | planet | sun | 6371 | 500 km | yes |
| sun | The Sun (El Sol) | star | — | 695700 | 54599 km |  |
| mercury | Mercury (Mercurio) | planet | sun | 2439.4 | 191 km |  |
| venus | Venus (Venus) | planet | sun | 6051.8 | 475 km |  |
| moon | The Moon (La Luna) | moon | earth | 1737.4 | 136 km | yes |
| mars | Mars (Marte) | planet | sun | 3389.5 | 266 km | yes |
| ceres | Ceres (Ceres) | dwarf | sun | 469.7 | 37 km |  |
| vesta | Vesta (Vesta) | asteroid | sun | 262.7 | 21 km |  |
| jupiter | Jupiter (Júpiter) | planet | sun | 69911 | 5487 km |  |
| io | Io (Ío) | moon | jupiter | 1821.6 | 143 km |  |
| europa | Europa (Europa) | moon | jupiter | 1560.8 | 122 km |  |
| ganymede | Ganymede (Ganimedes) | moon | jupiter | 2634.1 | 207 km |  |
| callisto | Callisto (Calisto) | moon | jupiter | 2410.3 | 189 km |  |
| saturn | Saturn (Saturno) | planet | sun | 58232 | 4570 km |  |
| titan | Titan (Titán) | moon | saturn | 2574.7 | 202 km |  |
| enceladus | Enceladus (Encélado) | moon | saturn | 252.1 | 20 km |  |
| uranus | Uranus (Urano) | planet | sun | 25362 | 1990 km |  |
| neptune | Neptune (Neptuno) | planet | sun | 24622 | 1932 km |  |
| triton | Triton (Tritón) | moon | neptune | 1353.4 | 106 km |  |
| pluto | Pluto (Plutón) | dwarf | sun | 1188.3 | 93 km |  |
| charon | Charon (Caronte) | moon | pluto | 606 | 48 km |  |

Places with names on their maps (IAU names, searchable in the app): mercury, venus, moon, mars, ceres, vesta, io, europa, ganymede, callisto, titan, enceladus, triton, pluto, charon. The biggest of each are listed below ([Named places on other worlds](#named-places-on-other-worlds)); every one, with its point and size, is in `public/data/worlds/<world>-names.json` (rows of [longitude, latitude, name, type, size in km, …]).

## Landing sites

The app’s own landing sites (with their place on their world), handy for views, pins and tap questions on other worlds.

| world | id | name | date | at [lon, lat] |
| --- | --- | --- | --- | --- |
| jupiter | galileo-probe | Galileo Probe | 1995-12-07 | [-4.4, 6.5] |
| mars | mars-2 | Mars 2 | 1971-11-27 | [47, -45] |
| mars | mars-3 | Mars 3 | 1971-12-02 | [-158, -45] |
| mars | mars-6 | Mars 6 | 1974-03-12 | [-19.42, -23.9] |
| mars | viking-1 | Viking 1 | 1976-07-20 | [-47.95, 22.27] |
| mars | viking-2 | Viking 2 | 1976-09-03 | [134.29, 47.64] |
| mars | mars-pathfinder | Mars Pathfinder and Sojourner | 1997-07-04 | [-33.22, 19.13] |
| mars | mars-polar-lander | Mars Polar Lander | 1999-12-03 | [165.2, -76.57] |
| mars | beagle-2 | Beagle 2 | 2003-12-25 | [90.43, 11.53] |
| mars | spirit | Spirit | 2004-01-04 | [175.4758, -14.5658] |
| mars | opportunity | Opportunity | 2004-01-25 | [-5.5255, -1.9482] |
| mars | phoenix | Phoenix | 2008-05-25 | [-125.7492, 68.2188] |
| mars | curiosity | Curiosity | 2012-08-06 | [137.4417, -4.5895] |
| mars | schiaparelli | Schiaparelli (ExoMars 2016) | 2016-10-19 | [-6.21, -2.05] |
| mars | insight | InSight | 2018-11-26 | [135.6234, 4.5024] |
| mars | perseverance | Perseverance | 2021-02-18 | [77.4509, 18.4446] |
| mars | ingenuity | Ingenuity | 2021-02-18 | [77.451, 18.4449] |
| mars | zhurong | Tianwen-1 and Zhurong | 2021-05-14 | [109.925, 25.066] |
| mercury | messenger | MESSENGER | 2015-04-30 | [-149.9, 54.4] |
| moon | luna-2 | Luna 2 | 1959-09-13 | [0, 30] |
| moon | ranger-7 | Ranger 7 | 1964-07-31 | [-20.677, -10.634] |
| moon | luna-5 | Luna 5 | 1965-05-12 | [-25.48, -1.35] |
| moon | luna-7 | Luna 7 | 1965-10-07 | [-49, 9] |
| moon | luna-8 | Luna 8 | 1965-12-06 | [-63.3, 9.1] |
| moon | luna-9 | Luna 9 | 1966-02-03 | [-64.37, 7.13] |
| moon | surveyor-1 | Surveyor 1 | 1966-06-02 | [-43.3398, -2.4745] |
| moon | surveyor-2 | Surveyor 2 | 1966-09-23 | [-12, 5.5] |
| moon | luna-13 | Luna 13 | 1966-12-24 | [-62.05, 18.87] |
| moon | surveyor-3 | Surveyor 3 | 1967-04-20 | [-23.418, -3.0162] |
| moon | surveyor-4 | Surveyor 4 | 1967-07-17 | [-1.5, 0.5] |
| moon | surveyor-5 | Surveyor 5 | 1967-09-11 | [23.1943, 1.4551] |
| moon | surveyor-6 | Surveyor 6 | 1967-11-10 | [-1.4275, 0.4742] |
| moon | surveyor-7 | Surveyor 7 | 1968-01-10 | [-11.5127, -40.9812] |
| moon | apollo-11 | Apollo 11 | 1969-07-20 | [23.4731, 0.6742] |
| moon | luna-15 | Luna 15 | 1969-07-21 | [60, 17] |
| moon | apollo-12 | Apollo 12 | 1969-11-19 | [-23.4219, -3.0128] |
| moon | luna-16 | Luna 16 | 1970-09-20 | [56.3638, -0.5137] |
| moon | luna-17 | Luna 17 and Lunokhod 1 | 1970-11-17 | [-35.0016, 38.2376] |
| moon | apollo-14 | Apollo 14 | 1971-02-05 | [-17.4719, -3.6459] |
| moon | apollo-15 | Apollo 15 | 1971-07-30 | [3.6333, 26.1324] |
| moon | luna-18 | Luna 18 | 1971-09-11 | [56.66, 3.76] |
| moon | luna-20 | Luna 20 | 1972-02-21 | [56.6242, 3.7863] |
| moon | apollo-16 | Apollo 16 | 1972-04-21 | [15.5011, -8.9734] |
| moon | apollo-17 | Apollo 17 | 1972-12-11 | [30.7723, 20.1911] |
| moon | luna-21 | Luna 21 and Lunokhod 2 | 1973-01-15 | [30.4076, 25.9994] |
| moon | luna-23 | Luna 23 | 1974-11-06 | [62.1511, 12.6667] |
| moon | luna-24 | Luna 24 | 1976-08-18 | [62.2129, 12.7142] |
| moon | chandrayaan-1-mip | Chandrayaan-1 Moon Impact Probe | 2008-11-14 | [-30, -89] |
| moon | lcross | LCROSS | 2009-10-09 | [-48.7093, -84.6796] |
| moon | change-3 | Chang'e 3 | 2013-12-14 | [-19.5117, 44.1214] |
| moon | change-4 | Chang'e 4 | 2019-01-03 | [177.5885, -45.4561] |
| moon | beresheet | Beresheet | 2019-04-11 | [19.3496, 32.5956] |
| moon | chandrayaan-2-vikram | Chandrayaan-2 (Vikram lander) | 2019-09-06 | [22.784, -70.881] |
| moon | change-5 | Chang'e 5 | 2020-12-01 | [-51.9161, 43.0576] |
| moon | hakuto-r-m1 | HAKUTO-R Mission 1 | 2023-04-25 | [44.094, 47.581] |
| moon | luna-25 | Luna 25 | 2023-08-19 | [61.36, -57.865] |
| moon | chandrayaan-3 | Chandrayaan-3 | 2023-08-23 | [32.32, -69.3741] |
| moon | slim | SLIM | 2024-01-19 | [25.251, -13.316] |
| moon | im-1 | IM-1 (Odysseus) | 2024-02-22 | [1.44, -80.13] |
| moon | change-6 | Chang'e 6 | 2024-06-01 | [-153.9852, -41.6385] |
| moon | blue-ghost-1 | Blue Ghost Mission 1 | 2025-03-02 | [61.8103, 18.5623] |
| moon | im-2 | IM-2 (Athena) | 2025-03-06 | [29.1957, -84.7906] |
| moon | hakuto-r-m2 | HAKUTO-R Mission 2 (Resilience) | 2025-06-05 | [-4.588, 60.4445] |
| saturn | cassini | Cassini | 2017-09-15 | [-53, 9.4] |
| titan | huygens | Huygens | 2005-01-14 | [167.665, -10.573] |
| venus | venera-3 | Venera 3 | 1966-03-01 | [70, 0] |
| venus | venera-4 | Venera 4 | 1967-10-18 | [38, 19] |
| venus | venera-5 | Venera 5 | 1969-05-16 | [18, -3] |
| venus | venera-6 | Venera 6 | 1969-05-17 | [23, -5] |
| venus | venera-7 | Venera 7 | 1970-12-15 | [-9, -5] |
| venus | venera-8 | Venera 8 | 1972-07-22 | [-24.75, -10.7] |
| venus | venera-9 | Venera 9 | 1975-10-22 | [-68.36, 31.01] |
| venus | venera-10 | Venera 10 | 1975-10-25 | [-68.49, 15.42] |
| venus | pioneer-venus-large | Pioneer Venus Large Probe | 1978-12-09 | [-56, 4.4] |
| venus | pioneer-venus-north | Pioneer Venus North Probe | 1978-12-09 | [4.8, 59.3] |
| venus | pioneer-venus-night | Pioneer Venus Night Probe | 1978-12-09 | [56.7, -28.7] |
| venus | pioneer-venus-day | Pioneer Venus Day Probe | 1978-12-09 | [-43, -31.3] |
| venus | venera-12 | Venera 12 | 1978-12-21 | [-66, -7] |
| venus | venera-11 | Venera 11 | 1978-12-25 | [-61, -14] |
| venus | venera-13 | Venera 13 | 1982-03-01 | [-57, -7.5] |
| venus | venera-14 | Venera 14 | 1982-03-05 | [-50, -13.25] |
| venus | vega-1 | Vega 1 | 1985-06-11 | [177.8, 7.2] |
| venus | vega-2 | Vega 2 | 1985-06-15 | [177.67, -7.14] |

## Named places on other worlds

The 25 biggest named places of each world (IAU names), with their points (east-positive longitude). Every named place is in `public/data/worlds/<world>-names.json`.

### Mercury (`mercury`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Borealis Planitia | Plain | 3450 | [32.6, 67.3] |
| Stilbon Planitia | Plain | 1550 | [150.39, 57.54] |
| Caloris Planitia | Plain | 1500 | [161.9848, 31.6525] |
| Mearcair Planitia | Plain | 1175 | [132.1, 31.4] |
| Sobkou Planitia | Plain | 1128 | [-128.0221, 39.0001] |
| Apārangi Planitia | Plain | 1077 | [70.62, 6.7] |
| Caloris Montes | Mountain | 1023 | [-174.1527, 31.4641] |
| Meteor Rupēs | Scarp (a cliff) | 990 | [14.3, -47.7] |
| Utaridi Planitia | Plain | 930 | [89.83, -65.5] |
| Altair Rupes | Scarp (a cliff) | 896 | [173.5055, -70.4846] |
| Volasiga Rupes | Scarp (a cliff) | 830 | [-146, -36.22] |
| Enterprise Rupes | Scarp (a cliff) | 822 | [76.5353, -36.5405] |
| Budh Planitia | Plain | 816 | [-150.4617, 19.5245] |
| Papsukkal Planitia | Plain | 810 | [88.37, -16.25] |
| Pettengill Dorsum | Ridge | 804 | [-9.96, 79] |
| Grifo Rupes | Scarp (a cliff) | 783 | [5.38, 7.9] |
| Tir Planitia | Plain | 754 | [-176.6853, -1.045] |
| Catuilla Planum | Plateau | 735 | [114.22, -8.78] |
| Rembrandt | Crater | 716 | [87.8657, -32.8916] |
| Beagle Rupes | Scarp (a cliff) | 630 | [100.7572, -3.2243] |
| Beethoven | Crater | 630 | [-124.2103, -20.8625] |
| Turms Planitia | Plain | 622 | [9.19, -31.05] |
| Paramour Rupes | Scarp (a cliff) | 616 | [147.4629, -0.0769] |
| Lugus Planitia | Plain | 574 | [-98.66, -6.24] |
| Suisei Planitia | Plain | 569 | [-147.8139, 60.8823] |

### Venus (`venus`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Parga Chasmata | Canyon | 11000 | [-105, -20] |
| Aphrodite Terra | Highland | 10000 | [104.8, -5.8] |
| Lada Terra | Highland | 8615 | [20, -62.5] |
| Eistla Regio | Region | 8015 | [21.5, 10.5] |
| Guinevere Planitia | Plain | 7520 | [-35, 21.9] |
| Baltis Vallis | Valley | 6000 | [161.4, 37.3] |
| Ishtar Terra | Highland | 5610 | [27.5, 70.4] |
| Ovda Regio | Region | 5280 | [85.6, -2.8] |
| Ganiki Planitia | Plain | 5160 | [-158, 40] |
| Niobe Planitia | Plain | 5008 | [112.3, 21] |
| Aino Planitia | Plain | 4985 | [94.5, -40.5] |
| Helen Planitia | Plain | 4360 | [-96.1, -51.7] |
| Sudenitsa Tesserae | Tessera (tiled, folded ground) | 4200 | [-90, 33] |
| Ulfrun Regio | Region | 3954 | [-135, 27] |
| Kawelu Planitia | Plain | 3910 | [-113.5, 32.8] |
| Bereghinya Planitia | Plain | 3900 | [23.6, 28.6] |
| Manatum Tessera | Tessera (tiled, folded ground) | 3800 | [64, -4] |
| Hinemoa Planitia | Plain | 3700 | [-95, 5] |
| Ganis Chasma | Canyon | 3700 | [-171, 18] |
| Rusalka Planitia | Plain | 3600 | [170, 3] |
| Sedna Planitia | Plain | 3570 | [-19.3, 42.7] |
| Vedma Dorsa | Ridge | 3345 | [159, 42] |
| Atla Regio | Region | 3200 | [-159.9, 9.2] |
| Morrigan Linea | Line (a long streak) | 3200 | [-49, -54.5] |
| Citlalpul Vallis | Valley | 3160 | [-173, -51.8] |

### The Moon (`moon`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Oceanus Procellarum | Oceanus (a vast lava plain) | 2592 | [-56.6774, 20.6714] |
| Mare Frigoris | Mare (a "sea" of dark lava) | 1446 | [-0.0064, 57.5923] |
| Mare Imbrium | Mare (a "sea" of dark lava) | 1146 | [-14.9086, 34.7244] |
| Mare Australe | Mare (a "sea" of dark lava) | 997 | [91.9854, -47.7705] |
| Montes Cordillera | Mountain | 964 | [-94.931, -19.4358] |
| Mare Tranquillitatis | Mare (a "sea" of dark lava) | 876 | [30.8346, 8.3487] |
| Mare Fecunditatis | Mare (a "sea" of dark lava) | 840 | [53.6691, -7.835] |
| Mare Nubium | Mare (a "sea" of dark lava) | 715 | [-17.2872, -20.5894] |
| Montes Rook | Mountain | 682 | [-94.9477, -19.4868] |
| Mare Serenitatis | Mare (a "sea" of dark lava) | 674 | [18.3596, 27.2879] |
| Vallis Snellius | Valley | 640 | [57.8382, -30.9262] |
| Montes Apenninus | Mountain | 600 | [0.0253, 19.8714] |
| Mare Crisium | Mare (a "sea" of dark lava) | 556 | [59.1037, 16.1774] |
| Rupes Altai | Scarp (a cliff) | 545 | [23.124, -24.3176] |
| Hertzsprung | Crater | 536 | [-128.6561, 1.3651] |
| Apollo | Crater | 524 | [-151.4777, -35.6874] |
| Mare Insularum | Mare (a "sea" of dark lava) | 512 | [-30.6402, 7.792] |
| Vallis Rheita | Valley | 509 | [51.654, -42.5126] |
| Vallis Planck | Valley | 503 | [126.1559, -57.2649] |
| Catena Michelson (GIRD) | Crater chain | 451 | [-113.5812, -0.4422] |
| Montes Caucasus | Mountain | 444 | [9.9311, 37.5188] |
| Lacus Somniorum | Lacus (a small lava "lake") | 425 | [30.8046, 37.5622] |
| Korolev | Crater | 423 | [-157.4082, -4.1913] |
| Montes Jura | Mountain | 421 | [-36.111, 47.4935] |
| Mare Humorum | Mare (a "sea" of dark lava) | 420 | [-38.5716, -24.4785] |

### Mars (`mars`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Terra Cimmeria | Highland | 5856 | [147.7458, -32.6795] |
| Noachis Terra | Highland | 5519 | [-5.1567, -50.4072] |
| Arabia Terra | Highland | 4852 | [5.7185, 21.249] |
| Terra Sabaea | Highland | 4688 | [51.3035, 2.7188] |
| Aonia Terra | Highland | 3874 | [-97.0453, -60.2034] |
| Valles Marineris | Valley | 3761 | [-58.5877, -14.0059] |
| Terra Sirenum | Highland | 3635 | [-154.1521, -39.4946] |
| Utopia Planitia | Plain | 3560 | [117.5168, 46.7363] |
| Acidalia Planitia | Plain | 3505 | [-20.74, 49.76] |
| Promethei Terra | Highland | 3244 | [97.0044, -64.3701] |
| Elysium Planitia | Plain | 3001 | [154.7372, 2.979] |
| Phlegra Dorsa | Ridge | 2819 | [170.37, 25.08] |
| Amazonis Planitia | Plain | 2809 | [-162.9128, 25.7461] |
| Margaritifer Terra | Highland | 2733 | [-24.9223, -1.8497] |
| Sirenum Fossae | Trough | 2731 | [-162.7382, -35.5739] |
| Utopia Rupēs | Scarp (a cliff) | 2493 | [86.0326, 43.5326] |
| Tyrrhena Terra | Highland | 2470 | [88.8357, -11.899] |
| Tantalus Fossae | Trough | 2362 | [-96.087, 49.8345] |
| Hellas Planitia | Plain | 2299 | [70.5025, -42.4301] |
| Arcadia Planitia | Plain | 2245 | [-171.85, 49.02] |
| Nepenthes Mensae | Mesa (a flat-topped hill) | 2176 | [119.4206, 9.1922] |
| Tempe Fossae | Trough | 2116 | [-71.4002, 40.4186] |
| Icaria Fossae | Trough | 2115 | [-125.1617, -48.0888] |
| Alba Fossae | Trough | 2072 | [-106.8249, 49.3945] |
| Tharsis Montes | Mountain | 2059 | [-112.5835, 1.5703] |

### Ceres (`ceres`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Vendimia Planitia | Plain | 750 | [135, 23] |
| Samhain Catenae | Crater chain | 715 | [-107.1475, -2.7466] |
| Hanami Planum | Plateau | 555 | [-130, 15] |
| Uhola Catenae | Crater chain | 400 | [-73.34, -10.65] |
| Homowo Regio | Region | 360 | [-110.22, 19.49] |
| Kerwan | Crater | 280 | [123.9873, -10.7666] |
| Junina Catenae | Crater chain | 263 | [-145.0569, 26.0486] |
| Yalode | Crater | 260 | [-67.5176, -42.583] |
| Urvara | Crater | 170 | [-110.7598, -45.6592] |
| Nabanna Fossa | Trough | 168 | [-75.9463, 1.7139] |
| Duginavi | Crater | 155 | [4.2891, 39.1992] |
| Vinotonus | Crater | 140 | [95.1152, 43.0225] |
| Coniraya | Crater | 135 | [65.729, 39.9023] |
| Zadeni | Crater | 129 | [38.3379, -70.3564] |
| Dantu | Crater | 126 | [138.2256, 24.3018] |
| Mondamin | Crater | 126 | [-6, -62.24] |
| Chaminuka | Crater | 122 | [131.2031, -58.5791] |
| Ezinu | Crater | 116 | [-164.3027, 43.2422] |
| Kirnis | Crater | 115 | [-95.7041, 4.8999] |
| Meanderi | Crater | 103 | [-165.8101, -40.8032] |
| Begbalel | Crater | 102 | [-34.6465, 17.71] |
| Gerber Catena | Crater chain | 100 | [-144.501, -38.2983] |
| Kumitoga | Crater | 96 | [178.8311, -10.0854] |
| Pongal Catena | Crater chain | 96 | [-92.3379, -37.37] |
| Occator | Crater | 92 | [-120.665, 19.8193] |

### Vesta (`vesta`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Divalia Fossae | Trough | 549 | [-163.7695, -9.0527] |
| Rheasilvia | Crater | 450 | [86.3031, -71.9506] |
| Veneneia | Crater | 400 | [-54.324, -47.9317] |
| Saturnalia Fossae | Trough | 345 | [37.0547, 28.0512] |
| Vestalia Terra | Highland | 336 | [33.4706, -3.7346] |
| Feralia Planitia | Plain | 270 | [101.7137, 3.0324] |
| Matronalia Rupes | Scarp (a cliff) | 210 | [-127.2398, -49.4165] |
| Postumia | Crater | 196 | [33.7676, 33.8379] |
| Albalonga Catena | Crater chain | 162 | [72.6131, -7.1666] |
| Varronilla | Crater | 159 | [179.5781, 29.6191] |
| Agonium Rupes | Scarp (a cliff) | 111 | [-43.9186, -53.4682] |
| Caesonia | Crater | 104 | [-110.0654, 31.2012] |
| Parentatio Rupes | Scarp (a cliff) | 99 | [107.587, -73.7465] |
| Lavinium Dorsum | Ridge | 96 | [109.1523, 27.1538] |
| Albana | Crater | 91 | [-159.3096, 76.6056] |
| Neptunalia Dorsa | Ridge | 83 | [80.7451, -45.1431] |
| Lupercalia Fossa | Trough | 82 | [-117.3955, 10.3271] |
| Parilia Dorsa | Ridge | 80 | [123.8446, -56.7139] |
| Robigalia Catena | Crater chain | 79 | [19.7842, -14.0405] |
| Marcia | Crater | 68 | [-20.4521, 8.9786] |
| Pomponia | Crater | 59 | [-97.4171, 70.2034] |
| Caparronia | Crater | 53 | [-42.9706, 35.7089] |
| Calpurnia | Crater | 50 | [-10.8988, 16.722] |
| Brumalia Tholus | Small dome-shaped hill | 48 | [64.9925, -6.3067] |
| Lepida | Crater | 43 | [96.7648, 16.7439] |

### Io (`io`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Colchis Regio | Region | 2860 | [151.5829, 2.4719] |
| Media Regio | Region | 2628 | [-59.9034, 10.6237] |
| Bosphorus Regio | Region | 1607 | [-120.5673, -2.3002] |
| Tarsus Regio | Region | 1499 | [-53.4022, -36.6943] |
| Illyrikon Regio | Region | 1001 | [-177.7733, -70.878] |
| Nemea Planum | Plateau | 889 | [94.1766, -72.3327] |
| Chalybes Regio | Region | 760 | [-84.6658, 56.8762] |
| Bactria Regio | Region | 663 | [-123.5322, -48.2485] |
| Mycenae Regio | Region | 594 | [-164.9531, -36.6024] |
| Lerna Regio | Region | 581 | [67.9187, -61.8046] |
| Dorian Montes | Mountain | 566 | [163.3123, -25.101] |
| Cocytus Montes | Mountain | 542 | [28.33, 60.98] |
| Boösaule Montes | Mountain | 540 | [90.8944, -3.7492] |
| Dodona Planum | Plateau | 515 | [11.7665, -59.0708] |
| Bulicame Regio | Region | 514 | [170.0601, 34.7918] |
| Masubi | Volcanic vent | 509 | [-57.2952, -50.2862] |
| Hi'iaka Montes | Mountain | 500 | [-81.9643, -4.6774] |
| Masubi Fluctus | Lava flow | 500 | [-57.7672, -50.8887] |
| Tung Yo Fluctus | Lava flow | 458 | [3.4938, -17.3172] |
| Prometheus | Volcanic vent | 439 | [-153.939, -1.5244] |
| Donar Fluctus | Lava flow | 436 | [173.0123, 20.2878] |
| Zal Montes | Mountain | 436 | [-77.1757, 38.4294] |
| Tohil Mons | Mountain | 433 | [-161.5655, -28.4214] |
| Volund | Volcanic vent | 427 | [-171.751, 29.3311] |
| Lyrcea Planum | Plateau | 425 | [90.5733, -41.9881] |

### Europa (`europa`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Cadmus Linea | Line (a long streak) | 3548 | [168.3, 38.7] |
| Kennet Linea | Line (a long streak) | 3200 | [48, -41] |
| Hyperenor Linea | Line (a long streak) | 2996 | [35.6, -12.1] |
| Falga Regio | Region | 2500 | [150, 30] |
| Balgatan Regio | Region | 2500 | [-30, -50] |
| Belus Linea | Line (a long streak) | 2437 | [128.6, 9.3] |
| Annwn Regio | Region | 2300 | [40, 20] |
| Chthonius Linea | Line (a long streak) | 2180 | [55.8, -1.4] |
| Minos Linea | Line (a long streak) | 2170 | [164.8, 47.2] |
| Tectamus Linea | Line (a long streak) | 2096 | [160.8, 26.9] |
| Udaeus Linea | Line (a long streak) | 2050 | [120.6, 48.6] |
| Phineus Linea | Line (a long streak) | 2004 | [40.1, -29.8] |
| Powys Regio | Region | 2000 | [-145, 0] |
| Asterius Linea | Line (a long streak) | 1943 | [89.2, 14.9] |
| Argadnel Regio | Region | 1900 | [151.5, -14.6] |
| Butterdon Linea | Line (a long streak) | 1900 | [-0.1, -44.7] |
| Tara Regio | Region | 1780 | [-75, -10] |
| Dyfed Regio | Region | 1750 | [110, 10] |
| Rhadamanthys Linea | Line (a long streak) | 1747 | [159.5, 19.3] |
| Sharpitor Linea | Line (a long streak) | 1650 | [-171.7, 65.4] |
| Phoenix Linea | Line (a long streak) | 1621 | [171.2, 16.6] |
| Sparti Linea | Line (a long streak) | 1600 | [114.5, 59.3] |
| Merrivale Linea | Line (a long streak) | 1600 | [60.5, -41] |
| Adonis Linea | Line (a long streak) | 1560 | [-122.6, -61] |
| Pelorus Linea | Line (a long streak) | 1535 | [171.7, -19.8] |

### Ganymede (`ganymede`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Mysia Sulci | Grooves | 5066 | [-7.8, -7] |
| Marius Regio | Region | 4940 | [172.3, 2.5] |
| Galileo Regio | Region | 4439 | [-127, 45] |
| Melotte Regio | Region | 4100 | [115, -12] |
| Nicholson Regio | Region | 3900 | [-6.4, -33.1] |
| Arbela Sulcus | Grooves | 3850 | [-4, -34] |
| Perrine Regio | Region | 3800 | [-28, 34] |
| Lakhmu Fossae | Trough | 3700 | [-128, 50.4] |
| Phrygia Sulcus | Grooves | 3700 | [-20.6, 12] |
| Borsippa Sulcus | Grooves | 3300 | [0, -60] |
| Sippar Sulcus | Grooves | 3260 | [-170.2, -19.9] |
| Barnard Regio | Region | 3200 | [-11.6, -6.8] |
| Babylon Sulci | Grooves | 3100 | [-95.5, -22.5] |
| Mashu Sulcus | Grooves | 2960 | [150, 34] |
| Zu Fossae | Trough | 2900 | [-150.5, 38.5] |
| Bubastis Sulci | Grooves | 2730 | [135, -81] |
| Shuruppak Sulcus | Grooves | 2730 | [128.25, -19.6183] |
| Mummu Sulci | Grooves | 2680 | [-180, -39] |
| Uruk Sulcus | Grooves | 2200 | [-160, 3.4] |
| Xibalba Sulcus | Grooves | 2200 | [-71.1, 43] |
| Hursag Sulcus | Grooves | 2183 | [111.5381, -9.4939] |
| Sicyon Sulcus | Grooves | 2125 | [-15.3, 33.7] |
| Apsu Sulci | Grooves | 1950 | [134.8, -37.5] |
| Nineveh Sulcus | Grooves | 1700 | [-53, 23.2] |
| Lagash Sulcus | Grooves | 1575 | [-164.0111, -8.9896] |

### Callisto (`callisto`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Valhalla | Giant ringed basin | 3000 | [-56, 14.7] |
| Asgard | Giant ringed basin | 1400 | [-139.9, 32.2] |
| Adlinda | Giant ringed basin | 840 | [-35.6, -48.5] |
| Gipul Catena | Crater chain | 641 | [-54.2, 68.5] |
| Utgard | Giant ringed basin | 610 | [-134, 45] |
| Kol Facula | Bright spot | 390 | [77.3, 4.5] |
| Gomul Catena | Crater chain | 343 | [-47.1, 35.5] |
| Fimbulthul Catena | Crater chain | 287 | [-64.8, 8.2] |
| Eikin Catena | Crater chain | 223 | [-15.5, -8.9] |
| Heimdall | Crater | 210 | [3, -63.5] |
| Lofn | Crater | 200 | [-22.3, -56.5] |
| Svol Catena | Crater chain | 161 | [-37.2, 10.6] |
| Gunntro Catena | Crater chain | 149 | [16.9, -19.5] |
| Debegey | Crater | 125 | [-166.2, 10.2] |
| Gloi | Crater | 115 | [115, 49] |
| Nori | Crater | 114 | [16.4, 45.2] |
| Geirvimul Catena | Crater chain | 113 | [12.8, 48.9] |
| Igaluk | Crater | 112 | [44, 5.6] |
| Grimr | Crater | 103 | [145.4, 41.5] |
| Ilma | Crater | 102 | [-167.2, -29.9] |
| Valfödr | Crater | 102 | [113, -1.3] |
| Tornarsuk | Crater | 99 | [-127.6, 28.8] |
| Alfr | Crater | 96 | [137.3, -9.9] |
| Jalkr | Crater | 94 | [-82.7, -38.6] |
| Skuld | Crater | 92 | [-37.9, 10] |

### Titan (`titan`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Xanadu | Light or dark marking | 3400 | [-100, -15] |
| Caladan Planitia | Plain | 2800 | [134, 31] |
| Paititi Terra | Highland | 2100 | [110.61, 20.22] |
| Poritrin Planitia | Plain | 1900 | [-24, 48] |
| Concordia Regio | Region | 1500 | [119, -20] |
| Shiwanni Virgae | Streak | 1400 | [-32, -25] |
| Tui Regio | Region | 1200 | [-124.9, -24.5] |
| Kraken Mare | Mare (a "sea" of dark lava) | 1170 | [50, 68] |
| Hetpet Regio | Region | 1080 | [68, -22] |
| Hobal Virga | Streak | 1075 | [-166, -35] |
| Yalaing Terra | Highland | 980 | [36, -19.5] |
| Perkunas Virgae | Streak | 980 | [-162, -27] |
| Garotman Terra | Highland | 970 | [12, -13.5] |
| Ochumare Regio | Region | 939 | [11.9, 10.4] |
| Echoriath Montes | Mountain | 930 | [146.2, -7.4] |
| Uanui Virgae | Streak | 917 | [124.7, 45.2] |
| Buzzell Planitia | Plain | 870 | [97.3, -66.3] |
| Ahmakiq Undae | Dunes | 812 | [157.3, 2.22] |
| Tollan Terra | Highland | 800 | [37.3, 6.4] |
| Crete Facula | Bright spot | 680 | [-150.1, 9.4] |
| Kalseru Virga | Streak | 630 | [-137, -36] |
| Hotei Arcus | Arc | 600 | [-79, -28] |
| Tlaloc Virgae | Streak | 600 | [152.2998, 23.7285] |
| Nicobar Faculae | Bright spot | 575 | [-159, 2] |
| Tsiipiya Terra | Highland | 573 | [19.8805, 2.8301] |

### Enceladus (`enceladus`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Samarkand Sulci | Grooves | 360 | [32.5, 30] |
| Diyar Planitia | Plain | 325 | [108.05, -13.4] |
| Harran Sulci | Grooves | 291 | [114.07, 26.39] |
| Khorasan Fossa | Trough | 290 | [123.13, -19] |
| Cashmere Sulci | Grooves | 260 | [63.94, -52.07] |
| Daryabar Fossa | Trough | 200 | [-5.42, 9.65] |
| Samaria Rupes | Scarp (a cliff) | 193 | [134.8704, 26.8616] |
| Al-Yaman Sulci | Grooves | 178 | [168.2, 9.7] |
| Baghdad Sulcus | Grooves | 176 | [129.46, -86.91] |
| Makran Sulci | Grooves | 171 | [-135.8, -54.4] |
| Isbanir Fossa | Trough | 170 | [1.74, 11.3] |
| Sarandib Planitia | Plain | 165 | [48.18, 10.23] |
| Cairo Sulcus | Grooves | 165 | [-154.48, -81.62] |
| Anbar Fossae | Trough | 165 | [36.68, -8.76] |
| Hamah Sulci | Grooves | 164 | [54, 27.26] |
| Bishangarh Fossae | Trough | 163 | [134.2, -24] |
| Labtayt Sulci | Grooves | 162 | [73.92, -27.69] |
| Andalús Sulci | Grooves | 162 | [-79.1, 29.1] |
| Euphrates Sulcus | Grooves | 155 | [83.93, -68] |
| Láhej Sulci | Grooves | 150 | [58, -10.89] |
| Damascus Sulcus | Grooves | 125 | [74.13, -80.59] |
| Al-Medinah Sulci | Grooves | 118 | [1.4, -50.7] |
| Sind Sulci | Grooves | 116 | [-107.3, -16.4] |
| Fars Sulcus | Grooves | 112 | [69.86, -64.06] |
| Alexandria Sulcus | Grooves | 111 | [-137.56, -75.63] |

### Triton (`triton`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Xuuch | Crater | 14 | [62.45, -6.43] |
| Yara | Crater | 11 | [54.74, -6.14] |
| Cay | Crater | 11 | [54.73, -6.15] |
| Unga | Crater | 9 | [40.03, -1.08] |
| Abatos Planum | Plateau | 0 | [58, -21.5] |
| Bubembe Regio | Region | 0 | [-25, 18] |
| Cipango Planum | Plateau | 0 | [34, 11.5] |
| Medamothi Planum | Plateau | 0 | [69, 3.5] |
| Monad Regio | Region | 0 | [37, 20] |
| Ryugu Planitia | Plain | 0 | [27, -5] |
| Sipapu Planitia | Plain | 0 | [36, -4] |
| Ruach Planitia | Plain | 0 | [24, 28] |
| Uhlanga Regio | Region | 0 | [-3, -37] |
| Tuonela Planitia | Plain | 0 | [14.5, 34] |
| Ravgga | Crater | 0 | [71.5, -3] |
| Mazomba | Crater | 0 | [63.5, -18.5] |
| Kasyapa Cavus | Hollow | 0 | [-2, 7.5] |
| Amarum | Crater | 0 | [24.5, 26] |
| Andvari | Crater | 0 | [34, 20.5] |
| Akupara Maculae | Dark spot | 0 | [63, -27.5] |
| Bheki Cavus | Hollow | 0 | [-52, 16] |
| Apep Cavus | Hollow | 0 | [-58.5, 20] |
| Awib Dorsa | Ridge | 0 | [80, -7] |
| Boynne Sulci | Grooves | 0 | [-10, -13] |
| Hili | Plume | 0 | [35, -57] |

### Pluto (`pluto`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Belton Regio | Region | 3255 | [91.42, -9.21] |
| Tombaugh Regio | Region | 2300 | [-176.78, 7.62] |
| Vega Terra | Highland | 1614 | [85.49, 33.96] |
| Sputnik Planitia | Plain | 1492 | [178.69, 19.51] |
| Lowell Regio | Region | 1215 | [-22, 86] |
| Harrington Regio | Region | 1213 | [-77.46, -7.05] |
| Viking Terra | Highland | 1171 | [150.97, 12.34] |
| Hayabusa Terra | Highland | 1115 | [-130.12, 46.07] |
| Tartarus Dorsa | Ridge | 850 | [-126.91, 8.5] |
| Voyager Terra | Highland | 843 | [153.52, 60.08] |
| Venera Terra | Highland | 742 | [117.62, 56.89] |
| Safronov Regio | Region | 740 | [-150.51, -13.36] |
| Lemminkäinen Vallis | Valley | 726 | [-121.27, 87.42] |
| Virgil Fossae | Trough | 710 | [122.76, 5.23] |
| Dumuzi Fossa | Trough | 619 | [127.9, 30.56] |
| Inanna Fossa | Trough | 613 | [129.29, 33.05] |
| Pioneer Terra | Highland | 598 | [-167.6, 56.58] |
| Hermod Fossae | Trough | 592 | [119.34, -8.63] |
| Djanggawul Fossae | Trough | 585 | [84.31, 41] |
| Lunokhod Planitia | Plain | 557 | [109.57, 30.75] |
| Piri Rupes | Scarp (a cliff) | 549 | [108.9, 27.13] |
| Sleipnir Fossa | Trough | 508 | [-125.49, 23.7] |
| Elcano Montes | Mountain | 488 | [143.7, -26.04] |
| Rosetta Planitia | Plain | 480 | [157.22, -22.31] |
| Väinämöinen Vallis | Valley | 438 | [70.81, 80.7] |

### Charon (`charon`)

| name | kind | size (km) | at [lon, lat] |
| --- | --- | ---: | --- |
| Neverland Regio | Region | 465 | [60, 85] |
| McCaffrey Dorsum | Ridge | 420 | [-65.11, 74.28] |
| Caleuche Chasma | Canyon | 400 | [-118.2, 72.5] |
| Mandjet Chasma | Canyon | 385 | [-65.6, 4.8] |
| Argo Chasma | Canyon | 355 | [80.4, 27.8] |
| Dorothy | Crater | 261 | [40.58, 58.53] |
| Butler Mons | Mountain | 91 | [38.74, -9.48] |
| Pirx | Crater | 90 | [-103.7, 55.2] |
| Clarke Montes | Mountain | 75 | [7.05, -5.12] |
| Nemo | Crater | 44 | [-45.9, -15.7] |
| Kubrick Mons | Mountain | 40 | [30.8, 3.6] |
| Revati | Crater | 40 | [35.4, 20.7] |
| Nasreddin | Crater | 30 | [-51.4, 25.5] |
| Sadko | Crater | 28 | [-28.8, -16.1] |
| Cora | Crater | 9 | [-8.28, 17.09] |

## Countries

ISO 3166-1 alpha-3 codes, in capitals: `"country"` of items, Fill the map targets, `countries` filters, `highlight` of views, tap questions and story areas.

| code | English | Spanish | continent |
| --- | --- | --- | --- |
| AFG | Afghanistan | Afganistán | AS |
| WSB | Akrotiri Sovereign Base Area | Akrotiri | AS |
| ALA | Åland | Åland | EU |
| ALB | Albania | Albania | EU |
| DZA | Algeria | Argelia | AF |
| ASM | American Samoa | Samoa Estadounidense | OC |
| AND | Andorra | Andorra | EU |
| AGO | Angola | Angola | AF |
| AIA | Anguilla | Anguila | NA |
| ATA | Antarctica | Antártida | AN |
| ATG | Antigua and Barbuda | Antigua y Barbuda | NA |
| ARG | Argentina | Argentina | SA |
| ARM | Armenia | Armenia | AS |
| ABW | Aruba | Aruba | NA |
| ATC | Ashmore and Cartier Islands | Islas Ashmore y Cartier | OC |
| AUS | Australia | Australia | OC |
| IOA | Australian Indian Ocean Territories | Territorios Australianos del Océano Índico | AS |
| AUT | Austria | Austria | EU |
| AZE | Azerbaijan | Azerbaiyán | AS |
| BHR | Bahrain | Baréin | AS |
| KAB | Baikonur | Baikonur | AS |
| BJN | Bajo Nuevo Bank | Bajo Nuevo | NA |
| BGD | Bangladesh | Bangladés | AS |
| BRB | Barbados | Barbados | NA |
| BLR | Belarus | Bielorrusia | EU |
| BEL | Belgium | Bélgica | EU |
| BLZ | Belize | Belice | NA |
| BEN | Benin | Benín | AF |
| BMU | Bermuda | Bermudas | NA |
| BTN | Bhutan | Bután | AS |
| BRT | Bir Tawil | Bir Tawil | AF |
| BOL | Bolivia | Bolivia | SA |
| BIH | Bosnia and Herzegovina | Bosnia y Herzegovina | EU |
| BWA | Botswana | Botsuana | AF |
| BRA | Brazil | Brasil | SA |
| BRI | Brazilian Island | Isla Brasilera | SA |
| IOT | British Indian Ocean Territory | Territorio Británico del Océano Índico | SS |
| VGB | British Virgin Islands | Islas Vírgenes Británicas | NA |
| BRN | Brunei | Brunéi | AS |
| BGR | Bulgaria | Bulgaria | EU |
| BFA | Burkina Faso | Burkina Faso | AF |
| BDI | Burundi | Burundi | AF |
| KHM | Cambodia | Camboya | AS |
| CMR | Cameroon | Camerún | AF |
| CAN | Canada | Canadá | NA |
| CPV | Cape Verde | Cabo Verde | AF |
| CYM | Cayman Islands | Islas Caimán | NA |
| CAF | Central African Republic | República Centroafricana | AF |
| TCD | Chad | Chad | AF |
| CHL | Chile | Chile | SA |
| CLP | Clipperton Island | Isla Clipperton | SS |
| COL | Colombia | Colombia | SA |
| COM | Comoros | Comoras | AF |
| COK | Cook Islands | Islas Cook | OC |
| CSI | Coral Sea Islands | islas del mar del Coral | OC |
| CRI | Costa Rica | Costa Rica | NA |
| HRV | Croatia | Croacia | EU |
| CUB | Cuba | Cuba | NA |
| CUW | Curaçao | Curazao | NA |
| CYP | Cyprus | Chipre | AS |
| CZE | Czech Republic | República Checa | EU |
| COD | Democratic Republic of the Congo | República Democrática del Congo | AF |
| DNK | Denmark | Dinamarca | EU |
| ESB | Dhekelia Cantonment | Dekelia | AS |
| DJI | Djibouti | Yibuti | AF |
| DMA | Dominica | Dominica | NA |
| DOM | Dominican Republic | República Dominicana | NA |
| TLS | East Timor | Timor Oriental | AS |
| ECU | Ecuador | Ecuador | SA |
| EGY | Egypt | Egipto | AF |
| SLV | El Salvador | El Salvador | NA |
| GNQ | Equatorial Guinea | Guinea Ecuatorial | AF |
| ERI | Eritrea | Eritrea | AF |
| EST | Estonia | Estonia | EU |
| SWZ | Eswatini | Suazilandia | AF |
| ETH | Ethiopia | Etiopía | AF |
| FLK | Falkland Islands | Islas Malvinas | SA |
| FRO | Faroe Islands | Islas Feroe | EU |
| FSM | Federated States of Micronesia | Estados Federados de Micronesia | OC |
| FJI | Fiji | Fiyi | OC |
| FIN | Finland | Finlandia | EU |
| FRA | France | Francia | EU |
| PYF | French Polynesia | Polinesia Francesa | OC |
| ATF | French Southern and Antarctic Lands | Tierras Australes y Antárticas Francesas | SS |
| GAB | Gabon | Gabón | AF |
| GEO | Georgia | Georgia | AS |
| DEU | Germany | Alemania | EU |
| GHA | Ghana | Ghana | AF |
| GIB | Gibraltar | Gibraltar | EU |
| GRC | Greece | Grecia | EU |
| GRL | Greenland | Groenlandia | NA |
| GRD | Grenada | Granada | NA |
| GUM | Guam | Guam | OC |
| USG | Guantanamo Bay Naval Base | Base Naval de la Bahía de Guantánamo | NA |
| GTM | Guatemala | Guatemala | NA |
| GGY | Guernsey | Guernsey | EU |
| GIN | Guinea | Guinea | AF |
| GNB | Guinea-Bissau | Guinea-Bisáu | AF |
| GUY | Guyana | Guyana | SA |
| HTI | Haiti | Haití | NA |
| HMD | Heard Island and McDonald Islands | Islas Heard y McDonald | SS |
| HND | Honduras | Honduras | NA |
| HKG | Hong Kong | Hong Kong | AS |
| HUN | Hungary | Hungría | EU |
| ISL | Iceland | Islandia | EU |
| IND | India | India | AS |
| IDN | Indonesia | Indonesia | AS |
| IRN | Iran | Irán | AS |
| IRQ | Iraq | Irak | AS |
| IRL | Ireland | Irlanda | EU |
| IMN | Isle of Man | Isla de Man | EU |
| ISR | Israel | Israel | AS |
| ITA | Italy | Italia | EU |
| CIV | Ivory Coast | Costa de Marfil | AF |
| JAM | Jamaica | Jamaica | NA |
| JPN | Japan | Japón | AS |
| JEY | Jersey | Jersey | EU |
| JOR | Jordan | Jordania | AS |
| KAZ | Kazakhstan | Kazajistán | AS |
| KEN | Kenya | Kenia | AF |
| KIR | Kiribati | Kiribati | OC |
| XKX | Kosovo | Kosovo | EU |
| KWT | Kuwait | Kuwait | AS |
| KGZ | Kyrgyzstan | Kirguistán | AS |
| LAO | Laos | Laos | AS |
| LVA | Latvia | Letonia | EU |
| LBN | Lebanon | Líbano | AS |
| LSO | Lesotho | Lesoto | AF |
| LBR | Liberia | Liberia | AF |
| LBY | Libya | Libia | AF |
| LIE | Liechtenstein | Liechtenstein | EU |
| LTU | Lithuania | Lituania | EU |
| LUX | Luxembourg | Luxemburgo | EU |
| MAC | Macau | Macao | AS |
| MDG | Madagascar | Madagascar | AF |
| MWI | Malawi | Malaui | AF |
| MYS | Malaysia | Malasia | AS |
| MDV | Maldives | Maldivas | SS |
| MLI | Mali | Malí | AF |
| MLT | Malta | Malta | EU |
| MHL | Marshall Islands | Islas Marshall | OC |
| MRT | Mauritania | Mauritania | AF |
| MUS | Mauritius | Mauricio | SS |
| MEX | Mexico | México | NA |
| MDA | Moldova | Moldavia | EU |
| MCO | Monaco | Mónaco | EU |
| MNG | Mongolia | Mongolia | AS |
| MNE | Montenegro | Montenegro | EU |
| MSR | Montserrat | Montserrat | NA |
| MAR | Morocco | Marruecos | AF |
| MOZ | Mozambique | Mozambique | AF |
| MMR | Myanmar | Birmania | AS |
| NAM | Namibia | Namibia | AF |
| NRU | Nauru | Nauru | OC |
| NPL | Nepal | Nepal | AS |
| NLD | Netherlands | Países Bajos | EU |
| NCL | New Caledonia | Nueva Caledonia | OC |
| NZL | New Zealand | Nueva Zelanda | OC |
| NIC | Nicaragua | Nicaragua | NA |
| NER | Niger | Níger | AF |
| NGA | Nigeria | Nigeria | AF |
| NIU | Niue | Niue | OC |
| NFK | Norfolk Island | Isla Norfolk | OC |
| PRK | North Korea | Corea del Norte | AS |
| MKD | North Macedonia | Macedonia del Norte | EU |
| MNP | Northern Mariana Islands | Islas Marianas del Norte | OC |
| NOR | Norway | Noruega | EU |
| OMN | Oman | Omán | AS |
| PAK | Pakistan | Pakistán | AS |
| PLW | Palau | Palaos | OC |
| PSE | Palestine | Palestina | AS |
| PAN | Panama | Panamá | NA |
| PNG | Papua New Guinea | Papúa Nueva Guinea | OC |
| PRY | Paraguay | Paraguay | SA |
| CHN | People's Republic of China | China | AS |
| PER | Peru | Perú | SA |
| PHL | Philippines | Filipinas | AS |
| PCN | Pitcairn Islands | Islas Pitcairn | OC |
| POL | Poland | Polonia | EU |
| PRT | Portugal | Portugal | EU |
| PRI | Puerto Rico | Puerto Rico | NA |
| QAT | Qatar | Catar | AS |
| COG | Republic of the Congo | República del Congo | AF |
| ROU | Romania | Rumania | EU |
| RUS | Russia | Rusia | EU |
| RWA | Rwanda | Ruanda | AF |
| BLM | Saint Barthélemy | San Bartolomé | NA |
| SHN | Saint Helena | Isla Santa Elena | SS |
| KNA | Saint Kitts and Nevis | San Cristóbal y Nieves | NA |
| LCA | Saint Lucia | Santa Lucía | NA |
| MAF | Saint Martin | San Martín | NA |
| SPM | Saint Pierre and Miquelon | San Pedro y Miquelón | NA |
| VCT | Saint Vincent and the Grenadines | San Vicente y las Granadinas | NA |
| WSM | Samoa | Samoa | OC |
| SMR | San Marino | San Marino | EU |
| STP | São Tomé and Príncipe | Santo Tomé y Príncipe | AF |
| SAU | Saudi Arabia | Arabia Saudita | AS |
| SCR | Scarborough Shoal | Bajo de Masinloc | AS |
| SEN | Senegal | Senegal | AF |
| SRB | Serbia | Serbia | EU |
| SER | Serranilla Bank | Isla Serranilla | NA |
| SYC | Seychelles | Seychelles | SS |
| KAS | Siachen Glacier | Glaciar de Siachen | AS |
| SLE | Sierra Leone | Sierra Leona | AF |
| SGP | Singapore | Singapur | AS |
| SXM | Sint Maarten | San Martín | NA |
| SVK | Slovakia | Eslovaquia | EU |
| SVN | Slovenia | Eslovenia | EU |
| SLB | Solomon Islands | Islas Salomón | OC |
| SOM | Somalia | Somalia | AF |
| SOL | Somaliland | Somalilandia | AF |
| ZAF | South Africa | Sudáfrica | AF |
| SGS | South Georgia and the South Sandwich Islands | Islas Georgias del Sur y Sandwich del Sur | SS |
| KOR | South Korea | Corea del Sur | AS |
| SSD | South Sudan | Sudán del Sur | AF |
| SPI | Southern Patagonian Ice Field | Campo de hielo Patagónico Sur | SA |
| ESP | Spain | España | EU |
| LKA | Sri Lanka | Sri Lanka | AS |
| SDN | Sudan | Sudán | AF |
| SUR | Suriname | Surinam | SA |
| SWE | Sweden | Suecia | EU |
| CHE | Switzerland | Suiza | EU |
| SYR | Syria | Siria | AS |
| TWN | Taiwan | República de China | AS |
| TJK | Tajikistan | Tayikistán | AS |
| TZA | Tanzania | Tanzania | AF |
| THA | Thailand | Tailandia | AS |
| BHS | The Bahamas | Bahamas | NA |
| GMB | The Gambia | Gambia | AF |
| TGO | Togo | Togo | AF |
| TON | Tonga | Tonga | OC |
| TTO | Trinidad and Tobago | Trinidad y Tobago | NA |
| TUN | Tunisia | Túnez | AF |
| TUR | Turkey | Turquía | AS |
| CYN | Turkish Republic of Northern Cyprus | República Turca del Norte de Chipre | AS |
| TKM | Turkmenistan | Turkmenistán | AS |
| TCA | Turks and Caicos Islands | Islas Turcas y Caicos | NA |
| TUV | Tuvalu | Tuvalu | OC |
| UGA | Uganda | Uganda | AF |
| UKR | Ukraine | Ucrania | EU |
| ARE | United Arab Emirates | Emiratos Árabes Unidos | AS |
| GBR | United Kingdom | Reino Unido | EU |
| CNM | United Nations Buffer Zone in Cyprus | Línea Verde | AS |
| UMI | United States Minor Outlying Islands | Islas ultramarinas de Estados Unidos | NA |
| USA | United States of America | Estados Unidos | NA |
| VIR | United States Virgin Islands | Islas Vírgenes de los Estados Unidos | NA |
| URY | Uruguay | Uruguay | SA |
| UZB | Uzbekistan | Uzbekistán | AS |
| VUT | Vanuatu | Vanuatu | OC |
| VAT | Vatican City | Ciudad del Vaticano | EU |
| VEN | Venezuela | Venezuela | SA |
| VNM | Vietnam | Vietnam | AS |
| PGA | Wake Island | Isla Wake | AS |
| WLF | Wallis and Futuna | Wallis y Futuna | OC |
| ESH | Western Sahara | Sahara Occidental | AF |
| YEM | Yemen | Yemen | AS |
| ZMB | Zambia | Zambia | AF |
| ZWE | Zimbabwe | Zimbabue | AF |

## Filters

The app’s own filters, by id: a view’s `"filters"` switches them on (with the pack’s own filter ids). This list is made from the app by `scripts/addons/filters.json`.

| id | name | group |
| --- | --- | --- |
| temperature | Air temperature (yearly mean) | climate |
| fact-avg_temperature | Average yearly temperature | climate |
| koppen | Climate zones (Köppen) | climate |
| garbage-patches | Ocean garbage patches | climate |
| precipitation | Rainfall (yearly total) | climate |
| sst | Sea temperature | climate |
| living-ocean | The living ocean | climate |
| winds | Winds (animated) | climate |
| architecture | Architectural styles | culture |
| art-museums | Art museums | culture |
| fact-start_of_week | First day of the week | culture |
| languages | Languages | culture |
| fact-religion | Largest religion | culture |
| masterpieces | Masterpieces | culture |
| fact-measurement_system | Measurement system | culture |
| national-colours | National colours | culture |
| fact-clock_format | Preferred clock format | culture |
| regional-languages | Regional languages | culture |
| wrecks | Shipwrecks | culture |
| fact-unesco_sites | UNESCO World Heritage Sites | culture |
| inventions | Where things were invented | culture |
| born-here | Who was born here? | culture |
| heritage | World Heritage sites | culture |
| fact-script | Writing system (main language) | culture |
| sealevel | Drain the oceans | earth |
| quake-depths | Earthquakes by depth | earth |
| hotspots-mantle | Hotspots and island chains | earth |
| vents | Hydrothermal vents | earth |
| currents | Ocean currents | earth |
| plates | Tectonic plates | earth |
| magnetic | The magnetic Earth | earth |
| seafloor | The sea floor by depth | earth |
| underground | Underground wonders | earth |
| sea-features | Undersea mountains and trenches | earth |
| volcanoes | Volcanoes | earth |
| fact-electricity_access_pct | Access to electricity | economy |
| fact-co2_mt | CO₂ emissions | economy |
| fact-co2_per_capita | CO₂ emissions per person | economy |
| fact-coal_production | Coal production | economy |
| fact-currency | Currency | economy |
| economy-type | Economy type | economy |
| fact-electricity_per_capita | Electricity generation per person | economy |
| fact-energy_per_capita | Energy use per person | economy |
| fact-gdp_usd | GDP | economy |
| fact-gdp_per_capita | GDP per capita | economy |
| fact-gdp_ppp_per_capita | GDP per capita (PPP) | economy |
| fact-income_group | Income group (World Bank) | economy |
| fact-gini | Income inequality (Gini index) | economy |
| fact-low_carbon_share_elec | Low-carbon electricity | economy |
| fact-top_export | Main export | economy |
| fact-top_export_partner | Main export market | economy |
| fact-main_power_source | Main source of electricity | economy |
| fact-gas_production | Natural gas production | economy |
| resources | Natural resources: top producers | economy |
| fact-nuclear_share_elec | Nuclear electricity | economy |
| fact-oil_production | Oil production | economy |
| fact-nuclear_reactors | Operational nuclear reactors | economy |
| fact-renewables_share_elec | Renewable electricity | economy |
| fact-unemployment_pct | Unemployment rate | economy |
| resource-finder | Where is it found? | economy |
| realms | Animal realms | fauna |
| wild | Animals of the world | fauna |
| hotspots | Biodiversity hotspots | fauna |
| migrations | Great migrations | fauna |
| animals | Iconic animals | fauna |
| national-animals | National animals | fauna |
| wild-parks | Wildlife parks | fauna |
| wild-zoos | Zoos and aquariums | fauna |
| gardens | Botanical gardens | flora |
| ecoregions | Ecoregions | flora |
| trees | Famous trees | flora |
| fact-forest_pct | Forest cover | flora |
| coastal-forests | Mangroves and kelp forests | flora |
| fact-national_plant | National flower or tree | flora |
| calendar | Nature’s calendar | flora |
| plants | Plants of the world | flora |
| greenness | The breathing planet | flora |
| vegetation | Vegetation zones (biomes) | flora |
| crops | Where our food first grew | flora |
| fact-airports | Airports | fun |
| fact-height_male_cm | Average height of men | fun |
| fact-height_female_cm | Average height of women | fun |
| compare | Compare two filters | fun |
| fact-driving_side | Driving side | fun |
| fact-womens_world_cup_titles | FIFA Women's World Cup titles | fun |
| fact-world_cup_titles | FIFA World Cup titles (men's) | fun |
| flags | Flags on the map | fun |
| fact-space_agency | Has a space agency | fun |
| fact-space_launch_site | Has a space launch site | fun |
| fact-mains_frequency | Mains frequency | fun |
| fact-mains_voltage | Mains voltage | fun |
| travel | My travel map | fun |
| fact-olympic_golds | Olympic gold medals (all-time) | fun |
| fact-olympic_medals | Olympic medals (all-time) | fun |
| fact-paper_size | Paper size | fun |
| plug-types | Plug types | fun |
| fact-railways_km | Railway network | fun |
| fact-speed_unit | Road speed unit | fun |
| fact-calling_zone | Telephone numbering zone | fun |
| master-world | Your world | fun |
| elevation | Elevation and ocean depth | imagery |
| satellite | Satellite (Blue Marble) | imagery |
| gibs | Satellite: yesterday (NASA) | imagery |
| relief | Shaded relief | imagery |
| daynight | Day and night (live) | live |
| quakes | Earthquakes (live) | live |
| iss | Space Station (live) | live |
| weather | Weather now (live) | live |
| fact-agricultural_land_pct | Agricultural land | nature |
| fact-coastline_km | Coastline | nature |
| fact-highest_point_m | Highest point | nature |
| landforms | Landforms | nature |
| fact-lowest_point_m | Lowest point | nature |
| fact-mean_elevation_m | Mean elevation | nature |
| rivers | Rivers and lakes | nature |
| fact-obesity_pct | Adult obesity | people |
| fact-alcohol_litres | Alcohol consumption | people |
| citylights | City lights | people |
| fact-fertility_rate | Fertility rate | people |
| fact-hdi | Human Development Index | people |
| fact-internet_users_pct | Internet users | people |
| fact-life_expectancy | Life expectancy at birth | people |
| fact-happiness | Life satisfaction (happiness) | people |
| fact-literacy_pct | Literacy rate | people |
| fact-median_age | Median age | people |
| fact-mobile_per_100 | Mobile phone subscriptions | people |
| fact-population | Population | people |
| fact-pop_density | Population density | people |
| popdensity | Population intensity | people |
| fact-tobacco_pct | Tobacco use | people |
| fact-urban_pct | Urban population | people |
| organizations | Alliances and organisations | political |
| fact-area_km2 | Area | political |
| fact-compulsory_voting | Compulsory voting | political |
| fact-daylight_saving | Daylight saving time | political |
| fact-federal | Federal state | political |
| fact-independence_from | Independence from | political |
| fact-landlocked | Landlocked | political |
| fact-military_spending_pct | Military spending | political |
| fact-monarchy | Monarchy | political |
| fact-nuclear_weapons | Nuclear weapons | political |
| fact-neighbours_count | Number of land neighbours | political |
| political | Political map | political |
| fact-subregion | Region (UN geoscheme) | political |
| fact-independent | Sovereign state | political |
| fact-government_type | System of government | political |
| fact-dependency_of | Territory of | political |
| timezones | Time zones | political |
| fact-un_member | UN member | political |
| fact-voting_age | Voting age | political |
| fact-independence_year | Year of independence | political |

## Constellations

A view’s `"sky": {"target": "Ori"}` looks at one; `"focus": "Ori"` draws it alone.

| id | name | Latin |
| --- | --- | --- |
| And | Andromeda (Andrómeda) | Andromeda |
| Ant | Antlia (Máquina Neumática) | Antlia |
| Aps | Apus (Ave del Paraíso) | Apus |
| Aql | Aquila (Águila) | Aquila |
| Aqr | Aquarius (Acuario) | Aquarius |
| Ara | Ara (Altar) | Ara |
| Ari | Aries (Aries) | Aries |
| Aur | Auriga (Cochero) | Auriga |
| Boo | Boötes (Boyero) | Boötes |
| Cae | Caelum (Cincel) | Caelum |
| Cam | Camelopardalis (Jirafa) | Camelopardalis |
| Cap | Capricornus (Capricornio) | Capricornus |
| Car | Carina (Quilla) | Carina |
| Cas | Cassiopeia (Casiopea) | Cassiopeia |
| Cen | Centaurus (Centauro) | Centaurus |
| Cep | Cepheus (Cefeo) | Cepheus |
| Cet | Cetus (Ballena) | Cetus |
| Cha | Chamaeleon (Camaleón) | Chamaeleon |
| Cir | Circinus (Compás) | Circinus |
| CMa | Canis Major (Can Mayor) | Canis Major |
| CMi | Canis Minor (Can Menor) | Canis Minor |
| Cnc | Cancer (Cáncer) | Cancer |
| Col | Columba (Paloma) | Columba |
| Com | Coma Berenices (Cabellera de Berenice) | Coma Berenices |
| CrA | Corona Australis (Corona Austral) | Corona Australis |
| CrB | Corona Borealis (Corona Boreal) | Corona Borealis |
| Crt | Crater (Copa) | Crater |
| Cru | Crux (Cruz del Sur) | Crux |
| Crv | Corvus (Cuervo) | Corvus |
| CVn | Canes Venatici (Perros de Caza) | Canes Venatici |
| Cyg | Cygnus (Cisne) | Cygnus |
| Del | Delphinus (Delfín) | Delphinus |
| Dor | Dorado (Pez Dorado) | Dorado |
| Dra | Draco (Dragón) | Draco |
| Equ | Equuleus (Caballito) | Equuleus |
| Eri | Eridanus (Erídano) | Eridanus |
| For | Fornax (Horno) | Fornax |
| Gem | Gemini (Géminis) | Gemini |
| Gru | Grus (Grulla) | Grus |
| Her | Hercules (Hércules) | Hercules |
| Hor | Horologium (Reloj) | Horologium |
| Hya | Hydra (Hidra) | Hydra |
| Hyi | Hydrus (Hidra Macho) | Hydrus |
| Ind | Indus (Indio) | Indus |
| Lac | Lacerta (Lagarto) | Lacerta |
| Leo | Leo (Leo) | Leo |
| Lep | Lepus (Liebre) | Lepus |
| Lib | Libra (Libra) | Libra |
| LMi | Leo Minor (León Menor) | Leo Minor |
| Lup | Lupus (Lobo) | Lupus |
| Lyn | Lynx (Lince) | Lynx |
| Lyr | Lyra (Lira) | Lyra |
| Men | Mensa (Mesa) | Mensa |
| Mic | Microscopium (Microscopio) | Microscopium |
| Mon | Monoceros (Unicornio) | Monoceros |
| Mus | Musca (Mosca) | Musca |
| Nor | Norma (Escuadra) | Norma |
| Oct | Octans (Octante) | Octans |
| Oph | Ophiuchus (Ofiuco) | Ophiuchus |
| Ori | Orion (Orión) | Orion |
| Pav | Pavo (Pavo) | Pavo |
| Peg | Pegasus (Pegaso) | Pegasus |
| Per | Perseus (Perseo) | Perseus |
| Phe | Phoenix (Fénix) | Phoenix |
| Pic | Pictor (Caballete del Pintor) | Pictor |
| PsA | Piscis Austrinus (Pez Austral) | Piscis Austrinus |
| Psc | Pisces (Piscis) | Pisces |
| Pup | Puppis (Popa) | Puppis |
| Pyx | Pyxis (Brújula) | Pyxis |
| Ret | Reticulum (Retículo) | Reticulum |
| Scl | Sculptor (Escultor) | Sculptor |
| Sco | Scorpius (Escorpio) | Scorpius |
| Sct | Scutum (Escudo) | Scutum |
| Ser | Serpens (Serpiente) | Serpens |
| Sex | Sextans (Sextante) | Sextans |
| Sge | Sagitta (Flecha) | Sagitta |
| Sgr | Sagittarius (Sagitario) | Sagittarius |
| Tau | Taurus (Tauro) | Taurus |
| Tel | Telescopium (Telescopio) | Telescopium |
| TrA | Triangulum Australe (Triángulo Austral) | Triangulum Australe |
| Tri | Triangulum (Triángulo) | Triangulum |
| Tuc | Tucana (Tucán) | Tucana |
| UMa | Ursa Major (Osa Mayor) | Ursa Major |
| UMi | Ursa Minor (Osa Menor) | Ursa Minor |
| Vel | Vela (Vela) | Vela |
| Vir | Virgo (Virgo) | Virgo |
| Vol | Volans (Pez Volador) | Volans |
| Vul | Vulpecula (Zorra) | Vulpecula |

## Named stars

A view’s `"sky": {"star": "Sirius"}` (by name, as here) or `{"target": "32349"}` (by Hipparcos number).

| name | HIP | designation | constellation | magnitude |
| --- | ---: | --- | --- | ---: |
| Sirius | 32349 | α | CMa | -1.44 |
| Canopus | 30438 | α | Car | -0.62 |
| Arcturus | 69673 | α | Boo | -0.05 |
| Alpha Centauri | 71683 | α1 | Cen | -0.01 |
| Vega | 91262 | α | Lyr | 0.03 |
| Capella | 24608 | α | Aur | 0.08 |
| Rigel | 24436 | β | Ori | 0.18 |
| Procyon | 37279 | α | CMi | 0.4 |
| Achernar | 7588 | α | Eri | 0.45 |
| Betelgeuse | 27989 | α | Ori | 0.45 |
| Hadar | 68702 | β | Cen | 0.61 |
| Altair | 97649 | α | Aql | 0.76 |
| Acrux | 60718 | α1 | Cru | 0.77 |
| Aldebaran | 21421 | α | Tau | 0.87 |
| Spica | 65474 | α | Vir | 0.98 |
| Antares | 80763 | α | Sco | 1.06 |
| Pollux | 37826 | β | Gem | 1.16 |
| Fomalhaut | 113368 | α | PsA | 1.17 |
| Mimosa | 62434 | β | Cru | 1.25 |
| Deneb | 102098 | α | Cyg | 1.25 |
| Toliman | 71681 | α2 | Cen | 1.35 |
| Regulus | 49669 | α | Leo | 1.36 |
| Adhara | 33579 | ε | CMa | 1.5 |
| Castor | 36850 | α | Gem | 1.58 |
| Gacrux | 61084 | γ | Cru | 1.59 |
| Shaula | 85927 | λ | Sco | 1.62 |
| Bellatrix | 25336 | γ | Ori | 1.64 |
| Elnath | 25428 | β | Tau | 1.65 |
| Miaplacidus | 45238 | β | Car | 1.67 |
| Alnilam | 26311 | ε | Ori | 1.69 |
| Alnair | 109268 | α | Gru | 1.73 |
| Alnitak | 26727 | ζ | Ori | 1.74 |
| Gamma Velorum | 39953 | γ2 | Vel | 1.75 |
| Alioth | 62956 | ε | UMa | 1.76 |
| Mirfak | 15863 | α | Per | 1.79 |
| Kaus Australis | 90185 | ε | Sgr | 1.79 |
| Dubhe | 54061 | α | UMa | 1.81 |
| Wezen | 34444 | δ | CMa | 1.83 |
| Alkaid | 67301 | η | UMa | 1.85 |
| Avior | 41037 | ε | Car | 1.86 |
| Sargas | 86228 | θ | Sco | 1.86 |
| Menkalinan | 28360 | β | Aur | 1.9 |
| Atria | 82273 | α | TrA | 1.91 |
| Alhena | 31681 | γ | Gem | 1.93 |
| Alsephina | 42913 | δ | Vel | 1.93 |
| Peacock | 100751 | α | Pav | 1.94 |
| Polaris | 11767 | α | UMi | 1.97 |
| Mirzam | 30324 | β | CMa | 1.98 |
| Alphard | 46390 | α | Hya | 1.99 |
| Hamal | 9884 | α | Ari | 2.01 |
| Algieba | 50583 | γ1 | Leo | 2.01 |
| Diphda | 3419 | β | Cet | 2.04 |
| Nunki | 92855 | σ | Sgr | 2.05 |
| Menkent | 68933 | θ | Cen | 2.06 |
| Alpheratz | 677 | α | And | 2.07 |
| Mirach | 5447 | β | And | 2.07 |
| Saiph | 27366 | κ | Ori | 2.07 |
| Kochab | 72607 | β | UMi | 2.07 |
| Tiaki | 112122 | β | Gru | 2.07 |
| Rasalhague | 86032 | α | Oph | 2.08 |
| Algol | 14576 | β | Per | 2.09 |
| Almach | 9640 | γ1 | And | 2.1 |
| Denebola | 57632 | β | Leo | 2.14 |
| Navi | 4427 | γ | Cas | 2.15 |
| Muhlifain | 61932 | γ | Cen | 2.2 |
| Naos | 39429 | ζ | Pup | 2.21 |
| Aspidiske | 45556 | ι | Car | 2.21 |
| Alphecca | 76267 | α | CrB | 2.22 |
| Suhail | 44816 | λ | Vel | 2.23 |
| Mizar | 65378 | ζ | UMa | 2.23 |
| Sadr | 100453 | γ | Cyg | 2.23 |
| Shedar | 3179 | α | Cas | 2.24 |
| Eltanin | 87833 | γ | Dra | 2.24 |
| Mintaka | 25930 | δ | Ori | 2.25 |
| Caph | 746 | β | Cas | 2.28 |
| Dschubba | 78401 | δ | Sco | 2.29 |
| Larawag | 82396 | ε | Sco | 2.29 |
| Men | 71860 | α | Lup | 2.3 |
| Merak | 53910 | β | UMa | 2.34 |
| Izar | 72105 | ε | Boo | 2.35 |
| Enif | 107315 | ε | Peg | 2.38 |
| Mula | 86670 | κ | Sco | 2.39 |
| Ankaa | 2081 | α | Phe | 2.4 |
| Phecda | 58001 | γ | UMa | 2.41 |
| Sabik | 84012 | η | Oph | 2.43 |
| Scheat | 113881 | β | Peg | 2.44 |
| Aludra | 35904 | η | CMa | 2.45 |
| Alderamin | 105199 | α | Cep | 2.45 |
| Markeb | 45941 | κ | Vel | 2.47 |
| Aljanah | 102488 | ε | Cyg | 2.48 |
| Markab | 113963 | α | Peg | 2.49 |
| Menkar | 14135 | α | Cet | 2.54 |
| Saik | 81377 | ζ | Oph | 2.54 |
| Alnair | 68002 | ζ | Cen | 2.55 |
| Zosma | 54872 | δ | Leo | 2.56 |
| Acrab | 78820 | β1 | Sco | 2.56 |
| Arneb | 25985 | α | Lep | 2.58 |
| Gienah | 59803 | γ | Crv | 2.58 |
| Ascella | 93506 | ζ | Sgr | 2.6 |
| Zubeneschamali | 74785 | β | Lib | 2.61 |
| Unukalhai | 77070 | α | Ser | 2.63 |
| Sheratan | 8903 | β | Ari | 2.64 |
| Phact | 26634 | α | Col | 2.65 |
| Mahasim | 28380 | θ | Aur | 2.65 |
| Kraz | 61359 | β | Crv | 2.65 |
| Ruchbah | 6686 | δ | Cas | 2.66 |
| Muphrid | 67927 | η | Boo | 2.68 |
| KeKouan | 73273 | β | Lup | 2.68 |
| Hassaleh | 23015 | ι | Aur | 2.69 |
| Lesath | 85696 | υ | Sco | 2.7 |
| Kaus Media | 89931 | δ | Sgr | 2.72 |
| Tarazed | 97278 | γ | Aql | 2.72 |
| Yed Prior | 79593 | δ | Oph | 2.73 |
| Athebyne | 80331 | η | Dra | 2.73 |
| Porrima | 61941 | γ | Vir | 2.74 |
| Hatysa | 26241 | ι | Ori | 2.75 |
| Zubenelgenubi | 72622 | α2 | Lib | 2.75 |
| Cebalrai | 86742 | β | Oph | 2.76 |
| Cursa | 23875 | β | Eri | 2.78 |
| Kornephoros | 80816 | β | Her | 2.78 |
| Rasalgethi | 84345 | α1 | Her | 2.78 |
| Imai | 59747 | δ | Cru | 2.79 |
| Rastaban | 85670 | β | Dra | 2.79 |
| Nihal | 25606 | β | Lep | 2.81 |
| Rutilicus | 81693 | ζ | Her | 2.81 |
| Paikauhale | 81266 | τ | Sco | 2.82 |
| Kaus Borealis | 90496 | λ | Sgr | 2.82 |
| Algenib | 1067 | γ | Peg | 2.83 |
| Tureis | 39757 | ρ | Pup | 2.83 |
| Atik | 18246 | ζ | Per | 2.84 |
| Choo | 85792 | α | Ara | 2.84 |
| Alcyone | 17702 | η | Tau | 2.85 |
| Vindemiatrix | 63608 | ε | Vir | 2.85 |
| Deneb Algedi | 107556 | δ | Cap | 2.85 |
| Fawaris | 97165 | δ | Cyg | 2.86 |
| Tejat | 30343 | μ | Gem | 2.87 |
| Acamar | 13847 | θ1 | Eri | 2.88 |
| Albaldah | 94141 | π | Sgr | 2.88 |
| Gomeisa | 36188 | β | CMi | 2.89 |
| Cor Caroli | 63125 | α2 | CVn | 2.89 |
| Fang | 78265 | π | Sco | 2.89 |
| Alniyat | 80112 | σ | Sco | 2.9 |
| Sadalsuud | 106278 | β | Aqr | 2.9 |
| Matar | 112158 | η | Peg | 2.93 |
| Algorab | 60965 | δ | Crv | 2.94 |
| Sadalmelik | 109074 | α | Aqr | 2.95 |
| Zaurak | 18543 | γ | Eri | 2.97 |
| Tianguan | 26451 | ζ | Tau | 2.97 |
| Algenubi | 47908 | ε | Leo | 2.97 |
| Alnasl | 88635 | γ2 | Sgr | 2.98 |
| Girtab | 87073 | ι1 | Sco | 2.99 |
| Okab | 93747 | ζ | Aql | 2.99 |
| Mizan | 10064 | β | Tri | 3 |
| Pherkad | 75097 | γ | UMi | 3 |
| Xamidimura | 82514 | μ1 | Sco | 3 |
| Aldhanab | 108085 | γ | Gru | 3 |
| Furud | 30122 | ζ | CMa | 3.02 |
| Al Zara | 33977 | ο2 | CMa | 3.02 |
| Minkar | 59316 | ε | Crv | 3.02 |
| Almaaz | 23416 | ε | Aur | 3.03 |
| Seginus | 71075 | γ | Boo | 3.04 |
| Albireo | 95947 | β1 | Cyg | 3.05 |
| Dabih | 100345 | β | Cap | 3.05 |
| Mebsuta | 32246 | ε | Gem | 3.06 |
| Tania Australis | 50801 | μ | UMa | 3.06 |
| Altais | 94376 | δ | Dra | 3.07 |
| Hamalwarid | 89642 | η | Sgr | 3.1 |
| Persian | 101772 | α | Ind | 3.11 |
| Wazn | 27628 | β | Col | 3.12 |
| Talitha | 44127 | ι | UMa | 3.12 |
| Sarin | 84379 | δ | Her | 3.12 |
| Ke Kwan | 73334 | κ | Cen | 3.13 |
| Aldhibah | 83895 | ζ | Dra | 3.17 |
| Namalsadirah | 92041 | φ | Sgr | 3.17 |
| Haedus | 23767 | η | Aur | 3.18 |
| Tabit | 22449 | π3 | Ori | 3.19 |
| Fuyue | 87261 | G | Sco | 3.19 |
| Errai | 116727 | γ | Cep | 3.21 |
| Yed Posterior | 79882 | ε | Oph | 3.23 |
| Alfirk | 106032 | β | Cep | 3.23 |
| Brachium | 73714 | σ | Lib | 3.25 |
| Sulafat | 93194 | γ | Lyr | 3.25 |
| Garafsa | 84970 | θ | Oph | 3.27 |
| Skat | 113136 | δ | Aqr | 3.27 |
| Edasich | 75458 | ι | Dra | 3.29 |
| Propus | 29655 | η | Gem | 3.31 |
| Gorgonea Tertia | 14354 | ρ | Per | 3.32 |
| Megrez | 59774 | δ | UMa | 3.32 |
| Sinistra | 88048 | ν | Oph | 3.32 |
| Chertan | 54879 | θ | Leo | 3.33 |
| Azmidi | 38170 | ξ | Pup | 3.34 |
| Segin | 8886 | ε | Cas | 3.35 |
| Saif al Jabbar | 25281 | η | Ori | 3.35 |
| Alzirr | 32362 | ξ | Gem | 3.35 |
| Muscida | 41704 | ο | UMa | 3.35 |
| Almizan | 95501 | δ | Aql | 3.36 |
| Ashlesha | 43109 | ε | Hya | 3.38 |
| Heze | 66249 | ζ | Vir | 3.38 |
| Meissa | 26207 | λ | Ori | 3.39 |
| Minelauva | 63090 | δ | Vir | 3.39 |
| Chamukuy | 20894 | θ2 | Tau | 3.4 |
| Kabalfird | 102422 | η | Cep | 3.41 |
| Homam | 112029 | ζ | Peg | 3.41 |
| Mothallah | 8796 | α | Tri | 3.42 |
| Adhafera | 50335 | ζ | Leo | 3.43 |
| Al Thalimain Prior | 93805 | λ | Aql | 3.43 |
| Tania Borealis | 50372 | λ | UMa | 3.45 |
| Achird | 3821 | η | Cas | 3.46 |
| Dheneb | 5364 | η | Cet | 3.46 |
| Thiba | 74666 | δ | Boo | 3.46 |
| Kaffaljidhma | 12706 | γ | Cet | 3.47 |
| Al Jabhah | 49583 | η | Leo | 3.48 |
| Unurgunite | 33856 | σ | CMa | 3.49 |
| Alula Borealis | 55219 | ν | UMa | 3.49 |
| Nekkar | 73555 | β | Boo | 3.49 |
| Wasat | 35550 | δ | Gem | 3.5 |
| Sadalbari | 112748 | μ | Peg | 3.51 |
| Rana | 17378 | δ | Eri | 3.52 |
| Subra | 47508 | ο | Leo | 3.52 |
| Sheliak | 92420 | β | Lyr | 3.52 |
| Biham | 109427 | θ | Peg | 3.52 |
| Ain | 20889 | ε | Tau | 3.53 |
| Tarf | 40526 | β | Cnc | 3.53 |
| Beemim | 20042 | υ4 | Eri | 3.55 |
| Alahakan | 89937 | χ | Dra | 3.55 |
| Deneb Kaitos Shemali | 1562 | ι | Cet | 3.56 |
| Labr | 55282 | δ | Crt | 3.56 |
| Pipirima | 82545 | μ2 | Sco | 3.56 |
| Alkaphrah | 44471 | κ | UMa | 3.57 |
| Algedi | 100064 | α2 | Cap | 3.58 |
| Nembus | 7607 | 51 | And | 3.59 |
| Kursi al Jabbar | 27072 | γ | Lep | 3.59 |
| Zavijava | 57757 | β | Vir | 3.59 |
| Ginan | 60260 | ε | Cru | 3.59 |
| Al Naymat | 6537 | θ | Cet | 3.6 |
| Bharani | 13209 | c | Ari | 3.61 |
| Alpherg | 7097 | η | Psc | 3.62 |
| Atlas | 17847 | 27 | Tau | 3.62 |
| Grafias | 82729 | ζ2 | Sco | 3.62 |
| Rotanev | 101769 | β | Del | 3.64 |
| Prima Hyadum | 20205 | γ | Tau | 3.65 |
| Nasak Shamiya | 77233 | β | Ser | 3.65 |
| Sadaltager | 110960 | ζ1 | Aqr | 3.65 |
| Nusakan | 75695 | β | CrB | 3.66 |
| Thuban | 68756 | α | Dra | 3.67 |
| Fulu | 2920 | ζ | Cas | 3.69 |
| Saclateni | 23453 | ζ | Aur | 3.69 |
| Taiyangshou | 57399 | χ | UMa | 3.69 |
| Nashira | 106985 | γ | Cap | 3.69 |
| Angetenar | 15474 | τ4 | Eri | 3.7 |
| Alshain | 98036 | β | Aql | 3.71 |
| Ran | 16537 | ε | Eri | 3.72 |
| Electra | 17499 | 17 | Tau | 3.72 |
| Grumium | 87585 | ξ | Dra | 3.73 |
| Hydor | 112961 | λ | Aqr | 3.73 |
| Baten Kaitos | 8645 | ζ | Cet | 3.74 |
| Muliphen | 87108 | γ | Oph | 3.75 |
| Arsh al Jauzah | 27654 | δ | Lep | 3.76 |
| Manubrij | 93683 | ο | Sgr | 3.76 |
| Miram | 13268 | η | Per | 3.77 |
| Secunda Hyadum | 20455 | δ | Tau | 3.77 |
| Sualocin | 101958 | α | Del | 3.77 |
| Yen | 105881 | ζ | Cap | 3.77 |
| Propus | 36046 | ι | Gem | 3.78 |
| Albali | 102618 | ε | Aqr | 3.78 |
| Misam | 14668 | κ | Per | 3.79 |
| Praecipua | 53229 | 46 | LMi | 3.79 |
| Alula Australis | 55203 | ξ | UMa | 3.79 |
| Dalim | 14879 | α | For | 3.8 |
| Markab | 37229 | κ1 | Pup | 3.8 |
| Nasak Yamani | 76276 | δ | Ser | 3.8 |
| Fawaris | 94779 | κ | Cyg | 3.8 |
| Theemin | 21393 | υ2 | Eri | 3.81 |
| Alrescha | 9487 | α | Psc | 3.82 |
| Giausar | 56211 | λ | Dra | 3.82 |
| Marfik | 80883 | λ | Oph | 3.82 |
| Atik | 17448 | ο | Per | 3.84 |
| Polis | 89341 | μ | Sgr | 3.84 |
| Tyl | 97433 | ε | Dra | 3.84 |
| Sceptrum | 21594 | l | Eri | 3.86 |
| Sadachbia | 110395 | γ | Aqr | 3.86 |
| Maia | 17573 | 20 | Tau | 3.87 |
| Rijl al Awwa | 71957 | μ | Vir | 3.87 |
| Iklil | 78104 | ρ | Sco | 3.87 |
| Tarazed | 97804 | η | Aql | 3.87 |
| Mesarthim | 8832 | γ1 | Ari | 3.88 |
| Rasalas | 48455 | μ | Leo | 3.88 |
| Azha | 13701 | η | Eri | 3.89 |
| Udra | 33152 | ο1 | CMa | 3.89 |
| Zaniah | 60129 | η | Vir | 3.89 |
| Ukdah | 47431 | ι | Hya | 3.9 |
| Zubenelhakrabi | 76333 | γ | Lib | 3.91 |
| Kitalpha | 104987 | α | Equ | 3.92 |
| Jabhat Acrabi | 78933 | ω1 | Sco | 3.93 |
| Wurren | 5348 | ζ | Phe | 3.94 |
| Asellus Australis | 42911 | δ | Cnc | 3.94 |
| Nembus | 19343 | c | Per | 3.96 |
| Arkab Prior | 95241 | β1 | Sgr | 3.96 |
| Rukbat | 95347 | α | Sgr | 3.96 |
| Beemim | 20535 | undefined3 | Eri | 3.97 |
| Sadalnazi | 112440 | λ | Peg | 3.97 |
| Menkib | 18614 | ξ | Per | 3.98 |
| Alcor | 65477 | g | UMa | 3.99 |
| Jabbah | 79374 | ν | Sco | 4 |
| Mekbuda | 34088 | ζ | Gem | 4.01 |
| Alchiba | 59199 | α | Crv | 4.02 |
| Deneb al Okab Borealis | 93244 | ε | Aql | 4.02 |
| Zubanah | 43103 | ι | Cnc | 4.03 |
| Aldulfin | 101421 | ε | Del | 4.03 |
| Beid | 19587 | ο1 | Eri | 4.04 |
| Asellus Primus | 70497 | θ | Boo | 4.04 |
| Syrma | 69701 | ι | Vir | 4.07 |
| Alkes | 53740 | α | Crt | 4.08 |
| Gudja | 77450 | κ | Ser | 4.09 |
| Titawin | 7513 | υ | And | 4.1 |
| Muliphein | 34045 | γ | CMa | 4.11 |
| Zhang | 48356 | υ1 | Hya | 4.11 |
| Meridiana | 94114 | α | CrA | 4.11 |
| Nucatai | 30883 | ν | Gem | 4.13 |
| Wei | 102485 | ψ | Cap | 4.13 |
| Merope | 17608 | 23 | Tau | 4.14 |
| Minazal | 42313 | δ | Hya | 4.14 |
| Propus | 28734 | 1 | Gem | 4.16 |
| Grafias | 78727 |  |  | 4.16 |
| Ancha | 110003 | θ | Aqr | 4.17 |
| Kang | 69427 | κ | Vir | 4.18 |
| Xuange | 69732 | λ | Boo | 4.18 |
| Suudalnujum | 112447 | ξ | Peg | 4.2 |
| Circitores | 82080 | ε | UMi | 4.21 |
| Al Kidr | 101093 | θ | Cep | 4.21 |
| Aldhiba | 89908 | φ | Dra | 4.22 |
| The Garnet Star | 107259 | μ | Cep | 4.23 |
| Chara | 61317 | β | CVn | 4.24 |
| Alsciaukat | 41075 | 31 | Lyn | 4.25 |
| Castula | 107418 | ν | Cep | 4.25 |
| Torcular | 8198 | ο | Psc | 4.26 |
| Acubens | 44066 | α | Cnc | 4.26 |
| Kurhah | 108917 | ξ | Cep | 4.26 |
| Arkab Posterior | 95294 | β2 | Sgr | 4.27 |
| Al Salib | 102532 | γ2 | Del | 4.27 |
| Akfa Farkadain | 77055 | ζ | UMi | 4.29 |
| Fum al Hui | 111188 | β | PsA | 4.29 |
| Taygeta | 17531 | q | Tau | 4.3 |
| Prima Giedi | 100027 | α1 | Cap | 4.3 |
| Alkalurops | 75411 | μ1 | Boo | 4.31 |
| The Ruby Star | 25945 | 119 | Tau | 4.32 |
| Alterf | 46750 | λ | Leo | 4.32 |
| Diadem | 64241 | α | Com | 4.32 |
| Guniibuu | 84405 | A | Oph | 4.33 |
| Marfak | 5542 | θ | Cas | 4.34 |
| Nasr Alwaki | 91971 | ζ1 | Lyr | 4.34 |
| Botein | 14838 | δ | Ari | 4.35 |
| Al Taj | 22509 | π2 | Ori | 4.35 |
| Al Dafirah | 60742 | γ | Com | 4.35 |
| Yildun | 85822 | δ | UMi | 4.35 |
| Al Kaff al Jidhmah | 10324 | ξ1 | Cet | 4.36 |
| Al Thalimain Posterior | 96468 | ι | Aql | 4.36 |
| Apami-Atsa | 64238 | θ | Vir | 4.38 |
| Al Aghnam | 99255 | κ | Cep | 4.38 |
| Heka | 26176 | φ1 | Ori | 4.39 |
| Aggia | 84893 | ξ | Oph | 4.39 |
| Sham | 96757 | α | Sge | 4.39 |
| Bidelman's Helium Variable Star | 70300 | a | Cen | 4.41 |
| Maasym | 85693 | λ | Her | 4.41 |
| Alkarab | 115623 | υ | Peg | 4.42 |
| Keid | 19849 | ο2 | Eri | 4.43 |
| Aladfar | 94481 | η | Lyr | 4.43 |
| Terebellum | 98688 | c | Sgr | 4.43 |
| Al Ukud | 102281 | δ | Del | 4.43 |
| Kuton | 3786 | δ | Psc | 4.44 |
| Anser | 95771 | α | Vul | 4.44 |
| Minchir | 42402 | σ | Hya | 4.45 |
| Alhaud | 44901 | f | UMa | 4.46 |
| Al Sharasif | 54682 | β | Crt | 4.46 |
| Al Minlear al Asad | 46146 | κ | Leo | 4.47 |
| Fumalsamakah | 113889 | β | Psc | 4.48 |
| Beemim | 21248 | υ1 | Eri | 4.49 |
| Albulaan | 104459 | ν | Aqr | 4.5 |
| Kastra | 106723 | ε | Cap | 4.51 |
| Lilii Borea | 13061 | 39 | Ari | 4.52 |
| Khambaliya | 69974 | λ | Vir | 4.52 |
| Aulad Alnathlat | 73745 | ψ | Boo | 4.52 |
| Asellus Tertius | 69483 | κ2 | Boo | 4.53 |
| Terebellum | 98162 | b1 | Sgr | 4.54 |
| Zubrah | 54951 | 72 | Leo | 4.56 |
| Cujam | 80463 | ω | Her | 4.57 |
| Dziban | 86614 | ψ | Dra | 4.57 |
| Mizan Batil | 26237 | c | Ori | 4.58 |
| Salm | 115250 | τ | Peg | 4.58 |
| Museida | 42527 | π2 | UMa | 4.59 |
| Ukdah | 46509 | τ1 | Hya | 4.59 |
| Tais | 95081 | π | Dra | 4.6 |
| Gorgonea Quarta | 14817 | ω | Per | 4.61 |
| Castula | 4422 | υ2 | Cas | 4.62 |
| Thabit | 25923 | υ | Ori | 4.62 |
| Alava | 88175 | ζ | Ser | 4.62 |
| Alya | 92946 | θ1 | Ser | 4.62 |
| Markeb | 45448 | k | Vel | 4.63 |
| Asellus Borealis | 42806 | γ | Cnc | 4.66 |
| Nash | 88567 |  | Sgr | 4.66 |
| Tegmine | 40167 | ζ1 | Cnc | 4.67 |
| Double Double | 91919 | ε1 | Lyr | 4.67 |
| Alsafi | 96100 | σ | Dra | 4.67 |
| Gorgonea Secunda | 13879 | π | Per | 4.68 |
| Bunda | 106786 | ξ | Aqr | 4.68 |
| Azelfafage | 107136 | π1 | Cyg | 4.69 |
| Terebellum | 98066 | ω | Sgr | 4.7 |
| Menkar | 13954 | λ | Cet | 4.71 |
| Al Kumm | 22667 | ο1 | Ori | 4.71 |
| Libertas | 97938 | ξ | Aql | 4.71 |
| Albulan | 103045 | μ | Aqr | 4.73 |
| Sadalmulk | 108874 | ο | Aqr | 4.74 |
| Asellus Secundus | 69713 | ι | Boo | 4.75 |
| Angetenar | 13288 | τ2 | Eri | 4.76 |
| Alnitham | 3455 | φ1 | Cet | 4.77 |
| Al Dhih | 86201 | ω | Dra | 4.77 |
| Revenant of the Swan | 100044 | P | Cyg | 4.77 |
| Alshat | 100310 | ν | Cap | 4.77 |
| Vanant | 87294 | ι2 | Sco | 4.78 |
| Zibal | 15197 | ζ | Eri | 4.8 |
| Kursi al Jauzah | 23364 | ψ | Eri | 4.8 |
| Seat | 110672 | π | Aqr | 4.8 |
| Sadalmatar | 112051 | ο | Peg | 4.8 |
| Elgafar | 70755 | φ | Vir | 4.81 |
| Alhiba | 24340 | μ | Aur | 4.82 |
| Fafnir | 90344 | 42 | Dra | 4.82 |
| Athafi | 92782 | υ | Dra | 4.82 |
| Arm | 104019 | η | Cap | 4.82 |
| Terebellum | 98353 | A | Sgr | 4.84 |
| Kuma | 85829 | ν2 | Dra | 4.86 |
| Ainalrami | 92761 | ν1 | Sgr | 4.86 |
| Al Kiladah | 94643 | ψ | Sgr | 4.86 |
| Fum al Faras | 109068 | ν | Peg | 4.86 |
| Adhil | 6411 | ξ | And | 4.87 |
| Sadr al Kaitos | 11345 | ρ | Cet | 4.88 |
| Jishui | 37265 | ο | Gem | 4.89 |
| Kuma | 85819 | ν1 | Dra | 4.89 |
| Zuben Elakribi | 73473 | δ | Lib | 4.91 |
| Alrakis | 83608 | μ | Dra | 4.91 |
| Dolones | 30520 | ψ1 | Aur | 4.92 |
| Polaris Galacticus Borealis | 62763 | 31 | Com | 4.93 |
| Felis | 48615 |  |  | 4.94 |
| Ruchba | 101138 | ω1 | Cyg | 4.94 |
| Anwa Farkadain | 79822 | η | UMi | 4.95 |
| Alkalbain | 20250 | φ | Tau | 4.97 |
| Trapezium | 26220 | θ1 | Ori | 4.98 |
| Elkurud | 29034 | θ | Col | 5 |
| Isis | 33345 | μ | CMa | 5 |
| Marsic | 79043 | κ | Her | 5 |
| Pherkad Minor | 74793 | 11 | UMi | 5.02 |
| Chalawan | 53721 | 47 | UMa | 5.03 |
| Situla | 111710 | κ | Aqr | 5.04 |
| Pleione | 17851 | 28 | Tau | 5.05 |
| Al Sharasif | 47452 | κ | Hya | 5.07 |
| Adfar Aldib | 85805 | f | Dra | 5.07 |
| Okul | 100881 | π | Cap | 5.08 |
| Al Athfar | 90191 | μ | Lyr | 5.11 |
| Cervantes | 86796 | μ | Ara | 5.12 |
| Becklin's Star | 26221 | θ1 | Ori | 5.13 |
| Zubenelgenubi | 72603 | α1 | Lib | 5.15 |
| Nahn | 44946 | ξ | Cnc | 5.16 |
| Marfak | 5336 | μ | Cas | 5.17 |
| Manica | 22833 | g | Ori | 5.18 |
| Zuben Hakrabi | 73945 | ν | Lib | 5.19 |
| Revati | 5737 | ζ | Psc | 5.21 |
| Veritate | 116076 | 14 | And | 5.22 |
| Taiyi | 63076 | 8 | Dra | 5.23 |
| Ceginus | 76534 | φ | Boo | 5.25 |
| Al Butain | 13165 | π | Ari | 5.26 |
| Thail | 6999 | A | And | 5.27 |
| Barani | 12489 | 33 | Ari | 5.3 |
| Intercrus | 46471 | 41 | Lyn | 5.4 |
| La Superba | 62223 |  | CVn | 5.42 |
| Tianyi | 62423 | 7 | Dra | 5.43 |
| Ruchba | 101243 | ω2 | Cyg | 5.44 |
| Celaeno | 17489 | 16 | Tau | 5.45 |
| Polaris Australis | 104382 | σ | Oct | 5.45 |
| Al Kalb al Rai | 111056 | ρ | Cep | 5.45 |
| Helvetios | 113357 | 51 | Peg | 5.45 |
| Kissin | 61071 | 21 | Com | 5.47 |
| Musica | 103527 | 18 | Del | 5.51 |
| Muscida | 42438 | π1 | UMa | 5.63 |
| Koleon | 12640 | μ | Ari | 5.74 |
| Aludhi | 14060 | ρ1 | Eri | 5.75 |
| Alruba | 86782 |  |  | 5.75 |
| Asterope | 17579 | 21 | Tau | 5.76 |
| Merga | 72487 | h | Boo | 5.76 |
| Tonatiuh | 58952 |  |  | 5.78 |
| Dsiban | 86620 | ψ | Dra | 5.81 |
| Variabilis Coronae | 77442 |  | CrB | 5.89 |
| Piautos | 40881 | λ | Cnc | 5.92 |
| Copernicus | 43587 | ρ1 | Cnc | 5.96 |
| Misam al Thurayya | 10729 | χ | Per | 5.99 |

## Deep-sky objects

A view’s `"sky": {"target": "M42"}`.

| id | name | type | constellation | distance (light-years) |
| --- | --- | --- | --- | ---: |
| M1 | Crab Nebula | snr | Tau | 6500 |
| M2 | M2 | globular | Aqr | 38000 |
| M3 | M3 | globular | CVn | 34000 |
| M4 | M4 | globular | Sco | 6000 |
| M5 | M5 | globular | Ser | 24500 |
| M6 | Butterfly Cluster | open | Sco | 1600 |
| M7 | Ptolemy Cluster | open | Sco | 980 |
| M8 | Lagoon Nebula | nebula | Sgr | 4100 |
| M9 | M9 | globular | Oph | 25800 |
| M10 | M10 | globular | Oph | 14300 |
| M11 | Wild Duck Cluster | open | Sct | 6100 |
| M12 | M12 | globular | Oph | 16400 |
| M13 | Hercules Globular Cluster | globular | Her | 24100 |
| M14 | M14 | globular | Oph | 30300 |
| M15 | M15 | globular | Peg | 35700 |
| M16 | Eagle Nebula | nebula | Ser | 5700 |
| M17 | Omega Nebula | nebula | Sgr | 5500 |
| M18 | M18 | open | Sgr | 4200 |
| M19 | M19 | globular | Oph | 28700 |
| M20 | Trifid Nebula | nebula | Sgr | 4100 |
| M21 | M21 | open | Sgr | 3900 |
| M22 | M22 | globular | Sgr | 10600 |
| M23 | M23 | open | Sgr | 2050 |
| M24 | Small Sagittarius Star Cloud | other | Sgr | 10000 |
| M25 | M25 | open | Sgr | 2000 |
| M26 | M26 | open | Sct | 5200 |
| M27 | Dumbbell Nebula | planetary | Vul | 1360 |
| M28 | M28 | globular | Sgr | 18300 |
| M29 | M29 | open | Cyg | 5200 |
| M30 | M30 | globular | Cap | 27100 |
| M31 | Andromeda Galaxy | galaxy | And | 2500000 |
| M32 | M32 | galaxy | And | 2490000 |
| M33 | Triangulum Galaxy | galaxy | Tri | 2880000 |
| M34 | M34 | open | Per | 1500 |
| M35 | M35 | open | Gem | 3000 |
| M36 | M36 | open | Aur | 4300 |
| M37 | M37 | open | Aur | 4500 |
| M38 | M38 | open | Aur | 3500 |
| M39 | M39 | open | Cyg | 1000 |
| M40 | Winnecke 4 | star | UMa | 1000 |
| M41 | M41 | open | CMa | 2400 |
| M42 | Orion Nebula | nebula | Ori | 1344 |
| M43 | De Mairan’s Nebula | nebula | Ori | 1344 |
| M44 | Beehive Cluster | open | Cnc | 610 |
| M45 | Pleiades | open | Tau | 444 |
| M46 | M46 | open | Pup | 4900 |
| M47 | M47 | open | Pup | 1600 |
| M48 | M48 | open | Hya | 2500 |
| M49 | M49 | galaxy | Vir | 56000000 |
| M50 | M50 | open | Mon | 2900 |
| M51 | Whirlpool Galaxy | galaxy | CVn | 31000000 |
| M52 | M52 | open | Cas | 4600 |
| M53 | M53 | globular | Com | 58000 |
| M54 | M54 | globular | Sgr | 80000 |
| M55 | M55 | globular | Sgr | 17600 |
| M56 | M56 | globular | Lyr | 32900 |
| M57 | Ring Nebula | planetary | Lyr | 2570 |
| M58 | M58 | galaxy | Vir | 68000000 |
| M59 | M59 | galaxy | Vir | 50000000 |
| M60 | M60 | galaxy | Vir | 57000000 |
| M61 | M61 | galaxy | Vir | 52500000 |
| M62 | M62 | globular | Oph | 21500 |
| M63 | Sunflower Galaxy | galaxy | CVn | 29000000 |
| M64 | Black Eye Galaxy | galaxy | Com | 17000000 |
| M65 | M65 | galaxy | Leo | 35000000 |
| M66 | M66 | galaxy | Leo | 31000000 |
| M67 | M67 | open | Cnc | 2700 |
| M68 | M68 | globular | Hya | 33600 |
| M69 | M69 | globular | Sgr | 28700 |
| M70 | M70 | globular | Sgr | 29400 |
| M71 | M71 | globular | Sge | 13000 |
| M72 | M72 | globular | Aqr | 55000 |
| M73 | M73 | other | Aqr | 1700 |
| M74 | M74 | galaxy | Psc | 32000000 |
| M75 | M75 | globular | Sgr | 67500 |
| M76 | Little Dumbbell Nebula | planetary | Per | 2500 |
| M77 | M77 | galaxy | Cet | 35000000 |
| M78 | M78 | nebula | Ori | 1350 |
| M79 | M79 | globular | Lep | 42000 |
| M80 | M80 | globular | Sco | 32600 |
| M81 | Bode’s Galaxy | galaxy | UMa | 12000000 |
| M82 | Cigar Galaxy | galaxy | UMa | 12000000 |
| M83 | Southern Pinwheel Galaxy | galaxy | Hya | 15000000 |
| M84 | M84 | galaxy | Vir | 55000000 |
| M85 | M85 | galaxy | Com | 60000000 |
| M86 | M86 | galaxy | Vir | 52000000 |
| M87 | M87 | galaxy | Vir | 53500000 |
| M88 | M88 | galaxy | Com | 59000000 |
| M89 | M89 | galaxy | Vir | 50000000 |
| M90 | M90 | galaxy | Vir | 59000000 |
| M91 | M91 | galaxy | Com | 63000000 |
| M92 | M92 | globular | Her | 26700 |
| M93 | M93 | open | Pup | 3400 |
| M94 | M94 | galaxy | CVn | 16000000 |
| M95 | M95 | galaxy | Leo | 33000000 |
| M96 | M96 | galaxy | Leo | 31000000 |
| M97 | Owl Nebula | planetary | UMa | 2030 |
| M98 | M98 | galaxy | Com | 44000000 |
| M99 | M99 | galaxy | Com | 45000000 |
| M100 | M100 | galaxy | Com | 55000000 |
| M101 | Pinwheel Galaxy | galaxy | UMa | 21000000 |
| M102 | M102 | galaxy | Dra | 50000000 |
| M103 | M103 | open | Cas | 9400 |
| M104 | Sombrero Galaxy | galaxy | Vir | 31000000 |
| M105 | M105 | galaxy | Leo | 37000000 |
| M106 | M106 | galaxy | CVn | 24000000 |
| M107 | M107 | globular | Oph | 20900 |
| M108 | M108 | galaxy | UMa | 46000000 |
| M109 | M109 | galaxy | UMa | 67000000 |
| M110 | M110 | galaxy | And | 2690000 |
| NGC 3372 | Carina Nebula | nebula | Car | 8500 |
| NGC 5139 | Omega Centauri | globular | Cen | 17000 |
| NGC 104 | 47 Tucanae | globular | Tuc | 14500 |
| LMC | Large Magellanic Cloud | galaxy | Dor | 163000 |
| SMC | Small Magellanic Cloud | galaxy | Tuc | 204000 |
| Coalsack | Coalsack Nebula | dark | Cru | 590 |
| NGC 4755 | Jewel Box | open | Cru | 6500 |
| NGC 2070 | Tarantula Nebula | nebula | Dor | 160000 |
| NGC 5128 | Centaurus A | galaxy | Cen | 12000000 |
| NGC 253 | Sculptor Galaxy | galaxy | Scl | 11400000 |
| NGC 7293 | Helix Nebula | planetary | Aqr | 655 |
| NGC 869 | Double Cluster | open | Per | 7500 |
| IC 2602 | Southern Pleiades | open | Car | 486 |
| NGC 6543 | Cat’s Eye Nebula | planetary | Dra | 3300 |
| Cas A | Cassiopeia A | snr | Cas | 11000 |
| SN 1572 | Tycho’s Supernova | snr | Cas | 9000 |
| SN 1604 | Kepler’s Supernova | snr | Oph | 16000 |
| NGC 2237 | Rosette Nebula | nebula | Mon | 5200 |
| B33 | Horsehead Nebula | dark | Ori | 1375 |
| NGC 6960 | Veil Nebula | snr | Cyg | 2400 |
| NGC 7000 | North America Nebula | nebula | Cyg | 2590 |
| SN 1987A | SN 1987A | snr | Dor | 168000 |
| GW170817 | GW170817 | other | Hya | 130000000 |
| B68 | Barnard 68 | dark | Oph | 407 |
| HUDF | Hubble Ultra Deep Field | other | For |  |
| NGC 6826 | Blinking Planetary | planetary | Cyg | 2000 |
| Westerlund 1 | Westerlund 1 | open | Ara | 12000 |
| IC 1396 | Elephant’s Trunk Nebula | nebula | Cep | 2400 |
| NGC 2516 | Southern Beehive | open | Car | 1300 |
| NGC 3532 | Wishing Well Cluster | open | Car | 1300 |
| Mel 25 | Hyades | open | Tau | 153 |
| Mel 111 | Coma Star Cluster | open | Com | 280 |
| IC 2391 | Omicron Velorum Cluster | open | Vel | 490 |
| NGC 2264 | Christmas Tree Cluster | open | Mon | 2300 |
| SN 1006 | SN 1006 | snr | Lup | 7200 |
| Vela SNR | Vela Supernova Remnant | snr | Vel | 940 |
| NGC 3132 | Southern Ring Nebula | planetary | Vel | 2000 |
| NGC 6302 | Butterfly Nebula | planetary | Sco | 3400 |
| NGC 7009 | Saturn Nebula | planetary | Aqr | 5200 |
| NGC 2392 | Eskimo Nebula | planetary | Gem | 6500 |
| NGC 6946 | Fireworks Galaxy | galaxy | Cyg | 25000000 |
| NGC 4565 | Needle Galaxy | galaxy | Com | 38000000 |

## Galaxy

A view’s `"galaxy"`: a scale (`nearby`, `neighbourhood`, `galaxy`, `local`) or one of these.

| id | name | group |
| --- | --- | --- |
| alpha-centauri | Alpha Centauri | nearby |
| barnards-star | Barnard's Star | nearby |
| luhman-16 | Luhman 16 | nearby |
| wise-0855 | WISE 0855−0714 | nearby |
| wolf-359 | Wolf 359 | nearby |
| lalande-21185 | Lalande 21185 | nearby |
| sirius | Sirius | nearby |
| luyten-726-8 | Luyten 726-8 | nearby |
| ross-154 | Ross 154 | nearby |
| ross-248 | Ross 248 | nearby |
| epsilon-eridani | Epsilon Eridani (Ran) | nearby |
| lacaille-9352 | Lacaille 9352 | nearby |
| ross-128 | Ross 128 | nearby |
| ez-aquarii | EZ Aquarii | nearby |
| 61-cygni | 61 Cygni | nearby |
| procyon | Procyon | nearby |
| struve-2398 | Struve 2398 | nearby |
| groombridge-34 | Groombridge 34 | nearby |
| dx-cancri | DX Cancri | nearby |
| epsilon-indi | Epsilon Indi | nearby |
| tau-ceti | Tau Ceti | nearby |
| gj-1061 | GJ 1061 | nearby |
| yz-ceti | YZ Ceti | nearby |
| luytens-star | Luyten's Star | nearby |
| teegardens-star | Teegarden's Star | nearby |
| kapteyns-star | Kapteyn's Star | nearby |
| lacaille-8760 | Lacaille 8760 (AX Microscopii) | nearby |
| scr-1845-6357 | SCR 1845−6357 | nearby |
| kruger-60 | Krüger 60 | nearby |
| denis-1048-3956 | DENIS J1048−3956 | nearby |
| ross-614 | Ross 614 | nearby |
| ugps-0722-0540 | UGPS J0722−0540 | nearby |
| wolf-1061 | Wolf 1061 | nearby |
| van-maanens-star | Van Maanen's Star | nearby |
| gliese-1 | Gliese 1 | nearby |
| tz-arietis | TZ Arietis | nearby |
| wolf-424 | Wolf 424 | nearby |
| gliese-687 | Gliese 687 | nearby |
| gliese-674 | Gliese 674 | nearby |
| lhs-292 | LHS 292 | nearby |
| gliese-440 | Gliese 440 | nearby |
| gj-1245 | GJ 1245 | nearby |
| wise-1741+2553 | WISE 1741+2553 | nearby |
| gliese-876 | Gliese 876 | nearby |
| wise-1639-6847 | WISE 1639−6847 | nearby |
| lhs-288 | LHS 288 | nearby |
| gj-1002 | GJ 1002 | nearby |
| denis-0255-4700 | DENIS 0255−4700 | nearby |
| groombridge-1618 | Groombridge 1618 | nearby |
| gliese-412 | Gliese 412 | nearby |
| sgr-a | Sagittarius A* | galaxy |
| bar | Central bar | galaxy |
| perseus-arm | Perseus Arm | galaxy |
| sagittarius-carina-arm | Sagittarius–Carina Arm | galaxy |
| scutum-centaurus-arm | Scutum–Centaurus Arm | galaxy |
| norma-arm | Norma Arm | galaxy |
| outer-arm | Outer Arm | galaxy |
| orion-arm | Orion–Cygnus Arm (Local Arm) | galaxy |
| sun | The Sun | galaxy |
| disc | Galactic disc | galaxy |
| gaia-enceladus | Gaia–Enceladus | galaxy |
| M31 | Andromeda Galaxy | localGroup |
| M32 | M32 | localGroup |
| M110 | M110 | localGroup |
| M33 | Triangulum Galaxy | localGroup |
| LMC | Large Magellanic Cloud | localGroup |
| SMC | Small Magellanic Cloud | localGroup |
| SgrDSph | Sagittarius Dwarf Galaxy | localGroup |
| CMaDwarf | Canis Major Dwarf Galaxy | localGroup |
| NGC6822 | Barnard's Galaxy (NGC 6822) | localGroup |
| IC1613 | IC 1613 | localGroup |
| WLM | Wolf–Lundmark–Melotte (WLM) | localGroup |
| LeoI | Leo I | localGroup |
| LeoII | Leo II | localGroup |
| Fornax | Fornax Dwarf | localGroup |
| Sculptor | Sculptor Dwarf | localGroup |
| Draco | Draco Dwarf | localGroup |
| Carina | Carina Dwarf | localGroup |
| Sextans | Sextans Dwarf | localGroup |
| UrsaMinor | Ursa Minor Dwarf | localGroup |
| NGC185 | NGC 185 | localGroup |
| NGC147 | NGC 147 | localGroup |
| local-group | Local Group | localGroup |
| mw-andromeda-collision | Milky Way–Andromeda collision | localGroup |
