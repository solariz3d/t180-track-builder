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
    for i in range(8): out.append(run([(1.94, 0), (1.97, .12), (2.09, .12), (2.12, 0)], (-11.4 + 3 * i, -9.6 + 3 * i), 'concrete', 'lr')[0])
    out += [level((x - .05, x + .05), (-2.95, 1.9), .012, 'white') for x in spread(-11.9, 11.9, 3)]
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


def flatbed():
    P, out = 'truckpaint', []
    R = .52
    for x in (3.62, -2.35, -3.55):
        for s in (-1, 1): out += wheel(x, s * (1.16 if x > 0 else 1.2), s, R, .3 if x > 0 else .56, 14 if x > 0 else 12, 'white')
    out += [slab(-4.8, 4.7, s * .42 - .06, s * .42 + .06, .68, .98, 'dark') for s in (-1, 1)] + [bar((x, -1, R), (x, 1, R), .09, 6, 'dark') for x in (3.62, -2.35, -3.55)] + [hk.lathe([(0, -.2), (.2, -.12), (.2, .12), (0, .2)], 8, 'dark', T((x, 0, R)) @ hk.turned(x=90)) for x in (-2.35, -3.55)]
    out += [bar((2.6, 0, .75), (-3.0, 0, .62), .06, 6, 'dark'), slab(2.0, 4.3, -.35, .35, .5, 1.0, 'dark')]
    # the bonnet and its guards
    nose = lambda x, z: .74 - max(0, x - 3) * .05 - max(0, z - 1.4) * .12
    out.append(prism([(3.0, .95), (4.72, .95), (4.8, 1.02), (4.76, 1.6), (4.6, 1.74), (3.0, 1.9)], nose, P, bev=.05))
    for s in (-1, 1):
        o, i = arc(3.62, R, .72, 172, 12, 7), arc(3.62, R, .66, 12, 172, 7)
        g = prism((o + i)[::-1], .25, P, yc=s * .93, bev=0); out.append(g)
        out += [part([(p[0], s * .7, p[1]) for p in arc(3.62, R, .67, 172, 12, 7)], [tuple(range(7, -1, -1)) if s < 0 else tuple(range(8))], 'dark', nowear=True)]
        out += [*louvre(3.3, 4.3, 1.42, 1.66, T((0, s * (nose(3.8, 1.5) - .005), 0)) @ hk.turned(z=0 if s < 0 else 180) @ T((0 if s < 0 else -7.6, 0, 0)), .08, .02, out=.0, mat='dark', posts=2)]
        out += lamp_disc(4.79, s * .5, 1.18, .1)
    out += [part([(4.808, -.36, 1.02), (4.808, .36, 1.02), (4.79, .36, 1.52), (4.79, -.36, 1.52)], [(0, 1, 2, 3)], 'dark', nowear=True)] + [slab(4.79, 4.83, y - .015, y + .015, 1.02, 1.52, 'steel') for y in spread(-.3, .3, .12)]
    out += [hk.box((.16, 2.3, .26), .025, 'steel', T((4.92, 0, .72))), *[slab(4.7, 4.86, y - .05, y + .05, .66, .84, 'dark') for y in (-.42, .42)], *[slab(4.98, 4.998, y - .05, y + .05, .66, .74, 'yellow') for y in (-.9, .9)]]
    # the cab
    half = lambda x, z: 1.1 - max(0, z - 1.75) * .1
    out.append(prism([(1.72, .82), (3.08, .82), (3.08, 1.84), (2.78, 2.6), (2.66, 2.68), (1.8, 2.68), (1.72, 2.6)], half, P, bev=.04))
    out += pane([(3.08 - .3 * t, y * half(0, 1.84 + .76 * t) * .92, 1.84 + .76 * t) for t, y in ((.07, -1), (.07, 1), (.95, 1), (.95, -1))]) + pane([(1.72, y * .7, z) for y, z in ((.7, 1.95), (-.7, 1.95), (-.7, 2.45), (.7, 2.45))])
    for s in (-1, 1):
        out += side_pane([(1.9, 1.82), (2.94, 1.82), (2.7, 2.5), (1.9, 2.5)], half, s)
        out += [slab(x - .008, x + .008, *sorted((s * 1.098, s * 1.106)), .92, 1.8, 'dark') for x in (1.85, 2.98)] + [slab(1.95, 2.12, *sorted((s * 1.1, s * 1.13)), 1.6, 1.64, 'dark'), slab(1.8, 3.0, *sorted((s * .75, s * 1.18)), .48, .53, 'steel'), slab(1.85, 1.9, *sorted((s * .9, s * .95)), .5, .85, 'dark')]
        out += mirror(3.0, s * 1.06, 1.95, s, .4)
    out += [slab(2.72, 3.0, -.95, .95, 2.6, 2.64, 'dark')]
    out += [bar((1.55, 1.0, .8), (1.55, 1.0, 2.96), .06, 7, 'steel', True), hk.lathe([(.09, 1.3), (.1, 1.32), (.1, 2.2), (.09, 2.22)], 7, 'steel', T((1.55, 1.0, 0)))]
    # the bed: loose old boards in a steel frame, cross bearers, pockets for stakes
    r = random.Random(4)
    for k in range(9):
        y = -1.13 + .2511 * k
        out.append(slab(-4.92 + r.uniform(0, .04), 1.42, y + .008, y + .243, 1.2, 1.3 + r.uniform(-.008, .008), 'timber', hk.turned(y=r.uniform(-.06, .06)), 'b'))
    out += [slab(-4.95, 1.45, *sorted((s * 1.13, s * 1.22)), 1.06, 1.32, 'steel') for s in (-1, 1)] + [slab(-5.0, -4.92, -1.22, 1.22, 1.06, 1.32, 'steel')] + [slab(x - .04, x + .04, -1.13, 1.13, 1.0, 1.2, 'steel', None, 't') for x in spread(-4.6, 1.1, 1.4)]
    out += [slab(x - .05, x + .05, *sorted((s * 1.22, s * 1.25)), 1.1, 1.3, 'dark') for s in (-1, 1) for x in spread(-4.5, 1.0, 1.1)]
    # headboard, spare wheel, tank, lockers, flaps, tail lights, what was left on it
    out += [beam((1.45, y, 1.2), (1.45, y, 2.98), .08, .08) for y in (-1.15, -.4, .4, 1.15)] + [beam((1.45, -1.19, z), (1.45, 1.19, z), .06, .08) for z in (1.75, 2.35, 2.95)]
    out += [hk.lathe([(.3, -.42), (.32, -.4), (.32, .4), (.3, .42), (0, .42)], 10, 'steel', T((.75, -.86, .78)) @ hk.turned(y=90)), hk.lathe([(0, 0), (.3, 0)], 10, 'steel', T((.33, -.86, .78)) @ hk.turned(y=90)), *[slab(x - .03, x + .03, -1.2, -.52, .44, .47, 'dark') for x in (.5, 1.0)], hk.box((1.1, .5, .5), .02, P, T((-.9, -.88, .76))), hk.box((1.3, .5, .5), .02, 'dark', T((.2, .88, .76)))]
    out += [slab(-4.32, -4.29, *sorted((s * .66, s * 1.2)), .3, 1.02, 'tyre') for s in (-1, 1)] + [slab(-4.98, -4.9, *sorted((s * .7, s * 1.1)), .82, .96, 'valvered') for s in (-1, 1)] + [slab(-4.94, -4.84, -1.0, 1.0, .6, .7, 'dark')]
    out += [hk.box((.2, 2.1, .2), .012, 'timber', T((.95 - .24 * k, .04 * k, 1.405)) @ hk.turned(z=3 * k - 2)) for k in range(3)] + [hk.box((.2, 2.0, .2), .012, 'timber', T((.8, 0, 1.605)) @ hk.turned(z=5))]
    out += [hk.lathe([(.32, -.09), (.5, -.13), (.53, 0), (.5, .13), (.32, .09), (.32, -.09)], 12, 'tyre', T((-.35, .45, 1.43)) @ hk.turned(z=10), nowear=True)]
    for x in spread(-4.6, 1.2, 1.1): mark('flatbed', (x, -1.22, 1.3), .12, .3, .8); mark('flatbed', (x, 1.22, 1.3), .12, .3, .8)
    return out


def flatbed_far():
    P, out = 'truckpaint', []
    for x in (3.62, -2.35, -3.55): out.append(hk.lathe([(0, -1.18), (.52, -1.18), (.52, 1.18), (0, 1.18)], 7, 'tyre', T((x, 0, .51)) @ hk.turned(x=90), nowear=True))
    out += [slab(-5, 1.45, -1.22, 1.22, 1.06, 1.32, 'timber'), slab(-4.8, 4.9, -.45, .45, .6, 1.05, 'dark'), prism([(3, .95), (4.8, .95), (4.7, 1.7), (3, 1.9)], .72, P), slab(4.84, 5, -1.15, 1.15, .6, .85, 'steel'), prism([(2.9, 1.15), (4.33, 1.15), (4.0, 1.24), (3.2, 1.24)], 1.17, P)]
    out += [prism([(1.72, .82), (3.08, .82), (3.08, 1.84), (2.78, 2.68), (1.72, 2.68)], 1.08, P), slab(1.41, 1.49, -1.19, 1.19, 1.9, 2.98, 'steel')] + pane([(3.08 - .3 * t, y, 1.84 + .84 * t) for t, y in ((.07, -1), (.07, 1), (.9, 1), (.9, -1))], rubber=None)
    for s in (-1, 1): out += side_pane([(1.9, 1.82), (2.94, 1.82), (2.7, 2.5), (1.9, 2.5)], lambda x, z: 1.08, s, rubber=None)
    return out


def pickup():
    P, out = 'white', []
    R, A, B = .37, 1.66, -1.58
    for x in (A, B):
        for s in (-1, 1): out += wheel(x, s * .9, s, R, .24, 14)
    # the body: one outline with the front arch cut out of it, doors and bonnet drawn on
    half = lambda x, z: .925 - max(0, x - 1.9) * .1 - max(0, .55 - z) * .15 - max(0, z - .85) * .12
    low = [(-.6, .34), *arc(A, .37, .47, 184, -4, 8), (2.42, .4), (2.52, .55), (2.52, .82), (2.42, .95), (1.02, 1.08), (-.6, 1.08)]
    body = prism(low, half, P, bev=.03)
    out.append(u.recolour(body, 'dark', lambda f: f.normal.z < -.35 or abs(f.normal.y) < .3 and f.center.x > A - .5 and f.center.x < A + .5 and f.center.z < .87))
    top = lambda x, z: .89 - max(0, z - 1.05) * .24
    out.append(prism([(-.6, 1.04), (1.14, 1.04), (.5, 1.62), (.34, 1.69), (-.48, 1.69), (-.6, 1.62)], top, P, bev=.03))
    out += pane([(1.14 - .64 * t, y * top(0, 1.04 + .58 * t) * .93, 1.04 + .58 * t) for t, y in ((.09, -1), (.09, 1), (.95, 1), (.95, -1))]) + pane([(-.6, y, z) for y, z in ((.62, 1.16), (-.62, 1.16), (-.58, 1.56), (.58, 1.56))])
    for s in (-1, 1):
        out += side_pane([(-.42, 1.13), (.93, 1.13), (.46, 1.57), (-.42, 1.57)], top, s, gap=.03)
        out += [slab(x - .006, x + .006, *sorted((s * .9, s * .932)), .42, 1.02, 'dark') for x in (-.5, .72)] + [slab(-.38, -.2, *sorted((s * .92, s * .945)), .9, .93, 'dark'), slab(-.5, 1.1, *sorted((s * .86, s * .945)), .3, .35, 'dark')]
        out += [hk.box((.12, .19, .15), .03, 'dark', T((.86, s * .99, 1.17)))]
        # the bed's side, its arch, black lips over both arches
        q = [(-2.5, .4), *arc(B, .37, .47, 184, -4, 8), (-.68, .36), (-.68, 1.05), (-2.5, 1.05)]
        out.append(u.recolour(prism(q, .045, P, yc=s * .875, bev=.012), 'dark', lambda f: abs(f.normal.y) < .3 and abs(f.center.x - B) < .48 and f.center.z < .88))
        for x in (A, B):
            o = arc(x, .37, .54, 0, 180, 8); i = arc(x, .37, .465, 0, 180, 8); w = half(x, .7) if x > 0 else .92
            out.append(part([(p[0], s * (w + .022), p[1]) for p in o + i] + [(p[0], s * (w - .03), p[1]) for p in o + i], [f if s < 0 else f[::-1] for k in range(8) for f in ((k, k + 1, 10 + k, 9 + k), (18 + k, 19 + k, k + 1, k), (9 + k, 10 + k, 28 + k, 27 + k))], 'dark', nowear=True))
            out.append(part([(p[0], s * .62, p[1]) for p in arc(x, .37, .47, 0, 180, 6)], [tuple(range(7)) if s < 0 else tuple(range(6, -1, -1))], 'dark', nowear=True))
        out.append(slab(-2.52, -2.46, *sorted((s * .74, s * .92)), .62, .9, 'valvered'))
        out += [slab(2.36, 2.505, *sorted((s * .56, s * .8)), .64, .8, 'glass'), slab(B - .42, B + .42, *sorted((s * .62, s * .84)), .6, .82, 'dark', None, 'b')]
    out += [slab(-2.5, -.66, -.84, .84, .56, .62, 'dark'), slab(-2.52, -2.45, -.84, .84, .52, 1.04, P), slab(-.7, -.62, -.84, .84, .5, 1.05, P), slab(-2.54, -2.52, -.12, .12, .88, .93, 'dark'), slab(-2.0, 2.2, -.6, .6, .3, .5, 'dark'), hk.box((.12, 1.75, .17), .03, 'dark', T((-2.58, 0, .46))), hk.box((.14, 1.8, .24), .035, 'dark', T((2.55, 0, .47)))]
    out += [slab(2.49, 2.53, -.5, .5, .63, .81, 'dark')] + [slab(2.52, 2.54, -.5, .5, z, z + .025, 'steel') for z in (.68, .74)]
    # a rack over cab and bed, a locker behind the cab, a beacon, a coil of hose
    for x in (-2.42, -.78): out += [hk.tube(hk.fillet([(x, -.87, 1.05), (x, -.8, 1.76), (x, .8, 1.76), (x, .87, 1.05)], .08, 1), .025, 5, 'steel')]
    out += [bar((-2.6, y, 1.775), (.45, y, 1.775), .022, 4, 'steel', True) for y in (-.62, .62)] + [bar((.3, y, 1.775), (.3, y, 1.66), .018) for y in (-.62, .62)] + [bar((.35, -.62, 1.775), (.35, .62, 1.775), .02, 4)]
    out += [hk.box((.5, 1.6, .42), .02, 'steel', T((-1.0, 0, .86))), hk.lathe([(.075, 1.68), (.075, 1.78), (0, 1.8)], 8, 'yellow', T((-.1, 0, 0))), hk.lathe([(.14, 0), (.27, .0), (.3, .08), (.27, .16), (.14, .16), (.14, 0)], 10, 'copper', T((-1.95, .3, .63)))]
    return out


def pickup_far():
    P, out = 'white', []
    for x in (1.66, -1.58): out.append(hk.lathe([(0, -.93), (.37, -.93), (.37, .93), (0, .93)], 7, 'tyre', T((x, 0, .36)) @ hk.turned(x=90), nowear=True))
    out += [prism([(-2.6, .42), (2.6, .42), (2.5, .92), (1.1, 1.08), (-.6, 1.08), (-.6, .7), (-2.5, .7), (-2.6, .7)], .9, P), prism([(-.6, 1.04), (1.14, 1.04), (.5, 1.69), (-.6, 1.69)], lambda x, z: .88 - (z - 1.04) * .22, P), slab(-2.55, -2.45, -.9, .9, .7, 1.05, P, None, 'b')] + [slab(-2.5, -.6, *sorted((s * .92, s * .83)), .7, 1.05, P, None, 'b') for s in (-1, 1)]
    out += pane([(1.14 - .64 * t, y * .8, 1.04 + .65 * t) for t, y in ((.09, -1), (.09, 1), (.88, 1), (.88, -1))], rubber=None)
    for s in (-1, 1): out += side_pane([(-.42, 1.13), (.93, 1.13), (.46, 1.57), (-.42, 1.57)], lambda x, z: .88 - (z - 1.04) * .22, s, rubber=None)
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


FLOORS = dict(container=(.8, .05), crane=(.68, .1), flatbed=(.68, .1), pickup=(.74, .02))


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
            done.append(ob)
    hk.export_glb(done, os.path.join(out, 'site.glb'))


if __name__ == '__main__': main()
