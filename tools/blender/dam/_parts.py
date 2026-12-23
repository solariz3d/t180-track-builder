# tools/blender/dam/_parts.py: SHAPES THE DAM'S AND THE FARMS' PROPS SHARE, on top of hubkit.py. Not run by the command (its name starts with _).
# Blender's frame throughout: +Z up, and the FRONT IS -Y (the file's +z). `slab` boxes are given by their extents and carry the building's own metres as uv.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
RY = lambda d: hk.turned(y=d)
RX = lambda d: hk.turned(x=d)
RZ = lambda d: hk.turned(z=d)
FRONT = RX(90)            # local Z looks out of the front (-Y); local X stays X, local Y is up
TO = {'f': RX(90), 'b': RZ(180) @ RX(90), 'r': RZ(90) @ RX(90), 'l': RZ(-90) @ RX(90)}   # the same for each side: front, back, right (+X), left


def slab(x, y, z, mat='concrete', bevel=.02, cuts=0, segments=1):
    """A box by its extents, its uv the prop's own metres."""
    if min(x[1] - x[0], y[1] - y[0], z[1] - z[0]) < .075: bevel = 0   # too thin for its bevel to be seen
    ob = hk.box((x[1] - x[0], y[1] - y[0], z[1] - z[0]), bevel, mat, T(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2)), segments, cuts)
    hk.uv_box(ob)
    return ob


def beam(a, b, w, d, mat='painted', bevel=.006, up=(0, 0, 1)):
    """A square bar from a to b, `w` across and `d` along `up`; uv runs along it (a plank's grain does too)."""
    a, b = Vector(a), Vector(b)
    if min(w, d) < .075: bevel = 0
    z = (b - a).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x)
    m = Matrix.Translation((a + b) / 2) @ Matrix((x, y, z)).transposed().to_4x4()
    return shift(hk.box((w, d, (b - a).length), bevel, mat, m), a)


def shift(ob, seed, span=3.0):
    """Slide a part's uv somewhere of its own, so two planks or two stones are never the same."""
    r = random.Random(str(tuple(round(c, 3) for c in seed)))
    u, v = r.uniform(0, span), r.uniform(0, span)
    for l in ob.data.uv_layers.active.data: l.uv = (l.uv[0] + u, l.uv[1] + v)
    return ob


def flat(path, width, thick, mat='painted', up=(0, 0, 1), **kw):
    """A flat bar along a path with square edges: hk.strip at half the price."""
    x, y = thick / 2, width / 2
    return hk.sweep(path, [(x, -y), (x, y), (-x, y), (-x, -y)], mat, up=up, **kw)


def isection(a, b, h, w, web=.02, fl=.025, mat='painted', up=(0, 0, 1)):
    """A rolled I beam."""
    t, y, x, k = web / 2, h / 2, w / 2, fl
    s = [(-x, -y), (x, -y), (x, k - y), (t, k - y), (t, y - k), (x, y - k), (x, y), (-x, y), (-x, y - k), (-t, y - k), (-t, k - y), (-x, k - y)]
    a, b = Vector(a), Vector(b)
    ob = hk.sweep([a, b], s, mat, up=up, cap=False)
    return ob


def nut(m, size=.02, mat='steel', length=0.0, sides=6):
    """A plain hex head, 18 triangles: for the hundreds."""
    r, h = size * .95, size * .7
    return hk.lathe([(r, 0), (r, h), (0, h)] if not length else [(r, 0), (r, h), (size * .5, h), (size * .5, h + length), (0, h + length)], sides, mat, m)


def ring(r, n, fn, start=.5):
    """fn(matrix) at n places round local Z."""
    return [fn(T((r * math.cos(a), r * math.sin(a), 0))) for a in [math.tau * (k + start) / n for k in range(n)]]


def flange(m, r, out=.1, thick=.03, bolts=12, size=.022, sides=28, mat='painted', gap=.004):
    """Two bolted flanges on a pipe of radius r along local Z, the joint at the origin."""
    o = r + out; b = min(.004, thick / 5)
    prof = lambda a, c: [(r - .005, a), (o, a), (o, c), (r - .005, c)] if sides < 30 else [(r - .005, a), (o, a), (o, c - b), (o - b, c), (r - .005, c)]
    res = [hk.lathe(prof(gap / 2, gap / 2 + thick), sides, mat, m), hk.lathe(prof(-gap / 2 - thick, -gap / 2), sides, mat, m)]
    res += ring(r + out * .58, bolts, lambda p: nut(m @ p @ T((0, 0, gap / 2 + thick)), size, 'steel'))
    res += ring(r + out * .58, bolts, lambda p: nut(m @ p @ T((0, 0, -gap / 2 - thick)) @ RX(180), size, 'steel', 0, 4))
    return res


def wheel(m, r, bar=.014, spokes=5, mat='painted', sides=28):
    """A hand-wheel round local Z, dished a little toward its hub."""
    out = [hk.tube([(r * math.cos(math.tau * k / sides), r * math.sin(math.tau * k / sides), 0) for k in range(sides)], bar, 7, mat, closed=True, matrix=m),
           hk.lathe([(r * .16, -.035, .004), (r * .16, .012, .004), (0, .012)], 14, mat, m)]
    for k in range(spokes):
        a = math.tau * k / spokes + .3; c, s = math.cos(a), math.sin(a)
        out.append(hk.tube([(r * .1 * c, r * .1 * s, -.02), (r * .55 * c, r * .55 * s, -.012), (r * .98 * c, r * .98 * s, 0)], bar * .72, 6, mat, cap=False, matrix=m))
    return out


def rail(path, height=1.07, posts=1.5, r=.0242, toe=True, mat='painted', ends=True, feet=True, sides=8):
    """Guardrail along straight runs: top rail, midrail, toe board, posts with base plates."""
    out, pts = [], [Vector(p) for p in path]
    lift = lambda h: [p + Vector((0, 0, h)) for p in pts]
    out.append(hk.tube(hk.fillet(lift(height), .08, 3) if len(pts) > 2 else lift(height), r, sides, mat))
    out.append(hk.tube(lift(height * .53), r * .8, sides, mat))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; L = (b - a).length; n = max(1, round(L / posts))
        if toe: out.append(beam(a + Vector((0, 0, .07)), b + Vector((0, 0, .07)), .008, .12, mat, 0))
        for k in range(n + 1):
            if k == 0 and i: continue
            if not ends and k in (0, n): continue
            p = a.lerp(b, k / n)
            out.append(hk.tube([p, p + Vector((0, 0, height - r * .5))], r * .92, sides, mat, cap=False))
            if feet: out.append(hk.box((.13, .13, .012), 0, mat, T(p + Vector((0, 0, .007)))))
    return out


def ladder(m, z0, z1, cage=None, half=.225, mat='painted', over=1.0, stand=None, every=1.8, stands=None):
    """A fixed ladder in the frame m: it climbs Z, the climber stands on the -Y side, the wall is `stand` behind it. `cage` is the height its hoops start at."""
    out = []
    for s in (-half, half):
        out.append(flat([(s, 0, z0), (s, 0, z1 + over)], .06, .011, mat, up=(0, 1, 0), matrix=m))
        if stand:
            n = max(1, round((z1 - z0) / every))
            for z in stands or [z0 + .35 + (z1 - z0 - .5) * k / n for k in range(n + 1)]:
                out.append(hk.box((.01, stand, .05), 0, mat, m @ T((s, stand / 2, z))))
                out.append(hk.box((.12, .01, .13), 0, mat, m @ T((s, stand - .004, z))))
    z = z0 + .3
    while z < z1 + .05:
        out.append(hk.tube([(-half, 0, z), (half, 0, z)], .0115, 6, mat, cap=False, matrix=m)); z += .3
    if cage is not None:
        top, w, d = z1 + over - .05, .36, .74
        n = max(2, round((top - cage) / 1.0))
        hoops = [cage + (top - cage) * k / n for k in range(n + 1)]
        c = d - w
        arc = [(-w * math.cos(t), -c - w * math.sin(t)) for t in [math.pi * k / 10 for k in range(11)]]
        for q in hoops: out.append(flat([(-half, 0, q), *[(x, y, q) for x, y in arc], (half, 0, q)], .05, .007, mat, matrix=m))
        for t in (20, 55, 90, 125, 160):
            a = math.radians(t); x, y = -(w - .008) * math.cos(a), -c - (w - .008) * math.sin(a)
            out.append(flat([(x, y, cage - .02), (x, y, top + .02)], .038, .006, mat, up=(math.sin(a), -math.cos(a), 0), matrix=m))
    return out


def lines(marks, step):
    """Sorted cuts through the marks, no gap wider than step."""
    m = []
    for v in sorted(marks):
        if not m or v - m[-1] > .008: m.append(v)
    out = [m[0]]
    for v in m[1:]:
        n = max(1, math.ceil((v - out[-1]) / step - 1e-6)); a = out[-1]
        out += [a + (v - a) * k / n for k in range(1, n + 1)]
    return out


def on(box, side, u, z, d=0.0):
    """The point on a building's side: u is x on front and back, y on the ends; d is metres into the wall."""
    x0, x1, y0, y1 = box
    return {'f': (u, y0 + d, z), 'b': (u, y1 - d, z), 'r': (x1 - d, u, z), 'l': (x0 + d, u, z)}[side]


def building(box, z, holes=(), mat='concrete', cell=.5, row=.4, grooves=(), marks=None, bevel=.022, groove=(.016, .022), levels=()):
    """Four walls as one closed skin, with pockets for doors and windows pushed into them (dict(side, u, z, deep[, dark])), pour lines as real grooves, and rows
    fine enough for the masks. No top and no floor: a roof covers them."""
    x0, x1, y0, y1 = box
    marks = marks or {}
    zs = lines([z[0], z[1], *levels, *[q for g in grooves for q in (g - groove[1], g, g + groove[1])], *[q for h in holes for q in h['z']]], row)
    verts, faces, dark, index = [], [], [], {}
    def v(side, u, h, d):
        p = on(box, side, u, h, d); k = tuple(round(c, 4) for c in p)
        if k not in index: index[k] = len(verts); verts.append(list(p))
        return index[k]
    for side in 'fbrl':
        lo, hi = (x0, x1) if side in 'fb' else (y0, y1)
        mine = [h for h in holes if h['side'] == side]
        us = lines([lo, hi, *[q for h in mine for q in h['u']], *marks.get(side, ())], cell)
        flip = side in 'bl'
        def at(i, j):
            if not (0 <= i < len(us) - 1 and 0 <= j < len(zs) - 1): return None
            a, b = (us[i] + us[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            for h in mine:
                if h['u'][0] < a < h['u'][1] and h['z'][0] < b < h['z'][1]: return h
        def face(ids, h=0): faces.append(ids[::-1] if flip else ids); dark.append(h)
        for i in range(len(us) - 1):
            for j in range(len(zs) - 1):
                h = at(i, j); d = h['deep'] if h else 0
                c = [(us[i], zs[j]), (us[i + 1], zs[j]), (us[i + 1], zs[j + 1]), (us[i], zs[j + 1])]
                k = h.get('dark', 0) if h else 0
                face([v(side, *p, d) for p in c], k)
                if h:
                    for e, (di, dj) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
                        if at(i + di, j + dj) is h: continue
                        a, b = c[e], c[(e + 1) % 4]
                        face([v(side, *a, 0), v(side, *b, 0), v(side, *b, d), v(side, *a, d)], k * .8)
    for p in verts:   # the pour lines, cut in after
        if any(abs(p[2] - g) < 1e-4 for g in grooves):
            for i, (lo, hi) in ((0, (x0, x1)), (1, (y0, y1))):
                if abs(p[i] - lo) < 1e-4: p[i] += groove[0]
                elif abs(p[i] - hi) < 1e-4: p[i] -= groove[0]
    ob = hk.mesh(verts, faces, mat)
    if any(dark): ob.data.attributes.new(hk.HOLLOW, 'FLOAT', 'FACE').data.foreach_set('value', dark)
    if bevel:   # the outward edges alone: the back corners of a pocket are behind its window
        bm = hk.bmesh.new(); bm.from_mesh(ob.data)
        hk.bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle_signed(0) > 1.1], offset=bevel, segments=1, profile=.5, affect='EDGES')
        bm.to_mesh(ob.data); bm.free()
    return ob


def plugs(box, side, us, zs, holes=(), mat='concrete'):
    """Tie holes: dark spots a hair proud of the wall."""
    out = []
    for u in us:
        for z in zs:
            if any(h['side'] == side and h['u'][0] - .1 < u < h['u'][1] + .1 and h['z'][0] - .1 < z < h['z'][1] + .1 for h in holes): continue
            out.append(hk.hollow(hk.lathe([(.028, .003), (0, .003)], 6, mat, T(on(box, side, u, z)) @ TO[side], nowear=True), .8))
    return out


def masonry(box, side, z, holes=(), stone=(.45, .27), out=.045, joint=.014, rnd=None, mat='sandstone', lean=None, ends=0.0, rough=.012):
    """Dressed or rubble stones as real faces standing off a wall, laid in courses, each with its own piece of the scan."""
    rnd = rnd or random.Random(side)
    x0, x1, y0, y1 = box
    lo, hi = (x0, x1) if side in 'fb' else (y0, y1)
    lo, hi = lo + ends, hi - ends
    verts, faces, uvs = [], [], []
    flip = side in 'bl'
    cuts = sorted({z[0], z[1], *[q for h in holes if h['side'] == side for q in h['z'] if z[0] < q < z[1]]})
    rows = []
    for a, b in zip(cuts, cuts[1:]):
        n = max(1, round((b - a) / stone[1])); w = [rnd.uniform(.75, 1.25) for _ in range(n)]; s = a
        for q in w: e = s + (b - a) * q / sum(w); rows.append((s, e)); s = e
    for a, b in rows:
        free = [(lo, hi)]
        for h in holes:
            if h['side'] == side and h['z'][0] < (a + b) / 2 < h['z'][1]:
                free = [p for s, e in free for p in ((s, min(e, h['u'][0])), (max(s, h['u'][1]), e)) if p[1] - p[0] > .05]
        for s, e in free:
            n = max(1, round((e - s) / stone[0])); w = [rnd.uniform(.6, 1.4) for _ in range(n)]; u = s
            for q in w:
                t = u + (e - s) * q / sum(w)
                j, d = joint, out * rnd.uniform(.65, 1.2)
                i0 = len(verts); c = (rnd.uniform(-9, 9), rnd.uniform(-9, 9))
                c1 = min(t - u, b - a) * .12
                k = lambda s_: rnd.uniform(-s_, s_)
                outer = [(u + j, a + j), (t - j, a + j), (t - j, b - j), (u + j, b - j)]
                sg = ((1, 1), (-1, 1), (-1, -1), (1, -1))
                R = [(p[0] + g[0] * rnd.uniform(0, rough * 1.6), p[1] + g[1] * rnd.uniform(0, rough * 1.2)) for p, g in zip(outer, sg)]
                I = [(p[0] + g[0] * c1 + k(rough), p[1] + g[1] * c1 + k(rough)) for p, g in zip(R, sg)]
                pts = [(p, .012) for p in R] + [(p, -d + k(rough * .5)) for p in I] + [(((u + t) / 2 + k(.03), (a + b) / 2 + k(.02)), -d - rough * rnd.uniform(.2, 1.4))]
                for p, dep in pts:
                    q3 = Vector(on(box, side, p[0], p[1], dep))
                    verts.append(lean(q3) if lean else q3)
                quads = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)]
                for f in quads:
                    f = f[::-1] if flip else f
                    faces.append([i0 + x for x in f]); uvs += [(pts[x][0][0] + c[0], pts[x][0][1] + c[1]) for x in f]
                u = t
    return hk.mesh(verts, faces, mat, uvs, nowear=False)


def border(m, w, h, f, d, mat='painted', outside=False):
    """A picture frame w x h over all, f wide and d proud, facing local +Z: its front, its inner sides and, if asked, its outer ones."""
    q = lambda a, b, z: [(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)]
    vs = q(w / 2, h / 2, d) + q(w / 2 - f, h / 2 - f, d) + q(w / 2 - f, h / 2 - f, 0) + q(w / 2, h / 2, 0)
    fs = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4 + i, 4 + (i + 1) % 4, 8 + (i + 1) % 4, 8 + i) for i in range(4)]
    if outside: fs += [(12 + i, 12 + (i + 1) % 4, (i + 1) % 4, i) for i in range(4)]
    return hk.mesh(vs, fs, mat, None, m)


def louvre(m, w, h, n=None, mat='painted', frame=.07, deep=.09):
    """A louvred panel in a frame, facing local +Z, its middle at m."""
    out = [border(m, w + frame, h + frame, frame, deep, mat, True)]
    out.append(hk.hollow(hk.box((w, h, .01), 0, mat, m @ T((0, 0, .004))), .93))
    n = n or round(h / .12)
    for k in range(n):
        a, e = (w - frame) / 2, .055
        out.append(hk.mesh([(-a, 0, -e), (a, 0, -e), (a, 0, e), (-a, 0, e), (-a, -.008, -e), (a, -.008, -e), (a, -.008, e), (-a, -.008, e)], [(3, 2, 1, 0), (4, 5, 6, 7), (2, 3, 7, 6)], mat, None, m @ T((0, -h / 2 + h * (k + .5) / n, deep * .5)) @ RX(38)))
    return out


def glass(m, w, h, mat='painted', amount=.93):
    """A pane, as a dark plate facing local +Z."""
    return hk.hollow(hk.box((w, h, .012), 0, mat, m), amount)


def window(m, w, h, bars=1, frame=.05, mat='painted'):
    """A steel window for a pocket: frame, bars, dark glass; m is the middle of its back plane, facing local +Z."""
    out = [glass(m @ T((0, 0, .012)), w, h, mat)]
    out.append(border(m @ T((0, 0, .01)), w, h, frame, .05, mat))
    out += [hk.box((.035, h - 2 * frame, .04), 0, mat, m @ T((-w / 2 + w * (k + 1) / (bars + 1), 0, .03))) for k in range(bars)]
    return out


def down(at, width, length, strength=1.0, **kw):
    return dict(at=tuple(at), width=width, length=length, strength=strength, **kw)


def finish(name, parts, stains=(), angle=50, rays=96, reach=3.0, ground=True, extra=()):
    ob = hk.join(name, parts); hk.shade(ob, angle)
    return unbury(hk.bake_masks(ob, ground=ground, stains=stains, rays=rays, reach=reach, extra=extra), reach)


def unbury(ob, reach, below=.3):
    """A post let into a beam has its only vertices inside it, and would be black from end to end. Such a vertex takes the light a little way along its faces."""
    me = ob.data; col = me.color_attributes[hk.MASKS]; tree = hk.BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(f.vertices) for f in me.polygons])
    deep = me.attributes.get(hk.HOLLOW); at = {}
    for f in me.polygons:
        if deep and deep.data[f.index].value > 0: continue
        for li in f.loop_indices:
            c = col.data[li].color
            if c[0] >= below: continue
            i = me.loops[li].vertex_index; p = me.vertices[i].co; q = p + (f.center - p) * .45 + f.normal * .012
            x = f.normal.orthogonal().normalized(); y = f.normal.cross(x); hit = 0.0
            for k in range(24):
                r, a = math.sqrt((k + .5) / 24), k * 2.399963
                t = tree.ray_cast(q, x * (r * math.cos(a)) + y * (r * math.sin(a)) + f.normal * math.sqrt(1 - r * r), reach)[3]
                if t is not None: hit += 1 - t / reach
            at.setdefault(i, []).append((1 - hit / 24, li, c))
    for seen in at.values():
        light = max(s[0] for s in seen) * .8
        for _, li, c in seen: col.data[li].color = (max(c[0], light), c[1], c[2], 1)
    return ob


def main(makers, path):
    """Each maker returns the objects of one prop. Names after the output folders (`-- out downloads gantry lamp`) keep it to those."""
    import time
    a = hk.args(); hk.reset(); objs = []
    want = a[2:] or list(makers)
    for n in want:
        t = time.time(); objs += makers[n](); print(f'PROP {n} {time.time() - t:.1f} s', flush=True)
    hk.export_glb(objs, os.path.join(a[0], path))
