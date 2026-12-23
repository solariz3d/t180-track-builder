# tools/blender/grandstand/track.py: WHAT STANDS ROUND THE GRANDSTAND: control tower, lamp mast, tunnel mouth, kiosk, start gantry, marshal post, wall with fence, tyres.
#   blender -b --factory-startup -P tools/blender/grandstand/track.py -- app/home/world/assets/grandstand
# Writes track.glb: eight nodes, each with its `_far`. In every piece +Y is the back (the rock), -Y the front (the road), x runs along the stand.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy, bmesh
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
SLIM = 'slim'
SINK = -.35                     # concrete goes this far into the ground, so no foot shows a gap on uneven land


# ---- makers -----------------------------------------------------------------------------------------------------------------------------------------

def solid(bm, mat, bevel=0, M=None, angle=60, crease=None):
    """A bmesh turned into a part: edges sharper than `angle` bevelled, normals out, edges over `crease` degrees kept hard."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    c = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)      # an open shell may come out turned inside
    if sum((f.calc_center_median() - c).dot(f.normal) * f.calc_area() + f.normal.z * 1e-4 for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if bevel:
        lim = math.radians(angle)
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, profile=.5, affect='EDGES')
    bm.verts.index_update()
    ob = hk.mesh([v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat, None, M)
    bm.free()
    if crease is not None:
        bm = bmesh.new(); bm.from_mesh(ob.data)
        for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(crease)
        bm.to_mesh(ob.data); bm.free()
    return ob


def cuts(a, b, step):
    n = max(1, math.ceil((b - a) / step - 1e-6)) if step else 1
    return [a + (b - a) * k / n for k in range(n + 1)]


def block(x0, x1, y0, y1, z0, z1, mat='concrete', step=None, bevel=.02, M=None, shape=None, skip=''):
    """A box from corner to corner, cut in squares of `step` for the masks. `shape(p)` moves its points (a taper, a lean). `skip` leaves out hidden faces: any of xXyYzZ."""
    s = step if isinstance(step, tuple) else (step,) * 3
    ax = [cuts(x0, x1, s[0]), cuts(y0, y1, s[1]), cuts(z0, z1, s[2])]
    bm, seen = bmesh.new(), {}
    def v(i, j, k):
        if (i, j, k) not in seen:
            p = Vector((ax[0][i], ax[1][j], ax[2][k]))
            seen[i, j, k] = bm.verts.new(shape(p) if shape else p)
        return seen[i, j, k]
    for axis, names in enumerate(('xX', 'yY', 'zZ')):
        a, b = [q for q in range(3) if q != axis]
        for end, name in enumerate(names):
            if name in skip: continue
            for i in range(len(ax[a]) - 1):
                for j in range(len(ax[b]) - 1):
                    quad = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        c = [0, 0, 0]; c[axis] = end * (len(ax[axis]) - 1); c[a] = i + di; c[b] = j + dj
                        quad.append(v(*c))
                    bm.faces.new(quad)
    return solid(bm, mat, bevel, M)


def prism(poly, lo, hi, axis='x', mat='concrete', bevel=0, M=None):
    """A flat outline given thickness: along x the outline is (y, z), along y it is (x, z), along z (x, y)."""
    put = {'x': lambda a, b, t: (t, a, b), 'y': lambda a, b, t: (a, t, b), 'z': lambda a, b, t: (a, b, t)}[axis]
    bm = bmesh.new()
    A, B = [[bm.verts.new(put(a, b, t)) for a, b in poly] for t in (lo, hi)]
    n = len(poly)
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    return solid(bm, mat, bevel, M)


def fine(path, step, closed=False):
    """A line of points with its long runs cut."""
    out, n = [], len(path)
    for i in range(n if closed else n - 1):
        a, b = Vector(path[i]), Vector(path[(i + 1) % n])
        k = max(1, math.ceil((b - a).length / step - 1e-6))
        out += [a.lerp(b, q / k) for q in range(k)]
    return out if closed else out + [Vector(path[-1])]


def skin(loops, mat, closed=True, cap0=False, cap1=False, M=None):
    """Faces between lines of equally many points, counter-clockwise seen from above when they climb. A cap closes the first or last line."""
    n = len(loops[0])
    verts = [tuple(p) for l in loops for p in l]
    faces = []
    for j in range(len(loops) - 1):
        for i in range(n if closed else n - 1):
            k = (i + 1) % n
            faces.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    if cap0: faces.append(tuple(range(n - 1, -1, -1)))
    if cap1: faces.append(tuple((len(loops) - 1) * n + i for i in range(n)))
    return hk.mesh(verts, faces, mat, None, M)


def slim(ob, least=.6):
    """Mark a bar: its few vertices lie buried in what it joins, and their shade must not run along its whole length."""
    ob.data.attributes.new(SLIM, 'FLOAT', 'FACE').data.foreach_set('value', [least] * len(ob.data.polygons))
    return ob


def bake(ob, **kw):
    """hk.bake_masks, then the bars lifted to their least light."""
    hk.bake_masks(ob, **kw)
    a = ob.data.attributes.get(SLIM)
    if not a: return
    col = ob.data.color_attributes[hk.MASKS].data
    for f, least in zip(ob.data.polygons, [d.value for d in a.data]):
        if least:
            for i in f.loop_indices:
                c = col[i].color
                if c[0] < least: col[i].color = (least, c[1], c[2], 1)
    ob.data.attributes.remove(ob.data.attributes[SLIM])


def lift(ob, least=.62, dark=.0):
    """A far copy's walls have points only at their corners, where the shade is deepest: raise it, but leave what is darker than `dark` (an inside)."""
    for d in ob.data.color_attributes[hk.MASKS].data:
        c = d.color
        if dark <= c[0] < least: d.color = (least, c[1], c[2], 1)
    return ob


def bar(a, b, w=.05, mat='painted', cap=False):
    """A square bar between two points."""
    h = w / 2
    return slim(hk.sweep([a, b], [(-h, -h), (h, -h), (h, h), (-h, h)], mat, cap=cap))


def pipe(path, r=.022, mat='painted', sides=5, cap=False, **kw): return slim(hk.tube(path, r, sides, mat, cap=cap, **kw))


def railing(path, every=1.7, h=1.08, mat='painted', closed=False):
    """A handrail, a knee rail and posts along the foot line `path`."""
    P = [Vector(p) for p in path]
    up = lambda q: [p + Vector((0, 0, q)) for p in P]
    out = [pipe(up(h), .024, mat, 4, closed=closed), pipe(up(h * .53), .017, mat, 3, closed=closed)]
    for i in range(len(P) - (0 if closed else 1)):
        a, b = P[i], P[(i + 1) % len(P)]
        n = max(1, round((b - a).length / every))
        for k in range(n + (1 if i == len(P) - 2 and not closed else 0)):
            p = a.lerp(b, k / n)
            out.append(bar(p, p + Vector((0, 0, h)), .042, mat))
    return out


def lampbox(M, s=.27, deep=.3, far=False):
    """A floodlight facing local +Z: a tapering body with a rim, and the face let into it."""
    q = lambda h, z: [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)]
    face = slim(hk.mesh(q(s * .92, deep - .015), [(0, 1, 2, 3)], 'lamp', None, M), .95)
    if far: return [face]
    return [skin([q(s * .5, 0), q(s, deep * .75), q(s, deep), q(s * .92, deep - .015)], 'painted', cap0=True, M=M), face]


def aim(p, down=0, turn=0):
    """Local +Z laid along -Y, dipped `down` degrees and turned `turn`."""
    return T(p) @ hk.turned(z=turn) @ hk.turned(x=90 + down)


def stud(M, s=.04):
    """A nut on its anchor bolt."""
    return slim(hk.lathe([(s, 0), (s * .95, s * .9), (0, s * 1.6)], 6, 'steel', M))


def door(M, w=1.0, h=2.1, mat='painted'):
    """A steel door in its frame, facing local -Y, the sill at local z 0."""
    out = [block(-w / 2, w / 2, -.02, .06, .02, h, mat, .6, .006, M, skip='Y')]
    for a, b, c, d in ((-w / 2 - .07, -w / 2, 0, h + .07), (w / 2, w / 2 + .07, 0, h + .07), (-w / 2, w / 2, h, h + .07)): out.append(block(a, b, -.06, .06, c, d, mat, None, .008, M, skip='Y'))
    out.append(pipe([(w * .36, -.02, 1.02), (w * .36, -.075, 1.02), (w * .2, -.075, 1.02)], .012, 'steel', matrix=M, cap=True))
    out.append(block(-w * .32, w * .32, -.03, .0, .2, .5, 'steel', None, .004, M, skip='Y'))
    return out


def louvre(M, w=.9, h=.6, n=6, mat='painted'):
    """A vent facing local -Y: a frame and slanting blades over a dark hole."""
    out = [hk.hollow(hk.mesh([(-w / 2, -.005, 0), (w / 2, -.005, 0), (w / 2, -.005, h), (-w / 2, -.005, h)], [(0, 1, 2, 3)], mat, None, M), .9)]
    for a, b, c, d in ((-w / 2 - .04, -w / 2, -.04, h + .04), (w / 2, w / 2 + .04, -.04, h + .04), (-w / 2, w / 2, h, h + .04), (-w / 2, w / 2, -.04, 0)): out.append(block(a, b, -.05, 0, c, d, mat, None, 0, M, skip='Y'))
    for k in range(n):
        z = h * (k + .25) / n
        out.append(hk.mesh([(-w / 2, -.045, z), (w / 2, -.045, z), (w / 2, -.008, z + h / n * .6), (-w / 2, -.008, z + h / n * .6)], [(0, 1, 2, 3)], mat, None, M))
    return out


def cooler(M, w=1.15, d=.5, h=.95):
    """An air unit, its fan facing local +Y."""
    out = [block(-w / 2, w / 2, -d / 2, d / 2, .1, h, 'painted', None, 0, M)]
    out += [block(x - .04, x + .04, -d / 2, d / 2, 0, .1, 'steel', None, 0, M, skip='zZ') for x in (-w * .35, w * .35)]
    f = M @ T((-w * .13, d / 2, h * .55)) @ hk.turned(x=-90)
    out.append(hk.hollow(hk.lathe([(.36, .004), (0, .004)], 10, 'painted', f), .85))
    out.append(hk.lathe([(.41, 0), (.41, .04), (.36, .04)], 10, 'painted', f))
    out += [pipe([(.36 * math.cos(a), .36 * math.sin(a), .035), (-.36 * math.cos(a), -.36 * math.sin(a), .035)], .008, 'painted', 3, matrix=f) for a in (0, 1.57)]
    return out


def finish(ob, lim=50):
    """hk.shade, but edges a part has already made hard stay hard."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    thin = bm.faces.layers.float.get(SLIM)                          # thin bars are drawn round: half the points, and no eye can tell
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = e.smooth and len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(100 if thin and all(f[thin] for f in e.link_faces) else lim)
    bm.to_mesh(ob.data); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def run(x, y, z, width, length, strength=.8): return dict(at=(x, y, z), width=width, length=length, strength=strength)


def lerp(table, z):
    """The value at z in a table of (z, value)."""
    for (a, u), (b, v) in zip(table, table[1:]):
        if z <= b: return u + (v - u) * max(0, z - a) / (b - a)
    return table[-1][1]


# ---- the tower --------------------------------------------------------------------------------------------------------------------------------------
# Two blades stand side by side across the road, each an arch on two feet: seen along the road they are a waisted body, wide at foot and head. The stair climbs between them.

FRONT = [(0, -11.6), (8.6, -10.9), (18.5, -3.7), (24, -3.3), (33.5, -6.8), (37.6, -10.2)]   # the blade's front edge, (z, y)
REAR = [(0, 14.6), (9.8, 13.7), (19.5, 4.4), (24, 3.8), (37.6, 6.2)]
INNER = [(0, 7.6), (8.3, 7.5), (11.3, 3.6)]                                                  # the way through: 15 m between the feet, 14 x 8 m and more kept clear
ARCH, TOP = 11.3, 37.6
JOINTS = (3.6, 7.2, 14.2, 21, 26.6, 30.4)
TERRACE, ROOM, BROW = 33.84, 38.0, 41.6
RISE, GO, LANE = .18, .28, 1.16


def mid(z): return 2.75 + 1.6 * z / 38      # the blades lean apart as they climb
def half(z): return .55 - .13 * z / 38


def blade(side, far):
    n1, n2, n3 = (2, 1, 2) if far else (4, 4, 6)
    if far: rows = [(z, 0) for z in (SINK, 8.3, ARCH, 18.5, 24, 33.5, TOP)]
    else:
        zs = [SINK, .02, .5, 1.1, 1.8, 2.7, 4.6, 5.8, 8.3, 9.1, 9.8, ARCH, 12.6, 15.4, 17, 18.5, 19.5, 22.7, 24, 25.2, 28, 29.4, 31.8, 33.5, 35.2, TOP]
        rows = [(z, 0) for z in zs]
    f0, r0 = lerp(FRONT, ARCH), lerp(REAR, ARCH)
    fa, fb = (-3.6 - f0) / (r0 - f0), (3.6 - f0) / (r0 - f0)
    bm, table = bmesh.new(), []
    for z, inset in rows:
        f, r = lerp(FRONT, z), lerp(REAR, z)
        if z <= ARCH: a, b = -lerp(INNER, z), lerp(INNER, z)
        else:
            t = min(1, (z - ARCH) / 8)
            a, b = f + (r - f) * (fa + (.3 - fa) * t), f + (r - f) * (fb + (.68 - fb) * t)
        def spread(p, q, n, thin):      # the outer arris is drawn thin: the last metre of the blade is planed down to half its thickness
            e = min(1.0, abs(q - p) * .4)
            s = [p, p + math.copysign(e, q - p)]
            return s + [s[1] + (q - s[1]) * k / (n - 1) for k in range(1, n)]
        ys = spread(f, a, n1, 1) + [a + (b - a) * k / n2 for k in range(1, n2)] + spread(r, b, n3, 1)[::-1]
        row = []
        for c, y in enumerate(ys):
            h = half(z) * (.5 if c in (0, len(ys) - 1) else 1) - inset
            gap = z < ARCH and n1 < c < n1 + n2
            row.append(None if gap else [bm.verts.new((side * mid(z) + s * h, y, z)) for s in (-1, 1)])
        table.append(row)
    n = n1 + n2 + n3
    for (z, _), A, B in zip(rows, table, table[1:]):
        for c in range(n):
            if z < ARCH and n1 <= c < n1 + n2: continue
            for s in (0, 1): bm.faces.new((A[c][s], A[c + 1][s], B[c + 1][s], B[c][s]))
        for c in (0, n) + ((n1, n1 + n2) if z < ARCH else ()): bm.faces.new((A[c][0], A[c][1], B[c][1], B[c][0]))
        if z == ARCH:
            for c in range(n1, n1 + n2): bm.faces.new((A[c][0], A[c + 1][0], A[c + 1][1], A[c][1]))
    return solid(bm, 'concrete', 0 if far else .05, None, 60, 9)


def seams(side):
    """The lines between the lifts, drawn as dark bands a few mm proud: cut into the blade they would double its points."""
    out = []
    for j in JOINTS:
        f, r, h = lerp(FRONT, j), lerp(REAR, j), half(j)
        runs = [(f + .06, .5), (f + 1, 1), (r - 1, 1), (r - .06, .5)] if j > ARCH else None
        runs = [runs] if runs else [[(f + .06, .5), (f + 1, 1), (-lerp(INNER, j) - .06, 1)], [(lerp(INNER, j) + .06, 1), (r - 1, 1), (r - .06, .5)]]
        for s in (-1, 1):
            for line in runs:
                x = lambda k: side * mid(j) + s * (h * k + .006 + (.02 if k < 1 else 0))
                ob = skin([[(x(k), y, j + d) for y, k in line] for d in (-.022, .022)], 'concrete', False)
                if s < 0: ob.data.flip_normals()
                out.append(hk.hollow(ob, .72))
    return out


def flight(lane, y0, z0, way, n, far):
    """n risers from a landing's edge, cast as one saw-toothed slab, with a rail on the open side."""
    x0, x1 = (-LANE - .04, -.04) if lane < 0 else (.04, LANE + .04)
    y1, z1 = y0 + way * GO * (n - 1), z0 + RISE * n
    if far: return [prism([(y0, z0 + .1), (y1, z1 - .02), (y1, z1 - .3), (y0, z0 - .25)], x0, x1)]
    pts = []
    for k in range(n): pts += [(y0 + way * GO * k, z0 + RISE * k), (y0 + way * GO * k, z0 + RISE * (k + 1))]
    out = [prism(pts + [(y1, z1 - .36), (y0 + way * .22, z0 - .02 if z0 < 1 else z0 - .2), (y0, z0 - .2)], x0, x1)]
    for x in (x0 + .05, x1 - .05):
        a, b = Vector((x, y0 + way * .05, z0 + RISE)), Vector((x, y1 - way * .05, z1 - RISE * .2))
        if (abs(x) < .5): up = Vector((0, 0, 1)); out += [pipe([a, a + up, b + up, b], .024, 'painted', 4)]      # the inner side: one bent handrail
        else: out += railing([a, b], 2.4)
    return out


def landing(y0, y1, z, far):
    w = mid(z) - half(z) + .1
    return block(-w, w, y0, y1, z - .22, z, 'concrete', None if far else (2, None, None), 0)


def stair(far):
    out, z = [], 0
    low, high = (9.02, 12.38), (-1.68, 1.68)
    for k in range(4):                                             # four short flights up the back foot
        way = 1 if k % 2 else -1
        out += flight(-1 if way < 0 else 1, low[0] if way > 0 else low[1], z, way, 13, far); z += 13 * RISE
        y = low[1] if way > 0 else low[0] - 1.1
        out.append(landing(y, y + 1.1, z, far))
        if not far: out += railing([(-1.9, low[1] + 1.05, z), (1.9, low[1] + 1.05, z)] if way > 0 else [(1.9, low[0] - 1.05, z), (-1.9, low[0] - 1.05, z)], 1.3)
    y = low[1]
    for k in range(3):                                             # one long climb along the shoulder, over the road
        out += flight(-1, y, z, -1, 15, far); z += 15 * RISE; y -= 14 * GO
        if k < 2: out.append(landing(y - 1.15, y, z, far)); y -= 1.15
    out.append(landing(high[0] - 1.1, high[0], z, far))
    for k in range(7):                                             # and seven more up the neck
        way = -1 if k % 2 else 1
        out += flight(-1 if way < 0 else 1, high[0] if way > 0 else high[1], z, way, 13, far); z += 13 * RISE
        if k == 6: break
        y = high[1] if way > 0 else high[0] - 1.1
        out.append(landing(y, y + 1.1, z, far))
        if not far: out += railing([(-2.3, high[1] + 1.05, z), (2.3, high[1] + 1.05, z)] if way > 0 else [(2.3, high[0] - 1.05, z), (-2.3, high[0] - 1.05, z)], 1.3)
    return out


def wing(side, y, z, reach, deep, thick, soft):
    """A deep bracket from the blade out under a slab."""
    a = mid(z) + half(z) - .12
    pts = [(side * a, z + .02), (side * reach, z + .02), (side * reach, z - .16), (side * (mid(z - deep) + half(z - deep) - .1), z - deep)]
    return prism(pts, y - thick / 2, y + thick / 2, 'y', bevel=.02 if soft else 0)


def ring(grow, front=0):
    """The control room's outline, `grow` metres out; `front` more toward the road."""
    g = grow
    return [(-7 - g, 5.2 + g * .4), (-7 - g, -7.4 - front * .5 - g * .4), (-4 - g * .4, -10.6 - g - front), (4 + g * .4, -10.6 - g - front), (7 + g, -7.4 - front * .5 - g * .4), (7 + g, 5.2 + g * .4)]


def plate(outline, z0, z1, lip, far, mat='concrete'):
    """A slab of any outline with rows inside for the masks; its underside climbs toward the edge, which is only `lip` thick."""
    def loop(k, z): return [(x * k, -2.5 + (y + 2.5) * k, z) for x, y in (outline if far else [tuple(p)[:2] for p in fine([(*p, 0) for p in outline], 2.9, True)])]
    b = 0 if far else .03
    ks = (.02, .82) if far else (.02, .4, .7, .9)
    low = [loop(k, z0) for k in ks] + [loop(1, z1 - lip)]
    rim = [loop(1, z1 - b), loop(1 - .003, z1)] if b else [loop(1, z1)]
    return skin(low + rim + [loop(k, z1) for k in ((.02,) if far else (.85, .02))], mat, cap0=True, cap1=True)


def head(far):
    out = []
    rnd = random.Random(5)
    # the terrace: a slab in four pieces round the stairwell, a planting trough along its front and sides
    s = None if far else (2.2, 2.2, None)
    lo, X, F, B = TERRACE - .34, 7.1, -8.9, 6.9
    for a, b, c, d in ((-X, X, F, -1.9), (-X, X, 1.68, B), (-X, -1.35, -1.9, 1.68), (1.35, X, -1.9, 1.68)): out.append(block(a, b, c, d, lo, TERRACE, 'concrete', s, 0 if far else .025))
    t, h = .12, .72
    if far:
        out += [block(-X, X, F, F + 1, TERRACE, TERRACE + h, bevel=0, skip='z')] + [block(min(q, q + s_), max(q, q + s_), F + 1, 2.2, TERRACE, TERRACE + h, bevel=0, skip='z') for q, s_ in ((-X, 1), (X, -1))]
    else:
        w = (1.8, 1.8, None)
        out += [block(-X, X, F, F + t, TERRACE, TERRACE + h, 'concrete', w, .02, skip='z'), block(-X + 1, X - 1, F + 1 - t, F + 1, TERRACE, TERRACE + h, 'concrete', w, 0, skip='z'),
                block(-X + t, X - t, F + t, F + 1 - t, TERRACE + .3, TERRACE + .56, 'sand', 1.0, 0, skip='zxXyY')]
        for q in (-1, 1):
            c = lambda a, b: (min(q * a, q * b), max(q * a, q * b))
            out += [block(*c(X, X - t), F + t, 2.2, TERRACE, TERRACE + h, 'concrete', w, .015, skip='z'), block(*c(X - 1, X - 1 + t), F + 1 - t, 2.2, TERRACE, TERRACE + h, 'concrete', w, 0, skip='z'),
                    block(*c(X - t, X - 1 + t), 2.2 - t, 2.2, TERRACE, TERRACE + h, 'concrete', None, .015, skip='z'),
                    block(*c(X - t, X - 1 + t), F + 1 - t, 2.2 - t, TERRACE + .3, TERRACE + .56, 'sand', 1.0, 0, skip='zxXyY')]
        lip = TERRACE + h
        out.append(pipe([(-X + .06, 2.1, lip + .4), (-X + .06, F + .06, lip + .4), (X - .06, F + .06, lip + .4), (X - .06, 2.1, lip + .4)], .026))
        for x, y in [(-X + .06 + (2 * X - .12) * k / 8, F + .06) for k in range(9)] + [(q * (X - .06), y) for q in (-1, 1) for y in (-7, -5, -3, -1, 1, 2.1)]: out.append(bar((x, y, lip - .02), (x, y, lip + .4), .04))
        for q in (-1, 1): out += railing([(q * (X - .08), 2.3, TERRACE), (q * (X - .08), B - .08, TERRACE), (q * 2.5, B - .08, TERRACE)], 2)
        out += railing([(-1.4, 1.6, TERRACE), (-1.4, -1.95, TERRACE), (1.4, -1.95, TERRACE), (1.4, 1.6, TERRACE)], 1.4)
    for q in (-1, 1):
        for y in (-6.6, -1.2, 4.2): out.append(wing(q, y, lo, X - .1, 2.6, .34, not far))
        for y in (-7.4, -1.2, 4.4): out.append(wing(q, y, TOP, 7.3, 1.5, .34, False))
    # the core that carries the way up into the room
    out.append(block(-2.5, 2.5, 3.4, 6.3, TERRACE, TOP + .1, 'concrete', None if far else 1.0, 0 if far else .03, skip='zZ'))
    # the room: floor, a low sill, glass that leans out, the back wall
    out.append(plate([(-7.6, 7.6), (-7.6, -7.7), (-4.2, -11.3), (4.2, -11.3), (7.6, -7.7), (7.6, 7.6)], TOP - .02, ROOM, .22, far))
    step = 99 if far else 1.42
    line = lambda g, z: fine([(x, y, z) for x, y in ring(g)], step)
    SILL, HEADER = ROOM + .62, BROW - .22
    out.append(skin([line(.06, ROOM), line(.06, SILL - .02), line(.02, SILL), line(-.12, SILL)], 'concrete', False))
    lean = 1.15
    out.append(skin([line(0, SILL), line(lean, HEADER)], 'glass', False))
    out.append(skin([line(lean + .05, HEADER), line(lean + .13, BROW + .02)], 'painted', False))
    back = lambda g, z: (g, 5.2, z)
    out.append(hk.mesh([(7, 5.2, ROOM), (-7, 5.2, ROOM), (-8.2, 5.65, BROW), (8.2, 5.65, BROW)], [(0, 1, 2, 3)], 'concrete') if far else
               skin([[(7 - 1.4 * k, 5.2, z) if z < BROW else (8.2 - 16.4 * k / 10, 5.62, z) for k in range(11)] for z in (ROOM, ROOM + 1, ROOM + 2, ROOM + 2.9, BROW)], 'concrete', False))
    if not far:
        for a, b in list(zip(line(.03, SILL), line(lean + .03, HEADER))): out.append(slim(hk.sweep([a, b], [(-.03, -.05), (.03, -.05), (.03, .05), (-.03, .05)], 'painted', up=Vector((a.x, a.y + 2, 0)).normalized(), cap=False), .75))
        mid_ = lambda f: [p.lerp(q, f) for p, q in zip(line(.03, SILL), line(lean + .03, HEADER))]
        out += [slim(hk.sweep(mid_(f), [(-.025, -w / 2), (.025, -w / 2), (.025, w / 2), (-.025, w / 2)], 'painted', up=(0, 0, 1), cap=False), .75) for f, w in ((.02, .1), (.34, .05), (.985, .1))]
    # the brow: one long thin slab, solar cells on it
    out.append(plate(ring(3.0, .9), BROW, BROW + .5, .2, far))
    roof = BROW + .5
    tilt = hk.turned(x=7)
    for r in range(4):
        y = -11.6 + r * 2.7
        wide = (5, 7, 8, 8)[r]
        if far: out.append(block(-wide * 1.08, wide * 1.08, -1, 1, .1, .16, 'solar', None, 0, T((0, y, roof + .16)) @ tilt)); continue
        for k in range(wide * 2):
            if r == 3 and 6 <= k <= 9: continue                    # room for the hatch and the aerials
            M = T((-wide * 1.08 + (k + .5) * 1.08, y, roof + .28)) @ tilt @ hk.turned(rnd.uniform(-.4, .4), rnd.uniform(-.4, .4))
            out.append(block(-.52, .52, -.98, .98, 0, .045, 'solar', None, 0, M, skip='zxXY'))
        for x in cuts(-wide * 1.0, wide * 1.0, 4):
            out += [bar((x, y - .8, roof), (x, y - .8, roof + .2), .05, 'steel'), bar((x, y + .8, roof), (x, y + .8, roof + .4), .05, 'steel')]
        out += [bar((-wide * 1.07, y + d, roof + z), (wide * 1.07, y + d, roof + z), .05, 'steel') for d, z in ((-.8, .17), (.8, .36))]
    # aerials and the red light
    x, y, z = 0, -.7, roof
    out.append(hk.lathe([(.14, 0), (.1, 2.2), (.07, 2.2), (.05, 4.1), (0, 4.1)], 4 if far else 10, 'painted', T((x, y, z))))
    out.append(hk.lathe([(.11, 4.1), (.13, 4.2), (.13, 4.36), (.06, 4.46), (0, 4.46)], 4 if far else 10, 'redlamp', T((x, y, z))))
    if not far:
        out.append(block(-1.1, 1.1, y - .8, y + .8, roof - .01, roof + .22, 'concrete', None, .02, skip='z'))
        out += [pipe([(x + dx, y, z + h_), (x + dx, y, z + h_ + l)], r, 'painted', 5, True) for dx, h_, l, r in ((-.95, 1.7, 2.2, .018), (.95, 1.7, 1.7, .018), (-.5, 2.7, .9, .03), (.6, 2.9, .7, .03))]
        out += [bar((-.95, y, z + 1.72), (.95, y, z + 1.72), .05), bar((-.55, y, z + 2.75), (.65, y, z + 2.95), .04)]
        for x_, y_ in ((-1.6, 1.4), (1.6, 1.4), (0, -2.2)): out.append(pipe([(x_, y + y_, z), (0, y, z + 2.1)], .01, 'steel', 3))
        dish = T((2.6, 1.9, roof + 1.0)) @ hk.turned(x=70, z=20)
        out += [hk.lathe([(0, -.02), (.3, .03), (.55, .16), (.57, .16), (.32, .0), (0, -.06)][::-1], 10, 'white', dish), pipe([(2.6, 2.0, roof), (2.6, 2.0, roof + 1)], .045, 'painted', 6)]
        for q in (-1, 1): out += [hk.lathe([(.09, 0), (.1, .22), (.05, .3), (0, .3)], 6, 'redlamp', T((q * 9.5, 5.8, roof))), hk.lathe([(.12, -.1), (.12, .02), (0, .02)], 8, 'painted', T((q * 9.5, 5.8, roof)))]
        out += door(T((0, 3.4, TERRACE)))
        # the service ledge at the back
        out += railing([(7.4, 5.7, ROOM), (7.4, 7.45, ROOM), (-7.4, 7.45, ROOM), (-7.4, 5.7, ROOM)], 2.1)
        for x_ in (-4.9, -3.4, -1.9): out += cooler(T((x_, 6.0, ROOM)) @ hk.turned(z=rnd.uniform(-2, 2)))
        for x_ in (-4.9, -3.4, -1.9): out.append(pipe(hk.fillet([(x_ + .5, 5.7, ROOM + .5), (x_ + .5, 5.35, ROOM + .5), (x_ + .5, 5.35, ROOM + 2.4)], .1, 2), .035, 'painted', 5))
        out += door(T((1.2, 5.2, ROOM)) @ hk.turned(z=180)) + louvre(T((5.4, 5.21, ROOM + 1.9)) @ hk.turned(z=180), 1.4, .6)
        out.append(hk.strip([(-5.5, 5.36, ROOM + 2.45), (-.8, 5.36, ROOM + 2.45)], .06, .22, 'painted'))
    else:
        out.append(block(-5.5, -1.3, 5.8, 6.3, ROOM, ROOM + .95, 'painted', None, 0, skip='z'))
    return out


def base(far):
    """What stands at the feet: pads, low walls, the plant room in the front foot, gates, cable tray, lamps in the arch."""
    st = None if far else (1.7, 1.7, .45)
    b = 0 if far else .025
    out = [block(-4.7, 4.7, -13.4, -7.3, SINK, .16, 'concrete', st, b, skip='z'), block(-4.7, 4.7, 7.3, 16.4, SINK, .0 + .16, 'concrete', st, b, skip='z')]
    out.append(block(-2.6, 2.6, -11.2, -7.95, .1, 3.3, 'concrete', None if far else .8, b, skip='z'))
    out.append(block(-2.4, 2.4, -11.7, -7.75, 3.3, 3.52, 'concrete', None if far else 1.6, b))
    # the slab that ties the blades over the road, and two ties in the front leg
    w = lambda z: mid(z) - half(z) + .1
    out.append(block(-w(11.4), w(11.4), -3.9, 3.9, ARCH, ARCH + .45, 'concrete', None if far else 1.6, b))
    for y, z in ((-9.3, 8.0), (-6.9, 11.9), (-4.3, 15.4)): out.append(block(-w(z), w(z), y - .7, y + .7, z, z + .4, 'concrete', None if far else (1.6, None, None), b))
    # low walls: a U round each foot, open to the way through
    for lo_, hi_, xs in ((-14.6, -14.3, 6.6), (17.6, 17.9, 6.6)):
        out.append(block(-xs, xs, lo_, hi_, SINK, .85, 'concrete', st, b, skip='z'))
        y0, y1 = (hi_, -9.6) if lo_ < 0 else (11.5, lo_)
        for q in (-1, 1): out.append(block(min(q * xs, q * (xs - .3)), max(q * xs, q * (xs - .3)), y0, y1, SINK, .85, 'concrete', st, b, skip='z'))
    tray = [(1 * (mid(z) + half(z) * f + .1), lerp(REAR, z) - 1.35, z) for z, f in ((.4, 1), (9.8, 1), (19.5, 1), (24, 1), (TERRACE - .4, 1))]
    out.append(hk.strip(tray, .42, .09, 'painted', up=(0, 1, .0), chamfer=.01))
    if far: return out
    for z in [1.2 + 2.5 * k for k in range(13)]:
        x = mid(z) + half(z); y = lerp(REAR, z) - 1.35
        out.append(block(x - .05, x + .09, y - .32, y + .32, z - .03, z + .03, 'steel', None, 0, skip='x'))
    for d in (-.1, .06): out.append(hk.tube([(x + .06, y + d, z) for x, y, z in tray], .03, 5, 'rubber', cap=False))
    out += door(T((-.9, -11.2, .16))) + louvre(T((1.1, -11.21, 1.4)), 1.3, .7) + louvre(T((0, -7.94, 1.7)) @ hk.turned(z=180), 1.6, .7)
    # the stair's gate, standing ajar
    G = T((-1.5, 14.2, .16)) @ hk.turned(z=14)
    out += [bar((-1.75, 14.2, .1), (-1.75, 14.2, 2.3), .09, 'painted', True), bar((.2, 14.2, .1), (.2, 14.2, 2.3), .09, 'painted', True)]
    g = [bar((x, 0, .1), (x, 0, 2.0), .025, 'painted') for x in cuts(0, 1.5, .19)] + [bar((-.02, 0, z), (1.52, 0, z), .045, 'painted') for z in (.1, 1.05, 2.0)]
    for o in g: o.data.transform(G)
    out += g + [bar((x, 14.2, .1), (x, 14.2, 2.2), .025) for x in cuts(.38, 2.1, .25)] + [bar((.2, 14.2, z), (2.2, 14.2, z), .045) for z in (.2, 2.2)]
    # lamps under the arch and over the doors
    for x, y in ((-1.4, -2.2), (1.4, -2.2), (-1.4, 2.2), (1.4, 2.2)):
        out += [block(x - .5, x + .5, y - .13, y + .13, ARCH - .14, ARCH, 'painted', None, .01, skip='Z'), hk.mesh([(x - .45, y - .09, ARCH - .145), (x - .45, y + .09, ARCH - .145), (x + .45, y + .09, ARCH - .145), (x + .45, y - .09, ARCH - .145)], [(0, 1, 2, 3)], 'lamp')]
    out += [block(-1.2, -.6, -11.3, -11.2, 2.55, 2.7, 'painted', None, .01, skip='Y'), hk.mesh([(-1.16, -11.305, 2.57), (-.64, -11.305, 2.57), (-.64, -11.305, 2.68), (-1.16, -11.305, 2.68)], [(0, 1, 2, 3)], 'lamp')]
    out += cooler(T((3.1, 15.4, .16)) @ hk.turned(z=2), 1.3, .6, 1.15)
    # tie holes in the lower lifts
    for q in (-1, 1):
        for z in (1.4, 4.9):
            for y in (-10.6, -9.7, -8.6, 8.4, 9.9, 11.4, 12.9):
                x = q * (mid(z) + half(z))
                out.append(hk.hollow(hk.mesh([(.035 * math.cos(math.tau * k / 6), .035 * math.sin(math.tau * k / 6), 0) for k in range(6)], [tuple(range(6))], 'concrete', None, T((x + q * .004, y, z)) @ hk.turned(y=90 * q + 2.4), nowear=True)))
    return out


def tower(far=False):
    parts = [[blade(-1, far), blade(1, far)] + ([] if far else seams(-1) + seams(1)), stair(far), head(far), base(far)]
    parts = sum(parts, [])
    return hk.join('tower_far' if far else 'tower', parts)


def tower_stains():
    rnd, out = random.Random(8), []
    for q in (-1, 1):
        for f in (-1, 1):
            for j in (*JOINTS[1:], 33.4, 33.4, 33.4, 9.5, 12):
                a, b = lerp(FRONT, j) + .6, lerp(REAR, j) - .6
                for _ in range(2):
                    y = rnd.uniform(a, b)
                    if j < 11.3 and abs(y) < 7.6: y = math.copysign(8.3, y)
                    out.append(run(q * mid(j) + f * half(j), y, j, rnd.uniform(.4, .75), rnd.uniform(4, 9), rnd.uniform(.3, .75)))
    for x in (-5.5, -2, 1.5, 6): out.append(run(x, -8.9, TERRACE, .3, .5, .9))
    out += [run(x, 5.2, ROOM + 1.0, .3, 1.2, .9) for x in (-4.9, -3.4, -1.9)]
    out += [run(1.1 + d, -11.2, 1.4, .1, 1.3, .8) for d in (-.6, .6)] + [run(x, -11.2, 3.3, .35, 2.4, .7) for x in (-2.2, .3, 2.1)] + [run(x, -7.95, 3.3, .35, 2.4, .7) for x in (-1.6, 1.3)]
    return out


# ---- the lamp mast ----------------------------------------------------------------------------------------------------------------------------------

def mast(far=False):
    rnd, out = random.Random(3), []
    H, dip = 42, 24
    foot = lambda p: Vector((p.x * (1 - .16 * max(0, p.z)), p.y * (1 - .16 * max(0, p.z)), p.z))
    out.append(block(-1.15, 1.15, -1.15, 1.15, SINK, .95, 'concrete', None if far else .38, 0 if far else .03, shape=foot, skip='z'))
    r = lambda z: .43 - .25 * z / 40
    sides = 5 if far else 12
    out.append(hk.lathe([(r(0), .95), (r(40), 40)] if far else
        [(.62, .99), (.62, 1.03, .006), (r(0), 1.04), *[(r(z), z) for z in (1.6, 2.6, 4, 6, 9, 13.4)], (r(13.4) - .035, 13.42), *[(r(z) - .02, z) for z in (17, 21, 26.4)], (r(26.4) - .05, 26.42), *[(r(z) - .035, z) for z in (31, 36, 40.4)], (0, 40.5)], sides, 'painted'))
    # the head: four rows of six on a light frame, dipped toward the road
    HM = T((0, -.55, 39.4)) @ hk.turned(x=dip * .45)
    wide, rows = 3.25, (-1.75, -.6, .55, 1.7)
    here = []
    for z in rows:
        here.append(bar((-wide, 0, z - .34), (wide, 0, z - .34), .1, 'painted', True))
        if far:
            here.append(hk.mesh([(-wide + .1, -.35, z - .25), (wide - .1, -.35, z - .25), (wide - .1, -.35, z + .3), (-wide + .1, -.35, z + .3)], [(0, 1, 2, 3)], 'lamp'))
            here.append(block(-wide + .1, wide - .1, -.34, -.05, z - .28, z + .33, 'painted', None, 0, skip='y'))
            continue
        for k in range(6):
            x = -wide + .32 + (2 * wide - .64) * k / 5
            here += lampbox(aim((x, -.1, z), dip * .55 + rnd.uniform(-2, 2), (x / wide) * 9 + rnd.uniform(-1.5, 1.5)), .33, .36)
            here += [bar((x + d, 0, z - .3), (x + d, -.16, z + .05), .035, 'steel') for d in (-.36,)]
    here += [bar((x, .06, -2.3), (x, .06, 2.15), .1, 'painted', True) for x in ((-1.9, 1.9) if far else (-2.6, -.9, .9, 2.6))]
    if not far:
        here += [bar((-2.6, .06, -2.1), (-.9, .06, .2), .06), bar((2.6, .06, -2.1), (.9, .06, .2), .06), bar((-2.6, .06, 1.9), (-.9, .06, .2), .06), bar((2.6, .06, 1.9), (.9, .06, .2), .06)]
        here += [block(x - .28, x + .28, .12, .36, -1.3, -.55, 'painted', None, .01) for x in (-1.75, 1.75)]
    for o in here: o.data.transform(HM)
    out += here
    out += [bar((q * .8, -.4, z), (0, 0, z - .5), .1, 'painted') for q in (-1, 1) for z in (38.4, 40.3)]
    if far: return hk.join('mast_far', out + [block(-.75, .75, -.1, 1.3, 20.9, 21.05, 'painted', None, 0), block(-3, 3, .1, 1.2, 37.1, 37.2, 'painted', None, 0)])
    for k in range(12):
        a = math.tau * k / 12
        out.append(stud(T((.54 * math.cos(a), .54 * math.sin(a), 1.03))))
    out.append(hk.lathe([(.68, .945), (.66, .99), (.6, .99)], 14, 'concrete'))
    out += [hk.mesh([(r(1.2) * math.cos(a) , r(1.2) * math.sin(a), 1.32), (r(1) * math.cos(a), r(1) * math.sin(a), 1.03), (.58 * math.cos(a), .58 * math.sin(a), 1.03)], [(0, 1, 2), (2, 1, 0)], 'painted') for a in [math.tau * (k + .5) / 6 for k in range(6)]]
    # ladder up the back, its climbing rail, standoffs
    lad = lambda z: r(z) + .2
    for q in (-.21, .21): out.append(hk.sweep([(q, lad(z), z) for z in (3.0, 21, 37.4)], [(-.012, -.03), (.012, -.03), (.012, .03), (-.012, .03)], 'painted', up=(0, 1, 0)))
    z = 3.2
    while z < 37.3: out.append(pipe([(-.21, lad(z), z), (.21, lad(z), z)], .013, 'painted', 3)); z += .4
    for k in range(9):
        z = 3.4 + 4.2 * k
        out += [bar((q, lad(z), z), (q * .5, r(z) - .05, z), .035) for q in (-.21, .21)]
    # the rest platform and the working platform behind the head
    for z, x0, x1, y1 in ((21, -.95, .95, 1.55), (37.1, -3.1, 3.1, 1.45)):
        y0 = -.2 if z < 30 else .15
        hole = .3
        out += [block(x0, -hole, y0, y1, z - .05, z, 'steel', None, 0), block(hole, x1, y0, y1, z - .05, z, 'steel', None, 0), block(-hole, hole, .85, y1, z - .05, z, 'steel', None, 0)]
        out += railing([(x0 + .03, y0 + .03, z), (x0 + .03, y1 - .03, z), (x1 - .03, y1 - .03, z), (x1 - .03, y0 + .03, z)], 1.6)
        out += [bar((x, y1 - .1, z - .06), (0, .1, z - 1.3), .07) for x in (x0 + .1, x1 - .1)] + [bar((x0, .5, z - .09), (x1, .5, z - .09), .08)]
    # the switch box, its conduit, an earth strap
    out += [block(.5, 1.08, .78, 1.08, 1.05, 1.95, 'painted', None, .015), block(.56, .62, .9, .96, .6, 1.1, 'steel', None, 0), block(.96, 1.02, .9, .96, .6, 1.1, 'steel', None, 0),
            pipe(hk.fillet([(.79, .9, 1.95), (.79, .9, 2.3), (.2, .36, 2.3), (.2, .36, 2.9)], .1, 3), .03, 'painted', 6)]
    return hk.join('mast', out)


MAST_STAINS = [run(x, y, .95, .16, .8, .9) for x, y in ((-.5, -.95), (.55, -.95), (.1, .95), (-.95, .3), (.95, -.3))] + [run(0, .4, z, .25, 2.5, .7) for z in (20.8, 13.4, 26.4)] + [run(0, -.35, 13.4, .2, 3, .5)]


# ---- the tunnel mouth -------------------------------------------------------------------------------------------------------------------------------

def portal():
    rnd, out = random.Random(4), []
    W, H, L = 1.6, 2.8, 6.0
    # the frame: jambs and lintel in one ring, its inner edge splayed
    n = 5
    def ringat(hw, top, y, low=SINK): return [Vector((-hw, y, low + (top - low) * k / 9)) for k in range(9)] + [Vector((-hw + 2 * hw * k / 8, y, top)) for k in range(8)] + [Vector((hw, y, top - (top - low) * k / 9)) for k in range(10)]
    loops = [ringat(2.5, 3.6, .8), ringat(2.5, 3.6, .3), ringat(2.5, 3.6, .02), ringat(2.48, 3.58, 0), ringat(2.3, 3.42, 0), ringat(2.1, 3.25, 0), ringat(1.9, 3.08, 0), ringat(W + .13, H + .13, 0), ringat(W + .11, H + .11, .02), ringat(W, H, .3), ringat(W, H, .8)]
    f = skin(loops[::-1], 'concrete', False)
    out.append(hk.roughen(f, .009, .3, lambda p: 1 if p.y < .25 else 0))
    # the bore: floor, walls and ceiling seen from inside, with a rib every metre and a half
    ys = [.8, 1.1, 1.4, 1.42, 1.52, 1.54, 2.0, 2.4, 2.9, 2.92, 3.02, 3.04, 3.5, 3.9, 4.4, 4.42, 4.52, 4.54, 5.0, 5.5, L]
    out.append(skin([ringat(W - (.05 if round(y, 2) in (1.42, 1.52, 2.92, 3.02, 4.42, 4.52) else 0), H - (.05 if round(y, 2) in (1.42, 1.52, 2.92, 3.02, 4.42, 4.52) else 0), y, 0) for y in ys[::-1]], 'concrete', False))
    floor = block(-W, W, .0, 4.3, SINK, 0, 'concrete', (.32, .36, None), .025, skip='zxXY')
    hk.roughen(floor, .012, .35, lambda p: 1 if p.z > -.1 and p.y < 4.2 and abs(p.x) < 1.55 else 0)
    for v in floor.data.vertices:                                # feet have hollowed the threshold where people walk
        if v.co.z > -.1: v.co.z -= .035 * math.exp(-(v.co.x / .75) ** 2) * math.exp(-(max(0, v.co.y) / .5) ** 2)
    out.append(floor)
    out.append(hk.strip([(-W, .42, .006), (W, .42, .006)], .06, .02, 'steel', up=(0, 1, 0)))
    # steps up into the dark
    y, z = 4.3, 0
    for k in range(5): out.append(block(-W, W, y + .3 * k, y + .3 * k + (.3 if k < 4 else .5), z, z + .17 * (k + 1), 'concrete', (.4, None, None), .015, skip='zxXY'))
    out.append(hk.hollow(hk.mesh([(-W, L - .02, 0), (W, L - .02, 0), (W, L - .02, H), (-W, L - .02, H)], [(0, 1, 2, 3)], 'concrete'), .97))
    # the lit strip, conduit, a handrail at the steps
    out += [block(-.12, .12, .9, 4.6, H - .09, H + .02, 'painted', None, .01, skip='Z'), skin([[(-.1, .95, H - .094), (.1, .95, H - .094)], [(-.1, 4.55, H - .094), (.1, 4.55, H - .094)]][::-1], 'lamp', False)]
    out += [pipe([(-W + .07, .85, 2.35), (-W + .07, 5.9, 2.35)], .025, 'painted', 6), pipe([(-W + .07, .85, 2.27), (-W + .07, 5.9, 2.27)], .018, 'painted', 6), block(-W, -W + .13, 2.1, 2.35, 2.16, 2.46, 'painted', None, .01)]
    out += [pipe([(W - .09, 3.6, .95), (W - .09, 4.2, .95), (W - .09, 5.9, 1.9)], .022, 'steel', 6)] + [bar((W - .02, y_, z_ - .06), (W - .09, y_, z_), .025, 'steel') for y_, z_ in ((3.75, .95), (5.0, 1.4))]
    # the gate: two leaves a side, folded back against the jambs
    for q in (-1, 1):
        for j, (hx, hy, deg) in enumerate(((W - .06, .5, 96), (W - .17, .54, 83))):
            G = T((q * hx, hy, .03)) @ (hk.turned(z=deg + rnd.uniform(-3, 3)) if q > 0 else hk.turned(z=180 - deg + rnd.uniform(-3, 3)))
            leaf = [bar((x, 0, 0), (x, 0, 2.5), .02, 'steel') for x in cuts(.1, .72, .125)] + [bar((x, 0, 0), (x, 0, 2.55), .045, 'steel', True) for x in (0, .78)] + [bar((0, 0, z_), (.78, 0, z_), .045, 'steel') for z_ in (.05, 1.15, 2.5)]
            for o in leaf: o.data.transform(G)
            out += leaf
        out += [block(min(q * W, q * (W - .1)), max(q * W, q * (W - .1)), .45, .56, z_, z_ + .1, 'steel', None, .006) for z_ in (.3, 2.2)]
    # the sign box, a lamp each side of it, sand blown into the corners
    out += [block(-1.35, 1.35, -.2, .02, 3.02, 3.5, 'painted', .5, .015, skip='Y'), block(-1.29, 1.29, -.235, -.19, 3.07, 3.45, 'signface', .6, 0, skip='Y')]
    out += [block(x - .03, x + .03, -.16, .0, 3.48, 3.55, 'steel', None, 0) for x in (-.9, .9)]
    for q in (-1, 1): out += [block(q * 2.08 - .1, q * 2.08 + .1, -.12, .01, 2.3, 2.62, 'painted', None, .015, skip='Y'), block(q * 2.08 - .07, q * 2.08 + .07, -.135, -.1, 2.34, 2.58, 'lamp', None, 0, skip='Y')]
    out += [drift([(q * 1.58, .7), (q * 1.58, 3.2), (q * 1.05, 1.3)], .13, rnd) for q in (-1, 1)]
    return hk.join('portal', out)


def drift(tri, high, rnd):
    """A little wedge of blown sand in a corner: high along its first side, nothing at its third point."""
    a, b, c = [Vector((*p, 0)) for p in tri]
    n, m = 7, 4
    rows = []
    for j in range(m + 1):
        t = j / m
        row = []
        for i in range(n + 1):
            s = i / n
            wide = math.sin(math.pi * min(.97, max(.03, s))) ** .7 * (.94 + .12 * rnd.random())
            p = a.lerp(b, s) + (c - a.lerp(b, .3)) * t * wide
            row.append((p.x, p.y, high * wide * (1 - t) ** 1.6 + .004))
        rows.append(row)
    ob = skin(rows, 'sand', False)
    if ob.data.polygons[0].normal.z < 0: ob.data.flip_normals()
    return ob


PORTAL_STAINS = [run(x, 0, z, w, l, k) for x, z, w, l, k in ((-2.3, 3.6, .14, 2.2, .8), (-1.2, 3.02, .1, .5, .9), (1.2, 3.02, .1, .5, .9), (2.25, 3.6, .18, 2.9, .7), (1.9, 3.6, .1, 1.4, .8), (-1.8, 2.3, .08, 1.1, .7))] + [run(-1.6, 2.9, 2.7, .3, 2.3, .8), run(1.6, 1.8, 2.7, .3, 2, .6)]


# ---- the kiosk --------------------------------------------------------------------------------------------------------------------------------------

def kiosk():
    rnd, out = random.Random(6), []
    s = .62
    X, Y, H, t = 3.5, 2.0, 2.78, .2
    x0, x1, sill, top = -2.6, 1.5, 1.0, 2.35                       # the hatch in the front wall
    out.append(block(-X - .25, X + .25, -Y - .5, Y + .2, SINK, .12, 'concrete', (.7, .7, None), .02, skip='z'))
    wall = lambda a, b, c, d, lo, hi, skip='zZ': block(a, b, c, d, lo, hi, 'concrete', s, .018, skip=skip)
    out += [wall(-X, X, Y - t, Y, .12, H), wall(-X, -X + t, -Y, Y - t, .12, H, 'zZY'), wall(X - t, X, -Y, Y - t, .12, H, 'zZY')]
    out += [wall(-X + t, x0, -Y, -Y + t, .12, H, 'zZx'), wall(x1, X - t, -Y, -Y + t, .12, H, 'zZX'), wall(x0, x1, -Y, -Y + t, .12, sill, 'zxX'), wall(x0, x1, -Y, -Y + t, top, H, 'ZxX')]
    # the canopy slab: long to the front, thinner at the lip, a drip groove under it
    out.append(block(-X - .45, X + .45, -Y - 2.0, Y + .4, H, H + .32, 'concrete', (.7, .7, None), .022, shape=lambda p: Vector((p.x, p.y, p.z + (.13 * min(1, max(0, (-Y - p.y) / 2)) if p.z < H + .1 else 0)))))
    for x in (-X + .1, X - .1): out.append(prism([(-Y - 1.75, H + .1), (-Y + .02, H + .02), (-Y + .02, H - 1.5), (-Y - .16, H - 1.5)], x - .1, x + .1, bevel=.015))
    # rolled shutter, half open: its box, the slats, the guides
    out += [block(x0 - .06, x1 + .06, -Y - .22, -Y + .02, top - .02, top + .28, 'painted', .6, .02, skip='Y')]
    low, n = 1.72, 9
    prof = []
    for k in range(n): a = top - (top - low) * k / n; b = top - (top - low) * (k + 1) / n; prof += [(-.02, a - .006), (-.045, a * .7 + b * .3), (-.045, a * .3 + b * .7)]
    prof.append((-.02, low))
    xs = cuts(x0, x1, .82)
    out.append(skin([[(x, -Y - .03 + d, z - .012 * math.sin(math.pi * i / (len(xs) - 1)) * (top - z)) for i, x in enumerate(xs)] for d, z in prof[::-1]], 'painted', False))
    out.append(block(x0, x1, -Y - .09, -Y - .03, low - .07, low, 'steel', None, .008))
    out += [block(x - .035, x + .035, -Y - .1, -Y, sill, top, 'steel', None, .006, skip='Y') for x in (x0, x1)]
    # counter, a shelf and boxes seen in the dark inside
    out.append(block(x0 - .15, x1 + .15, -Y - .42, -Y + .3, sill, sill + .07, 'steel', (.5, None, None), .012))
    out += [prism([(-Y - .36, sill), (-Y, sill), (-Y, sill - .32)], x - .03, x + .03, mat='steel') for x in (-2.3, -.6, 1.2)]
    out += [block(-X + t, X - t, Y - t - .45, Y - t, z, z + .04, 'timber', None, 0) for z in (1.15, 1.75)] + [block(x, x + w, Y - t - .4, Y - t - .1, 1.19, 1.19 + h, 'painted', None, .01) for x, w, h in ((-2.2, .5, .4), (-1.5, .35, .3), (-.2, .6, .35), (.7, .3, .45))]
    # a door in the end wall, vents at the back, an air unit, a bin, a pipe down the corner
    out += door(T((X, .7, .12)) @ hk.turned(z=90), .95)
    for x in (-2.2, 0, 2.2): out += louvre(T((x, Y + .001, 1.85)) @ hk.turned(z=180), 1.0, .5, 4)
    out += cooler(T((2.4, 1.1, H + .32)) @ hk.turned(z=4), 1.2, .6, .9)
    out += [hk.lathe([(.12, 0), (.12, .35), (.2, .36), (.2, .42), (0, .5)], 8, 'painted', T((x, .6, H + .3))) for x in (-2, -1.1)]
    b = T((2.55, -Y - .62, 0)) @ hk.turned(2, -1, 11)
    out += [hk.lathe([(0, .1), (.23, .1, .01), (.27, .9, .01), (.285, .9), (.285, .95, .01), (.25, .95), (.24, .5), (0, .45)], 11, 'painted', b), hk.lathe([(.262, .7), (.272, .72), (.272, .78), (.264, .8)], 11, 'steel', b)]
    out += [pipe(hk.fillet([(-X - .05, Y - .3, H + .05), (-X - .05, Y - .3, .4), (-X - .25, Y - .3, .2)], .1, 3), .045, 'painted', 7, True)] + [block(-X - .11, -X, Y - .36, Y - .24, z, z + .04, 'steel', None, 0) for z in (.8, 2.1)]
    out.append(block(1.95, 2.95, -Y - .04, -Y, 1.25, 2.0, 'signface', .5, .008, skip='Y'))
    x = -.5
    out += [block(x - .4, x + .4, -Y - 1.1, -Y - .95, H, H + .08, 'painted', None, .008), hk.mesh([(x - .37, -Y - 1.08, H - .003), (x - .37, -Y - .97, H - .003), (x + .37, -Y - .97, H - .003), (x + .37, -Y - 1.08, H - .003)], [(0, 1, 2, 3)], 'lamp')]
    out += [drift([(-3.45, -2.02), (-1.2, -2.02), (-2.6, -2.45)], .16, rnd), drift([(3.74, -1.9), (3.74, .3), (4.35, -1.1)], .13, rnd)]
    return hk.join('kiosk', out)


KIOSK_STAINS = [run(x, y, z, w, l, k) for x, y, z, w, l, k in ((-3.2, -2, 2.7, .2, 2, .8), (2.9, -2, 2.7, .25, 2.3, .7), (-2.7, -2, 1.0, .1, .8, .9), (1.6, -2, 1.0, .1, .8, .9), (-.6, -2.05, .98, .15, .7, .6),
    (3.5, -1.3, 2.7, .3, 2.2, .8), (3.5, 1.5, 2.7, .2, 1.6, .6), (-3.5, -.8, 2.7, .3, 2.4, .7), (-3.5, 1.4, 2.7, .2, 2.6, .8))] + [run(x + d, 2, 1.8, .1, 1.4, .85) for x in (-2.2, 0, 2.2) for d in (-.45, .4)] + [run(x, -4, 3.1, .22, .4, .9) for x in (-3, -1.1, .9, 2.4, 3.6)]


# ---- the start gantry -------------------------------------------------------------------------------------------------------------------------------

def gantry(far=False):
    rnd, out = random.Random(9), []
    S, seat = 13.05, 8.45                                          # half the clear span; where the beam sits
    lo, hi, y0, y1 = 8.7, 10.35, -.8, .8
    b = 0 if far else .03
    for q in (-1, 1):
        def shape(p, q=q):
            f = max(0, p.z) / seat
            x = S + (p.x - S) * (1.15 - .35 * f)
            return Vector((q * x, p.y * (.62 + .5 * f), p.z))
        out.append(block(S, S + 1.05, -1.25, 1.25, SINK, seat, 'concrete', None if far else (.6, .6, .8), b, shape=shape, skip='z'))
        out.append(block(min(q * (S - .02), q * (S + 1.75)), max(q * (S - .02), q * (S + 1.75)), -1.4, 1.4, SINK, .3, 'concrete', None if far else (.6, .5, .3), b, skip='z'))
        if not far: out += [block(q * (S + .5) - .22, q * (S + .5) + .22, y - .2, y + .2, seat, lo - .06, 'steel', None, .01) for y in (y0, y1)]
        else: out.append(block(q * (S + .5) - .22, q * (S + .5) + .22, y0, y1, seat, lo, 'steel', None, 0))
    E = S + .95
    for y in (y0, y1):
        for z in (lo, hi): out.append(bar((-E, y, z), (E, y, z), .16, 'painted', True))
    n = 6 if far else 12
    xs = cuts(-E, E, 2 * E / n)
    for i, (a, c) in enumerate(zip(xs, xs[1:])):
        up = i % 2
        for y in (y0, y1): out.append(bar((a, y, hi if up else lo), (c, y, lo if up else hi), .09, 'painted'))
        if far: continue
        out += [bar((a, y, lo), (a, y, hi), .07, 'painted') for y in (y0, y1)] + [bar((a, y0, z), (a, y1, z), .07, 'painted') for z in (lo, hi)]
    if not far: out += [bar((E, y, lo), (E, y, hi), .07, 'painted') for y in (y0, y1)] + [bar((E, y0, hi), (E, y1, hi), .07, 'painted')]
    # the catwalk along the back
    out.append(block(-E, E, y1 + .08, y1 + .95, lo - .02, lo + .03, 'steel', None if far else (2.4, None, None), 0))
    if far: out += [bar((-E, y1 + .92, lo + 1.1), (E, y1 + .92, lo + 1.1), .06), block(-5, 5, y0 - .2, y0 - .12, lo + .1, hi + .55, 'white', None, 0)]
    else:
        out += railing([(-E, y1 + .92, lo + .03), (E, y1 + .92, lo + .03)], 2.0) + [bar((x, y1, lo - .05), (x, y1 + .95, lo - .05), .07) for x in xs]
        # the blank board: sheets on rails, not quite in line
        for k in range(5):
            M = T((-4 + 2 * k, y0 - .2 + rnd.uniform(-.008, .008), (lo + hi) / 2 + .3)) @ hk.turned(rnd.uniform(-.5, .5), rnd.uniform(-.15, .15), rnd.uniform(-.3, .3))
            out.append(block(-.992, .992, -.02, .02, -1.02, 1.02, 'white', 1.05, 0, M))
        out += [bar((-5, y0 - .13, z), (5, y0 - .13, z), .06, 'steel', True) for z in (lo + .35, hi + .3)]
        out += [bar((x, y0 - .1, hi), (x, y0 - .1, hi + .85), .06, 'steel', True) for x in (-4.6, -1.5, 1.5, 4.6)]
    # ten pairs of lamps hung from the front chord
    for k in range(10):
        x = -11.25 + 2.5 * k
        if far: out.append(block(x - .5, x + .5, y0 - .36, y0 - .1, 8.18, 8.58, 'lamp', None, 0, skip='YZxX')); continue
        out.append(bar((x, y0 - .02, lo), (x, y0 - .02, 8.38), .06, 'steel'))
        out.append(bar((x - .52, y0 - .02, 8.38), (x + .52, y0 - .02, 8.38), .06, 'steel', True))
        for d in (-.28, .28): out += lampbox(aim((x + d, y0 - .06, 8.38), 8 + rnd.uniform(-3, 3), rnd.uniform(-3, 3)), .23, .28)
    if far: return hk.join('gantry_far', out)
    # a ladder up the back of one leg, a cable down it, its box
    L = lambda z: 1.25 * (.62 + .5 * max(0, z) / seat) + .16
    lx = S + .5
    for d in (-.2, .2): out.append(hk.sweep([(lx + d, L(.4), .3), (lx + d, L(seat), seat), (lx + d, L(seat), lo + 1.1)], [(-.01, -.028), (.01, -.028), (.01, .028), (-.01, .028)], 'painted', up=(0, 1, 0)))
    z = .6
    while z < lo: out.append(pipe([(lx - .2, L(z), z), (lx + .2, L(z), z)], .012, 'painted', 3)); z += .3
    out += [pipe([(-lx - .25, L(z0_) - .11, z0_) for z0_ in (1.3, 4, seat, lo)], .03, 'rubber', 5), block(-lx - .55, -lx + .05, L(1) - .2, L(1) + .1, .75, 1.55, 'painted', None, .015)]
    out += [stud(T((q * (S + x), y, .3))) for q in (-1, 1) for x in (.1, 1.5) for y in (-1.2, 0, 1.2)]
    return hk.join('gantry', out)


GANTRY_STAINS = [run(q * x, y, 8.45, w, l, k) for q in (-1, 1) for x, y, w, l, k in ((13.2, -1.3, .22, 5, .9), (13.9, -1.3, .16, 3, .7), (13.05, .4, .25, 4.5, .8), (13.05, -.7, .2, 3.2, .7), (13.9, 1.2, .2, 5, .7))] + [run(x, -1.02, 11.0, .18, 1.7, .6) for x in (-4.6, -1.5, 1.5, 4.6)]


# ---- the marshal's post -----------------------------------------------------------------------------------------------------------------------------

def marshal():
    rnd, out = random.Random(12), []
    X, F, B, Z = 1.6, -1.2, 1.2, .95
    for x in (-1.15, 1.15):                                        # two tapering walls carry the deck
        out.append(block(x - .14, x + .14, F, B, SINK, Z - .2, 'concrete', .38, .018, shape=lambda p: Vector((p.x, p.y * (.72 + .24 * max(0, p.z) / .75), p.z)), skip='zZ'))
    out.append(block(-X, X, F - .1, B + .1, Z - .2, Z, 'concrete', (.55, .6, None), .02))
    # one deep fin at the back holds the roof, two thin posts the front
    for x in (-X + .2, X - .2): out.append(prism([(B - .5, Z), (B + .05, Z), (B + .05, 3.32), (F + .4, 3.32), (B - .85, 2.95)], x - .11, x + .11, bevel=.018))
    out.append(block(-X + .3, X - .3, B - .13, B, Z, 2.2, 'concrete', .4, .015, skip='zxX'))
    out += [bar((x, F + .12, Z), (x, F + .12, 3.34), .08, 'painted') for x in (-X + .2, X - .2)] + [block(x - .1, x + .1, F + .02, F + .22, Z, Z + .015, 'painted', None, 0, skip='z') for x in (-X + .2, X - .2)]
    out.append(block(-X - .35, X + .35, F - .75, B + .35, 3.32, 3.52, 'concrete', (.65, .65, None), .02, shape=lambda p: Vector((p.x, p.y, p.z + (.09 * min(1, max(0, -p.y - .8)) if p.z < 3.4 else 0) + .02 * p.y))))
    out += [block(-1.05 + 1.08 * k, -.02 + 1.08 * k, -1.0, .75, 3.6, 3.64, 'solar', None, 0, hk.turned(x=1.2)) for k in range(2)] + [bar((x, y, 3.5), (x, y, 3.62), .04, 'steel') for x in (-.9, 0, .9) for y in (-.8, .6)]
    # steps up at the -x end, with their rail
    for k in range(5): out.append(block(-X - .28 * (5 - k), -X - .28 * (4 - k) + .0, -.5, .5, SINK if not k else 0, .19 * (k + 1) - .0, 'concrete', (None, .5, .5), .015, skip='zX'))
    out += railing([(-X - 1.35, -.45, .19), (-X - .05, -.45, Z)], 1.3, .98) + railing([(-X - 1.35, .45, .19), (-X - .05, .45, Z)], 1.3, .98)
    e = .06
    out += railing([(-X + e, -.55, Z), (-X + e, F - .02, Z), (X - e, F - .02, Z), (X - e, B - .55, Z)], 1.1) + railing([(-X + e, .55, Z), (-X + e, B - .55, Z)], .6)
    out += [block(-X + .1, X - .1, F - .075, F - .055, Z + .06, Z + .5, 'painted', .6, .004)]
    # the flag rack on the front rail: a sloped tray, rolled flags standing in it
    out += [block(.25, 1.35, F + .06, F + .3, Z + .32, Z + .37, 'painted', None, .006), block(.25, 1.35, F + .06, F + .3, Z + .86, Z + .89, 'painted', None, .006)] + [bar((x, F + .18, Z + .32), (x, F + .18, Z + .88), .03) for x in (.27, 1.33)]
    for k in range(5):
        x, l = .38 + .21 * k, rnd.uniform(-.05, .05)
        foot, tip = Vector((x, F + .18, Z + .36)), Vector((x + l, F + .24, Z + 1.75))
        out.append(pipe([foot, tip], .012, 'timber', 5, True))
        d = tip - foot; q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        out.append(hk.roughen(hk.lathe([(.016, .62), (.05, .68), (.045, .95), (.055, 1.15), (.03, 1.34), (.014, 1.36)], 6, 'canvas', T(foot) @ q), .012, .1))
    # extinguisher box, a stool, a wireless box with its whip, a lamp under the roof
    out += [block(-1.25, -.7, B - .42, B - .14, Z + .02, Z + .86, 'redpaint', None, .02), block(-1.21, -.74, B - .432, B - .415, Z + .07, Z + .81, 'redpaint', None, .004, skip='Y'), pipe([(-.8, B - .43, Z + .4), (-.8, B - .47, Z + .42), (-.8, B - .47, Z + .52), (-.8, B - .43, Z + .54)], .008, 'steel', 4)]
    st = T((.55, .1, Z)) @ hk.turned(z=20)
    out += [hk.lathe([(.17, .44), (.18, .45), (.18, .48), (0, .49)], 9, 'timber', st)] + [pipe([(.17 * c, .17 * s, 0), (.1 * c, .1 * s, .45)], .013, 'steel', 5, matrix=st) for c, s in ((1, 0), (-.5, .87), (-.5, -.87))]
    out += [block(.4, .75, B - .3, B - .13, 1.75, 2.05, 'painted', None, .012), pipe([(X - .25, B + .1, 2.6), (X - .25, B + .1, 5.0)], .012, 'painted', 5, True)]
    out += [block(-.35, .35, -.16, -.04, 3.24, 3.33, 'painted', None, .008), hk.mesh([(-.32, -.14, 3.236), (-.32, -.06, 3.236), (.32, -.06, 3.236), (.32, -.14, 3.236)], [(0, 1, 2, 3)], 'lamp')]
    out.append(drift([(1.27, -.9), (1.27, .8), (1.9, -.2)], .1, rnd))
    return hk.join('marshal', out)


MARSHAL_STAINS = [run(x, F_, Z_, w, l, k) for x, F_, Z_, w, l, k in ((-1.5, -1.3, .95, .1, .6, .9), (-.4, -1.3, .95, .1, .4, .8), (.7, -1.3, .95, .1, .5, .9), (1.5, -1.3, .95, .12, .6, .9), (-1.4, 1.25, 3.3, .15, 2, .8), (1.4, 1.25, 3.3, .15, 1.6, .7), (.3, 1.2, 2.2, .25, 1.2, .6),
    (1.6, 0, .95, .15, .5, .7), (-1.9, .6, 3.45, .2, .4, .8), (1.9, -1, 3.45, .2, .4, .8), (-1.15, -1.0, .75, .2, .8, .6), (1.15, -1.0, .75, .2, .9, .7))]


# ---- the wall and its fence -------------------------------------------------------------------------------------------------------------------------

BEND = [(.1, 1.0), (.1, 3.55), (-.42, 4.5)]                        # the fence line, (y, z): upright, then leaning in over the road


def barrier(far=False):
    out = []
    tri = lambda r: [(r * math.cos(a), r * math.sin(a)) for a in (.52, 2.62, 4.71)]
    line = lambda t: (lambda k, f: (BEND[k][0] + (BEND[k + 1][0] - BEND[k][0]) * f, BEND[k][1] + (BEND[k + 1][1] - BEND[k][1]) * f))(*((0, t / .7) if t <= .7 else (1, (t - .7) / .3)))
    if far:
        out.append(skin([[(-3, y, z), (3, y, z)] for y, z in ((-.26, 0), (-.13, 1), (.17, 1), (.26, 0))], 'concrete', False))
        for x in (-1.5, 1.5): out.append(hk.sweep([(x, y, z) for y, z in BEND], tri(.075), 'painted', cap=False))
        out.append(hk.sweep([(-3, *BEND[2]), (3, *BEND[2])], tri(.045), 'painted', cap=False))
        return hk.join('barrier_far', out)
    rnd = random.Random(2)
    prof = [(-.3, SINK), (-.3, .09), (-.27, .12), (-.17, .42), (-.13, .96), (-.1, 1.0), (.15, 1.0), (.18, .96), (.27, SINK)]
    xs = [-3, -2.97, -2.1, -1.2, -.3, .6, 1.4, 2.2, 2.97, 3]
    chip = lambda i: .02 if i in (0, len(xs) - 1) else 0             # a chamfer at each end draws the joint between two lengths
    out.append(skin([[(x, y - math.copysign(chip(i), y), z - (chip(i) if z > .9 else 0)) for i, x in enumerate(xs)] for y, z in prof], 'concrete', False))
    for x in (-1.5, 1.5):
        out.append(hk.sweep([(x, y, z) for y, z in [(.1, .98), *BEND[1:]]], [(-.04, -.06), (.04, -.06), (.04, .06), (-.04, .06)], 'painted', up=(0, 1, .01), cap=True))
        out.append(block(x - .13, x + .13, -.03, .15, 1.0, 1.025, 'steel', None, 0, skip='z'))
    front = -.075
    for t, r in ((.03, .013), (.17, .013), (.31, .013), (.45, .013), (.59, .013), (.71, .016), (.85, .013), (.995, .018)):       # cables
        y, z = line(t)
        out.append(hk.sweep([(-3, y + front, z), (-.2, y + front, z - rnd.uniform(.004, .02)), (3, y + front, z)], tri(r), 'steel', cap=False))
    for k in range(12):                                            # uprights of the mesh
        x = -2.75 + .5 * k + rnd.uniform(-.01, .01)
        out.append(hk.sweep([(x, BEND[0][0] + front * .8, 1.02), (x, BEND[1][0] + front * .8, BEND[1][1]), (x, BEND[2][0] + front * .8, BEND[2][1])], tri(.008), 'painted', cap=False))
    return hk.join('barrier', out)


BARRIER_STAINS = [run(x, y, 1.0, .2, .9, k) for x, y, k in ((-1.5, -.13, .9), (1.5, -.13, .8), (-2.97, -.14, .6), (2.97, -.14, .6), (-1.5, .2, .8), (1.5, .2, .9))]


# ---- the tyres --------------------------------------------------------------------------------------------------------------------------------------

def bench(far=False):
    rnd, out = random.Random(7), []
    N, D, H = 9, 4, 1.2
    p = 6 / N; R = p / 2 + .004
    depth = D * p
    if far:
        out.append(block(-3, 3, -depth / 2, depth / 2, SINK, H, 'rubber', (1.5, None, None), 0, skip='z'))
        return hk.join('bench_far', out)
    for j in range(D):
        for i in range(N):
            x, y = -3 + p * (i + .5), -depth / 2 + p * (j + .5)
            front, back, end = j == 0, j == D - 1, i in (0, N - 1)
            lean, turn = (rnd.uniform(-.02, .02), rnd.uniform(-.02, .02)), rnd.uniform(-.2, .2)
            if front: a0, a1, k, tyres = math.pi, math.tau, 4, 4
            elif back: a0, a1, k, tyres = 0, math.pi, 3, 1
            elif end: a0, a1, k, tyres = (math.pi / 2, math.pi * 1.5, 3, 2) if i == 0 else (-math.pi / 2, math.pi / 2, 3, 2)
            else: k = 0
            dy = 0 if not front else rnd.uniform(-.025, .012)
            top = H + rnd.uniform(-.02, .025) - (.025 if back else 0)
            if k:
                prof = []
                for t in range(tyres):
                    fat, e = R + rnd.uniform(-.008, .008), .05
                    prof += [(R - .06, top * t / tyres)] + ([(fat, top * t / tyres + e), (fat, top * (t + 1) / tyres - e)] if front else [(fat, top * (t + .5) / tyres)])
                prof.append((R - .06, top))
                shift = [(rnd.uniform(-.012, .012), rnd.uniform(-.012, .012)) for _ in range(tyres + 1)]
                loops = [[(x + lean[0] * z + shift[m // (3 if front else 2)][0] + r * math.cos(a0 + (a1 - a0) * q / k), y + dy + lean[1] * z + shift[m // (3 if front else 2)][1] + r * math.sin(a0 + (a1 - a0) * q / k), z) for q in range(k + 1)] for m, (r, z) in enumerate(prof)]
                out.append(skin(loops, 'white' if front and i in (1, 4, 7) else 'rubber', False))
            c = [(x + lean[0] * top + (R - .055) * math.cos(math.tau * q / 8), y + dy + lean[1] * top + (R - .055) * math.sin(math.tau * q / 8), top - .004) for q in range(8)]
            out.append(hk.mesh(c, [tuple(range(8))], 'rubber'))
            c = [(x + lean[0] * top + R * .56 * math.cos(turn + math.tau * q / 6), y + dy + lean[1] * top + R * .56 * math.sin(turn + math.tau * q / 6), top) for q in range(6)]
            out.append(hk.hollow(hk.mesh(c, [tuple(range(6))], 'rubber'), .9))
    out.append(block(-2.8, 2.8, -depth / 2 + .28, depth / 2 - .2, 0, 1.165, 'rubber', None, 0, skip='z'))      # no light between the stacks
    # two belts drawn tight round the lot
    for z in (.32, .9):
        q = [(-3.02, -depth / 2 - .03), (3.02, -depth / 2 - .03), (3.02, depth / 2 + .02), (-3.02, depth / 2 + .02)]
        lo_, hi_ = [[(x, y, z + d + .01 * math.sin(3 * x + y)) for x, y in q] for d in (-.09, .09)]
        inn = [(x * .985, y * .97, z + .09) for x, y in q]
        out.append(skin([lo_, hi_, inn], 'rubber'))
    return hk.join('bench', out)


# ---- out ---------------------------------------------------------------------------------------------------------------------------------------------

def main():
    out = hk.args()[0]
    only = hk.args()[2].split(',') if len(hk.args()) > 2 else None
    hk.reset()
    made = []
    def add(near, far, stains, reach=3, rays=64, crease=50):
        for o in (near, far): finish(o, crease); bake(o, stains=stains, reach=reach, rays=rays)
        lift(far, .55)
        made.extend((near, far))
    def small(make, tris, stains, thin=.05):
        near = make(); finish(near); bake(near, stains=stains, rays=64)
        made.extend((near, lift(hk.far_copy(near, tris, thin=thin), .62, .13)))
    todo = dict(tower=lambda: add(tower(), tower(True), tower_stains(), 6, 48), mast=lambda: add(mast(), mast(True), MAST_STAINS), portal=lambda: small(portal, 280, PORTAL_STAINS, .19),
        kiosk=lambda: small(kiosk, 300, KIOSK_STAINS, .1), gantry=lambda: add(gantry(), gantry(True), GANTRY_STAINS), marshal=lambda: small(marshal, 300, MARSHAL_STAINS, .06),
        barrier=lambda: add(barrier(), barrier(True), BARRIER_STAINS), bench=lambda: add(bench(), bench(True), []))
    for name, make in todo.items():
        if not only or name in only: make()
    hk.export_glb(made, os.path.join(out, 'track.glb'))


if __name__ == '__main__': main()
