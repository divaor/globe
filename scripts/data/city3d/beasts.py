"""The animals of the 3D cities, for the app (Phase 3, step 3, docs/pompeii-3d-plan.md): donkeys, mules and dogs, with what
they wear, and the carts and mill stones they turn. Nothing here is downloaded: each body is built from its bones out, as
rounded volumes for the ribs, the muscles and the joints that run into each other (a distance field), of the proportions
of the living animal, then cut down to three versions, near, middle and far.

    blender -b --factory-startup -P scripts/data/city3d/beasts.py -- shots [kind ...]
    blender -b --factory-startup -P scripts/data/city3d/beasts.py -- make [kind ...]
    blender -b --factory-startup -P scripts/data/city3d/beasts.py -- pack

`make` builds the kinds and keeps them in .cache/beasts; `pack` writes the app's file from all of them.

Sizes. The five animals found in the stable of the bakery of the Chaste Lovers stood about 1.40 to 1.50 m at the withers
(Nuviala, Pistrina, 2014): the mules here 1.42; donkeys were smaller, 1.22 here. The wheels are 1.44 m apart, within the
1.2 to 1.5 m of Pompeii's ruts (Poehler, The Traffic Systems of Pompeii, 2017).

A beast faces +z, y is up and +x is its left, as in the app. How they move is worked out there (src/city3d/beast-gait.ts).
"""
import gzip
import json
import math
import os
import sys

import bpy
import numpy as np
import openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, '.cache', 'beasts')
APP = os.path.join(ROOT, 'public', 'data', 'city3d', 'beasts')

BONES = ['hips', 'loin', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'ear_l', 'ear_r', 'tail1', 'tail2', 'tail3',
         'blade_l', 'arm_l', 'fore_l', 'shin_l', 'hoof_l', 'blade_r', 'arm_r', 'fore_r', 'shin_r', 'hoof_r',
         'thigh_l', 'calf_l', 'hock_l', 'foot_l', 'thigh_r', 'calf_r', 'hock_r', 'foot_r']
# What a point belongs to; and which gear it is part of (0: always there).
COAT, HOOF, EYES, HAIR, LEATHER, WOOD, CLOTH, BASKET, CLAY, IRON, STONE, SACK, NOSE, STRAW, BRONZE = range(15)
MILL, YOKE, PACK, BASKETS, JARS, SACKS, COLLAR, TIMBER, POLE = range(1, 10)

V3 = lambda *a: np.array(a, np.float64)


def mirror(b):
    return b[:-2] + ('_r' if b.endswith('_l') else '_l') if b[-2:] in ('_l', '_r') else b


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# -------------------------------------------------------------------------------------------------- bodies as volumes
class Flesh:
    """Rounded cones that run into each other. Each is carried by a bone, or by two, from one end to the other."""

    def __init__(self, scale=1.0):
        self.s, self.of = scale, []

    def cone(self, a, b, ra, rb, bones, wide=1.0, k=.05, cut=False):
        """From a to b (x, y, z), radii there; `wide`: how wide it is across against how high; `k`: how softly it runs
        into the rest; those off the middle have their like on the other side."""
        bones = (bones, bones) if isinstance(bones, str) else bones
        a, b = V3(*a) * self.s, V3(*b) * self.s
        self.of.append((a, b, ra * self.s, rb * self.s, wide, k * self.s, bones, cut))
        if a[0] or b[0]:
            m = V3(-1, 1, 1)
            self.of.append((a * m, b * m, ra * self.s, rb * self.s, wide, k * self.s, tuple(mirror(q) for q in bones), cut))
        return self

    def ball(self, a, r, bone, wide=1.0, k=.05, cut=False):
        return self.cone(a, (a[0], a[1] + 1e-4, a[2]), r, r, bone, wide, k, cut)

    @staticmethod
    def one(q, P):
        """A cone's distance at points P (n, 3), and how far along it they are."""
        a, b, ra, rb, wide, _, _, _ = q
        d = b - a
        X = P - a
        t = np.clip(X @ d / (d @ d), 0, 1)
        e = X - t[:, None] * d
        e[:, 0] /= wide
        r = ra + (rb - ra) * t
        # (Narrower across: the distance across is measured longer; put right again near the surface.)
        l = np.sqrt((e * e).sum(1))
        g = np.sqrt((e[:, 0] / wide) ** 2 + e[:, 1] ** 2 + e[:, 2] ** 2) / np.maximum(l, 1e-9)
        return (l - r) / np.maximum(g, .5), t

    def field(self, h):
        """The body as a block of distances on a grid of `h` metres, the left half and its mirror image."""
        lo = np.min([np.minimum(q[0], q[1]) - max(q[2], q[3]) for q in self.of], 0) - 3 * h
        hi = np.max([np.maximum(q[0], q[1]) + max(q[2], q[3]) for q in self.of], 0) + 3 * h
        lo[0] = 0
        n = np.ceil((hi - lo) / h).astype(int) + 1
        D = np.full(n, .25)
        ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
        for q in self.of:
            a, b, ra, rb, wide, k, _, cut = q
            m = max(ra, rb) * max(1, wide) + k + 2 * h + .04
            i0 = np.maximum(np.floor((np.minimum(a, b) - m - lo) / h).astype(int), 0)
            i1 = np.minimum(np.ceil((np.maximum(a, b) + m - lo) / h).astype(int) + 1, n)
            if (i1 <= i0).any():
                continue
            G = np.stack(np.meshgrid(*[ax[i][i0[i]:i1[i]] for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
            d, _ = self.one(q, G)
            S = tuple(slice(i0[i], i1[i]) for i in range(3))
            d = d.reshape(D[S].shape)
            if cut:
                e = np.maximum(k - np.abs(D[S] + d), 0) / k
                D[S] = np.maximum(D[S], -d) + e * e * k / 4
            else:
                e = np.maximum(k - np.abs(D[S] - d), 0) / k
                D[S] = np.minimum(D[S], d) - e * e * k / 4
        full = np.concatenate([D[:0:-1], D], 0)
        return Field(full, V3(-(n[0] - 1) * h, lo[1], lo[2]), h)

    def weights(self, P, soft=.016):
        """Which bones carry points on the skin."""
        W = np.zeros((len(P), len(BONES)))
        ds, ts = [], []
        for q in self.of:
            d, t = self.one(q, P)
            ds.append(d)
            ts.append(t)
        ds = np.array(ds)
        near = ds.min(0)
        for q, d, t in zip(self.of, ds, ts):
            if q[7]:
                continue
            w = np.exp(-(d - near) / (soft * self.s))
            u = smoothstep(.12, .88, t)
            W[:, BONES.index(q[6][0])] += w * (1 - u)
            W[:, BONES.index(q[6][1])] += w * u
        return W / W.sum(1, keepdims=True)


class Field:
    def __init__(self, D, at, h):
        self.D, self.at, self.h = D, at, h

    def __call__(self, P):
        q = np.clip((np.atleast_2d(P) - self.at) / self.h, 0, np.array(self.D.shape) - 1.001)
        i = q.astype(int)
        f = q - i
        out = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                    out = out + w * self.D[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
        return out

    def way(self, P, e=None):
        e = e or self.h * 1.2
        g = np.stack([self(P + V3(*(e if i == j else 0 for j in range(3)))) - self(P - V3(*(e if i == j else 0 for j in range(3)))) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def onto(self, P, off=0.0, times=6):
        """Points moved onto the skin (or `off` metres above it)."""
        P = np.array(P, np.float64)
        for _ in range(times):
            P -= self.way(P) * np.clip(self(P) - off, -.03, .03)[:, None]
        return P

    def mesh(self):
        g = openvdb.FloatGrid(.25)
        g.copyFromArray(self.D.astype(np.float32))
        V, Q = g.convertToQuads(isovalue=0.0)
        V = V.astype(np.float64) * self.h + self.at
        T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(int)
        # Outwards, whichever way they came.
        a, b, c = V[T[:200, 0]], V[T[:200, 1]], V[T[:200, 2]]
        if ((np.cross(b - a, c - a) * self.way((a + b + c) / 3)).sum(1) > 0).mean() < .5:
            T = T[:, ::-1]
        return self.onto(V, 0, 2), T


# ------------------------------------------------------------------------------------------------------------ pieces
class Piece:
    """Points, triangles, coordinates for the picture by corner (metres), what each triangle is, which gear, the bones'
    weights, light and dark marks by point, and about how many triangles are kept near by, in the middle and far off."""

    def __init__(self, V, T, uv, part, W, marks=None, gear=0, keep=(1, 1, 1), smooth=True, field=None):
        n = len(V)
        self.V, self.T, self.uv = np.asarray(V, np.float64), np.asarray(T, int), np.asarray(uv, np.float64)
        self.part = np.full(len(self.T), part) if np.isscalar(part) else np.asarray(part, int)
        self.W = np.tile(np.eye(len(BONES))[BONES.index(W)], (n, 1)) if isinstance(W, str) else W
        self.marks = np.zeros((n, 3)) if marks is None else np.asarray(marks, np.float64)
        self.gear, self.keep, self.smooth, self.field = gear, keep, smooth, field


def soften(T, W, times):
    """Weights spread a little over the skin, so that it stretches where a limb bends instead of tearing."""
    E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0)
    a, b = np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]])
    many = np.bincount(a, minlength=len(W))[:, None]
    used = np.nonzero(W.max(0) > 1e-4)[0]
    X = W[:, used]
    for _ in range(times):
        X = X * .4 + .6 * np.stack([np.bincount(a, X[b, j], len(W)) for j in range(len(used))], 1) / many
    out = np.zeros_like(W)
    out[:, used] = X
    return out / out.sum(1, keepdims=True)


def way_of(V, T):
    N = np.zeros_like(V)
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for j in range(3):
        np.add.at(N, T[:, j], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def lathe(prof, n, at=(0, 0, 0), axis='y', part=WOOD, bone='hips', caps=True, squash=(1, 1), turn=0.0, **k):
    """Turned round an axis: [(radius, along)]; hard edges where a radius or a height comes twice."""
    V, T, uv = [], [], []
    run = 0
    for i, (r, y) in enumerate(prof):
        if i:
            run += math.hypot(r - prof[i - 1][0], y - prof[i - 1][1])
        for j in range(n + 1):
            a = 2 * math.pi * j / n + turn
            V.append((r * math.cos(a) * squash[0], y, -r * math.sin(a) * squash[1]))
            uv.append((a * max(p[0] for p in prof), run))
    for i in range(len(prof) - 1):
        for j in range(n):
            a, b, c, d = i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j
            T += [(a, b, c), (a, c, d)]
    V, uv = np.array(V), np.array(uv)
    if axis == 'x':
        V = V[:, [1, 0, 2]] * V3(1, -1, 1)
    elif axis == 'z':
        V = V[:, [0, 2, 1]] * V3(1, -1, 1)
    T = np.array(T)
    good = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) > 1e-10
    T = T[good]
    return Piece(V + V3(*at), T, uv[T], part, bone, **k)


def beam(a, b, w, h, part=WOOD, bone='hips', up=(0, 1, 0), **k):
    """A squared timber from a to b."""
    a, b = V3(*a), V3(*b)
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    s = np.cross(V3(*up), d)
    s /= np.linalg.norm(s)
    u = np.cross(d, s)
    V, T, uv = [], [], []

    def face(o, e1, e2, l1, l2):
        n = len(V)
        for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
            V.append(o + e1 * l1 * i + e2 * l2 * j)
            uv.append((l1 * i, l2 * j))
        T.extend([(n, n + 1, n + 2), (n, n + 2, n + 3)])
    c = a - s * w / 2 - u * h / 2
    face(c + s * w, d, u, L, h)
    face(c + d * L, -d, u, L, h)
    face(c + u * h + s * w, d, -s, L, w)
    face(c, d, s, L, w)
    face(c + d * L + s * w, -s, u, w, h)
    face(c, s, u, w, h)
    V, T = np.array(V), np.array(T)
    N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    mid = V[T].mean(1) - (a + b) / 2
    flip = (N * mid).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    return Piece(V, T, np.array(uv)[T], part, bone, smooth=False, **k)


def tube(pts, r, n=6, part=LEATHER, bone='hips', **k):
    """A rope or a rod through points; `r` one radius or one at each."""
    P = np.asarray(pts, np.float64)
    R = np.full(len(P), r) if np.isscalar(r) else np.asarray(r)
    d = np.gradient(P, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    s = np.cross(d, V3(0, 1, 0))
    bad = np.linalg.norm(s, axis=1) < .05
    s[bad] = np.cross(d[bad], V3(1, 0, 0))
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    u = np.cross(s, d)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    V, uv, T = [], [], []
    for i in range(len(P)):
        for j in range(n + 1):
            a = 2 * math.pi * j / n
            V.append(P[i] + (s[i] * math.cos(a) + u[i] * math.sin(a)) * R[i])
            uv.append((a * r if np.isscalar(r) else a * .03, run[i]))
    for i in range(len(P) - 1):
        for j in range(n):
            a, b, c, e = i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j
            T += [(a, c, b), (a, e, c)]
    V, T = np.array(V), np.array(T)
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    mid = V[T].mean(1)
    i = np.clip(T[:, 0] // (n + 1), 0, len(P) - 1)
    if ((f * (mid - P[i])).sum(1) < 0).mean() > .5:
        T = T[:, ::-1]
    return Piece(V, T, np.array(uv)[T], part, bone, **k)


def band(F, flesh, at, n, wide, off=.006, part=LEATHER, m=26, arc=None, most=9.0, up=(0, 1, 0), **k):
    """A strap round the body where a plane cuts it: from a point inside, along rays, to `off` above the skin; `arc`: only
    from one angle to another (degrees from `up`, towards the left)."""
    at, n = V3(*at), V3(*n)
    n = n / np.linalg.norm(n)
    u = V3(*up) - n * (V3(*up) @ n)
    u /= np.linalg.norm(u)
    s = np.cross(u, n)
    if s[0] < 0:
        s = -s
    a0, a1 = (0, 360) if arc is None else arc
    A = np.radians(np.linspace(a0, a1, m + 1))
    rows = []
    for w in (-wide / 2, 0, wide / 2):
        d = np.cos(A)[:, None] * u + np.sin(A)[:, None] * s
        P = np.tile(at + n * w, (m + 1, 1))
        t = np.zeros(m + 1)
        for _ in range(60):
            t = np.minimum(t + np.clip(off - F(P + d * t[:, None]), 0, .02) * .8, most)
            if (F(P + d * t[:, None]) >= off - 1e-4).all():
                break
        rows.append(P + d * t[:, None])
    R = np.array(rows)
    # Taut over hollows: a strap lies on what stands out.
    c = R[1].mean(0)
    for _ in range(6 if arc is None else 3):
        q = (np.roll(R, 1, 1) + np.roll(R, -1, 1)) / 2
        far = np.linalg.norm(q - c, axis=2) > np.linalg.norm(R - c, axis=2)
        if arc is not None:
            far[:, [0, -1]] = False
        R = np.where(far[..., None], q, R)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R[1], axis=0), axis=1))])
    V, uv, T = [], [], []
    for i in range(3):
        for j in range(m + 1):
            V.append(R[i][j])
            uv.append((wide * i / 2, run[j]))
    for i in range(2):
        for j in range(m):
            a, b, c2, d2 = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
            T += [(a, b, c2), (a, c2, d2)]
    V, T = np.array(V), np.array(T)
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if ((f * (V[T].mean(1) - R[1].mean(0))).sum(1) < 0).mean() > .5:
        T = T[:, ::-1]
    return Piece(V, T, np.array(uv)[T], part, flesh.weights(F.onto(V)), **k)


def ear(flesh, base, tip, wide, open_, bone, curl=2.3, part=COAT, bend=(0, 0, 0), keep=(150, 40, 12), droop=0.0):
    """An ear: a leaf rolled to a cone at its root, opening towards `open_`; its own bone, on the left, and its like."""
    out = []
    for side in (1, -1):
        m = V3(side, 1, 1) * flesh.s
        a, b, o, be = V3(*base) * m, V3(*tip) * m, V3(*open_) * V3(side, 1, 1), V3(*bend) * m
        d = b - a
        L = np.linalg.norm(d)
        o = o - d * (o @ d) / L ** 2
        o /= np.linalg.norm(o)
        q = np.cross(d / L, o)
        nu, nv = 9, 12
        V, uv, T, marks = [], [], [], []
        for i in range(nv + 1):
            t = i / nv
            w = wide * flesh.s * max(.10, (math.sin(math.pi * (.24 + .70 * t) ** 1.05)) ** .8 if t < 1 else .10) * .5
            c = curl * (1 - .55 * t)
            mid = a + d * t + be * math.sin(math.pi * t * .5) ** 2 - V3(0, 1, 0) * droop * flesh.s * max(0, t - .35) ** 1.5
            for j in range(nu + 1):
                g = (j / nu * 2 - 1) * c
                rad = w / max(math.sin(min(c, 1.57)), .3)
                V.append(mid + q * math.sin(g) * rad - o * (math.cos(g) - 1) * rad * -1 * .85)
                uv.append((g * rad, t * L))
                marks.append((.35 * (1 - abs(j / nu * 2 - 1)) * (1 - t) + .15, max(0, t - .72) * 2.4 + (abs(j / nu * 2 - 1) > .85) * .35, 0))
        for i in range(nv):
            for j in range(nu):
                e, f, g2, h2 = i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j
                T += [(e, f, g2), (e, g2, h2)]
        V, T = np.array(V), np.array(T)
        W = np.zeros((len(V), len(BONES)))
        t = np.repeat(np.arange(nv + 1) / nv, nu + 1)
        k = smoothstep(0, .22, t)
        W[:, BONES.index(bone if side > 0 else mirror(bone))] = k
        W[:, BONES.index('head')] = 1 - k
        # (Its back, away from the opening, is its outside.)
        f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if (f @ o).mean() > 0:
            T = T[:, ::-1]
        out.append(Piece(V, T, np.array(uv)[T], part, W, marks, keep=keep))
    return out


def eye(flesh, at, r, look=(1, .1, .35)):
    out = []
    for side in (1, -1):
        c = V3(*at) * V3(side, 1, 1) * flesh.s
        p = lathe([(0, r), (r * .5, r * .866), (r * .866, r * .5), (r, 0), (r * .8, -r * .6)], 12, (0, 0, 0), 'y', EYES, 'head', keep=(72, 12, 0))
        d = V3(*look) * V3(side, 1, 1)
        d /= np.linalg.norm(d)
        s = np.cross(d, V3(0, 1, 0))
        s /= np.linalg.norm(s)
        u = np.cross(s, d)
        p.V = c + (p.V[:, :1] * s + p.V[:, 2:] * u + p.V[:, 1:2] * d) * flesh.s
        # The coordinates of an eye: from its middle out, in shares of its size.
        q = (p.V - c) / (r * flesh.s)
        p.uv = np.stack([q @ s, q @ u], 1)[p.T]
        f = np.cross(p.V[p.T[:, 1]] - p.V[p.T[:, 0]], p.V[p.T[:, 2]] - p.V[p.T[:, 0]])
        if ((f * (p.V[p.T].mean(1) - c)).sum(1) < 0).mean() > .5:
            p.T, p.uv = p.T[:, ::-1], p.uv[:, ::-1]
        out.append(p)
    return out


def skin_uv(flesh, V, T, joints):
    """Coordinates that run with the hair: along each part of the body, and round it; cut where they meet themselves."""
    seg = [('hips', 'chest', 'z'), ('neck1', 'head', None), ('head', 'nose', None), ('tail1', 'tailend', None)]
    for s in ('_l', '_r'):
        seg += [('arm' + s, 'fore' + s, None), ('fore' + s, 'shin' + s, None), ('shin' + s, 'hoof' + s, None), ('thigh' + s, 'calf' + s, None), ('calf' + s, 'hock' + s, None), ('hock' + s, 'foot' + s, None)]
    c = V[T].mean(1)
    W = flesh.weights(c)
    of = {'hips': 0, 'loin': 0, 'chest': 0, 'blade_l': 0, 'blade_r': 0, 'neck1': 1, 'neck2': 1, 'head': 2, 'jaw': 2, 'ear_l': 2, 'ear_r': 2, 'tail1': 3, 'tail2': 3, 'tail3': 3}
    for i, s in enumerate(('_l', '_r')):
        for j, b in enumerate(('arm', 'fore', 'shin', 'thigh', 'calf', 'hock')):
            of[b + s] = 4 + i * 6 + j
        of['hoof' + s], of['foot' + s] = of['shin' + s], of['hock' + s]
    which = np.array([of[BONES[b]] for b in W.argmax(1)])
    uv = np.zeros((len(T), 3, 2))
    for k, (a, b, _) in enumerate(seg):
        m = which == k
        if not m.any():
            continue
        p, q = joints[a], joints[b]
        d = (q - p) / np.linalg.norm(q - p)
        # (Cut below or behind, where it is least seen.)
        ref = V3(0, 1, 0) if abs(d[1]) < .8 else V3(0, 0, 1)
        e1 = ref - d * (ref @ d)
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(d, e1)
        X = V[T[m]] - p
        ang = np.arctan2(X @ e2, X @ e1)
        mid = c[m] - p
        am = np.arctan2(mid @ e2, mid @ e1)[:, None]
        ang = am + (ang - am + np.pi) % (2 * np.pi) - np.pi
        r = np.linalg.norm(mid - (mid @ d)[:, None] * d, axis=1)
        r = np.median(r)
        uv[m] = np.stack([ang * r + k * .37, X @ d], -1)
    return uv


# --------------------------------------------------------------------------------------------------------- the animals
def equid(name):
    """A donkey 1.22 m at the withers, or a mule of 1.42."""
    mule = name == 'mule'
    f = Flesh(1.42 / 1.25 if mule else 1.22 / 1.25)
    c = f.cone
    slim = .94 if mule else 1.0  # (a mule is leaner for its height)
    # The trunk: ribs, belly, back, croup, breast.
    c((0, .905, .27), (0, .900, -.08), .268 * slim, .272 * slim, ('chest', 'loin'), .80, .06)
    c((0, .900, -.08), (0, .960, -.33), .270 * slim, .205, ('loin', 'hips'), .84, .06)
    c((0, .855, .06), (0, .885, -.20), .245 * slim, .20, ('chest', 'loin'), .92, .06)
    c((0, 1.155, .33), (0, 1.09, .06), .062, .075, 'chest', .62, .13)
    c((0, 1.075, .10), (0, 1.105, -.40), .10, .105, ('chest', 'hips'), 1.35, .10)
    c((.085, 1.02, -.40), (.075, .985, -.52), .165, .135, 'hips', .85, .08)
    c((.035, 1.10, -.36), (.03, 1.045, -.56), .10, .08, 'hips', 1.0, .07)
    c((.10, 1.075, -.30), (.13, 1.03, -.30), .05, .04, 'hips', 1.0, .07)  # the point of the hip
    c((0, .95, .30), (0, .925, .435), .195, .140, 'chest', .86, .07)
    c((.072, .84, .440), (.066, .745, .405), .072, .064, 'chest', 1.0, .05)
    # The forelegs.
    c((.10, 1.10, .27), (.150, .825, .46), .060, .078, 'blade_l', .78, .07)
    c((.105, 1.05, .20), (.145, .86, .32), .060, .085, 'blade_l', .70, .07)
    c((.140, .92, .30), (.150, .735, .335), .100, .062, ('blade_l', 'arm_l'), .74, .06)
    c((.150, .825, .455), (.150, .710, .345), .074, .068, 'arm_l', .85, .05)
    c((.150, .700, .335), (.138, .425, .348), .0660, .0385, 'fore_l', .82, .04)
    c((.152, .660, .372), (.142, .520, .368), .040, .026, 'fore_l', .85, .04)
    c((.142, .735, .270), (.146, .690, .285), .026, .030, 'fore_l', .8, .03)  # the elbow
    c((.137, .425, .352), (.135, .372, .352), .0415, .036, ('fore_l', 'shin_l'), .92, .025)
    c((.136, .400, .318), (.136, .385, .318), .018, .016, 'shin_l', .9, .02)
    c((.135, .375, .352), (.134, .185, .350), .0265, .0250, 'shin_l', .88, .02)
    c((.135, .360, .326), (.134, .190, .328), .0155, .0165, 'shin_l', .8, .018)
    c((.134, .170, .344), (.134, .150, .346), .0350, .0330, 'shin_l', .90, .02)
    c((.134, .152, .348), (.134, .080, .383), .0290, .0330, ('shin_l', 'hoof_l'), .92, .02)
    c((.228, 1.06, .40), (.252, .90, .53), .052, .056, 'blade_l', 1, .06, cut=True)  # before the blade
    c((.235, .985, .375), (.238, .86, .40), .030, .034, 'arm_l', 1, .04, cut=True)  # between shoulder and arm
    for i in range(6):  # the ribs, hardly seen
        z = .13 - .062 * i
        c((.209 * slim, .97, z), (.196 * slim, .80, z - .05), .012, .010, 'chest' if i < 3 else 'loin', 1, .03)
    c((.262, 1.00, -.235), (.252, .86, -.275), .060, .050, 'loin', 1, .06, cut=True)  # the hollow of the flank
    # The hind legs.
    c((.105, .985, -.42), (.140, .720, -.275), .158, .098, 'thigh_l', .70, .07)
    c((.095, 1.00, -.545), (.112, .690, -.475), .088, .062, 'thigh_l', .78, .06)
    c((.125, .86, -.30), (.147, .715, -.235), .085, .060, 'thigh_l', .75, .06)
    c((.232, .86, -.445), (.205, .70, -.425), .035, .035, 'thigh_l', 1, .05, cut=True)  # between the thigh's two parts
    c((.146, .705, -.262), (.120, .500, -.475), .080, .043, 'calf_l', .74, .05)
    c((.128, .690, -.370), (.118, .545, -.510), .064, .028, 'calf_l', .66, .05)
    c((.115, .600, -.520), (.112, .535, -.568), .019, .024, ('calf_l', 'hock_l'), .8, .03)
    c((.116, .490, -.520), (.112, .400, -.522), .0445, .0370, ('calf_l', 'hock_l'), .80, .03)
    c((.112, .400, -.520), (.112, .190, -.503), .0290, .0265, 'hock_l', .86, .02)
    c((.112, .400, -.548), (.112, .195, -.527), .0165, .0170, 'hock_l', .8, .018)
    c((.112, .172, -.502), (.112, .152, -.498), .0350, .0330, 'hock_l', .90, .02)
    c((.112, .154, -.496), (.112, .080, -.462), .0295, .0335, ('hock_l', 'foot_l'), .92, .02)
    # The neck, thicker in a mule.
    n = 1.10 if mule else 1.0
    c((0, 1.000, .38), (0, 1.165, .59), .168 * n, .112 * n, ('chest', 'neck1'), .60, .09)
    c((0, 1.165, .59), (0, 1.325, .765), .112 * n, .082, ('neck1', 'neck2'), .66, .06)
    c((0, .92, .47), (0, 1.235, .755), .065, .045, ('chest', 'neck2'), .85, .07)
    c((.05, 1.13, .50), (.045, 1.30, .74), .055, .045, ('neck1', 'neck2'), .75, .07)
    c((0, 1.225, .385), (0, 1.425, .745), .040, .035, ('chest', 'neck2'), .55, .08)
    # The head, long and heavy: along d, the brow's side n.
    h = .93 if mule else 1.0
    o, d, u = V3(0, 1.372, .815), V3(0, -.788, .616), V3(0, .616, .788)
    q = lambda a, b, x=0.0: tuple(o + d * a * h + u * b * h + V3(x * h, 0, 0))
    c(q(0, 0), q(.15, .004), .083, .088, 'head', .80, .05)
    c(q(.13, .010), q(.43, -.002), .080, .050, 'head', .70, .05)
    c(q(.03, -.052, .025), q(.19, -.062, .030), .062, .058, ('head', 'jaw'), .72, .05)
    c(q(.18, -.055, .012), q(.42, -.030, .012), .048, .032, 'jaw', .85, .05)
    c(q(.415, -.002), q(.470, -.006), .056, .052, 'head', .88, .04)
    c(q(.485, .004), q(.503, -.004), .040, .034, 'head', 1.12, .03)
    c(q(.455, -.043), q(.478, -.040), .030, .026, 'jaw', 1.1, .022)
    c(q(.135, .045, .050), q(.185, .034, .052), .030, .027, 'head', .9, .03)  # over the eye
    c(q(.17, -.004, .062), q(.32, -.010, .036), .022, .018, 'head', .8, .04)  # the cheek's ridge
    c(q(.462, .022, .024), q(.480, .012, .028), .022, .018, 'head', .8, .02)
    c(q(.492, .016, .034), q(.462, .034, .040), .0125, .0075, 'head', .9, .008, cut=True)  # the nostrils
    c(q(.515, -.024, 0), q(.505, -.026, .030), .0050, .0050, 'head', 1, .006, cut=True)  # the mouth
    c(q(.505, -.026, .030), q(.430, -.036, .050), .0050, .0040, 'head', 1, .006, cut=True)
    c(q(.168, .012, .078), q(.177, .010, .078), .0200, .0200, 'head', 1, .008, cut=True)
    c(q(.150, .030, .064), q(.190, .022, .064), .0075, .0075, 'head', 1, .010)  # the eyelids
    c(q(.152, -.002, .064), q(.190, -.004, .062), .0065, .0065, 'head', 1, .010)
    c(q(.20, -.10, .042), q(.10, -.105, .050), .014, .020, 'jaw', .8, .03)  # the jaw's edge
    c(q(.23, .004, .044), q(.40, .010, .034), .012, .010, 'head', .9, .03)  # along the nose
    # The tail's root.
    c((0, 1.075, -.590), (0, .985, -.668), .038, .028, 'tail1', .95, .05)
    c((0, .985, -.668), (0, .800, -.690), .028, .021, ('tail1', 'tail2'), .95, .02)
    s = f.s
    J = dict(hips=(0, 1.03, -.40), loin=(0, 1.06, -.14), chest=(0, 1.05, .14), neck1=(0, 1.05, .42), neck2=(0, 1.205, .61), head=(0, 1.372, .800), jaw=q(.06, -.06),
             ear_l=(.045, 1.445, .775), tail1=(0, 1.075, -.595), tail2=(0, .960, -.675), tail3=(0, .780, -.690), nose=q(.50, 0), tailend=(0, .50, -.68),
             blade_l=(.09, 1.10, .26), arm_l=(.150, .825, .455), fore_l=(.150, .705, .335), shin_l=(.137, .400, .350), hoof_l=(.134, .160, .346),
             thigh_l=(.105, .985, -.42), calf_l=(.146, .712, -.255), hock_l=(.114, .490, -.520), foot_l=(.112, .160, -.500))
    for k in list(J):
        if k.endswith('_l'):
            J[mirror(k)] = V3(*J[k]) * V3(-1, 1, 1)
    J = {k: V3(*v) * s for k, v in J.items()}
    F = f.field(.0042)
    V, T = F.mesh()
    # Light at the muzzle, round the eyes, under the belly and inside the legs; dark towards the hooves.
    a = (V / s - o) @ d / h
    N = F.way(V)
    b = (V / s - o) @ u / h
    onhead = f.weights(V)[:, [BONES.index('head'), BONES.index('jaw')]].sum(1)
    y, z = V[:, 1] / s, V[:, 2] / s
    e = np.linalg.norm(np.abs(V) / s * V3(1, 1, 1) - V3(*q(.172, .011, .070)), axis=1)
    pale = np.maximum.reduce([smoothstep(.345, .40, a) * onhead, smoothstep(.050, .026, e) * .24 * onhead,
                              smoothstep(-.45, -.85, N[:, 1]) * smoothstep(.55, .70, y) * smoothstep(-.50, -.3, z) * smoothstep(.5, .3, z),
                              smoothstep(-.3, -.8, N[:, 0] * np.sign(V[:, 0])) * smoothstep(.42, .62, y) * (y < 1) * .7])
    dark = np.maximum(smoothstep(.13, .09, y) * .8, smoothstep(.482, .500, a) * smoothstep(-.02, .01, b) * onhead * .75)
    dark = np.maximum(dark, smoothstep(.0165, .0115, Flesh.one((V3(*q(.492, .016, .034)), V3(*q(.462, .034, .040)), 0, 0, 1, 0, 0, 0), np.abs(V) / s)[0]) * onhead)
    dark = np.maximum(dark, smoothstep(.0290, .0225, e) * onhead * .9)  # the lids' edge
    lip = -.024 - (.512 - a) * .15  # the line between the lips
    mouth = smoothstep(.0050, .0022, np.abs(b - lip)) * smoothstep(.425, .440, a)
    dark = np.maximum(dark, mouth * onhead * .8)
    out = [Piece(V, T, skin_uv(f, V, T, J), COAT, soften(T, f.weights(V), 25), np.stack([pale, dark, np.zeros(len(V))], 1), keep=(10500, 2300, 420), field=F)]
    out += eye(f, q(.1725, .0110, .0620), .0205, (1, .22, .42))
    L = .205 if mule else .275
    out += ear(f, (.040, 1.430, .772), (.040 + L * .30, 1.430 + L * .93, .772 - L * .16), .072 if mule else .082, (.55, .10, .85), 'ear_l')
    # The hooves.
    for x, z0, bone, tilt in ((.134, .400, 'hoof_l', 0), (.112, -.445, 'foot_l', 0)):
        for sd in (1, -1):
            p = lathe([(0, .088), (.030, .088), (.0365, .080), (.0365, .080), (.0475, .003), (.0475, .003), (0, .0)], 14, (0, 0, 0), 'y', HOOF, bone if sd > 0 else mirror(bone), keep=(140, 40, 10), squash=(.92, 1.1))
            p.V[:, 2] -= (p.V[:, 1] - 0) * .36
            p.V = (p.V + V3(x * sd, 0, z0)) * s
            out.append(p)
    # The mane, short and upright; the tail's tuft.
    M = []
    top = [(1.232, .30), (1.262, .42), (1.318, .52), (1.392, .625), (1.462, .725), (1.488, .785), (1.462, .845)]
    for i in range(25):
        t = i / 24 * (len(top) - 1)
        k = min(int(t), len(top) - 2)
        M.append(V3(0, *top[k]) * (1 - t + k) + V3(0, *top[k + 1]) * (t - k))
    M = F.onto(np.array(M) * s, 0, 14)
    N = F.way(M)
    N[:, 0] = 0
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    V, uv, T = [], [], []
    for i, (p, n2) in enumerate(zip(M, N)):
        hgt = (.030 if mule else .048) * s * math.sin(math.pi * min(1, .12 + i / 24 * .95)) ** .5
        for j, (x, up) in enumerate(((.022, -.014), (.017, hgt * .55), (.004, hgt), (-.004, hgt), (-.017, hgt * .55), (-.022, -.014))):
            V.append(p + n2 * up + V3(x * s, 0, 0))
            uv.append((i * .02, (up if j < 3 else .1 - up)))
    for i in range(24):
        for j in range(5):
            a_, b_ = i * 6 + j, (i + 1) * 6 + j
            T += [(a_, b_, b_ + 1), (a_, b_ + 1, a_ + 1)]
    V, T = np.array(V), np.array(T)
    fv = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (fv * (V[T].mean(1) - M.mean(0) + V3(0, .1, -.1))).sum() < 0:
        T = T[:, ::-1]
    out.append(Piece(V, T, np.array(uv)[T], HAIR, f.weights(F.onto(V)), keep=(230, 60, 12)))
    tl = [(0, .84, -.690), (0, .74, -.694), (0, .60, -.690), (0, .47, -.682), (0, .40, -.678)] if not mule else [(0, .97, -.678), (0, .82, -.70), (0, .62, -.70), (0, .45, -.69), (0, .36, -.685)]
    rad = (.022, .034, .042, .030, .004) if not mule else (.028, .044, .050, .036, .004)
    p = tube(np.array(tl) * s, np.array(rad) * s, 9, HAIR, 'tail3', keep=(130, 40, 10))
    if mule:
        w = smoothstep(.98, .80, p.V[:, 1] / s)
        p.W = np.zeros((len(p.V), len(BONES)))
        p.W[:, BONES.index('tail2')], p.W[:, BONES.index('tail3')] = 1 - w, w
    out.append(p)
    out += tack(f, F, J, q, s, mule)
    return out, J


def tack(f, F, J, q, s, mule):
    """What they wear: always a halter; at the mill a blindfold and a breast strap; under the yoke a collar; a pack
    saddle with baskets, jars or sacks."""
    out = []
    b = lambda at, n, wide, **k: out.append(band(F, f, V3(*at) * s, n, wide * s, **k))
    d, u = V3(0, -.788, .616), V3(0, .616, .788)
    # The halter: over the nose, behind the ears and under the jaw, a strap between them on each cheek.
    b(q(.335, -.02), d, .020, off=.003, keep=(150, 40, 0))
    b(q(.075, -.02), d * .74 + u * .67, .020, off=.003, most=.19 * s, keep=(150, 40, 0))
    for sd in (1, -1):
        P = [V3(*q(.105 + .23 * t, -.048 + .030 * t, .05 * sd)) * s for t in np.linspace(0, 1, 7)]
        P = np.array([V3(p[0] * 1, p[1], p[2]) for p in P])
        P = F.onto(P + V3(.04 * sd, 0, 0), .003, 14)
        out.append(strap(P, F.way(P), .018 * s, LEATHER, f.weights(P), keep=(24, 12, 0)))
    # The blindfold at the mill: a cloth over the eyes; a padded strap round the breast and a surcingle that holds it.
    b(q(.172, -.01), d, .090, off=.009, part=CLOTH, gear=MILL, arc=(-118, 118), most=.13 * s, m=24, keep=(200, 60, 20), up=tuple(u))
    b(q(.172, -.01), d, .022, off=.004, part=CLOTH, gear=MILL, most=.125 * s, keep=(150, 30, 0), up=tuple(u))
    b((0, .915, .12), (0, 1, -.10), .070, off=.007, gear=MILL, m=30, arc=(-92, 92), up=(0, 0, 1), keep=(200, 60, 20))
    b((0, .90, .10), (0, 0, 1), .060, off=.005, gear=MILL, keep=(200, 60, 20))
    # Under the yoke: a padded collar before the withers and a girth.
    b((0, 1.02, .40), (0, .62, .80), .085, off=.012, gear=YOKE, m=30, keep=(220, 70, 24))
    b((0, .90, .17), (0, 0, 1), .055, off=.005, gear=YOKE, keep=(200, 50, 0))
    # The pack saddle: a cloth over the back, two wooden arches with boards between them, a girth, a strap behind.
    b((0, .92, -.03), (0, 0, 1), .56, off=.012, part=CLOTH, gear=PACK, arc=(-98, 98), m=22, keep=(150, 60, 24))
    b((0, .90, .04), (0, 0, 1), .055, off=.007, gear=PACK, keep=(180, 50, 0))
    b((0, .93, -.42), (0, .52, 1), .040, off=.005, gear=PACK, arc=(95, 265), m=20, keep=(90, 30, 0))
    for z in (.14, -.20):
        top = 1.215 if z > 0 else 1.215
        for sd in (1, -1):
            out.append(beam(V3(-.05 * sd, top + .10, z) * s, V3(.225 * sd, top - .245, z) * s, .045 * s, .032 * s, WOOD, 'chest' if z > 0 else 'loin', (0, 0, 1), gear=PACK, keep=(12, 12, 0)))
    for sd in (1, -1):
        for x, y in ((.115, 1.112), (.200, 1.005)):
            out.append(beam(V3(x * sd, y, .20) * s, V3(x * sd, y, -.26) * s, .075 * s, .018 * s, WOOD, 'loin', (.6 * sd, .8, 0), gear=PACK, keep=(12, 12, 6)))
    for sd in (1, -1):
        # Two baskets of woven willow, with what is in them.
        at = V3(.350 * sd, .64, -.03) * s
        r = lambda t: .138 + .030 * t + .022 * math.sin(math.pi * t)
        out.append(lathe([(0, .02), (.125, 0), (.138, 0), (.138, 0), *[(r(t), .42 * t) for t in np.linspace(.12, 1, 6)], (.180, .425), (.182, .442), (.158, .442), (.150, .37)], 18, (0, 0, 0), 'y', BASKET, 'loin', gear=BASKETS, keep=(330, 110, 30), squash=(.86, 1.18)))
        out[-1].V = out[-1].V * s + at
        out.append(heap(.155 * s, .09 * s, at + V3(0, .385, 0) * s, (.86, 1.18), BASKETS, STRAW if sd > 0 else CLOTH))
        # Or two amphorae on each side, in a net of straw rope.
        for z in (.10, -.17):
            out.append(jar(V3(.355 * sd, .50, z) * s, .92 * s, JARS, 'loin', lean=.10 * -sd))
        # Or a sack across each side.
        out.append(sack(V3(.335 * sd, .80, -.03) * s, .30 * s, .145 * s, SACKS, 'loin', sd))
        for z in (.12, -.18):
            pts = [V3(.05 * sd, 1.29, z), V3(.20 * sd, 1.10, z), V3(.37 * sd, .97, z * .9), V3(.42 * sd, .80, z * .9)]
            out.append(tube(np.array(pts) * s, .008 * s, 5, STRAW, 'loin', gear=PACK, keep=(30, 12, 0)))
    return out


def strap(P, N, wide, part, W, **k):
    """A flat strap along points, lying on the skin."""
    d = np.gradient(P, axis=0)
    sd = np.cross(N, d)
    sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
    n = len(P)
    V = np.concatenate([P - sd * wide / 2, P + sd * wide / 2])
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    uv = np.concatenate([np.stack([np.zeros(n), run], 1), np.stack([np.full(n, wide), run], 1)])
    T = np.array([t for i in range(n - 1) for t in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))])
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (f * N[np.minimum(T[:, 0] % n, n - 1)]).sum() < 0:
        T = T[:, ::-1]
    return Piece(V, T, uv[T], part, np.concatenate([W, W]), **k)


def lump(p, seed):
    """A little unevenness, smooth."""
    x, y, z = (p * 1.0).T
    return (np.sin(x * 23 + seed) * np.cos(y * 19 + seed * 2.1) + np.sin(z * 27 + seed * 1.7) * np.cos(x * 31 - seed) + np.sin(y * 41 + z * 17 + seed * 3)) / 3


def heap(r, h, at, squash, gear, part, bone='loin', keep=(150, 40, 12)):
    p = lathe([(r * math.cos(a), h * math.sin(a)) for a in np.linspace(0, math.pi / 2, 7)], 18, (0, 0, 0), 'y', part, bone, gear=gear, keep=keep, squash=squash)
    p.V += p.V * (lump(p.V * 1.6, r * 90) * .22)[:, None]
    p.V += at
    return p


def jar(at, h, gear, bone, lean=0.0, keep=(260, 80, 24), axis=None):
    """A wine amphora with a pointed foot, two handles and a stopper."""
    k = h / 1.0
    prof = [(.001, 0), (.030, .02), (.040, .08), (.110, .22), (.142, .40), (.148, .56), (.128, .68), (.062, .76), (.048, .80), (.046, .93), (.060, .95), (.060, .985), (.040, .985), (.001, .975)]
    p = lathe([(r * k, y * k) for r, y in prof], 14, (0, 0, 0), 'y', CLAY, bone, gear=gear, keep=keep)
    parts = [p]
    for sd in (1, -1):
        parts.append(tube(np.array([(0, .93, .045 * sd), (0, .925, .105 * sd), (0, .88, .125 * sd), (0, .78, .118 * sd), (0, .70, .100 * sd)]) * k, .013 * k, 5, CLAY, bone, gear=gear, keep=(40, 10, 0)))
    q = joined(parts)
    c, si = math.cos(lean), math.sin(lean)
    V = q.V.copy()
    V[:, 0], V[:, 1] = q.V[:, 0] * c - q.V[:, 1] * si, q.V[:, 0] * si + q.V[:, 1] * c
    if axis == 'z':  # lying down
        V = V[:, [0, 2, 1]] * V3(1, -1, 1)
    q.V = V + at
    return q


def joined(ps):
    """Pieces of one kind of gear as one."""
    V, T, uv, part, W, marks, k = [], [], [], [], [], [], 0
    for p in ps:
        V.append(p.V)
        T.append(p.T + k)
        uv.append(p.uv)
        part.append(p.part)
        W.append(p.W)
        marks.append(p.marks)
        k += len(p.V)
    return Piece(np.concatenate(V), np.concatenate(T), np.concatenate(uv), np.concatenate(part), np.concatenate(W), np.concatenate(marks), ps[0].gear, tuple(sum(p.keep[i] for p in ps) for i in range(3)), ps[0].smooth)


def sack(at, L, r, gear, bone, sd=1, lie=True, keep=(230, 70, 20)):
    """A tied sack of grain, lying along the animal (or on a cart's floor)."""
    prof = [(.001, -L)] + [(r * (max(1e-3, 1 - abs(t) ** 3.2) ** .5), L * t) for t in np.linspace(-.985, .93, 11)] + [(r * .30, L * .985), (r * .34, L * 1.06), (r * .001, L * 1.08)]
    p = lathe(prof, 14, (0, 0, 0), 'z', SACK, bone, gear=gear, keep=keep, squash=(.85, 1.1))
    p.V *= (1 + lump(p.V, L * 40 + sd * 3 + at[2] * 9) * .11)[:, None]
    if gear == SACKS and sd:
        p.V[:, 1] *= 1.35
    p.V += at
    return p


def dog(name):
    """A dog of middling size, light and long in the leg; or a heavy guard dog of the kind the Romans called Molossian."""
    big = name == 'mastiff'
    H = .67 if big else .52
    f = Flesh(H / .60)
    c = f.cone
    m = 1.30 if big else 1.0  # how thickset
    lg = 1.24 if big else 1.0
    c((0, .462, .135), (0, .472, .00), .128 * m ** .6, .112 * m ** .6, ('chest', 'loin'), .74 * m ** .5, .04)
    c((0, .478, .00), (0, .518, -.16), .102 * m ** .7, .062 * m, ('loin', 'hips'), .84, .04)
    c((0, .560, .13), (0, .553, -.22), .036, .044, ('chest', 'hips'), 1.25, .05)
    c((.030, .575, .15), (.028, .56, .08), .022, .018, 'chest', 1, .04)
    c((.040, .505, -.200), (.034, .485, -.270), .078, .058, 'hips', .85, .04)
    c((0, .468, .17), (0, .465, .245), .100 * m ** .5, .068 * m ** .5, 'chest', .86, .04)
    # The forelegs.
    c((.045, .560, .130), (.074, .440, .232), .030, .038, 'blade_l', .75, .04)
    c((.066, .490, .150), (.076, .385, .150), .050 * lg, .032 * lg, ('blade_l', 'arm_l'), .72, .035)
    c((.074, .440, .230), (.077, .372, .148), .036 * lg, .033 * lg, 'arm_l', .85, .03)
    c((.077, .368, .146), (.072, .152, .164), .0315 * lg, .0165 * lg, 'fore_l', .84, .025)
    c((.075, .392, .118), (.076, .368, .122), .013, .015, 'fore_l', .8, .015)
    c((.072, .156, .164), (.072, .126, .167), .0190 * lg, .0175 * lg, ('fore_l', 'shin_l'), .95, .012)
    c((.072, .130, .166), (.072, .050, .183), .0160 * lg, .0165 * lg, 'shin_l', 1.05, .012)
    # The hind legs.
    c((.058, .475, -.200), (.080, .340, -.128), .076 * m ** .4, .046 * lg, 'thigh_l', .68, .04)
    c((.054, .470, -.272), (.068, .320, -.226), .045, .028 * lg, 'thigh_l', .75, .035)
    c((.081, .335, -.126), (.070, .160, -.282), .0375 * lg, .0170 * lg, 'calf_l', .76, .03)
    c((.074, .315, -.185), (.069, .215, -.275), .026 * lg, .012 * lg, 'calf_l', .7, .025)
    c((.069, .215, -.282), (.069, .166, -.318), .0095, .0125, ('calf_l', 'hock_l'), .85, .015)
    c((.070, .165, -.292), (.070, .130, -.292), .0195 * lg, .0170 * lg, ('calf_l', 'hock_l'), .85, .014)
    c((.070, .138, -.291), (.070, .050, -.266), .0155 * lg, .0160 * lg, 'hock_l', 1.0, .012)
    # The paws, four toes each.
    for x, z, a, b in ((.072, .186, 'shin_l', 'hoof_l'), (.070, -.262, 'hock_l', 'foot_l')):
        c((x, .040, z), (x, .024, z + .030), .0205 * lg, .0190 * lg, (a, b), 1.12, .012)
        for i, dx in enumerate((-.0205, -.0072, .0072, .0205)):
            zz = z + (.044 if abs(dx) < .01 else .036)
            c((x + dx * lg, .0165, zz - .008), (x + dx * lg, .0145, zz + .010), .0118 * lg, .0098 * lg, b, .85, .005)
    # The neck and the head.
    c((0, .500, .195), (0, .605, .315), .088 * m ** .7, .060 * m, ('chest', 'neck1'), .82, .045)
    c((0, .605, .315), (0, .672, .378), .060 * m, .053 * m, ('neck1', 'neck2'), .88, .035)
    o, d, u = V3(0, .690, .385), V3(0, -.300, .954), V3(0, .954, .300)
    w = 1.34 if big else 1.0
    q = lambda a, b, x=0.0: tuple(o + d * a + u * b + V3(x, 0, 0))
    c(q(-.005, .002), q(.050, .004), .056 * w, .050 * w, 'head', .94, .03)
    c(q(.055, -.010), q(.160 if not big else .142, -.018), .038 * w, .0250 * (1.65 if big else 1), 'head', .90 if not big else 1.0, .028)
    c(q(.035, -.022, .030), q(.090, -.022, .018), .027 * w, .019 * w, ('head', 'jaw'), .9, .025)
    c(q(.045, -.046 * w ** .6), q(.145 if not big else .130, -.043 * w ** .5), .020 * w, .0125 * (1.7 if big else 1), 'jaw', 1.1, .014)
    c(q(.066, .032 * w, .028 * w), q(.082, .025 * w, .026 * w), .0115 * w, .010 * w, 'head', 1, .016)  # the brows
    if big:  # the hanging lips
        c(q(.062, -.050, .040), q(.136, -.052, .026), .017, .017, 'head', .6, .018)
    n0 = .158 if not big else .166
    c(q(n0, -.004), q(n0 + .012, -.006), .0125 * w, .0105 * w, 'head', 1.12, .008)
    c(q(n0 + .018, -.004, .0085), q(n0 + .010, .000, .013), .0032, .0026, 'head', 1, .004, cut=True)
    ex = .044 if not big else .0545  # how far apart the eyes are
    c(q(.077, .0185, ex), q(.083, .0175, ex), .0100, .0100, 'head', 1, .005, cut=True)
    c(q(.066, .0255, ex - .007), q(.092, .0265 if not big else .0235, ex - .011), .0050, .0044, 'head', 1, .006)
    # The tail: carried up in a curve, or hanging.
    T0 = [(0, .543, -.285), (0, .560, -.345), (0, .610, -.410), (0, .680, -.440), (0, .735, -.420)] if not big else [(0, .540, -.285), (0, .500, -.335), (0, .400, -.372), (0, .310, -.392), (0, .245, -.420)]
    R = [.021, .0165, .0150, .0125, .0070] if not big else [.026, .020, .0155, .0115, .0070]
    for i, bn in enumerate((('tail1', 'tail1'), ('tail1', 'tail2'), ('tail2', 'tail3'), ('tail3', 'tail3'))):
        c(T0[i], T0[i + 1], R[i], R[i + 1], bn, 1, .012)
    s = f.s
    J = dict(hips=(0, .505, -.215), loin=(0, .535, -.080), chest=(0, .530, .075), neck1=(0, .535, .215), neck2=(0, .620, .325), head=(0, .682, .378), jaw=q(.030, -.030),
             ear_l=(.030, .735, .365), tail1=T0[0], tail2=T0[2], tail3=T0[3], nose=q(n0 + .02, -.006), tailend=T0[4],
             blade_l=(.045, .560, .130), arm_l=(.075, .440, .230), fore_l=(.077, .372, .146), shin_l=(.072, .145, .165), hoof_l=(.072, .042, .186),
             thigh_l=(.060, .475, -.200), calf_l=(.081, .338, -.126), hock_l=(.070, .155, -.288), foot_l=(.070, .042, -.262))
    for k in list(J):
        if k.endswith('_l'):
            J[mirror(k)] = V3(*J[k]) * V3(-1, 1, 1)
    J = {k: V3(*v) * s for k, v in J.items()}
    F = f.field(.0026 if big else .0021)
    V, T = F.mesh()
    P = V / s
    a, b = (P - o) @ d, (P - o) @ u
    N = F.way(V)
    WW = f.weights(V)
    onhead = WW[:, [BONES.index('head'), BONES.index('jaw')]].sum(1)
    e = np.linalg.norm(np.abs(P) - V3(*q(.080, .0175, ex - .004)), axis=1)
    # Light: the muzzle's sides, the throat and breast, the belly, the paws, the tail's end; dark: nose, lips, lids, pads.
    pale = np.maximum.reduce([smoothstep(.085, .115, a) * smoothstep(.004, -.012, b) * onhead, smoothstep(-.25, -.75, N[:, 1]) * smoothstep(.30, .38, P[:, 1]) * .9,
                              smoothstep(.12, .05, P[:, 1]) * .85, smoothstep(.05, .0, np.abs(P[:, 0])) * smoothstep(.20, .26, P[:, 2]) * smoothstep(.56, .50, P[:, 1]) * (1 - onhead),
                              np.linalg.norm(P - V3(*T0[4]), axis=1) < .05])
    dark = np.maximum.reduce([smoothstep(.0175, .0135, np.linalg.norm(P - V3(*q(n0 + .008, -.004)), axis=1)) * onhead, smoothstep(.0128, .0105, e) * onhead,
                              smoothstep(.0030, .0014, np.abs(b + .030 + (n0 - a) * .05)) * smoothstep(.070, .080, a) * onhead * .85, smoothstep(.009, .004, P[:, 1]) * .8])
    if big:
        dark = np.maximum(dark, smoothstep(.055, .085, a) * onhead * .8)  # a black mask
        pale *= .55
    nose = smoothstep(.0165, .0130, np.linalg.norm(P - V3(*q(n0 + .008, -.004)), axis=1)) * onhead
    part = np.where(nose[T].mean(1) > .5, NOSE, COAT)
    out = [Piece(V, T, skin_uv(f, V, T, J), part, soften(T, f.weights(V, .022), 60), np.stack([np.clip(pale, 0, 1), dark, np.zeros(len(V))], 1), keep=(8200, 1700, 330), field=F)]
    out += eye(f, q(.0790, .0168, ex - .0105), .0112, (1, .12, .80))
    if big:
        out += ear(f, (.050, .752, .372), (.088, .668, .402), .066, (-.75, -.1, .45), 'ear_l', .75, bend=(.020, .026, .004), droop=.01)
    else:
        out += ear(f, (.029, .722, .366), (.049, .795, .360), .044, (.55, .05, .85), 'ear_l', 1.6, bend=(.005, .008, .012), droop=.07)
    # The collar, with a bronze ring for the chain.
    at = V3(0, .612, .318)
    n = V3(0, .55, .80)
    out.append(band(F, f, at * s, n, .030, off=.004, gear=COLLAR, m=24, most=.12, keep=(180, 50, 12)))
    ring = np.array([V3(math.cos(t) * .016, math.sin(t) * .016, 0) for t in np.linspace(0, 2 * math.pi, 11)])
    neck = out[-1].V[(out[-1].V[:, 2] - .6 * out[-1].V[:, 1]).argmax()]
    out.append(tube(ring + neck + V3(0, -.014, -.004), .0032, 5, BRONZE, 'neck1', gear=COLLAR, keep=(80, 0, 0)))
    return out, J


def wheel(x, sd):
    """A wheel of ten spokes with an iron tyre, 1.16 m across."""
    R, w, bone = .58, .070, 'arm_l' if sd > 0 else 'arm_r'
    at = (x * sd, R, 0)
    out = [lathe([(.505, -w / 2), (R - .012, -w / 2), (R - .012, -w / 2), (R - .012, w / 2), (R - .012, w / 2), (.505, w / 2), (.505, w / 2), (.505, -w / 2)], 30, at, 'x', WOOD, bone, keep=(360, 180, 0))]
    out.append(lathe([(R - .012, -w * .46), (R, -w * .46), (R, -w * .46), (R, w * .46), (R, w * .46), (R - .012, w * .46)], 30, at, 'x', IRON, bone, keep=(300, 120, 0)))
    out.append(lathe([(0, -.17), (.055, -.17), (.055, -.17), (.075, -.06), (.095, -.05), (.095, .05), (.075, .06), (.055, .17), (.055, .17), (0, .17)], 14, at, 'x', WOOD, bone, keep=(220, 70, 0)))
    out.append(lathe([(.060, -.150), (.066, -.150), (.066, -.115), (.066, -.115), (.060, -.115)], 14, at, 'x', IRON, bone, keep=(100, 0, 0)))
    for i in range(10):
        a = 2 * math.pi * i / 10
        d = V3(0, math.cos(a), math.sin(a))
        out.append(beam(V3(*at) + d * .080, V3(*at) + d * .515, .034, .046, WOOD, bone, (1, 0, 0), keep=(12, 12, 0)))
    # Far off: a wheel's outline and a disc of spokes.
    out.append(lathe([(.50, -w / 2), (R, -w / 2), (R, -w / 2), (R, w / 2), (R, w / 2), (.50, w / 2)], 14, at, 'x', WOOD, bone, keep=(0, 0, 84)))
    for i in range(5):
        a = math.pi * i / 5
        d = V3(0, math.cos(a), math.sin(a))
        out.append(beam(V3(*at) - d * .52, V3(*at) + d * .52, .05, .05, WOOD, bone, (1, 0, 0), keep=(0, 0, 12)))
    return out


def cart():
    """A two-wheeled cart: a floor on two beams that run forward to the pole, boarded sides, and the yoke for a pair."""
    out = [*wheel(.72, 1), *wheel(.72, -1)]
    B = lambda a, b, w, h, up=(0, 1, 0), g=0, keep=(12, 12, 12), part=WOOD: out.append(beam(a, b, w, h, part, 'hips', up, gear=g, keep=keep))
    B((-.66, .58, 0), (.66, .58, 0), .075, .085)
    B((0, .655, -.98), (0, .655, .80), .09, .09)
    for sd in (1, -1):
        B((.40 * sd, .675, -1.00), (.40 * sd, .675, 1.00), .075, .10)
        B((.34 * sd, .66, .94), (.055 * sd, .705, 1.62), .06, .07, keep=(12, 12, 0))
        # The sides: posts, two rails, boards between them.
        for z in (-.92, -.31, .31, .92):
            B((.505 * sd, .70, z), (.545 * sd, 1.18, z), .045, .045, (0, 0, 1), keep=(12, 12, 0))
        for y, x in ((.84, .508), (.985, .519), (1.13, .531)):
            B((x * sd, y, -.98), (x * sd, y, .98), .020, .115, keep=(12, 12, 12 if y == .985 else 0))
    for y in (.84, .985, 1.13):
        B((-.50, y, .97), (.50, y, .97), .020, .115, keep=(12, 12, 0))
        if y < 1:
            B((-.50, y, -.97), (.50, y, -.97), .020, .115, keep=(12, 12, 0))
    for i in range(7):
        x = -.45 + .15 * i
        B((x, .735, -1.0), (x, .735, 1.0), .142, .028, keep=(12, 12, 0))
    B((0, .735, -1.0), (0, .735, 1.0), 1.04, .03, keep=(0, 0, 12))
    # The pole, rising to the yoke; with the mules unyoked it is propped level.
    for y1, g in ((1.330, YOKE), (.62, POLE)):
        B((0, .665, .60), (0, .74 if g == YOKE else .67, 1.60), .085, .085, g=g)
        B((0, .74 if g == YOKE else .67, 1.58), (0, y1, 2.42), .075, .075, g=g)
        yz, yy = 2.36, y1 + .065
        pts = [(x, yy + .045 * math.cos((abs(x) - .46) / .20 * math.pi / 2) * (abs(abs(x) - .46) < .20) - .02 * (abs(x) > .60), yz) for x in np.linspace(-.80, .80, 17)]
        out.append(tube(pts, [.026 + .012 * (abs(p[0]) < .7) for p in pts], 8, WOOD, 'hips', gear=g, keep=(260, 100, 24)))
        out.append(tube([(.03 * math.cos(t) * 1.9, yy - .02 + .055 * math.sin(t), yz + .02 * math.sin(t * 2)) for t in np.linspace(0, 6.28 * 2, 20)], .010, 5, LEATHER, 'hips', gear=g, keep=(120, 0, 0)))
    B((0, .02, 1.62), (0, .66, 1.62), .05, .05, (0, 0, 1), g=POLE)
    # What it carries: amphorae stood in straw, sacks of grain, timber, baskets.
    for i in range(3):
        for j in range(4):
            out.append(jar(V3((i - 1) * .325 + (j % 2) * .05 - .025, .70, -.70 + j * .43), .93, JARS, 'hips', lean=.05 * (i - 1), keep=(200, 60, 18)))
    out.append(bed(.50, .94, .97, .07, JARS))
    for k, (x, y, z) in enumerate([(-.29, .89, -.45), (.03, .89, -.48), (.33, .89, -.42), (-.30, .89, .42), (.02, .89, .45), (.33, .89, .40), (-.15, 1.10, -.05), (.18, 1.10, .02)]):
        out.append(sack(V3(x, y, z), .40, .150, SACKS, 'hips', k % 3 - 1, keep=(170, 50, 14)))
    for k, (x, y, l, w) in enumerate([(-.30, .84, 1.65, .19), (-.08, .83, 1.80, .17), (.14, .84, 1.60, .20), (.35, .83, 1.72, .16), (-.18, 1.01, 1.70, .17), (.05, 1.02, 1.55, .19), (.27, 1.00, 1.66, .16)]):
        out.append(beam((x, y, -l), (x + .02, y + .01, l - .72), w, w * .85, WOOD, 'hips', gear=TIMBER, keep=(12, 12, 12)))
    prof = [(0, .01), (.135, 0), (.150, 0), (.150, 0), (.178, .12), (.190, .24), (.186, .34), (.196, .36), (.170, .36), (.165, .28)]
    for k, (x, z) in enumerate([(-.27, -.70), (.20, -.68), (-.24, -.24), (.24, -.22), (-.22, .24), (.25, .26), (-.26, .70), (.22, .70)]):
        out.append(lathe(prof, 16, (x, .75, z), 'y', BASKET, 'hips', gear=BASKETS, keep=(220, 70, 20)))
        out.append(heap(.165, .11, V3(x, 1.03, z), (1, 1), BASKETS, STRAW if k % 3 else CLOTH, 'hips', keep=(120, 30, 10)))
    return out, {b: V3(0, .58, 0) if b not in ('arm_l', 'arm_r') else V3(.72 if b == 'arm_l' else -.72, .58, 0) for b in BONES}


def bed(w, y, l, h, gear):
    """Straw between the jars."""
    nx, nz = 11, 20
    V = np.array([(-w + 2 * w * i / nx, y, -l + 2 * l * j / nz) for j in range(nz + 1) for i in range(nx + 1)])
    r = np.random.RandomState(3)
    V[:, 1] += (r.random(len(V)) - .5) * h
    T = np.array([t for j in range(nz) for i in range(nx) for t in ((j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1), (j * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1))])
    return Piece(V, T, V[:, [0, 2]][T], STRAW, 'hips', gear=gear, keep=(420, 110, 12))


def mill():
    """The turning part of a Pompeian mill: the upper stone, an hourglass open above for the grain, and the wooden frame
    that holds it, with the bars a beast and a man push round. Its foot is at the height of the floor; the beast goes at its
    left (+x), 1.05 m from the middle, the man at its right. The lower stone is in the town's model."""
    z0 = .60
    out = [lathe([(.400, z0), (.430, z0 + .02), (.430, z0 + .02), (.405, z0 + .10), (.285, z0 + .345), (.262, z0 + .42), (.285, z0 + .495), (.405, z0 + .74), (.430, z0 + .82), (.430, z0 + .82), (.385, z0 + .82), (.385, z0 + .82), (.330, z0 + .72), (.190, z0 + .46), (.001, z0 + .43)], 26, (0, 0, 0), 'y', STONE, 'hips', keep=(700, 240, 60))]
    y = z0 + .42
    for sd in (1, -1):
        # The lugs at its waist, where the bars are pegged in.
        out.append(beam((.22 * sd, y, 0), (.40 * sd, y, 0), .19, .19, STONE, 'hips', keep=(12, 12, 0)))
        out.append(beam((.41 * sd, y - .16, 0), (.41 * sd, 1.98, 0), .085, .075, WOOD, 'hips', (0, 0, 1), keep=(12, 12, 12)))
        out.append(tube([(.41 * sd + .055 * math.cos(t), y + .012 * t - .03, .055 * math.sin(t)) for t in np.linspace(0, 12.5, 26)], .010, 5, STRAW, 'hips', keep=(140, 0, 0)))
    out.append(beam((-.58, 1.96, 0), (.58, 1.96, 0), .10, .10, WOOD, 'hips', keep=(12, 12, 12)))
    out.append(beam((-1.02, y, .0), (-.24, y, .0), .065, .070, WOOD, 'hips', keep=(12, 12, 12)))
    # To the beast: from the top beam out and down to a bar behind its breast strap.
    out.append(beam((.50, 1.96, 0), (1.05, 1.60, -.10), .060, .060, WOOD, 'hips', keep=(12, 12, 12)))
    out.append(beam((.38, y, 0), (.74, y - .06, .02), .055, .060, WOOD, 'hips', keep=(12, 12, 12)))
    # The hopper: a square box of boards on the top beam.
    for a in range(4):
        t = a * math.pi / 2
        c, si = math.cos(t), math.sin(t)
        q = lambda r, y_, w: (c * r - si * w, y_, si * r + c * w)
        out.append(beam(q(.17, 1.86, -.17), q(.17, 1.86, .17), .022, .26, WOOD, 'hips', keep=(12, 12, 0)))
    out.append(heap(.150, .05, V3(0, 1.93, 0), (1, 1), 0, STRAW, 'hips', keep=(100, 20, 0)))
    return out, {b: V3(0, 1.0, 0) for b in BONES}


def ox():
    """A plough ox of the time, 1.32 m at the withers: the bones found are of animals of 1.2 to 1.4. Deep, short in the leg,
    with a dewlap and horns that turn up."""
    f = Flesh(1.0)
    c = f.cone
    # The trunk: ribs, belly, back, croup with its hooks and pins, brisket and dewlap.
    c((0, .880, .30), (0, .865, -.10), .305, .318, ('chest', 'loin'), .82, .07)
    c((0, .865, -.10), (0, .940, -.46), .315, .235, ('loin', 'hips'), .87, .07)
    c((0, .800, .05), (0, .815, -.30), .275, .235, ('chest', 'loin'), .94, .07)
    c((0, 1.170, .34), (0, 1.125, .02), .085, .085, 'chest', .70, .14)
    c((0, 1.105, .08), (0, 1.150, -.50), .105, .110, ('chest', 'hips'), 1.35, .10)
    c((.105, 1.050, -.48), (.100, .995, -.64), .175, .140, 'hips', .86, .08)
    c((.150, 1.130, -.36), (.205, 1.095, -.36), .055, .044, 'hips', 1.0, .06)
    c((.070, 1.085, -.72), (.080, 1.040, -.735), .050, .044, 'hips', 1.0, .05)
    c((0, .910, .34), (0, .860, .54), .235, .165, 'chest', .84, .08)
    c((0, .660, .42), (0, .800, .64), .085, .062, 'chest', .55, .08)
    c((0, .800, .62), (0, 1.000, .86), .060, .036, ('chest', 'neck2'), .36, .08)
    c((.090, .800, .550), (.085, .710, .500), .085, .072, 'chest', 1.0, .05)
    # The forelegs.
    c((.120, 1.110, .32), (.180, .815, .50), .072, .092, 'blade_l', .76, .07)
    c((.125, 1.060, .22), (.175, .850, .36), .074, .098, 'blade_l', .70, .07)
    c((.165, .910, .36), (.180, .715, .38), .112, .074, ('blade_l', 'arm_l'), .76, .06)
    c((.180, .805, .500), (.182, .700, .385), .086, .078, 'arm_l', .85, .05)
    c((.182, .690, .375), (.163, .405, .390), .076, .048, 'fore_l', .86, .04)
    c((.170, .730, .300), (.176, .680, .315), .030, .034, 'fore_l', .80, .03)
    c((.163, .405, .395), (.159, .350, .395), .053, .046, ('fore_l', 'shin_l'), .95, .025)
    c((.159, .350, .395), (.156, .175, .392), .034, .032, 'shin_l', .92, .02)
    c((.156, .158, .388), (.156, .138, .390), .044, .042, 'shin_l', .98, .02)
    c((.156, .138, .392), (.156, .078, .424), .037, .041, ('shin_l', 'hoof_l'), 1.0, .02)
    c((.300, 1.040, .44), (.320, .880, .58), .055, .058, 'blade_l', 1, .06, cut=True)
    for i in range(7):
        z = .16 - .068 * i
        c((.250, .960, z), (.236, .770, z - .05), .012, .010, 'chest' if i < 3 else 'loin', 1, .03)
    c((.292, 1.015, -.270), (.285, .870, -.320), .062, .052, 'loin', 1, .06, cut=True)  # the hollow before the hook
    # The hind legs.
    c((.125, 1.000, -.50), (.170, .725, -.350), .185, .112, 'thigh_l', .70, .07)
    c((.110, 1.010, -.66), (.128, .690, -.580), .098, .068, 'thigh_l', .78, .06)
    c((.150, .860, -.38), (.176, .715, -.310), .098, .068, 'thigh_l', .75, .06)
    c((.174, .705, -.335), (.143, .505, -.570), .088, .049, 'calf_l', .76, .05)
    c((.150, .690, -.450), (.139, .550, -.610), .068, .033, 'calf_l', .68, .05)
    c((.138, .595, -.625), (.136, .530, -.672), .022, .027, ('calf_l', 'hock_l'), .80, .03)
    c((.140, .495, -.620), (.137, .410, -.624), .053, .045, ('calf_l', 'hock_l'), .82, .03)
    c((.137, .410, -.620), (.137, .185, -.604), .036, .033, 'hock_l', .90, .02)
    c((.137, .165, -.600), (.137, .145, -.597), .045, .043, 'hock_l', .98, .02)
    c((.137, .147, -.595), (.137, .078, -.560), .038, .042, ('hock_l', 'foot_l'), 1.0, .02)
    # The neck, short and thick, carried low; the head.
    c((0, .990, .42), (0, 1.075, .66), .205, .152, ('chest', 'neck1'), .62, .09)
    c((0, 1.075, .66), (0, 1.160, .84), .152, .120, ('neck1', 'neck2'), .66, .06)
    c((0, 1.170, .36), (0, 1.255, .82), .060, .050, ('chest', 'neck2'), .60, .08)
    o, d, u = V3(0, 1.255, .900), V3(0, -.765, .644), V3(0, .644, .765)
    q = lambda a, b, x=0.0: tuple(o + d * a + u * b + V3(x, 0, 0))
    c(q(0, -.020), q(.140, -.015), .098, .104, 'head', .92, .05)
    c(q(.120, -.012), q(.400, -.020), .095, .062, 'head', .80, .05)
    c(q(.060, -.085, .030), q(.220, -.088, .034), .062, .057, ('head', 'jaw'), .75, .05)
    c(q(.220, -.082, .014), q(.420, -.062, .014), .049, .039, 'jaw', .90, .05)
    c(q(.395, -.018), q(.462, -.026), .067, .062, 'head', 1.10, .04)
    c(q(.440, -.066), q(.468, -.064), .036, .031, 'jaw', 1.2, .025)
    c(q(.140, .046, .072), q(.200, .032, .074), .032, .028, 'head', .9, .03)
    c(q(-.020, .038, 0), q(-.020, .034, .075), .050, .044, 'head', 1.0, .04)
    c(q(.472, .010, .036), q(.450, .028, .046), .0135, .0090, 'head', .9, .008, cut=True)
    c(q(.500, -.048, 0), q(.488, -.050, .040), .0050, .0050, 'head', 1, .006, cut=True)
    c(q(.488, -.050, .040), q(.400, -.060, .062), .0050, .0040, 'head', 1, .006, cut=True)
    c(q(.170, .010, .0985), q(.180, .008, .0985), .0215, .0215, 'head', 1, .008, cut=True)
    c(q(.150, .032, .080), q(.196, .022, .080), .0085, .0085, 'head', 1, .010)
    c(q(.152, -.006, .080), q(.196, -.008, .078), .0075, .0075, 'head', 1, .010)
    # The tail's root and its long thin part.
    c((0, 1.135, -.735), (0, 1.030, -.820), .042, .030, 'tail1', .95, .05)
    c((0, 1.030, -.820), (0, .840, -.850), .029, .021, ('tail1', 'tail2'), .95, .02)
    c((0, .840, -.850), (0, .580, -.855), .021, .015, ('tail2', 'tail3'), .95, .02)
    J = dict(hips=(0, 1.050, -.46), loin=(0, 1.080, -.16), chest=(0, 1.085, .18), neck1=(0, 1.050, .46), neck2=(0, 1.105, .70), head=(0, 1.235, .880), jaw=q(.07, -.08),
             ear_l=q(.030, .000, .095), tail1=(0, 1.135, -.735), tail2=(0, .960, -.835), tail3=(0, .720, -.855), nose=q(.480, -.010), tailend=(0, .36, -.850),
             blade_l=(.110, 1.120, .30), arm_l=(.180, .810, .500), fore_l=(.182, .700, .375), shin_l=(.162, .378, .394), hoof_l=(.156, .148, .389),
             thigh_l=(.125, 1.000, -.50), calf_l=(.174, .715, -.330), hock_l=(.139, .495, -.622), foot_l=(.137, .155, -.598))
    for k in list(J):
        if k.endswith('_l'):
            J[mirror(k)] = V3(*J[k]) * V3(-1, 1, 1)
    J = {k: V3(*v) for k, v in J.items()}
    F = f.field(.0050)
    V, T = F.mesh()
    a, b, N, W = (V - o) @ d, (V - o) @ u, F.way(V), f.weights(V)
    onhead = W[:, [BONES.index('head'), BONES.index('jaw')]].sum(1)
    y, z = V[:, 1], V[:, 2]
    e = np.linalg.norm(np.abs(V) - V3(*q(.175, .009, .088)), axis=1)
    # Pale round the muzzle and the eyes, under the belly, inside the legs; dark: the nose itself, the lids, the feet.
    pale = np.maximum.reduce([smoothstep(.30, .37, a) * smoothstep(.455, .425, a) * onhead, smoothstep(.055, .030, e) * .30 * onhead,
                              smoothstep(-.45, -.85, N[:, 1]) * smoothstep(.50, .62, y) * smoothstep(-.6, -.4, z) * smoothstep(.55, .35, z) * .8,
                              smoothstep(-.3, -.8, N[:, 0] * np.sign(V[:, 0])) * smoothstep(.40, .60, y) * (y < 1) * .6])
    dark = np.maximum.reduce([smoothstep(.17, .10, y) * .7, smoothstep(.445, .465, a) * onhead * .95, smoothstep(.0300, .0235, e) * onhead * .9])
    lip = -.050 - (.500 - a) * .11
    dark = np.maximum(dark, smoothstep(.0050, .0022, np.abs(b - lip)) * smoothstep(.40, .415, a) * onhead * .8)
    out = [Piece(V, T, skin_uv(f, V, T, J), COAT, soften(T, W, 25), np.stack([pale, dark, np.zeros(len(V))], 1), keep=(9000, 2000, 400), field=F)]
    out += eye(f, q(.1750, .0095, .0800), .0225, (1, .20, .35))
    out += ear(f, q(.030, -.004, .088), tuple(V3(*q(.045, -.020, .088)) + V3(.165, -.010, -.030)), .080, (.10, -.25, .95), 'ear_l', 1.5)
    # The horns, out and then up, pale with dark tips.
    for sd in (1, -1):
        h, rad = [], []
        for i in range(11):  # a bend out and forward, then up
            t = i / 10
            an = 1.45 * t ** 1.15
            h.append(V3(*q(-.012, .040, .070)) + V3(.245 * math.sin(an), .235 * (1 - math.cos(an)) + .055 * t * t, .085 * math.sin(2.2 * t)))
            rad.append(.034 * (1 - t) ** .62 + .004)
        out.append(tube(np.array(h) * V3(sd, 1, 1), np.array(rad), 9, SACK, 'head', keep=(170, 50, 10)))
    # Two claws to a foot.
    for x, z0, bone in ((.156, .440, 'hoof_l'), (.137, -.545, 'foot_l')):
        for sd in (1, -1):
            for k in (-.026, .026):
                p = lathe([(0, .080), (.020, .080), (.026, .072), (.026, .072), (.031, .003), (.031, .003), (0, .0)], 10, (0, 0, 0), 'y', HOOF, bone if sd > 0 else mirror(bone), keep=(90, 24, 8), squash=(.88, 1.55))
                p.V[:, 2] -= p.V[:, 1] * .34
                p.V = p.V + V3((x + k) * sd, 0, z0)
                out.append(p)
    p = tube(np.array([(0, .62, -.855), (0, .54, -.856), (0, .44, -.853), (0, .36, -.850)]), np.array([.016, .034, .032, .004]), 9, HAIR, 'tail3', keep=(100, 30, 8))
    out.append(p)
    return out, J


def ewe():
    """A sheep in half its fleece, .62 m at the withers, as small as the Romans' were."""
    f = Flesh(1.0)
    c = f.cone
    c((0, .428, .150), (0, .424, -.170), .160, .172, ('chest', 'loin'), .88, .04)
    c((0, .424, -.170), (0, .446, -.280), .172, .138, ('loin', 'hips'), .92, .04)
    c((0, .530, .130), (0, .540, -.270), .052, .056, ('chest', 'hips'), 1.4, .05)
    c((0, .450, .180), (0, .440, .245), .128, .092, 'chest', .88, .04)
    c((0, .485, .195), (0, .600, .315), .108, .076, ('chest', 'neck1'), .82, .04)
    c((0, .600, .315), (0, .672, .378), .074, .058, ('neck1', 'neck2'), .86, .03)
    c((.055, .440, .165), (.080, .345, .150), .080, .046, ('blade_l', 'arm_l'), .75, .03)
    c((.060, .440, -.235), (.088, .330, -.190), .098, .056, 'thigh_l', .75, .03)
    # The fleece: locks all over, in no order.
    r = np.random.RandomState(5)
    for i in range(90):
        # (Its breast and its rump.)
        a, b, fore = r.random() * 1.5, r.random() * math.pi, i % 2
        R, m = (.108, V3(0, .448, .222)) if fore else (.142, V3(0, .446, -.262))
        p = m + R * V3(math.sin(a) * abs(math.sin(b)), math.sin(a) * math.cos(b), math.cos(a) * (1 if fore else -1)) * V3(.90, 1, .92)
        c((max(p[0], .003), p[1], p[2]), (max(p[0], .003) * .97, p[1] - .012, p[2]), .024 + .010 * r.random(), .018, 'chest' if fore else 'hips', 1, .010)
    for i in range(430):
        t, an = r.random(), r.random() * math.pi * 1.12 - .12 * math.pi / 2
        z = .235 - t * .56
        R = .150 + .018 * math.sin(math.pi * t)
        x, y = max(.004, R * .88 * math.sin(an)), .438 + R * 1.02 * math.cos(an)
        c((x, y, z), (x * .97, y - .012, z - .008), .026 + .012 * r.random(), .018, 'chest' if z > .05 else 'loin' if z > -.18 else 'hips', 1, .010)
    for i in range(70):
        t, an = r.random(), r.random() * math.pi
        p = V3(0, .505, .215) * (1 - t) + V3(0, .655, .350) * t
        R = .100 - .038 * t
        c((max(.003, R * .85 * math.sin(an)), p[1] + R * .75 * math.cos(an), p[2] - R * .5 * math.cos(an)), (max(.003, R * .8 * math.sin(an)), p[1] + R * .7 * math.cos(an) - .010, p[2] - R * .5 * math.cos(an)), .024, .017, 'neck1', 1, .010)
    # The legs, bare below.
    c((.085, .350, .145), (.076, .200, .152), .0300, .0185, 'fore_l', .86, .02)
    c((.076, .200, .154), (.075, .172, .154), .0205, .0180, ('fore_l', 'shin_l'), .95, .012)
    c((.075, .172, .154), (.073, .082, .152), .0135, .0130, 'shin_l', .95, .01)
    c((.073, .078, .150), (.073, .036, .166), .0165, .0165, ('shin_l', 'hoof_l'), 1.0, .01)
    c((.092, .335, -.175), (.076, .232, -.270), .0400, .0200, 'calf_l', .78, .025)
    c((.076, .232, -.282), (.075, .196, -.286), .0210, .0175, ('calf_l', 'hock_l'), .85, .015)
    c((.075, .196, -.284), (.073, .082, -.272), .0140, .0135, 'hock_l', .92, .01)
    c((.073, .078, -.270), (.073, .036, -.254), .0165, .0165, ('hock_l', 'foot_l'), 1.0, .01)
    # The head: a long nose a little arched.
    o, d, u = V3(0, .712, .392), V3(0, -.660, .751), V3(0, .751, .660)
    q = lambda a, b, x=0.0: tuple(o + d * a + u * b + V3(x, 0, 0))
    c(q(-.005, -.004), q(.050, -.002), .050, .047, 'head', .88, .02)
    c(q(.045, .000), q(.155, -.006), .042, .0275, 'head', .78, .02)
    c(q(.030, -.030, .010), q(.140, -.026, .006), .0260, .0170, 'jaw', .90, .02)
    c(q(.155, -.006), q(.172, -.010), .0240, .0210, 'head', 1.0, .012)
    c(q(.180, .001, .010), q(.170, .009, .014), .0045, .0034, 'head', 1, .004, cut=True)
    c(q(.186, -.020, 0), q(.150, -.024, .018), .0026, .0022, 'head', 1, .003, cut=True)
    c(q(.056, .008, .043), q(.062, .007, .043), .0105, .0105, 'head', 1, .005, cut=True)
    c(q(.044, .020, .034), q(.070, .017, .033), .0046, .0042, 'head', 1, .006)
    c((0, .525, -.330), (0, .300, -.372), .034, .026, ('tail1', 'tail2'), .9, .02)
    J = dict(hips=(0, .480, -.240), loin=(0, .500, -.090), chest=(0, .505, .090), neck1=(0, .500, .215), neck2=(0, .605, .320), head=(0, .700, .382), jaw=q(.030, -.030),
             ear_l=q(.012, .008, .040), tail1=(0, .525, -.330), tail2=(0, .420, -.355), tail3=(0, .350, -.365), nose=q(.178, -.004), tailend=(0, .290, -.372),
             blade_l=(.050, .530, .130), arm_l=(.082, .410, .205), fore_l=(.085, .352, .145), shin_l=(.076, .186, .154), hoof_l=(.073, .078, .150),
             thigh_l=(.060, .450, -.235), calf_l=(.092, .340, -.170), hock_l=(.076, .220, -.280), foot_l=(.073, .078, -.270))
    for k in list(J):
        if k.endswith('_l'):
            J[mirror(k)] = V3(*J[k]) * V3(-1, 1, 1)
    J = {k: V3(*v) for k, v in J.items()}
    F = f.field(.0030)
    V, T = F.mesh()
    a, W = (V - o) @ d, f.weights(V, .010)
    onhead = W[:, [BONES.index('head'), BONES.index('jaw')]].sum(1)
    e = np.linalg.norm(np.abs(V) - V3(*q(.059, .0075, .038)), axis=1)
    legs = smoothstep(.30, .24, V[:, 1]) * (np.abs(V[:, 2] + .35) > .05)
    dark = np.maximum.reduce([smoothstep(.0145, .0110, e) * onhead, smoothstep(.166, .176, a) * onhead * .8, smoothstep(.03, .01, V[:, 1]), legs * .22])
    pale = np.maximum(smoothstep(.03, .06, a) * onhead * .25, 0)
    out = [Piece(V, T, skin_uv(f, V, T, J), COAT, soften(T, W, 12), np.stack([pale, dark, np.zeros(len(V))], 1), keep=(7000, 1300, 260), field=F)]
    out += eye(f, q(.0590, .0070, .0345), .0110, (1, .15, .45))
    out += ear(f, q(.010, .006, .038), tuple(V3(*q(.022, -.012, .038)) + V3(.085, -.012, -.010)), .040, (.10, -.35, .90), 'ear_l', 1.4)
    for x, z0, bone in ((.073, .178, 'hoof_l'), (.073, -.244, 'foot_l')):
        for sd in (1, -1):
            for k in (-.0095, .0095):
                p = lathe([(0, .034), (.0085, .034), (.0105, .030), (.0105, .030), (.0120, .002), (.0120, .002), (0, .0)], 8, (0, 0, 0), 'y', HOOF, bone if sd > 0 else mirror(bone), keep=(60, 16, 0), squash=(.85, 1.6))
                p.V[:, 2] -= p.V[:, 1] * .32
                p.V = p.V + V3((x + k) * sd, 0, z0)
                out.append(p)
    return out, J


KINDS = {'ass': lambda: equid('ass'), 'mule': lambda: equid('mule'), 'hound': lambda: dog('hound'), 'mastiff': lambda: dog('mastiff'), 'cart': cart, 'mill': mill, 'ox': ox, 'ewe': ewe}


# ------------------------------------------------------------------------------------------------- fewer, and packed
def bvh(V, T):
    return BVHTree.FromPolygons([tuple(map(float, p)) for p in V], [tuple(int(i) for i in t) for t in T])


def fewer(p, n):
    """A piece with about n triangles: points, triangles, coordinates by corner, what each is, ways, weights, marks."""
    T = p.T
    N0 = p.field.way(p.V) if p.field else way_of(p.V, p.T)
    if n >= len(T):
        if p.smooth:
            return p.V, T, p.uv, p.part, N0, p.W, p.marks
        # Hard edges: every triangle its own points.
        V = p.V[T].reshape(-1, 3)
        T2 = np.arange(len(V)).reshape(-1, 3)
        f = np.cross(V[T2[:, 1]] - V[T2[:, 0]], V[T2[:, 2]] - V[T2[:, 0]])
        f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-12)
        return V, T2, p.uv, p.part, np.repeat(f, 3, 0), p.W[T].reshape(-1, len(BONES)), p.marks[T].reshape(-1, 3)
    me = bpy.data.meshes.new('q')
    me.from_pydata([tuple(v) for v in p.V], [], [tuple(int(i) for i in t) for t in T])
    ul = me.uv_layers.new(name='u')
    ul.data.foreach_set('uv', p.uv.astype(np.float32).ravel())
    for k in range(15):
        me.materials.append(bpy.data.materials.get(f'k{k}') or bpy.data.materials.new(f'k{k}'))
    me.polygons.foreach_set('material_index', p.part.astype(np.int32))
    ob = bpy.data.objects.new('q', me)
    bpy.context.collection.objects.link(ob)
    md = ob.modifiers.new('d', 'DECIMATE')
    if p.field is not None:
        # The head keeps more than its share.
        g = ob.vertex_groups.new(name='head')
        w = p.W[:, [BONES.index('head'), BONES.index('jaw')]].sum(1)
        for i in np.nonzero(w > .02)[0]:
            g.add([int(i)], float(w[i]) * .75, 'REPLACE')
        md.vertex_group, md.vertex_group_factor, md.invert_vertex_group = 'head', 1.0, True
    md.ratio = n / len(T)
    md.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    ev.calc_loop_triangles()
    V = np.array([v.co for v in ev.vertices], np.float64).reshape(-1, 3)
    T2 = np.array([t.vertices for t in ev.loop_triangles], int).reshape(-1, 3)
    L = np.array([t.loops for t in ev.loop_triangles], int).reshape(-1, 3)
    M = np.array([ev.polygons[t.polygon_index].material_index for t in ev.loop_triangles], int)
    U = np.zeros(len(ev.loops) * 2, np.float32)
    ev.uv_layers[0].data.foreach_get('uv', U)
    U = U.reshape(-1, 2)[L]
    bpy.data.objects.remove(ob)
    if p.field is not None:
        V = p.field.onto(V, 0, 3)
    tree = bvh(p.V, T)
    N, W, K = np.zeros_like(V), np.zeros((len(V), len(BONES))), np.zeros((len(V), 3))
    for i, v in enumerate(V):
        _, _, f, _ = tree.find_nearest(Vector(v))
        ids = T[f]
        w = 1 / (1e-5 + np.linalg.norm(p.V[ids] - v, axis=1)) ** 2
        w /= w.sum()
        N[i], W[i], K[i] = w @ N0[ids], w @ p.W[ids], w @ p.marks[ids]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return V, T2, U, M, N, W, K


# ------------------------------------------------------------------------------------------------------ to look at
LOOK = {COAT: (.36, .32, .28), HOOF: (.09, .08, .07), EYES: (.03, .02, .02), HAIR: (.06, .05, .045), LEATHER: (.22, .11, .05), WOOD: (.36, .25, .15), CLOTH: (.55, .46, .33), BASKET: (.42, .30, .16), CLAY: (.62, .36, .22), IRON: (.12, .11, .10), STONE: (.22, .21, .20), SACK: (.52, .44, .30), NOSE: (.05, .04, .04), STRAW: (.62, .50, .25), BRONZE: (.5, .35, .12)}


def shots(name, pieces, lod=None, gears=(), size=1.6, sets=None, close=None):
    """Pictures from the side, the front and between, to check by eye."""
    sc = bpy.context.scene
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1900, 1000
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.get('w') or bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .86, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .55
    sc.world = w
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 3.2, .02
    sun.rotation_euler = (.75, .25, -.6)
    bpy.context.collection.objects.link(sun)
    me = bpy.data.meshes.new('g')
    me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    bpy.context.collection.objects.link(bpy.data.objects.new('g', me))
    views = sets or [(-1.6, 0, 90), (.25, -.25, 40), (1.75, 0, 0)]
    for (ox, oy, turn), g in zip(views, (gears if gears and isinstance(gears[0], (tuple, list)) else [gears] * len(views))):
        for p in pieces:
            if p.gear and p.gear not in g:
                continue
            V, T, _, M, N, _, K = fewer(p, p.keep[lod]) if lod is not None and p.keep[lod] else (p.V, p.T, None, p.part, None, None, p.marks)
            if not p.keep[lod or 0]:
                continue
            me = bpy.data.meshes.new('s')
            me.from_pydata([(v[0], -v[2], v[1]) for v in V], [], [tuple(int(i) for i in t) for t in T])
            if p.smooth:
                me.shade_smooth()
                if N is not None:
                    me.normals_split_custom_set_from_vertices([(n[0], -n[2], n[1]) for n in N])
            ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
            ca.data.foreach_set('color', np.concatenate([K, np.ones((len(V), 1))], 1).astype(np.float32).ravel())
            for k in sorted(set(M)):
                m = bpy.data.materials.get(f'look{k}')
                if not m:
                    m = bpy.data.materials.new(f'look{k}')
                    m.use_nodes = True
                    nt, bs = m.node_tree, m.node_tree.nodes['Principled BSDF']
                    bs.inputs['Roughness'].default_value = .08 if k == EYES else .75
                    if k == COAT:
                        a = nt.nodes.new('ShaderNodeVertexColor')
                        a.layer_name = 'c'
                        sp = nt.nodes.new('ShaderNodeSeparateColor')
                        nt.links.new(a.outputs[0], sp.inputs[0])
                        prev = None
                        for i, col in ((0, (.66, .60, .52, 1)), (1, (.05, .042, .036, 1))):
                            mx = nt.nodes.new('ShaderNodeMix')
                            mx.data_type = 'RGBA'
                            nt.links.new(sp.outputs[i], mx.inputs[0])
                            if prev is None:
                                mx.inputs[6].default_value = (*LOOK[k], 1)
                            else:
                                nt.links.new(prev, mx.inputs[6])
                            mx.inputs[7].default_value = col
                            prev = mx.outputs[2]
                        nt.links.new(prev, bs.inputs['Base Color'])
                    else:
                        bs.inputs['Base Color'].default_value = (*LOOK[k], 1)
                me.materials.append(m)
            order = {k: i for i, k in enumerate(sorted(set(M)))}
            me.polygons.foreach_set('material_index', np.array([order[k] for k in M], np.int32))
            ob = bpy.data.objects.new('s', me)
            ob.location = (ox, oy, 0)
            ob.rotation_euler = (0, 0, math.radians(turn))
            bpy.context.collection.objects.link(ob)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = 60
    cam.location = (0, -9.4 * size / 1.6, size * 1.05)
    cam.rotation_euler = (math.radians(85), 0, 0)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    if close:
        at, far = close
        sc.render.resolution_x, sc.render.resolution_y = 1500, 1000
        for ob in list(bpy.data.objects):
            if ob.name.startswith('s') and ob.type == 'MESH':
                if abs(ob.location.x - views[1][0]) > .01:
                    bpy.data.objects.remove(ob)
                else:
                    ob.location, ob.rotation_euler = (0, 0, 0), (0, 0, math.radians(50))
        t = math.radians(50)
        p = Vector((-(-at[2]) * math.sin(t), -at[2] * math.cos(t), at[1]))
        cam.location = p + Vector((0, -far, far * .12))
        cam.rotation_euler = (math.radians(83), 0, 0)
        sc.render.filepath = os.path.join(OUT, f'{name}-head.png')
        bpy.ops.render.render(write_still=True)


def open_to_sky(V, N, tree, rays=36, reach=.6):
    """How much of what is around it each point sees past the rest of the beast."""
    r = np.random.RandomState(4)
    a, b = r.random((2, rays))
    S = np.stack([np.sqrt(a) * np.cos(2 * np.pi * b), np.sqrt(a) * np.sin(2 * np.pi * b), np.sqrt(1 - a)], 1)
    out = np.zeros(len(V))
    for i, (v, n) in enumerate(zip(V, N)):
        t = np.cross(n, [0, 0, 1] if abs(n[2]) < .9 else [1, 0, 0])
        t /= np.linalg.norm(t)
        d = S @ np.stack([t, np.cross(n, t), n])
        o = Vector(v + n * .006)
        out[i] = np.mean([1.0 if (h := tree.ray_cast(o, Vector(x), reach))[0] is None else min(1, h[3] / reach) ** .7 * .8 for x in d])
    return out


SCALE = 4.0  # metres to the whole range of a place's numbers


def numbers(parts):
    """Corners with the same point, coordinates and kind are one vertex."""
    seen, idx, A = {}, [], [[] for _ in range(6)]
    k0 = 0
    for (V, T, U, M, N, W, K), gear, sky in parts:
        top = np.argsort(-W, axis=1)[:, :4]
        w = np.take_along_axis(W, top, 1)
        w = w / w.sum(1, keepdims=True)
        for t in range(len(T)):
            for c in range(3):
                i = int(T[t][c])
                key = (k0 + i, int(M[t]), round(float(U[t][c][0]) * 2048), round(float(U[t][c][1]) * 2048))
                if key not in seen:
                    seen[key] = len(A[0])
                    A[0].append((*(V[i] / SCALE), sky[i]))
                    A[1].append((*N[i], M[t] / 127))
                    A[2].append(U[t][c] / 4)
                    A[3].append(top[i])
                    q = np.round(w[i] * 255).astype(int)
                    q[0] += 255 - q.sum()
                    A[4].append(q)
                    A[5].append((round(float(np.clip(K[i][0], 0, 1)) * 255), round(float(np.clip(K[i][1], 0, 1)) * 255), gear, 0))
                idx.append(seen[key])
        k0 += len(V)
    s16 = lambda a: np.round(np.clip(np.array(a), -1, 1) * 32767).astype('<i2')
    return [s16(A[0]), np.round(np.clip(np.array(A[1]), -1, 1) * 127).astype('i1'), s16(A[2]), np.array(A[3]).astype('u1'), np.array(A[4]).astype('u1'), np.array(A[5]).astype('u1'), np.array(idx).astype('<u2')]


def make(name):
    """One kind, in its three versions, kept in .cache/beasts/<name>.npz."""
    ps, J = KINDS[name]()
    gears = sorted({p.gear for p in ps})
    trees = {}
    for g in gears:
        V, T, k = [], [], 0
        for p in ps:
            if p.gear in (0, g) and p.keep[0]:
                V.append(p.V)
                T.append(p.T + k)
                k += len(p.V)
        trees[g] = bvh(np.concatenate(V), np.concatenate(T))
    out = {}
    for lod in range(3):
        parts = []
        for p in ps:
            if not p.keep[lod]:
                continue
            q = fewer(p, p.keep[lod])
            parts.append((q, p.gear, open_to_sky(q[0], q[4], trees[p.gear], 36 if lod == 0 else 20)))
        for i, a in enumerate(numbers(parts)):
            out[f'{lod}_{i}'] = a
        print('MADE', name, lod, len(out[f'{lod}_0']), len(out[f'{lod}_6']) // 3)
    out['joints'] = np.array([J[b] for b in BONES] + [J.get('nose', J['head']), J.get('tailend', J['tail3'])])
    np.savez(os.path.join(OUT, name + '.npz'), **out)


def pack():
    head, blocks, at = dict(bones=BONES, scale=SCALE, kinds=[]), [], 0
    for name in KINDS:
        z = np.load(os.path.join(OUT, name + '.npz'))
        lods = []
        for lod in range(3):
            o = []
            for i in range(7):
                b = z[f'{lod}_{i}'].tobytes()
                b += b'\0' * (-len(b) % 4)
                o.append(at)
                blocks.append(b)
                at += len(b)
            lods.append(dict(v=len(z[f'{lod}_0']), i=len(z[f'{lod}_6']), at=o))
        head['kinds'].append(dict(name=name, joints=np.round(z['joints'], 4).tolist(), lods=lods))
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    os.makedirs(APP, exist_ok=True)
    with open(os.path.join(APP, 'beasts.bin'), 'wb') as f:
        f.write(gzip.compress(b'BEST' + np.array([1, len(h)], '<u4').tobytes() + b'\0' * 4 + h + b''.join(blocks), 9, mtime=0))
    print('SIZE', os.path.getsize(os.path.join(APP, 'beasts.bin')))


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if args[0] == 'shots':
        for a in args[1:] or KINDS:
            name, _, lod = a.partition(':')
            ps, J = KINDS[name]()
            for p in ps:
                print('PIECE', p.part[0] if len(p.part) else '-', p.gear, len(p.V), len(p.T), p.keep)
            g = dict(ass=[(), (MILL,), (PACK, BASKETS)], mule=[(), (YOKE,), (PACK, SACKS)], cart=[(YOKE, JARS), (YOKE, SACKS), (POLE, TIMBER)]).get(name, [(COLLAR,), (COLLAR,), ()])
            dogs = name in ('hound', 'mastiff')
            shots(name + (f'-{lod}' if lod else ''), ps, int(lod) if lod else None, g, .85 if dogs else 2.6 if name == 'cart' else 1.9,
                  [(-.75, 0, 90), (.12, 0, 40), (.85, 0, 0)] if dogs else [(-3.0, 0, 90), (.7, 0, 40), (3.4, 0, 0)] if name == 'cart' else None,
                  (J['head'] * .45 + J['nose'] * .55, .85 if dogs else 1.7) if 'nose' in J else None)
    elif args[0] == 'make':
        for a in args[1:] or KINDS:
            make(a)
    elif args[0] == 'pack':
        pack()
