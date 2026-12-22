"""People in the Pompeii look target (v0.87.0): townspeople of a working morning in October AD 79, built from MakeHuman's
CC0 data (the hm08 body, its shape targets, game rig and weights, skin maps, hair, brows, lashes and eyes; copied into
.cache/lookdev/mh from the art/mh folder of cdmx-eagle, the public Tenochtitlan project; see SOURCE-README.md there)
and dressed by rule.

What they wear follows Roman paintings (the shop and street scenes from Pompeii in Naples' museum, the fullers'
frieze) and writers: men in belted tunics to the knee, short-sleeved, of undyed or brown wool, some dyed; a few
citizens in the white toga; women in a long tunic and the stola over it, many with the palla, the mantle, drawn over
the head out of doors; closed shoes or sandals of leather. Nobody here is anyone: shapes, ages and colours are
chosen at random within what the sources show.

Each body: MakeHuman's macro targets (sex, age, three ancestry blends for a varied port town, muscle and weight)
summed onto the base mesh, scaled to a height; the rig's bones placed from its joint cubes; the clothes cut from the
base mesh's own fitted helpers (tights above the belt, the skirt below it) and from shells of the body (mantle, cap,
shoes), all carried by the same weights. Poses (walking, standing, talking) are set bone by bone from directions.
"""
import gzip
import json
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

R2D = math.pi / 180


# ------------------------------------------------------------------------------------------------------- the data
class Data:
    def __init__(self, folder):
        self.dir = folder
        self.verts, self.uvs, self.faces, self.groups = self.obj('base')
        self.W = json.load(open(self.path('weights.game_engine.json')))['weights']
        self.R = json.load(open(self.path('rig.game_engine.json')))
        # Each vertex's bones, strongest four.
        wm = {}
        for b, lst in self.W.items():
            for i, w in lst:
                wm.setdefault(i, []).append((b, w))
        self.wmap = {i: sorted(l, key=lambda x: -x[1])[:4] for i, l in wm.items()}
        self._targets = {}
        self._clo = {}

    def path(self, f):
        return os.path.join(self.dir, f)

    def obj(self, name):
        V, T, F, G = [], [], [], {}
        g = ''
        with open(self.path(name + '.obj'), encoding='utf8', errors='ignore') as fh:
            for line in fh:
                a = line.split()
                if not a:
                    continue
                if a[0] == 'v':
                    V.append([float(x) for x in a[1:4]])
                elif a[0] == 'vt':
                    T.append([float(x) for x in a[1:3]])
                elif a[0] == 'g':
                    g = a[1] if len(a) > 1 else ''
                elif a[0] == 'f':
                    corners = []
                    for c in a[1:]:
                        p = c.split('/')
                        corners.append((int(p[0]) - 1, int(p[1]) - 1 if len(p) > 1 and p[1] else 0))
                    F.append((g, corners))
                    G.setdefault(g, set()).update(v for v, _ in corners)
        return np.array(V, np.float64), np.array(T or [[0, 0]], np.float64), F, G

    def target(self, name):
        if name not in self._targets:
            rows = []
            p = self.path(name + '.target.gz')
            if os.path.exists(p):
                for line in gzip.open(p, 'rt'):
                    a = line.split()
                    if len(a) == 4 and a[0].isdigit():
                        rows.append([float(x) for x in a])
            self._targets[name] = np.array(rows) if rows else np.zeros((0, 4))
        return self._targets[name]

    def clothes(self, name):
        """A fitted asset (.mhclo): its own mesh, and for each vertex three base vertices, weights and an offset."""
        if name not in self._clo:
            V, T, F, _ = self.obj(name)
            scale, fit, started = {}, [], False
            for line in open(self.path(name + '.mhclo'), encoding='utf8', errors='ignore'):
                a = line.split()
                if not a:
                    continue
                if a[0] in ('x_scale', 'y_scale', 'z_scale'):
                    scale['xyz'.index(a[0][0])] = (int(a[1]), int(a[2]), float(a[3]))
                elif a[0] == 'verts':
                    started = True
                elif started:
                    if not a[0].lstrip('-').isdigit():
                        if fit:
                            break
                        continue
                    fit.append([float(x) for x in a])
            assert len(fit) == len(V), (name, len(fit), len(V))
            tex = None
            mat = self.path(name + '.mhmat')
            if os.path.exists(mat):
                for line in open(mat, encoding='utf8', errors='ignore'):
                    a = line.split()
                    if len(a) > 1 and a[0] == 'diffuseTexture':
                        tex = os.path.basename(a[1])
            self._clo[name] = (V, T, F, scale, fit, tex)
        return self._clo[name]


D = None


def load(folder):
    global D
    if D is None:
        D = Data(folder)
    return D


# ------------------------------------------------------------------------------------------------------- one body
def shape_of(p):
    """The base mesh morphed by MakeHuman's macro targets for a person p (obj coordinates, decimetres, y up)."""
    s = D.verts.copy()
    sex = 'female' if p['woman'] else 'male'

    def add(name, k):
        if k <= 0:
            return
        t = D.target(name)
        if len(t):
            s[t[:, 0].astype(int)] += k * t[:, 1:4]
    for race, q in zip(('caucasian', 'african', 'asian'), p['blend']):
        add(f'{race}-{sex}-young', q * (1 - p['age']))
        add(f'{race}-{sex}-old', q * p['age'])
    root = f'universal-{sex}-young-'
    add(root + 'averagemuscle-averageweight', 1 - p['build'] - p['muscle'])
    add(root + 'maxmuscle-averageweight', p['muscle'])
    add(root + 'averagemuscle-maxweight', p['build'])
    return s


def to_blender(s, height):
    """obj (x, y up, z forward) in decimetres to Blender (x, -z, y) in metres, scaled to the height, feet at 0."""
    body = np.array(sorted(D.groups['body']))
    b = np.stack([s[:, 0], -s[:, 2], s[:, 1]], 1)
    lo, hi = b[body, 2].min(), b[body, 2].max()
    k = height / (hi - lo)
    b = b * k
    b[:, 2] -= lo * k
    return b, k


def vnormals(P, faces):
    N = np.zeros_like(P)
    for f in faces:
        a, b, c = P[f[0]], P[f[1]], P[f[2]]
        n = np.cross(b - a, c - a)
        for v in f:
            N[v] += n
    L = np.linalg.norm(N, axis=1, keepdims=True)
    return N / np.maximum(L, 1e-9)


def cube(B, name):
    return B[sorted(D.groups[name])].mean(0)


def bone_point(B, spec):
    if spec['strategy'] == 'CUBE':
        return cube(B, spec['cube_name'])
    if spec['strategy'] == 'MEAN':
        return B[spec['vertex_indices']].mean(0)
    return np.array(spec['default_position'])


# Clothes' colours (linear, before the texture's grain): wool undyed, brown, grey; dyed with madder, weld, woad.
UNDYED = [(.7, .64, .52), (.62, .56, .45), (.46, .36, .25), (.5, .47, .42), (.38, .3, .22)]
DYED = [(.56, .17, .11), (.72, .52, .24), (.3, .38, .34), (.26, .31, .45), (.6, .3, .2), (.48, .38, .5)]
WHITE = (.88, .86, .8)


def person(rnd, role):
    woman = role in ('woman', 'matron')
    age = rnd.uniform(0.0, 0.35) if role != 'old' else rnd.uniform(0.55, 0.8)
    if role == 'matron':
        age = rnd.uniform(0.25, 0.5)
    a = rnd.random()
    blend = (0.9, 0.06, 0.04) if a < 0.7 else (0.65, 0.3, 0.05) if a < 0.88 else (0.6, 0.05, 0.35)
    p = dict(
        role=role, woman=woman, age=age, blend=blend,
        muscle=rnd.uniform(0.1, 0.5) if role == 'worker' else rnd.uniform(0.0, 0.3),
        build=rnd.uniform(0.0, 0.35),
        height=(rnd.gauss(1.53, 0.04) if woman else rnd.gauss(1.66, 0.05)),
        skin_tint=[(.95, .84, .74), (.86, .72, .6), (.78, .62, .5), (.66, .5, .38), (.5, .36, .27)][min(4, int(rnd.random() ** 1.3 * 4 + (1 if blend[1] > 0.2 else 0)))],
        hair=(rnd.choice(['short01', 'short03']) if not woman else rnd.choice(['braid01', 'ponytail01'])),
        hair_col=rnd.choice([(.05, .035, .025), (.09, .06, .04), (.03, .025, .02), (.14, .09, .05)]) if role != 'old' else (.32, .3, .28),
    )
    if role == 'worker':
        p['tunic'] = rnd.choice(UNDYED[2:] + UNDYED[:2])
        p['cap'] = rnd.random() < 0.3
    elif role == 'citizen':
        p['tunic'] = rnd.choice(UNDYED[:2] + DYED[:3] + [WHITE])
    elif role == 'toga':
        p['tunic'] = WHITE
        p['toga'] = True
    elif role == 'old':
        p['tunic'] = rnd.choice(UNDYED)
    else:
        p['tunic'] = rnd.choice(DYED + [WHITE, UNDYED[0]])
        p['palla'] = rnd.random() < (0.75 if role == 'matron' else 0.5)
        p['palla_col'] = rnd.choice(DYED + UNDYED[:2] + [WHITE])
    p['shoes'] = rnd.choice([(.3, .2, .12), (.22, .14, .08), (.4, .28, .16)])
    return p


# ---------------------------------------------------------------------------------------------------- materials
MATS = {}


def _img(path, data=False):
    im = bpy.data.images.load(path, check_existing=True)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    return im


def mat_skin(p, folder):
    key = ('skin', p['woman'], p['age'] > 0.4, tuple(p['skin_tint']))
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new('skin')
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    sex = 'female' if p['woman'] else 'male'
    f = f'middleage_lightskinned_{sex}_diffuse2.png' if p['age'] > 0.4 else f'young_lightskinned_{sex}_diffuse3.png'
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = _img(os.path.join(folder, f))
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    nt.links.new(tx.outputs['Color'], mix.inputs['A'])
    mix.inputs['B'].default_value = (*[c ** 2.2 * 1.25 for c in p['skin_tint']], 1)
    nt.links.new(mix.outputs['Result'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.5
    bs.inputs['Subsurface Weight'].default_value = 0.2
    bs.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
    bs.inputs['Subsurface Scale'].default_value = 0.006
    MATS[key] = m
    return m


PH = None  # the Poly Haven scans' folder


def mat_cloth(col, kind='wool'):
    """Wool (linen's weave, coarser), felt, or leather: the colour times the scan's grain, box-mapped in the person's
    own space, with soft vertical folds."""
    key = ('cloth', kind, tuple(round(c, 3) for c in col))
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links.new
    bs = N['Principled BSDF']
    scan = 'brown_leather' if kind == 'leather' else 'rough_linen'
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (3.0, 3.0, 3.0) if kind != 'leather' else (6.0, 6.0, 6.0)
    L(tc.outputs['Object'], mp.inputs['Vector'])
    tx = N.new('ShaderNodeTexImage')
    tx.image = _img(os.path.join(PH, scan, 'Diffuse_1k.jpg'))
    tx.projection = 'BOX'
    tx.projection_blend = 0.3
    L(mp.outputs['Vector'], tx.inputs['Vector'])
    bw = N.new('ShaderNodeRGBToBW')
    L(tx.outputs['Color'], bw.inputs[0])
    gr = N.new('ShaderNodeMapRange')
    gr.inputs['From Min'].default_value, gr.inputs['From Max'].default_value = 0.05, 0.6
    gr.inputs['To Min'].default_value, gr.inputs['To Max'].default_value = 0.72, 1.2
    L(bw.outputs[0], gr.inputs['Value'])
    mul = N.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    mul.inputs['A'].default_value = (*[c ** 2.2 for c in col], 1)
    L(gr.outputs['Result'], mul.inputs['B'])
    # Each copy of a person dyed a little differently (a batch of wool never matches the last), so the same body
    # in two places doesn't wear the same clothes.
    oi = N.new('ShaderNodeObjectInfo')
    r2 = N.new('ShaderNodeMath')
    r2.operation = 'FRACT'
    r7 = N.new('ShaderNodeMath')
    r7.operation = 'MULTIPLY'
    r7.inputs[1].default_value = 7.31
    L(oi.outputs['Random'], r7.inputs[0])
    L(r7.outputs[0], r2.inputs[0])
    hu = N.new('ShaderNodeMapRange')
    hu.inputs['To Min'].default_value, hu.inputs['To Max'].default_value = 0.47, 0.53
    L(oi.outputs['Random'], hu.inputs['Value'])
    va = N.new('ShaderNodeMapRange')
    va.inputs['To Min'].default_value, va.inputs['To Max'].default_value = 0.78, 1.18
    L(r2.outputs[0], va.inputs['Value'])
    hsv = N.new('ShaderNodeHueSaturation')
    L(hu.outputs['Result'], hsv.inputs['Hue'])
    L(va.outputs['Result'], hsv.inputs['Value'])
    hsv.inputs['Saturation'].default_value = 1.0 if kind == 'leather' else 0.9
    L(mul.outputs['Result'], hsv.inputs['Color'])
    L(hsv.outputs['Color'], bs.inputs['Base Color'])
    # Folds hanging down: noise stretched along the height.
    st = N.new('ShaderNodeMapping')
    st.inputs['Scale'].default_value = (16.0, 16.0, 2.2)
    L(tc.outputs['Object'], st.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = 2.0
    L(st.outputs['Vector'], nz.inputs['Vector'])
    b1 = N.new('ShaderNodeBump')
    b1.inputs['Strength'].default_value = 0.0 if kind == 'leather' else 0.35
    b1.inputs['Distance'].default_value = 0.02
    L(nz.outputs['Fac'], b1.inputs['Height'])
    b2 = N.new('ShaderNodeBump')
    b2.inputs['Strength'].default_value = 0.35
    b2.inputs['Distance'].default_value = 0.002
    L(bw.outputs[0], b2.inputs['Height'])
    L(b1.outputs['Normal'], b2.inputs['Normal'])
    L(b2.outputs['Normal'], bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value = 0.55 if kind == 'leather' else 0.9
    if kind != 'leather':
        bs.inputs['Sheen Weight'].default_value = 0.35
    MATS[key] = m
    return m


def mat_alpha(folder, tex, col, name, rough=0.45):
    key = ('alpha', tex, tuple(col))
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = _img(os.path.join(folder, tex))
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    nt.links.new(tx.outputs['Color'], mix.inputs['A'])
    mix.inputs['B'].default_value = (*[c * 4 for c in col], 1)
    nt.links.new(mix.outputs['Result'], bs.inputs['Base Color'])
    nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
    bs.inputs['Roughness'].default_value = rough
    MATS[key] = m
    return m


# ------------------------------------------------------------------------------------------------- build a person
def build(p, folder, coll, name, smooth=1):
    """An armature and a mesh (body and clothes in one, a material each), plus hair, brows, lashes and eyes."""
    S = shape_of(p)
    B, k = to_blender(S, p['height'])
    # The rig.
    arm_data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, arm_data)
    coll.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for bn, spec in D.R.items():
        e = arm_data.edit_bones.new(bn)
        e.head = Vector(bone_point(B, spec['head']))
        e.tail = Vector(bone_point(B, spec['tail']))
        if (e.tail - e.head).length < 1e-4:
            e.tail = e.head + Vector((0, 0, 0.01))
        e.roll = spec.get('roll', 0)
        eb[bn] = e
    for bn, spec in D.R.items():
        if spec.get('parent'):
            eb[bn].parent = eb[spec['parent']]
            eb[bn].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.select_set(False)
    J = {bn: (Vector(bone_point(B, s['head'])), Vector(bone_point(B, s['tail']))) for bn, s in D.R.items()}

    # Landmarks for cutting the clothes.
    zof = lambda bn: J[bn][0].z
    waist, knee, ankle = zof('spine_01') + 0.04, zof('calf_l'), zof('foot_l')
    neck = zof('neck_01')
    shoulder = {s: J[f'upperarm_{s}'][0] for s in 'lr'}
    elbow = {s: J[f'lowerarm_{s}'][0] for s in 'lr'}
    headc = (J['head'][0] + J['head'][1]) / 2

    verts, src, faces, fuv, fmat = [], [], [], [], []
    mats = []
    vmap = {}

    def matidx(m):
        if m not in mats:
            mats.append(m)
        return mats.index(m)

    def use(i, P=None, key=None):
        key = key if key is not None else i
        if key not in vmap:
            vmap[key] = len(verts)
            verts.append(P if P is not None else B[i])
            src.append(i)
        return vmap[key]

    def arm_t(pt, s):
        """How far along the upper arm a point lies, 0 at the shoulder, 1 at the elbow (negative: not on the arm)."""
        a, b = shoulder[s], elbow[s]
        d = b - a
        return (Vector(pt) - a).dot(d) / d.length_squared

    def side(pt):
        return 'l' if pt[0] > 0 else 'r'

    # Clothes' cut: sleeves to above the elbow (men), to the elbow (women); hems at the knee or the ankle.
    sleeve = 0.5 if not p['woman'] else 0.95
    hem = knee + 0.03 if not p['woman'] else ankle + 0.06
    tunic_m = matidx(mat_cloth(p['tunic']))
    belt_m = matidx(mat_cloth(p['shoes'], 'leather'))

    nk = J['neck_01'][0]

    def neckline(pt, margin=0.0):
        """Inside the neck opening: near the neck and above the collarbones, or above the shoulders' tops."""
        r = math.hypot(pt[0] - nk.x, pt[1] - nk.y)
        return pt[2] > neck + 0.035 - margin or (pt[2] > neck - 0.07 - margin and r < 0.085 + margin)

    def covered(pt, margin):
        """Whether the clothes cover this point of the body (with a margin, so the skin under them can go)."""
        x, y, z = pt
        if z < hem + margin or neckline(pt, -margin):
            return False
        t = arm_t(pt, side(pt))
        if abs(x) > abs(shoulder[side(pt)].x) - 0.02 and t > 0:
            return t < sleeve - margin * 4
        return True

    # The body, less what the clothes hide.
    skin = matidx(mat_skin(p, folder))
    for g, corners in D.faces:
        if g != 'body':
            continue
        if all(covered(B[v], 0.03) for v, _ in corners):
            continue
        faces.append([use(v) for v, _ in corners])
        fuv.append([D.uvs[t] for _, t in corners])
        fmat.append(skin)

    # The tunic's top: the tights above the belt, loosened (pushed out along their normals), sleeves cut.
    tights = [(g, c) for g, c in D.faces if g == 'helper-tights']
    tv = sorted({v for _, c in tights for v, _ in c})
    tl = {v: i for i, v in enumerate(tv)}
    TN = vnormals(B[tv], [[tl[v] for v, _ in c] for _, c in tights])

    def loosen(v):
        pt = B[v]
        z = pt[2]
        out = 0.012 + 0.012 * max(0.0, min(1.0, (neck - 0.1 - z) / 0.3))
        if abs(z - waist) < 0.05:
            out *= 0.5  # the belt draws it in
        elif waist < z < waist + 0.12:
            out += 0.012  # bloused over the belt
        return pt + TN[tl[v]] * out

    for g, c in tights:
        pts = [B[v] for v, _ in c]
        if min(q[2] for q in pts) < waist - 0.02 or any(neckline(q) for q in pts):
            continue
        s = side(sum(pts) / len(pts))
        if any(abs(q[0]) > abs(shoulder[s].x) - 0.02 and arm_t(q, s) > sleeve for q in pts):
            continue
        zc = sum(q[2] for q in pts) / len(pts)
        faces.append([use(v, loosen(v), ('t', v)) for v, _ in c])
        fuv.append([(0, 0)] * len(c))
        fmat.append(belt_m if abs(zc - waist) < 0.022 else tunic_m)

    # Below the belt: the skirt helper, down to the hem, with folds.
    skirt = [(g, c) for g, c in D.faces if g == 'helper-skirt']
    pelvis = J['pelvis'][0]
    rnd = random.Random(p.get('seed', 1))
    ph = rnd.uniform(0, 6.28)

    def fold(v):
        pt = B[v].copy()
        z = pt[2]
        t = max(0.0, min(1.0, (waist - z) / max(0.2, waist - hem)))
        a = math.atan2(pt[1] - pelvis.y, pt[0] - pelvis.x)
        r = math.hypot(pt[0] - pelvis.x, pt[1] - pelvis.y)
        r2 = r * (1 + (0.06 if p['woman'] else -0.16) * t) + 0.012 * t * math.sin(13 * a + ph) + 0.006 * t * math.sin(29 * a + 2 * ph)
        pt[0] = pelvis.x + (pt[0] - pelvis.x) * r2 / max(r, 1e-6)
        pt[1] = pelvis.y + (pt[1] - pelvis.y) * r2 / max(r, 1e-6)
        # One hem line, a little uneven as cloth hangs, rather than the helper's faces cut off in steps.
        pt[2] = max(z, hem + 0.008 * math.sin(3 * a + ph) + 0.004 * math.sin(7 * a - ph))
        return pt

    for g, c in skirt:
        pts = [B[v] for v, _ in c]
        if max(q[2] for q in pts) <= hem + 0.012 or max(q[2] for q in pts) > waist + 0.02:
            continue
        zc = sum(q[2] for q in pts) / len(pts)
        faces.append([use(v, fold(v), ('s', v)) for v, _ in c])
        fuv.append([(0, 0)] * len(c))
        fmat.append(belt_m if abs(zc - waist) < 0.022 and not p['woman'] else tunic_m)

    # Shells of the body: shoes, a mantle over the head and shoulders, a felt cap, the toga's fold across the chest.
    body_faces = [c for g, c in D.faces if g == 'body']
    bv = sorted({v for c in body_faces for v, _ in c})
    bl = {v: i for i, v in enumerate(bv)}
    BN = vnormals(B[bv], [[bl[v] for v, _ in c] for c in body_faces])

    def shell(tag, test, offset, m):
        for c in body_faces:
            pts = [B[v] for v, _ in c]
            if not all(test(q) for q in pts):
                continue
            faces.append([use(v, B[v] + BN[bl[v]] * offset(B[v]), (tag, v)) for v, _ in c])
            fuv.append([(0, 0)] * len(c))
            fmat.append(m)

    shell('shoe', lambda q: q[2] < ankle - 0.005, lambda q: 0.005, belt_m)
    hood = False
    if p.get('palla'):
        hood = True
        pm = matidx(mat_cloth(p['palla_col']))
        face_front = lambda q: q[1] < headc.y - 0.035 and q[2] > zof('neck_01') + 0.02 and q[2] < headc.z + 0.06
        shell('palla', lambda q: q[2] > neck - 0.2 and not face_front(q) and not (abs(q[0]) > abs(shoulder[side(q)].x) + 0.06 and arm_t(q, side(q)) > 0.35),
              lambda q: 0.03 + 0.03 * max(0.0, (q[2] - neck) / 0.25), pm)
    if p.get('cap'):
        shell('cap', lambda q: q[2] > J['head'][1].z - 0.075, lambda q: 0.012, matidx(mat_cloth((.3, .22, .15), 'felt')))
    if p.get('toga'):
        tm = matidx(mat_cloth(WHITE))
        a0, a1 = shoulder['l'] + Vector((0, 0, 0.06)), J['thigh_r'][0]
        dd = (a1 - a0).normalized()
        shell('toga', lambda q: q[2] > hem + 0.05 and q[2] < neck and (Vector(q) - a0 - dd * (Vector(q) - a0).dot(dd)).length < 0.13 + 0.0 * q[2]
              and not (abs(q[0]) > abs(shoulder[side(q)].x) and arm_t(q, side(q)) > 0.6),
              lambda q: 0.045, tm)

    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    uvl.data.foreach_set('uv', np.array([c for f in fuv for c in f], np.float32).ravel())
    me.polygons.foreach_set('material_index', np.array(fmat, np.int32))
    for m in mats:
        me.materials.append(m)
    me.shade_smooth()
    ob = bpy.data.objects.new(name + '-body', me)
    coll.objects.link(ob)
    vg = {bn: ob.vertex_groups.new(name=bn) for bn in D.R}
    for i, s in enumerate(src):
        for bn, w in D.wmap.get(s, ()):
            vg[bn].add([i], w, 'REPLACE')
    ob.parent = arm
    md = ob.modifiers.new('rig', 'ARMATURE')
    md.object = arm
    sub = ob.modifiers.new('smooth', 'SUBSURF')
    sub.levels = 0
    sub.render_levels = smooth
    parts = [ob]

    # Hair (none under a mantle), brows, lashes, eyes: fitted to this body, carried by the head.
    fitted = [('eyebrow001', p['hair_col']), ('eyelashes01', (.02, .015, .01)), ('high-poly', None)]
    if not hood:
        fitted.insert(0, (p['hair'], p['hair_col']))
    for asset, col in fitted:
        V, T, F, scale, fit, tex = D.clothes(asset)
        kk = [abs(S[a][i] - S[b][i]) / ln for i, (a, b, ln) in sorted(scale.items())]
        P = []
        for f in fit:
            if len(f) < 9:
                P.append(S[int(f[0])])
            else:
                a, b, c, u, v, w, x, y, z = f
                P.append(S[int(a)] * u + S[int(b)] * v + S[int(c)] * w + np.array([x * kk[0], y * kk[1], z * kk[2]]))
        P = np.array(P)
        Pb = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1) * k
        Pb[:, 2] -= (np.stack([S[:, 0], -S[:, 2], S[:, 1]], 1) * k)[sorted(D.groups['body']), 2].min()
        m2 = bpy.data.meshes.new(asset)
        m2.from_pydata([tuple(v) for v in Pb], [], [[v for v, _ in c] for _, c in F])
        m2.update()
        u2 = m2.uv_layers.new(name='UVMap')
        u2.data.foreach_set('uv', np.array([T[t] for _, c in F for _, t in c], np.float32).ravel())
        m2.shade_smooth()
        if asset == 'high-poly':
            mt = mat_alpha(folder, 'brown_eye.png', (.25, .25, .25), 'eyes', 0.15)
        else:
            mt = mat_alpha(folder, tex or (asset + '_diffuse.png'), col, asset, 0.45 if 'eye' not in asset else 0.6)
        m2.materials.append(mt)
        o2 = bpy.data.objects.new(f'{name}-{asset}', m2)
        coll.objects.link(o2)
        g2 = o2.vertex_groups.new(name='head')
        g2.add(list(range(len(Pb))), 1.0, 'REPLACE')
        o2.parent = arm
        md2 = o2.modifiers.new('rig', 'ARMATURE')
        md2.object = arm
        parts.append(o2)
    ankle_rest = {s: J[f'foot_{s}'][0].z for s in 'lr'}
    return dict(arm=arm, parts=parts, p=p, ankle=ankle_rest)


# ----------------------------------------------------------------------------------------------------------- poses
def _dir(fwd, side=0.0, down=1.0):
    return Vector((side, -fwd, -down)).normalized()


def pose_dirs(kind, phase, rnd):
    """Directions (armature space: -y ahead, +x the person's left, +z up) for the limbs, by pose."""
    d = {}
    if kind == 'walk':
        for s, sx, ph in (('l', 1, phase), ('r', -1, phase + math.pi)):
            th = 22 * R2D * math.sin(ph)
            kn = (5 + 38 * max(0.0, math.cos(ph))) * R2D
            d[f'thigh_{s}'] = Vector((0.03 * sx, -math.sin(th), -math.cos(th)))
            d[f'calf_{s}'] = Vector((0.01 * sx, -math.sin(th - kn), -math.cos(th - kn)))
            fl = -15 * R2D * math.sin(ph)
            ab = 7 * R2D
            el = (16 + 10 * max(0.0, math.sin(-ph))) * R2D
            d[f'upperarm_{s}'] = Vector((sx * math.sin(ab), -math.sin(fl) * math.cos(ab), -math.cos(fl) * math.cos(ab)))
            d[f'lowerarm_{s}'] = Vector((sx * math.sin(ab) * 0.5, -math.sin(fl + el), -math.cos(fl + el)))
    else:
        rest_leg = rnd.choice('lr')
        for s, sx in (('l', 1), ('r', -1)):
            kn = (12 if s == rest_leg else 2) * R2D
            th = (4 if s == rest_leg else 0) * R2D
            d[f'thigh_{s}'] = Vector((0.04 * sx, -math.sin(th), -math.cos(th)))
            d[f'calf_{s}'] = Vector((0.01 * sx, -math.sin(th - kn), -math.cos(th - kn)))
            fl, ab, el = 4 * R2D, 6 * R2D, rnd.uniform(8, 22) * R2D
            if kind == 'talk' and s == ('r' if rnd.random() < 0.7 else 'l'):
                fl, ab, el = rnd.uniform(15, 35) * R2D, 12 * R2D, rnd.uniform(60, 95) * R2D
            if kind == 'counter':
                fl, ab, el = 25 * R2D, 10 * R2D, 55 * R2D
            d[f'upperarm_{s}'] = Vector((sx * math.sin(ab), -math.sin(fl) * math.cos(ab), -math.cos(fl) * math.cos(ab)))
            d[f'lowerarm_{s}'] = Vector((sx * math.sin(ab) * 0.6, -math.sin(fl + el), -math.cos(fl + el)))
    return {k: v.normalized() for k, v in d.items()}


def apply_pose(ch, arm, kind, phase, rnd):
    bones = arm.data.bones
    want = pose_dirs(kind, phase, rnd)
    # Head turned a little, now and then.
    order = sorted(D.R, key=lambda b: _depth(b))
    posed = {}
    for bn in order:
        rest = bones[bn].matrix_local
        par = D.R[bn].get('parent')
        base = posed[par] @ bones[par].matrix_local.inverted() @ rest if par else rest.copy()
        q = Quaternion()
        if bn in want:
            R3 = base.to_3x3()
            y = R3.col[1].normalized()
            Q = y.rotation_difference(want[bn])
            q = (R3.inverted() @ Q.to_matrix() @ R3).to_quaternion()
        elif bn == 'head':
            q = Quaternion((0, 0, 1), rnd.uniform(-0.35, 0.35)) if kind != 'walk' else Quaternion((0, 0, 1), rnd.uniform(-0.12, 0.12))
            R3 = base.to_3x3()
            q = (R3.inverted() @ q.to_matrix() @ R3).to_quaternion()
        pb = arm.pose.bones[bn]
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = q
        posed[bn] = base @ q.to_matrix().to_4x4()
    # Keep the lower ankle where it stood: the body drops as the legs open.
    drop = min(posed[f'foot_{s}'].translation.z - ch['ankle'][s] for s in 'lr')
    return -drop


_DEPTH = {}


def _depth(b):
    if b not in _DEPTH:
        p = D.R[b].get('parent')
        _DEPTH[b] = 0 if not p else _depth(p) + 1
    return _DEPTH[b]


def instance(ch, coll, name):
    """A copy of a built person sharing its meshes, with its own rig (and so its own pose)."""
    arm = ch['arm'].copy()
    arm.data = ch['arm'].data
    coll.objects.link(arm)
    for o in ch['parts']:
        c = o.copy()
        coll.objects.link(c)
        c.parent = arm
        for md in c.modifiers:
            if md.type == 'ARMATURE':
                md.object = arm
    arm.name = name
    return arm


# -------------------------------------------------------------------------------------------------------- placing
def _seg_dist(p, a, b):
    ax, ay = b[0] - a[0], b[1] - a[1]
    L2 = ax * ax + ay * ay or 1e-9
    t = max(0.0, min(1.0, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / L2))
    return math.hypot(p[0] - a[0] - t * ax, p[1] - a[1] - t * ay)


def _in_ring(p, r):
    inside = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]
        xj, yj = r[j]
        if (yi > p[1]) != (yj > p[1]) and p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def places(plan, rnd, cams, reach=62.0):
    """Where people are: walking the pavements, at the shops, behind the counters, about to cross, talking at the
    corners. Each: (x, y, z, heading (radians, 0 = facing +x), pose, phase)."""
    floor = plan.get('floor', 0.3)
    streets = plan['streets']
    segs = [(s, l[i - 1], l[i]) for s in streets for l in s['lines'] for i in range(1, len(l))]
    blocks = plan.get('blocks', [])

    def on_pavement(p):
        if any(_seg_dist(p, a, b) < s['c'] + 0.25 for s, a, b in segs):
            return False
        if not any(_seg_dist(p, a, b) < s['f'] - 0.35 for s, a, b in segs):
            return False
        return not any(_in_ring(p, r) for r in blocks)

    def clear(p, d=0.7):
        return all(math.hypot(p[0] - q[0], p[1] - q[1]) > d for q in taken) and all(math.hypot(p[0] - c[0], p[1] - c[1]) > 3.0 for c in cams)

    out, taken = [], []
    for s, a, b in segs:
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 1:
            continue
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        nx, ny = -dy, dx
        per = 5.5 if s['cls'] == 'main' else 14.0
        for side in (1, -1):
            off = side * (s['c'] + (s['f'] - s['c']) * rnd.uniform(0.35, 0.65))
            t = rnd.uniform(0, per)
            while t < L:
                p = (a[0] + dx * t + nx * off, a[1] + dy * t + ny * off)
                t += per * rnd.uniform(0.5, 1.5)
                if math.hypot(*p) > reach or not on_pavement(p) or not clear(p):
                    continue
                h = math.atan2(dy, dx) + (0 if rnd.random() < 0.5 else math.pi) + rnd.uniform(-0.12, 0.12)
                taken.append(p)
                out.append((p[0], p[1], floor, h, 'walk', rnd.uniform(0, 6.28)))
                # Now and then two walking together.
                if rnd.random() < 0.2:
                    q = (p[0] + math.cos(h + math.pi / 2) * 0.6, p[1] + math.sin(h + math.pi / 2) * 0.6)
                    if on_pavement(q) and clear(q, 0.5):
                        taken.append(q)
                        out.append((q[0], q[1], floor, h, 'walk', out[-1][5] + rnd.uniform(-0.5, 0.5)))
    for sh in plan.get('shops', []):
        a, f = sh['at'], sh['face']
        if math.hypot(*a) > reach:
            continue
        if rnd.random() < 0.4 and clear(a) and on_pavement(a):
            taken.append(tuple(a))
            out.append((a[0], a[1], floor, f + rnd.uniform(-0.4, 0.4), rnd.choice(['stand', 'talk', 'stand']), 0))
        if sh['kind'] in ('bar', 'shop', 'bakery') and rnd.random() < 0.45:
            q = (a[0] + math.cos(f) * 2.9, a[1] + math.sin(f) * 2.9)
            if clear(q):
                taken.append(q)
                out.append((q[0], q[1], floor, f + math.pi + rnd.uniform(-0.3, 0.3), 'counter' if sh['kind'] == 'bar' else 'stand', 0))
    for c in plan.get('crossings', []):
        for e in (c['a'], c['b']):
            if rnd.random() < 0.5 and clear(e):
                o = c['b'] if e is c['a'] else c['a']
                taken.append(tuple(e))
                out.append((e[0], e[1], floor, math.atan2(o[1] - e[1], o[0] - e[0]), 'stand', 0))
    # Groups talking at the corners of the crossing.
    for k in range(4):
        a = k * math.pi / 2 + rnd.uniform(0.6, 1.0)
        c = (math.cos(a) * 6.5, math.sin(a) * 6.5)
        if not on_pavement(c):
            continue
        n = rnd.choice([2, 3, 3])
        for j in range(n):
            b = a + j * 2 * math.pi / n
            q = (c[0] + math.cos(b) * 0.55, c[1] + math.sin(b) * 0.55)
            if on_pavement(q) and clear(q, 0.4):
                taken.append(q)
                out.append((q[0], q[1], floor, b + math.pi, 'talk' if j == 0 else 'stand', 0))
    return out


ROLES = [('worker', 0.24), ('citizen', 0.16), ('toga', 0.05), ('old', 0.08), ('woman', 0.3), ('matron', 0.17)]


def populate(plan, coll, folder, cams, kinds=20, seed=79, smooth=1):
    global PH
    PH = os.path.join(os.path.dirname(folder), 'polyhaven')
    load(folder)
    rnd = random.Random(seed)
    built = []
    for i in range(kinds):
        x, role = rnd.random(), ROLES[-1][0]
        for r, w in ROLES:
            if x < w:
                role = r
                break
            x -= w
        p = person(rnd, role)
        p['seed'] = i
        built.append(build(p, folder, coll, f'person{i:02d}', smooth))
    spots = places(plan, rnd, cams)
    shop_roles = [c for c in built if c['p']['role'] in ('worker', 'citizen', 'woman', 'old')]
    placed = []
    for n, (x, y, z, h, kind, ph) in enumerate(spots):
        pool = shop_roles if kind == 'counter' else built
        # Not the same body twice within a few steps of each other.
        for _ in range(8):
            ch = rnd.choice(pool)
            if not any(c is ch and math.hypot(x - px, y - py) < 9.0 for px, py, c in placed):
                break
        placed.append((x, y, ch))
        arm = instance(ch, coll, f'p{n:03d}')
        lift = apply_pose(ch, arm, kind, ph, rnd)
        # And a little taller or shorter each time.
        k = rnd.uniform(0.96, 1.04)
        arm.scale = (k, k, k)
        # The rig faces -y: turn it to face the heading.
        arm.rotation_euler = (0, 0, h + math.pi / 2)
        arm.location = (x, y, z + lift * k)
    # The originals stay out of sight, under the street.
    for c in built:
        c['arm'].location = (0, 0, -50)
    return len(spots)
