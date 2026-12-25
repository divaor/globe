#!/usr/bin/env python3
"""Light pollution (lightpollution.png, v0.61.0): how bright the night sky is overhead, everywhere on land, from the
light of the towns around (an estimate, not a measurement).

Every GeoNames place of 500 people or more (cities500, CC BY 4.0) shines with its population times a light per person
by its country's World Bank income group (from Natural Earth's countries, as in the app's Your sky: 1 for rich
countries, 0.7, 0.45, 0.25 for poorer ones). The glow over a spot is Walker's law (1977): a town of P people d km away
brightens the sky by about 0.01 * P * d^-2.5 times the natural sky, here faded beyond 200 km (exp(-d/200)) and cut at
300 km, with K (fitted below) for Walker's 0.01 and with a big town's own size (0.006 * sqrt(P) km) as its nearest
distance. The sum is a convolution, done band by band of latitude with the kernel stretched by 1/cos(latitude) in
longitude, wrapping round the antimeridian.

K is fitted to reference sky brightnesses (rounded from the World Atlas of Artificial Night Sky Brightness, Falchi et
al. 2016, used only as figures to compare with: none of its data is used or shipped) and the fit is printed.

The PNG (4096x2048, grey) holds the sky's brightness overhead: 0 where it is natural (22.0 mag/arcsec^2 or darker),
else 1..255 for 21.95 down to 15.0 mag/arcsec^2 (linear). The app's "Light pollution" filter paints it by the Bortle
scale; Your sky reads it.

Usage: python3 -I build_lightpollution.py cities500.txt countries-meta.json OUT_DIR [--check]
"""
import argparse
import json
import math
import os

import numpy as np
from PIL import Image

W, H = 4096, 2048
R_KM = 6371.0088
KM_PER_PX = math.pi * R_KM / H  # north-south, ~9.77 km
REACH_KM = 300.0
NATURAL, BRIGHTEST = 21.95, 15.0
LIGHT = {"1": 1.0, "2": 1.0, "3": 0.7, "4": 0.45, "5": 0.25}
# Reference skies overhead (mag/arcsec^2), rounded from the world atlas: lon, lat, value.
SITES = [
    ("central Madrid", -3.70, 40.42, 17.8), ("Sierra de Guadarrama", -3.90, 40.78, 20.4), ("Teruel's plateau", -1.10, 40.60, 21.6),
    ("London's green belt", -0.10, 51.85, 19.8), ("central Paris", 2.35, 48.86, 17.6), ("Dutch countryside", 6.00, 52.50, 20.3),
    ("La Palma's observatory", -17.89, 28.76, 21.9), ("San Pedro de Atacama", -68.20, -22.90, 21.9), ("Mexico City", -99.13, 19.43, 17.5),
    ("the Kansas plains", -99.50, 38.80, 21.7), ("Cherry Springs, Pennsylvania", -77.82, 41.66, 21.7), ("central Tokyo", 139.75, 35.68, 16.8),
    ("Namib desert", 15.30, -24.70, 21.95), ("outback Australia", 134.0, -25.0, 21.95), ("Lagos", 3.39, 6.45, 18.5),
]


def load_places(path, meta):
    light_of = {}
    for m in meta.values():
        a2 = m.get("a2")
        if a2 and a2 != "-99":
            light_of[a2] = LIGHT.get(str(m.get("inc", ""))[:1], 0.7)
    lat, lon, w = [], [], []
    with open(path, encoding="utf-8") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 15 or p[6] != "P":
                continue
            pop = float(p[14] or 0)
            if pop < 500:
                continue
            lat.append(float(p[4])); lon.append(float(p[5])); w.append(pop * light_of.get(p[8], 0.7))
    return np.array(lat), np.array(lon), np.array(w)


def splat(lat, lon, w):
    """Each place into its pixel; a big town spread over its own size (0.006 * sqrt(P) km)."""
    grid = np.zeros((H, W))
    x = ((lon + 180.0) / 360.0 * W) % W
    y = np.clip((90.0 - lat) / 180.0 * H, 0, H - 1e-6)
    r_km = 0.006 * np.sqrt(w)
    small = r_km < 0.75 * KM_PER_PX
    np.add.at(grid, (y[small].astype(int), x[small].astype(int)), w[small])
    for xi, yi, wi, ri, la in zip(x[~small], y[~small], w[~small], r_km[~small], lat[~small]):
        ry = ri / KM_PER_PX
        rx = ry / max(0.05, math.cos(math.radians(la)))
        ys = np.arange(int(yi - ry - 1), int(yi + ry + 2))
        xs = np.arange(int(xi - rx - 1), int(xi + rx + 2))
        Y, X = np.meshgrid(ys, xs, indexing="ij")
        d2 = ((Y + 0.5 - yi) / ry) ** 2 + ((X + 0.5 - xi) / rx) ** 2
        m = d2 <= 1.0
        if not m.any():
            m = d2 == d2.min()
        Yc, Xc = np.clip(Y[m], 0, H - 1), X[m] % W
        np.add.at(grid, (Yc, Xc), wi / m.sum())
    return grid


def kernel(lat_deg):
    """Walker's law faded beyond 200 km, cut at 300 km, for a band at this latitude (pixel offsets)."""
    kx = KM_PER_PX * max(0.02, math.cos(math.radians(lat_deg)))
    ny = int(math.ceil(REACH_KM / KM_PER_PX))
    nx = min(W // 2 - 1, int(math.ceil(REACH_KM / kx)))
    dy = np.arange(-ny, ny + 1)[:, None] * KM_PER_PX
    dx = np.arange(-nx, nx + 1)[None, :] * kx
    d = np.sqrt(dx * dx + dy * dy)
    k = np.maximum(d, 0.45 * KM_PER_PX) ** -2.5 * np.exp(-d / 200.0)
    k[d > REACH_KM] = 0.0
    return k, ny, nx


def fftconvolve(a, k):
    """2-D convolution of a by k, the same size as a (numpy's FFT; k is odd-sized and centred)."""
    s0, s1 = a.shape[0] + k.shape[0] - 1, a.shape[1] + k.shape[1] - 1
    f = np.fft.irfft2(np.fft.rfft2(a, (s0, s1)) * np.fft.rfft2(k, (s0, s1)), (s0, s1))
    oy, ox = (k.shape[0] - 1) // 2, (k.shape[1] - 1) // 2
    return f[oy:oy + a.shape[0], ox:ox + a.shape[1]]


def glow(grid):
    """Walker's sum over the grid, band by band of latitude (the kernel stretched by 1/cos(latitude))."""
    out = np.zeros_like(grid)
    band = 16
    for y0 in range(0, H, band):
        y1 = min(H, y0 + band)
        lat_c = 90.0 - (y0 + y1) / 2 / H * 180.0
        k, ny, nx = kernel(lat_c)
        a, b = max(0, y0 - ny), min(H, y1 + ny)
        slab = grid[a:b]
        if not slab.any():
            continue
        slab = np.concatenate([slab[:, -nx:], slab, slab[:, :nx]], axis=1)  # wrap round the antimeridian
        conv = fftconvolve(slab, k)[:, nx:nx + W]
        out[y0:y1] = conv[y0 - a:y1 - a]
    return np.maximum(out, 0.0)


def sample(img, lon, lat):
    x = (lon + 180.0) / 360.0 * W - 0.5
    y = (90.0 - lat) / 180.0 * H - 0.5
    x0, y0 = int(math.floor(x)), int(math.floor(y))
    fx, fy = x - x0, y - y0
    v = 0.0
    for dy, wy in ((0, 1 - fy), (1, fy)):
        for dx, wx in ((0, 1 - fx), (1, fx)):
            v += img[min(H - 1, max(0, y0 + dy)), (x0 + dx) % W] * wx * wy
    return v


def to_sqm(b):
    return 22.0 - 2.5 * np.log10(1.0 + b)


def sky(raw, K, sat):
    """The towns' light (in natural skies) from Walker's sum: K times it, levelling off towards `sat` over the
    biggest cities (a sky only gets so bright: light from far across a city is lost on the way)."""
    b = K * raw
    return b / (1.0 + b / sat)


def encode(sqm):
    v = np.rint(1 + (NATURAL - sqm) / (NATURAL - BRIGHTEST) * 254)
    v = np.clip(v, 1, 255)
    v[sqm >= NATURAL] = 0
    return v.astype(np.uint8)


def decode(v):
    return NATURAL - (v - 1) / 254.0 * (NATURAL - BRIGHTEST)


def check(png):
    img = np.array(Image.open(png).convert("L"), dtype=float)
    assert img.shape == (H, W), img.shape
    bad = 0
    for name, lo, la, want in SITES:
        x = int((lo + 180) / 360 * W) % W
        y = int((90 - la) / 180 * H)
        v = img[y, x]
        got = NATURAL if v == 0 else decode(v)
        ok = abs(got - want) <= 0.8
        bad += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {got:.2f} mag/arcsec2 (atlas about {want})")
    land = (img > 0).mean()
    print(f"lit pixels: {land * 100:.1f}% of the map")
    if bad:
        raise SystemExit(f"{bad} site(s) more than 0.8 mag off")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("places", nargs="?")
    ap.add_argument("meta", nargs="?")
    ap.add_argument("out", nargs="?", default="public/data/raster")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    png = os.path.join(a.out, "lightpollution.png")
    if a.check:
        check(png)
        return
    meta = json.load(open(a.meta, encoding="utf-8"))
    lat, lon, w = load_places(a.places, meta)
    print(f"{len(w)} places, {w.sum() / 1e9:.2f} billion people-equivalents of light")
    raw = glow(splat(lat, lon, w))
    # Fit K and the levelling off to the reference skies (in magnitudes).
    at = [(sample(raw, lo, la), want) for _, lo, la, want in SITES]
    best = None
    for K in np.geomspace(0.001, 0.05, 90):
        for sat in np.geomspace(10, 400, 60):
            err = sum((to_sqm(sky(r, K, sat)) - want) ** 2 for r, want in at)
            if best is None or err < best[2]:
                best = (K, sat, err)
    K, sat = best[0], best[1]
    print(f"K = {K:.4f} (Walker's 0.01 x {K / 0.01:.2f}), levelling off at {sat:.0f} natural skies ({to_sqm(sat):.2f}); rms {math.sqrt(best[2] / len(SITES)):.2f} mag")
    for (name, lo, la, want), (r, _) in zip(SITES, at):
        print(f"  {name}: {to_sqm(sky(r, K, sat)):.2f} (atlas about {want})")
    Image.fromarray(encode(to_sqm(sky(raw, K, sat)))).save(png, optimize=True)
    print(f"wrote {png} ({os.path.getsize(png) // 1024} KB)")
    check(png)


if __name__ == "__main__":
    main()
