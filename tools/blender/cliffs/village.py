# tools/blender/cliffs/village.py: THE OLD VILLAGE under the rock roof. Stone rooms crowded on a ledge 92 m long, two towers, courts on retaining walls.
#   blender -b --factory-startup -P tools/blender/cliffs/village.py -- <output folder> [downloads folder] [rays]
# Writes village.glb: `village_1` .. `village_5` (all in one frame: the ledge's middle, z 0 its floor, the front edge at y -24), each with a `_far`,
# and the single pieces `ladder`, `slab_a`, `slab_b`, `rubble`. The plan is invented. B of the masks is soot.
import bisect, math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

T = Matrix.Translation
rnd = random.Random(760)        # the plan
grain = random.Random(41)       # the stones: changing how finely a wall is cut leaves the plan alone
COURSE = .15                    # one course of stone: every broken top is a whole number of these
THICK = .35
COURT = 2.2                     # the courts are raised this much, so the stores let into them end above z 0
CUTS = (-25.4, -3.1, 12.3, 30.4)   # where one chunk ends and the next begins, each in an alley
MATS = ('masonry', 'plaster', 'timber', 'rock', 'earth', 'dark')

# the round stores: x, y, inner radius, share of the roof beams still on, a ladder in it
STORES = ((-39.6, -17.3, 1.85, 0, True), (-21.2, -18.0, 2.2, .55, False), (-.7, -18.5, 1.9, .45, True), (4.9, -18.3, 2.3, 0, False), (26.0, -17.9, 2.15, .6, True))
# the blocks: chunk, x from, x to, front y, turn in degrees, storey height, rows front to back of (depth, rooms, storeys)
BLOCKS = (
    (0, -44.4, -36.6, -14.6, -5, 1.95, ((3.0, 2, 1), (3.1, 3, 2), (3.0, 2, 3))),
    (0, -35.7, -26.4, -18.7, -3, 1.9, ((2.9, 3, 1), (3.0, 3, 1), (3.3, 3, 2), (3.0, 2, 3))),
    (1, -24.9, -17.8, -14.6, 2, 2.05, ((2.8, 2, 1), (3.1, 2, 2), (3.2, 2, 3))),
    (1, -17.0, -12.9, -10.6, -2, 1.9, ((3.0, 1, 2), (3.1, 2, 3))),
    (1, -11.9, -3.7, -18.8, 1.5, 1.95, ((3.1, 3, 1), (2.8, 3, 1), (3.1, 3, 2), (3.0, 2, 4))),
    (2, -2.6, 7.3, -14.9, -1.5, 1.9, ((3.1, 3, 1), (3.2, 3, 3), (3.0, 3, 3))),
    (2, 8.0, 12.0, -9.2, 3, 1.95, ((3.0, 1, 2), (2.7, 1, 3))),
    (3, 12.9, 21.1, -19.0, 2.5, 1.95, ((2.7, 2, 1), (3.0, 3, 1), (3.2, 3, 2), (3.1, 2, 3))),
    (3, 22.0, 29.8, -14.5, 0, 2.0, ((2.9, 3, 1), (3.1, 3, 2), (3.1, 2, 4))),
    (4, 31.0, 37.9, -17.6, 4, 1.9, ((2.8, 2, 1), (3.0, 3, 2), (2.8, 2, 3))),
    (4, 38.8, 44.3, -13.6, 6, 1.95, ((3.0, 2, 1), (3.0, 2, 2))))
ROUND = (-14.8, -14.9, 2.05, 8.0)      # the round tower: x, y, radius of the wall's middle, height
SQUARE = (10.1, -13.4, 3.1, 9.8)       # the square one: x, y, side, height


def ease(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def course(z, up=False):
    return (math.ceil if up else round)(z / COURSE - (1e-6 if up else 0)) * COURSE


def n1(a, b=0.0, c=0.0):
    return noise.noise((a, b, c))


def drift3(p):
    """Noise in three directions. (mathutils' own noise_vector gives other numbers in every run.)"""
    return Vector((n1(*p), n1(p.x + 31.4, p.y - 17.2, p.z + 5.7), n1(p.x - 12.9, p.y + 44.1, p.z - 23.3)))


def warp(p):
    """Nothing laid by hand is true: the same slow wave moves every wall, sideways only, so the courses stay level and the corners stay shut."""
    a, b = drift3(p / 2.3), drift3(p / .75)
    return Vector((p.x + a.x * .06 + b.x * .022, p.y + a.y * .06 + b.y * .022, p.z))


FRONT = []                      # the retaining wall's nodes, found below
def front_y(x):
    k = min(len(FRONT) - 2, max(0, bisect.bisect_right([p[0] for p in FRONT], x) - 1))
    (x0, y0), (x1, y1) = FRONT[k], FRONT[k + 1]
    return y0 + (y1 - y0) * min(1, max(0, (x - x0) / (x1 - x0)))


def ground(x, y):
    """The fill behind the retaining walls: level courts in front, rising to the back, running out at both ends."""
    z = COURT + 1.9 * ease(y, -14, -4) + .10 * n1(x / 3.1, y / 3.1) + .03 * n1(x, y, 4)
    for cx, cy, r, *_ in STORES:
        z += (COURT - z) * (1 - ease(math.hypot(x - cx, y - cy), r + 1.8, r + 3.2))
    return max(0, z * (1 - ease(abs(x), 43.4, 46) * (.94 + .3 * n1(y / 2, 7))))


# ---- the mesh being written ------------------------------------------------------------------------------------------------------------------------------

class Soup:
    def __init__(s): s.v, s.f, s.uv, s.m, s.nw, s.soot = [], [], [], [], [], []

    def add(s, verts, faces, uvs, mat, nowear=False):
        """`faces` index into `verts`; `uvs` follow each face corner."""
        k, m = len(s.v), MATS.index(mat)
        s.v += [(p[0], p[1], max(0.0, p[2])) for p in verts]      # nothing goes under the ledge
        for f in faces: s.f.append([k + i for i in f]); s.m.append(m); s.nw.append(nowear)
        s.uv += uvs

    def quad(s, a, b, c, d, mat, uv=None):
        w, h = (Vector(b) - Vector(a)).length, (Vector(d) - Vector(a)).length
        s.add((a, b, c, d), ((0, 1, 2, 3),), uv or [(0, 0), (w, 0), (w, h), (0, h)], mat)

    def flat(s, verts, faces, mat, off=(0, 0), nowear=False):
        """Faces with the box projection."""
        uvs = []
        for f in faces:
            p = [Vector(verts[i]) for i in f]
            n = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
            uvs += [(a + off[0], b + off[1]) for a, b in (hk._box_uv(q, n) for q in p)]
        s.add(verts, faces, uvs, mat, nowear)

    def build(s, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(s.v, [], s.f)
        used = sorted(set(s.m)); slot = {m: i for i, m in enumerate(used)}
        for m in used: me.materials.append(hk.material(MATS[m]))
        me.polygons.foreach_set('material_index', [slot[m] for m in s.m])
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(s.uv, np.float32).ravel())
        me.attributes.new(hk.NOWEAR, 'BOOLEAN', 'FACE').data.foreach_set('value', s.nw)
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        return ob


NEAR, FAR = [Soup() for _ in range(5)], [Soup() for _ in range(5)]
def chunk(x): return bisect.bisect_right(CUTS, x)


def pole(s, path, r, sides=6, mat='timber', cap=(False, True)):
    """A round timber, its ends sawn flat by hand; the hidden end is left open."""
    pts = [Vector(p) for p in path]; d = (pts[-1] - pts[0]).normalized()
    x = d.orthogonal().normalized(); y = d.cross(x); n = len(pts)
    spin = grain.random() * 6; vs, fs, uvs, along = [], [], [], 0
    for i, p in enumerate(pts):
        if i: along += (p - pts[i - 1]).length
        q = r * (1 - .12 * i / (n - 1))
        for k in range(sides): a = spin + math.tau * k / sides; vs.append(p + (x * math.cos(a) + y * math.sin(a)) * q)
    g, off = math.tau * r / sides, grain.random() * 5
    acc = [0]
    for i in range(1, n): acc.append(acc[-1] + (pts[i] - pts[i - 1]).length)
    for i in range(n - 1):
        for k in range(sides):
            l = (k + 1) % sides
            fs.append((i * sides + k, i * sides + l, (i + 1) * sides + l, (i + 1) * sides + k))
            uvs += [(off + k * g, acc[i]), (off + (k + 1) * g, acc[i]), (off + (k + 1) * g, acc[i + 1]), (off + k * g, acc[i + 1])]
    for on, i in ((cap[0], 0), (cap[1], n - 1)):
        if on:
            f = [i * sides + k for k in range(sides)]
            fs.append(f if i else f[::-1]); uvs += [(off + (vs[j] - pts[i]).dot(x), (vs[j] - pts[i]).dot(y)) for j in fs[-1]]
    s.add(vs, fs, uvs, mat, True)


def stone(s, m, size, mat='rock', wild=.23, bottom=False):
    """One loose block: a box with its corners knocked about. It lies on something, so its underside is left out."""
    vs = []
    for z in (-.5, .5):
        for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)):
            vs.append(m @ Vector([c * d * (1 - grain.random() * wild * (1.6 if z > 0 else 1)) for c, d in zip((x, y, z), size)]))
    fs = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(3, 2, 1, 0)] if bottom else [])
    s.flat(vs, fs, mat, (rnd.random() * 4, rnd.random() * 4))


def lie(x, y, z, size, tip=.25):
    """A frame for a stone dropped at a place: half sunk, any way round."""
    return T((x, y, z + size[2] * .28)) @ Matrix.Rotation(rnd.random() * math.tau, 4, 'Z') @ Matrix.Rotation(rnd.gauss(0, tip), 4, 'X') @ Matrix.Rotation(rnd.gauss(0, tip), 4, 'Y')


def block_size(big=1.0):
    return (rnd.uniform(.16, .46) * big, rnd.uniform(.13, .32) * big, rnd.uniform(.08, .19) * big)


def sheet(s, a, b, c, d, n, m, zf, mat, near=True):
    """A floor or roof between four corners (a-b in front, d-c behind), its height from zf(x, y)."""
    vs, fs = [], []
    for j in range(m + 1):
        for i in range(n + 1):
            p, q = Vector(a[:2]).lerp(Vector(b[:2]), i / n), Vector(d[:2]).lerp(Vector(c[:2]), i / n)
            p = p.lerp(q, j / m); vs.append((p.x, p.y, zf(p.x, p.y)))
    for j in range(m):
        for i in range(n): k = j * (n + 1) + i; fs.append((k, k + 1, k + n + 2, k + n + 1))
    s.flat(vs, fs, mat)


# ---- walls -----------------------------------------------------------------------------------------------------------------------------------------------

class Wall:
    """A wall along nodes, cut into columns. Every column has its own top, its own foot on either side, and holes. The FRONT is on the right-hand side going along.
    Corners are shared, so no crack shows, and a face is only as tall as the side it can be seen from."""
    def __init__(s, nodes, thick=THICK, closed=False, shift=None, ends=True, mat='masonry'):
        s.nodes = [Vector(p[:2]) for p in nodes]
        s.t, s.closed, s.shift, s.ends, s.mat = thick, closed, shift, ends, mat
        if closed: s.nodes.append(s.nodes[0].copy())
        s.at = [0.0]
        for a, b in zip(s.nodes, s.nodes[1:]): s.at.append(s.at[-1] + (b - a).length)
        s.long, s.holes, s.off = s.at[-1], [], rnd.random() * 9
        s.seg = [(b - a).normalized() for a, b in zip(s.nodes, s.nodes[1:])]

    def base(s, u):
        """The middle of the wall at u, and the way its front faces (longer at a corner, so the faces meet)."""
        k = min(len(s.seg) - 1, max(0, bisect.bisect_right(s.at, u + 1e-6) - 1))
        d = s.seg[k]; p = s.nodes[k] + d * (u - s.at[k]); n = Vector((d.y, -d.x))
        e = None
        if abs(u - s.at[k]) < 1e-5: e = s.seg[k - 1] if k else s.seg[-1] if s.closed else None
        elif s.closed and abs(u - s.long) < 1e-5: e = s.seg[0]
        if e is not None:
            h = (n + Vector((e.y, -e.x))).normalized(); n = h / max(.5, h.dot(n))
        return p, n

    def point(s, u, z, side):
        """side +1: the front face, -1: the back, 0: the middle."""
        p, n = s.base(u); q = p + n * (side * s.t / 2); q = Vector((q.x, q.y, z))
        return warp(s.shift(q) if s.shift else q)

    def on(s, u, z, side):
        """The same on the wall as built: straight between its columns."""
        k = min(len(s.u) - 2, max(0, bisect.bisect_right(s.u, u) - 1)); a, b = s.u[k], s.u[k + 1]
        return s.point(a, z, side).lerp(s.point(b, z, side), (u - a) / (b - a))

    def out(s, u, side):
        k = min(len(s.seg) - 1, max(0, bisect.bisect_right(s.at, u) - 1)); d = s.seg[k]
        return Vector((d.y * side, -d.x * side, 0))

    def hole(s, u, z, w, h, tee=False, room=-1, deep=1.2):
        """An opening whose middle is at u and whose sill is at z. `room`: the side the dark room is on (0: daylight on both)."""
        bars = [(u - w / 2, u + w / 2, z, z + h)]
        if tee: m = z + h * .55; bars = [(u - w * .85, u - w / 2, m, z + h), bars[0], (u + w / 2, u + w * .85, m, z + h)]
        s.holes.append((bars, room, deep))

    def top_at(s, u):
        return s.top[min(len(s.top) - 1, max(0, bisect.bisect_right(s.u, u) - 1))]

    def over(s, p):
        """How high the built wall stands beside a point."""
        k = min(range(len(s.seg)), key=lambda i: abs(max(0, min(s.at[i + 1] - s.at[i], (p - s.nodes[i]).dot(s.seg[i]))) - (p - s.nodes[i]).dot(s.seg[i])))
        return s.top_at(s.at[k] + (p - s.nodes[k]).dot(s.seg[k]))

    def build(s, soup, top, foot, back, step=.5, row=.6, far=False, stepped=True, joints=False):
        """top, foot, back: heights as functions of u. `foot` is where the front face starts, `back` the back face."""
        must = set(s.at) | ({q for a in s.at[1:-1] for q in (a - .18, a + .18)} if joints and not far else set())
        def tall(a, b): return min(top(a + (b - a) * k / 4) for k in range(5))
        if far: s.holes, dark = [], s.holes
        kept = [h for h in s.holes if tall(h[0][0][0] - .2, h[0][-1][1] + .2) > h[0][0][3] + .28]
        s.holes = kept
        for bars, *_ in s.holes:
            for a, b, *_ in bars: must |= {a, b}
        must = sorted(must); u = [must[0]]
        for m in must[1:]:
            if m - u[-1] < 1e-4: continue
            n = max(1, round((m - u[-1]) / step)); a = u[-1]
            for k in range(1, n): u.append(a + (m - a) * (k + (0 if far else grain.uniform(-.28, .28))) / n)
            u.append(m)
        s.u, cols = u, []
        for a, b in zip(u, u[1:]):
            m = (a + b) / 2
            f, k, t = foot(m), back(m), top(m)
            t = course(t) if stepped else t
            h = [(z0, z1) for bars, *_ in s.holes for x0, x1, z0, z1 in bars if x0 - 1e-5 < m < x1 + 1e-5]
            cols.append((min(f, t), min(k, t), t, sorted(h)))
        s.top = [c[2] for c in cols]
        # the heights at which each column is cut, then every height that stands on a station, so neighbours meet corner to corner
        def cuts(lo, c):
            z = {lo, c[2]} | {q for h in c[3] for q in h if q > lo}
            r = row * math.ceil((lo + .2) / row)
            while r < c[2] - .2:
                if all(abs(r - q) > .16 for q in z): z.add(r)
                r += row
            return sorted(z)
        n = len(cols)
        zs = [[cuts(c[0], c) for c in cols], [cuts(c[1], c) for c in cols]]
        stand = [[set() for _ in range(n + 1)] for _ in (0, 1)]
        for q in (0, 1):
            for i in range(n):
                if zs[q][i][0] < cols[i][2] - 1e-6: stand[q][i] |= set(zs[q][i]); stand[q][i + 1] |= set(zs[q][i])
        verts, index, faces, uvs = [], {}, [], []
        def v(i, z, q):
            key = (i, round(z, 4), q)
            if key not in index: index[key] = len(verts); verts.append(s.point(u[i], z, 1 - 2 * q))
            return index[key]
        def chain(i, q, a, b): return [a] + sorted(z for z in stand[q][i] if a + 1e-5 < z < b - 1e-5) + [b]
        def face(c, uv):
            k = [v(*q) for q in c]; keep = [i for i in range(len(k)) if k[i] != k[i - 1]]      # a foot that grazes a cut gives the same corner twice
            if len(keep) > 2: faces.append([k[i] for i in keep]); uvs.extend(uv[i] for i in keep)
        for q in (0, 1):
            for i in range(n):
                for a, b in zip(zs[q][i], zs[q][i][1:]):
                    if b - a < 1e-5 or any(h0 - 1e-5 < (a + b) / 2 < h1 for h0, h1 in cols[i][3]): continue
                    c = [(i + 1, z, q) for z in chain(i + 1, q, a, b)] + [(i, z, q) for z in reversed(chain(i, q, a, b))]
                    if q: c.reverse()
                    face(c, [(s.off + (-u[k] if q else u[k]), z) for k, z, _ in c])
        for i in range(n):   # tops, sills and the undersides of openings
            _, _, t, h = cols[i]
            if not (cols[i][0] < t - 1e-6 or cols[i][1] < t - 1e-6): continue
            for z, up in [(t, True)] + [(h0, True) for h0, _ in h] + [(h1, False) for _, h1 in h]:
                c = [(i, z, 0), (i + 1, z, 0), (i + 1, z, 1), (i, z, 1)]
                if not up: c.reverse()
                face(c, [(s.off + u[k], z + (s.t if q else 0)) for k, z, q in c])
        def solid(i):
            if not 0 <= i < n: return []
            lo, out = min(cols[i][:2]), []
            for h0, h1 in cols[i][3]: out.append((lo, h0)); lo = h1
            return out + [(lo, cols[i][2])]
        def less(a, b):
            out = []
            for lo, hi in a:
                part = [(lo, hi)]
                for x, y in b: part = [p for l, h in part for p in ((l, min(h, x)), (max(l, y), h)) if p[1] - p[0] > 1e-4]
                out += part
            return out
        for i in range(n + 1):   # the upright ends: at every step in the top, at the jambs, at the wall's two ends
            if i in (0, n) and (s.closed or not s.ends): continue
            here, prev = solid(i), solid(i - 1)
            if here and prev:   # a lower foot next door is under the ground, not a hole
                lo = max(here[0][0], prev[0][0]); here[0], prev[0] = (lo, here[0][1]), (lo, prev[0][1])
            for w, sign in ((less(here, prev), 1), (less(prev, here), -1)):
                for a, b in w:
                    if b - a < 1e-4: continue
                    c = [(i, z, 0) for z in chain(i, 0, a, b)] + [(i, z, 1) for z in reversed(chain(i, 1, a, b))]
                    if sign < 0: c.reverse()
                    face(c, [(s.off + u[i] + (s.t if q else 0), z) for _, z, q in c])
        soup.add(verts, faces, uvs, s.mat)
        if far:
            for bars, room, _ in dark:
                q = -room if room else 1
                a, b, z0, z1 = bars[0][0], bars[-1][1], bars[0][2], bars[0][3]
                if len(bars) == 3: a, b, z0 = a + .1, b - .1, bars[1][2]
                if min(s.top_at(a), s.top_at(b)) < z1: continue
                o = s.out(u=(a + b) / 2, side=q) * .06
                p = [s.on(x, z, q) + o for x, z in ((a, z0), (b, z0), (b, z1), (a, z1))]
                soup.quad(*(p if q > 0 else (p[1], p[0], p[3], p[2])), 'dark')
            return s
        for bars, room, deep in s.holes:   # the dark behind an opening: a box a little larger than the hole, seen from inside
            if not room: continue
            a, b, z0, z1 = bars[0][0] - .05, bars[-1][1] + .05, bars[len(bars) // 2][2] - .05, bars[0][3] + .05
            o = s.out((a + b) / 2, room)
            f = [s.on(x, z, room) - o * .03 for x, z in ((a, z0), (b, z0), (b, z1), (a, z1))]; k = [p + o * deep for p in f]
            w = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
            w = [x[::-1] for x in w] if room > 0 else w; uv = [(p.x + p.y, p.z) for p in f + k]
            soup.add(f + k, w, [uv[i] for x in w for i in x], 'dark')
        return s


def lintel(s, wall, u, z, w, side, mat):
    """The long stone or the split timber laid over a door."""
    a, b, h, o = u - w / 2, u + w / 2, .1, wall.out(u, side) * .035
    f = [wall.on(x, y, side) + o for x, y in ((a, z), (b, z + grain.gauss(0, .012)), (b, z + h), (a, z + h * .9))]
    k = [p - o * 2.4 for p in f]
    fs = [(0, 1, 2, 3), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7), (0, 3, 7, 4)]
    s.flat(f + k, fs if side > 0 else [x[::-1] for x in fs], mat)


def beams(s, wall, a, b, z, side, gone=.2, reach=(.26, .48)):
    """A row of roof beam ends between a and b; where one is gone, its socket."""
    u = a + grain.uniform(.05, .3)
    while u < b:
        if grain.random() < .12: u += .5; continue      # and some were never there
        if wall.top_at(u) > z + .1 and not any(x[0] - .1 < u < x[1] + .1 and x[2] - .12 < z < x[3] + .12 for h in wall.holes for x in h[0]):
            zz = z + grain.gauss(0, .018); p, o = wall.on(u, zz, side), wall.out(u, side)
            r = grain.uniform(.06, .085)
            if grain.random() < gone:
                x = o.cross(Vector((0, 0, 1))); q = p + o * .012; r *= .92
                s.flat([q + x * (a * r * grain.uniform(.75, 1.15)) + Vector((0, 0, b * r * grain.uniform(.75, 1.1))) for a, b in ((-1, -.8), (-.6, 1), (.7, .9), (1, -.4), (.5, -1))], [tuple(range(5))], 'dark')
            else:
                l = grain.uniform(*reach) * (1 if grain.random() > .2 else .45)
                pole(s, (p - o * .05, p + o * l + Vector((grain.gauss(0, .03), grain.gauss(0, .03), grain.gauss(-.01, .02)))), r, 5)
        u += grain.uniform(.42, .66)


def plaster(s, wall, u, z, w, h, side):
    """What is left of a mud coat: a skin 2 cm thick with a torn edge."""
    if any(x[0] - .06 < u + w and x[1] + .06 > u - w and x[2] - .06 < z + h and x[3] + .12 > z - h for hh in wall.holes for x in hh[0]): return
    if min(wall.top_at(u + w * q * .3) for q in range(-4, 5)) < z + h * 1.2: return      # it went with the stones it hung on
    a0, a1, n, seed = wall.u[0] + .02, wall.u[-1] - .02, 20, grain.random() * 90
    box = lambda c: math.copysign(abs(c) ** .6, c)      # squarish: it broke away along the courses
    rim = [(box(math.cos(t)) * q, box(math.sin(t)) * q) for t, q in ((math.tau * k / n, .95 + .5 * n1(k * .4, seed) + .24 * n1(k * 1.7, seed, 3)) for k in range(n))]
    vs, uv = [], []
    for f, lift in ((1, -.012), (.93, .024), (.5, .03), (0, .03)):
        for x, y in rim if f else rim[:1]:
            uu = min(a1, max(a0, u + x * f * w)); zz = min(z + y * f * h, wall.top_at(uu) - .04)
            vs.append(wall.on(uu, zz, side) + wall.out(uu, side) * lift); uv.append((uu * side, zz))
    fs = [(r * n + k, r * n + (k + 1) % n, (r + 1) * n + (k + 1) % n, (r + 1) * n + k) for r in (0, 1) for k in range(n)] + [(2 * n + k, 2 * n + (k + 1) % n, 3 * n) for k in range(n)]
    if side < 0: fs = [f[::-1] for f in fs]
    s.add(vs, fs, [uv[i] for f in fs for i in f], 'plaster')


def proud(s, wall, n, side):
    """Stones that stand out of the face a few centimetres, on the courses."""
    for _ in range(n):
        w, o = grain.uniform(.22, .5), grain.uniform(.025, .07); u = grain.uniform(.3, wall.long - .3 - w); z = grain.randrange(2, 60) * COURSE
        if (z + .06) % .5 > .29: continue      # a stone over a corner of the wall's own mesh would blacken its mask all round
        if z + .5 > min(wall.top_at(u), wall.top_at(u + w)) or any(x[0] - .1 < u + w and x[1] + .1 > u and x[2] - .2 < z < x[3] + .2 for h in wall.holes for x in h[0]): continue
        d = wall.out(u + w / 2, side); f = [wall.on(x, y, side) + d * o * grain.uniform(.6, 1.1) for x, y in ((u, z + .01), (u + w, z + .01), (u + w, z + COURSE - .01), (u, z + COURSE - .01))]; k = [p - d * (o + .03) for p in f]
        fs = [(0, 1, 2, 3), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7), (0, 3, 7, 4)]
        s.flat(f + k, fs if side > 0 else [x[::-1] for x in fs], 'rock')


# ---- things ----------------------------------------------------------------------------------------------------------------------------------------------

def ladder(s, foot, head, wide=.45, sides=5, rungs=.35, over=.0, lash=False):
    """Two poles that are not quite straight, rungs tied across them."""
    a, b = Vector(foot), Vector(head); d = (b - a).normalized(); x = d.cross(Vector((0, 0, 1))).normalized() if abs(d.z) < .999 else Vector((1, 0, 0))
    o = x.cross(d); long = (b - a).length
    bow = [rnd.uniform(-.03, .03) for _ in range(4)]
    def at(side, t): return a + d * t * long + x * side * (wide / 2 * (1.06 - .14 * t) + bow[0] * math.sin(3.1 * t) * side) + o * bow[1 + (side > 0)] * math.sin(3.1 * t)
    for side in (-1, 1): pole(s, [at(side, t * (1 + (over + rnd.uniform(0, .1)) / long)) for t in (0, .5, 1)], .043, sides, cap=(False, True))
    t = .3 / long
    while t < 1 - .12 / long:
        l, r = at(-1, t), at(1, t + rnd.gauss(0, .006)); e = (r - l).normalized()
        pole(s, (l - e * rnd.uniform(.06, .11) + o * .045, r + e * rnd.uniform(.06, .11) + o * .045), .024, 4, cap=(True, True))
        if lash:
            for p in (l, r): pole(s, (p - d * .032 + o * .012, p + d * .032 + o * .03), .056, 4, cap=(True, True))
        t += rungs / long


def woodpile(s, x, y, z, turn, n=6):
    m = T((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
    for j in range(3):
        for i in range(n - j):
            r, yy = rnd.uniform(.045, .07), (i + j / 2) * .135 + rnd.gauss(0, .012)
            pole(s, (m @ Vector((rnd.uniform(-.62, -.45), yy, .06 + j * .115)), m @ Vector((rnd.uniform(.4, .62), yy + rnd.gauss(0, .03), .06 + j * .115))), r, 5, cap=(True, True))


def grinder(s, x, y, z, turn):
    """A grinding slab in its frame of stones, worn hollow, with the hand stone on it."""
    m = T((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
    q = m @ T((0, 0, .11)) @ Matrix.Rotation(.2, 4, 'X')
    vs, n = [], 5
    for j in range(n):
        for i in range(n):
            a, b = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1
            vs.append(q @ Vector((a * .2, b * .3, .05 - .045 * (1 - a * a) * (1 - .6 * b * b))))
    fs = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(n - 1) for i in range(n - 1)]
    rim = [i for i in range(n)] + [n * j + n - 1 for j in range(1, n)] + [n * (n - 1) + i for i in range(n - 2, -1, -1)] + [n * j for j in range(n - 2, 0, -1)]
    k = len(vs); vs += [vs[i] - Vector((0, 0, .15)) for i in rim]
    fs += [(k + i, k + (i + 1) % len(rim), rim[(i + 1) % len(rim)], rim[i]) for i in range(len(rim))]
    s.flat(vs, fs, 'rock')
    for px, py, w, l in ((-.29, 0, .09, .72), (.29, .02, .09, .7), (0, -.4, .5, .09)): stone(s, m @ T((px, py, .08)), (w, l, .24))
    stone(s, q @ T((.02, .04, .055)) @ Matrix.Rotation(.2, 4, 'Z'), (.26, .1, .05), wild=.1)


def store(i, x, y, r, share, steps):
    """A round store let into a court: a dry stone lining, a low kerb, a floor of dust, a few of its roof beams."""
    s, f = NEAR[chunk(x)], FAR[chunk(x)]
    for soup, n, far in ((s, 22, False), (f, 9, True)):
        c = [(x + (r + .15) * math.cos(math.tau * k / n + 1.6), y + (r + .15) * math.sin(math.tau * k / n + 1.6)) for k in range(n)]
        Wall(c, .3, True).build(soup, lambda u: COURT + .02, lambda u: COURT - .1, lambda u: .2 if not far else 1.0, 1, .5, far, stepped=False)
        ring = [(x + r * math.cos(math.tau * k / n), y + r * math.sin(math.tau * k / n)) for k in range(n)]
        if far: soup.flat([(*p, 1.0) for p in ring], [tuple(range(n))], 'dark')
        else:
            dust = [(*p, .34 + .22 * max(0, n1(*p, i))) for p in ring] + [(x + (p[0] - x) * .5, y + (p[1] - y) * .5, .2 + .05 * n1(*p)) for p in ring] + [(x, y, .2)]
            soup.flat(dust, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [(n + k, n + (k + 1) % n, 2 * n) for k in range(n)], 'earth')
        # the trodden mud round it; it stops at the retaining wall
        out = []
        for q, z in ((r + .22, .035), (r + .9, .03), (r + 1.62, -.03)):
            for k in range(n):
                a = math.tau * k / n; px, py = x + q * math.cos(a), y + q * math.sin(a); out.append((px, max(py, front_y(px) + .1), COURT + z + .02 * n1(px * 1.7, py * 1.7)))
        soup.flat(out, [(j * n + (k + 1) % n, j * n + k, j * n + n + k, j * n + n + (k + 1) % n) for j in (0, 1) for k in range(n)], 'plaster')
    a, turn = 0, rnd.random() * 6
    while a < math.tau - .1:
        w = min(rnd.uniform(.4, .75), (math.tau - a) * r); b = a + w / r
        if math.tau - b < .12: b = math.tau
        w = (b - a) * r
        if rnd.random() > .07: stone(s, T((x + (r + .16) * math.cos(a + w / r / 2 + turn), y + (r + .16) * math.sin(a + w / r / 2 + turn), COURT + .12)) @ Matrix.Rotation(a + w / r / 2 + turn + rnd.gauss(0, .05), 4, 'Z') @ Matrix.Rotation(rnd.gauss(0, .04), 4, 'X'), (rnd.uniform(.3, .38), w * .99, rnd.uniform(.24, .32)), wild=.09)
        a = b
    if share:
        turn = Matrix.Rotation(rnd.uniform(-.5, .5) + .3, 4, 'Z'); q = -r + .18; m = T((x, y, 0)) @ turn
        while q < -r + 2 * r * share:
            h = math.sqrt(max(0, r * r - q * q)) + .12
            if rnd.random() < .16: q += .33; continue
            l = -h if rnd.random() > .15 else h * rnd.uniform(-.2, .3)
            pole(s, [m @ Vector((l + (h - l) * t, q + rnd.gauss(0, .02), COURT - .1 - (.25 if l > -h else .05) * (1 - t if l > -h else math.sin(t * 3.14)))) for t in (0, .5, 1)], rnd.uniform(.07, .09), cap=(l > -h, False))
            q += rnd.uniform(.27, .36)
        e = -r + 2 * r * share * .55   # and on the first of them a corner of the mud roof
        n, vs = 9, []
        for z in (.04, -.06):
            for k in range(n + 1):
                g = -r + .1 + (e + r - .1) * k / n; h = math.sqrt(max(.01, (r - .02) ** 2 - g * g)); cut = h - max(0, .5 + .6 * n1(k * .8, i)) * (k / n) * 1.6
                vs += [m @ Vector((-h, g, COURT + z)), m @ Vector((cut, g, COURT + z + .02 * n1(k)))]
        w = 2 * n + 2
        fs = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n)] + [(2 * k + 1, w + 2 * k + 1, w + 2 * k + 3, 2 * k + 3) for k in range(n)] + [(2 * n, 2 * n + 1, w + 2 * n + 1, w + 2 * n)]
        s.flat(vs, fs, 'plaster')
        for g in (.1, .35): p = m @ Vector((rnd.uniform(-.4, .4) * r, g * r, 0)); pole(s, ((p.x - .8, p.y - .5, .32), (p.x + .9, p.y + .6, rnd.uniform(.4, 1.3))), .075, cap=(True, True))
    if steps:
        a = rnd.uniform(1.0, 1.7); ladder(s, (x - .3 * r * math.cos(a), y + .1, .24), (x + (r - .06) * math.cos(a), y + (r - .06) * math.sin(a), COURT + .35), over=.75)


# ---- rooms ----------------------------------------------------------------------------------------------------------------------------------------------

class Room:
    pass


def block(c, x0, x1, yf, turn, high, rows):
    """One block of rooms. Rows stand behind each other and share the wall between; each is cut into rooms where it likes."""
    s, far = NEAR[c], FAR[c]
    mid = ((x0 + x1) / 2, yf + 5)
    rot = Matrix.Rotation(math.radians(turn), 2)
    def world(x, y): p = rot @ Vector((x - mid[0], y - mid[1])); return Vector((p.x + mid[0], p.y + mid[1]))
    # where the rooms are cut, on the front and on the back of every row: not above each other, so no corner is square
    depth, cutsf, cutsb, y = [yf], [], [], yf
    for d, n, _ in rows:
        a, b = x0 + rnd.uniform(-.1, .55), x1 - rnd.uniform(-.1, .55)
        w = [rnd.uniform(.75, 1.3) for _ in range(n)]; acc = [0]
        for q in w: acc.append(acc[-1] + q / sum(w))
        cutsf.append([a + (b - a) * q for q in acc]); cutsb.append([q + rnd.uniform(-.28, .28) for q in cutsf[-1]])
        y += d; depth.append(y)
    lines = []
    for r in range(len(rows) + 1):   # the nodes of each long wall: cuts of both rows, those that nearly meet made one
        pts = sorted(set((cutsb[r - 1] if r else []) + (cutsf[r] if r < len(rows) else [])))
        keep = [pts[0]]
        for p in pts[1:]:
            if p - keep[-1] > .55: keep.append(p)
        near = lambda q: min(keep, key=lambda k: abs(k - q))
        if r: cutsb[r - 1] = [near(q) for q in cutsb[r - 1]]
        if r < len(rows): cutsf[r] = [near(q) for q in cutsf[r]]
        lines.append([(p, world(p, depth[r] + rnd.uniform(-.24, .24))) for p in keep])
    node = [dict(l) for l in lines]
    lean = Vector((rnd.uniform(-.012, .012), rnd.uniform(0, .02)))
    def shift(q): h = q.z - COURT; return Vector((q.x + lean.x * h, q.y + lean.y * h, q.z))

    grid, below = [], []
    for r, (d, n, up) in enumerate(rows):
        row = []
        for j in range(n):
            m = Room(); m.quad = (node[r][cutsf[r][j]], node[r][cutsf[r][j + 1]], node[r + 1][cutsb[r][j + 1]], node[r + 1][cutsb[r][j]])
            m.mid = sum(m.quad, Vector((0, 0))) / 4; m.y = m.mid.y
            m.base = course(max(ground(*p) for p in m.quad) + .02, True)
            if r and row: m.base = row[0].base
            m.up = min(4, max(1, up + rnd.choice((0, 0, 0, 1, -1) if up > 1 else (0, 0, 0, 1))))
            m.high = high
            shelter = ease(m.y, -17.6, -9.5)
            m.kind = 'low' if m.y < -16.6 else 'roof' if rnd.random() < .24 + .6 * shelter else 'open'
            if m.kind == 'roof': m.level = course(m.base + m.up * high); m.wall = m.level + rnd.choice((.15, .3, .3, .45))
            elif m.kind == 'open': m.level = m.base; m.wall = m.base + m.up * high * rnd.uniform(.62, 1.02)
            else: m.level = m.base; m.wall = m.base + rnd.uniform(.45, 1.15)
            m.roof = m.level if m.kind == 'roof' else None
            row.append(m)
        grid.append(row)

    def raise_wall(nodes, sides, ends, front):
        """A wall whose neighbours change along it: sides(u) gives the rooms in front and behind (None: the open ground)."""
        w = Wall(nodes, shift=shift, ends=ends); seed = rnd.random() * 90
        spans = []
        def level(m, u): p, _ = w.base(min(w.long, max(0, u))); return m.level - (.06 if m.roof else .12) if m else ground(p.x, p.y) - (.22 if p.y > -16.8 else 1.0)      # deeper where the fill has run out through the broken front
        def top(u):
            p, _ = w.base(min(w.long, max(0, u)))      # the thickness of a taller neighbour's side wall belongs to this wall too
            rooms = [m for q in (0, -.18, .18) for m in sides(min(w.long, max(0, u + q))) if m]
            t = max(m.wall for m in rooms); worn = 1 - ease(p.y, -17.5, -5.5)
            bite = max(0, n1(u / 1.9, seed) + .12) * 3.4 * worn + max(0, n1(u / .55, seed, 5)) * .75 * (.3 + worn)
            edge = min(1, min(u, w.long - u) / 1.2 + .35) if w.long < 5 else 1      # corners hold longest
            t -= bite * edge
            low = max([m.roof + .06 for m in rooms if m.roof] + [min(m.base for m in rooms) + (.16 if p.y < -16 else .5)])
            return course(max(t, low), t < low)
        # openings: into a room from whatever lower ground or roof lies before it
        for a, b, front_room, back_room in ends_of(w, sides):
            for into, off, room in ((back_room, front_room, -1), (front_room, back_room, 1)):
                if not into or b - a < 1.15: continue
                if room > 0 and front and off: continue
                stand = off.level if off else ground(*w.base((a + b) / 2)[0]); done = 0
                for k in range(into.up):
                    f = into.base + k * high
                    if f < stand - .35: continue
                    if off and off.kind != 'roof' and f < off.base + .1 and rnd.random() < .5: continue
                    if room > 0 or not front:
                        if rnd.random() < .45: w.hole(rnd.uniform(a + .5, b - .5), f + rnd.uniform(.85, 1.1), .3, .4, room=room if into.roof else 0)
                        continue
                    want = .92 if done == 0 else .5; u = rnd.uniform(a + .62, b - .62) if b - a > 1.3 else (a + b) / 2; got = None
                    if rnd.random() < want:
                        wide, tall = rnd.uniform(.46, .58), rnd.uniform(.88, 1.08); tee = rnd.random() < .3 and b - a > 1.7
                        if tee: u = min(b - .75, max(a + .75, u))
                        z = f + rnd.uniform(.32, .46); w.hole(u, z, wide, tall, tee, room if into.roof else 0, rnd.uniform(.8, 1.6)); got = u; done += 1
                        spans.append((u, z + tall, wide * (1.7 if tee else 1), into))
                    for _ in range(2):
                        q = rnd.uniform(a + .42, b - .42)
                        if (got is None or abs(q - got) > .82) and rnd.random() < .5: w.hole(q, f + rnd.uniform(.8, 1.15), rnd.uniform(.26, .36), rnd.uniform(.32, .44), room=room if into.roof else 0); break
        import copy
        f = copy.copy(w); f.holes = list(w.holes); foot = lambda u: level(sides(u)[0], u)
        def back(u):      # the outer face of the last wall looks at the rock: only its top edge is made
            a, b = sides(u); return level(b, u) if b or not front or not a else top(u) - .5
        ruined = w.base(w.long / 2)[0].y < -13
        w.build(s, top, foot, back, .5 if ruined else .8, .5 if ruined else .6, joints=front)
        f.build(far, lambda u: sorted(top(u + q) for q in (-.4, 0, .4))[1], foot, back, 1.35, 99, True)
        for u, z, wide, into in spans:
            if any(h[0][0][0] < u < h[0][-1][1] for h in w.holes) and w.top_at(u) > z + .15:
                lintel(s, w, u, z - .005, wide + grain.uniform(.24, .5), 1, grain.choice(('rock', 'timber')))
                if grain.random() < .42 and into.roof: s.soot.append(dict(at=tuple(w.on(u, z - .1, 1)), dir=(0, 0, 1), width=grain.uniform(.22, .4), length=grain.uniform(1.0, 2.4), strength=grain.uniform(.6, 1)))
        return w

    def ends_of(w, sides):
        """The stretches of a wall between which the rooms on either side stay the same."""
        cut = [0.0] + [a for a in w.at[1:-1]] + [w.long]
        return [(a, b, *sides((a + b) / 2)) for a, b in zip(cut, cut[1:]) if b - a > .3]

    def find(r, x, cuts):
        if not 0 <= r < len(rows): return None
        q = cuts[r]
        for j in range(len(q) - 1):
            if q[j] <= x < q[j + 1]: return grid[r][j]
        return None

    for r, l in enumerate(lines):
        nodes = [p for _, p in l]; a, b = (nodes[1] - nodes[0]).normalized(), (nodes[-1] - nodes[-2]).normalized()
        nodes[0] = nodes[0] - a * THICK / 2; nodes[-1] = nodes[-1] + b * THICK / 2
        xs = [x for x, _ in l]
        def sides(u, r=r, xs=xs, w=[None]):
            if w[0] is None: w[0] = Wall(nodes).at
            k = min(len(xs) - 2, max(0, bisect.bisect_right(w[0], u) - 1)); x = (xs[k] + xs[k + 1]) / 2
            return find(r - 1, x, cutsb), find(r, x, cutsf)
        w = raise_wall(nodes, sides, True, True); lines[r] = w
        for a, b, front, back in ends_of(w, sides):
            stand = front.level if front else ground(*w.base((a + b) / 2)[0])
            if back:
                for k in range(1, back.up + 1):
                    z = back.base + k * high - .13
                    if z < stand + .5 or z > max(w.top): continue
                    if k == back.up or grain.random() < .5: beams(s, w, a + .2, b - .2, z, 1, .15 if back.roof else .45)
            if front and not front.roof:   # the wall of the room behind a fallen roof: its beam line shows
                for k in range(1, front.up + 1): beams(s, w, a + .2, b - .2, front.base + k * high - .1, 1, .62, (.12, .5))
            if back and back.y > -15.5 and b - a > 1.4:
                for _ in range(3):
                    if grain.random() < .42:
                        side = grain.random() < .5; z = stand + grain.uniform(.3, 1.5 if not front else 1.3)
                        plaster(s, w, a + grain.uniform(.3, .8) if side else b - grain.uniform(.3, .8), z, grain.uniform(.4, 1.1), grain.uniform(.25, .7), 1)
        if r >= len(rows) - 2:   # smoke gathered under the rock: the highest walls are the blackest
            for _ in range(3):
                u = grain.uniform(0, w.long); s.soot.append(dict(at=tuple(w.on(u, max(w.top) + .2, 1)), width=grain.uniform(.9, 1.8), length=grain.uniform(1.2, 2.2), strength=grain.uniform(.35, .7)))

    for r, row in enumerate(grid):
        for j in range(len(row) + 1):
            a, b = node[r][cutsf[r][j]], node[r + 1][cutsb[r][j]]; d = (b - a).normalized()
            left, right = row[j - 1] if j else None, row[j] if j < len(row) else None
            # going back, the right-hand side is the front: the room at greater x
            w = raise_wall([a + d * .16, b - d * .16], lambda u: (right, left), True, False)
            for m, side in ((right, 1), (left, -1)):
                if m and not m.roof and m.kind == 'open' and grain.random() < .6: plaster(s, w, grain.choice((.7, w.long - .7)), m.base + grain.uniform(.5, 1.4), grain.uniform(.4, .8), grain.uniform(.3, .7), side)
        for m in row: furnish(s, far, m, lines[r], lines[r + 1])
    return grid


def furnish(s, far, m, before, behind):
    """A room's roof, or what lies on the floor where the roof is gone."""
    a, b, c, d = m.quad
    inside = lambda u, v: a.lerp(b, u).lerp(d.lerp(c, u), v)
    if m.roof:
        z = lambda x, y: m.roof + .035 * n1(x * .9, y * .9) - .02
        sheet(s, a, b, c, d, 4, 4, z, 'plaster'); sheet(far, a, b, c, d, 1, 1, lambda x, y: m.roof, 'plaster')
        if grain.random() < .42 and (b - a).length > 2.2:   # the hatch: a frame of flat stones and the ladder's poles
            p, turn = inside(grain.uniform(.35, .65), grain.uniform(.4, .6)), math.atan2((b - a).y, (b - a).x)
            f = T((p.x, p.y, m.roof)) @ Matrix.Rotation(turn, 4, 'Z')
            for x, y, w, l in ((-.42, 0, .2, 1.0), (.42, 0, .2, 1.0), (0, -.42, .66, .2), (0, .42, .66, .2)): stone(s, f @ T((x, y, .05)), (w, l, .19), wild=.08)
            s.quad(*[f @ Vector(q) for q in ((-.36, -.36, .045), (.36, -.36, .045), (.36, .36, .045), (-.36, .36, .045))], 'dark')
            q0, q1 = f @ Vector((0, -.18, .03)), f @ Vector((0, .3, 1.35)); ladder(s, q0, q1, .42, sides=4)
        elif grain.random() < .3:
            p = inside(.3, .4); woodpile(s, p.x, p.y, m.roof, grain.random() * 3, 5)
        for _ in range(grain.randrange(3)):
            p, k = inside(grain.uniform(.1, .9), grain.uniform(.1, .9)), block_size(.8); stone(s, lie(p.x, p.y, m.roof, k), k)
        return
    drift = lambda x, y: m.base + .10 + .22 * max(0, n1(x * .7, y * .7, 3)) + .04 * n1(x * 2, y * 2)
    sheet(s, a, b, c, d, 5, 5, drift, 'earth'); sheet(far, a, b, c, d, 1, 1, lambda x, y: m.base + .15, 'earth')
    heap = Vector((grain.uniform(.2, .8), grain.uniform(.15, .8)))
    for _ in range(grain.randrange(4, 9) + 3 * (m.y < -15)):
        u, v = min(.9, max(.1, grain.gauss(heap.x, .22))), min(.9, max(.1, grain.gauss(heap.y, .22))); p, k = inside(u, v), block_size(grain.uniform(.7, 1.15))
        stone(s, lie(p.x, p.y, drift(p.x, p.y), k), k)
    if m.kind == 'open':
        top = m.base + m.high - .12   # beams that stayed, one end let go of some
        for k in range(grain.randrange(2, 6)):
            u = grain.uniform(.12, .88); p, q = inside(u, .04), inside(u + grain.uniform(-.03, .03), .96)
            if behind.over(q) < top + .1: continue
            fell = before.over(p) < top + .1 or grain.random() < .25
            pole(s, ((p.x, p.y, m.base + .25 if fell else top), ((p.x + q.x) / 2, (p.y + q.y) / 2, (m.base + .25 + top) / 2 if fell else top - .03), (q.x, q.y, top)), grain.uniform(.06, .085), cap=(True, True))


# ---- towers ---------------------------------------------------------------------------------------------------------------------------------------------

def towers():
    import copy
    x, y, r, high = ROUND; s, far, foot = NEAR[chunk(x)], FAR[chunk(x)], ground(x, y)
    def shift(q):   # drawn in towards the top with a little belly, and leaning a hand's width
        h = (q.z - foot) / high; k = 1 - .19 * h + .05 * math.sin(h * 3)
        return Vector((x + (q.x - x) * k + .17 * h, y + (q.y - y) * k + .06 * h, q.z))
    ring = lambda n: [(x + r * (1 + .02 * math.sin(3 * a)) * math.cos(a), y + r * math.sin(a)) for a in (math.tau * k / n + math.pi / 2 for k in range(n))]
    w = Wall(ring(26), closed=True, shift=shift); at = lambda deg: ((deg - 90) % 360) / 360 * w.long     # 270 is straight to the front
    holes = [(262, .35, .5, 1.05, True), (296, 2.75, .32, .44, False), (246, 2.95, .3, .36, False), (276, 4.35, .46, .84, False), (232, 4.75, .28, .36, False), (312, 4.95, .28, .36, False), (255, 6.45, .3, .4, False), (287, 6.6, .34, .42, False), (222, 6.6, .26, .34, False), (325, 6.5, .28, .36, False)]
    top = lambda u: foot + high - max(0, n1(u / 1.5, 3.3) + .12) * 1.5 - (.62 if abs(u - at(300)) < .7 else 0)
    for deg, z, a, b, tee in holes: w.hole(at(deg), course(foot) + z, a, b, tee)
    f = Wall(ring(12), closed=True, shift=shift); f.holes = [([tuple(q * (f.long / w.long if i < 2 else 1) for i, q in enumerate(bar)) for bar in bars], *rest) for bars, *rest in w.holes]
    roof = foot + high - 1.35
    w.build(s, top, lambda u: foot - .3, lambda u: roof - .1, .52, .5); f.build(far, top, lambda u: foot - .3, lambda u: roof, 9, 99, True)
    for soup, n in ((s, 14), (far, 8)):
        p = [shift(Vector((x + r * math.cos(math.tau * k / n), y + r * math.sin(math.tau * k / n), roof))) for k in range(n)]; soup.flat(p, [tuple(range(n))], 'plaster')
    for z, gone in ((2.0, .7), (3.95, .35), (5.85, .55)): beams(s, w, at(200), at(340), foot + z, 1, gone, (.2, .42))
    for deg, z, a, b, tee in holes[:1] + holes[3:4]:
        lintel(s, w, at(deg), course(foot) + z + b, a * (1.7 if tee else 1) + .35, 1, 'rock')
        s.soot.append(dict(at=tuple(w.on(at(deg), foot + z + b, 1)), dir=(0, 0, 1), width=.3, length=1.7, strength=.8))
    plaster(s, w, at(318), foot + 1.3, .8, .75, 1); proud(s, w, 9, 1)

    x, y, side, high = SQUARE; s, far, foot = NEAR[chunk(x)], FAR[chunk(x)], course(ground(x, y))
    def shift(q):
        h = (q.z - foot) / high; k = 1 - .10 * h
        return Vector((x + (q.x - x) * k - .10 * h, y + (q.y - y) * k + .14 * h, q.z))
    h = side / 2; turn = Matrix.Rotation(.07, 2)
    c = [turn @ Vector(p) + Vector((x, y)) for p in ((h, h + .1), (-h, h - .1), (-h - .05, -h), (h + .1, -h + .12))]   # counter-clockwise, the front is the third side
    w = Wall(c, closed=True, shift=shift); f = Wall(c, closed=True, shift=shift); a, b = w.at[2], w.at[3]
    storey = high / 4.15; doors = []
    for k in range(4):
        z = foot + k * storey; wide = k in (0, 2)
        u = a + (.42 + .15 * (k % 2)) * (b - a)
        for q in (w, f):
            if wide: q.hole(u, z + .45, .5, 1.02, k == 2)
            else: q.hole(u - .5, z + .8, .32, .42); q.hole(u + .75, z + .92, .3, .38)
            if wide: q.hole(b - .55, z + 1.0, .28, .36)
            q.hole(w.at[1] + 1.1 + .4 * (k % 2), z + .9, .3, .4); q.hole(b + 1.5 - .3 * (k % 2), z + .9, .3, .4)
        if wide: doors.append((u, z + 1.47, k == 2))
    gap = lambda u: 1.5 * max(0, 1 - abs(u - b - .5) / 1.5)     # one corner has come down
    top = lambda u: foot + high - gap(u) - max(0, n1(u / 1.3, 8.8)) * .8
    roof = foot + high - 1.75
    w.build(s, top, lambda u: foot - .3, lambda u: roof - .1, .52, .5); f.build(far, top, lambda u: foot - .3, lambda u: roof, 1.1, 99, True)
    p = [shift(Vector((*q, roof))) for q in c]
    for soup in (s, far): soup.flat(p, [(0, 1, 2, 3)], 'plaster')
    for k in (1, 2, 3): beams(s, w, a + .3, b - .3, foot + k * storey - .02, 1, .2 if k < 3 else .5)
    for u, z, tee in doors:
        lintel(s, w, u, z, 1.15 if tee else .85, 1, 'timber'); s.soot.append(dict(at=tuple(w.on(u, z, 1)), dir=(0, 0, 1), width=.34, length=1.8, strength=.85))
    plaster(s, w, a + 1.0, foot + 3.9, 1.0, .32, 1); plaster(s, w, b - .5, foot + 8.1, .75, .4, 1)
    proud(s, w, 9, 1)


# ---- the ledge ------------------------------------------------------------------------------------------------------------------------------------------

BREACH = ((-31.5, 1.7, 1.5), (-9.3, 2.0, 1.75), (16.6, 1.8, 1.35), (34.2, 2.2, 1.7), (43.6, 1.5, .8), (-43.7, 1.3, .9))    # where the front has come down: x, half width, how deep
TERRACE = ((-29.0, -23.2), (-18.5, -11.8), (1.5, 8.2), (20.2, 28.4), (36.6, 41.0))   # lower walls before it


def ledge():
    """The retaining walls along the front, the fill behind them, the skirt of dust and fallen stone below."""
    x = -46.0
    while x < 46:
        FRONT.append((x, -21.6 + 2.7 * (x / 46) ** 2 + rnd.uniform(-.45, .45)))
        x += rnd.uniform(2.2, 5.0)
        if 46 - x < 2: x = 46
    FRONT.append((46.0, -18.8))
    for c in CUTS:   # a node on every chunk's edge
        FRONT.append((c, front_y(c))); FRONT.sort()
    broken = lambda x: max((d * max(0, 1 - abs(x - c) / w) ** .7 for c, w, d in BREACH), default=0)
    def crest(x):
        g = ground(x, front_y(x) + .3)
        return max(.15, course(g + .28 + .75 * n1(x / 2.7, 3) + .3 * n1(x / .6, 8) - broken(x) * (1.05 + .3 * n1(x * 2, 1))))
    edge = (-46.0, *CUTS, 46.0)
    reach = lambda x: 1.5 + .45 * n1(x / 2.6, 12) + .5 * broken(x)
    def skirt(x, t):   # height of the dust and stone at t = 0 (the wall) .. 1 (the toe)
        return max(0, (.28 + .28 * max(0, n1(x / 2.2, 6)) + .55 * broken(x)) * (1 - t) ** 1.25 + .06 * n1(x, t * 2, 2) * (1 - t))
    for c in range(5):
        s, far = NEAR[c], FAR[c]
        nodes = [p for p in FRONT if edge[c] - 1e-6 <= p[0] <= edge[c + 1] + 1e-6]
        shift = lambda q: Vector((q.x, q.y + .09 * q.z, q.z))      # battered back against the fill
        for soup, step, row, f in ((s, .38, .5, False), (far, 1.6, 99, True)):
            w = Wall(nodes, .45, shift=shift, ends=c in (0, 4)); X = lambda u: w.base(min(w.long, max(0, u)))[0].x
            w.build(soup, lambda u: crest(X(u)), lambda u: 0, lambda u: min(crest(X(u)) - .5, 1.1), step, row, f)
            if not f: proud(s, w, 60, 1)
        for soup, dx, m in ((s, 1.0, 20), (far, 1.5, 4)):
            n = round((edge[c + 1] - edge[c]) / dx); vs, fs = [], []
            for j in range(m + 1):
                for i in range(n + 1):
                    x = edge[c] + (edge[c + 1] - edge[c]) * i / n; y0 = front_y(x) + .12; y = y0 + (-1.0 - y0) * j / m
                    z = ground(x, y)
                    if j < 3: z = min(z, min(crest(x + q * dx) for q in (-1, -.5, 0, .5, 1)) - .06 + j * .42 * 20 / m)      # never above the broken wall it lies against
                    vs.append((x, y, max(0, z)))
            for j in range(m):
                for i in range(n):
                    k = j * (n + 1) + i; q = (k, k + 1, k + n + 2, k + n + 1)
                    def close(a, b): return math.hypot(max(vs[q[0]][0] - a, 0, a - vs[q[1]][0]), max(min(vs[q[0]][1], vs[q[1]][1]) - b, 0, b - max(vs[q[2]][1], vs[q[3]][1])))
                    if any(close(a, b) < r + .12 for a, b, r, *_ in STORES): continue
                    fs.append(q)
            soup.flat(vs, fs, 'earth')
            n, m = (n, 3) if soup is s else (n, 1); vs = []
            for j in range(m + 1):
                for i in range(n + 1): x = edge[c] + (edge[c + 1] - edge[c]) * i / n; t = 1 - j / m; vs.append((x, max(-24, front_y(x) - .1 - t * reach(x)), skirt(x, t) if t < 1 else 0))
            soup.flat(vs, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], 'earth')
        x = edge[c] + .2
        while x < edge[c + 1] - .2:   # the spill: thick under a breach, a few stones elsewhere
            b = broken(x)
            if b > .5:      # more of it stuck in the gap itself
                for _ in range(2): k = block_size(1.1); yy = front_y(x) + rnd.uniform(-.1, 1.3); stone(s, lie(x, yy, min(ground(x, yy), crest(x) + (yy - front_y(x)) * .42) - .05, k, .3), k)
            for _ in range(1 + (b > .2) + 2 * (b > .8) + (rnd.random() < .5)):
                t, k = min(1.1, abs(rnd.gauss(.1, .5))), block_size(rnd.choice((.8, 1, 1.1, 1.5 if b > .3 else 1)))
                xx = x + rnd.uniform(-.2, .2); yy = max(-23.8, front_y(xx) - .3 - t * reach(xx))
                stone(s, lie(xx, yy, skirt(xx, min(1, t)), k, .35), k)
            x += rnd.uniform(.2, .42)
        for _ in range(26):   # and what is left lying on the courts
            x, k = rnd.uniform(edge[c] + .4, edge[c + 1] - .4), block_size(rnd.uniform(.6, 1)); y = front_y(x) + rnd.uniform(.7, 1) ** 2 * rnd.uniform(.6, 5)
            if all(math.hypot(x - a, y - b) > r + .5 for a, b, r, *_ in STORES): stone(s, lie(x, y, ground(x, y), k), k)
    for a, b in TERRACE:   # a lower court, knee to breast high, on the ledge itself
        s, far, z = NEAR[chunk((a + b) / 2)], FAR[chunk((a + b) / 2)], rnd.choice((.9, 1.05, 1.2))
        deep = lambda x: max(-23.75, front_y(x) - 1.75 + .3 * n1(x / 1.5, 21))
        n = 4; xs = [a + (b - a) * k / n for k in range(n + 1)]
        nodes = [(a - .1, front_y(a) - .1)] + [(x, deep(x)) for x in xs] + [(b + .1, front_y(b) - .1)]
        for soup, step, row, f in ((s, .38, .5, False), (far, 2, 99, True)):
            w = Wall(nodes, .4, ends=False); seed = a
            w.build(soup, lambda u: max(z, z + .4 - max(0, n1(u / 1.1, seed) + .1) * 1.1), lambda u: 0, lambda u: z - .5, step, row, f)
        vs = [(x, y, z - .02 + .05 * n1(x, y)) for t in (0, .5, 1) for x in xs for y in [deep(x) + .1 + t * (front_y(x) - deep(x))]]
        s.flat(vs, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in (0, 1) for i in range(n)], 'earth')
        far.flat([vs[0], vs[n], vs[-1], vs[2 * n + 2]], [(0, 1, 2, 3)], 'earth')
        for _ in range(9): x, k = rnd.uniform(a, b), block_size(); y = deep(x) - rnd.uniform(-.9, .35); stone(s, lie(x, max(-23.8, y), z if y > deep(x) + .2 else 0, k), k)


def things():
    """Ladders up to the roofs, work places, wood: set by hand where the view goes."""
    g = lambda x, y: ground(x, y) + .02
    for x, y, dy, up in ((-28.1, front_y(-28.1) - 1.25, .75, 2.75), (6.6, front_y(6.6) - .95, .7, 2.7), (22.6, front_y(22.6) - .95, .7, 2.75), (39.3, front_y(39.3) - .95, .75, 2.6)):
        z = 1.0; ladder(NEAR[chunk(x)], (x, y, z), (x + .12, y + dy, up), over=.55)
    for x, y, dx, dy, h in ((-37.9, -15.6, .1, .75, 2.5), (-19.2, -15.5, -.1, .75, 2.7), (-13.9, -17.75, .2, .55, 2.0), (3.3, -15.85, .15, .7, 2.5), (6.1, -15.9, -.1, .75, 2.6), (24.2, -15.4, 0, .75, 2.6), (11.3, -15.8, .1, .72, 2.4), (41.9, -14.7, .2, .7, 2.5)):
        ladder(NEAR[chunk(x)], (x, y, g(x, y)), (x + dx, y + dy, g(x, y) + h), over=.4)
    for x, y, a in ((-36.6, -16.6, .3), (-18.6, -16.9, -.2), (2.2, -16.4, .1), (7.4, -16.6, .4), (22.9, -16.3, -.3), (10.9, -17.4, .1), (11.7, -17.5, .15)): grinder(NEAR[chunk(x)], x, y, g(x, y), a)
    for x, y, a in ((-42.4, -16.0, .1), (-17.4, -17.6, 1.4), (12.2, -14.6, 1.5), (28.7, -16.2, .15)): woodpile(NEAR[chunk(x)], x, y, g(x, y), a)


# ---- the single pieces -------------------------------------------------------------------------------------------------------------------------------------

def roof_slab(name, size, seed, planes, fine=1.12):
    """A plate that fell from the rock roof: one face is the old curved skin, the others clean breaks along flat planes."""
    r = random.Random(seed); L, W, H = size
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    for a, far, tip in planes:   # corners split off along joints
        n = Vector((math.cos(a), math.sin(a), tip)).normalized()
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * far, plane_no=n, clear_outer=True)
        bmesh.ops.contextual_create(bm, geom=[e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.035, segments=1, profile=.6, affect='EDGES')
    lip = Vector((math.cos(seed), math.sin(seed), 0))      # along this line a flake of the old skin came away first
    for q in (.12, .17): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=lip * W * q, plane_no=lip)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for _ in range(7):
        long = [e for e in bm.edges if e.calc_length() > fine]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for v in bm.verts:
        p = v.co.copy(); t = p.z / H + .5
        v.co.z += t * (-.26 * (p.x / L * 2) ** 2 - .16 * (p.y / W * 2 - .3) ** 2) * H      # the old skin bulges
        if t > .8 and p.dot(lip) > W * .145: v.co.z -= .22 + .05 * n1(p.x, p.y, seed)
        if t < .3: v.co.z += .10 * math.floor(1.5 + 2.2 * n1(p.x / 2.8, p.y / 2.8, seed)) - .1                             # the underside broke in flakes
        v.co += drift3(p / 1.1 + Vector((seed, 0, 0))) * .045 + drift3(p / .4) * .015
    bm.transform(hk.turned(r.uniform(5, 9), r.uniform(-8, 8), 0))
    low = sorted(v.co.z for v in bm.verts)[len(bm.verts) // 12]
    for v in bm.verts: v.co.z = max(0, v.co.z - low)       # it lies bedded in the dust: the lowest corner is flat
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    order = sorted(bm.verts, key=lambda v: tuple(v.co)); at = {v: i for i, v in enumerate(order)}      # the cutting gives them in another order every run
    vs, fs = [v.co.copy() for v in order], []
    for f in bm.faces: q = [at[v] for v in f.verts]; k = q.index(min(q)); fs.append(tuple(q[k:] + q[:k]))
    fs.sort(); bm.free()
    s = Soup(); s.flat(vs, fs, 'rock'); return s.build(name)


def pieces():
    s = Soup(); ladder(s, (0, 0, 0), (0, .001, 2.9), lash=True, sides=6, over=.0); a = s.build('ladder')
    b = roof_slab('slab_a', (8.6, 5.2, 1.9), 11, ((.7, 3.75, .1), (2.6, 3.9, -.1), (4.1, 3.0, .12), (5.75, 4.0, -.08)))
    c = roof_slab('slab_b', (5.6, 4.1, 1.5), 29, ((.5, 2.55, -.12), (2.2, 2.2, .1), (3.75, 2.5, .1), (5.1, 2.3, -.1)), .8)
    s, up = Soup(), lambda x, y: .22 * max(0, 1 - (x * x + y * y) / 2.0) + .05 * max(0, n1(x * 1.5, y * 1.5, 4)) * max(0, 1 - (x * x + y * y) / 2.2)
    n = 14; ring = [(q * (1 + .16 * n1(k * .8, 9)) * math.cos(math.tau * k / n), q * (1 + .16 * n1(k * .8, 9)) * math.sin(math.tau * k / n)) for q in (1.4, .95, .5) for k in range(n)]
    s.flat([(x, y, up(x, y) if i >= n else 0) for i, (x, y) in enumerate(ring)] + [(0, 0, up(0, 0))], [(j * n + k, j * n + (k + 1) % n, j * n + n + (k + 1) % n, j * n + n + k) for j in (0, 1) for k in range(n)] + [(2 * n + k, 2 * n + (k + 1) % n, 3 * n) for k in range(n)], 'earth')
    for k in range(46):
        q, t = 1.32 * rnd.random() ** .6, rnd.random() * math.tau; size = block_size(rnd.choice((.6, .8, 1, 1.35)) * (1.15 - q * .25)); x, y = q * math.cos(t), q * math.sin(t)
        stone(s, lie(x, y, up(x, y) + (.09 if q < .6 and k % 2 else 0), size, .35), size)
    return [a, b, c, s.build('rubble')]


def shade(ob, angle):
    """hk.shade, but the dark insides stay in one piece: nobody sees their corners, and shared corners are a third of the size."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    lim, dark, mud = math.radians(angle), me.materials.find('dark'), me.materials.find('plaster')      # torn mud has a soft edge, and a five-sided pole is round
    rod = bm.faces.layers.bool.get(hk.NOWEAR)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and (e.calc_face_angle(0) < lim or all(f.material_index == dark for f in e.link_faces) or e.calc_face_angle(0) < 1.32 and (all(f.material_index == mud for f in e.link_faces) or all(f[rod] for f in e.link_faces)))
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def main():
    a = hk.args(); rays = int(a[2]) if len(a) > 2 else 72
    hk.reset()
    ledge()
    rooms = [m for b in BLOCKS for row in block(*b) for m in row]
    towers()
    for i, q in enumerate(STORES): store(i, *q)
    things()
    print(f'VILLAGE {len(rooms)} rooms in plan, {sum(m.up for m in rooms)} with their storeys, {sum(m.roof is not None for m in rooms)} roofs whole, highest {max(max(p[2] for p in s.v) for s in NEAR):.1f} m')
    near = [s.build(f'village_{i + 1}') for i, s in enumerate(NEAR)]; far = [s.build(f'village_{i + 1}_far') for i, s in enumerate(FAR)]
    for i, o in enumerate(near + far): shade(o, 40)
    for i, o in enumerate(near): hk.bake_masks(o, stains=NEAR[i].soot, rays=rays, extra=near[max(0, i - 1):i] + near[i + 1:i + 2])
    for i, o in enumerate(far): hk.bake_masks(o, stains=NEAR[i].soot, rays=rays, extra=far[max(0, i - 1):i] + far[i + 1:i + 2])
    single = pieces()
    for o in single: shade(o, 32); hk.bake_masks(o, rays=rays)
    for i in (1, 2):
        single.append(hk.far_copy(single[i], 90))
    hk.export_glb([o for p in zip(near, far) for o in p] + single, os.path.join(a[0], 'village.glb'))


main()
