"""The people of the 3D cities, for the app (Phase 3, docs/pompeii-3d-plan.md): bodies from MakeHuman's CC0 data (the
hm08 body, its shape and face targets, game rig, weights and skin maps; see lookdev/people.py, whose readers are used
here), dressed in clothes cut and sewn as the real ones were and left to fall by Blender's cloth simulation. The Roman
tunic is two rectangles of wool sewn along the shoulders and down the sides, belted, a little of it pulled up over the
belt; the palla and the toga are single pieces laid on the body.

    blender -b --factory-startup -P scripts/data/city3d/townsfolk.py -- drape <person> [--shots]
    blender -b --factory-startup -P scripts/data/city3d/townsfolk.py -- pack

`drape` dresses one person and keeps them in .cache/people/<person>.npz; `pack` makes the app's files from all of them:
three versions of each (near, middle, far), which bones carry each point, how open to the sky it is, and the skins' one
picture (public/data/city3d/people/). How they move is worked out in the app (src/city3d/gait.ts).
"""
import gzip
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(HERE, 'lookdev'))
import people as P  # noqa: E402

MH = os.path.join(ROOT, '.cache', 'lookdev', 'mh')
OUT = os.path.join(ROOT, '.cache', 'people')
D = P.load(MH)
R2D = math.pi / 180

# ---------------------------------------------------------------------------------------------------------- the cast
# Shapes and ages at random within what the sources show; nobody here is anyone. `face`: MakeHuman's face targets;
# `skin`: which of the four skins (young and older men, young and older women); `width`, `hem` (above the knee, or the
# ankle for women) and `over` (pulled up over the belt): the tunic's cut, in metres.
CAST = {
    # AD 79
    'worker': dict(sex='m', age=.12, blend=(.8, .16, .04), muscle=.55, build=.05, height=1.67, wear='tunic', width=.92, hem=.03, over=.09, hair='crop', skin=0,
                   face={'head-square': .6, 'nose-hump-incr': .7, 'chin-bones-incr': .5, '*-cheek-bones-incr': .5}),
    'porter': dict(sex='m', age=.3, blend=(.55, .4, .05), muscle=.75, build=.12, height=1.7, wear='tunic', width=.86, hem=.06, over=.11, hair='curls', skin=0,
                   face={'head-round': .5, 'nose-nostrils-width-incr': .6, 'mouth-scale-horiz-incr': .4, 'eyebrows-trans-down': .4}),
    'citizen': dict(sex='m', age=.32, blend=(.93, .03, .04), muscle=.1, build=.42, height=1.66, wear='tunic', width=1.06, hem=-.04, over=.06, hair='forward', skin=1,
                    face={'head-oval': .5, 'nose-point-down': .5, 'nose-curve-convex': .5, '*-cheek-volume-incr': .5, 'chin-prominent-incr': .4}),
    'old': dict(sex='m', age=.8, blend=(.9, .06, .04), muscle=.0, build=.15, height=1.62, wear='tunic', width=1.04, hem=-.12, over=.05, hair='thin', skin=1,
                face={'head-age-incr': .8, 'nose-scale-depth-incr': .5, '*-eye-bag-incr': .7, 'mouth-angles-up': .1}),
    'boy': dict(sex='m', age=0, blend=(.86, .08, .06), muscle=0, build=.0, height=1.24, child=1, wear='tunic', width=.78, hem=.0, over=.05, hair='forward', skin=0,
                face={'head-round': .6, 'nose-point-up': .5, 'chin-height-decr': .5, 'nose-scale-depth-decr': .6}),
    'woman': dict(sex='f', age=.12, blend=(.88, .06, .06), muscle=.1, build=.08, height=1.55, wear='gown', width=1.12, hem=.05, over=.05, hair='bun', skin=2,
                  face={'head-oval': .7, 'nose-point-up': .3, 'mouth-upperlip-volume-incr': .4}),
    'matron': dict(sex='f', age=.42, blend=(.93, .03, .04), muscle=.0, build=.4, height=1.56, wear='stola', width=1.16, hem=.02, over=.05, hair='waves', skin=3,
                   face={'head-round': .5, 'nose-curve-convex': .4, '*-cheek-volume-incr': .4, 'chin-width-incr': .3}),
    'veiled': dict(sex='f', age=.25, blend=(.75, .2, .05), muscle=.05, build=.2, height=1.53, wear='palla', width=.6, hem=.03, over=.04, hair='bun', skin=2,
                   face={'head-diamond': .5, 'nose-hump-incr': .4, '*-cheek-bones-incr': .5}),
    'girl': dict(sex='f', age=0, blend=(.88, .08, .04), muscle=0, build=0, height=1.18, child=1, wear='gown', width=.84, hem=.12, over=.04, hair='bun', skin=2,
                 face={'head-round': .7, 'nose-point-up': .6, 'nose-scale-depth-decr': .6, 'chin-height-decr': .4}),
    'toga': dict(sex='m', age=.45, blend=(.95, .02, .03), muscle=.05, build=.3, height=1.68, wear='toga', width=.68, hem=-.02, over=.05, hair='forward', skin=1,
                 face={'head-rectangular': .6, 'nose-hump-incr': .5, 'nose-point-down': .3, 'chin-prominent-incr': .5}),
    # Today
    'tee': dict(sex='m', age=.05, blend=(.85, .05, .1), muscle=.25, build=.1, height=1.78, wear='shirt', legs='long', hair='crop', skin=0, sleeve=.5, pack=True,
                face={'head-oval': .5, 'nose-point-up': .2, 'chin-width-incr': .3}),
    'shorts': dict(sex='m', age=.6, blend=(.92, .02, .06), muscle=.0, build=.55, height=1.74, wear='shirt', legs='short', hair='thin', skin=1, sleeve=.62, hat='sun',
                   face={'head-round': .7, 'nose-scale-depth-incr': .4, '*-cheek-volume-incr': .6}),
    'visitor': dict(sex='f', age=.1, blend=(.55, .05, .4), muscle=.1, build=.05, height=1.65, wear='shirt', legs='long', hair='bun', skin=2, sleeve=.4, pack=True,
                    face={'head-oval': .6, '*-cheek-bones-incr': .4}),
    'sundress': dict(sex='f', age=.4, blend=(.85, .1, .05), muscle=.0, build=.25, height=1.66, wear='dress', width=.6, hem=.36, over=.02, hair='bun', skin=3, hat='sun',
                     face={'head-diamond': .4, 'nose-point-up': .3}),
    'guide': dict(sex='f', age=.3, blend=(.95, .03, .02), muscle=.1, build=.12, height=1.66, wear='shirt', legs='long', hair='waves', skin=2, sleeve=.55, hat='cap',
                  face={'head-triangular': .4, 'nose-curve-convex': .3, 'mouth-scale-horiz-incr': .3}),
    'kid': dict(sex='m', age=0, blend=(.8, .1, .1), muscle=0, build=0, height=1.3, child=1, wear='shirt', legs='short', hair='forward', skin=0, sleeve=.6, hat='cap',
                face={'head-round': .7, 'nose-point-up': .6, 'nose-scale-depth-decr': .6}),
}


def seedof(name):
    return sum(ord(c) * (i + 1) for i, c in enumerate(name))


# --------------------------------------------------------------------------------------------------------- the bodies
BONES = sorted(D.R, key=lambda b: (P._depth(b), b))
PARENT = {b: D.R[b].get('parent') or None for b in BONES}
WEIGHTS = np.zeros((len(D.verts), len(BONES)), np.float32)
for _i, _l in D.wmap.items():
    for _b, _w in _l:
        WEIGHTS[_i, BONES.index(_b)] = _w
WEIGHTS /= np.maximum(WEIGHTS.sum(1, keepdims=True), 1e-9)
_FACES = None


def face_targets():
    global _FACES
    if _FACES is None:
        _FACES = json.loads(gzip.open(os.path.join(MH, 'portrait.bin.gz')).read())
    return _FACES


# MakeHuman's faces at rest look stern: the brows' inner ends up a little, the corners of the mouth too.
CALM = {'caucasian/eyebrows-left-inner-up': .4, 'caucasian/eyebrows-right-inner-up': .4, 'eyebrows-trans-up': .3, 'mouth-angles-up': .3, 'caucasian/mouth-corner-puller': .14}


def body_of(c):
    """The base mesh in the shape of a person of the cast, standing in MakeHuman's own pose, in metres; and its joints."""
    p = dict(woman=c['sex'] == 'f', blend=c['blend'], age=c['age'], build=c['build'], muscle=c['muscle'])
    S = P.shape_of(p)
    for name, k in {**CALM, **c.get('face', {})}.items():
        for n in ([name.replace('*', s) for s in 'lr'] if '*' in name else [name]):
            t = np.array(face_targets()[n])
            S[t[:, 0].astype(int)] += k * t[:, 1:4]
    B, _ = P.to_blender(S, c['height'])
    J = {b: np.array(P.bone_point(B, D.R[b]['head'])) for b in BONES}
    T = {b: np.array(P.bone_point(B, D.R[b]['tail'])) for b in BONES}
    if c.get('child'):
        B, J, T = child(B, J, T, c['child'], c['height'])
    return B, J, T


def child(B, J, T, k, height):
    """A grown body in a child's proportions (k: 0 grown, 1 about seven): a larger head, shorter legs, a slighter frame."""
    size = {b: 1.0 for b in BONES}
    for b in BONES:
        s = 1.34 if b == 'head' else .92 if b == 'neck_01' else .84 if b.startswith(('thigh', 'calf')) else .88 if b.startswith(('upperarm', 'lowerarm')) \
            else .95 if b.startswith(('foot', 'ball')) else .9 if b.startswith('clavicle') else .96
        size[b] = 1 + (s - 1) * k
    at, tail = {}, {}
    for b in BONES:
        q = PARENT[b]
        at[b] = J[b].copy() if q is None else at[q] + size[q] * (J[b] - J[q])
        tail[b] = at[b] + size[b] * (T[b] - J[b])
    V = np.zeros_like(B)
    for i, b in enumerate(BONES):
        V += WEIGHTS[:, i:i + 1] * (at[b] + size[b] * (B - J[b]))
    body = np.array(sorted(D.groups['body']))
    lo, hi = V[body, 2].min(), V[body, 2].max()
    f = height / (hi - lo)
    move = lambda a: (a - [0, 0, lo]) * f
    return move(V), {b: move(v) for b, v in at.items()}, {b: move(v) for b, v in tail.items()}


def turn(a, b):
    """The shortest turn from one direction to another, as a 3x3."""
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def posed(B, J, T, want, spin=None):
    """The body with its limbs in the directions asked for (`want`: bone -> direction; `spin`: bone -> a turn added)."""
    R, at = {}, {}
    for b in BONES:
        q = PARENT[b]
        Rq = R[q] if q else np.eye(3)
        at[b] = J[b].copy() if q is None else at[q] + Rq @ (J[b] - J[q])
        R[b] = Rq
        if b in want:
            R[b] = turn(Rq @ (T[b] - J[b]), want[b]) @ Rq
        if spin and b in spin:
            R[b] = spin[b] @ R[b]
    V = np.zeros_like(B)
    for i, b in enumerate(BONES):
        V += WEIGHTS[:, i:i + 1] * ((B - J[b]) @ R[b].T + at[b])
    return V, at, {b: at[b] + R[b] @ (T[b] - J[b]) for b in BONES}


def standing(J, T, lift=0.0):
    """How everyone stands before they are moved: arms hanging a little away from the body, elbows and fingers easy.
    `lift` raises the arms sideways, in degrees."""
    want, spin = {}, {}
    for s, sx in (('l', 1), ('r', -1)):
        out = (13 + lift) * R2D
        want[f'thigh_{s}'] = Vector((.045 * sx, 0, -1)).normalized()
        want[f'calf_{s}'] = Vector((.02 * sx, .03, -1)).normalized()
        want[f'upperarm_{s}'] = Vector((sx * math.sin(out), .06 * math.cos(out), -math.cos(out))).normalized()
        o2 = (8 + lift) * R2D
        want[f'lowerarm_{s}'] = Vector((sx * math.sin(o2), -.24 * math.cos(o2), -math.cos(o2))).normalized()
        want[f'hand_{s}'] = Vector((sx * math.sin(o2) * .6, -.2 * math.cos(o2), -math.cos(o2))).normalized()
    # The fingers bent as a hand's at rest, close together: from the way the hand and its palm then lie.
    _, at, tail = posed(np.zeros((len(WEIGHTS), 3)), J, T, want)
    for s in 'lr':
        d = at[f'middle_01_{s}'] - at[f'hand_{s}']
        d /= np.linalg.norm(d)
        over = at[f'index_01_{s}'] - at[f'pinky_01_{s}']
        over -= d * (over @ d)
        over /= np.linalg.norm(over)
        palm = np.cross(over, d)
        if palm @ (tail[f'middle_03_{s}'] - at[f'middle_01_{s}']) < 0:
            palm = -palm
        for f, first, aside in (('index', 16, .05), ('middle', 22, .0), ('ring', 27, -.03), ('pinky', 32, -.07)):
            for i, more in ((1, 0), (2, 30), (3, 48)):
                t = (first + more) * R2D
                want[f'{f}_0{i}_{s}'] = Vector(d * math.cos(t) + palm * math.sin(t) + over * aside).normalized()
        for i, mix in ((1, .3), (2, .5), (3, .6)):
            was = tail[f'thumb_0{i}_{s}'] - at[f'thumb_0{i}_{s}']
            want[f'thumb_0{i}_{s}'] = Vector(was / np.linalg.norm(was) * (1 - mix) + (d * .85 + over * .3 + palm * .42) * mix).normalized()
    return want, spin


# -------------------------------------------------------------------------------------------------------- the cloth
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Pieces:
    """Rectangles of cloth as grids: where each point starts, its place on the cloth (metres), what is sewn to what."""

    def __init__(self):
        self.at, self.uv, self.faces, self.sewn, self.n, self.piece = [], [], [], [], 0, []

    def grid(self, w, h, step, put, back=False):
        """A piece w wide and h long; `put(u, v)` places its points, v down from its upper edge; `back`: it faces the
        other way. Returns ids[row][col]."""
        nx, ny = max(2, round(w / step)), max(2, round(h / step))
        ids = np.arange((nx + 1) * (ny + 1)).reshape(ny + 1, nx + 1) + self.n
        k = len(self.piece)
        for r in range(ny + 1):
            for c in range(nx + 1):
                u, v = (c / nx - .5) * w, r / ny * h
                self.at.append(put(u, v))
                self.uv.append((u, v))
        for r in range(ny):
            for c in range(nx):
                f = (ids[r][c], ids[r + 1][c], ids[r + 1][c + 1], ids[r][c + 1])
                self.faces.append(f[::-1] if back else f)
        self.n += ids.size
        self.piece.append((k, ids))
        return ids


def collider(name, shapes):
    """The body the cloth falls on, going through `shapes` one after the other (its eval_time runs over them)."""
    body = [c for g, c in D.faces if g == 'body']
    used = sorted({v for c in body for v, _ in c})
    at = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in shapes[0][used]], [], [[at[v] for v, _ in c] for c in body])
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for i, s in enumerate(shapes):
        k = ob.shape_key_add(name=f'k{i}', from_mix=False)
        k.interpolation = 'KEY_LINEAR'
        k.data.foreach_set('co', s[used].astype(np.float32).ravel())
    me.shape_keys.use_relative = False
    md = ob.modifiers.new('c', 'COLLISION')
    ob.collision.thickness_outer = .007
    ob.collision.thickness_inner = .1
    ob.collision.cloth_friction = 8
    return ob


def drape(pc, body, frames, pins=None, stiff=(12, 12, 5, 1.0), self_hit=False, mass=.35, shrink=0.0, quality=9, moves=None, air=1.5):
    """Lets the pieces fall: `pins`: point -> where it is drawn to between two frames; `moves`: the body's eval_time by frame."""
    V = np.array(pc.at, np.float64)
    me = bpy.data.meshes.new('cloth')
    me.from_pydata([tuple(p) for p in V], [tuple(int(x) for x in e) for e in pc.sewn], [tuple(int(x) for x in f) for f in pc.faces])
    me.update()
    ob = bpy.data.objects.new('cloth', me)
    bpy.context.collection.objects.link(ob)
    if pins:
        g = ob.vertex_groups.new(name='pin')
        ob.shape_key_add(name='Basis', from_mix=False)
        k = ob.shape_key_add(name='drawn', from_mix=False)
        k.interpolation = 'KEY_LINEAR'
        co = V.copy()
        for i, (to, w) in pins['to'].items():
            co[i] = to
            g.add([int(i)], w, 'REPLACE')
        k.data.foreach_set('co', co.astype(np.float32).ravel())
        for f, v in pins['when']:
            k.value = v
            k.keyframe_insert('value', frame=f)
    if moves:
        ks = body.data.shape_keys
        for f, v in moves:
            ks.eval_time = v * 10
            ks.keyframe_insert('eval_time', frame=f)
    md = ob.modifiers.new('cloth', 'CLOTH')
    s, c = md.settings, md.collision_settings
    s.quality = quality
    s.mass = mass
    s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = stiff
    s.tension_damping = s.compression_damping = s.shear_damping = 8
    s.bending_damping = .8
    s.air_damping = air
    if pins:
        s.vertex_group_mass = 'pin'
        s.pin_stiffness = 1
    if len(pc.sewn):
        s.use_sewing_springs = True
        s.sewing_force_max = 40
    if shrink:
        s.shrink_min = shrink
    c.use_collision = True
    c.collision_quality = 4
    c.distance_min = .005
    c.use_self_collision = self_hit
    c.self_distance_min = .004
    md.point_cache.frame_start, md.point_cache.frame_end = 1, frames
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    out = np.zeros(len(V) * 3, np.float32)
    ev.data.vertices.foreach_get('co', out)
    bpy.data.objects.remove(ob)
    return out.reshape(-1, 3).astype(np.float64)


def weld(pc, V):
    """The sewn pairs made one point: which point each one is now."""
    to = np.arange(len(V))
    for a, b in pc.sewn:
        a, b = to[a], to[b]
        if a != b:
            V[a] = V[b] = (V[a] + V[b]) / 2
            to[to == max(a, b)] = min(a, b)
    return to


def neighbours(n, faces):
    """For smoothing over a mesh: each point's neighbours, as pairs."""
    e = set()
    for f in faces:
        for i in range(len(f)):
            a, b = int(f[i]), int(f[(i + 1) % len(f)])
            if a != b:
                e.add((a, b))
                e.add((b, a))
    e = np.array(sorted(e))
    return e, np.maximum(np.bincount(e[:, 0], minlength=n), 1)


def spread(X, nb, times, k=.5):
    """X (points x anything) evened out over a mesh."""
    e, deg = nb
    for _ in range(times):
        S = np.zeros_like(X)
        np.add.at(S, e[:, 0], X[e[:, 1]])
        X = X + k * (S / deg[:, None] - X) * (np.bincount(e[:, 0], minlength=len(X)) > 0)[:, None]
    return X


def bvh(V, F):
    return BVHTree.FromPolygons([tuple(map(float, p)) for p in V], [tuple(int(i) for i in f) for f in F])


BODY = [c for g, c in D.faces if g == 'body']
BODYF = [[v for v, _ in c] for c in BODY]


def settle(V, faces, B, gap=.006, times=2, over=None):
    """The cloth evened out a little, and wherever it dips into the body, lifted off it."""
    nb = neighbours(len(V), faces)
    ts = [bvh(B, BODYF)] + ([bvh(*over)] if over else [])
    for _ in range(times):
        V = spread(V, nb, 1, .45)
        for t in ts:
            for i in np.unique(nb[0][:, 0]):
                q, n, _, d = t.find_nearest(Vector(V[i]), .06)
                if q is None:
                    continue
                h = (Vector(V[i]) - q).dot(n)
                if h < gap and d < .05:
                    V[i] = np.array(q + n * gap)
    return V


def tunic(c, body_t, zwaist, zhem, neck=.125, step=.021):
    """The tunic's two pieces standing before and behind someone with their arms out: sewn, and drawn in at the waist."""
    body = np.array(sorted(D.groups['body']))
    Q = body_t[body]
    w, over = c['width'], c['over']
    if c.get('child'):
        neck, step = neck * .84, step * .84
    near = (np.abs(Q[:, 0]) > neck) & (np.abs(Q[:, 0]) < neck + .06)
    top = Q[near, 2].max() + .025
    h = top - zhem + over
    trunk = Q[(np.abs(Q[:, 0]) < .3) & (Q[:, 2] > zhem) & (Q[:, 2] < top)]
    front, back = trunk[:, 1].min() - .035, trunk[:, 1].max() + .035
    pc = Pieces()
    # They start as a tent: touching along the shoulders, apart round the neck, clear of the body lower down.
    nq = Q[(np.abs(Q[:, 0]) < neck) & (np.abs(Q[:, 2] - top) < .05)]
    nf, nb = nq[:, 1].min() - .012, nq[:, 1].max() + .012

    def tent(y0, y1):
        def put(u, v):
            e = float(smooth(neck + .035, neck - .03, abs(u)))
            y = e * y0 + (1 - e) * math.copysign(.006, y1)
            t = min(1, v / abs(y1 - y))
            return (u, y + (y1 - y) * t * .8 + (y1 - y) * .2 * float(smooth(0, .4, v)), top - v + .3 * abs(y1 - y) * (t - 1) + .3 * abs(y1 - y))
        return put
    F = pc.grid(w, h, step, tent(nf, front))
    K = pc.grid(w, h, step, tent(nb, back), True)
    us = np.array([pc.uv[i][0] for i in F[0]])
    vs = np.array([pc.uv[r[0]][1] for r in F])
    pc.sewn += [(F[0][i], K[0][i]) for i in range(len(us)) if abs(us[i]) > neck]
    arm = .27 * c['height'] / 1.67
    for i, v in enumerate(vs):
        if v > arm:
            pc.sewn += [(F[i][0], K[i][0]), (F[i][-1], K[i][-1])]
    # The belt: one line of the cloth, a hand's breadth lower on it than the waist, drawn up to the waist and in.
    ring = Q[(np.abs(Q[:, 2] - zwaist) < .02) & (np.abs(Q[:, 0]) < .2)]
    cx, cy = 0, (ring[:, 1].min() + ring[:, 1].max()) / 2
    rx, ry = np.abs(ring[:, 0]).max() + .008, (ring[:, 1].max() - ring[:, 1].min()) / 2 + .008
    row = int(np.argmin(np.abs(vs - (top - zwaist + over))))
    a = np.linspace(-math.pi, math.pi, 721)
    pts = np.stack([rx * np.sin(a), -ry * np.cos(a)], 1)
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    pins = {}
    rnd = random.Random(seedof(c['name']))
    for ids, half in ((F, 0), (K, 1)):
        for j, u in enumerate(us):
            t = u / w  # -.5 to .5 across the piece: from one side to the other
            s = (.5 + t * .5) if half == 0 else ((0 - t * .5) % 1.0)
            x, y = (np.interp(s * run[-1], run, pts[:, i]) for i in (0, 1))
            g = .006 * math.sin(j * 2.1 + rnd.random())  # gathered
            r = 1 + g / max(rx, ry)
            pins[ids[row][j]] = ((cx + x * r, cy + y * r, zwaist + .004 * math.sin(j * 1.3)), 1.0)
    return pc, pins, dict(top=top, waist=zwaist, belt=(cy, rx, ry))


# -------------------------------------------------------------------------------------------------------- looking at it
def shots(name, meshes, height=1.7):
    """Plain pictures from four sides, to check by eye."""
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_cavity = True
    sc.display.shading.show_shadows = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.world = bpy.data.worlds.new('w')
    sc.display.shading.background_type = 'VIEWPORT'
    sc.display.shading.background_color = (.35, .38, .42)
    for ob in list(bpy.data.objects):
        ob.hide_render = True
    for k, a in enumerate((0, 50, 90, 180)):
        for (V, F, col) in meshes:
            me = bpy.data.meshes.new('s')
            me.from_pydata([tuple(p) for p in V], [], [tuple(int(x) for x in f) for f in F])
            me.shade_smooth()
            m = bpy.data.materials.new('m')
            m.diffuse_color = (*col, 1)
            me.materials.append(m)
            ob = bpy.data.objects.new('s', me)
            ob.location = ((k - 1.5) * .95, 0, 0)
            ob.rotation_euler = (0, 0, a * R2D)
            bpy.context.collection.objects.link(ob)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 3.7
    cam.location = (0, -6, height * .5 + .35)
    cam.rotation_euler = (86 * R2D, 0, 0)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    cam.data.ortho_scale = 3.7 * .3  # and the heads
    for ob in bpy.data.objects:
        if ob.name.startswith('s') and ob.type == 'MESH':
            ob.location.x *= .3
    cam.location.z = height * .93 + .4
    sc.render.filepath = os.path.join(OUT, f'{name}-head.png')
    bpy.ops.render.render(write_still=True)


# --------------------------------------------------------------------------------------------------- the whole person
# What each face is: the skin, the first cloth, the second one, leather, hair, eyes, a border woven in.
SKIN, CLOTH, CLOTH2, LEATHER, HAIR, EYES, TRIM, BORDERED, SLEEVED = range(9)
# A bordered cloth's coordinates run over a piece this large whatever its size (across, and from its upper edge down), so
# that the app can find its edges.
BORDER = (3.0, 1.2)
# The stola shows the gown under it at the arms: this far from the cloth's middle, and this near its shoulders; the app
# draws the change there.
SLEEVE = (.235, .36)


class Person:
    """Everything one wears and is, piece by piece: points, faces, texture coordinates by corner, what each face is, and
    the bones that carry each point."""

    def __init__(self, c, B, J, T):
        self.c, self.B, self.J, self.T, self.pieces = c, B, J, T, []
        self.tree = bvh(B, BODYF)
        self.N = P.vnormals(B, BODYF)

    def add(self, name, V, F, uv, part, W, near):
        """`uv`: by point, or by corner; `part`: one, or by face; `near`: how many triangles it may have near by."""
        F = [tuple(int(i) for i in f) for f in F]
        used = sorted({i for f in F for i in f})
        at = {v: i for i, v in enumerate(used)}
        by_corner = isinstance(uv, list)
        self.pieces.append(dict(name=name, V=np.asarray(V)[used], F=[tuple(at[i] for i in f) for f in F],
                                uv=uv if by_corner else [[tuple(uv[i]) for i in f] for f in F],
                                part=list(part) if hasattr(part, '__len__') else [part] * len(F), W=np.asarray(W)[used], near=near))

    def carried(self, V, F, times=10, skirt=None):
        """The bones a piece of cloth goes with: the body's nearest to it, evened out over the cloth; under the hips
        it hangs from both thighs, from one side to the other."""
        body = np.array(sorted(D.groups['body']))
        used = np.unique([i for f in F for i in f])
        W = np.zeros((len(V), len(BONES)))
        tree = self.tree
        for i in used:
            q, n, f, d = tree.find_nearest(Vector(V[i]))
            ids = BODYF[f]
            w = np.array([1 / (1e-4 + np.linalg.norm(self.B[j] - V[i])) for j in ids])
            W[i] = (w[:, None] * WEIGHTS[ids]).sum(0) / w.sum()
        if skirt is not None:
            hip, knee = self.J['thigh_l'][2], self.J['calf_l'][2]
            ankle = self.J['foot_l'][2]
            half = abs(self.J['calf_l'][0]) * 1.5
            z = V[:, 2]
            down = 1 - smooth(hip - .16, hip + .05, z)
            left = smooth(-half, half, V[:, 0])
            low = (1 - smooth(knee - .18, knee + .06, z)) * .62
            S = np.zeros_like(W)
            for s, k in (('l', left), ('r', 1 - left)):
                S[:, BONES.index(f'thigh_{s}')] = k * (1 - low)
                S[:, BONES.index(f'calf_{s}')] = k * low
            S = S * down[:, None]
            S[:, BONES.index('pelvis')] += 1 - down
            here = 1 - smooth(hip - .02, hip + .12, z)
            here = here * skirt(V)
            W = W * (1 - here[:, None]) + S * here[:, None]
        W = spread(W, neighbours(len(V), F), times)
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def covered(p, cloths, reach=.4, back=2):
    """Which of the body's points are under the clothes, but for the last ones before an edge."""
    t = [bvh(V, F) for V, F in cloths]
    hid = np.zeros(len(p.B), bool)
    limbs = WEIGHTS[:, [BONES.index(f'{b}_{s}') for b in ('thigh', 'calf', 'upperarm', 'lowerarm') for s in 'lr']].sum(1) > .7
    for i in sorted(D.groups['body']):
        n = p.N[i]
        if limbs[i]:  # cloth beside it, not the hem above
            n = np.array([n[0], n[1], min(n[2], 0)])
            n = n / max(np.linalg.norm(n), 1e-6)
        o, n = Vector(p.B[i]), Vector(n)
        for tr in t:
            q = tr.ray_cast(o + n * .001, n, reach)[0]
            if q is None:
                q = tr.find_nearest(o, .012)[0]
            if q is not None:
                hid[i] = True
                break
    e, _ = neighbours(len(p.B), BODYF)
    for _ in range(back):
        show = np.zeros(len(p.B), bool)
        np.logical_or.at(show, e[:, 0], ~hid[e[:, 1]])
        hid &= ~show
    # More of the limbs: a hem swings as they walk.
    for _ in range(4):
        show = np.zeros(len(p.B), bool)
        np.logical_or.at(show, e[:, 0], ~hid[e[:, 1]])
        hid &= ~(show & limbs)
    return hid


def hairline(az):
    """How high the hair begins, in degrees over the middle of the head, by the way round (0 the face, 180 the nape)."""
    return np.interp(np.abs(az), [0, 25, 45, 58, 68, 80, 96, 112, 135, 180], [50, 49, 42, 27, 4, 2, 17, -6, -27, -36])


def noise3(p, seed=0):
    """Smooth noise, about -1 to 1."""
    out = np.zeros(len(p))
    r = np.random.RandomState(seed)
    for k in range(7):
        d = r.normal(size=3)
        out += np.sin(p @ (d / np.linalg.norm(d)) * (1 + .35 * k) * 2 * math.pi + r.uniform(0, 6.28))
    return out / 2.6


def hair(p):
    """The hair: a shell over the scalp, thicker away from its edge, combed and cut by kind; a knot at the back for women."""
    kind = p.c['hair']
    size = p.T['head'][2] - p.J['head'][2]
    # The middle of the skull: between the ears, by the head's own width.
    head = np.array([i for i in sorted(D.groups['body']) if WEIGHTS[i, BONES.index('head')] > .6])
    H = p.B[head]
    top = H[:, 2].max()
    skull = H[H[:, 2] > top - .1 * p.c['height'] / 1.6]
    mid = np.array([0, (skull[:, 1].min() + skull[:, 1].max()) / 2 + .004, top - .108 * (skull[:, 1].max() - skull[:, 1].min()) / .19])
    unit = (skull[:, 1].max() - skull[:, 1].min()) / .19

    def polar(V):
        d = (V - mid) / unit
        az = np.degrees(np.arctan2(d[:, 0], -d[:, 1]))
        el = np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
        return d, az, el
    d, az, el = polar(p.B)
    line = hairline(az)
    if kind == 'thin':
        line = line + 16 * smooth(60, 0, np.abs(az))
    inside = np.zeros(len(p.B))
    isin = np.zeros(len(p.B), bool)
    isin[head] = True
    inside = np.where(isin, el - line, -99)
    # No hair on the ears: they stand out from the skull.
    ear = (np.abs(np.abs(az) - 92) < 26) & (np.abs(d[:, 0]) > .078) & (el < (13 if p.c.get('child') else 24))
    inside[ear] = -99
    F = [f for f in BODYF if all(inside[i] > -5 for i in f)]
    used = sorted({i for f in F for i in f})
    at = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new('hair')
    me.from_pydata([tuple(x) for x in p.B[used]], [], [tuple(at[i] for i in f) for f in F])
    ob = bpy.data.objects.new('hair', me)
    bpy.context.collection.objects.link(ob)
    md = ob.modifiers.new('s', 'SUBSURF')
    md.levels = 1
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    V = np.array([v.co for v in ev.vertices], np.float64)
    F = [tuple(q.vertices) for q in ev.polygons]
    bpy.data.objects.remove(ob)
    V = even_edge(V, F, 10)
    N = P.vnormals(V, F)
    d, az, el = polar(V)
    line = hairline(az) + (16 * smooth(60, 0, np.abs(az)) if kind == 'thin' else 0)
    deep = smooth(-4, 13, el - line)
    rim = (el - line) < -1.5
    q = d * np.array([1, 1, 1])
    if kind in ('bun', 'waves'):
        # Parted in the middle and drawn back over the ears to a knot; the matron's in waves round the face.
        part = np.exp(-(d[:, 0] / .006) ** 2) * smooth(60, 20, np.abs(az)) * smooth(20, 50, el)
        lock = np.sin((el * .16 + np.abs(az) * .035) * 2 * math.pi * .55 + 1.3 * noise3(q * 9, 3))
        t = .010 + .012 * smooth(20, 80, np.abs(az)) * smooth(75, 30, el)
        if kind == 'waves':
            t = t + (.010 + .005 * np.sin(az * .28)) * smooth(95, 30, np.abs(az)) * smooth(75, 45, el)
        t = t + .0022 * lock - .009 * part
    elif kind == 'curls':
        t = .013 + .006 * noise3(q * 42, 5) + .003 * noise3(q * 21, 6)
    elif kind == 'thin':
        t = .005 + .004 * noise3(q * 30, 7)
    elif kind == 'forward':
        # Combed forward from the crown, in short locks on the forehead.
        s = np.sin(az * .42 + 1.6 * noise3(q * 7, 9))
        t = .011 + .005 * noise3(q * np.array([30, 9, 14]), 8) + .003 * s * smooth(70, 30, np.abs(az))
    else:
        t = .009 + .0045 * noise3(q * 26, 11) + .002 * noise3(q * 50, 12)
    t = np.maximum(t, .003) * unit * deep + np.where(rim, -.004, .0012) * unit
    V = V + N * t[:, None]
    W = np.zeros((len(V), len(BONES)))
    W[:, BONES.index('head')] = 1
    # Along the hair (from the crown or the parting outwards) and across it, over the strands' picture.
    uv = np.stack([(az / 360 + .5) % 1.0, np.clip((90 - el) / 130, 0, 1)], 1)
    p.add('hair', V, F, [[tuple(HAIR_UV(*uv[i])) for i in f] for f in F], HAIR, W, 760)
    if kind in ('bun', 'waves') and p.c['wear'] != 'palla':
        r = (.036 if kind == 'bun' else .044) * unit
        c0 = mid + np.array([0, .092 * unit + r * .5, -.012 * unit])
        n, m = 14, 10
        VV, FF, UU = [], [], []
        for i in range(m + 1):
            th = math.pi * i / m
            for j in range(n):
                f = 2 * math.pi * j / n
                x, y, z = math.sin(th) * math.cos(f), math.cos(th), math.sin(th) * math.sin(f)
                k = 1 + .09 * math.sin(3 * f + 7 * th)
                VV.append(c0 + r * np.array([x * 1.08 * k, y * .72, z * k]))
                UU.append(HAIR_UV((j / n + i * .11) % 1.0, .25 + .6 * i / m))
        for i in range(m):
            for j in range(n):
                FF.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        W = np.zeros((len(VV), len(BONES)))
        W[:, BONES.index('head')] = 1
        p.add('knot', np.array(VV), FF, np.array(UU), HAIR, W, 150)


def eyes(p):
    for s in 'lr':
        g = np.array(sorted(D.groups[f'helper-{s}-eye']))
        c0 = (p.B[g].min(0) + p.B[g].max(0)) / 2
        r = (p.B[g].max(0) - p.B[g].min(0)).mean() / 2 * .985
        V, F, U = [c0 + np.array([0, -r, 0])], [], [(0, 0)]
        n, m = 12, 5
        for i in range(1, m + 1):
            th = math.radians(78) * i / m
            for j in range(n):
                f = 2 * math.pi * j / n
                x, z = math.sin(th) * math.cos(f), math.sin(th) * math.sin(f)
                V.append(c0 + r * np.array([x, -math.cos(th), z]))
                U.append((x, z))
        for j in range(n):
            F.append((0, 1 + j, 1 + (j + 1) % n))
            for i in range(1, m):
                a = 1 + (i - 1) * n
                F.append((a + j, a + n + j, a + n + (j + 1) % n, a + (j + 1) % n))
        W = np.zeros((len(V), len(BONES)))
        W[:, BONES.index('head')] = 1
        p.add(f'eye_{s}', np.array(V), F, np.array([EYE_UV(p.c['skin'], *u) for u in U]), EYES, W, 90)


def shoes(p, high=.0):
    """Closed leather shoes: the foot's own shape with the toes run together, on a sole."""
    ankle = p.J['foot_l'][2] + high
    F = [f for f in BODYF if all(p.B[i][2] < ankle for i in f)]
    used = sorted({i for f in F for i in f})
    at = {v: i for i, v in enumerate(used)}
    F2 = [tuple(at[i] for i in f) for f in F]
    V = p.B[used]
    N = P.vnormals(V, F2)
    V = V + N * .006
    toe = smooth(-.02, -.09, V[:, 1] - p.J['ball_l'][1])
    # The toes run together: out to the skin stretched over them all, smoothed over it until no fold is left.
    nb = neighbours(len(V), F2)
    hulls = []
    for side in (1, -1):
        ids = np.where((V[:, 0] * side > 0) & (V[:, 1] < p.J['ball_l'][1] + .02))[0]
        bm = bmesh.new()
        for i in ids:
            bm.verts.new(V[i])
        bmesh.ops.convex_hull(bm, input=bm.verts)
        hulls.append((ids, BVHTree.FromBMesh(bm), V[ids].min(0), V[ids].max(0)))
        bm.free()
    for turn_ in range(5):
        for ids, tree, lo, hi in hulls:
            for i in ids:
                c = Vector(((lo[0] + hi[0]) / 2, max(V[i][1], lo[1] + .03), lo[2] + (hi[2] - lo[2]) * .4))
                q = tree.ray_cast(c, (Vector(V[i]) - c).normalized())[0]
                if q is not None:
                    V[i] += (np.array(q) - V[i]) * float(smooth(.02, -.015, V[i][1] - p.J['ball_l'][1]))
        for _ in range(8 if turn_ < 4 else 3):
            V = V + (spread(V, nb, 1, .6) - V) * toe[:, None]
    for _ in range(3):
        V = V + (spread(V, nb, 1, .6) - V) * .12
    V = even_edge(V, F2, 10) + P.vnormals(V, F2) * .004
    V[:, 2] = np.maximum(V[:, 2], .001)
    p.add('shoes', V, F2, np.stack([V[:, 0], V[:, 1]], 1) * 3, LEATHER, WEIGHTS[used], 260)
    return ankle


def belt(p, info, V, ids, tall=.017):
    """A narrow belt round the gathered cloth (`ids`: its points but the sleeves')."""
    z = info['waist']
    q = V[ids]
    q = q[(np.abs(q[:, 2] - z) < .012) & (np.abs(q[:, 0]) < .3)]
    cy = info['belt'][0]
    n = 40
    VV, FF, U = [], [], []
    a = np.arctan2(q[:, 0], -(q[:, 1] - cy))
    r = np.hypot(q[:, 0], q[:, 1] - cy)
    rr = []
    for j in range(n):
        t = -math.pi + 2 * math.pi * j / n
        d = np.abs((a - t + math.pi) % (2 * math.pi) - math.pi)
        near = r[d < .2]
        rr.append(np.percentile(near, 93) if len(near) else np.median(r))
    rr = np.array(rr)
    for _ in range(3):
        rr = (np.roll(rr, 1) + rr * 2 + np.roll(rr, -1)) / 4
    for k, (dz, dr) in enumerate(((-tall, .003), (-tall * .8, .010), (tall * .8, .010), (tall, .003))):
        for j in range(n):
            t = -math.pi + 2 * math.pi * j / n
            VV.append((math.sin(t) * (rr[j] + dr), cy - math.cos(t) * (rr[j] + dr), z + dz))
            U.append((j / n * .9, k * .02))
    for k in range(3):
        for j in range(n):
            j2 = (j + 1) % n
            FF.append((k * n + j, k * n + j2, (k + 1) * n + j2, (k + 1) * n + j))
    VV = np.array(VV)
    p.add('belt', VV, FF, np.array(U), LEATHER, p.carried(VV, FF, 4), 160)


# The skins' one picture: 1024 px, each of the four skins half as wide: the body squeezed on the left, the head on the
# right, an eye for each in a corner where it has nothing to show; and under them a strip with the strands of hair.
ATLAS, STRIP = 1024, 128
CELL = [(0, 0), (.5, 0), (0, .5), (.5, .5)]  # from the picture's lower left corner
HEADBOX, BODYBOX = (.632, .15, 1.0, .83), (0, 0, .77, 1)  # in MakeHuman's own coordinates (from the lower left)
HEAD_AT, BODY_AT = (.185, .0, .5, .5), (0, .0, .185, .5)
EYE_AT = (.186, .001, .236, .051)


def up(u, v):
    """From the skins' square to the whole picture, the strip under it."""
    return u, (v * ATLAS + STRIP) / (ATLAS + STRIP)


def skin_uv(k, u, v, onhead):
    a, b = (HEADBOX, HEAD_AT) if onhead else (BODYBOX, BODY_AT)
    x = b[0] + (u - a[0]) / (a[2] - a[0]) * (b[2] - b[0])
    y = b[1] + (v - a[1]) / (a[3] - a[1]) * (b[3] - b[1])
    return up(CELL[k][0] + x, CELL[k][1] + y)


def EYE_UV(k, x, z):
    a = EYE_AT
    return up(CELL[k][0] + a[0] + (x * .46 + .5) * (a[2] - a[0]), CELL[k][1] + a[1] + (z * .46 + .5) * (a[3] - a[1]))


def HAIR_UV(a, b):
    """The strands, in the strip: `a` round the head, `b` along the hair, both 0 to 1."""
    return .5 * a, (b * .94 + .03) * STRIP / (ATLAS + STRIP)


def skin(p, cloths, shoe):
    """The body where it shows."""
    hid = covered(p, cloths)
    if p.c['wear'] in ('toga', 'palla'):  # the arms inside it
        hid |= forearms('l' if p.c['wear'] == 'toga' else 'lr') > .2
    hands = [BONES.index(b) for b in BONES if b.startswith(('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]
    F, U = [], []
    for c in BODY:
        ids = [v for v, _ in c]
        if all(hid[i] for i in ids) or all(p.B[i][2] < shoe - .02 for i in ids):
            continue
        uv = [D.uvs[t] for _, t in c]
        m = np.mean(uv, 0)
        if .75 < m[0] < .93 and m[1] < .145 or m[0] < .16 and .54 < m[1] < .64 or .25 < m[0] < .44 and .16 < m[1] < .36:
            continue
        F.append(ids)
        onhead = m[0] > HEADBOX[0] and WEIGHTS[ids][:, hands].sum(1).mean() < .5
        U.append([skin_uv(p.c['skin'], *u, onhead) for u in uv])
    p.add('skin', p.B, F, U, SKIN, WEIGHTS, 2500)


def solid(name, meshes):
    """What a further piece of cloth falls on: the body and what is already worn."""
    V, F = [], []
    for v, f in meshes:
        k = len(V)
        V += [tuple(x) for x in v]
        F += [tuple(int(i) + k for i in g) for g in f]
    used = sorted({i for f in F for i in f})
    at = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([V[i] for i in used], [], [tuple(at[i] for i in f) for f in F])
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.modifiers.new('c', 'COLLISION')
    ob.collision.thickness_outer = .007
    ob.collision.thickness_inner = .05
    ob.collision.cloth_friction = 14
    return ob


def piece(p, name):
    return next(q for q in p.pieces if q['name'] == name)


def forearms(sides, hands=False):
    """How much of each of the body's points belongs to the forearms and hands (or the hands alone) of those sides."""
    no = ('thigh', 'calf', 'foot', 'ball', 'clavicle', 'upperarm') + (('lowerarm',) if hands else ())
    return WEIGHTS[:, [BONES.index(b) for b in BONES if b[-1] in sides and b[-2] == '_' and not b.startswith(no)]].sum(1)


def uncover(q, over):
    """Takes away a piece's faces that lie under another one, but for those near its edge."""
    V, F = q['V'], q['F']
    t = bvh(*over)
    N = P.vnormals(V, F)
    hid = np.array([(t.ray_cast(Vector(v - n * .02), Vector(n), .3)[0] is not None) for v, n in zip(V, N)])
    e, _ = neighbours(len(V), F)
    for _ in range(3):
        show = np.zeros(len(V), bool)
        np.logical_or.at(show, e[:, 0], ~hid[e[:, 1]])
        hid &= ~show
    keep_ = [k for k, f in enumerate(F) if not all(hid[i] for i in f)]
    q['F'], q['uv'], q['part'] = [F[k] for k in keep_], [q['uv'][k] for k in keep_], [q['part'][k] for k in keep_]


def palla(p, tun):
    """The mantle drawn over the head out of doors: one long piece laid on the hair, falling over the shoulders and
    arms; its right side then brought across the front and thrown over the left shoulder."""
    hr = piece(p, 'hair')
    free = forearms('lr', True) > .3
    body = solid('worn', [(p.B, [f for f in BODYF if not any(free[i] for i in f)]), tun, (hr['V'], hr['F'])])
    top = hr['V'][:, 2].max()
    front = hr['V'][hr['V'][:, 2] > top - .045][:, 1].min()
    pc = Pieces()
    w, h = 1.86, 1.02
    ids = pc.grid(w, h, .024, lambda u, v: (u, front + .012 + v, top + .02 + .0 * v), True)
    us = np.array([pc.uv[i][0] for i in ids[0]])
    # Its front edge is held where hands would set it: round the face, down on to the shoulders and over the chest.
    k, sh = p.c['height'] / 1.55, p.J['upperarm_l']
    chest = min(q[1] for q in tun[0] if abs(q[2] - sh[2] + .16 * k) < .03 and abs(q[0]) < .12)
    way = np.array([(0, front + .004, top + .012), (.05, front + .012, top - .006), (.092, front + .045, top - .055), (.108, front + .062, top - .125),
                    (.108, front + .05, top - .2), (.122, front + .02, sh[2] + .045), (.128, chest - .02, sh[2] - .08), (.122, chest - .028, sh[2] - .2)])
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))])
    pins = {}
    for j, u in enumerate(us):
        if abs(u) < far[-1]:
            q = [np.interp(abs(u), far, way[:, i]) for i in range(3)]
            pins[ids[0][j]] = ((math.copysign(q[0], u), q[1], q[2]), 1.0)
    V = drape(pc, body, 90, pins=dict(to=pins, when=[(1, 0), (30, 1)]), stiff=(10, 10, 4, .6), self_hit=True)
    F = pc.faces
    V = settle(V, F, p.B, .008)
    uv = pc.uv
    uv = [(u / w * BORDER[0], v / h * BORDER[1]) for u, v in uv]
    part = [BORDERED] * len(F)
    hood = lambda X: 0 * X[:, 0]
    W = p.carried(V, F, 14, hood)
    # On the head it goes with the head; where it hangs free, with the body and hardly with the arms.
    p.add('palla', V, F, [[tuple(uv[i]) for i in f] for f in F], part, W, 1900)
    return V, F


def toga(p, tun):
    """The toga: its edge runs over the left shoulder, down across the back, under the right arm and up across the
    chest to the same shoulder, gathered there; the rest hangs to the shins, over the left arm. Its other end hangs
    down behind the shoulder."""
    right = [BONES.index(b) for b in BONES if b.endswith('_r') and not b.startswith(('thigh', 'calf', 'foot', 'ball', 'clavicle'))]
    free = WEIGHTS[:, right].sum(1) > .5
    free |= forearms('l', True) > .3
    trunk = [f for f in BODYF if not any(free[i] for i in f)]
    J = p.J
    sleeve = [f for f in tun[1] if min(tun[0][i][0] for i in f) > J['upperarm_r'][0] * 1.12]
    body = solid('worn', [(p.B, trunk), (tun[0], sleeve)])
    on = [bvh(p.B, trunk), bvh(tun[0], sleeve)]
    sh = J['upperarm_l']
    k = p.c['height'] / 1.67
    zs, za = sh[2] + .062 * k, J['upperarm_r'][2] - .2 * k
    xs, xa = abs(sh[0]) * .74, -abs(J['upperarm_r'][0]) * .93

    def surface(x, z, front):
        y = None
        for t in on:
            hit = t.ray_cast(Vector((x, -1 if front else 1, z)), Vector((0, 1 if front else -1, 0)))[0]
            if hit is not None and (y is None or (hit.y < y) == front):
                y = hit.y
        return y if y is not None else 0

    path = []
    for i in range(41):  # from the shoulder across the chest to under the right arm
        t = i / 40
        x, z = xs + (xa - xs) * t, zs + (za - zs) * t ** .8 - .05 * math.sin(math.pi * t) * k
        path.append((x, surface(x, z, True) - .014 if t < .93 else None, z))
    for i in range(1, 41):  # and up across the back
        t = 1 - i / 40
        x, z = xs + (xa - xs) * t, zs + (za - zs) * t ** .9
        path.append((x, surface(x, z, False) + .014 if t < .93 else None, z))
    ys = np.array([np.nan if q[1] is None else q[1] for q in path])
    ok = ~np.isnan(ys)
    ys = np.interp(np.arange(len(ys)), np.arange(len(ys))[ok], ys[ok])
    pts = np.array([(q[0], y, q[2]) for q, y in zip(path, ys)])
    side = np.isclose(ok, 0)
    pts[side, 0] -= .012
    for _ in range(3):
        pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    L = run[-1]
    step = .025
    extra = .62 * k  # gathered on the shoulder
    n = int(round((L + extra) / step))
    rows = int(round(1.16 * k / step))
    pc = Pieces()
    zhem = J['foot_l'][2] + .13 * k
    cx = np.array([0, .01])
    grid = np.zeros((rows + 1, n), int)
    rnd = random.Random(5)
    pins = {}
    for j in range(n):
        s = j / n * (L + extra)
        # Half the gathers at each end of the path.
        g = extra / 2
        r = s * .16 if s < g else (g * .16 + (s - g) * (L - 2 * g * .16) / (L + extra - 2 * g) if s < L + extra - g else L - (L + extra - s) * .16)
        q = np.array([np.interp(r, run, pts[:, i]) for i in range(3)])
        q0 = q.copy()
        gather = s < g or s > L + extra - g
        if gather:
            q[2] += .010 * math.sin(j * 2.4)
            q[1] += .008 * math.cos(j * 2.4)
        out = np.array([q[0] - .03, q[1] - .01])
        out = out / max(np.linalg.norm(out), 1e-6)
        if q[0] > .06:
            t = smooth(.06, xs, q[0])
            e = np.array([1.0, -.5 if q[1] < .02 else .5])
            out = out * (1 - t) + e / np.linalg.norm(e) * t
        far = .035 + .28 * k * smooth(-.06, xs, q[0])
        hang = q[2] - zhem
        for i in range(rows + 1):
            v = i / rows
            a = min(1, v * hang / (far * 1.3))
            o = far * (1 - (1 - a) ** 2)
            pc.at.append((q[0] + out[0] * o, q[1] + out[1] * o, q[2] - v * hang))
            # (A border along its upper edge alone: no other comes near the piece's edges.)
            pc.uv.append(((s / (L + extra) - .5) * (BORDER[0] - .16), v * (BORDER[1] - .08)))
            grid[i][j] = pc.n
            pc.n += 1
        pins[grid[0][j]] = (tuple(q), 1.0)
        if gather:
            pins[grid[1][j]] = ((q[0] + out[0] * .02, q[1] + out[1] * .02, q[2] - .012), 1.0)
    for i in range(rows):
        for j in range(n):
            j2 = (j + 1) % n
            pc.faces.append((grid[i][j], grid[i + 1][j], grid[i + 1][j2], grid[i][j2]))
    V = drape(pc, body, 100, pins=dict(to=pins, when=[(1, 0), (10, 1)]), stiff=(10, 10, 4, .6), self_hit=True, air=1.2)
    F = pc.faces
    V = settle(V, F, p.B, .008)
    uv = pc.uv
    part = [BORDERED] * len(F)
    W = p.carried(V, F, 24, lambda X: 1 - smooth(.0, .05, X[:, 0] - .27))
    p.add('toga', V, F, [[tuple(uv[i]) for i in f] for f in F], part, W, 1900)
    # The edge across the chest, rolled into a thick fold.
    VV, FF, UU = [], [], []
    m = 9
    keep_ = [i for i in range(0, len(pts), 2)]
    for a, i in enumerate(keep_):
        d = pts[min(i + 2, len(pts) - 1)] - pts[max(i - 2, 0)]
        d /= np.linalg.norm(d)
        o = np.array([pts[i][0] * .4, pts[i][1], .25 * abs(pts[i][1])])
        o -= d * (o @ d)
        o /= max(np.linalg.norm(o), 1e-6)
        b = np.cross(d, o)
        rr = (.012 + .02 * abs(math.cos(math.pi * a / (len(keep_) - 1))) ** .8) * k
        for j in range(m):
            f = 2 * math.pi * j / m
            c_ = 1 + .22 * math.sin(3 * f + a * .35)
            VV.append(pts[i] + o * (math.cos(f) * rr * c_ + rr * .55) + b * math.sin(f) * rr * 1.35 * c_)
            UU.append((run[i], j / m * .2))
    for a in range(len(keep_) - 1):
        for j in range(m):
            FF.append((a * m + j, a * m + (j + 1) % m, (a + 1) * m + (j + 1) % m, (a + 1) * m + j))
    VV = np.array(VV)
    p.add('fold', VV, FF, np.array(UU), CLOTH2, p.carried(VV, FF, 10), 420)
    return V, F


def fine(V, F, uvs=None):
    """A mesh with each face in four, evened out."""
    used = sorted({i for f in F for i in f})
    at = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new('f')
    me.from_pydata([tuple(V[i]) for i in used], [], [tuple(at[i] for i in f) for f in F])
    ob = bpy.data.objects.new('f', me)
    bpy.context.collection.objects.link(ob)
    md = ob.modifiers.new('s', 'SUBSURF')
    md.levels = 1
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    out = np.array([v.co for v in ev.vertices], np.float64), [tuple(q.vertices) for q in ev.polygons]
    bpy.data.objects.remove(ob)
    return out


def even_edge(V, F, times=8):
    """The open edges of a piece cut from another mesh follow its faces in steps: drawn smooth."""
    n = {}
    for f in F:
        for i in range(len(f)):
            e = tuple(sorted((f[i], f[(i + 1) % len(f)])))
            n[e] = n.get(e, 0) + 1
    e = [x for x, c in n.items() if c == 1 and x[0] != x[1]]
    if not e:
        return V
    e = np.array(e + [x[::-1] for x in e])
    deg = np.bincount(e[:, 0], minlength=len(V))
    on = deg == 2
    for i in range(times):
        S = np.zeros_like(V)
        np.add.at(S, e[:, 0], V[e[:, 1]])
        V = np.where(on[:, None], V + (.55 if i % 2 == 0 else .45) * (S / np.maximum(deg, 1)[:, None] - V), V)
    return V


TIGHTS = [[v for v, _ in c] for g, c in D.faces if g == 'helper-tights']


def today(p, body):
    """A shirt and trousers or shorts, cut from the base mesh's own tights a size too large, and left to fall."""
    J, c = p.J, p.c
    k = c['height'] / 1.7
    waist = J['spine_01'][2] + .02 * k
    N = np.zeros_like(p.B)
    tv = sorted({i for f in TIGHTS for i in f})
    at = {v: i for i, v in enumerate(tv)}
    N[tv] = P.vnormals(p.B[tv], [[at[i] for i in f] for f in TIGHTS])
    arm = lambda q, s: float((q - J[f'upperarm_{s}']) @ (J[f'lowerarm_{s}'] - J[f'upperarm_{s}']) / np.sum((J[f'lowerarm_{s}'] - J[f'upperarm_{s}']) ** 2))
    nk = J['neck_01']
    cloths = []
    # Trousers.
    end = J['foot_l'][2] + .02 if c['legs'] == 'long' else J['calf_l'][2] + .02 * k
    F = [f for f in TIGHTS if max(p.B[i][2] for i in f) < waist + .03 and min(p.B[i][2] for i in f) > end
         and all(WEIGHTS[i, [BONES.index(b) for b in BONES if 'arm' in b or 'hand' in b or b[:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb')]].sum() < .3 for i in f)]
    V = p.B.copy()
    for i in {i for f in F for i in f}:
        s = 'l' if V[i][0] > 0 else 'r'
        z = V[i][2]
        kn = J[f'calf_{s}']
        a, b = (J[f'thigh_{s}'], kn) if z > kn[2] else (kn, J[f'foot_{s}'])
        t = np.clip((a[2] - z) / (a[2] - b[2]), 0, 1)
        ax = a + (b - a) * t
        d = np.array([V[i][0] - ax[0], V[i][1] - ax[1]])
        r = np.hypot(*d)
        low = float(smooth(J['thigh_l'][2] - .1, kn[2], z))
        want = max(r + .008, (r + .008) * (1 - low) + low * (.092 if c['legs'] == 'short' else .080) * k)
        V[i][:2] = ax[:2] + d / max(r, 1e-6) * want
    V, F = fine(V, F)
    V = even_edge(V, F, 14)
    pc = Pieces()
    pc.at, pc.faces, pc.uv, pc.n = [tuple(v) for v in V], F, [(v[0] + v[1], v[2]) for v in V], len(V)
    pins = {i: (tuple(v), 1.0) for i, v in enumerate(V) if v[2] > waist - .01}
    V = settle(drape(pc, body, 45, pins=dict(to=pins, when=[(1, 1)]), stiff=(20, 20, 8, 3)), F, p.B, .005)
    W = p.carried(V, F, 5)
    p.add('trousers', V, F, np.array(pc.uv), CLOTH2, W, 1500)
    cloths.append((V, F))
    # The shirt.
    hem = waist - .13 * k
    F = []
    for f in TIGHTS:
        q = p.B[f].mean(0)
        s = 'l' if q[0] > 0 else 'r'
        t = arm(q, s)
        if min(p.B[i][2] for i in f) < hem or np.hypot(q[0], q[1] - nk[1] - .01) < .068 * k and q[2] > nk[2] - .05 or q[2] > nk[2] + .03:
            continue
        on = WEIGHTS[f][:, [BONES.index(b) for b in BONES if b in (f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}') or b[-1] == s and b[:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb')]].sum(1).mean()
        if on > .5 and t > c['sleeve']:
            continue
        F.append(f)
    V = p.B.copy()
    for i in {i for f in F for i in f}:
        low = float(1 - smooth(waist, waist + .3 * k, V[i][2]))
        V[i] = V[i] + N[i] * (.018 + .02 * low)
        s = 'l' if V[i][0] > 0 else 'r'
        t = arm(V[i], s)
        if abs(V[i][0]) > abs(J['upperarm_l'][0]) and t > .1:
            V[i] = V[i] + N[i] * .012 * min(1, t * 2)
    V, F = fine(V, F)
    V = even_edge(V, F, 14)
    pc = Pieces()
    pc.at, pc.faces, pc.uv, pc.n = [tuple(v) for v in V], F, [(v[0] + v[1], v[2]) for v in V], len(V)
    base = solid('trousered', [(p.B, BODYF), cloths[0]])
    V = settle(drape(pc, base, 45, stiff=(16, 16, 6, 1.5)), F, p.B, .006)
    p.add('shirt', V, F, np.array(pc.uv), CLOTH, p.carried(V, F, 6), 1900)
    cloths.append((V, F))
    if c.get('pack'):
        pack(p, (V, F))
    return cloths


def pack(p, shirt):
    """A small backpack: a rounded bag and its two straps."""
    t = bvh(*shirt)
    k = p.c['height'] / 1.7
    zc = p.J['spine_03'][2] - .06 * k
    yb = max(t.ray_cast(Vector((0, 1, zc + d)), Vector((0, -1, 0)))[0].y for d in (-.12, 0, .12))
    n, m = 18, 11
    V, F, U = [], [], []
    sgn = lambda x, e: math.copysign(abs(x) ** e, x)
    for i in range(m + 1):
        th = math.pi * i / m
        for j in range(n):
            f = 2 * math.pi * j / n
            x, y, z = sgn(math.sin(th), .5) * sgn(math.cos(f), .55), sgn(math.sin(th), .5) * sgn(math.sin(f), .55), sgn(math.cos(th), .55)
            V.append((x * .145 * k, yb + .075 * k + y * .078 * k * (1 - .2 * z), zc + z * .21 * k))
            U.append((x * .2, z * .2))
    for i in range(m):
        for j in range(n):
            F.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
    for s in (1, -1):
        x0 = s * .118 * k
        top = p.J['neck_01'][2]
        b = len(V)
        rows = 0
        for q in np.linspace(0, 1, 13):  # from the bag over the shoulder and down the front to under the arm
            a = math.pi * (.40 - .98 * q)
            two = []
            for dx in (-.021, .021):
                x = x0 * (1 + .35 * max(0, q - .55)) + dx * k
                o = Vector((x, math.sin(a) * .6 - .01, zc + .06 * k + math.cos(a) * .6))
                hit = t.ray_cast(o, (Vector((x, -.01, zc + .06 * k)) - o).normalized())
                if hit[0] is not None:
                    two.append(np.array(hit[0]) - np.array((Vector((x, -.01, zc + .06 * k)) - o).normalized()) * .016)
            if len(two) == 2:
                V += [tuple(two[0]), tuple(two[1])]
                U += [(0, rows * .05), (.04, rows * .05)]
                rows += 1
        for i in range(rows - 1):
            F.append((b + i * 2, b + i * 2 + 2, b + i * 2 + 3, b + i * 2 + 1) if s > 0 else (b + i * 2, b + i * 2 + 2, b + i * 2 + 3, b + i * 2 + 1))
    V = np.array(V)
    W = np.zeros((len(V), len(BONES)))
    W[:, BONES.index('spine_03')] = .75
    W[:, BONES.index('spine_02')] = .25
    p.add('pack', V, F, np.array(U), LEATHER, W, 420)


def hat(p, kind):
    hp = piece(p, 'hair')
    hr = hp['V']
    top = hr[:, 2].max() - .004
    head = p.B[[i for i in sorted(D.groups['body']) if WEIGHTS[i, BONES.index('head')] > .6]]
    up = np.concatenate([hr[hr[:, 2] > top - .06], head[head[:, 2] > top - .085]])
    cy = (up[:, 1].min() + up[:, 1].max()) / 2
    r = max((up[:, 1].max() - up[:, 1].min()) / 2, np.abs(up[:, 0]).max()) + .006
    z0 = top - .072
    prof = [(r + .075, -.012), (r + .072, -.005), (r + .035, .004), (r + .004, .008), (r, .02), (r * .97, .055), (r * .86, .088), (r * .5, .1), (0, .102)] if kind == 'sun' \
        else [(r + .002, -.012), (r + .003, .0), (r * .99, .03), (r * .92, .058), (r * .72, .08), (r * .4, .094), (0, .098)]
    n = 26
    V, F, U = [], [], []
    for i, (a, z) in enumerate(prof):
        for j in range(n):
            f = 2 * math.pi * j / n
            wave = .008 * math.sin(2 * f + 1) + .006 * math.sin(3 * f) if kind == 'sun' and a > r + .02 else 0
            sx = .9 if kind == 'cap' else .94
            V.append((a * sx * math.sin(f), cy - a * math.cos(f), z0 + z + wave + .0 * (a > 0)))
            U.append((a * math.sin(f), a * math.cos(f)))
    for i in range(len(prof) - 1):
        for j in range(n):
            F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if kind == 'cap':  # the peak
        b = len(V)
        m = 9
        for i in range(3):
            for j in range(m):
                f = (j / (m - 1) - .5) * 2.1
                e = i / 2 * .075 * math.cos(f * .72)
                V.append(((r + e) * .9 * math.sin(f), cy - (r + e) * math.cos(f), z0 - .008 - .012 * i - .02 * abs(math.sin(f)) * i / 2))
                U.append((.1 * i, f * .1))
        for i in range(2):
            for j in range(m - 1):
                F.append((b + i * m + j, b + (i + 1) * m + j, b + (i + 1) * m + j + 1, b + i * m + j + 1))
    V = np.array(V)
    # The hair under it lies flat.
    under = smooth(z0 - .03, z0, hr[:, 2])[:, None]
    c0 = np.array([0, cy, z0])
    hp['V'] = hr + (c0 + (hr - c0) * [.86, .88, .9] - hr) * under
    # Set a little back on the head, up in front.
    a = -.14 if kind == 'sun' else -.05
    y, z = V[:, 1] - cy, V[:, 2] - z0
    V[:, 1], V[:, 2] = cy + y * math.cos(a) - z * math.sin(a), z0 + y * math.sin(a) + z * math.cos(a)
    W = np.zeros((len(V), len(BONES)))
    W[:, BONES.index('head')] = 1
    p.add('hat', V, F, np.array(U), TRIM, W, 340)


def dress(name):
    c = {**CAST[name], 'name': name}
    B, J, T = body_of(c)
    V0, Jb, Tb = posed(B, J, T, *standing(J, T, 0))
    p = Person(c, V0, Jb, Tb)
    eyes(p)
    hair(p)
    if c['wear'] == 'shirt':
        cloths = today(p, solid('body', [(V0, BODYF)]))
        skin(p, cloths, shoes(p))
        if c.get('hat'):
            hat(p, c['hat'])
        return p
    shapes = [posed(B, J, T, *standing(J, T, l))[0] for l in (80, 70, 60, 50, 40, 30, 20, 10, 0)]
    woman = c['wear'] in ('gown', 'stola', 'palla', 'dress')
    waist = Jb['spine_02'][2] + (.045 if woman else -.035) * c['height'] / 1.6
    hem = (Jb['foot_l'][2] - .02 if woman else Jb['calf_l'][2]) + c['hem']
    body = collider('body', shapes)
    pc, pins, info = tunic(c, shapes[0], waist, hem)
    V = drape(pc, body, 125, pins=dict(to=pins, when=[(1, 0), (18, 0), (50, 1)]), moves=[(1, 0), (55, 0), (95, 8)])
    to = weld(pc, V)
    F = [tuple(int(to[i]) for i in f) for f in pc.faces]
    V = settle(V, F, V0)
    uv = np.array(pc.uv)
    part = CLOTH
    if c['wear'] == 'stola':  # the gown under it shows at the arms
        part = SLEEVED
    p.add('tunic', V, F, [[tuple(uv[i]) for i in f] for f in pc.faces], part, p.carried(V, F, skirt=lambda X: 1 - smooth(.0, .05, np.abs(X[:, 0]) - .30)), 2300 if c['wear'] not in ('palla', 'toga') else 1300)
    belt(p, info, V, np.unique([to[i] for i in range(len(uv)) if abs(uv[i][0]) < SLEEVE[0] or uv[i][1] > SLEEVE[1]]), .010 if woman else .016)
    cloths = [(V, F)]
    if c['wear'] == 'palla':
        cloths.append(palla(p, (V, F)))
        uncover(piece(p, 'tunic'), cloths[-1])
    if c['wear'] == 'toga':
        cloths.append(toga(p, (V, F)))
        uncover(piece(p, 'tunic'), cloths[-1])
    skin(p, cloths, shoes(p))
    if c.get('hat'):
        hat(p, c['hat'])
    return p


def keep(p):
    out = {}
    for i, q in enumerate(p.pieces):
        n = len(q['F'])
        out[f'{i}_V'], out[f'{i}_W'] = q['V'], q['W'].astype(np.float32)
        out[f'{i}_n'] = np.array([len(f) for f in q['F']], np.uint8)
        out[f'{i}_F'] = np.array([v for f in q['F'] for v in f], np.int32)
        out[f'{i}_uv'] = np.array([u for f in q['uv'] for u in f], np.float32)
        out[f'{i}_part'] = np.array(q['part'], np.uint8)
        out[f'{i}_near'] = np.array(q['near'])
        assert len(q['part']) == n
    out['names'] = np.array([q['name'] for q in p.pieces])
    out['J'] = np.array([p.J[b] for b in BONES])
    np.savez_compressed(os.path.join(OUT, p.c['name'] + '.npz'), **out)


# -------------------------------------------------------------------------------------------------------- for the app
APP = os.path.join(ROOT, 'public', 'data', 'city3d', 'people')
# The bones the app moves: the fingers go with their hand.
MOVED = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [b + s for s in ('_l', '_r') for b in
         ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball')]
GROUPS = {'then': ['worker', 'porter', 'citizen', 'old', 'toga', 'boy', 'woman', 'matron', 'veiled', 'girl'],
          'now': ['tee', 'shorts', 'visitor', 'sundress', 'guide', 'kid']}
# How many triangles each piece keeps further off, against near by; and pieces too small to keep.
MIDDLE, FAR = .2, .038
DROP = {1: ('eye_l', 'eye_r'), 2: ('eye_l', 'eye_r', 'belt', 'knot', 'fold')}


def to_moved(W):
    M = np.zeros((len(W), len(MOVED)))
    for i, b in enumerate(BONES):
        q = b
        while q not in MOVED:
            q = PARENT[q] or 'pelvis'
        M[:, MOVED.index(q)] += W[:, i]
    return M / np.maximum(M.sum(1, keepdims=True), 1e-9)


def fewer(q, n, face=None):
    """A piece with about n triangles: (points, triangles, coordinates by corner, what each is, weights)."""
    me = bpy.data.meshes.new('q')
    me.from_pydata([tuple(v) for v in q['V']], [], q['F'])
    ul = me.uv_layers.new(name='u')
    ul.data.foreach_set('uv', q['uv'].astype(np.float32).ravel())
    for k in range(9):
        me.materials.append(bpy.data.materials.get(f'k{k}') or bpy.data.materials.new(f'k{k}'))
    me.polygons.foreach_set('material_index', q['part'].astype(np.int32))
    me.validate()
    ob = bpy.data.objects.new('q', me)
    bpy.context.collection.objects.link(ob)
    have = sum(len(f) - 2 for f in q['F'])
    # The weights, as colours would be lost: found again from the nearest point of the piece.
    if n < have:
        md = ob.modifiers.new('d', 'DECIMATE')
        if face is not None:
            g = ob.vertex_groups.new(name='face')
            for i, w in enumerate(face):
                if w > 0:
                    g.add([i], float(w), 'REPLACE')
            md.vertex_group = 'face'
            md.vertex_group_factor = 1.0
            md.invert_vertex_group = True
        md.ratio = n / have
        md.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    ev.calc_loop_triangles()
    V = np.array([v.co for v in ev.vertices], np.float64).reshape(-1, 3)
    T = np.array([t.vertices for t in ev.loop_triangles], np.int64).reshape(-1, 3)
    L = np.array([t.loops for t in ev.loop_triangles], np.int64).reshape(-1, 3)
    U = np.zeros(len(ev.loops) * 2, np.float32)
    ev.uv_layers[0].data.foreach_get('uv', U)
    U = U.reshape(-1, 2)[L]
    M = np.array([ev.polygons[t.polygon_index].material_index for t in ev.loop_triangles])
    bpy.data.objects.remove(ob)
    # Smooth directions and weights from the whole piece.
    tree = bvh(q['V'], q['F'])
    if n < have and set(np.unique(q['part'])) <= {CLOTH, CLOTH2, BORDERED, SLEEVED}:
        # A cloth's coordinates too, so that its stripes run straight: a corner's own, from a little inside its triangle
        # (the two ends of a cloth sewn into a tube meet in a corner's place).
        first = np.concatenate([[0], np.cumsum([len(f) for f in q['F']])])

        def on(x):
            at, _, f, _ = tree.find_nearest(Vector(x))
            w = poly_3d_calc([Vector(q['V'][i]) for i in q['F'][f]], at)
            return np.array(w) @ q['uv'][first[f]:first[f + 1]]
        for k, t in enumerate(T):
            c = V[t].mean(0)
            uc = on(c)
            for j in range(3):
                up = on(V[t[j]] * .85 + c * .15)
                U[k, j] = up + (up - uc) * (.15 / .85) if np.abs(up - uc).max() < .4 else up
        # One for a point wherever its corners agree, so that the point stays one.
        lo, hi, mean, many = np.full((len(V), 2), 9.), np.full((len(V), 2), -9.), np.zeros((len(V), 2)), np.zeros(len(V))
        for j in range(3):
            np.minimum.at(lo, T[:, j], U[:, j])
            np.maximum.at(hi, T[:, j], U[:, j])
            np.add.at(mean, T[:, j], U[:, j])
            np.add.at(many, T[:, j], 1)
        one = (hi - lo).max(1) < .12
        mean /= np.maximum(many, 1)[:, None]
        for j in range(3):
            U[:, j] = np.where(one[T[:, j]][:, None], mean[T[:, j]], U[:, j])
    N0 = P.vnormals(q['V'], q['F'])
    own = P.vnormals(V, T)
    N, W = np.zeros_like(V), np.zeros((len(V), q['W'].shape[1]))
    for i, v in enumerate(V):
        _, _, f, _ = tree.find_nearest(Vector(v))
        ids = list(q['F'][f])
        w = 1 / (1e-5 + np.linalg.norm(q['V'][ids] - v, axis=1)) ** 2
        w /= w.sum()
        m = w @ N0[ids]
        N[i] = m if m @ own[i] > 0 else own[i]
        W[i] = w @ q['W'][ids]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return V, T, U, M, N, W


def open_to_sky(V, N, tree, rays=40, reach=.55):
    """How much of what is around it each point sees past the rest of the person."""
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


def read_kept(name):
    z = np.load(os.path.join(OUT, name + '.npz'))
    ps = []
    for i, nm in enumerate(z['names']):
        n = z[f'{i}_n']
        F, k = [], 0
        flat = z[f'{i}_F']
        for c in n.tolist():
            F.append(tuple(int(x) for x in flat[k:k + c]))
            k += c
        ps.append(dict(name=str(nm), V=z[f'{i}_V'], F=F, uv=z[f'{i}_uv'], part=z[f'{i}_part'], W=to_moved(z[f'{i}_W']), near=int(z[f'{i}_near'])))
    return ps, {b: z['J'][BONES.index(b)] for b in MOVED}


def level(ps, lod, J):
    """One person at one distance, as the app's numbers."""
    out = []
    for q in ps:
        if q['name'] in DROP.get(lod, ()):
            continue
        n = q['near'] if lod == 0 else max(q['near'] * (MIDDLE if lod == 1 else FAR), 12 if lod == 2 else 40)
        face = None
        if q['name'] == 'skin':
            # The face keeps most of its detail, then the hands.
            h = q['W'][:, MOVED.index('head')]
            hands = q['W'][:, MOVED.index('hand_l')] + q['W'][:, MOVED.index('hand_r')]
            front = smooth(.02, -.05, q['V'][:, 1] - J['head'][1])
            face = np.clip(h * front * (.9 if lod < 2 else .3) + hands * (.35 if lod == 0 else 0), 0, 1)
        out.append(fewer(q, n, face))
    return out


def numbers(parts, sky):
    """Corners with the same point, place on the cloth and kind are one vertex."""
    seen, idx = {}, []
    P_, N_, U_, B_, W_ = [], [], [], [], []
    k0 = 0
    for (V, T, U, M, N, W) in parts:
        top = np.argsort(-W, axis=1)[:, :4]
        w = np.take_along_axis(W, top, 1)
        w = w / w.sum(1, keepdims=True)
        for t in range(len(T)):
            for c in range(3):
                i = int(T[t][c])
                key = (k0 + i, int(M[t]), round(float(U[t][c][0]) * 4096), round(float(U[t][c][1]) * 4096))
                if key not in seen:
                    seen[key] = len(P_)
                    v, n = V[i], N[i]
                    P_.append((v[0] / 2, v[2] / 2, -v[1] / 2, sky[k0 + i]))
                    N_.append((n[0], n[2], -n[1], M[t] / 127))
                    U_.append((U[t][c][0] / 4, U[t][c][1] / 4))
                    B_.append(top[i])
                    q = np.round(w[i] * 255).astype(int)
                    q[0] += 255 - q.sum()
                    W_.append(q)
                idx.append(seen[key])
        k0 += len(V)
    s16 = lambda a: np.round(np.clip(np.array(a), -1, 1) * 32767).astype('<i2')
    return [s16(P_), np.round(np.clip(np.array(N_), -1, 1) * 127).astype('i1'), s16(U_), np.array(B_).astype('u1'), np.array(W_).astype('u1'), np.array(idx).astype('<u2')]


def pack_people(group):
    head, blocks, at = dict(bones=MOVED, parents=[MOVED.index(PARENT[b]) if PARENT[b] in MOVED else -1 for b in MOVED], people=[]), [], 0
    for name in GROUPS[group]:
        ps, J = read_kept(name)
        lv = [level(ps, i, J) for i in range(3)]
        VV, TT, k = [], [], 0
        for (V, T, *_) in lv[0]:
            VV.append(V)
            TT.append(T + k)
            k += len(V)
        VV, TT = np.concatenate(VV), np.concatenate(TT)
        tree = bvh(VV, TT)
        sky0 = open_to_sky(VV, np.concatenate([q[4] for q in lv[0]]), tree)
        lods = []
        for i, parts in enumerate(lv):
            V = np.concatenate([q[0] for q in parts])
            if i == 0:
                sky = sky0
            else:
                N = np.concatenate([q[4] for q in parts])
                sky = open_to_sky(V + N * .01, N, tree, 24)
            arr = numbers(parts, sky)
            o = []
            for a in arr:
                b = a.tobytes()
                b += b'\0' * (-len(b) % 4)
                o.append(at)
                blocks.append(b)
                at += len(b)
            lods.append(dict(v=len(arr[0]), i=len(arr[5]), at=o))
        head['people'].append(dict(name=name, height=CAST[name]['height'], child=bool(CAST[name].get('child')), joints=[[round(float(J[b][0]), 4), round(float(J[b][2]), 4), round(float(-J[b][1]), 4)] for b in MOVED], lods=lods))
        print('PACKED', name, [(q['v'], q['i'] // 3) for q in lods])
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    os.makedirs(APP, exist_ok=True)
    with open(os.path.join(APP, f'{group}.bin'), 'wb') as f:
        f.write(gzip.compress(b'FOLK' + np.array([1, len(h)], '<u4').tobytes() + b'\0' * 4 + h + b''.join(blocks), 9, mtime=0))
    print('SIZE', group, os.path.getsize(os.path.join(APP, f'{group}.bin')))


# ------------------------------------------------------------------------------------------------- the skins' picture
def picture(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    a = np.zeros(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)  # rows from the bottom


def sample(a, u, v):
    h, w = a.shape[:2]
    x, y = np.clip(u * w - .5, 0, w - 1.001), np.clip(v * h - .5, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    f, g = (x - i)[..., None], (y - j)[..., None]
    return (a[j, i] * (1 - f) + a[j, np.minimum(i + 1, w - 1)] * f) * (1 - g) + (a[np.minimum(j + 1, h - 1), i] * (1 - f) + a[np.minimum(j + 1, h - 1), np.minimum(i + 1, w - 1)] * f) * g


def brows(skin_, sex, age, grey):
    """The eyebrows and the lashes' roots, painted on the skin where MakeHuman's fitted cards lie."""
    S = P.shape_of(dict(woman=sex == 'f', blend=(.9, .05, .05), age=age, build=.1, muscle=.1))
    tree = bvh(S, BODYF)
    h = skin_.shape[0]
    dark = np.zeros((h, h), np.float32)
    r = np.random.RandomState(1)
    for asset, most, strength in (('eyebrow001', .25, .36), ('eyelashes01', .018, .45)):
        V, T, F, scale, fit, tex = D.clothes(asset)
        kk = [abs(S[a][i] - S[b][i]) / ln for i, (a, b, ln) in sorted(scale.items())]
        pts = np.array([S[int(f[0])] if len(f) < 9 else S[int(f[0])] * f[3] + S[int(f[1])] * f[4] + S[int(f[2])] * f[5] + np.array([f[6] * kk[0], f[7] * kk[1], f[8] * kk[2]]) for f in fit])
        im = picture(os.path.join(MH, tex or asset + '.png'))
        for _, c in F:
            q, t = pts[[v for v, _ in c]], T[[t for _, t in c]]
            if asset == 'eyebrow001':  # their inner ends higher than MakeHuman's, which frown
                q = q + np.array([0, 0, 1]) * (.0012 + .0030 * smooth(.045, .012, np.abs(q[:, 0])))[:, None]
            n = 900 if asset == 'eyebrow001' else 260
            a, b = r.random((2, n, 1))
            if len(c) == 4:
                X = (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[3] * (1 - a) + q[2] * a) * b
                Y = (t[0] * (1 - a) + t[1] * a) * (1 - b) + (t[3] * (1 - a) + t[2] * a) * b
            else:
                sw = a + b > 1
                a, b = np.where(sw, 1 - a, a), np.where(sw, 1 - b, b)
                X, Y = q[0] + (q[1] - q[0]) * a + (q[2] - q[0]) * b, t[0] + (t[1] - t[0]) * a + (t[2] - t[0]) * b
            al = sample(im, Y[:, 0], Y[:, 1])[:, 3]
            for x, w in zip(X, al):
                if w < .1:
                    continue
                o, _, f, d = tree.find_nearest(Vector(x))
                if d > most:
                    continue
                ids, uv = BODYF[f], np.array([D.uvs[k] for _, k in BODY[f]])
                ww = 1 / (1e-4 + np.linalg.norm(S[ids] - np.array(o), axis=1)) ** 2
                u = (ww[:, None] * uv).sum(0) / ww.sum()
                if uv.std(0).max() > .05:
                    continue
                i, j = int(u[1] * h), int(u[0] * h)
                dark[i - 1:i + 2, j - 1:j + 2] += np.array([[.3, .6, .3], [.6, 1, .6], [.3, .6, .3]]) * w * strength * .16
    k = np.clip(dark, 0, .82)[..., None]
    col = np.array([.36, .33, .3] if grey else [.17, .12, .09])
    skin_[..., :3] = skin_[..., :3] * (1 - k) + col * k
    return skin_


def eye_picture(n, iris):
    y, x = np.mgrid[0:n, 0:n]
    x, y = ((x + .5) / n - .5) / .46, ((y + .5) / n - .5) / .46
    r, a = np.hypot(x, y), np.arctan2(y, x)
    c = np.ones((n, n, 3)) * np.array([.80, .77, .74])
    c = c * (1 - .22 * smooth(.55, 1, r))[..., None] + np.array([.12, -.02, -.02]) * smooth(.6, 1, np.abs(x))[..., None]
    i = 1 - smooth(.40, .45, r)
    ir = np.array(iris) * (1 + .3 * np.sin(a * 23) * smooth(.15, .3, r))[..., None] * (1.25 - .9 * smooth(.3, .43, r))[..., None]
    c = c * (1 - i)[..., None] + ir * i[..., None]
    c *= (1 - .96 * (1 - smooth(.17, .21, r)))[..., None]
    c *= (1 - .4 * smooth(.05, .75, y))[..., None]  # the lid's shadow
    g = np.exp(-(((x + .13) / .07) ** 2 + ((y - .17) / .07) ** 2))
    return np.clip(c + .75 * g[..., None], 0, 1)


def strands(w, h):
    r = np.random.RandomState(9)
    a = np.zeros((h, w))
    for fine_, amp in ((1, .55), (3, .5), (9, .4)):
        n = w // fine_
        row = r.random((5, n))
        y = np.linspace(0, 3.999, h)
        i = y.astype(int)
        f = (y - i)[:, None]
        rows = row[i] * (1 - f) + row[i + 1] * f
        x = (np.arange(w) / w * n)
        j = x.astype(int)
        g = x - j if fine_ > 1 else 0
        a += amp * (rows[:, j] * (1 - g) + rows[:, (j + 1) % n] * g - .5)
    return np.clip(.55 + .42 * a / .55, .08, 1)


def pack_skins():
    img = np.zeros((ATLAS + STRIP, ATLAS, 4), np.float32)
    img[..., 3] = 1
    half = ATLAS // 2
    for k, (f, sex, age, iris) in enumerate((('young_lightskinned_male_diffuse3', 'm', .1, (.30, .19, .11)), ('middleage_lightskinned_male_diffuse2', 'm', .6, (.36, .29, .20)),
                                             ('young_lightskinned_female_diffuse3', 'f', .1, (.25, .15, .09)), ('middleage_lightskinned_female_diffuse2', 'f', .5, (.32, .26, .16)))):
        a = brows(picture(os.path.join(MH, f + '.png')), sex, age, age > .55)
        y, x = np.mgrid[0:half, 0:half]
        s = 4
        cell = np.zeros((half, half, 4), np.float32)
        for i in range(s):
            for j in range(s):
                X, Y = (x + (i + .5) / s) / ATLAS, (y + (j + .5) / s) / ATLAS
                inhead = X > HEAD_AT[0]
                u = np.where(inhead, HEADBOX[0] + (X - HEAD_AT[0]) / (HEAD_AT[2] - HEAD_AT[0]) * (HEADBOX[2] - HEADBOX[0]), X / BODY_AT[2] * BODYBOX[2])
                v = np.where(inhead, HEADBOX[1] + Y / HEAD_AT[3] * (HEADBOX[3] - HEADBOX[1]), Y / BODY_AT[3])
                cell += sample(a, u, v) / s / s
        e = [round(q * ATLAS) for q in EYE_AT]
        cell[e[1]:e[3], e[0]:e[2], :3] = eye_picture(e[2] - e[0], iris)[:e[3] - e[1]]
        cx, cy = round(CELL[k][0] * ATLAS), round(CELL[k][1] * ATLAS) + STRIP
        img[cy:cy + half, cx:cx + half] = cell
    img[:STRIP, :half, :3] = strands(half, STRIP)[..., None]
    img[:STRIP, half:, :3] = .5
    img[..., 3] = 1
    out = bpy.data.images.new('skins', ATLAS, ATLAS + STRIP)
    out.colorspace_settings.name = 'Non-Color'
    out.pixels.foreach_set(img.astype(np.float32).ravel())
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    out.filepath_raw = os.path.join(OUT, 'skins.png')
    out.file_format = 'PNG'
    out.save()
    os.makedirs(APP, exist_ok=True)
    out.filepath_raw = os.path.join(APP, 'skins.jpg')
    out.file_format = 'JPEG'
    out.save(quality=90)
    print('SIZE skins', os.path.getsize(os.path.join(APP, 'skins.jpg')))


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if args[0] == 'drape':
        p = dress(args[1])
        keep(p)
        for q in p.pieces:
            print('PIECE', q['name'], len(q['V']), len(q['F']))
        if '--shots' in args:
            look = {SKIN: (.75, .55, .42), CLOTH: (.62, .5, .36), CLOTH2: (.4, .3, .42), LEATHER: (.2, .12, .07), HAIR: (.07, .05, .04), EYES: (.85, .85, .85), TRIM: (.4, .1, .1), BORDERED: (.4, .3, .42), SLEEVED: (.55, .3, .2)}
            sets = []
            for q in p.pieces:
                for k in sorted(set(q['part'])):
                    sets.append((q['V'], [f for f, m in zip(q['F'], q['part']) if m == k], look[k]))
            shots(args[1], sets, p.c['height'])
    elif args[0] == 'pack':
        for a in args[1:] or ['skins', 'then', 'now']:
            pack_skins() if a == 'skins' else pack_people(a)
