"""The figures of the painted room in the Villa of the Mysteries, for the 3D Pompeii (Phase 4, step 3): an impression of the
frieze, not a copy of it. Who stands where, sitting, kneeling or on their feet, follows the painting's own order round the
four walls; the figures themselves are the town's people (townsfolk.py), posed, draped, drawn flat and made to look
painted. All of them are clothed here, also those whom the painter showed undressed.

    blender -b --factory-startup -P scripts/data/city3d/pompeii/frieze.py

Needs .cache/people/*.npz (townsfolk.py, `drape`). Writes public/data/city3d/pompeii/frieze.jpg: three strips of 8 by 1.75 metres
one above the other, 2048 by 1344. The first is the north wall, the second the east wall (5.2 m) and then the two ends of the
west wall (1.1 m each, from 5.4 and 6.6 m on), the third the south wall; each from left to right as one stands before it.
"""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..'))
sys.argv = [a for a in sys.argv if a != '--']
import townsfolk as T  # noqa: E402

LONG, HIGH, PX = 8.0, 1.75, 2  # a strip's size (m); how many times finer it is drawn than kept
W, H = 2048, 448
FREE = {'thigh_l', 'thigh_r', 'upperarm_l', 'upperarm_r'}
PARENT = {}
for b in T.MOVED:
    q = T.PARENT[b]
    while q is not None and q not in T.MOVED:
        q = T.PARENT[q]
    PARENT[b] = q

# ---------------------------------------------------------------------------------------------------------- the poses
# As src/city3d/gait.ts has them: x to their left, y up, z ahead; f swings a limb ahead, y turns to their left, r swings a
# hanging limb to their left. Thighs and upper arms are turned from upright, the others from the bone before.


def rot(f=0, y=0, r=0):
    a, b, c = math.radians(-f), math.radians(y), math.radians(r)
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Y @ Z @ X


def stand(on=1, **more):
    p = dict(pelvis=(.5, -on * 3, on * 3), spine_01=(0, on, -on * 2), spine_02=(0, on, -on * 2), head=(0, 0, 0))
    for a, sx in (('l', 1), ('r', -1)):
        rest = sx != on
        p['thigh_' + a] = (11 if rest else 0, 0, sx * (3 if rest else -1.8))
        p['calf_' + a] = (-18 if rest else -1, 0, 0)
        p['foot_' + a] = (6 if rest else 1, sx * 12, 0)
        p['upperarm_' + a], p['lowerarm_' + a] = (2, 0, 5 * sx), (12, 0, 0)
    return {**p, **more}


def sit(**more):
    p = dict(pelvis=(-3, 0, 0), spine_01=(-3, 0, 0), spine_02=(-3, 0, 0), head=(0, 0, 0))
    for a, sx in (('l', 1), ('r', -1)):
        p['thigh_' + a], p['calf_' + a], p['foot_' + a] = (80, 0, sx * 7), (-78 - 8 * sx, 0, 0), (0, sx * 8, 0)
        p['upperarm_' + a], p['lowerarm_' + a] = (18, 0, 6 * sx), (58, -16 * sx, 0)
    return {**p, **more}


def kneel(**more):
    p = dict(pelvis=(-22, 0, 0), spine_01=(-12, 0, 0), spine_02=(-10, 0, 0), head=(8, 0, 0))
    for a, sx in (('l', 1), ('r', -1)):
        p['thigh_' + a], p['calf_' + a], p['foot_' + a] = (62 + 14 * sx, 0, sx * 6), (-128, 0, 0), (-50, 0, 0)
        p['upperarm_' + a], p['lowerarm_' + a] = (56, 0, 4 * sx), (26, -10 * sx, 0)
    return {**p, **more}


def walk(**more):
    return stand(1, thigh_l=(20, 0, 2), calf_l=(-8, 0, 0), thigh_r=(-14, 0, -2), calf_r=(-24, 0, 0), **more)


# ---------------------------------------------------------------------------------------------------------- the scene
CREAM, GOLD, PLUM, VIOLET, SEA, WINE, ROSE = (.84, .78, .64), (.76, .55, .24), (.27, .13, .2), (.45, .36, .44), (.33, .43, .39), (.42, .12, .12), (.7, .45, .36)
FAIR, TAN = (.86, .66, .5), (.6, .36, .22)
DARK, GREY = (.13, .07, .05), (.55, .5, .45)

# strip, metres along it, how far before the wall, whom, turned so far (0 to us, + to our right), pose, tunic, mantle, skin, hair, how tall
F = []


def fig(strip, x, who, yaw, pose, tunic, mantle=None, skin=FAIR, hair=DARK, tall=.93, z=0.0, up=0.0):
    F.append((strip, x, z, who, yaw, pose, tunic, mantle or tunic, skin, hair, tall, up))


# North wall: she comes in veiled; the rites are read out, an offering carried, the table made ready; Silenus with his lyre, the
# country folk; she starts back in fear.
fig(0, 1.66, 'veiled', 62, walk(upperarm_r=(20, 0, 22), lowerarm_r=(96, 10, 0)), PLUM, VIOLET)
fig(0, 2.3, 'boy', 24, stand(1, upperarm_l=(34, 0, 2), lowerarm_l=(72, -22, 0), upperarm_r=(34, 0, -2), lowerarm_r=(72, 22, 0), head=(-16, 0, 0)), CREAM, tall=.92)
fig(0, 2.85, 'matron', -48, sit(upperarm_r=(40, 0, 4), lowerarm_r=(34, 0, 0), head=(-6, -10, 0)), GOLD, VIOLET, tall=1.0, z=.25, up=.02)
fig(0, 3.5, 'woman', 38, walk(upperarm_l=(28, 0, 14), lowerarm_l=(84, -16, 0), upperarm_r=(12, 0, -14), lowerarm_r=(46, 0, 0), head=(0, -34, 0)), CREAM, GOLD)
fig(0, 4.12, 'woman', 24, stand(1, upperarm_l=(44, 0, -4), lowerarm_l=(40, 0, 0), head=(-8, 22, 0)), SEA, SEA, z=.3)
fig(0, 4.56, 'veiled', 164, sit(upperarm_l=(38, 0, 16), lowerarm_l=(46, 0, 0), upperarm_r=(38, 0, -16), lowerarm_r=(46, 0, 0)), CREAM, VIOLET, tall=1.0)
fig(0, 5.0, 'matron', -36, stand(-1, upperarm_r=(50, 0, 2), lowerarm_r=(38, 0, 0), head=(-10, -14, 0)), PLUM, PLUM, z=.3)
fig(0, 5.7, 'old', -18, stand(1, upperarm_l=(26, 0, 14), lowerarm_l=(98, -40, 0), upperarm_r=(24, 0, -10), lowerarm_r=(92, 34, 0), head=(12, 24, 6)), VIOLET, VIOLET, TAN, GREY, .95)
fig(0, 6.34, 'boy', 30, sit(upperarm_l=(46, 0, 2), lowerarm_l=(92, -30, 0), upperarm_r=(46, 0, -2), lowerarm_r=(92, 30, 0), head=(-4, 0, 0)), SEA, SEA, TAN, DARK, .98, up=.03)
fig(0, 6.74, 'girl', -28, sit(upperarm_r=(30, 0, -6), lowerarm_r=(66, 0, 0), head=(-14, 12, 0)), ROSE, ROSE, FAIR, DARK, 1.02, z=.1, up=.05)
fig(0, 7.42, 'woman', -26, walk(upperarm_l=(62, 0, 46), lowerarm_l=(58, 0, 0), hand_l=(-30, 0, 0), upperarm_r=(20, 0, -34), lowerarm_r=(62, 0, 0), spine_02=(8, 8, 3), head=(4, 28, 0)), WINE, PLUM, tall=.98)
# East wall: Silenus and the bowl, the mask; the god in his bride's lap; the veil lifted from the basket; the winged one with
# the rod.
fig(1, .62, 'old', 32, sit(upperarm_r=(56, 0, -4), lowerarm_r=(52, 14, 0), upperarm_l=(38, 0, 8), lowerarm_l=(58, 0, 0), head=(2, -36, 0)), VIOLET, VIOLET, TAN, GREY, 1.02, up=.03)
fig(1, 1.1, 'boy', -30, stand(-1, spine_01=(-14, 0, 0), spine_02=(-12, 0, 0), upperarm_r=(56, 0, 0), lowerarm_r=(58, 10, 0), head=(-14, 0, 0)), SEA, SEA, TAN, tall=1.0, z=.2)
fig(1, 1.46, 'worker', -20, stand(1, upperarm_r=(128, 0, -18), lowerarm_r=(52, 0, 0), upperarm_l=(6, 0, 12), head=(4, -16, 0)), ROSE, ROSE, TAN, tall=.86, z=.3)
fig(1, 2.42, 'worker', 34, sit(pelvis=(20, 0, 10), spine_01=(10, 0, 8), spine_02=(6, 0, 6), thigh_l=(64, 0, 12), thigh_r=(58, 0, 2), calf_l=(-46, 0, 0), calf_r=(-34, 0, 0), upperarm_l=(76, 0, 40), lowerarm_l=(70, 0, 0), upperarm_r=(20, 0, -30), lowerarm_r=(40, 0, 0), head=(22, -12, 8)), PLUM, PLUM, TAN, DARK, 1.0, up=.02)
fig(1, 2.72, 'matron', 4, sit(upperarm_r=(26, 0, -18), lowerarm_r=(50, 20, 0), head=(-12, -26, 0)), GOLD, VIOLET, tall=1.08, z=.32, up=.1)
fig(1, 3.62, 'veiled', 66, kneel(upperarm_l=(62, 0, 6), lowerarm_l=(18, 0, 0), upperarm_r=(66, 0, -2), lowerarm_r=(22, 0, 0)), GOLD, ROSE, tall=1.02)
fig(1, 3.46, 'girl', 42, stand(1, upperarm_l=(30, 0, 6), lowerarm_l=(70, 0, 0), head=(-8, 0, 0)), CREAM, tall=1.12, z=.35)
fig(1, 4.72, 'woman', 48, walk(upperarm_r=(168, 0, -30), lowerarm_r=(38, 0, 0), upperarm_l=(74, 0, 30), lowerarm_l=(24, 0, 0), hand_l=(-40, 0, 0), spine_02=(6, -14, 0), head=(-4, 24, 0)), PLUM, PLUM, tall=.98)
# West wall, north of the wide door: the lady on her couch; south of it, a boy with a bow.
fig(1, 5.95, 'boy', 26, stand(1, thigh_r=(8, 0, 6), upperarm_r=(26, 0, -20), lowerarm_r=(60, 0, 0), upperarm_l=(20, 0, 16), lowerarm_l=(86, 0, 0), head=(6, 18, 0)), GOLD, GOLD, FAIR, (.35, .22, .1), 1.0)
fig(1, 7.12, 'matron', -30, sit(upperarm_r=(48, 0, 8), lowerarm_r=(116, 10, 0), upperarm_l=(20, 0, 6), lowerarm_l=(52, 0, 0), head=(-4, -8, 6)), PLUM, GOLD, tall=1.05, up=.06)
# South wall: she kneels, her head in another's lap; the dance; and beyond the window the bride at her mirror.
fig(2, .62, 'woman', 58, kneel(pelvis=(-34, 0, 0), spine_01=(-18, 0, 0), spine_02=(-14, 0, 0), head=(-8, -20, 0)), PLUM, VIOLET, tall=1.05)
fig(2, 1.2, 'matron', -34, sit(upperarm_r=(24, 0, -8), lowerarm_r=(44, 20, 0), head=(4, -24, 0)), SEA, SEA, tall=1.02, z=.2, up=.02)
fig(2, 1.72, 'veiled', -16, stand(1, upperarm_r=(66, 0, -8), lowerarm_r=(40, 0, 0), head=(0, -10, 0)), PLUM, PLUM, z=.32)
fig(2, 2.12, 'girl', 172, walk(upperarm_l=(158, 0, 30), lowerarm_l=(40, 0, 0), upperarm_r=(158, 0, -30), lowerarm_r=(40, 0, 0), spine_02=(8, 0, 6), head=(10, 0, 0)), GOLD, GOLD, FAIR, (.32, .18, .08), 1.2)
fig(2, 4.78, 'woman', -14, stand(1, upperarm_r=(52, 0, -2), lowerarm_r=(74, 0, 0), upperarm_l=(38, 0, 0), lowerarm_l=(64, 0, 0), head=(-8, 14, 0)), CREAM, SEA, z=.28)
fig(2, 5.3, 'woman', 16, sit(upperarm_l=(96, 0, 34), lowerarm_l=(116, 0, 0), upperarm_r=(70, 0, -24), lowerarm_r=(118, 0, 0), head=(-4, 0, -8)), GOLD, GOLD, tall=1.06, up=.05)
fig(2, 6.0, 'boy', -40, stand(-1, upperarm_r=(66, 0, 4), lowerarm_r=(52, 0, 0), upperarm_l=(52, 0, 4), lowerarm_l=(60, 0, 0), head=(4, 0, 0)), CREAM, CREAM, FAIR, (.35, .22, .1), .95)
fig(2, 7.1, 'boy', -26, stand(1, upperarm_l=(20, 0, 10), lowerarm_l=(110, 0, 0), head=(6, -18, 0)), VIOLET, VIOLET, FAIR, (.35, .22, .1), 1.02)

# ---------------------------------------------------------------------------------------------------------- drawn
SCENE = None


def paint(rgb):
    key = 'p' + '_'.join(f'{int(v * 255):03d}' for v in rgb)
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    n = m.node_tree
    n.nodes.clear()
    lin = [v ** 2.2 for v in rgb]
    d, e, mix, out = n.nodes.new('ShaderNodeBsdfDiffuse'), n.nodes.new('ShaderNodeEmission'), n.nodes.new('ShaderNodeMixShader'), n.nodes.new('ShaderNodeOutputMaterial')
    d.inputs[0].default_value = e.inputs[0].default_value = (*lin, 1)
    e.inputs[1].default_value = .75
    mix.inputs[0].default_value = .24
    n.links.new(d.outputs[0], mix.inputs[1])
    n.links.new(e.outputs[0], mix.inputs[2])
    n.links.new(mix.outputs[0], out.inputs[0])
    return m


def mesh(name, V, F_, rgb, flat=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in V], [], F_)
    if not flat:
        me.shade_smooth()
    me.materials.append(paint(rgb))
    o = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(o)
    return o


KEPT = {}


def person(x, depth, who, yaw, pose, tunic, mantle, skin, hair, tall, up):
    if who not in KEPT:
        KEPT[who] = T.read_kept(who)
    ps, J = KEPT[who]
    app = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
    j = {b: app(np.asarray(v)) for b, v in J.items()}
    G, at = {}, {}
    for b in T.MOVED:
        p = PARENT[b]
        at[b] = j[b] if p is None else at[p] + G[p] @ (j[b] - j[p])
        t = pose.get(b)
        if b in FREE:
            G[b] = rot(*t) if t else G[p]
        else:
            G[b] = (np.eye(3) if p is None else G[p]) @ (rot(*t) if t else np.eye(3))
    done, low = [], 9
    for q in ps:
        v, out = app(q['V']), 0
        for k, b in enumerate(T.MOVED):
            w = q['W'][:, k:k + 1]
            if w.max() > 0:
                out = out + w * ((v - j[b]) @ G[b].T + at[b])
        low = min(low, out[:, 1].min())
        done.append((q, out))
    k = tall * 1.5 / (1.62 if who not in ('boy', 'girl') else 1.3) * (1 if who not in ('boy', 'girl') else .8)
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    colour = {T.SKIN: skin, T.HAIR: hair, T.CLOTH: tunic, T.CLOTH2: mantle, T.LEATHER: (.3, .18, .1), T.EYES: (.8, .75, .7)}
    for q, v in done:
        v = (v - [0, low, 0]) * k
        X, Y, Z = v[:, 0] * c + v[:, 2] * s, v[:, 1] + up, -v[:, 0] * s + v[:, 2] * c
        part = q['part']
        for m in sorted(set(part.tolist())):
            rgb = mantle if q['name'] in ('palla', 'toga', 'fold') else tunic if q['name'] == 'tunic' else (.45, .3, .16) if q['name'] == 'belt' else colour.get(m, tunic)
            mesh(who, np.stack([X + x, -Z + depth, Y], -1), [f for f, a in zip(q['F'], part) if a == m], rgb)
    # The face, in a few strokes: lids and brows, the nose's shade, the mouth.
    el, er = (app(np.asarray(next(q['V'] for q in ps if q['name'] == n))).mean(0) for n in ('eye_l', 'eye_r'))
    mid, half = (el + er) / 2, abs(el[0] - er[0]) / 2
    ink, lips = (.17, .08, .05), (.5, .2, .15)
    for pts, wide, rgb in (([(half * .45, .004, .5), (half, .011, .46), (half * 1.5, .003, .34)], .0036, ink), ([(half * .3, .021, .55), (half, .032, .5), (half * 1.7, .022, .26)], .0036, ink), ([(half * .95, 0, .5), (half * 1.05, 0, .5)], .0056, ink),
                           ([(-.017, -.068, .52), (0, -.0655, .62), (.017, -.068, .52)], .0055, lips), ([(.01, -.014, .62), (.013, -.034, .75)], .0035, (.55, .33, .22))):
        for sx in ((1, -1) if pts[0][0] > .005 and len(pts) != 2 or wide > .005 and len(pts) == 2 else (1,)):
            P_ = []
            for a, b, c_ in pts:
                v = ((mid + [a * sx, b, .012 + c_ * .034]) - j['head']) @ G['head'].T + at['head']
                v = (v - [0, low, 0]) * k
                P_.append((v[0] * c + v[2] * s + x, v[0] * s - v[2] * c + depth, v[1] + up))
            rod(P_, wide * k, rgb, 6)


def box(x, y, z, w, d, h, rgb):
    V = [(x + a * w / 2, y + b * d / 2, z + c * h) for c in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh('box', V, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], rgb, True)


def rod(P, r, rgb, sides=8):
    V, F_ = [], []
    P = [np.array(p, float) for p in P]
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        d /= np.linalg.norm(d)
        a = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])
        a /= np.linalg.norm(a)
        b, rr = np.cross(d, a), r[i] if isinstance(r, (list, tuple)) else r
        V += [tuple(p + rr * (a * math.cos(t) + b * math.sin(t))) for t in np.linspace(0, 2 * math.pi, sides, False)]
    for i in range(len(P) - 1):
        for k in range(sides):
            F_.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k))
    mesh('rod', V, F_, rgb)


def ball(x, y, z, r, rgb, flat=1.0):
    V, F_ = [], []
    for i in range(9):
        for k in range(14):
            a, b = math.pi * i / 8, 2 * math.pi * k / 14
            V.append((x + r * math.sin(a) * math.cos(b), y + r * math.sin(a) * math.sin(b), z + r * flat * math.cos(a)))
    for i in range(8):
        for k in range(14):
            F_.append((i * 14 + k, i * 14 + (k + 1) % 14, (i + 1) * 14 + (k + 1) % 14, (i + 1) * 14 + k))
    mesh('ball', V, F_, rgb)


def sheet(P, rgb):
    """A cloth between two lines of points."""
    n = len(P[0])
    mesh('sheet', [tuple(p) for l in P for p in l], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], rgb)


def things(strip):
    seat = lambda x, h, w=.5, rgb=(.5, .4, .28), y=.3: box(x, y, 0, w, .4, h, rgb)
    wreath = (.32, .4, .2)
    if strip == 0:
        rod([(2.36, -.34, .96), (2.56, -.34, .95)], .03, (.85, .8, .62))
        sheet([[(2.37, -.35, .96), (2.55, -.35, .95)], [(2.38, -.35, .8), (2.55, -.35, .8)]], (.85, .8, .62))
        seat(2.9, .42, y=.42), seat(4.56, .42, .62, (.42, .3, .2), y=-.1), seat(6.34, .34, .9, (.46, .42, .36)), seat(5.72, .5, .5, (.46, .42, .36), y=.45)
        ball(3.72, -.3, .98, .15, (.62, .5, .3), .2), ball(3.7, -.3, 1.03, .06, wreath), ball(3.78, -.32, 1.03, .05, WINE)
        box(4.6, -.42, .66, .46, .3, .05, (.6, .46, .28))
        ball(4.42, -.42, .78, .12, (.5, .36, .2), .55)
        # The lyre.
        for s in (-1, 1):
            rod([(5.62 + s * .06, -.36, .84), (5.62 + s * .13, -.36, .98), (5.62 + s * .1, -.36, 1.14), (5.62 + s * .13, -.36, 1.24)], .017, (.7, .5, .25))
        rod([(5.47, -.36, 1.19), (5.77, -.36, 1.19)], .013, (.7, .5, .25))
        ball(5.62, -.36, .84, .1, (.45, .3, .16), .8)
        for s in (-.04, 0, .04):
            rod([(5.62 + s, -.38, .88), (5.62 + s, -.38, 1.19)], .004, (.85, .8, .65), 4)
        for s in (-.03, .03):
            rod([(6.44 + s, -.3, .84), (6.44 + s * 1.2, -.32, .68)], .011, (.75, .6, .35))
        # Her mantle, blown out over her head.
        T_ = np.linspace(-.5, math.pi + .35, 24)
        A = [(7.42 + .5 * math.cos(t), .12, 1.12 + .46 * math.sin(t)) for t in T_]
        B = [(7.42 + (.47 - .2 * math.sin(math.pi * i / 23)) * math.cos(t), .16 + .05 * math.sin(i * 1.3), 1.1 + (.43 - .18 * math.sin(math.pi * i / 23)) * math.sin(t)) for i, t in enumerate(T_)]
        sheet([A, B], PLUM)
    elif strip == 1:
        seat(.6, .4, .7, (.46, .42, .36)), seat(2.55, .5, 1.0, (.55, .45, .3), y=.45), seat(2.75, 1.05, .1, (.5, .38, .24), y=.6)
        ball(.92, -.3, .82, .12, (.7, .62, .45), .6), ball(1.32, -.02, 1.38, .1, (.78, .62, .45), 1.15)
        rod([(1.95, -.36, .1), (2.95, -.3, 1.2)], .014, (.6, .5, .25)), ball(2.97, -.3, 1.22, .05, wreath, 1.4)
        ball(2.24, -.2, 1.16, .001, wreath)
        # The basket under its cloth.
        rod([(3.98, -.1, 0), (3.98, -.1, .3)], [.15, .2], (.62, .46, .24), 14), ball(3.98, -.1, .34, .21, (.6, .45, .56), .95)
        # The wings.
        for s, y in ((-1, .3), (1, .24)):
            for k in range(13):
                a = math.radians(-14 + k * 7)
                r = .66 - .022 * abs(k - 7)
                o = np.array([4.68 + s * .05, y + .006 * k, 1.04])
                d, e = np.array([s * math.cos(a), 0, math.sin(a)]), np.array([-s * math.sin(a), 0, math.cos(a)])
                L = [(0, .03), (.35, .05), (.75, .055), (.93, .04), (1, .008)]
                sheet([[tuple(o + d * r * t + e * w_) for t, w_ in L], [tuple(o + d * r * t - e * w_) for t, w_ in L]], (.38 + .03 * (k % 3), .33 + .02 * (k % 3), .36 + .02 * (k % 2)))
        rod([(4.52, -.1, 1.52), (4.1, -.1, 1.66)], .009, (.7, .6, .4))
        rod([(5.72, -.2, .62), (5.68, -.22, .9), (5.75, -.22, 1.16)], .012, (.6, .42, .2))
        seat(7.15, .46, .85, (.52, .36, .2), y=.35), box(7.52, .4, .46, .08, .4, .45, (.52, .36, .2))
    else:
        seat(1.25, .42, .6, (.5, .4, .28), y=.45), seat(5.3, .45, .6, (.6, .46, .26), y=.35)
        rod([(1.96, .1, .1), (1.56, .1, 1.5)], .013, (.6, .5, .25)), ball(1.55, .1, 1.54, .055, wreath, 1.5)
        for s in (-1, 1):
            ball(2.12 + s * .07, -.02, 1.56, .055, (.85, .68, .3), .8)
        T_ = np.linspace(.1, math.pi + 1.2, 24)
        A = [(2.12 + .43 * math.cos(t), .14, .95 + .56 * math.sin(t)) for t in T_]
        B = [(2.12 + (.4 - .16 * math.sin(math.pi * i / 23)) * math.cos(t), .18 + .05 * math.sin(i * 1.3), .93 + (.53 - .16 * math.sin(math.pi * i / 23)) * math.sin(t)) for i, t in enumerate(T_)]
        sheet([A, B], GOLD)
        ball(5.78, -.34, 1.08, .1, (.75, .72, .62), 1.2), ball(5.78, -.36, 1.08, .075, (.42, .4, .38), 1.2)


def render(strip):
    global SCENE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SCENE = sc = bpy.context.scene
    for f in F:
        if f[0] == strip:
            person(*f[1:])
    things(strip)
    for name, energy, turn in (('key', 2.7, (math.radians(52), 0, math.radians(-42))), ('fill', .5, (math.radians(70), 0, math.radians(50)))):
        l = bpy.data.lights.new(name, 'SUN')
        l.energy, l.angle = energy, .4
        o = bpy.data.objects.new(name, l)
        o.rotation_euler = turn
        sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale = 'ORTHO', LONG
    o = bpy.data.objects.new('c', cam)
    o.location, o.rotation_euler = (LONG / 2, -10, HIGH / 2 - .02), (math.pi / 2, 0, 0)
    sc.collection.objects.link(o)
    sc.camera = o
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = W * PX, H * PX
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.render.filepath = path = os.path.join(ROOT, '.cache', 'people', f'frieze{strip}.png')
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path)
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)[::-1]


# ---------------------------------------------------------------------------------------------------------- made to look painted
def mean(a, r):
    """Each point's mean over a square of 2 r + 1."""
    for ax in (0, 1):
        p = np.concatenate([np.repeat(a.take([0], ax), r + 1, ax), a, np.repeat(a.take([-1], ax), r, ax)], ax)
        c = np.cumsum(p, ax, dtype=np.float64)
        n = a.shape[ax]
        a = ((c.take(range(2 * r + 1, 2 * r + 1 + n), ax) - c.take(range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return a


def brushed(a, r):
    """Of the four squares round each point, the evenest one's mean (Kuwahara): flat strokes, sharp edges."""
    m, v = mean(a, r // 2), None
    lum = a[..., :3].mean(-1, keepdims=True)
    v = mean(lum * lum, r // 2) - mean(lum, r // 2) ** 2
    best, low = None, None
    for dy, dx in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        s = lambda q: np.roll(q, (dy * (r // 2 + 1), dx * (r // 2 + 1)), (0, 1))
        mm, vv = s(m), s(v)
        if best is None:
            best, low = mm, vv
        else:
            k = vv < low
            best, low = np.where(k, mm, best), np.where(k, vv, low)
    return best


def cloud(h, w, cell, seed):
    g = np.random.default_rng(seed).random((h // cell + 3, w // cell + 3)).astype(np.float32)
    y, x = np.arange(h) / cell, np.arange(w) / cell
    i, j = y.astype(int), x.astype(int)
    u, v = (y - i)[:, None], (x - j)[None]
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return (g[i][:, j] * (1 - u) + g[i + 1][:, j] * u) * (1 - v) + (g[i][:, j + 1] * (1 - u) + g[i + 1][:, j + 1] * u) * v


def strip_(k):
    a = render(k)
    h, w = a.shape[:2]
    a = np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], -1)
    a = brushed(brushed(a, 4), 3)
    al = np.clip(a[..., 3:], 0, 1)
    c = a[..., :3] / np.maximum(al, .02)
    # Contours, as the painter drew them: where the figure ends and where its light changes at once.
    e = np.abs(np.gradient(al[..., 0], axis=0)) + np.abs(np.gradient(al[..., 0], axis=1)) + .9 * sum(np.abs(np.gradient(c.mean(-1) * al[..., 0], axis=i)) for i in (0, 1))
    e = np.clip(mean(e[..., None], 1) * 3.2, 0, .75)
    c = c * (1 - e) + np.array([.16, .07, .05]) * e
    # The wall behind: cinnabar in tall fields between dark bands with a fine light line, the green ledge they stand on.
    x, y = (np.arange(w) + .5) / w * LONG, HIGH - (np.arange(h) + .5) / h * HIGH - .02
    red = np.array([.52, .1, .065]) * (.86 + .24 * cloud(h, w, 60, 7 + k) + .1 * cloud(h, w, 13, 9 + k))[..., None]
    f = (x + .35 * k) % 1.72
    dark = ((f < .15) * 1.0)[None, :, None]
    line = ((np.abs(f - .165) < .007) | (np.abs(f - 1.713) < .007))[None, :, None] * 1.0
    red = red * (1 - dark) + np.array([.2, .08, .1]) * dark
    red = red * (1 - line * .8) + np.array([.82, .66, .38]) * line * .8
    ledge = (y < .06)[:, None, None] * 1.0
    red = red * (1 - ledge) + np.array([.4, .45, .3]) * (.9 + .2 * cloud(h, w, 40, 3))[..., None] * ledge
    # A soft shade at their feet and beside them.
    shade = mean(np.roll(al, (10, 26), (0, 1)), 16)
    red = red * (1 - .3 * shade * (1 - al))
    o = red * (1 - al) + c * al
    # Worn: paler where the paint is thin, specks where it is gone.
    worn = .3 * mean(np.clip((cloud(h, w, 260, 21 + k) * .45 + cloud(h, w, 70, 22 + k) * .3 + cloud(h, w, 17, 23 + k) * .25 - .5) * 3, 0, 1)[..., None], 5)
    o = o * (1 - worn) + np.array([.74, .6, .46]) * worn
    grain = np.random.default_rng(k).random((h, w, 1)).astype(np.float32)
    o = np.where(grain > .9985, np.array([.76, .66, .52]), o * (.965 + .07 * mean(grain, 1)))
    return o.reshape(h // PX, PX, w // PX, PX, 3).mean((1, 3))


out = np.concatenate([strip_(k) for k in range(3)])
img = bpy.data.images.new('frieze', W, H * 3)
img.pixels.foreach_set(np.concatenate([np.clip(out[::-1], 0, 1), np.ones((*out.shape[:2], 1))], -1).astype(np.float32).ravel())
img.filepath_raw, img.file_format = os.path.join(ROOT, 'public', 'data', 'city3d', 'pompeii', 'frieze.jpg'), 'JPEG'
img.save(quality=86)
print('FRIEZE', os.path.getsize(img.filepath_raw), len(F), 'figures')
