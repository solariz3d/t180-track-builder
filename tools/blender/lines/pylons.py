# tools/blender/lines/pylons.py: THE POWER LINE. A lyre 42 m high: two weathered legs, each split in two like a wishbone, lean in to a waist and part again
# as grey horns; a drawn bow lies across them and carries the wires.
#   blender -b --factory-startup -P tools/blender/lines/pylons.py -- app/home/world/assets/lines
# Writes pylons.glb: `pylon`, `pylon_corner`, `beacon` and their `_far`. The line runs along z (Blender y), the bow along x. What the file carries is told in hubkit.py.
# THE WIRES (file x, y): live (-11.5, 26.5) (0, 30.5) (11.5, 26.5), earth (-8, 40.5) (8, 40.5), at z = 0. At a corner the live ones end at z = -3.5 and 3.5.
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh
import hubkit as hk
import numpy as np
from mathutils import Matrix, Vector

RAYS = int(os.environ.get('HUB_RAYS', 96))   # fewer while shaping
T = Matrix.Translation
LIVE, EARTH, STRING = ((-11.5, 26.5), (0, 30.5), (11.5, 26.5)), ((-8, 40.5), (8, 40.5)), 3.5
TIP = (9.0, 42.0)                            # the horns' ends, where the beacons stand
FOOT = .55                                   # top of the concrete feet
# stance: half the legs' distance at the ground; spread: half a leg's two feet along the line; k: how stout; drop: how much lower the bow lies; merge: where a leg's halves meet
STRAIGHT = dict(name='pylon', stance=8.8, spread=2.0, k=1.0, drop=0.0, merge=19.0)
CORNER = dict(name='pylon_corner', stance=9.7, spread=3.0, k=1.4, drop=STRING, merge=17.5)

OCT = [(1, -.72), (1, .72), (.72, 1), (-.72, 1), (-1, .72), (-1, -.72), (-.72, -1), (.72, -1)]
# a slot down both side faces: the gap between a leg's halves, carried on up as a shadow line
SLOT = [(1, -.78), (1, -.2), (.72, -.15), (.72, .15), (1, .2), (1, .78), (.72, 1), (-.72, 1), (-1, .78), (-1, .2), (-.72, .15), (-.72, -.15), (-1, -.2), (-1, -.78), (-.72, -1), (.72, -1)]
SQUARE = [(1, -1), (1, 1), (-1, 1), (-1, -1)]


# ---- makers ------------------------------------------------------------------------------------------------------------------------------------------

def bezier(a, b, c, d, n):
    a, b, c, d = map(Vector, (a, b, c, d))
    return [a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + d * t ** 3 for t in (i / n for i in range(n + 1))]


def loft(path, halves, section, mat='steel', up=(0, 1, 0), cap=True, matrix=None):
    """A unit section carried along a path and stretched at every point to its own half width and half depth (depth lies along `up`): a tapering bar."""
    pts = [Vector(p) for p in path]
    m, verts, along = len(section), [], [0.0]
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        x = Vector(up).cross(t).normalized(); y = t.cross(x)
        a, b = halves[i]
        verts += [p + x * sx * a + y * sy * b for sx, sy in section]
        if i: along.append(along[-1] + (p - pts[i - 1]).length)
    a, b = max(halves)
    girth = [0.0]
    for k in range(m): girth.append(girth[-1] + math.hypot((section[(k + 1) % m][0] - section[k][0]) * a, (section[(k + 1) % m][1] - section[k][1]) * b))
    faces, uvs = [], []
    for i in range(len(pts) - 1):
        for k in range(m):
            l = (k + 1) % m
            faces.append((i * m + k, i * m + l, (i + 1) * m + l, (i + 1) * m + k))
            uvs += [(girth[k], along[i]), (girth[k + 1], along[i]), (girth[k + 1], along[i + 1]), (girth[k], along[i + 1])]
    if cap:
        faces.append(tuple(range(m - 1, -1, -1))); uvs += [(section[k][0] * a, section[k][1] * b) for k in range(m - 1, -1, -1)]
        faces.append(tuple((len(pts) - 1) * m + k for k in range(m))); uvs += [(sx * a, sy * b) for sx, sy in section]
    return hk.mesh(verts, faces, mat, uvs, matrix)


def between(p0, p1):
    """The frame at p0 whose Z looks at p1."""
    p0, p1 = Vector(p0), Vector(p1)
    return T(p0) @ (p1 - p0).to_track_quat('Z', 'Y').to_matrix().to_4x4()


def ribs(prof, sides, mat, matrix):
    """hk.lathe for ribbed glass: one unbroken sheet of UV, so its many slopes share their vertices."""
    v = [(r * math.cos(math.tau * i / sides), r * math.sin(math.tau * i / sides), z) for r, z in prof for i in range(sides)]
    f = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i) for j in range(len(prof) - 1) for i in range(sides)]
    uv = [(q * .1, prof[j + d][1]) for j in range(len(prof) - 1) for i in range(sides) for q, d in ((i, 0), (i + 1, 0), (i + 1, 1), (i, 1))]
    return hk.mesh(v, f, mat, uv, matrix, True)


def insulator(p0, p1, discs, r=.19, core=.05, sides=8, ends=.2, mat='insulator', cap='steel'):
    """A string of glass discs from p0 to p1, with an iron cap at each end."""
    m, L = between(p0, p1), (Vector(p1) - Vector(p0)).length
    pitch = (L - 2 * ends) / discs
    prof = [(core, ends)]
    for k in range(discs):
        z = ends + k * pitch
        prof += [(r, z + pitch * .3)] + ([(r * .9, z + pitch * .48)] if sides > 6 else []) + [(core, z + pitch)]
    out = [ribs(prof, sides, mat, m)]
    if cap:
        for z0, z1 in ((0, ends), (L - ends, L))[sides < 7:]: out.append(hk.lathe([(0, z0), (core * 1.3, z0), (core * 1.3, z1), (0, z1)], 5, cap, m, nowear=True))
    return out


def nut(m, r, h, stud=0.0, mat='steel'):
    """A nut seen from a car's distance, its bolt's end drawn as a point."""
    return hk.lathe([(r, 0), (r, h)] + [(0, h + stud)], 5, mat, m)


def ring(m, r, thick, n=12, sides=4, mat='steel'):
    return hk.tube([m @ Vector((r * math.cos(math.tau * i / n), r * math.sin(math.tau * i / n), 0)) for i in range(n)], thick, sides, mat, closed=True, up=tuple(m.to_3x3() @ Vector((0, 0, 1))))


def plate(points, thick, mat='steel', matrix=None):
    """A flat plate of any outline in local XZ, `thick` along Y."""
    n = len(points)
    v = [(x, s * thick / 2, z) for s in (-1, 1) for x, z in points]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) < 0: v = [(x, -y, z) for x, y, z in v]
    return hk.mesh(v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat, None, matrix)


def shade(ob, angle=40):
    """hk.shade, but thin round things (bars, rings, ribs of glass) stay smooth all round: they look rounder with few sides, and share their vertices."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    thin, glass = bm.faces.layers.bool.get(hk.NOWEAR), me.materials.find('insulator')
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        fs = e.link_faces
        lim = 180 if fs and all(f.material_index == glass for f in fs) else 125 if thin and fs and all(f[thin] for f in fs) else angle
        e.smooth = len(fs) == 2 and math.degrees(e.calc_face_angle(0)) < lim
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def lift(ob, least):
    """Keep the occlusion of a far shape above `least`: with so few rows one vertex buried in a joint would blacken a whole bar."""
    col = ob.data.color_attributes[hk.MASKS].data
    v = np.zeros(len(col) * 4, np.float32); col.foreach_get('color', v)
    v[0::4] = np.maximum(v[0::4], least)
    col.foreach_set('color', v)
    return ob


# ---- the lines of the thing --------------------------------------------------------------------------------------------------------------------------

class Lines:
    """Where a pylon's leg and bow run, as functions of height and of x."""
    def __init__(self, c):
        self.c, w = c, 30.5 - c['drop']
        self.waist = w
        low = bezier((c['stance'], FOOT), (c['stance'] - 2.0, w * .42), (4.15, w * .74), (4.15, w), 60)
        top = bezier((4.15, w), (4.15, w + (42 - w) * .42), (6.3, 40.1), (TIP[0], TIP[1] - .12), 60)
        self.leg = [tuple(p) for p in low + top[1:]]
        d = c['drop']
        self.bow = [tuple(p) for p in bezier((0, 34.5 - d), (4.4, 34.5 - d), (8.2, 30.25 - d), (11.5, 30.24 - d), 40) + bezier((11.5, 30.24 - d), (12.5, 30.24 - d), (13.0, 30.8 - d), (13.3, 31.7 - d), 10)[1:]]
        self.cross = min((p[0] for p in self.bow if p[0] < 8), key=lambda x: abs(self.x(self.y(x)) - x))

    def x(self, h): return float(np.interp(h, [p[1] for p in self.leg], [p[0] for p in self.leg]))
    def y(self, x): return float(np.interp(abs(x), [p[0] for p in self.bow], [p[1] for p in self.bow]))

    def split(self, h):
        """How far each half of a leg stands from the middle, along the line."""
        c = self.c
        return .3 * c['k'] + (c['spread'] - .3 * c['k']) * max(0, 1 - (h - FOOT) / (c['merge'] - FOOT)) ** 1.45

    def low(self, h):
        """Half width and depth of one half of a leg."""
        k, m = self.c['k'], self.c['merge']
        return (float(np.interp(h, (FOOT, m), (.46, .38))) * k, float(np.interp(h, (FOOT, m), (.36, .31))) * k)

    def high(self, h):
        """And of the leg above the place where they meet, up to the horn's tip."""
        k, m, w = self.c['k'], self.c['merge'], self.waist
        return (float(np.interp(h, (m, w, 42), (.38 * k, .31 * k, .14))), float(np.interp(h, (m, w, 42), (.62 * k, .42 * k, .15))))

    def girder(self, x):
        k = 1 + (self.c['k'] - 1) * .5
        return (float(np.interp(abs(x), (0, 11.5, 13.3), (.44, .19, .09))) * k, float(np.interp(abs(x), (0, 11.5, 13.3), (.34, .19, .09))) * k)


def heights(a, b, step):
    n = max(1, round((b - a) / step))
    return [a + (b - a) * i / n for i in range(n + 1)]


# ---- near --------------------------------------------------------------------------------------------------------------------------------------------

def feet(g, s):
    """Under each half leg a cast foot, a base plate on grout, stiffeners and holding-down bolts; a tie beam in the ground between the two."""
    c, out = g.c, []
    k, x = c['k'], s * c['stance']
    for e in (-1, 1):
        y = e * g.split(FOOT)
        r = 1.12 * (.8 + .2 * k)
        m = T((x, y, 0)) @ hk.turned(z=22.5 + 3 * e)
        out.append(hk.roughen(hk.lathe([(r, -1.2), (r, 0), (r * .985, .2), (r * .9, FOOT - .08), (r * .86, FOOT - .04), (0, FOOT - .04)], 8, 'concrete', m), .012, .5))
        p = T((x, y, FOOT))
        a, b = g.low(FOOT)
        w, d = a + .22, b + .22
        out.append(hk.box((2 * w, 2 * d, .07), .012, 'steel', p @ T((0, 0, -.005))))
        for q, half in ((0, a), (180, a), (90, b), (270, b)):
            out.append(plate([(half - .04, .03), (half + .19, .03), (half + .19, .1), (half - .04, .62)], .035, 'steel', p @ hk.turned(z=q)))
        out += [nut(p @ T((i * (w - .09), j * (d - .09), .03)) @ hk.turned(z=17 * i + 40 * j), .036, .03, .06) for i in (-1, 1) for j in (-1, 1)]
    beam = g.split(FOOT) - .7
    out.append(hk.roughen(hk.box((.62, 2 * beam, .5), .03, 'concrete', T((x, 0, -.03)), cuts=1), .012, .4))
    return out


def leg(g, s):
    c, out = g.c, []
    k, m, w = c['k'], c['merge'], g.waist
    # rows stand just outside the collars: one inside would be black and bleed two metres along the leg
    hs = [.9, 1.6, 2.6, 4.2, 4.95, 5.45, 7.8, 10.4, 13.6, m - 1.3, m + .3]
    # each runs on past its base plate into the foot, so the leaning end shows no gap
    d = Vector((g.x(1) - g.x(.6), g.split(1) - g.split(.6))) / .4
    for e in (-1, 1):
        a = (s * (g.x(.9) - d.x * .7), e * (g.split(.9) - d.y * .7), .2)
        out.append(loft([a] + [(s * g.x(h), e * g.split(h), h) for h in hs], [g.low(FOOT)] + [g.low(h) for h in hs], OCT, 'steel', cap=False))
    hs = [m] + heights(m + .4, w - .12, 2.6) + [w + .05]
    out.append(loft([(s * g.x(h), 0, h) for h in hs], [g.high(h) for h in hs], SLOT, 'steel', cap=False))
    y = g.y(g.cross)
    hs = [w - .05, w + .13, y - .85, y + .85] + heights(y + .85, TIP[1] - .12, 1.6)[1:]
    out.append(loft([(s * g.x(h), 0, h) for h in hs], [tuple(v * (1.05 if h < w + .2 else 1) for v in g.high(h)) for h in hs], SLOT, 'painted', cap=False))
    out.append(hk.box((.36, .36, .06), .01, 'painted', T((s * TIP[0], 0, TIP[1] - .03))))
    # collars: where the halves meet, and where the paint begins
    for h, tall, over in ((m + .1, .5, 1.14), (w, .16, 1.24)):
        a, b = g.high(h)
        b = b if h > m + 1 else max(b, g.split(h) + g.low(h)[1])
        out.append(loft([(s * g.x(h + d), 0, h + d) for d in (-tall / 2, tall / 2)], [(a * over, b * over)] * 2, OCT, 'steel'))
    # the rungs that hold the halves apart: flat bars, bolted through
    for h in (5.2, 10.4):
        y = g.split(h)
        out.append(loft([(s * g.x(h), -y, h), (s * g.x(h), 0, h), (s * g.x(h), y, h)], [(.15 * k, .19 * k), (.08 * k, .12 * k), (.15 * k, .19 * k)], OCT, 'steel', up=(0, 0, 1), cap=False))
        for e in (-1, 1) if h < 6 else ():
            a, b = g.low(h)
            out.append(loft([(s * g.x(h + d), e * g.split(h + d), h + d) for d in (-.2, .2)], [(a + .03, b + .03)] * 2, OCT, 'steel'))
    return out


def climb(g):
    """Pegs up one leg, spikes round every leg at 3.6 m against climbing, and a blank warning plate each way."""
    out = []
    for i, h in enumerate(heights(4.4, 40, 1.25)):
        a, b = g.low(h) if h < g.c['merge'] else g.high(h)
        y = g.split(h) if h < g.c['merge'] else 0
        e = 1 if i % 2 else -1
        q = Vector((g.x(h) + e * a * .5, y + b * .9, h))
        out.append(hk.tube([q, q + Vector((0, .3, .015))], .022, 3, 'steel'))
    for s in (-1, 1):
        for e in (-1, 1):
            h = 3.6
            a, b = g.low(h)
            p = Vector((s * g.x(h), e * g.split(h), h))
            out.append(loft([p - Vector((0, 0, .06)), p + Vector((0, 0, .06))], [(a + .05, b + .05)] * 2, OCT, 'steel'))
            for i in range(8):
                t = math.tau * (i + .5) / 8
                d = Vector((math.cos(t), math.sin(t), -.35 if i % 2 else .25))
                r = Vector((d.x * (a + .02), d.y * (b + .02), 0))
                x = Vector((-d.y, d.x, 0)) * .025
                tip = p + r + d.normalized() * .42
                v = [p + r + x, p + r - x, p + r + Vector((0, 0, .045)), tip]
                out.append(hk.mesh(v, [(0, 1, 3), (1, 2, 3), (2, 0, 3)], 'steel', nowear=True))
        a, b = g.low(2.5)
        out.append(hk.box((.44, .03, .34), .008, 'yellow', T((s * g.x(2.5), s * (g.split(2.5) + b + .035), 2.5)) @ hk.turned(x=s * 3, y=2 * s)))
    return out


def bow(g):
    out = []
    pos = [0, 1.8, 3.5, 5.3, 6.9, 8.4, 9.9, 11.0, 11.9, 12.6, 13.1]
    xs = [-x for x in pos[:0:-1]] + pos
    # the last points of the recurved ends are taken along the curve, so the tips stay sharp
    path = [(x, 0, g.y(x)) for x in xs]
    path = [(-13.3, 0, g.bow[-1][1])] + path + [(13.3, 0, g.bow[-1][1])]
    out.append(loft(path, [g.girder(p[0]) for p in path], OCT, 'painted'))
    x = g.cross; y = g.y(x)
    k = g.c['k']
    for s in (-1, 1):
        for e in (-1, 1):   # the discs that clamp bow to leg
            d = max(g.high(y)[1], g.girder(x)[1])
            m = between((s * x, e * d * .8, y), (s * x, e * (d + .11), y))
            L = d * .2 + .11
            r = .74 * (.6 + .4 * k)
            out.append(hk.lathe([(r, 0), (r, L), (r * .45, L), (r * .4, L + .08), (0, L + .08)], 12, 'steel', m))
            out += [nut(m @ T((r * .74 * math.cos(t), r * .74 * math.sin(t), L)), .06, .05) for t in (math.tau * i / 6 for i in range(6))]
        # a stay from the horn to the bow's end
        h = 39.0
        a, b = Vector((s * g.x(h), 0, h)), Vector((s * 11.35, 0, g.y(11.35)))
        out.append(hk.tube([a, b], .06, 5, 'steel', cap=False))
        for p, q in ((a, b), (b, a)):
            d = (q - p).normalized()
            out.append(hk.lathe([(.05, .2), (.11, .28), (.11, .75), (.05, .95)], 6, 'steel', between(p, q)))
    return out


def earths(g):
    out = []
    h = float(np.interp(8, [p[0] for p in g.leg[60:]], [p[1] for p in g.leg[60:]]))
    for x, y in EARTH:
        out.append(hk.box((.1, .2, .3), 0, 'steel', T((x, 0, h - .2))))
        out.append(hk.tube([(x, 0, h - .2), (x, 0, y + .06)], .035, 5, 'steel'))
        out.append(loft([(x, -.3, y + .03), (x, -.12, y), (x, .12, y), (x, .3, y + .03)], [(.05, .03), (.07, .07), (.07, .07), (.05, .03)], OCT, 'steel', up=(0, 0, 1)))
    return out


def strings(g):
    out = []
    for x, y in LIVE:
        if g.c['drop']:
            # at a bend the wires pull: a string each way, and the loop that carries the current past the bow
            a, b = g.girder(x)

            out.append(hk.box((.12, 2 * b + .34, .3), 0, 'steel', T((x, 0, y))))
            for e in (-1, 1):
                p, q = (x, e * (b + .12), y), (x, e * STRING, y)
                out += insulator(p, q, 9, .22, sides=6, ends=.24)
                out.append(ring(between((x, e * (STRING - .3), y), q), .3, .03, 9, 3))
            loop = bezier((x, -STRING, y - .04), (x, -STRING * .8, y - 2.9), (x, STRING * .8, y - 2.9), (x, STRING, y - .04), 9)
            out.append(hk.tube(loop, .04, 3, 'dark'))
        else:
            top = y + STRING
            out.append(hk.box((.07, .26, .34), .01, 'steel', T((x, 0, top + .06))))
            out += insulator((x, 0, top), (x, 0, y + .06), 10, .21, sides=7, ends=.18)
            out.append(ring(T((x, 0, y + .3)), .32, .03, 11, 3))
            for e in (-1, 1): out.append(hk.tube([(x + e * .31, 0, y + .3), (x, 0, y + .12)], .018, 3, 'steel', cap=False))
            out.append(loft([(x, -.38, y + .05), (x, -.14, y), (x, .14, y), (x, .38, y + .05)], [(.06, .035), (.08, .09), (.08, .09), (.06, .035)], OCT, 'steel', up=(0, 0, 1)))
    return out


def rust(g):
    """Weathered steel bleeds: on to the feet from the plates, on to the bow and horns from the clamps."""
    c, out = g.c, []
    for s in (-1, 1):
        for e in (-1, 1):
            for dx, dy, w in ((.9, .1, .3), (-.86, -.2, .22), (.2, .9, .3), (-.1, -.88, .2)):
                out.append(dict(at=(s * c['stance'] + dx, e * g.split(FOOT) + dy, FOOT), width=w, length=.8, strength=.9))
            out.append(dict(at=(s * g.x(4.4), e * g.split(4.4), 4.4), width=.6, length=2, strength=.4))
        out.append(dict(at=(s * g.x(39), 0, 39), width=.2, length=1.6, dir=(-s * .5, 0, -1), strength=.6))
    return out


def near(c):
    g = Lines(c)
    parts = feet(g, 1) + feet(g, -1) + leg(g, 1) + leg(g, -1) + climb(g) + bow(g) + earths(g) + strings(g)
    ob = hk.join(c['name'], parts)
    shade(ob)
    return hk.bake_masks(ob, stains=rust(g), rays=RAYS)


# ---- far ---------------------------------------------------------------------------------------------------------------------------------------------

def far(c):
    """The same lines with few points, and no thin bar: a leg is two bars side by side, but the bow and the horns are one each, so from the hub's distance
    they went first and left bare legs standing. Here they are drawn nearly as stout as a leg."""
    g, out = Lines(c), []
    fat, stout = [lambda ab, least=k: tuple(max(least, v) for v in ab) for k in (.2, .34)]
    m, w = c['merge'], g.waist
    for s in (-1, 1):
        for e in (-1, 1):
            hs = [FOOT * .5, 5, 10, m]
            out.append(loft([(s * g.x(h), e * g.split(h), h) for h in hs], [fat(g.low(h)) for h in hs], SQUARE, 'steel', cap=False))
            out.append(hk.lathe([(1.12, 0), (.95, FOOT), (0, FOOT)], 4, 'concrete', T((s * c['stance'], e * g.split(FOOT), 0)) @ hk.turned(z=45)))
        hs = [m - .3, (m + w) / 2, w]
        out.append(loft([(s * g.x(h), 0, h) for h in hs], [fat(g.high(h)) for h in hs], SQUARE, 'steel', cap=False))
        hs = [w, w + (42 - w) * .34, w + (42 - w) * .66, 40.7, TIP[1]]
        out.append(loft([(s * g.x(h), 0, h) for h in hs], [stout(g.high(h)) for h in hs], SQUARE, 'painted', cap=False))
    xs = [-13.3, -11.5, -8, -4.2, 0, 4.2, 8, 11.5, 13.3]
    out.append(loft([(x, 0, g.y(x)) for x in xs], [stout(g.girder(x)) for x in xs], SQUARE, 'painted', cap=False))
    for x, y in LIVE:
        for p, q in (((x, -STRING, y), (x, STRING, y)),) if c['drop'] else (((x, 0, y), (x, 0, y + STRING)),):
            out.append(hk.sweep([p, q], [(.2, -.2), (.2, .2), (-.2, .2), (-.2, -.2)], 'insulator', cap=False))
    ob = hk.join(c['name'] + '_far', out)
    shade(ob)
    return lift(hk.bake_masks(ob, rays=RAYS), .6)


# ---- the lamp ----------------------------------------------------------------------------------------------------------------------------------------

def beacon(name, n):
    """A red lamp on a bracket: base plate, stem, two finned rims with the glass between, a cage and a cap."""
    out = [hk.box((.26, .26, .025), .004, 'steel', T((0, 0, .0125))), hk.lathe([(.05, .02), (.04, .2), (.11, .24), (.13, .26), (.13, .3), (.1, .31), (0, .31)], n, 'steel')]
    out.append(hk.lathe([(.098, .305), (.108, .34), (.108, .47), (.09, .515), (0, .515)], n, 'lampglass'))
    out.append(hk.lathe([(0, .5), (.12, .5), (.135, .52), (.12, .555), (.05, .585), (0, .6)], n, 'painted'))
    if n > 8:
        out += [hk.tube([hk.at(a, .122, .29).translation, hk.at(a, .122, .52).translation], .007, 4, 'steel', cap=False) for a in range(30, 390, 60)]
        out += [hk.bolt(T((i * .1, j * .1, .025)), .018) for i in (-1, 1) for j in (-1, 1)]
        out.append(hk.tube(hk.fillet([(.03, 0, .1), (.17, 0, .1), (.17, 0, .02)], .04, 3), .012, 5, 'dark'))
    ob = hk.join(name, out)
    shade(ob, 50)
    return hk.bake_masks(ob, reach=.4, rays=RAYS)


def beacon_far():
    out = [hk.lathe([(.12, 0), (.12, .3)], 5, 'steel'), hk.lathe([(.14, .3), (.14, .52)], 5, 'lampglass'), hk.lathe([(.14, .52), (0, .6)], 5, 'painted')]
    ob = hk.join('beacon_far', out)
    shade(ob, 50)
    return hk.bake_masks(ob, reach=.4, rays=RAYS)


def main():
    out = hk.args()[0]
    hk.reset()
    obs = [near(STRAIGHT), far(STRAIGHT), near(CORNER), far(CORNER), beacon('beacon', 12), beacon_far()]
    hk.export_glb(obs, os.path.join(out, 'pylons.glb'))


if __name__ == '__main__': main()
