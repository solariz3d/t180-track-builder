# tools/blender/rim_bridges/notch.py: THE BRIDGE OVER THE NOTCH. A straight, level steel box of one depth on two pairs of slanting legs, a square tower behind each pair on the same footing.
# Drawn from photographs of the Sfalassa viaduct (Calabria, 1974).
#   blender -b --factory-startup -P tools/blender/rim_bridges/notch.py -- app/home/world/assets/rim_bridges
# Writes notch.glb: `notch` and `notch_far`. What the file carries is told in hubkit.py.
# THE FRAME: x along the bridge from its middle (s = x + 182 m along the crossing, areas/rim_bridges/way.js), y to its left, z = 0 the top of the tar. The tar itself is not in the file.
# NO PART RUNS THROUGH ANOTHER. Every part is a closed body of its own and ends G before the next, with what joins them between: a plate, a bearing, a shoe. fits() holds that for every pair,
# and that each part touches one that stands, down to the footings; the file is not written otherwise.
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import hubkit as hk

G = .004                                        # m: between two parts that meet
MID, ENDS = 182, (12, 352)                      # s of the frame's middle; the deck's two ends
FEET, PIERS, KNEES, COLUMN = (66, 331), (55, 342), (120, 277), 33
TOPS, SEAT, STEP = (-76.8, -75.8), 6.0, 1.0     # the two footings' tops, how deep they go, how far their lower half stands out
KERB = 4.68 + .05                               # half the tar (w in areas/rim_bridges/way.js) and a joint: where the slab's kerb stands
EDGE, UNDER = 5.7, -6.99                        # the slab's half width; the underside of the box
CUT = UNDER - G - .25 - G - .18 - G             # where a leg is cut level: under the box's sole plate and the leg's own cap
CAP = UNDER - .77 - 4 * G                       # the top of whatever carries a bearing
COLUMN_TOP = -73.4
X = lambda s: s - MID
V = Vector


def loft(rings, mat, bevel=0):
    """A closed body through rings of equally many points."""
    n, m = len(rings[0]), len(rings)
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
    ob = hk.mesh([p for r in rings for p in r], faces, mat)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    if bevel: hk.bevel(ob, bevel, 1, 25)
    return ob


def slab(poly, place, t0, t1, mat, bevel=0):
    """A flat outline [(a, b)] pulled from t0 to t1; place(a, b, t) says where."""
    return loft([[place(a, b, t) for a, b in poly] for t in (t0, t1)], mat, bevel)


def block(x0, x1, y0, y1, z0, z1, mat='concrete', bevel=.08):
    return loft([[V((x, y, z)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))] for z in (z0, z1)], mat, bevel)


def along(x0, x1, step, section, mat, bevel=0):
    """A section [(y, z)] carried along the bridge."""
    n = max(1, round((x1 - x0) / step))
    return loft([[V((x0 + (x1 - x0) * i / n, y, z)) for y, z in section] for i in range(n + 1)], mat, bevel)


def mirrored(half):
    """The whole of an outline from its right half, read from the bottom up."""
    return half + [(-y, z) for y, z in reversed(half)]


# ---- the deck -----------------------------------------------------------------------------------------------------------------------------------------

def deck(lite):
    x0, x1 = X(ENDS[0]), X(ENDS[1])
    yield 'slab', along(x0, x1, 34 if lite else 6.8, mirrored([(5.2, -.65), (EDGE - .06, -.62), (EDGE, -.55), (EDGE, .15), (EDGE - .05, .2), (KERB + .05, .2), (KERB, .15), (KERB, -.3)]), 'concrete')
    f, w, b = 3.6, 3.0, 3.45
    yield 'box', along(x0, x1, 34 if lite else 3.4, mirrored([(b, UNDER), (b, UNDER + .14), (w, UNDER + .14), (w, -.85), (f, -.85), (f, -.65 - G)]), 'steel')
    if lite:
        for e in (-1, 1): yield 'rail', along(x0, x1, 400, [(e * 5.5 - .05, .4), (e * 5.5 + .05, .4), (e * 5.5 + .05, 1.1), (e * 5.5 - .05, 1.1)], 'rail')
        return
    # its ribs, each one plate that stands on the lower flange, goes round the upper one and reaches out under the slab; five close together where the legs push
    xs = [x0 + 1.4 + 3.4 * i for i in range(100)]
    xs = [x for x in xs if x < x1 - 1 and all(abs(x - X(k)) > 4.4 for k in KNEES)] + [X(k) + d for k in KNEES for d in (-3, -1.5, 0, 1.5, 3)]
    rib = [(w + G, UNDER + .14 + G), (3.36, UNDER + .14 + G), (3.36, -2.9), (5.35, -1.0), (5.35, -.65 - G), (f + G, -.65 - G), (f + G, -.85 - G), (w + G, -.85 - G)]
    inner = [(w + G, UNDER + .14 + G), (3.32, UNDER + .14 + G), (3.32, -2.88), (5.31, -.98), (5.31, -.65 - G), (f + G, -.65 - G), (f + G, -.85 - G), (w + G, -.85 - G)]
    for x in xs:
        for e in (-1, 1): yield 'rib', loft([[V((x + d, e * y, z)) for y, z in p] for d, p in ((-.08, inner), (-.045, rib), (.045, rib), (.08, inner))], 'steel')
    # the railing: posts on foot plates, two rails on their inner side and one that lies on their tops
    n = round((x1 - x0 - 1) / 3.4)
    for e in (-1, 1):
        for i in range(n + 1):
            x = x0 + .5 + (x1 - x0 - 1) * i / n
            z = .2 + G
            yield 'post foot', block(x - .11, x + .11, e * 5.5 - .09, e * 5.5 + .09, z, z + .02, 'rail', 0)
            yield 'post', block(x - .035, x + .035, e * 5.5 - .05, e * 5.5 + .05, z + .02 + G, 1.08, 'rail', 0)
        for y0, y1, z0, z1 in ((5.42, 5.58, 1.08 + G, 1.17), (5.5 - .05 - G - .06, 5.5 - .05 - G, .74, .81), (5.5 - .05 - G - .06, 5.5 - .05 - G, .44, .51)):
            yield 'rail', along(x0, x1, 400, [(e * y0, z0), (e * y1, z0), (e * y1, z1), (e * y0, z1)], 'rail')


# ---- a pair of legs -----------------------------------------------------------------------------------------------------------------------------------

class Legs:
    """Both legs of an end. A place is (q up the pair, y across, r square to both): the pair's own plane is r = 0."""
    def __init__(self, i):
        self.i, self.top = i, TOPS[i]
        self.F, K = V((X(FEET[i]), 0, self.top + 2.7)), V((X(KNEES[i]), 0, CUT))
        self.u = (K - self.F).normalized(); self.L = (K - self.F).length
        self.r = V((-self.u.z, 0, self.u.x)) * (1 if self.u.x > 0 else -1)      # up and away
    def at(self, q, y, r): return self.F + self.u * q + self.r * r + V((0, y, 0))
    def mix(self, a, b, q): return a + (b - a) * q / self.L
    def axis(self, q): return self.mix(7.6, 1.8, q)
    def half(self, q): return self.mix(1.15, 1.4, q)      # half the web's width across
    def deep(self, q): return self.mix(1.8, 2.75, q)     # half its depth
    def gap(self, q): return self.axis(q) - self.half(q) - 2 * G - .08            # from the middle to a gusset's face

    def section(self, q, e, lite):
        w, d, f = self.half(q), self.deep(q), self.half(q) + .22
        s = [(f, d), (-f, d), (-f, -d), (f, -d)] if lite else [(f, d), (-f, d), (-f, d - .3), (-w, d - .3), (-w, .3 - d), (-f, .3 - d), (-f, -d), (f, -d), (f, .3 - d), (w, .3 - d), (w, d - .3), (f, d - .3)]
        return [(e * self.axis(q) + y, r) for y, r in s]

    def leg(self, e, lite):
        a, b = self.section(0, e, lite), self.section(self.L, e, lite)
        lines = [(self.at(0, *p), self.at(self.L, *q)) for p, q in zip(a, b)]
        lines = [(p, p + (q - p) * ((CUT - p.z) / (q.z - p.z))) for p, q in lines]                                        # cut level under the box, square at the foot
        n = 2 if lite else 14
        return loft([[p.lerp(q, k / n) for p, q in lines] for k in range(n + 1)], 'leg', 0 if lite else .03)

    def shoe(self, e, lite):
        """Between a leg and its footing: a steel plate square to the leg, bolted down, and the block of concrete it pushes against."""
        w, d, y, back = self.half(0) + .22, self.deep(0), e * 7.6, 1 if self.u.x > 0 else -1
        ring = lambda q, m: [self.at(q, y + a * (w + m), b * (d + m)) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        yield 'foot plate', loft([ring(-G - .2, .45), ring(-G, .45)], 'leg', .03)
        head = ring(-2 * G - .2, .8)
        xs = [p.x for p in head]; x0, x1 = min(xs) - .35, max(xs) + .35
        if back > 0: x0 -= .6
        else: x1 += .6
        near = [x1 if (p.x > sum(xs) / 4) else x0 for p in head]
        yield 'shoe', loft([[V((x, y + a * (w + 1.15), self.top + G)) for x, a in zip(near, (1, -1, -1, 1))], head], 'concrete', 0 if lite else .08)
        if lite: return
        turn = Matrix((self.r.cross(self.u), self.r, self.u)).transposed()
        turn = turn if turn.determinant() > 0 else Matrix((self.u.cross(self.r), self.r, self.u)).transposed()
        for a, b in [(a, b) for a in (-1, 1) for b in (-.8, -.27, .27, .8)] + [(a, b) for a in (-.45, .45) for b in (-1, 1)]:
            p = self.at(G * .5, y + (a * (w + .24) if abs(a) == 1 else a * w), b * (d + .24) if abs(b) == 1 else b * d)
            yield 'bolt', hk.bolt(Matrix.Translation(p) @ turn.to_4x4(), .13, 'leg')

    def knee(self, lite):
        """Under the box: its sole plate, and on each leg a cap that takes the level cut."""
        ends = [self.at(0, *p).lerp(self.at(self.L, *q), 1) for p, q in zip(self.section(0, 1, True), self.section(self.L, 1, True))]
        xs = [self.at(0, *p) + (self.at(self.L, *q) - self.at(0, *p)) * ((CUT - self.at(0, *p).z) / (self.at(self.L, *q).z - self.at(0, *p).z)) for p, q in zip(self.section(0, 1, True), self.section(self.L, 1, True))]
        x0, x1, y0, y1 = min(p.x for p in xs), max(p.x for p in xs), min(p.y for p in xs), max(p.y for p in xs)
        z = UNDER - G
        yield 'sole plate', block(x0 - .7, x1 + .7, -3.45, 3.45, z - .25, z, 'steel', .03)
        z -= .25 + G
        for e in (-1, 1): yield 'leg cap', block(x0 - .4, x1 + .4, *sorted((e * max(.03, y0 - .06), e * 3.45)), z - .18, z, 'leg', .03)
        if not lite:
            for e in (-1, 1):
                for x in (x0 - .2, x1 + .2):
                    for y in (.55, 1.4, 2.25, 3.1): yield 'bolt', hk.bolt(Matrix.Translation((x, e * y, z - .18 - G * .5)) @ Matrix.Rotation(math.pi, 4, 'X'), .1, 'leg')

    def stiffeners(self, e):
        q = 4.0
        while q < self.L - 5:
            w, d, y = self.half(q), self.deep(q) - .3 - .06, e * self.axis(q)
            for side in (-1, 1):
                lean = [self.mix(e * 7.6, e * 1.8, q + t) - e * self.axis(q) + side * (self.half(q + t) - w) for t in (-.08, .08)]
                a, b = w + 2 * G, w + .19
                if side == -e and any(abs(q - t) < 3.0 for t in self.ties()): continue                                    # a gusset lies there
                yield 'stiffener', loft([[self.at(q + t, y + side * v + l, r) for v, r in ((a, d), (b, d - .05), (b, .05 - d), (a, -d))] for t, l in zip((-.08, .08), lean)], 'leg')
            q += 4.4

    def ties(self):
        """How far up each tie stands: the panels between them grow shorter as the legs come together."""
        out = [7.0]
        while self.gap(out[-1]) > 1.55: out.append(out[-1] + 3.0 * self.gap(out[-1]))
        return [q for q in out if q < self.L - 7 and self.gap(q) > .9]

    def bracing(self, lite):
        ties = self.ties()
        place = lambda y, q, r: self.at(q, y, r)
        thick = lambda q: max(.3, .62 * self.gap(q) / 6)
        for k, q in enumerate(ties):
            h, deep = thick(q), min(.75, .5 + self.gap(q) * .05)
            a, b = q - h - (.5 if k == 0 else min(2.6, 2.2 * h + 1.1)), q + h + (.5 if k == len(ties) - 1 else min(2.6, 2.2 * h + 1.1))
            if not lite:
                for e in (-1, 1):                                                                                          # the gusset: a plate on the leg's inner side, between its flanges
                    web = lambda v, off: e * (self.axis(v) - self.half(v) - off)
                    yield 'gusset', slab([(web(a, G), a), (web(b, G), b), (web(b, G + .08), b), (web(a, G + .08), a)], place, -1.2, 1.2, 'leg', .015)
            out = 0 if not lite else -.08
            y = lambda v: self.gap(v) - out
            yield 'tie', slab([(-y(q - h), q - h), (y(q - h), q - h), (y(q + h), q + h), (-y(q + h), q + h)], place, -deep, deep, 'leg', 0 if lite else .04)
            if k == 0: continue
            # the cross between this tie and the one below: four half bars that end on a plate box in the middle
            p, hp = ties[k - 1], thick(ties[k - 1])
            w = .62 * min(h, hp)
            lo, hi = p + hp + w * 1.5 + .25, q - h - w * 1.5 - .25
            y0, y1 = self.gap(lo), self.gap(hi)
            d = V((y0 + y1, hi - lo)).normalized()                                                                         # from the lower left up to the right
            mid = lo + (hi - lo) * y0 / (y0 + y1)
            R = max(1.25 * w, 1.15 * w * max(d.x / d.y, d.y / d.x))
            if lite:
                for e in (-1, 1): yield 'cross', self.bar(e, d, mid, w, 0, place, .3)
                continue
            for e in (-1, 1):
                for end in (-1, 1): yield 'cross', self.bar(e, d, mid, w, R + G, place, .36, end)
            yield 'middle plate', slab([(R / d.x, mid), (0, mid + R / d.y), (-R / d.x, mid), (0, mid - R / d.y)], place, -.44, .44, 'leg', .03)

    def bar(self, e, d, mid, w, start, place, deep, end=0):
        """A slanting bar through (0, mid): from `start` off the middle to the gusset, its end cut to lie against it. end 1 upward, -1 down, 0 both."""
        dx, dy = e * d.x, d.y
        def reach(side, way):      # along the bar's edge at `side` to where it meets the gusset's face
            ox, oq = -dy * side * w, mid + dx * side * w
            s = 1 if way * dx > 0 else -1
            g0, g1 = self.gap(0), self.gap(1) - self.gap(0)
            t = (g0 + g1 * oq - s * ox) / (way * (s * dx) - g1 * way * dy)
            return (ox + dx * way * t, oq + dy * way * t)
        near = lambda side, way: (-dy * side * w + dx * way * start, mid + dx * side * w + dy * way * start)
        poly = [reach(-1, 1), reach(1, 1), reach(1, -1), reach(-1, -1)] if not end else [near(-1, end), near(1, end), reach(1, end), reach(-1, end)]
        return slab(poly, place, -deep, deep, 'leg', .03 if end else 0)


# ---- what stands: footings, towers, columns, the ends ---------------------------------------------------------------------------------------------------

def bearing(x, y, lite):
    """On a cap, under the box: a plinth, a round pot, a plate."""
    z = CAP + G
    yield 'plinth', block(x - .95, x + .95, y - .85, y + .85, z, z + .3, 'concrete', 0 if lite else .04)
    z += .3 + G
    yield 'bearing', hk.lathe([(0, z), (.62, z), (.62, z + .2), (.52, z + .22), (.52, z + .35), (0, z + .35)], 8 if lite else 20, 'steel', Matrix.Translation((x, y, 0)))
    z += .35 + G
    yield 'bearing plate', block(x - .8, x + .8, y - .75, y + .75, z, z + .12, 'steel', 0 if lite else .02)


def tower(i, lite):
    x, top = X(PIERS[i]), TOPS[i]
    foot, head = top + G, CAP - 1.8 - G
    def ring(z, back=0.0):
        k = (z - foot) / (head - foot); w, d = 5.7 - 1.2 * k - back, 4.4 - .9 * k - back
        if lite: return [V((x + a * d, b * w, z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        c, s, out = 2.1 - back, .5, []                                                                                      # four strong corners, the walls between them set back
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            at = [(a * d, b * (w - c)), (a * d, b * (w - .07)), (a * (d - .07), b * w), (a * (d - c), b * w)]
            deep = [(a * (d - s), b * (w - c)), (a * (d - c), b * (w - s))]
            run = [deep[0], *at, deep[1]]
            out += [V((x + p, q, z)) for p, q in (run if a * b > 0 else run[::-1])]
        return out
    rings = [ring(foot)]
    if not lite:
        n = 6
        for j in range(1, n):
            z = foot + (head - foot) * j / n
            rings += [ring(z - .06), ring(z - .02, .07), ring(z + .02, .07), ring(z + .06)]                               # where one pour ended and the next began
    rings.append(ring(head))
    yield 'tower', loft(rings, 'concrete')
    a, b, w0, d0 = CAP - 1.8, CAP, 4.5, 3.5
    rect = lambda z, m: [V((x + p * (d0 + m), q * (w0 + m), z)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    yield 'tower head', loft([rect(a, 0), rect(a + .25, .05), rect(a + 1.0, .7), rect(b, .7)], 'concrete', 0 if lite else .06)
    for e in (-1, 1): yield from bearing(x, e * 2.2, lite)


def footing(i, lite):
    a, b, top = X(48 if i == 0 else 325.5), X(71.5 if i == 0 else 349), TOPS[i]
    s = SEAT / 2
    yield 'FOOTING', loft([[V((x, y, z)) for x, y in ((a - o, -11.5 - o), (b + o, -11.5 - o), (b + o, 11.5 + o), (a - o, 11.5 + o))] for o, z in ((STEP, top - SEAT), (STEP, top - s - .12), (STEP - .12, top - s), (0, top - s + .001), (0, top - .12), (-.12, top))], 'concrete')


def columns(lite):
    x = X(COLUMN)
    z0, z1 = COLUMN_TOP, CAP - 1.7
    yield 'FOOTING', block(x - 2.6, x + 2.6, -5.6, 5.6, z0 - 2.8, z0, 'concrete', 0 if lite else .1)
    for e in (-1, 1):
        yield 'column', hk.lathe([(0, z0 + G), (1.5, z0 + G), (1.5, z0 + 1.2), (1.45, z0 + 1.25), (1.33, z1 - G), (0, z1 - G)], 8 if lite else 32, 'concrete', Matrix.Translation((x, e * 2.9, 0)), step=None if lite else 9)
    yield 'column head', loft([[V((x + d, y, z)) for y, z in ((-3.6, z1), (3.6, z1), (4.7, z1 + .8), (4.7, CAP), (-4.7, CAP), (-4.7, z1 + .8))] for d in (-1.65, 1.65)], 'concrete', 0 if lite else .06)
    for e in (-1, 1): yield from bearing(x, e * 2.2, lite)


def end(i, lite):
    """The deck's end on its seat: a shelf with two bearings, a wall behind it up to the road, a cheek on either side. Plain: how the road goes on into the rock is not said here."""
    k = 1 if i == 0 else -1
    x = lambda s: X(ENDS[i]) + k * s
    yield 'FOOTING', block(*sorted((x(-3), x(2.6))), -7.4, 7.4, CAP - 5, CAP, 'concrete', 0 if lite else .06)
    yield 'end wall', block(*sorted((x(-3), x(-.05))), -7.4, 7.4, CAP + G, -.02, 'concrete', 0 if lite else .06)
    for e in (-1, 1):
        yield 'cheek', block(*sorted((x(-.05 + G), x(2.6))), *sorted((e * 5.95, e * 7.4)), CAP + G, .7, 'concrete', 0 if lite else .06)
        yield from bearing(x(1.3), e * 2.2, lite)


def parts(lite=False):
    yield from deck(lite)
    for i in (0, 1):
        legs = Legs(i)
        for e in (-1, 1):
            yield 'leg', legs.leg(e, lite)
            yield from legs.shoe(e, lite)
            if not lite: yield from legs.stiffeners(e)
        yield from legs.knee(lite)
        yield from legs.bracing(lite)
        yield from tower(i, lite)
        yield from footing(i, lite)
        yield from end(i, lite)
    yield from columns(lite)


def fits(named):
    """Every pair of parts: none runs through another, none lies inside another; and from the footings up each one touches one that stands. What is wrong, by name and place."""
    things = []
    for name, ob in named:
        vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
        lo, hi = V([min(v[k] for v in vs) for k in range(3)]), V([max(v[k] for v in vs) for k in range(3)])
        things.append((name, vs, BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in ob.data.polygons]), lo, hi, [tuple(p.vertices) for p in ob.data.polygons]))
    order = sorted(range(len(things)), key=lambda i: things[i][3].x)
    bad, touch, near, open_ = [], {i: set() for i in order}, 3 * G, []
    def inside(p, tree):
        n, o, d = 0, V(p), V((.577, .211, .789)).normalized()
        while True:
            hit = tree.ray_cast(o, d)
            if hit[0] is None: return n % 2 == 1
            n += 1; o = hit[0] + d * 5e-4
    def beside(A, B):      # two bars that lie across each other touch with no corner of either near: moved a hair toward it, one runs into the other
        f = [tuple(p) for p in A[5]]
        return any(BVHTree.FromPolygons([v + V([near * way if k == a else 0 for k in range(3)]) for v in A[1]], f).overlap(B[2]) for a in range(3) for way in (-1, 1))
    for i in order:
        open_ = [j for j in open_ if things[j][4].x > things[i][3].x - near]
        for j in open_:
            A, B = things[i], things[j]
            if any(A[3][k] > B[4][k] + near or B[3][k] > A[4][k] + near for k in (1, 2)): continue
            if A[2].overlap(B[2]): bad.append(f'{A[0]} runs through {B[0]} by {tuple(round(v, 1) for v in (A[3] + A[4]) / 2)}'); touch[i].add(j); touch[j].add(i); continue
            holds = lambda a, b: all(a[3][k] < b[3][k] and b[4][k] < a[4][k] for k in range(3))
            if holds(B, A) and inside(A[1][0], B[2]) or holds(A, B) and inside(B[1][0], A[2]): bad.append(f'{A[0]} lies inside {B[0]} by {tuple(round(v, 1) for v in (A[3] + A[4]) / 2)}')
            if any(B[2].find_nearest(v, near)[0] is not None for v in A[1]) or any(A[2].find_nearest(v, near)[0] is not None for v in B[1]) or beside(A, B): touch[i].add(j); touch[j].add(i)
        open_.append(i)
    todo = [i for i in order if things[i][0] == 'FOOTING']; stands = set(todo)
    while todo:
        for j in touch[todo.pop()] - stands: stands.add(j); todo.append(j)
    return bad, [f'{things[i][0]} touches nothing that stands, by {tuple(round(v, 1) for v in (things[i][3] + things[i][4]) / 2)}' for i in order if i not in stands], len(things)


def main():
    out = hk.args()[0]
    hk.reset()
    near = list(parts())
    bad, loose, n = fits(near)
    count = {}
    for name, ob in near: count.setdefault(name, [0, 0]); count[name][0] += 1; count[name][1] += hk.triangles(ob)
    print('NOTCH parts', n, {k: tuple(v) for k, v in count.items()})
    print('NOTCH run through', len(bad), 'loose', len(loose))
    kinds = {}
    for line in bad + loose: kinds.setdefault(line.split(' by ')[0], []).append(line.split(' by ')[1])
    for k, where in kinds.items(): print('NOTCH ', k, len(where), 'times, first by', where[0])
    if (bad or loose) and 'anyway' not in hk.args(): raise SystemExit('notch: not written, the parts do not fit')
    ob = hk.join('notch', [o for _, o in near]); hk.uv_box(ob); hk.shade(ob, 40)
    far = hk.join('notch_far', [o for _, o in parts(True)]); hk.uv_box(far); hk.shade(far, 40)
    stains = [dict(at=(X(k), e * 3.3, UNDER - .6), width=1.6, length=26, dir=tuple(-Legs(i).u), strength=.8) for i, k in enumerate(KNEES) for e in (-1, 1)]
    stains += [dict(at=(X(p) + d, e * 4.6, CAP - 1.8), width=1.2, length=16, strength=.6) for p in PIERS for d in (-2, 1.5) for e in (-1, 1)]
    if 'quick' not in hk.args():
        hk.bake_masks(ob, ground=False, stains=stains, reach=3.0, rays=24)
        hk.bake_masks(far, ground=False, stains=stains, reach=3.0, rays=24)
    hk.export_glb([ob, far], os.path.join(out, 'notch.glb'))


if __name__ == '__main__': main()
