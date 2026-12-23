# tools/blender/solarfarm/_parts.py: what the solar farm's builders share. Lengths here are written in the FILE's frame (x, y up, z), which is the area's own.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

RND = random.Random(12)


def P(x, y, z):
    """A point of the file's frame, in Blender's."""
    return (x, -z, y)


def T(x, y, z):
    return Matrix.Translation(P(x, y, z))


def box(x0, x1, y0, y1, z0, z1, mat, bevel=.004, cuts=0, turn=None):
    """A box from corner to corner."""
    m = T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    longest = max(x1 - x0, y1 - y0, z1 - z0)
    # the masks are kept at the points: a bar whose two ends are buried in other parts needs points between them, or it is all shade
    if not cuts and bevel and longest > .7: cuts = min(10, math.ceil(longest / .5))
    return hk.box((x1 - x0, z1 - z0, y1 - y0), bevel, mat, m @ turn if turn else m, cuts=cuts)


def spaced(points, step=1.2, clear=.08):
    """The same line with points along it: one just clear of each end, for the masks (a buried end is all shade), and no run longer than step."""
    out = [Vector(points[0])]
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        l = (b - a).length
        if l > 4 * clear:
            ts = [clear / l] + [k / math.ceil(l / step) for k in range(1, math.ceil(l / step))] + [1 - clear / l]
            out += [a.lerp(b, t) for t in ts]
        out.append(b)
    return out


def tube(points, r, sides=8, mat='steel', fine=True, **kw):
    return hk.tube([P(*p) for p in (spaced(points) if fine else points)], r, sides, mat, **kw)


def upright(x, y0, y1, z, r, sides=10, mat='steel', r1=None):
    """A round post."""
    r1 = r if r1 is None else r1
    side = [(q.x, q.y) for q in spaced([(r, y0, 0), (r1, y1, 0)])]
    return hk.lathe([(0, y0), *side, (0, y1)], sides, mat, T(x, 0, z), nowear=True)


def boards(x0, x1, y0, y1, z0, z1, high=.2, give=.0025, bevel=.002):
    """A concrete wall cast against planks: one course to a plank, no two quite in line, a fine lip between them."""
    n = max(1, round((y1 - y0) / high))
    out = []
    for i in range(n):
        a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
        g = RND.random() * give
        # long planks end somewhere: two lengths to a course, met at a different place each time
        long_x = x1 - x0 > z1 - z0
        t = .3 + .4 * RND.random()
        for lo, hi in ((0, t), (t, 1)) if max(x1 - x0, z1 - z0) > 6 else ((0, 1),):
            h = g + RND.random() * give * .3
            if long_x: q = (x0 + (x1 - x0) * lo + (h if not lo else 0), x0 + (x1 - x0) * hi - (h if hi == 1 else 0), a, b, z0 + h, z1 - h)
            else: q = (x0 + h, x1 - h, a, b, z0 + (z1 - z0) * lo + (h if not lo else 0), z0 + (z1 - z0) * hi - (h if hi == 1 else 0))
            out.append(box(*q, 'concrete', bevel, cuts=int(max(q[1] - q[0], q[5] - q[4]) / 1.2)))
    return out


def loft(rings, mat='concrete', chamfer=.05):
    """Rectangles with cut corners joined into a tapering member. rings: (centre, side vector, up vector, half width, half depth), lengths in the file's frame."""
    verts, m = [], 8
    for c, u, v, a, b in rings:
        c, u, v = Vector(P(*c)), Vector(P(*u)), Vector(P(*v))
        for s, t in ((a, b - chamfer), (a - chamfer, b), (chamfer - a, b), (-a, b - chamfer), (-a, chamfer - b), (chamfer - a, -b), (a - chamfer, -b), (a, chamfer - b)): verts.append(c + u * s + v * t)
    faces = [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(len(rings) - 1) for k in range(m)]
    faces += [tuple(range(m - 1, -1, -1)), tuple((len(rings) - 1) * m + k for k in range(m))]
    ob = hk.mesh(verts, faces, mat)
    # whichever way round it was written, the faces look outward
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    hk.uv_box(ob)
    return ob


def done(name, parts, stains=(), ground=True, angle=40, reach=3.0):
    ob = hk.join(name, parts)
    hk.shade(ob, angle)
    hk.bake_masks(ob, ground=ground, stains=[dict(s, at=P(*s['at'])) for s in stains], reach=reach)
    return ob
