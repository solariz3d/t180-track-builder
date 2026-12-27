# tools/blender/rim_bridges/gap.py: THE BRIDGE OVER THE GAP. A steel arch from wall to wall a little under the rims: two trusses side by side, wider apart at their feet, the deck on top.
# Drawn from photographs of the Navajo Bridge (Marble Canyon, 1995).
#   blender -b --factory-startup -P tools/blender/rim_bridges/gap.py -- app/home/world/assets/rim_bridges [quick] [anyway] [parts=<file.glb>]
# Writes gap.glb: `gap` and `gap_far`. What the file carries is told in hubkit.py. parts= writes the near one with every part an object of its own name, for a check of its joints.
# THE FRAME: x along the bridge from its middle (s = x + 110 m along the crossing, areas/rim_bridges/way.js), y to its left, z = 0 the top of the tar at the middle. The tar itself is not in the file.
# WHERE PARTS MEET is listed in joints.md. Every part is a closed body of its own and ends G before the next; the file is not written if one runs through another, if one touches nothing that
# stands, or if two touch that the list does not name.
# THE SLOPE: the whole of the steel is drawn level and then sheared (sloped), which can make no two parts meet; the concrete is drawn plumb where the sloped steel comes down.
import math, os, sys
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import convex_hull_2d, delaunay_2d_cdt
import hubkit as hk
from notch import G, V, loft, slab, block, along, mirrored, fits

FALL = 5 / 224.27                               # how much the deck falls for a metre toward +x
HALF, PANELS, STEP = 104, 20, 10.4              # the arch's half span, its panels and their length
TOP, CROWN, DROP = 3.3, 7.0, 34                 # under the tar: the upper chord's axis, the arch's at its crown, and how much lower its feet are
OUT, LEAN = 4.7, .105                           # a truss from the middle at its upper chord; how far it leans out for a metre down
KERB = 4.68 + .05                               # half the tar (w in areas/rim_bridges/way.js) and a joint: where the slab's kerb stands
DECK, EDGE = (-119, 116), 5.7                   # the deck's two ends; the slab's half width
HOLES = .9                                      # m from one hole in a bar's web to the next (areas/rim_bridges/index.js cuts them, and has the same number)
W = .8                                          # how wide across every bar of a truss is, chords and all: so one plate on either side takes them all
PLATE, PAD = .045, .03                          # a knot's plate; a plate on its inner side for what goes across
FACE = W / 2 + G + PLATE + G                    # from a truss's own plane to beside its inner plate
PADDED = FACE + PAD + G                         # and to beside the pad on that
STRINGER = (-.65 - G, -1.85)                    # the long beams' top and bottom
BEAM = (-1.85 - G, -2.72)                       # the cross beams'
SHELF = -2.22                                   # how far under the tar the deck's ends rest
BOLT = .16                                      # m from one bolt to the next, both ways (index.js draws them on the faces called `bolts`, and has the same number)
WEB_UV = 'web_uv'                               # where a bar's web and a plate's bolts keep their uv until the whole has its own
COS, SIN = 1 / math.hypot(1, LEAN), LEAN / math.hypot(1, LEAN)
KNOTS = range(PANELS + 1)
X = lambda i: -HALF + STEP * i
cross2 = lambda a, b: a[0] * b[1] - a[1] * b[0]
sloped = lambda p: V((p[0], p[1], p[2] - FALL * p[0]))


# ---- a truss, in its own plane: x along, q up along its lean; n square to it, outward ------------------------------------------------------------------------

def world(e, p, n): return V((p[0], e * (OUT - TOP * LEAN - p[1] * SIN + n * COS), p[1] * COS + n * SIN))
def inner(z, m):
    """How far from the bridge's middle a truss's inner side is, m in from its plane, at the height z."""
    return OUT - TOP * LEAN - LEAN * (z + m * SIN) - m * COS


def deep(i): return CROWN + DROP * ((X(i) / HALF) ** 2)
def under(x, d): return Vector((x, -d / COS))
T = [under(X(i), TOP) for i in KNOTS]
A = [under(X(i), deep(i)) for i in KNOTS]
th = .475                                                                    # half the upper chord's depth
ah = [.6 + .25 * abs(X(i)) / HALF for i in KNOTS]                            # half the arch's
C0 = [(A[1] - A[0]).normalized(), (A[-2] - A[-1]).normalized()]              # the way the arch leaves each foot
BACK = 1.0                                                                   # how far it goes on behind the foot's knot


def arch_lines():
    """The arch's upper and lower edge, from behind the one foot to behind the other."""
    mids = [A[0] - C0[0] * BACK, *A, A[-1] - C0[1] * BACK]
    h = [ah[0], *ah, ah[-1]]
    edges = []
    for side in (1, -1):
        line = []
        for k, p in enumerate(mids):
            a = (p - mids[k - 1]).normalized() if k else (mids[1] - p).normalized()
            b = (mids[k + 1] - p).normalized() if k + 1 < len(mids) else a
            m = (Vector((-a.y, a.x)) + Vector((-b.y, b.x))).normalized()
            line.append(p + m * side * h[k] / m.dot(Vector((-a.y, a.x))))
        edges.append(line)
    return edges


UPPER, LOWER = arch_lines()


class Side:
    """The half of the plane a bar has to stay in: beyond the line through p, on the side its normal looks to."""
    def __init__(self, p, normal): self.p, self.n = p, normal.normalized()
    def least(self, k, d, a):
        """How far from k along d a bar's edge, a to the left of its middle, begins to be clear."""
        way = d.dot(self.n)
        return (G - (k + Vector((-d.y, d.x)) * a - self.p).dot(self.n)) / way if way > 1e-6 else -1e9


def over_arch(i):
    """What a bar that comes down on the arch at a knot has to stay clear of."""
    u, out = UPPER, []
    for a, b in ((u[i], u[i + 1]), (u[i + 1], u[i + 2])):
        d = b - a
        out.append(Side(u[i + 1], Vector((-d.y, d.x))))
    return out


class Bar:
    """A bar of a truss from knot a to knot b, w half its width in the truss's plane; ends: the Sides that cut each of them."""
    def __init__(self, name, a, b, w, at_a, at_b):
        self.name, self.a, self.b, self.w, self.d, self.ends = name, a, b, w, (b - a).normalized(), (at_a, at_b)
        self.left = Vector((-self.d.y, self.d.x))

    def cut(self, end, a=0):
        k, d, a = (self.a, self.d, a) if end == 0 else (self.b, -self.d, -a)
        return max(s.least(k, d, a) for s in self.ends[end])

    def edge(self, side):                                                   # its side as others see it
        return Side(self.a + self.left * side * self.w, self.left * side)

    def toward(self, p): return self.edge(1 if (p - self.a).dot(self.left) > 0 else -1)

    def at(self, end, t, a):
        return (self.a + self.d * t if end == 0 else self.b - self.d * t) + self.left * a

    def tip(self, end, more):
        """Where a plate reaches along it, both edges."""
        t = max(self.cut(end, a) for a in (-self.w, 0, self.w)) + more
        return [self.at(end, t, a) for a in (self.w - .04, .04 - self.w)]

    def body(self, e, lite):
        w, h, f, t = self.w, W / 2, .06, .03                                # two flanges that lie against the plates, the web between them
        s = [(w, h), (-w, h), (-w, -h), (w, -h)] if lite else [(w, h), (-w, h), (-w, h - f), (-t, h - f), (-t, f - h), (-w, f - h), (-w, -h), (w, -h), (w, f - h), (t, f - h), (t, h - f), (w, h - f)]
        ob = loft([[world(e, self.at(end, self.cut(end, a), a), n) for a, n in s] for end in (0, 1)], 'truss')
        if not lite: self.web(ob, s)
        return ob

    def web(self, ob, s):
        """The web's two sides as a surface of their own, its uv across it and along the bar: a whole number of holes, so that the bar's ends come half way between two."""
        t0, t1 = self.cut(0), (self.b - self.a).length - self.cut(1)
        long = t1 - t0; k = max(1, round(long / HOLES))
        me = ob.data; me.materials.append(hk.material('web'))
        uv = me.attributes.new(WEB_UV, 'FLOAT2', 'CORNER').data
        for i in (3, 9):                                                    # the sides of the outline that are the web's
            f = me.polygons[i]; f.material_index = 1
            for c in f.loop_indices:
                v = me.loops[c].vertex_index; a, n = s[v % len(s)]
                t = self.cut(0, a) if v < len(s) else (self.b - self.a).length - self.cut(1, a)
                uv[c].vector = (n, ((t - t0) * k / long - .5) * HOLES)


def strut_from(d0, k):
    """A long strut from the end post, d0 under the tar, to the arch's knot k: the bars it passes, in their order."""
    return under(X(0), d0), A[k]


STRUTS = [strut_from(15.8, 4), strut_from(28.3, 2)]
meet = lambda a, d, b, u: a + d * (cross2(b - a, u) / cross2(d, u))


def flip(p): return Vector((-p.x, p.y))


def truss():
    """The bars of one truss, and its knots: [(where, [(bar, end)], what kind)]. Both halves are alike; the left one is worked out and turned over."""
    halves = []
    half = PANELS // 2
    posts = [Bar('post', A[i], T[i], .42 if i == 0 else .3, over_arch(i), [Side(T[i] - Vector((0, th)), Vector((0, -1)))]) for i in range(half + 1)]
    diagonals = []
    for i in range(half):
        a, b = T[i], A[i + 1]
        diagonals.append(Bar('diagonal', a, b, .3, [Side(T[i] - Vector((0, th)), Vector((0, -1))), posts[i].toward(b)], [*over_arch(i + 1), posts[i + 1].toward(a)]))
    struts, passes = [], []
    for n, (a, b) in enumerate(STRUTS):
        k = (4, 2)[n]
        d = (b - a).normalized()
        met = [(posts[0], a)] + sorted([(q, meet(a, d, q.a, q.d)) for q in [*posts[1:k], *diagonals[:k - 1]]], key=lambda m: m[1].x)
        cuts = [(q, p) for q, p in met]
        for (q, p), nxt in zip(cuts, [*cuts[1:], None]):
            if nxt: struts.append(Bar('strut', p, nxt[1], .2, [q.toward(nxt[1])], [nxt[0].toward(p)]))
            else: struts.append(Bar('strut', p, b, .2, [q.toward(b)], [*over_arch(k), diagonals[k - 1].toward(p), posts[k].toward(p)]))
        for j, (q, p) in enumerate(cuts): passes.append((p, q, struts[-len(cuts) + j - 1] if j else None, struts[-len(cuts) + j], n))
    return posts, diagonals, struts, passes


POSTS, DIAGONALS, STRUTBARS, PASSES = truss()


def hull(points):
    """The outline round some points, left turning."""
    return [points[i] for i in convex_hull_2d(points)]


def plate(name, e, outline, sx, n0, n1, mat='truss', bevel=0):
    return name, slab([(sx * p[0], p[1]) for p in outline], lambda a, b, t: world(e, (a, b), t), n0, n1, mat, bevel)


class Patch:
    """A field of bolts on a plate, from p along d and as wide to either side: long by wide of them, BOLT apart."""
    def __init__(self, p, d, long, wide): self.p, self.d, self.long, self.wide, self.left = p, d, long, wide, Vector((-d.y, d.x))
    def ring(self, more=0):
        a, t = self.wide * BOLT / 2 + more, self.long * BOLT + more
        return [self.p + self.d * x + self.left * y for x, y in ((-more, -a), (t, -a), (t, a), (-more, a))]
    def uv(self, q): return (q - self.p).dot(self.left) + self.wide * BOLT / 2, (q - self.p).dot(self.d)
    def has(self, q): u, v = self.uv(q); return 0 < u < self.wide * BOLT and 0 < v < self.long * BOLT


def studs(bar, end, long=5):
    """The field where a plate holds a bar's end, along the bar."""
    t = max(bar.cut(end, a) for a in (-bar.w, 0, bar.w)) + .05
    return Patch(bar.at(end, t, 0), bar.d if end == 0 else -bar.d, long, int((2 * bar.w - .08) / BOLT))


def apart(a, b):
    """Is there a line between two fields?"""
    return any(min(q.dot(n) for q in a) > max(q.dot(n) for q in b) or min(q.dot(n) for q in b) > max(q.dot(n) for q in a) for ring in (a, b) for n in [(ring[1] - ring[0]).normalized(), (ring[2] - ring[1]).normalized()])


def fitted(outline, fields):
    """Every field made as short, then as narrow, as it must be to lie on the plate and clear of those before it."""
    inside = lambda q: all(cross2((b - a).normalized(), q - a) > .012 for a, b in zip(outline, [*outline[1:], outline[0]]))
    out = []
    for f in fields:
        sizes = [(l, w) for w in range(f.wide, 1, -1) for l in range(f.long, 1, -1)]
        for l, w in sorted(sizes, key=lambda s: -s[0] * s[1]):
            g = Patch(f.p, f.d, l, w)
            if all(inside(q) for q in g.ring()) and all(apart(g.ring(.01), h.ring(.01)) for h in out): out.append(g); break
    return out


def bolted(name, e, outline, sx, side, fields):
    """A plate on one side of a truss, the fields of bolts cut into the face that looks away from it as a surface of their own."""
    near, far = side * (W / 2 + G), side * (W / 2 + G + PLATE)
    k, edges, at = len(outline), [(i, (i + 1) % len(outline)) for i in range(len(outline))], list(outline)
    for f in fields: n = len(at); at += f.ring(); edges += [(n + i, n + (i + 1) % 4) for i in range(4)]
    flat, _, tris, *_ = delaunay_2d_cdt(at, edges, [], 0, 1e-5)
    if len(flat) != len(at) or any((p - q).length > 1e-4 for p, q in zip(flat, at)): raise SystemExit('gap: a field of bolts runs over the edge of its plate')
    vs = [world(e, (sx * p.x, p.y), far) for p in flat] + [world(e, (sx * p.x, p.y), near) for p in outline]
    m = len(flat); fs = [list(t) for t in tris] + [[m + i for i in range(k)]] + [[a, b, m + b, m + a] for a, b in edges[:k]]
    ob = hk.mesh(vs, fs, 'truss'); me = ob.data
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); hk.uv_box(ob)
    me.materials.append(hk.material('bolts')); uv = me.attributes.new(WEB_UV, 'FLOAT2', 'CORNER').data
    for f in me.polygons:
        if any(v >= m for v in f.vertices): continue
        mid = sum((flat[v] for v in f.vertices), Vector((0, 0))) / len(f.vertices); own = next((q for q in fields if q.has(mid)), None)
        if own:
            f.material_index = 1
            for c in f.loop_indices: uv[c].vector = own.uv(flat[me.loops[c].vertex_index])
    return name, ob


def gussets(sx):
    """The outlines of a half truss's knot plates: [(outline, kind, its fields of bolts)]. sx -1: the other half (the crown's belong to the first)."""
    half, right = PANELS // 2, Vector((1, 0))
    turned = lambda fields: [Patch(flip(f.p), flip(f.d), f.long, f.wide) for f in fields]
    for i in range(half + 1):
        bars = [(POSTS[i], 1)] + ([(DIAGONALS[i], 0)] if i < half else [])
        pts, fields = [p for b, end in bars for p in b.tip(end, .9)], [studs(b, end) for b, end in bars]
        c = 1.0 if i < half else .8
        pts += [T[i] + Vector((x, y)) for x in (-c if i else -.75, c) for y in (th - .05, .05 - th)]
        reach = -.88 if i else -.62
        fields = [Patch(T[i] + right * reach, right, int((.88 - reach) / BOLT), 5)] + fields
        if i == half: pts += [flip(p) for p in pts]
        if i < half or sx > 0: yield hull(pts), 'upper', fields
        bars = [(POSTS[i], 0)] + ([(DIAGONALS[i - 1], 1)] if i else []) + [(s, 1) for s in STRUTBARS if (s.b - A[i]).length < 1e-6]
        pts, fields = [p for b, end in bars for p in b.tip(end, .9)], [studs(b, end) for b, end in bars]
        def on(line, k, way):                                               # a place on the arch's edge, some way from the knot, a little in from it
            p, q = line[k], line[k + way]
            inn = (LOWER[k] + UPPER[k]) / 2 - p
            return p + (q - p).normalized() * (2.3 if i == half else 1.45) + inn.normalized() * .05
        k = i + 1
        pts += [on(line, k, 1) for line in (UPPER, LOWER)]
        if i: pts += [on(line, k, -1) for line in (UPPER, LOWER)]
        else: pts += [foot(s, h) for s, h in ((BACK, .78), (BACK, -.78), (1.9, .56), (1.9, -.56))]
        first, wide = (.5 if i == half else .1), int((2 * ah[i] - .14) / BOLT)
        along_arch = [Patch(A[i] + d * first, d, 11 if i == half else 8, wide) for way in ((1, -1) if i else (1,)) if 0 <= i + way < len(A) for d in [(A[i + way] - A[i]).normalized()]]
        if not i: along_arch.append(Patch(foot(.05, 0), -C0[0], 11, 6))
        if i == half: pts += [flip(p) for p in pts]; fields += turned(fields[1:])
        if i < half or sx > 0: yield hull(pts), 'crown' if i == half else 'arch', along_arch + fields


def foot(s, h):
    """A place at the first foot: s back from its knot along the arch, h square to it, upward."""
    c = C0[0]
    return A[0] - c * s + Vector((-c.y, c.x)) * h


def chords(e, lite):
    k = .04
    ring = lambda up, down: [(up, W / 2 - k), (up, k - W / 2), (up - k, -W / 2), (down + k, -W / 2), (down, k - W / 2), (down, W / 2 - k), (down + k, W / 2), (up - k, W / 2)] if not lite else [(up, W / 2), (up, -W / 2), (down, -W / 2), (down, W / 2)]
    yield 'upper chord', loft([[world(e, (x, T[0].y + h), n) for h, n in ring(th, -th)] for x in (-HALF - .8, HALF + .8)], 'truss')
    rings = []
    for j, (u, l) in enumerate(zip(UPPER, LOWER)):
        if lite and 1 < j < len(UPPER) - 2 and j % 2 == 0: continue
        tall = (u - l).length
        rings.append([world(e, l.lerp(u, h / tall), n) for h, n in ring(tall, 0)])
    yield 'arch', loft(rings, 'truss')


def shoes(e, sx, lite):
    """The arch's foot: two shoes with a pin between them, on a plate square to the push."""
    P, r = 2.5, .34
    place = lambda s, h, n: world(e, (lambda p: (sx * p.x, p.y))(foot(s, h)), n)
    arc = [(math.cos(a) * (r + G), math.sin(a) * (r + G)) for a in (math.radians(80 - 160 * k / 16) for k in range(17))]
    if lite:
        yield 'upper shoe', slab([(BACK + G, -.8), (BACK + G, .8), (3.8, .7), (3.8, -.7)], place, -W / 2, W / 2, 'truss')
        return
    yield 'upper shoe', slab([(BACK + G, -.8), (BACK + G, .8), (1.9, .6), (P - .06, .58), *[(P - c, s) for c, s in arc], (P - .06, -.58), (1.9, -.6)], place, -W / 2, W / 2, 'truss')
    yield 'lower shoe', slab([(3.8, 1.05), (3.8, -1.05), (3.6, -1.05), (P + .6, -.62), (P + .06, -.58), *[(P + c, -s) for c, s in arc], (P + .06, .58), (P + .6, .62), (3.6, 1.05)], place, -W / 2, W / 2, 'truss')
    circle = lambda R: [(P + R * math.cos(math.tau * k / 16), R * math.sin(math.tau * k / 16)) for k in range(16)]
    yield 'pin', slab(circle(r), place, -W / 2, W / 2, 'truss')
    for side in (-1, 1): yield 'pin cap', slab(circle(.47), place, *sorted((side * (W / 2 + G), side * (W / 2 + .07))), 'truss')
    yield 'foot plate', slab([(3.8 + G, 1.45), (3.95, 1.45), (3.95, -1.45), (3.8 + G, -1.45)], place, -1.15, 1.15, 'truss')
    for h in (-1.25, 0, 1.25):                                              # the bolts that hold it down, beside the shoe
        for n in (-.85, .85):
            o = place(3.8, h, n)
            up = (place(3.7, h, n) - o).normalized(); a = (place(3.8, h + .1, n) - o).normalized()
            yield 'bolt', hk.bolt(Matrix.Translation(o) @ Matrix((a, up.cross(a), up)).transposed().to_4x4(), .13, 'truss')


# ---- between the trusses --------------------------------------------------------------------------------------------------------------------------------------

def crossing(name, gap, lo, hi, w, thick, place, lite):
    """A cross between two sides that stand gap(q) from the middle: four half bars that end on a plate in the middle, the outer ends cut along the sides. place(y, q, r)."""
    g1 = (gap(hi) - gap(lo)) / (hi - lo); g0 = gap(lo) - g1 * lo
    y0, y1 = gap(lo), gap(hi)
    d = V((y0 + y1, hi - lo)).normalized()
    mid = lo + (hi - lo) * y0 / (y0 + y1)
    R = max(1.6 * w, 1.15 * w * max(d.x / d.y, d.y / d.x))
    for e in (-1, 1):
        dx, dy = e * d.x, d.y
        def reach(side, way):
            ox, oq = -dy * side * w, mid + dx * side * w
            s = 1 if way * dx > 0 else -1
            t = (g0 + g1 * oq - s * ox) / (way * (s * dx) - g1 * way * dy)
            return ox + dx * way * t, oq + dy * way * t
        near = lambda side, way: (-dy * side * w + dx * way * (R + G), mid + dx * side * w + dy * way * (R + G))
        if lite: yield name, slab([reach(-1, 1), reach(1, 1), reach(1, -1), reach(-1, -1)], place, *((G, thick) if e > 0 else (-thick, -G)), 'truss')
        else:
            for way in (-1, 1): yield name, slab([near(-1, way), near(1, way), reach(1, way), reach(-1, way)], place, -thick, thick, 'truss')
    # the plate: its four sides square to the four bars, its corners cut
    if not lite:
        out = []
        for a, b in ((V((d.x, d.y)), V((-d.x, d.y))), (V((-d.x, d.y)), V((-d.x, -d.y))), (V((-d.x, -d.y)), V((d.x, -d.y))), (V((d.x, -d.y)), V((d.x, d.y)))):
            for u, s in ((a, 1), (b, -1)): out.append((u.x * R - s * u.y * w * 1.05, mid + u.y * R + s * u.x * w * 1.05))
        yield 'middle plate', slab([tuple(p) for p in hull([Vector(p) for p in out])], place, -thick - .02, thick + .02, 'truss')


def frame(i, lite):
    """What stands across the bridge at a post: a tie at the arch and at each strut that passes, a cross in each storey."""
    x, j = X(i), min(i, PANELS - i)
    gap = (lambda z: inner(z, PADDED)) if not lite else (lambda z: inner(z, W / 2 + G))
    place = lambda y, z, r: V((x + r, y, z))
    ties = [A[j].y * COS] + sorted(p.y * COS for p, q, *_ in PASSES if q is POSTS[j])
    top = T[j].y * COS
    for k, z in enumerate(ties):
        h, f = .3, .05
        if lite: yield 'tie', slab([(-gap(z - h), z - h), (gap(z - h), z - h), (gap(z + h), z + h), (-gap(z + h), z + h)], place, -.2, .2, 'truss')
        else:
            s = [(-h, .2), (f - h, .2), (f - h, .03), (h - f, .03), (h - f, .2), (h, .2), (h, -.2), (h - f, -.2), (h - f, -.03), (f - h, -.03), (f - h, -.2), (-h, -.2)]
            yield 'tie', loft([[V((x + r, side * gap(z + v), z + v)) for v, r in s] for side in (-1, 1)], 'truss')
        up = ties[k + 1] - h if k + 1 < len(ties) else top - .5
        yield from crossing('cross', gap, z + h + .4, up - .4, .15, .13, place, lite)
    if lite: return
    for k, z in enumerate([*ties, top]):                                    # the pads they end on
        short = 1.05 if j > 7 else 1.25
        a, b = (z - (1.25 if k else .4), z + short) if k < len(ties) else (z - .5 - short, z - .3)
        for e in (-1, 1): yield plate('sway pad', e, [(x - .24, a / COS), (x + .24, a / COS), (x + .24, b / COS), (x - .24, b / COS)], 1, -FACE - PAD, -FACE)


def laterals(i, lite):
    """The cross that lies between the two arches in a panel."""
    a, b = (V((p.x, 0, p.y * COS)) for p in (A[i], A[i + 1]))
    u = (b - a).normalized(); r = V((-u.z, 0, u.x)); L = (b - a).length
    m = FACE if not lite else W / 2 + G
    gap = lambda q: inner(a.z + u.z * q, m)
    def place(y, q, t):
        p = a + u * q + r * t
        return V((p.x, y * inner(p.z, m) / gap(q), p.z))
    yield from crossing('lateral', gap, .75, L - .75, .16, .13, place, lite)


# ---- the deck -----------------------------------------------------------------------------------------------------------------------------------------------------

def deck(lite):
    x0, x1 = DECK
    yield 'slab', along(x0, x1, 400, mirrored([(5.2, -.65), (EDGE - .06, -.62), (EDGE, -.55), (EDGE, .15), (EDGE - .05, .2), (KERB + .05, .2), (KERB, .15), (KERB, -.3)]), 'concrete')
    zt, zb = STRINGER
    for y in (-4.3, -1.5, 1.5, 4.3):
        s = [(y + a, z) for a, z in ((-.2, zb), (.2, zb), (.2, zb + .06), (.03, zb + .06), (.03, zt - .06), (.2, zt - .06), (.2, zt), (-.2, zt), (-.2, zt - .06), (-.03, zt - .06), (-.03, zb + .06), (-.2, zb + .06))]
        if lite and abs(y) < 4: continue
        yield 'stringer', along(x0 + .05, x1 - .05, 400, [(y - .2, zb), (y + .2, zb), (y + .2, zt), (y - .2, zt)] if lite else s, 'truss')
    zt, zb = BEAM
    for k in range(PANELS * 2 + 1):
        if lite and k % 2: continue
        x = -HALF + STEP / 2 * k
        def ring(y, low):
            s = [(-.18, low), (.18, low), (.18, low + .05), (.025, low + .05), (.025, zt - .05), (.18, zt - .05), (.18, zt), (-.18, zt), (-.18, zt - .05), (-.025, zt - .05), (-.025, low + .05), (-.18, low + .05)]
            return [V((x + a, y, z)) for a, z in ([(-.18, low), (.18, low), (.18, zt), (-.18, zt)] if lite else s)]
        yield 'cross beam', loft([ring(-5.66, zt - .4), ring(-5.2, zb), ring(5.2, zb), ring(5.66, zt - .4)], 'truss')
        if lite: continue
        for e in (-1, 1):                                                   # the chord's top leans with its truss: a wedge makes it level
            low = [world(e, (x + a, T[0].y + th + G), n) for a, n in ((-.24, -.33), (.24, -.33), (.24, .33), (-.24, .33))]
            yield 'chord pad', loft([low, [V((p.x, p.y, zb - G)) for p in low]], 'truss')
    if lite:
        for e in (-1, 1): yield 'rail', along(x0, x1, 400, [(e * 5.5 - .05, .4), (e * 5.5 + .05, .4), (e * 5.5 + .05, 1.1), (e * 5.5 - .05, 1.1)], 'rail')
        return
    n = round((x1 - x0 - 1) / 3.9)
    for e in (-1, 1):
        for i in range(n + 1):
            x, z = x0 + .5 + (x1 - x0 - 1) * i / n, .2 + G
            yield 'rail post', block(x - .11, x + .11, e * 5.5 - .09, e * 5.5 + .09, z, z + .02, 'rail', 0)
            yield 'rail post', block(x - .035, x + .035, e * 5.5 - .05, e * 5.5 + .05, z + .02 + G, 1.08, 'rail', 0)
        for y0, y1, z0, z1 in ((5.42, 5.58, 1.08 + G, 1.17), (5.45 - G - .06, 5.45 - G, .74, .81), (5.45 - G - .06, 5.45 - G, .44, .51)):
            yield 'rail', along(x0, x1, 400, [(e * y0, z0), (e * y1, z0), (e * y1, z1), (e * y0, z1)], 'rail')
    for x in (x0 + 1.8, x1 - 1.8):
        for y in (-4.3, -1.5, 1.5, 4.3):
            z = STRINGER[1] - G
            yield 'bearing', hk.lathe([(0, SHELF + .012), (.3, SHELF + .012), (.3, SHELF + .1), (.22, SHELF + .13), (.22, z - .06), (.3, z - .05), (.3, z), (0, z)], 10, 'truss', Matrix.Translation((x, y, 0)))


# ---- what stands: plumb, under the sloped steel ----------------------------------------------------------------------------------------------------------------

def standing(sx, lite):
    """A foot's footing with a block for each truss, and the abutment behind it. -> (parts, the seats they need: (what, x0, x1, half across, the seat's height))"""
    out, lows, spans = [], [], []
    faces = []
    for e in (-1, 1):
        c = [sloped(world(e, (lambda p: (sx * p.x, p.y))(foot(3.95 + G, h)), n)) for h, n in ((-1.45, -1.15), (-1.45, 1.15), (1.45, 1.15), (1.45, -1.15))]
        faces.append((e, c, (c[1] - c[0]).cross(c[3] - c[0]).normalized()))
        lows.append(min(p.z for p in c))
    floor = min(lows) - .7                                                  # the footing's top
    for e, c, nor in faces:
        ys = sorted(p.y for p in c); y0, y1 = ys[0] - .4, ys[-1] + .4
        zs = [p.z for p in c]; z0, z1 = min(zs) - .18, max(zs) + .18
        on = lambda y, z: V((c[0].x - (nor.y * (y - c[0].y) + nor.z * (z - c[0].z)) / nor.x, y, z))      # on the plane the foot plate lies on
        rings = []
        for y in (y0, y1):
            a, b = on(y, z0), on(y, z1)
            toe = on(e * abs(c[0].y), z0).x + sx * .3
            back = on(e * abs(c[0].y), z1).x - sx * 1.3
            rings.append([V((toe, y, floor + G)), V((toe, y, z0 - .1)), a, b, V((back, y, z1)), V((back - sx * .5, y, floor + G))])
            spans += [toe, back - sx * .5]
        out.append(('pedestal', loft(rings, 'concrete', 0 if lite else .05)))
    x0, x1 = min(spans) - .7, max(spans) + .7
    wide = max(abs(p.y) for _, c, _ in faces for p in c) + 1.2
    out.append(('FOOTING', loft([[V((x, y, z)) for x, y in ((x0 - o, -wide - o), (x1 + o, -wide - o), (x1 + o, wide + o), (x0 - o, wide + o))] for o, z in ((.5, floor - 3), (.5, floor - 1.5), (0, floor - 1.499), (0, floor - .1), (-.1, floor))], 'concrete')))
    seats = [('foot', x0 - .5, x1 + .5, wide + .5, floor - 3)]
    end = DECK[0 if sx > 0 else 1]                                          # sx 1: the first half, as it is drawn
    way = 1 if sx > 0 else -1                                               # toward the bridge's middle
    road = -FALL * end
    shelf = min(-FALL * (end + way * s) for s in (1.5, 2.1)) + SHELF
    f, w, b = end + way * 3.6, end - way * .05, end - way * 3
    bottom = shelf - 3
    outline = [(f, bottom), (f, shelf), (w, shelf), (w, -FALL * w - .04), (b, -FALL * b - .04), (b, bottom)]   # its top falls as the tar on it does, or it stands out of the tar at the low end
    out.append(('abutment', loft([[V((x, y, z)) for x, z in outline] for y in (-7.4, 7.4)], 'concrete', 0 if lite else .05)))
    for e in (-1, 1): out.append(('abutment', block(*sorted((w + way * G, f)), *sorted((e * 5.95, e * 7.4)), shelf + G, road + .6, 'concrete', 0 if lite else .05)))
    seats.append(('end', *sorted((f, b)), 7.4, bottom))
    return out, seats


def parts(lite=False):
    steel = []
    for e in (-1, 1):
        steel += chords(e, lite)
        for sx in (1, -1):
            turned = lambda ob: ob                                          # the other half is the first with its x turned over
            for bar in [*POSTS, *DIAGONALS, *STRUTBARS]:
                if sx < 0 and bar is POSTS[-1]: continue
                b = bar if sx > 0 else mirror(bar)
                steel.append((bar.name, b.body(e, lite)))
            steel += shoes(e, sx, lite)
            if lite: continue
            for outline, kind, fields in gussets(sx):
                fields = fitted(outline, fields)
                for side in (-1, 1): steel.append(bolted('gusset', e, outline, sx, side, fields))
                if kind == 'crown': steel.append(('crown cap', slab([(A[PANELS // 2].x + .32 * math.cos(math.tau * k / 20), A[PANELS // 2].y + .32 * math.sin(math.tau * k / 20)) for k in range(20)], lambda a, b, t: world(e, (a, b), t), FACE, FACE + .06, 'truss')))
            for p, q, before, after, n in PASSES:
                pts = [p + q.d * s * .5 + q.left * a * (q.w - .04) for s in (-1, 1) for a in (-1, 1)]
                pts += after.tip(0, .55) + (before.tip(1, .55) if before else [])
                outline = hull(pts); fields = fitted(outline, [Patch(p - q.d * BOLT, q.d, 2, 3)] + [studs(bar, end, 3) for bar, end in ((after, 0), (before, 1)) if bar])
                for side in (-1, 1): steel.append(bolted('splice', e, outline, sx, side, fields))
    for i in KNOTS: steel += frame(i, lite)
    for i in range(PANELS): steel += laterals(i, lite)
    steel += deck(lite)
    for _, ob in steel: ob.data.transform(Matrix(((1, 0, 0, 0), (0, 1, 0, 0), (-FALL, 0, 1, 0), (0, 0, 0, 1))))
    seats = []
    for sx in (1, -1):
        stands, s = standing(sx, lite); steel += stands; seats += s
    return steel, seats


def mirror(bar):
    turn = lambda ends: [Side(flip(s.p), Vector((-s.n.x, s.n.y))) for s in ends]
    return Bar(bar.name, flip(bar.a), flip(bar.b), bar.w, turn(bar.ends[0]), turn(bar.ends[1]))


def web_uv(ob):
    """The webs' and the bolts' own uv put in place of the boxed one."""
    me = ob.data; own, uv = me.attributes[WEB_UV].data, me.uv_layers.active.data
    mine = {i for i, m in enumerate(me.materials) if m.name in ('web', 'bolts')}
    if len(mine) != 2: raise SystemExit('gap: the webs or the bolts have no surface of their own')
    for f in me.polygons:
        if f.material_index in mine:
            for c in f.loop_indices: uv[c].uv = own[c].vector
    me.attributes.remove(me.attributes[WEB_UV])


def open_sky(ob, reach=3.0, rays=24):
    """The open sky of the long steel faces, measured at the middle of each. A bar's only corners are its ends, and those lie between the knots' plates: what is hidden there made the whole bar black."""
    me = ob.data; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(f.vertices) for f in me.polygons])
    red, steel = me.color_attributes.active_color.data, {i for i, m in enumerate(me.materials) if m.name in ('truss', 'web')}
    for f in me.polygons:
        if f.material_index not in steel or max((me.vertices[a].co - me.vertices[b].co).length for a, b in f.edge_keys) < 1.2: continue
        x = f.normal.orthogonal().normalized(); y = f.normal.cross(x); p, hit = f.center + f.normal * .012, 0.0
        for i in range(rays):
            r, a = math.sqrt((i + .5) / rays), i * 2.399963
            t = tree.ray_cast(p, x * (r * math.cos(a)) + y * (r * math.sin(a)) + f.normal * math.sqrt(1 - r * r), reach)[3]
            if t is not None: hit += 1 - t / reach
        for c in f.loop_indices: k = red[c].color; red[c].color = (1 - hit / rays, k[1], k[2], k[3])


# ---- the check ------------------------------------------------------------------------------------------------------------------------------------------------------

def listed():
    """The pairs joints.md names."""
    rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'joints.md'), encoding='utf8') if l.startswith('|')]
    return {frozenset(r[:2]) for r in rows[2:]}


def touching(named):
    """The kinds of pairs that lie within 3 G of each other, with a place for each."""
    near, things, seen, live = 3 * G, [], {}, []
    for name, ob in named:
        vs = [v.co.copy() for v in ob.data.vertices]
        faces = [tuple(p.vertices) for p in ob.data.polygons]
        things.append((name, vs, BVHTree.FromPolygons(vs, faces), [min(v[k] for v in vs) for k in range(3)], [max(v[k] for v in vs) for k in range(3)], faces))
    things.sort(key=lambda t: t[3][0])
    for A_ in things:
        live = [B for B in live if B[4][0] > A_[3][0] - near]
        for B in live:
            if any(A_[3][k] > B[4][k] + near or B[3][k] > A_[4][k] + near for k in (1, 2)): continue
            for P, Q in ((A_, B), (B, A_)):
                hit = next((v for v in P[1] if Q[2].find_nearest(v, near)[0] is not None), None)
                if hit is not None: break
            if hit is None and any(BVHTree.FromPolygons([v + V([near * way if k == a else 0 for k in range(3)]) for v in A_[1]], A_[5]).overlap(B[2]) for a in range(3) for way in (-1, 1)): hit = (V(A_[3]) + V(A_[4])) / 2      # no corner near: moved a hair, the one runs into the other
            if hit is not None: seen.setdefault(frozenset((A_[0], B[0])), []).append(tuple(round(c, 1) for c in hit))
        live.append(A_)
    return seen


def main():
    args = hk.args(); out = args[0]
    hk.reset()
    near, seats = parts()
    count = {}
    for name, ob in near: c = count.setdefault(name, [0, 0]); c[0] += 1; c[1] += hk.triangles(ob)
    print('GAP parts', len(near), 'triangles', sum(c[1] for c in count.values()), {k: tuple(v) for k, v in count.items()})
    for what, x0, x1, half, z in seats: print(f'GAP seat {what}: s {x0 + 110:.1f}..{x1 + 110:.1f}, across +-{half:.1f}, level at {318.548 + z:.1f}')
    away = parts(True)[0]
    bad, loose, _ = fits([('FOOTING' if n == 'abutment' else n, ob) for n, ob in near])
    bad += ['far: ' + line for line in fits(away)[0]]                       # the far one has no plates, pads or rail posts to touch by: only that nothing in it runs through
    pairs, known = touching(near), listed()
    odd = {k: v for k, v in pairs.items() if k not in known and len(k) == 2 and 'bolt' not in k}
    unmet = [tuple(k) for k in known if k not in pairs]
    print('GAP run through', len(bad), 'loose', len(loose), 'not on the list', len(odd), 'on it and not met', unmet)
    kinds = {}
    for line in bad + loose: a, b = line.rsplit(' by ', 1); kinds.setdefault(a, []).append(b)
    for k, where in kinds.items(): print('GAP  ', k, len(where), 'times, by', where[:3])
    for k, where in odd.items(): print('GAP   touch, not listed:', tuple(k), len(where), 'times, by', where[:3])
    if (bad or loose or odd) and 'anyway' not in args: raise SystemExit('gap: not written, the parts do not fit')
    for a in args:
        if a.startswith('parts='):
            for k, (name, ob) in enumerate(near): ob.name = ob.data.name = f'{name.replace(" ", "_")}.{k:04d}'
            hk.export_glb([ob for _, ob in near], a[6:])
    ob = hk.join('gap', [o for _, o in near]); hk.uv_box(ob); web_uv(ob); hk.shade(ob, 40)
    far = hk.join('gap_far', [o for _, o in away]); hk.uv_box(far); hk.shade(far, 40)
    stains = [dict(at=(x, e * 9.0, -43 - FALL * x), width=1.2, length=6, strength=.7) for x in (-107, 107) for e in (-1, 1)]
    stains += [dict(at=(x + 1.5 * k, e * 7.4, -2.3 - FALL * x), width=.5, length=3, strength=.5) for x, k in ((DECK[0] + 2, 1), (DECK[1] - 2, -1)) for e in (-1, 1)]
    if 'quick' not in args:
        hk.bake_masks(ob, ground=False, stains=stains, reach=3.0, rays=24)
        hk.bake_masks(far, ground=False, stains=stains, reach=3.0, rays=24)
        open_sky(ob); open_sky(far)
    hk.export_glb([ob, far], os.path.join(out, 'gap.glb'))


if __name__ == '__main__': main()
