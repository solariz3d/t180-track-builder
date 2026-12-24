# tools/blender/stones/_own.py: THREE ROCKS OF OUR OWN. Broken, bedded desert sandstone, the kind that falls from a mesa wall and lies at its foot.
#   import _own; ob = _own.make(n)      n = 0 a slab, 1 a chunky block, 2 a tall block broken in an L
# A module and not a script (hence the underscore). make() links one closed mesh into the scene: metres, Z up, the middle of its box at the origin, no
# material and no UV. The same n is the same rock every time.
# How: the rock is written down in the frame of its bedding (beds lie level, z up through them) as a stack of beds. Every bed is cut by the same fracture
# planes, each a little further in or out than its neighbours, which gives the ledges; notches take a corner off some of the beds. That solid is a distance
# field on a grid, the field is skinned, the skin thinned out to a few thousand triangles, and the whole is tipped, for it fell and rolled.
import math, random
import bpy, bmesh
import numpy as np
from mathutils import Euler, Matrix

STEP = .027      # the grid, metres: edges come out worn by about this much
TRIS = 7000

# A plane is (azimuth, elevation, distance from the middle, ledges): the first two, in degrees, say which way it faces; `ledges` is how much of the
# setting back of the beds shows on it, from 0 (a fresh clean break) to 1 (long weathered).
# A bed is (thickness, how far it is eaten back; below 0 it stands proud).
# A notch is (first bed, last bed, planes): it takes away what lies beyond ALL of its planes, in those beds only.
ROCKS = [
    dict(seed=11, tip=(3, -2, 0),
         beds=[(.20, .0), (.25, .08), (.13, -.03), (.22, .05)],
         planes=[(4, 10, 1.19, .9), (52, -12, 1.12, .6), (94, 6, .77, 1), (172, -8, 1.18, 1), (215, 25, 1.04, .2), (268, -4, .77, .9), (130, 55, .93, .1)],
         notches=[(2, 3, [(-50, 0, .74, 1)]), (1, 3, [(60, 5, .30, .8), (130, 5, .60, .5)])]),
    dict(seed=23, tip=(9, 6, 0),
         beds=[(.27, .0), (.16, .11), (.31, -.01), (.19, .07), (.15, -.04), (.30, .04)],
         planes=[(10, 9, .98, 1), (80, -10, .84, .9), (130, 18, .97, .2), (188, -5, .98, 1), (262, 12, .81, .15), (318, -24, 1.0, .8), (40, 48, .92, .5),
                 (215, -45, .92, .2)],
         notches=[(3, 5, [(225, 0, .68, .9)]), (0, 2, [(90, -50, .46, .3), (15, 0, .15, .6)])]),
    dict(seed=37, tip=(6, -84, 0),
         beds=[(.22, .03), (.29, -.02), (.16, .09), (.25, .0), (.17, .08), (.29, -.01)],
         planes=[(0, 12, 1.08, .9), (92, 8, .59, .9), (180, -8, 1.12, 1), (272, -6, .59, .2), (28, 30, 1.12, .4), (335, -35, 1.07, .3), (205, 40, 1.13, .2)],
         notches=[(3, 5, [(8, 8, .16, .7)]), (0, 1, [(150, 0, .90, .6)])]),
]


def facing(az, el):
    a, e = math.radians(az), math.radians(el)
    return math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)


def field(rock):
    """The rock as distances on a grid (below 0 is stone), and the grid's first corner."""
    rnd = random.Random(rock['seed'])
    tall = sum(b[0] for b in rock['beds'])
    half = (1.55, 1.25, tall / 2 + .15)
    X, Y, Z = np.meshgrid(*[np.arange(-h, h + STEP, STEP) for h in half], indexing='ij')

    def beyond(az, el, d):
        n = facing(az, el)
        return n[0] * X + n[1] * Y + n[2] * Z - d

    # low, broad unevenness, the same through all beds: a few long waves across each other
    wave = 0
    for _ in range(7):
        n, k = facing(rnd.uniform(0, 360), rnd.uniform(-50, 50)), rnd.uniform(3, 8)
        wave = wave + .0036 * np.sin(k * (n[0] * X + n[1] * Y + n[2] * Z) + rnd.uniform(0, 6.28))

    out, z = np.full(X.shape, 9.0), -tall / 2
    for i, (thick, back) in enumerate(rock['beds']):
        def cut(p):
            az, el, d, ledges = p
            return beyond(az + ledges * rnd.uniform(-4, 4), el, d - ledges * (back + rnd.uniform(-.025, .025)))
        # a bed reaches 1 cm into the next, or the skin would run in between them
        bed = np.maximum(z - .01 - Z, Z - (z + thick + .01))
        for p in rock['planes']: bed = np.maximum(bed, cut(p))
        for a, b, planes in rock['notches']:
            if a <= i <= b: bed = np.maximum(bed, np.minimum.reduce([cut(p) for p in planes]))
        # one more piece gone from this bed alone, straight down through it
        az = rnd.uniform(0, 360); n = facing(az, 0)
        reach = (n[0] * X + n[1] * Y)[bed < 0].max()
        bed = np.maximum(bed, beyond(az, rnd.uniform(-12, 12), reach - rnd.uniform(.10, .24)))
        out = np.minimum(out, bed)
        z += thick
    out = out + wave
    for a in range(3):   # wear: a sharp edge loses a little
        out = np.moveaxis(out, a, 0).copy()
        out[1:-1] = out[1:-1] * .8 + (out[:-2] + out[2:]) * .1
        out = np.moveaxis(out, 0, a)
    return out, -np.array(half)


def unpinched(F):
    """Stone that touches stone only across a corner or an edge would give a pinched skin: fill the gap beside it."""
    lo, hi = slice(None, -1), slice(1, None)
    while True:
        s, fill = F < 0, np.zeros(F.shape, bool)
        for a in range(3):   # two of four round a square, across from each other
            t, f = np.moveaxis(s, a, 2), np.moveaxis(fill, a, 2)
            p, q, r, u = t[lo, lo], t[hi, lo], t[hi, hi], t[lo, hi]
            bad = (p == r) & (q == u) & (p != q)
            f[lo, lo] |= bad; f[hi, lo] |= bad; f[hi, hi] |= bad; f[lo, hi] |= bad
        corners = [(i, j, k) for i in (lo, hi) for j in (lo, hi) for k in (lo, hi)]
        many = sum(s[c].astype(int) for c in corners)
        for c, d in zip(corners[:4], corners[:3:-1]):   # two of eight in a cube, the same
            bad = (s[c] == s[d]) & (many == np.where(s[c], 2, 6))
            for e in corners: fill[e] |= bad
        fill &= ~s
        if not fill.any(): return F
        F = np.where(fill, -.2 * STEP, F)


def skin(F, corner):
    """The surface where F is 0: a point in every cell it passes through, a quad round every grid edge it crosses."""
    cells = tuple(n - 1 for n in F.shape)
    total, count, quads = np.zeros(cells + (3,)), np.zeros(cells), []
    for a in range(3):
        order = (a, (a + 1) % 3, (a + 2) % 3)
        G = F.transpose(order)
        s = G < 0
        i, j, k = np.nonzero(s[:-1] != s[1:])
        g0, g1 = G[i, j, k], G[i + 1, j, k]
        at = np.zeros((len(i), 3)); at[:, order[0]] = i + g0 / (g0 - g1); at[:, order[1]] = j; at[:, order[2]] = k
        ring = []
        for dj, dk in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            c = [None] * 3; c[order[0]], c[order[1]], c[order[2]] = i, j + dj, k + dk
            np.add.at(total, tuple(c), at); np.add.at(count, tuple(c), 1)
            ring.append(np.ravel_multi_index(c, cells))
        q = np.stack(ring, 1); leaving = s[i, j, k]
        quads += [q[leaving], q[~leaving][:, ::-1]]
    used = np.flatnonzero(count.ravel())
    number = np.zeros(count.size, int); number[used] = np.arange(len(used))
    pts = total.reshape(-1, 3)[used] / count.ravel()[used, None] * STEP + corner
    return pts, number[np.concatenate(quads)]


def islands(bm):
    left, out = set(bm.verts), []
    while left:
        todo = [left.pop()]; one = list(todo)
        while todo:
            for e in todo.pop().link_edges:
                for v in e.verts:
                    if v in left: left.remove(v); todo.append(v); one.append(v)
        out.append(one)
    return out


def closed(me):
    """One piece, two faces to every edge, and no two sheets pinched together in a point."""
    bm = bmesh.new(); bm.from_mesh(me)
    ok = len(bm.faces) > 0 and all(len(e.link_faces) == 2 and e.is_contiguous for e in bm.edges) and all(v.is_manifold for v in bm.verts)
    ok = ok and len(islands(bm)) == 1 and bm.calc_volume(signed=True) > 0
    bm.free()
    return ok


def make(n):
    rock = ROCKS[n]
    F, corner = field(rock)
    pts, quads = skin(unpinched(F), corner)
    me = bpy.data.meshes.new('own%d' % n)
    me.from_pydata(pts.tolist(), [], quads.tolist())
    bm = bmesh.new(); bm.from_mesh(me)
    parts = sorted(islands(bm), key=len)   # a crumb that came loose is not part of the rock
    for p in parts[:-1]: bmesh.ops.delete(bm, geom=p, context='VERTS')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    many = len(bm.faces)
    bm.to_mesh(me); bm.free()

    ob = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(ob)
    if many > TRIS:
        mod = ob.modifiers.new('thin', 'DECIMATE'); mod.ratio = TRIS / many
        bpy.context.view_layer.update()
        thin = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        ob.modifiers.clear(); ob.data = thin
        bpy.data.meshes.remove(me); thin.name = ob.name; me = thin

    me.transform(Euler([math.radians(a) for a in rock['tip']]).to_matrix().to_4x4())
    co = np.array([v.co for v in me.vertices])
    me.transform(Matrix.Translation(-(co.min(0) + co.max(0)) / 2))
    me.update()
    if not closed(me): raise RuntimeError('rock %d is not one closed shape' % n)
    if not 2000 <= len(me.polygons) <= 12000: raise RuntimeError('rock %d has %d triangles' % (n, len(me.polygons)))
    return ob
