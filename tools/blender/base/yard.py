# tools/blender/base/yard.py: THE SMALL THINGS OF THE HIDDEN AIRFIELD: fence, guard post, lorry, tug, fuel trailer, fuel store, hut, mast, lights and stores.
#   blender -b --factory-startup -P tools/blender/base/yard.py -- app/home/world/assets/base [only these nodes ...]
# Writes yard.glb: every node and its `_far`; what the file carries is told in hubkit.py. -Y is a piece's front, z 0 its ground.
# One function makes both versions of a piece: with FAR set the helpers drop bevels, rows and sides, and `near` drops what is too small to be seen from there.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh, bpy
import numpy as np
import hubkit as hk
from mathutils import Matrix, Vector, noise

T, turned = Matrix.Translation, hk.turned
FAR = False
ROUND = 'round'   # face attribute: the side of a round bar
sin, cos, pi, tau = math.sin, math.cos, math.pi, math.tau


# ---- helpers ------------------------------------------------------------------------------------------------------------------------------------------

def box(x, y, z, sx, sy, sz, mat, bev=0, cuts=0, rot=None):
    """A box by its centre and size. Slats and brackets go without a bevel: it would cost more than the rest of them."""
    if sorted((sx, sy, sz))[1] < .25: bev = 0
    m = T((x, y, z))
    if rot: m = m @ turned(*rot)
    if FAR: bev = cuts = 0
    if not (bev and cuts): return hk.box((sx, sy, sz), bev, mat, m, 1, cuts)
    ob = hk.bevel(hk.box((sx, sy, sz), 0, mat, None, 1, cuts), bev, 1)   # rows first, then the bevel along them
    hk.uv_box(ob); ob.data.transform(m)
    return ob


def tube(path, r, sides=6, mat='steel', cap=True, matrix=None, closed=False):
    if FAR: sides = 3 if r < .06 else max(4, sides // 2)
    return rod(path, r, sides, mat, cap=cap and not FAR, matrix=matrix, closed=closed)


def rod(path, r, sides=6, mat='steel', cap=True, matrix=None, closed=False):
    """A round bar whose sides are told to shade as one: three or four of them pass for round, at half the vertices."""
    ob = hk.tube(path, r, sides, mat, cap=cap, matrix=matrix, closed=closed)
    return rounded(ob, cap and not closed)


def rounded(ob, capped):
    """Mark the sides of a bar, not its two caps, as one round face."""
    n = len(ob.data.polygons)
    ob.data.attributes.new(ROUND, 'BOOLEAN', 'FACE').data.foreach_set('value', [i < n - 2 * capped for i in range(n)])
    return ob


def shade(ob, angle=42):
    """hubkit's shade, with the sides of a rod smooth whatever their angle."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    lay = bm.faces.layers.bool.get(ROUND)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and (e.calc_face_angle(0) < math.radians(angle) or bool(lay) and all(f[lay] for f in e.link_faces))
    bm.to_mesh(me); bm.free()
    if lay: me.attributes.remove(me.attributes[ROUND])
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def bar(p, q, w, h, mat='painted', cap=True, up=None):
    """A flat or square bar from p to q: w across, h upward."""
    a, b = w / 2, h / 2
    pts = p if q is None else [p, q]
    ob = hk.sweep(pts, [(-a, -b), (a, -b), (a, b), (-a, b)], mat, cap=cap, up=up)
    return rounded(ob, cap) if max(w, h) < .056 else ob


def lathe(prof, sides, mat, matrix=None, nowear=False, **kw):
    if FAR: prof, sides, kw = [p[:2] for p in prof], max(5, sides // 2), {}
    return hk.lathe(prof, sides, mat, matrix, nowear=nowear, **kw)


def shell(verts, faces, mat, matrix=None, closed=True, drop=0):
    """An object of raw faces, turned outward when it is closed; `drop` then leaves out that many of the first faces, which nobody sees."""
    if closed:
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in verts]
        for f in faces: bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.verts.index_update()
        faces = [tuple(v.index for v in f.verts) for f in bm.faces][drop:]
        bm.free()
    return hk.mesh(verts, faces, mat, None, matrix)


def loft(rings, mat, bev=0, matrix=None, caps=True):
    """A closed skin over rings of equal length."""
    n, m = len(rings[0]), len(rings)
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    faces = [tuple(range(n)), tuple((m - 1) * n + i for i in range(n))] + faces
    ob = shell([p for r in rings for p in r], faces, mat, matrix, drop=0 if caps else 2)
    if bev and not FAR:
        hk.bevel(ob, bev, 1); hk.uv_box(ob)
    return ob


def prism(profile, lo, hi, mat, bev=0):
    """A (y, z) outline carried across x."""
    return loft([[(x, *p) for p in profile] for x in (lo, hi)], mat, bev)


def frustum(a, b, mat, bev=0):
    """From one level rectangle to another, each (x0, x1, y0, y1, z)."""
    return loft([[(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)] for x0, x1, y0, y1, z in (a, b)], mat, bev)


def sheet(rows, mat, flip=False):
    """An open skin over rows of points."""
    n = len(rows[0])
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n - 1)]
    return shell([p for r in rows for p in r], [f[::-1] for f in faces] if flip else faces, mat, closed=False)


def near(make):
    """Parts only the near version has."""
    return [] if FAR else make()


def moved(parts, matrix):
    for p in parts: p.data.transform(matrix)
    return parts


def wheel(x, y, r, w, side, rim='painted', lugs=18):
    """A tyre standing on the ground a little flat, and its rim. `side` is +1 or -1: the way the hub looks along x."""
    m = T((x, y, r - .018)) @ turned(y=90 * side)
    c, h = r * .56, w / 2
    if FAR: return [lathe([(0, -h * .8), (r, -h), (r, h), (0, h * .8)], 16, 'rubber', m)]
    tyre = [lathe([(0, -h * .5), (c, -h * .9), (r * .88, -h * 1.06), (r, -h * .66), (r, h * .66), (r * .88, h * 1.06), (c, h * .84)], 20 if lugs else 18, 'rubber', m)]
    for k in range(lugs):
        s = 1 if k % 2 else -1
        a = tau * k / lugs
        if (m @ turned(z=math.degrees(a)) @ Vector((r, 0, 0))).z < .05: continue
        u, v, q, b = r * .022, tau * r / lugs * .27, w * .25, r * .12
        lug = [(-b, -v, -q), (-b, v, -q), (-b, v, q), (-b, -v, q), (u, -v, -q), (u, v, -q), (u, v, q), (u, -v, q)]
        tyre.append(shell(lug, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'rubber', m @ turned(z=math.degrees(a)) @ T((r * .999, 0, s * w * .235)) @ turned(x=s * 13), drop=1))
    for o in tyre:
        for v in o.data.vertices:
            if v.co.z < .03: v.co.x += (v.co.x - x) * .1; v.co.z = max(v.co.z, 0)
    hub = [lathe([(c * 1.1, h * .82), (c * .9, h * .9), (c * .82, h * .3), (c * .42, h * .42), (c * .36, h * 1.02), (0, h * 1.04)], 12, rim, m)]
    return tyre + hub


def arch(x, y, z, r, w, thick, mat, a0=0, a1=180, n=8):
    """A mudguard: a curved strip over a wheel, `w` along x."""
    if FAR: n = 4
    pts = [(x, y + r * cos(math.radians(a0 + (a1 - a0) * k / n)), z + r * sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    return hk.sweep(pts, [(-thick / 2, -w / 2), (thick / 2, -w / 2), (thick / 2, w / 2), (-thick / 2, w / 2)], mat, up=(1, 0, 0))


def drum(m=None, mat='painted', sides=16):
    prof = [(.29, 0), (.29, .28), (.304, .3), (.29, .32), (.29, .57), (.304, .59), (.29, .61), (.29, .88), (.272, .88), (.27, .86), (0, .862)]
    if FAR: prof = [(.29, 0), (.29, .88), (0, .87)]
    d = lathe(prof, sides, mat)
    if not FAR:
        hk.roughen(d, .012, .3)
        d.data.materials[0] = hk.material(mat)
    out = [d] + near(lambda: [hk.lathe([(.035, .86), (.035, .885), (0, .885)], 6, 'steel', T((.17, .05, 0)))])
    return moved(out, m) if m else out


def drape(w, d, h, seed, mat='canvas', n=28, flare=.12, lump=.08, foot=.0):
    """A cover thrown over a load of w x d x h: flat and lumpy on top, folded and flaring at its skirt."""
    if FAR: n = 8
    rows, e = [], .32
    off = Vector((seed * 7.3, seed * 3.1, 0))
    levels = [(0, 1), (.55, 1.0), (.93, .985), (1, .93), (1, .62), (1, .3), (1, 0)] if not FAR else [(0, 1), (.95, 1), (1, 0)]
    for s, t in levels:
        row = []
        for k in range(n):
            a = tau * k / n + pi / 4
            c, q = cos(a), sin(a)
            p = Vector((math.copysign(abs(c) ** e, c) * w / 2 * s, math.copysign(abs(q) ** e, q) * d / 2 * s, 0))
            down = 1 - t
            fold = 1 + (flare * (.5 + .5 * sin(k * 2.4 + seed)) * down + .02) * (s >= 1) * .8
            p.x *= fold; p.y *= fold
            p.z = foot + (h - foot) * t + (noise.noise(p * 1.6 + off) * lump * t if s < 1 or t > .9 else (.018 * sin(k * 1.9 + seed) if t == 0 else 0))
            row.append(tuple(p))
        rows.append(row)
    v = [(0, 0, h + .03)] + [p for r in rows[1:] for p in r]
    f = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    for j in range(len(rows) - 2):
        f += [(1 + j * n + k, 1 + (j + 1) * n + k, 1 + (j + 1) * n + (k + 1) % n, 1 + j * n + (k + 1) % n) for k in range(n)]
    return shell(v, f, mat, closed=False)


def run(x, y, z, w, l, k=1, d=None):
    s = dict(at=(x, y, z), width=w, length=l, strength=k)
    if d: s['dir'] = d
    return s


# ---- the pieces: each returns its parts, its stains and the reach of its occlusion --------------------------------------------------------------------

def fence():
    out, H = [], 2.55
    for x in (-3, 0):
        out.append(tube([(x, 0, -.1), (x, 0, H + .04)], .038, 8, 'painted', cap=False))
        out.append(bar((x, .01, H - .02), (x, -.4, 3.0), .035, .05))
        out += near(lambda: [hk.lathe([(.05, H + .0), (.05, H + .04), (0, H + .07)], 6, 'painted', T((x, 0, 0))),
                             hk.lathe([(.19, -.05), (.17, .03), (.04, .06)], 7, 'concrete', T((x, 0, 0)))])
    out += [tube([(-3, 0, z), (3, 0, z)], .024, 5, 'painted', cap=False) for z in ((.12, H - .05) if not FAR else (H - .05,))]
    # the panel hangs a hand in front of the posts and bellies where it was leaned on
    nx, nz = (8, 4) if not FAR else (1, 1)
    rows = [[(-3 + 6 * i / nx, -.045 - (0 if FAR else .035 * abs(sin(i * 2.1)) * sin(pi * min(1, j / nz + .12))), .05 + (H - .07) * j / nz) for i in range(nx + 1)] for j in range(nz + 1)]
    out.append(sheet(rows, 'mesh'))
    for k in range(3 if not FAR else 2):
        t = .3 + .33 * k if not FAR else .35 + .6 * k
        y, z = -.4 * t, H - .02 + .47 * t
        wire = lambda x: (x, y, z - .035 * (1 - (2 * ((x / 3) % 1) - 1) ** 2))
        out.append(rod([wire(-3 + 1.5 * i) for i in range(5)] if not FAR else [(-3, y, z), (3, y, z)], .006 if not FAR else .009, 3, 'painted', cap=False))
        out += near(lambda: [rod([(0, 0, -.03), (0, 0, .03)], .006, 3, 'painted', cap=False, matrix=T(wire(-2.8 + .8 * i + .2 * k)) @ turned(x=40 + 60 * (i % 3), z=25)) for i in range(4)])
    return out, [run(x, -.04, H, .1, 1.2, .5) for x in (-3, 0)], 1.5


def block_body(m, seed, L=2, D=.8, H=.9, step=2):
    """A cast road block: tapered, chipped, two lifting eyes, two slots for a fork."""
    r = random.Random(seed)
    ring = lambda k, z: [(-L / 2 * k, -D / 2 * k, z), (-L / 6 * k, -D / 2 * k, z), (L / 6 * k, -D / 2 * k, z), (L / 2 * k, -D / 2 * k, z), (L / 2 * k, D / 2 * k, z), (L / 6 * k, D / 2 * k, z), (-L / 6 * k, D / 2 * k, z), (-L / 2 * k, D / 2 * k, z)]
    if FAR: ring = lambda k, z: [(-L / 2 * k, -D / 2 * k, z), (L / 2 * k, -D / 2 * k, z), (L / 2 * k, D / 2 * k, z), (-L / 2 * k, D / 2 * k, z)]
    lv = [(.99, 0), (1, H * .1), (.965, H * .5), (.93, H - .045), (.88, H)] if not FAR else [(1, 0), (.91, H)]
    ob = loft([ring(k, z) for k, z in lv], 'concrete')
    if not FAR:
        hk.roughen(ob, .02, .35)
        v = ob.data.vertices[len(ob.data.vertices) - 1 - r.randrange(8)]
        v.co -= Vector((v.co.x * .05, v.co.y * .12, .07))   # a corner knocked off
        hk.uv_box(ob)
    out = [ob] + near(lambda: [tube([(x, -.05, H - .02), (x, -.03, H + .07), (x, .03, H + .07), (x, .05, H - .02)], .011, 3, cap=False) for x in (-L * .28, L * .28)])
    return moved(out, m)


def block():
    return block_body(Matrix(), 3), [run(.56, -.38, .88, .1, .6, .9), run(-.56, -.38, .88, .08, .45, .7)], 1.5


def lampstrip(x, y, z, L, W=.3):
    """A long lamp under a slab, its face down."""
    return [box(x, y, z - .05, L, W, .1, 'painted'), box(x, y, z - .104, L - .07, W - .08, .012, 'lamp')]


def barrier(x, y, side, lift, L=4.55):
    """A lifting arm on a pedestal at (x, y), reaching toward `side`, raised by `lift` degrees."""
    piv = 1.0
    out = [box(x, y + .05, .08, .8, .52, .24, 'concrete', .03), box(x, y, .66, .34, .42, .92, 'painted', .025), box(x, y, 1.15, .4, .48, .06, 'painted', .015)]
    m = T((x, y - .31, piv)) @ turned(z=0 if side > 0 else 180) @ turned(y=-lift)
    y0 = 0
    arm, n = [], 7
    for k in range(n if not FAR else 1):
        a, b = .1 + (L - .1) * k / n, .1 + (L - .1) * (k + 1) / n
        if FAR: b = L
        ha, hb = .15 - .07 * a / L, .15 - .07 * b / L
        arm.append(loft([[(q, y0 - .035, -h / 2), (q, y0 + .035, -h / 2), (q, y0 + .035, h / 2), (q, y0 - .035, h / 2)] for q, h in ((a, ha), (b, hb))], 'white' if k % 2 == 0 else 'painted', caps=FAR))
    arm += [box(-.25, y0, 0, .8, .06, .12, 'steel', .008), box(-.72, y0, -.02, .42, .22, .46, 'concrete', .025)]
    arm += near(lambda: [hk.lathe([(0, -.09), (.11, -.09), (.11, .09, .01), (0, .1)], 12, 'steel', turned(x=90)), box(-.72, y0, -.02, .1, .24, .48, 'steel', .006), box(L + .02, y0, 0, .03, .09, .12, 'rubber')])
    # the skirt of thin rods under the arm; it folds against the arm when that is up
    if lift < 45: arm += near(lambda: [tube([(q, y0, -.05), (q + .02, y0, -.6)], .011, 3, 'painted', cap=False) for q in [.75 + .42 * k for k in range(9)]] + [bar((.7, y0, -.6), (4.2, y0, -.6), .02, .035)])
    return out + moved(arm, m)


def gatehouse():
    out, rnd = [], random.Random(5)
    # x 0 is the middle of the road, clear from -4.5 to 4.5. The roof is one folded slab: low over the booth, up a slope, level over the road at 6 m
    low, high = 3.2, 6.02
    path = [Vector((-12.35, 0, low)), Vector((-6.12, 0, low)), Vector((-4.66, 0, high)), Vector((5.95, 0, high))]
    fine = [path[0]]
    for q in path[1:]:
        n = 1 if FAR else max(1, round((q - fine[-1]).length / .82)); p = fine[-1]
        fine += [p.lerp(q, k / n) for k in range(1, n + 1)]
    t, e, d = .5, .24, 3.1                 # thickness in the middle, how far the underside rises to the edge, half the depth
    if FAR: sec = [(0, -2.1), (0, 2.1), (-e, d), (-t, d), (-t, -d), (-e, -d)]
    else: sec = [(0, -2.1), (0, -1.05), (0, 0), (0, 1.05), (0, 2.1), (-e, d - .03), (-e - .03, d), (-t + .03, d), (-t, d - .03), (-t, 1.2), (-t, -1.2), (-t, .03 - d), (-t + .03, -d), (-e - .03, -d), (-e, .03 - d)]
    slab = hk.sweep(fine, sec, 'concrete', up=(0, 1, 0))
    out.append(hk.roughen(slab, .009, 1.1))
    # the fin at the far side, a blade that widens as it goes up
    lv = 9 if not FAR else 1
    rings = []
    for k in range(lv + 1):
        z = high * k / lv + (.03 if k == lv else 0)
        w, th, c = .62 + 1.75 * (k / lv) ** 1.15, .2 + .05 * k / lv, .035
        x = 5.2
        r = [(x - th, -w + c), (x - th + c, -w), (x + th - c, -w), (x + th, -w + c), (x + th, 0), (x + th, w - c), (x + th - c, w), (x - th + c, w), (x - th, w - c), (x - th, 0)]
        if FAR: r = [r[0], r[3], r[5], r[8]]
        rings.append([(*p, z) for p in r])
    out.append(hk.roughen(loft(rings, 'concrete'), .008, .9))
    # islands
    out.append(box(-8.45, 0, .07, 7.7, 5.0, .18, 'concrete', .04, 7))
    out.append(box(5.25, 0, .07, 1.25, 3.4, .18, 'concrete', .04, 3))

    # the booth: a solid bay with the door, then glass that leans out on three sides over a low wall
    x0, xs, x1, hy, sill = -11.5, -9.95, -6.62, 1.6, 1.12
    out.append(box((x0 + xs) / 2, 0, 1.68, xs - x0, hy * 2, 3.08, 'concrete', .025, 6))
    out.append(box((xs + x1) / 2 - .05, 0, .6, x1 - xs + .1, hy * 2 - .03, .95, 'concrete', .025, 7))
    out.append(box((xs + x1) / 2 + .03, 0, sill - .02, x1 - xs + .14, hy * 2 + .16, .08, 'concrete', .015, 5))
    lean = .33
    out.append(frustum((xs - .1, x1 - .06, -hy + .06, hy - .06, sill), (xs - .1, x1 - .06 + lean, -hy + .06 - lean, hy - .06 + lean, low + .01), 'glass'))
    def rake(x, y, w=.07, h=.09):   # a mullion up the leaning glass; x or y at the sill
        dx = lean if x > x1 - .2 else 0
        dy = lean * (1 if y > hy - .2 else -1 if y < .2 - hy else 0)
        return bar((x, y, sill), (x + dx, y + dy, low + .02), w, h, up=(0, 1, 0) if dx and not dy else None)
    g = (x1 - .05, hy - .05)
    for s in (-1, 1): out.append(rake(g[0], s * g[1], .1, .1))
    if not FAR:
        for x in (xs + .04, xs + 1.13, xs + 2.2):
            for s in (-1, 1): out.append(rake(x, s * g[1]))
        out += [rake(g[0], y) for y in (-.52, .52)]
        for h in (.06, 1.0):   # rails along the glass, low and high
            k = lean * (h * 2.0) / (low - sill)
            zz = sill + h * 2.0
            a, b, c = xs - .06, g[0] + k, g[1] + k
            out += [bar((a, s * c, zz), (b, s * c, zz), .07, .07, cap=False) for s in (-1, 1)] + [bar((b, -c, zz), (b, c, zz), .07, .07, cap=False)]
    # the door, its frame, step, a lamp over it
    dx = -10.75
    out.append(box(dx, -hy - .012, 1.23, .92, .05, 2.08, 'painted', .008, 4))
    def door():
        o = [box(dx + s * .5, -hy - .03, 1.24, .07, .1, 2.18, 'steel', .008) for s in (-1, 1)] + [box(dx, -hy - .03, 2.32, 1.07, .1, .07, 'steel', .008)]
        o += [box(dx, -hy - .036, 1.72, .46, .02, .5, 'rubber'), box(dx, -hy - .048, 1.72, .4, .01, .44, 'glass'), box(dx, -hy - .04, .36, .84, .012, .24, 'steel', .003)]
        o += [tube([(dx + .36, -hy - .03, 1.12), (dx + .36, -hy - .1, 1.12), (dx + .24, -hy - .1, 1.12)], .013, 5, 'steel')]
        o += [box(dx, -hy - .42, .19, 1.3, .75, .1, 'concrete', .02), box(dx, -hy - .1, 2.62, .5, .2, .12, 'painted', .015), box(dx, -hy - .1, 2.555, .42, .13, .012, 'lamp')]
        return o
    out += near(door)
    # the air unit on two brackets at the blind end, its pipe, and boxes with their conduit
    ax = x0 - .3
    out.append(box(ax, .35, 1.55, .5, .95, .72, 'white', .03))
    def unit():
        o = [hk.hollow(hk.lathe([(.28, 0), (.28, .012), (0, .012)], 16, 'steel', T((ax - .25, .2, 1.55)) @ turned(y=-90), nowear=True), .7)]
        o += [bar((ax - .272, -.08, 1.55 + .11 * k), (ax - .272, .48, 1.55 + .11 * k), .02, .012, cap=False) for k in range(-2, 3)]
        o += [bar((x0, .35 + s * .3, 1.17), (ax - .25, .35 + s * .3, 1.17), .04, .05, 'steel') for s in (-1, 1)] + [bar((x0, .35 + s * .3, .85), (ax - .2, .35 + s * .3, 1.15), .03, .04, 'steel') for s in (-1, 1)]
        o.append(tube([(ax + .05, .8, 1.5), (ax + .05, 1.0, 1.5), (ax + .2, 1.0, 1.5), (ax + .2, 1.0, 3.2)], .028, 5, 'painted'))
        o += [box(x0 - .09, -.75, 1.5, .2, .5, .7, 'painted', .015), tube([(x0 - .06, -.75, 1.85), (x0 - .06, -.75, 3.2)], .022, 5, 'painted'), tube([(x0 - .06, -.6, .1), (x0 - .06, -.6, 1.16)], .022, 5, 'painted')]
        return o
    out += near(unit)
    # the bench in the shade of the slope
    out += [box(-5.75, y, .3, .4, .16, .36, 'concrete', .02) for y in (-1.0, .9)]
    out += near(lambda: [box(-5.75 + .16 * k, -.05 + rnd.uniform(-.03, .03), .505, .14, 2.5, .055, 'timber', .008) for k in (-1, 0, 1)]) or [box(-5.75, 0, .5, .46, 2.5, .06, 'timber')]
    # lamps under the canopy, and one in the low roof over the way in
    for x in (-2.6, 2.6):
        for y in (-1.15, 1.15): out += lampstrip(x, y, high, 1.9)
    out += near(lambda: lampstrip(-8.3, -2.35, low + .06, 1.6, .22) + [tube([(-3.5, y, high - .03), (3.6, y, high - .03)], .02, 4, 'painted', cap=False) for y in (-1.15, 1.15)])
    # cells on the low roof, tilted to the sun
    for k in range(3):
        m = T((-11.2 + 1.75 * k, .2, low + t + .42)) @ turned(x=18 + (1.2 if k == 1 else 0))
        out.append(hk.box((1.66, 2.7, .05), 0 if FAR else .008, 'solar', m))
        out += near(lambda: [bar((-11.2 + 1.75 * k + s * .6, 1.3, low + t), (-11.2 + 1.75 * k + s * .6, 1.3, low + t + .66), .05, .05, 'painted') for s in (-1, 1)] + [bar((-11.2 + 1.75 * k + s * .6, -1.0, low + t - .02), (-11.2 + 1.75 * k + s * .6, -1.0, low + t + .015), .05, .05, 'painted') for s in (-1, 1)])
    # a spout off the low roof, whips on it
    out += near(lambda: [hk.sweep([(-12.2, -2.4, low + .3), (-12.72, -2.4, low + .26)], [(-.09, .05), (-.08, .05), (-.08, -.04), (.08, -.04), (.08, .05), (.09, .05), (.09, -.055), (-.09, -.055)][::-1], 'steel'),
                         tube([(-6.7, 2.3, low + t), (-6.7, 2.3, low + t + 3.4)], .014, 4, 'painted'), tube([(-7.3, 2.5, low + t), (-7.32, 2.5, low + t + 2.5)], .012, 4, 'painted'), box(-6.7, 2.3, low + t + .1, .14, .14, .24, 'steel', .01)])
    # the barriers: the near one down, the far one up
    out += barrier(-4.98, -4.1, 1, 0) + barrier(5.0, -4.1, -1, 78, 4.4)
    out += [box(-.18, -4.41, .43, .09, .1, .9, 'steel', .008)] + near(lambda: [box(-.18, -4.41, .02, .3, .3, .05, 'steel', .008), box(-.18, -4.47, .96, .09, .02, .2, 'steel'), box(-.18, -4.35, .96, .09, .02, .2, 'steel')])
    # a talking post, bollards at the corners of the islands
    out += near(lambda: [tube([(-4.95, -2.1, .15), (-4.95, -2.1, 1.12), (-4.86, -2.25, 1.2)], .035, 7, 'painted'), box(-4.86, -2.3, 1.22, .2, .1, .28, 'painted', .015, rot=(0, 0, 12)), box(-4.86, -2.352, 1.25, .13, .012, .12, 'steel', rot=(0, 0, 12))])
    for x, y, a in ((-4.9, -2.75, 2), (-4.9, 2.75, -1), (4.85, -2.0, 0), (4.85, 2.0, 5)):
        m = T((x, y, 0)) @ turned(x=a * .6, y=a)
        out.append(lathe([(.085, 0), (.085, .62), (.085, .8), (.085, .92, .03), (0, .95)] if not FAR else [(.085, 0), (.085, .95), (0, .95)], 10, 'painted', m, segments=1))
        out += near(lambda: [hk.lathe([(.089, .62), (.089, .8)], 10, 'white', m)])
    # the row of blocks that keeps a lorry off the booth
    for k in range(5): out += block_body(T((-6.6 - 1.62 * k, -4.45 + rnd.uniform(-.08, .08), 0)) @ turned(z=rnd.uniform(-5, 5), x=rnd.uniform(-1, 1)), 20 + k, 1.15, .7, .78)
    st = [run(-12.4, -2.4, low + .3, .25, .6), run(x0 - .02, .2, 1.2, .2, 1.1), run(x0 - .02, .65, 1.2, .14, 1.0, .8), run(dx - .45, -hy, 1.0, .16, .9, .6)]
    st += [run(x, s * 3.08, high + t, .5, .6, k) for x, s, k in ((-3.4, -1, .8), (-1.2, -1, .5), (1.7, -1, .9), (4.4, -1, .6), (-2, 1, .8), (2.9, 1, .7))] + [run(x, -3.08, low + t, .5, .6, k) for x, k in ((-11, .7), (-8.6, .9), (-7, .5))]
    st += [run(5.2 + s * .2, y, high, .3, 4.2, k) for s in (-1, 1) for y, k in ((-1.5, .7), (.7, .55), (1.8, .8))] + [run(-6.0, y, high - .1, .3, 3, .6, (-.45, 0, -.9)) for y in (-2, .4, 1.9)]
    return out, st, 4.5


def truck():
    out = []
    W, fy, ry, r = 1.14, -2.3, 1.95, .55
    for s in (-1, 1): out += wheel(s * .97, fy, r, .34, s) + wheel(s * .97, ry, r, .34, s)
    # chassis, axles, engine
    out += [box(s * .42, .3, .86, .1, 6.3, .2, 'steel') for s in (-1, 1)]
    out += near(lambda: [tube([(-.85, y, r), (.85, y, r)], .07, 6, 'steel', cap=False) for y in (fy, ry)] + [box(0, fy, .78, .8, 1.2, .42, 'steel'), hk.lathe([(0, -.2), (.2, -.1), (.2, .1), (0, .2)], 8, 'steel', T((0, ry, r)))]
        + [bar((s * .55, ry - .7, .8), (s * .55, ry + .7, .8), .08, .07, 'steel') for s in (-1, 1)])
    # the cab below the belt, with the wheel's arch through it
    ar, n = .7, 8 if not FAR else 3
    a0 = math.asin(.16 / ar)
    prof = [(-3.40, .72)] + [(fy - ar * cos(a0 + (pi - 2 * a0) * k / n), .56 + ar * sin(a0 + (pi - 2 * a0) * k / n)) for k in range(n + 1)] + [(-1.3, .72), (-1.3, 1.72), (-3.36, 1.72), (-3.44, 1.36)]
    out.append(prism(prof, -W, W, 'painted', .025))
    for s in (-1, 1):
        out += near(lambda: [hk.sweep([(s * (W + .02), fy - (ar + .02) * cos(a0 + (pi - 2 * a0) * k / 8), .56 + (ar + .02) * sin(a0 + (pi - 2 * a0) * k / 8)) for k in range(9)], [(-.03, -.035), (.03, -.035), (.02, .035), (-.02, .035)], 'rubber', up=(s, 0, 0))])
    # glass inside a frame of pillars, under a roof with an edge
    out.append(frustum((-W + .07, W - .07, -3.27, -1.4, 1.7), (-W + .13, W - .13, -2.98, -1.4, 2.72), 'glass'))
    A, Bt = (W - .05, -3.3, 1.7), (W - .105, -2.99, 2.72)
    for s in (-1, 1):
        out.append(bar((s * A[0], A[1], A[2]), (s * Bt[0], Bt[1], Bt[2]), .1, .1))
        out.append(loft([[(s * (W - .11), y, 1.7) for y in (-1.78, -1.3)] + [(s * W, y, 1.7) for y in (-1.3, -1.78)], [(s * (W - .17), y, 2.72) for y in (-1.78, -1.3)] + [(s * (W - .06), y, 2.72) for y in (-1.3, -1.78)]], 'painted', .015))
        out += near(lambda: [bar((s * (W - .055), -3.3, 1.735), (s * (W - .055), -1.7, 1.735), .09, .06), bar((s * (W - .05), -2.88, 1.75), (s * (W - .105), -2.8, 2.7), .035, .04, 'rubber', cap=False)])
    out.append(box(0, -1.35, 2.2, 2 * W - .24, .1, 1.05, 'painted', .01))
    out.append(loft([[(-W + .02, y, 2.7), (W - .02, y, 2.7), (W - .02, y, 2.77), (W - .16, y, 2.86), (-W + .16, y, 2.86), (-W + .02, y, 2.77)] for y in (-3.12, -1.28)], 'painted', .02))
    def cab():
        o = [bar((0, -3.33, 1.7), (0, -3.02, 2.72), .06, .05), bar((-W + .04, -3.32, 1.735), (W - .04, -3.32, 1.735), .08, .07)]
        for s in (-1, 1):
            # the door stands a little proud, so its edge draws a line; its handle, hinges, step, mirror
            o += [box(s * (W + .006), -2.36, 1.51, .03, 1.24, .38, 'painted', .01), tube([(s * (W + .02), -1.98, 1.6), (s * (W + .06), -1.95, 1.6), (s * (W + .06), -1.83, 1.6), (s * (W + .02), -1.8, 1.6)], .011, 4, 'steel')]
            o += [box(s * (W + .03), -2.95, z, .04, .1, .05, 'steel') for z in (1.42, 1.62)]
            o += [box(s * (W - .1), -3.24, .46, .3, .3, .035, 'steel', .006), box(s * (W - .1), -1.46, .46, .3, .28, .035, 'steel', .006)] + [bar((s * (W - .1), y, .47), (s * (W - .1), y, .75), .2, .025, 'steel', cap=False) for y in (-3.36, -1.34)]
            o += [tube([(s * (W - .02), -3.2, 1.86), (s * (W + .2), -3.36, 1.95), (s * (W + .2), -3.36, 2.5), (s * (W - .08), -3.02, 2.58)], .012, 4, 'steel'), box(s * (W + .19), -3.38, 2.24, .2, .05, .42, 'rubber', .015, rot=(0, 0, s * 10)), box(s * (W + .186), -3.352, 2.24, .16, .01, .37, 'glass', rot=(0, 0, s * 10))]
            # lamps in their rims, turn lamps, wipers, tow eyes
            m = T((s * .82, -3.42, 1.12)) @ turned(x=90)
            o += [hk.lathe([(.14, -.02), (.14, .05), (.112, .056)], 12, 'steel', m), hk.lathe([(.116, .05), (.07, .068), (0, .075)], 12, 'lamp', m), box(s * .82, -3.45, 1.4, .16, .05, .07, 'redlamp', .01)]
            o += [tube([(s * .5, -3.36, 1.78), (s * .16, -3.27, 2.14)], .009, 3, 'rubber'), tube([(s * .55, -3.5, .62), (s * .55, -3.62, .62), (s * .55, -3.62, .72), (s * .55, -3.5, .72)], .018, 4, 'steel')]
        o += [box(0, -3.42, 1.13, 1.16, .06, .44, 'rubber')] + [bar((-.59, -3.46, .97 + .08 * k), (.59, -3.46, .97 + .08 * k), .035, .034, cap=False) for k in range(5)] + [box(s * .6, -3.45, 1.13, .05, .06, .5, 'painted', .008) for s in (-1, 0, 1)]
        o += [hk.lathe([(.07, 0), (.07, .05), (.06, .13), (0, .15)], 8, 'lamp', T((-.62, -2.2, 2.86))), box(.3, -2.1, 2.9, 1.0, 1.1, .035, 'steel', .008), tube([(-1.0, -1.18, .7), (-1.0, -1.18, 2.95), (-1.0, -1.05, 3.02)], .05, 7, 'steel'), box(-1.0, -1.18, 1.9, .15, .15, .75, 'steel', .02)]
        return o
    out += near(cab)
    out.append(box(0, -3.5, .7, 2.36, .16, .26, 'steel', .03, 3))
    # the bed: floor, drop sides in three panels with stakes between, tail board
    b0, b1, bx = -1.0, 3.45, 1.24
    out.append(box(0, (b0 + b1) / 2, 1.2, bx * 2, b1 - b0, .12, 'steel', .015, 2))
    out.append(box(0, b0 + .02, 1.55, 2.4, .05, .6, 'painted', .01))
    for s in (-1, 1):
        if FAR: out.append(box(s * (bx - .02), 1.22, 1.52, .05, b1 - b0, .55, 'painted'))
        for k in range(0 if FAR else 3):
            y = b0 + .05 + (b1 - b0 - .1) * (k + .5) / 3
            out += [box(s * (bx - .02), y, 1.525, .045, 1.40, .52, 'painted', .01, 2), *[bar((s * (bx + .012), y - .69, z), (s * (bx + .012), y + .69, z), .025, .05, cap=False) for z in (1.4, 1.65)]]
        out += near(lambda: [box(s * bx, b0 + .04 + (b1 - b0 - .08) * k / 3, 1.5, .07, .07, .66, 'steel', .01) for k in range(4)])
        out.append(arch(s * .99, ry, r, r + .13, .4, .02, 'painted', 12, 168))
        out += near(lambda: [box(s * .99, ry + .74, .52, .36, .015, .42, 'rubber', rot=(6, 0, 0)), box(s * .95, 3.46, 1.02, .3, .05, .12, 'redlamp', .01)])
    out.append(box(0, b1 + .01, 1.525, 2.4, .045, .52, 'painted', .01, 3))
    out += near(lambda: [box(x, b1 + .045, 1.52, .06, .03, .5, 'steel') for x in (-.8, 0, .8)] + [box(0, 3.36, .84, 2.0, .1, .16, 'steel', .02), box(1.0, -.32, .8, .42, .95, .48, 'painted', .02), box(1.22, -.32, .82, .02, .8, .34, 'painted', .006), hk.lathe([(0, -.5), (.24, -.5, .03), (.24, .5, .03), (0, .5)], 12, 'steel', T((-.98, -.32, .78)) @ turned(x=90), segments=1)])
    # the cover: canvas over five hoops, hollow between them, tied down at each
    half = [(1.275, 1.60), (1.268, 1.95), (1.25, 2.3), (1.2, 2.62), (1.02, 2.84), (.62, 2.94), (.22, 2.975)] if not FAR else [(1.27, 1.62), (1.22, 2.6), (.7, 2.95)]
    ring = half + [(-x, z) for x, z in half[::-1]]
    ny = 16 if not FAR else 1
    rows = []
    for j in range(ny + 1):
        q = j / ny * 4
        sag = 0 if FAR else sin(pi * (q % 1)) ** .8 if q % 1 else 0
        row = []
        for i, (x, z) in enumerate(ring):
            top = max(0, (z - 2.55) / .42)
            wob = noise.noise(Vector((x * 2, j * .6, z * 2))) * .02
            row.append((x * (1 - .035 * sag * (1 - top) - .012 * sag) + wob, b0 - .02 + (b1 - b0 + .06) * j / ny, z - .07 * sag * top + (.07 * sag if i in (0, len(ring) - 1) else 0) + wob))
        rows.append(row)
    out.append(sheet(rows, 'canvas', flip=True))
    m2, nk = len(half), 8 if not FAR else 1
    for row, sgn in ((rows[0], -1), (rows[-1], 1)):   # the ends: a curtain in folds
        g = [[tuple(Vector(row[i]).lerp(Vector(row[-1 - i]), k / nk) + Vector((0, sgn * .03 * sin(k * 2.6 + .4) * (1 - i / m2) * (0 < k < nk), 0))) for k in range(nk + 1)] for i in range(m2)]
        out.append(sheet(g, 'canvas', flip=sgn < 0))
    def ties():
        o = []
        for s in (-1, 1):
            for k in range(5):
                y = b0 + .02 + (b1 - b0 - .04) * k / 4
                o.append(tube([(s * 1.275, y, 1.68), (s * 1.3, y + .02, 1.22)], .008, 3, 'canvas', cap=False))
        return o
    out += near(ties)
    st = [run(s * W, y, 1.35, .3, .7, .6) for s in (-1, 1) for y in (-3.2, -1.5)] + [run(s * 1.26, y, 1.75, .12, .6, .6) for s in (-1, 1) for y in (.4, 2)] + [run(0, -3.45, .95, .5, .4, .5)]
    return out, st, 1.8


def tug():
    out, r = [], .47
    ya, yb = -1.5, 1.5
    for s in (-1, 1):
        for y in (ya, yb): out += wheel(s * .98, y, r, .36, s, 'white', 0)
    # one low slab with a well for the driver; heavy skirts hide the upper half of the wheels
    side = [(-2.4, .3), (-2.4, .86), (-2.32, .94), (-.42, .98), (-.36, .56), (.74, .56), (.8, .98), (2.32, .94), (2.4, .86), (2.4, .3)]
    out.append(prism(side, -.78, .78, 'painted', .03))
    for s in (-1, 1):
        ar, n, cz = .57, 7 if not FAR else 3, .28
        half = lambda y: [(y - ar * cos(pi * k / n), cz + (.42 * sin(pi * k / n) if 0 < k < n else 0)) for k in range(n + 1)]
        prof = [(-2.36, cz)] + half(ya) + half(yb) + [(2.36, cz), (2.36, .84), (2.28, .92), (.92, .955), (.84, .66), (-.42, .66), (-.5, .955), (-2.28, .92), (-2.36, .84)]
        a, b = sorted((s * .77, s * 1.2))
        out.append(prism(prof, a, b, 'painted', .025))
    def parts():
        o = [box(0, y, .52, 2.4, .16, .4, 'steel', .03) for y in (-2.45, 2.45)] + [shell([(q - .15, s * 2.534, .35), (q + .03, s * 2.534, .35), (q + .15, s * 2.534, .69), (q - .03, s * 2.534, .69)], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], 'white', closed=False) for s in (-1, 1) for q in (-.95, -.6, -.25, .25, .6, .95)]
        o += [box(0, s * 2.58, .5 + .09 * k, .3, .12, .03, 'steel', .006) for s in (-1, 1) for k in (-1, 1)] + [tube([(0, s * 2.6, .36), (0, s * 2.6, .72)], .022, 4) for s in (-1, 1)]
        # seat, wheel, dials, floor
        o += [box(q, .36, .7, .52, .48, .2, 'canvas', .04) for q in (-.36, .36)] + [box(q, .62, 1.0, .5, .11, .46, 'canvas', .04, rot=(-9, 0, 0)) for q in (-.36, .36)]
        o += [box(-.36, -.52, 1.03, .62, .3, .22, 'painted', .03), box(-.36, -.365, 1.05, .5, .02, .13, 'rubber')]
        m = T((-.36, -.13, 1.1)) @ turned(x=32)
        o += [tube([(.18 * cos(tau * k / 10), .18 * sin(tau * k / 10), 0) for k in range(10)], .013, 4, 'rubber', closed=True, matrix=m), tube([(0, 0, 0), (0, 0, -.3)], .018, 5, 'steel', matrix=m), bar(tuple(m @ Vector((-.17, 0, 0))), tuple(m @ Vector((.17, 0, 0))), .03, .012, 'steel')]
        # louvres in the nose, slats on the bonnet, lamps
        o += [box(0, -2.402, .8, .9, .02, .13, 'rubber')] + [box(0, -2.415, .765 + .045 * k, .88, .02, .018, 'painted') for k in range(3)]
        o += [box(0, -1.85 + .2 * k, .952 + .003 * k, .9, .08, .025, 'steel') for k in range(5)]
        for s in (-1, 1):
            m = T((s * .98, -2.36, .8)) @ turned(x=90)
            o += [hk.lathe([(.085, -.02), (.085, .035), (.07, .035)], 10, 'steel', m), hk.lathe([(.072, .034), (0, .05)], 10, 'lamp', m), box(s * .95, 2.38, .82, .2, .04, .07, 'redlamp', .008)]
            o += [box(s * 1.0, .2, .668, .36, 1.1, .02, 'steel')]
        # an upright cab of flat sheet and flat glass, a turning lamp on its roof: a machine for pulling, not for driving about in
        o += [bar((x, y0, .9), (x * .97, y1, 1.98), .07, .07) for x in (-.76, .76) for y0, y1 in ((-.62, -.5), (.9, .86))] + [box(0, .18, 2.0, 1.72, 1.62, .07, 'painted', .025), box(0, .88, 1.2, 1.5, .04, .62, 'painted', .01), box(0, -.62, 1.02, 1.5, .05, .26, 'painted', .01)]
        o += [box(0, .87, 1.72, 1.42, .015, .42, 'glass'), box(0, -.555, 1.55, 1.42, .015, .8, 'glass', rot=(-6.5, 0, 0))] + [box(s * .75, .55, 1.3, .035, .62, .85, 'painted', .01) for s in (-1, 1)] + [bar((s * .8, -.62, 1.5), (s * 1.02, -.7, 1.55), .02, .02, 'steel') for s in (-1, 1)] + [box(s * 1.05, -.7, 1.58, .16, .03, .24, 'rubber') for s in (-1, 1)]
        o += [hk.lathe([(.09, 2.03), (.08, 2.17), (0, 2.2)], 8, 'lamp', T((.5, .5, 0))), tube([(.62, 1.35, .9), (.62, 1.35, 1.95), (.62, 1.43, 2.02)], .045, 6, 'steel')]
        # a chain hung on the hook
        o += [tube([(.12, 2.62, .42), (.3, 2.6, .2), (.62, 2.58, .16), (.9, 2.5, .4)], .022, 4, 'steel')]
        # weights on the tail
        return o + [box(x, 1.6, .985, .4, .95, .1, 'steel', .02, rot=(-1.5, 0, x * 3)) for x in (-.46, 0)]
    out += near(parts) or [box(0, 0, .52, 2.4, 5.05, .3, 'steel'), box(0, .66, 1.0, 1.2, .15, .5, 'canvas'), box(-.36, -.52, 1.03, .62, .3, .22, 'painted'), box(0, .18, 2.0, 1.72, 1.62, .08, 'painted'), box(0, .2, 1.45, 1.4, 1.35, .95, 'glass')]
    return out, [run(s * 1.19, y, .95, .25, .5, .7) for s in (-1, 1) for y in (-2, -.9, .9, 2.1)] + [run(-.2, 2.0, .97, .3, 1, .8, (0, -1, 0))], 1.6


def oval(y, k, w, h, z, n):
    """A ring of the fuel tank: an oval between a circle and a box."""
    e = .8
    f = lambda c: math.copysign(abs(c) ** e, c)
    return [(w * k * f(cos(tau * i / n)), y, z + h * k * f(sin(tau * i / n))) for i in range(n)]


def bowser():
    out, r = [], .46
    w, h, z, ya, yb = 1.16, .82, 1.92, -1.95, 2.0
    n = 20 if not FAR else 8
    y0, y1 = -3.05, 3.05
    st = [(y0 - .22, .45), (y0 - .15, .78), (y0, .985), (y0 + .06, 1), (-2.45, 1), (-1.5, 1), (-.5, 1), (.5, 1), (1.5, 1), (2.45, 1), (y1 - .06, 1), (y1, .985), (y1 + .15, .78), (y1 + .22, .45)]
    if FAR: st = [(y0 - .2, .6), (y0, 1), (y1, 1), (y1 + .2, .6)]
    out.append(loft([oval(y, k, w, h, z, n) for y, k in st], 'white'))
    # straps round the tank where it sits on its saddles
    for y in (-2.0, 0, 2.0):
        if not FAR: out.append(hk.sweep(oval(y, 1.006, w, h, z, n), [(-.006, -.04), (.006, -.04), (.006, .04), (-.006, .04)], 'steel', closed=True, up=(0, 1, 0), cap=False))
        out.append(loft([[(-w * .86, y + d, z - h * .55), (w * .86, y + d, z - h * .55), (w * .5, y + d, 1.0), (-w * .5, y + d, 1.0)] for d in (-.06, .06)], 'steel'))
    out += [box(s * .48, 0, .96, .1, 6.0, .18, 'steel', .01) for s in (-1, 1)]
    for s in (-1, 1):
        for y in (ya, yb):
            out += wheel(s * .95, y, r, .3, s, 'white', 0)
            out.append(arch(s * .97, y, r, r + .1, .36, .018, 'painted', 10, 170, 7))
    out += near(lambda: [tube([(-.85, y, r), (.85, y, r)], .055, 6, cap=False) for y in (ya, yb)] + [box(0, y, .76, .9, .5, .2, 'steel', .01) for y in (ya, yb)] + [hk.lathe([(.42, .84), (.42, .9), (0, .9)], 12, 'steel', T((0, ya, 0)))])
    # the drawbar rests on the ground
    out += [bar((s * .45, ya - .2, .62), (0, -4.35, .12), .08, .1, 'steel') for s in (-1, 1)]
    out += near(lambda: [rod([(.085 * cos(tau * k / 8), -4.42 + .085 * sin(tau * k / 8), .1) for k in range(8)], .026, 5, 'steel', closed=True)])
    # the cabinet under the belly on the +x side: its shutter half up, the reel in the dark behind it
    cx, cz = .98, .98
    out += [box(cx - .28, 0, cz, .05, 1.7, .72, 'steel')] + [box(cx, 0, cz + dz, .6, 1.72, .04, 'painted', .008) for dz in (-.36, .36)] + [box(cx, s * .85, cz, .6, .04, .72, 'painted', .008) for s in (-1, 1)]
    if FAR: out.append(box(cx + .1, 0, cz, .3, 1.7, .7, 'rubber'))
    def cabinet():
        o = [bar((cx + .265, -.84, cz + .3 - .055 * k), (cx + .265, .84, cz + .3 - .055 * k), .025, .05, cap=False) for k in range(5)]
        m = T((cx - .02, -.3, cz - .06)) @ turned(y=90)
        o += [hk.lathe([(.27, -.17), (.27, -.15), (.12, -.15)], 14, 'painted', m), hk.lathe([(.12, .15), (.27, .15), (.27, .17), (.1, .17), (0, .19)], 14, 'painted', m), hk.lathe([(.2, -.14), (.225, -.1), (.2, -.05), (.225, 0), (.2, .05), (.225, .1), (.2, .14)], 14, 'rubber', m)]
        o += [hk.lathe([(.09, 0), (.09, .06), (0, .06)], 10, 'glass', T((cx + .12, .5, cz + .02)) @ turned(y=90)), box(cx, .5, cz, .22, .3, .3, 'steel', .02), tube([(cx, .5, cz - .1), (cx + .1, .62, cz - .28), (cx, .2, cz - .3), (cx + .1, -.1, cz - .28)], .03, 6, 'rubber')]
        # a box for the earth wire on the other side, a length of hose in a trough
        o += [box(-1.0, .55, 1.0, .4, .7, .5, 'painted', .02), box(-1.205, .55, 1.0, .015, .62, .42, 'painted', .005)]
        o += [hk.sweep([(-1.12, -1.25, .98), (-1.12, .1, .98)], [(-.11, .08), (-.095, .08), (-.095, -.07), (.095, -.07), (.095, .08), (.11, .08), (.11, -.085), (-.11, -.085)][::-1], 'painted'), tube([(-1.12, -1.32, .99), (-1.12, .12, .99)], .065, 7, 'rubber')]
        return o
    out += near(cabinet)
    # up the back and along the top
    top = z + h
    ly = y1 + .36
    for s in (-1, 1): out.append(bar([(s * .21, ly, .72), (s * .21, ly, top + .1), (s * .21, ly - .35, top + .12)] if not FAR else [(s * .21, ly, .72), (s * .21, ly, top + .1)], None, .025, .05, 'painted'))
    def ontop():
        o = [tube([(-.21, ly, .86 + .28 * k), (.21, ly, .86 + .28 * k)], .013, 4, 'painted', cap=False) for k in range(7)]
        o += [bar((s * .21, ly, zz), (s * .21, y1 + .02, zz), .03, .03, 'painted', cap=False) for s in (-1, 1) for zz in (1.45, 2.3)]
        # the walk: planks of open plate in a frame, a rail on one side that folds
        o += [box(.0, .1, top + .085, .52, 5.7, .02, 'painted', cuts=5)] + [bar((s * .27, -2.75, top + .09), (s * .27, 2.95, top + .09), .02, .08, 'painted') for s in (-1, 1)] + [box(0, y, top + .03, .5, .06, .1, 'steel') for y in (-2.4, -.8, .8, 2.4)]
        o += [tube(hk.fillet([(.3, 2.85, top + .1), (.3, 2.85, top + .85), (.3, -2.65, top + .85), (.3, -2.65, top + .1)], .12, 2), .02, 5, 'painted', cap=False)] + [tube([(.3, y, top + .1), (.3, y, top + .85)], .016, 4, 'painted', cap=False) for y in (-.85, 1.0)] + [tube([(.3, -2.65, top + .48), (.3, 2.85, top + .48)], .013, 4, 'painted', cap=False)]
        for y in (-1.5, 1.2): o += [hk.lathe([(.24, top - .06), (.24, top + .08), (.27, top + .08), (.27, top + .13), (.1, top + .17), (0, top + .17)], 12, 'steel', T((-.5, y, -.06)))]
        o += [box(s * .8, y1 + .12, 1.02, .3, .05, .12, 'redlamp', .008) for s in (-1, 1)] + [box(0, y1 + .08, .96, 2.0, .06, .2, 'steel', .01)]
        o += [tube([(-.3, 2.6, 1.15), (-.3, 2.75, .82), (-.3, 3.1, .82)], .05, 7, 'steel'), hk.lathe([(.08, 0), (.08, .05), (0, .05)], 8, 'painted', T((-.3, 3.1, .82)) @ turned(x=-90))]
        return o
    out += near(ontop) or [box(0, 0, top + .06, .56, 5.7, .1, 'painted')]
    s = [run(-w * .75, y, z + h * .7, .22, 1.3, .9) for y in (-1.5, 1.2)] + [run(q * w * .97, y, z + .3, .12, .8, k) for q in (-1, 1) for y, k in ((-2.05, .6), (-.05, .8), (2.05, .7), (.8, .4))] + [run(0, y1 + .2, z, .3, .9, .7)]
    return out, s, 1.8


def tanks():
    out, R, H = [], 4.5, 8.0
    xs = (-12, 0, 12)
    for i, x in enumerate(xs):
        prof = [(R + .28, -.1), (R + .24, .16), (R + .015, .17), (R, .8), (R, 2.0), (R, 4.0), (R, 6.0), (R, H - .75), (R + .12, H - .73), (R, H - .64), (R + .01, H), (2.4, H + .36), (0, H + .5)]
        if FAR: prof = [(R, 0), (R, H), (0, H + .5)]
        ob = hk.lathe(prof[2:] if not FAR else prof, 22 if not FAR else 12, 'white', T((x, 0, 0)))
        if not FAR:
            hk.roughen(ob, .035, 2.2, lambda p: 1 if .3 < p.z < H - .8 else 0)   # plate is never quite round
            out.append(hk.lathe(prof[:3], 22, 'concrete', T((x, 0, 0))))
        out.append(ob)
        a = (-100, -75, -110)[i]
        p = lambda deg, r, z: (x + r * cos(math.radians(deg)), r * sin(math.radians(deg)), z)
        def bits():
            o = [hk.lathe([(.13, H + .3), (.13, H + .85), (.24, H + .85), (.2, H + 1.0), (0, H + 1.04)], 8, 'painted', T((x + .6, .5, 0)))]
            m = T(p(a + 28, R - .02, .85)) @ turned(z=a + 28) @ turned(y=90)
            return o + [hk.lathe([(.42, 0), (.42, .16), (0, .17)], 12, 'steel', m), box(*p(a - 30, R + .05, 1.7), .12, .3, .5, 'painted', rot=(0, 0, a - 30))]
        out += near(bits)
    # the stair winds up the middle tank to a landing with a rail
    A0, A1, nt = math.radians(-168), math.radians(-52), 24
    P = lambda t, r, dz=0: (r * cos(A0 + (A1 - A0) * t), r * sin(A0 + (A1 - A0) * t), .15 + (H - .1) * t + dz)
    if not FAR:
        for k in range(nt): out.append(shell([(-.37, -.15, -.02), (.37, -.15, -.02), (.37, .15, -.02), (-.37, .15, -.02), (-.37, -.15, .02), (.37, -.15, .02), (.37, .15, .02), (-.37, .15, .02)],
            [(0, 3, 7, 4), (1, 2, 6, 5), (0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], 'painted', drop=1, matrix=T(P((k + .5) / nt, R + .45)) @ turned(z=math.degrees(A0 + (A1 - A0) * (k + .5) / nt))))
        ms = 8
        out.append(hk.sweep([P(k / ms, R + .84) for k in range(ms + 1)], [(-.012, -.12), (.012, -.12), (.012, .1), (-.012, .1)], 'painted'))
        out.append(rod([P(k / ms, R + .84, 1.0) for k in range(ms + 1)], .025, 3, 'painted', cap=False))
        out += [rod([P(k / 10, R + .84), P(k / 10, R + .84, 1.0)], .02, 3, 'painted', cap=False) for k in range(11)]
        out += [bar(P(k / 5, R - .02, -.12), P(k / 5, R + .82, -.02), .06, .08, 'painted', cap=False) for k in range(1, 6)]
        a = math.degrees(A1)
        out.append(hk.box((1.1, 1.1, .04), 0, 'painted', T((( R + .35) * cos(A1 + .1), (R + .35) * sin(A1 + .1), H + .06)) @ turned(z=a + 6)))
        arc = [((R - .08) * cos(A1 + .22 + (pi * 1.15) * k / 8), (R - .08) * sin(A1 + .22 + (pi * 1.15) * k / 8)) for k in range(9)]
        out.append(rod([(*q, H + 1.05) for q in arc], .025, 3, 'painted', cap=False))
        out += [rod([(*q, H), (*q, H + 1.05)], .02, 3, 'painted', cap=False) for q in arc[::2]]
    else: out.append(hk.sweep([P(k / 4, R + .5) for k in range(5)], [(-.37, -.1), (.37, -.1), (.37, .1), (-.37, .1)], 'painted'))
    # the pipe run in front, a branch from each tank, then over the bank to the valve box
    yp = -6.7
    out.append(tube([(-13.4, yp, .55), (13.4, yp, .55)], .15, 8, 'painted'))
    for x in xs:
        bx = x + 1.2
        out.append(tube([(bx, -4.3, .5), (bx, yp, .55)], .11, 7, 'painted', cap=False))
        out += near(lambda: [hk.lathe([(.2, -.17), (.2, .17), (0, .17)], 8, 'steel', T((bx, -5.6, .52)) @ turned(x=90)), tube([(bx, -5.6, .6), (bx, -5.6, 1.05)], .035, 4, cap=False), hk.lathe([(.2, 1.03), (.2, 1.07), (0, 1.07)], 8, 'painted', T((bx, -5.6, 0)))])
    out += near(lambda: [box(x, yp, .2, .5, .3, .44, 'concrete') for x in (-10, -4, 4, 9.6)])
    out.append(tube(hk.fillet([(6, yp, .55), (6, -8.2, .75), (6, -9.7, 1.52), (6, -11.9, .55), (6, -12.6, .55)], .4, 1 if FAR else 2), .15, 7, 'painted', cap=False))
    out += [box(6, -13.0, .55, 2.2, 1.3, 1.2, 'concrete', .03, 1), box(6, -13.0, 1.18, 2.0, 1.1, .05, 'steel', .01)]
    out += near(lambda: [box(6.5, -13.67, .62, .8, .03, .8, 'painted', .01), tube([(5.4, -13.68, .7), (5.4, -13.9, .7), (5.4, -13.9, .35)], .06, 6), hk.lathe([(0, 0), (.1, 0), (.1, .07), (0, .07)], 8, 'steel', T((5.4, -13.9, .35)) @ turned(x=180))])
    # the bank: a loop with a soft crest, scoured by wind
    hx, hy, c = 19.5, 9.6, 4.5
    loop, nseg = [], 5 if not FAR else 2
    for (sx, sy) in ((1, -1), (1, 1), (-1, 1), (-1, -1)):
        a0 = {(1, -1): -90, (1, 1): 0, (-1, 1): 90, (-1, -1): 180}[(sx, sy)]
        loop += [(sx * (hx - c) + c * cos(math.radians(a0 + 90 * k / nseg)), sy * (hy - c) + c * sin(math.radians(a0 + 90 * k / nseg)), cos(math.radians(a0 + 90 * k / nseg)), sin(math.radians(a0 + 90 * k / nseg))) for k in range(nseg + 1)]
    full = []
    for i, p in enumerate(loop):
        q = loop[(i + 1) % len(loop)]
        d = math.dist(p[:2], q[:2]); m = 1 if FAR else max(1, round(d / 3.6))
        full += [tuple(p[j] + (q[j] - p[j]) * k / m for j in range(4)) for k in range(m)]
    sec = [(-2.3, -.12), (-1.2, .62), (-.5, 1.16), (.45, 1.2), (1.4, .66), (2.7, -.12)] if not FAR else [(-2.3, -.1), (-.2, 1.2), (2.7, -.1)]
    rows = []
    for off, zz in sec:
        row = []
        for x, y, nx, ny in full:
            l = math.hypot(nx, ny) or 1
            p = Vector((x + nx / l * off, y + ny / l * off, 0)); k = noise.noise(p * .23) * .22 + noise.noise(p * .8) * .1
            row.append((p.x + k * 1.2, p.y + k, zz * (1 + k) if zz > 0 else zz))
        rows.append(row + [row[0]])
    out.append(sheet(rows, 'sand', flip=True))
    st = []
    rnd = random.Random(8)
    for x in xs:
        for _ in range(9):
            a = rnd.random() * tau
            st.append(run(x + R * cos(a), R * sin(a), H - .6, rnd.uniform(.7, 1.2), rnd.uniform(3, 7.5), rnd.uniform(.5, 1)))
    return out, st, 3


def hut():
    out, rnd = [], random.Random(12)
    L, D, z0, ze, zt = 9.0, 3.0, .42, 3.02, 3.95
    vault = lambda y: ze + (zt - ze) * (1 - (y / D) ** 2) ** .8 if abs(y) < D else ze
    wins = [(-7.0, 1), (-4.2, 1), (1.2, 1), (4.2, 0), (7.1, 1)]
    if FAR:
        n = 4
        sec = [(-D, z0), (D, z0)] + [(D * cos(pi * k / n), ze + (zt - ze - .1) * sin(pi * k / n)) for k in range(n + 1)]
        out.append(prism(sec, -L, L, 'white'))
        sec = [(-(D + .3) * cos(pi * k / n), ze + .03 + (zt - ze) * sin(pi * k / n)) for k in range(n + 1)]
        out.append(prism(sec, -L - .25, L + .25, 'painted'))
        out += [box(0, 0, z0 / 2, 2 * L - .3, 2 * D - .3, z0, 'timber')] + [box(x, s * (D + .01), 1.95, 1.0, .06, .95, 'glass') for s, some in ((-1, [w[0] for w in wins]), (1, (-4.5, 3.5))) for x in some]
        out.append(tube([(5.6, 1.2, 3.5), (5.6, 1.2, 4.9)], .1, 8, 'steel'))
        return out, [], 2.5
    # walls of lapped boards; board by board the paint is on or gone, most gone low down and by the weather end
    nb = 9
    def wall(P, width, cols, seed, lapped=True):
        v, f, mats = [], [], []
        bh = (ze - z0) / nb
        shift = [rnd.uniform(-.42, .42) for _ in range(nb)]   # the boards' ends never line up
        for j in range(nb):
            for i in range(cols + 1):
                u = width * i / cols
                t = u + (shift[j] * width / cols if 0 < i < cols else 0)
                v += [P(t, .028 if lapped else 0, z0 + bh * j - (.012 if lapped else 0)), P(t, 0, z0 + bh * (j + 1))]
                if i < cols:
                    b = len(v) - 2
                    f.append((b, b + 2, b + 3, b + 1))
                    q = Vector((u * .22 + seed * 5, j * .42, seed))
                    lo = .34 * max(0, 1 - j / 3.2) + .14 * max(0, (j - 6) / 3)
                    bare = noise.noise(q) * .7 + .6 * noise.noise(Vector((u * .9, j * 3.7, seed))) + lo
                    mats.append(1 if bare > .24 else 0)
            if lapped and j:   # the lip under a board, one piece along the whole wall
                b = len(v) - 2 * (cols + 1)
                f.append((b, b - 2 * cols - 1, b - 1, len(v) - 2)); mats.append(0)
        ob = hk.mesh(v, f, 'white')
        ob.data.materials.append(hk.material('timber'))
        ob.data.polygons.foreach_set('material_index', mats)
        return ob
    out.append(wall(lambda u, o, z: (-L + u, -D - o, z), 2 * L, 18, 1))
    out.append(wall(lambda u, o, z: (L - u, D + o, z), 2 * L, 11, 2, False))
    out.append(wall(lambda u, o, z: (L + o, -D + u, z), 2 * D, 5, 3, False))
    out.append(wall(lambda u, o, z: (-L - o, D - u, z), 2 * D, 5, 4, False))
    for s in (-1, 1):   # the ends above the eaves
        n = 8
        pts = [(s * (L + .005), -(D + .28) * cos(pi * k / n), ze - .03 + (zt - ze) * sin(pi * k / n)) for k in range(n + 1)]   # up to the roof's own underside
        out.append(shell(pts, [tuple(range(n + 1)) if s < 0 else tuple(range(n, -1, -1))], 'white', closed=False))
        out += [box(s * (L + .03), 0, 3.35, .05, .8, .5, 'steel')]
        out += [box(s * (L + .02), q * (D + .02), (z0 + ze) / 2, .12, .12, ze - z0 + .05, 'timber') for q in (-1, 1)]
    # the roof: sheet on a vault, its edge thick, a sheet lifted here and there
    n, m = 8, 9
    lift = [rnd.uniform(-.012, .02) for _ in range(m + 1)]
    ring = lambda x, k0: [(x, -(D + .28) * cos(pi * k / n), ze + .02 + k0 + (zt - ze) * sin(pi * k / n)) for k in range(n + 1)]
    rings = [ring(-L - .28 + (2 * L + .56) * j / m, .05 + lift[j]) for j in range(m + 1)]
    out.append(sheet(rings, 'painted', flip=True))
    out += [sheet([ring(s * (L + .28), .05), ring(s * (L + .28), -.05)], 'painted', flip=s > 0) for s in (-1, 1)] + [sheet([ring(s * (L + .28), -.05), ring(s * L, -.05)], 'timber', flip=s > 0) for s in (-1, 1)] + [box(0, s * (D + .26), ze + .02, 2 * L + .52, .05, .16, 'timber', cuts=1) for s in (-1, 1)]
    out += [sheet([[(x, s * D, ze - .01) for x in (-L, L)], [(x, s * (D + .25), ze - .05) for x in (-L, L)]], 'timber', flip=s > 0) for s in (-1, 1)]
    # short piers and the dark between them
    out.append(box(0, 0, z0 / 2, 2 * L - .5, 2 * D - .5, z0, 'timber', cuts=2))
    out += [box(-L + .3 + (2 * L - .6) * k / 6, -D + .1, .16, .32, .3, .5, 'concrete') for k in range(7)]
    # windows: glass set back in a frame, shutters open, shut or hanging by one hinge
    def window(x, s, two, tilt=0):
        y = s * (D + .02)
        o = [box(x, y, 1.95, .9, .03, .84, 'glass'), box(x, y + s * .03, 1.95, .035, .03, .84, 'white'), box(x, y + s * .05, 1.5, 1.06, .12, .06, 'timber'), box(x, y + s * .035, 2.4, 1.04, .08, .07, 'white')]
        o += [box(x + q * .47, y + s * .035, 1.95, .07, .07, .86, 'white') for q in (-1, 1)]
        o += [box(x + q * .78, y + s * .03, 1.93, .48, .04, .88, 'painted', rot=(0, tilt if q > 0 else 0, 0)) for q in ((-1, 1) if two else (-1,))]
        return o
    for k, (x, two) in enumerate(wins): out += window(x, -1, two, 7 if k == 2 else 0)
    for x in (-4.5, 3.5): out += window(x, 1, 1)
    # the door in front with its steps and a scrap of roof
    dx = -1.55
    out += [box(dx, -D - .035, 1.47, .94, .05, 2.08, 'painted', .008), box(dx, -D - .06, 2.56, 1.16, .1, .08, 'timber')] + [box(dx + q * .52, -D - .06, 1.47, .08, .09, 2.12, 'timber') for q in (-1, 1)]
    out += [box(dx, -D - .24 - .3 * k, .34 - .14 * k, 1.3, .3, .06, 'timber', .008) for k in range(3)] + [box(dx + q * .6, -D - .5, .16, .05, .9, .3, 'timber', rot=(20, 0, 0)) for q in (-1, 1)]
    out += [box(dx, -D - .42, 2.74, 1.5, .85, .035, 'painted', .006, rot=(9, 0, 1.2))] + [bar((dx + q * .62, -D, 2.3), (dx + q * .62, -D - .7, 2.68), .04, .05, 'timber') for q in (-1, 1)]
    # the flue, the air unit on the end wall, a lamp, a cable
    out += [tube([(5.6, 1.2, 3.6), (5.6, 1.2, 4.75)], .09, 9, 'steel', cap=False), hk.lathe([(0, 4.74), (.2, 4.72), (0, 4.95)], 9, 'steel', T((5.6, 1.2, 0))), hk.lathe([(.26, 3.6), (.11, 3.92)], 9, 'steel', T((5.6, 1.2, 0)))]
    out += [box(L + .28, -1.2, 1.5, .5, .95, .7, 'white', .03), hk.hollow(hk.lathe([(.26, 0), (.26, .012), (0, .012)], 14, 'steel', T((L + .53, -1.35, 1.5)) @ turned(y=90)), .7)] + [bar((L, y, 1.12), (L + .5, y, 1.12), .04, .05, 'steel') for y in (-1.55, -.85)]
    out += [box(dx + .95, -D - .1, 2.3, .16, .2, .1, 'painted'), box(dx + .95, -D - .1, 2.24, .12, .14, .012, 'lamp')]
    st = [run(rnd.uniform(-L, L), s * (D + .02), ze, .8, rnd.uniform(.8, 1.8), .4) for s in (-1, 1) for _ in range(7)] + [run(5.6, 1.0, 3.95, .3, 2, 1, (0, -.9, -.25)), run(5.6, 1.4, 3.9, .3, 2, .9, (0, .9, -.35)), run(L + .02, -1.2, 1.15, .3, .8)]
    return out, st, 2


def mast():
    out, H, w = [], 31.6, .46       # w: from the middle to a leg
    bays = 23 if not FAR else 6
    z0 = 1.6
    leg = lambda k, z: (w * cos(tau * k / 3 - pi / 2), w * sin(tau * k / 3 - pi / 2), z)
    zs = [z0 + (H - z0) * k / bays for k in range(bays + 1)]
    band = lambda z: 'painted' if int((z - .01) / (34 / 7)) % 2 == 0 else 'white'
    cuts = [z0] + [34 / 7 * k for k in range(1, 7) if 34 / 7 * k < H] + [H]
    for k in range(3):
        for a, b in zip(cuts, cuts[1:]): out.append(rod([leg(k, a), leg(k, b)], .036 if not FAR else .045, 4 if not FAR else 3, band(a + .1), cap=False))
        out.append(rod([(0, 0, .5), leg(k, z0)], .036 if not FAR else .045, 4 if not FAR else 3, 'painted', cap=False))
        for j in range(bays):
            a, b = (k, (k + 1) % 3) if j % 2 else ((k + 1) % 3, k)
            out.append(rod([leg(a, zs[j]), leg(b, zs[j + 1])], .018 if not FAR else .03, 3, band(zs[j] + .1), cap=False))
            if not FAR: out.append(rod([leg(k, zs[j]), leg((k + 1) % 3, zs[j])], .016, 3, band(zs[j] + .1), cap=False))
        # a guy to its anchor
        a = tau * k / 3 - pi / 2
        far = Vector((13.5 * cos(a), 13.5 * sin(a), .55)); hi = Vector(leg(k, 26.4))
        nn = 8 if not FAR else 2
        out.append(rod([hi.lerp(far, i / nn) - Vector((0, 0, 1.1 * 4 * (i / nn) * (1 - i / nn))) for i in range(nn + 1)], .012 if not FAR else .02, 3, 'steel', cap=False))
        m = T((13.7 * cos(a), 13.7 * sin(a), .2)) @ turned(z=math.degrees(a))
        out += near(lambda: [hk.box((1.3, .9, .6), .04, 'concrete', m), hk.box((.3, .03, .3), 0, 'steel', m @ T((-.25, 0, .36))), rod([far, far + (hi - far).normalized() * .9], .03, 4, 'steel')])
    out.append(box(0, 0, .2, 1.5, 1.5, .6, 'concrete', .04, 2))
    out += near(lambda: [hk.lathe([(.2, .5), (.18, .56), (.07, .58), (.05, .5)], 8, 'steel'), box(1.5, .5, .75, .8, .55, 1.3, 'painted', .02), box(1.5, .218, .78, .68, .015, 1.1, 'painted', .005), box(1.5, .5, .06, 1.0, .75, .16, 'concrete'), rod([(1.2, .4, .3), (.4, .1, .35), (.12, .08, 1.7), (.12, .1, 18)], .035, 4, 'rubber', cap=False)])
    # dishes, whips, the head, red lamps at three heights
    def dish(z, a, r, off=.95):
        m = T((0, 0, z)) @ turned(z=a) @ T((0, -off, 0)) @ turned(x=90)
        o = [lathe([(0, -.02), (r * .6, r * .1), (r, r * .3)], 14, 'white', m)]
        if FAR: return [hk.lathe([(0, -.02), (r, r * .3)], 7, 'white', m), hk.lathe([(r, r * .3), (0, r * .1)], 7, 'white', m)]
        o += [lathe([(r, r * .3), (r * .55, r * .14), (0, r * .05)], 14, 'white', m)]
        o += near(lambda: [rod([(0, 0, 0), (0, 0, r * .75)], .022, 4, 'steel', matrix=m), hk.lathe([(.06, r * .7), (.06, r * .82), (0, r * .82)], 6, 'painted', m), rod([(0, 0, 0), (0, 0, .4 - off)], .05, 5, 'steel', matrix=m), hk.box((.7, .08, .08), 0, 'steel', m @ T((0, 0, .45 - off)))])
        return o
    out += dish(21.5, -14, .95) + dish(17.6, 38, .62) + dish(13.2, -62, .75)
    out += [tube([(0, 0, H - .3), (0, 0, 34)], .035, 5, 'painted')]
    out += near(lambda: [rod([(-1.1, 0, H - 1.1), (1.1, 0, H - 1.1)], .03, 4, 'steel'), rod([(-1.1, 0, H - 1.6), (-1.1, 0, H + 1.5)], .016, 3, 'white'), rod([(1.1, 0, H - 1.3), (1.1, 0, H + .9)], .022, 4, 'white'), rod([(0, .3, 24.2), (0, 1.3, 24.2), (0, 1.3, 26.8)], .02, 4, 'white'), box(0, 0, 9.6, .8, .7, .05, 'steel')])
    for z, x, y in ((33.95, 0, 0), (22.9, leg(1, 0)[0] + .12, leg(1, 0)[1]), (11.4, leg(2, 0)[0] - .12, leg(2, 0)[1])):
        out.append(hk.box((.2, .2, .3), 0, 'redlamp', T((x, y, z + .1))) if FAR else hk.lathe([(.09, -.04), (.11, .1), (.08, .24), (0, .3)], 8, 'redlamp', T((x, y, z))))
        out += near(lambda: [hk.lathe([(0, -.12), (.13, -.1), (.13, -.03), (0, -.03)], 7, 'steel', T((x, y, z)))])
    return out, [run(0, 0, .5, .5, .5)] + [run(leg(k, 0)[0], leg(k, 0)[1], z, .3, 1.5, .8) for k in range(3) for z in (4.8, 14.5, 24.2)], 2


def flood():
    prof = [(.3, -.1), (.29, .3), (.15, .34), (.148, .9), (.143, 1.8), (.13, 4.5), (.112, 8), (.095, 11), (0, 11.03)]
    if FAR: prof = [(.16, 0), (.1, 11)]
    out = [lathe(prof, 9 if not FAR else 10, 'concrete')]
    out.append(bar((-1.05, -.12, 10.6), (1.05, -.12, 10.6), .08, .1, 'painted'))
    for s in (-1, 1):
        m = T((s * .72, -.38, 10.62)) @ turned(z=s * 9) @ turned(x=38 + s * 2)
        out += [hk.box((.72, .2, .52), 0 if FAR else .03, 'painted', m), hk.box((.64, .02, .44), 0, 'lamp', m @ T((0, -.105, 0)))]
        out += near(lambda: [hk.box((.78, .16, .02), 0, 'painted', m @ T((0, -.14, .27)))] + [hk.box((.6, .05, .02), 0, 'steel', m @ T((0, .12, .1 * k))) for k in (-1, 1)] + [bar((s * .72, -.12, 10.6), (s * .72, -.32, 10.62), .06, .06, 'steel', cap=False)])
    out += near(lambda: [box(0, -.2, 1.45, .3, .18, .48, 'painted', .015), tube([(0, -.165, 1.7), (0, -.14, 6), (0, -.12, 10.55)], .02, 4, 'painted', cap=False), tube([(0, -.17, .3), (0, -.17, 1.2)], .02, 4, 'painted', cap=False)]
        + [hk.lathe([(z_r - .02, z), (z_r + .004, z), (z_r + .004, z + .05), (z_r - .02, z + .05)], 9, 'steel') for z, z_r in ((2.6, .148), (6.2, .13), (9.5, .113))] + [bar((s * .8, -.12, 10.56), (0, -.1, 9.9), .03, .04, 'steel', cap=False) for s in (-1, 1)])
    return out, [run(0, -.14, 10.5, .2, 3, .8), run(0, -.15, 1.2, .14, .9)], 1.5


def edge():
    out = [lathe([(.15, -.02), (.15, .025), (.06, .04), (.035, .05), (.035, .2), (.075, .22), (.08, .245), (.05, .25)] if not FAR else [(.12, 0), (.05, .22)], 7, 'painted')]
    return out + [lathe([(.066, .243), (.072, .3), (.045, .345), (0, .355)] if not FAR else [(.07, .22), (0, .35)], 7 if not FAR else 10, 'lamp')], [run(.03, 0, .2, .05, .2)], .6


def cone():
    s = 8 if not FAR else 10
    out = [box(0, 0, .02, .42, .42, .04, 'rubber', 0), lathe([(.15, .04), (.112, .28)] if not FAR else [(.15, .04), (.03, .74)], s, 'painted')]
    out += near(lambda: [hk.lathe([(.114, .28), (.08, .48)], 8, 'white'), hk.lathe([(.078, .48), (.032, .74), (.018, .745), (.018, .68)], 8, 'painted')])
    if not FAR:
        for o in out[1:]:
            for v in o.data.vertices: v.co.x += .045 * (v.co.z / .74) ** 2   # soft with the heat, it nods
    return out, [], .8


def drum_one():
    return drum(sides=12), [run(.2, -.2, .86, .1, .7, .9), run(-.28, -.05, .6, .1, .5, .8), run(.05, .29, .85, .12, .6, .8)], 1


def crate():
    S, out = 1.6, []
    out.append(box(0, 0, .85, 1.5, 1.5, 1.42, 'timber', 0, 1))
    if FAR: return [box(0, 0, .8, S, S, S, 'timber')], [], 1
    k = S / 2 - .03
    for x in (-1, 1):
        for y in (-1, 1): out.append(box(x * k, y * k, .86, .075, .075, 1.38, 'timber'))
    for s in (-1, 1): out += [box(0, s * (k + .005), z, 1.44, .05, .12, 'timber') for z in (.24, 1.5)] + [box(s * (k + .005), 0, z, .05, 1.44, .12, 'timber') for z in (.24, 1.5)]
    out += [box(x, 0, .075, .12, 1.6, .15, 'timber') for x in (-.6, .6)] + [box(0, -k, .87, 1.72, .04, .11, 'timber', rot=(0, 37, 0))]
    return out, [run(.5, -.8, 1.4, .2, 1, .6), run(-.8, .3, 1.5, .2, 1.1, .7)], 1.2


def sign():
    out = [bar((s * .36, .03, -.1), (s * .37, .03, 1.62), .055, .055, 'painted', cap=not FAR) for s in (-1, 1)]
    out.append(hk.box((.9, .02, 1.2), 0 if FAR else .008, 'signface', T((0, -.012, 1.02 + .02)) @ turned(y=1.1)))
    out += near(lambda: [box(0, .012, z, .8, .02, .05, 'painted') for z in (.72, 1.4)])
    return out, [run(s * .36, -.03, 1.42, .05, .5, .9) for s in (-1, 1)], 1


def pallet(x, y, w, d, a):
    m = T((x, y, 0)) @ turned(z=a)
    if FAR: return []
    return moved([box(0, (k - 1) * (d / 2 - .06), .05, w, .1, .1, 'timber') for k in range(3)] + [box(-w / 2 + .08 + (w - .16) * k / 3, 0, .118, .15, d, .03, 'timber') for k in range(4)], m)


def stores():
    out, rnd = [], random.Random(4)
    for k, (x, y, w, d, h, a) in enumerate(((-1.95, .75, 1.5, 1.3, 1.45, 3), (-.15, .95, 1.4, 1.3, 1.1, -4), (-2.05, -1.05, 1.45, 1.3, .85, 8))):
        out += pallet(x, y, w, d, a)
        m = T((x, y, 0)) @ turned(z=a)
        out += moved([drape(w - .08, d - .08, h, k + 1, n=22, foot=0 if FAR else .15)] + near(lambda: [box(0, 0, .155, w - .03, d - .03, .05, 'timber')]), m)
        # two ropes over it
        out += near(lambda: moved([rod([(q, -d / 2 - .07, .2), (q, -d / 2 - .015, h * .55), (q, -d / 2 + .02, h - .03), (q + .02, 0, h + .05), (q, d / 2 - .02, h - .03), (q, d / 2 + .015, h * .55), (q, d / 2 + .07, .2)], .012, 3, 'timber', cap=False) for q in (-w * .23, w * .25)], m))
    # sawn timber on bearers, not quite in line
    for j in range(4 if not FAR else 1):
        for i in range(4 if not FAR else 1):
            if FAR: out.append(box(1.75, 1.35, .45, .95, 3.1 * .8, .7, 'timber')); continue
            if (j, i) == (3, 3): continue
            out.append(box(1.35 + .24 * i + rnd.uniform(-.015, .015), .75 + rnd.uniform(-.09, .09), .17 + .13 * j, .215, 2.7 + rnd.uniform(-.15, .1), .085, 'timber', rot=(0, 0, rnd.uniform(-1, 1))))
        out += near(lambda: [box(1.71, y, .105 + .13 * j - .0, 1.05, .07, .045 if j else .13, 'timber', rot=(0, 0, 2)) for y in (-.2, 1.7)])
    # drums: three up, one over
    for x, y, a in ((.1, -1.15, 0), (.72, -1.3, 40), (.45, -.62, 100)): out += drum(T((x, y, 0)) @ turned(z=a, x=.6), sides=12)
    out += drum(T((1.55, -1.45, .295)) @ turned(z=24) @ turned(x=90) @ T((0, 0, -.44)), 'rust', 12)
    # the hose reel on its stand
    m = T((2.62, -.95, .62)) @ turned(z=-18) @ turned(y=90)
    out.append(lathe([(0, -.2), (.35, -.2), (.4, -.14), (.36, -.07), (.41, 0), (.36, .07), (.4, .14), (.35, .2), (0, .2)] if not FAR else [(0, -.22), (.42, -.2), (.42, .2), (0, .22)], 16, 'rubber', m))
    def reel():
        o = []
        for s in (-1, 1):
            o.append(rod([(.5 * cos(tau * k / 12), .5 * sin(tau * k / 12), s * .25) for k in range(12)], .02, 3, 'painted', closed=True, matrix=m))
            o += [rod([(-.5 * cos(a), -.5 * sin(a), s * .25), (.5 * cos(a), .5 * sin(a), s * .25)], .015, 3, 'painted', matrix=m, cap=False) for a in (.3, 1.35, 2.4)]
            o += [rod([(0, 0, s * .32), (.6, q * .42, s * .32)], .025, 4, 'steel', matrix=m) for q in (-1, 1)]
        o.append(rod([(0, 0, -.36), (0, 0, .36)], .03, 4, 'steel', matrix=m))
        o.append(rod([(2.5, -1.38, .7), (2.42, -1.5, .3), (2.3, -1.62, .05), (1.9, -1.9, .035), (1.3, -2.0, .035), (.9, -1.85, .035)], .035, 4, 'rubber'))
        return o
    out += near(reel)
    return out, [run(-1.95, .1, 1.3, .3, 1, .5), run(.1, -1.42, .8, .1, .6, .9), run(.75, -1.58, .8, .1, .6, .8), run(-2, -1.75, .7, .3, .6, .5)], 1.6


def windsock():
    H = 6.75
    out = [lathe([(.085, 0), (.08, 1), (.07, 3), (.055, H), (0, H + .02)] if not FAR else [(.08, 0), (.05, H)], 8 if not FAR else 10, 'painted')]
    out += [box(0, 0, .06, .7, .7, .2, 'concrete', .03)] + near(lambda: [bar((sx * .22, sy * .22, .17), (0, 0, .75), .02, .05, 'painted', cap=False) for sx in (-1, 1) for sy in (-1, 1)])
    # a ring on an arm that turns, braced; the sock hangs from it, tired
    r, cx, cz = .44, .62, 6.3
    n = 10 if not FAR else 5
    out += near(lambda: [rod([(cx + .02 * cos(tau * k / 12), r * cos(tau * k / 12), cz + r * sin(tau * k / 12)) for k in range(12)], .018, 4, 'steel', closed=True), rod([(0, 0, cz + r), (cx, 0, cz + r)], .02, 4, 'steel'), rod([(0, 0, cz - r), (cx, 0, cz - r)], .02, 4, 'steel'), rod([(0, 0, cz + r + .3), (cx, 0, cz + r)], .012, 3, 'steel', cap=False), hk.lathe([(.05, H), (.06, H + .1), (.04, H + .2), (0, H + .22)], 6, 'lamp')])
    spine = [(cx, cz, 0, 1), (cx + .42, cz - .05, -14, .97), (cx + .82, cz - .26, -38, .88), (cx + 1.1, cz - .66, -62, .78), (cx + 1.22, cz - 1.15, -80, .68), (cx + 1.25, cz - 1.7, -88, .6), (cx + 1.24, cz - 2.3, -91, .5), (cx + 1.26, cz - 2.9, -87, .44)]
    if FAR: spine = [spine[0], spine[2], spine[4], spine[7]]
    rows = []
    for j, (x, z, a, k) in enumerate(spine):
        a = math.radians(a); squash = 1 - .5 * min(1, j / len(spine) * 1.5)
        row = []
        for i in range(n):
            t = tau * i / n
            q = r * k * (1 + (0 if FAR else .2 * j / 7 * cos(t * 3 + j)))
            u, v = q * cos(t) * (1.12 if j else 1), q * sin(t) * squash       # u across, v up in the ring's own plane
            row.append((x - v * sin(a), u, z + v * cos(a)))
        rows.append(row + [row[0]])
    sock = sheet(rows, 'canvas')
    sock.data.materials.append(hk.material('white'))
    sock.data.polygons.foreach_set('material_index', [(i // n) % 2 if not FAR else 0 for i in range(len(sock.data.polygons))])
    out.append(sock)
    if FAR: out.append(shell(rows[0][:-1], [tuple(range(n - 1, -1, -1))], 'canvas', closed=False))
    def inner(some):
        o = []
        for row in some:
            m = sum((Vector(p) for p in row[:-1]), Vector()) / n
            o.append([tuple(m + (Vector(p) - m) * .84) for p in row])
        return sheet(o, 'canvas', flip=True)
    out += near(lambda: [inner(rows[:3]), inner(rows[-2:])])
    return out, [run(.07, 0, 5.8, .2, 2, .7)], 1.5


# ---- all of it ------------------------------------------------------------------------------------------------------------------------------------------

PIECES = [('fence', fence, 450), ('gatehouse', gatehouse, 9000), ('truck', truck, 6000), ('tug', tug, 3000), ('bowser', bowser, 4500), ('tanks', tanks, 3500), ('hut', hut, 2500), ('mast', mast, 2500),
          ('flood', flood, 600), ('edge', edge, 150), ('cone', cone, 120), ('drum', drum_one, 250), ('crate', crate, 250), ('block', block, 120), ('sign', sign, 120), ('stores', stores, 3000), ('windsock', windsock, 500)]


FLOOR = dict(hut=.55, truck=.45, tug=.35, bowser=.35)


def lift(ob, floor):
    """No occlusion darker than `floor`: a vertex that happens to lie behind a shutter or a stake would else smear its dark over a metre of open wall."""
    data = ob.data.color_attributes[hk.MASKS].data
    col = np.zeros(len(data) * 4, np.float32); data.foreach_get('color', col)
    col[0::4] = floor + (1 - floor) * col[0::4]
    data.foreach_set('color', col)


def main():
    global FAR
    out, only = hk.args()[0], [a for a in hk.args()[1:] if a in [p[0] for p in PIECES]]   # the command's second word is a folder for downloads
    hk.reset()
    done = []
    for name, make, most in PIECES:
        if only and name not in only: continue
        for FAR in (False, True):
            parts, stains, reach = make()
            ob = hk.join(name + ('_far' if FAR else ''), parts)
            shade(ob)
            hk.bake_masks(ob, stains=stains, reach=reach * (.35 if FAR else 1), rays=48)   # a far face has no rows: a long reach would darken all of it
            lift(ob, FLOOR.get(name, .25))
            done.append(ob)
            n = hk.triangles(ob)
            if not FAR: whole = n
            print(f'YARD {ob.name}: {n} of {most if not FAR else round(most * .15)}' + (' OVER' if n > (most if not FAR else most * .15) else ''))
    hk.export_glb(done, os.path.join(out, 'yard.glb'))


if __name__ == '__main__': main()
