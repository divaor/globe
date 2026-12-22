"""Plants for the Pompeii look target (v0.87.0): the trees and shrubs of the town's gardens, seen over walls and from
the roofs. Pompeii's gardens (Jashemski's excavations: root cavities cast in plaster, pollen, paintings of gardens)
held fruit and nut trees (fig, olive, walnut, cherry, lemon in a few), laurel and plane for shade, cypress, and
clipped box, myrtle, oleander and ivy round the beds.

Each tree is grown by rule: a trunk, then branches that fork and bend upward, and at their ends clusters of leaf
cards (a square of leaves cut out by the material); cypresses and stone pines by their own shapes. A few of each,
scattered over the garden ground by Geometry Nodes.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector


def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes, nt.links.new, nt.nodes['Principled BSDF']


def leaf_material(name, col, col2, leaves=5.0, size=0.34):
    """Leaf cards: round-ish leaves cut from a square (Voronoi cells, a soft round edge to the card), each card its
    own shade (its island's random), light through them from behind."""
    m, nt, N, L, bs = _nodes(name)
    tc = N.new('ShaderNodeTexCoord')
    vo = N.new('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = leaves
    L(tc.outputs['UV'], vo.inputs['Vector'])
    lt = N.new('ShaderNodeMath')
    lt.operation = 'LESS_THAN'
    lt.inputs[1].default_value = size
    L(vo.outputs['Distance'], lt.inputs[0])
    # The card's round edge: no leaves in its corners.
    sep = N.new('ShaderNodeSeparateXYZ')
    L(tc.outputs['UV'], sep.inputs[0])
    dx, dy = N.new('ShaderNodeMath'), N.new('ShaderNodeMath')
    for d, o in ((dx, 0), (dy, 1)):
        d.operation = 'SUBTRACT'
        L(sep.outputs[o], d.inputs[0])
        d.inputs[1].default_value = 0.5
    ln = N.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    cmb = N.new('ShaderNodeCombineXYZ')
    L(dx.outputs[0], cmb.inputs[0])
    L(dy.outputs[0], cmb.inputs[1])
    L(cmb.outputs[0], ln.inputs[0])
    edge = N.new('ShaderNodeMath')
    edge.operation = 'LESS_THAN'
    edge.inputs[1].default_value = 0.5
    L(ln.outputs['Value'], edge.inputs[0])
    a = N.new('ShaderNodeMath')
    a.operation = 'MULTIPLY'
    L(lt.outputs[0], a.inputs[0])
    L(edge.outputs[0], a.inputs[1])
    L(a.outputs[0], bs.inputs['Alpha'])
    # Shade: by card (its geometry island) and by leaf (its Voronoi cell).
    gi = N.new('ShaderNodeNewGeometry')
    rnd = N.new('ShaderNodeMath')
    rnd.operation = 'ADD'
    L(gi.outputs['Random Per Island'], rnd.inputs[0])
    vc = N.new('ShaderNodeRGBToBW')
    L(vo.outputs['Color'], vc.inputs[0])
    sc = N.new('ShaderNodeMath')
    sc.operation = 'MULTIPLY'
    sc.inputs[1].default_value = 0.35
    L(vc.outputs[0], sc.inputs[0])
    L(sc.outputs[0], rnd.inputs[1])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs['A'].default_value = (*[c ** 2.2 for c in col], 1)
    mx.inputs['B'].default_value = (*[c ** 2.2 for c in col2], 1)
    L(rnd.outputs[0], mx.inputs['Factor'])
    L(mx.outputs['Result'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.55
    bs.inputs['Subsurface Weight'].default_value = 0.0
    # Light through the leaves: a share of translucency.
    tr = N.new('ShaderNodeBsdfTranslucent')
    L(mx.outputs['Result'], tr.inputs['Color'])
    mixs = N.new('ShaderNodeMixShader')
    mixs.inputs['Fac'].default_value = 0.3
    out = N['Material Output']
    L(bs.outputs[0], mixs.inputs[1])
    tr_t = N.new('ShaderNodeMixShader')
    tp = N.new('ShaderNodeBsdfTransparent')
    L(a.outputs[0], tr_t.inputs['Fac'])
    L(tp.outputs[0], tr_t.inputs[1])
    L(tr.outputs[0], tr_t.inputs[2])
    L(tr_t.outputs[0], mixs.inputs[2])
    L(mixs.outputs[0], out.inputs['Surface'])
    return m


def crown_material(name, col):
    """The solid inner crown: the leaves' darker green, broken by a fine lumpy noise."""
    m, nt, N, L, bs = _nodes(name)
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 3.0
    nz.inputs['Detail'].default_value = 6.0
    L(tc.outputs['Object'], nz.inputs['Vector'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs['A'].default_value = (*[c ** 2.2 * 0.55 for c in col], 1)
    mx.inputs['B'].default_value = (*[c ** 2.2 * 0.95 for c in col], 1)
    L(nz.outputs['Fac'], mx.inputs['Factor'])
    L(mx.outputs['Result'], bs.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.8
    bp.inputs['Distance'].default_value = 0.15
    L(nz.outputs['Fac'], bp.inputs['Height'])
    L(bp.outputs['Normal'], bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value = 0.75
    return m


def bark_material(name, col):
    m, nt, N, L, bs = _nodes(name)
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (14, 14, 3)
    L(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Detail'].default_value = 8
    L(mp.outputs['Vector'], nz.inputs['Vector'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs['A'].default_value = (*[c ** 2.2 * 0.6 for c in col], 1)
    mx.inputs['B'].default_value = (*[c ** 2.2 * 1.2 for c in col], 1)
    L(nz.outputs['Fac'], mx.inputs['Factor'])
    L(mx.outputs['Result'], bs.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Distance'].default_value = 0.01
    L(nz.outputs['Fac'], bp.inputs['Height'])
    L(bp.outputs['Normal'], bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value = 0.85
    return m


class Grower:
    def __init__(self, seed):
        self.r = random.Random(seed)
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.centres = []

    def limb(self, p0, d, length, r0, r1, segs=4, up=0.15, sides=6):
        """A tapered limb from p0 along d, bending upward a little at each segment. Returns its points."""
        pts = [Vector(p0)]
        d = Vector(d).normalized()
        step = length / segs
        for i in range(segs):
            d = (d + Vector((self.r.uniform(-0.15, 0.15), self.r.uniform(-0.15, 0.15), up))).normalized()
            pts.append(pts[-1] + d * step)
        rings = []
        for i, p in enumerate(pts):
            t = i / segs
            r = r0 + (r1 - r0) * t
            a = (pts[min(i + 1, segs)] - pts[max(i - 1, 0)]).normalized()
            u = a.orthogonal().normalized()
            v = a.cross(u)
            rings.append([self.bm.verts.new(p + (u * math.cos(k * 2 * math.pi / sides) + v * math.sin(k * 2 * math.pi / sides)) * r) for k in range(sides)])
        for i in range(segs):
            for k in range(sides):
                f = self.bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
                f.material_index = 0
                f.smooth = True
        return pts, d

    def card(self, c, size, normal=None):
        n = normal or Vector((self.r.uniform(-1, 1), self.r.uniform(-1, 1), self.r.uniform(-0.3, 1))).normalized()
        u = n.orthogonal().normalized()
        u.rotate(Matrix.Rotation(self.r.uniform(0, 6.28), 3, n))
        v = n.cross(u)
        h = size / 2
        vs = [self.bm.verts.new(c + (u * a + v * b) * h) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = self.bm.faces.new(vs)
        f.material_index = 1
        for loop, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[self.uv].uv = uvv
        self.centres.append(Vector(c))

    def crown(self, shrink=0.78):
        """A solid lumpy mass inside the leaves, a little smaller than they reach: from far off a crown of cut-out
        cards is mostly holes, where a real one is a dark mass. Its faces take material 2."""
        if len(self.centres) < 8:
            return
        import statistics
        xs, ys, zs = ([c[i] for c in self.centres] for i in range(3))
        q = lambda v: statistics.quantiles(v, n=20)
        (x0, x1), (y0, y1), (z0, z1) = [(qq[1], qq[-2]) for qq in (q(xs), q(ys), q(zs))]
        cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
        rx, ry, rz = (x1 - x0) / 2 * shrink, (y1 - y0) / 2 * shrink, (z1 - z0) / 2 * shrink
        r = bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=1.0)
        for v in r['verts']:
            d = v.co.copy()
            lump = 1.0 + 0.18 * math.sin(3.1 * d.x + self.r.random()) * math.sin(2.7 * d.y + 1.3) + self.r.uniform(-0.08, 0.08)
            v.co = Vector((cx + d.x * rx * lump, cy + d.y * ry * lump, cz + d.z * rz * lump))
        for f in {f for v in r['verts'] for f in v.link_faces}:
            f.material_index = 2
            f.smooth = True

    def branch(self, p0, d, length, r0, level, kind):
        pts, end = self.limb(p0, d, length, r0, r0 * 0.6, segs=3 if level else 5, up=kind['up'])
        if level >= kind['levels']:
            # Leaves: a cluster round the tip and along the outer part of the twig.
            for _ in range(kind['cards']):
                t = self.r.uniform(0.4, 1.0)
                q = pts[0].lerp(pts[-1], t) + Vector([self.r.gauss(0, kind['spread']) for _ in range(3)])
                self.card(q, kind['leaf'] * self.r.uniform(0.75, 1.25))
            return
        n = self.r.randint(*kind['fork'])
        for i in range(n):
            t = self.r.uniform(0.45, 1.0) if i else 1.0
            q = pts[0].lerp(pts[-1], t)
            axis = end.orthogonal().normalized()
            axis.rotate(Matrix.Rotation(self.r.uniform(0, 6.28), 3, end))
            nd = end.copy()
            nd.rotate(Matrix.Rotation(math.radians(self.r.uniform(*kind['angle'])), 3, axis))
            self.branch(q, nd, length * self.r.uniform(*kind['ratio']), r0 * 0.62, level + 1, kind)

    def done(self, name, mats, coll):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        return ob


BROAD = {
    # A fig: low, spreading, big leaves, light green.
    'fig': dict(trunk=1.3, r=0.16, levels=3, fork=(2, 3), angle=(25, 50), ratio=(0.6, 0.8), length=2.2, up=0.12, cards=16, spread=0.4, leaf=0.7,
                col=((.2, .32, .1), (.33, .45, .14))),
    # A laurel: dense, upright, dark glossy green.
    'laurel': dict(trunk=1.0, r=0.12, levels=3, fork=(2, 4), angle=(15, 35), ratio=(0.65, 0.85), length=2.0, up=0.3, cards=20, spread=0.35, leaf=0.6,
                   col=((.08, .16, .06), (.16, .24, .09))),
    # An olive: grey-green, open, its trunk twisted and short.
    'olive': dict(trunk=1.2, r=0.18, levels=3, fork=(2, 3), angle=(30, 55), ratio=(0.6, 0.8), length=2.0, up=0.1, cards=18, spread=0.42, leaf=0.6,
                  col=((.24, .29, .19), (.36, .4, .28))),
}


def broadleaf(kind, seed, coll):
    k = BROAD[kind]
    g = Grower(seed)
    pts, end = g.limb((0, 0, 0), (g.r.uniform(-0.1, 0.1), g.r.uniform(-0.1, 0.1), 1), k['trunk'], k['r'], k['r'] * 0.8, segs=3, up=0.3)
    for i in range(g.r.randint(3, 4)):
        d = Vector((math.cos(i * 2.1 + g.r.random()), math.sin(i * 2.1 + g.r.random()), 1.2)).normalized()
        g.branch(pts[-1], d, k['length'], k['r'] * 0.7, 1, k)
    g.crown(0.92)
    mats = [bark_material(f'bark-{kind}', (.36, .32, .27) if kind != 'fig' else (.55, .52, .46)),
            leaf_material(f'leaf-{kind}', *k['col'], leaves=3.5 if kind == 'fig' else 6.0), crown_material(f'crown-{kind}', k['col'][0])]
    return g.done(f'tree-{kind}-{seed}', mats, coll)


def cypress(seed, coll, H=None):
    g = Grower(seed)
    H = H or g.r.uniform(7, 11)
    R = H * 0.09
    g.limb((0, 0, 0), (0, 0, 1), H * 0.95, 0.14, 0.03, segs=5, up=0.0)
    for _ in range(int(H * 140)):
        z = g.r.uniform(0.4, H)
        t = z / H
        rr = R * (1 - t) ** 0.7 * (1 + 0.6 * math.sin(t * math.pi)) * math.sqrt(g.r.random())
        a = g.r.uniform(0, 6.28)
        g.card(Vector((math.cos(a) * rr, math.sin(a) * rr, z)), 0.45 * g.r.uniform(0.7, 1.2))
    g.crown(0.85)
    mats = [bark_material('bark-cypress', (.3, .24, .2)), leaf_material('leaf-cypress', (.05, .09, .04), (.1, .15, .06), leaves=9.0, size=0.42),
            crown_material('crown-cypress', (.06, .1, .045))]
    return g.done(f'tree-cypress-{seed}', mats, coll)


def stone_pine(seed, coll):
    g = Grower(seed)
    H = g.r.uniform(8, 12)
    lean = Vector((g.r.uniform(-0.2, 0.2), g.r.uniform(-0.2, 0.2), 1)).normalized()
    pts, end = g.limb((0, 0, 0), lean, H * 0.8, 0.22, 0.12, segs=5, up=0.02)
    top = pts[-1]
    # Limbs out to the umbrella's rim, and its flat-topped crown of needles.
    R = g.r.uniform(3.5, 5.0)
    for i in range(6):
        a = i * 1.05 + g.r.random() * 0.4
        g.limb(top, (math.cos(a), math.sin(a), 0.5), R * 0.8, 0.09, 0.03, segs=3, up=0.05)
    for _ in range(1400):
        a = g.r.uniform(0, 6.28)
        rr = R * math.sqrt(g.r.random())
        z = top.z + 0.8 + 1.6 * (1 - (rr / R) ** 2) ** 0.5 * g.r.uniform(0.6, 1.0)
        g.card(Vector((top.x + math.cos(a) * rr, top.y + math.sin(a) * rr, z)), 0.8 * g.r.uniform(0.7, 1.2),
               Vector((g.r.uniform(-0.3, 0.3), g.r.uniform(-0.3, 0.3), 1)).normalized())
    g.crown(0.82)
    mats = [bark_material('bark-pine', (.42, .3, .22)), leaf_material('leaf-pine', (.1, .16, .07), (.18, .24, .1), leaves=7.0),
            crown_material('crown-pine', (.1, .16, .07))]
    return g.done(f'tree-pine-{seed}', mats, coll)


def shrub(seed, coll, kind='box'):
    g = Grower(seed)
    R = g.r.uniform(0.45, 0.8)
    for _ in range(int(260 * R)):
        v = Vector([g.r.gauss(0, 1) for _ in range(3)]).normalized() * R * g.r.random() ** 0.3
        v.z = abs(v.z) * 1.1 + 0.05
        g.card(v, 0.3 * g.r.uniform(0.7, 1.2))
    col = {'box': ((.08, .16, .06), (.15, .24, .08)), 'myrtle': ((.12, .2, .07), (.22, .3, .11)), 'oleander': ((.14, .22, .1), (.55, .3, .35))}[kind]
    g.crown(0.75)
    mats = [bark_material('bark-shrub', (.3, .25, .2)), leaf_material(f'leaf-{kind}', *col, leaves=9.0), crown_material(f'crown-{kind}', col[0])]
    return g.done(f'shrub-{kind}-{seed}', mats, coll)


def scatter(target, coll_name, objs, coll, distance, density, scale=(0.8, 1.2), seed=0):
    """Instances of objs over the target mesh's upward faces, at least `distance` apart."""
    # The kinds live in a collection of their own outside the scene (at the origin, they'd stand in the crossing).
    tc = bpy.data.collections.new(coll_name)
    tc.use_fake_user = True
    for o in objs:
        for c in o.users_collection:
            c.objects.unlink(o)
        tc.objects.link(o)
    host = bpy.data.objects.new(coll_name + '-host', target.data)
    coll.objects.link(host)
    host.matrix_world = target.matrix_world
    host.hide_render = False
    mod = host.modifiers.new(coll_name, 'NODES')
    nt = bpy.data.node_groups.new(coll_name, 'GeometryNodeTree')
    mod.node_group = nt
    nt.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    nt.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = nt.nodes, nt.links.new
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    nrm = N.new('GeometryNodeInputNormal')
    sep = N.new('ShaderNodeSeparateXYZ')
    L(nrm.outputs[0], sep.inputs[0])
    up = N.new('ShaderNodeMath')
    up.operation = 'GREATER_THAN'
    up.inputs[1].default_value = 0.8
    L(sep.outputs[2], up.inputs[0])
    dp = N.new('GeometryNodeDistributePointsOnFaces')
    dp.distribute_method = 'POISSON'
    L(gi.outputs[0], dp.inputs['Mesh'])
    L(up.outputs[0], dp.inputs['Selection'])
    dp.inputs['Distance Min'].default_value = distance
    dp.inputs['Density Max'].default_value = density
    dp.inputs['Seed'].default_value = seed
    ci = N.new('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value = tc
    ci.inputs['Separate Children'].default_value = True
    ci.inputs['Reset Children'].default_value = True
    io = N.new('GeometryNodeInstanceOnPoints')
    io.inputs['Pick Instance'].default_value = True
    L(dp.outputs['Points'], io.inputs['Points'])
    L(ci.outputs[0], io.inputs['Instance'])
    ri = N.new('FunctionNodeRandomValue')
    ri.data_type = 'INT'
    ri.inputs['Min'].default_value = 0
    ri.inputs['Max'].default_value = len(objs) - 1
    ri.inputs['Seed'].default_value = seed + 1
    L(ri.outputs[0], io.inputs['Instance Index'])
    rr = N.new('FunctionNodeRandomValue')
    rr.data_type = 'FLOAT_VECTOR'
    rr.inputs['Min'].default_value = (0, 0, 0)
    rr.inputs['Max'].default_value = (0.08, 0.08, 6.28)
    L(rr.outputs[0], io.inputs['Rotation'])
    rs = N.new('FunctionNodeRandomValue')
    rs.data_type = 'FLOAT'
    rs.inputs['Min'].default_value = scale[0]
    rs.inputs['Max'].default_value = scale[1]
    rs.inputs['Seed'].default_value = seed + 2
    L(rs.outputs[0], io.inputs['Scale'])
    L(io.outputs[0], go.inputs[0])
    return host


def open_ground(target, reach=2.5):
    """A copy of the garden ground without the faces something covers (the town's gardens run on under the
    crossroads' paving, which is drawn over them): a ray straight up from each face must meet nothing within reach."""
    dg = bpy.context.evaluated_depsgraph_get()
    sc = bpy.context.scene
    bm = bmesh.new()
    bm.from_mesh(target.data)
    bm.faces.ensure_lookup_table()
    M = target.matrix_world
    up = Vector((0, 0, 1))
    gone = []
    for f in bm.faces:
        c = M @ f.calc_center_median()
        hit, loc, nrm, i, ob, _ = sc.ray_cast(dg, c + up * 0.02, up, distance=reach)
        if hit and ob is not None and ob.name != target.name:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    me = bpy.data.meshes.new('garden-open')
    bm.to_mesh(me)
    n = len(bm.faces)
    bm.free()
    ob = bpy.data.objects.new('garden-open', me)
    ob.matrix_world = M
    return ob, len(gone), n


def gardens(coll, seed=7):
    """Trees and shrubs over every garden of the town (the 'garden' ground, the AD 79 view)."""
    target = bpy.data.objects.get('garden')
    if not target:
        return 0
    target, covered, kept = open_ground(target)
    print(f'gardens: {kept} faces open to the sky, {covered} covered')
    gc = bpy.data.collections.new('gardens')
    coll.children.link(gc)
    src = bpy.data.collections.new('plant-sources')
    src.use_fake_user = True
    trees = [broadleaf(k, seed + i, src) for i, k in enumerate(['fig', 'laurel', 'olive', 'fig', 'laurel', 'olive'])]
    trees += [cypress(seed + 10 + i, src) for i in range(2)] + [stone_pine(seed + 20, src)]
    shrubs = [shrub(seed + 30 + i, src, k) for i, k in enumerate(['box', 'myrtle', 'oleander', 'box'])]
    scatter(target, 'garden-trees', trees, gc, 4.5, 0.04, (0.75, 1.15), seed)
    scatter(target, 'garden-shrubs', shrubs, gc, 1.4, 0.35, (0.7, 1.3), seed + 5)
    return len(trees) + len(shrubs)
