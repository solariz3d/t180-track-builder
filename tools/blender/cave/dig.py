# tools/blender/cave/dig.py: THE DIG'S GEAR. Everything people brought into the cave to dig out what lies in its back wall; heavy, used, left in a hurry.
#   blender -b --factory-startup -P tools/blender/cave/dig.py -- app/home/world/assets/cave [- node node ...]
# Writes dig.glb: one node per piece and a `_far` for each; what the file carries is told in hubkit.py. Node names after a lone `-` build only those (for a quick look).
# Every piece is made twice by the same function: with FAR on, the part-makers leave out bevels and sides, and small parts go. Timber's UV has v along the grain.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

V, TAU, turned = Vector, math.tau, hk.turned
FAR, RND = False, random.Random(1)


def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def jit(a): return RND.uniform(-a, a)


# ---- the part-makers, each with a cheap version for the distance ------------------------------------------------------------------------------------

def run(a, b, n):
    a, b = V(a), V(b)
    return [a.lerp(b, k / n) for k in range(n + 1)]


def hang(a, b, sag, n=6):
    """A line hanging between two points."""
    return [p - V((0, 0, sag * 4 * (k / n) * (1 - k / n))) for k, p in enumerate(run(a, b, n))]


def soft(pts, k=2):
    """A curve through the points: cable does not turn corners."""
    if FAR: return pts
    p = [V(q) for q in pts]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(k):
            t = i / k
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def pipe(path, r=.024, mat='zinc', n=8, cap=None, closed=False, m=None):
    if cap is None: cap = r >= .018 and not FAR
    if FAR:
        n = 3 if r < .06 else 5
        if len(path) > 4: path = list(path)[::3] + ([] if closed or (len(path) - 1) % 3 == 0 else [path[-1]])
    ob = hk.tube(path, r, n, mat, cap=cap, closed=closed, matrix=m)
    if cap and not closed:   # the two ends are flats, not part of the round
        for f in ob.data.polygons[-2:]: ob.data.attributes[hk.NOWEAR].data[f.index].value = False
    return ob


def beam(a, b, w, h, mat='paint', up=None, c=.006, seg=1, cap=True, m=None, path=None):
    """A squared bar from a to b: w across, h along `up`."""
    pts = [V(p) for p in path] if path else run(a, b, (1 if seg < 5 else 3) if FAR else seg)
    if up is None: up = (0, 0, 1) if abs((pts[-1] - pts[0]).normalized().z) < .8 else (0, 1, 0)
    x, y = w / 2, h / 2
    sec = [(x, -y), (x, y), (-x, y), (-x, -y)] if FAR or not c else [(x, c - y), (x, y - c), (x - c, y), (c - x, y), (-x, y - c), (-x, c - y), (c - x, -y), (x - c, -y)]
    return hk.sweep(pts, sec, mat, up=up, cap=cap, matrix=m)


def taper(a, b, s0, s1, mat='paint', up=(1, 0, 0), c=.02, seg=6, m=None):
    """A box leg whose section (across, along `up`) changes from s0 to s1."""
    ob = beam(a, b, 1, 1, mat, up, 0 if FAR else .5 * c / max(s0), seg)
    a, b = V(a), V(b)
    d = b - a; L = d.length; d.normalize()
    y = V(up); x = y.cross(d).normalized(); y = d.cross(x)
    for v in ob.data.vertices:
        q = v.co - a; t = max(0, min(1, q.dot(d) / L))
        v.co = a + d * q.dot(d) + x * q.dot(x) * (s0[0] + (s1[0] - s0[0]) * t) + y * q.dot(y) * (s0[1] + (s1[1] - s0[1]) * t)
    uv = ob.data.uv_layers.active.data
    for l in uv: l.uv.x *= s0[0]
    if m is not None: ob.data.transform(m)
    return ob


def rolled(a, b, sec, mat='paint', up=None, seg=1, cap=True, m=None):
    """A rolled section along a line; far away only its outline is left."""
    if FAR:
        xs, ys = [p[0] for p in sec], [p[1] for p in sec]
        sec = [(max(xs), min(ys)), (max(xs), max(ys)), (min(xs), max(ys)), (min(xs), min(ys))]; seg = 1
    pts = run(a, b, seg)
    if up is None: up = (0, 0, 1) if abs((pts[-1] - pts[0]).normalized().z) < .8 else (0, 1, 0)
    return hk.sweep(pts, sec, mat, up=up, cap=cap, matrix=m)


def I(h, w, f=.014, t=.01):
    H, W, t = h / 2, w / 2, t / 2
    return [(-W, -H), (W, -H), (W, f - H), (t, f - H), (t, H - f), (W, H - f), (W, H), (-W, H), (-W, H - f), (-t, H - f), (-t, f - H), (-W, f - H)]
def C(h, w, t=.008):
    H = h / 2
    return [(0, -H), (w, -H), (w, t - H), (t, t - H), (t, H - t), (w, H - t), (w, H), (0, H)] if w > 0 else [(-x, y) for x, y in reversed(C(h, -w, t))]
def L(w, t=.007): return [(0, 0), (w, 0), (w, t), (t, t), (t, w), (0, w)]


def blk(size, pos=(0, 0, 0), mat='paint', b=None, rot=(0, 0, 0), cuts=0, m=None):
    if b is None: b = .006 if min(size) >= .04 else 0
    mm = T(*pos) @ turned(*rot)
    ob = hk.box(size, 0 if FAR else b, mat, None, 1, 0 if FAR else cuts)
    if 0 < b <= .016 and not FAR:
        # one UV to a corner, that of the flat it bounds: the narrow chamfer stretches, which nobody sees, and the file keeps a third of the vertices
        me = ob.data; at, uv = [], me.uv_layers.active.data
        for v in me.vertices:
            k = max(range(3), key=lambda i: abs(v.co[i]) / size[i])
            at.append(hk._box_uv(v.co, [v.co[i] if i == k else 0 for i in range(3)]))
        for l, u in zip(me.loops, uv): u.uv = at[l.vertex_index]
    ob.data.transform(m @ mm if m is not None else mm)
    return ob


def lat(prof, n=16, mat='steel', m=None, **kw):
    if FAR: n = max(5, n // 2); prof = [p[:2] for p in prof]
    return hk.lathe(prof, n, mat, m, **kw)


def grid(rows, mat, m=None, uv=None, flip=False, wrap=False):
    """A sheet of rows of points; it faces (along a row) x (row to row). UV0 is arc length along the first row by arc length up the first column."""
    nu, nv = len(rows[0]), len(rows)
    verts = [p for r in rows for p in r]
    us = [0.0]; vs = [0.0]
    mid = rows[nv // 2]
    for i in range(1, nu + wrap): us.append(us[-1] + math.dist(mid[i % nu], mid[i - 1]))
    for j in range(1, nv): vs.append(vs[-1] + math.dist(rows[j][nu // 2], rows[j - 1][nu // 2]))
    faces, uvs = [], []
    for j in range(nv - 1):
        for i in range(nu - 1 + wrap):
            for q in ([(i, j), (i + 1, j), (i + 1, j + 1)], [(i, j), (i + 1, j + 1), (i, j + 1)]):   # always the same diagonal, so the two sides of a cloth never cross
                if flip: q.reverse()
                faces.append([b * nu + a % nu for a, b in q])
                uvs += [uv(verts[b * nu + a % nu], us[a], vs[b]) if uv else (us[a], vs[b]) for a, b in q]
    return hk.mesh(verts, faces, mat, uvs, m)


def cloth(fn, nu, nv, mat='canvas', thick=.012, m=None):
    """fn(u, v) over 0..1 as a cloth seen from both sides."""
    if FAR: nu, nv = max(2, round(nu / 2.6)), max(1, round(nv / 2.6))
    rows = [[V(fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    back = []
    for j in range(nv + 1):
        r = []
        for i in range(nu + 1):
            du = rows[j][min(nu, i + 1)] - rows[j][max(0, i - 1)]; dv = rows[min(nv, j + 1)][i] - rows[max(0, j - 1)][i]
            r.append(rows[j][i] - du.cross(dv).normalized() * thick)
        back.append(r)
    rim = lambda q: [q[0][i] for i in range(nu)] + [q[j][nu] for j in range(nv)] + [q[nv][i] for i in range(nu, 0, -1)] + [q[j][0] for j in range(nv, 0, -1)]
    return [grid(rows, mat, m), grid(back, mat, m, flip=True)] + ([] if FAR else [grid([rim(back), rim(rows)], mat, m, wrap=True)])


def quad(w, h, m, mat='steel', dark=0.0):
    """A flat patch facing local +Z; `dark` closes its occlusion, so it stands for a hole."""
    ob = hk.mesh([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], mat, None, m)
    return hk.hollow(ob, dark) if dark else ob


def hole(m, r=.03, mat='concrete', n=5):
    if FAR: return None
    return hk.hollow(hk.mesh([(r * math.cos(TAU * k / n), r * math.sin(TAU * k / n), .003) for k in range(n)], [tuple(range(n))], mat, None, m, True), .9)


def bolt(m, s=.02, mat='steel'):
    return None if FAR else hk.lathe([(s * .92, 0), (s * .92, s * .65), (0, s * .65)], 6, mat, m)


def aim(a, b):
    """A frame at a with +Z towards b."""
    d = V(b) - V(a)
    return Matrix.Translation(V(a)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()


def wheel(r, w, m, hub='paint', n=16, tyre='rubber', ri=None):
    """Its outer side is local +Z."""
    ri = ri or r * .56
    out = [lat([(ri, -w / 2), (r * .9, -w / 2), (r, -w * .3), (r, w * .3), (r * .9, w / 2), (ri, w / 2)] if not FAR else [(0, -w / 2), (r, -w / 2), (r, w / 2), (0, w / 2)], n, tyre, m)]
    for s in (0, 180):
        q = m @ turned(x=s)
        if s and not FAR: out.append(lat([(ri, w * .5), (ri * .9, w * .2), (0, w * .2)], n, hub, q)); break
        out.append(lat([(ri, w * .5), (ri * .9, w * .2), (ri * .42, w * .28), (ri * .38, w * .56), (0, w * .56)] if not FAR else [(ri, w * .51), (0, w * .51)], n, hub, q))
        if not FAR: out += [bolt(q @ T(ri * .64 * math.cos(a), ri * .64 * math.sin(a), w * .24), .018) for a in [TAU * k / 5 for k in range(5)]]
    return out


def shell(pts):
    """The convex hull of some points, its flat faces whole."""
    bm = bmesh.new()
    for p in pts: bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=.03, verts=bm.verts, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stone(seed, size, cuts=6, bev=.02, pos=(0, 0, 0), rot=(0, 0, 0), mat='rock', beds=()):
    """A block with its corners split off by flat planes: broken rock, not a pebble. `beds` are heights (-.5 to .5) at which a level line of points is
    set round it, a little pushed in or out, so big faces are not dead flat."""
    rnd = random.Random(seed)
    pts = [V((x, y, z)) * .5 + V([rnd.uniform(-.12, .12) for _ in range(3)]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    for _ in range(min(cuts, 3) if FAR else cuts):
        bm = shell(pts)
        n = V([rnd.gauss(0, 1) for _ in range(3)]); n.z *= .75; n.normalize()
        d = max(p.dot(n) for p in pts) * rnd.uniform(.62, .84)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        pts = [v.co.copy() for v in bm.verts]; bm.free()
    bm = shell([V((p.x * size[0], p.y * size[1], p.z * size[2])) for p in pts])
    if not FAR and bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
    for z in () if FAR else beds:
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V((0, 0, z * size[2])), plane_no=V((.06, .1, 1)))['geom_cut']
        for v in cut:
            if isinstance(v, bmesh.types.BMVert): v.co += V((v.co.x, v.co.y, 0)).normalized() * rnd.uniform(-.018, .012) * size[0] ** .5
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free()
    ob = hk.mesh([v.co for v in me.vertices], [tuple(f.vertices) for f in me.polygons], mat, None, T(*pos) @ turned(*rot))
    bpy.data.meshes.remove(me)
    return ob


def ladder(a, b, wide=.36, step=.28, mat='zinc', across=(1, 0, 0), r=.011, stile=(.02, .055), every=1.2, n=5):
    a, b, x = V(a), V(b), V(across).normalized()
    out = [beam(a + x * s * wide / 2, b + x * s * wide / 2, stile[0], stile[1], mat, x.cross(b - a), .003, max(1, round((b - a).length / every))) for s in (-1, 1)]
    c = int((b - a).length / step)
    for k in range(1, c + 1, 2 if FAR else 1):
        p = a.lerp(b, (k - .4) / c)
        out.append(pipe([p - x * wide / 2, p + x * wide / 2], r, mat, n, False))
    return out


def loops(m, r, turns, t=.022, mat='rubber', n=12):
    """A coil of cable: rings lying a little askew."""
    out = []
    for k in range(turns):
        rr, q = r + jit(.035), m @ T(jit(.02), jit(.02), t * 1.5 * (k // 2) + .02) @ turned(jit(4), jit(4))
        out.append(pipe([(rr * math.cos(TAU * i / n), rr * math.sin(TAU * i / n), jit(.008)) for i in range(n)], t, mat, 4, closed=True, m=q))
    return out


def bag(pos, z=0, s=1.0):
    ob = blk((.62 * s, .36 * s, .17 * s), (0, 0, .085 * s), 'canvas', .05, cuts=0 if FAR else 1)
    for v in ob.data.vertices:
        e = (abs(v.co.x) / (.31 * s)) ** 3
        v.co.z = v.co.z * (1 - .45 * e) + .02 * e; v.co.y *= 1 - .1 * e
        v.co += noise.noise_vector(v.co * 6 + V(pos)) * .018
    ob.data.transform(T(*pos) @ turned(jit(5), jit(5), z))
    return ob


# ---- scaffold ---------------------------------------------------------------------------------------------------------------------------------------

def coupler(x, y, z, turn=0):
    if FAR: return []
    m = T(x, y, z) @ turned(z=turn)
    return [blk((.066, .074, .062), (0, 0, 0), 'zinc', .012, m=m), bolt(m @ T(.034, .012, 0) @ turned(y=90), .016)]


def scaffold():
    """Tiles by 2.5 in x and 2.0 in z. It owns its left standards; the outer face, with rails and brace, is -y. The deck is walked on at z 2.0."""
    out, x0, x1 = [], -1.25, 1.25
    for y in (-.6, .6):
        out.append(pipe(run((x0, y, 0), (x0, y, 2), 4), .0242))
        out.append(pipe([(x0, y, -.0), (x0, y, .11)], .031, n=8))                     # the sleeve over the joint
        out.append(pipe(run((x0, y + math.copysign(.05, y), 1.83), (x1, y + math.copysign(.05, y), 1.83), 4), .0242))
        out += coupler(x0, y + math.copysign(.024, y), 1.83)
    for x in (x0 + .05, -.4, .42):
        out.append(pipe(run((x, -.78, 1.88), (x, .76, 1.88), 2), .0242))
        for y in (-.65, .65): out += coupler(x, y, 1.856, 90)
    for z in (.5, 1.02):
        out.append(pipe(run((x0, -.55, z), (x1, -.55, z + .004), 4), .0242)); out += coupler(x0, -.575, z)
    out.append(pipe(run((x0 + .02, -.7, .12), (x1 - .02, -.7, 1.8), 4), .0242))      # the brace
    out += coupler(x0 + .06, -.66, .16) + coupler(x1 - .09, -.68, 1.76)
    for k in range(5):
        y = -.47 + k * .235
        end = x1 - .004 if k < 3 else .55 if k == 3 else .53                          # two boards short: the ladder comes up there
        z, tip = 1.962 + jit(.006), jit(.012)
        a = V((x0 + .004 + jit(.0), y, z)); b = V((end, y + tip, z + jit(.008)))
        out.append(beam(0, 0, .222, .038, 'timber', c=.006, path=[a, a.lerp(b, .5) - V((0, 0, .012 + jit(.006))), b]))
        if not FAR:
            for p, s in ((a, 1), (b, -1)): out.append(blk((.03, .226, .043), (p.x + s * .02, p.y, p.z), 'zinc', 0))
    out.append(beam((x0 + .03, -.52, 2.075), (x1 - .02, -.52, 2.07), .03, .15, 'timber', c=.004, seg=2))
    return out


def scaffold_end():
    """The last pair of standards, in the last bay's own frame."""
    out, x = [], 1.25
    for y in (-.6, .6):
        out += [pipe(run((x, y, 0), (x, y, 2), 4), .0242), pipe([(x, y, 0), (x, y, .11)], .031)] + coupler(x, y + math.copysign(.024, y), 1.83)
    for z in (.5, 1.02): out += coupler(x, -.575, z)
    out.append(pipe(run((x + .05, -.78, 1.88), (x + .05, .76, 1.88), 2), .0242))
    return out


def scaffold_ladder():
    """In the bay's frame: it leans up through the gap in the deck."""
    return ladder((.36, .35, .02), (1.02, .35, 2.5), .34, .27, 'zinc', (0, 1, 0)) + [pipe([(1.0, .1, 1.93), (1.0, .6, 1.93)], .0242)]


def scaffold_base():
    """What the lowest bay stands on, in the bay's frame: screw feet over sole boards. Lift the bay by 0.16."""
    out = []
    for y in (-.6, .6):
        out += [pipe([(-1.25, y, .05), (-1.25, y, .17)], .018, 'steel', 8), blk((.15, .15, .01), (-1.25, y, .046), 'zinc', 0, (0, 0, jit(9))),
                lat([(.04, .115), (.04, .14), (0, .14)], 6, 'zinc', T(-1.25, y))]
    return out + [beam((-1.25, -.95, .02), (-1.23, .95, .02), .225, .04, 'timber', c=.006, seg=2)]


def scaffold_top():
    """The guard rail of the topmost deck, in that bay's frame."""
    out = []
    for y in (-.6, .6): out += [pipe(run((-1.25, y, 2), (-1.25 + jit(.01), y, 3.1), 2), .0242), pipe([(-1.25, y, 2), (-1.25, y, 2.11)], .031)]
    for z in (2.5, 3.02):
        for y in (-.55, .55): out += [pipe(run((-1.25, y, z), (1.25, y, z), 3), .0242)] + coupler(-1.25, y * 1.045, z)
    return out


# ---- lamps ------------------------------------------------------------------------------------------------------------------------------------------

def flood(m, w=.52, h=.4, body='steel', plain=False):
    """A flood head looking along local +Z, hung in a yoke across x. `plain` for one that nobody stands beside."""
    d = .16
    back = [[(-w * .3, -h * .3, -d), (w * .3, -h * .3, -d), (w * .3, h * .3, -d), (-w * .3, h * .3, -d)], [(-w / 2, -h / 2, .02), (w / 2, -h / 2, .02), (w / 2, h / 2, .02), (-w / 2, h / 2, .02)],
            [(-w / 2, -h / 2, .06), (w / 2, -h / 2, .06), (w / 2, h / 2, .06), (-w / 2, h / 2, .06)], [(-w * .455, -h * .44, .06), (w * .455, -h * .44, .06), (w * .455, h * .44, .06), (-w * .455, h * .44, .06)]]
    out = [grid(back, body, m, wrap=True), quad(w * .6, h * .6, m @ T(0, 0, -d) @ turned(x=180), body), quad(w * .91, h * .88, m @ T(0, 0, .06), 'lampglass')]
    if plain: out.append(hk.strip([(-w / 2 - .02, 0, 0), (-w / 2 - .02, h * .8, 0), (w / 2 + .02, h * .8, 0), (w / 2 + .02, 0, 0)], .05, .01, 'steel', (0, 0, 1), 0, matrix=m))
    elif not FAR:
        out += [blk((.012, h * .62, .07), (x * w * .14, 0, -d - .02), body, 0, m=m) for x in (-2, -1, 0, 1, 2)]   # cooling fins
        out += [pipe([(x * w * .22, -h * .46, .075), (x * w * .22, h * .46, .075)], .004, body, 3, m=m) for x in (-1, 0, 1)]
        y = -h / 2 - .06
        out.append(hk.strip([(-w / 2 - .02, 0, -.02), (-w / 2 - .02, y, -.02), (w / 2 + .02, y, -.02), (w / 2 + .02, 0, -.02)], .04, .008, 'zinc', (0, 0, 1), 0, matrix=m))
    return out


def lamp():
    top = V((0, 0, 1.22))
    out = [pipe([(0, 0, .5), (0, 0, 1.24)], .019, 'zinc', 8, True), pipe([(0, 0, .42), (0, 0, .95)], .026, 'paint', 8, True)]
    for a in (20, 143, 262):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        foot = V((.56 * c, .56 * s, .02))
        out += [pipe([(.03 * c, .03 * s, .95), foot], .014, 'paint', 6), pipe([(.02 * c, .02 * s, .5), foot * .52 + V((0, 0, .45))], .009, 'paint', 5), blk((.05, .05, .03), foot, 'rubber', .008)]
    m = T(0, 0, 1.44) @ turned(z=7) @ turned(x=80)                                   # looks along -y, a little down
    out += flood(m, .46, .34)
    out += [pipe([V((0, .15, 1.42)), V((.05, .2, 1.1)), V((.03, .09, .7)), V((.12, .2, .2)), V((.3, .3, .015)), V((.62, .1, .014)), V((.8, .32, .014)), V((.62, .55, .014))], .009, 'rubber', 5)]
    return out + [blk((.11, .07, .13), (0, .05, .8), 'paint2', .008)]


def mast():
    out = []
    # the trailer: frame, canopy, wheels, drawbar
    for y in (-.5, .5): out.append(rolled((-1.05, y, .5), (1.15, y, .5), C(.12, .05 if y < 0 else -.05), 'steel', seg=3))
    out += [rolled((x, -.5, .5), (x, .5, .5), C(.1, .05), 'steel') for x in (-1.0, -.1, 1.1)]
    out += [beam((1.12, s * .42, .5), (2.05, .03 * s, .47), .06, .08, 'steel') for s in (-1, 1)]
    out += [blk((.22, .1, .08), (2.12, 0, .47), 'steel', .01), lat([(.05, 0), (.05, .06, .02), (0, .07)], 10, 'steel', T(2.2, 0, .47)), pipe([(2.18, 0, .5), (2.32, 0, .49)], .022, 'steel', 8, True)]
    body = blk((1.45, .98, .82), (.2, 0, .99), 'paint', .035, cuts=3)
    for v in body.data.vertices:
        if v.co.z > 1.2 and v.co.x > .5: v.co.x -= .14                               # a sloping nose
    out.append(hk.roughen(body, .006, .5))
    for s in (-1, 1):
        q = T(.16, s * .493, .98) @ turned(z=0 if s < 0 else 180)
        out += (louvre(.42, .5, 7, q @ T(-.3, 0, 0)) if s < 0 else []) + [blk((.56, .016, .62), (.28 * -s * -1 if s > 0 else -.28, 0, 0), 'paint', .006, m=q)]
        if not FAR: out += [blk((.1, .02, .035), (.06 * s, -.014, -.12), 'steel', .004, m=q), blk((.03, .03, .08), (-.5, -.01, .2), 'steel', 0, m=q), blk((.03, .03, .08), (-.5, -.01, -.2), 'steel', 0, m=q)]
        out += wheel(.34, .2, T(.1, s * .72, .34) @ turned(x=-90 * s))
        arch = [(.1 + .43 * math.cos(a), .34 + .43 * math.sin(a)) for a in [math.pi * (k / 7) for k in range(8)]]
        out += cloth(lambda u, v: (lambda p: (p[0], s * (.6 + (.26 * (v if s > 0 else 1 - v))), p[1]))(arch[round((1 - u) * 7)]) if not FAR else (.53 - .86 * (1 - u), s * (.6 + .26 * (v if s > 0 else 1 - v)), .34 + .43 * (1 - (2 * u - 1) ** 2)), 7, 1, 'steel', .008)
    out += [pipe([(.1, -.66, .34), (.1, .66, .34)], .03, 'steel', 6), pipe([(-.45, .3, 1.38), (-.45, .3, 1.62), (-.52, .3, 1.7)], .03, 'steel', 8), blk((.36, .5, .02), (.05, .1, 1.41), 'steel', .004),
            blk((.02, .34, .24), (-.535, .15, 1.14), 'steel', .004)]
    # the legs: out on arms, a screw and a foot each
    for x in (-.98, .95):
        for s in (-1, 1):
            r = 1.18 if x < 0 else 1.05
            z = .09
            out += [beam((x, s * .45, .5), (x, s * (r + .05), .5), .07, .07, 'paint2', c=.004), beam((x, s * r, .62), (x, s * r, .3), .06, .06, 'paint2', c=.004), pipe([(x, s * r, .34), (x, s * r, .05)], .02, 'zinc', 7),
                    lat([(.11, 0), (.11, .015), (.04, .05), (0, .05)], 10, 'steel', T(x, s * r, z - .045)), beam((x - .17, s * r, .022), (x + .17, s * (r + .02), .022), .3, .045, 'timber', c=.005)]
            if not FAR: out.append(pipe([(x, s * r, .63), (x, s * r, .7), (x + .12, s * r, .7), (x + .12, s * r, .76)], .009, 'zinc', 5))
    # the mast: four square tubes one in another, behind the body
    mx = -.78
    at = [(.52, 2.55, .2), (2.35, 4.75, .16), (4.55, 6.85, .125), (6.65, 8.85, .09)]
    for k, (z0, z1, w) in enumerate(at):
        lean = lambda z: V((mx + .012 * z, .004 * z, z))
        out.append(beam(lean(z0), lean(z1), w, w, 'zinc', (0, 1, 0), .008, 3))
        if k < 3: out += [blk((w + .05, w + .05, .07), lean(z1 - .03), 'steel', .008), lat([(.05, -.012), (.05, .012), (0, .012)], 10, 'steel', T(*lean(z1 + .02)) @ T(-w * .7, 0, 0) @ turned(x=90))]
        if not FAR: out.append(pipe([lean(z0 + .1) + V((-w * .72, .01, 0)), lean(z1) + V((-w * .72, .01, 0))], .005, 'steel', 4))
    out += [beam((mx, 0, .56), (-.52, 0, .56), .3, .1, 'steel'), beam((mx + .1, -.09, 2.2), (-.35, -.09, 1.36), .05, .05, 'steel', c=.004), beam((mx + .1, .09, 2.2), (-.35, .09, 1.36), .05, .05, 'steel', c=.004)]
    out += [lat([(.09, -.07), (.09, .07), (0, .07)], 12, 'steel', T(mx - .16, 0, 1.25) @ turned(x=90)), pipe([(mx - .16, -.1, 1.25), (mx - .16, -.16, 1.25), (mx - .16, -.16, 1.45), (mx - .16, -.25, 1.45)], .011, 'zinc', 5)]
    # the head
    c = V((mx + .11, .035, 8.86))
    out += [beam(c + V((0, -.95, 0)), c + V((0, .95, .02)), .07, .07, 'zinc', c=.005, seg=2), blk((.14, .14, .16), c, 'steel', .01)]
    for y, z, yaw, dip in ((-.78, 0, -14, 24), (-.27, 0, 4, 31), (.27, 0, -3, 27), (.78, 0, 17, 40)):
        out += flood(T(c.x, c.y + y, 9.12) @ turned(z=90 + yaw) @ turned(x=90 - dip), .44, .36)
    # the cable: curled up the mast, coiled on the drawbar, run off on the ground
    if FAR: out.append(pipe([(mx + .14, .15, 1.4), (mx + .2, .1, 8.7)], .03, 'rubber'))
    else:
        clip = [V((mx + .012 * z + .5 * w + .02, .02, z)) for z, w in ((1.45, .2), (2.5, .2), (4.7, .16), (6.8, .125), (8.8, .09))]   # slack between clips, for a mast that goes down
        for a, b in zip(clip, clip[1:]): out += [pipe([a.lerp(b, t) + V((.02 + .13 * math.sin(math.pi * t ** 1.6), .07 * math.sin(math.pi * t), -.25 * math.sin(math.pi * t))) for t in (0, .15, .4, .65, .88, 1)], .012, 'rubber', 4, False)]
    out += loops(T(1.42, 0, .55), .24, 4, .02, n=10)
    out.append(pipe(soft([(-.5, .4, .8), (-.75, .62, .35), (-1.1, .8, .02), (-1.6, .75, .02), (-2.0, 1.1, .02), (-1.75, 1.5, .02)], 3), .017, 'rubber', 5))
    return out


def louvre(w, h, n, m, mat='steel', deep=.03):
    """Slats, seen from local -y, over a dark back."""
    if FAR: return [quad(w, h, m @ T(0, -.012, 0) @ turned(x=90), mat, .5)]
    rows = []
    for k in range(n):
        z = -h / 2 + h * k / n
        rows += [[(-w / 2, -deep, z), (w / 2, -deep, z)], [(-w / 2, -.004, z + h / n * .8), (w / 2, -.004, z + h / n * .8)]]
    out = [grid(rows, mat, m)]
    out += [blk((.03, deep + .012, h + .05), (s * (w / 2 + .01), -deep / 2 - .004, 0), mat, .003, m=m) for s in (-1, 1)] + [blk((w + .04, deep + .012, .03), (0, -deep / 2 - .004, s * (h / 2 + .012)), mat, .003, m=m) for s in (-1, 1)]
    return out


# ---- the cabin --------------------------------------------------------------------------------------------------------------------------------------

def corrugated(x0, x1, z0, z1, rows, m, mat='paint', pitch=.278, deep=.036, dent=.02, seed=0):
    """A pressed wall along x facing -y: flats and slopes, dented here and there. The pattern is held to x, so pieces of one wall line up."""
    if FAR: cols = [x0, x1]; prof = lambda x: 0; rows = max(1, rows // 2)
    else:
        cols = [x0]
        for k in range(math.floor(x0 / pitch), math.ceil(x1 / pitch) + 1):
            cols += [x for x in [(k + f) * pitch for f in (0, .385, .5, .885)] if x0 + .012 < x < x1 - .012]
        cols.append(x1)
        def prof(x):
            f = (x / pitch + 1e-6) % 1
            return deep * (0 if f < .385 else (f - .385) / .115 if f < .5 else 1 if f < .885 else (1 - f) / .115)
    def push(x, z):
        n = noise.noise(V((x * .9 + seed * 7.1, z * 1.1, seed)))
        return max(0, n - .12) * dent * 4 * min(1, (x - x0) / .3, (x1 - x) / .3)       # none at its ends, where the next piece starts
    return grid([[(x, prof(x) + push(x, z), z) for x in cols] for z in [z0 + (z1 - z0) * j / rows for j in range(rows + 1)]], mat, m, lambda p, u, v: (p[0], p[2]))


def cabin():
    W, D, H, z0 = 6.1, 2.4, 2.6, .12                                                 # it sits on four blocks
    out = [blk((.42, .3, .14), (sx * 2.75, sy * 1.0, .06), 'concrete', .012, (0, 0, jit(4))) for sx in (-1, 1) for sy in (-1, 1)]
    x, y = W / 2, D / 2
    zb, zt = z0 + .12, z0 + H - .03
    f, b = T(0, -y + .03, 0), T(0, y - .03, 0) @ turned(z=180)
    door, win = (-2.05, -1.15, z0 + .17, z0 + 2.16), (.35, 1.85, z0 + 1.02, z0 + 2.02)
    out += [corrugated(-x + .12, door[0], zb, zt, 5, f), corrugated(door[1], win[0], zb, zt, 5, f), corrugated(win[1], x - .12, zb, zt, 5, f),
            corrugated(door[0], door[1], door[3], zt, 1, f), corrugated(win[0], win[1], win[3], zt, 1, f), corrugated(win[0], win[1], zb, win[2], 2, f),
            corrugated(-x + .12, x - .12, zb, zt, 4, b, seed=2)]
    for s in (-1, 1): out.append(corrugated(-y + .12, y - .12, zb, zt, 4, T(s * (x - .03), 0, 0) @ turned(z=90 * s), seed=3 + s))
    # the roof: shallow ribs across, with a dip that holds the dust
    n = 4 if FAR else 21
    ribs = [(-x + .06) + (W - .12) * k / (n * 2) for k in range(n * 2 + 1)]
    out.append(grid([[(q + (.022 if i % 2 else -.022) * (-1 if i % 4 > 1 else 1) * (0 < i < n * 2), yy, z0 + H - .035 + (.026 if i % 4 in (1, 2) else 0) - .04 * (1 - (yy / y) ** 2) * (.5 + noise.noise(V((q * .8, 3, 1))))) for i, q in enumerate(ribs)] for yy in ([-y + .05, 0, y - .05] if FAR else [-y + .05, -.4, .4, y - .05])], 'paint'))
    # posts, rails, corner castings
    for sx in (-1, 1):
        for sy in (-1, 1):
            out.append(beam((sx * (x - .08), sy * (y - .08), z0 + .1), (sx * (x - .08), sy * (y - .08), z0 + H - .1), .155, .155, 'paint', c=.02, seg=5, cap=False))
            for z in (z0 + .06, z0 + H - .06):
                out.append(blk((.178, .162, .118), (sx * (x - .088), sy * (y - .08), z), 'paint', .01))
                if not FAR: out += [quad(.1, .06, T(sx * (x - .088), sy * (y + .0025), z) @ turned(z=0 if sy < 0 else 180) @ turned(x=90), 'steel', .9), quad(.08, .06, T(sx * (x + .003), sy * (y - .08), z) @ turned(z=90 * sx) @ turned(x=90), 'steel', .9)]
    for s in (-1, 1):
        out += [beam((-x + .15, s * (y - .05), z0 + .08), (x - .15, s * (y - .05), z0 + .08), .09, .15, 'paint', c=.01, seg=6, cap=False), beam((-x + .15, s * (y - .04), z0 + H - .06), (x - .15, s * (y - .04), z0 + H - .06), .07, .11, 'paint', c=.01, seg=5, cap=False),
                beam((s * (x - .05), -y + .14, z0 + .08), (s * (x - .05), y - .14, z0 + .08), .09, .15, 'paint', c=.01, seg=4, cap=False), beam((s * (x - .04), -y + .14, z0 + H - .06), (s * (x - .04), y - .14, z0 + H - .06), .07, .11, 'paint', c=.01, seg=3, cap=False)]
        for px in (-1.03, 1.03): out.append(quad(.34, .095, T(px, s * (y - .002), z0 + .08) @ turned(z=0 if s < 0 else 180) @ turned(x=90), 'steel', .92))
    # the door, its frame, hinges, handle, a small light over it
    def frame(x0, x1, za, zb, mat, w=.07, d=.1, sill=True):
        o = [beam((q, -y + .02, za - w / 2), (q, -y + .02, zb + w / 2), w, d, mat, (0, 1, 0), .008, 2) for q in (x0, x1)] + [beam((x0 - w / 2, -y + .02, zb), (x1 + w / 2, -y + .02, zb), d, w, mat, None, .008)]
        return o + ([beam((x0 - w * .8, -y, za), (x1 + w * .8, -y, za), d * 1.3, w, mat, None, .008)] if sill else [])
    dx, dz = (door[0] + door[1]) / 2, (door[2] + door[3]) / 2
    out += frame(*door, 'steel') + [blk((door[1] - door[0] - .07, .045, door[3] - door[2] - .05), (dx, -y + .035, dz), 'paint2', .008, cuts=4)]
    out += [blk((.62, .02, .55), (dx, -y + .012, dz - .55), 'paint2', .008), quad(.42, .5, T(dx, -y + .01, dz + .5) @ turned(x=90), 'glass'), blk((.05, .03, .16), (door[1] - .12, -y + .005, dz - .02), 'zinc', .006),
            pipe([(door[1] - .12, -y, dz), (door[1] - .12, -y - .05, dz), (door[1] - .25, -y - .055, dz - .01)], .011, 'zinc', 6)]
    if not FAR: out += [beam((dx - .24, -y + .006, dz + .5 + s * .27), (dx + .24, -y + .006, dz + .5 + s * .27), .03, .04, 'steel', None, 0) for s in (-1, 1)] + [beam((dx + s * .23, -y + .006, dz + .23), (dx + s * .23, -y + .006, dz + .77), .04, .03, 'steel', None, 0) for s in (-1, 1)]
    out += [pipe([(door[0] + .02, -y - .035, dz + q - .06), (door[0] + .02, -y - .035, dz + q + .06)], .016, 'steel', 6, True) for q in (-.75, 0, .75)]
    out += [blk((.22, .1, .12), (dx, -y - .05, door[3] + .19), 'steel', .012), quad(.17, .07, T(dx, -y - .05, door[3] + .128) @ turned(x=180), 'lampglass')]
    # the window: two sashes, a dark room behind, a storm bar, a drip
    wx, wz = (win[0] + win[1]) / 2, (win[2] + win[3]) / 2
    out += frame(*win, 'zinc') + [quad(win[1] - win[0], win[3] - win[2], T(wx, -y + .2, wz) @ turned(x=90), 'steel', .88), beam((wx, -y + .02, win[2]), (wx, -y + .02, win[3]), .05, .05, 'zinc', (0, 1, 0), .005)]
    out += [quad((win[1] - win[0]) / 2 - .04, win[3] - win[2] - .06, T(wx + s * (win[1] - win[0]) / 4, -y + .03 + (.015 if s > 0 else 0), wz) @ turned(x=90), 'glass') for s in (-1, 1)]
    out += [pipe([(q, -y - .045, win[2] - .05), (q, -y - .045, win[3] + .05)], .009, 'steel', 6) for q in [win[0] + (win[1] - win[0]) * k / 6 for k in range(1, 6)]] + [beam((win[0] - .02, -y - .045, z), (win[1] + .02, -y - .045, z), .006, .04, 'steel', None, 0) for z in (win[2] + .12, win[3] - .12)]
    out.append(blk((win[1] - win[0] + .24, .13, .012), (wx, -y - .05, win[3] + .09), 'zinc', .002, (14, 0, 0)))
    # the vent box, the cable's way in, the steps
    m = T(2.35, -y - .13, z0 + 1.95)
    m = T(x + .15, .35, z0 + 1.85) @ turned(z=90)
    out += [blk((.82, .34, .58), (0, 0, 0), 'zinc', .015, cuts=1, m=m)] + louvre(.66, .4, 7, m @ T(0, -.172, .02), 'zinc') + [beam((s * .33, -.12, -.36), (s * .33, .16, -.36), .05, .14, 'steel', None, 0, m=m) for s in (-1, 1)]
    m = T(2.55, -y - .05, z0 + 1.55)
    out += [blk((.3, .14, .42), (0, 0, 0), 'steel', .012, m=m), blk((.26, .012, .38), (0, -.074, 0), 'steel', .004, m=m), pipe(soft([(-.07, 0, -.2), (-.07, -.01, -.8), (-.09, -.02, -1.45), (-.2, -.2, -1.65), (-.75, -.42, -1.65), (-1.3, -.3, -1.65)]), .02, 'rubber', 6, m=m), pipe(soft([(.06, 0, -.2), (.06, 0, -1.0), (.1, -.03, -1.5), (.22, -.25, -1.655), (.05, -.7, -1.655)]), .015, 'rubber', 5, m=m)]
    for k in range(3): out += [beam((dx - .5, -y - .72 + k * .26, .11 + k * .075 * 1.2), (dx + .5, -y - .72 + k * .26 + jit(.008), .11 + k * .075 * 1.2), .24, .04, 'timber', None, .005, 2)]
    out += [beam((dx + s * .42, -y - .84, .05), (dx + s * .42, -y - .05, .21), .05, .1, 'timber', None, .005) for s in (-1, 1)]
    return out


# ---- canvas -----------------------------------------------------------------------------------------------------------------------------------------

def tent():
    """The ridge runs along x; the open flap is at -x."""
    X, Y, eave, top = 3.0, 2.25, 1.85, 3.0
    out, frames = [], (-3, -1, 1, 3)
    def dip(x):   # how far the canvas hangs between two frames, 0 at a frame
        return abs(math.sin(math.pi * (x + 3) / 2))
    def roof(x, t):   # t 0 at the ridge, 1 at the eave, a little over it
        z = top - (top - eave) * t + .02
        return z - dip(x) * (.17 * math.sin(math.pi * min(1, t)) + .06 * min(1, t)) + dip(x) * .03 * noise.noise(V((x * 1.7, t * 3, 5)))
    for s in (-1, 1):
        out += cloth(lambda u, v: (lambda x, t: (x, s * (Y * t + .12 * max(0, t - .98) / .06), roof(x, t) - (.16 * (t - 1) / .06 if t > 1 else 0) + .015))((-X - .06 + (2 * X + .12) * (u if s < 0 else 1 - u)), 1.06 * (1 - v)), 18, 5)
        def wall(u, v):
            x = X * (2 * u - 1) * (-s)
            z = (roof(x, 1) - .02) * v
            return (x, s * (Y - .02 + .05 * math.sin(math.pi * v) * math.sin(x * 5.3 + s) + .10 * dip(x) * math.sin(math.pi * v) + .06 * (1 - v) ** 3 * noise.noise(V((x * 2, s, 0)))), z)
        out += cloth(wall, 17, 4)
    def end(side, y0, y1, flap=0):
        def f(u, v):
            y = (y0 + (y1 - y0) * (u if side > 0 else 1 - u)) 
            z = (roof(side * X, min(1, abs(y) / Y)) - .02) * v
            return (side * (X - .04 + .05 * math.sin(y * 6 + side) * math.sin(math.pi * v * .9)), y, z)
        return cloth(f, max(3, round(abs(y1 - y0) * 2.6)), 4)
    out += end(1, -Y, Y) + end(-1, -Y, -.75) + end(-1, .72, Y)
    # over the way in: a strip; one flap hangs, the other is rolled back and tied
    out += cloth(lambda u, v: (-X + .04, .75 - 1.5 * u, 2.1 + v * (roof(-X, abs(.75 - 1.5 * u) / Y) - 2.12)), 6, 2)
    out += cloth(lambda u, v: (-X - .03 - .32 * (1 - u) * (1 - v) + .05 * math.sin(u * 14), -.75 + (.70 - .16 * (1 - v)) * (1 - u), .05 + 2.1 * v), 7, 4)
    roll = [(-X - .10 - .05 * math.sin(k * .6), .80 + .10 * math.sin(math.pi * k / 7), 2.12 - k * .27) for k in range(8)]
    out.append(hk.roughen(pipe(roll, .085, 'canvas', 8, True), .03, .2))
    for z in (1.55, .85): out.append(pipe([(-X - .12 + .115 * math.cos(a), .87 + .115 * math.sin(a), z) for a in [TAU * k / 8 for k in range(8)]], .009, 'rubber', 4, closed=True))
    # the frame inside and its feet
    for x in frames:
        out += [pipe([(x, -Y + .04, .0), (x, -Y + .04, eave - .06), (x, 0, top - .05), (x, Y - .04, eave - .06), (x, Y - .04, 0)], .022, 'zinc', 6)]
    out += [pipe(run((-X, 0, top - .06), (X, 0, top - .06), 3), .022, 'zinc', 6)]
    out += [pipe([(x, 0, top - .06), (x, 0, 0)], .022, 'zinc', 6) for x in (3,)]
    # guys, pegs, sandbags on the skirt
    for x in frames:
        for s in (-1, 1):
            a, p = V((x, s * (Y + .1), eave - .1)), V((x + jit(.15), s * (Y + 1.15 + jit(.12)), .03))
            out += [pipe(hang(a, p, .04, 3), .006, 'canvas', 4), pipe([p + V((0, s * .05, .13)), p - V((0, s * .02, .08))], .012, 'steel', 5, True), None if FAR else blk((.02, .06, .015), a.lerp(p, .62), 'timber', 0, (s * 40, 0, 0))]
    for x, y, r in ((-2.4, 2.42, 4), (-1.7, 2.45, -6), (.2, 2.44, 3), (1.9, 2.42, 8), (2.5, 2.46, -4), (-2.0, -2.44, 5), (-.2, -2.46, -8), (.5, -2.43, 2), (2.2, -2.44, 6), (3.24, 1.2, 88), (3.22, -.9, 95), (3.24, -1.6, 86)): out.append(bag((x, y, 0), r))
    out.append(bag((2.15, 2.44, .15), 12))
    return out


def shade():
    """A cloth on four poles that lean outward against their ropes."""
    X, Y = 4.0, 2.5
    H = {(-1, -1): 2.75, (1, -1): 2.5, (1, 1): 3.05, (-1, 1): 2.9}
    def f(u, v):
        a, b = 2 * u - 1, 2 * v - 1
        z = sum(h * (1 + sx * a) * (1 + sy * b) / 4 for (sx, sy), h in H.items())
        belly = (1 - a * a) * .30 + (1 - b * b) * .22 + (1 - a * a) * (1 - b * b) * .16
        return (X * a * (1 - .05 * (1 - b * b)), Y * b * (1 - .08 * (1 - a * a)), z - belly + .03 * noise.noise(V((a * 4, b * 3, 2))))
    out = cloth(f, 14, 9)
    for (sx, sy), h in H.items():
        c, foot = V((sx * X, sy * Y, h)), V((sx * (X - .32), sy * (Y - .22), 0))
        tip = c + (c - foot).normalized() * .16
        out += [pipe(run(foot, tip, 3), .036, 'timber', 7, True), lat([(.05, 0), (.05, .02), (0, .02)], 6, 'steel', T(*foot))]
        for d in ((sx, .25 * sy), (.2 * sx, sy)):
            g = V((c.x + d[0] * 1.5, c.y + d[1] * 1.4, .02))
            out += [pipe(hang(c, g, .05, 3), .007, 'canvas', 4), pipe([g + V((d[0] * .06, d[1] * .06, .15)), g - V((0, 0, .08))], .014, 'steel', 5, True)]
        out.append(pipe([c + V((0, 0, -.03)), c + V((-sx * .22, -sy * .16, -.06))], .01, 'canvas', 4))
    return out


# ---- stores -----------------------------------------------------------------------------------------------------------------------------------------

def drum():
    """The axle lies along x."""
    R, W, out = .8, .86, []
    for s in (-1, 1):
        x = s * (W / 2 + .035)
        if FAR: out.append(lat([(0, -.04), (R, -.04), (R, .04), (0, .04)], 18, 'timber', T(x, 0, R) @ turned(y=90))); continue
        n = 7
        for k in range(n):   # planks sawn to a round
            a, b = -R + 2 * R * k / n + .004, -R + 2 * R * (k + 1) / n - .004
            hs = [a, (a + b) / 2, b]
            e = [(math.sqrt(max(.0004, R * R - z * z)) + jit(.004), z) for z in hs]
            poly = e + [(-p, z) for p, z in reversed(e)]
            t = .035 + jit(.004)
            vs = [(x - t, p, R + z) for p, z in poly] + [(x + t, p, R + z) for p, z in poly]
            fs = [tuple(reversed(range(6))), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]
            out.append(hk.mesh(vs, fs, 'timber', [((vs[i][2], vs[i][1])) for f in fs for i in f]))
        out += [beam((x + s * .052, .42 * q, R - .56), (x + s * .052, .42 * q, R + .56), .14, .034, 'timber', (1, 0, 0), .005) for q in (-1, 1)]
        out += [lat([(.12, 0), (.12, .012), (.045, .014), (.045, -.03)], 14, 'steel', T(x + s * .036, 0, R) @ turned(y=90 * s))]
        out += [bolt(T(x + s * .036, .3 * math.cos(a), R + .3 * math.sin(a)) @ turned(y=90 * s), .026) for a in [TAU * (k + .5) / 4 for k in range(4)]]
    # the wound cable: one bead a turn, the last layer not full
    n = 11; w = W / n; prof = []
    if FAR: prof = [(.6, -W / 2), (.6, W / 2)]
    else:
        for k in range(n):
            r = .60 if k < 8 else .54
            prof += [(r - .018, -W / 2 + k * w), (r + .012, -W / 2 + (k + .5) * w)]
        prof.append((.53, W / 2))
    out.append(hk.lathe(prof, 10 if FAR else 18, 'rubber', T(0, 0, R) @ turned(y=90), nowear=True))
    a = [V((.18, .612 * math.sin(t), R + .612 * math.cos(t))) for t in (1.2, 1.5, 1.8, 2.1)]
    out.append(pipe(soft(a[::3] + [V((.2, .56, .12)), V((.22, .8, .03)), V((.1, 1.2, .03)), V((.45, 1.55, .03)), V((.95, 1.4, .03)), V((1.1, 1.0, .03)), V((.85, .8, .03))]), .03, 'rubber', 6, True))
    out += [blk((.16, .2, .09), (sx * .47, .44 * q, .04), 'timber', .006, (0, 0, 4 * q)) for sx in (-1, 1) for q in (1,)]
    return out


def generator():
    W, D, z0, z1, out = 3.2, 1.2, .3, 1.62, []
    for s in (-1, 1): out.append(rolled((-1.6, s * .48, .1), (1.6, s * .48, .1), I(.2, .14), 'steel', seg=2))
    out += [blk((3.1, 1.12, .12), (0, 0, .255), 'steel', .01, cuts=2)]
    body = blk((3.1, 1.16, z1 - z0), (0, 0, (z0 + z1) / 2 + .02), 'paint', .04, cuts=4)
    out.append(hk.roughen(body, .007, .6))
    for s in (-1, 1):
        q = T(0, s * .583, 1) @ turned(z=0 if s < 0 else 180)
        for x in (-1.0, -.28, .44):   # doors, a gasket's gap round each
            out += [quad(.70, 1.12, q @ T(x, -.002, .0) @ turned(x=90), 'rubber', .7), blk((.675, .03, 1.095), (x, -.006, 0), 'paint', .01, m=q)]
            if not FAR: out += [blk((.05, .02, .13), (x + .27, -.026, 0), 'steel', .005, m=q), blk((.03, .03, .09), (x - .335, -.02, .36), 'steel', 0, m=q), blk((.03, .03, .09), (x - .335, -.02, -.36), 'steel', 0, m=q)]
        out += louvre(.5, .62, 8, q @ T(-1.0, -.022, -.12)) + louvre(.5, .3, 4, q @ T(.44, -.022, -.3))
        out += [beam((-1.5, s * .55, z1 + .02), (1.5, s * .55, z1 + .02), .05, .05, 'steel', None, .008, 3)]
    end = T(1.55, 0, 1) @ turned(z=90)
    out += louvre(.92, .95, 13, end @ T(0, -.004, .0))
    end = T(-1.55, 0, 1) @ turned(z=-90)
    out += [quad(.86, .6, end @ T(0, -.004, .18) @ turned(x=90), 'steel', .6), blk((.5, .03, .4), (-.12, -.01, .2), 'steel', .006, m=end), quad(.2, .1, end @ T(-.2, -.028, .3) @ turned(x=90), 'glass')]
    out += [lat([(.02, 0), (.02, .02), (0, .02)], 8, 'paint2', end @ T(x, -.025, .1) @ turned(x=90)) for x in (-.28, -.18, -.08, .02)]
    out += [lat([(.055, 0), (.055, .05), (.04, .055), (0, .03)], 10, 'steel', end @ T(x, 0, -.35) @ turned(x=90)) for x in (-.36, -.2, -.04, .12, .28)]
    # cables out of the sockets, exhaust with its flap, eye, filler
    out += [pipe(soft([(-1.6, y, .65), (-1.8, y, .5), (-2.0, y + .1, .03), (-2.6, y * .4 + .3 * k, .03), (-3.1, .5 * y + .1, .03)]), .026, 'rubber', 5) for k, y in enumerate((.36, .04, -.28))]
    out += [lat([(.1, 0), (.1, .03), (.056, .035), (.056, .36), (.05, .36), (.05, .2), (0, .2)], 10, 'steel', T(1.05, .2, z1 + .02)), lat([(.0, 0), (.066, 0), (.066, .008), (0, .012)], 10, 'steel', T(1.03, .2, z1 + .43) @ turned(y=-38))]
    out += [hk.strip([(-.13, 0, z1 + .02), (-.07, 0, z1 + .13), (.07, 0, z1 + .13), (.13, 0, z1 + .02)], .05, .02, 'steel', (0, 1, 0), .003), lat([(.06, 0), (.06, .04, .01), (0, .045)], 10, 'steel', T(-.9, -.35, z1 + .02))]
    return out


def crate(open_=False):
    X, Y, Z, out = 1.2, .8, .7, []
    t, z0 = .022, .09
    out += [beam((x, -Y / 2 + .02, .04), (x, Y / 2 - .02, .04), .09, .08, 'timber', None, .005) for x in (-.45, .45)]
    def side(L_, m, gap=None):
        o = []
        for k in range(3):   # three boards a side, gaps between
            if gap == k: continue
            z = z0 + .095 + k * .196
            o.append(beam((-L_ / 2 + jit(.004), 0, z), (L_ / 2 + jit(.004), 0, z + jit(.004)), t, .188, 'timber', None, 0, m=m))
        o += [beam((s * (L_ / 2 - .05), -.022, z0), (s * (L_ / 2 - .05), -.022, z0 + .6), .09, .022, 'timber', (0, 1, 0), .004, m=m) for s in (-1, 1)]
        return o
    for s in (-1, 1):
        out += side(X, T(0, s * (Y / 2 - .022), 0) @ turned(z=0 if s < 0 else 180), 2 if open_ and s < 0 else None) + side(Y - .09, T(s * (X / 2 - .022), 0, 0) @ turned(z=90 * s))
    if open_:
        out += [blk((X - .05, Y - .05, .02), (0, 0, z0 + .012), 'timber', 0, cuts=3)] + [beam((sx * (X / 2 - .06), sy * (Y / 2 - .06), z0), (sx * (X / 2 - .06), sy * (Y / 2 - .06), z0 + .56), .05, .05, 'timber', None, 0) for sx in (-1, 1) for sy in (-1, 1)]
        lean = T(.1, -.62, .0) @ turned(z=5) @ turned(x=-19 + 90) @ T(0, .42, 0)      # its lid, stood against the front
        lid = lean
    else:
        lid = T(0, 0, z0 + .612) @ turned(z=.6)
        if not FAR: out += [beam((-X / 2 + .1, -.43, z0 + .02), (X / 2 - .1, -.435, z0 + .59), .02, .08, 'timber', None, .004)]
    for k in range(4): out.append(beam((-X / 2, -.3 + k * .2 + jit(.003), 0), (X / 2 + jit(.006), -.3 + k * .2, 0), .192, .022, 'timber', None, 0, m=lid))
    out += [beam((s * .42, -.38, .02), (s * .42, .38, .02), .09, .022, 'timber', None, .004, m=lid) for s in (-1, 1)]
    return out


def barrel():
    r = .285
    p = [(0, .012), (r - .02, .012), (r - .012, 0), (r + .004, .006), (r, .03), (r, .27), (r + .012, .29), (r, .31), (r, .57), (r + .012, .59), (r, .61), (r, .85), (r + .004, .874), (r - .012, .88), (r - .02, .862), (0, .858)]
    if FAR: p = [(r, 0), (r, .88), (0, .87)]
    b = hk.lathe(p, 8 if FAR else 16, 'paint2')
    hk.roughen(b, .016, .25, lambda q: 1 if .05 < q.z < .8 and q.x > 0 else .15)
    return [b, lat([(.032, 0), (.032, .016), (0, .016)], 8, 'steel', T(.16, .08, .858)), lat([(.018, 0), (.018, .014), (0, .014)], 6, 'steel', T(-.18, -.06, .858))]


def bucket():
    b = lat([(.125, .0), (.165, .3), (.176, .3), (.176, .315), (.16, .312), (.12, .012), (0, .012)], 12, 'zinc')
    out = [hk.roughen(b, .012, .15), lat([(0, .19), (.1, .2), (.146, .17)][::-1], 8, 'earth')]
    return out + [pipe([(.17 * math.cos(a), -.03 - .15 * math.sin(a), .29 + .06 * math.sin(a)) for a in [math.pi * k / 6 for k in range(7)]], .004, 'steel', 4)]


def barrow():
    """The wheel is at +x."""
    out = wheel(.19, .09, T(.72, 0, .19) @ turned(x=90), 'steel', 14)
    for s in (-1, 1):
        out += [pipe([(.78, s * .06, .19), (.45, s * .16, .3), (-.1, s * .25, .37), (-.78, s * .29, .62)], .016, 'steel', 6), pipe([(-.7, s * .283, .59), (-.88, s * .3, .66)], .021, 'rubber', 6, True), pipe([(.05, s * .235, .35), (-.12, s * .26, .02), (-.3, s * .265, .43)], .014, 'steel', 6), pipe([(.72, s * .055, .19), (.62, s * .1, .52)], .009, 'steel', 5)]
    # the tray: an open pan with a rolled lip
    A = [(.32, .17, .33), (-.22, .17, .33), (-.22, -.17, .33), (.32, -.17, .33)]; B = [(.66, .31, .62), (-.46, .33, .66), (-.46, -.33, .66), (.66, -.31, .62)]
    A = [V(p) for p in A]; B = [V(p) for p in B]
    def ring(t, e=0): 
        q = [a.lerp(b, t) for a, b in zip(A, B)]; c = sum(q, V()) / 4
        o = []
        for i in range(4):
            p, n = q[i], q[(i + 1) % 4]
            o += [p.lerp(n, f) for f in ((.08, .5, .92) if not FAR else (.0,))]
        return [p + (p - c).normalized() * e for p in o]
    k = len(ring(0))
    lip = [p + V((0, 0, .012)) for p in ring(1, .02)]
    out += [grid([ring(0), ring(.5), ring(1), ring(1, .028), lip], 'paint', wrap=True), grid([ring(0, -.006), ring(.5, -.006), ring(1, -.005), lip], 'paint', wrap=True, flip=True),
            hk.mesh(ring(0), [tuple(reversed(range(k)))], 'paint'), hk.mesh([p + V((0, 0, .004)) for p in ring(0)], [tuple(range(k))], 'paint')]
    # some earth left in it
    out.append(hk.roughen(lat([(.24, 0), (.13, .08), (0, .11)], 10, 'earth', T(.12, .02, .40) @ Matrix.Diagonal((1.5, .95, 1, 1))), .04, .15))
    return out


def jerry():
    out = [blk((.34, .165, .4), (0, 0, .21), 'paint2', .03, cuts=0)]
    for s in (-1, 1): out += [beam((-.12, s * .083, .09), (.12, s * .083, .33), .014, .03, 'paint2', None, .004), beam((-.12, s * .083, .33), (.12, s * .083, .09), .014, .03, 'paint2', None, .004)]
    out += [pipe([(-.1, y, .4), (-.09, y, .45), (.06, y, .45), (.07, y, .4)], .01, 'paint2', 5) for y in (-.045, 0, .045)]
    return out + [lat([(.03, 0), (.03, .05), (0, .05)], 8, 'steel', T(.125, 0, .4) @ turned(y=25))]


def sieve():
    out, top = [], V((0, 0, 2.15))
    for a in (35, 155, 275):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        out.append(pipe(run((1.02 * c, 1.02 * s, 0), (-.09 * c, -.09 * s, 2.32), 3), .028, 'timber', 7, True))
    out.append(pipe([(.09 * math.cos(a), .09 * math.sin(a), 2.12 + .008 * k) for k in range(10) for a in [k * 1.26]], .012, 'canvas', 4))
    m = T(.06, -.02, 1.02) @ turned(5, -4, 12)
    X, Y = .92, .64
    out += [beam((-X / 2, s * Y / 2, 0), (X / 2, s * Y / 2, 0), .025, .12, 'timber', None, .004, m=m) for s in (-1, 1)] + [beam((s * X / 2, -Y / 2, 0), (s * X / 2, Y / 2, 0), .025, .12, 'timber', None, .004, m=m) for s in (-1, 1)]
    out += [beam((-X / 2 - .22, s * Y / 2, .03), (-X / 2 + .02, s * Y / 2, .03), .025, .045, 'timber', None, .004, m=m) for s in (-1, 1)]
    if FAR: out += [quad(X, Y, m @ T(0, 0, -.03) @ turned(x=r), 'zinc') for r in (0, 180)]
    else:
        out += [pipe([(-X / 2 + X * k / 17, -Y / 2, -.045), (-X / 2 + X * k / 17, Y / 2, -.045)], .0028, 'zinc', 3, m=m) for k in range(1, 17)]
        out += [pipe([(-X / 2, -Y / 2 + Y * k / 12, -.045), (X / 2, -Y / 2 + Y * k / 12, -.045)], .0028, 'zinc', 3, m=m) for k in range(1, 12)]
    out += [pipe([m @ V((sx * X / 2, sy * Y / 2, .06)), V((sx * .02, sy * .02, 2.13))], .007, 'canvas', 4) for sx in (-1, 1) for sy in (-1, 1)]
    cone = [(.86 + .06 * math.sin(3), -.03), (.7, .07), (.5, .2), (.3, .36), (.12, .5), (0, .55)]
    out.append(hk.roughen(lat(cone, 16, 'earth', T(.1, .02, 0)), .07, .3, lambda p: 1 if p.z > 0 else 0))
    return out


def table():
    X, Y, Z, out = 2.4, .8, .76, []
    for k in range(4): out.append(beam((-X / 2 + jit(.02), -.3 + k * .2, Z - .018), (X / 2 + jit(.02), -.3 + k * .2, Z - .018 + jit(.003)), .194, .035, 'timber', None, .005, 2))
    for sx in (-1, 1):
        x = sx * .82
        out.append(beam((x, -.4, Z - .075), (x, .4, Z - .075), .07, .08, 'timber', None, .005))
        for sy in (-1, 1): out += [beam((x + d * .04, sy * .3, Z - .1), (x + d * .27, sy * .37, 0), .035, .06, 'timber', (0, 1, 0), .004) for d in (-1, 1)]
        out += [beam((x - .19, sy * .345, .26), (x + .19, sy * .345, .26), .02, .06, 'timber', None, 0) for sy in (-1, 1)]
    def tray(w, d, h, m, mat):
        o = [blk((w, d, .01), (0, 0, .005), mat, 0, m=m)]
        return o + [blk((w, .01, h), (0, s * d / 2, h / 2), mat, 0, (s * -8, 0, 0), m=m) for s in (-1, 1)] + [blk((.01, d, h), (s * w / 2, 0, h / 2), mat, 0, (0, s * 8, 0), m=m) for s in (-1, 1)]
    out += tray(.5, .34, .06, T(-.8, .1, Z) @ turned(z=6), 'zinc') + tray(.44, .3, .06, T(-.28, -.14, Z) @ turned(z=-9), 'paint2') + tray(.36, .26, .08, T(-.76, -.24, Z) @ turned(z=2), 'timber')
    if not FAR:
        for k in range(9): out.append(stone(40 + k, (.09 + .04 * RND.random(), .06, .04), 2, 0, ((-.95 + .15 * (k % 3), .02 + .09 * (k // 3), Z + .03) if k < 6 else (-.38 + .1 * (k - 6), -.14, Z + .03)), (jit(20), jit(20), jit(90))))
    # a big sheet: half unrolled, held down by a stone; the rest a roll
    out += cloth(lambda u, v: (.12 + .62 * u + .02 * v, -.31 + .52 * v, Z + .004 + .05 * max(0, u - .82) / .18 + .012 * max(0, .2 - u) / .2), 6, 2, 'canvas', .003)
    out += [pipe([(.79, -.32, Z + .035), (.8, .22, Z + .035)], .034, 'canvas', 9, True), pipe([(.95, -.05, Z + .03), (1.12, .33, Z + .03)], .03, 'canvas', 8, True), stone(8, (.1, .07, .06), 3, .004, (.2, .12, Z + .03))]
    # the lamp on its jointed arm
    b = V((.42, .33, Z))
    out += [lat([(.075, 0), (.075, .02), (.02, .028), (0, .028)], 12, 'steel', T(*b)), pipe([b, b + V((-.06, .02, .3)), b + V((.12, -.14, .52))], .009, 'steel', 6), lat([(0, -.045), (.088, -.15), (.095, -.15), (.045, -.05), (.03, 0), (0, .004)], 12, 'paint', T(*(b + V((.13, -.15, .54)))) @ turned(18, 12)), lat([(0, 0), (.03, .012), (.03, .05)], 8, 'lampglass', T(*(b + V((.105, -.125, .41)))) @ turned(18, 12))]
    # small tools: brushes, a trowel, a hammer, a cup
    for k, (x, y, r) in enumerate(((.98, -.22, 40), (1.05, -.27, 62), (.9, -.3, 8))): 
        m = T(x, y, Z + .014) @ turned(z=r)
        out += [pipe([(-.1, 0, 0), (.05, 0, 0)], .01, 'timber', 6, True, m=m), blk((.08, .035 + .01 * k, .012), (.09, 0, 0), 'steel' if k == 2 else 'canvas', 0, m=m)]
    return out + [pipe([(-.05, .16, Z + .02), (.02, .34, Z + .02)], .013, 'timber', 6, True), blk((.1, .028, .028), (.022, .345, Z + .02), 'steel', .004, (0, 0, -20)), lat([(.036, 0), (.04, .09), (.036, .09), (.032, .01), (0, .01)], 10, 'paint', T(-.48, .26, Z))]


# ---- moving earth -----------------------------------------------------------------------------------------------------------------------------------

def conveyor():
    X, z, out = 3.0, .95, []
    for s in (-1, 1): out.append(rolled((-X, s * .42, z - .1), (X, s * .42, z - .1), C(.16, .05 * s), 'paint', seg=8))
    out += [beam((x, -.42, z - .15), (x, .42, z - .15), .05, .05, 'paint', None, 0) for x in (-2.4, -1.2, 0, 1.2, 2.4)]
    # one loop of belt, dished above, sagging a little between the rollers; a drum at each end
    def dish(y): return .10 * max(0, abs(y) - .13) / .19
    ys = [-.32, -.13, .13, .32] if not FAR else [-.32, 0, .32]
    n, r = 5 if FAR else 16, .1
    loop = []
    for k in range(n + 1): 
        x = -X + .1 + (2 * X - .2) * k / n; e = min(1, (X - .1 - abs(x)) / .5)
        loop.append([(x, y, z + dish(y) * e - .012 * abs(math.sin(math.pi * (x + .1))) * e) for y in ys])
    turn = lambda sx: [[(sx * (X - .1 + r * math.sin(a)), y, z - r + r * math.cos(a) * (1 if sx > 0 else -1)) for y in ys] for a in (.6, 1.2, 1.9, 2.5)]
    loop += turn(1)
    loop += [[(x, y, z - 2 * r - .02 * abs(math.sin(x * 2.1))) for y in ys] for x in [X - .1 - (2 * X - .2) * k / (n // 3) for k in range(n // 3 + 1)]]
    loop += turn(-1)
    inner = [[V(p) for p in row] for row in loop]
    N = len(loop)
    out.append(grid(loop + [loop[0]], 'rubber', flip=True))
    if not FAR:
        ins = []
        for j in range(N):
            d = (inner[(j + 1) % N][1] - inner[j - 1][1]).normalized(); nrm = d.cross(V((0, 1, 0)))
            ins.append([p - nrm * .012 for p in inner[j]])
        ins.append(ins[0]); out.append(grid(ins, 'rubber'))
        lip = [[a[0], b[0]] for a, b in zip(loop + [loop[0]], ins)], [[a[-1], b[-1]] for a, b in zip(loop + [loop[0]], ins)]
        out += [grid(lip[0], 'rubber'), grid(lip[1], 'rubber', flip=True)]
    for x in [-2.5 + k for k in range(6)]:   # troughing rollers in threes
        m = T(x, 0, z - .046)
        out += [pipe([(0, -.13, 0), (0, .13, 0)], .032, 'steel', 7, True, m=m)] + ([] if FAR else [pipe([(0, s * .15, .005), (0, s * .34, .105)], .032, 'steel', 6, m=m) for s in (-1, 1)] + [beam((.05, s * .4, -.04), (.05, s * .37, .13), .03, .012, 'paint', (0, 1, 0), 0, m=m) for s in (-1, 1)])
    for s in (-1, 1):
        out += [lat([(0, -.34), (r - .012, -.34), (r - .012, .34), (0, .34)], 12, 'steel', T(s * (X - .1), 0, z - r) @ turned(x=90))] + [blk((.16, .05, .12), (s * (X - .1), q * .4, z - r), 'steel', .01) for q in (-1, 1)]
    for x in (-2.0, 2.0):   # trestles
        for s in (-1, 1): out += [beam((x + d * .05, s * .43, z - .16), (x + d * .34, s * .6, .02), .05, .05, 'steel', (0, 1, 0), .004) for d in (-1, 1)] + [beam((x - .24, s * .54, .34), (x + .24, s * .54, .34), .04, .04, 'steel', None, 0), blk((.86, .12, .035), (x, s * .6, .017), 'timber', .004)]
        out += [beam((x + .3, -.58, .1), (x + .12, .47, .7), .03, .04, 'steel', None, 0)]
    out += [blk((.42, .3, .26), (2.55, -.63, z - .12), 'paint2', .02), lat([(.09, 0), (.09, .3), (.1, .3), (.1, .34), (0, .34)], 12, 'paint2', T(2.55, -.72, z - .12) @ turned(x=90)), blk((.5, .05, .3), (2.72, -.485, z - .1), 'steel', .012)]
    # spilt earth: on the belt and under the tail
    out += [hk.roughen(lat([(.2 * k, -.015), (.12 * k, .05 * k), (0, .075 * k)], 9, 'earth', T(x, jit(.05), z + .02) @ Matrix.Diagonal((1.7, .8, 1, 1))), .03, .12) for x, k in ((-1.7, 1.1), (-.2, .8), (1.1, 1.2))]
    out.append(hk.roughen(lat([(.6, -.02), (.3, .12), (0, .2)], 11, 'earth', T(-2.9, .1, 0)), .05, .25, lambda p: p.z > 0))
    return out


RAIL_TOP = .2


def rail(a, b, seg=4, h=.09, w=.07, head=.036, mat='steel', foot=0):
    H, W, k = h / 2, w / 2, head / 2
    return rolled(a, b, [(-W, -H), (W, -H), (W, .008 - H), (.006, .018 - H), (.006, H - .024), (k, H - .018), (k - .003, H), (.003 - k, H), (-k, H - .018), (-.006, H - .024), (-.006, .018 - H), (-W, .008 - H)], mat, seg=seg)


def rails():
    """Tiles by 5 in x: seven sleepers, 0.6 between the rail heads."""
    out = [rail((-2.5, s * .318, RAIL_TOP - .045), (2.5, s * .318, RAIL_TOP - .045), 4) for s in (-1, 1)]
    for k in range(7):
        x = -2.5 + 5 * (k + .5) / 7
        out.append(beam((x + jit(.03), -.6 + jit(.05), .055), (x + jit(.03), .6 + jit(.05), .055), .19 + jit(.015), .11, 'timber', None, .012))
        if not FAR: out += [blk((.05, .035, .02), (x, s * (.318 + d * .045), .117), 'steel', 0) for s in (-1, 1) for d in (-1, 1)]
    if not FAR:
        for s in (-1, 1):
            for d in (-1, 1): out += [blk((.42, .014, .045), (-2.29, s * .318 + d * .016, RAIL_TOP - .045), 'steel', 0)]
    return out


def cart():
    """A side-tipping wagon; z 0 is the rail's top, x runs along the track."""
    out = []
    for x in (-.36, .36):
        out.append(pipe([(x, -.42, .15), (x, .42, .15)], .025, 'steel', 7, True))
        for s in (-1, 1): out += [lat([(0, -.03), (.175, -.03), (.175, -.012), (.15, -.008), (.147, .05), (.11, .05), (.05, .03), (.045, .07), (0, .07)] if not FAR else [(0, -.03), (.15, -.03), (.15, .05), (0, .05)], 14, 'steel', T(x, s * .31, .15) @ turned(x=-90 * s)), blk((.13, .08, .14), (x, s * .43, .17), 'steel', .015)]
    for s in (-1, 1): out += [rolled((-.72, s * .43, .3), (.72, s * .43, .3), C(.13, -.055 * s, .01), 'steel', seg=2)]
    out += [rolled((x, -.43, .3), (x, .43, .3), C(.13, .055, .01), 'steel') for x in (-.72, .66)]
    for s in (-1, 1):
        out += [blk((.06, .3, .14), (s * .78, 0, .3), 'steel', .02), pipe([(s * .8, 0, .3), (s * .92, 0, .27), (s * .95, 0, .2)], .014, 'steel', 6)]
        out += [beam((s * .62, q * .34, .36), (s * .62, q * .1, .66), .05, .06, 'steel', (1, 0, 0), .006) for q in (-1, 1)] + [hk.strip([(s * .62, .22 * math.cos(a), .66 - .16 * math.sin(a)) for a in [math.pi * k / 6 for k in range(7)]], .07, .02, 'steel', (1, 0, 0), 0)]
    # the skip: a deep V with a round bottom, tipped a few degrees, thick at the lip
    prof = [(-.62, 1.28), (-.52, .98), (-.3, .62), (-.12, .5), (.12, .5), (.3, .62), (.52, .98), (.62, 1.28)]
    m = T(0, 0, .5) @ turned(x=7) @ T(0, 0, -.5)
    xs = (-.6, -.2, .2, .6) if not FAR else (-.6, .6)
    ip = [(y * .965, z + .02 * (z < 1.2)) for y, z in prof]
    out += [grid([[(x, y, z) for x in xs] for y, z in prof], 'paint', m, flip=True), grid([[(x * .97, y, z) for x in xs] for y, z in ip], 'paint', m)]
    for s in (-1, 1):
        pts = [(s * .6, y, z) for y, z in prof]; ins = [(s * .582, y, z) for y, z in ip]
        f = tuple(range(len(prof)))
        out += [hk.mesh(pts, [f if s > 0 else f[::-1]], 'paint', None, m), hk.mesh(ins, [f[::-1] if s > 0 else f], 'paint', None, m)]
        out += [beam((s * .6, -.63, 1.27), (s * .6, .63, 1.27), .035, .05, 'paint', None, .006, m=m), beam((-.61, s * .625, 1.27), (.61, s * .625, 1.27), .035, .05, 'paint', None, .006, 2, m=m), beam((s * .612, 0, .58), (s * .612, 0, 1.25), .05, .02, 'paint', (1, 0, 0), .004, m=m)]
    out.append(hk.roughen(grid([[(-.56 + 1.12 * i / 6, -.5 + 1.0 * j / 5, 1.05 + .16 * math.sin(math.pi * i / 6) * math.sin(math.pi * j / 5)) for i in range(7)] for j in range(6)], 'earth', m), .06, .22))
    return out


# ---- the gantry crane -------------------------------------------------------------------------------------------------------------------------------

def gantry():
    out = []
    S, Z0, Z1, N, END = 13.0, 17.08, 19.1, 14, 15.4                                   # the legs' x, the chords' centre lines, panels, half length
    px = [-END + 2 * END * k / N for k in range(N + 1)]
    # the rails it runs on, along y, on concrete strips with timber stops
    for sx in (-1, 1):
        x = sx * S
        out += [hk.roughen(blk((1.0, 15, .16), (x, 0, .06), 'concrete', .02, cuts=6), .012, .9), rail((x, -7.4, .235), (x, 7.4, .235), 5, .19, .14, .075)]
        if not FAR: out += [blk((.34, .16, .02), (x, y, .145), 'steel', 0) for y in [-7 + k * 1.4 for k in range(11)]]
        for sy in (-1, 1): out += [beam((x, sy * 7.2, .14), (x, sy * 7.2, 1.0), .3, .3, 'timber', None, .012, 2), beam((x, sy * 7.05, .95), (x, sy * 6.95, .55), .34, .1, 'rubber', (1, 0, 0), .01), beam((x, sy * 7.35, .85), (x, sy * 7.45, .14), .12, .12, 'steel', (1, 0, 0), .006)]
        # bogies: two wheels between plates, a pin above, a drive on the inner ones
        for sy in (-1, 1):
            m = T(x, sy * 4.3, .33)
            for d in (-.52, .52):
                out += [lat([(0, -.075), (.36, -.075), (.36, -.05), (.32, -.045), (.32, .075), (0, .075)] if not FAR else [(0, -.07), (.34, -.07), (.34, .07), (0, .07)], 13, 'steel', m @ T(0, d, .32) @ turned(y=90 * sx))]
                out += [lat([(.085, 0), (.08, .05), (0, .055)], 7, 'steel', m @ T(q * .175, d, .32) @ turned(y=90 * q)) for q in (-1, 1)]
            for q in (-1, 1):
                sec = [(-.95, .22), (-.62, .1), (.62, .1), (.95, .22), (.95, .46), (.45, .78), (-.45, .78), (-.95, .46)]
                a, b = q * .135, q * .175
                vs = [(min(a, b), y, z) for y, z in sec] + [(max(a, b), y, z) for y, z in sec]; n = len(sec)
                fs = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
                p = hk.mesh(vs, fs, 'paint', None, m)
                out.append(p if FAR else hk.bevel(p, .012, 1))
            out += [blk((.5, .9, .14), (0, 0, .83), 'paint', .012, m=m), lat([(.2, .9), (.2, .97), (0, .97)], 14, 'steel', m)]
            out += [blk((.24, .1, .16), (0, e * 1.0, .4), 'rubber', 0, m=m) for e in (-1, 1)] + [beam((0, e * .93, .22), (0, e * 1.05, -.06), .1, .03, 'steel', (1, 0, 0), 0, m=m) for e in (-1, 1)]
            if sy > 0: out += [blk((.24, .3, .34), (sx * -.32, .5, .34), 'steel', .02, m=m), lat([(.13, 0), (.13, .42), (.14, .42), (.14, .5, .02), (0, .52)], 14, 'paint2', m @ T(-sx * .3, .5, .5)), pipe([(-sx * .3, .5, 1.0), (-sx * .3, .3, 1.25), (-sx * .1, .1, 1.35)], .02, 'rubber', 6, m=m)]
        # the sill, the A of two box legs, its ties, the head beam
        out += [beam((x, -5.0, 1.6), (x, 5.0, 1.6), .46, .54, 'paint', None, .02, 9)] + [blk((.56, .05, .6), (x, y, 1.6), 'paint', 0) for y in (-5.0, -3.6, -1.8, 1.8, 3.6, 5.0)]
        def leg(z, sy): return V((x, sy * (4.3 + (1.3 - 4.3) * (z - 1.8) / 14.6), z))
        for sy in (-1, 1):
            out += [taper(leg(1.8, sy), leg(16.45, sy), (.74, .54), (.44, .46), c=.024, seg=11)]
            for z in (1.92, 6.4, 11.4):
                k = 1 - (z - 1.8) / 14.6 * .4
                r = turned(x=math.degrees(math.atan(3 / 14.6)) * sy)
                q = Matrix.Translation(leg(z, sy)) @ r
                out += [blk((.72 * k + .0, .94 * k, .035), (0, 0, dz), 'paint', 0, m=q) for dz in (-.02, .02)]
                if z == 1.92 and sy > 0: out += [blk((.03, .3, .46), (sx * .275, 0, .95), 'paint', .008, m=q)] + ([] if FAR else [bolt(q @ T(sx * .29, a, .95 + b) @ turned(y=90 * sx), .016) for a in (-.12, .12) for b in (-.2, .2)])   # a hand hole
                if z < 6: out += [bolt(q @ T(a * .31 * k, b * k, .038), .032) for a in (-1, 1) for b in (-.32, .32)]
            # knees out to the girders
            out += [pipe([leg(12.6, sy) + V((-sx * .2, 0, 0)), V((x - sx * 3.0, sy * 1.0, Z0 - .05))], .085, 'paint', 8), blk((.34, .3, .025), (x - sx * 3.0, sy * 1.0, Z0 - .1), 'paint', 0)]
        for z in (6.4, 11.4): out.append(beam(leg(z, -1), leg(z, 1), .3, .3, 'paint', None, .014, 4))
        out += [pipe(run(leg(6.6, -1) + V((sx * d, 0, 0)), leg(11.2, 1) + V((sx * d, 0, 0)), 3), .06, 'paint', 7) if d < 0 else pipe(run(leg(6.6, 1) + V((sx * d, 0, 0)), leg(11.2, -1) + V((sx * d, 0, 0)), 3), .06, 'paint', 7) for d in (-.07, .07)]
        out += [rolled((x, -2.0, 16.7), (x, 2.0, 16.7), I(.52, .42, .03, .03), 'paint', seg=2)] + ([] if FAR else [blk((.4, .02, .46), (x, y, 16.7), 'paint', 0) for y in (-1.3, -.7, .7, 1.3)])
    # twin lattice girders; the inner bars are three-sided, seventeen metres up
    bar = lambda a, b: hk.tube([a, b], .05, 3, 'paint', cap=False)
    for gy in (-1.0, 1.0):
        for fy in (gy - .32, gy + .32):
            outer = abs(fy) > 1
            out += [beam((-END, fy, z), (END, fy, z), .15, .15, 'paint', None, 0, 14) for z in (Z0, Z1)]
            for k in range(N):
                a, b = (Z0, Z1) if k % 2 else (Z1, Z0)
                if FAR and not outer: continue
                out.append(beam((px[k], fy, a), (px[k + 1], fy, b), .075, .09, 'paint', None, 0, cap=False) if FAR or outer else bar((px[k], fy, a), (px[k + 1], fy, b)))
            if not FAR:
                out += [beam((q, fy, Z0), (q, fy, Z1), .07, .07, 'paint', (0, 1, 0), 0, cap=False) for q in px if outer]
                if outer: out += [blk((.5, .014, .3), (q, fy + math.copysign(.082, fy), z), 'paint', 0) for q in px[1:-1] for z in (Z0 + .1, Z1 - .1)]
        if not FAR: out += [bar((px[k], gy + (.32 if k % 2 else -.32), Z0), (px[k + 1], gy - (.32 if k % 2 else -.32), Z0)) for k in range(N)] + [bar((q, gy - .32, z), (q, gy + .32, z)) for q in px for z in (Z0, Z1)]
        out += [rail((-END + .3, gy, Z1 + .14), (END - .3, gy, Z1 + .14), 1, .12, .1, .06)] if not FAR else []
        out += [blk((.12, .2, .34), (e * (END - .3), gy, Z1 + .24), 'paint2', .01) for e in (-1, 1)]
    out += [rolled((e * END, -1.45, z), (e * END, 1.45, z), I(.3, .2, .02, .014), 'paint') for e in (-1, 1) for z in (Z0, Z1)]
    # the walk along the -y girder, with its rail
    y0, y1 = -1.42, -2.12
    out += [blk((2 * END - .6, .68, .04), (0, (y0 + y1) / 2, Z0 + .12), 'zinc', 0, cuts=0)]
    posts = px if not FAR else px[::3]
    out += [pipe([(q * .985, y1, Z0 + .1), (q * .985, y1 + jit(.015), Z0 + 1.22)], .024, 'zinc', 5, False) for q in posts] + [pipe(run((-END + .3, y1, z), (END - .3, y1, z), 5), .022, 'zinc', 5) for z in (Z0 + .66, Z0 + 1.22)]
    out += [beam((q, -1.3, Z0 - .02), (q, y1, Z0 + .06), .07, .09, 'paint', None, 0) for q in px[::2]] + [beam((-END + .3, y1, Z0 + .2), (END - .3, y1, Z0 + .2), .01, .12, 'zinc', None, 0)]
    # the way up: a caged ladder on the +x legs' ties, a landing half way
    lx = S + .62
    out += ladder((lx, 0, .3), (lx, 0, 17.9), .44, .3, 'zinc', (0, 1, 0), .013, (.016, .07), 3, 4)
    for z in (1.6, 6.4, 11.4, 16.7): out += [beam((S + .1, s * .22, z), (lx, s * .22, z), .05, .06, 'zinc', None, 0) for s in (-1, 1)]
    hoops = [2.6 + k * 1.45 for k in range(11)]
    curve = [(lx, -.24), (lx + .2, -.36), (lx + .5, -.33), (lx + .7, 0), (lx + .5, .33), (lx + .2, .36), (lx, .24)]
    if not FAR: out += [hk.sweep([(a, b, z) for a, b in curve], [(.004, -.025), (.004, .025), (-.004, .025), (-.004, -.025)], 'zinc', up=(0, 0, 1)) for z in hoops]
    if not FAR: out += [beam((a, b, hoops[0]), (a, b, hoops[-1]), .04, .008, 'zinc', (a - lx - .3, b, 0), 0, 3) for a, b in curve[1:-1]]
    out += [blk((1.7, 2.3, .04), (S + 1.3, -1.0, 17.16), 'zinc', 0), pipe([(S + .5, -2.1, 18.3), (S + 2.1, -2.1, 18.3), (S + 2.1, .1, 18.3), (S + 1.4, .1, 18.3)], .022, 'zinc', 6)] + [pipe([(a, b, 17.16), (a, b, 18.3)], .022, 'zinc', 6) for a, b in ((S + .5, -2.1), (S + 2.1, -2.1), (S + 2.1, -1), (S + 2.1, .1), (S + 1.4, .1))]
    out += [beam((S, -1.0, 17.05), (S + 2.1, -1.0, 17.05), .1, .14, 'paint', None, 0)]
    # the cab, hung under the walk
    m = T(-9.3, -2.35, 14.55)
    W, D, H = 2.0, 1.7, 2.15
    out += [blk((W, D, .1), (0, 0, .05), 'paint', .012, m=m), blk((W + .14, D + .14, .09), (0, 0, H), 'paint', .015, m=m), blk((W, D - .06, .72), (0, .02, .45), 'paint2', .012, m=m), blk((W - .08, .06, H - .15), (0, D / 2 - .03, H / 2), 'paint2', .01, m=m)]
    out += [beam((sx * (W / 2 - .04), sy * (D / 2 - .04), .1), (sx * (W / 2 - .04), sy * (D / 2 - .04), H), .07, .07, 'paint', None, .008, m=m) for sx in (-1, 1) for sy in (-1, 1)]
    out += [quad(W - .12, H - .9, m @ T(0, -D / 2 + .05, .8 + (H - .9) / 2) @ turned(x=90), 'glass')] + [quad(D - .12, H - .9, m @ T(sx * (W / 2 - .05), 0, .8 + (H - .9) / 2) @ turned(z=90 * sx) @ turned(x=90), 'glass') for sx in (-1, 1)] + [quad(W - .2, H - .9, m @ T(0, D / 2 - .1, .8 + (H - .9) / 2) @ turned(x=90), 'steel', .9)]
    out += [beam((0, -D / 2 + .04, .8), (0, -D / 2 + .04, H), .04, .04, 'paint', None, 0, m=m), blk((.5, .5, .7), (0, .1, 1.0), 'rubber', .04, m=m)] + [beam((sx * .8, sy * .6, H), (sx * .8, sy * .6 + .2, H + .5), .09, .09, 'paint', None, 0, m=m) for sx in (-1, 1) for sy in (-1, 1)]
    out += ladder((-8.0, -1.85, 14.7), (-8.0, -1.85, 17.2), .4, .3, 'zinc', (1, 0, 0)) + [blk((.8, .75, .04), (-7.95, -2.1, 14.65), 'zinc', 0), pipe([(-8.3, -2.45, 15.6), (-7.6, -2.45, 15.6), (-7.6, -1.75, 15.6)], .02, 'zinc', 5), pipe([(-7.6, -2.45, 14.6), (-7.6, -2.45, 15.6)], .02, 'zinc', 5)]
    # the trolley: end trucks on the girder rails, a winding drum, motor, brake, its tin roof
    tx, z = -3.2, Z1 + .2
    m = T(tx, 0, z)
    out += [rolled((-1.25, s * 1.0, .28), (1.25, s * 1.0, .28), I(.26, .18, .016, .012), 'paint2', m=m) for s in (-1, 1)] + [rolled((q, -1.0, .44), (q, 1.0, .44), I(.24, .16, .016, .012), 'paint2', m=m) for q in (-1.0, -.35, .35, 1.0)]
    out += [lat([(0, -.05), (.17, -.05), (.17, .05), (0, .05)], 12, 'steel', m @ T(q, s * 1.0, .16) @ turned(x=90)) for q in (-.95, .95) for s in (-1, 1)]
    out += [lat([(0, -.75), (.34, -.75), (.34, -.71), (.27, -.7), (.27, .7), (.34, .71), (.34, .75), (0, .75)], 14, 'steel', m @ T(0, 0, .88) @ turned(x=90)), blk((.5, .28, .6), (0, .92, .85), 'steel', .02, m=m), lat([(.2, 0), (.2, .62), (.12, .66), (0, .66)], 14, 'paint2', m @ T(.32, .55, .74) @ turned(y=90)), blk((.3, .25, .5), (0, -.9, .8), 'steel', .02, m=m)]
    out += cloth(lambda u, v: (-1.2 + 2.4 * u, 2.3 * v - 1.15, 1.75 + .12 - .32 * abs(2 * v - 1) + (0 if FAR else .015 * (-1) ** round(u * 8))), 8, 2, 'zinc', .015, m)
    out += [beam((q, s * 1.05, .5), (q, s * 1.05, 1.6), .05, .05, 'paint2', None, 0, m=m) for q in (-1.1, 1.1) for s in (-1, 1)]
    # four falls of rope, the block and the hook, six metres under the beam
    hz = 11.35
    out += [pipe([(tx + a, b * 1.3, z + .75), (tx + a * .7, b, hz + .5)], .016, 'steel', 5) for a in (-.27, .27) for b in (-.17, .17)]
    m = T(tx, 0, hz)
    out += [lat([(0, -.05), (.3, -.05), (.25, -.012), (.25, .012), (.3, .05), (0, .05)] if not FAR else [(0, -.05), (.3, -.05), (.3, .05), (0, .05)], 18, 'steel', m @ T(0, y, .38) @ turned(x=90)) for y in (-.13, .13)]
    for y in (-.23, 0, .23): out += [hk.mesh([(p, y + d, q) for d in (-.015, .015) for p, q in ((-.2, .02), (.2, .02), (.33, .3), (.25, .6), (-.25, .6), (-.33, .3))], [(5, 4, 3, 2, 1, 0)[::-1], tuple(range(6, 12))[::-1], *[(i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6) for i in range(6)]], 'paint2', None, m)]
    out += [blk((.34, .5, .14), (0, 0, .0), 'paint2', .02, m=m), pipe([(0, 0, .02), (0, 0, -.16), (.05, 0, -.26), (.19, 0, -.36), (.23, 0, -.52), (.13, 0, -.68), (-.05, 0, -.7), (-.17, 0, -.58), (-.18, 0, -.46)], .058, 'steel', 8, True, m=m), lat([(.09, -.16), (.09, -.06), (0, -.06)][::1], 10, 'steel', m)]
    # the festoon on the +y side: loops drawn together towards the trolley's far end
    fy = 1.52
    out += [rolled((-END + .4, fy, Z0 + .42), (END - .4, fy, Z0 + .42), I(.12, .07, .01, .008), 'steel')] + [beam((q, 1.3, Z0 + .5), (q, fy, Z0 + .5), .05, .05, 'steel', None, 0) for q in px[::2]]
    at = [-14.6 + k * 1.14 for k in range(11)]
    for i, (a, b) in enumerate(zip(at, at[1:])):
        for d, sag in ((-.03, 1.25), (.03, 1.1)):
            out.append(pipe(hang((a, fy + d, Z0 + .3), (b, fy + d, Z0 + .3), sag + .12 * math.sin(i * 2.1), 5), .024, 'rubber', 4, False))
        if not FAR: out.append(blk((.1, .13, .1), (b, fy, Z0 + .32), 'steel', 0))
    out += [pipe([(at[-1], fy, Z0 + .3), (tx, 1.35, Z0 + .1), (tx, 1.3, Z1 + .5)], .024, 'rubber', 5), pipe([(-END + .8, fy, Z0 + .3), (-S - .4, 1.5, 16.2), (-S - .32, 1.95, 13.5), (-S - .36, 3.0, 8), (-S - .4, 4.1, 2.6), (-S - .45, 3.0, 1.9)], .024, 'rubber', 6)]
    # the cable's own reel, on the -x sill
    m = T(-S - .5, 2.4, 1.75) @ turned(y=90)
    out += [lat([(.12, -.1), (.62, -.1), (.62, -.085), (.42, -.08), (.42, .08), (.62, .085), (.62, .1), (0, .1)], 16, 'steel', m), lat([(.44, -.08), (.5, -.04), (.5, .04), (.44, .08)], 14, 'rubber', m), pipe(soft([(-S - .5, 2.9, 1.7), (-S - .5, 2.95, .8), (-S - .6, 3.3, .04), (-S - 1.2, 4.5, .03), (-S - 1.0, 6.5, .03)]), .03, 'rubber', 5)]
    # floods under the beam
    for q in (-6.6, 0.6, 6.6): out += flood(T(q, -1.72, Z0 - .32) @ turned(x=204), .62, .46, plain=True)
    # a control box by the ladder's foot
    return out + [blk((.35, .62, .95), (S + .42, 1.1, 1.75), 'steel', .015), blk((.02, .56, .88), (S + .6, 1.1, 1.75), 'steel', .004)]


# ---- the roof rib -----------------------------------------------------------------------------------------------------------------------------------

RIB = dict(half=15.0, rise=24.0, spring=3.0)
RIB['r'] = (RIB['half'] ** 2 + (RIB['rise'] - RIB['spring']) ** 2) / (2 * RIB['half'])


def rib_line():
    """Half of the inner line, foot to crown: (x, z, outward x, outward z, metres along)."""
    r, h, zs = RIB['r'], RIB['half'], RIB['spring']
    end = math.atan2(RIB['rise'] - zs, r - h)                                          # the angle at which the arc reaches x = 0
    span = zs - .5 + r * end
    marks = {0.0: 0, span: 0}
    joints = [3.0 * k for k in range(1, int(span / 3) + 1)]
    if not FAR:
        for j in joints: marks |= {j - .013: 0, j: 1, j + .013: 0}
        for a, b in zip([0] + joints, joints + [span]): marks |= {a + (b - a) * q: 0 for q in ((1 / 3, 2 / 3) if a < 8 else (.5,))}
    else: marks |= {span * k / 6: 0 for k in range(1, 6)}
    out = []
    for s in sorted(marks):
        if s <= zs - .5: p = (h, .5 + s, 1, 0)
        else:
            a = (s - zs + .5) / r
            p = (h - r + r * math.cos(a), zs + r * math.sin(a), math.cos(a), math.sin(a))
        out.append((*p, s, marks[s]))
    return out, joints, span


def rib_depth(s): return 1.6 + 1.0 * max(0, 1 - s / 7.5) ** 1.6
def rib_width(s): return 2.2 + .5 * max(0, 1 - s / 5) ** 1.6


def rib():
    """A pointed arch in the xz plane: 30 m clear at the floor, 24 m clear at the crown."""
    out = []
    line, joints, span = rib_line()
    c = .11
    for sx in (-1, 1):
        rows = []
        for x, z, nx, nz, s, groove in line:
            d, w = rib_depth(s), rib_width(s) / 2
            if s == span: nx, nz = 0, 1 / nz                                           # the halves meet on a plumb face
            g = .04 if groove else 0
            i, o, e = g, d - g, w - g                                                  # inner face, outer face, side
            ring = [(i, -e + c), (i, 0), (i, e - c), (i + c, e), (d / 2, e), (o - c, e), (o, e - c), (o, 0), (o, -e + c), (o - c, -e), (d / 2, -e), (i + c, -e)] if not FAR else [(i, -e), (i, e), (o, e), (o, -e)]
            rows.append([V((sx * (x + nx * a), b, z + nz * a)) for a, b in ring])
        g = grid(rows, 'concrete', wrap=True, flip=sx > 0)
        if not FAR:   # a joint is a dark slot: in the concrete's own dress its two lips count as worn edges, and they caught the lamps as white lines
            g.data.materials.append(hk.material('joint')); per = 2 * len(rows[0])
            for f in g.data.polygons: f.material_index = int(line[f.index // per][5] or line[f.index // per + 1][5])
        out.append(hk.roughen(g, .02, 1.6, lambda p: min(1, abs(p.x) / .6)))
        # the holes where the shutters were tied
        edges = [0] + joints + [span]
        for a, b in zip(edges, edges[1:]):
            if b - a < 1.5 or FAR: continue
            for f in (.25, .75):
                s = a + (b - a) * f
                x, z, nx, nz = rib_at(s)
                for t in (.3, .72):
                    for q in (-1, 1): out.append(hole(T(sx * (x + nx * rib_depth(s) * t), q * (rib_width(s) / 2 + .004), z + nz * rib_depth(s) * t) @ turned(x=-90 * q), .045))
                if s < 16: out += [hole(aim((sx * x - sx * nx * .012, y, z - nz * .012), (sx * (x - nx), y, z - nz)), .045) for y in (-.6, .6)]
        # the foot: a pad, a steel shoe with gussets and bolts
        x = sx * (15 + rib_depth(0) / 2)
        out += [hk.roughen(blk((4.6, 4.2, .5), (x, 0, .24), 'concrete', .05, cuts=3), .025, 1.1), blk((rib_depth(0) + .5, 3.3, .05), (x, 0, .515), 'steel', 0)]
        out += [blk((.03, 3.0, .5), (x + q * (rib_depth(0) / 2 + .03), 0, .78), 'steel', .006) for q in (-1, 1)] + [blk((rib_depth(0) + .06, .03, .5), (x, q * 1.38, .78), 'steel', .006) for q in (-1, 1)]
        out += [bolt(T(x + a * (rib_depth(0) / 2 + .15), b, .54), .05) for a in (-1, 1) for b in (-1.1, -.4, .4, 1.1)]
        # packing between the rib's back and the rock: a steel shoe, then timbers crossed
        for s in (12.5, 18.5, 24.0, span - .9):
            px, pz, nx, nz = rib_at(s); d = rib_depth(s)
            m = T(sx * (px + nx * d), 0, pz + nz * d) @ turned(y=sx * math.degrees(math.atan2(nx, nz)))
            out.append(blk((1.0, 1.5, .06), (0, 0, .02), 'steel', 0, m=m))
            h = .05
            for k in range(3 if s < 15 else 2):
                for q in (-1, 0, 1):
                    if FAR and q == 0: continue
                    e = .30 * q + jit(.03)
                    a, b = ((-.62 + jit(.06), e * 1.4, h + .11), (.62 + jit(.06), e * 1.4, h + .11)) if k % 2 else ((e, -.85 + jit(.08), h + .11), (e + jit(.03), .85 + jit(.08), h + .11))
                    out.append(beam(a, b, .23, .22, 'timber', (0, 0, 1), 0, m=m))
                h += .222
    return out


def rib_at(s):
    r, h, zs = RIB['r'], RIB['half'], RIB['spring']
    if s <= zs - .5: return h, .5 + s, 1, 0
    a = (s - zs + .5) / r
    return h - r + r * math.cos(a), zs + r * math.sin(a), math.cos(a), math.sin(a)


# ---- air, props, fences -----------------------------------------------------------------------------------------------------------------------------

DUCT_R = .75


def duct():
    """Tiles by 5 in x: a hoop every metre, the cloth drawn in and sagging between."""
    n, per = (8, 1) if FAR else (15, 3)
    axis = DUCT_R + .03
    rows = []
    for k in range(5 * per + 1):
        x = -2.5 + k / per; f = (k / per) % 1
        g = math.sin(math.pi * f)
        row = []
        for i in range(n):
            a = -TAU * i / n
            r = DUCT_R * (1 - .055 * g) + .02 * g * noise.noise(V((x * 0 + f * 3, math.cos(a) * 2, math.sin(a) * 2)))
            row.append((x, r * math.sin(a), axis + r * math.cos(a) * (1 - .05 * g) - .035 * g))
        rows.append(row)
    out = [grid(rows, 'canvas', wrap=True)]
    out.append(grid([[(p[0], p[1] * q, axis + (p[2] - axis) * q) for p in rows[k]] for k, q in ((0, .985), (1, .9), (5 * per - 1, .9), (5 * per, .985))], 'canvas', wrap=True, flip=True))   # its inside, for an open end
    if not FAR: out += [pipe([(-2.5 + k, DUCT_R * math.sin(a), axis + DUCT_R * math.cos(a)) for a in [TAU * i / 14 for i in range(14)]], .014, 'zinc', 4, closed=True) for k in range(5)]
    if not FAR: out += [pipe([(-2.5 + k, .04 * q, axis + DUCT_R) for q in (-1, 1)] + [(-2.5 + k, 0, axis + DUCT_R + .07)], .007, 'zinc', 4, closed=True) for k in range(5)]
    return out


def duct_fan():
    """The duct joins at +x, its axis 0.95 up."""
    r, m, out = DUCT_R + .02, T(0, 0, .95) @ turned(y=90), []
    out += [lat([(r - .012, -.5), (r + .2, -.72, .03), (r + .22, -.7), (r + .012, -.45), (r + .012, .55), (r - .03, .55), (r - .03, -.4), (r - .012, -.5)] if not FAR else [(0, -.55), (r + .1, -.55), (r, .55), (0, .55)], 24, 'paint', m)]
    if not FAR:
        out += [lat([(r, z - .02), (r + .07, z - .02), (r + .07, z + .02), (r, z + .02)], 24, 'paint', m) for z in (-.38, .5)] + [lat([(0, 0), (r - .02, 0)], 16, 'rubber', m @ T(0, 0, .2))]
        out += [pipe([(q * math.cos(TAU * i / 16), q * math.sin(TAU * i / 16), -.6) for i in range(14)], .006, 'zinc', 3, closed=True, m=m) for q in (.2, .4, .6, .8)] + [pipe([(.12 * math.cos(a), .12 * math.sin(a), -.6), (.93 * math.cos(a), .93 * math.sin(a), -.64)], .007, 'zinc', 4, m=m) for a in [TAU * k / 6 for k in range(6)]]
        for k in range(7):
            a = m @ turned(z=360 * k / 7)
            out += [blk((.3, .25, .014), (.31, 0, -.3), 'steel', 0, (40, 0, 0), m=a), blk((.3, .22, .012), (.57, 0, -.3), 'steel', 0, (27, 0, 0), m=a)]
    out += [lat([(0, -.45), (.12, -.42), (.18, -.32), (.18, .1), (0, .1)], 12, 'steel', m)]
    for x in (-.32, .42):
        out += [beam((x, s * .72, .06), (x, s * .52, .5), .07, .07, 'steel', (1, 0, 0), .006) for s in (-1, 1)] + [hk.strip([(x, .74 * math.cos(a), .95 - .80 * math.sin(a)) for a in [math.pi * (.2 + .6 * k / 5) for k in range(6)]], .08, .012, 'steel', (1, 0, 0), 0)]
    out += [rolled((-.75, s * .72, .05), (.8, s * .72, .05), C(.1, -.05 * s), 'steel') for s in (-1, 1)] + [rolled((x, -.72, .05), (x, .72, .05), C(.1, .05), 'steel') for x in (-.6, .6)]
    return out + [blk((.36, .16, .3), (.05, -.84, 1.1), 'paint2', .012), pipe([(.05, -.86, .95), (.05, -.95, .5), (-.1, -1.05, .03), (-.6, -1.3, .02), (-1.1, -1.1, .02)], .018, 'rubber', 6)]


def props_row():
    out = []
    for k, x in enumerate((-1.95, -.65, .68, 1.92)):
        lean, h = jit(.05), 2.68
        a, b = V((x + lean, jit(.04), .03)), V((x, 0, h))
        d = (b - a).normalized(); mid = a + d * 1.62; q = aim(mid, b)
        out += [pipe(run(a, mid, 3), .038, 'paint2', 8, False), pipe([mid - d * .1, b], .028, 'zinc', 7, False), lat([(.052, -.22), (.052, -.1), (.06, -.09), (.06, -.02), (.03, 0)], 8, 'steel', q), pipe([(-.09, 0, .1), (.1, 0, .1), (.12, 0, .04)], .008, 'steel', 5, m=q), pipe([(.05, 0, -.06), (.17, .02, -.08)], .011, 'steel', 5, m=q)]
        out += [blk((.16, .16, .01), (a.x, a.y, .055), 'steel', 0, (0, 0, jit(12))), beam((a.x - .22, a.y, .025), (a.x + .22, a.y, .025), .24, .05, 'timber', None, .006), blk((.17, .17, .01), (x, 0, h), 'steel', 0)]
        if not FAR: out += [hole(q @ T(0, .0285, z) @ turned(x=-90), .008, 'zinc', 5) for z in (.2, .32, .44, .56, .68)]
        out += [beam((x - .13, 0, h + .03), (x + .15, 0, h + .04), .16, .05, 'timber', None, .004)]
    return out + [beam((-2.25, .01, 2.86), (2.25, -.01, 2.87), .22, .25, 'timber', None, .014, 6)]


def fence():
    X, z0, z1, out = 1.73, .12, 2.02, []
    r = .019
    out.append(pipe([(-X, 0, .03), (-X, 0, z1 - .08), (-X + .08, 0, z1), (X - .08, 0, z1), (X, 0, z1 - .08), (X, 0, .03)], r, 'zinc', 7))
    out.append(pipe(run((-X, 0, z0 + .06), (X, 0, z0 + .06), 3), r * .9, 'zinc', 7))
    bow = lambda x, z: .05 * math.cos(x * .9 + .5) * math.sin(math.pi * (z - z0) / (z1 - z0)) * (1 + .6 * math.sin(x * 2.2))
    if FAR: out += [pipe([(x, 0, z0), (x, 0, z1)], .007, 'zinc') for x in [-X + 2 * X * k / 9 for k in range(1, 9)]] + [pipe([(-X, 0, z), (X, 0, z)], .007, 'zinc') for z in (.8, 1.4)]
    else:
        for k in range(1, 34):
            x = -X + 2 * X * k / 34
            out.append(pipe([(x, bow(x, z) * (0 < i < 2), z) for i, z in enumerate((z0 + .05, 1.1, z1))], .0032, 'zinc', 3))
        for k in range(1, 9):
            z = z0 + .06 + (z1 - z0) * k / 9
            out.append(pipe([(x, .5 * bow(x, z), z) for x in (-X, -.6, .6, X)], .0032, 'zinc', 3))
    for s in (-1, 1): out += [hk.roughen(blk((.24, .68, .13), (s * X, .0, .065), 'concrete', .025, (0, 0, jit(6)), cuts=1), .008, .2)]
    return out + [blk((.12, .05, .06), (X + .01, 0, 1.35), 'steel', .008)]


def cone():
    b = [(.0, .004), (.13, .03), (.125, .06), (.085, .28), (.045, .48), (.03, .5), (0, .5)]
    out = [lat([(.15, .02), (.1, .2)], 12, 'paint2'), lat([(.1, .2), (.073, .33)], 12, 'canvas'), lat([(.073, .33), (.034, .5), (.022, .5), (.0, .46)], 12, 'paint2')]
    return [hk.roughen(o, .006, .2) for o in out] + [blk((.36, .36, .03), (0, 0, .016), 'rubber', .008, (0, 0, 7))]


def duckboard():
    out = [beam((-1.2, s * .22, .03), (1.2, s * .22, .03), .06, .06, 'timber', None, .005) for s in (-1, 1)]
    for k in range(14):
        if k == 9: continue
        x = -1.13 + k * .174
        out.append(beam((x + jit(.008), -.3 + jit(.01), .071 + jit(.002)), (x + jit(.012), .3 + jit(.01), .071 + jit(.003)), .095, .022, 'timber', None, 0))
    return out


def stake_line():
    out, tops = [], []
    for x in (-3, -1.05, 1.1, 3):
        t = V((x + jit(.04), jit(.04), .72 + jit(.05))); f = V((x, 0, -.02))
        out.append(beam(f, t, .035, .03, 'timber', None, .003)); tops.append(f.lerp(t, .9) + V((0, -.02, 0)))
    for a, b in zip(tops, tops[1:]):
        out.append(pipe(hang(a, b, .035, 4), .0035, 'canvas', 3))
        for t in (.3, .68):
            p = a.lerp(b, t) - V((0, 0, .035 * 4 * t * (1 - t) + .045))
            out += [blk((.055, .003, .08), p, 'canvas' if t < .5 else 'paint2', 0, (jit(12), jit(12), jit(20)))]
    return out


# ---- earth and rock ---------------------------------------------------------------------------------------------------------------------------------

BEDS = [1.60, 1.24, 1.12, .66, .55]                                                    # where one layer gives way to the next; they dip a little
PROUD = (-.02, .004, .034, -.012, .036, .0)                                            # how far each stands out of the cut, top to bottom
DARK = (.55, 0, .9, .1, .7, .15)                                                       # how dark each is, for the stain mask
PITS = [(cx, cy, d) for (cx, cy), d in zip([(-3.85, -2.0), (0, -2.0), (3.85, -2.0), (-3.85, 2.0), (0, 2.0), (3.85, 2.0)], (1.42, 1.72, 1.25, 1.66, 1.5, 1.76))]
PIT = 1.5
TOPZ = 1.8


def bed_z(b, x, y):
    return b + .012 * x - .008 * y + .035 * noise.noise(V((x * .45, y * .45, b * 9)))


def bed_push(x, y, z, k):
    """How far a cut face stands out at a point of bed k: each weathers its own way, and trowels leave flats."""
    worn = .5 + 1.4 * noise.noise(V((x * .8, y * .8, k * 5)))                          # a ledge comes and goes along the wall
    return PROUD[k] * min(1.3, max(0, worn)) + .07 * noise.noise(V((x * 1.1, y * 1.1, z * 2.2 + k))) + .035 * noise.noise(V((x * 3.1, y * 3.1, z * 5)))


def top_z(x, y):
    return TOPZ + .07 * noise.noise(V((x * .5, y * .5, 1))) + .04 * noise.noise(V((x * 1.7, y * 1.7, 4))) - .03


def trench():
    """Six squares cut from a raised bank, the walls between them left standing; the lowest pit floor is still over z 0."""
    out, n = [], 4 if FAR else 7
    xs = sorted({round(cx + s * PIT, 4) for cx, _, _ in PITS for s in (-1, 1)}); ys = sorted({round(cy + s * PIT, 4) for _, cy, _ in PITS for s in (-1, 1)})
    def fill(lines, lo, hi, step):
        e = [lo] + lines + [hi]; o = [lo]
        for a, b in zip(e, e[1:]):
            k = n if abs(b - a - 2 * PIT) < .01 else max(1, round((b - a) / step))
            o += [a + (b - a) * i / k for i in range(1, k + 1)]
        return o
    X, Y = 5.75, 4.25
    gx, gy = fill(xs, -X, X, 9 if FAR else .43), fill(ys, -Y, Y, 9 if FAR else .5)
    inside = lambda x, y: any(abs(x - cx) < PIT and abs(y - cy) < PIT for cx, cy, _ in PITS)
    # crumbled lip: points on a pit's rim sink a little
    def lip(x, y):
        rim = any(max(abs(x - cx), abs(y - cy)) < PIT + .001 for cx, cy, _ in PITS)
        return V((x + (.05 * noise.noise(V((x * 2, y * 2, 9)))), y + .05 * noise.noise(V((x * 2, y * 2, 19))), top_z(x, y) - (.05 + .05 * noise.noise(V((x * 3, y * 3, 2))) if rim else 0)))
    vs = [lip(x, y) for y in gy for x in gx]; w = len(gx); fs = []
    for j in range(len(gy) - 1):
        for i in range(w - 1):
            if not inside((gx[i] + gx[i + 1]) / 2, (gy[j] + gy[j + 1]) / 2): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    out.append(hk.mesh(vs, fs, 'earth'))
    # the bank's outside: slumped slopes
    ring = [(x, -Y) for x in gx[:-1]] + [(X, y) for y in gy[:-1]] + [(x, Y) for x in reversed(gx[1:])] + [(-X, y) for y in reversed(gy[1:])]
    rows = []
    for t in ((0, .5, 1) if FAR else (0, .06, .24, .46, .72, 1)):
        row = []
        for x, y in ring:
            o = V((x / X if abs(x) == X else 0, y / Y if abs(y) == Y else 0, 0)); o = V((1 if abs(x) == X else 0, 0, 0)) * math.copysign(1, x) + V((0, 1 if abs(y) == Y else 0, 0)) * math.copysign(1, y)
            p = lip(x, y)
            z = p.z * (1 - t) - .04 * t
            bump = noise.noise(V((x * .8, y * .8, t * 2))) * .26 + noise.noise(V((x * 2.3, y * 2.3, t * 5))) * .11
            q = p + o * (.10 * t + .5 * t ** 4 + bump * (t if t < 1 else .9) + (.04 if .1 < t < .3 else 0))
            row.append(V((q.x, q.y, z)))
        rows.append(row)
    out.append(grid(rows, 'earth', wrap=True, flip=True))
    # each pit: cut faces in level beds down to a brushed floor
    for k, (cx, cy, deep) in enumerate(PITS):
        fz = TOPZ - deep
        loop = [(-PIT + 2 * PIT * i / n, -PIT) for i in range(n)] + [(PIT, -PIT + 2 * PIT * i / n) for i in range(n)] + [(PIT - 2 * PIT * i / n, PIT) for i in range(n)] + [(-PIT, PIT - 2 * PIT * i / n) for i in range(n)]
        rows = [[lip(cx + a, cy + b) for a, b in loop]]
        # (height, which bed): each bed's upper and lower edge, and a row in the thick ones, so that the beds step
        levels = [(1.0, 3)] if FAR else [(TOPZ - .10, 0)] + [q for i, b in enumerate(BEDS) for q in ((b + .014, i), (b - .014, i + 1))] + [(1.42, 1), (.90, 3), (.30, 5)]
        for z0, bed in sorted((q for q in levels if q[0] > fz + .12), reverse=True):
            row = []
            for i, (a, b) in enumerate(loop):
                inn = V((-math.copysign(1, a) if abs(a) == PIT else 0, -math.copysign(1, b) if abs(b) == PIT else 0, 0))
                x, y = cx + a, cy + b
                z = min(bed_z(z0, x, y), rows[-1][i].z - .012)
                row.append(V((x, y, z)) + inn * (bed_push(x, y, z, bed) + .09 * (TOPZ - z) / deep))
            rows.append(row)
        def floor(x, y): return fz + .035 * noise.noise(V((x * .8, y * .8, k))) + .008 * math.sin(x * 9 + 2 * math.sin(y * 3)) + (.02 if (x - cx) > .4 and k == 3 else 0)
        edge = []
        for a, b in loop:
            q = .87 if FAR else .915
            edge.append(V((cx + a * q, cy + b * q, floor(cx + a * q, cy + b * q) + (0 if FAR else .035))))
        rows.append(edge)
        inner = [[V((cx + a * q, cy + b * q, floor(cx + a * q, cy + b * q))) for a, b in loop] for q in ((.4,) if FAR else (.55,))]
        rows += inner
        out.append(grid(rows, 'earth', wrap=True, flip=False))
        mid = rows[-1]
        out.append(hk.mesh(mid + [V((cx, cy, floor(cx, cy)))], [(i, (i + 1) % len(mid), len(mid)) for i in range(len(mid))], 'earth', [(p.x, p.y) for i in range(len(mid)) for p in (mid[i], mid[(i + 1) % len(mid)], V((cx, cy, 0)))]))
    # what they came for: a smooth dark curve through the floor of the middle back pit
    cx, cy, deep = PITS[4]; fz = TOPZ - deep
    c, r = V((cx + .12, cy + .36, fz - 2.38)), 2.75
    rows, k0 = [], 3 if FAR else 6
    for j in range(k0 + 1):
        t = .72 * j / k0
        rows.append([c + V((r * math.sin(t) * math.cos(a), r * .8 * math.sin(t) * math.sin(a), r * math.cos(t))) for a in [TAU * i / (8 if FAR else 18) for i in range(8 if FAR else 18)]])
    keep = lambda p: V((min(cx + PIT - .02, max(cx - PIT + .02, p.x)), min(cy + PIT - .02, p.y), p.z))
    out.append(grid([[keep(p) for p in row] for row in rows], 'hull', wrap=True, flip=True))
    # a ladder, pegs and string along the walls, a few clods
    cx, cy, deep = PITS[1]
    out += ladder((cx + .6, cy + .2, TOPZ - deep + .03), (cx + .62, cy + 1.62, TOPZ + .75), .36, .28, 'timber', (1, 0, 0), .014, (.03, .06))
    pegs = [(x, y) for y in (-3.72, -.27, .25, 3.72) for x in (-5.5, -1.93, 1.93, 5.5)]
    if not FAR:
        for x, y in pegs: out.append(beam((x, y, top_z(x, y) - .1), (x + jit(.03), y + jit(.03), top_z(x, y) + .2), .025, .025, 'timber', None, 0))
        for a, b in zip(pegs, pegs[1:]):
            if a[1] == b[1]: out.append(pipe(hang((a[0], a[1], top_z(*a) + .15), (b[0], b[1], top_z(*b) + .15), .03, 2), .004, 'canvas', 3))
        for k in range(7):
            px, py, d = PITS[k % 6]
            out.append(stone(70 + k, (.2, .16, .12), 3, 0, (px + math.copysign(1.15, jit(1)) + jit(.1), py + jit(1.0), TOPZ - d + .05), (jit(30), jit(30), jit(180)), 'earth'))
    out += [blk((.4, .3, .16), (1.9, -3.4, top_z(1.9, -3.4) + .08), 'timber', .006, (0, 0, 15))]
    return out


def dark_beds(p):
    """The stain mask of the trench: every other bed is darker."""
    return DARK[sum(p[2] < bed_z(b, p[0], p[1]) for b in BEDS)] * min(1, max(0, (p[2] - .1) / .1))


def pile(seed, R, H, sides, rings, boulders, off, runs):
    """Tipped spoil: a lopsided cone at its angle of rest, with chutes where it slid, tongues at their foot, and the big stones rolled furthest."""
    rnd = random.Random(seed)
    if FAR: sides, rings = 14, 6
    ax, ay = off
    def height(a, t):
        """(radius, height) at angle a, t 0 the top to 1 the foot."""
        q = V((math.cos(a), math.sin(a), 0))
        foot = R * (.92 + .10 * noise.noise(q * 1.7 + V((seed, 0, 0)))) - (ax * q.x + ay * q.y)
        h = H * ((1 - t) ** 1.12) - H * .07 * max(0, 1 - t / .2) ** 2
        for ra, w, d in runs:
            g = math.exp(-(((a - ra + math.pi) % TAU - math.pi) / w) ** 2)
            foot += R * .10 * g
            h += -d * g * math.sin(math.pi * min(1, t * 1.25)) + (d * .75 * g * math.exp(-((t - .84) / .1) ** 2))
        return foot * t, max(h, 0) if t < 1 else -.12
    rows = []
    for j in range(1, rings + 1):
        t = (j / rings) ** .9
        row = []
        for i in range(sides):
            a = TAU * i / sides; r, h = height(a, t)
            p = V((ax + r * math.cos(a), ay + r * math.sin(a), h))
            if t < 1: p += noise.noise_vector(p / (H * .32)) * H * .045 + V((0, 0, noise.noise(p / (H * .09)) * H * .03 + H * .03 * min(1, t * 4) * noise.noise(V((a * 7, t * 1.2, seed)))))
            row.append(p)
        rows.append(row)
    top = V((ax, ay, H * .90))
    out = [grid(rows, 'earth', wrap=True, flip=True), hk.mesh(rows[0] + [top], [(i, (i + 1) % sides, sides) for i in range(sides)], 'earth')]
    for k in range(boulders if not FAR else 3):
        ra = runs[k % len(runs)][0] + rnd.gauss(0, .3) if k % 3 else rnd.uniform(0, TAU)
        t = rnd.uniform(.86, 1.08) if k % 4 else rnd.uniform(.4, .8)
        r, h = height(ra, min(.99, t)); r *= max(1, t)
        s = H * (rnd.uniform(.13, .2) if k < boulders * .4 else rnd.uniform(.03, .09)) * (1 if k % 4 else .7)
        out.append(stone(seed * 31 + k, (s * 1.7, s * 1.2, s * .8), 4 if k < boulders * .4 else 2, s * .03 if k < boulders * .4 else 0, (ax + r * math.cos(ra), ay + r * math.sin(ra), max(0, h) + s * .2), (rnd.uniform(-25, 25), rnd.uniform(-25, 25), rnd.uniform(0, 360))))
    return out


def heap(): return pile(3, 7.0, 5.0, 44, 20, 17, (-1.0, .5), [(.35, .16, .5), (1.5, .2, .35), (3.6, .13, .4), (4.7, .2, .55), (5.5, .12, .35)])
def heap_small(): return pile(8, 2.5, 1.8, 24, 11, 9, (.3, -.2), [(.8, .25, .2), (2.9, .2, .16), (4.9, .22, .2)])


def rock_a():
    """A fallen slab in two beds, one corner lifted on a wedge of its own."""
    return [stone(11, (4.1, 2.9, .85), 7, .025, (0, 0, .5), (4, -7, 5), beds=(-.15, .2)), stone(14, (3.1, 2.4, .6), 6, .02, (-.35, .15, 1.02), (4, -7, 14), beds=(0,)), stone(17, (1.1, .8, .55), 4, .018, (1.5, -1.05, .15), (10, 5, 60))]
def rock_b():
    return [stone(24, (2.6, 1.9, 2.0), 5, .022, (0, 0, .75), (6, 9, 20), beds=(-.18, .12)), stone(29, (1.4, 1.1, .9), 5, .02, (1.05, .55, .28), (-12, 6, 70), beds=(0,)), stone(31, (.5, .45, .3), 3, .01, (-1.15, -.85, .1), (0, 10, 30))]
def rock_c():
    return [stone(37, (1.45, 1.05, .55), 7, .015, (0, 0, .22), (5, -8, 0), beds=(.05,)), stone(39, (.6, .45, .34), 4, .01, (.68, -.42, .1), (12, 0, 40)), stone(41, (.27, .22, .15), 3, .006, (-.66, .44, .05), (0, 0, 10)), stone(43, (.2, .17, .13), 3, .005, (.35, -.72, .04), (0, 9, 70))]


# ---- the guard hut ----------------------------------------------------------------------------------------------------------------------------------

def watch():
    """The door is at -y, ajar; the arm runs along +x from the hut's front corner."""
    W, z0, z1, out = 1.0, .16, 2.42, []
    out += [beam((-1.1, s * .75, .07), (1.1, s * .75, .07), .12, .14, 'timber', None, .01, 2) for s in (-1, 1)] + [blk((2.0, 2.0, .05), (0, 0, z0 - .01), 'timber', .006)]
    out += [beam((sx * .96, sy * .96, z0), (sx * .96, sy * .96, z1), .08, .08, 'paint', None, .008, 3) for sx in (-1, 1) for sy in (-1, 1)]
    sill, head = 1.08, 2.0
    def side(m, door=False):
        o = [blk((1.86, .05, z1 - head), (0, 0, (z1 + head) / 2), 'paint', 0, cuts=1, m=m)]
        a = .0 if door else -.93
        w = .93 - a
        o += [blk((w, .05, sill - z0), (a + w / 2, 0, (sill + z0) / 2), 'paint', 0, cuts=2, m=m), beam((a, -.02, sill), (.93, -.02, sill), .1, .04, 'timber', None, .005, m=m)]
        o.append(beam((0, 0, sill), (0, 0, head), .05, .05, 'paint', None, .005, m=m))
        o += [beam((a, 0, head), (.93, 0, head), .06, .04, 'paint', None, .004, m=m)]
        return o
    glass = lambda m, x: [quad(.9, head - sill - .02, m @ T(x, -.003 * s, (sill + head) / 2) @ turned(x=90 * s), 'glass') for s in (1, -1)]
    f, b, l, r = T(0, -.96, 0), T(0, .96, 0) @ turned(z=180), T(-.96, 0, 0) @ turned(z=-90), T(.96, 0, 0) @ turned(z=90)
    out += side(f, True) + side(b) + side(l) + side(r)
    out += glass(f, .47) + glass(b, .47) + glass(b, -.47) + glass(l, .47) + glass(l, -.47) + glass(r, .47)       # r's other pane is gone, but for two corners
    if not FAR: out += [hk.mesh([r @ V(p) for p in t], [(0, 1, 2)], 'glass') for t in (((-.92, 0, sill + .02), (-.6, 0, sill + .02), (-.92, 0, sill + .35)), ((-.03, 0, sill + .02), (-.03, 0, sill + .2), (-.22, 0, sill + .02)), ((-.92, 0, sill + .02), (-.92, 0, sill + .35), (-.6, 0, sill + .02)), ((-.03, 0, sill + .02), (-.22, 0, sill + .02), (-.03, 0, sill + .2)))]
    d = T(-.92, -.98, 0) @ turned(z=-38)
    out += [blk((.88, .045, 1.82), (.44, 0, z0 + .95), 'paint2', .008, cuts=3, m=d), blk((.05, .11, .03), (.8, 0, 1.12), 'zinc', .006, m=d), blk((.3, .06, .3), (.44, 0, 1.68), 'steel', .006, m=d)] + [pipe([(0, -.03, z), (0, -.03, z + .1)], .014, 'steel', 6, m=d) for z in (.4, 1.75)]
    # the roof: ribbed sheet with a fall to the back
    out += cloth(lambda u, v: (2.4 * u - 1.2, 2.45 * v - 1.25, 2.60 - .147 * v + (0 if FAR else .011 * (-1) ** round(u * 24))), 24, 2, 'zinc', .01)
    out += [blk((2.3, 2.3, .07), (0, 0, 2.485), 'timber', .008, (-3.4, 0, 0))]
    # inside: a shelf, a stool pushed over; outside: a lamp
    out += [blk((1.8, .42, .035), (0, .7, .92), 'timber', .004), blk((.24, .16, .12), (-.5, .72, 1.0), 'steel', .01), lat([(.16, 0), (.16, .04), (0, .04)], 10, 'timber', T(.25, -.2, .36) @ turned(x=82))] + [pipe([(.25 + .1 * math.cos(a), -.2, .36 + .1 * math.sin(a)), (.25 + .17 * math.cos(a), .24, .36 + .17 * math.sin(a))], .012, 'steel', 5) for a in (.8, 2.4, 4, 5.5)]
    out += [blk((.2, .14, .12), (.45, -1.06, 2.25), 'steel', .01), quad(.15, .09, T(.45, -1.08, 2.188) @ turned(x=180), 'lampglass')]
    # the barrier: banded arm, weight behind the post, a fork at the far end
    px, py, h = 1.6, -1.0, 1.02
    out += [blk((.5, .5, .12), (px, py, .05), 'concrete', .015), blk((.2, .24, .92), (px, py, .57), 'paint', .015, cuts=2), pipe([(px, py - .18, h), (px, py + .18, h)], .03, 'steel', 8, True), blk((.42, .26, .3), (px - .62, py, h - .02), 'steel', .02)]
    x, k, tip = px - .45, 0, 6.0
    seg = 7
    for i in range(seg): 
        a, b = x + (tip - x) * i / seg, x + (tip - x) * (i + 1) / seg
        s = lambda q: h - .035 * ((q - px) / 4.4) ** 2 * (q > px)
        out.append(beam((a, py, s(a)), (b, py, s(b)), .05, .1, 'paint2' if i % 2 else 'canvas', None, .006, cap=i in (0, seg - 1)))
    out += [beam((5.8, py, 0), (5.8, py, .9), .07, .07, 'paint', None, .006, 2), blk((.4, .4, .08), (5.8, py, .03), 'concrete', .012)] + [beam((5.8, py + s * .055, .86), (5.8, py + s * .055, 1.05), .06, .015, 'steel', (1, 0, 0), 0) for s in (-1, 1)]
    return out


# ---- the tracking mirror ----------------------------------------------------------------------------------------------------------------------------

PIVOT = 6.0


def mirror_base():
    """The yoke turns about z on its block and holds the panel's axle, along x, 6 m up."""
    out = [hk.roughen(blk((3.8, 3.8, .95), (0, 0, .45), 'concrete', .05, cuts=3), .015, .8), lat([(1.15, .9), (1.15, 1.02, .02), (.95, 1.03), (.95, 1.2), (1.08, 1.21, .01), (1.08, 1.36, .02), (0, 1.38)], 22, 'steel')]
    if not FAR: out += [bolt(T(1.05 * math.cos(a), 1.05 * math.sin(a), 1.02), .04) for a in [TAU * k / 10 for k in range(10)]]
    out += [taper((0, 0, 1.36), (0, 0, 2.5), (1.35, 1.35), (.95, 1.05), c=.05, seg=3)]
    out += [beam((-1.95, 0, 2.72), (1.95, 0, 2.72), .8, .62, 'paint', None, .03, 6)]
    for s in (-1, 1):
        out += [taper((s * 1.68, 0, 2.9), (s * 1.68, 0, PIVOT - .1), (.78, .34), (.46, .28), up=(1, 0, 0), c=.03, seg=6), lat([(0, -.2), (.33, -.2, .02), (.33, .2, .02), (.2, .21), (.2, .27), (0, .275)], 16, 'steel', T(s * 1.68, 0, PIVOT) @ turned(y=90 * s))]
        out += [bolt(T(s * 1.885, .265 * math.cos(a), PIVOT + .265 * math.sin(a)) @ turned(y=90 * s), .026) for a in [TAU * k / 6 for k in range(6)]]
        out += [hk.mesh([(s * q, y, z) for y in (-.03, .03) for q, z in ((1.5, 3.02), (.75, 3.02), (1.5, 3.9))], [(0, 1, 2) if s < 0 else (2, 1, 0), (5, 4, 3) if s < 0 else (3, 4, 5), *[tuple(f if s < 0 else reversed(f)) for f in ((0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0))]], 'paint')]
    # the drives: a slewing motor low, a screw ram up to the panel's horn; boxes, cable, ladder
    out += [blk((.5, .4, .5), (0, -1.12, 1.3), 'steel', .02), lat([(.16, 0), (.16, .5), (.12, .56), (0, .56)], 14, 'paint2', T(0, -1.12, 1.55)), blk((.3, .3, .34), (0, .52, 2.95), 'steel', .02), pipe([(0, .52, 3.0), (0, .62, 4.2)], .085, 'paint2', 10, True), lat([(.11, 0), (.11, .42), (0, .42)], 12, 'paint2', T(0, .56, 3.05) @ turned(y=90)),
            blk((.62, .28, .85), (-.95, .82, 1.95), 'steel', .015), blk((.56, .015, .78), (-.95, .965, 1.95), 'steel', .004), beam((-.95, .6, 1.95), (-.4, .4, 1.95), .1, .1, 'steel', None, 0)]
    out += [pipe([(-.95, .82, 1.55), (-.9, .95, 1.3), (-.6, 1.3, 1.02), (-.8, 1.95, .8), (-.8, 2.0, .1), (-1.0, 2.4, .03), (-1.8, 3.0, .03)], .03, 'rubber', 7), pipe([(0, .55, 3.3), (-.3, .5, 3.1), (-.75, .75, 2.38)], .02, 'rubber', 6)]
    out += ladder((1.2, -1.98, .02), (1.2, -1.93, 1.3), .4, .3, 'zinc')
    out += [pipe([(q, w, .92), (q, w, 1.95)], .022, 'zinc', 6) for q, w in ((-1.75, -1.75), (0, -1.75), (.85, -1.75), (-1.75, 0), (-1.75, 1.75), (1.75, 1.75), (1.75, 0), (1.75, -1.75))]
    out += [pipe([(.85, -1.75, z), (-1.75, -1.75, z), (-1.75, 1.75, z)], .02, 'zinc', 6) for z in (1.45, 1.95)] + [pipe([(1.75, -1.75, z), (1.75, 1.75, z), (.6, 1.75, z)], .02, 'zinc', 6) for z in (1.45, 1.95)] + [pipe([(.6, 1.75, .92), (.6, 1.75, 1.95)], .022, 'zinc', 6)]
    return out


def mirror_face():
    """Origin at the axle. The mirrors face -y; the yoke's arms pass at |x| 1.5 to 1.85 behind the front chords."""
    X, Z, yf, out = 11.0, 9.0, -1.0, []
    w, h = X / 4, Z / 3
    for i in range(4):
        for j in range(3):
            m = T(-X / 2 + (i + .5) * w, yf + jit(.008), -Z / 2 + (j + .5) * h) @ turned(jit(.35), 0, jit(.35))   # each is set by hand, so none agrees with the next
            a, b, c = w / 2 - .025, h / 2 - .025, .02
            n = 1 if FAR else 2
            out.append(grid([[((-1 + 2 * p / n) * (a - c), -.022, (-1 + 2 * q / n) * (b - c)) for p in range(n + 1)] for q in range(n + 1)], 'mirror', m))
            ring = lambda e, y: [(-a + e, y, -b + e), (a - e, y, -b + e), (a - e, y, b - e), (-a + e, y, b - e)]
            out.append(grid([ring(.05, .022), ring(0, .022), ring(0, -.012), ring(c, -.022)] if not FAR else [ring(0, .02), ring(0, -.02), ring(c, -.022)], 'steel', m, wrap=True))
            out.append(quad(2 * a - .1, 2 * b - .1, m @ T(0, .022, 0) @ turned(x=-90), 'zinc'))

    y0, y1 = yf + .19, .42
    zs, xs = (-4.0, -2.05, 0, 2.05, 4.0), (-4.55, -2.4, -1.1, 1.1, 2.4, 4.55)
    out += [beam((-5.3, y0, z), (5.3, y0, z), .1, .1, 'paint', None, 0, 5) for z in (-3.55, -.95, .95, 3.55)] + [beam((-5.3, y0, z), (5.3, y0, z), .07, .07, 'paint', None, 0, 3) for z in (-2.05, 2.05)]
    for x in xs:   # upright trusses: front chord, a bowed back chord, webs
        deep = lambda z: y1 - (y1 - y0 - .28) * (abs(z) / 4.2) ** 1.4
        zz = [-4.2 + 8.4 * k / 8 for k in range(9)]
        out += [beam((x, y0 + .1, -4.25), (x, y0 + .1, 4.25), .08, .1, 'paint', (0, 1, 0), 0, 4), beam(0, 0, .08, .08, 'paint', (1, 0, 0), 0, path=[(x, deep(z), z) for z in (zz[::2] if FAR else zz)])]
        if FAR: continue
        for k in range(8):
            a, b = (y0 + .1, deep(zz[k + 1])) if k % 2 else (deep(zz[k]), y0 + .1)
            out.append(beam((x, a, zz[k]), (x, b, zz[k + 1]), .045, .045, 'paint', (1, 0, 0), 0, cap=False))
        out += [beam((x, y0 + .1, z), (x, deep(z), z), .045, .045, 'paint', None, 0, cap=False) for z in (zz[0], zz[-1])]
    # ties between the trusses, outside the arms' path and between them
    for a, b in ((-4.55, -2.4), (2.4, 4.55), (-1.1, 1.1)):
        out += [beam((a, .18, z), (b, .18, z), .06, .06, 'paint', None, 0) for z in (-2.1, 2.1)] + ([] if FAR else [beam((a, .18, -2.1), (b, y1, 0), .05, .05, 'paint', None, 0), beam((b, y1, 0), (a, .18, 2.1), .05, .05, 'paint', None, 0)])
    out += [pipe(run((-2.5, 0, 0), (2.5, 0, 0), 4), .15, 'paint', 14, True)] + [blk((.05, .9, .7), (x, -.2, 0), 'paint', .01) for x in (-2.4, -1.1, 1.1, 2.4)]
    # the horn the ram pushes, a cable and its box
    out += [blk((.06, .6, .16), (s * .1, .35, -1.75), 'paint', .01) for s in (-1, 1)] + [beam((-1.1, y0 + .1, -1.75), (1.1, y0 + .1, -1.75), .1, .1, 'paint', None, 0), blk((.35, .16, .45), (.75, .1, 1.1), 'steel', .012), pipe([(.75, .1, .9), (.9, .2, .3), (1.15, .3, .1)], .018, 'rubber', 5)]
    return out


# ---- all of it --------------------------------------------------------------------------------------------------------------------------------------

def drip(x, y, z, w=.1, l=.6, k=.8, d=(0, 0, -1)): return dict(at=(x, y, z), width=w, length=l, strength=k, dir=d)


def cabin_stains():
    rnd = random.Random(4); out = []
    for k in range(11): out += [drip(rnd.uniform(-2.9, 2.9), s * 1.2, 2.66, rnd.uniform(.08, .2), rnd.uniform(.8, 2.4), rnd.uniform(.6, 1)) for s in (-1, 1)]
    return out + [drip(x, s * 1.2, .8, .25, .75, .7) for x in (-2.9, 2.9) for s in (-1, 1)] + [drip(x, -1.2, 1.12, .07, .9) for x in (.35, 1.85)] + [drip(3.1, .35, 1.7, .3, 1.4)]


def gantry_stains():
    out = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            d = V((0, sy * 3, -14.6)).normalized()
            for z, l in ((6.3, 3.2), (11.3, 3.6), (16.2, 3.4)): out.append(drip(sx * 13, sy * (4.3 - 3 * (z - 1.8) / 14.6), z, .6, l, 1, tuple(d)))
            for z, l in ((9.2, 1.6), (13.6, 1.8)): out.append(drip(sx * 13.2, sy * (4.3 - 3 * (z - 1.8) / 14.6), z, .16, l, .9, tuple(d)))
            out += [drip(sx * 13, sy * y, 1.8, .22, .8, .7) for y in (5.0, 3.6, 1.8)] + [drip(sx * 13, sy * 4.3, .12, .9, 1.0, .7, (0, 1, 0)), drip(sx * 13, sy * 4.3, .12, .9, 1.0, .7, (0, -1, 0))]
        for k in range(1, 14): out += [drip(-15.4 + 2.2 * k, sx * 1.4, z, .16, .5, .55 + .4 * (k * 7 % 5) / 5) for z in (17.16, 19.18)]   # under the plates of the girder's outer faces
    return out


def rib_stains():
    out, rnd = [], random.Random(6)
    for sx in (-1, 1):
        for k in range(1, 10):
            x, z, nx, nz = rib_at(3.0 * k); d = rib_depth(3.0 * k)
            for sy in (-1, 1): out.append(drip(sx * (x + nx * d * rnd.uniform(.3, .8)), sy * 1.12, z + nz * d * .5, rnd.uniform(.18, .4), rnd.uniform(1.5, 4), rnd.uniform(.4, .9)))
        out += [drip(sx * (15 + 1.3 + q * 1.7), 0, .5, .9, .6, .6) for q in (-1, 1)]
    return out


# name: (maker, most triangles near and far, how slim a part may be and still be seen far off, stains, how far the occlusion looks)
PIECES = {
    'gantry': (gantry, 16000, 1450, .035, gantry_stains, 5), 'rib': (rib, 4000, 400, .1, rib_stains, 5), 'scaffold': (scaffold, 2000, 220, .025, None, 2), 'scaffold_end': (scaffold_end, 300, 40, .025, None, 2),
    'scaffold_ladder': (scaffold_ladder, 400, 60, .015, None, 2), 'scaffold_base': (scaffold_base, 200, 30, .02, None, 2), 'scaffold_top': (scaffold_top, 300, 60, .025, None, 2),
    'trench': (trench, 8000, 960, .03, None, 3), 'cabin': (cabin, 5000, 450, .05, cabin_stains, 3), 'mast': (mast, 5000, 400, .04, lambda: [drip(.2, s * .5, 1.3, .2, .8) for s in (-1, 1)], 3),
    'heap': (heap, 3000, 300, .1, None, 3), 'heap_small': (heap_small, 1000, 150, .05, None, 2), 'rock_a': (rock_a, 420, 60, .1, None, 3), 'rock_b': (rock_b, 420, 60, .1, None, 3), 'rock_c': (rock_c, 420, 50, .05, None, 2),
    'lamp': (lamp, 900, 100, .015, None, 1.5), 'tent': (tent, 4000, 450, .012, lambda: [drip(x, s * 2.25, .9, .5, 1.0, .5) for x in (-2.2, .4, 1.9) for s in (-1, 1)], 3), 'shade': (shade, 1200, 160, .012, None, 3),
    'drum': (drum, 2000, 220, .04, None, 2), 'generator': (generator, 3000, 280, .05, lambda: [drip(-.9, -.4, 1.66, .16, 1.5, 1), drip(-.9, -.58, 1.5, .14, 1.3, 1), drip(1.05, .2, 1.66, .3, .3), *[drip(x, s * .6, .65, .1, .5, .6) for x in (-1.2, .2, .6) for s in (-1, 1)]], 2),
    'crate': (crate, 700, 70, .02, None, 1.5), 'crate_open': (lambda: crate(True), 700, 90, .02, None, 1.5), 'barrel': (barrel, 540, 60, .02, lambda: [drip(.2, .15, .87, .1, .8, 1), drip(-.25, -.1, .6, .08, .5)], 1.5),
    'bucket': (bucket, 260, 40, .02, None, 1), 'barrow': (barrow, 900, 110, .02, None, 1.5), 'jerry': (jerry, 320, 40, .02, None, 1), 'sieve': (sieve, 900, 110, .03, None, 1.5), 'table': (table, 1900, 190, .03, None, 1.5),
    'conveyor': (conveyor, 2500, 280, .04, None, 2), 'cart': (cart, 2000, 190, .04, lambda: [drip(x, s * .6, 1.25, .1, .6, .7) for x in (-.5, 0, .45) for s in (-1, 1)], 2), 'rails': (rails, 900, 110, .03, None, 1.5),
    'duct': (duct, 1300, 140, .1, None, 2), 'duct_fan': (duct_fan, 1700, 170, .06, None, 2), 'props_row': (props_row, 1000, 130, .03, None, 2), 'fence': (fence, 1000, 100, .008, None, 1.5), 'cone': (cone, 170, 40, .02, None, 1),
    'duckboard': (duckboard, 420, 60, .02, None, 1), 'stake_line': (stake_line, 300, 50, .004, None, 1), 'watch': (watch, 2100, 260, .04, lambda: [drip(x, y, .75, .4, .6, .6) for x, y in ((-.9, -.98), (.9, -.98), (.98, .5), (-.98, .4), (0, .98))], 2.5),
    'mirror_base': (mirror_base, 3000, 280, .04, lambda: [drip(s * 1.7, 0, 5.7, .3, 2.0) for s in (-1, 1)] + [drip(x, y * 1.9, .9, .3, .8, .6) for x in (-.9, .2, 1.1) for y in (-1, 1)], 3), 'mirror_face': (mirror_face, 2500, 340, .05, None, 2)}


def seen_far(parts, thin, most):
    """Leave out what is too small to see from where the far one stands in, then the parts with the least surface until the count is met.
    Nothing is collapsed: a collapse turns thin boxes inside out."""
    size = [sorted((max(v.co[k] for v in p.data.vertices) - min(v.co[k] for v in p.data.vertices)) for k in range(3)) for p in parts]
    big = max(s[2] for s in size)
    keep = [p for p, s in zip(parts, size) if s[1] >= thin or s[2] > big * .3]
    long = {p: s[2] ** .5 if big > 20 else 1 for p, s in zip(parts, size)}             # in the big crane a long thin bar counts for more than a small box
    keep.sort(key=lambda p: -long[p] * sum(f.area for f in p.data.polygons))
    left = sum(map(hk.triangles, keep))
    while left > most and len(keep) > 1: left -= hk.triangles(keep.pop())
    return keep


def shade(ob, angle):
    """As hk.shade, but a round bar stays round however few its sides."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    rod, lim, soft_ = bm.faces.layers.bool.get(hk.NOWEAR), math.radians(angle), math.radians(125)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < (soft_ if all(f[rod] for f in e.link_faces) else lim)
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def few_surfaces(parts):
    """Far off, a surface that covers next to nothing goes over to the main one: one draw less for every copy."""
    area = {}
    for p in parts: k = p.data.materials[0].name; area[k] = area.get(k, 0) + sum(f.area for f in p.data.polygons)
    main, all_ = max(area, key=area.get), sum(area.values())
    for p in parts:
        k = p.data.materials[0].name
        if area[k] < .07 * all_ and k in ('steel', 'zinc', 'paint2', 'rubber'): p.data.materials[0] = hk.material(main)


def make(name):
    global FAR, RND
    fn, near_t, far_t, thin, stains, reach = PIECES[name]
    pair = []
    for FAR in (False, True):
        RND = random.Random(sum(map(ord, name)))
        parts = [p for p in fn() if p]
        if FAR: parts = seen_far(parts, thin, far_t)
        if FAR: few_surfaces(parts)
        ob = hk.join(name + ('_far' if FAR else ''), parts)
        if hk.triangles(ob) > (far_t if FAR else near_t): print(f'DIG {ob.name}: {hk.triangles(ob)} triangles, {far_t if FAR else near_t} asked')
        shade(ob, 47)                                                               # over 45: chamfers and eight-sided tubes stay smooth
        hk.bake_masks(ob, ground=name != 'mirror_face', stains=stains() if stains else (), reach=reach, rays=48 if FAR else 80)
        if name == 'gantry':   # old water and mud from the ground up: all of the sill, and up the legs until it gives out
            me = ob.data; paint = [m.name for m in me.materials].index('paint'); col = me.color_attributes[hk.MASKS].data
            for f in me.polygons:
                if f.material_index == paint:
                    for li in f.loop_indices:
                        c, z = col[li].color, me.vertices[me.loops[li].vertex_index].co.z
                        col[li].color = (c[0], c[1], max(c[2], .62 * max(0, 1 - z / 6.5)), 1)
        if name == 'trench':
            me = ob.data; co = [dark_beds(v.co) for v in me.vertices]; earth = [m.name for m in me.materials].index('earth')
            col = me.color_attributes[hk.MASKS].data
            for f in me.polygons:
                if f.material_index == earth and abs(f.normal.z) < .8:
                    for li in f.loop_indices:
                        c = col[li].color; col[li].color = (c[0], c[1], co[me.loops[li].vertex_index], 1)
        pair.append(ob)
    FAR = False
    return pair


def main():
    a = hk.args()
    only = a[a.index('-') + 1:] if '-' in a else list(PIECES)
    hk.reset()
    hk.export_glb([o for n in only for o in make(n)], os.path.join(a[0], 'dig.glb'))


if __name__ == '__main__': main()
