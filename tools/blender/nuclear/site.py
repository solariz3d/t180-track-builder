# tools/blender/nuclear/site.py: WHAT STANDS BETWEEN THE BIG HALLS. Workshop, office, car port, container, stored pipes, cable drums, crane, lorry, small truck, light mast, drain, barrier, valves.
#   blender -b --factory-startup -P tools/blender/nuclear/site.py -- app/home/world/assets/nuclear
# Writes site.glb: each piece with a `_far` and its own ground centre; what the file carries is told in hubkit.py. The front is the file's +z; vehicles and containers lie along x,
# a vehicle's nose and a container's doors at +x. While shaping: HUB_RAYS=16 bakes quickly, HUB_ONLY=crane,mast builds only those.
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..'), HERE]
sys.dont_write_bytecode = True
import hubkit as hk
import unit as u
from unit import bollard, door, field, flat, frame, louvre, part, rail, roller, slab, spread, wall
from mathutils import Matrix, Vector

T = Matrix.Translation
RAYS = int(os.environ.get('HUB_RAYS', 96))
MARKS = {}


def mark(piece, at, width, length, strength=.8, **kw):
    MARKS.setdefault(piece, []).append(dict(at=tuple(at), width=width, length=length, strength=strength, **kw))


# ---- makers -----------------------------------------------------------------------------------------------------------------------------------------

def run(prof, xs, mats, ends=''):
    """A profile of (y, z) from the front over the top to the back, carried along x. `mats` is one surface or a function of (strip, bay). `ends` closes l and r."""
    n, by = len(prof), {}
    v = [(x, y, z) for x in xs for y, z in prof]
    for i in range(len(xs) - 1):
        for j in range(n - 1): by.setdefault(mats if isinstance(mats, str) else mats(j, i), []).append((i * n + j, i * n + n + j, i * n + n + j + 1, i * n + j + 1))
    first = next(iter(by.values()))
    if 'l' in ends: first.append(tuple(range(n)))
    if 'r' in ends: first.append(tuple(len(v) - 1 - k for k in range(n)))
    return [part(v, f, m) for m, f in by.items()]


def band(rect, prof, mat, step=3.7, **kw):
    """A profile of (out, z) carried round a rectangle x0, x1, y0, y1, its corners mitred."""
    x0, x1, y0, y1 = rect
    st = [(x, y0, 0, -1) for x in spread(x0, x1, step)] + [(x1, y, 1, 0) for y in spread(y0, y1, step)] + [(x, y1, 0, 1) for x in spread(x1, x0, step)] + [(x0, y, -1, 0) for y in spread(y1, y0, step)]
    pts = []
    for x, y, a, b in st:                            # two stations meet at a corner: keep one, pointing both ways
        if pts and pts[-1][:2] == (x, y): pts[-1] = (x, y, a + pts[-1][2], b + pts[-1][3])
        else: pts.append((x, y, a, b))
    last = pts.pop(); pts[0] = (*pts[0][:2], pts[0][2] + last[2], pts[0][3] + last[3])
    n = len(pts)
    v = [(x + a * o, y + b * o, z) for o, z in prof for x, y, a, b in pts]
    return part(v, [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in range(len(prof) - 1) for i in range(n)], mat, **kw)


def level(xs, ys, z, mat, down=False):
    """A level sheet with points to carry the masks."""
    n = len(xs)
    f = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(ys) - 1) for i in range(n - 1)]
    return part([(x, y, z) for y in ys for x in xs], [q[::-1] for q in f] if down else f, mat)


def prism(prof, half, mat, yc=0.0, bev=0.0, m=None, nowear=False):
    """An outline of (x, z), counter-clockwise from the front, given width: `half` metres each way or a function of (x, z)."""
    w = half if callable(half) else lambda x, z: half
    n = len(prof)
    v = [(x, yc - w(x, z), z) for x, z in prof] + [(x, yc + w(x, z), z) for x, z in prof]
    ob = part(v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], mat, m, nowear=nowear)
    return hk.bevel(ob, bev, 1, 32) if bev else ob


def pane(pts, mat='glass', gap=.035, off=.008, rubber='dark'):
    """A window laid on a flat: its dark seal and the glass, a hair proud of it."""
    p = [Vector(q) for q in pts]
    nor = (p[1] - p[0]).cross(p[2] - p[1]).normalized(); mid = sum(p, Vector()) / len(p)
    face = [tuple(range(len(p)))]
    out = [part([q + nor * off for q in p], face, rubber, nowear=True)] if rubber else []
    return out + [part([q + (mid - q).normalized() * gap * 1.4 + nor * off * 2 for q in p], face, mat, nowear=True)]


def side_pane(prof, half, side, yc=0.0, **kw):
    """The same on a flank of a prism; side -1 is the front."""
    q = [(x, yc + side * half(x, z), z) for x, z in prof]
    return pane(q if side < 0 else q[::-1], **kw)


def wheel(x, y, side, r, w, sides=12, hub='steel'):
    """A tyre a little flat where it stands, and its disc. `y` is the outer face."""
    m = T((x, y, r * .975)) @ hk.turned(x=-90 * side) @ hk.turned(z=x * 37)
    a = hk.lathe([(0, -w), (r * .93, -w), (r, -w + .04), (r, -.045), (r * .93, 0), (r * .6, -.012)], sides, 'tyre', m, nowear=True)
    b = hk.lathe([(r * .6, -.012), (r * .52, -.08), (r * .2, -.05), (r * .17, -.005), (0, -.002)], sides, hub, m, nowear=True)
    for v in a.data.vertices: v.co.z = max(v.co.z, .004)
    return [a, b]


def thrift(parts, small=.1):
    """A thin bar, a bracket, a bolt: soft edges and one uv a point. None is seen at that size, and each hard edge or uv seam is a point more in the file."""
    for ob in parts:
        me = ob.data
        if not 5 < len(me.vertices) < 80: continue
        c = [[v.co[k] for v in me.vertices] for k in range(3)]
        size = [max(q) - min(q) for q in c]; order = sorted(range(3), key=lambda k: size[k])
        flags = [False] * len(me.polygons); me.attributes[hk.NOWEAR].data.foreach_get('value', flags)
        if size[order[1]] > small and not (all(flags) and len(me.vertices) < 30): continue
        uv = me.uv_layers.active.data; a, b, l = order
        for i, q in enumerate(me.loops): p = me.vertices[q.vertex_index].co; uv[i].uv = (p[a] + p[b], p[l])
        u.plain(ob)
    return parts


def arc(x, z, r, a0, a1, n):
    return [(x + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), z + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def bar(a, b, r=.03, sides=3, mat='steel', cap=False):
    return hk.tube([a, b], r, sides, mat, cap=cap)


def beam(a, b, w, h, mat='steel', cap=True):
    x, y = w / 2, h / 2
    return hk.sweep([a, b], [(-x, -y), (x, -y), (x, y), (-x, y)], mat, up=(0, 0, 1), cap=cap)


# ---- the workshop -----------------------------------------------------------------------------------------------------------------------------------

DOORS = (-21.25, -9.75, 1.75, 13.25)
POSTS = (-26.42, -15.5, -4, 7.5, 18.72)
EAVE, RIDGE = 8.75, 10.45
pitch = lambda y: RIDGE - (RIDGE - EAVE) * abs(y) / 10.75


def sheet(v, f, along, mat, m=None):
    """A folded sheet as one skin: `along` gives a point's uv, so no fold splits it."""
    q = [along(p) for p in v]
    return part(v, f, mat, m or Matrix(), nowear=True, uv=[q[i] for g in f for i in g])


def gable(x0, x1, z0, m, mat='painted', p=1.4):
    """Ribbed sheet cut to the roof's line."""
    n = round((x1 - x0) / p); p = (x1 - x0) / n
    cols = [(x0, .02)] + [(x0 + p * (k + a), .02 + d) for k in range(n) for a, d in ((.3, 0), (.4, .09), (.6, .09), (.7, 0))] + [(x1, .02)]
    c = len(cols)
    v = [(x, -o, z) for f in (0, .4, 1) for x, o in cols for z in [z0 + (pitch(x) - z0) * f]]
    return sheet(v, [(j * c + i, j * c + i + 1, j * c + c + i + 1, j * c + c + i) for j in range(2) for i in range(c - 1)], lambda q: (q[0], q[2]), mat, m)


BASE = [(.12, -.1), (.12, .02), (.12, .5), (.12, 1.44), (.06, 1.5), (-.02, 1.5)]


def long_wall(m, gaps, flip=1):
    """One long side: base wall, sheet, a strip of glass under the eaves, posts, gutter. `gaps` are the big doors' (x0, x1)."""
    out, x, end = [], (-26.7 if flip > 0 else -19.02), (19.02 if flip > 0 else 26.7)
    for a, b in [*gaps, (end, 0)]:
        out.append(flat(x, a, BASE, 'concrete', m, 2.2)); out += u.ribs(x, a, ((1.5, 3.4, 7.1) if gaps else (1.5, 7.1)), 1.0 if gaps else 1.3, .09, 'painted', m)
        if b: out += u.ribs(a, b, (6.75, 7.1), 1.0, .09, 'painted', m)
        x = b
    cells = spread(*sorted((-26.7 * flip, 19 * flip)), 2.3); lo, hi = cells[0], cells[-1]
    out += [field([(q, .03) for q in cells], [(0, 7.25), (0, 8.3)], 'glass', m), *[field([(q - .05, .02), (q, .12), (q + .05, .02)], [(0, 7.25), (0, 8.3)], 'dark', m, nowear=True) for q in cells[1:-1]]]
    out += [slab(lo, hi, -.2, 0, 7.08, 7.25, 'painted', m, 'klr'), slab(lo, hi, -.2, 0, 8.3, 8.7, 'painted', m, 'klrt')]
    for q in [p * flip for p in POSTS]: out.append(field([(q - .3, 0), (q - .3, .29), (q - .24, .35), (q + .24, .35), (q + .3, .29), (q + .3, 0)], [(0, z) for z in (-.1, .02, .5, 1.5, 4, 8.6)], 'concrete', m))
    # a box gutter, hung on straps, and a pipe down beside every other post
    out += [field([(lo - .2, 0), (hi + .2, 0)], [(.02, 8.6), (.75, 8.6), (.77, 8.86), (.74, 8.86), (.72, 8.66), (.5, 8.66), (.48, 8.73)], 'steel', m)]
    for q in [p * flip for p in POSTS[::2]]:
        p = q + (.5 if q < 18 else -.5)
        out += [hk.tube(hk.fillet([(p, -.62, 8.62), (p, -.62, 8.3), (p, -.26, 7.7), (p, -.26, .35), (p, -.5, .12)], .15, 1), .075, 5, 'steel', matrix=m)] + [slab(p - .13, p + .13, -.35, 0, z, z + .06, 'steel', m, 'k') for z in (.8, 3.4, 5.9)]
        w = m @ Vector((p, -.14, 1.2)); mark('workshop', w, .35, 1.6, .9)
    return out


def seams(sy, p=1.9):
    """One slope of the roof, a standing seam every `p` metres."""
    xs = spread(-26.95, 19.1, p)
    cols = [(xs[0], 0)] + [(x + a, h) for x in xs[1:-1] for a, h in ((-.05, 0), (0, .08), (.05, 0))] + [(xs[-1], 0)]
    ys = (-10.85, -7, -3, 0); n = len(cols)
    v = [(x, -sy * y, pitch(y) + h) for y in ys for x, h in cols]
    f = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(3) for i in range(n - 1)]
    return sheet(v, f if sy < 0 else [q[::-1] for q in f], lambda q: (q[0], q[1]), 'sheet')


def workshop():
    out, F, B = [], wall(90) @ T((0, -10.2, 0)), wall(270) @ T((0, -10.2, 0))
    out += long_wall(F, [(x - 3, x + 3) for x in DOORS])
    for i, x in enumerate(DOORS):
        out.append(frame(x - 3, x + 3, .02, 6.3, .45, .4, 'concrete', F, bevel=.04))
        out += roller(x - 3, x + 3, 3.1 if i == 1 else 0, 6.32, F, .78)
        out += [slab(x - .35, x + .35, -.62, -.38, 6.62, 6.74, 'steel', F), slab(x - .28, x + .28, -.58, -.42, 6.52, 6.62, 'lampglass', F, 't')]
        out += [bollard(x + s * 3.25, -10.83) for s in (-1, 1)]
        for s in (-1, 1): mark('workshop', F @ Vector((x + s * 3.2, -.4, 6.2)), .4, 3.5, .7)
    # the open one: a dark room with a lit strip, a bench, and the ring being worked on
    a, b = DOORS[1] - 3, DOORS[1] + 3
    out += [level(spread(a, b, 1.5), (-10.3, -9.2, -7.5, -5, -2.5), .03, 'concrete'), part([(a, 0, 0), (b, 0, 0), (b, 0, 6.4), (a, 0, 6.4)], [(0, 1, 2, 3)], 'dark', T((0, -2.5, 0))),
            part([(a, -10.2, 0), (a, -2.5, 0), (a, -2.5, 6.4), (a, -10.2, 6.4)], [(0, 1, 2, 3)], 'dark'), part([(b, -10.2, 0), (b, -2.5, 0), (b, -2.5, 6.4), (b, -10.2, 6.4)], [(3, 2, 1, 0)], 'dark'),
            part([(a, -10.2, 6.32), (b, -10.2, 6.32), (b, -2.5, 6.32), (a, -2.5, 6.32)], [(3, 2, 1, 0)], 'dark'), slab(a + 1, b - 1, -6.2, -6.0, 5.6, 5.7, 'lampglass')]
    out += [slab(a + .3, a + 1.2, -8.4, -4.4, .82, .92, 'timber'), slab(a + .35, a + 1.1, -8.2, -4.6, .05, .82, 'steel', None, 'b'), slab(b - 1.6, b - .4, -7.3, -5.9, .03, .75, 'timber', None, 'b'),
            hk.lathe([(.62, -.25), (1.0, -.25), (1.0, -.1), (.8, -.08), (.8, .1), (1.0, .12), (1.0, .25), (.62, .25), (.62, -.25)], 14, 'copper', T((DOORS[1] + .3, -7.6, 1.06)) @ hk.turned(x=80, z=24)), slab(DOORS[1] - .7, DOORS[1] + 1.3, -8.0, -7.2, .03, .2, 'timber')]
    for x in (-17.0, 6.0):
        out += [slab(x - .8, x + .8, -.24, .05, 0, 2.75, 'concrete', F, 'kb'), *door(x, .06, F @ T((0, -.24, 0)), hood=False)]
    # things a wall gathers: a cable tray, a tap, an extinguisher box, meters
    out += [slab(-2.9, -1.9, -.4, 0, 1.55, 2.5, 'steel', F, 'k'), slab(8.6, 9.3, -.32, 0, 1.6, 2.7, 'valvered', F, 'k'), bar(F @ Vector((-2.4, -.16, 2.5)), F @ Vector((-2.4, -.16, 7)), .04, 4)]
    # the back
    out += long_wall(B, [], -1)
    for x in (-10, 12):
        out += [frame(x - 2.6, x + 2.6, 2.4, 5.2, .16, .3, 'steel', B, bevel=0), *louvre(x - 2.6, x + 2.6, 2.4, 5.2, B, .5, .2, out=.09, posts=2.6)]
    out += [slab(.6, 3.0, -.24, .05, 0, 2.95, 'concrete', B, 'kb'), *door(1.8, .06, B @ T((0, -.24, 0)), 1.7, 2.3, hood=False), hk.box((2.2, .55, 1.5), .03, 'painted', T((-6, 10.55, .95))), slab(-7.2, -4.8, 10.2, 10.9, 0, .2, 'concrete')]
    # the ends
    L, R = wall(180) @ T((0, -26.7, 0)), wall(0) @ T((0, -19, 0))
    out += [flat(-10.2, 10.2, BASE, 'concrete', L, 2.6), gable(-10.2, 10.2, 1.5, L), gable(-10.2, 10.2, 4.2, R), flat(6, 10.2, BASE, 'concrete', wall(0) @ T((0, -18.9, 0)) @ T((-16.2, 0, 0)), 1.4), slab(6, 10.2, -.05, 0, 1.5, 4.3, 'painted', R @ T((-16.2, 0, 0)), 'kb')]
    out += [frame(-3, 3, 5.6, 7.6, .16, .28, 'steel', L, bevel=0), *louvre(-3, 3, 5.6, 7.6, L, .5, .18, out=.09, posts=2)]
    for x in (7.3, 7.7): out.append(bar(L @ Vector((x, -.24, .2)), L @ Vector((x, -.24, 9.9)), .025, 4))
    out += [bar(L @ Vector((7.3, -.24, .5 + .32 * k)), L @ Vector((7.7, -.24, .5 + .32 * k)), .014) for k in range(24)]
    out += [slab(-1.0, .9, -.24, .05, 0, 2.85, 'concrete', L, 'kb'), *door(-.05, .06, L @ T((0, -.24, 0)), hood=False)]
    # the roof: seams, lights, a ridge vent, two fans, the verge trim
    out += [seams(-1), seams(1)]
    for x in (-26.98, 19.05): out.append(hk.sweep([(x, -10.9, EAVE - .02), (x, 0, RIDGE + .02), (x, 10.9, EAVE - .02)], [(-.06, -.2), (.06, -.2), (.06, .12), (-.06, .12)], 'painted', up=(0, 0, 1)))
    a = math.degrees(math.atan((RIDGE - EAVE) / 10.75))
    for k, x in enumerate((-22.2, -14.2, -6.2, 1.8, 9.8)):
        for s in (-1, 1):
            m = T((x, s * 5.6, pitch(5.6))) @ hk.turned(x=-s * a)
            out += [slab(-.95, .95, -2.7, 2.7, -.1, .2, 'white', m, 'b'), slab(-.84, .84, -2.58, 2.58, .2, .25, 'glass', m, 'b')]
    v = T((-3.8, 0, 0))
    out += [field([(x, 0) for x in spread(-17, 17, 4)], [(.7, 10.2), (.7, 10.42), (.86, 10.4), (.7, 10.56), (.7, 10.72)], 'louvre', v @ wall(d)) for d in (90, 270)] + [slab(s * 17 - .04, s * 17 + .04, -.7, .7, 10.2, 10.72, 'painted', v) for s in (-1, 1)]
    out.append(prism([(-1.05, 10.68), (1.05, 10.68), (0, 10.98)], 17.3, 'painted', m=v @ hk.turned(z=90)))
    for x, y in ((15.3, -3.4), (15.3, 3.4)): out += u.fan(x, y, pitch(y) - .1, .75, .85)
    # the lean-to: poured, its roof a plain tin slope
    top = lambda x: 5.35 - (x - 19) * .14
    def cast(xs, m, zt):
        n = len(xs); rows = (-.1, .02, .6, 1.8, 3.6, None)
        return part([(x, 0, z if z is not None else zt(x)) for z in rows for x in xs], [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(5) for i in range(n - 1)], 'concrete', m)
    P, Q, K = T((0, -6.4, 0)), wall(0) @ T((0, -26.6, 0)), wall(270) @ T((0, -10.19, 0))
    out += [cast(spread(19, 26.6, 1.9), P, top), cast(spread(-6.4, 10.19, 2.4), Q, lambda x: top(26.6)), cast(spread(-26.6, -19, 2.6), K, lambda x: top(-x)),
            prism([(18.95, 5.45), (26.98, 4.32), (26.98, 4.5), (18.95, 5.62)], 8.5, 'sheet', yc=1.9)]
    out += [slab(26.86, 26.99, -6.6, 10.4, 4.2, 4.4, 'steel'), bar((26.9, -6.2, 4.25), (26.9, -6.2, .1), .07, 5)]
    G = wall(90) @ T((0, -6.4, 0))
    out += [frame(19.9, 22.5, .02, 2.9, .2, .16, 'steel', G, bevel=0), *roller(19.9, 22.5, 0, 2.92, G, .5), *door(24.0, .06, G), frame(25.0, 26.1, 1.3, 2.4, .1, .12, 'steel', G, bevel=0), flat(25.0, 26.1, [(.03, 1.3), (.03, 2.4)], 'glass', G)]
    for y in (-3, 1, 5): out += [frame(y - 1.1, y + 1.1, 1.9, 3.1, .12, .14, 'steel', Q, bevel=0), field([(y - 1.1, .03), (y, .03), (y + 1.1, .03)], [(0, 1.9), (0, 3.1)], 'glass', Q)]
    # oil drums and a pallet in the corner it leaves
    r = random.Random(6)
    for i, (x, y) in enumerate(((25.9, -8.6), (25.2, -8.95), (24.5, -9.2))):
        out.append(hk.lathe([(.29, 0), (.29, .29), (.306, .3), (.29, .31), (.29, .59), (.306, .6), (.29, .61), (.29, .88), (0, .865)], 9, ('truckpaint', 'copper', 'yellow')[i], T((x, y, 0)) @ hk.turned(z=r.uniform(0, 90)), nowear=True))
    for x in (20.6, 21.3, 22.0): out.append(slab(x - .06, x + .06, -9.6, -8.4, 0, .11, 'timber', None, 'b'))
    out += [slab(20.5, 22.1, y, y + .17, .11, .14, 'timber', None, 'b') for y in (-9.6, -9.25, -8.9, -8.57)] + [hk.box((1.1, .8, .62), .02, 'timber', T((21.2, -9.0, .45)) @ hk.turned(z=7))]
    for x in spread(-26, 18, 2.6):
        for m in (F, B): mark('workshop', m @ Vector((x + r.uniform(-1, 1), -.12, 1.5)), r.uniform(.3, .7), r.uniform(.8, 1.6), r.uniform(.3, .8)); mark('workshop', m @ Vector((x + r.uniform(-1, 1), -.05, 7.0)), .4, r.uniform(1, 4), r.uniform(.2, .7))
    for y in spread(-9, 9, 3): mark('workshop', L @ Vector((y, -.12, 1.5)), .5, 1.4, .7); mark('workshop', Q @ Vector((y, 0, 4.2)), .5, 2.6, .7)
    return out


def workshop_far():
    F, B, L, R = [wall(d) @ T((0, -q, 0)) for d, q in ((90, 10.2), (270, 10.2), (180, 26.7), (0, 19))]
    out = [seams(-1, 11), seams(1, 11), slab(-27, 19.1, -10.98, -10.7, 8.55, 8.86, 'steel', None, 'k'), slab(-27, 19.1, 10.7, 10.98, 8.55, 8.86, 'steel', None, 'f')]
    for m, a, b in ((F, -26.7, 19), (B, -19, 26.7)): out += [flat(a, b, [(.1, 0), (.1, 1.5), (0, 1.5)], 'concrete', m, 12), flat(a, b, [(0, 1.5), (0, 7.2)], 'painted', m, 12), flat(a, b, [(0, 7.2), (0, 8.3)], 'glass', m, 12), flat(a, b, [(0, 8.3), (0, 8.7)], 'painted', m)]
    for m in (F, B): out += [field([(q - .3, 0), (q - .3, .35), (q + .3, .35), (q + .3, 0)], [(0, 0), (0, 8.6)], 'concrete', m) for q in (POSTS if m is F else [-p for p in POSTS])]
    for i, x in enumerate(DOORS): out += [flat(x - 3.4, x + 3.4, [(.2, 0), (.2, 6.8)], 'concrete', F), flat(x - 3, x + 3, [(.26, 3.1 if i == 1 else 0), (.26, 6.3)], 'white', F)] + ([hk.hollow(flat(x - 3, x + 3, [(.26, 0), (.26, 3.1)], 'dark', F), .5)] if i == 1 else [])
    for m, z in ((L, 0), (R, 0)): out.append(part([(-10.2, 0, z), (10.2, 0, z), (10.2, 0, EAVE), (0, 0, RIDGE), (-10.2, 0, EAVE)], [(0, 1, 2, 3, 4)], 'painted', m))
    out.append(flat(-10.2, 10.2, [(.1, 0), (.1, 1.5), (0, 1.5)], 'concrete', L))
    for x in (-22.2, -14.2, -6.2, 1.8, 9.8):
        for s in (-1, 1): out.append(slab(-.9, .9, -2.6, 2.6, -.1, .24, 'glass', T((x, s * 5.6, pitch(5.6))) @ hk.turned(x=-s * 9), 'b'))
    out += [slab(-20.8, 13.2, -.75, .75, 10.2, 10.7, 'louvre', None, 'b'), prism([(-1.05, 10.68), (1.05, 10.68), (0, 10.98)], 17.3, 'painted', m=T((-3.8, 0, 0)) @ hk.turned(z=90))]
    out += [prism([(19, 0), (26.6, 0), (26.6, 4.35), (19, 5.4)], 8.2, 'concrete', yc=1.8), prism([(18.95, 5.45), (26.98, 4.32), (26.98, 4.5), (18.95, 5.62)], 8.5, 'sheet', yc=1.9), flat(19.9, 22.5, [(.05, 0), (.05, 2.9)], 'white', wall(90) @ T((0, -6.4, 0)))]
    return out


# ---- the office -------------------------------------------------------------------------------------------------------------------------------------

BODY = (-16, 21.4, -4.6, 5.1)
ROOF = (-23, 23, -6.6, 7)
ENTRY = 3.6
SOIL = 7.76                                          # the planter's bed: 0.9 m wide, all round behind a 0.25 m kerb


def office():
    out = []
    x0, x1, y0, y1 = BODY
    r = random.Random(12)
    out += [band((x0 - .5, x1 + .5, y0 - .5, y1 + .5), [(0, -.1), (0, .02), (0, .26), (-.04, .3), (-.52, .3)], 'concrete', 2.4)]
    glass = lambda a, b: out.append(band(BODY, [(-.24, a), (-.24, b)], 'glass', 3.7))
    # two floors, each a sill, a long strip of glass set back, a head
    out.append(band(BODY, [(0, .3), (0, .98), (-.03, 1.02), (-.26, 1.03)], 'concrete')); glass(1.0, 3.05); out.append(band(BODY, [(-.26, 3.0), (-.02, 3.0), (0, 3.03), (0, 3.46)], 'concrete'))
    out.append(band(BODY, [(0, 4.11), (0, 4.95), (-.03, 5.0), (-.26, 5.01)], 'concrete')); glass(5.0, 6.65); out.append(band(BODY, [(-.26, 6.62), (-.02, 6.62), (0, 6.65), (0, 7.05)], 'concrete'))
    # the floor between runs out as a deep shelf with a turned-up edge and a drip groove
    out.append(band(BODY, [(0, 3.42), (.7, 3.4), (1.4, 3.38), (1.45, 3.43), (1.45, 3.6), (1.41, 3.63), (1.45, 3.66), (1.45, 4.42), (1.41, 4.46), (1.25, 4.46), (1.22, 4.1), (0, 4.14)], 'concrete'))
    fins = [x for x in spread(x0, x1, 3.7)[1:-1] if x < 16]
    for z0, z1 in ((1.0, 3.05), (5.0, 6.65)):
        for m, s in ((wall(90) @ T((0, y0, 0)), 1), (wall(270) @ T((0, -y1, 0)), -1)):
            for x in fins:
                if z0 > 2 or s < 0 or abs(x - ENTRY) > 2: out.append(field([(s * x - .12, -.24), (s * x - .12, .1), (s * x - .08, .14), (s * x + .08, .14), (s * x + .12, .1), (s * x + .12, -.24)], [(0, z0 - .03), (0, z1 + .03)], 'concrete', m)); out.append(part([(s * x + a, -.14 * b, z0 - .029) for a, b in ((-.12, 0), (.12, 0), (.1, 1), (-.1, 1))], [(0, 1, 2, 3)], 'concrete', m, nowear=True))
                a = s * x + 1.85
                out.append(field([(a - .035, -.24), (a, -.14), (a + .035, -.24)], [(0, z0), (0, z1)], 'dark', m, nowear=True))
    # blind ends: the stair-side wall and the store, poured in one lift, with slots
    for z0, z1 in ((.3, 3.4), (4.1, 7.02)):
        for m, a, b in ((wall(90) @ T((0, y0, 0)), 16.6, x1), (wall(270) @ T((0, -y1, 0)), -x1, -17.5), (wall(0) @ T((0, -x1, 0)), y0, 1.5), (wall(180) @ T((0, x0, 0)), -y1, -y0)):
            zs = [z0, z0 + .3, z0 + .9, z0 + 1.45, z0 + 1.49, z0 + 1.53, z0 + 2.3, z1]
            out.append(flat(a, b, [(.05 - .025 * (k == 4), z) for k, z in enumerate(zs)], 'concretepale' if (z0 > 2) == (b == x1) else 'concrete', m, 1.3))
            if b - a > 3: out += [frame(a + 1.2, a + 1.6, z0 + 1.0, z0 + 2.6, .07, .16, 'concrete', m, bevel=0), flat(a + 1.2, a + 1.6, [(.06, z0 + 1.0), (.06, z0 + 2.6)], 'glass', m)]
        out += [slab(*sorted((x, x + a)), *sorted((y, y + b)), z0, z1, 'concrete', None, 'bt') for x, a in ((x0 - .105, .4), (x1 + .055, -.36)) for y, b in ((y0 - .055, .3), (y1 + .055, -.3))]
    # the roof: a soffit with a drip line, the planter all round, gravel, plant
    out += [level(spread(-23, 23, 3.8), (-6.6, -4.6, 0, 5.1, 7), 7.0, 'concrete', True),
            band(ROOF, [(0, 7.0), (0, 7.22), (-.035, 7.25), (0, 7.28), (0, 7.95), (-.05, 8.0), (-.21, 8.0), (-.25, 7.96), (-.25, SOIL)], 'concrete', 3.9), band(ROOF, [(-.25, SOIL), (-.7, SOIL + .05), (-1.15, SOIL)], 'clay', 3.4),
            band(ROOF, [(-1.15, SOIL), (-1.15, 7.98), (-1.3, 7.98), (-1.3, 7.5)], 'concrete', 6), level(spread(-21.7, 21.7, 6), (-5.3, 0, 5.7), 7.5, 'roof')]
    out += u.cabinet(-8, 1.6, 7.35, 3.2, 1.5, .55) + u.cabinet(10.5, 1.6, 7.35, 2.2, 1.4, .5) + [slab(-1.5, 2.5, -1.4, .6, 7.5, 7.75, 'concrete', None, 'b'), slab(-1.35, 2.35, -1.25, .45, 7.75, 7.8, 'glass', None, 'b'), slab(-6.3, 9.4, 1.4, 1.7, 7.6, 7.72, 'steel')]
    # the open stair in its two-storey porch: one poured flight, a landing at the upper door, two round columns under the roof's corner
    n, lx, rx = 21, -17.6, -22.4
    h, t = 4.14 / n, (lx - rx) / n
    saw = [(rx + .3, 0)] + [(lx, 4.14 - .42), (x0 + .05, 4.14 - .42), (x0 + .05, 4.14)]
    top = [(lx, 4.14)]
    for k in range(n, 0, -1): top += [(rx + t * (k - 1), h * k), (rx + t * (k - 1), h * (k - 1))]
    out.append(prism(saw + top, .7, 'concrete', yc=-3.0))
    for y in (-3.62, -2.38): out += rail([(rx + .1, y, .1), (lx, y, 4.14), (x0 - .06, y, 4.14)] if y < -3 else [(rx + .1, y, .1), (lx, y, 4.14)], 1.05, 'steel', every=1.6, sides=3, r=.028)
    for y in (-5.2, 5.6): out.append(hk.lathe([(.34, -.1), (.34, .04), (.34, .5), (.335, 1.2), (.335, 3.5), (.335, 6), (.335, 7.0)], 14, 'concrete', T((-21.6, y, 0)), nowear=True))
    S = wall(180) @ T((0, x0 - .05, 0))
    out += door(3.0, 4.16, S, 1.0, 2.15, hood=False) + door(-1.5, .3, S, 1.7, 2.2)[:4]
    out += [level(spread(-22.9, -16.4, 1.7), spread(-4.8, 5.3, 2.5), .06, 'concrete'), band((-22.9, -16.4, -4.8, 5.3), [(0, -.1), (0, .06)], 'concrete', 9)]
    # the way in: glass doors in a deep frame, a thin canopy on two posts, broad steps, a planter each side
    f = wall(90) @ T((0, y0, 0)); e = ENTRY
    out += [frame(e - 1.5, e + 1.5, .3, 2.75, .22, .3, 'concrete', f), flat(e - 1.5, e + 1.5, [(.02, .3), (.02, 2.75)], 'glass', f)] + [slab(e + x - .035, e + x + .035, -.1, 0, .3, 2.75, 'steel', f, 'kbt') for x in (-1.46, -.75, 0, .75, 1.46)] + [slab(e - 1.5, e + 1.5, -.09, 0, 2.3, 2.38, 'steel', f, 'klr')] + [bar(f @ Vector((e + x, -.14, .95)), f @ Vector((e + x, -.14, 1.75)), .02, 4) for x in (-.1, .1)]
    out += [prism([(e - 3.6, 2.98), (e + 3.6, 2.98), (e + 3.6, 3.2), (e - 3.6, 3.2)], 1.2, 'concretepale', yc=-5.8, bev=.03), level(spread(e - 3.5, e + 3.5, 1.2), spread(-6.94, -4.66, .8), 2.972, 'concretepale', True), *[slab(e + x - .3, e + x + .3, -6.3, -6.1, 2.93, 2.97, 'lampglass', None, 't') for x in (-1.7, 1.7)]]
    out += [bar((e + s * 3.1, -6.6, 0), (e + s * 3.1, -6.6, 3.0), .075, 8, 'steel') for s in (-1, 1)] + [slab(e - 2.4, e + 2.4, -6.1, -5.1, 0, .2, 'concrete', None, 'bk'), slab(e - 2.4, e + 2.4, -6.55, -6.1, 0, .1, 'concrete', None, 'bk')]
    for x in (-9, 12.4): out += [band((x - 2.4, x + 2.4, -6.5, -5.5), [(0, -.05), (0, .3), (0, .56), (-.03, .6), (-.14, .6), (-.14, .5)], 'concrete', 1.6), level((x - 2.26, x + 2.26), (-6.36, -5.64), .5, 'clay')]
    # the back: a door, cooling boxes on a pad
    g = wall(270) @ T((0, -y1 - .05, 0))
    out += [slab(8.0, 9.8, -.02, .3, .3, 3.0, 'concrete', g, 'kb'), *door(8.9, .3, g @ T((0, -.02, 0)), hood=False), slab(-5.2, 0, 5.75, 6.75, 0, .2, 'concrete', None, 'b')]
    for x in (-4.4, -2.6, -.8): out += [hk.box((1.2, .55, 1.15), .03, 'white', T((x, 6.2, .8))), part([(.38 * math.cos(math.tau * k / 10), 0, .38 * math.sin(math.tau * k / 10)) for k in range(10)], [tuple(range(9, -1, -1))], 'dark', T((x, 6.482, .8)), nowear=True)]
    for x in spread(-22, 22, 1.9):
        for y in (-6.6, 7): mark('office', (x + r.uniform(-.8, .8), y, 7.96), r.uniform(.2, .5), r.uniform(.5, 1.3), r.uniform(.3, .95))
        if x > -15: mark('office', (x + r.uniform(-.8, .8), y0 - 1.45, 4.42), r.uniform(.2, .5), r.uniform(.5, 1.1), r.uniform(.3, .9))
    for x in (16.8, 18.2, 20.6): mark('office', (x, y0, 6.95), .4, 2.6, .7); mark('office', (x, y0, 3.3), .4, 2.4, .7)
    return out


def office_far():
    x0, x1, y0, y1 = BODY
    out = [band(BODY, [(.5, 0), (.5, .3), (0, .3), (0, 1.0)], 'concrete', 12), band(BODY, [(-.1, 1.0), (-.1, 3.05)], 'glass', 12), band(BODY, [(-.12, 3.0), (0, 3.0), (0, 3.4), (1.45, 3.4), (1.45, 4.46), (0, 4.46), (0, 5.0), (-.12, 5.0)], 'concrete', 12), band(BODY, [(-.1, 5.0), (-.1, 6.65)], 'glass', 12), band(BODY, [(-.12, 6.6), (0, 6.6), (0, 7.0)], 'concrete', 12),
           band(ROOF, [(-2.5, 7), (0, 7.0), (0, 8.0), (-.25, 8.0), (-.25, SOIL)], 'concrete', 16), band(ROOF, [(-.25, SOIL), (-1.2, SOIL)], 'clay', 60), level((-21.8, 21.8), (-5.4, 5.8), 7.76, 'roof'), slab(-23, -15.9, -6.5, 6.9, 7.0, 7.1, 'concrete', None, 't')]
    out += [slab(16.6, x1 + .06, y0 - .06, 1.5, a, b, 'concrete', None, 'bt') for a, b in ((.3, 3.4), (4.4, 7))] + [slab(x0 - .06, x0 + .5, y0 - .02, y1 + .02, .3, 7, 'concrete', None, 'btr')]
    out += [hk.lathe([(.34, 0), (.34, 7)], 5, 'concrete', T((-21.6, y, 0))) for y in (-5.2, 5.6)] + [prism([(-22.1, 0), (-17.6, 3.72), (-16, 3.72), (-16, 4.14), (-17.6, 4.14), (-22.4, .2)], .7, 'concrete', yc=-3)]
    out += [slab(ENTRY - 3.6, ENTRY + 3.6, -7, y0, 2.98, 3.2, 'concretepale', None, 'k'), slab(-9.6, -6.4, .85, 2.35, 7.6, 8.2, 'painted', None, 'b'), slab(9.4, 11.6, .9, 2.3, 7.6, 8.15, 'painted', None, 'b')]
    for x in (-4.4, -2.6, -.8): out.append(slab(x - .6, x + .6, 5.9, 6.5, .2, 1.4, 'white', None, 'b'))
    return out


# ---- the car port -----------------------------------------------------------------------------------------------------------------------------------

def carport():
    out, TILT = [], 5.0
    m = T((0, 0, 2.78)) @ hk.turned(x=-TILT)         # high toward the front, where the cars come in
    under = lambda x, y, z: m @ Vector((x, y, z))
    out += [*deck(m), *[slab(-12, 12, *sorted((q * 2.94, q * 2.99)), -.07, .1, 'steel', m) for q in (-1, 1)], *[slab(*sorted((q * 11.95, q * 12)), -2.94, 2.94, -.07, .1, 'steel', m, 'fk') for q in (-1, 1)]]
    # 14 panels along, 3 up the slope: the pale sheet between them is their rims
    out.append(level((-11.98, 11.98), (-2.97, 2.97), .1, 'steel')); out[-1].data.transform(m)
    w, d = 24 / 14, 5.8 / 3
    for i in range(14):
        for j in range(3):
            x, y = -12 + w * (i + .5), -2.9 + d * (j + .5)
            a, b = w / 2 - .02, d / 2 - .02
            out.append(level((x - a + .02, x + a - .02), (y - b + .02, y + b - .02), .114, 'panel'))
            out[-1].data.transform(m)
    for y in (-2.6, -.9, .9, 2.6): out.append(beam(under(-11.95, y, -.1), under(11.95, y, -.1), .07, .15))
    for k, x in enumerate((-10.5, -5.25, 0, 5.25, 10.5)):
        # a post at the back third with a tapered arm each way
        foot = (x, 1.5)
        out += [prism([(-2.85, -.18), (1.35, -.46), (1.75, -.46), (2.85, -.18), (2.85, -.17), (-2.85, -.17)], .06, 'steel', m=m @ T((x, 0, 0)) @ hk.turned(z=90)), beam((x, 1.5, .2), under(x, 1.5, -.3), .16, .2),
                beam((x, 1.5, 1.6), under(x, .1, -.3), .07, .07), hk.lathe([(.27, -.05), (.27, .2), (.22, .24), (0, .24)], 8, 'concrete', T((*foot, 0)))]
        out += [slab(x - .16, x + .16, 1.34, 1.66, .24, .27, 'steel', None, 'b')]
        if k: mark('carport', under(x, 1.4, -.5), .2, 1.4, .7)
    # a bay between each two posts, for the T-180 (src/markers/layout.js: 2.67 m wide, the longest 6.67 m): 5.25 m wide and 6.9 m from the stop, so its lines run out past the roof
    for x in (-7.875, -2.625, 2.625, 7.875): out.append(run([(1.94, 0), (1.97, .12), (2.09, .12), (2.12, 0)], (x - .9, x + .9), 'concrete', 'lr')[0])
    out += [level((x - .05, x + .05), (-4.96, 1.9), .012, 'white') for x in (-10.5, -5.25, 0, 5.25, 10.5)]
    out += [slab(5.0, 5.5, 1.62, 1.86, 1.1, 1.8, 'white'), bar((5.25, 1.7, 1.8), (5.25, 1.7, 2.35), .025, 4), *[slab(x - .6, x + .6, -.3, -.2, -.24, -.19, 'lampglass', m) for x in (-7.8, 0, 7.8)]]
    return out


def deck(m, p=1.0):
    """The tin under the panels, seen from below."""
    xs = spread(-12, 12, p); pts = [(xs[0], 0)] + [(x + a, z) for x in xs[1:-1] for a, z in ((-.09, 0), (0, .05))] + [(xs[-1], 0)]
    n = len(pts)
    return [sheet([(x, y, z - .02) for y in (-2.98, 0, 2.98) for x, z in pts], [(j * n + i, j * n + n + i, j * n + n + i + 1, j * n + i + 1) for j in range(2) for i in range(n - 1)], lambda q: (q[0], q[1]), 'sheet', m)]


def carport_far():
    m = T((0, 0, 2.78)) @ hk.turned(x=-5)
    out = [slab(-12, 12, -2.98, 2.98, -.1, .1, 'steel', m)]
    for i in range(7): out.append(slab(-12 + 24 / 7 * i + .06, -12 + 24 / 7 * (i + 1) - .06, -2.9, 2.9, .1, .12, 'panel', m, 'bflrk'))
    for x in (-10.5, -5.25, 0, 5.25, 10.5): out.append(slab(x - .1, x + .1, 1.4, 1.6, 0, 2.5, 'steel', None, 'bt'))
    return out


# ---- the container ----------------------------------------------------------------------------------------------------------------------------------

LX, LY, LZ = 3.05, 1.22, 2.6


def container():
    out = []
    P = 'boxpaint'
    for d, half, n in ((90, LX, 15), (270, LX, 15), (180, LY, 6)):
        m = wall(d) @ T((0, -(LY if half == LX else LX) + .055, 0))
        s = u.ribs(-half + .1, half - .1, (.174, LZ - .134), (2 * half - .2) / n, .04, P, m, base=0)
        out += [hk.roughen(q, .012, .9) for q in s]
    # the frame: posts and rails stand proud of the sheet
    for sx in (-1, 1):
        for sy in (-1, 1): out.append(slab(*sorted((sx * LX, sx * (LX - .12))), *sorted((sy * LY, sy * (LY - .1))), .1, LZ - .1, P, None, 'bt'))
    for sy in (-1, 1):
        k = 'k' if sy < 0 else 'f'
        out += [slab(-LX + .1, LX - .1, *sorted((sy * LY, sy * (LY - .08))), a, b, P, None, 'lr' + k) for a, b in ((.02, .18), (LZ - .14, LZ - .02))]
        out += [part([(x - .18, sy * (LY + .004), .04), (x + .18, sy * (LY + .004), .04), (x + .18, sy * (LY + .004), .15), (x - .18, sy * (LY + .004), .15)], [(0, 1, 2, 3) if sy < 0 else (3, 2, 1, 0)], 'dark', nowear=True) for x in (-1.0, 1.0)]
    for sx in (-1, 1): out += [slab(*sorted((sx * LX, sx * (LX - .1))), -LY + .08, LY - .08, a, b, P, None, 'fk' + 'rl'[sx > 0]) for a, b in ((.02, .18), (LZ - .14, LZ - .02))]
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (0, LZ - .12): out.append(slab(*sorted((sx * (LX + .001), sx * (LX - .18))), *sorted((sy * (LY + .001), sy * (LY - .16))), z, z + .12, P))
    # roof, floor
    xs = spread(-LX + .08, LX - .08, .74); cols = [(xs[0], 0)] + [(x + a, h) for x in xs[1:-1] for a, h in ((-.14, 0), (-.08, -.022), (.08, -.022), (.14, 0))] + [(xs[-1], 0)]
    n = len(cols)
    out += [sheet([(x, y, LZ - .035 + h) for y in (-LY + .06, LY - .06) for x, h in cols], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], lambda q: (q[0], q[1]), P), part([(-LX, -LY, .03), (LX, -LY, .03), (LX, LY, .03), (-LX, LY, .03)], [(3, 2, 1, 0)], 'dark')]
    # the doors: two leaves with pressed bands, bars, handles
    D = wall(0) @ T((0, -LX + .05, 0))
    out.append(flat(-.03, .03, [(-.027, .15), (-.027, LZ - .1)], 'dark', D, nowear=True))
    for a, b in ((-LY + .1, -.01), (.01, LY - .1)):
        out.append(flat(a, b, [(0, .18), (0, .5), (-.03, .56), (-.03, 1.0), (0, 1.06), (0, 1.55), (-.03, 1.61), (-.03, 2.1), (0, 2.16), (0, LZ - .14)], P, D))
        for x in (a + .28, b - .22): out += [bar(D @ Vector((x, -.035, .1)), D @ Vector((x, -.035, LZ - .06)), .018), slab(x - .02, x + .3, -.06, -.03, 1.13, 1.17, 'steel', D, 'kbt')]
    for y in (-1.05, .3): mark('container', D @ Vector((y, 0, 1.6)), .12, 1.2, .8)
    for x, z in ((-2.2, 2.45), (.4, 2.45), (1.7, 1.2), (-1.2, .9)): mark('container', (x, -LY, z), .12, 1.1, .8); mark('container', (-x, LY, z), .12, 1.1, .8)
    return out


def container_far():
    out = [slab(-LX, LX, -LY, LY, 0, LZ, 'boxpaint')]
    for s in (-1, 1): out += [part([(x - .1, s * (LY + .02), z) for z in (.1, LZ - .1) for x in (q, q + .25)], [(0, 1, 3, 2) if s < 0 else (2, 3, 1, 0)], 'boxpaint', nowear=True) for q in (-2, -1, 0, 1, 2)]
    return out


# ---- stored pipes -----------------------------------------------------------------------------------------------------------------------------------

PIPE_R, BED = .6, .2


def heap():
    r, a = random.Random(9), PIPE_R * 1.012
    low = [((2 * k - 3) * a * 1.02, BED + PIPE_R) for k in range(4)]
    high = [((2 * k - 2) * a * 1.02, BED + .09 + PIPE_R + math.sqrt(4 * a * a - (a * 1.02) ** 2)) for k in range(3)]
    return [(y, z, r.uniform(-.1, .1)) for y, z in low + high]


def pipes():
    out, r = [], random.Random(10)
    n, wallt = 12, .055
    for k, (y, z, dx) in enumerate(heap()):
        m = T((dx, y, z)) @ hk.turned(z=r.uniform(-.12, .12)) @ hk.turned(y=90) @ hk.turned(z=r.uniform(0, 25))
        L = 5.88
        out += [hk.lathe([(PIPE_R, q) for q in (-L + .22, -L + 1, L - 1, L - .22)], n, 'pipecoat', m, nowear=True)]
        ri = PIPE_R - wallt
        for s in (-1, 1):
            q = m @ hk.turned(x=0 if s > 0 else 180)
            out.append(hk.lathe([(PIPE_R, L - .22), (PIPE_R - .008, L - .2), (PIPE_R - .03, L), (ri, L)], n, 'steel', q))
            if (k, s) in ((1, -1), (5, 1), (6, 1)): out.append(hk.lathe([(ri + .02, L + .004), (ri - .03, L + .03), (0, L + .03)], n, 'yellow', q))
        out.append(hk.lathe([(ri, L), (ri, L - 1.2), (ri, 1.2 - L), (ri, -L)], n, 'concretepale', m, nowear=True))
    # bearers, battens between the layers, chocks
    for x in (-4.4, -1.5, 1.5, 4.4):
        out.append(hk.box((.24, 4.98, BED - .01), .012, 'timber', T((x + r.uniform(-.1, .1), 0, BED / 2)) @ hk.turned(z=r.uniform(-.6, .6)), cuts=2))
        for s in (-1, 1):
            c = T((x, s * 2.41, BED)) @ hk.turned(z=0 if s > 0 else 180)
            out.append(part([(-.09, -.42, -.01), (.09, -.42, -.01), (.09, .08, -.01), (-.09, .08, -.01), (-.09, .08, .3), (.09, .08, .3)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], 'timber', c))
    for x in (-3.6, 3.6): out += [hk.tube([(x, q[0] + (PIPE_R + .015) * math.cos(a), q[1] + (PIPE_R + .015) * math.sin(a)) for q, a in STRAP], .022, 3, 'dark', cap=False)]
    for k, (y, z, dx) in enumerate(heap()): mark('pipes', (dx + 5.8, y, z + .5), .25, 1.0, .5, dir=(-1, 0, -.25)); mark('pipes', (dx - 5.8, y, z + .5), .25, 1.0, .5, dir=(1, 0, -.25))
    return out


def strap_line():
    """A strap over the heap, down to the outer pipes of the lower layer."""
    h = heap(); a, b, c, d = h[0], h[4], h[6], h[3]
    t = math.pi / 2 - math.atan2(c[1] - b[1], c[0] - b[0])
    slope = math.atan2(b[1] - a[1], b[0] - a[0])
    return [(a, math.pi), (a, slope + math.pi / 2), (b, slope + math.pi / 2), (b, math.pi / 2), (c, math.pi / 2), (c, math.pi / 2 - slope), (d, math.pi / 2 - slope), (d, 0)]


STRAP = strap_line()


def pipes_far():
    out = []
    for y, z, dx in heap():
        m = T((dx, y, z)) @ hk.turned(y=90)
        out += [hk.lathe([(PIPE_R, -5.88), (PIPE_R, 5.88), (.55, 5.88)], 7, 'pipecoat', m, nowear=True), hk.lathe([(.55, -5.88), (PIPE_R, -5.88)], 7, 'pipecoat', m), hk.hollow(hk.lathe([(.55, 5.88), (0, 5.88)], 7, 'dark', m), .3), hk.hollow(hk.lathe([(0, -5.88), (.55, -5.88)], 7, 'dark', m), .3)]
    return out + [slab(x - .12, x + .12, -2.45, 2.45, 0, BED, 'timber', None, 'b') for x in (-4.4, 0, 4.4)]


# ---- cable drums ------------------------------------------------------------------------------------------------------------------------------------

def drum(m, r, w, full, cable, turns, boards=9, sides=18, seed=1):
    """Two flanges of nailed boards with the coil between them; the axle is local z."""
    q, out, t = random.Random(seed), [], .07 * (.6 + r / 3)
    for s in (-1, 1):
        f = m @ T((0, 0, s * w / 2)) @ hk.turned(x=0 if s > 0 else 180) @ hk.turned(z=q.uniform(0, 90))
        for k in range(boards):
            a, b = -r + 2 * r * k / boards + .006, -r + 2 * r * (k + 1) / boards - .006
            ha, hb = [math.sqrt(max(.03, r * r - min(abs(x), r) ** 2)) for x in (a, b)]
            z = q.uniform(-.006, .006)
            v = [(a, -ha, -t), (b, -hb, -t), (b, hb, -t), (a, ha, -t)] + [(a, -ha, z), (b, -hb, z), (b, hb, z), (a, ha, z)]
            out.append(part(v, [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'timber', f, local=True))
        out.append(hk.lathe([(r * .24, 0), (r * .24, .014), (r * .08, .014)], 10, 'steel', f)); out.append(hk.lathe([(r * .08, .012), (0, .012)], 10, 'dark', f))
        for k in range(6): a = math.tau * k / 6; out.append(slab(-.025, .025, -.025, .025, 0, .035, 'steel', f @ T((r * .6 * math.cos(a), r * .6 * math.sin(a), 0)) @ hk.turned(z=30), 'b'))
    h = w - 2 * t; p = h / turns
    prof = [(full - .03, -h / 2)] + [(full * (1 - .004 * (k % 3)) + d, -h / 2 + p * (k + e)) for k in range(turns) for e, d in ((.5, 0), (1, -p * .3))]
    out.append(hk.lathe(prof, sides, cable, m, nowear=True))
    return out


def drums():
    big, mid = T((-1.62, .35, 1.2)) @ hk.turned(z=8) @ hk.turned(x=90), T((.98, .15, .9)) @ hk.turned(z=-24) @ hk.turned(x=90)
    out = drum(big, 1.2, 1.5, .98, 'dark', 6, 10, 18, 1) + drum(mid, .9, 1.15, .66, 'copper', 5, 8, 14, 2) + drum(T((2.32, -1.28, .42)) @ hk.turned(z=20), .62, .84, .46, 'dark', 4, 7, 12, 3)
    # chocks, the loose end, a coil left on the sand
    for m, r in ((T((-1.62, .35, 0)) @ hk.turned(z=8), 1.2), (T((.98, .15, 0)) @ hk.turned(z=-24), .9)):
        for s in (-1, 1):
            for y in (-.42, .42): out.append(part([(0, -.09, 0), (.34, -.09, 0), (.34, .09, 0), (0, .09, 0), (.34, -.09, .2), (.34, .09, .2)], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)], 'timber', m @ T((s * r * .42, y, 0)) @ hk.turned(z=0 if s > 0 else 180)))
    out.append(hk.tube([(-1.75, -.1, .24), (-1.5, -.5, .1), (-1.1, -.85, .04), (-.7, -1.02, .035), (-.32, -1.2, .035), (-.14, -1.45, .035), (-.24, -1.7, .035), (-.52, -1.78, .035), (-.8, -1.68, .035)], .035, 5, 'dark'))
    turns = [(-2.05 + (.52 + .03 * math.sin(k * 1.7)) * math.cos(math.tau * k / 11), -1.35 + (.52 + .03 * math.sin(k * 2.3)) * math.sin(math.tau * k / 11), .035 + .06 * (k // 11)) for k in range(24)]
    return out + [hk.tube(turns, .04, 3, 'copper')]


def drums_far():
    out = []
    for m, r, w, f, c in ((T((-1.62, .35, 1.2)) @ hk.turned(z=8) @ hk.turned(x=90), 1.2, 1.5, .98, 'dark'), (T((.98, .15, .9)) @ hk.turned(z=-24) @ hk.turned(x=90), .9, 1.15, .66, 'copper'), (T((2.32, -1.28, .42)), .62, .84, .46, 'dark')):
        out += [hk.lathe([(0, s * w / 2 - .1 * (s > 0)), (r, s * w / 2 - .1 * (s > 0)), (r, s * w / 2 + .1 * (s < 0)), (0, s * w / 2 + .1 * (s < 0))], 9, 'timber', m) for s in (-1, 1)] + [hk.lathe([(f, -w / 2), (f, w / 2)], 9, c, m)]
    return out


# ---- vehicles ---------------------------------------------------------------------------------------------------------------------------------------

def lamp_disc(x, y, z, r, mat='glass'):
    return [hk.lathe([(r, -.02), (r, .025), (r * .84, .03)], 8, 'steel', T((x, y, z)) @ hk.turned(y=90)), hk.lathe([(r * .84, .03), (0, .04)], 8, mat, T((x, y, z)) @ hk.turned(y=90))]


def mirror(x, y, z, s, h=.34):
    return [bar((x, y, z - .1), (x + .08, y + s * .2, z), .014), bar((x, y, z + h * .8), (x + .08, y + s * .2, z + h * .6), .014), hk.box((.06, .19, h), .012, 'dark', T((x + .08, y + s * .24, z + h * .4)))]


def crane():
    Y, out = 'yellow', []
    AX, R = (3.75, 2.35, -2.75, -4.15), .62
    for x in AX:
        for s in (-1, 1): out += wheel(x, s * 1.36, s, R, .42)
    out += [slab(-6.0, 5.9, -.5, .5, .72, 1.3, 'dark'), *[bar((x, -1, .6), (x, 1, .6), .12, 6, 'dark') for x in AX]]
    # the deck, dropping to a skirt with lockers between the axle pairs; guards over the wheels
    out += [slab(-6.2, 4.45, -1.4, 1.4, 1.32, 1.44, Y)]
    for s in (-1, 1):
        for a, b in ((-1.95, .55), (-6.2, -4.95)): out.append(prism([(a, .66), (b, .66), (b, 1.33), (a, 1.33)], .16, Y, yc=s * 1.25, bev=.025))
        for x in (-1.3, -.55, .2): out.append(slab(x - .3, x + .3, *sorted((s * 1.41, s * 1.432)), .76, 1.22, Y, None, 'k' if s < 0 else 'f')); out.append(slab(x - .06, x + .06, *sorted((s * 1.43, s * 1.45)), 1.05, 1.09, 'dark'))
        for a, b in ((-4.95, -1.95), (1.5, 4.5)): out.append(slab(a, b, *sorted((s * 1.4, s * 1.42)), 1.2, 1.44, Y))
        for x in (-4.86, -2.03, 1.6, 4.45): out.append(slab(x - .02, x + .02, *sorted((s * 1.02, s * 1.4)), .5, 1.32, 'tyre'))
        for k in range(3): out.append(slab(.66, .98, *sorted((s * 1.18, s * 1.42)), .5 + .3 * k, .53 + .3 * k, 'steel'))
    # outriggers: a housing across the frame, the beam's end, a jack with its foot drawn up
    for x in (1.24, -5.55):
        out.append(slab(x - .22, x + .22, -1.42, 1.42, .74, 1.12, Y))
        for s in (-1, 1): out += [slab(x - .16, x + .16, *sorted((s * 1.4, s * 1.47)), .78, 1.08, 'dark'), hk.lathe([(.05, .42), (.1, .62), (.11, 1.42), (0, 1.44)], 6, 'steel', T((x, s * 1.36, 0))), hk.lathe([(0, .33), (.2, .33), (.2, .37), (.06, .43)], 7, 'steel', T((x, s * 1.29, 0)))]
    # the road cab, low because the boom lies over it
    half = lambda x, z: 1.27 - max(0, z - 1.5) * .09
    cab = [(4.52, .62), (6.0, .62), (6.14, .8), (6.14, 1.42), (5.92, 2.38), (5.78, 2.47), (4.62, 2.47), (4.52, 2.38)]
    out.append(prism(cab, half, Y, bev=.045))
    out += pane([(6.14 - .22 * t - .003, y * half(0, 1.42 + .96 * t), 1.42 + .96 * t) for t, y in ((.06, -.9), (.06, .9), (.93, .9), (.93, -.9))])
    for s in (-1, 1):
        out += side_pane([(4.75, 1.5), (5.94, 1.5), (5.77, 2.3), (4.75, 2.3)], half, s)
        out += [slab(4.68, 4.7, *sorted((s * 1.268, s * 1.276)), .72, 1.5, 'dark'), slab(5.86, 5.88, *sorted((s * 1.268, s * 1.276)), .72, 1.5, 'dark'), slab(4.8, 5.0, *sorted((s * 1.27, s * 1.3)), 1.3, 1.34, 'dark'), slab(4.9, 5.6, *sorted((s * 1.1, s * 1.36)), .4, .45, 'steel')]
        out += mirror(5.98, s * 1.2, 1.65, s) + lamp_disc(6.14, s * .98, .98, .11)
    out += [hk.box((.2, 2.62, .3), .03, 'dark', T((6.16, 0, .58))), part([(6.146, -.6, .85), (6.146, .6, .85), (6.146, .6, 1.2), (6.146, -.6, 1.2)], [(0, 1, 2, 3)], 'dark', nowear=True)] + [slab(6.14, 6.17, -.6, .6, z, z + .03, Y) for z in (.93, 1.02, 1.11)]
    # the turning part
    out += [hk.lathe([(.82, 1.42), (.82, 1.62), (.7, 1.66), (0, 1.66)], 14, 'steel', T((-2.7, 0, 0))), slab(-5.0, -1.2, -1.2, 1.2, 1.62, 1.76, Y)]
    for s in (-1, 1): out.append(prism([(-4.75, 1.74), (-1.35, 1.74), (-1.35, 1.95), (-3.3, 3.2), (-3.75, 3.58), (-4.1, 3.58), (-4.75, 2.7)], .05, Y, yc=s * .42, bev=.012))
    out += [hk.box((1.15, 2.5, .95), .07, Y, T((-5.68, 0, 2.2)), cuts=2), slab(-5.75, -5.6, -1.26, 1.26, 1.78, 2.62, 'dark'), hk.lathe([(0, -.36), (.36, -.36), (.36, -.33), (.24, -.33), (.24, .33), (.36, .33), (.36, .36), (0, .36)], 10, 'steel', T((-4.62, 0, 3.0)) @ hk.turned(x=90))]
    out += [hk.box((1.5, .62, .75), .04, Y, T((-3.6, .83, 2.13))), *louvre(-.6, .6, 1.9, 2.4, T((-3.6, 1.14, 0)) @ hk.turned(z=180), .14, .04, posts=2)]
    seat = lambda x, z: .36 - max(0, z - 2.2) * .04
    out.append(prism([(-2.7, 1.76), (-1.35, 1.76), (-1.05, 2.2), (-1.3, 3.02), (-1.42, 3.1), (-2.62, 3.1), (-2.7, 3.02)], seat, 'white', yc=-.86, bev=.03))
    out += side_pane([(-2.55, 2.1), (-1.22, 2.1), (-1.44, 2.96), (-2.55, 2.96)], seat, -1, yc=-.86) + pane([(-1.05 - .25 * t, -.86 + y * .3, 2.2 + .82 * t) for t, y in ((.04, -1), (.04, 1), (.94, 1), (.94, -1))]) + pane([(-1.35 + .3 * t, -.86 + y * .3, 1.76 + .44 * t) for t, y in ((.15, -1), (.15, 1), (.95, 1), (.95, -1))])
    # the boom: three boxes one in the other, a head with two sheaves, the ram under it
    a, b = Vector((-4.0, 0, 3.32)), Vector((6.1, 0, 3.02)); d = (b - a).normalized(); L = (b - a).length
    sec = lambda w, h: [(-w * .55, -h), (w * .55, -h), (w, -h * .6), (w, h), (-w, h), (-w, -h * .6)]
    at = lambda t: a + d * t
    for t0, t1, w, h, mat in ((0, 6.7, .3, .37, 'white'), (6.6, 8.2, .25, .31, 'white'), (8.1, L - .5, .2, .26, 'white'), (6.45, 6.7, .33, .4, Y), (8.02, 8.2, .275, .335, Y), (L - .72, L - .5, .225, .285, Y), (2.6, 2.75, .32, .39, Y)):
        out.append(hk.sweep([at(t0), at(t1)], sec(w, h), mat, up=(0, 0, 1)))
    for s in (-1, 1): out.append(prism([(5.5, 2.82), (6.2, 2.72), (6.42, 2.9), (6.38, 3.12), (5.5, 3.28)], .02, Y, yc=s * .19))
    out += [hk.lathe([(.12, -.12), (.23, -.12), (.2, -.07), (.2, .07), (.23, .12), (.12, .12)], 12, 'steel', T((6.2, 0, 2.95)) @ hk.turned(x=90))]
    out += [bar((-1.5, 0, 1.95), (.5, 0, 2.78), .13, 8, 'dark', True), bar((.5, 0, 2.78), (1.3, 0, 3.05), .075, 6, 'steel')]
    out += [bar(at(.7) + Vector((0, 0, .42)), at(L - .35) + Vector((0, 0, .2)), .012, 3, 'dark'), *[bar((6.42, y, 2.9), (6.4, y, 1.55), .012, 3, 'dark') for y in (-.06, .06)], hk.box((.16, .3, .46), .04, Y, T((6.4, 0, 1.36))), hk.tube([(6.4, 0, 1.12), (6.4, 0, .98), (6.4, .09, .9), (6.4, .06, .8), (6.4, -.06, .8)], .03, 5, 'steel'), bar((6.4, 0, .8), (6.2, 0, .62), .012, 3, 'dark')]
    out += [hk.lathe([(.07, 0), (.07, .13), (0, .15)], 6, Y, T((4.8, .9, 2.46))), *rail([(-1.1, 1.3, 1.44), (.9, 1.3, 1.44)], .8, 'steel', mids=0, every=1.0)]
    for x in (-5.7, -1.9, .3, 4.6): mark('crane', (x, -1.42, 1.3), .15, .6, .7)
    return out


def crane_far():
    Y, out = 'yellow', []
    for x in (3.75, 2.35, -2.75, -4.15): out += [hk.lathe([(0, -1.36), (.62, -1.36), (.62, 1.36), (0, 1.36)], 8, 'tyre', T((x, 0, .61)) @ hk.turned(x=90), nowear=True)]
    out += [slab(-6.2, 4.5, -1.4, 1.4, 1.1, 1.44, Y), slab(-1.95, 1.5, -1.4, 1.4, .66, 1.1, Y, None, 't'), slab(-6.2, -4.95, -1.4, 1.4, .66, 1.1, Y, None, 't'), prism([(4.52, .5), (6.2, .5), (6.14, 1.42), (5.88, 2.47), (4.52, 2.47)], 1.24, Y), slab(-5.0, -1.2, -1.2, 1.2, 1.5, 1.76, Y), slab(-6.25, -5.1, -1.25, 1.25, 1.72, 2.68, Y)]
    out += [prism([(-4.75, 1.74), (-1.35, 1.74), (-1.35, 1.95), (-3.3, 3.2), (-3.75, 3.58), (-4.1, 3.58), (-4.75, 2.7)], .46, Y), prism([(-2.7, 1.76), (-1.2, 1.76), (-1.05, 2.2), (-1.35, 3.1), (-2.7, 3.1)], .34, 'white', yc=-.86), beam((-4, 0, 3.32), (2.7, 0, 3.12), .6, .74, 'white'), beam((2.7, 0, 3.12), (6.35, 0, 3.0), .44, .56, 'white'), slab(6.3, 6.48, -.15, .15, 1.0, 2.9, 'dark')]
    for s in (-1, 1): out += side_pane([(4.75, 1.5), (5.94, 1.5), (5.77, 2.3), (4.75, 2.3)], lambda x, z: 1.24, s, rubber=None)
    out += pane([(6.14 - .26 * t, y * 1.1, 1.42 + 1.05 * t) for t, y in ((.06, -1), (.06, 1), (.93, 1), (.93, -1))], rubber=None)
    return out


# ---- the parts of a road vehicle ---------------------------------------------------------------------------------------------------------------------
# A skin is made of panels with their edges turned in, so a door's gap is a real gap; behind it lies a dark strip. Everything is drawn once, on the -y side, and `twin` gives the other.

def lerp(a, b, t): return a + (b - a) * t


def table(rows, z):
    """A value read off rows of (z, value)."""
    for (a, p), (b, q) in zip(rows, rows[1:]):
        if z <= b: return lerp(p, q, max(0, (z - a) / (b - a)))
    return rows[-1][1]


def twin(parts):
    """The parts and their mirror images across the middle."""
    out = list(parts)
    for p in parts:
        ob = p.copy(); ob.data = p.data.copy(); hk.bpy.context.scene.collection.objects.link(ob)
        ob.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); ob.data.flip_normals(); out.append(ob)
    return out


def grid(rows, mat, plane=None, wrap=False, soft=False):
    """Rows of points, left to right and the next row above, as the outside sees them. `mat` is a surface or a function of (row, column); None leaves a hole. Points that
    fall together become one. `plane` ('xz', 'yz', 'xy') lays one unbroken uv over it all: fewer points in the file."""
    key, verts, ids = {}, [], []
    for r in rows:
        ids.append([])
        for p in r:
            k = tuple(round(c, 4) for c in p)
            if k not in key: key[k] = len(verts); verts.append(tuple(p))
            ids[-1].append(key[k])
    n, faces, names = len(rows[0]), [], []
    for j in range(len(rows) - 1):
        for i in range(n if wrap else n - 1):
            name = mat if isinstance(mat, str) else mat(j, i)
            q = (ids[j][i], ids[j][(i + 1) % n], ids[j + 1][(i + 1) % n], ids[j + 1][i])
            f = [v for k, v in enumerate(q) if v != q[k - 1]]
            if name and len(set(f)) > 2: faces.append(f); names.append(name)
    kinds = list(dict.fromkeys(names))
    a, b = ('xyz'.index(c) for c in plane) if plane else (0, 0)
    ob = part(verts, faces, kinds[0], nowear=soft, uv=[(verts[v][a], verts[v][b]) for f in faces for v in f] if plane else None)
    for k in kinds[1:]: ob.data.materials.append(hk.material(k))
    ob.data.polygons.foreach_set('material_index', [kinds.index(k) for k in names])
    return ob


def panel(us, vs, at, mat, plane, lip=.012):
    """A pressed panel at(u, v, depth) with its four edges turned in by `lip`. `vs` may depend on u (a wheel arch bites into it)."""
    vs = vs if callable(vs) else lambda u, v=vs: v
    cols = [(u, lip) for u in us[:1]] + [(u, 0) for u in us] + [(u, lip) for u in us[-1:]]
    m = len(vs(us[0]))
    return grid([[at(u, vs(u)[min(max(j, 0), m - 1)], max(d, 0 if 0 <= j < m else lip)) for u, d in cols] for j in range(-1, m + 1)], mat, plane)


def rquad(q, inset=0.0, rad=0.0, n=2, mid=1):
    """A four-cornered outline, counter-clockwise, drawn in by `inset`, its corners rounded; `mid` points along each side. The count of points never changes."""
    q, out = [Vector(p) for p in q], []
    for i, p in enumerate(q):
        a, b = (p - q[i - 1]).normalized(), (q[(i + 1) % 4] - p).normalized()
        na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x))
        c = p + (na + nb) * inset / (1 + na.dot(nb))
        t = min(rad * math.tan(a.angle(b) / 2), .4 * min((p - q[i - 1]).length, (q[(i + 1) % 4] - p).length)) if rad else 0
        out.append([(c - a * t) * (1 - k / n) ** 2 + c * 2 * (k / n) * (1 - k / n) + (c + b * t) * (k / n) ** 2 for k in range(n + 1)])
    return [p for i in range(4) for p in out[i] + [out[i][-1].lerp(out[(i + 1) % 4][0], k / (mid + 1)) for k in range(1, mid + 1)]]


def chain(q, at, steps, plane, fill=False, n=2, mid=1, soft=False):
    """Outlines one inside the next, joined up: a window's frame, a lamp's bowl, a grille's mouth. `steps` are (inset, corner radius, depth, surface from here to the next)."""
    rows = [[at(p.x, p.y, d) for p in rquad(q, i, r, n, mid)] for i, r, d, _ in steps]
    if fill:
        c = sum((Vector(p) for p in rows[-1]), Vector()) / len(rows[-1])
        rows.append([c] * len(rows[-1]))
    return grid(rows, lambda j, i: steps[j][3], plane, wrap=True, soft=soft)


def sheet_in(q, at, inset, depth, mat, plane, nu=2, nv=1):
    """A flat or bowed sheet set in an outline: a pane, a lens."""
    a, b, c, d = rquad(q, inset, 0, 1, 0)[::2]
    return grid([[at(*a.lerp(b, i / nu).lerp(d.lerp(c, i / nu), j / nv), depth) for i in range(nu + 1)] for j in range(nv + 1)], mat, plane, soft=True)


def road_wheel(x, y, side, r, w, hub, rim=.62, holes=7, dish=.03, dual=False, sides=24, nuts=5):
    """A tyre standing on a flat with a bulge over it, blocks over its shoulder; a pressed wheel whose holes go through to the dark drum. `y` is the outer face."""
    m = T((x, y, r - .014)) @ hk.turned(x=-90 * side) @ hk.turned(z=x * 37)
    out, rr = [], r * rim
    for k in range(2 if dual else 1):
        o, w1 = -k * (w - .25), .25 if dual else w
        prof = [(r * .8, -w1), (r, .04 - w1), (r, -.04), (r * .9, 0), (r * .7, -.01)] if k else \
               [(rr, .02 - w1), (r * .9, -w1), (r, .035 - w1), (r, -.034), (r * .955, -.012), (r * .9, -.002), (r * .83, .004), (r * .818, -.003), (rr + .008, -.012)]
        n = 12 if k else sides
        t = hk.lathe([(a, b + o) for a, b in prof], n, 'tyre', None, nowear=bool(k))
        lug = []
        for i in range(0 if k else n):                     # a block to each side of the turning polygon hides its corners
            a, b = math.tau * (i + .16) / n, math.tau * (i + .74) / n
            put = lambda c, f, h: (f * math.cos(c), f * math.sin(c), h)
            row = lambda c, up: [put(c, r * .925, -.004 + up * .006), put(c, r * (.992 + up * .012), -.024 + up * .008), put(c, r * (.985 + up * .02), -w1 * .3)]
            lug.append(grid([row(a, 0), row(a, 1), row(b, 1), row(b, 0)], 'tyre', 'xy', soft=True))
        t = hk.join('t', [t, *lug])
        t.data.transform(m)
        for v in t.data.vertices:
            if v.co.z < .07: v.co.y += (.016 if (v.co.y - y) * side > o - w1 / 2 else -.012) * side * (1 - max(0, v.co.z) / .07)
            v.co.z = max(v.co.z, .004)
        out.append(t)
    d = -dish
    out.append(hk.lathe([(rr + .01, -.014), (rr - .002, .003), (rr - .018, -.01), (rr - .026, d - .035)], sides, hub, m, nowear=True))
    # the disc: one cell to a hole
    ra, rb, step = rr * .52, rr - .026, math.tau / holes
    at = lambda a, b, c: tuple(m @ Vector((b * math.cos(-a), b * math.sin(-a), d - .035 * (b - ra) / (rb - ra) - c)))
    for k in range(holes):
        a = step * (k + .5); q = [(a - step / 2, ra), (a + step / 2, ra), (a + step / 2, rb), (a - step / 2, rb)]
        g = .024 / rb
        hole = [(a - step / 2 + g * 1.7, ra + .02), (a + step / 2 - g * 1.7, ra + .02), (a + step / 2 - g, rb - .016), (a - step / 2 + g, rb - .016)]
        cut = lambda t: [p for i, c in enumerate(hole) for p in ((lerp(c[0], hole[i - 1][0], t), lerp(c[1], hole[i - 1][1], t)), (lerp(c[0], hole[(i + 1) % 4][0], t), lerp(c[1], hole[(i + 1) % 4][1], t)))]
        out.append(grid([[at(*c, 0) for c in q for _ in (0, 1)], [at(*c, 0) for c in cut(.26)], [at(*c, .02) for c in cut(.26)]], hub, None, wrap=True, soft=True))
    out.append(hk.lathe([(rb + .004, d - .06), (ra * .8, d - .055)], 12, 'dark', m, nowear=True))
    out.append(hk.lathe([(ra, d), (ra * .86, d + .012), (ra * .62, d + .012), (ra * .55, d + .03 + dish * .5), (ra * .4, d + .036 + dish * .6), (0, d + .036 + dish * .6)], 10, hub, m, nowear=True))
    for k in range(nuts): out.append(hk.lathe([(.013, 0), (.012, .016), (0, .017)], 5, 'steel', m @ hk.turned(z=360 / nuts * k) @ T((ra * .74, 0, d + .011)), nowear=True))
    return out


def arch_xs(x, r, drop=.07, n=10):
    """Columns for a panel with a wheel opening cut in it; `drop` is how far its foot stands above the middle of the circle."""
    a = math.asin(drop / r)
    return [x - r * math.cos(lerp(a, math.pi - a, k / n)) for k in range(n + 1)]


def arch_lip(x, z, r, skin, mat, drop=.07, n=16, back=.62, out_to=.875):
    """The rolled edge round a wheel opening, and the dark housing behind it. `skin(x, z)` is the panel's half width."""
    prof = ((.012, -.001), (-.002, .012), (-.016, .015), (-.026, .006), (-.028, -.05))
    ring = lambda a, dr, o: (x - (r + dr) * math.cos(a), -(skin(x - (r + dr) * math.cos(a), z + (r + dr) * math.sin(a)) + o), z + (r + dr) * math.sin(a))
    a0 = math.asin(drop / r); angles = [lerp(a0, math.pi - a0, k / n) for k in range(n + 1)]
    out = [grid([[ring(a, *p) for a in angles] for p in prof[::-1]], mat, 'xz', soft=True)]
    few = [lerp(a0, math.pi - a0, k / 8) for k in range(9)]
    g = r - .022
    out.append(grid([[(x - g * math.cos(a), -y, z + g * math.sin(a)) for a in few] for y in (back, out_to)], 'dark', None, soft=True))
    out.append(part([(x - r * math.cos(a), -back, z + r * math.sin(a)) for a in few], [tuple(range(9))[::-1]], 'dark', nowear=True))
    return out


def seat(x, y, z, w=.5, h=.56, cushion=True):
    """A seat of worn cloth: cushion, back, headrest on two pins. `x` is where the back meets the cushion."""
    m = T((x, y, z)) @ hk.turned(y=-13)
    return ([hk.box((.5, w, .15), .045, 'seat', T((x + .27, y, z + .06)) @ hk.turned(y=-5))] if cushion else []) + [hk.box((.13, w, h), .045, 'seat', m @ T((0, 0, h / 2 + .06))), hk.box((.09, .27, .17), .035, 'seat', m @ T((.01, 0, h + .2))),
            *[bar(m @ Vector((0, q, h + .04)), m @ Vector((0, q, h + .15)), .008, 3, 'steel') for q in (-.06, .06)]]


def helm(x, y, z, r=.185, tilt=-62):
    """The steering wheel: rim, boss, three spokes, column."""
    m = T((x, y, z)) @ hk.turned(y=tilt)
    return [hk.lathe([(r, -.013), (r + .013, 0), (r, .013), (r - .013, 0), (r, -.013)], 16, 'dark', m, nowear=True), hk.box((.11, .12, .04), .012, 'dark', m),
            *[bar(m @ Vector((0, 0, 0)), m @ Vector((r * math.cos(a), r * math.sin(a), 0)), .012, 3, 'dark') for a in (math.pi, math.pi / 2, -math.pi / 2)], bar(m @ Vector((0, 0, 0)), m @ Vector((0, 0, -.35)), .03, 5, 'dark')]


def cabin(paint, z, front, rear, half, bow=.07, post=.05, rise=.07, back=(.12, .12)):
    """A hollow cab from the belt up: side frames with the door's gap in them, screens, posts, a crowned roof over a lining. Pairs are (belt, roof): heights, the nose of the
    screen, the back wall, half the width. `bow` is how far the screen bends back at its sides."""
    zb, zt = z
    pick = lambda pair: lambda q: lerp(pair[0], pair[1], (q - zb) / (zt - zb))
    nose, tail, wide = pick(front), pick(rear), pick(half)
    L = math.hypot(front[0] - front[1], zt - zb); nx, nz = (zt - zb) / L, (front[0] - front[1]) / L
    side = lambda x, q, d: (x, d - wide(q), q)
    screen = lambda y, q, d: (nose(q) - bow * (y / wide(q)) ** 2 - d * nx, y, q - d * nz)
    hind = lambda a, q, d: (tail(q) + d, -a, q)
    fore = lambda q: nose(q) - bow - post                  # where the flank ends and the post begins to turn
    edge = lambda q: wide(q) - post * .6
    flank = [(tail(zb) + post, zb), (fore(zb), zb), (fore(zt), zt), (tail(zt) + post, zt)]
    face = [(-edge(zb), zb), (edge(zb), zb), (edge(zt), zt), (-edge(zt), zt)]
    rump = [(post - wide(zb), zb), (wide(zb) - post, zb), (wide(zt) - post, zt), (post - wide(zt), zt)]
    P, D = paint, 'dark'
    one = [chain(flank, side, [(0, 0, 0, P), (.036, .07, 0, P), (.037, .07, .011, D), (.045, .065, .011, P), (.046, .065, 0, P), (.066, .055, 0, P), (.071, .05, .012, D), (.083, .045, .014, D), (.083, .045, .05, D), (0, 0, .05, D)], 'xz'),
           sheet_in(flank, side, .07, .02, 'cabglass', 'xz')]
    turn = lambda a, c, b: Vector(a) * .25 + Vector(c) * .5 + Vector(b) * .25
    zs = (zb, (zb + zt) / 2, zt)
    one.append(grid([[a, turn(a, (nose(q) - bow, -wide(q), q), b), b] for q in zs for a, b in ((side(fore(q), q, 0), screen(-edge(q), q, 0)),)], P, 'xz'))
    one.append(grid([[a, turn(a, (tail(q), -wide(q), q), b), b] for q in zs for a, b in ((hind(wide(q) - post, q, 0), side(tail(q) + post, q, 0)),)], P, 'xz'))
    out = twin(one)
    out += [chain(face, screen, [(0, 0, 0, P), (.022, .06, 0, D), (.028, .06, -.005, D), (.05, .05, .006, D), (.05, .05, .05, D), (0, 0, .05, D)], 'yz', mid=3), sheet_in(face, screen, .035, .012, 'cabglass', 'yz', 8)]
    q = [(rump[0][0] + back[0], zb + back[1] * .5), (rump[1][0] - back[0], zb + back[1] * .5), (rump[2][0] - back[0], zt - back[1] * .6), (rump[3][0] + back[0], zt - back[1] * .6)]
    out += [grid([[hind(*p, 0) for p in rquad(rump, 0, 0)], [hind(*p, 0) for p in rquad(q, 0, .05)], [hind(*p, -.006) for p in rquad(q, .006, .05)], [hind(*p, .004) for p in rquad(q, .03, .04)], [hind(*p, .05) for p in rquad(q, .03, .04)], [hind(*p, .05) for p in rquad(rump, 0, 0)]], lambda j, i: D if j else P, 'yz', wrap=True),
            sheet_in(q, hind, .01, .012, 'cabglass', 'yz')]
    # the roof: a gutter, a rolled edge, a crown
    ys = [edge(zt) * k / 3 for k in range(-3, 4)]
    x0, x1 = tail(zt), fore(zt)
    low = [(lerp(x0 + post, x1, k / 3), -wide(zt)) for k in range(4)]; tip = turn(side(x1, zt, 0), (nose(zt) - bow, -wide(zt), zt), screen(-edge(zt), zt, 0))
    plan = low + [(tip.x, tip.y)] + [screen(y, zt, 0)[:2] for y in ys] + [(tip.x, -tip.y)] + [(x, -y) for x, y in low[::-1]] + [(x0, wide(zt) - post), (x0, 0), (x0, post - wide(zt))]
    cx, hx = (x0 + nose(zt)) / 2, (nose(zt) - x0) / 2
    draw = lambda i, dz: [(cx + (x - cx) * (1 - i / hx), y * (1 - i / wide(zt)), zt + dz) for x, y in plan]
    rows = [draw(-.003, -.008), draw(-.009, -.004), draw(-.009, .008), draw(.006, .010), draw(.012, .022), draw(.035, rise * .6), draw(.1, rise * .8), draw(.3, rise * .97)]
    out.append(grid(rows + [[(cx, 0, zt + rise)] * len(plan)], P, 'xy', wrap=True))
    out.append(part(draw(.05, -.03), [tuple(range(len(plan)))[::-1]], 'seat', nowear=True))
    return out, dict(side=side, screen=screen, hind=hind, wide=wide, edge=edge, fore=fore)


def wiper(screen, y0, y1, z0, z1):
    """An arm from the scuttle and its blade lying along the glass."""
    a, b = Vector(screen(y0, z0, -.01)), Vector(screen(y1, z1, -.022))
    blade = [Vector(screen(y1 + t * (y0 - y1) * .9 - t * .02, z1 + (z0 - z1) * t * .75 + .012, -.01)) for t in (-.12, .4, .9)]
    return [bar(a, b, .007, 3, 'dark'), hk.tube(blade, .008, 3, 'dark', cap=False)]


def handle(x, y, z):
    """A pull over its dark cup, on the -y flank."""
    return [part([(x + a, y - .002, z + b) for a, b in ((-.09, -.03), (.09, -.03), (.1, .025), (-.1, .025))], [(0, 1, 2, 3)], 'dark', nowear=True), hk.box((.17, .016, .026), .006, 'dark', T((x, y - .03, z + .006))),
            *[slab(x + a - .012, x + a + .012, y - .03, y, z - .004, z + .016, 'dark', None, 'k') for a in (-.07, .07)]]


def headlamp(q, front, bulb, amber=None):
    """A lens over a bright bowl with a bulb in it, set in a painted surround; `amber` = (y0, y1, z0, z1), the turning light behind the same lens."""
    P = q[1]
    out = [chain(q[0], front, [(0, 0, 0, P), (.016, .035, 0, P), (.02, .035, .014, 'dark'), (.03, .035, .014, 'reflector'), (.05, .05, .05, 'reflector'), (.09, .05, .07, 'reflector')], 'yz', fill=True), sheet_in(q[0], front, .022, .008, 'cabglass', 'yz', 3),
           hk.lathe([(.034, 0), (.03, .03), (0, .04)], 8, 'reflector', T(front(*bulb, .07)) @ hk.turned(y=90), nowear=True)]
    return out + ([grid([[front(y, z, .012) for y in amber[:2]] for z in amber[2:]], 'yellow', 'yz', soft=True)] if amber else [])


# ---- the pickup

SECTION = [(.36, .85), (.43, .876), (.575, .914), (.595, .921), (.74, .923), (.885, .924), (.905, .929), (.925, .938), (.942, .919), (1.07, .897)]
P_R, P_A, P_B, P_ARCH = .37, 1.66, -1.58, .485


def p_skin(x, z): return table(SECTION, z) - .17 * max(0, x - 1.75) ** 2 - .05 * max(0, -1.9 - x) ** 2
def p_top(x): return 1.07 - .078 * (max(0, x - 1.1) / 1.33) ** 1.6
def p_nose(y): return 2.545 - .09 * (abs(y) / .85) ** 2.4
def p_lid(y): return .022 + .034 * (1 - (y / .73) ** 2) + .009 * min(1, max(0, (.4 - abs(y)) / .05))


def pickup():
    P, D, out = 'white', 'dark', []
    A, B, R, arch_z = P_A, P_B, P_ARCH, P_R - .01
    flank = lambda x, z, d: (x, d - p_skin(x, z), z)
    def rows(axle, top=lambda x: 1.07, base=.43):
        def f(x):
            c = R * R - (x - axle) ** 2
            b = max(base, arch_z + math.sqrt(max(0, c))) if c > -1e-9 else base
            return [b, lerp(b, .885, .319), lerp(b, .885, .363), lerp(b, .885, .7), .885, .905, .925, .942, lerp(.942, top(x), .5), top(x)]
        return f
    one = []
    for axle in (A, B): one += road_wheel(axle, -.905, -1, P_R, .24, 'sheet') + arch_lip(axle, arch_z, R, p_skin, P)
    door = [.43, .5, .575, .595, .74, .885, .905, .925, .942, 1.0, 1.07]
    one += [panel([.985, 1.07, *arch_xs(A, R), 2.24, 2.34, 2.43], rows(A, p_top), flank, P, 'xz'), panel(spread(-.35, .975, .26), door, flank, P, 'xz'), panel([-.6, -.48, -.36], door, flank, P, 'xz'),
            panel([-.6, -.1, .4, .985, 1.15], [.35, .39, .42], flank, P, 'xz'), panel([-2.47, -2.3, *arch_xs(B, R), -.9, -.64], rows(B), flank, P, 'xz')]
    one += [grid([[flank(x + e, z, .02) for e in (-.03, .03)] for z in (.4, .7, .93, 1.075)], D, 'xz', soft=True) for x in (-.355, .98)] + [grid([[flank(x, z, .02) for x in (-.6, 1.15)] for z in (.39, .46)], D, 'xz', soft=True)]
    # over the front wheel: the wing's top, then the bonnet's gap
    xs = [.985, 1.12, 1.35, 1.6, 1.85, 2.1, 2.3, 2.43]
    wing = lambda x: [(p_skin(x, p_top(x)), 0), (p_skin(x, p_top(x)) - .01, .012), (p_skin(x, p_top(x)) - .045, .02), (.742, .021), (.738, -.02)]
    one.append(grid([[(max(x, p_nose(wing(x)[j][0]) - .04) if x > 2.4 else x, -wing(x)[j][0], p_top(x) + wing(x)[j][1]) for x in xs[1:]] for j in range(5)], P, 'xy'))
    # the front corner, the lamp
    front = lambda y, z, d: (p_nose(y) - .1 * max(0, z - .6) ** 1.3 - d, y, z)
    tip = lambda z: [flank(2.43, z, 0), (p_nose(.83) - .008 - .1 * max(0, z - .6) ** 1.3, -p_skin(2.43, z) + .004, z), front(-.83, z, 0)]
    one.append(grid([tip(z) for z in (.43, .6, .885, .925, .942, 1.0)], P, 'xz'))
    lamp = [(-.83, .6), (-.49, .6), (-.49, .895), (-.83, .895)]
    one += headlamp((lamp, P), front, (-.63, .748), (-.79, -.735, .645, .85))
    # doors' furniture: handle, mirror on its arm, the strip under the glass, a step bar
    one += handle(-.2, -p_skin(-.2, .85), .85) + [beam((.93, -.87, 1.1), (.9, -.99, 1.15), .03, .05, D), hk.box((.1, .17, .2), .032, D, T((.9, -1.0, 1.2)) @ hk.turned(z=6)), part([(.846, y, z) for y, z in ((-.935, 1.125), (-1.065, 1.125), (-1.065, 1.275), (-.935, 1.275))], [(0, 1, 2, 3)], 'glass', nowear=True)]
    one += [slab(-.35, .96, -.904, -.885, 1.066, 1.082, D, None, 'k'), hk.tube(hk.fillet([(-.52, -.8, .33), (-.45, -.92, .33), (.93, -.92, .33), (1.0, -.8, .33)], .05, 2), .028, 6, D)] + [beam((x, -.6, .37), (x, -.9, .33), .05, .02, D) for x in (-.3, .3, .9)]
    # the bed's near side: rail, inner wall, wheel box, rear post, lamp, flap
    bx = [-2.47, -2.07, -1.58, -1.1, -.64]
    one.append(grid([[(x, -(p_skin(x, 1.07) - o), z) for x in bx] for o, z in ((0, 1.07), (.008, 1.082), (.09, 1.082), (.1, 1.07), (.1, .85), (.1, .62))], P, 'xz'))
    one += [slab(B - .44, B + .44, -.8, -.6, .62, .875, P, None, 'bf'), grid([[(-2.505, -.8, z), (-2.505, -.865, z), (-2.495, -.888, z), flank(-2.47, z, 0)] for z in (.43, .6, .905, .935, 1.082)], P, 'yz'),
            hk.box((.05, .105, .3), .012, 'valvered', T((-2.503, -.85, .775))), slab(-2.532, -2.527, -.892, -.808, .72, .775, 'white', None, 'r'), hk.box((.03, .12, .315), .008, D, T((-2.495, -.85, .775))), slab(B - .5, B - .475, -.9, -.68, .17, .5, 'tyre'), slab(A - .52, A - .495, -.9, -.68, .19, .45, 'tyre')]
    one.append(slab(-2.507, -2.466, -.9, -.79, 1.07, 1.0815, P, None, 'b'))
    out += twin(one)
    # bonnet, header, grille
    lid = lambda u, y, d: (lerp(1.22 - .055 * (y / .73) ** 2, p_nose(y) - .05, u), y, p_top(lerp(1.22, 2.5, u)) + p_lid(y) - d)
    out.append(panel([0, .12, .3, .5, .7, .86, 1], [-.728, -.6, -.41, -.35, -.18, 0, .18, .35, .41, .6, .728], lid, P, 'xy', .02))
    out.append(grid([[(x, y, p_top(x) + p_lid(y) - .03) for x, y in ((lerp(1.2, p_nose(y) - .02, u), y) for u in (0, .5, 1))] for y in (-.76, -.4, 0, .4, .76)], D, 'xy', soft=True))
    ys = [-.83, -.728, -.6, -.41, -.35, -.18, 0, .18, .35, .41, .6, .728, .83]
    brow = lambda y: lid(1, max(-.728, min(.728, y)), 0)[2]
    out.append(grid([[(front(y, .89, 0)[0] - b, y, lerp(.907, brow(y), t)) for y in ys] for t, b in ((0, .014), (0, 0), (.45, .004), (.82, .014), (1, .034), (.8, .036))], P, 'yz'))
    mouth = [(-.49, .6), (.49, .6), (.49, .895), (-.49, .895)]
    out += [chain(mouth, front, [(0, 0, 0, P), (.016, .035, 0, P), (.02, .035, .012, D), (.034, .03, .012, D), (.04, .03, .085, D)], 'yz', fill=True, mid=3), grid([[front(y, z, .02) for y in ys] for z in (.42, .6)], D, 'yz', soft=True), grid([[front(y, z, .03) for y in ys[1:-1]] for z in (.88, .97)], D, 'yz', soft=True)]
    for z, h, m in ((.662, .016, D), (.704, .016, D), (.748, .03, 'sheet'), (.792, .016, D), (.834, .016, D)): out.append(grid([[front(y, z + a, b) for y in (-.455, -.2, 0, .2, .455)] for a, b in ((-h / 2, .04), (-h / 2, .016), (h / 2, .012), (h / 2, .04))], m, 'yz', soft=True))
    out += [slab(2.485, 2.51, y - .006, y + .006, .63, .865, D) for y in (-.3, -.15, .15, .3)]
    # the scuttle and the cab
    shell, c = cabin(P, (1.07, 1.62), (1.165, .53), (-.6, -.55), (.897, .765))
    out += shell + [grid([[(x, y, z) for y in (-.88, -.4, 0, .4, .88)] for x, z in ((1.26, 1.04), (1.14, 1.062), (1.02, 1.08))], D, 'xy', soft=True)]
    for y0, y1 in ((-.1, -.62), (.52, .02)): out += wiper(c['screen'], y0, y1, 1.085, 1.14)
    # inside
    out += [slab(-.56, 1.12, -.84, .84, .44, .5, D), slab(-.56, 1.1, -.14, .14, .5, .6, D, None, 'b'), prism([(.7, .72), (1.1, .72), (1.1, 1.06), (.76, 1.065), (.66, 1.0)], .83, D, bev=.02), hk.box((.18, .36, .1), .03, D, T((.72, .4, 1.075))), hk.box((.03, .2, .06), .01, D, T((.5, 0, 1.56))), slab(-.58, -.55, -.85, .85, .5, 1.08, D), slab(1.08, 1.1, -.85, .85, .45, 1.06, D)]
    out += twin([grid([[(x, -.845, z) for x in (.75, .1, -.56)] for z in (.5, .8, 1.08)], D, 'xz', soft=True), hk.box((.6, .07, .06), .02, 'seat', T((.15, -.815, .86)))]) + seat(-.33, .4, .68) + seat(-.33, -.4, .68) + helm(.5, .4, 1.06) + [bar((.42, 0, .58), (.36, .0, .84), .012, 4, D), hk.box((.05, .05, .06), .015, D, T((.36, 0, .85)))]
    # the bed: ribbed floor, front wall, tailgate
    zs = [q for k in range(9) for q in ((-.8 + .178 * k, .62), (-.8 + .178 * k + .1, .62), (-.8 + .178 * k + .115, .636), (-.8 + .178 * k + .163, .636))]
    out += [grid([[(x, y, z) for x in (-2.47, -1.58, -.66)] for y, z in zs], P, 'xy', soft=True), slab(-.69, -.64, -.85, .85, .48, 1.082, P, None, 'b'), slab(-2.5, -2.46, -.79, .79, .52, 1.07, P, None, 'l')]
    rear = lambda a, z, d: (-2.51 + d, -a, z)
    gate = [(-.79, .5), (.79, .5), (.79, 1.075), (-.79, 1.075)]
    out += [chain(gate, rear, [(0, .01, .02, P), (0, .01, 0, P), (.075, .04, 0, P), (.088, .04, .013, P), (.2, .03, .013, P)], 'yz', fill=True, mid=3), hk.hollow(slab(-2.514, -2.505, -.12, .12, .93, .99, D)), hk.box((.02, .2, .03), .008, D, T((-2.518, 0, .965))), slab(-2.48, -2.46, -.86, .86, .43, .52, D)]
    # bumpers, blank plates, hitch
    sec = lambda t, h: [(-t, .02 - h), (.02 - t, -h), (t - .015, -h), (t, .02 - h), (t, h - .02), (t - .02, h), (.02 - t, h), (-t, h - .02)]
    out.append(hk.sweep([(2.26, -.91, .475), (2.44, -.88, .475), (2.53, -.7, .475), (2.568, -.35, .475), (2.572, 0, .475), (2.568, .35, .475), (2.53, .7, .475), (2.44, .88, .475), (2.26, .91, .475)], sec(.045, .105), D, up=(0, 0, 1)))
    out += [hk.box((.01, .32, .11), .003, 'sheet', T((2.616, 0, .485))), hk.box((.12, 1.72, .15), .018, 'steel', T((-2.578, 0, .455))), slab(-2.625, -2.54, -.36, .36, .531, .537, D), hk.box((.008, .32, .11), .003, 'sheet', T((-2.638, 0, .455)))]
    out += [hk.sweep([(-2.3, 0, .335), (-2.6, 0, .335)], [(-.035, -.035), (.035, -.035), (.035, .035), (-.035, .035)], D, up=(0, 0, 1)), hk.lathe([(.02, 0), (.014, .03), (.026, .05), (.02, .075), (0, .08)], 8, 'steel', T((-2.6, 0, .37)))]
    # what it stands on
    out += [slab(-2.45, 2.35, s * .42 - .04, s * .42 + .04, .34, .46, D) for s in (-1, 1)] + [slab(-.6, 1.15, -.84, .84, .41, .42, D, None, 't'), slab(1.1, 2.4, -.5, .5, .36, .6, D)] + [bar((x, -.7, .355), (x, .7, .355), .045, 6, D) for x in (A, B)] + [hk.lathe([(0, -.16), (.13, -.1), (.13, .1), (0, .16)], 8, D, T((B, 0, .355)) @ hk.turned(x=90), nowear=True)]
    out += twin([hk.sweep([(B - .55, -.52, .42), (B, -.52, .31), (B + .55, -.52, .42)], [(-.03, -.02), (.03, -.02), (.03, .02), (-.03, .02)], D, up=(0, 0, 1))]) + [hk.tube([(.8, -.25, .36), (-1.2, -.25, .36), (-1.7, -.6, .5), (-2.3, -.62, .4), (-2.62, -.62, .37)], .03, 6, 'steel')]
    # a rack over cab and bed, a locker behind the cab, a beacon, a coil of hose, a whip aerial
    for x in (-2.42, -.78): out += [hk.tube(hk.fillet([(x, -.85, 1.08), (x, -.8, 1.76), (x, .8, 1.76), (x, .85, 1.08)], .08, 2), .025, 5, 'steel')] + [hk.box((.1, .08, .012), .003, 'steel', T((x, s * .85, 1.088))) for s in (-1, 1)]
    out += [bar((-2.6, y, 1.777), (.42, y, 1.777), .022, 5, 'steel', True) for y in (-.62, .62)] + [bar((.3, y, 1.777), (.3, y, 1.66), .016, 4) for y in (-.62, .62)] + [bar((.35, -.62, 1.777), (.35, .62, 1.777), .02, 5)]
    out += [hk.box((.5, 1.56, .38), .012, 'sheet', T((-.98, 0, .83))), hk.box((.53, 1.6, .05), .012, 'sheet', T((-.98, 0, 1.05)))] + [slab(-1.25, -1.236, y - .03, y + .03, .96, 1.05, D) for y in (-.45, .45)]
    out += [hk.lathe([(.085, 1.685), (.085, 1.7)], 10, D, T((-.1, 0, 0)), nowear=True), hk.lathe([(.07, 1.7), (.066, 1.775), (.05, 1.79), (0, 1.795)], 10, 'yellow', T((-.1, 0, 0)), nowear=True), bar((1.25, .8, 1.07), (1.08, .82, 1.72), .004, 3, D)]
    out += [hk.lathe([(r + .032 * math.cos(a), .032 * math.sin(a) + z) for a in [math.tau * k / 6 - math.pi / 2 for k in range(7)]], 12, 'copper', T((-1.95, .25, .665)) @ hk.turned(z=20 * r, y=60 * (r - .2)), nowear=True) for r, z in ((.2, 0), (.235, .05), (.19, .09))]
    r = random.Random(3)
    for ob in out:
        if len(ob.data.vertices) > 8 and ob.data.materials[0].name == P: hk.roughen(ob, .0035, .42)
    for s in (-1, 1):
        mark('pickup', (2.6, s * .9, .36), .09, 12, .4, dir=(-1, 0, 0))
        for x in (A - .5, B - .5): mark('pickup', (x, s * .92, .4), .2, 1.2, .6, dir=(-1, 0, .1))
        for x in (-.36, .98, -.62): mark('pickup', (x + r.uniform(-.01, .01), s * .92, .9), .03, r.uniform(.3, .5), .5)
    return out


def pickup_far():
    P, out = 'white', []
    for x in (P_A, P_B): out += [hk.lathe([(0, -.93), (.37, -.93), (.37, .93), (0, .93)], 8, 'tyre', T((x, 0, .36)) @ hk.turned(x=90), nowear=True)] + [part([(x + .22 * math.cos(math.tau * k / 6), s * .935, .36 + .22 * math.sin(math.tau * k / 6)) for k in range(6)][::-s], [tuple(range(6))], 'sheet', nowear=True) for s in (-1, 1)]
    out += [prism([(-2.6, .42), (2.6, .42), (2.5, .97), (1.15, 1.09), (-.6, 1.07), (-.6, .7), (-2.5, .7), (-2.6, .7)], .9, P), prism([(-.6, 1.04), (1.14, 1.04), (.5, 1.69), (-.6, 1.69)], lambda x, z: .88 - (z - 1.04) * .22, P), slab(-2.55, -2.45, -.9, .9, .7, 1.07, P, None, 'b')] + [slab(-2.5, -.6, *sorted((s * .92, s * .83)), .7, 1.07, P, None, 'b') for s in (-1, 1)]
    out += [part([(2.61, -.45, .6), (2.61, .45, .6), (2.555, .45, .87), (2.555, -.45, .87)], [(0, 1, 2, 3)], 'dark', nowear=True), slab(2.52, 2.62, -.9, .9, .37, .58, 'dark', None, 'bl'), slab(-2.64, -2.55, -.86, .86, .38, .53, 'steel', None, 'br')]
    out += pane([(1.14 - .64 * t, y * .8, 1.04 + .65 * t) for t, y in ((.09, -1), (.09, 1), (.88, 1), (.88, -1))], rubber=None)
    for s in (-1, 1): out += side_pane([(-.42, 1.13), (.93, 1.13), (.46, 1.57), (-.42, 1.57)], lambda x, z: .88 - (z - 1.04) * .22, s, rubber=None)
    return out


# ---- the flatbed lorry

T_SECTION = [(.82, 1.06), (.96, 1.084), (1.5, 1.099), (1.615, 1.108), (1.64, 1.094), (1.84, 1.09)]
T_A, T_ARCH, T_Z = 3.62, .64, .51


def t_skin(x, z): return table(T_SECTION, z)
def t_wing(x, z): return table([(.8, 1.146), (.95, 1.164), (1.2, 1.166), (1.3, 1.155)], z) - .2 * max(0, x - 4.25) ** 2
def t_crest(x): return 1.27 - .06 * (max(0, x - 4.2) / .45) ** 2


def lorry_cab():
    """Everything ahead of the bed: cab, bonnet, wings, lamps, bumper."""
    P, D, A, R = 'truckpaint', 'dark', T_A, T_ARCH
    flank = lambda x, z, d: (x, d - t_skin(x, z), z)
    wing = lambda x, z, d: (x, d - t_wing(x, z), z)
    def rows(x):
        c = R * R - (x - A) ** 2
        b = max(.8, T_Z + math.sqrt(c)) if c > 0 else .8
        return [b, lerp(b, 1.18, .4), 1.18, lerp(1.18, t_crest(x), .6), t_crest(x)]
    drop = .8 - T_Z
    one = [panel([1.72, 1.8, 1.875], [.95, 1.2, 1.5, 1.615, 1.64, 1.84], flank, P, 'xz'), panel([1.885, 2.25, 2.62, 2.965], [.95, 1.2, 1.5, 1.615, 1.64, 1.84], flank, P, 'xz'), panel([1.72, 2.3, 3.03], [.82, .88, .94], flank, P, 'xz'), panel([2.975, 3.03], [.95, 1.5, 1.615, 1.64, 1.84], flank, P, 'xz')]
    one += [grid([[flank(x + e, z, .02) for e in (-.03, .03)] for z in (.9, 1.3, 1.615, 1.85)], D, 'xz', soft=True) for x in (1.88, 2.97)] + [grid([[flank(x, z, .02) for x in (1.72, 3.03)] for z in (.92, .97)], D, 'xz', soft=True)]
    wall = lambda y: 3.08 - .06 * (y / 1.09) ** 2
    one += [grid([[(3.03, -t_skin(0, z), z), (wall(1.05) - .008, -t_skin(0, z) + .006, z), (wall(1.03), -1.03, z), (wall(.6), -.6, z)] for z in (.82, 1.3, 1.615, 1.64, 1.84)], P, 'xz')]
    one += handle(2.06, -1.1, 1.53) + [slab(1.9, 2.94, -1.1, -1.08, 1.834, 1.852, D, None, 'k')]
    one += [bar((2.9, -1.07, 1.87), (3.06, -1.29, 1.98), .013, 4, D), bar((2.76, -1.01, 2.4), (3.06, -1.29, 2.24), .013, 4, D), hk.box((.06, .19, .4), .014, D, T((3.06, -1.31, 2.11)))] + [part([(3.028, y, z) for y, z in ((-1.225, 1.93), (-1.395, 1.93), (-1.395, 2.29), (-1.225, 2.29))], [(0, 1, 2, 3)], 'glass', nowear=True)]
    # the wing: a skin with the wheel's opening in it, a rolled top, a lamp in its face
    one += road_wheel(A, -1.12, -1, .52, .28, 'white', .57, 8, .04, sides=20, nuts=6) + arch_lip(A, T_Z, R, t_wing, P, drop, 12, .66, 1.12)
    one.append(panel([3.04, *arch_xs(A, R, drop), 4.4, 4.52, 4.62], rows, wing, P, 'xz'))
    top = lambda x: [(t_wing(x, t_crest(x)), 0), (t_wing(x, t_crest(x)) - .014, .018), (t_wing(x, t_crest(x)) - .06, .03), (.86, .036), (.7, .03)]
    one.append(grid([[(x, -top(x)[j][0], t_crest(x) + top(x)[j][1]) for x in (3.04, 3.5, 4.0, 4.19, 4.4, 4.52, 4.62)] for j in range(5)], P, 'xy'))
    front = lambda y, z, d: (4.7 - .16 * max(0, abs(y) - .74) ** 2 - .25 * max(0, z - 1.1) ** 1.5 - d, y, z)
    one.append(grid([[wing(4.62, z, 0), (front(-1.08, z, 0)[0] - .01, -t_wing(4.62, z) + .006, z), front(-1.075, z, 0)] for z in (.8, .95, 1.17, 1.215)], P, 'xz'))
    one.append(grid([[(4.618, -1.141, 1.21), (4.668, -1.135, 1.21), (4.673, -1.07, 1.2)], [(4.618, -1.127, 1.237), (4.656, -1.118, 1.231), (4.66, -1.06, 1.238)], [(4.618, -1.07, 1.25), (4.636, -1.07, 1.249), (4.64, -1.05, 1.25)]], P, 'xy'))
    lamp = [(-1.075, .84), (-.72, .84), (-.72, 1.17), (-1.075, 1.17)]
    one += headlamp((lamp, P), front, (-.86, 1.01), (-1.035, -.98, .89, 1.12))
    one += [grid([[(front(y, z, 0)[0] - b, y, z) for y in (-1.1, -.9, -.7)] for z, b in ((1.17, 0), (1.208, 0), (1.236, .014), (1.251, .055))], P, 'yz'), slab(4.6, 4.69, -1.05, -.7, .8, .84, P, None, 'lk'), part([(4.6, -1.09, .82), (4.6, -.6, .82), (4.6, -.6, 1.2), (4.6, -1.09, 1.2)], [(3, 2, 1, 0)], D, nowear=True)]
    # the bonnet: fixed sides with a breather in them, a lid over the top
    crown = lambda x: 1.86 - .13 * (max(0, x - 3.1) / 1.6) ** 1.5
    slim = lambda x: 1 - .05 * (x - 3.1) / 1.6
    cheek = lambda x, z, d: (x, d - .735 * slim(x), z)
    one += [chain([(3.02, 1.24), (4.69, 1.24), (4.69, 1.5), (3.02, 1.5)], cheek, [(0, 0, .014, P), (0, 0, 0, P), (.055, .03, 0, P), (.06, .03, .02, D), (.07, .03, .025, D)], 'xz', fill=True)] + [grid([[cheek(x, z, d) for x in (3.1, 4.62)] for z, d in ((q, .022), (q + .016, .002), (q + .03, .004))], P, 'xz', soft=True) for q in (1.31, 1.355, 1.4)]
    ribs = [(.735, 0), (.728, .22), (.69, .56), (.6, .8), (.4, .93), (.34, .985), (.14, 1.0)]
    ribs = [(-a, f) for a, f in ribs] + [(a, f) for a, f in ribs[::-1]]
    lid = lambda x, k, d: (x, (abs(ribs[k][0]) * slim(x) - d) * (1 if ribs[k][0] > 0 else -1), lerp(1.512, crown(x), ribs[k][1]) - d * ribs[k][1])
    out = twin(one) + [panel([3.09, 3.4, 3.8, 4.2, 4.5, 4.64], list(range(len(ribs))), lid, P, 'xy', .016), grid([[(x, y, z) for x in (3.0, 4.7)] for y, z in ((-.66, 1.46), (-.6, 1.56), (.6, 1.56), (.66, 1.46))], D, 'xy', soft=True)]
    nose = lambda y, z, d: (4.765 - .03 * (y / .7) ** 2 - .1 * max(0, z - 1.0) ** 1.4 - d, y, z)
    n = len(ribs)
    edge = [lid(4.64, k, 0) for k in range(n)]
    out.append(grid([[nose(y, 1.5, 0) for x, y, z in edge], [(nose(y, 1.5, 0)[0], y, lerp(1.505, z, .5)) for x, y, z in edge], [(nose(y, 1.5, 0)[0] - .012, y, z - .02 * (z - 1.5) / .2) for x, y, z in edge], [(4.655, y, z + .001) for x, y, z in edge], [(4.654, y * .97, z - .03) for x, y, z in edge]], P, 'yz'))
    mouth = [(-.69, .86), (.69, .86), (.695, 1.497), (-.695, 1.497)]
    out += [chain(mouth, nose, [(0, .01, .05, P), (0, .01, 0, P), (.045, .05, 0, P), (.05, .05, .014, D), (.07, .05, .1, D)], 'yz', fill=True)]
    out += [grid([[nose(y, z + a, b) for y in (-.63, -.2, .2, .63)] for a, b in ((-.02, .05), (-.02, .014), (.014, .004), (.02, .05))], 'sheet', 'yz', soft=True) for z in spread(.96, 1.4, .088)]
    out += [slab(4.62, 4.68, y - .008, y + .008, .92, 1.44, D) for y in (-.32, .32)]
    # bumper, tow hooks, a blank plate
    sec = [(-.06, -.12), (.045, -.12), (.07, -.095), (.07, .095), (.045, .12), (-.06, .12)]
    out += [hk.sweep([(4.72, -1.16, .7), (4.86, -1.1, .7), (4.93, -.8, .7), (4.93, .8, .7), (4.86, 1.1, .7), (4.72, 1.16, .7)], sec, 'steel', up=(0, 0, 1)), hk.box((.01, .36, .12), .003, 'sheet', T((5.0, 0, .7)))]
    out += [slab(4.6, 4.88, y - .05, y + .05, .6, .8, D) for y in (-.42, .42)] + [hk.tube([(4.95, y - .05, .62), (5.0, y - .05, .59), (5.0, y + .05, .59), (4.95, y + .05, .62)], .014, 5, D, cap=False) for y in (-.6, .6)]
    # the cab and what is in it
    shell, c = cabin(P, (1.84, 2.6), (3.08, 2.8), (1.72, 1.74), (1.09, 1.0), .06, .05, .08, (.3, .14))
    out += shell + [hk.box((.17, 1.84, .018), .005, D, T((2.85, 0, 2.6)) @ hk.turned(y=14)), slab(1.72, 1.76, -1.05, 1.05, .82, 1.85, P, None, 'r')] + [q for y0, y1 in ((-.1, -.72), (.72, .1)) for q in wiper(c['screen'], y0, y1, 1.86, 1.95)]
    out += [slab(1.74, 3.04, -1.04, 1.04, .9, .96, D), prism([(2.72, 1.42), (2.99, 1.42), (2.99, 1.835), (2.78, 1.85), (2.68, 1.76)], 1.02, D), slab(2.7, 2.86, .24, .66, 1.8, 1.91, D, None, 'b'), slab(1.77, 1.79, -1.04, 1.04, .95, 1.86, D, None, 'l')]
    out += twin([grid([[(x, -1.04, z) for x in (3.0, 2.4, 1.76)] for z in (.95, 1.4, 1.85)], D, 'xz', soft=True)]) + seat(1.99, .45, 1.41, .54, .62, False) + seat(1.99, -.45, 1.41, .54, .62, False) + helm(2.56, .45, 1.86, .215, -42) + [slab(1.85, 2.45, y - .22, y + .22, .95, 1.3, D, None, 'b') for y in (-.45, .45)]
    return out


def flatbed():
    P, out = 'truckpaint', []
    R = .52
    out += lorry_cab()
    for x in (-2.35, -3.55): out += twin(road_wheel(x, -1.2, -1, R, .56, 'white', .57, 5, .15, True, 16, 0))
    out += [slab(-4.8, 4.7, s * .42 - .06, s * .42 + .06, .68, .98, 'dark') for s in (-1, 1)] + [bar((x, -1, R), (x, 1, R), .09, 6, 'dark') for x in (3.62, -2.35, -3.55)] + [hk.lathe([(0, -.2), (.2, -.12), (.2, .12), (0, .2)], 8, 'dark', T((x, 0, R)) @ hk.turned(x=90)) for x in (-2.35, -3.55)]
    out += [bar((2.6, 0, .75), (-3.0, 0, .62), .06, 6, 'dark'), slab(2.0, 4.3, -.35, .35, .5, 1.0, 'dark')]
    for s in (-1, 1): out += [slab(1.9, 2.95, *sorted((s * .8, s * 1.16)), z, z + .04, 'steel') for z in (.42, .68)] + [slab(x - .02, x + .02, *sorted((s * .84, s * .9)), .42, .84, 'dark', None, 'bt') for x in (1.95, 2.9)]
    out += [bar((1.55, 1.0, .8), (1.55, 1.0, 2.96), .06, 7, 'steel', True), hk.lathe([(.09, 1.3), (.1, 1.32), (.1, 2.2), (.09, 2.22)], 7, 'steel', T((1.55, 1.0, 0)))]
    # the bed: loose old boards in a steel frame, cross bearers, pockets for stakes
    r = random.Random(4)
    for k in range(9):
        y = -1.13 + .2511 * k
        out.append(slab(-4.92 + r.uniform(0, .04), 1.42, y + .008, y + .243, 1.2, 1.3 + r.uniform(-.008, .008), 'timber', hk.turned(y=r.uniform(-.06, .06)), 'b'))
    out += [slab(-4.95, 1.45, *sorted((s * 1.13, s * 1.22)), 1.06, 1.32, 'steel') for s in (-1, 1)] + [slab(-5.0, -4.92, -1.22, 1.22, 1.06, 1.32, 'steel')] + [slab(x - .04, x + .04, -1.13, 1.13, 1.0, 1.2, 'steel', None, 't') for x in spread(-4.6, 1.1, 1.4)]
    out += [slab(x - .05, x + .05, *sorted((s * 1.22, s * 1.25)), 1.1, 1.3, 'dark') for s in (-1, 1) for x in spread(-4.5, 1.0, 1.1)]
    # headboard, spare wheel, tank, lockers, flaps, tail lights, what was left on it
    out += [slab(1.41, 1.49, y - .04, y + .04, 1.2, 2.98, 'steel') for y in (-1.15, -.4, .4, 1.15)] + [beam((1.45, -1.19, z), (1.45, 1.19, z), .06, .08) for z in (1.75, 2.35, 2.95)]
    out += [hk.lathe([(.3, -.42), (.32, -.4), (.32, .4), (.3, .42), (0, .42)], 10, 'steel', T((.75, -.86, .78)) @ hk.turned(y=90)), hk.lathe([(0, 0), (.3, 0)], 10, 'steel', T((.33, -.86, .78)) @ hk.turned(y=90)), *[slab(x - .03, x + .03, -1.2, -.52, .44, .47, 'dark') for x in (.5, 1.0)], hk.box((1.1, .5, .5), .02, P, T((-.9, -.88, .76))), hk.box((1.3, .5, .5), .02, 'dark', T((.2, .88, .76)))]
    out += [slab(-4.32, -4.29, *sorted((s * .66, s * 1.2)), .3, 1.02, 'tyre') for s in (-1, 1)] + [slab(-4.98, -4.9, *sorted((s * .7, s * 1.1)), .82, .96, 'valvered') for s in (-1, 1)] + [slab(-4.94, -4.84, -1.0, 1.0, .6, .7, 'dark')]
    out += [hk.box((.2, 2.1, .2), .012, 'timber', T((.95 - .24 * k, .04 * k, 1.405)) @ hk.turned(z=3 * k - 2)) for k in range(3)] + [hk.box((.2, 2.0, .2), .012, 'timber', T((.8, 0, 1.605)) @ hk.turned(z=5))]
    out += [hk.lathe([(.32, -.09), (.5, -.13), (.53, 0), (.5, .13), (.32, .09), (.32, -.09)], 12, 'tyre', T((-.35, .45, 1.43)) @ hk.turned(z=10), nowear=True)]
    r = random.Random(5)
    for ob in out:
        if len(ob.data.vertices) > 8 and ob.data.materials[0].name == P: hk.roughen(ob, .004, .5)
    for s in (-1, 1):
        mark('flatbed', (3.1, s * 1.1, .85), .09, 6, .4, dir=(-1, 0, 0))
        for x in (1.88, 2.97, 3.1, 4.5): mark('flatbed', (x, s * 1.12, 1.6), .035, r.uniform(.4, .7), .5)
    for x in spread(-4.6, 1.2, 1.1): mark('flatbed', (x, -1.22, 1.3), .12, .3, .8); mark('flatbed', (x, 1.22, 1.3), .12, .3, .8)
    return out


def flatbed_far():
    P, out = 'truckpaint', []
    for x, o in ((T_A, 1.12), (-2.35, 1.18), (-3.55, 1.18)): out += [hk.lathe([(0, -o), (.52, -o), (.52, o), (0, o)], 8, 'tyre', T((x, 0, .51)) @ hk.turned(x=90), nowear=True)] + [part([(x + .29 * math.cos(math.tau * k / 6), s * (o + .005), .51 + .29 * math.sin(math.tau * k / 6)) for k in range(6)][::-s], [tuple(range(6))], 'white', nowear=True) for s in (-1, 1)]
    out += [slab(-5, 1.45, -1.22, 1.22, 1.06, 1.32, 'timber'), slab(-4.8, 4.7, -.45, .45, .6, 1.05, 'dark'), prism([(3, .95), (4.74, .95), (4.7, 1.72), (3, 1.86)], .7, P), slab(4.84, 5, -1.15, 1.15, .58, .82, 'steel'), prism([(3.02, .82), (3.1, 1.1), (4.15, 1.1), (4.25, .8), (4.68, .8), (4.66, 1.24), (4.3, 1.29), (3.02, 1.29)], 1.15, P)]
    out += [prism([(1.72, .82), (3.06, .82), (3.06, 1.84), (2.78, 2.68), (1.72, 2.68)], 1.07, P), *[slab(1.41, 1.49, y - .05, y + .05, 1.3, 2.98, 'steel', None, 'tb') for y in (-1.14, -.4, .4, 1.14)], *[slab(1.41, 1.49, -1.19, 1.19, z - .05, z + .05, 'steel', None, 'lr') for z in (2.35, 2.93)], part([(4.75, -.62, .92), (4.75, .62, .92), (4.73, .62, 1.46), (4.73, -.62, 1.46)], [(0, 1, 2, 3)], 'dark', nowear=True)] + pane([(3.06 - .28 * t, y, 1.84 + .84 * t) for t, y in ((.07, -1), (.07, 1), (.9, 1), (.9, -1))], rubber=None)
    for s in (-1, 1): out += side_pane([(1.86, 1.9), (2.9, 1.9), (2.68, 2.52), (1.86, 2.52)], lambda x, z: 1.07, s, rubber=None)
    return out


# ---- the light mast ---------------------------------------------------------------------------------------------------------------------------------

shaft = lambda z: .30 - .165 * z / 24


def mast():
    out = [hk.lathe([(.75, -.1), (.75, .3), (.68, .36), (0, .36)], 8, 'concrete', nowear=False), hk.lathe([(.5, .36), (.5, .4), (.3, .4)], 8, 'steel'), hk.lathe([(shaft(z), z) for z in (.4, 1.6, 8, 16, 23.2)] + [(0, 23.3)], 8, 'painted', nowear=True)]
    for z in (8, 16): out.append(hk.lathe([(shaft(z) + .035, z - .5), (shaft(z) + .035, z), (shaft(z), z + .03)], 8, 'steel', nowear=True))
    out += [slab(-.03, .03, -.03, .03, .4, .47, 'steel', hk.at(60 * k + 10, .43), 'b') for k in range(6)] + [slab(-.11, .11, -.31, -.2, .8, 1.5, 'steel', None, 'k')]
    # the ladder on the back: every rung low down, fewer where no eye can count them
    y = lambda z: shaft(z) + .2
    for x in (-.2, .2): out.append(hk.tube([(x, y(.5), .5), (x, y(22.4), 22.4)], .028, 3, 'steel', cap=False))
    z = .8
    while z < 22.2: out.append(bar((-.2, y(z), z), (.2, y(z), z), .015)); z += .3 if z < 5 else .6 if z < 9 else 1.4
    for z in (2, 6, 10.5, 15, 19.5): out += [slab(-.22, .22, shaft(z) - .03, y(z), z, z + .05, 'steel', None, 'fk')]
    # the crown: a grid to stand on, a rail that also carries the lamps
    out.append(hk.lathe([(.12, 22.3), (.95, 22.3), (.95, 22.38), (.12, 22.38)], 8, 'steel', hk.turned(z=22.5), nowear=True))
    ring = lambda r, z: [hk.at(45 * k + 22.5, r, z).translation for k in range(8)]
    out += [hk.tube(ring(.98, 23.35), .03, 3, 'steel', closed=True), hk.tube(ring(1.0, 22.9), .025, 3, 'steel', closed=True)] + [bar(p, p + Vector((0, 0, 1.0)), .025) for p in ring(.95, 22.38)]
    for k in range(8):
        m = hk.at(45 * k + 3, 1.02, 23.1) @ hk.turned(y=38)
        out += [slab(.06, .2, -.3, .3, -.24, .24, 'painted', m), slab(.2, .206, -.27, .27, -.21, .21, 'lampglass', m, 'fkltb'), hk.tube([(-.16, 0, 0), (.07, 0, 0)], .035, 3, 'steel', matrix=m, cap=False)]
    out += [bar((0, 0, 23.2), (0, 0, 24), .025, 3, 'steel', True)]
    for z in (22.2, 16, 8): mark('mast', (0, -shaft(z), z), .3, 3, .8); mark('mast', (.1, shaft(z), z), .3, 3, .7)
    return out


def mast_far():
    out = [hk.lathe([(.7, 0), (.7, .36), (.3, .37), (shaft(12), 12), (shaft(23), 23.6)], 5, 'painted', nowear=True), hk.lathe([(.12, 22.3), (.98, 22.3), (.98, 22.42), (.12, 22.42)], 6, 'steel')]
    for k in range(8): out.append(slab(.05, .22, -.3, .3, -.24, .24, 'painted', hk.at(45 * k + 3, 1.0, 23.1) @ hk.turned(y=38), 'r')); out.append(slab(.2, .22, -.28, .28, -.22, .22, 'lampglass', hk.at(45 * k + 3, 1.0, 23.1) @ hk.turned(y=38), 'fkltb'))
    return out


# ---- the drain --------------------------------------------------------------------------------------------------------------------------------------

HALF = [(-1.5, -.08), (-1.5, .27), (-1.47, .3), (-1.24, .3), (-1.2, .27), (-.78, .1)]


def drain():
    prof = HALF + [(0, .05)] + [(-y, z) for y, z in HALF[::-1]]
    n = len(HALF)
    xs = [-6, -4, -2.1, -.9, .9, 2.1, 4, 6]
    out = run(prof, xs, lambda j, i: 'damp' if j in (n - 1, n) else 'concrete', '')
    # the kerbs' ends, for where a run stops
    for s in (-1, 1):
        for x in (-6, 6): out.append(part([(x, s * y, z) for y, z in HALF[1:5]] + [(x, s * -1.2, -.08), (x, s * -1.5, -.08)], [tuple(range(6)) if (s > 0) == (x < 0) else tuple(range(5, -1, -1))], 'concrete'))
    out.append(hk.box((2.0, 3.0, .15), .025, 'concretepale', T((0, 0, .372)) @ hk.turned(z=.3)))
    out += [slab(s * .72 - .03, s * .72 + .03, y - .13, y + .13, .447, .46, 'steel', None, 'b') for s in (-1, 1) for y in (-1.1, 1.1)]
    # what the last flood left: silt against the slab's upstream side
    r = random.Random(5)
    for x0, x1, side, w in ((-5.4, 4.6, 1, .42),):
        n = 13; xs = [x0 + (x1 - x0) * k / n for k in range(n + 1)]
        wide = [.05] + [w * r.uniform(.45, 1.2) * (1.2 if 4 <= k <= 6 else .55) for k in range(1, n)] + [.08]
        v = [(x, side * .86, .15) for x in xs] + [(x, side * (.86 - q), .056 + max(0, .86 - q) * .066) for x, q in zip(xs, wide)]
        out.append(part(v, [f if side < 0 else f[::-1] for k in range(n) for f in ((k, k + 1, n + 2 + k, n + 1 + k),)], 'sand', nowear=True))
    for x in (-5, -2.8, 1.4, 4.3): mark('drain', (x, -1.24, .3), .3, .7, .9, dir=(0, 1, -.4)); mark('drain', (x + .6, 1.24, .3), .3, .7, .9, dir=(0, -1, -.4))
    return out


def drain_far():
    prof = [(-1.5, -.05), (-1.5, .3), (-1.22, .3), (-.78, .1), (0, .05), (.78, .1), (1.22, .3), (1.5, .3), (1.5, -.05)]
    return run(prof, [-6, 0, 6], lambda j, i: 'damp' if j in (3, 4) else 'concrete') + [slab(-1, 1, -1.5, 1.5, .3, .447, 'concretepale', None, 'b')]


# ---- the barrier ------------------------------------------------------------------------------------------------------------------------------------

def barrier():
    side = [(-.3, 0), (-.3, .08), (-.17, .3), (-.125, .55), (-.105, .7), (-.08, .86)]
    prof = side + [(-y, z) for y, z in side[::-1]]
    bare = {(3, 1), (7, 3), (3, 3)}                  # where the paint has gone
    out = run(prof, (-2, -1.1, -.35, .8, 2), lambda j, i: 'yellow' if j in (3, 7) and (j, i) not in bare else 'concrete', 'lr')
    for o in out: hk.roughen(o, .008, .5, lambda p: 1 if .02 < p.z else 0)
    for s in (-1, 1): out += [hk.hollow(part([(x - .2, s * .302, .0), (x + .2, s * .302, .0), (x + .16, s * .302, .07), (x - .16, s * .302, .07)], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], 'dark'), .5) for x in (-1.1, 1.1)]
    for x in (-1.6, -.2, .9, 1.7): mark('barrier', (x, -.09, .8), .2, .7, .8); mark('barrier', (-x, .09, .8), .2, .7, .8)
    return out


def barrier_far():
    side = [(-.3, 0), (-.17, .3), (-.125, .55), (-.105, .7), (-.08, .86)]
    prof = side + [(-y, z) for y, z in side[::-1]]
    return run(prof, (-2, 2), lambda j, i: 'yellow' if j in (2, 6) else 'concrete', 'lr')


# ---- the valve station ------------------------------------------------------------------------------------------------------------------------------

def flange(m, r, mat, bolts=6, sides=12):
    """A pair of bolted rings on a pipe that runs along local z."""
    joint = [(r * 1.42, -.012), (r * 1.35, 0), (r * 1.42, .012)] if mat == 'copper' else []      # the gap between the rings, on the pipe a car passes
    o = [hk.lathe([(r, -.085), (r * 1.42, -.085), *joint, (r * 1.42, .085), (r, .085)], sides, mat, m)]
    for k in range(bolts): o.append(hk.tube([(r * 1.23 * math.cos(a), r * 1.23 * math.sin(a), z) for a in [math.tau * (k + .5) / bolts] for z in (-.13, .13)], .024, 3, 'steel', matrix=m))
    return o


def hand_wheel(m, r, mat='valvered', sides=12):
    """Rim, four spokes and boss, turning on local z."""
    o = [hk.tube([(r * math.cos(math.tau * k / sides), r * math.sin(math.tau * k / sides), 0) for k in range(sides)], .026, 4, mat, closed=True, matrix=m), hk.lathe([(.055, -.05), (.055, .04), (0, .05)], 6, mat, m)]
    return o + [hk.tube([(.04 * c, .04 * s, -.01), (r * c, r * s, 0)], .016, 3, mat, matrix=m, cap=False) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))]


def gate(m, r, mat, tall, wheel_r):
    """A gate valve on a pipe along local x: the body, its bonnet, the yoke and stem, the wheel above."""
    ax = m @ hk.turned(y=90)
    o = [hk.lathe([(r * 1.02, -.5), (r * 1.12, -.4), (r * 1.3, -.16), (r * 1.3, .16), (r * 1.12, .4), (r * 1.02, .5)], 12, mat, ax, nowear=True), hk.lathe([(r * .95, 0), (r * .8, r * 1.35), (r * 1.05, r * 1.4), (r * 1.05, r * 1.6), (r * .5, r * 1.75), (.07, r * 2.05)], 10, mat, m)]
    o += [q for s in (-1, 1) for q in flange(ax @ T((0, 0, s * .56)), r, mat)]
    o += [bar(m @ Vector((s * .11, 0, r * 1.9)), m @ Vector((s * .06, 0, tall - .1)), .03, 4, mat) for s in (-1, 1)] + [bar(m @ Vector((0, 0, r)), m @ Vector((0, 0, tall + .22)), .024, 4, 'steel', True)]
    return o + hand_wheel(m @ T((0, 0, tall)), wheel_r)


def saddle(x, y, z, r):
    """A poured cradle with a strap over the pipe."""
    a = arc(y, z, r + .012, 205, 335, 4)
    o = part([(q[0], s * .16, q[1]) for s in (-1, 1) for q in [(y - r * 1.05, .1), (y + r * 1.05, .1), *a[::-1]]], [(6, 5, 4, 3, 2, 1, 0), tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], 'concrete', T((x, 0, 0)) @ Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
    st = [(x, p[0], p[1]) for p in arc(y, z, r + .01, 205, -25, 7)]
    return [o, hk.sweep(st, [(-.045, -.006), (.045, -.006), (.045, .012), (-.045, .012)], 'steel', nowear=True)]


def valves():
    out = [hk.box((9.0, 5.0, .3), .03, 'concrete', T((0, 0, -.03)), cuts=4)]
    top = .12
    mains = ((-1.25, 1.12, .4, 'copper', -1.6), (.95, 1.0, .33, 'painted', .2))
    for y, z, r, mat, vx in mains:
        for a, b in ((-4.0, vx - .56), (vx + .56, 4.0)):
            s = 1 if a > vx else -1
            end = 4.0 * s
            out.append(hk.tube(hk.fillet([(end, y, -.1), (end, y, z), (a if s > 0 else b, y, z)], r * 1.5, 4), r, 12, mat, cap=False))
            out += flange(T((end, y, .42)), r, mat) + [hk.lathe([(r * 1.35, top - .02), (r * 1.35, top + .08), (r, top + .1)], 10, 'concrete', T((end, y, 0)))]
        out += gate(T((vx, y, z)), r, mat, 1.45 if r > .35 else 1.25, .36 if r > .35 else .3)
        for x in (vx - 1.3, vx + 1.3, *((2.9,) if vx < 0 else (-2.4,))): out += saddle(x, y, z, r)
    # the cross line with its own valve, its wheel toward the front; a small bypass; two vents that stand up
    y0, y1 = mains[0][0], mains[1][0]
    c = T((-3.05, 0, 0))
    out += [bar((-3.05, y0 + .3, 1.12), (-3.05, y1 - .2, 1.02), .17, 10, 'painted')] + flange(T((-3.05, -.45, 1.09)) @ hk.turned(x=90), .17, 'painted', 4, 9) + flange(T((-3.05, .3, 1.06)) @ hk.turned(x=90), .17, 'painted', 4, 9) + [hk.lathe([(.17, -.3), (.26, -.1), (.26, .1), (.17, .3)], 10, 'painted', T((-3.05, -.08, 1.08)) @ hk.turned(x=90), nowear=True), bar((-3.05, -.08, 1.2), (-3.05, -.08, 2.0), .03, 6, 'steel'), *hand_wheel(T((-3.05, -.08, 1.95)) @ hk.turned(y=10), .24)]
    out += [hk.tube(hk.fillet([(2.6, y0, 1.4), (2.6, y0, 2.0), (3.35, y0, 2.0), (3.35, y0, 1.4)], .16, 3), .07, 7, 'copper'), *hand_wheel(T((2.98, y0 - .2, 2.0)) @ hk.turned(x=90), .14, sides=9), bar((2.98, y0, 2.0), (2.98, y0 - .2, 2.0), .03, 5, 'steel'), hk.lathe([(.07, -.13), (.12, -.08), (.12, .08), (.07, .13)], 8, 'copper', T((2.98, y0, 2.0)) @ hk.turned(y=90))]
    for x, y, h in ((3.75, 2.05, 2.98), (3.2, 2.05, 2.6)): out += [hk.tube(hk.fillet([(x, y, 0), (x, y, h - .1), (x - .34, y, h - .1), (x - .34, y, h - .5)], .16, 3), .085, 7, 'steel'), hk.lathe([(.16, 0), (.16, .05), (.085, .05)], 8, 'steel', T((x, y, top)))]
    # the platform over both mains, a steep stair at the front
    a, b, z = .95, 2.05, 1.85
    out += [slab(a, b, -1.95, 1.75, z - .05, z, 'steel'), *[beam((x, -1.95, z - .13), (x, 1.75, z - .13), .07, .17, 'yellow') for x in (a + .03, b - .03)], *[beam((x, y, .1), (x, y, z - .2), .09, .09, 'steel', False) for x in (a + .06, b - .06) for y in (-1.88, 1.68)]]
    out += rail([(a, -1.95, z), (a, 1.75, z), (b, 1.75, z), (b, -1.95, z)], 1.05, 'yellow', every=1.9, sides=3, r=.026)
    for x in (a + .12, b - .12): out.append(beam((x, -2.46, .1), (x, -1.93, z - .02), .05, .16, 'steel', False)); out += [hk.tube([(x, -2.42, .95), (x, -1.97, z + .95)], .02, 4, 'yellow'), bar((x, -2.42, .3), (x, -2.42, .95), .02, 4, 'yellow')]
    out += [slab(a + .12, b - .12, -2.45 + .066 * k, -2.27 + .066 * k, .1 + .22 * (k + 1) - .03, .1 + .22 * (k + 1), 'steel') for k in range(7)]
    # the cabinet, its conduit, two gauges on a stand, corner posts
    out += [hk.box((.8, .42, 1.35), .02, 'white', T((-3.6, 2.05, .95))), slab(-4.0, -3.2, 1.82, 2.28, .1, .28, 'concrete', None, 'b'), slab(-3.66, -3.64, 1.832, 1.842, .4, 1.55, 'dark'), slab(-3.55, -3.5, 1.81, 1.84, .95, 1.1, 'dark'), hk.tube(hk.fillet([(-3.2, 2.1, .8), (-2.4, 2.1, .8), (-2.4, 2.1, .18), (.2, 2.1, .18), (.2, 1.3, .18)], .08, 2), .03, 5, 'steel')]
    out += [bar((-.1, -2.05, .1), (-.1, -2.05, 1.45), .035, 6), slab(-.42, .22, -2.05, -2.02, 1.2, 1.62, 'steel')]
    for x in (-.25, .06): out += [hk.lathe([(.115, 0), (.115, .05), (.1, .055)], 9, 'steel', T((x, -2.05, 1.41)) @ hk.turned(x=90)), hk.lathe([(.1, .055), (0, .055)], 9, 'white', T((x, -2.05, 1.41)) @ hk.turned(x=90))]
    out += [bollard(x, y) for x in (-4.3, 4.3) for y in (-2.3, 2.3)]
    for y, z, r, mat, vx in mains:
        for s in (-1, 1): mark('valves', (4 * s, y - r, .4), .2, .5, .9); mark('valves', (vx + s * .56, y - r, z), .18, 1.0, .8); mark('valves', (4 * s, y, .1), .5, .7, .8, dir=(0, -1, 0)); mark('valves', (vx + s * .5, y, .11), .35, .8, .8, dir=(.2, -1, 0))
    return out


def valves_far():
    out = [slab(-4.5, 4.5, -2.5, 2.5, 0, .12, 'concrete', None, 'b')]
    for y, z, r, mat, vx in ((-1.25, 1.12, .4, 'copper', -1.6), (.95, 1.0, .33, 'painted', .2)):
        out += [hk.tube([(-4, y, 0), (-4, y, z - .3), (-3.7, y, z), (3.7, y, z), (4, y, z - .3), (4, y, 0)], r, 6, mat, cap=False), slab(vx - .5, vx + .5, y - r * 1.35, y + r * 1.35, z - r * 1.35, z + r * 1.35, mat), slab(vx - .1, vx + .1, y - .1, y + .1, z, z + 1.4, mat, None, 'b'), hk.lathe([(0, -.02), (.34, -.02), (.34, .02), (0, .02)], 6, 'valvered', T((vx, y, z + 1.38)))]
    out += [slab(.95, 2.05, -1.95, 1.75, 1.65, 1.85, 'steel')] + [slab(x - .05, x + .05, y - .05, y + .05, .1, 1.7, 'steel', None, 'bt') for x in (1, 2) for y in (-1.88, 1.68)]
    for x in (.95, 2.05): out += [slab(x - .03, x + .03, -1.95, 1.75, 2.84, 2.92, 'yellow')]
    return out + [slab(-4, -3.2, 1.84, 2.26, .1, 1.62, 'white', None, 'b'), slab(3.67, 3.83, 1.97, 2.13, .1, 2.98, 'steel', None, 'b'), slab(-3.2, -2.9, -1, .8, .95, 1.22, 'painted', None, 'fk')]


# ---- all of it --------------------------------------------------------------------------------------------------------------------------------------

PIECES = ('workshop', 'office', 'carport', 'container', 'pipes', 'drums', 'crane', 'flatbed', 'pickup', 'mast', 'drain', 'barrier', 'valves')


def sink(ob):
    """The channel cannot go below the ground, so its depth is told by shade: the floor's masks are drawn darker and damp."""
    me, col = ob.data, ob.data.color_attributes[hk.MASKS].data
    for f in me.polygons:
        for i, v in zip(f.loop_indices, f.vertices):
            p = me.vertices[v].co
            if abs(p.y) < 1.22 and p.z < .28:
                c, k = col[i].color, max(0, 1 - (p.z - .05) / .2)
                col[i].color = (c[0] * (1 - .35 * k), c[1], max(c[2], .75 * k), 1)


def settle(ob):
    """One worn-edge value a point and surface: the bake gives a face and its bevel different ones, and each difference is a point more in the file."""
    me, col, at_ = ob.data, ob.data.color_attributes[hk.MASKS].data, {}
    for f in me.polygons:
        for i, v in zip(f.loop_indices, f.vertices): at_.setdefault((v, f.material_index), []).append(i)
    for loops in at_.values():
        g = sum(col[i].color[1] for i in loops) / len(loops)
        for i in loops: c = col[i].color; col[i].color = (c[0], g, c[2], 1)


def even(ob, least, area):
    """A flat with points only at its rim takes its shade from what the rim touches: hold such faces to a floor, a little lower toward the ground."""
    me, col = ob.data, ob.data.color_attributes[hk.MASKS].data
    for f in me.polygons:
        if f.area < area or f.normal.z < -.5 or me.materials[f.material_index].name in ('dark', 'tyre'): continue
        for i, v in zip(f.loop_indices, f.vertices):
            c, k = col[i].color, least - .16 * max(0, 1 - me.vertices[v].co.z / 1.2)
            if c[0] < k: col[i].color = (k, c[1], c[2], 1)


def silver(ob):
    """A lamp's bowl gathers light where the rays see only a hole: hold it bright. Seats stand in light the panes let in."""
    me, col = ob.data, ob.data.color_attributes[hk.MASKS].data
    for f in me.polygons:
        least = dict(reflector=.8, seat=.5, yellow=.65).get(me.materials[f.material_index].name)
        if least:
            for i in f.loop_indices: col[i].color = (max(least, col[i].color[0]), 0, 0, 1)


FLOORS = dict(container=(.8, .05), crane=(.68, .1), flatbed=(.6, .2), pickup=(.6, .2))


def main():
    out = hk.args()[0]
    hk.reset()
    only = [n for n in os.environ.get('HUB_ONLY', '').split(',') if n]
    done = []
    for name in PIECES:
        if only and name not in only: continue
        for tag in (name, name + '_far'):
            ob = hk.join(tag, thrift(globals()[tag]()))
            u.soften(ob)
            hk.bake_masks(ob, stains=MARKS.get(name, ()), rays=RAYS)
            u.lift(ob, .42, tag != name)
            settle(ob)
            if name == 'drain': sink(ob)
            if name in FLOORS: even(ob, *FLOORS[name])
            if name in ('pickup', 'flatbed'): silver(ob)
            done.append(ob)
    hk.export_glb(done, os.path.join(out, 'site.glb'))


if __name__ == '__main__': main()
