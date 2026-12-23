# tools/blender/base/buildings.py: THE AIRFIELD'S BUILDINGS. A concrete vault half in the rock (open, shut, its door leaves, what is inside), the control tower,
# the radar ball, a storage bunker and the water tank on legs.
#   blender -b --factory-startup -P tools/blender/base/buildings.py -- app/home/world/assets/base
# Writes buildings.glb: `hangar` (the shell), `hangar_room`, `hangar_shut`, `hangar_doors`, `leaf_back`, `leaf_front`, `inside`, `ctower`, `radar`, `bunker`, `watertank`, each with its `_far`.
# Work frame: front is -Y, the rock's face is y = 0 for the hangars. What the file carries is told in hubkit.py. Every builder takes `far` and makes both versions.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy, bmesh
import numpy as np
import hubkit as hk
from mathutils import Matrix, Vector, noise

T = Matrix.Translation


# ---- small makers -----------------------------------------------------------------------------------------------------------------------------------

def solid(verts, faces, mat):
    """A closed shape from raw lists, its faces turned outward."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.index_update()
    out = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return hk.mesh(verts, out, mat)


def plate(poly, depth, mat='concrete'):
    """A flat outline (3D points) given thickness by the vector `depth`: a fin, a gusset, a stringer."""
    n, d = len(poly), Vector(depth)
    vs = [Vector(p) for p in poly] + [Vector(p) + d for p in poly]
    return solid(vs, [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], mat)


def B(x0, x1, y0, y1, z0, z1, mat='concrete', bevel=0.0):
    """A box by its limits."""
    return hk.box((x1 - x0, y1 - y0, z1 - z0), bevel, mat, T(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)))


def front(x0, x1, y0, y1, z0, z1, mat, sides='xz'):
    """The faces of a box that show when its back (y1) is against something: the front, the two ends ('x'), top and bottom ('z')."""
    V, F, U = [], [], []
    def q(*p):
        i = len(V); V.extend(p); F.append((i, i + 1, i + 2, i + 3)); U.extend((v[0] + (v[1] if v[0] != p[0][0] else 0), v[2] + v[1]) for v in p)
    q((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))
    if 'x' in sides: q((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)); q((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1))
    if 'z' in sides: q((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)); q((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0))
    return hk.mesh(V, F, mat, U)


def beam(a, b, w, h, mat='concrete', step=None, ch=.03, up=(0, 0, 1), rows=1):
    """A straight bar with chamfered edges, `w` across and `h` along `up`; `step` cuts it along, `rows` across its height, so the masks have places to stand."""
    a, b = Vector(a), Vector(b)
    n = max(1, math.ceil((b - a).length / step)) if step else 1
    x, y = w / 2, h / 2
    side = [ch - y + (h - 2 * ch) * k / rows for k in range(rows + 1)]
    sec = [(x, s) for s in side] + [(x - ch, y), (ch - x, y)] + [(-x, s) for s in reversed(side)] + [(ch - x, -y), (x - ch, -y)] if ch else [(x, -y), (x, y), (-x, y), (-x, -y)]
    return hk.sweep([a.lerp(b, k / n) for k in range(n + 1)], sec, mat, up=up)


def skin(P, mat, flip=False, us=None, vs=None):
    """A sheet through a table of points P[i][j]. UV0 follows the sheet: u along i, v along j, in metres, unless given."""
    n, m = len(P), len(P[0])
    if us is None:
        us = [0.0]
        for i in range(1, n): us.append(us[-1] + (Vector(P[i][m // 2]) - Vector(P[i - 1][m // 2])).length)
    if vs is None:
        vs = [0.0]
        for j in range(1, m): vs.append(vs[-1] + (Vector(P[n // 2][j]) - Vector(P[n // 2][j - 1])).length)
    faces, uv = [], []
    for i in range(n - 1):
        for j in range(m - 1):
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if flip: c.reverse()
            faces.append([a * m + b for a, b in c]); uv += [(us[a], vs[b]) for a, b in c]
    return hk.mesh([p for row in P for p in row], faces, mat, uv)


def wall(xs, zs, y, top=None, bottom=None, holes=(), mat='concrete', back=False):
    """An upright wall at `y` facing -Y (or +Y with `back`), cut to run between bottom(x) and top(x), with rectangular holes (x0, x1, z0, z1) on its grid lines."""
    V, F, U, idx = [], [], [], {}
    def v(x, z):
        k = (round(x, 4), round(z, 4))
        if k not in idx: idx[k] = len(V); V.append((x, y, z))
        return idx[k]
    def cut(x, z):
        if top: z = min(z, top(x))
        return max(z, bottom(x)) if bottom else z
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            mx, mz = (a + b) / 2, (c + d) / 2
            if any(h[0] < mx < h[1] and h[2] < mz < h[3] for h in holes): continue
            q = [(a, cut(a, c)), (b, cut(b, c)), (b, cut(b, d)), (a, cut(a, d))]
            q = [p for i, p in enumerate(q) if p != q[i - 1]]
            if len(q) < 3 or max(p[1] for p in q) - min(p[1] for p in q) < .01: continue
            if back: q.reverse()
            F.append([v(*p) for p in q]); U += [(-p[0] if back else p[0], p[1]) for p in q]
    return hk.mesh(V, F, mat, U)


def reveal(h, y0, y1, mat='concrete'):
    """The four cheeks of a hole (x0, x1, z0, z1) from y0 (front) to y1."""
    a, b, c, d = h
    p = lambda x, z: [(x, y0, z), (x, y1, z)]
    ring = [p(a, c), p(b, c), p(b, d), p(a, d), p(a, c)]
    return skin(ring, mat, flip=False)


def lines(a, b, step, *more):
    """Grid lines from a to b no wider apart than `step`, passing through `more`."""
    out = []
    pts = sorted({round(p, 4) for p in (a, b, *more) if a - 1e-6 <= p <= b + 1e-6})
    for p, q in zip(pts, pts[1:]):
        n = max(1, math.ceil((q - p) / step - 1e-6))
        out += [p + (q - p) * k / n for k in range(n)]
    return out + [pts[-1]]


def land(xs, ys, h, mat='sand'):
    """Ground piled up: a sheet over (x, y) lines at height h(x, y)."""
    return skin([[(x, y, h(x, y)) for y in ys] for x in xs], mat, us=xs, vs=ys)


def drift(cx, cy, rx, ry, h, seed=0, n=7):
    """A low heap of blown sand; its rim goes under the ground."""
    P = []
    for i in range(n + 1):
        row = []
        for j in range(n + 1):
            u, v = 2 * i / n - 1, 2 * j / n - 1
            x, y = u * math.sqrt(1 - v * v / 2), v * math.sqrt(1 - u * u / 2)   # the square drawn into a disc
            r = min(1, math.hypot(x, y))
            z = h * (1 - r * r) ** 1.5 * (1 + .5 * noise.noise((x * 2 + seed, y * 2, 3.1))) - .12 * r
            row.append((cx + x * rx, cy + y * ry, z))
        P.append(row)
    return skin(P, 'sand')


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def rail(path, height=1.05, every=1.8, mat='painted', r=.025, mids=1, sides=5):
    """Posts and bars along a path."""
    pts = [Vector(p) for p in path]
    out = [hk.tube([p + Vector((0, 0, height * k / (mids + 1))) for p in pts], r if k > mids else r * .7, sides if k > mids else 4, mat, cap=False) for k in range(1, mids + 2)]
    for a, b in zip(pts, pts[1:]):
        n = max(1, round((b - a).length / every))
        for k in range(n):
            p = a.lerp(b, k / n); out.append(hk.tube([p, p + Vector((0, 0, height))], r, 3, mat, cap=False))
    return out + [hk.tube([pts[-1], pts[-1] + Vector((0, 0, height))], r, 4, mat, cap=False)]


def ladder(a, b, side, w=.45, step=.35, mat='painted'):
    """Two stiles and rungs from a to b, `side` the direction across."""
    a, b, s = Vector(a), Vector(b), Vector(side).normalized() * w / 2
    n = int((b - a).length / step)
    return [hk.tube([a + s * k, b + s * k], .03, 4, mat, cap=False) for k in (-1, 1)] + [
        hk.tube([a.lerp(b, (i + .5) / n) - s, a.lerp(b, (i + .5) / n) + s], .015, 3, mat, cap=False) for i in range(n)]


def tread_of(d):
    """One open tread, a metre wide: its top and its underside, no more."""
    return hk.mesh([(-.5, -d, 0), (.5, -d, 0), (.5, d, 0), (-.5, d, 0), (-.5, -d, -.003), (.5, -d, -.003), (.5, d, -.003), (-.5, d, -.003)], [(0, 1, 2, 3), (7, 6, 5, 4)], 'steel')


def rosette(p, size, rnd, leaves=9):
    """A dry-country plant: stiff leaves out of one root, seen from both sides."""
    V, F = [], []
    for k in range(leaves):
        a = math.tau * (k + rnd.random() * .5) / leaves
        lift, l = rnd.uniform(.35, 1.2), size * rnd.uniform(.7, 1.1)
        d, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)) * size * .1
        q = Vector(p)
        m, e = q + d * l * .5 * math.cos(lift) + Vector((0, 0, l * .6 * math.sin(lift) + .03)), q + d * l * math.cos(lift) + Vector((0, 0, l * math.sin(lift)))
        u = Vector((0, 0, -.004))
        i = len(V); V += [q, m - s, e, m + s, q + u, m - s + u, e + u, m + s + u]; F += [(i, i + 1, i + 2), (i, i + 2, i + 3), (i + 6, i + 5, i + 4), (i + 7, i + 6, i + 4)]      # both sides fold along the same line
    return hk.mesh(V, F, 'scrub', nowear=True)


ROOM = dict(concrete='room', lamp='roomlamp', canvas='roomcanvas', white='roomcanvas')      # the room is lit by its own light: its surfaces have names of their own


def indoors(parts):
    """Give the parts of the room its names; whatever is not listed is roomsteel, and what has a room name already keeps it."""
    for p in parts:
        n = p.data.materials[0].name
        if not n.startswith('room'): p.data.materials[0] = hk.material(ROOM.get(n, 'roomsteel'))
    return parts


def shade(ob, angle=50):
    """hubkit's shading, but a thin bar of three to five sides is smooth all round: it reads as round, and it saves half its vertices."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    bar, lim = bm.faces.layers.bool.get(hk.NOWEAR), math.radians(angle)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        g = e.link_faces
        e.smooth = len(g) == 2 and (e.calc_face_angle(0) < lim or bool(bar and g[0][bar] and g[1][bar] and len(g[0].verts) == 4 == len(g[1].verts)))
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def crisp(ob):
    """Cut the mesh at its corners: an eight-sided thing is not a round one."""
    return hk.modifier(ob, 'EDGE_SPLIT', split_angle=math.radians(35))


def finish(name, parts, stains=(), reach=6.0, rays=48, ground=True):
    ob = shade(hk.join(name, parts))
    return hk.bake_masks(ob, stains=stains, reach=reach, rays=rays, ground=ground)


# ---- the vault --------------------------------------------------------------------------------------------------------------------------------------

A, H, POW, SHELL = 39.0, 23.4, 2.7, .6          # half width and height of the shell's outside; the ribs bring the crown to 24
IN, OUT_Y, FACE, FACE_IN, BACK = 31.0, -34.0, -28.6, -28.1, 60.0      # half the opening; the lip at the crown; the end wall; the back wall
DOOR_H = 17.0
RAILS = (-27.75, -26.85)                        # the two tracks the leaves run in
LEAF = 7.75
RIBS = [-27.2 + 3.55 * k for k in range(8)]


def curve(n, off=0.0):
    """The vault's line from the right foot over to the left, n even steps: (x, z, out x, out z), moved outward by `off` (a number, or a function of height)."""
    fine = []
    for k in range(1201):
        a = math.pi * k / 1200
        c, s = math.cos(a), math.sin(a)
        fine.append((A * math.copysign(abs(c) ** (2 / POW), c), H * max(0, s) ** (2 / POW)))
    run = [0.0]
    for p, q in zip(fine, fine[1:]): run.append(run[-1] + math.dist(p, q))
    out, j = [], 0
    for i in range(n + 1):
        want = run[-1] * i / n
        while j < 1199 and run[j + 1] < want: j += 1
        t = (want - run[j]) / (run[j + 1] - run[j])
        x, z = (fine[j][m] + (fine[j + 1][m] - fine[j][m]) * t for m in (0, 1))
        lo, hi = fine[max(0, j - 2)], fine[min(1200, j + 3)]
        dx, dz = hi[0] - lo[0], hi[1] - lo[1]
        l = math.hypot(dx, dz)
        nx, nz = dz / l, -dx / l
        if i in (0, n): nx, nz = math.copysign(1, x), 0
        d = off(z) if callable(off) else off
        out.append((x + nx * d, z + nz * d, nx, nz))
    return out


def height(x, off=-SHELL):
    """How high the vault's inside is at x."""
    a, h = A + off, H + off
    return h * max(0, 1 - min(1, abs(x) / a) ** POW) ** (1 / POW)


def half(z, off=0.0):
    """Half the vault's width at height z."""
    return (A + off) * max(0, 1 - min(1, max(0, z) / (H + off)) ** POW) ** (1 / POW)


def lip(z):
    """The shell's front edge leans out over the doors toward the crown."""
    return OUT_Y + 2.6 * (1 - min(1, max(0, z) / H)) ** 1.4


def rib_depth(z):
    """Ribs: shallow over the crown, deep fins at the foot."""
    return .6 + 1.9 * (1 - min(1, max(0, z) / H)) ** 1.7


def hoop(y, w, inner, outer, n, mat='concrete', ch=.05):
    """A rib across the vault between two curves (offsets), its outer corners chamfered; the shell hides its fourth side."""
    a, b = curve(n, inner), curve(n, outer)
    sunk = lambda p, first: (p[0], -.4 if first else p[1])
    P = []
    for i in range(n + 1):
        end = i in (0, n)
        q, p = sunk(a[i], end), sunk(b[i], end)
        k = ch / max(.01, math.dist(p, q)) if ch else 0
        m = (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
        row = [(q[0], y - w / 2, q[1]), (m[0], y - w / 2, m[1])]
        if ch: row += [(p[0], y - w / 2 + ch, p[1]), (p[0], y + w / 2 - ch, p[1])]
        P.append(row + [(m[0], y + w / 2, m[1]), (q[0], y + w / 2, q[1])])
    turn = b[n // 2][1] > a[n // 2][1]
    return skin(P, mat, flip=turn)


def bank(side, far):
    """Sand blown up against a flank: nothing at the lip, deep where the vault meets the rock."""
    ys = lines(-31.6, 3, 5 if far else 2.3, -29.5, 0)
    us = [0, .3, .65, 1] if far else [0, .1, .22, .37, .55, .77, 1]
    P = []
    for y in ys:
        t = (y + 31.6) / 34
        h = 7.2 * smooth(t * .85 + .02) ** .8 * (1 + .16 * noise.noise((y * .13, side * 4, 0))) - .15
        h = max(-.1, h)
        x0, reach = half(h, -.3), 3 + h * 2.3
        row = []
        for u in us:
            z = h * (1 - u) ** 1.45 - .5 * u * u + (.28 * noise.noise((y * .35, u * 5, side * 7)) * math.sin(math.pi * u))
            row.append((side * (x0 + reach * u), y, z))
        P.append(row)
    return skin(P, 'sand', flip=side > 0)


def opening_frame(far):
    """The heavy frame round the doors: two piers that widen upward, a deep level lintel, small haunches, steel on the edges things hit."""
    out, y0, y1 = [], -30.9, FACE_IN
    d, my = y1 - y0, (y0 + y1) / 2
    for s in (-1, 1):
        poly = [(s * IN, y0 + .5, -.3), (s * (IN + 1.7), y0 + .5, -.3), (s * (IN + 1.7), y0 + .1, 14.5), (s * (IN + .2), y0, DOOR_H), (s * IN, y0, DOOR_H)]
        if far: out.append(plate(poly, (0, d - .1, 0)))
        else:
            zs = [-.3, .1, .6, 1.2, 1.9, 2.8, 4, 6, 8.5, 11, 13.5, 14.6, 15.5, 16.3, DOOR_H]
            P = []
            for z in zs:
                f = y0 + .9 * (1 - max(0, z) / DOOR_H)
                x, X = s * IN, s * max(IN + .15, min(IN + 1.7, half(z, -.3)))        # the pier's outer edge follows the shell where that comes in over it
                c = s * .06
                P.append([(x, y1, z), (x, f + 1.2, z), (x, f + .06, z), (x + c, f, z), (X - c, f, z), (X, f + .06, z), (X, y1, z)])
            out.append(skin(P, 'concrete', flip=s > 0, us=zs, vs=[0, 1.6, 2.7, 2.78, 4.3, 4.4, 6.9]))
            # steel guards on the inner corner, one length of it bent
            for z, h in ((.05, 1.5), (1.6, 1.4)): out.append(B(*sorted((s * (IN - .03), s * (IN + .28))), y0 + .72 - z * .05, y0 + 1.1, z, z + h, 'painted'))
            out.append(plate([(s * IN, y0 + .35, DOOR_H - 1.6), (s * IN, y0 + .35, DOOR_H), (s * (IN - 1.6), y0 + .35, DOOR_H)], (0, 1.6, 0)))
    # the lintel's ends are cut to the curve of the shell
    sec = [(y1, 0), (y0 - .4, 0), (y0 - .4, 1.5), (y1, 1.5)] if far else [(y1, 0), (y0 + .8, 0), (y0 - .32, 0), (y0 - .4, .08), (y0 - .4, .7), (y0 - .4, 1.42), (y0 - .32, 1.5), (y1, 1.5)]
    n = 1 if far else 20
    P = [[(k * half(DOOR_H + z, -.35), y, DOOR_H + z) for y, z in sec] for k in [2 * i / n - 1 for i in range(n + 1)]]
    out.append(skin(P, 'concrete'))
    if far: return out
    # a slim level slab above the lintel throws a line of shade; short brackets under it
    out.append(beam((-24, -30.4, DOOR_H + 1.62), (24, -30.4, DOOR_H + 1.62), 3.6, .24, step=4, ch=.03))
    # the track box behind the lintel, and drip stains' own edge under it
    out += [B(-29.6, 29.6, -28.15, -26.5, DOOR_H - .1, DOOR_H + .8, 'steel'), B(-30.9, 30.9, -28.15, -26.5, DOOR_H - .12, DOOR_H + .05, 'steel')]
    return out


def lamp_box(x, y, z, w=.55, h=.38, d=.3, mat='lamp', tilt=-35):
    """A flood lamp on a bracket, its face down and out toward -Y."""
    m = T((x, y, z)) @ hk.turned(x=tilt)
    face = hk.box((w * .84, .03, h * .8), 0, mat, m @ T((0, -d / 2 - .01, 0)))
    return [hk.box((w, d, h), 0, 'painted', m), face, hk.tube([(x, y, z), (x, y + .45, z + .22)], .035, 5, 'painted', cap=False)]


def person_door(x, y, z=0, w=.95, h=2.1, mat='painted'):
    """A steel door in its frame, facing -Y, with a step, a closer, a handle and a hood."""
    out = [B(x - w / 2 - .1, x - w / 2, y - .08, y + .1, z, z + h + .1, 'steel'), B(x + w / 2, x + w / 2 + .1, y - .08, y + .1, z, z + h + .1, 'steel'),
           B(x - w / 2 - .1, x + w / 2 + .1, y - .08, y + .1, z + h, z + h + .1, 'steel'), B(x - w / 2, x + w / 2, y - .03, y + .05, z + .02, z + h, mat, .01)]
    out += [B(x - w * .36, x + w * .36, y - .045, y - .02, z + .12, z + .5, 'steel'), hk.tube([(x + w * .36, y - .03, z + 1.0), (x + w * .36, y - .1, z + 1.0), (x + w * .22, y - .1, z + 1.0)], .015, 4, 'steel')]
    out += [B(x - w / 2 - .35, x + w / 2 + .35, y - 1.0, y + .1, z + h + .3, z + h + .4, 'concrete', .015), B(x - w / 2 - .3, x + w / 2 + .3, y - .9, y + .1, z - .3, z + .06, 'concrete', .02)]
    return out


win = [(x, x + 2.3, 19.35, 20.95) for x in [-17.05 + 3.525 * k for k in range(10)]]          # the high windows
top, low = (lambda x: height(x, -SHELL + .25)), (lambda x: min(DOOR_H + 1.2, height(x, -SHELL + .25)) if abs(x) < IN + 1 else -.3)      # the end wall runs between these


def outside(far, room):
    """The shell all three vaults share: ribs, collar, end wall with windows, frame, tracks, sand. `room`: there is one behind it in at least one of them."""
    n = 18 if far else 40
    out = []
    # the shell: its outside from the lip to the rock, the lip's edge, and the soffit in front of the doors
    o, i = curve(n), curve(n, -SHELL)
    ys = [0, .25, 1] if far else [0, .07, .16, .3, .45, .62, .8, 1]
    side = lambda c, a, b: [[(p[0], a(p[1]) + (b - a(p[1])) * t, p[1] if 0 < k < n else -.4) for t in ys] for k, p in enumerate(c)]
    out.append(skin(side(o, lip, .6), 'concrete', flip=True))
    edge = [[(p[0], lip(p[1]), p[1] if 0 < k < n else -.4), (q[0], lip(p[1]), q[1] if 0 < k < n else -.4)] for k, (p, q) in enumerate(zip(o, i))]
    out.append(skin(edge, 'concrete'))
    hold, ys = ys, [0, 1] if far else [0, .15, .4, .7, 1]
    out.append(skin(side(i, lip, FACE + .02), 'concrete'))
    # ribs outside, and the thick collar where it goes into the rock
    for k, y in enumerate(RIBS):
        if far and k % 2: continue
        out.append(hoop(y, .8 if far else .5, -.1, rib_depth, 14 if far else 25, ch=0 if far else .06))
    out.append(hoop(-.5, 1.3, -.1, lambda z: rib_depth(z) + .35, 14 if far else 26, ch=0 if far else .1))
    # the end wall
    if far:
        xs = [-38.5, -37.5, -35, -32.001, -31.999, -26, -17, 0, 17, 26, 31.999, 32.001, 35, 37.5, 38.5]
        out.append(wall(xs, [-.3, 8, 18.2, 24], FACE, top, low))
        out.append(B(-17, 17, FACE - .06, FACE, 19.35, 20.95, 'glass'))
    else:
        xs = lines(-38.6, 38.6, 3.3, *[s * x for s in (-1, 1) for x in (38.4, 38.1, 37.5, 36.6, 35.2, 33.6)], -32.001, -31.999, 31.999, 32.001, *[e for h in win for e in h[:2]])
        zs = lines(-.3, 24, 2.6, .1, .8, 1.8, 3.4, 18.2, 19.35, 20.95)
        out.append(wall(xs, zs, FACE, top, low, win))
        rnd = random.Random(4)
        for h in win:
            out.append(reveal(h, FACE, FACE + .36))
            out += [front(h[0], h[1], FACE + .33, FACE + .36, h[2], h[3], 'glass', '')] + ([wall(h[:2], h[2:], FACE + .34, mat='glass', back=True)] if room else [])
            mid = (h[0] + h[1]) / 2
            out += [front(mid - .04, mid + .04, FACE + .22, FACE + .33, h[2], h[3], 'steel', 'x'), front(h[0], h[1], FACE + .23, FACE + .33, 20.1, 20.17, 'steel', 'z')]
            out.append(front(h[0] - .12, h[1] + .12, FACE - .2, FACE + .05, h[2] - .12, h[2], 'concrete'))
            if rnd.random() < .22: out.append(hk.box((1.08, .02, .74), 0, 'rust', T((h[0] + .57, FACE + .2, 19.74)) @ hk.turned(y=rnd.uniform(-2, 2))))   # a pane made good with sheet
    out += opening_frame(far)
    for s in (-1, 1): out.append(bank(s, far))
    # solar sheets lie between the ribs on the shoulder that has the sun
    c = curve(60, .32)
    rnd = random.Random(9)
    for k, (a, b) in enumerate(zip(RIBS, RIBS[1:])):
        for j in range(3):
            if far and j: continue
            p, q = c[14 + j * 4], c[(17 if not far else 25) + j * 4]
            if not far and (k, j) in ((2, 0), (5, 2)): continue
            sag = 0 if far else rnd.uniform(-.06, .06)
            poly = [(p[0], a + .42, p[1]), (p[0], b - .42, p[1] + sag), (q[0], b - .42, q[1] + sag), (q[0], a + .42, q[1])]
            out.append(hk.mesh(poly, [(0, 1, 2, 3)], 'solar') if far else plate(poly, (-p[2] * .09, 0, -p[3] * .09), 'solar'))
    # the crown: extract cowls and the warning light
    for y in (-22, -11.4): out.append(hk.lathe([(.8, H - .3), (.8, H + .9), (1.25, H + .95), (1.25, H + 1.2), (.4, H + 1.6), (0, H + 1.62)], 6 if far else 10, 'painted', T((3.2, y, 0))))
    out.append(hk.lathe([(.14, 0), (.17, .16), (.1, .32), (0, .36)], 8, 'redlamp', T((0, -33.4, H + .02))))
    if far: return out
    out.append(hk.lathe([(.2, -.1), (.2, .02), (0, .02)], 8, 'steel', T((0, -33.4, H))))
    for x in (-27.6, 27.6): out += [hk.lathe([(.16, 0), (.18, .14), (.1, .3), (0, .34)], 8, 'redlamp', T((x, -31.3, DOOR_H + 1.5))), hk.box((.5, .5, .1), .01, 'steel', T((x, -31.3, DOOR_H + 1.5)))]
    for x in (-21, -7, 7, 21): out += lamp_box(x, -31.55, DOOR_H + .55, .8, .5)
    # the small door in the left cheek, its lamp, a cable run up from a switch box, a downpipe on the right
    out += person_door(-35.4, FACE - .02) + lamp_box(-35.4, FACE - .3, 3.0, .35, .22, .2)
    out += [B(-34.2, -33.6, FACE - .24, FACE, 1.0, 1.9, 'painted', .02), hk.tube([(-33.9, FACE - .07, 1.9), (-33.9, FACE - .07, 14.5)], .04, 5, 'painted', cap=False), B(-34.08, -33.72, FACE - .3, FACE, 2.6, 2.75, 'steel')]
    out += [hk.tube([(34.6, FACE - .14, 15.2), (34.6, FACE - .14, .35), (34.6, FACE - .6, .12)], .11, 7, 'steel')] + [B(34.42, 34.78, FACE - .2, FACE, z, z + .06, 'steel') for z in (2, 5.5, 9, 12.5)]
    # the rails the leaves run on
    out += [B(-IN - .4, IN + .4, y - .045, y + .045, .0, .09, 'steel') for y in RAILS] + [B(-IN - .4, IN + .4, y + o - .03, y + o + .03, .0, .06, 'steel') for y in RAILS for o in (-.2, .2)]
    # sand in the tracks, banked against the rail that stops it; ground thin where leaves are pushed over it, and gone from the way in
    for t, y in enumerate(RAILS):
        P = []
        for x in np.arange(-IN - .3, IN + .4, .55):
            swept = room and GAP[0] - .5 < x < GAP[1] + .3
            h = (.02 if swept else .055) + (.02 if swept else .13) * max(0, noise.noise((x * .33, t * 5, 2.2)) + .25) + .02 * noise.noise((x * 1.9, t, 7))
            w = .28 + 1.6 * h + .12 * noise.noise((x * .8, t * 3, 4))
            P.append([(x, y - w - (.35 if t == 0 else .05) * h * 6, .0), (x, y - w * .45, .05 + h * .75), (x, y - .06, .05 + h), (x, y + .1, .05 + h * .8), (x, y + w * .8, .0)])
        out.append(skin(P, 'sand'))
    # what the wind left at the foot of the piers
    out += [drift(-36.4, -30.2, 3.4, 2.0, .5, 1), drift(36.2, -30.0, 4.2, 2.6, .8, 2), drift(33.6, -31.6, 2.2, 1.1, .28, 3)]
    return out


RIB, SILL = .56, .44                           # the pitch of the ribs pressed into the sheets; how high a leaf hangs over its rollers
GIRTS = (2.1, 4.3, 6.6, 8.9, 11.2, 13.4, 15.2)


def leaf(x0, y, seed, far, high=DOOR_H - .1):
    """One door leaf, its left edge at x0, in the track at y: ribbed sheets lapped one over the next on a steel frame, pushed in where something backed into it, on rollers."""
    rnd = random.Random(seed)
    x1, y0, out = x0 + LEAF + .1, y - .1, []
    cols = [x0, x1] if far else [x0 + .22 + (LEAF - .34) * k / 3 for k in range(4)]
    lay = rnd.choice((0, 0, .5))
    rows = [SILL, 6, 11, high - .1] if far else [SILL + .1, 3.2 + lay, 6.6, 9.9 + lay, 13.4 + lay * .5, high - .1]
    # knocks low down, from what is towed in and out; the wind's own long bow over the whole
    knocks = [(rnd.uniform(1, 6.8), rnd.choice((1.1, 1.5, 2.4)), rnd.uniform(.5, 1.1), rnd.uniform(.08, .2)) for _ in range(rnd.choice((1, 2, 3)))] + [(rnd.uniform(1, 6.8), rnd.uniform(5, 14), 1.4, .06)]
    bow = lambda x, z: sum(d * math.exp(-((x - x0 - kx) ** 2 + (z - kz) ** 2) / (r * r)) for kx, kz, r, d in knocks) + .025 * noise.noise((x * .5, z * .4, seed * 3.7))
    last = {}
    for i, (a, b) in enumerate(zip(cols, cols[1:])):
        for j, (c, d) in enumerate(zip(rows, rows[1:])):
            r = rnd.random()
            mat = 'rust' if r < (.25 if last.get(i) == 'rust' else .035) else 'white' if r > .93 else 'steel' if r > .91 else 'painted'
            last[i] = mat
            if far: out.append(hk.mesh([(a, y0, c), (b, y0, c), (b, y0, d), (a, y0, d)], [(0, 1, 2, 3)], mat, [(a, c), (b, c), (b, d), (a, d)])); continue
            # each sheet laps the one under it and stands a little proud there; one in a few has come loose at a corner
            zs = [c, (c + d) / 2, d] if j else [c, c + .6, c + 1.2, c + 1.9, d]
            loose, lift, n = rnd.random() < .16, rnd.uniform(.05, .16), max(2, round((b - a) / RIB))
            P, us = [], []
            for k in range(n):
                for q, deep in ((0, 0), (.42, 0), (.56, 1), (.86, 1)):
                    x = a + (b - a) * (k + q) / n
                    us.append(x + seed * 3.3 + i * 1.7)
                    P.append([(x, y0 + deep * .075 + bow(x, z) - (.035 if z == c else 0) - (lift * ((x - a) / (b - a)) ** 3 if loose and z == c else 0), z - (.05 if z == c else 0)) for z in zs])
            x = b + .03; us.append(x + seed * 3.3 + i * 1.7); P.append([(x, y0 - .02 + bow(x, z) - (lift if loose and z == c else 0), z - (.05 if z == c else 0)) for z in zs])
            out.append(skin(P, mat, us=us, vs=[z + seed * 2.1 for z in zs]))
    out.append(wall([x0, x1] if far else lines(x0, x1, 2.7), [SILL, high] if far else [SILL, 3, 8, 13, high], y + .14, mat='painted', back=True))
    if far: return out + [front(x0, x1, y0 - .16, y0, z, z + .2, 'painted', '') for z in (6.6, 11.2)] + [B(x0, x1, y0, y + .14, .1, SILL, 'rubber')] + [B(x0, x0 + .24, y0 - .26, y0 + .1, .3, high, 'painted')]
    # the frame: deep stiles, a heavy foot and head, girts of angle iron that have sagged, and a diagonal between two of them
    for a, b in ((x0, x0 + .24), (x1 - .24, x1)): out.append(B(a, b, y0 - .26, y + .14, SILL - .12, high, 'painted', .015))
    for z, h, deep in ((SILL - .1, .3, .22), (high - .3, .3, .2)): out.append(B(x0 + .24, x1 - .24, y0 - deep, y0 + .06, z, z + h, 'painted'))
    for k, z in enumerate(GIRTS):
        n, sag, hit = 6, rnd.uniform(0, .05), max(0, bow((x0 + x1) / 2, z) - .02)
        P = []
        for q in range(n + 1):
            x = x0 + .24 + (x1 - x0 - .48) * q / n
            zz, yy = z - sag * math.sin(math.pi * q / n) + rnd.uniform(-.006, .006), y0 + bow(x, z) * .8
            P.append([(x, yy + .02, zz + .02), (x, yy - .17, zz + .02), (x, yy - .17, zz - .11), (x, yy + .02, zz - .06)])      # nothing thinner: from the apron it would only glitter
        out.append(skin(P, 'steel' if rnd.random() < .2 else 'painted', flip=True))
    k = rnd.randrange(1, 5); a, b = (x0 + .3, x1 - .3) if seed % 2 else (x1 - .3, x0 + .3)
    out.append(beam((a, y0 - .1, GIRTS[k] + .05), (b, y0 - .1, GIRTS[k + 1] - .06), .08, .12, 'painted', ch=0))
    out.append(front(x1 - .02, x1 + .06, y - .12, y + .08, SILL, high, 'rubber', 'x'))
    # four rollers in pairs under the foot, each pair in its cheek plates; between them a rubber skirt, torn
    for xc in (x0 + 1.25, x1 - 1.25):
        out += [hk.lathe([(0, -.06), (.27, -.06), (.27, .035), (.31, .04), (.31, .06), (0, .06)], 14, 'steel', T((xc + o, y, .31)) @ hk.turned(x=90)) for o in (-.36, .36)]
        out += [plate([(xc - .62, yy, SILL + .12), (xc + .62, yy, SILL + .12), (xc + .5, yy, .3), (xc - .5, yy, .3)], (0, .025, 0), 'painted') for yy in (y - .13, y + .1)]
        out += [hk.lathe([(0, 0), (.055, 0), (.055, .05), (0, .05)], 6, 'steel', T((xc + o, y - .13, .37)) @ hk.turned(x=90)) for o in (-.36, .36)]
    x = x0 + .1
    while x < x1 - .1:
        w = min(rnd.uniform(.25, .7), x1 - .06 - x)
        if rnd.random() > .3 and not any(abs(x + w / 2 - xc) < .75 for xc in (x0 + 1.25, x1 - 1.25)): out.append(hk.mesh([(x, y0 - .03, SILL + .05), (x + w, y0 - .03, SILL + .05), (x + w - .02, y0 - .03 - rnd.uniform(0, .09), rnd.uniform(.08, .2)), (x + .01, y0 - .03 - rnd.uniform(0, .09), rnd.uniform(.08, .2))], [(3, 2, 1, 0)], 'rubber'))
        x += w
    # a door for people in one of them, and by that a man's height to judge the rest by; elsewhere a pull handle
    if seed == 5:
        m = x0 + 3.9; out += [B(m - .55, m + .55, y0 - .13, y0 + .02, SILL + .2, SILL + 2.4, 'white', .02), B(m - .63, m - .55, y0 - .17, y0 + .02, SILL + .12, SILL + 2.5, 'steel'), B(m + .55, m + .63, y0 - .17, y0 + .02, SILL + .12, SILL + 2.5, 'steel'), B(m - .63, m + .63, y0 - .17, y0 + .02, SILL + 2.4, SILL + 2.5, 'steel'), B(m - .5, m + .5, y0 - .75, y0 - .05, .02, .3, 'steel', .02)]
    x = x0 + (.75 if seed % 2 else LEAF - .75)
    return out + [hk.tube([(x, y0 - .05, 1.15), (x, y0 - .24, 1.15), (x, y0 - .24, 1.75), (x, y0 - .05, 1.75)], .026, 5, 'steel')]


def leaf_stains(x0, y, seed):
    rnd = random.Random(seed + 70)
    return [dict(at=(x0 + rnd.uniform(.5, 7.2), y - .3, rnd.choice((6.2, 8.7, 11.2, 13.7, 15.2, 16.8))), width=rnd.uniform(.3, .8), length=rnd.uniform(3, 8), strength=rnd.uniform(.5, .95)) for _ in range(5)]


def front_stains():
    rnd = random.Random(2)
    out = [dict(at=(x, -31, DOOR_H + 1.4), width=rnd.uniform(.4, 1.1), length=rnd.uniform(1.2, 1.7), strength=rnd.uniform(.5, .95)) for x in np.arange(-31, 32, 3.1)]
    out += [dict(at=(-17.05 + 3.525 * k + s, FACE, 19.3), width=.35, length=2, strength=.7) for k in range(10) for s in (.1, 2.2)]
    out += [dict(at=(s * x, FACE, 13 + rnd.uniform(-1, 2)), width=1.0, length=rnd.uniform(6, 12), strength=.8) for s in (-1, 1) for x in (33.4, 36)]
    out += [dict(at=(s * 32, -30.4, 15.8), width=.7, length=9, strength=.75) for s in (-1, 1)]
    # the shell: long runs down the shoulders between the ribs
    for y in RIBS:
        for s in (-1, 1): out.append(dict(at=(s * 34, y + 1.7, 17), dir=(s * .28, 0, -1), width=rnd.uniform(.8, 1.6), length=rnd.uniform(9, 15), strength=rnd.uniform(.4, .8)))
    return out


def floor(far):
    """The slab before the doors and the room's floor, cast in bays: the joints are narrow cells of the same sheet, so they never flicker."""
    if far:
        ob = [skin([[(x, y, .04) for y in ys] for x in (-38.3, 0, 38.3)], mat) for ys, mat in (((-35.5, -28), 'concrete'), ((-28, 0, 30, BACK), 'roomfloor'))]
        return ob
    xs = sorted({-38.4, -38.3, 38.3, 38.4, *[c + d for c in (-30, -14, 2, 18, 34) for d in (-.03, .03)], *(-22, -6, 10, 26)})
    ys = sorted({-35.6, -35.5, BACK, *[float(c + d) for c in np.arange(-28, 60, 11) for d in (-.03, .03)], *np.arange(-22.5, 60, 11)})
    out = []
    for run, mat in (([y for y in ys if y < -28], 'concrete'), ([y for y in ys if y > -28.05], 'roomfloor')):
        ob = skin([[(x, y, -.3 if y < -35.55 or abs(x) > 38.35 else .04) for y in run] for x in xs], mat)
        out.append(ob)
        ob.data.attributes.new(hk.HOLLOW, 'FLOAT', 'FACE').data.foreach_set('value', [.75 if min(max(v.x for v in q) - min(v.x for v in q), max(v.y for v in q) - min(v.y for v in q)) < .07 else 0
        for q in ([ob.data.vertices[i].co for i in f.vertices] for f in ob.data.polygons)])
    # a lane marked on the floor for what drives in, worn through in places
    rnd = random.Random(8)
    for x in (-29.6, -14.4):
        y = -26
        while y < 54:
            l = rnd.uniform(2, 6)
            out.append(hk.mesh([(x - .07, y, .052), (x + .07, y, .052), (x + .07, y + l, .052), (x - .07, y + l, .052)], [(0, 1, 2, 3)], 'white')); y += l + rnd.choice((.15, .3, 1.4))
    return out


def room(far):
    """The room in the rock: ribbed vault, side walls with their services, the back wall with a shut door that leads on."""
    n = 14 if far else 28
    c = curve(n, -SHELL)
    ys = [FACE_IN, 0, BACK] if far else lines(FACE_IN, BACK, 6.4, 0)
    slab, *boards = floor(far)
    out = boards + [skin([[(p[0], y, p[1] if 0 < k < n else -.1) for y in ys] for k, p in enumerate(c)], 'concrete')]
    for y in ([-10, 8, 26, 44] if far else np.arange(-23, 60, 7.4)): out.append(hoop(float(y), .55, -SHELL + .05, -SHELL - .85, 12 if far else 22, ch=0))
    zs = [-.1, 9, 24] if far else lines(-.1, 24, 4, 7.4)
    out.append(wall([-38.5, -34, -20, 0, 20, 34, 38.5] if far else lines(-38.6, 38.6, 6, *[s * x for s in (-1, 1) for x in (38.4, 38.1, 37.5, 36.6, 35.2, 33.6)]), zs, BACK, lambda x: height(x, -SHELL + .25)))
    xs = [-38.5, -37.5, -35, -32.001, -31.999, 0, 31.999, 32.001, 35, 37.5, 38.5] if far else lines(-38.6, 38.6, 5, *[s * x for s in (-1, 1) for x in (38.4, 38.1, 37.5, 36.6, 35.2, 33.6)], -32.001, -31.999, 31.999, 32.001, *[e for h in win for e in h[:2]])
    out.append(wall(xs, [-.3, 9, 18.2, 19.35, 20.95, 24], FACE_IN, top, low, () if far else win, back=True))
    # the way on, shut
    out.append(B(-28, -16, BACK - .25, BACK, 0, 7.4, 'steel'))
    if far: return slab, indoors(out)
    out += [B(-29, -28, BACK - .8, BACK, 0, 8.4, 'concrete', .04), B(-16, -15, BACK - .8, BACK, 0, 8.4, 'concrete', .04), B(-29, -15, BACK - .9, BACK, 7.4, 8.6, 'concrete', .04)]
    out += [front(-28, -16, BACK - .34, BACK - .25, z, z + .16, 'painted', 'z') for z in np.arange(.8, 7.4, 1.1)]
    for x in (-8, 2, 12, 22): out.append(plate([(x, BACK, 0), (x, BACK - .5, 0), (x, BACK - 1.5, 16), (x, BACK, 16)], (.6, 0, 0)))
    out.append(beam((-14, BACK - .9, 16.2), (28, BACK - .9, 16.2), 2.2, .4, step=7))
    for s in (-1, 1):
        out.append(beam((s * 37.2, FACE_IN, 1.25), (s * 37.2, BACK, 1.25), 1.5, 2.6, step=8, rows=2, ch=.05))
        out.append(B(*sorted((s * 36.7, s * 37.4)), FACE_IN + 2, BACK, 3.6, 3.72, 'painted'))
        for k, r in ((0, .13), (.38, .09)): out.append(hk.tube([(s * (36.85 + k * .9), FACE_IN + 2, 3.86 + r - .13), (s * (36.85 + k * .9), BACK, 3.86 + r - .13)], r, 6, 'steel' if k else 'painted', cap=False))
        for y in np.arange(-23, 60, 14.8): out.append(B(*sorted((s * 36.6, s * 38)), y - .06, y + .06, 3.45, 3.6, 'steel'))
    return slab, indoors(out)


def on_leaf(p):
    """Is this a place on the leaves' faces?"""
    return -28.4 < p.y < -26.65 and abs(p.x) < IN + .2 and .09 < p.z < DOOR_H - .05


def even(ob):
    """A sheet's corners lie inside the frame bars, where every ray is shut in: give the leaves the open sky they have, less under the lintel and at the foot."""
    me = ob.data
    n = len(me.loops)
    vi = np.zeros(n, np.int64); me.loops.foreach_get('vertex_index', vi)
    def sky(p, nor):
        if not on_leaf(p): return 0
        y0 = RAILS[0] - .1 if p.y < -27.45 else RAILS[1] - .1
        k = .92 - .5 * smooth((p.z - 9.5) / 7.5) - .25 * (1 - smooth(p.z / 1.3)) + .1 * noise.noise(p * .5)
        # the leaves in the back track look out past the ones in front; the troughs between ribs see half of what the crests do; a girt keeps the light off what is under it
        return k * (1 if y0 < -27.45 else .74) * (1 - .42 * smooth((p.y - y0 - .015) / .05)) * (1 if nor.z > -.5 else .5)
    k = np.array([sky(v.co, v.normal) for v in me.vertices])
    att = me.color_attributes[hk.MASKS]
    col = np.zeros(n * 4, np.float32); att.data.foreach_get('color', col)
    col = col.reshape(-1, 4); col[:, 0] = np.maximum(col[:, 0], k[vi])
    att.data.foreach_set('color', col.ravel())
    return ob


def daylight(ob, least=.62):
    """The outside of the shell stands in the open under a whole sky: between its ribs it is dim, not black."""
    me = ob.data; n = len(me.loops)
    vi = np.zeros(n, np.int64); me.loops.foreach_get('vertex_index', vi)
    k = np.array([least if v.co.y < .7 and (v.co.z > height(v.co.x, -.15) or abs(v.co.x) > half(v.co.z, -.15)) else 0 for v in me.vertices])
    att = me.color_attributes[hk.MASKS]; col = np.zeros(n * 4, np.float32); att.data.foreach_get('color', col)
    col[0::4] = np.maximum(col[0::4], k[vi] * (1 - .3 * (1 - col[0::4]))); att.data.foreach_set('color', col)
    return ob


GAP = (-IN + LEAF, -IN + LEAF + 11)      # the open vault's leaves stand 11 m apart here, left of the middle, in line with the marked lane


# ---- what stands in the room ------------------------------------------------------------------------------------------------------------------------

SHAPE, TURN = (-4.0, 14.0), math.radians(-40)          # the middle of what is under the sheet, and how it stands: seen from the gap, its nose and one long side
PLAN = [(0, -10.8), (.6, -9.8), (1.1, -5.4), (1.6, -3.0), (7.3, 3.4), (7.6, 5.0), (2.0, 6.0), (3.7, 9.0), (3.6, 10.3), (0, 10.6)]      # half its outline from above


def rim_of():
    """How far the outline is from the middle, by angle: the cloth cuts the inside corners, it does not follow them."""
    ring = [Vector((x, y - 1.5)) for x, y in PLAN] + [Vector((-x, y - 1.5)) for x, y in reversed(PLAN[1:-1])]
    tight = [ring[i] for i in (0, 1, 4, 5, 8, 10, 13, 14, 17)]
    def reach(poly, d):
        best = 0
        for p, q in zip(poly, poly[1:] + poly[:1]):
            e = q - p; den = d.x * e.y - d.y * e.x
            if abs(den) < 1e-9: continue
            t, k = (p.x * e.y - p.y * e.x) / den, (p.x * d.y - p.y * d.x) / den
            if t > 0 and -1e-6 <= k <= 1 + 1e-6: best = max(best, t)
        return best
    table = []
    for i in range(720):
        d = Vector((math.cos(math.tau * i / 720), math.sin(math.tau * i / 720)))
        a = reach(ring, d); table.append(a + (max(a, reach(tight, d)) - a) * .2 + .16)
    return table


RIM = rim_of()


def spine(y):
    """The height of its back along its length: a low nose, a raised hood, a long level back."""
    pts = ((-10.8, 1.5), (-9.4, 1.85), (-7.2, 2.35), (-5.9, 3.2), (-4.7, 3.55), (-3.2, 3.3), (-.5, 3.0), (6.4, 2.85), (10.8, 2.5))
    for (a, h), (b, k) in zip(pts, pts[1:]):
        if y <= b: return h + (k - h) * smooth((y - a) / (b - a))
    return pts[-1][1]


def sheet_z(x, y, edge):
    """Height of the cloth over the thing: drawn straight and hollow from every ridge down to the next hard edge, never round like a heap."""
    back = edge + max(0, spine(y) - edge) * math.exp(-max(0, abs(x) - .3) / (.5 + .035 * (y + 10)))
    # the fin: a thin edge that climbs from the back and stops short, and the cloth steep on both sides of it
    fin = 2.1 * smooth((y - 4.9) / 3.6) ** 1.2 * (1 - smooth((y - 9.3) / 1.0)) * math.exp(-abs(x) / .42)
    # what the wing carries, felt through the cloth, and the sag between its ribs
    over = .17 * math.exp(-((abs(x) - 3.7) / .15) ** 2) * smooth((y - .6) / .8) * (1 - smooth((y - 4.9) / .8))
    return back + fin + over - .035 * (1 + math.cos(abs(x) * 5.2)) * smooth((abs(x) - 1.6) / .6)


def sheet_point(a, t):
    """The dust sheet at angle a, t from the middle (0) to the hem (1): taut over what is under it, then hanging in folds from the hard edge."""
    c, s = math.cos(a), math.sin(a)
    i = (a / math.tau * 720) % 720
    R = RIM[int(i)] + (RIM[(int(i) + 1) % 720] - RIM[int(i)]) * (i - int(i))
    f = math.sin(a * 23 + 2.6 * math.sin(a * 5)) * .6 + math.sin(a * 41 + 1.9 * math.sin(a * 7)) * .4
    f = math.copysign(abs(f) ** .7, f)
    inner, fall = min(1, t / .84), min(1, max(0, (t - .84) / .16))
    r = R * inner + .05 * smooth(fall * 4) + .1 * fall + .15 * f * fall
    x, y = r * c, 1.5 + r * s
    edge = 2.05 - .45 * smooth((-y - 4) / 5) + .1 * abs(x) / 7
    z = sheet_z(R * inner * c, 1.5 + R * inner * s, edge)
    # creases run out from what holds it up
    for hx, hy, k in ((0, -4.7, .05), (0, 8.2, .06), (3.7, 3, .03), (-3.7, 3, .03)):
        d = math.hypot(x - hx, y - hy); z += k * math.sin(9 * math.atan2(y - hy, x - hx) + hx) * math.exp(-((d - 1.3) / 1.1) ** 2)
    # the hem hangs clear of the floor, lower at the nose and where a corner has slipped, so its wheels show
    hang = .68 + .22 * math.sin(a * 3 + 1.1) * math.sin(a * 2) + .1 * f + .45 * smooth((-y - 6) / 3)
    z = max(.05, z - hang * fall + .035 * f * smooth((inner - .6) / .4) * (1 - fall))
    return (SHAPE[0] + x * math.cos(TURN) - y * math.sin(TURN), SHAPE[1] + x * math.sin(TURN) + y * math.cos(TURN), z)


def sandbag(p, yaw, rnd):
    ob = hk.lathe([(0, -.32), (.13, -.27), (.19, 0), (.13, .27), (0, .32)], 7, 'canvas', nowear=True)
    ob.data.transform(T(p) @ hk.turned(z=yaw) @ Matrix.Diagonal((1, .62, 1, 1)) @ hk.turned(y=90, x=rnd.uniform(-6, 6)))
    return ob


def platform(x, y, h, yaw, seed):
    """A rolling work platform: braced legs, a deck, rails on three sides, steps."""
    out, w, d = [], 2.4, 1.6
    for a in (-1, 1):
        for b in (-1, 1): out += [hk.tube([(a * w / 2, b * d / 2, .16), (a * w / 2, b * d / 2, h + 1.05)], .035, 5, 'painted'), hk.lathe([(0, -.05), (.12, -.05), (.12, .05), (0, .05)], 8, 'rubber', T((a * w / 2, b * d / 2, .13)) @ hk.turned(x=90))]
        out += [hk.tube([(a * w / 2, -d / 2, z0), (a * w / 2, d / 2, z1)], .02, 4, 'painted', cap=False) for z0, z1 in ((.3, h * .5), (h * .5, h - .1))]
    out += [hk.tube([(-w / 2, b * d / 2, .3), (w / 2, b * d / 2, h - .1)], .02, 4, 'painted', cap=False) for b in (-1, 1)]
    out += [B(-w / 2, w / 2, -d / 2, d / 2, h - .06, h, 'steel')] + [hk.tube([(-w / 2, b * d / 2, h + z), (w / 2, b * d / 2, h + z)], .022, 4, 'painted', cap=False) for b in (-1, 1) for z in (.5, 1.05)]
    n = max(3, round(h / .25))
    for k in range(n): out.append(B(w / 2 + (n - k - 1) * .24, w / 2 + (n - k) * .24, -.4, .4, h * (k + 1) / (n + 1) - .03, h * (k + 1) / (n + 1), 'steel'))
    for b in (-.42, .4): out.append(beam((w / 2 + n * .24, b, .05), (w / 2, b, h - .05), .04, .16, 'painted', ch=0))
    m = T((x, y, .04)) @ hk.turned(z=yaw)
    for o in out: o.data.transform(m)
    return out


def cabinet(x, y, yaw, w, h, seed):
    """A tool cabinet: drawers in the face, castors, things left on top."""
    rnd = random.Random(seed)
    out = [hk.box((w, .6, h), 0, 'painted', T((0, 0, h / 2 + .12)))]
    z = .2
    while z < h - .05:
        d = rnd.choice((.12, .18, .26)); d = min(d, h + .08 - z)
        out += [front(-w / 2 + .04, w / 2 - .04, -.325 - pull, -.29, z, z + d - .025, 'painted', 'xz' if pull else 'z') for pull in [rnd.choice((0, 0, 0, .12))]]; z += d
    out += [B(a - .06, a + .06, -.25, .25, 0, .12, 'rubber') for a in (-w / 2 + .1, w / 2 - .1)]
    if rnd.random() < .7: out.append(hk.box((.4, .25, .2), .01, 'steel', T((rnd.uniform(-w / 4, w / 4), 0, h + .22)) @ hk.turned(z=rnd.uniform(-20, 20))))
    for o in out: o.data.transform(T((x, y, .04)) @ hk.turned(z=yaw))
    return out


def inside(far):
    """The working room: lamps in rows, a travelling crane, platforms, cabinets, and something large under a dust sheet."""
    rnd, out = random.Random(12), []
    # lamps, hung from the vault; one row skips a lamp that has gone
    for x in (-25, -12.5, 0, 12.5, 25):
        for k in range(4 if far else 7):
            y = -18 + k * (24 if far else 12)
            if (x, k) == (12.5, 5): continue
            z = 16.6
            if far: out.append(hk.mesh([(x - .8, y + .8, z), (x + .8, y + .8, z), (x + .8, y - .8, z), (x - .8, y - .8, z)], [(0, 1, 2, 3)], 'lamp')); continue
            out.append(hk.lathe([(.62, 0), (.2, .64)], 7, 'painted', T((x, y, z))))
            out.append(hk.lathe([(0, -.06), (.6, .02)], 7, 'lamp', T((x, y, z))))
            out.append(hk.tube([(x, y, z + .7), (x + rnd.uniform(-.1, .1), y, height(x) + .1)], .03, 3, 'steel', cap=False))
    if not far:
        for x in (-25, -12.5, 0, 12.5, 25): out.append(B(x - .06, x + .06, -26, 58, 18.3, 18.42, 'painted'))
    # the crane: runway beams on brackets, two box girders with their ends, the crab and its hook
    for s in (-1, 1):
        out.append(B(*sorted((s * 33.2, s * 33.7)), -25, 58, 12.2, 13.1, 'painted'))
        if not far:
            out.append(B(*sorted((s * 33.38, s * 33.52)), -25, 58, 13.1, 13.22, 'steel'))
            for y in np.arange(-23, 60, 14.8): out.append(plate([(s * 33, y - .15, 12.2), (s * 35.2, y - .15, 12.2), (s * 35.6, y - .15, 10.4)], (0, .3, 0), 'steel'))
        out.append(B(*sorted((s * 32.9, s * 34)), 31.2, 36.8, 13.2, 13.9, 'painted', 0 if far else .03))
    for y in (32.4, 35.0):
        out.append(plate([(-33.4, y, 13.7), (-29, y, 13.0), (29, y, 13.0), (33.4, y, 13.7), (33.4, y, 14.6), (-33.4, y, 14.6)], (0, .55, 0), 'painted'))
        if not far: out += [front(x - .04, x + .04, y - .06, y + .01, 13.1, 14.55, 'painted', 'x') for x in np.arange(-27, 28, 6)]
    out.append(B(9, 11.6, 32, 35.9, 14.62, 15.5, 'steel', 0 if far else .04))
    if not far:
        out += rail([(-33, 36.0, 14.6), (33, 36.0, 14.6)], 1.0, 6, mids=0) + [hk.lathe([(.32, -.9), (.32, .9)], 10, 'steel', T((10.3, 34, 15.75)) @ hk.turned(y=90))]
        out += [hk.tube([(10.3 + d, 34, 14.6), (10.3 + d * .4, 34, 7.4)], .02, 3, 'steel', cap=False) for d in (-.3, -.1, .1, .3)]
        out += [B(10.0, 10.6, 33.8, 34.2, 6.7, 7.5, 'painted', .03), hk.tube([(10.3, 34, 6.7), (10.3, 34, 6.4), (10.55, 34, 6.2), (10.45, 34, 5.95), (10.2, 34, 5.95), (10.08, 34, 6.12)], .055, 5, 'steel')]
        # the driver's pendant on its cable
        out += [hk.tube([(4, 34, 13), (4.1, 34, 1.7)], .018, 3, 'rubber', cap=False), B(4.0, 4.2, 33.92, 34.08, 1.2, 1.7, 'rubber', .02)]
    # the sheet
    n = 44 if far else 168
    ts = [0, .3, .6, .82, .9, 1] if far else [0, .07, .15, .23, .32, .42, .52, .62, .72, .79, .84, .865, .91, .96, 1]
    out.append(skin([[sheet_point(math.tau * i / n, max(.004, t)) for t in ts] for i in range(n + 1)], 'canvas', flip=True))
    if far: return out + [B(28, 31, y, y + 4, 0, 1.7, 'painted') for y in (0, 9, 18)]
    # ropes over it, each made fast to a pair of sandbags
    top = lambda x, y: ropes.ray_cast(Vector((x, y, 9)), Vector((0, 0, -1)))[0]
    from mathutils.bvhtree import BVHTree
    s = out[-1].data
    ropes = BVHTree.FromPolygons([v.co for v in s.vertices], [f.vertices for f in s.polygons])
    place = lambda x, y: (SHAPE[0] + x * math.cos(TURN) - y * math.sin(TURN), SHAPE[1] + x * math.sin(TURN) + y * math.cos(TURN))
    for k, (y, w) in enumerate(((-7.2, 1.5), (-3.4, 2.4), (3.9, 8.4), (7.0, 3.6))):
        pts = [p + Vector((0, 0, .025)) for p in (top(*place(-w + 2 * w * q / 60, y + .12 * math.sin(q * .3 + k))) for q in range(61)) if p and p.z > 1.0]
        ends = []
        for e, d in ((pts[0], -1), (pts[-1], 1)):      # over the edge and straight down to a bag that holds it
            q = place(d * .12, 0); q = Vector((e.x + q[0] - SHAPE[0], e.y + q[1] - SHAPE[1], .3)); ends.append(q)
            out.append(sandbag((q.x, q.y, .17), math.degrees(TURN) + rnd.uniform(-30, 30), rnd))
        out.append(hk.tube([ends[0]] + pts + [ends[1]], .022, 4, 'timber'))
    # what it stands on: a leg and a pair of wheels under the nose, one of each under either side, and its dark belly
    turn = T((SHAPE[0], SHAPE[1], .04)) @ hk.turned(z=math.degrees(TURN))
    for x, y, r in ((0, -6.6, .3), (-2.1, 2.4, .42), (2.1, 2.4, .42)):
        out += [hk.lathe([(0, -.11), (r * .92, -.11), (r, -.06), (r, .06), (r * .92, .11), (0, .11)], 14, 'rubber', turn @ T((x + o, y, r)) @ hk.turned(y=90)) for o in ((-.17, .17) if not x else (0,))]
        out += [hk.tube([turn @ Vector((x, y, r)), turn @ Vector((x * .92, y - .1, 1.9))], .075, 7, 'steel', cap=False), hk.tube([turn @ Vector((x, y, .75)), turn @ Vector((x * .8, y - 1.1, 1.7))], .04, 5, 'steel', cap=False)]
        for o in (-1, 1): out.append(hk.mesh([turn @ Vector(q) for q in ((x + .3, y + o * (r + .12), 0), (x - .3, y + o * (r + .12), 0), (x - .3, y + o * (r - .06), .2), (x + .3, y + o * (r - .06), .2), (x - .3, y + o * (r + .12), .2), (x + .3, y + o * (r + .12), .2))], [(3, 2, 1, 0) if o < 0 else (0, 1, 2, 3), (5, 4, 1, 0), (2, 4, 5, 3)], 'timber'))
    out.append(hk.mesh([turn @ Vector(q) for q in ((-.8, -8.6, 1.3), (.8, -8.6, 1.3), (1.4, 8.6, 1.35), (-1.4, 8.6, 1.35), (6.6, 3.8, 1.85), (6.6, 4.8, 1.85), (1.3, 5.2, 1.5), (1.1, -2.2, 1.4), (-6.6, 3.8, 1.85), (-6.6, 4.8, 1.85), (-1.3, 5.2, 1.5), (-1.1, -2.2, 1.4))], [(3, 2, 1, 0), (7, 6, 5, 4), (8, 9, 10, 11)], 'steel'))
    out += platform(-14.0, 21.0, 2.0, 60, 1) + platform(9.0, 19.0, 3.0, 128, 2)
    for k, (y, w, h) in enumerate(((-6, 1.2, 1.0), (-4.4, 1.2, 1.5), (9, 1.5, 1.9), (10.8, 1.5, 1.9))): out += cabinet(35, y, -90 + rnd.uniform(-3, 3), w, h, k)
    for k, (x, y, a) in enumerate(((-15.6, 12.0, 52), (-3.6, 25.6, 160))): out += cabinet(x, y, a, 1.1, .95, 20 + k)
    # a long bench with a vice, drums, a ground power cart and its cable
    out += [B(33.4, 34.6, 26, 33, .9, .98, 'timber', .01), B(33.5, 34.5, 26.2, 32.8, .35, .4, 'steel')] + [B(a, a + .08, b, b + .08, .04, .9, 'steel') for a in (33.5, 34.4) for b in (26.1, 29.4, 32.8)] 
    for k, (x, y) in enumerate(((32, 41), (32.7, 41.2), (32.2, 41.8), (-34.6, 20))): out.append(hk.lathe([(0, 0), (.29, 0), (.29, .29), (.31, .3), (.29, .31), (.29, .88), (0, .87)], 9, 'rust' if k in (1, 4) else 'painted', T((x, y, .04))))
    out += [B(1.0, 3.4, 1.2, 2.6, .5, 1.75, 'painted', .04), B(1.2, 3.2, 1.17, 1.2, .8, 1.5, 'steel')] + [hk.lathe([(0, -.09), (.26, -.09), (.26, .09), (0, .09)], 10, 'rubber', T((x, y, .3)) @ hk.turned(x=90)) for x in (1.4, 3) for y in (1.2, 2.6)]
    out.append(hk.tube([(3.3, 2.2, .7), (4.2, 2.6, .08), (4.6, 3.4, .08), (3.9, 4.6, .08), (4.6, 6.0, .08)], .045, 5, 'rubber'))
    return out


# ---- the control tower ------------------------------------------------------------------------------------------------------------------------------

def window(h, y, d, shade, out):
    """A deep-set window in a wall that faces -Y: cheeks, glass, a bar, and a blind let down by `shade` of its height."""
    out += [reveal(h, y, y + d), front(h[0], h[1], y + d - .05, y + d, h[2], h[3], 'glass', ''), front((h[0] + h[1]) / 2 - .03, (h[0] + h[1]) / 2 + .03, y + d - .11, y + d - .05, h[2], h[3], 'painted', 'x')]
    if shade: out.append(front(h[0] + .02, h[1] - .02, y + d - .16, y + d - .05, h[3] - (h[3] - h[2]) * shade, h[3], 'canvas', 'z'))


def ops_block(far):
    """The low block: two storeys of deep-set windows between fins that widen upward to long level slabs; solar rows on the roof."""
    X0, X1, Y0, Y1, out, rnd = -27.2, -3.2, -6.0, 6.0, [], random.Random(6)
    bays = [X0 + 3 * k for k in range(9)]
    holes, shut = [], (X1 - 2.2, X1 - .8, 0, 2.5)
    for f in (0, 3.5): holes += [(x + .45, x + 2.55, f + .95, f + 2.65) for x in bays[:-1] if not (f == 0 and x > X1 - 4)]
    back = [h for k, h in enumerate(holes) if k % 3 != 1]
    zs = [-.3, 3.4, 7] if far else lines(-.3, 7, 1.8, .1, .5, .95, 2.65, 3.4, 4.45, 6.15)
    if far:
        out.append(B(X0, X1, Y0, Y1, -.3, 7))
        out += [B(X0 + .5, X1 - .5, Y0 - .03, Y0, f + .95, f + 2.65, 'glass') for f in (0, 3.5)] + [B(X0 + .5, X1 - .5, Y1, Y1 + .03, f + .95, f + 2.65, 'glass') for f in (0, 3.5)]
    else:
        xs = lines(X0, X1, 3, *[e for h in holes for e in h[:2]], shut[0], shut[1])
        out.append(wall(xs, lines(-.3, 7, 1.8, .1, .5, .95, 2.5, 2.65, 3.4, 4.45, 6.15), Y0, holes=holes + [shut]))
        for h in holes: window(h, Y0, .4, rnd.choice((0, 0, .3, .45, .7)), out)
        out += [reveal(shut, Y0, Y0 + .5), B(shut[0], shut[1], Y0 + .42, Y0 + .5, 0, 2.5, 'glass')] + [B(x, x + .08, Y0 + .34, Y0 + .42, 0, 2.5, 'painted') for x in (shut[0], (shut[0] + shut[1]) / 2, shut[1] - .08)]
        n = len(out)
        out.append(wall(lines(X0, X1, 3, *[e for h in back for e in h[:2]]), zs, Y0, holes=back))
        for h in back: window(h, Y0, .3, rnd.choice((0, .4)), out)
        turn = T(((X0 + X1), 0, 0)) @ hk.turned(z=180)
        for o in out[n:]: o.data.transform(turn)
        for x, s in ((X0, 1), (X1, -1)): out.append(skin([[(x, y, z) for z in zs] for y in lines(Y0, Y1, 2)], 'concrete', flip=s > 0, us=lines(Y0, Y1, 2), vs=zs))
    # level slabs, thin at the edge
    for z, d in ((3.4, 1.35), (6.85, 1.7)):
        if far: out.append(B(X0 - .6, X1 + .6, Y0 - d, Y1 + .7, z, z + .25)); continue
        out += [beam((X0 - .7, Y0 - d / 2, z + .1), (X1 + .7, Y0 - d / 2, z + .1), d, .2, step=3, ch=.03), beam((X0 - .7, Y1 + .35, z + .1), (X1 + .7, Y1 + .35, z + .1), .7, .2, step=3, ch=.03)]
        out += [beam((x, Y0, z + .1), (x, Y1, z + .1), .7, .2, step=3, ch=.03) for x in (X0 - .35, X1 + .35)]
    for f in (0, 3.55):
        for x in bays: out.append(plate([(x - .1, Y0 + .02, f - .1), (x - .1, Y0 - .3, f - .1), (x - .1, Y0 - 1.15, f + 3.4), (x - .1, Y0 + .02, f + 3.4)], (.2, 0, 0))) if not (far and bays.index(x) % 2) else None
    # roof: parapet, solar rows on their frames, plant boxes, a pipe
    if far: out.append(B(X0, X1, Y0, Y1, 7, 7.4))
    else:
        out.append(land(lines(X0, X1, 3), lines(Y0, Y1, 2), lambda x, y: 7.06, 'gravel'))
        out += [beam((X0, y, 7.27), (X1, y, 7.27), .25, .55, step=2, ch=.03) for y in (Y0 + .12, Y1 - .12)] + [beam((x, Y0, 7.27), (x, Y1, 7.27), .25, .55, step=2, ch=.03) for x in (X0 + .12, X1 - .12)]
    for j, y in enumerate((-4.4, -1.6, 1.2)):
        for x in ([X0 + 9] if far else np.arange(X0 + 1.4, X1 - 8, 4.2)):
            w = 15 if far else 4.1
            if not far and rnd.random() < .06: continue
            t = 0 if far else rnd.uniform(-.03, .03)
            out.append(plate([(x - (w / 2 if far else 0), y, 7.5), (x + (w / 2 if far else w), y, 7.5 + t), (x + (w / 2 if far else w), y + 1.75, 8.25 + t), (x - (w / 2 if far else 0), y + 1.75, 8.25)], (0, .02, -.05), 'solar'))
            if not far: out += [B(x + .3, x + .36, y + 1.55, y + 1.61, 7.05, 8.17, 'painted'), B(x + 3.6, x + 3.66, y + 1.55, y + 1.61, 7.05, 8.17, 'painted')]
    for x, y, w, h in ((X1 - 4.4, -2, 1.9, 1.3), (X1 - 4.2, 1.6, 1.4, 1.0)):
        out.append(B(x, x + w, y, y + 1.4, 7.15, 7.15 + h, 'painted', 0 if far else .03))
        if not far: out += [hk.lathe([(.45, 0), (.45, .14), (.38, .15), (0, .08)], 10, 'steel', T((x + w / 2, y + .7, 7.15 + h)))]
    # planters along the front
    if not far:
        for x, w in ((X0 + .6, 7.8), (X0 + 9.6, 7.8)):
            out += [B(x, x + w, Y0 - 2.7, Y0 - 1.7, -.2, .55, 'concrete', .03), B(x + .1, x + w - .1, Y0 - 2.6, Y0 - 1.8, .5, .57, 'gravel')]
            out += [rosette((x + .5 + k * .96 + rnd.uniform(-.2, .2), Y0 - 2.2 + rnd.uniform(-.2, .2), .55), rnd.uniform(.55, 1.05), rnd, 5) for k in range(8)]
        out += lamp_box(X1 - 1.5, Y0 - .3, 2.95, .4, .2, .2) + [drift(X0 - 1, 3, 2.4, 4.5, .55, 5), drift(X0 + 9, Y1 + .4, 7, 1.8, .4, 6)]
    return out


def ctower(far):
    """One slim stem, fins that open under a planted ring, a raked glass cab, a long level roof; the stair stands beside it."""
    rnd, out = random.Random(3), ops_block(far)
    zs = [-.3, 9, 17.6] if far else [-.3, .1, .5, 1, 1.6, 2.4, 3.4, 4.8, 6.4, 8, 10, 12, 14, 16, 17.6]
    out.append(hk.lathe([(1.6 - .02 * max(0, z), z) for z in zs], 8 if far else 18, 'concrete'))
    # eight fins from the stem out to the ring, and the ring itself with its planter
    for k in range(8):
        c, s = math.cos(math.tau * (k + .5) / 8), math.sin(math.tau * (k + .5) / 8)
        p = lambda r, z: (r * c + s * .15, r * s - c * .15, z)
        out.append(plate([p(1.1, 10.6), p(1.4, 10.6), p(2.4, 14.4), p(5.1, 17.35), p(5.1, 17.6), p(1.1, 17.6)], (-s * .3, c * .3, 0)))
    sides = 12 if far else 32
    ring = [(1.2, 17.55), (5.55, 17.5), (5.65, 17.58), (5.65, 18.42), (5.57, 18.5), (4.7, 18.5), (4.7, 17.9), (2.6, 17.9)]
    out.append(hk.lathe([(1.2, 17.55), (5.65, 17.5), (5.65, 18.5), (4.7, 18.5), (4.7, 17.9), (2.6, 17.9)] if far else ring, sides, 'concrete', step=None))
    cab = lambda r, z, k: (r * math.cos(math.tau * (k + .5) / 8), r * math.sin(math.tau * (k + .5) / 8), z)
    out.append(crisp(hk.lathe([(2.75, 17.8), (2.75, 19.0), (2.95, 19.05), (2.95, 19.2), (2.6, 19.2)], 8, 'concrete', angles=[math.tau * (k + .5) / 8 for k in range(9)])))
    G0, G1, Z0, Z1 = 2.85, 3.75, 19.2, 22.3
    for k in range(8):
        out.append(hk.mesh([cab(G0, Z0, k), cab(G0, Z0, k + 1), cab(G1, Z1, k + 1), cab(G1, Z1, k)], [(0, 1, 2, 3)], 'glass'))
        out.append(hk.tube([cab(G0 + .02, Z0, k), cab(G1 + .02, Z1, k)], .075, 4 if far else 6, 'painted', cap=False))
        if not far:
            a, b, c, d = (Vector(cab(*q)) for q in ((G0 + .02, Z0, k), (G0 + .02, Z0, k + 1), (G1 + .02, Z1, k + 1), (G1 + .02, Z1, k)))
            out += [hk.tube([a.lerp(b, .5), d.lerp(c, .5)], .035, 4, 'painted', cap=False), hk.tube([a, b], .06, 4, 'painted', cap=False)]
            # blinds let down inside the top of the glass, at different heights
            t = 1 - rnd.choice((.16, .16, .28, .4)); o = Vector((a.x + b.x, a.y + b.y, 0)).normalized() * .015
            out.append(hk.mesh([a.lerp(d, t) + o, b.lerp(c, t) + o, c + o, d + o], [(0, 1, 2, 3)], 'canvas'))
    oct_ = [math.tau * (k + .5) / 8 for k in range(9)]
    out.append(crisp(hk.lathe([(3.4, 22.25), (4.75, 22.42), (4.75, 22.62), (4.6, 22.68), (0, 22.8)] if far else [(3.2, 22.25), (3.9, 22.27), (4.8, 22.42), (4.8, 22.6), (4.74, 22.65), (3, 22.72), (0, 22.8)], 8, 'concrete', angles=oct_)))
    # roof: hatch box, solar leaves, mast with a red light, whips and a small dish
    out += [B(-.8, .8, -.7, .7, 22.7, 23.5, 'concrete', 0 if far else .03), hk.tube([(0, 0, 23.4), (0, 0, 25.7)], .07, 5, 'painted'), hk.lathe([(.12, 25.68), (.15, 25.82), (.09, 25.97), (0, 26)], 8, 'redlamp')]
    if far:
        for f in range(6):
            u, z = (2 if f % 2 == 0 else -2), f * 17.9 / 6
            out += [plate([(6.0 + 1.1 * (f % 2), -u, z), (6.0 + 1.1 * (f % 2), u, z + 2.98), (6.0 + 1.1 * (f % 2), u, z + 3.4), (6.0 + 1.1 * (f % 2), -u, z + .4)], (1, 0, 0), 'painted'), B(5.0 if f == 5 else 6, 8.1, min(u, u * 1.55), max(u, u * 1.55), z + 2.85, z + 3.0, 'steel')]
        return out + [B(x - .08, x + .08, y - .08, y + .08, 0, 17.9, 'steel') for x in (5.95, 8.12) for y in (-3.06, 3.06)]
    for k in (1, 2, 5, 6):
        a = math.tau * k / 8; c, s = math.cos(a), math.sin(a)
        out.append(plate([(2 * c + .8 * s, 2 * s - .8 * c, 23.05), (3.7 * c + .8 * s, 3.7 * s - .8 * c, 22.85), (3.7 * c - .8 * s, 3.7 * s + .8 * c, 22.85), (2 * c - .8 * s, 2 * s + .8 * c, 23.05)], (0, 0, -.05), 'solar'))
    out += [hk.tube([(x, y, 22.6), (x + d, y, z)], .022, 4, 'painted') for x, y, z, d in ((3.6, 0, 25.6, .06), (-3.6, .4, 25.2, -.1), (-3.3, -.8, 24.6, .02), (.5, .3, 25.3, 0))]
    out += [hk.tube([(-.55, 0, 24.7), (.55, 0, 24.7)], .025, 4, 'painted'), hk.tube([(-.4, 0, 25.2), (.4, 0, 25.2)], .02, 4, 'painted')]
    dish = hk.lathe([(0, -.02), (.3, .05), (.5, .18), (.49, .2), (.28, .08), (0, .02)], 12, 'white'); dish.data.transform(T((-2.6, -2.2, 23.3)) @ hk.turned(x=60, z=-30)); out += [dish, hk.tube([(-2.6, -2.1, 22.6), (-2.6, -2.1, 23.3)], .04, 5, 'painted')]
    # the ring's soil and plants, rail on its rim
    out.append(hk.lathe([(5.52, 18.38), (4.72, 18.38)], 24, 'gravel'))
    for k in range(18):
        a, r = math.tau * k / 18 + rnd.uniform(-.06, .06), rnd.uniform(4.9, 5.35)
        if abs(math.atan2(math.sin(a + .47), math.cos(a + .47))) > .2: out.append(rosette((r * math.cos(a), r * math.sin(a), 18.38), rnd.uniform(.55, 1.2), rnd, 6))
    out += rail([(5.58 * math.cos(math.tau * k / 24 - .28), 5.58 * math.sin(math.tau * k / 24 - .28), 18.48) for k in range(23)], .6, 9, mids=0)
    # a door in the stem, one in the cab's base
    out += person_door(0, -1.66, 0)
    # the stair: six flights between two landings a turn, on four posts, tied back to the stem
    rise = 17.9 / 6
    for f in range(6):
        x, up, z0 = 6.0 + (f % 2) * 1.1, 1 if f % 2 == 0 else -1, f * rise
        for k in range(14):
            t = (k + .5) / 14; m = up * (-2 + 4 * t); tread = tread_of(.14); tread.data.transform(T((x + .5, m, z0 + rise * (k + 1) / 15)) @ hk.turned(z=0 if up > 0 else 180)); out.append(tread)
        for xx in (x, x + 1): out.append(beam((xx, -2 * up, z0 + .02), (xx, 2 * up, z0 + rise - .06), .05, .26, 'painted', ch=0))
        e = x if f % 2 == 0 else x + 1
        for h, r in ((1.05, .025), (.55, .016)): out.append(hk.tube([(e, -2 * up, z0 + h), (e, 2 * up, z0 + rise + h)], r, 4, 'painted', cap=False))
        out += [hk.tube([(e, up * (-2 + 4 * t), z0 + rise * t), (e, up * (-2 + 4 * t), z0 + rise * t + 1.05)], .02, 3, 'painted', cap=False) for t in (.02, .34, .66, .98)]
        z, a, b = z0 + rise, *sorted((2 * up, 3.1 * up))
        left = 5.0 if f == 5 else 6.0
        out.append(B(left, 8.1, a, b, z - .1, z, 'steel'))
        y = 3.08 * up
        out += rail([(left, y, z), (8.08, y, z), (8.08, 2 * up, z)], 1.05, 1.6)
        if f in (1, 3): out += [beam((1.0, -.5, z - .16), (6.0, -2.55, z - .16), .14, .22, 'steel', ch=0)]
    for x in (5.95, 8.12):
        for y in (-3.06, 3.06): out += [B(x - .06, x + .06, y - .06, y + .06, -.2, 17.9 if x > 6 or y < 0 else 15.0, 'steel'), B(x - .3, x + .3, y - .3, y + .3, -.2, .16, 'concrete', .02)]
        out += [hk.tube([(x, -3.06, z), (x, 3.06, z + rise)], .022, 3, 'steel', cap=False) for z in np.arange(0, 14, rise)] if x > 6 else []
    # a covered way between the stem and the block
    out += [beam((-3.0, -1.2, 2.9), (-1.0, -1.2, 2.9), 2.4, .18, ch=.02), drift(2.2, 1.8, 2.6, 2.2, .4, 9)]
    return out


# ---- the radar --------------------------------------------------------------------------------------------------------------------------------------

def radar(far):
    """A ball of flat panels, bolted edge to edge, on a drum with a walk round it."""
    rnd, R, C = random.Random(21), 6.5, 9.85
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2 if far else 3, radius=R)
    turn = hk.turned(x=17, y=9, z=33)
    tris = [[turn @ v.co for v in f.verts] for f in bm.faces]; bm.free()
    V, F, SV, SF, seen = [], [], [], [], {}
    for t in tris:
        if max(p.z for p in t) < 5.0 - C: continue
        c = (t[0] + t[1] + t[2]) / 3; n = c.normalized()
        ids = []
        for p in t:          # the skin behind the seams
            key = tuple(round(x, 3) for x in p)
            if key not in seen: seen[key] = len(SV); SV.append(p * (1 if far else .995) + Vector((0, 0, C)))
            ids.append(seen[key])
        SF.append(ids)
        if far: continue
        # each panel sits a hair out of true and stops short of its neighbour: the seams and the glints come from this
        lift, tip = rnd.uniform(0, .012), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * .012
        q = []
        for p in t:
            d = c - p; q.append(p + d.normalized() * .062 + n * (lift + (p - c).dot(tip)) + Vector((0, 0, C)))
        i = len(V); m = [(q[a] + q[(a + 1) % 3]) / 2 for a in range(3)]
        V += q + m; F += [(i, i + 3, i + 5), (i + 3, i + 1, i + 4), (i + 5, i + 4, i + 2), (i + 3, i + 4, i + 5)]
    ball = [hk.mesh(SV, SF, 'white', nowear=True)]
    if not far: hk.hollow(ball[0], .62); ball.append(hk.mesh(V, F, 'white', nowear=True))
    # a ring round its foot, the slab, the drum with fins that widen upward
    sides = 14 if far else 32
    out = [hk.lathe([(5.0, 4.95), (5.0, 5.35), (4.55, 5.45)], sides, 'painted' if not far else 'concrete')]
    out.append(hk.lathe([(5.5, 4.62), (6.85, 4.72), (6.85, 5), (0, 5.0)] if far else [(5.4, 4.6), (6.7, 4.7), (6.86, 4.75), (6.86, 4.95), (6.8, 5), (5.8, 5.0), (4.6, 5.0)], sides, 'concrete'))
    out.append(hk.lathe([(5.5, z) for z in ([-.3, 4.7] if far else [-.3, .1, .5, 1, 1.6, 2.3, 3.1, 3.9, 4.65])], sides, 'concrete'))
    door = 270
    for k in range(20):
        d = 9 + 18 * k
        if min((d - door) % 360, (door - d) % 360) < 8 or far and k % 2: continue
        a = math.radians(d); c, s = math.cos(a), math.sin(a)
        p = lambda r, z: (r * c + s * .13, r * s - c * .13, z)
        out.append(plate([p(5.3, -.2), p(5.75, -.2), p(6.65, 4.72), p(5.3, 4.72)], (-s * .26, c * .26, 0)))
    if far: return out, ball
    out += person_door(0, -5.62, 0, 1.0, 2.15) + lamp_box(0, -5.95, 3.1, .4, .22, .2)
    out += rail([(6.72 * math.cos(math.radians(a)), 6.72 * math.sin(math.radians(a)), 5) for a in range(-32, 312, 14)], 1.05, 9)
    # the stair climbs round the drum to the walk
    n, a0, a1 = 27, math.radians(-92), math.radians(-37)
    at = lambda t, r, z: (r * math.cos(a0 + (a1 - a0) * t), r * math.sin(a0 + (a1 - a0) * t), z)
    for k in range(n):
        t = (k + .5) / n; a = a0 + (a1 - a0) * t
        tread = tread_of(.15); tread.data.transform(T(at(t, 7.5, 5 * (k + 1) / (n + 1))) @ hk.turned(z=math.degrees(a))); out.append(tread)
    for r in (6.98, 8.02): out.append(hk.sweep([at(k / 12, r, 5 * k / 12 + .02) for k in range(13)], [(.03, -.14), (.03, .14), (-.03, .14), (-.03, -.14)], 'painted', up=(0, 0, 1)))
    out += rail([at(k / 8, 8.02, 5 * k / 8 + .05) for k in range(9)] , 1.05, 1.0)
    out += [plate([at(1, 6.7, 4.9), at(1, 8.05, 4.9), at(1.12, 8.05, 4.9), at(1.12, 6.7, 4.9)], (0, 0, .1), 'steel')] + [hk.tube([at(t, 8, -.2), at(t, 8, 5 * min(1, t))], .05, 5, 'steel') for t in (.45, .8, 1.1)]
    out += rail([at(1.0, 8.02, 5), at(1.12, 8.02, 5), at(1.12, 6.9, 5)], 1.05, 1.2)
    # cable tray: down the drum on brackets and away over the ground on sleepers; a power box and two fans
    a = math.radians(200); c, s = math.cos(a), math.sin(a)
    path = [(6.95 * c, 6.95 * s, 5.05), (6.95 * c, 6.95 * s, .5), (13 * c, 13 * s, .42)]
    tray = [(.3, -.05), (.3, .05), (.26, .05), (.26, -.02), (-.26, -.02), (-.26, .05), (-.3, .05), (-.3, -.05)]
    out += [hk.sweep(path[:2], tray, 'painted', up=(c, s, 0)), hk.sweep(path[1:], tray, 'painted', up=(0, 0, 1))]
    out += [hk.tube([Vector(p) + Vector((-s * d + c * .06, c * d + s * .06, .06)) for p in path], .05, 5, 'rubber', cap=False) for d in (-.15, 0, .14)]
    out += [hk.box((.25, .9, .5), .02, 'concrete', T((r * c, r * s, .14)) @ hk.turned(z=200 + rnd.uniform(-6, 6))) for r in (8.4, 10.6, 12.8)]
    out += [hk.box((.7, 1.3, 1.7), .03, 'painted', hk.at(-160, 6.35, .85)), hk.box((1.0, 1.6, .2), .02, 'concrete', hk.at(-160, 6.35, .05)), drift(4.6, 5.2, 3.4, 2.4, .6, 11), drift(-5.4, -4.6, 2.2, 1.8, .3, 12)]
    return out, ball


# ---- the bunker -------------------------------------------------------------------------------------------------------------------------------------

def bunker(far):
    """A store under a bank of earth: headwall, wing walls that hold the bank back, a double blast door."""
    out, F = [], -6.3
    front = lambda x: F if abs(x) < 6.6 else F - 1.7 * (abs(x) - 6.6) / 4.4
    def h(x, y):
        k = 6.0 * smooth((11.3 - abs(x)) / 6.4) ** .8 * smooth((8.3 - y) / 7.5) ** .8 * (1 - .1 * smooth((-3.5 - y) / 3))
        lump = .3 * noise.noise((x * .4, y * .4, 2)) + .1 * noise.noise((x * 1.4, y * 1.4, 5))
        return min(5.85, k) + lump * min(1, k) - .35 * (1 - min(1, k * 2))
    xs = [-11, -8.5, -6.6, -3, 0, 3, 6.6, 8.5, 11] if far else lines(-11, 11, 1.2, -6.6, 6.6)
    n = 5 if far else 12
    out.append(skin([[(x, front(x) + .2 + (7.8 - front(x)) * j / n, h(x, front(x) + .2 + (7.8 - front(x)) * j / n)) for j in range(n + 1)] for x in xs], 'sand'))
    # headwall with the door's opening
    D, DH = 2.3, 3.7
    hole = (-D, D, -.3, DH)
    out += [wall([-6.8, -D, D, 6.8] if far else lines(-6.8, 6.8, .9, -D, D), [-.3, DH, 5.7] if far else lines(-.3, 5.7, .75, 0, .4, DH), F - .5, holes=[hole])]
    out += [B(-6.8, 6.8, F, F + .3, 4, 5.7), *[B(*sorted((s * 6.3, s * 6.86)), F - .49, F + .3, -.3, 5.7) for s in (-1, 1)], B(-7.0, 7.0, F - .75, F + .35, 5.7, 6.0, 'concrete', 0 if far else .04), reveal((-D, D, 0, DH), F - .5, F + .7)]
    for s in (-1, 1):
        a, b = (s * 6.8, F), (s * 10.9, F - 1.7)
        ha, hb = 5.75, 1.1
        m = 1 if far else 8
        P = []
        for k in range(m + 1):
            t = k / m; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            top = max(hb, h(x, front(x) + .3) + .35) if 0 < k < m or far else (ha if k == 0 else hb)
            P.append([(x, y - .3, z) for z in ([-.3, top] if far else [-.3, .15, .6, 1.2 if top > 1.5 else .8, max(1.0, top * .6), top])] + [(x, y + .1, top), (x, y + .1, -.3)])
        out.append(skin(P, 'concrete', flip=s < 0))
        e = P[-1]; out.append(solid([*[(p[0], p[1], p[2]) for p in (e[0], e[-3], e[-2], e[-1])], *[(p[0] + s * .05, p[1], p[2]) for p in (e[0], e[-3], e[-2], e[-1])]], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'concrete'))
        # the leaf: thick plate, ribs, hinges, a wheel
        x0, x1 = sorted((s * .02, s * D)); y = F + .25
        out.append(B(x0, x1, y, y + .25, .05, DH, 'painted', 0 if far else .015))
        if far: continue
        out += [B(x0 + .12, x1 - .12, y - .09, y, z, z + .16, 'painted') for z in (.35, 1.15, 1.95, 2.75, 3.35)] + [B(x - .08, x + .08, y - .1, y, .12, DH - .06, 'painted') for x in (x0 + .12, x1 - .12)]
        out += [B(*sorted((s * (D - .32), s * (D + .02))), y - .16, y, z, z + .34, 'steel', .02) for z in (.55, 1.75, 2.95)]
        w = [(s * .55 + .24 * math.cos(math.tau * k / 14), y - .22, 1.55 + .24 * math.sin(math.tau * k / 14)) for k in range(14)]
        out += [hk.tube(w, .022, 5, 'steel', closed=True), hk.tube([(s * .55, y - .24, 1.55), (s * .55, y, 1.55)], .04, 6, 'steel')] + [hk.tube([(s * .55, y - .22, 1.55), w[k]], .014, 3, 'steel', cap=False) for k in (1, 6, 10)]
        # buttress fins on the headwall that widen upward
        out += [plate([(s * x - .15, F - .48, -.2), (s * x - .15, F - .72, -.2), (s * x - .15, F - 1.2, 5.7), (s * x - .15, F - .48, 5.7)], (.3, 0, 0)) for x in (3.1, 5.6)]
    out.append(B(-4.5, 4.5, F - 1.7, F + .7, -.3, .05, 'concrete', 0 if far else .02))
    for k, (x, y) in enumerate(((-3.4, -1.5), (3.2, -.8), (.3, 3.2))):
        z = h(x, y)
        out.append(hk.lathe([(.22, z - .3), (.22, z + .75), (.45, z + .78), (.45, z + .92), (0, z + 1.1)], 6 if far else 12, 'painted', T((x, y, 0)) @ hk.turned(x=random.Random(k).uniform(-4, 4))))
    if far: return out + [B(-.35, .35, F - .9, F - .5, 4.3, 4.6, 'lamp')]
    out += lamp_box(0, F - .85, 4.45, .6, .34, .26) + [B(3.7, 4.3, F - .72, F - .5, 1.1, 2.0, 'painted', .02), hk.tube([(4, F - .56, 2), (4, F - .56, 4.6), (.3, F - .56, 4.6)], .03, 4, 'painted', cap=False), B(-4.55, -3.95, F - .53, F - .5, 1.5, 2.3, 'signface')]
    out += [drift(5.9, F - 1.0, 2.2, 1.3, .55, 14), drift(-5.6, F - 1.1, 1.6, 1.0, .3, 15), drift(1.6, F - .1, 1.3, .55, .14, 16)]
    # posts keep wheels off the headwall's corners
    out += [hk.lathe([(.12, -.2), (.12, .95), (.09, 1.02), (0, 1.04)], 8, 'painted', T((x, F - 1.45, 0)) @ hk.turned(x=t, y=-t)) for x, t in ((-2.75, 1), (2.75, 5))]
    return out


# ---- the water tank ---------------------------------------------------------------------------------------------------------------------------------

def watertank(far):
    """A plated bowl on six braced legs, its pipe down the middle."""
    out, rnd = [], random.Random(31)
    low = [(6 * math.sin(a), 31.7 - 3.7 * math.cos(a)) for a in [math.pi / 2 * k / (3 if far else 8) for k in range(4 if far else 9)]]
    prof = low + ([(6, 34.8), (3.2, 36.1), (0, 36.6)] if far else [(6.0, 32.7), (6.03, 32.72), (6.03, 33.75), (6.0, 33.77), (6.0, 34.75), (6.16, 34.78), (6.16, 34.9), (5.9, 34.98), (4.6, 35.6), (2.6, 36.2), (.9, 36.5), (0, 36.55)])
    out.append(hk.lathe(prof, 16 if far else 36, 'painted'))
    leg = lambda k, z: Vector((math.cos(math.tau * k / 6 + .26), math.sin(math.tau * k / 6 + .26), 0)) * (7.6 - (7.6 - 6.05) * z / 32.4) + Vector((0, 0, z))
    tiers = [.4, 10.4, 20.4, 30.2]
    for k in range(6):
        out.append(hk.tube([leg(k, 0), leg(k, 31.7)] if far else [leg(k, z) for z in (.1, 1, 2.5, 5, 10.4, 15.4, 20.4, 25.3, 30.2, 31.7)], .3, 5 if far else 9, 'painted'))
        p = leg(k, 0)
        out.append(B(p.x - .8, p.x + .8, p.y - .8, p.y + .8, -.4, .28, 'concrete'))
        for a, b in zip(tiers, tiers[1:]):
            out.append(hk.tube([leg(k, b), leg(k + 1, b)], .13, 3 if far else 6, 'painted', cap=False))
            if far and a > 1 and k % 2: continue
            for p, q in ((leg(k, a + .5), leg(k + 1, b - .3)), (leg(k + 1, a + .5), leg(k, b - .3))): out.append(hk.tube([p, q], .06 if far else .04, 3 if far else 4, 'steel', cap=False))
        if far: continue
        out.append(hk.lathe([(.5, .27), (.5, .33), (.28, .34)], 8, 'steel', T((leg(k, 0).x, leg(k, 0).y, 0))))
        for b in tiers[1:]: out.append(hk.lathe([(.3, -.35), (.36, -.33), (.36, .33), (.3, .35)], 8, 'steel', T(leg(k, b)), nowear=True))
        # turnbuckles where the rods cross
        for a, b in zip(tiers, tiers[1:]):
            m = (leg(k, a) + leg(k + 1, b)) / 2; out.append(hk.lathe([(0, -.2), (.13, -.12), (.13, .12), (0, .2)], 5, 'steel', T(m), nowear=True))
    out.append(hk.tube([(0, 0, -.2), (0, 0, 28.4)], .55, 6 if far else 14, 'painted', cap=False) if far else hk.lathe([(1.0, -.3), (1.0, .35), (.58, .36), (.55, .5), (.55, 1.2), (.55, 3), (.55, 9.9), (.62, 9.92), (.62, 10.2), (.55, 10.22), (.55, 19.9), (.62, 19.92), (.62, 20.2), (.55, 20.22), (.55, 27), (.9, 27.9), (1.4, 28.3)], 14, 'painted'))
    # balcony
    out.append(hk.lathe([(5.9, 31.62), (7.05, 31.62), (7.05, 31.74), (5.9, 31.74)], 16 if far else 36, 'steel'))
    if far: return out + [hk.lathe([(7.0, 32.7), (7.06, 32.7), (7.06, 32.8), (7.0, 32.8), (7.0, 32.7)], 16, 'painted'), hk.lathe([(.14, 36.9), (.1, 37.1), (0, 37.15)], 6, 'redlamp')]
    ring = [(7.0 * math.cos(math.tau * k / 30 + .32), 7.0 * math.sin(math.tau * k / 30 + .32), 31.74) for k in range(30)]
    out += rail(ring + [ring[0]], 1.05, 9)
    out += [plate([(r * math.cos(a), r * math.sin(a), z) for r, z in ((5.9, 31.62), (6.95, 31.62), (5.93, 30.9))], (-math.sin(a) * .06, math.cos(a) * .06, 0), 'steel') for a in [math.tau * (k + .5) / 18 for k in range(18)]]
    # ladder up one leg to the balcony, with hoops, then up the bowl to the roof hatch
    a = math.tau / 6 * 4 + .26
    d, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    p, q = leg(4, .3) + d * .55, leg(4, 31.8) + d * .6
    out += ladder(p, q, s, .46, .5)
    for z in np.arange(3, 31, 2.8):
        c = p.lerp(q, z / 31.5); out.append(hk.sweep([c + s * .33 * math.cos(t) + d * (.68 * math.sin(t)) for t in [math.pi * k / 6 for k in range(7)]], [(.012, -.03), (.012, .03), (-.012, .03), (-.012, -.03)], 'painted', up=(0, 0, 1), cap=False, nowear=True))
    for t in (.3, .5, .7): out.append(hk.tube([p.lerp(q, 3 / 31.5) + s * .33 * math.cos(math.pi * t) + d * .68 * math.sin(math.pi * t), p.lerp(q, 30.6 / 31.5) + s * .33 * math.cos(math.pi * t) + d * .68 * math.sin(math.pi * t)], .015, 3, 'painted', cap=False))
    for z in np.arange(4, 31, 4.5): c = leg(4, float(z)); out.append(B(-.05, .05, -.3, .3, -.05, .05, 'steel')); out[-1].data.transform(T(c + d * .35) @ hk.turned(z=math.degrees(a)))
    b = a + .5; e = Vector((math.cos(b), math.sin(b), 0)); g = Vector((-e.y, e.x, 0))
    out += ladder(e * 6.22 + Vector((0, 0, 31.74)), e * 6.3 + Vector((0, 0, 35.9)), g, .46, .4)
    out += [hk.lathe([(.45, -.2), (.45, .35), (.5, .36), (0, .46)], 10, 'steel', T((e.x * 4.9, e.y * 4.9, 35.3))), hk.lathe([(.35, 36.4), (.35, 36.75), (.6, 36.78), (.1, 37.0), (0, 37.0)], 10, 'steel'), hk.lathe([(.12, 36.98), (.15, 37.1), (.09, 37.25), (0, 37.28)], 8, 'redlamp')]
    # overflow, a valve box at the foot, the ground pipe
    out += [hk.tube([(5.3, 1.8, 33.8), (6.3, 2.15, 33.8), (6.35, 2.17, 30), (1.0, .35, 26.6), (.75, .26, 25.8), (.75, .26, .4)], .07, 5, 'steel', cap=False)]
    out += [B(1.2, 2.5, -.7, .7, -.3, .9, 'concrete', .03), hk.box((1.4, 1.5, .08), .01, 'steel', T((1.85, 0, .95)) @ hk.turned(z=3)), hk.tube([(2.4, 0, .45), (5.4, -.2, .45), (5.6, -.2, .3), (5.6, -.2, -.3)], .16, 8, 'steel'), hk.lathe([(.24, -.04), (.24, .04), (0, .04)], 10, 'steel', T((3.4, -.07, .45)) @ hk.turned(y=90))]
    return out


# ---- all of it --------------------------------------------------------------------------------------------------------------------------------------

def tank_stains():
    rnd = random.Random(5)
    out = [dict(at=(6.05 * math.cos(a), 6.05 * math.sin(a), z), width=w, length=l, strength=k) for a, z, w, l, k in [(rnd.random() * math.tau, rnd.choice((34.8, 34.8, 33.7, 32.7)), rnd.uniform(.15, .5), rnd.uniform(1.2, 3), rnd.uniform(.5, 1)) for _ in range(26)]]
    return out + [dict(at=(.6 * math.cos(a), .6 * math.sin(a), z), width=.3, length=5, strength=.8) for a, z in ((.5, 27.5), (2.6, 20), (4.4, 10))]


def tower_stains():
    rnd = random.Random(15)
    out = [dict(at=(5.65 * math.cos(a), 5.65 * math.sin(a), 18.5), width=.35, length=1.2, strength=.8) for a in [rnd.random() * math.tau for _ in range(16)]]
    out += [dict(at=(1.6 * math.cos(a), 1.6 * math.sin(a), 17), width=.35, length=rnd.uniform(4, 10), strength=.7) for a in (.4, 1.9, 3.2, 4.4, 5.6)]
    out += [dict(at=(x, y, 6.8), width=.5, length=rnd.uniform(2, 5), strength=rnd.uniform(.4, .8)) for y in (-6, 6) for x in np.arange(-26.8, -3, 2.9)]
    return out + [dict(at=(x, y, z - .06), width=.3, length=.9, strength=.6) for z in (.95, 4.45) for y in (-6, 6) for x in np.arange(-26.6, -4, 3)]


def ball_stains():
    rnd = random.Random(25)
    out = []
    for _ in range(26):
        a, b = rnd.random() * math.tau, rnd.uniform(-.2, .8)
        out.append(dict(at=(6.5 * math.cos(a) * math.cos(b), 6.5 * math.sin(a) * math.cos(b), 9.85 + 6.5 * math.sin(b)), dir=(math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), -math.cos(b)), width=rnd.uniform(.3, .8), length=rnd.uniform(1.5, 4), strength=rnd.uniform(.35, .8)))
    return out + [dict(at=(5.5 * math.cos(a), 5.5 * math.sin(a), 4.6), width=.5, length=rnd.uniform(2, 4), strength=.7) for a in np.arange(.3, 6.2, .55)]


def main():
    out = hk.args()[0]
    want = set(hk.args()[2].split(',')) if len(hk.args()) > 2 else None     # a third word picks nodes, for trying things out
    hk.reset()
    nodes = []
    def add(name, make, stains=(), after=None, **kw):
        if want and name not in want: return
        for far in (False, True):
            ob = finish(name + ('_far' if far else ''), make(far), [dict(s, width=s['width'] * 1.6) for s in stains] if far else stains, **kw)
            if after: after(ob)
            nodes.append(ob)
    leaves = lambda which: lambda far: sum((leaf(-IN + LEAF * k, RAILS[k % 2], k, far) for k in which), [])
    runs = lambda which: sum((leaf_stains(-IN + LEAF * k, RAILS[k % 2], k) for k in which), [])
    add('hangar', lambda far: outside(far, True), front_stains(), daylight)
    if not want or 'hangar_room' in want:
        for far in (False, True):
            slab, inner = room(far); name = 'hangar_room' + ('_far' if far else '')
            # the room is baked by itself, without the sky or the ground: only its corners and undersides are dark
            nodes.append(hk.join(name, [finish('slab', [slab]), finish('room', inner, reach=3.0, ground=False)]))
    add('hangar_shut', lambda far: [B(-33, 33, -35.5, -27, -.3, .04), front(-31.2, 31.2, -26.5, -26.4, .04, 16.6, 'steel', '')])      # a slab, and a dark board: no daylight between the leaves
    # the doors: six leaves that stay where they are, and the two that slide (layout.js says how far)
    add('hangar_doors', leaves((0, 3, 4, 5, 6, 7)), runs((0, 3, 4, 5, 6, 7)), even)
    add('leaf_back', leaves((1,)), runs((1,)), even)
    add('leaf_front', leaves((2,)), runs((2,)), even)
    add('inside', lambda far: indoors(inside(far)), reach=3.0, ground=False)
    add('ctower', ctower, tower_stains(), reach=4.0)
    if not want or 'radar' in want:
        for far in (False, True):
            base, ball = radar(far)
            back = shade(ball.pop(0)) if not far else None
            a, b = shade(hk.join('radar' + ('_far' if far else ''), base)), hk.shade(hk.join('ball', ball), 3)     # the panels stay flat: their own, much sharper, limit
            nodes.append(hk.bake_masks(hk.join(a.name, [a, b, back]), stains=ball_stains(), reach=4.0, rays=48))
    add('bunker', bunker, [dict(at=(x, -6.9, 5.7), width=.5, length=l, strength=.8) for x, l in ((-6, 4), (-4.4, 2.5), (-1.2, 1.8), (1.9, 1.9), (4.5, 5), (6.3, 3))] + [dict(at=(x, -6.1, 3.5), width=.3, length=2.5, strength=.8) for x in (-1.9, -.4, 1.2, 2)], reach=4.0)
    add('watertank', watertank, tank_stains(), reach=4.0)
    hk.export_glb(nodes, os.path.join(out, 'buildings.glb'))


if __name__ == '__main__': main()
