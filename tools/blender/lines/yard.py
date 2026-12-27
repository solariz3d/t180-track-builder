# tools/blender/lines/yard.py: THE SWITCHYARD'S PARTS. Portal, transformer, breaker, post insulator, control house, air shafts, lamp, fence, gatehouse.
#   blender -b --factory-startup -P tools/blender/lines/yard.py -- app/home/world/assets/lines [node ...]
# Writes yard.glb: every node and its `_far`. Heights and places below are Blender's (z up, front -y); the file's are (x, z, -y). See hubkit.py.
# WHERE WIRES MEET THEM (file x, y, z): gantry (-9 0 9, 11.5, 0); transformer (-2.2 0 2.2, 6.5, 1.05) and low side (-1.6 0 1.6, 5.35, -1.15);
# breaker (-3 0 3, 5.55, -2 and 2); post (0, 5.5, 0). The lamp's glass is at (0, 8.8, 1.75).
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
import numpy as np
from pylons import OCT, SQUARE, RAYS, T, between, heights, insulator, lift, loft, nut, plate, ribs, ring, shade
from mathutils import Matrix, Vector


# ---- makers ------------------------------------------------------------------------------------------------------------------------------------------

def spaced(a, b, step, edge=0):
    """Coordinates from a to b about `step` apart, set in by `edge` at both ends."""
    a, b = a + edge, b - edge
    n = max(1, math.ceil((b - a) / step - 1e-6))
    return [a + (b - a) * i / n for i in range(n + 1)]


def block(lo, hi, mat='concrete', step=.6, bevel=.02, skip=(), matrix=None):
    """A box from corner to corner with a grid on every face, so the masks have vertices, and one chamfer. `step` is one length or one per axis; `skip` names
    faces never seen: 'z-' the underside, and so on."""
    step = (step,) * 3 if isinstance(step, (int, float)) else step
    c = [spaced(lo[k], hi[k], step[k], bevel) for k in range(3)]
    ends = (lo, hi)
    verts, index, faces = [], {}, []
    mid = Vector([(a + b) / 2 for a, b in zip(lo, hi)])

    def vert(p):
        key = tuple(round(v, 5) for v in p)
        if key not in index: index[key] = len(verts); verts.append(key)
        return index[key]

    def face(ps):
        ids = [vert(p) for p in ps]
        n = (Vector(ps[1]) - Vector(ps[0])).cross(Vector(ps[2]) - Vector(ps[1]))
        if n.dot(sum((Vector(p) for p in ps), Vector()) / len(ps) - mid) < 0: ids.reverse()
        faces.append(ids)

    def put(k, a, u, b, v, w): p = [0] * 3; p[k], p[u], p[v] = a, b, w; return p
    gone = {('xyz'.index(s[0]), s[1] == '+') for s in skip}
    for k in range(3):
        u, v = [i for i in range(3) if i != k]
        for s in (0, 1):
            if (k, bool(s)) in gone: continue
            for i in range(len(c[u]) - 1):
                for j in range(len(c[v]) - 1):
                    face([put(k, ends[s][k], u, c[u][i + di], v, c[v][j + dj]) for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1))])
        if bevel:   # the four chamfers that run along axis k
            for su in (0, 1):
                for sv in (0, 1):
                    if (u, bool(su)) in gone or (v, bool(sv)) in gone: continue
                    iu, iv = c[u][-su], c[v][-sv]
                    for i in range(len(c[k]) - 1):
                        face([put(k, c[k][i], u, ends[su][u], v, iv), put(k, c[k][i + 1], u, ends[su][u], v, iv), put(k, c[k][i + 1], u, iu, v, ends[sv][v]), put(k, c[k][i], u, iu, v, ends[sv][v])])
    if bevel:
        for sx in (0, 1):
            for sy in (0, 1):
                for sz in (0, 1):
                    if {(0, bool(sx)), (1, bool(sy)), (2, bool(sz))} & gone: continue
                    e, i = (ends[sx][0], ends[sy][1], ends[sz][2]), (c[0][-sx], c[1][-sy], c[2][-sz])
                    face([(e[0], i[1], i[2]), (i[0], e[1], i[2]), (i[0], i[1], e[2])])
    return hk.mesh(verts, faces, mat, None, matrix)


def around(hx, hy, profile, mat='concrete', step=.6, up=None, corner=.04, top=True, matrix=None):
    """A wall carried round a rectangle of half sizes hx, hy: `profile` is (offset out, height) from the bottom up, so grooves, plinths and eaves come in one piece."""
    prof = hk.rounded(profile, up)
    c = corner
    plan = []
    for (x0, y0), (x1, y1), n in (((-hx + c, -hy), (hx - c, -hy), (0, -1)), ((hx, -hy + c), (hx, hy - c), (1, 0)), ((hx - c, hy), (-hx + c, hy), (0, 1)), ((-hx, hy - c), (-hx, -hy + c), (-1, 0))):
        L = math.hypot(x1 - x0, y1 - y0)
        k = max(1, math.ceil(L / step - 1e-6))
        for i in range(k + 1): plan.append((x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k, n))
    N, arc = len(plan), [0.0]
    for i in range(N): arc.append(arc[-1] + math.dist(plan[i][:2], plan[(i + 1) % N][:2]))
    verts, faces, uvs = [], [], []
    for o, z in prof:
        for x, y, n in plan:
            # the offset moves a side straight out; along a side the points spread so the corners stay square
            verts.append((x * (hx + o) / hx if n[0] == 0 else n[0] * (hx + o), y * (hy + o) / hy if n[1] == 0 else n[1] * (hy + o), z))
    for j in range(len(prof) - 1):
        flat = abs(prof[j + 1][1] - prof[j][1]) < .5 * abs(prof[j + 1][0] - prof[j][0])
        for i in range(N):
            k = (i + 1) % N
            ids = [j * N + i, j * N + k, (j + 1) * N + k, (j + 1) * N + i]
            faces.append(ids)
            if flat: uvs += [verts[q][:2] for q in ids]
            else: uvs += [(arc[i], prof[j][1]), (arc[i + 1], prof[j][1]), (arc[i + 1], prof[j + 1][1]), (arc[i], prof[j + 1][1])]
    if top:
        f = tuple((len(prof) - 1) * N + i for i in range(N)); faces.append(f); uvs += [verts[q][:2] for q in f]
    return hk.mesh(verts, faces, mat, uvs, matrix)


def groove(z, deep=.02, half=.025, at=0.0):
    """The line between two pours."""
    return [(at, z - half), (at - deep, z), (at, z + half)]


HOLES = []


def ties(places, matrix_of):
    """The holes of the shutter ties, as dark patches a little proud of the wall. Kept out of the bake: one lying on a vertex of the wall would blacken it."""
    HOLES.extend(hk.hollow(hk.lathe([(.032, .006), (0, .006)], 5, 'concrete', matrix_of(*p), nowear=True)) for p in places)


def facing(n):
    """The turn that stands local +Z on a wall whose outside looks along n."""
    return Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()


def bar(p, q, w, d, mat='steel', up=(0, 0, 1), cap=True):
    """A square bar between two points."""
    if (Vector(q) - Vector(p)).normalized().cross(Vector(up)).length < .05: up = (0, 1, 0)     # an upright one cannot keep its side up
    return hk.sweep([p, q], [(w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2), (-w / 2, -d / 2)], mat, up=up, cap=cap, nowear=True)


def finish(name, parts, stains=(), reach=3.0, angle=50, least=0):
    ob = hk.join(name, parts)
    (hk.shade if least else shade)(ob, angle)
    hk.bake_masks(ob, stains=stains, reach=reach, rays=RAYS)
    if HOLES:
        holes = hk.join('holes', HOLES); HOLES.clear()
        hk.shade(holes); hk.bake_masks(holes, ground=False, rays=1)
        ob = hk.join(name, [ob, holes])
    if least: return lift(ob, least)
    # a thin bar has vertices only at its ends, and those are buried in what holds it: keep the bar from going black all along
    me = ob.data
    n = len(me.polygons)
    thin, hole = np.zeros(n, bool), np.zeros(n, np.float32)
    me.attributes[hk.NOWEAR].data.foreach_get('value', thin)
    if hk.HOLLOW in me.attributes: me.attributes[hk.HOLLOW].data.foreach_get('value', hole)
    col = me.color_attributes[hk.MASKS].data
    v = np.zeros(len(col) * 4, np.float32); col.foreach_get('color', v)
    for f in me.polygons:
        if thin[f.index] and not hole[f.index]:
            for li in f.loop_indices: v[li * 4] = max(v[li * 4], .5)
    col.foreach_set('color', v)
    return ob


def sheds(p0, p1, n, r, core, sides=14, taper=1.0):
    """A ribbed post insulator: a thin sloping rib, then the core, n times. No end caps."""
    L = (Vector(p1) - Vector(p0)).length
    prof = [(core, 0)]
    for k in range(n):
        s, z = 1 - (1 - taper) * k / n, L * k / n
        prof += [(r * s, z + L / n * .34), (r * s * .97, z + L / n * .46), (core * s, z + L / n * .60), (core * s, z + L / n * .97)]   # a thin skirt with a rim, then the bare core: seen from beside it, a row of plates and not a saw
    return ribs(prof + [(core * taper, L)], sides, 'insulator', between(p0, p1))


# ---- gantry -------------------------------------------------------------------------------------------------------------------------------------------

def gantry():
    """Two pairs of leaning blades, and between them a three-chord girder that swells to the middle."""
    out, X, B = [], 14.45, 15.05
    rise = lambda x: .34 + .52 * (1 - (x / X) ** 2)          # how high the top chord stands over the bottom pair
    for s in (-1, 1):
        for e in (-1, 1):
            hs = [.3, .8, 1.5, 2.6, 5, 7.6, 10.4, 13.2, 15.5]
            y = lambda h: e * (.34 + 1.75 * (1 - (h - .3) / 15.2) ** 1.25)
            out.append(loft([(s * X, y(h), h) for h in hs], [(.24 - .006 * h, .3 - .009 * h) for h in hs], OCT))
            out.append(hk.roughen(block((s * X - .55, y(.3) - .75, -.8), (s * X + .55, y(.3) + .75, .3), 'concrete', (.5, .5, .4), .04, ('z-',)), .012, .5))
            out.append(hk.box((.86, 1.0, .05), .01, 'steel', T((s * X, y(.3), .325))))
            for q in (0, 90, 180, 270): out.append(plate([(.2, .02), (.38, .02), (.38, .07), (.2, .5)], .03, 'steel', T((s * X, y(.34), .33)) @ hk.turned(z=q)))
            out += [nut(T((s * X + i * .34, y(.3) + j * .41, .35)), .035, .035, .05) for i in (-1, 1) for j in (-1, 1)]
        for h in (3.4, 8.6):
            w = .34 + 1.75 * (1 - (h - .3) / 15.2) ** 1.25
            out.append(loft([(s * X, -w, h), (s * X, 0, h), (s * X, w, h)], [(.08, .13), (.05, .08), (.08, .13)], OCT, up=(0, 0, 1), cap=False))
        out.append(block((s * X - .3, -.6, 14.75), (s * X + .3, .6, 15.62), 'steel', 2, .04))
        # its ladder of pegs, and the earth strap down to the ground
        if s > 0: out += [hk.tube([(X + .1, -.34 - 1.75 * (1 - (h - .3) / 15.2) ** 1.25, h), (X + .42, -.34 - 1.75 * (1 - (h - .3) / 15.2) ** 1.25, h + .01)], .016, 3) for h in heights(2.4, 14.4, .9)]
        out.append(bar((s * (X - .24), -2.0, .3), (s * (X - .24), -1.36, 5), .012, .06, 'copper', up=(1, 0, 0)))
    xs = heights(-X, X, 1.605)
    top = [(x, 0, B + rise(x)) for x in xs]
    out.append(loft(top, [(.09, .09)] * len(xs), SQUARE, up=(0, 1, 0)))
    for e in (-1, 1):
        out.append(loft([(-X, e * .5, B), (X, e * .5, B)], [(.08, .08)] * 2, SQUARE, up=(0, 1, 0)))
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            mid = (a + b) / 2
            out.append(bar((a, e * .5, B), (mid, 0, B + rise(mid)), .06, .06, up=(0, 1, 0), cap=False))
            out.append(bar((mid, 0, B + rise(mid)), (b, e * .5, B), .06, .06, up=(0, 1, 0), cap=False))
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        out.append(bar((a, -.5, B), (a, .5, B), .06, .06, cap=False))
        out.append(bar((a, -.5 if i % 2 else .5, B), (b, .5 if i % 2 else -.5, B), .05, .05, cap=False))
    for x in (-9, 0, 9):
        out.append(hk.box((.22, 1.16, .1), 0, 'steel', T((x, 0, B - .08))))
        out.append(hk.box((.06, .22, .2), 0, 'steel', T((x, 0, B - .18))))
        out += insulator((x, 0, 14.92), (x, 0, 11.56), 13, .18, sides=12, ends=.16)
        out.append(ring(T((x, 0, 11.82)), .28, .03, 12, 3))
        out += [hk.tube([(x + s * .27, 0, 11.82), (x, 0, 11.6)], .016, 3, cap=False) for s in (-1, 1)]
        out.append(loft([(x, -.3, 11.54), (x, -.1, 11.5), (x, .1, 11.5), (x, .3, 11.54)], [(.05, .03), (.07, .08), (.07, .08), (.05, .03)], OCT, up=(0, 0, 1)))
    st = [dict(at=(s * X + dx, e * 2.09 + dy, .3), width=.2, length=.6) for s in (-1, 1) for e in (-1, 1) for dx, dy in ((.7, .3), (-.7, -.2), (.2, .75), (-.1, -.75))]
    return finish('gantry', out, st)


def gantry_far():
    out, X = [], 14.45
    for s in (-1, 1):
        for e in (-1, 1):
            out.append(loft([(s * X, e * 2.09, 0), (s * X, e * .95, 7), (s * X, e * .34, 15.4)], [(.24, .3), (.2, .24), (.16, .17)], SQUARE, cap=False))
            out.append(hk.box((1.4, 1.5, .6), 0, 'concrete', T((s * X, e * 2.09, 0))))
    xs = (-14.75, -7.5, 0, 7.5, 14.75)
    # the girder as a solid thin blade: open lattice would shimmer
    out.append(loft([(x, 0, 15.24 + .2 * (1 - (x / 15) ** 2)) for x in xs], [(.24 + .24 * (1 - (x / 15) ** 2), .3) for x in xs], SQUARE))
    out += [hk.sweep([(x, 0, 11.5), (x, 0, 15)], [(.14, -.14), (.14, .14), (-.14, .14), (-.14, -.14)], 'insulator', cap=False) for x in (-9, 0, 9)]
    return finish('gantry_far', out, least=.6)


# ---- transformer --------------------------------------------------------------------------------------------------------------------------------------

def fan(m, r, near=True):
    """A cooling fan looking along local +Z: its ring, blades, hub, and the guard's two hoops and spokes."""
    out = [hk.lathe([(r * .9, .16), (r * .9, 0), (r, 0), (r, .18), (r * .9, .18)], 12, 'painted', m)]
    out.append(hk.lathe([(r * .9, .03), (0, .03)], 12, 'dark', m))
    for k in range(5):
        a = math.tau * k / 5
        out.append(hk.mesh([(r * .15 * math.cos(a), r * .15 * math.sin(a), .06), (r * .86 * math.cos(a - .2), r * .86 * math.sin(a - .2), .05), (r * .86 * math.cos(a + .5), r * .86 * math.sin(a + .5), .13), (r * .2 * math.cos(a + .9), r * .2 * math.sin(a + .9), .12)],
                           [(0, 1, 2, 3)], 'steel', None, m, True))
    out.append(hk.lathe([(r * .2, .05), (r * .2, .15), (0, .17)], 6, 'steel', m))
    out.append(ring(m @ T((0, 0, .19)), .55 * r, .009, 11, 3))
    out += [hk.tube([m @ Vector((r * .97 * math.cos(a), r * .97 * math.sin(a), .19)), m @ Vector((-r * .97 * math.cos(a), -r * .97 * math.sin(a), .19))], .008, 3, cap=False) for a in (.3, 1.35, 2.4)]
    return out


def radiators(x0, x1, y0, y1, z0, z1, pitch):
    """A bank of thin pressed panels on two headers."""
    out = [hk.box((.02, y1 - y0, z1 - z0), 0, 'painted', T((x, (y0 + y1) / 2, (z0 + z1) / 2)) @ hk.turned(z=.5 * math.sin(x * 9))) for x in spaced(x0, x1, pitch)]
    for z in (z0 + .16, z1 - .16): out.append(hk.tube([(x0 - .1, (y0 + y1) / 2, z), (x1 + .1, (y0 + y1) / 2, z)], .085, 8, 'painted'))
    for y in (y0 + .06, y1 - .06): out.append(bar((x0, y, z0 - .02), (x1, y, z0 - .02), .05, .04, 'painted'))
    return out





def transformer():
    out = []
    F = .3                                          # the top of the plinth
    # the plinth: a kerb round a bed of gravel, a pad under the tank, and the two walls that hold a fire in
    for lo, hi in (((-6.2, -4.3, -.4), (6.2, -4.02, .36)), ((-6.2, 4.02, -.4), (6.2, 4.3, .36))):
        out.append(hk.roughen(block(lo, hi, 'concrete', (.6, .3, .36), .03, ('z-',)), .008, .6))
    out.append(block((-6.2, -4.05, .1), (6.2, 4.05, .2), 'gravel', 1.1, 0, ('z-', 'x-', 'x+', 'y-', 'y+')))
    hk.roughen(out[-1], .05, .5)
    out.append(hk.roughen(block((-3.3, -1.75, 0), (3.3, 1.75, F), 'concrete', (.6, .6, .3), .025, ('z-',)), .008, .5))
    for s in (-1, 1):
        prof = [(.06, -.4), (.06, .0), (.06, .42, .02), (0, .46), *groove(2.55), *groove(4.75), (0, 6.82), (.05, 6.84), (.05, 7.0, .015), (.03, 7.0)]
        w = around(.19, 4.35, prof, 'concrete', 1.1, .8, .03, matrix=T((s * 6.42, 0, 0)))
        out.append(hk.roughen(w, .012, 1.1))
        ties([(s * 6.42 + e * .19, y, z, e) for e in (-1, 1) for y in (-3.5, -1.75, 0, 1.75, 3.5) for z in (.95, 2.0, 3.1, 4.2, 5.3, 6.4)], lambda x, y, z, e: T((x, y + .04 * math.sin(z * 9), z)) @ facing((e, 0, 0)))
    # rails and the tank on its skid, its walls stiffened by ribs
    for y in (-.75, .75): out.append(block((-3.2, y - .06, F), (3.2, y + .06, F + .14), 'steel', 2, .01, ('z-',)))
    out.append(block((-2.75, -1.2, F + .14), (2.75, 1.2, F + .36), 'steel', 1.2, .015))
    tank = around(2.7, 1.2, [(-.1, F + .34), (0, F + .36), (0, 3.62), (.13, 3.62), (.13, 3.74), (.1, 3.8), (-.35, 3.96)], 'painted', .6, .7, .16)
    out.append(tank)
    for x in spaced(-2.35, 2.35, .6):
        for e in (-1, 1): out.append(hk.box((.07, .13, 2.75), 0, 'painted', T((x, e * 1.24, 2.12))))
    for y in (-.8, 0, .8):
        for s in (-1, 1): out.append(hk.box((.13, .07, 2.75), 0, 'painted', T((s * 2.74, y, 2.12))))
    for x in spaced(-2.7, 2.7, .9):
        for e in (-1, 1): out.append(nut(T((x, e * 1.275, 3.76)), .03, .03))
    # the radiators, front and back, hung on pipes from the tank, with fans blowing across them
    for e in (-1, 1):
        for x0, x1 in ((-2.75, -.2), (.2, 2.75)):
            y0, y1 = sorted((e * 1.62, e * 2.5))
            out += radiators(x0, x1, y0, y1, 1.0, 3.55, .175)
            for z in (1.16, 3.39):
                for x in (x0 + .55, x1 - .55):
                    out.append(hk.tube([(x, e * 1.15, z), (x, e * 1.7, z)], .075, 6, 'painted', cap=False))
                    if e < 0: out.append(hk.lathe([(.13, 0), (.13, .05), (.08, .05)], 7, 'steel', T((x, e * 1.36, z)) @ facing((0, e, 0))))
                
            for x in (x0 + .6, x1 - .6):
                if e < 0:
                    for z in (1.68, 2.86): out += fan(T((x, e * 2.56, z)) @ facing((0, e, 0)), .54)
                else: out.append(hk.lathe([(.5, 0), (.54, .16), (.46, .16), (.44, .03)], 10, 'painted', T((x, e * 2.56, 2.3)) @ facing((0, e, 0)))); out.append(hk.lathe([(.45, .04), (0, .04)], 12, 'dark', T((x, e * 2.56, 2.3)) @ facing((0, e, 0)))); out += [ring(T((x, e * 2.7, 2.3)) @ facing((0, 1, 0)), q, .011, 9, 3) for q in (.25,)]
            for x in (x0 + .05, x1 - .05): out.append(bar((x, e * 2.42, .2), (x, e * 2.42, 1.0), .1, .1, 'steel'))
    # the oil tank up on its frame, and the pipe down to the lid with the gas relay in it
    cz = 5.15
    can = [(0, 0), (.36, .03), (.5, .1), (.55, .2), (.55, 3.3), (.5, 3.4), (.36, 3.47), (0, 3.5)]
    out.append(hk.lathe(can, 16, 'painted', T((3.95, -1.95, cz)) @ facing((0, 1, 0)), step=.7))
    for y in (-1.2, .8):
        out.append(hk.lathe([(.56, 0), (.58, 0), (.58, .09), (.56, .09)][1:3], 16, 'steel', T((3.95, y, cz)) @ facing((0, 1, 0))))
        for d in (-.42, .42): out.append(bar((3.95 + d * 1.25, y + .045, F - .1), (3.95 + d, y + .045, cz - .3), .1, .1, 'steel', up=(0, 1, 0)))
        out.append(bar((3.4, y + .045, 2.6), (4.5, y + .045, 2.6), .08, .08, 'steel'))
        out.append(bar((3.45, y + .045, .5), (4.4, y + .045, 2.5), .05, .05, 'steel', cap=False))
    out.append(hk.tube(hk.fillet([(3.95, 0, cz - .5), (3.95, 0, 4.25), (2.2, .3, 4.12), (2.2, .3, 3.85)], .16, 4), .06, 8, 'painted'))
    out.append(hk.box((.3, .2, .24), .02, 'yellow', T((3.0, .13, 4.2))))
    out.append(hk.lathe([(.16, 0), (.16, .05), (0, .05)], 12, 'white', T((3.95, -1.97, cz - .05)) @ facing((0, -1, 0))))
    out.append(hk.tube(hk.fillet([(4.2, .9, cz - .4), (4.35, .9, 3.6), (4.35, .9, 1.4)], .1, 3), .03, 6, 'painted'))
    out.append(hk.lathe([(0, 1.0), (.09, 1.03), (.09, 1.4), (0, 1.43)], 8, 'glass', T((4.35, .9, 0))))
    # three tall bushings on turrets, fanned like fingers, and three short ones behind
    for x in (-2.2, 0, 2.2):
        foot, tip = Vector((x * .8, -.55, 3.8)), Vector((x, -1.05, 6.5))
        d = (tip - foot).normalized()
        m = between(foot, tip)
        out.append(hk.lathe([(.34, -.1), (.34, .42), (.4, .42), (.4, .5), (.26, .52), (.2, .62)], 12, 'painted', m))
        out += [nut(m @ T((.365 * math.cos(a), .365 * math.sin(a), .5)), .025, .025) for a in (math.tau * i / 6 for i in range(6))]
        out.append(sheds(foot + d * .62, tip - d * .3, 13, .25, .125, 16, .74))
        out.append(hk.lathe([(.12, 0), (.14, .06), (.14, .14), (.05, .17), (.04, .3), (0, .3)], 10, 'copper', between(tip - d * .3, tip)))
        out.append(ring(between(tip - d * .34, tip), .3, .026, 14, 3))
    for x in (-1.6, 0, 1.6):
        foot, tip = Vector((x, .7, 3.85)), Vector((x, 1.15, 5.35))
        d = (tip - foot).normalized()
        out.append(hk.lathe([(.24, -.1), (.24, .22), (.28, .22), (.28, .28), (.14, .3)], 10, 'painted', between(foot, tip)))
        out.append(sheds(foot + d * .3, tip - d * .18, 7, .19, .09, 14, .85))
        out.append(hk.lathe([(.07, 0), (.07, .1), (.035, .12), (.035, .18), (0, .18)], 8, 'copper', between(tip - d * .18, tip)))
    # the control box, its pipes of cable, the tap changer, the ladder, the drain cock
    out.append(hk.box((.5, 1.25, 1.75), .02, 'painted', T((-3.18, .1, 1.75)), cuts=2))
    for y in (-.2, .4): out.append(hk.box((.02, .56, 1.6), .008, 'painted', T((-3.435, y, 1.75))))
    out.append(hk.box((.05, .03, .16), .006, 'dark', T((-3.46, .06, 1.75))))
    for i in range(4): out.append(hk.tube(hk.fillet([(-3.2, -.25 + .16 * i, .9), (-3.2, -.25 + .16 * i, .45), (-3.2 - .3 - .12 * i, -.25 + .16 * i, .12)], .12, 3), .03, 6, 'dark'))
    out.append(hk.lathe([(.36, .6), (.36, 3.1), (.42, 3.1), (.42, 3.2), (0, 3.28)], 14, 'painted', T((3.12, .5, 0))))
    for y in (-.95, -.55): out.append(bar((-2.98, y, .4), (-2.98, y, 4.5), .05, .02, 'steel'))
    out += [hk.tube([(-2.98, -.95, z), (-2.98, -.55, z)], .014, 4, cap=False) for z in heights(.7, 3.7, .3)]
    out.append(hk.tube(hk.fillet([(2.6, -1.1, .85), (2.6, -1.42, .85), (2.6, -1.42, .3)], .08, 3), .045, 6, 'steel'))
    out.append(ring(T((2.6, -1.5, .85)) @ facing((0, -1, 0)), .11, .014, 10, 4, 'yellow'))
    for x in (-2.5, 2.5): out.append(hk.lathe([(.1, 0), (.1, .5), (.16, .5), (.16, .56), (0, .62)], 8, 'steel', T((x, .5, 3.8))))
    # bollards at the front corners, where a truck would hit it
    for x in (-5.6, -2.9, 2.9, 5.6): out += bollard(x, -4.95, 1.0)
    st = [dict(at=(x, -1.2, 3.6), width=.12, length=2.6, strength=.7) for x in (-2.1, .1, 1.9)] + [dict(at=(x, 1.2, 3.6), width=.14, length=2.2, strength=.7) for x in (-1, 1.5)]
    st += [dict(at=(s * 6.42 + e * .22, y, 6.9), width=w, length=l, strength=k) for s in (-1, 1) for e in (-1, 1) for y, w, l, k in ((-3.6, .3, 3, .6), (-1.3, .22, 2.2, .5), (.6, .35, 3.8, .6), (2.9, .25, 2.6, .55))]
    st += [dict(at=(s * 6.42 + e * .22, y, 2.55), width=.2, length=1.8, strength=.7) for s in (-1, 1) for e in (-1, 1) for y in (-2.4 * s, 1.7 * e)]
    st += [dict(at=(x, -4.3, .36), width=.3, length=.6, strength=.6) for x in (-4, -.8, 2.2, 5)] + [dict(at=(2.6, -1.5, .3), width=.6, length=1.6, dir=(0, -1, -.05), strength=.9)]
    return finish('transformer', out, st)


def bollard(x, y, h=1.0, r=.09, sides=8):
    return [hk.lathe([(r, -.2), (r, h * .5), (r, h - .05), (r * .7, h - .01), (0, h)], sides, 'yellow', T((x, y, 0)) @ hk.turned(1.5 * math.sin(x * 7), 1.5 * math.cos(y * 5 + x)))]


def transformer_far():
    out = [hk.box((12.4, 8.6, .7), 0, 'concrete', T((0, 0, 0)))]
    for s in (-1, 1): out.append(block((s * 6.42 - .22, -4.38, 0), (s * 6.42 + .22, 4.38, 7), 'concrete', (9, 4.4, 2.4), 0, ('z-',)))
    out.append(block((-2.75, -1.25, .35), (2.75, 1.25, 3.85), 'painted', (9, 9, 1.8), 0, ('z-',)))
    for e in (-1, 1): out += [hk.box((2.6, .95, 2.6), 0, 'painted', T((x, e * 2.08, 2.3))) for x in (-1.47, 1.47)]
    out.append(hk.lathe([(0, 0), (.55, .1), (.55, 3.4), (0, 3.5)], 8, 'painted', T((3.95, -1.95, 5.15)) @ facing((0, 1, 0))))
    out += [bar((3.95, y, .3), (3.95, y, 4.7), .3, .14, 'steel', cap=False) for y in (-1.2, .8)]
    out += [hk.lathe([(.3, 0), (.25, .6), (.14, 2.7), (0, 2.75)], 5, 'insulator', between((x * .8, -.55, 3.8), (x, -1.05, 6.5))) for x in (-2.2, 0, 2.2)]
    out += [hk.lathe([(.2, 0), (.12, 1.5), (0, 1.55)], 4, 'insulator', between((x, .7, 3.85), (x, 1.15, 5.35))) for x in (-1.6, 0, 1.6)]
    return finish('transformer_far', out, least=.4)


# ---- breaker ------------------------------------------------------------------------------------------------------------------------------------------

def breaker():
    """Three hammers in a row: a steel stand, a ribbed post, and across its head two chambers lying along the wires."""
    out = []
    for x in (-3, 0, 3):
        out.append(hk.roughen(block((x - .55, -.8, -.5), (x + .55, .8, .28), 'concrete', (.55, .55, .4), .035, ('z-',)), .012, .5))
        for sx in (-1, 1):
            for sy in (-1, 1):
                out.append(bar((x + sx * .36, sy * .56, .28), (x + sx * .22, sy * .24, 2.42), .09, .09, 'steel', up=(0, 1, 0), cap=False))
                out.append(hk.box((.2, .2, .03), 0, 'steel', T((x + sx * .36, sy * .56, .295))))
                out.append(nut(T((x + sx * .43, sy * .63, .31)), .026, .03, .04))
        for h0, h1 in ((.45, 1.35), (1.35, 2.2)):
            f = lambda h: (.36 - .14 * (h - .28) / 2.14, .56 - .32 * (h - .28) / 2.14)
            (a0, b0), (a1, b1) = f(h0), f(h1)
            for e in (-1, 1):
                out.append(bar((x - a0, e * b0, h0), (x + a1, e * b1, h1), .05, .05, 'steel', up=(0, 1, 0), cap=False))
                out.append(bar((x + e * a0, -b0, h0), (x + e * a1, b1, h1), .05, .05, 'steel', up=(1, 0, 0), cap=False))
        out.append(hk.box((.66, .74, .12), .015, 'steel', T((x, 0, 2.46))))
        out.append(hk.lathe([(.24, 2.52), (.24, 2.66), (.3, 2.66), (.3, 2.72), (.17, 2.74)], 12, 'painted', T((x, 0, 0))))
        out.append(sheds((x, 0, 2.74), (x, 0, 5.12), 14, .25, .14, 14, .9))
        out.append(hk.lathe([(.16, 5.12), (.26, 5.14), (.26, 5.2), (.2, 5.24), (.24, 5.34), (.24, 5.74), (.16, 5.84), (0, 5.86)], 12, 'painted', T((x, 0, 0))))
        for e in (-1, 1):
            z = 5.55
            out.append(hk.lathe([(.17, 0), (.17, .22), (.24, .22), (.24, .28), (.12, .3)], 10, 'painted', T((x, e * .15, z)) @ facing((0, e, 0))))
            out.append(sheds((x, e * .44, z), (x, e * 1.6, z), 8, .22, .12, 14))
            out.append(hk.lathe([(.13, 0), (.2, .03), (.2, .16), (.1, .2), (0, .2)], 10, 'painted', T((x, e * 1.6, z)) @ facing((0, e, 0))))
            out.append(hk.box((.12, .26, .03), 0, 'copper', T((x, e * 1.88, z))))
            out.append(ring(T((x, e * 1.52, z)) @ facing((0, 1, 0)), .37, .03, 12, 3))
            out += [hk.tube([(x + .36 * math.cos(a), e * 1.52, z + .36 * math.sin(a)), (x + .18 * math.cos(a), e * 1.66, z + .18 * math.sin(a))], .014, 3, cap=False) for a in (.8, 2.35, 5.5)]
        # the rod that throws the switch
        out.append(hk.tube([(x + .1, 0, 1.52), (x + .1, 0, 2.45)], .025, 6, 'steel'))
    # one shaft throws all three, worked from a cabinet
    out.append(hk.tube([(-3.4, 0, 1.52), (3.6, 0, 1.52)], .045, 8, 'steel'))
    for x in (-3, 0, 3): out.append(hk.box((.16, .22, .22), .02, 'yellow', T((x + .1, 0, 1.52))))
    out.append(block((-4.35, -.34, .78), (-3.5, .34, 2.12), 'painted', .5, .02))
    out.append(hk.box((.74, .02, 1.2), .008, 'painted', T((-3.92, -.35, 1.45))))
    out.append(hk.box((.03, .04, .18), .006, 'dark', T((-3.64, -.375, 1.45))))
    out.append(hk.box((1.0, .84, .05), .01, 'painted', T((-3.92, 0, 2.15)) @ hk.turned(x=4)))
    out += [bar((-3.92 + i * .32, j * .24, 0), (-3.92 + i * .32, j * .24, .8), .07, .07, 'steel', cap=False) for i in (-1, 1) for j in (-1, 1)]
    out.append(hk.roughen(block((-4.5, -.55, -.4), (-3.62, .55, .12), 'concrete', .5, .025, ('z-',)), .01, .5))
    out += [hk.tube(hk.fillet([(-4.1 + .13 * i, .2, .8), (-4.1 + .13 * i, .2, .3), (-4.1 + .13 * i, .2, .05)], .05, 2), .03, 6, 'dark') for i in range(3)]
    # the gas pipe along the stands, and a box end to make up the width
    out.append(hk.tube(hk.fillet([(-3.5, .2, 1.8), (-3.1, .3, 1.9), (3.1, .3, 1.9), (3.1, .1, 2.45)], .08, 3), .018, 5, 'copper'))
    out.append(bar((3.6, 0, 1.3), (4.4, 0, 1.3), .1, .1, 'steel'))
    out.append(block((4.1, -.2, .95), (4.5, .2, 1.7), 'painted', .5, .015))
    out.append(bar((4.3, 0, 0), (4.3, 0, .97), .09, .09, 'steel', cap=False))
    out.append(hk.tube([(3.5, 0, 1.52), (4.12, 0, 1.52)], .045, 8, 'steel'))
    st = [dict(at=(x + dx, dy, .28), width=.14, length=.5) for x in (-3, 0, 3) for dx, dy in ((.5, -.8), (-.4, -.8), (.55, .5), (-.55, -.4), (.3, .8))]
    return finish('breaker', out, st)


def breaker_far():
    out = []
    for x in (-3, 0, 3):
        out.append(hk.lathe([(.62, 0), (.36, 2.5)], 4, 'steel', T((x, 0, 0)) @ hk.turned(z=45)))
        out.append(hk.lathe([(.22, 2.5), (.19, 5.3)], 6, 'insulator', T((x, 0, 0))))
        out.append(hk.lathe([(0, 0), (.17, .1), (.24, 1.7), (.24, 2.1), (.17, 3.7), (0, 3.8)], 6, 'insulator', T((x, -1.9, 5.55)) @ facing((0, 1, 0))))
        out.append(hk.box((.5, .5, .72), 0, 'painted', T((x, 0, 5.5))))
    out.append(hk.box((.86, .7, 2.1), 0, 'painted', T((-3.92, 0, 1.1))))
    out.append(hk.box((.4, .4, 1.7), 0, 'painted', T((4.3, 0, .85))))
    return finish('breaker_far', out, least=.5)


# ---- post, lamp, fence --------------------------------------------------------------------------------------------------------------------------------

def post():
    out = [hk.box((.9, .9, .5), 0, 'concrete', T((0, 0, -.05)))]
    out.append(hk.lathe([(.3, .2), (.3, .24), (.15, .24), (.12, 2.6), (.24, 2.6), (.24, 2.68), (0, 2.68)], 8, 'steel'))
    out.append(sheds((0, 0, 2.68), (0, 0, 5.3), 10, .2, .11, 14, .88))
    out.append(hk.lathe([(.13, 5.3), (.13, 5.38), (.06, 5.4), (.06, 5.5), (0, 5.5)], 6, 'steel'))
    return finish('post', out, [dict(at=(x, y, .2), width=.14, length=.4) for x, y in ((.45, .1), (-.45, -.1), (.1, -.45), (-.1, .45))])


def post_far():
    out = [hk.box((.9, .9, .4), 0, 'concrete'), hk.lathe([(.16, .2), (.13, 2.68)], 5, 'steel'), hk.lathe([(.18, 2.68), (.15, 5.5), (0, 5.5)], 5, 'insulator')]
    return finish('post_far', out, least=.5)


def lamp():
    out = [hk.lathe([(.32, -.4), (.32, .28), (.28, .32), (0, .32)], 8, 'concrete')]
    out.append(hk.box((.36, .36, .03), 0, 'painted', T((0, 0, .335))))
    out += [nut(T((i * .14, j * .14, .35)), .025, .03) for i in (-1, 1) for j in (-1, 1)]
    path = [(0, 0, .33), (0, 0, 1.2), (0, 0, 3), (0, 0, 5.5), (0, 0, 7.6), (0, -.08, 8.3), (0, -.34, 8.72), (0, -.8, 8.93), (0, -1.35, 8.98)]
    out.append(loft(path, [(r, r) for r in (.115, .11, .1, .085, .072, .066, .06, .054, .05)], [(math.cos(a), math.sin(a)) for a in (math.tau * i / 8 for i in range(8))], 'painted', up=(1, 0, 0), cap=False))
    out.append(hk.box((.13, .05, .42), 0, 'steel', T((0, -.105, 1.0))))
    out.append(loft([(0, -1.2, 8.93), (0, -1.36, 8.92), (0, -2.1, 8.88), (0, -2.2, 8.86)], [(.07, .05), (.17, .08), (.17, .07), (.12, .03)], SQUARE, 'painted', up=(0, 0, 1)))
    out.append(hk.box((.27, .66, .05), 0, 'lampglass', T((0, -1.75, 8.81))))
    return finish('lamp', out, [dict(at=(x, y, .3), width=.12, length=.5) for x, y in ((.3, 0), (0, -.3), (-.2, .2))])


def lamp_far():
    out = [hk.lathe([(.14, 0), (.1, 7.8)], 4, 'painted'), bar((0, 0, 7.7), (0, -.5, 8.85), .18, .18, 'painted', up=(1, 0, 0), cap=False), bar((0, -.4, 8.85), (0, -2.2, 8.9), .3, .15, 'painted'),
           hk.box((.27, .66, .05), 0, 'lampglass', T((0, -1.75, 8.79)))]
    return finish('lamp_far', out, least=.6)


def fence():
    out = []
    for x in (-6, -3, 0, 3, 6):
        out.append(hk.tube([(x, 0, -.3), (x, 0, 2.42), (x, -.3, 2.8)], .038, 5, 'painted'))
        out.append(hk.lathe([(.17, -.2), (.15, .06), (0, .09)], 6, 'concrete', T((x, 0, 0))))
    for z, r in ((2.4, .024), (.1, .02)): out.append(hk.tube([(-6, -.03, z), (6, -.03, z)], r, 4, 'painted', cap=False))
    rnd = random.Random(4)
    for k in (.3, .64, .97):   # three strands on the arms, sagging a little in every bay
        path = [(x, -.3 * k, 2.42 + .38 * k - (.045 + .03 * rnd.random() if x % 3 else 0)) for x in (-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6)]
        out.append(hk.tube(path, .008, 3, 'steel', cap=False))
    xs, zs = spaced(-6, 6, 1.5), (.06, .5, 1.3, 2.4)
    v = [(x, -.055, z) for z in zs for x in xs]
    n = len(xs)
    f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n - 1)]
    out.append(hk.mesh(v, f, 'mesh', [(v[q][0], v[q][2]) for a in f for q in a], nowear=True))
    return finish('fence', out)


def fence_far():
    out = [hk.lathe([(.06, 0), (.06, 2.75)], 3, 'painted', T((x, 0, 0))) for x in (-6, -3, 0, 3, 6)] + [bar((-6, 0, 2.4), (6, 0, 2.4), .08, .08, 'painted', cap=False)]
    out.append(hk.mesh([(-6, -.055, .06), (6, -.055, .06), (6, -.055, 2.4), (-6, -.055, 2.4)], [(0, 1, 2, 3)], 'mesh', [(-6, .06), (6, .06), (6, 2.4), (-6, 2.4)]))
    return finish('fence_far', out, least=.6)


# ---- control house ------------------------------------------------------------------------------------------------------------------------------------

def hood(x0, x1, z0, z1, y, out_by=.42, t=.13, fins=()):
    """A slot window: a concrete box standing out of the wall, the glass at its back. Seen from the front it is a deep hole, and no wall is cut."""
    parts = [block((x0 - t, y - out_by, z1), (x1 + t, y + .05, z1 + t), 'concrete', (1.3, 1, 1), .012, ('y+',)), block((x0 - t, y - out_by * .8, z0 - t), (x1 + t, y + .05, z0), 'concrete', (1.3, 1, 1), .012, ('y+',))]
    parts += [block((x - t / 2, y - out_by * .92, z0 - .005), (x + t / 2, y + .05, z1 + .005), 'concrete', 1, .012, ('y+', 'z-', 'z+')) for x in (x0 - t / 2, x1 + t / 2, *fins)]
    n = max(2, round((x1 - x0) / 1.05))
    xs = heights(x0, x1, (x1 - x0) / n)
    v = [(x, y - .02, z) for z in (z0, z1) for x in xs]
    parts.append(hk.mesh(v, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], 'glass'))
    parts += [hk.box((.045, .05, z1 - z0), 0, 'dark', T((x, y - .035, (z0 + z1) / 2))) for x in xs[1:-1]]
    return parts


def house():
    out, W, D = [], 9.7, 3.75                                    # half sizes of the walls; the roof reaches 11 by 5
    prof = [(.1, -.4), (.1, 0), (.1, .32, .02), (0, .36), *groove(1.52), *groove(2.72), (0, 3.6)]
    out.append(hk.roughen(around(W, D, prof, 'concrete', 1.1, .7, .05, top=False), .01, .9))
    # the roof: a soffit that thins toward the edge, a drip, the deep face of the planter, and earth inside it
    roof = [(0.0, 3.52), (.65, 3.62), (1.16, 3.72), (1.16, 3.755), (1.25, 3.74), (1.25, 3.76), (1.25, 4.2), (1.232, 4.22), (1.25, 4.24), (1.25, 4.97, .02), (1.08, 5.0, .02), (1.08, 4.78)]
    out.append(hk.roughen(around(W, D, roof, 'concrete', 1.1, .5, .05, top=False), .008, .8))
    earth = around(W, D, [(1.09, 4.8), (.5, 4.84), (.06, 4.8)], 'sand', 1.8, None, .05, top=False)
    out.append(hk.roughen(earth, .05, .7))
    out.append(around(W, D, [(.08, 4.78), (.08, 5.0), (-.06, 5.0), (-.06, 4.35), (-1.2, 4.35)], 'concrete', 3.0, None, .04, top=False))
    out.append(block((-W + .9, -D + .9, 4.3), (W - .9, D - .9, 4.4), 'gravel', 2.2, 0, ('z-', 'x-', 'x+', 'y-', 'y+')))
    out += [block((x, -1.2, 4.3), (x + 1.9, .9, 4.98), 'painted', 2, .03, ('z-',)) for x in (3.2, 5.8)]
    # front: door in a deep porch, a long slot and a short one; one slot at each end
    y = -D
    out += hood(-1.4, 7.9, 1.75, 2.55, y, fins=(1.7, 4.8))
    out += hood(-8.7, -6.6, 1.75, 2.55, y)
    x = -4.2
    for s in (-1, 1): out.append(hk.roughen(block((x + s * .98 - .13, y - .85, -.2), (x + s * .98 + .13, y + .05, 2.9), 'concrete', (.4, .9, .6), .02, ('y+', 'z-')), .004, .5))
    out.append(hk.roughen(block((x - 1.11, y - 1.05, 2.72), (x + 1.11, y + .05, 2.98), 'concrete', (.5, .5, .4), .02, ('y+',)), .008, .5))
    out.append(hk.roughen(block((x - 1.35, y - 1.15, -.3), (x + 1.35, y + .05, .15), 'concrete', (.5, .5, .3), .02, ('y+', 'z-')), .008, .5))
    out.append(hk.box((1.5, .12, 2.5), .01, 'dark', T((x, y - .04, 1.4))))
    for s in (-1, 1):
        out.append(hk.box((.68, .06, 2.3), .012, 'painted', T((x + s * .35, y - .12, 1.32)), cuts=3))
        out.append(hk.box((.44, .03, .5), .006, 'louvre', T((x + s * .35, y - .155, .62))))
        out += [hk.box((.4, .03, .012), 0, 'louvre', T((x + s * .35, y - .172, .44 + .09 * i)) @ hk.turned(x=-35)) for i in range(5)]
        out += [hk.lathe([(.022, -.06), (.022, .06)], 6, 'steel', T((x + s * .7, y - .15, h))) for h in (.45, 1.3, 2.2)]
    out.append(hk.tube(hk.fillet([(x + .1, y - .15, 1.2), (x + .1, y - .23, 1.2), (x + .1, y - .23, 1.5), (x + .1, y - .15, 1.5)], .03, 2), .013, 5, 'steel'))
    out.append(hk.box((.36, .16, .1), .02, 'steel', T((x, y - 1.1, 2.62))))
    out.append(hk.box((.3, .12, .03), 0, 'lampglass', T((x, y - 1.1, 2.56))))
    for s in (-1, 1):   # end windows, turned from the front's
        for p in hood(-1.6, 1.6, 1.75, 2.55, -W): p.data.transform(Matrix.Rotation(s * math.pi / 2, 4, 'Z')); out.append(p)
    # water spouts through the roof edge, whose runs mark the face
    spouts = (-9.3, -1.9, 5.0)
    for sx in spouts:
        for e in (-1, 1): out.append(loft([(sx, e * 4.9, 4.5), (sx, e * 5.0, 4.49)], [(.13, .1)] * 2, SQUARE, 'dark', up=(0, 0, 1)))
    # behind: the cable ducts, out of the ground, up the wall and along under the eaves; two coolers on brackets
    yb = D
    for i, (x0, x1, z) in enumerate(((-8.2, 6.5, 3.05), (-7.4, 3.6, 2.7), (-6.6, 1.2, 2.35))):
        out.append(hk.strip([(x0, yb + .2, 0), (x0, yb + .2, z)], .24, .5, 'painted', up=(0, 1, 0), chamfer=.012))
        out.append(hk.strip([(x0 - .25, yb + .2, z), (x1, yb + .2, z)], .26, .24, 'painted', chamfer=.012))
        for k in heights(x0 + 1, x1 - .4, 2.4): out.append(hk.box((.05, .34, .32), 0, 'steel', T((k, yb + .17, z))))
        for h in (.8, 1.7): out.append(hk.box((.56, .3, .05), 0, 'steel', T((x0, yb + .19, h))))
        out.append(hk.box((.34, .3, .36), .015, 'painted', T((x1, yb + .17, z))))
    out.append(hk.roughen(block((-8.9, yb + .02, -.3), (-5.9, yb + .95, .26), 'concrete', .8, .03, ('z-', 'y-')), .01, .5))
    for i in range(4): out.append(hk.box((.7, .8, .05), .012, 'steel', T((-8.5 + .74 * i, yb + .5, .285)) @ hk.turned(z=1.2 * math.sin(i * 5))))
    for cx in (4.9, 7.2):
        out.append(hk.box((1.25, .62, 1.05), .03, 'painted', T((cx, yb + .42, 1.35))))
        out.append(hk.lathe([(.4, 0), (.4, .05), (.33, .05), (.32, .01), (0, .01)], 14, 'dark', T((cx - .12, yb + .73, 1.36)) @ facing((0, 1, 0))))
        out += [ring(T((cx - .12, yb + .78, 1.36)) @ facing((0, 1, 0)), r, .012, 9, 3) for r in (.2,)]
        for s in (-.5, .5): out.append(plate([(0, 0), (0, -.5), (.62, 0)], .04, 'steel', T((cx + s, yb + .03, .82)) @ hk.turned(z=90)))
        out.append(hk.tube(hk.fillet([(cx + .5, yb + .3, 1.85), (cx + .5, yb + .3, 2.3), (cx + .5, yb - .05, 2.3)], .08, 3), .035, 6, 'dark'))
    for i in range(3): ties([(X, s * D, z, s) for X in (-9.1, -5.7, -2.6, -.4, 2.6, 5.8, 8.9) for s in (-1, 1) for z in ((.75, 1.25, 3.05)[i],)], lambda x, y, z, s: T((x, y, z)) @ facing((0, s, 0)))
    st = [dict(at=(sx, e * 5.0, 4.42), width=.16, length=1.1, strength=1) for sx in spouts for e in (-1, 1)]
    st += [dict(at=(x, -5, 4.95), width=w, length=l, strength=k) for x, w, l, k in ((-7, .4, 1.2, .5), (-4.6, .2, 1, .55), (1.5, .5, 1.2, .5), (3.6, .2, .9, .6), (7.7, .35, 1.2, .55), (9.7, .3, 1, .5))]
    st += [dict(at=(x, -D, 1.6), width=.12, length=1.4, strength=.8) for x in (-8.85, -6.45, -1.55, 1.7, 4.8, 8.05)] + [dict(at=(x, -D, 2.7), width=.2, length=1.7, strength=.4) for x in (-5.8, 8.8)]
    st += [dict(at=(s * 11, y, 4.95), width=.35, length=1.2, strength=.5) for s in (-1, 1) for y in (-2.8, .4, 3)]
    st += [dict(at=(cx + s, D, .8), width=.12, length=.9, strength=.9) for cx in (4.9, 7.2) for s in (-.5, .5)]
    return finish('house', out, st)


def house_far():
    W, D = 9.7, 3.75
    out = [around(W, D, [(.1, 0), (0, .36), (0, 3.55), (1.16, 3.72), (1.25, 3.74), (1.25, 5.0), (1.08, 5.0), (1.08, 4.8)], 'concrete', 5, None, .05, top=False),
           around(W, D, [(1.09, 4.8), (.06, 4.8)], 'sand', 9, None, .05, top=False), around(W, D, [(.08, 4.8), (.08, 5.0), (-.06, 5.0), (-.06, 4.4)], 'concrete', 20, None, .05)]
    for x0, x1 in ((-1.4, 7.9), (-8.7, -6.6)): out.append(hk.box((x1 - x0, .3, .8), 0, 'glass', T(((x0 + x1) / 2, -D, 2.15))))
    for s in (-1, 1): out.append(hk.box((.3, 3.2, .8), 0, 'glass', T((s * W, 0, 2.15))))
    out += [hk.box((2.2, 1.9, .28), 0, 'concrete', T((-4.2, -D, 2.85))), hk.box((1.4, .3, 2.5), 0, 'painted', T((-4.2, -D, 1.3))), hk.box((13, .5, .95), 0, 'painted', T((-1.4, D, 2.7)))]
    out += [hk.box((1.9, 2.1, .6), 0, 'painted', T((x + .95, -.15, 4.68))) for x in (3.2, 5.8)]
    return finish('house_far', out, least=.45)


# ---- air shafts ---------------------------------------------------------------------------------------------------------------------------------------

# place, radius, height, the way its head looks (degrees in Blender's plan, -90 the front)
SHAFTS = dict(tall=(-3.1, 1.3, 1.7, 14.0, -60), wide=(3.4, .6, 2.25, 10.2, 0), slim=(-.6, -4.2, 1.3, 7.4, -150), low=(6.9, -4.3, 1.8, 5.0, 0))


def lifts(r, top, every=2.15):
    """A round shaft's profile with a groove at every pour, a foot sunk in the sand, and rows for the masks."""
    prof, z = [(r + .1, -1.0), (r + .1, 0), (r + .1, .28, .02), (r, .33)], 1.7
    while z < top - .7: prof += [(r, z - .03), (r - .025, z), (r, z + .03)]; z += every
    return prof + [(r, top - .12), (r, top)]     # a last row just under the head, so the dark beneath it stays there


def cowl(cx, cy, r, z0, top, deg, near):
    """A turned cowl: the shaft bends over in five lobster-back rings and opens into a flared mouth full of louvres."""
    n = 28 if near else 10
    a =  math.radians(deg); d = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-d.y, d.x, 0))
    # the flared lip, the highest point, comes to `top`
    R = r * 1.12
    zc = top - r * 1.28 - R
    c = Vector((cx, cy, zc)) + d * R
    turn = 82
    steps = [turn * i / 6 for i in range(7)] if near else [0, 30, 60, turn]
    r *= 1.012                                    # it sits over the shaft like a lid, a finger proud, so no gap shows
    rings = [(Vector((cx, cy, z)), Vector((0, 0, 1)), r) for z in (heights(z0 - .06, zc, .8)[:-1] if near else [z0 - .1])]
    for k, t in enumerate(steps):
        q = math.radians(t)
        rings.append((c - d * R * math.cos(q) + Vector((0, 0, R * math.sin(q))), d * math.sin(q) + Vector((0, 0, math.cos(q))), r * (1 + .06 * k / len(steps))))
    p, t, rr = rings[-1]
    rings += [(p + t * .4, t, rr * 1.08), (p + t * .75, t, rr * 1.2), (p + t * .82, t, rr * 1.2), (p + t * .82, t, rr * 1.06), (p + t * .3, t, rr * .96)]
    verts, faces, uvs = [], [], []
    for p, t, rr in rings:
        x, y = side, t.cross(side)
        verts += [p + (x * math.cos(math.tau * i / n) + y * math.sin(math.tau * i / n)) * rr for i in range(n)]
    s = [0.0]
    for (p, _, _), (q, _, _) in zip(rings, rings[1:]): s.append(s[-1] + max(.05, (q - p).length))
    for j in range(len(rings) - 1):
        for i in range(n):
            k = (i + 1) % n
            faces.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
            uvs += [(math.tau * r * i / n, z0 + s[j]), (math.tau * r * (i + 1) / n, z0 + s[j]), (math.tau * r * (i + 1) / n, z0 + s[j + 1]), (math.tau * r * i / n, z0 + s[j + 1])]
    out = [hk.mesh(verts, faces, 'concrete', uvs)]
    p, t, rr = rings[-1]
    u = t.cross(side)
    m = Matrix((side, u, t)).transposed().to_4x4(); m.translation = p
    out.append(hk.lathe([(rr * 1.01, .0), (0, .0)], n, 'dark', m, nowear=True))
    if near:
        for k in range(9):   # sloping blades across the mouth, each cut to the circle
            h = -rr + 2 * rr * (k + .5) / 9
            w = math.sqrt(max(0, rr * rr - h * h)) * .995
            out.append(hk.box((2 * w, .03, .26), 0, 'louvre', m @ T((0, h, .16)) @ hk.turned(x=38 if u.z < 0 else -38)))
        out += [hk.box((.05, 2 * rr * .98, .05), 0, 'steel', m @ T((x, 0, .33))) for x in (-rr * .4, rr * .4)]
        out.append(ring(m @ T((0, 0, .38)), rr * 1.0, .025, 28, 4, 'steel'))
    return out


def lantern(cx, cy, r, z0, z1, top, sides, fins, blades, near):
    """A louvred head: rings of sloping blades between concrete fins, under a thick cap."""
    m = T((cx, cy, 0))
    out = [hk.lathe([(r, z0), (r - .05, z0 + .02), (r * .74, z0 + .1), (r * .74, z1)], sides, 'dark', m)]
    n = blades
    for k in range(n):
        z = z0 + .16 + (z1 - z0 - .2) * k / n
        h = (z1 - z0 - .2) / n
        out.append(hk.lathe([(r * .78, z + h * .78), (r * .985, z), (r * .78, z + h * .95)] if near else [(r * .97, z), (r * .8, z + h)], sides, 'louvre', m))
    if near:
        for i in range(fins): out.append(block((r * .72, -.09, z0 - .02), (r * 1.05, .09, z1 + .02), 'concrete', (1, 1, .6), .015, matrix=m @ Matrix.Rotation(math.tau * (i + .3) / fins, 4, 'Z')))
    e = r * 1.16
    out.append(hk.lathe([(r * .7, z1), (r * 1.08, z1 + .03), (e, z1 + .14), (e, z1 + .16), (e, top - .22, .02), (e - .12, top - .16), (0, top)] if near else
                        [(r * .7, z1), (e, z1 + .14), (e, top - .2), (0, top)], sides, 'concrete', m, step=1.0 if near else None, segments=1))
    return out


def wall_line():
    """The low wall that ties the four together, in plan: a loose S from shaft to shaft, its ends running out into the sand."""
    p = [(-7.6, 4.3), (-5.4, 3.0), (-3.1, 1.3), (-1.0, -1.3), (-.6, -4.2)]
    q = [(-.6, -4.2), (1.3, -2.3), (3.4, .6), (5.6, -1.4), (6.9, -4.3), (8.8, -5.6)]
    def smooth(c, k):
        o = []
        for i in range(len(c) - 1):
            a, b, d, e = (Vector(c[max(0, min(len(c) - 1, i + j))]) for j in (-1, 0, 1, 2))
            for s in range(k): t = s / k; o.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3))
        return o + [Vector(c[-1])]
    return smooth, p, q


def vents():
    out, st = [], []
    S = SHAFTS
    x, y, r, top, deg = S['tall']
    zt = top - 2.4 * r - .6
    out.append(hk.lathe(lifts(r, zt), 32, 'concrete', T((x, y, 0)), step=1.4)); out += cowl(x, y, r, zt, top, deg, True)
    x, y, r, top, deg = S['slim']
    zs = top - 2.4 * r - .4
    out.append(hk.lathe(lifts(r, zs), 28, 'concrete', T((x, y, 0)), step=1.4)); out += cowl(x, y, r, zs, top, deg, True)
    x, y, r, top, _ = S['wide']
    out.append(hk.lathe(lifts(r, 7.9), 36, 'concrete', T((x, y, 0)), step=1.4)); out += lantern(x, y, r, 7.9, 9.55, top, 30, 8, 6, True)
    x, y, r, top, _ = S['low']
    out.append(hk.lathe(lifts(r, 3.0), 32, 'concrete', T((x, y, 0)), step=1.4)); out += lantern(x, y, r, 3.0, 4.45, top, 28, 6, 5, True)
    for o in out: hk.roughen(o, .012, .8)
    # tie holes round every shaft, two rows to a pour
    for x, y, r, h in ((*S['tall'][:3], zt), (*S['slim'][:3], zs), (*S['wide'][:3], 7.9), (*S['low'][:3], 3.0)):
        n = round(r * 3.2); z = 1.15
        spots = []
        while z < h - .3: spots += [(math.tau * (i + .37) / n, z) for i in range(n)]; z += 1.075
        ties(spots, lambda a, z: T((x + r * math.cos(a), y + r * math.sin(a), z)) @ facing((math.cos(a), math.sin(a), 0)))
    # the wall, stepping down as it leaves the shafts
    smooth, p, q = wall_line()
    for c, h0, h1 in ((p, .5, 1.5), (q, 1.5, .35)):
        path = smooth(c, 4)
        n = len(path) - 1
        hs = [h0 + (h1 - h0) * min(1, max(0, (i / n) * 2.2 if h0 < h1 else (i / n) * 2.2 - 1.2)) for i in range(n + 1)]
        verts, faces, uvs = [], [], []
        prof = lambda h: [(.2, -.8), (.2, 0), (.2, h * .35), (.2, h * .7), (.2, h - .03), (.17, h), (-.17, h), (-.2, h - .03), (-.2, h * .7), (-.2, h * .35), (-.2, 0), (-.2, -.8)]
        L = 0
        arc = []
        for i, v in enumerate(path):
            t = (path[min(n, i + 1)] - path[max(0, i - 1)]).normalized(); nn = Vector((t.y, -t.x))
            if i: L += (v - path[i - 1]).length
            arc.append(L)
            verts += [(v.x + nn.x * o, v.y + nn.y * o, z) for o, z in prof(hs[i])]
        m = 12
        for i in range(n):
            for k in range(m - 1):
                f = (i * m + k, (i + 1) * m + k, (i + 1) * m + k + 1, i * m + k + 1); faces.append(f)
                uvs += [(arc[i + (g // m - i)], verts[g][2] + (.4 if k == 5 and g % m == 6 else 0)) for g in f]
        faces += [tuple(range(m)), tuple(n * m + k for k in range(m - 1, -1, -1))]
        uvs += [prof(hs[0])[k] for k in range(m)] + [prof(hs[-1])[k] for k in range(m - 1, -1, -1)]
        out.append(hk.roughen(hk.mesh(verts, faces, 'concrete', uvs), .015, .7))
    # the hatch in the wide shaft, facing the front: a round-cornered steel door in a cast frame, with its wheel, over a step
    x, y, r, _, _ = S['wide']
    m = T((x, y - r, 0)) @ hk.turned(z=0)
    out.append(hk.roughen(block((-.85, -.22, -.3), (.85, .5, 2.42), 'concrete', (.45, .4, .45), .03, ('y+', 'z-'), m), .008, .5))
    out.append(hk.roughen(block((-1.1, -1.0, -.4), (1.1, -.1, .2), 'concrete', (.5, .45, .3), .03, ('z-',), m), .012, .5))
    door = hk.rounded([(-.5, .3), (.5, .3, .2), (.5, 2.15, .2), (-.5, 2.15, .2), (-.5, .3, .2), (.4, .3)], segments=3)[1:-1]
    out.append(plate([(p.x * 1.18, (p.y - 1.22) * 1.09 + 1.22) for p in door], .05, 'steel', m @ T((0, -.225, 0))))
    out.append(plate([(p.x, p.y) for p in door], .06, 'painted', m @ T((0, -.27, 0))))
    out.append(ring(m @ T((0, -.4, 1.25)) @ facing((0, -1, 0)), .19, .018, 14, 5, 'yellow'))
    out.append(hk.tube([m @ Vector((0, -.28, 1.25)), m @ Vector((0, -.42, 1.25))], .03, 6))
    out += [hk.tube([m @ Vector((.19 * math.cos(a), -.4, 1.25 + .19 * math.sin(a))), m @ Vector((0, -.41, 1.25))], .012, 4, cap=False) for a in (.5, 2.6, 4.7)]
    out += [hk.box((.16, .06, .1), .01, 'steel', m @ T((-.52, -.3, z))) for z in (.65, 1.8)]
    out += [hk.tube([m @ Vector((-.46, -.3, z)), m @ Vector((.46, -.3, z))], .022, 5, 'painted') for z in (.75, 1.72)]
    # the caged ladder up the tall shaft
    x, y, r, _, _ = S['tall']
    a = math.radians(-105)
    m = T((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z') @ T((r, 0, 0))
    ztop = zt + .9
    for s in (-.23, .23): out.append(hk.strip([(.24, s, z) for z in heights(.35, ztop, 3.4)], .06, .012, 'steel', up=(1, 0, 0), matrix=m, cap=True))
    out += [hk.tube([m @ Vector((.24, -.23, z)), m @ Vector((.24, .23, z))], .012, 4, cap=False) for z in heights(.65, ztop - .1, .34)]
    for z in heights(.9, zt - .3, 1.9):
        for s in (-.23, .23): out.append(hk.box((.26, .05, .012), 0, 'steel', m @ T((.12, s, z))))
    arc = [(.24 + .38 + .38 * math.cos(q), .38 * math.sin(q)) for q in (math.radians(v) for v in range(-140, 141, 35))]
    for z in heights(2.7, ztop, 1.2): out.append(hk.sweep([(px, py, z) for px, py in arc], [(.004, -.025), (.004, .025), (-.004, .025), (-.004, -.025)], 'steel', up=(0, 0, 1), matrix=m, cap=False))
    for i in (1, 3, 5, 7): out.append(bar(m @ Vector((*arc[i], 2.7)), m @ Vector((*arc[i], ztop)), .008, .045, 'steel', up=tuple((m.to_3x3() @ Vector((-(arc[i][1]), arc[i][0] - .62, 0)))), cap=False))
    # weather: runs off the cowls' lips, the caps' drips, the pour lines and the ladder's brackets
    down = lambda c, deg, z, w, l, k: dict(at=(c[0] + c[2] * math.cos(math.radians(deg)), c[1] + c[2] * math.sin(math.radians(deg)), z), width=w, length=l, strength=k)
    for z in heights(.9, zt - .3, 1.9): st += [down(S['tall'], -105 + s * 8, z, .1, 1.3, .9) for s in (-1, 1)]
    st += [down(S['tall'], d, z, w, l, k) for d, z, w, l, k in ((-60, 9.9, .5, 3.4, .7), (-25, 8.9, .25, 2.6, .5), (40, 9.4, .4, 3.4, .55), (120, 8.9, .35, 3, .5), (-160, 7.1, .3, 2.4, .6), (-75, 5.3, .25, 2, .6), (10, 3.5, .3, 1.8, .5))]
    st += [down(S['wide'], d, z, w, l, k) for d, z, w, l, k in ((-120, 7.8, .5, 3.8, .7), (-62, 7.8, .3, 2.8, .6), (-20, 7.8, .5, 4, .55), (35, 7.8, .4, 3, .6), (90, 7.8, .5, 3.4, .5), (170, 7.8, .4, 3, .6), (-140, 3.5, .3, 2, .6), (-40, 5.3, .25, 2.4, .55))]
    st += [down(S['low'], d, 2.95, w, l, k) for d, w, l, k in ((-140, .35, 2, .7), (-95, .25, 1.6, .55), (-50, .45, 2.4, .6), (20, .3, 2, .6), (100, .4, 2.2, .5))]
    st += [down(S['slim'], d, z, w, l, k) for d, z, w, l, k in ((-150, 4.0, .4, 2.6, .7), (-70, 3.5, .3, 2.2, .6), (10, 3.5, .3, 2, .5), (120, 3.5, .3, 2.2, .55))]
    x, y, r = S['wide'][:3]
    st += [dict(at=(x + s * .55, y - r - .25, z), width=.09, length=1, strength=.9) for s in (-1, 1) for z in (.65, 1.8)]
    return finish('vents', out, st)


def vents_far():
    out = []
    for k, n in (('tall', 10), ('slim', 8)):
        x, y, r, top, deg = SHAFTS[k]
        z = top - 2.4 * r - .5
        out.append(hk.lathe([(r, 0), (r, z * .5), (r, z)], n, 'concrete', T((x, y, 0)))); out += cowl(x, y, r, z, top, deg, False)
    x, y, r, top, _ = SHAFTS['wide']; out.append(hk.lathe([(r, 0), (r, 4), (r, 7.9)], 12, 'concrete', T((x, y, 0)))); out += lantern(x, y, r, 7.9, 9.55, top, 12, 0, 2, False)
    x, y, r, top, _ = SHAFTS['low']; out.append(hk.lathe([(r, 0), (r, 3.0)], 10, 'concrete', T((x, y, 0)))); out += lantern(x, y, r, 3.0, 4.45, top, 10, 0, 2, False)
    smooth, p, q = wall_line()
    for c, h0, h1 in ((p, .5, 1.5), (q, 1.5, .35)):
        for i, (a, b) in enumerate(zip(c, c[1:])):
            h = h0 + (h1 - h0) * (i + .5) / (len(c) - 1)
            out.append(bar((*a, h / 2), (*b, h / 2), .4, h, 'concrete'))
    return finish('vents_far', out, least=.4)


# ---- gatehouse ----------------------------------------------------------------------------------------------------------------------------------------

def gatehouse():
    out = []
    # the island it stands on, its nose rounded toward the traffic

    out.append(hk.roughen(around(2.33, 3.8, [(0, -.4), (0, 0), (0, .12, .03), (-.04, .16, .02), (-.6, .165), (-1.6, .165)], 'concrete', .6, None, .5, matrix=T((-.02, -.4, 0))), .008, .5))
    # solid to the sill, glass above it, and four blades of concrete that carry the roof
    out.append(hk.roughen(around(1.9, 1.4, [(.06, .1), (.06, .34, .02), (0, .37), (0, 1.12, .015), (-.14, 1.14)], 'concrete', .5, .4, .04, top=False), .008, .7))
    out.append(around(1.76, 1.26, [(0, 1.13), (0, 2.02), (0, 2.92)], 'glass', .9, None, .02, top=False))
    out.append(block((-1.7, -1.2, .2), (1.7, 1.2, .3), 'dark', 1.8, 0, ('z-',)))
    for x in (-1.78, 1.78):
        for y in (-1.28, 1.28): out.append(hk.roughen(block((x - .22, y - .22, 1.1), (x + .22, y + .22, 3.02), 'concrete', (.44, .44, .45), .025, ('z-', 'z+')), .006, .5))
    for x in (-.6, .6):
        for e in (-1, 1): out.append(hk.box((.06, .07, 1.8), 0, 'dark', T((x, e * 1.275, 2.02))))
    for e in (-1, 1): out.append(hk.box((.07, 2.2, .06), 0, 'dark', T((e * 1.775, 0, 2.05))))
    out.append(block((1.7, -.55, 1.06), (2.16, .55, 1.14), 'steel', .6, .012))          # the counter at the driver's window
    out.append(hk.box((.05, .84, 2.05), .012, 'painted', T((-1.93, .55, 1.2)), cuts=3))   # the door, on the side away from the lane
    out.append(hk.box((.02, .5, .7), .004, 'glass', T((-1.96, .55, 1.72))))
    out.append(hk.tube([(-1.95, .25, 1.12), (-2.03, .25, 1.12), (-2.03, .25, 1.3), (-1.95, .25, 1.3)], .012, 5))
    # the roof: one slab, thick over the booth and thinning over the lane, with a trough along its top edge
    lo = lambda x: 3.0 + max(0, (x - 2.2)) * .075
    xs = spaced(-2.9, 7.1, .85)
    prof = lambda x: [(-2.05, lo(x)), (2.05, lo(x)), (2.12, lo(x) + .05), (2.12, 3.72), (2.08, 3.76), (1.7, 3.76), (1.66, 3.66), (.5, 3.66), (-.5, 3.66), (-1.66, 3.66), (-1.7, 3.76), (-2.08, 3.76), (-2.12, 3.72), (-2.12, lo(x) + .05)]
    ys =  lambda x: [prof(x)[0], (-.7, lo(x)), (.7, lo(x))] + prof(x)[1:]
    m = 16
    verts = [(x, y, z) for x in xs for y, z in ys(x)]
    faces = [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(len(xs) - 1) for k in range(m)]
    faces = [f[::-1] for f in faces] + [tuple(range(m)), tuple((len(xs) - 1) * m + k for k in range(m - 1, -1, -1))]
    me = hk.mesh(verts, faces, 'concrete')
    if me.data.polygons[0].normal.z > 0: me.data.flip_normals()
    out.append(hk.roughen(me, .008, .9))
    out += [hk.box((.9, .16, .03), .006, 'lampglass', T((x, y, lo(x) - .012)) @ hk.turned(y=-4.3)) for x in (3.6, 5.4) for y in (-1.1, 1.1)]
    out.append(loft([(-2.95, 1.2, 3.5), (-3.12, 1.2, 3.49)], [(.1, .07)] * 2, SQUARE, 'steel', up=(0, 0, 1)))
    # the barrier: its post, the arm raised, its weight, and the rest it falls into
    px, py = 1.85, -3.1
    out.append(block((px - .22, py - .2, .16), (px + .22, py + .2, 1.16), 'yellow', .4, .03, ('z-',)))
    out.append(hk.box((.34, .02, .5), .006, 'yellow', T((px, py - .205, .62))))
    out.append(hk.lathe([(.12, 0), (.12, .16), (0, .17)], 10, 'steel', T((px + .02, py - .2, 1.02)) @ facing((0, -1, 0))))
    arm = T((px + .02, py - .33, 1.02)) @ hk.turned(y=-76)
    for i in range(9): out.append(hk.box((.5, .05, .13 - .006 * i), 0, 'white' if i % 2 == 0 else 'yellow', arm @ T((.45 + .5 * i, 0, 0))))
    out.append(hk.box((.5, .1, .22), .015, 'steel', arm @ T((-.3, 0, 0))))
    rx = 6.75
    out.append(bar((rx, py - .33, -.2), (rx, py - .33, .95), .09, .09, 'steel', up=(0, 1, 0)))
    out += [hk.box((.1, .03, .2), .004, 'steel', T((rx, py - .33 + e * .06, 1.02))) for e in (-1, 1)]
    for x, y in ((-2.0, -4.55), (0, -4.6), (2.0, -4.55), (2.15, 2.6), (-1.9, 2.9), (7.0, -4.2), (7.0, -2.3)):
        out += [p for p in bollard(x, y, 1.15, .1)]
    st = [dict(at=(x, -2.12, 3.72), width=w, length=.8, strength=k) for x, w, k in ((-2, .3, .6), (.4, .4, .5), (2.9, .2, .7), (4.6, .45, .5), (6.4, .25, .7))]
    st += [dict(at=(x, 2.12, 3.72), width=w, length=.8, strength=k) for x, w, k in ((-1.4, .3, .6), (1.4, .3, .6), (5, .4, .6))]
    st += [dict(at=(x, e * 1.4, 1.12), width=.16, length=.9, strength=.6) for x in (-1.1, .7) for e in (-1, 1)] + [dict(at=(1.9, y, 1.1), width=.15, length=.9, strength=.8) for y in (-.5, .5)]
    return finish('gatehouse', out, st)


def gatehouse_far():
    out = [hk.box((4.66, 7.6, .32), 0, 'concrete', T((-.02, -.4, 0))), around(1.9, 1.4, [(.03, 0), (0, 1.13)], 'concrete', 9, None, .03, top=False), around(1.8, 1.3, [(0, 1.13), (0, 3.02)], 'glass', 9, None, .03, top=False)]
    out += [bar((x, y, 1.1), (x, y, 3.02), .44, .44, 'concrete', up=(0, 1, 0), cap=False) for x in (-1.78, 1.78) for y in (-1.28, 1.28)]
    out.append(plate([(-2.9, 3.0), (2.2, 3.0), (7.1, 3.36), (7.1, 3.74), (-2.9, 3.74)], 4.2, 'concrete'))
    out.append(hk.box((.44, .4, 1.1), 0, 'yellow', T((1.85, -3.1, .6))))
    out.append(hk.box((4.6, .1, .14), 0, 'white', T((1.87, -3.43, 1.02)) @ hk.turned(y=-76) @ T((2.4, 0, 0))))
    return finish('gatehouse_far', out, least=.45)


ALL = [gantry, gantry_far, transformer, transformer_far, breaker, breaker_far, post, post_far, house, house_far, vents, vents_far, lamp, lamp_far, fence, fence_far, gatehouse, gatehouse_far]


def main():
    out, *only = hk.args()
    only = [o for o in only if any(f.__name__ == o for f in ALL)]     # name nodes to build only those, while shaping
    hk.reset()
    obs = [f() for f in ALL if not only or f.__name__.removesuffix('_far') in only]
    hk.export_glb(obs, os.path.join(out, 'yard.glb'))


if __name__ == '__main__': main()
