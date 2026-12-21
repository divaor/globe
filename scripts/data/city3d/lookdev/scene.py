"""The look target for photoreal Pompeii (2026-12): the crossroads of Via dell'Abbondanza and Via Stabiana and the
whole town around it, as the app builds them (public/data/city3d/pompeii), rendered in Cycles with real materials:
CC0 scans from Poly Haven (fetched by polyhaven.mjs into .cache/lookdev/polyhaven) under the rules of
src/city3d/materials.ts, the Sun of 15 October AD 79 (astronomy-engine, as src/city3d/sun.ts), the land and Vesuvius
of src/city3d/scenery.ts, haze and dusty air. The renders are the target the app's new renderer is to match.

  blender --background --factory-startup --python scripts/data/city3d/lookdev/scene.py -- \
      [--views street,stabiana,rooftops,aerial] [--samples 512] [--res 1920x1080] [--fast] [--save] [--out DIR]
"""
import bpy, gzip, json, math, os, sys, time
import numpy as np
from mathutils import Matrix

ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name, default=None):
    k = f'--{name}'
    if k not in ARGV:
        return default
    i = ARGV.index(k)
    return ARGV[i + 1] if i + 1 < len(ARGV) and not ARGV[i + 1].startswith('--') else True


HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
DATA = os.path.join(ROOT, 'public', 'data', 'city3d', 'pompeii')
PH = os.path.join(ROOT, '.cache', 'lookdev', 'polyhaven')
OUT = os.path.abspath(arg('out', os.path.join(ROOT, '.cache', 'lookdev', 'renders')))
FAST = bool(arg('fast', False))
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


def lin(c):
    """sRGB triple (as materials.ts writes its colours) to linear."""
    return tuple(max(0.0, x) ** 2.2 for x in c)


# ---------------------------------------------------------------------------------------------------------- meshes
def load(name):
    with open(os.path.join(DATA, f'{name}.json'), encoding='utf-8') as f:
        idx = json.load(f)
    with open(os.path.join(DATA, f'{name}.bin'), 'rb') as f:
        raw = f.read()
    if raw[:2] == b'\x1f\x8b':
        raw = gzip.decompress(raw)
    return idx, raw


def collect(groups, idx, raw, layers, skip=()):
    """The meshes of one file, by material: positions in metres (x east, y north, z up), normals, UVs, ext, indices."""
    for m in idx['meshes']:
        if m['layer'] not in layers or m['mat'] in skip:
            continue
        n, ni = m['n'], m['ni']
        p = np.frombuffer(raw, np.int16, n * 3, m['pos']).reshape(n, 3).astype(np.float32) / 100
        ox, oy = m.get('o', [0, 0])
        P = np.stack([p[:, 0] + ox, -p[:, 2] + oy, p[:, 1]], 1)
        r = np.frombuffer(raw, np.int8, n * 4, m['nrm']).reshape(n, 4)[:, :3].astype(np.float32) / 127
        N = np.stack([r[:, 0], -r[:, 2], r[:, 1]], 1)
        UV = (np.frombuffer(raw, np.int16, n * 2, m['uv']).reshape(n, 2).astype(np.float32) / 64) if 'uv' in m else np.zeros((n, 2), np.float32)
        E = np.frombuffer(raw, np.uint8, n * 4, m['ext']).reshape(n, 4).astype(np.float32)
        I = np.frombuffer(raw, np.uint16, ni, m['idx']).astype(np.int32)
        g = groups.setdefault(m['mat'], {'P': [], 'N': [], 'UV': [], 'E': [], 'I': [], 'n': 0})
        g['P'].append(P); g['N'].append(N); g['UV'].append(UV); g['E'].append(E); g['I'].append(I + g['n'])
        g['n'] += n


def make_mesh(name, g, mat, coll):
    P = np.concatenate(g['P']); N = np.concatenate(g['N']); UV = np.concatenate(g['UV'])
    E = np.concatenate(g['E']); I = np.concatenate(g['I'])
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', P.ravel())
    me.loops.add(len(I))
    me.loops.foreach_set('vertex_index', I)
    me.polygons.add(len(I) // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, len(I), 3, dtype=np.int32))
    me.update(calc_edges=True)
    uvl = me.uv_layers.new(name='UVMap')
    uvl.data.foreach_set('uv', UV[I].ravel())
    for k, c in (('seed', 0), ('face', 1), ('cert', 2), ('aux', 3)):
        a = me.attributes.new(k, 'FLOAT', 'POINT')
        a.data.foreach_set('value', E[:, c] / (255.0 if k == 'seed' else 1.0))
    me.shade_smooth()
    Nn = N / np.clip(np.linalg.norm(N, axis=1, keepdims=True), 1e-6, None)
    me.normals_split_custom_set_from_vertices(Nn.tolist())
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


# ------------------------------------------------------------------------------------------------------- textures
with open(os.path.join(PH, 'textures.json'), encoding='utf-8') as f:
    META = json.load(f)
_IMG, _MEAN = {}, {}


def tex_path(t, m):
    for res in ('2k', '1k', '4k'):
        p = os.path.join(PH, t, f'{m}_{res}.jpg')
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f'{t}/{m}: run scripts/data/city3d/lookdev/polyhaven.mjs')


def image(t, m, data=False):
    p = tex_path(t, m)
    if p not in _IMG:
        im = bpy.data.images.load(p, check_existing=True)
        im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        _IMG[p] = im
    return _IMG[p]


def tsize(t):
    return META[t]['dimensions'][0] / 1000.0


def mean_lum(t):
    """The mean luminance of a texture's colour map, as the shader's RGB to BW sees it (linear)."""
    if t not in _MEAN:
        im = image(t, 'Diffuse')
        px = np.empty(len(im.pixels), np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(-1, 4)[::7, :3]
        if px.max() > 1.5:  # already linear floats
            l = px
        else:
            l = np.power(px, 2.2)
        _MEAN[t] = float((l @ np.array([0.2126, 0.7152, 0.0722], np.float32)).mean())
    return _MEAN[t]


# ------------------------------------------------------------------------------------------------- node builder
Sock = bpy.types.NodeSocket


class G:
    """A material's node graph, written as expressions: G.math('ADD', a, b) returns the output socket."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()
        self.out = self.n('ShaderNodeOutputMaterial')

    def n(self, t, **kw):
        x = self.nt.nodes.new(t)
        for k, v in kw.items():
            setattr(x, k, v)
        return x

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, Sock):
            self.nt.links.new(v, sock)
            return
        dv = sock.default_value
        if isinstance(v, (tuple, list)):
            v = tuple(v)
            if hasattr(dv, '__len__') and len(dv) == 4 and len(v) == 3:
                v = (*v, 1.0)
        elif hasattr(dv, '__len__'):
            v = (v,) * len(dv)
        sock.default_value = v

    @staticmethod
    def i(node, ident):
        return next(s for s in node.inputs if s.identifier == ident)

    @staticmethod
    def o(node, ident):
        return next(s for s in node.outputs if s.identifier == ident)

    # scalars
    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        x = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for k, v in enumerate((a, b, c)):
            self.put(x.inputs[k], v)
        return x.outputs[0]

    def add(self, a, b): return self.math('ADD', a, b)
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mul(self, a, b): return self.math('MULTIPLY', a, b)
    def div(self, a, b): return self.math('DIVIDE', a, b)
    def fract(self, a): return self.math('FRACT', a)
    def floor(self, a): return self.math('FLOOR', a)
    def absv(self, a): return self.math('ABSOLUTE', a)
    def gt(self, a, b): return self.math('GREATER_THAN', a, b)
    def lt(self, a, b): return self.math('LESS_THAN', a, b)
    def maxv(self, a, b): return self.math('MAXIMUM', a, b)
    def minv(self, a, b): return self.math('MINIMUM', a, b)
    def clamp01(self, a): return self.math('ADD', a, 0.0, clamp=True)
    def inv(self, a): return self.sub(1.0, a)
    def eq(self, a, b, eps=0.1): return self.math('COMPARE', a, b, eps)

    def smooth(self, e0, e1, x):
        """smoothstep(e0, e1, x); e0 > e1 runs it backwards."""
        m = self.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', clamp=True)
        self.put(m.inputs[0], x)
        m.inputs[1].default_value = e0
        m.inputs[2].default_value = e1
        return m.outputs[0]

    def remap(self, x, a, b, c, d):
        m = self.n('ShaderNodeMapRange', clamp=True)
        self.put(m.inputs[0], x)
        m.inputs[1].default_value, m.inputs[2].default_value, m.inputs[3].default_value, m.inputs[4].default_value = a, b, c, d
        return m.outputs[0]

    def band(self, x, a, b, f=0.03):
        return self.mul(self.smooth(a - f, a + f, x), self.smooth(b + f, b - f, x))

    # vectors and inputs
    def vec(self, x, y, z=0.0):
        c = self.n('ShaderNodeCombineXYZ')
        for k, v in enumerate((x, y, z)):
            self.put(c.inputs[k], v)
        return c.outputs[0]

    def xyz(self, v):
        s = self.n('ShaderNodeSeparateXYZ')
        self.put(s.inputs[0], v)
        return s.outputs[0], s.outputs[1], s.outputs[2]

    def attr(self, name):
        return self.n('ShaderNodeAttribute', attribute_type='GEOMETRY', attribute_name=name).outputs['Fac']

    def geo(self):
        return self.n('ShaderNodeNewGeometry')

    def pos(self):
        return self.xyz(self.geo().outputs['Position'])

    def uv(self):
        u, v, _ = self.xyz(self.n('ShaderNodeUVMap', uv_map='UVMap').outputs[0])
        return u, v

    # colours
    def mix(self, f, a, b, blend='MIX'):
        x = self.n('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self.put(self.i(x, 'Factor_Float'), f)
        self.put(self.i(x, 'A_Color'), lin(a) if isinstance(a, tuple) else a)
        self.put(self.i(x, 'B_Color'), lin(b) if isinstance(b, tuple) else b)
        return self.o(x, 'Result_Color')

    def mixf(self, f, a, b):
        x = self.n('ShaderNodeMix', data_type='FLOAT')
        self.put(self.i(x, 'Factor_Float'), f)
        self.put(self.i(x, 'A_Float'), a)
        self.put(self.i(x, 'B_Float'), b)
        return self.o(x, 'Result_Float')

    def scale(self, c, f):
        """A colour times a number."""
        return self.mix(1.0, c, self.gray(f), 'MULTIPLY')

    def gray(self, f):
        return self.vec(f, f, f)

    def ramp(self, f, stops, interp='CONSTANT'):
        x = self.n('ShaderNodeValToRGB')
        cr = x.color_ramp
        cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p
            e.color = (*lin(c), 1.0)
        self.put(x.inputs[0], f)
        return x.outputs[0]

    def bw(self, c):
        x = self.n('ShaderNodeRGBToBW')
        self.put(x.inputs[0], c)
        return x.outputs[0]

    # textures
    def tex(self, t, m, vec, data=False, proj=None):
        x = self.n('ShaderNodeTexImage', image=image(t, m, data), interpolation='Linear')
        if proj:
            x.projection = proj
            x.projection_blend = 0.25
        self.put(x.inputs[0], vec)
        return x.outputs['Color']

    def detail(self, t, vec, amount=1.0, lo=0.45, hi=1.7):
        """The texture's own light and dark, around 1, to multiply a colour by (keeps our colours, adds the scan's grain)."""
        l = self.div(self.bw(self.tex(t, 'Diffuse', vec)), mean_lum(t))
        l = self.math('MAXIMUM', self.math('MINIMUM', l, hi), lo)
        return self.add(1.0, self.mul(self.sub(l, 1.0), amount))

    def rough(self, t, vec, lo, hi):
        return self.remap(self.bw(self.tex(t, 'Rough', vec, True)), 0.0, 1.0, lo, hi)

    def nmap(self, t, vec, strength=1.0):
        c = self.tex(t, 'nor_gl', vec, True)
        x = self.n('ShaderNodeNormalMap', space='TANGENT', uv_map='UVMap')
        x.inputs['Strength'].default_value = strength
        self.put(x.inputs['Color'], c)
        return x.outputs[0]

    def noise(self, vec, scale, detail=4.0, rough=0.55):
        x = self.n('ShaderNodeTexNoise', noise_dimensions='3D')
        self.put(x.inputs['Vector'], vec)
        x.inputs['Scale'].default_value = scale
        x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough
        return x.outputs['Fac']

    def white(self, vec):
        x = self.n('ShaderNodeTexWhiteNoise', noise_dimensions='3D')
        self.put(x.inputs['Vector'], vec)
        return x.outputs['Value']

    def voronoi(self, vec, scale, feature='F1', rnd=1.0):
        x = self.n('ShaderNodeTexVoronoi', feature=feature, voronoi_dimensions='3D')
        self.put(x.inputs['Vector'], vec)
        x.inputs['Scale'].default_value = scale
        x.inputs['Randomness'].default_value = rnd
        return x

    # shading
    def bump(self, h, strength=1.0, dist=0.02, normal=None):
        x = self.n('ShaderNodeBump')
        x.inputs['Strength'].default_value = strength
        x.inputs['Distance'].default_value = dist
        self.put(x.inputs['Height'], h)
        self.put(x.inputs['Normal'], normal)
        return x.outputs[0]

    def bevel(self, r, normal=None):
        x = self.n('ShaderNodeBevel', samples=6)
        x.inputs['Radius'].default_value = r
        self.put(x.inputs['Normal'], normal)
        return x.outputs[0]

    def ao(self, dist):
        x = self.n('ShaderNodeAmbientOcclusion', samples=12)
        x.inputs['Distance'].default_value = dist
        return x.outputs['AO']

    def grime(self, c, Z, base=0.3, height=0.9, amount=0.35, ao_dist=0.7, ao_amount=0.45):
        """Dirt splashed up from the street and gathered in corners."""
        X, Y, _ = self.pos()
        n = self.noise(self.vec(X, Y, Z), 1.3)
        g = self.mul(self.smooth(base + height, base, Z), self.add(0.4, self.mul(0.8, n)))
        c = self.mix(self.mul(g, amount), c, (0.52, 0.42, 0.33), 'MULTIPLY')
        if ao_amount:
            c = self.mix(self.mul(self.inv(self.ao(ao_dist)), ao_amount), c, (0.45, 0.4, 0.35), 'MULTIPLY')
        return c

    def wobble(self, amp, scale):
        """Nothing built by hand is ruler-straight (v0.87.0): the surface moved by a smooth field of world position,
        up to amp metres, features about 1/scale apart. A field of position alone, so faces that meet at an edge
        (each with its own vertices there) move together and no crack opens. Needs adaptive subdivision."""
        nz = self.n('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = scale
        nz.inputs['Detail'].default_value = 1.5
        self.nt.links.new(self.geo().outputs['Position'], nz.inputs['Vector'])
        c = self.n('ShaderNodeVectorMath', operation='SUBTRACT')
        self.nt.links.new(nz.outputs['Color'], c.inputs[0])
        c.inputs[1].default_value = (0.5, 0.5, 0.5)
        sc = self.n('ShaderNodeVectorMath', operation='SCALE')
        self.nt.links.new(c.outputs[0], sc.inputs[0])
        sc.inputs['Scale'].default_value = 2 * amp
        vd = self.n('ShaderNodeVectorDisplacement', space='WORLD')
        vd.inputs['Midlevel'].default_value = 0.0
        vd.inputs['Scale'].default_value = 1.0
        self.nt.links.new(sc.outputs[0], vd.inputs['Vector'])
        self.nt.links.new(vd.outputs[0], self.out.inputs['Displacement'])
        self.mat.displacement_method = 'DISPLACEMENT'

    def edge(self, r):
        """1 at a corner, falling to 0 about r in from it: how far the rounded normal turns from the true one."""
        d = self.n('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        self.nt.links.new(self.bevel(r), d.inputs[0])
        self.nt.links.new(self.geo().outputs['True Normal'], d.inputs[1])
        return self.math('MINIMUM', self.mul(self.sub(1.0, d.outputs['Value']), 8.0), 1.0)

    def bsdf(self, color, rough, normal=None, **extra):
        p = self.n('ShaderNodeBsdfPrincipled')
        self.put(p.inputs['Base Color'], lin(color) if isinstance(color, tuple) else color)
        self.put(p.inputs['Roughness'], rough)
        self.put(p.inputs['Normal'], normal)
        for k, v in extra.items():
            self.put(p.inputs[k], lin(v) if isinstance(v, tuple) and k.endswith('Color') else v)
        self.nt.links.new(p.outputs[0], self.out.inputs['Surface'])
        return p


def pick4(g, f, cols):
    return g.ramp(f, [(0.0, cols[0]), (0.25, cols[1]), (0.5, cols[2]), (0.75, cols[3])])


def uvvec(g, t, off=None, su=1.0, sv=1.0):
    u, v = g.uv()
    s = tsize(t)
    u = g.div(u, s * su)
    v = g.div(v, s * sv)
    if off is not None:
        u = g.add(u, off)
        v = g.add(v, g.mul(off, 0.61))
    return g.vec(u, v)


def worldvec(g, t, k=1.0):
    X, Y, _ = g.pos()
    s = tsize(t) * k
    return g.vec(g.div(X, s), g.div(Y, s))


# ----------------------------------------------------------------------------------------------------- materials
def m_plaster_out():
    g = G('plaster-out')
    s, face, aux = g.attr('seed'), g.attr('face'), g.attr('aux')
    X, Y, Z = g.pos()
    dado = pick4(g, s, [(.56, .17, .12), (.2, .17, .15), (.77, .56, .24), (.55, .52, .48)])
    up = pick4(g, g.fract(g.mul(s, 7.3)), [(.92, .86, .73), (.74, .33, .22), (.93, .9, .83), (.86, .74, .55)])
    top = g.add(1.35, g.mul(0.1, g.fract(g.mul(s, 91.7))))
    c = g.mix(g.gt(Z, top), dado, up)
    c = g.mix(g.mul(g.smooth(0.03, 0.012, g.absv(g.sub(Z, top))), 0.85), c, (.15, .1, .08))
    upper = g.mul(g.gt(aux, 0.5), g.gt(Z, 3.6))
    c = g.mix(g.mul(upper, 0.06), c, (0, 0, 0))
    c = g.mix(g.mul(g.gt(aux, 0.5), g.band(Z, 3.55, 3.75, 0.01)), c, (.7, .68, .62))
    t = 'painted_plaster_wall'
    vec = uvvec(g, t, g.mul(s, 17.3))
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 1.0)), 'MULTIPLY')
    # Old repairs and the wash of years: patches of fresher or duller plaster, colour gone uneven in big soft areas.
    W = g.vec(g.add(X, g.mul(s, 50.0)), g.add(Y, g.mul(s, 31.0)), g.mul(Z, 1.3))
    patch = g.smooth(0.58, 0.7, g.noise(W, 0.35, 3.0, 0.55))
    c = g.mix(g.mul(patch, 0.3), c, (.84, .8, .74), 'MULTIPLY')
    blot = g.noise(W, 1.3, 4.0, 0.6)
    c = g.mix(g.mul(g.smooth(0.45, 0.75, blot), 0.35), c, (.86, .8, .72), 'MULTIPLY')
    # Weather: a faint wash of dirt down the wall, darker at the foot.
    streak = g.noise(g.vec(g.mul(X, 3.0), g.mul(Y, 3.0), g.mul(Z, 0.35)), 2.0)
    c = g.mix(g.mul(g.smooth(0.45, 0.8, streak), 0.25), c, (.6, .52, .44), 'MULTIPLY')
    # Rain run down from the eaves: thin dark streaks, strongest high up.
    u, _ = g.uv()
    rain = g.smooth(0.56, 0.72, g.noise(g.vec(g.mul(u, 7.0), g.mul(s, 40.0), g.mul(Z, 0.13)), 3.0, 3.0, 0.5))
    rain = g.mul(rain, g.smooth(2.4, 6.5, Z))
    c = g.mix(g.mul(rain, 0.45), c, (.58, .54, .5), 'MULTIPLY')
    # Fine cracks in a few places.
    ed = g.voronoi(g.vec(g.mul(u, 1.0), g.mul(Z, 1.0), s), 2.2, 'DISTANCE_TO_EDGE', 1.0).outputs['Distance']
    crack = g.mul(g.smooth(0.006, 0.0015, ed), g.smooth(0.64, 0.7, g.noise(g.vec(u, Z, g.mul(s, 9.0)), 0.6, 2.0)))
    c = g.mix(g.mul(crack, 0.45), c, (.3, .27, .24), 'MULTIPLY')
    # Graffiti scratched and scrawled at eye height (Pompeii's walls hold thousands): rows of made-up letters.
    gx, gz = g.div(u, 0.032), g.div(g.sub(Z, 1.25), 0.055)
    gid = g.floor(gx)
    row = g.floor(gz)
    r1 = g.white(g.vec(gid, row, g.mul(s, 3.0)))
    r2 = g.white(g.vec(gid, row, g.add(g.mul(s, 3.0), 1.0)))
    fx, fz = g.fract(gx), g.fract(gz)
    st = g.mul(g.gt(r1, 0.35), g.smooth(0.09, 0.05, g.absv(g.sub(fx, 0.3))))
    st = g.maxv(st, g.mul(g.gt(r2, 0.6), g.smooth(0.09, 0.05, g.absv(g.sub(fx, g.add(0.2, g.mul(fz, 0.6)))))))
    st = g.maxv(st, g.mul(g.gt(g.mul(r1, r2), 0.45), g.smooth(0.09, 0.05, g.absv(g.sub(fz, 0.85)))))
    inrow = g.mul(g.band(fz, 0.1, 0.9, 0.02), g.band(Z, 1.25, 1.95, 0.01))
    patchg = g.smooth(0.66, 0.7, g.noise(g.vec(g.mul(u, 0.9), g.mul(row, 0.3), g.mul(s, 7.0)), 1.0, 1.0))
    graf = g.mul(g.mul(st, inrow), g.mul(patchg, g.gt(r1, 0.08)))
    c = g.mix(g.mul(graf, 0.55), c, (.25, .22, .2))
    c = g.grime(c, Z, 0.3, 1.0, 0.45)
    c = g.mix(g.eq(face, 2), c, (.66, .34, .22))
    r = g.rough(t, vec, 0.72, 0.95)
    nrm = g.bevel(0.018, g.nmap(t, vec, 0.9))
    # Hand-laid plaster is never flat: broad waves that show when the light rakes along the wall.
    wave = g.add(g.noise(g.vec(g.mul(u, 0.8), g.mul(Z, 0.8), s), 1.0, 2.0), g.mul(crack, -0.4))
    nrm = g.bump(wave, 0.18, 0.03, nrm)
    # Plaster knocked off (v0.87.0): at corners where carts and shoulders rub, along the foot where the damp rises,
    # now and then in a patch; the rubble wall behind (lava and limestone in mortar) shows, a little sunk.
    ts = 'stone_wall_05'
    sv = uvvec(g, ts, g.mul(s, 5.1))
    n1 = g.noise(g.vec(g.mul(u, 1.0), g.mul(Z, 1.0), g.mul(s, 13.0)), 1.3, 3.0, 0.55)
    lowz = g.smooth(0.95, 0.35, Z)
    k = g.add(g.add(g.mul(n1, 0.8), g.mul(g.edge(0.12), 0.15)), g.mul(lowz, 0.1))
    # Rarely high up, out of reach of carts, shoulders and the damp.
    k = g.sub(k, g.mul(g.smooth(1.8, 3.2, Z), 0.12))
    loss = g.smooth(float(arg('loss', 0.53)), float(arg('loss', 0.53)) + 0.03, k)
    rim = g.mul(g.smooth(float(arg('loss', 0.53)) - 0.03, float(arg('loss', 0.53)), k), g.inv(loss))
    c = g.mix(g.mul(rim, 0.22), c, (.5, .45, .4), 'MULTIPLY')
    stone_c = g.mix(1.0, (.8, .74, .66), g.tex(ts, 'Diffuse', sv), 'MULTIPLY')
    c = g.mix(loss, c, stone_c)
    r = g.mix(loss, r, g.rough(ts, sv, 0.8, 1.0))
    nrm = g.bump(g.inv(loss), 0.5, 0.012, g.mix(loss, nrm, g.nmap(ts, sv, 1.2)))
    g.bsdf(c, r, nrm)
    if not arg('nowobble'):
        g.wobble(0.022, 0.45)
    return g.mat


def m_plaster_in():
    g = G('plaster-in')
    s, face = g.attr('seed'), g.attr('face')
    X, Y, Z = g.pos()
    u, v = g.uv()
    panel = pick4(g, s, [(.62, .14, .1), (.86, .64, .26), (.9, .87, .8), (.86, .82, .73)])
    bandc = pick4(g, s, [(.14, .12, .11), (.62, .14, .1), (.62, .14, .1), (.8, .75, .66)])
    plain = g.gt(s, 0.75)
    k = g.mul(g.fract(g.div(u, 2.3)), 2.3)
    mid = g.mix(g.mul(g.band(k, 0.0, 0.5, 0.01), g.inv(plain)), panel, bandc)
    # thin frames round the panels
    fr = g.maxv(g.smooth(0.03, 0.012, g.absv(g.sub(k, 0.62))), g.smooth(0.03, 0.012, g.absv(g.sub(k, 2.18))))
    mid = g.mix(g.mul(fr, g.inv(plain)), mid, (.93, .88, .74))
    dado = g.mix(plain, (.16, .14, .13), (.55, .45, .38))
    c = g.mix(g.gt(Z, 1.25), dado, mid)
    c = g.mix(g.gt(Z, 3.1), c, (.92, .9, .84))
    c = g.mix(g.mul(g.smooth(0.03, 0.012, g.absv(g.sub(Z, 1.25))), g.inv(plain)), c, (.15, .1, .08))
    t = 'yellow_plaster'
    vec = uvvec(g, t, g.mul(s, 11.1))
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.5)), 'MULTIPLY')
    c = g.mix(g.eq(face, 2), c, (.6, .56, .5))
    c = g.mix(g.eq(face, 3), c, (.9, .86, .78))
    c = g.grime(c, Z, 0.3, 0.6, 0.25, 0.6, 0.35)
    # Polished fresco: a soft sheen.
    g.bsdf(c, g.rough(t, vec, 0.38, 0.6), g.bevel(0.012, g.nmap(t, vec, 0.4)))
    return g.mat


def m_roof():
    g = G('roof')
    X, Y, Z = g.pos()
    nx, ny, _ = g.xyz(g.geo().outputs['True Normal'])
    L = g.math('SQRT', g.add(g.mul(nx, nx), g.mul(ny, ny)))
    ok = g.gt(L, 0.05)
    dx = g.mixf(ok, 1.0, g.div(nx, g.maxv(L, 1e-4)))
    dy = g.mixf(ok, 0.0, g.div(ny, g.maxv(L, 1e-4)))
    across = g.add(g.mul(X, g.mul(dy, -1.0)), g.mul(Y, dx))
    along = g.add(g.mul(X, dx), g.mul(Y, dy))
    W, R = 0.42, 0.62
    col = g.floor(g.div(across, W))
    row = g.floor(g.div(along, R))
    t = g.sub(g.fract(g.div(across, W)), 0.5)
    fr = g.fract(g.div(along, R))
    tid = g.white(g.vec(col, row, 0.0))
    imb_id = g.white(g.vec(col, row, 7.0))
    imb = g.smooth(0.16, 0.1, g.absv(t))
    # heights: the round cover tiles over the joints, the flat tiles rising to their overlap, flanges either side
    h_imb = g.math('SQRT', g.maxv(0.0, g.sub(1.0, g.mul(g.div(t, 0.15), g.div(t, 0.15)))))
    h_teg = g.add(g.mul(fr, 0.35), g.mul(g.smooth(0.07, 0.11, g.absv(t)), 0.25))
    h = g.maxv(g.mul(h_imb, 1.6), h_teg)
    base = g.mix(tid, (.7, .34, .2), (.8, .47, .29))
    base = g.mix(g.mul(imb, 0.5), base, g.mix(imb_id, (.66, .3, .18), (.78, .44, .27)))
    tx = 'clay_roof_tiles_03'
    vec = g.vec(g.div(across, tsize(tx)), g.div(along, tsize(tx)))
    c = g.mix(1.0, base, g.gray(g.detail(tx, vec, 0.7)), 'MULTIPLY')
    seam = g.mul(g.smooth(0.06, 0.0, g.sub(1.0, fr)), g.inv(imb))
    c = g.mix(g.mul(seam, 0.45), c, (0.2, 0.12, 0.08))
    c = g.mix(g.mul(g.smooth(0.35, 0.75, g.noise(g.vec(X, Y, Z), 0.25)), 0.25), c, (.55, .5, .45), 'MULTIPLY')
    c = g.mix(g.mul(g.inv(g.ao(1.2)), 0.5), c, (.35, .3, .28), 'MULTIPLY')
    nrm = g.bump(h, 1.0, 0.07)
    nrm = g.bump(g.bw(g.tex(tx, 'Diffuse', vec)), 0.25, 0.004, nrm)
    g.bsdf(c, g.remap(g.white(g.vec(col, row, 3.0)), 0, 1, 0.62, 0.82), nrm)
    # (Tried: the roofs moved by the same wobble as the walls. On the tiles' own relief it shaded as swirls.)
    return g.mat


def m_paving():
    g = G('paving')
    X, Y, Z = g.pos()
    u, _ = g.uv()
    P = g.vec(X, Y, 0.0)
    # Big polygonal blocks of basalt (40 to 90 cm), the joints between them packed with grit.
    ed = g.voronoi(P, 1.2, 'DISTANCE_TO_EDGE', 1.0).outputs['Distance']
    cell = g.bw(g.voronoi(P, 1.2, 'F1', 1.0).outputs['Color'])
    gap = g.smooth(0.03, 0.008, ed)
    base = g.mix(cell, (.19, .2, .21), (.32, .32, .33))
    t = 'rock_08'
    vec = worldvec(g, t)
    c = g.mix(1.0, base, g.gray(g.detail(t, vec, 0.9)), 'MULTIPLY')
    a = g.absv(u)
    worn = g.band(a, 0.5, 0.95, 0.15)
    rut = g.smooth(0.09, 0.04, g.absv(g.sub(a, 0.72)))
    c = g.mix(g.mul(worn, 0.25), c, (.36, .37, .39))
    c = g.mix(g.mul(rut, 0.6), c, (.11, .11, .12))
    c = g.mix(g.mul(gap, 0.75), c, (.2, .17, .14))
    c = g.mix(g.mul(g.inv(g.ao(0.5)), 0.4), c, (.4, .36, .32), 'MULTIPLY')
    dome = g.add(g.smooth(0.0, 0.1, ed), g.mul(g.noise(P, 3.0), 0.3))
    h = g.sub(dome, g.mul(rut, 0.5))
    nrm = g.bump(h, 0.6, 0.03)
    nrm = g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.45, 0.006, nrm)
    # Matt stone, polished only where wheels and feet wore it.
    r = g.add(g.sub(g.add(0.66, g.mul(cell, 0.16)), g.add(g.mul(worn, 0.14), g.mul(rut, 0.3))), g.mul(gap, 0.2))
    g.bsdf(c, r, nrm)
    return g.mat


def m_basalt():
    """The crossroads' paving stones (v0.87.0): each block its own tone (its seed), rock grain, polished where feet and
    wheels wore it, the ruts darker, dust by the kerbs; the sides down in the joints dark with grit."""
    g = G('basalt')
    s = g.attr('seed')
    X, Y, Z = g.pos()
    u, _ = g.uv()
    nz = g.xyz(g.geo().outputs['Normal'])[2]
    t = 'rock_08'
    vec = worldvec(g, t)
    base = g.mix(s, (.17, .18, .19), (.33, .33, .34))
    c = g.mix(1.0, base, g.gray(g.detail(t, vec, 1.0)), 'MULTIPLY')
    c = g.mix(g.mul(g.noise(g.vec(X, Y, g.mul(s, 20.0)), 2.5, 3.0), 0.3), c, (.24, .23, .22), 'MULTIPLY')
    a = g.absv(u)
    worn = g.band(a, 0.5, 0.95, 0.15)
    rut = g.smooth(0.09, 0.04, g.absv(g.sub(a, 0.72)))
    c = g.mix(g.mul(worn, 0.15), c, (.36, .37, .39))
    c = g.mix(g.mul(rut, 0.45), c, (.13, .13, .14))
    # Dust blown in from the fields, thickest by the kerbs, in patches.
    dust = g.mul(g.smooth(1.3, 2.1, a), g.smooth(0.35, 0.65, g.noise(g.vec(X, Y, 3.0), 1.2, 3.0)))
    c = g.mix(g.mul(dust, 0.55), c, (.44, .4, .34))
    side = g.smooth(0.8, 0.4, nz)
    c = g.mix(g.mul(side, 0.8), c, (.1, .09, .08))
    r = g.sub(g.add(0.72, g.mul(s, 0.12)), g.add(g.mul(worn, 0.12), g.mul(rut, 0.15)))
    r = g.maxv(r, g.maxv(side, g.mul(dust, 0.92)))
    nrm = g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.5, 0.006)
    g.bsdf(c, r, nrm)
    return g.mat


def m_cloth():
    """Awnings of linen (plain, striped red or brown, or ochre) and sacks of hemp (v0.87.0)."""
    g = G('cloth')
    s, aux = g.attr('seed'), g.attr('aux')
    u, v = g.uv()
    t = 'rough_linen'
    vec = uvvec(g, t, g.mul(s, 3.3), 0.4, 0.4)
    linen = (.84, .8, .7)
    stripe = g.lt(g.fract(g.div(u, 0.6)), 0.3)
    red = g.mix(stripe, linen, (.58, .2, .13))
    brown = g.mix(stripe, linen, (.42, .3, .19))
    c = pick4(g, g.div(g.add(aux, 0.5), 4.0), [linen, (.84, .8, .7), (.78, .58, .28), (.84, .8, .7)])
    c = g.mix(g.eq(aux, 1.0, 0.1), c, red)
    c = g.mix(g.eq(aux, 3.0, 0.1), c, brown)
    c = g.mix(1.0, c, g.detail(t, vec, 0.8), 'MULTIPLY')
    c = g.mix(g.mul(g.noise(g.vec(u, v, s), 1.5, 3.0), 0.25), c, (.5, .45, .38), 'MULTIPLY')
    g.bsdf(c, g.rough(t, vec, 0.75, 0.95), g.nmap(t, vec, 1.0), **{'Sheen Weight': 0.3})
    return g.mat


def m_basket():
    """Willow baskets: strands woven over and under (v0.87.0)."""
    g = G('basket')
    s = g.attr('seed')
    u, v = g.uv()
    a, b = g.fract(g.mul(u, 36.0)), g.fract(g.mul(v, 22.0))
    over = g.absv(g.sub(g.lt(a, 0.5), g.lt(b, 0.5)))
    rib = g.math('SINE', g.mul(g.add(g.mul(u, 36.0 * math.pi * 2), g.mul(over, 1.6)), 1.0))
    c = g.mix(over, (.48, .35, .2), (.66, .52, .32))
    c = g.mix(g.mul(g.white(g.vec(g.floor(g.mul(u, 36.0)), s, 0.0)), 0.4), c, (.4, .3, .18))
    h = g.add(g.mul(g.absv(rib), 0.5), g.mul(over, 0.5))
    g.bsdf(c, 0.75, g.bump(h, 0.5, 0.004))
    return g.mat


def m_produce():
    """What the baskets held, heaped, each fruit a cell of a Voronoi pattern domed by its own distance: apples,
    pomegranates, figs, onions, olives or eggs (aux 0-5), or a round loaf scored into eight (aux 6)."""
    g = G('produce')
    s, aux = g.attr('seed'), g.attr('aux')
    X, Y, Z = g.pos()
    u, v = g.uv()
    cols = [(.66, .16, .07), (.6, .12, .09), (.3, .14, .25), (.74, .52, .3), (.2, .22, .12), (.9, .86, .76), (.72, .46, .22)]
    c = g.ramp(g.div(g.add(aux, 0.5), 8.0), [(k / 8.0, cols[k]) for k in range(7)])
    P = g.vec(X, Y, Z)
    vor = g.voronoi(P, 17.0, 'F1', 1.0)
    cell = g.bw(vor.outputs['Color'])
    dist = vor.outputs['Distance']
    bread = g.gt(aux, 5.5)
    fruit = g.inv(bread)
    c = g.mix(g.mul(fruit, 0.4), c, g.scale(c, 1.35))
    c = g.mix(g.mul(g.mul(fruit, g.eq(aux, 0.0, 0.1)), g.gt(cell, 0.55)), c, (.78, .58, .16))
    c = g.mix(g.mul(fruit, g.mul(g.sub(cell, 0.5), 0.6)), c, (.15, .1, .06), 'MULTIPLY')
    score = g.mul(g.mul(bread, g.smooth(0.06, 0.02, g.absv(g.sub(g.fract(g.mul(u, 8.0)), 0.5)))), g.gt(v, 0.025))
    c = g.mix(g.mul(score, 0.6), c, (.38, .2, .08))
    c = g.mix(g.mul(bread, g.smooth(0.03, 0.07, v)), c, (.62, .36, .15))
    dome = g.mul(fruit, g.inv(g.smooth(0.0, 0.55, g.mul(dist, 17.0))))
    h = g.sub(g.add(dome, g.mul(g.noise(P, 60.0), 0.08)), g.mul(score, 0.5))
    rough = g.sub(0.55, g.mul(g.mul(fruit, g.lt(aux, 1.5)), 0.2))
    g.bsdf(c, rough, g.bump(h, 0.9, 0.015))
    return g.mat


def m_sidewalk():
    g = G('sidewalk')
    X, Y, Z = g.pos()
    c = g.mix(g.noise(g.vec(X, Y, 0.0), 0.8), (.6, .47, .36), (.66, .55, .43))
    t = 'gravel_concrete_02'
    vec = worldvec(g, t)
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.7)), 'MULTIPLY')
    # Chips of white limestone and red pottery set in the beaten floor, scattered, of all sizes, worn to its level.
    vo = g.voronoi(g.vec(X, Y, 0.0), 7.0, 'F1', 1.0)
    cell = g.bw(vo.outputs['Color'])
    size = g.add(0.12, g.mul(g.fract(g.mul(cell, 37.0)), 0.22))
    dot = g.mul(g.gt(cell, 0.9), g.clamp01(g.div(g.sub(size, vo.outputs['Distance']), g.mul(size, 0.4))))
    c = g.mix(dot, c, g.mix(g.gt(g.fract(g.mul(cell, 91.0)), 0.6), (.86, .84, .78), (.62, .3, .2)))
    # Dust, lighter in the middle of the walk where feet scuff it, and the odd dark stain.
    c = g.mix(g.mul(g.smooth(0.5, 0.75, g.noise(g.vec(X, Y, 1.0), 0.4, 3.0)), 0.25), c, (.78, .7, .6))
    c = g.mix(g.mul(g.smooth(0.68, 0.78, g.noise(g.vec(X, Y, 2.0), 0.9, 3.0)), 0.4), c, (.4, .32, .25), 'MULTIPLY')
    c = g.mix(g.mul(g.inv(g.ao(0.6)), 0.45), c, (.42, .37, .32), 'MULTIPLY')
    nrm = g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.4, 0.01)
    g.bsdf(c, 0.9, nrm)
    return g.mat


def m_kerb():
    g = G('kerb')
    X, Y, Z = g.pos()
    u, v = g.uv()
    uu = g.div(u, 0.95)
    k = g.floor(uu)
    c = g.scale((.5, .48, .45), g.add(0.85, g.mul(0.25, g.white(g.vec(k, 3.0, 0.0)))))
    t = 'rock_08'
    vec = uvvec(g, t)
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.8)), 'MULTIPLY')
    joint = g.smooth(0.016, 0.006, g.absv(g.sub(g.fract(uu), 0.01)))
    c = g.mix(g.mul(joint, 0.6), c, (.15, .14, .13))
    c = g.grime(c, Z, 0.0, 0.35, 0.3, 0.4, 0.3)
    g.bsdf(c, 0.7, g.bevel(0.025, g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.3, 0.005)))
    return g.mat


def m_wood():
    g = G('wood')
    s = g.attr('seed')
    _, _, Z = g.pos()
    t = 'weathered_planks'
    vec = uvvec(g, t, g.mul(s, 5.7))
    c = g.mix(1.0, g.tex(t, 'Diffuse', vec), (.82, .66, .52), 'MULTIPLY')
    c = g.grime(c, Z, 0.3, 0.6, 0.3, 0.4, 0.3)
    g.bsdf(c, g.rough(t, vec, 0.6, 0.9), g.bevel(0.01, g.nmap(t, vec, 1.0)))
    return g.mat


def m_column():
    g = G('column')
    s = g.attr('seed')
    X, Y, Z = g.pos()
    u, v = g.uv()
    low = g.lt(v, 1.55)
    red = g.lt(g.fract(g.mul(s, 3.7)), 0.55)
    c = g.mix(g.mul(low, red), (.93, .9, .83), (.6, .16, .11))
    flutes = g.absv(g.math('SINE', g.mul(u, math.pi * 24)))
    t = 'painted_plaster_wall'
    vec = uvvec(g, t, g.mul(s, 9.1), 0.35)
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.5)), 'MULTIPLY')
    c = g.grime(c, Z, 0.3, 0.8, 0.35)
    nrm = g.bump(g.mul(flutes, g.inv(low)), 0.6, 0.02)
    g.bsdf(c, 0.75, g.bevel(0.01, nrm))
    return g.mat


def m_stone(name, tint, t='rock_08', rough=0.75, bevel=0.03):
    g = G(name)
    s = g.attr('seed')
    _, _, Z = g.pos()
    vec = uvvec(g, t, g.mul(s, 3.3))
    c = g.mix(1.0, tint, g.gray(g.detail(t, vec, 1.0)), 'MULTIPLY')
    c = g.grime(c, Z, 0.2, 0.5, 0.25, 0.5, 0.35)
    g.bsdf(c, rough, g.bevel(bevel, g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.5, 0.008)))
    return g.mat


def m_terracotta(name, tint, rough=0.62):
    g = G(name)
    s = g.attr('seed')
    _, _, Z = g.pos()
    t = 'clay_plaster'
    vec = uvvec(g, t, g.mul(s, 13.0), 0.5, 0.5)
    c = g.scale(tint, g.add(0.88, g.mul(0.24, g.white(g.vec(s, 1.0, 0.0)))))
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.6)), 'MULTIPLY')
    c = g.mix(g.mul(g.inv(g.ao(0.4)), 0.4), c, (.4, .33, .28), 'MULTIPLY')
    g.bsdf(c, rough, g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.25, 0.004))
    return g.mat


def m_counter():
    g = G('counter')
    face = g.attr('face')
    X, Y, Z = g.pos()
    u, v = g.uv()
    P = g.vec(g.add(u, g.mul(X, 0.01)), Z, g.mul(Y, 0.01))
    vo = g.voronoi(P, 5.0, 'F1', 1.0)
    cell = g.bw(vo.outputs['Color'])
    ed = g.voronoi(P, 5.0, 'DISTANCE_TO_EDGE', 1.0).outputs['Distance']
    c = g.ramp(cell, [(0.0, (.9, .88, .84)), (0.3, (.62, .62, .6)), (0.5, (.84, .68, .38)), (0.68, (.36, .46, .36)), (0.84, (.6, .24, .18))])
    c = g.mix(g.smooth(0.03, 0.012, ed), c, (.86, .83, .78))
    t = 'marble_01'
    vec = uvvec(g, t)
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.5)), 'MULTIPLY')
    c = g.mix(g.eq(face, 2), c, g.tex(t, 'Diffuse', vec))
    c = g.grime(c, Z, 0.3, 0.5, 0.3, 0.4, 0.3)
    g.bsdf(c, g.mixf(g.eq(face, 2), 0.42, 0.25), g.bevel(0.012, g.bump(g.smooth(0.03, 0.0, ed), -0.3, 0.004)))
    return g.mat


def m_marble(name='marble', tint=(1, 1, 1), world=False):
    g = G(name)
    t = 'marble_01'
    vec = worldvec(g, t) if world else uvvec(g, t)
    c = g.mix(1.0, g.tex(t, 'Diffuse', vec), tint, 'MULTIPLY')
    c = g.mix(g.mul(g.inv(g.ao(0.5)), 0.35), c, (.5, .46, .42), 'MULTIPLY')
    g.bsdf(c, g.rough(t, vec, 0.12, 0.35), g.bevel(0.01))
    return g.mat


def m_floor():
    g = G('floor')
    X, Y, Z = g.pos()
    zone = g.white(g.vec(g.floor(g.div(X, 7.0)), g.floor(g.div(Y, 7.0)), 0.0))
    c = g.mix(g.gt(zone, 0.75), (.63, .37, .29), (.18, .17, .17))
    t = 'clay_floor_001'
    vec = worldvec(g, t)
    c = g.mix(1.0, c, g.gray(g.detail(t, vec, 0.7)), 'MULTIPLY')
    gx, gy = g.mul(X, 9.0), g.mul(Y, 9.0)
    r = g.white(g.vec(g.floor(gx), g.floor(gy), 1.0))
    fx, fy = g.sub(g.fract(gx), 0.5), g.sub(g.fract(gy), 0.5)
    d = g.math('SQRT', g.add(g.mul(fx, fx), g.mul(fy, fy)))
    c = g.mix(g.mul(g.gt(r, 0.7), g.smooth(0.25, 0.12, d)), c, (.9, .88, .82))
    c = g.mix(g.mul(g.inv(g.ao(0.6)), 0.5), c, (.4, .35, .3), 'MULTIPLY')
    g.bsdf(c, 0.55, g.bump(g.bw(g.tex(t, 'Diffuse', vec)), 0.2, 0.004))
    return g.mat


def m_garden():
    g = G('garden')
    X, Y, Z = g.pos()
    t = 'dirt_floor'
    vec = worldvec(g, t)
    c = g.mix(1.0, g.tex(t, 'Diffuse', vec), (.9, .85, .8), 'MULTIPLY')
    green = g.smooth(0.4, 0.62, g.noise(g.vec(X, Y, 0.0), 1.1, 6.0))
    c = g.mix(g.mul(green, 0.85), c, g.mix(g.noise(g.vec(X, Y, 1.0), 7.0), (.17, .26, .09), (.3, .37, .14)))
    g.bsdf(c, 0.9, g.bump(g.add(g.bw(g.tex(t, 'Diffuse', vec)), g.mul(green, 0.6)), 0.6, 0.02))
    return g.mat


def m_water():
    g = G('water')
    X, Y, Z = g.pos()
    rip = g.noise(g.vec(g.mul(X, 1.0), g.mul(Y, 1.0), 0.0), 9.0, 3.0)
    g.bsdf((.75, .85, .82), 0.03, g.bump(rip, 0.12, 0.01), **{'Transmission Weight': 1.0, 'IOR': 1.333})
    return g.mat


def m_plain(name, col, rough=0.8, noise=0.15, **extra):
    g = G(name)
    X, Y, Z = g.pos()
    c = g.scale(col, g.add(1.0 - noise, g.mul(2 * noise, g.noise(g.vec(X, Y, Z), 2.0))))
    g.bsdf(c, rough, None, **extra)
    return g.mat


def m_tree():
    g = G('tree')
    X, Y, Z = g.pos()
    n = g.noise(g.vec(X, Y, Z), 3.0, 6.0)
    c = g.mix(n, (.13, .2, .08), (.28, .36, .14))
    leaf = g.voronoi(g.vec(X, Y, Z), 12.0, 'F1', 1.0).outputs['Distance']
    g.bsdf(c, 0.7, g.bump(leaf, 0.8, 0.05), **{'Subsurface Weight': 0.25, 'Subsurface Radius': (0.2, 0.4, 0.1)})
    return g.mat


def m_notice():
    """src/city3d/materials.ts' painted notices: made-up capitals in rows, strokes picked at random in each letter's
    cell (a big first line in red, the last in black), on whitewash."""
    g = G('notice')
    s, aux = g.attr('seed'), g.attr('aux')
    X, Y, Z = g.pos()
    u, v = g.uv()  # u: metres along, v: metres down from the top
    Wn = g.div(aux, 10.0)
    c = g.scale((.94, .92, .86), g.add(0.93, g.mul(0.08, g.noise(g.vec(g.mul(u, 4.0), g.mul(v, 4.0), g.mul(s, 9.0)), 1.0, 4.0))))
    r0 = g.add(0.1, g.mul(0.06, g.fract(g.mul(s, 13.0))))
    sw = 0.075

    def line(x):  # a stroke 2*sw wide, soft at its edges
        return g.smooth(sw, sw * 0.55, g.absv(x))
    ink = black = 0.0
    for i, (h, dy, frac) in enumerate(((0.24, 0.0, 1.0), (0.14, 0.36, None), (0.14, 0.58, None))):
        top = g.add(r0, dy)
        yy = g.div(g.sub(v, top), h)
        cw = h * 0.72
        ind = g.add(0.1, g.mul(0.3, g.white(g.vec(g.mul(s, 7.0), float(i), 0.0))))
        xx = g.div(g.sub(u, ind), cw)
        fr = frac if frac is not None else g.add(0.7, g.mul(0.3, g.white(g.vec(float(i), s, 1.0))))
        rowEnd = g.floor(g.mul(g.div(g.sub(g.sub(Wn, 0.1), ind), cw), fr))
        inRow = g.mul(g.mul(g.gt(yy, 0.0), g.lt(yy, 1.0)), g.mul(g.gt(xx, 0.0), g.lt(xx, rowEnd)))
        idn = g.floor(xx)
        fx, fy = g.fract(xx), yy
        gg = g.white(g.vec(g.add(idn, g.mul(s, 31.0)), i * 7.0 + 1.0, 2.0))
        b1 = g.white(g.vec(idn, i + 3.0, 3.0))
        b2 = g.white(g.vec(g.add(idn, 5.0), float(i), 4.0))
        b3 = g.white(g.vec(g.add(idn, 9.0), i + 2.0, 5.0))
        vb = g.band(fy, 0.08, 0.92, 0.01)
        hb = g.band(fx, 0.2, 0.8, 0.01)
        st = g.mul(g.mul(g.gt(b1, 0.25), line(g.sub(fx, 0.22))), vb)
        st = g.maxv(st, g.mul(g.mul(g.gt(b2, 0.55), line(g.sub(fx, 0.76))), vb))
        st = g.maxv(st, g.mul(g.mul(g.gt(b3, 0.6), line(g.sub(fy, 0.12))), hb))
        st = g.maxv(st, g.mul(g.mul(g.gt(g.add(g.mul(b1, 0.6), g.mul(b2, 0.5)), 0.62), line(g.sub(fy, 0.5))), hb))
        st = g.maxv(st, g.mul(g.mul(g.gt(g.add(g.mul(b3, 0.8), g.mul(b2, 0.3)), 0.55), line(g.sub(fy, 0.88))), hb))
        st = g.maxv(st, g.mul(g.mul(g.gt(gg, 0.78), line(g.sub(g.sub(fx, 0.22), g.mul(g.sub(fy, 0.08), 0.6)))), vb))
        st = g.mul(g.mul(st, inRow), g.gt(gg, 0.14))
        ink = g.maxv(ink, st) if i else st
        if i == 2:
            black = st
    # Paint soaked into lime, a little patchy.
    worn = g.add(0.75, g.mul(0.25, g.noise(g.vec(g.mul(u, 9.0), g.mul(v, 9.0), s), 1.0, 3.0)))
    c = g.mix(g.mul(ink, worn), c, (.62, .12, .08))
    c = g.mix(g.mul(black, worn), c, (.1, .08, .07))
    g.bsdf(c, 0.85)
    return g.mat


def m_fresco():
    g = G('fresco')
    X, Y, Z = g.pos()
    n = g.noise(g.vec(X, Y, Z), 4.0)
    g.bsdf(g.mix(n, (.62, .14, .1), (.7, .2, .12)), 0.45)
    return g.mat


def m_land():
    g = G('land')
    X, Y, Z = g.pos()
    P = g.vec(X, Y, 0.0)
    # Fields in strips on a grid turned like the Roman land division around the town (about 20 degrees off north).
    a = math.radians(-20)
    U = g.add(g.mul(X, math.cos(a)), g.mul(Y, -math.sin(a)))
    V = g.add(g.mul(X, math.sin(a)), g.mul(Y, math.cos(a)))
    row = g.floor(g.div(V, 210.0))
    U2 = g.add(U, g.mul(g.white(g.vec(row, 7.0, 0.0)), 300.0))
    w = g.add(45.0, g.mul(g.white(g.vec(row, 3.0, 0.0)), 80.0))
    col = g.floor(g.div(U2, w))
    kind = g.white(g.vec(col, row, 1.0))
    tone = g.white(g.vec(col, row, 2.0))
    # October: vines after the harvest, stubble, ploughed earth, grazing, olive groves.
    c = g.ramp(kind, [(0.0, (.45, .48, .27)), (0.3, (.58, .53, .37)), (0.48, (.48, .4, .3)), (0.62, (.43, .47, .27)), (0.8, (.52, .51, .37))])
    c = g.scale(c, g.add(0.9, g.mul(tone, 0.2)))
    c = g.mix(g.mul(g.noise(g.vec(g.div(X, 40.0), g.div(Y, 40.0), 0.0), 1.0, 4.0), 0.3), c, (.4, .42, .28))
    vines = g.mul(g.lt(kind, 0.3), g.smooth(0.25, 0.6, g.absv(g.math('SINE', g.mul(U2, math.pi / 1.6)))))
    c = g.mix(g.mul(vines, 0.6), c, (.2, .26, .1))
    edge = g.maxv(g.smooth(1.2, 0.0, g.mul(g.fract(g.div(U2, w)), w)), g.smooth(1.5, 0.0, g.mul(g.fract(g.div(V, 210.0)), 210.0)))
    c = g.mix(g.mul(edge, 0.6), c, (.3, .28, .2))
    t = 'dirt_floor'
    c = g.mix(1.0, c, g.gray(g.detail(t, worldvec(g, t, 4.0), 0.5)), 'MULTIPLY')
    c = g.mix(g.mul(g.noise(g.vec(g.div(X, 900.0), g.div(Y, 900.0), 0.0), 1.0, 3.0), 0.35), c, (.5, .48, .32))
    # Up the mountain: woods and scrub, then bare ash near the top.
    c = g.mix(g.smooth(80.0, 450.0, Z), c, (.24, .3, .16))
    c = g.mix(g.smooth(1250.0, 1500.0, Z), c, (.46, .43, .4))
    clumps = g.smooth(0.55, 0.7, g.noise(P, 0.05, 4.0))
    c = g.mix(g.mul(clumps, 0.5), c, (.2, .26, .12))
    # Gullies down the mountain: noise stretched along the fall line (around the summit at x -4900, y 8300).
    dx, dy = g.add(X, 4900.0), g.sub(Y, 8300.0)
    ang = g.math('ARCTAN2', dy, dx)
    rr = g.math('SQRT', g.add(g.mul(dx, dx), g.mul(dy, dy)))
    gul = g.noise(g.vec(g.mul(ang, 14.0), g.div(rr, 1400.0), 0.0), 1.0, 5.0, 0.6)
    onv = g.mul(g.smooth(6400.0, 2500.0, rr), g.smooth(60.0, 300.0, Z))
    c = g.mix(g.mul(g.mul(g.smooth(0.45, 0.62, gul), onv), 0.45), c, (.17, .22, .1))
    h = g.add(g.add(g.mul(clumps, 2.0), g.noise(P, 0.6)), g.mul(g.mul(gul, onv), 40.0))
    g.bsdf(c, 0.92, g.bump(h, 0.6, 0.6))
    return g.mat


def tree_kinds(coll):
    """Three trees of the plain: an olive (low and round), a stone pine (an umbrella on a tall trunk), a cypress."""
    kinds = []
    mat = m_tree()
    bark = m_plain('bark', (.24, .2, .16))
    for name, trunk_h, crown, scale in (('olive', 1.6, 'round', (3.2, 3.2, 2.4)), ('pine', 8.0, 'flat', (6.0, 6.0, 2.6)),
                                        ('cypress', 0.8, 'cone', (1.3, 1.3, 9.0))):
        me = bpy.data.meshes.new('tree-' + name)
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.25 if name != 'olive' else 0.35, radius2=0.18, depth=trunk_h + 0.5,
                              matrix=__import__('mathutils').Matrix.Translation((0, 0, (trunk_h + 0.5) / 2)))
        for f in bm.faces:
            f.material_index = 1
        M = __import__('mathutils').Matrix
        if crown == 'cone':
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=scale[0], radius2=0.05, depth=scale[2],
                                  matrix=M.Translation((0, 0, trunk_h + scale[2] / 2)))
        else:
            r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
            for v in r['verts']:
                v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
                v.co.z += trunk_h + scale[2] * 0.7
                # a lumpy crown
                v.co *= 1.0
            for f in {f for v in r['verts'] for f in v.link_faces}:
                f.material_index = 0
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        me.materials.append(bark)
        for p in me.polygons:
            p.use_smooth = True
        ob = bpy.data.objects.new('tree-' + name, me)
        coll.objects.link(ob)
        ob.hide_render = True
        ob.hide_viewport = True
        kinds.append(ob)
    return kinds


def scatter_trees(land, coll):
    """Trees over the plain outside the walls, thick along field edges and on the mountain's lower slopes."""
    tc = bpy.data.collections.new('trees')
    coll.children.link(tc)
    if arg('blobtrees'):
        kinds = tree_kinds(tc)
    else:
        # Grown trees (v0.87.0, plants.py): olives most of all, stone pines, cypresses along the field edges.
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import plants
        kinds = [plants.broadleaf('olive', 101 + i, tc) for i in range(3)] + [plants.stone_pine(121, tc), plants.cypress(131, tc)]
        for ob in kinds:
            ob.hide_render = True
            ob.hide_viewport = True
    tc.hide_render = False
    mod = land.modifiers.new('trees', 'NODES')
    nt = bpy.data.node_groups.new('trees', 'GeometryNodeTree')
    mod.node_group = nt
    nt.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    nt.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = nt.nodes
    L = nt.links.new
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    pos = N.new('GeometryNodeInputPosition')
    sep = N.new('ShaderNodeSeparateXYZ'); L(pos.outputs[0], sep.inputs[0])
    # Density per square metre: none inside the walls (the land there sits at -0.6) or in the sea, fading out 3.5 km away.
    dist = N.new('ShaderNodeVectorMath'); dist.operation = 'LENGTH'; L(pos.outputs[0], dist.inputs[0])
    far = N.new('ShaderNodeMapRange'); far.interpolation_type = 'SMOOTHSTEP'
    far.inputs['From Min'].default_value = 5500; far.inputs['From Max'].default_value = 1500
    L(dist.outputs['Value'], far.inputs['Value'])
    na = N.new('GeometryNodeInputNamedAttribute'); na.data_type = 'FLOAT'
    na.inputs['Name'].default_value = 'wild'
    up = N.new('ShaderNodeMapRange'); up.inputs['From Min'].default_value = 0.6; up.inputs['From Max'].default_value = 1.0
    L(na.outputs[0], up.inputs['Value'])
    noi = N.new('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = 0.004; noi.inputs['Detail'].default_value = 3
    L(pos.outputs[0], noi.inputs['Vector'])
    patchy = N.new('ShaderNodeMapRange'); patchy.inputs['From Min'].default_value = 0.46; patchy.inputs['From Max'].default_value = 0.6
    patchy.inputs['To Min'].default_value = 0.04
    L(noi.outputs['Fac'], patchy.inputs['Value'])
    m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L(far.outputs[0], m1.inputs[0]); L(up.outputs[0], m1.inputs[1])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L(m1.outputs[0], m2.inputs[0]); L(patchy.outputs[0], m2.inputs[1])
    m3 = N.new('ShaderNodeMath'); m3.operation = 'MULTIPLY'; L(m2.outputs[0], m3.inputs[0]); m3.inputs[1].default_value = float(arg('trees', 0.0025))
    dp = N.new('GeometryNodeDistributePointsOnFaces')
    L(gi.outputs[0], dp.inputs['Mesh']); L(m3.outputs[0], dp.inputs['Density'])
    ci = N.new('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value = tc
    ci.inputs['Separate Children'].default_value = True
    ci.inputs['Reset Children'].default_value = True
    io = N.new('GeometryNodeInstanceOnPoints')
    io.inputs['Pick Instance'].default_value = True
    L(dp.outputs['Points'], io.inputs['Points']); L(ci.outputs[0], io.inputs['Instance'])
    rid = N.new('FunctionNodeRandomValue'); rid.data_type = 'INT'
    rid.inputs['Min'].default_value = 0; rid.inputs['Max'].default_value = len(kinds) - 1
    rid.inputs['Seed'].default_value = 1
    L(rid.outputs[0], io.inputs['Instance Index'])
    rrot = N.new('FunctionNodeRandomValue'); rrot.data_type = 'FLOAT_VECTOR'
    rrot.inputs['Min'].default_value = (0, 0, 0); rrot.inputs['Max'].default_value = (0.08, 0.08, 6.28)
    rrot.inputs['Seed'].default_value = 2
    L(rrot.outputs[0], io.inputs['Rotation'])
    rsc = N.new('FunctionNodeRandomValue'); rsc.data_type = 'FLOAT'
    rsc.inputs['Min'].default_value = 0.7; rsc.inputs['Max'].default_value = 1.35
    rsc.inputs['Seed'].default_value = 3
    L(rsc.outputs[0], io.inputs['Scale'])
    jn = N.new('GeometryNodeJoinGeometry')
    L(gi.outputs[0], jn.inputs[0]); L(io.outputs[0], jn.inputs[0])
    L(jn.outputs[0], go.inputs[0])
    dg = bpy.context.evaluated_depsgraph_get()
    n = sum(1 for _ in dg.object_instances)
    log('trees scattered; instances in scene', n)


def m_sea():
    g = G('sea')
    X, Y, Z = g.pos()
    w = g.noise(g.vec(g.div(X, 6.0), g.div(Y, 6.0), 0.0), 1.0, 4.0)
    g.bsdf((.03, .09, .11), 0.06, g.bump(w, 0.3, 0.2), **{'Specular IOR Level': 0.5})
    return g.mat


MATERIALS = {
    'plaster-out': m_plaster_out, 'plaster-in': m_plaster_in, 'roof': m_roof, 'paving': m_paving,
    'sidewalk': m_sidewalk, 'kerb': m_kerb, 'basalt': m_basalt, 'cloth': m_cloth, 'basket': m_basket, 'produce': m_produce, 'wood': m_wood, 'column': m_column,
    'stone': lambda: m_stone('stone', (.52, .5, .47)),
    'mill': lambda: m_stone('mill', (.3, .3, .32), rough=0.6),
    'ashlar': lambda: m_stone('ashlar', (.66, .6, .5), 'sandstone_blocks_05', 0.85, 0.02),
    'oven': lambda: m_terracotta('oven', (.58, .44, .36), 0.85),
    'amphora': lambda: m_terracotta('amphora', (.66, .36, .23)),
    'jar': lambda: m_terracotta('jar', (.62, .34, .22)),
    'counter': m_counter, 'marble': m_marble,
    'slabs': lambda: m_marble('slabs', (.95, .9, .8), True),
    'floor': m_floor, 'garden': m_garden, 'water': m_water, 'tree': m_tree, 'notice': m_notice, 'fresco': m_fresco,
    'sand': lambda: m_plain('sand', (.76, .66, .5), 0.95),
    'bronze': lambda: m_plain('bronze', (.55, .38, .2), 0.35, 0.1, Metallic=1.0),
}


# ---------------------------------------------------------------------------------------------- land and Vesuvius
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def in_ring(px, pz, ring):
    """Even-odd test of many points against a closed ring [[x, z], ...]."""
    inside = np.zeros(px.shape, bool)
    r = np.asarray(ring, np.float64)
    for k in range(len(r) - 1):
        (ax, az), (bx, bz) = r[k], r[k + 1]
        c = (az > pz) != (bz > pz)
        with np.errstate(divide='ignore', invalid='ignore'):
            xi = (bx - ax) * (pz - az) / (bz - az) + ax
        inside ^= c & (px < xi)
    return inside


def edge_dist(px, pz, ring):
    best = np.full(px.shape, np.inf)
    r = np.asarray(ring, np.float64)
    for k in range(1, len(r)):
        (ax, az), (bx, bz) = r[k - 1], r[k]
        dx, dz = bx - ax, bz - az
        L2 = dx * dx + dz * dz or 1e-9
        t = np.clip(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1)
        best = np.minimum(best, np.hypot(px - ax - t * dx, pz - az - t * dz))
    return best


def land_height(x, z, wall_ring):
    """src/city3d/scenery.ts pompeii('then').height, in its own coordinates (x east, z south)."""
    land = [[-40000, -40000], [-40000, -12000], [-20000, -11000], [-10000, -4400], [-2200, 400], [-700, 5500],
            [-4000, 9500], [-10000, 13300], [-20000, 14800], [-19000, 17200], [-6000, 19300], [10000, 18800],
            [40000, 17000], [40000, -40000], [-40000, -40000]]
    on = in_ring(x, z, land)
    shore = edge_dist(x, z, land)
    wob = np.sin(x / 1700 + np.sin(z / 2300) * 2) * 0.5 + np.sin(z / 1300 - x / 3100) * 0.3 + np.sin((x + z) / 700) * 0.2
    r = np.hypot(x, z)
    h = -3 + 14 * wob * smoothstep(1500, 4500, r)
    h = np.minimum(h, -3 + (shore - 300) / 60)
    inw = in_ring(x, z, wall_ring)
    h = h + (-0.25 - h) * smoothstep(260, 30, edge_dist(x, z, wall_ring))

    def cone(cx, cz, R, H, p):
        rr = np.hypot(x - cx, z - cz)
        return np.where(rr < R, H * np.power(np.clip(1 - rr / R, 0, 1), p), 0)
    v = np.minimum(cone(-4900, -8300, 6400, 1750, 1.3), 1580) * (1 + 0.05 * np.sin(np.arctan2(x + 4900, z + 8300) * 9) * smoothstep(0, 5000, np.hypot(x + 4900, z + 8300)))
    # (look target only) gullies cut down the slopes by rain, so the mountain reads at a distance
    va, vr = np.arctan2(x + 4900, z + 8300), np.hypot(x + 4900, z + 8300)
    fur = 0.5 * np.sin(va * 23 + np.sin(vr / 900) * 1.5) + 0.3 * np.sin(va * 41 + vr / 1300) + 0.2 * np.sin(va * 67 - vr / 700)
    v = v - 110 * np.maximum(fur, 0) ** 2 * smoothstep(500, 2200, vr) * smoothstep(6400, 4200, vr)
    zc = 9200 - 0.4 * x
    ridge = 1200 * np.exp(-(((z - zc) / 2600) ** 2)) * (0.78 + 0.16 * np.sin(x / 2100) + 0.08 * np.sin(x / 760)) * smoothstep(-23000, -15000, x) * smoothstep(16000, 7000, x)
    out = np.maximum(np.maximum(h, v - 3), ridge - 3)
    out = np.where(inw, -0.6, out)
    return np.where(on, out, -6 - np.minimum(40, shore / 40))


def make_land(town, coll):
    ring = [[x, -y] for x, y in town['ring']]

    def axis(a, b, n):
        t = np.linspace(-1, 1, n + 1)
        s = np.sign(t) * np.abs(t) ** 1.9
        return np.where(s < 0, -s * a, s * b)
    xs, zs = axis(-27000, 17000, 260), axis(-27000, 24000, 280)
    X, Z = np.meshgrid(xs, zs)
    H = land_height(X, Z, ring)
    nx, nz = len(xs), len(zs)
    verts = np.stack([X.ravel(), -Z.ravel(), H.ravel()], 1).astype(np.float32)
    ii = np.arange(nx * nz).reshape(nz, nx)
    a, b, c, d = ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]
    quads = np.stack([a, d, c, b], -1).reshape(-1, 4)  # z grows south = -y, so this winding faces up
    me = bpy.data.meshes.new('land')
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    # Where trees may grow: on land, outside the walls.
    wild = (~in_ring(X, Z, ring) & (H > -5.5)).astype(np.float32).ravel()
    at = me.attributes.new('wild', 'FLOAT', 'POINT')
    at.data.foreach_set('value', wild)
    me.materials.append(MATERIALS['land']())
    ob = bpy.data.objects.new('land', me)
    coll.objects.link(ob)
    if float(arg('trees', 0.0025)) > 0:
        scatter_trees(ob, coll)
    sea = bpy.data.meshes.new('sea')
    S = 60000
    sea.from_pydata([(-S, -S, -6), (S, -S, -6), (S, S, -6), (-S, S, -6)], [], [(0, 1, 2, 3)])
    sea.materials.append(m_sea())
    so = bpy.data.objects.new('sea', sea)
    coll.objects.link(so)


MATERIALS['land'] = m_land


# ------------------------------------------------------------------------------------------ sky, sun and the air
SUN = {8.75: (25.16, 128.71), 9.75: (33.04, 143.06), 16.5: (8.62, 250.47), 16.0: (13.85, 245.15), 12.0: (40.41, 184.03), 7.5: (13.05, 113.81)}


SUN_ENERGY = float(arg('sun', 6.0))


def sun_energy(alt):
    """The Sun's strength (W/m2 in Blender's units) at a height: less through more air when it is low."""
    return SUN_ENERGY * min(1.0, 0.3 + 0.7 * math.sin(math.radians(max(alt, 1))) / math.sin(math.radians(35)))


def compass(alt, az):
    """A direction from altitude and bearing (degrees, from north through east) in Blender's x east, y north, z up."""
    a, b = math.radians(alt), math.radians(az)
    return np.array([math.cos(a) * math.sin(b), math.cos(a) * math.cos(b), math.sin(a)])


def hdri_sun(im):
    """The direction of the brightest point of an equirectangular sky (Blender's world mapping)."""
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    lum = px.reshape(h, w, 4)[..., :3].sum(-1)
    j, i = np.unravel_index(np.argmax(lum), lum.shape)
    u, v = (i + 0.5) / w, (j + 0.5) / h
    phi = (u - 0.5) * 2 * math.pi  # Blender: u = atan2(y, -x) / 2pi + 0.5
    theta = (v - 0.5) * math.pi    # rows from the bottom up
    d = np.array([-math.cos(theta) * math.cos(phi), math.cos(theta) * math.sin(phi), math.sin(theta)])
    p99 = float(np.percentile(lum, 99.0))
    # What the clamped sky gives a level surface (luminance, at strength 1): the sum of L cos(zenith) dOmega.
    rgb = np.minimum(px.reshape(h, w, 4)[..., :3], p99 * 1.6)
    L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    el = ((np.arange(h) + 0.5) / h - 0.5) * math.pi
    wgt = np.where(el > 0, np.sin(el) * np.cos(el), 0.0) * (2 * math.pi / w) * (math.pi / h)
    E = float((L.sum(1) * wgt).sum())
    return d, p99, float(lum.max()), E


def setup_world(sun_alt, sun_az, sky_strength=1.0):
    w = bpy.data.worlds.get('sky') or bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    # A clear sky photographed with its Sun near the hour's own height: high for the morning, low for late afternoon.
    name = arg('skyfile') or ('kloofendal_43d_clear_puresky' if sun_alt > 24 else 'syferfontein_18d_clear_puresky')
    path = os.path.join(PH, 'sky', f'{name}_4k.hdr')
    im = bpy.data.images.load(path, check_existing=True)
    d, p99, mx, E = hdri_sun(im)
    target = compass(sun_alt, sun_az)
    rot = math.atan2(d[1], d[0]) - math.atan2(target[1], target[0])
    sun_e = sun_energy(sun_alt) * math.sin(math.radians(max(sun_alt, 1)))
    if sky_strength is None:
        # A clear day: the Sun gives a level surface about 3.5 times what the sky does when high, under 2 when low.
        ratio = 1.2 + 2.3 * min(1.0, math.sin(math.radians(sun_alt)) / math.sin(math.radians(35)))
        sky_strength = sun_e / (ratio * E)
    log(f'sky: its sun at {math.degrees(math.asin(d[2])):.1f} deg up, p99 {p99:.2f}, max {mx:.0f}, E {E:.2f}; '
        f'turned {math.degrees(rot):.1f} deg; strength {sky_strength:.3f}')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, 0, rot)
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = im
    # The sky's own Sun is clamped away: the Sun lamp gives it, at the day's own height.
    clamp = nt.nodes.new('ShaderNodeVectorMath')
    clamp.operation = 'MINIMUM'
    clamp.inputs[1].default_value = (p99 * 1.6,) * 3
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = sky_strength
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], clamp.inputs[0])
    nt.links.new(clamp.outputs[0], bg.inputs['Color'])
    # The Sun's own disc (0.53 deg), seen by the camera only: the lamp lights the scene, this is what the eye sees.
    sd = nt.nodes.new('ShaderNodeVectorMath')
    sd.operation = 'DOT_PRODUCT'
    sd.inputs[1].default_value = tuple(float(c) for c in target)
    nm = nt.nodes.new('ShaderNodeVectorMath')
    nm.operation = 'NORMALIZE'
    nt.links.new(tc.outputs['Generated'], nm.inputs[0])
    nt.links.new(nm.outputs[0], sd.inputs[0])
    edge = nt.nodes.new('ShaderNodeMapRange')
    edge.inputs['From Min'].default_value = math.cos(math.radians(0.29))
    edge.inputs['From Max'].default_value = math.cos(math.radians(0.24))
    nt.links.new(sd.outputs['Value'], edge.inputs['Value'])
    lp = nt.nodes.new('ShaderNodeLightPath')
    cam = nt.nodes.new('ShaderNodeMath')
    cam.operation = 'MULTIPLY'
    nt.links.new(edge.outputs['Result'], cam.inputs[0])
    nt.links.new(lp.outputs['Is Camera Ray'], cam.inputs[1])
    disc = nt.nodes.new('ShaderNodeBackground')
    omega = 2 * math.pi * (1 - math.cos(math.radians(0.265)))
    disc.inputs['Strength'].default_value = sun_energy(sun_alt) / omega * float(arg('disc', 1.0))
    k = min(1.0, max(0.0, (sun_alt - 2) / 30))
    disc.inputs['Color'].default_value = (1.0, 0.72 + 0.26 * k, 0.5 + 0.42 * k, 1)
    add = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(cam.outputs[0], add.inputs['Fac'])
    nt.links.new(bg.outputs[0], add.inputs[1])
    nt.links.new(disc.outputs[0], add.inputs[2])
    nt.links.new(add.outputs[0], out.inputs['Surface'])
    return sun_e + sky_strength * E


def setup_sun(alt, az, energy=None):
    sun = bpy.data.objects.get('Sun')
    if not sun:
        ld = bpy.data.lights.new('Sun', 'SUN')
        sun = bpy.data.objects.new('Sun', ld)
        bpy.context.scene.collection.objects.link(sun)
    ld = sun.data
    ld.angle = math.radians(0.53)
    # Lower suns are redder and weaker (a rough fit of clear-air extinction).
    k = 3300 + 2500 * min(1.0, max(0.0, (alt - 2) / 30))
    try:
        ld.use_temperature = True
        ld.temperature = k
    except AttributeError:
        ld.color = (1.0, 0.62 + 0.36 * (k - 3300) / 2500, 0.35 + 0.58 * (k - 3300) / 2500)
    ld.energy = energy if energy is not None else sun_energy(alt)
    d = compass(alt, az)
    # A Sun lamp shines down its -Z: point -Z away from the sun.
    from mathutils import Matrix, Vector
    sun.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    return sun


def volume_box(name, centre, size, density, anis, col=(1, 1, 1)):
    ob = bpy.data.objects.get(name)
    if density <= 0:
        if ob:
            ob.hide_render = True
        return
    if not ob:
        me = bpy.data.meshes.new(name)
        x, y, z = size[0] / 2, size[1] / 2, size[2]
        V = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
        F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        me.from_pydata(V, [], F)
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        pv = nt.nodes.new('ShaderNodeVolumePrincipled')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(pv.outputs[0], out.inputs['Volume'])
        if name == 'air':
            # Street air isn't even: dust kicked up low down, drifts of haze. Density times a soft noise, more
            # near the ground (the box starts 10 m below it).
            tc = nt.nodes.new('ShaderNodeTexCoord')
            nz = nt.nodes.new('ShaderNodeTexNoise')
            nz.inputs['Scale'].default_value = 0.06
            nz.inputs['Detail'].default_value = 3.0
            nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
            pat = nt.nodes.new('ShaderNodeMapRange')
            pat.inputs['From Min'].default_value, pat.inputs['From Max'].default_value = 0.35, 0.7
            pat.inputs['To Min'].default_value, pat.inputs['To Max'].default_value = 0.35, 1.5
            nt.links.new(nz.outputs['Fac'], pat.inputs['Value'])
            sp = nt.nodes.new('ShaderNodeSeparateXYZ')
            nt.links.new(tc.outputs['Object'], sp.inputs[0])
            low = nt.nodes.new('ShaderNodeMapRange')
            low.inputs['From Min'].default_value, low.inputs['From Max'].default_value = 10.0, 22.0
            low.inputs['To Min'].default_value, low.inputs['To Max'].default_value = 1.6, 0.6
            nt.links.new(sp.outputs[2], low.inputs['Value'])
            m1 = nt.nodes.new('ShaderNodeMath')
            m1.operation = 'MULTIPLY'
            nt.links.new(pat.outputs['Result'], m1.inputs[0])
            nt.links.new(low.outputs['Result'], m1.inputs[1])
            m2 = nt.nodes.new('ShaderNodeMath')
            m2.operation = 'MULTIPLY'
            m2.name = 'density'
            nt.links.new(m1.outputs[0], m2.inputs[0])
            nt.links.new(m2.outputs[0], pv.inputs['Density'])
        me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
    ob.hide_render = False
    ob.location = (centre[0], centre[1], -10)
    pv = next(n for n in ob.data.materials[0].node_tree.nodes if n.type == 'PRINCIPLED_VOLUME')
    pv.inputs['Density'].default_value = density
    dn = ob.data.materials[0].node_tree.nodes.get('density')
    if dn:
        dn.inputs[1].default_value = density
    pv.inputs['Anisotropy'].default_value = anis
    pv.inputs['Color'].default_value = (*col, 1)


# ------------------------------------------------------------------------------------------------- views
VIEWS = {
    # On Via dell'Abbondanza west of the crossing, looking east along it: mid-morning, the Sun on the south-east.
    'street': dict(cam=(-27.9, -19.8, 1.65), at=(8.0, 3.6, 2.6), lens=22, hour=9.75, air=0.0015, exposure=0.0),
    # Down Via Stabiana to the south-east, into the morning Sun, which at 9:45 stands right over the street.
    'backlit': dict(cam=(-9.0, 10.6, 1.65), at=(45.0, -52.0, 14.0), lens=22, hour=8.75, air=0.004, exposure=-0.3),
    # Further down Via Stabiana at 9:45, looking along it towards the Sun, which stands above the picture: how the
    # paving takes the Sun's glare (the app's first light made the whole street white here).
    'sunward': dict(cam=(60.0, -69.0, 1.65), at=(92.8, -106.75, 1.5), lens=22, hour=9.75, air=0.0015, exposure=0.0),
    # At the crossing, up Via Stabiana to the north-west and Vesuvius, late afternoon.
    'stabiana': dict(cam=(9.6, -11.2, 1.65), at=(-46.0, 52.0, 5.0), lens=26, hour=16.0, air=0.0015, exposure=0.0),
    # Over the roofs from the south-east, the crossing below, Vesuvius beyond.
    'rooftops': dict(cam=(62.0, -58.0, 24.0), at=(-12.0, 14.0, 4.0), lens=28, hour=16.0, air=0.0008, exposure=0.0),
    # The whole town from the south, Vesuvius behind it.
    'aerial': dict(cam=(900.0, -1500.0, 520.0), at=(-1735.0, 2715.0, 0.0), lens=30, hour=9.75, air=0.0, exposure=0.0, cover=0.47),
}


def place_camera(v):
    from mathutils import Vector
    cam = bpy.data.objects.get('Camera')
    if not cam:
        cd = bpy.data.cameras.new('Camera')
        cam = bpy.data.objects.new('Camera', cd)
        bpy.context.scene.collection.objects.link(cam)
    cam.data.lens = v['lens']
    cam.data.sensor_width = 36
    cam.data.clip_start = 0.1
    cam.data.clip_end = 60000
    cam.location = v['cam']
    cam.rotation_euler = (Vector(v['at']) - Vector(v['cam'])).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam


def render_settings(samples, res):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02 if FAST else 0.008
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.use_light_tree = True
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 6
    sc.cycles.volume_bounces = int(arg('vbounce', 8))
    # Biased (ray-marched) volumes: about ten times faster than the unbiased default here, and alike to the eye.
    sc.cycles.volume_biased = arg('vbiased', '1') == '1'
    sc.cycles.volume_step_rate = 2.0 if FAST else 1.0
    sc.cycles.sample_clamp_indirect = 8.0
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    w, h = res
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 50 if FAST else 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '8'
    vs = sc.view_settings
    vs.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
        try:
            vs.look = look
            break
        except TypeError:
            pass
    log('colour:', vs.view_transform, '/', vs.look)
    log('devices:', [(d.name, d.type, d.use) for d in prefs.devices], 'scene device', sc.cycles.device)


def post(exposure, sun_at=None):
    """After the render, as a camera and its lens would add: bloom round the brightest light, a faint darkening to
    the corners, the lens's slight colour fringe, and a gentle warm grade (lifted shadows, warmer highlights)."""
    sc = bpy.context.scene
    ng = bpy.data.node_groups.get('post') or bpy.data.node_groups.new('post', 'CompositorNodeTree')
    ng.nodes.clear()
    if not ng.interface.items_tree:
        ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    N, L = ng.nodes, ng.links.new
    rl = N.new('CompositorNodeRLayers')
    gl = N.new('CompositorNodeGlare')
    gl.inputs['Type'].default_value = 'Bloom'
    gl.inputs['Quality'].default_value = 'High'
    # The threshold in the light before exposure: about the brightness that will show as white.
    gl.inputs['Threshold'].default_value = 1.2 * 2 ** -exposure
    gl.inputs['Strength'].default_value = 0.18
    gl.inputs['Size'].default_value = 0.7
    # The Sun's disc in frame must glow, not flood the picture.
    gl.inputs['Clamp'].default_value = True
    gl.inputs['Maximum'].default_value = 40 * 2 ** -exposure
    L(rl.outputs['Image'], gl.inputs['Image'])
    last = gl.outputs['Image']
    if sun_at:
        # Looking toward the Sun: a wide soft halo round it (light scattered in the eye and the lens), and its rays
        # through the haze drawn out from it.
        fg = N.new('CompositorNodeGlare')
        fg.inputs['Type'].default_value = 'Fog Glow'
        fg.inputs['Quality'].default_value = 'High'
        fg.inputs['Threshold'].default_value = 25 * 2 ** -exposure
        fg.inputs['Strength'].default_value = float(arg('halo', 0.1))
        fg.inputs['Size'].default_value = 0.9
        L(last, fg.inputs['Image'])
        last = fg.outputs['Image']
        sb = N.new('CompositorNodeGlare')
        sb.inputs['Type'].default_value = 'Sun Beams'
        sb.inputs['Sun Position'].default_value = sun_at
        sb.inputs['Threshold'].default_value = 1.6 * 2 ** -exposure
        sb.inputs['Strength'].default_value = float(arg('beams', 0.0))
        sb.inputs['Size'].default_value = 0.35
        sb.inputs['Jitter'].default_value = 0.4
        L(last, sb.inputs['Image'])
        last = sb.outputs['Image']
    ld = N.new('CompositorNodeLensdist')
    ld.inputs['Dispersion'].default_value = 0.006
    L(last, ld.inputs['Image'])
    cb = N.new('CompositorNodeColorBalance')
    cb.inputs['Type'].default_value = 'Offset/Power/Slope (ASC-CDL)'
    cb.inputs['Factor'].default_value = 1.0
    for sock, v in (('Slope', (1.03, 1.0, 0.95, 1)), ('Offset', (0.004, 0.003, 0.002, 1)), ('Power', (1.0, 1.0, 1.02, 1))):
        for i in cb.inputs:
            if i.name == sock and i.type == 'RGBA':
                i.default_value = v
    L(ld.outputs['Image'], cb.inputs['Image'])
    em = N.new('CompositorNodeEllipseMask')
    em.inputs['Size'].default_value = (0.95, 0.95)
    bl = N.new('CompositorNodeBlur')
    bl.inputs['Size'].default_value = (400, 400) if hasattr(bl.inputs['Size'].default_value, '__len__') else 400
    L(em.outputs['Mask'], bl.inputs['Image'])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = 0.78
    L(bl.outputs['Image'], mr.inputs['Value'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.0
    L(cb.outputs['Image'], mx.inputs['A'])
    L(mr.outputs['Result'], mx.inputs['B'])
    out = N.new('NodeGroupOutput')
    L(mx.outputs['Result'], out.inputs[0])
    sc.compositing_node_group = ng
    sc.render.use_compositing = True


CLOUD_BASE, CLOUD_TOP = 2100.0, 3300.0


def clouds(coverage=0.5):
    """Fair-weather cumulus over the Bay (a mid-October morning or afternoon): a layer of cloud from 2.1 to 3.3 km,
    lit by the Sun and the sky, casting its shadows over the plain and the mountain. Flat bases, heaped tops. The
    sky over the town is kept clear in the Sun's direction (set per view by clouds_clear), so the town is in sunlight."""
    name = 'clouds'
    ob = bpy.data.objects.get(name)
    if ob:
        return ob
    R = 26000.0
    me = bpy.data.meshes.new(name)
    V = [(-R, -R, CLOUD_BASE), (R, -R, CLOUD_BASE), (R, R, CLOUD_BASE), (-R, R, CLOUD_BASE),
         (-R, -R, CLOUD_TOP), (R, -R, CLOUD_TOP), (R, R, CLOUD_TOP), (-R, R, CLOUD_TOP)]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(V, [], F)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes, nt.links.new

    def M(op, a, b=0.0, c=None):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def noise(vec, scale, detail, rough=0.5, w=0.0):
        n = N.new('ShaderNodeTexNoise')
        n.noise_dimensions = '4D'
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        n.inputs['W'].default_value = w
        L(vec, n.inputs['Vector'])
        return n.outputs['Fac']
    tc = N.new('ShaderNodeTexCoord')
    sp = N.new('ShaderNodeSeparateXYZ')
    L(tc.outputs['Object'], sp.inputs[0])
    x, y, z = sp.outputs[0], sp.outputs[1], sp.outputs[2]
    h = M('DIVIDE', M('SUBTRACT', z, CLOUD_BASE), CLOUD_TOP - CLOUD_BASE)
    # Where clouds are (fields of a few km) and their heaped shapes (about a km); squashed a little in height.
    sq = N.new('ShaderNodeMapping')
    sq.inputs['Scale'].default_value = (1.0, 1.0, 1.6)
    L(tc.outputs['Object'], sq.inputs['Vector'])
    field = noise(sq.outputs['Vector'], 1 / 6000, 2.0, 0.5, 3.0)
    shape = noise(sq.outputs['Vector'], 1 / 850, 8.0, 0.58, 7.0)
    v = M('ADD', M('MULTIPLY', shape, 0.65), M('MULTIPLY', field, 0.35))
    # Tops narrower than bases; flat bottoms.
    cv = N.new('ShaderNodeValue')
    cv.name = 'cover'
    cv.outputs[0].default_value = coverage
    thr = M('ADD', M('SUBTRACT', 1.0, M('MULTIPLY', cv.outputs[0], 0.94)), M('MULTIPLY', h, 0.2))
    d = M('MULTIPLY', M('SUBTRACT', v, thr), 22.0)
    d = M('MINIMUM', M('MAXIMUM', d, 0.0), 1.0)
    base = M('MINIMUM', M('MULTIPLY', h, 25.0), 1.0)
    d = M('MULTIPLY', d, base)
    # The clear patch: around the line from the crossroads to the Sun, wherever it crosses the layer.
    sx, sy = N.new('ShaderNodeValue'), N.new('ShaderNodeValue')
    sx.name, sy.name = 'sx', 'sy'
    px = M('SUBTRACT', x, M('MULTIPLY', sx.outputs[0], z))
    py = M('SUBTRACT', y, M('MULTIPLY', sy.outputs[0], z))
    r = M('SQRT', M('ADD', M('MULTIPLY', px, px), M('MULTIPLY', py, py)))
    clear = N.new('ShaderNodeMapRange')
    clear.inputs['From Min'].default_value, clear.inputs['From Max'].default_value = 1400.0, 3200.0
    L(r, clear.inputs['Value'])
    d = M('MULTIPLY', d, clear.outputs['Result'])
    pv = N.new('ShaderNodeVolumePrincipled')
    pv.inputs['Color'].default_value = (1, 1, 1, 1)
    pv.inputs['Anisotropy'].default_value = 0.55
    L(M('MULTIPLY', d, float(arg('cloudk', 0.01))), pv.inputs['Density'])
    out = N.new('ShaderNodeOutputMaterial')
    L(pv.outputs[0], out.inputs['Volume'])
    # Clouds are large and soft: coarse steps through them are enough (in biased mode).
    m.cycles.volume_step_rate = float(arg('cloudstep', 0.1))
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def clouds_clear(alt, az, cover):
    """This view's cover, and the sky kept clear over the crossroads along its Sun's direction."""
    ob = bpy.data.objects.get('clouds')
    if not ob:
        return
    d = compass(alt, az)
    nt = ob.data.materials[0].node_tree
    nt.nodes['cover'].outputs[0].default_value = cover
    nt.nodes['sx'].outputs[0].default_value = float(d[0] / d[2])
    nt.nodes['sy'].outputs[0].default_value = float(d[1] / d[2])


def smoke(plan, coll):
    """Smoke from the bakeries' ovens and a few bars' hearths, rising through the roofs and leaning with the breeze."""
    floor = plan.get('floor', 0.3)
    spots = []
    for sh in plan.get('shops', []):
        if sh['kind'] in ('bakery', 'bar'):
            a, f = sh['at'], sh['face']
            d = 5.1 if sh['kind'] == 'bakery' else 3.0
            spots.append((a[0] + math.cos(f) * d, a[1] + math.sin(f) * d, sh['kind']))
    spots = [p for p in spots if math.hypot(p[0], p[1]) < 80]
    bars = [p for p in spots if p[2] == 'bar'][:3]
    spots = [p for p in spots if p[2] == 'bakery'] + bars
    m = bpy.data.materials.new('smoke')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes, nt.links.new
    out = N.new('ShaderNodeOutputMaterial')
    vol = N.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (0.62, 0.6, 0.58, 1)
    vol.inputs['Anisotropy'].default_value = 0.45
    vol.inputs['Absorption Color'].default_value = (0.25, 0.24, 0.23, 1)
    L(vol.outputs[0], out.inputs['Volume'])
    tc = N.new('ShaderNodeTexCoord')
    sp = N.new('ShaderNodeSeparateXYZ')
    L(tc.outputs['Object'], sp.inputs[0])

    def M(op, a, b=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]
    x, y, z = sp.outputs[0], sp.outputs[1], sp.outputs[2]
    # The plume's middle drifts downwind (+x of the object) as it rises; it widens with height.
    zc = M('MAXIMUM', z, 0.0)
    cx = M('MULTIPLY', M('POWER', zc, 1.2), 0.22)
    r = M('ADD', 0.3, M('MULTIPLY', zc, 0.12))
    dx = M('SUBTRACT', x, cx)
    dist = M('SQRT', M('ADD', M('MULTIPLY', dx, dx), M('MULTIPLY', y, y)))
    core = M('MAXIMUM', M('SUBTRACT', 1.0, M('DIVIDE', dist, r)), 0.0)
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 0.6
    nz.inputs['Detail'].default_value = 6.0
    L(tc.outputs['Object'], nz.inputs['Vector'])
    puff = M('MAXIMUM', M('SUBTRACT', M('MULTIPLY', nz.outputs['Fac'], 2.2), 0.7), 0.0)
    fade = M('MULTIPLY', M('MAXIMUM', M('SUBTRACT', 1.0, M('DIVIDE', zc, 22.0)), 0.0), M('MINIMUM', M('MULTIPLY', zc, 2.0), 1.0))
    dens = M('MULTIPLY', M('MULTIPLY', M('MULTIPLY', core, puff), fade), 0.9)
    L(dens, vol.inputs['Density'])
    for i, (x0, y0, kind) in enumerate(spots):
        top = floor + (7.4 if kind == 'bakery' else 6.6)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
        ob = bpy.context.active_object
        ob.name = f'smoke{i}'
        # A box from the roof up 26 m, reaching downwind; the object's origin at the chimney.
        ob.data.transform(Matrix.Translation((0.5, 0, 0.5)) @ Matrix.Diagonal((1.0, 1.0, 1.0, 1)))
        ob.data.transform(Matrix.Diagonal((28.0, 12.0, 24.0, 1)) @ Matrix.Translation((-0.07, 0, 0)))
        ob.location = (x0, y0, top)
        ob.rotation_euler = (0, 0, math.radians(35))
        ob.data.materials.append(m)
        for c in ob.users_collection:
            c.objects.unlink(ob)
        coll.objects.link(ob)
    log(f'smoke: {len(spots)} plumes')


# --------------------------------------------------------------------------------------------------------- main
def probe(alt, az, cols=24, rows=12):
    """Cast rays from the camera through a grid; for each hit, whether the Sun reaches it (# lit, . shadow, - facing away)."""
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    cam = sc.camera
    from mathutils import Vector
    fr = [cam.matrix_world @ v for v in cam.data.view_frame(scene=sc)]  # tr, br, bl, tl
    o = cam.matrix_world.translation
    L = Vector(tuple(float(x) for x in compass(alt, az)))
    hide = {'air', 'haze'}

    def cast(a, d):
        hit, loc, nrm, _, ob, _ = sc.ray_cast(dg, a, d)
        while hit and ob.name in hide:
            hit, loc, nrm, _, ob, _ = sc.ray_cast(dg, loc + d * 0.01, d)
        return hit, loc, nrm, ob
    lines, lit, n, by = [], 0, 0, {}
    for j in range(rows):
        row = ''
        for i in range(cols):
            u, v = (i + 0.5) / cols, (j + 0.5) / rows
            p = fr[3].lerp(fr[0], u).lerp(fr[2].lerp(fr[1], u), v)
            d = (p - o).normalized()
            hit, loc, nrm, ob = cast(o, d)
            if not hit:
                row += ' '
                continue
            n += 1
            if nrm.dot(L) <= 0:
                row += '-'
                continue
            h2, _, _, o2 = cast(loc + nrm * 0.02, L)
            if h2:
                row += '.'
                by[o2.name] = by.get(o2.name, 0) + 1
            else:
                row += '#'
                lit += 1
        lines.append(row)
    log(f'probe: {lit} of {n} hits in sun (# sun, . shadowed, - facing away); shadowed by {by}')
    for r in lines:
        print('    |' + r + '|')


def main():
    views = (arg('views') or ','.join(VIEWS)).split(',')
    samples = int(arg('samples', 96 if FAST else 512))
    res = tuple(int(x) for x in (arg('res') or '1920x1080').split('x'))
    os.makedirs(OUT, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    coll = bpy.data.collections.new('pompeii')
    sc.collection.children.link(coll)

    cross, craw = load('crossroads')
    town, traw = load('city')
    groups = {}
    collect(groups, cross, craw, {'then', 'both'}, skip={'plinth'})
    collect(groups, town, traw, {'then', 'both'})
    log('meshes:', ', '.join(f"{k} {sum(len(i) for i in g['I']) // 3}" for k, g in sorted(groups.items())))
    for mat, g in groups.items():
        f = MATERIALS.get(mat)
        if not f:
            log('no material for', mat, '- plain grey')
            f = lambda mat=mat: m_plain(mat, (.6, .6, .6))
        make_mesh(mat, g, f(), coll)
    make_land(town, coll)
    if not arg('nowobble'):
        # Fine enough to move by the wobble where the camera is near, coarse far away (adaptive subdivision).
        for name in ('plaster-out',):
            ob = bpy.data.objects.get(name)
            if ob:
                md = ob.modifiers.new('wobble', 'SUBSURF')
                md.subdivision_type = 'SIMPLE'
                md.use_adaptive_subdivision = True
                md.adaptive_space = 'PIXEL'
                md.adaptive_pixel_size = float(arg('dice', 2.0))
        sc.cycles.offscreen_dicing_scale = 8.0
    if not arg('nopeople'):
        # People (v0.87.0): townspeople of AD 79 from MakeHuman's CC0 data, see people.py.
        import sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import people
        t = time.time()
        pc = bpy.data.collections.new('people')
        sc.collection.children.link(pc)
        cams = [v['cam'][:2] for v in VIEWS.values() if v['cam'][2] < 3]
        n = people.populate(cross, pc, os.path.join(ROOT, '.cache', 'lookdev', 'mh'), cams, kinds=int(arg('kinds', 32)), smooth=0 if FAST else 1)
        log(f'people: {n} in {time.time() - t:.0f}s')
    if not arg('noplants'):
        # Trees and shrubs in the gardens (v0.87.0), see plants.py.
        import sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import plants
        t = time.time()
        n = plants.gardens(coll)
        log(f'plants: {n} kinds in {time.time() - t:.0f}s')
    if arg('smoke'):
        # Tried (v0.87.0) and left off: at this size the plumes spread over the roofs as a veil rather than rising,
        # and they cost a minute a view.
        smoke(cross, coll)
    log('scene built;', len(bpy.data.objects), 'objects')

    render_settings(samples, res)
    for name in views:
        v = VIEWS[name]
        alt, az = SUN[v['hour']]
        sky = arg('sky')
        E = setup_world(alt, az, float(sky) if sky is not None else None)
        sun = setup_sun(alt, az)
        if not arg('noclouds'):
            cover = float(arg('cover', v.get('cover', 0.5)))
            clouds(cover)
            clouds_clear(alt, az, cover)
        log(f'sun: {alt:.1f} deg up at {az:.0f} deg, energy {sun.data.energy:.2f}')
        # Air in the streets, low and thin, for shafts of sunlight; a thinner haze over the plain for distance.
        volume_box('air', (0, 0), (420, 420, 26), float(arg('air', v['air'])), 0.75, (1.0, 0.97, 0.92))
        volume_box('haze', (-2000, 3000), (36000, 36000, 2200), float(arg('haze', 0.00004)), 0.6, (0.82, 0.88, 1.0))
        place_camera(v)
        # Exposure as an eye (or the app's auto exposure) would set it: three quarters of the way to a fixed brightness.
        auto = 0.75 * math.log2(4.0 / E)
        sc.view_settings.exposure = auto + v.get('exposure', 0.0)
        if not arg('nopost'):
            # Where the Sun is in the picture, if it is.
            from bpy_extras.object_utils import world_to_camera_view
            from mathutils import Vector
            bpy.context.view_layer.update()
            cam = sc.camera
            sp = world_to_camera_view(sc, cam, cam.matrix_world.translation + Vector(compass(alt, az)) * 1e5)
            on = sp.z > 0 and -0.05 < sp.x < 1.05 and -0.05 < sp.y < 1.05
            post(sc.view_settings.exposure, (sp.x, sp.y) if on else None)
        log(f'light on level ground {E:.2f}; exposure {sc.view_settings.exposure:+.2f}')
        if arg('probe'):
            probe(alt, az)
            continue
        if arg('border'):
            # Only part of the frame, at full size: x0,x1,y0,y1 as fractions, y up from the bottom.
            x0, x1, y0, y1 = (float(v) for v in arg('border').split(','))
            sc.render.use_border = sc.render.use_crop_to_border = True
            sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, y0, y1
        sc.render.filepath = os.path.join(OUT, f'{name}{"-fast" if FAST else ""}{"-crop" if arg("border") else ""}.png')
        t = time.time()
        bpy.ops.render.render(write_still=True)
        log(f'{name}: {time.time() - t:.0f}s -> {sc.render.filepath}')
    if arg('save'):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, '.cache', 'lookdev', 'pompeii-crossroads.blend'), compress=True)


main()
