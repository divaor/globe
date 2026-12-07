#!/usr/bin/env python3
"""The twelve monthly mean air temperatures of a 30-year normal -> one small 8-bit PNG for How the seasons work.

seasons-temp.png   NCEP/NCAR Reanalysis 1, air temperature at sigma 0.995 (about 40 m above the ground), the long-term
                   monthly means of 1991-2020 (air.sig995.mon.ltm.1991-2020.nc from NOAA PSL), on its native 2.5° grid.
                   144 x 876 pixels: the twelve months stacked from January at the top, each 144 x 73. Row 0 of a month
                   is latitude 90, row 72 latitude -90 (pixel centres every 2.5°, poles included); column 0 is longitude
                   -180, column 143 longitude 177.5 (pixel centres). The app interpolates between the pixel centres
                   itself, so nothing is upsampled here: what you see swing over a year is the data's own.

Encoding (gray-linear): v = round((T - min) / (max - min) * 254) + 1, min = -64 °C, max = 44 °C (0.43 °C a step).

Usage: python3 -I build_seasons.py air.sig995.mon.ltm.1991-2020.nc OUT_DIR META_DIR
"""
import json
import os
import sys

import netCDF4
import numpy as np
from PIL import Image

LO, HI = -64.0, 44.0


def main():
    src, out_dir, meta_dir = sys.argv[1:4]
    ds = netCDF4.Dataset(src)
    lat = ds["lat"][:].astype(float)
    lon = ds["lon"][:].astype(float)
    a = ds["air"][:].astype(np.float64).filled(np.nan)
    assert a.shape == (12, 73, 144), a.shape
    assert np.allclose(lat, 90 - 2.5 * np.arange(73)), "latitudes run 90 to -90 every 2.5°"
    assert np.allclose(lon, 2.5 * np.arange(144)), "longitudes run 0 to 357.5 every 2.5°"
    assert not np.isnan(a).any(), "the reanalysis covers the whole globe"
    assert a.min() > LO and a.max() < HI, (a.min(), a.max())
    # Longitude -180 first: columns 72..143 (180..357.5) then 0..71.
    a = np.concatenate([a[:, :, 72:], a[:, :, :72]], axis=2)
    v = np.rint((a - LO) / (HI - LO) * 254).astype(np.int32) + 1
    img = v.reshape(12 * 73, 144).astype(np.uint8)
    Image.fromarray(img, mode="L").save(os.path.join(out_dir, "seasons-temp.png"), optimize=True)
    swing = a.max(0) - a.min(0)
    meta = {
        "encoding": "gray-linear", "min": LO, "max": HI, "units": "°C",
        "decode": "T = min + (v-1)/254 * (max - min); 12 months stacked, January on top, each 144 x 73",
        "grid": "native 2.5°: rows are latitudes 90 to -90 (pixel centres, poles included), columns longitudes -180 to 177.5",
        "period": "1991-2020 long-term monthly means (a WMO 30-year normal)",
        "method": "NCEP/NCAR Reanalysis 1 air temperature at sigma 0.995, its native grid re-ordered to start at -180; "
                  "the yearly swing (warmest month minus coldest) runs from %.1f to %.1f °C" % (swing.min(), swing.max()),
        "source": "NOAA PSL, NCEP/NCAR Reanalysis 1, file air.sig995.mon.ltm.1991-2020.nc "
                  "(downloads.psl.noaa.gov/Datasets/ncep.reanalysis.derived/surface/)",
        "license": "NOAA data, free to use without restriction; NOAA PSL asks for the credit below",
        "attribution": "NCEP-NCAR Reanalysis 1 data provided by the NOAA PSL, Boulder, Colorado, USA, from their website "
                       "at https://psl.noaa.gov (Kalnay et al., 1996)",
    }
    os.makedirs(meta_dir, exist_ok=True)
    with open(os.path.join(meta_dir, "seasons-temp.png.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print("seasons-temp.png 144x876, swing %.1f..%.1f °C" % (swing.min(), swing.max()))


if __name__ == "__main__":
    main()
