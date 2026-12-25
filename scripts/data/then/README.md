# Time machine data

`build-then.mjs` builds `public/data/then/` from open data: the whole planet through time, people per country, the
eruptions of the last 12,000 years and the ice sheets of the last Ice Age. Sources, licences and what was done to
them: `public/data/then/SOURCES.md`.

```sh
NODE_USE_ENV_PROXY=1 node scripts/data/then/build-then.mjs              # everything
NODE_USE_ENV_PROXY=1 node scripts/data/then/build-then.mjs world        # or one file: world, population, eruptions, ice
```

Downloads are kept in `.cache/then/` (git-ignored); a second run asks nothing again and writes the same files. Each step
prints its checks (values at a few dates, sizes, areas). To take newer data, delete the file in `.cache/then/`.

## Outputs

Every time is `x`, the astronomical year (`0` is 1 BC, `-9999` is 10,000 BC; fractions allowed); BP dates are
`x = 1950 - BP`. Lists are sorted by `x`.

| File | Format | Size |
|---|---|---|
| `world.json` | `{ about, pop, co2, temp, tempNote, sea }`; each series `[[x, value], ...]`: people, ppm, °C against 1850–1900, metres against today; `tempNote` `[[xFrom, xTo, "edc-half" \| "temp12k" \| "hadcrut5"], ...]` | 58 KB |
| `population.json` | `{ about, years: [x, ...], c: { "<app country id>": [people or null per year] } }`; numbers are written short (`144e7`) | 252 KB |
| `eruptions.json` | `{ about, v: { "<Volcano_Number>": [name, lon, lat] }, e: [[volcano, startX, endX or null, VEI or null], ...] }` | 272 KB |
| `ice.json` | `{ about, slices: [{ id, region: "na" \| "eu", ka, x }], topo: <TopoJSON, one GeometryCollection per slice id> }` | 151 KB |

## Caveats

- **Temperature before 12,000 years ago is an approximation:** EPICA Dome C's Antarctic temperature divided by two,
  moved by +0.15 °C so it meets Temp12k at 12 ka. It shows the shape of the ice ages, not a reconstruction of the
  global mean (−4.6 °C at the Last Glacial Maximum; published estimates are about −4.5 to −6 °C).
- **Temp12k's baseline is 1800–1900**, taken as 1850–1900. Between 1750 (its last point) and 1850 (HadCRUT5's first)
  the line is drawn straight.
- **Sea level** is a smoothed stack with a ~10 m error. Its points younger than 6 ka (+2 to +8 m, noise) are left out:
  the line runs straight from −2 m at 6 ka to 0 at 1950 (the sea has been within a few metres of today since then;
  Lambeck et al. 2014), and 2026 is +0.2 m. The last interglacial peaks at only +0.4 m (121 ka; corals say +6 to +9 m).
- **Population** before 1800 is HYDE's model, not counts. Ireland has values only from 1950 (OWID gives the whole
  island before then); Akrotiri and Dhekelia are left out.
- **Eruptions:** BC years are read as having no year zero (−6300 → `x = −6299`); most are radiocarbon dates with
  uncertainties of decades to centuries.
- **Ice:** North America's slices are radiocarbon ages put on calendar years with a rounded IntCal20 table (in
  `NA_CAL`). Eurasia's 38–35 ka slice (only a maximum and a minimum) is left out, so Eurasia starts at 31 ka. Neither
  source has the Alps, Patagonia or Siberia's mountains.
